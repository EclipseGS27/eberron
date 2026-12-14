// Skirmish bot. Reads match state and emits ordinary commands; it never mutates state directly,
// so the same validation applies to bots and humans.
import { skillUpError, summonError } from './champions';
import { BUILDINGS, CHAMPIONS, KEYSTONES, doctrineChoices, factionBuildings, type BuildingDef } from '../content';
import * as C from './constants';
import { canTarget } from './combat';
import { armoryCost, armoryError, buildError, canPlace, keystoneError, tierUnlockCost, upgradeError } from './economy';
import { popCap, popUsed } from './state';
import { BUILD_COLS, BUILD_ROWS, CELL, CHAMPION_SPAWN, GATE_X, GRID_ORIGIN, LANE_Y, MAP_W, MID_X, inBase } from './map';

const BOT_MAX_BUILDINGS = 10;
import { Rng } from './rng';
import type { BotDifficulty, Command, Entity, Lane, MatchState, Player, Team } from './types';
import * as D from './dmath';

interface DifficultyProfile {
  econEvery: number;
  champEvery: number;
  castChance: number;
  incomeTarget: number;
  upgrades: boolean;
  keystone: boolean;
  tier1Cap: number;
  /** Tech once this many production structures stand (Tier II), or this many Tier II ones (Tier III). */
  t2After: number;
  t3After: number;
}

const PROFILES: Record<BotDifficulty, DifficultyProfile> = {
  easy: { econEvery: C.sec(4), champEvery: C.sec(0.75), castChance: 0.35, incomeTarget: 1, upgrades: false, keystone: false, tier1Cap: 6, t2After: 4, t3After: 3 },
  normal: { econEvery: C.sec(1.5), champEvery: C.sec(0.35), castChance: 0.8, incomeTarget: 2, upgrades: true, keystone: true, tier1Cap: 4, t2After: 3, t3After: 2 },
  hard: { econEvery: C.sec(0.5), champEvery: C.sec(0.2), castChance: 1, incomeTarget: 3, upgrades: true, keystone: true, tier1Cap: 3, t2After: 2, t3After: 2 },
};

/** Which parts of a side the bot plays. A full bot plays all of them; in Duo it partners a person (builder or
 * champion), and in Commander mode a champion-only bot steers the person's own commander. */
export interface BotRoles {
  economy: boolean;
  champion: boolean;
  /** Pick talents (off when a person picks them). */
  talents: boolean;
}

export const FULL_BOT: BotRoles = { economy: true, champion: true, talents: true };

export class Bot {
  private rng: Rng;
  private profile: DifficultyProfile;
  private retreating = false;
  private lastMove = { x: -999, y: -999 };
  /** Lane the champion should favour (a person's call in Commander and Duo modes), or null to choose. */
  laneHint: Lane | null = null;

  constructor(public readonly player: number, seed: number, private readonly difficulty: BotDifficulty, readonly roles: BotRoles = FULL_BOT) {
    this.rng = new Rng((seed ^ ((player + 1) * 7919)) | 0);
    this.profile = PROFILES[difficulty];
  }

  think(state: MatchState): Command[] {
    const out: Command[] = [];
    const p = state.players[this.player];
    const offset = this.player * 7;
    if ((state.tick + offset) % this.profile.econEvery === 0) {
      if (this.roles.economy) this.economy(state, p, out);
      else if (this.roles.champion) this.progression(state, p, out);
    }
    if (this.roles.champion && (state.tick + offset) % this.profile.champEvery === 0) this.champion(state, p, out);
    return out;
  }

  /** Talents (when the bot picks them) and skill points. */
  private progression(state: MatchState, p: Player, out: Command[]): void {
    const champ = state.entityById.get(p.championEntity)!;
    const ch = champ.champ!;
    if (this.roles.talents && ch.talentPending >= 0) out.push({ type: 'talent_pick', player: this.player, choice: this.rng.next() < 0.5 ? 0 : 1 });
    // Skill points: the ultimate whenever it can rank, otherwise the lowest-ranked basic ability.
    if (ch.skillPoints > 0) {
      const order = [3, ...[0, 1, 2].sort((a, b) => ch.ranks[a] - ch.ranks[b] || a - b)];
      const slot = order.find((sl) => !skillUpError(champ, sl));
      if (slot !== undefined) out.push({ type: 'skill_up', player: this.player, slot });
    }
  }

  // ── Economy ──────────────────────────────────────────────────────────────

  private economy(state: MatchState, p: Player, out: Command[]): void {
    const me = this.player;
    const champ = state.entityById.get(p.championEntity)!;
    if (this.roles.champion) this.progression(state, p, out);
    // Commander mode: (re)summon the commander once a small army stands.
    const prodCount = p.buildings.filter((b) => BUILDINGS[b.defId].kind === 'production' && !b.queued).length;
    if (p.commander && !champ.alive && prodCount >= 2 && !summonError(state, p, champ)) {
      out.push({ type: 'summon_commander', player: me });
      return;
    }
    const doctrine = this.pickDoctrine(p);
    if (doctrine) out.push({ type: 'doctrine_buy', player: me, id: doctrine });
    if (state.teams[p.team].pendingBuffChoice >= 0) out.push({ type: 'anchor_buff', player: me, choice: this.rng.next() < 0.5 ? 'attack' : 'reinforce' });

    if (this.profile.keystone && !keystoneError(state, p)) {
      const spot = this.keystoneTarget(state, p);
      if (spot) out.push({ type: 'activate_keystone', player: me, x: spot.x, y: spot.y });
    }

    // Tiers are bought: tech once there's an army to protect the investment (or once it's overdue).
    if (p.tier < 3 && this.wantsTier(state, p)) {
      if (p.gold >= tierUnlockCost(p)) out.push({ type: 'tier_unlock', player: me });
      return; // save for it
    }

    const defs = factionBuildings(p.faction);
    const lane = this.pickLane(state, p);
    // The base has room for far more, but the bot settles at a compact army base and then spends on upgrades.
    const slot = p.buildings.filter((b) => BUILDINGS[b.defId].kind !== 'housing').length < BOT_MAX_BUILDINGS || popUsed(state, me) >= popCap(p) - 8 ? this.freeSlot(p, lane) : null;
    const keystone = defs.find((d) => d.kind === 'keystone')!;
    if (this.profile.keystone && slot && !buildError(state, p, keystone.id, slot.x, slot.y)) {
      out.push({ type: 'build', player: me, defId: keystone.id, cellX: slot.x, cellY: slot.y, lane });
      return;
    }
    // Near the army cap: raise it with housing before adding more production.
    const houses = p.buildings.filter((b) => BUILDINGS[b.defId].kind === 'housing').length;
    if (slot && popUsed(state, me) >= popCap(p) - 8 && popCap(p) < C.POP_MAX && houses < 5) {
      const house = defs.find((d) => d.kind === 'housing')!;
      if (p.gold >= house.cost && !buildError(state, p, house.id, slot.x, slot.y)) out.push({ type: 'build', player: me, defId: house.id, cellX: slot.x, cellY: slot.y, lane });
      return;
    }
    if (slot) {
      const choice = this.chooseBuilding(state, p, defs);
      if (choice && p.gold >= choice.cost) {
        out.push({ type: 'build', player: me, defId: choice.id, cellX: slot.x, cellY: slot.y, lane });
      }
      return;
    }
    // Base full: replace outdated tier-1 production, or upgrade.
    const t1 = p.buildings
      .filter((b) => BUILDINGS[b.defId].tier === 1 && BUILDINGS[b.defId].kind === 'production')
      .sort((a, b) => a.level - b.level);
    const topTierCount = p.buildings.filter((b) => BUILDINGS[b.defId].tier === p.tier && BUILDINGS[b.defId].kind === 'production').length;
    const cheapestTop = Math.min(...defs.filter((d) => d.tier === p.tier && d.kind === 'production').map((d) => d.cost));
    if (p.tier >= 2 && t1.length && topTierCount < 3 && p.gold >= cheapestTop + 100) {
      out.push({ type: 'sell', player: me, buildingId: t1[0].id });
      return;
    }
    if (this.profile.upgrades) {
      // Armory research once the base is full: alternate weapons / armor, keep a little gold for upgrades.
      const kind = p.armory.weapons <= p.armory.armor ? 'weapons' : 'armor';
      if (!armoryError(p, kind) && p.gold >= armoryCost(p.armory[kind]) + (this.rng.next() < 0.5 ? 0 : 150)) {
        out.push({ type: 'armory', player: me, kind });
        return;
      }
      const upgradable = p.buildings
        .filter((b) => !upgradeError(p, b))
        .sort((a, b) => BUILDINGS[b.defId].tier - BUILDINGS[a.defId].tier || a.level - b.level);
      if (upgradable.length) out.push({ type: 'upgrade', player: me, buildingId: upgradable[0].id });
    }
  }

  /** Buy doctrines at the Nexus with spare gold: one per unlocked tier (two on Hard), favouring troops it fields. */
  private pickDoctrine(p: Player): string | null {
    const perTier = this.difficulty === 'hard' ? 2 : 1;
    for (let tier = 0; tier < p.tier; tier++) {
      const opts = doctrineChoices(p.faction, tier);
      if (opts.filter((d) => p.doctrines.includes(d.id)).length >= perTier) continue;
      const cost = C.DOCTRINE_COST[tier];
      if (p.gold < cost + 120) return null; // keep building troops first
      const fresh = opts.filter((d) => !p.doctrines.includes(d.id));
      const scores = fresh.map((d) => {
        const own = d.building ? p.buildings.filter((b) => b.defId === d.building).length : 0;
        const generic = d.building ? 0 : 0.8; // economy / army-wide picks are always fine
        return own + generic + this.rng.next() * 1.2;
      });
      return fresh[scores.indexOf(Math.max(...scores))]?.id ?? null;
    }
    return null;
  }

  /** A free 2×2 spot in the lane's half of the base, packed outward from a point near the front of the plaza. */
  private freeSlot(p: Player, lane: Lane): { x: number; y: number } | null {
    const id = factionBuildings(p.faction)[0].id;
    const o = GRID_ORIGIN[p.team];
    const fx = p.team === 0 ? 17 : MAP_W - 17;
    const fy = lane === 0 ? 26 : 38;
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let y = 0; y < BUILD_ROWS - 1; y++) {
      for (let x = 0; x < BUILD_COLS - 1; x++) {
        // even cells only, so the bot's buildings sit in tidy rows
        if (x % 2 || y % 2 || !canPlace(p, id, x, y)) continue;
        const d = D.hypot(o.x + (x + 1) * CELL - fx, o.y + (y + 1) * CELL - fy);
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best;
  }

  private wantsTier(state: MatchState, p: Player): boolean {
    const prod = p.buildings.filter((b) => BUILDINGS[b.defId].kind === 'production');
    if (p.tier === 1) return (prod.length >= this.profile.t2After && state.tick >= C.sec(90)) || state.tick >= C.sec(150);
    return (prod.filter((b) => BUILDINGS[b.defId].tier === 2).length >= this.profile.t3After && state.tick >= C.sec(255)) || state.tick >= C.sec(330);
  }

  private chooseBuilding(_state: MatchState, p: Player, defs: BuildingDef[]): BuildingDef | null {
    const count = (id: string) => p.buildings.filter((b) => b.defId === id).length;
    const incomeCount = p.buildings.filter((b) => BUILDINGS[b.defId].kind === 'income').length;
    const production = p.buildings.filter((b) => BUILDINGS[b.defId].kind === 'production').length;
    const income = defs.find((d) => d.kind === 'income')!;
    if (incomeCount < this.profile.incomeTarget && production >= 1 + incomeCount * 2 && p.tier < 3) return income;

    const t1Count = p.buildings.filter((b) => BUILDINGS[b.defId].tier === 1 && BUILDINGS[b.defId].kind === 'production').length;
    const options = defs.filter((d) => d.kind === 'production' && d.tier <= p.tier && !(d.tier === 1 && t1Count >= this.profile.tier1Cap));
    if (!options.length) return null;
    let best: BuildingDef | null = null;
    let bestScore = -Infinity;
    for (const d of options) {
      const weight = d.tier === 3 ? 2.2 : d.tier === 2 ? 1.6 : 1;
      const score = weight - count(d.id) * 0.9 + this.rng.next() * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = d;
      }
    }
    return best;
  }

  private pickLane(state: MatchState, p: Player): Lane {
    const perLane = [0, 0];
    for (const b of p.buildings) if (BUILDINGS[b.defId].kind === 'production') perLane[b.lane]++;
    const threat = [this.laneThreat(state, p.team, 0), this.laneThreat(state, p.team, 1)];
    const score = [perLane[0] - threat[0] * 0.15, perLane[1] - threat[1] * 0.15];
    if (score[0] === score[1]) return this.rng.next() < 0.5 ? 0 : 1;
    return score[0] < score[1] ? 0 : 1;
  }

  /** Enemy troop pop on our half of a lane. */
  private laneThreat(state: MatchState, team: Team, lane: Lane): number {
    let n = 0;
    for (const e of state.entities) {
      if (!e.alive || e.kind !== 'unit' || e.team === team || e.lane !== lane) continue;
      if (team === 0 ? e.x < MID_X : e.x > MID_X) n += e.pop;
    }
    return n;
  }

  private keystoneTarget(state: MatchState, p: Player): { x: number; y: number } | null {
    const wantAllies = p.faction === 'karrnath';
    let best: { x: number; y: number } | null = null;
    let bestN = 4;
    for (const e of state.entities) {
      if (!e.alive || e.kind !== 'unit') continue;
      if (wantAllies ? e.team !== p.team : e.team === p.team) continue;
      let n = 0;
      let engaged = false;
      for (const o of state.entities) {
        if (!o.alive || o.kind !== 'unit') continue;
        const d = D.hypot(o.x - e.x, o.y - e.y);
        if (d > KEYSTONES[p.faction].radius) continue;
        if (wantAllies ? o.team === p.team : o.team !== p.team) n++;
        else engaged = true;
      }
      if (n > bestN && (engaged || !wantAllies)) {
        bestN = n;
        best = { x: e.x, y: e.y };
      }
    }
    return best;
  }

  // ── Champion ─────────────────────────────────────────────────────────────

  private champion(state: MatchState, p: Player, out: Command[]): void {
    const me = this.player;
    const e = state.entityById.get(p.championEntity)!;
    if (!e.alive) {
      this.retreating = false;
      return;
    }
    const hpRatio = e.hp / e.maxHp;
    if (hpRatio < 0.3) this.retreating = true;
    if (this.retreating && hpRatio > 0.9) this.retreating = false;

    const enemies = this.nearby(state, e, 8, false);
    const allies = this.nearby(state, e, 7, true);

    if (this.rng.next() < this.profile.castChance) {
      const cast = this.chooseCast(state, e, enemies, allies);
      if (cast) {
        out.push({ type: 'cast', player: me, ...cast });
        return;
      }
    }

    if (this.retreating) {
      const home = CHAMPION_SPAWN[e.team];
      if (!inBase(e.team, e.x) || D.hypot(e.x - home.x, e.y - home.y) > 6) this.moveTo(out, home.x, home.y);
      return;
    }

    // Duel an enemy champion only when healthier.
    const enemyChamp = enemies.find((o) => o.kind === 'champion');
    if (enemyChamp && hpRatio > enemyChamp.hp / enemyChamp.maxHp + 0.1 && canTarget(state, e, enemyChamp)) {
      if (e.champ!.order.type !== 'attack' || e.champ!.order.targetId !== enemyChamp.id) {
        out.push({ type: 'attack', player: me, targetId: enemyChamp.id });
      }
      return;
    }

    // Contest the Manifest Anchor when it is up and the champion is not needed at home.
    const anchor = state.anchors.find((a) => a.active);
    const homeThreat = Math.max(this.laneThreat(state, e.team, 0), this.laneThreat(state, e.team, 1));
    if (anchor && homeThreat < 8) {
      this.moveTo(out, anchor.x + (this.rng.next() - 0.5), anchor.y + (this.rng.next() - 0.5));
      return;
    }

    const lane = this.championLane(state, e);
    const spot = this.frontPosition(state, e.team, lane);
    if (D.hypot(spot.x - e.x, spot.y - e.y) > 2.5) this.moveTo(out, spot.x, spot.y);
    else if (e.champ!.order.type === 'move') out.push({ type: 'stop', player: me });
  }

  private moveTo(out: Command[], x: number, y: number): void {
    if (D.hypot(x - this.lastMove.x, y - this.lastMove.y) < 1.5 && this.rng.next() < 0.8) return;
    this.lastMove = { x, y };
    out.push({ type: 'move', player: this.player, x, y, queue: false });
  }

  private nearby(state: MatchState, e: Entity, r: number, allies: boolean): Entity[] {
    const res: Entity[] = [];
    for (const o of state.entities) {
      if (!o.alive || o === e || o.kind === 'structure') continue;
      if (allies ? o.team !== e.team : o.team === e.team || !canTarget(state, e, o)) continue;
      if (D.hypot(o.x - e.x, o.y - e.y) <= r) res.push(o);
    }
    return res;
  }

  private championLane(state: MatchState, e: Entity): Lane {
    if (this.laneHint !== null) return this.laneHint;
    const threat = [this.laneThreat(state, e.team, 0), this.laneThreat(state, e.team, 1)];
    if (Math.max(...threat) >= 6) return threat[0] >= threat[1] ? 0 : 1;
    const own = [0, 0];
    for (const o of state.entities) if (o.alive && o.kind === 'unit' && o.team === e.team) own[o.lane] += o.pop;
    if (own[0] === own[1]) return Math.abs(e.y - LANE_Y[0]) < Math.abs(e.y - LANE_Y[1]) ? 0 : 1;
    return own[0] > own[1] ? 0 : 1;
  }

  /** A point slightly behind the most advanced friendly troop in a lane. */
  private frontPosition(state: MatchState, team: Team, lane: Lane): { x: number; y: number } {
    const dir = team === 0 ? 1 : -1;
    let front: Entity | null = null;
    for (const o of state.entities) {
      if (!o.alive || o.kind !== 'unit' || o.team !== team || o.lane !== lane || o.summoned || o.escort !== undefined) continue;
      if (!front || (o.x - front.x) * dir > 0) front = o;
    }
    if (front) return { x: front.x - dir * 3, y: front.y };
    return { x: GATE_X[team][0] - dir * 2, y: LANE_Y[lane] };
  }

  private chooseCast(_state: MatchState, e: Entity, enemies: Entity[], allies: Entity[]): { slot: number; x: number; y: number; targetId: number } | null {
    const ch = e.champ!;
    const ready = (s: number) => ch.cooldowns[s] <= 0 && ch.ranks[s] > 0;
    const centroid = (list: Entity[]) => ({
      x: list.reduce((a, o) => a + o.x, 0) / list.length,
      y: list.reduce((a, o) => a + o.y, 0) / list.length,
    });
    const injured = [e, ...allies]
      .filter((o) => o.hp / o.maxHp < (o.kind === 'champion' ? 0.7 : 0.55) && D.hypot(o.x - e.x, o.y - e.y) <= 7)
      .sort((a, b) => (a.kind === 'champion' ? -1 : 0) - (b.kind === 'champion' ? -1 : 0) || a.hp / a.maxHp - b.hp / b.maxHp);
    const def = CHAMPIONS[ch.defId];

    if (def.id === 'aaren') {
      if (ready(3) && allies.length >= 4 && enemies.length >= 2) return { slot: 3, x: e.x, y: e.y, targetId: -1 };
      if (ready(2) && injured.length) return { slot: 2, x: injured[0].x, y: injured[0].y, targetId: injured[0].id };
      if (ready(0) && enemies.length >= 2) {
        const c = centroid(enemies);
        return { slot: 0, x: (e.x + c.x) / 2, y: (e.y + c.y) / 2, targetId: -1 };
      }
      if (ready(1) && allies.length >= 3 && enemies.length >= 2) {
        const c = centroid(allies);
        return { slot: 1, x: c.x, y: c.y, targetId: -1 };
      }
    } else {
      if (ready(3) && enemies.length >= 3 && e.hp / e.maxHp > 0.5) return { slot: 3, x: e.x, y: e.y, targetId: -1 };
      if (ready(1) && injured.length) return { slot: 1, x: injured[0].x, y: injured[0].y, targetId: injured[0].id };
      const close = enemies.filter((o) => D.hypot(o.x - e.x, o.y - e.y) <= 6);
      if (ready(0) && close.length >= 2) {
        const c = centroid(close);
        return { slot: 0, x: c.x, y: c.y, targetId: -1 };
      }
      if (ready(2) && enemies.length >= 2) {
        const champ = enemies.find((o) => o.kind === 'champion');
        const c = champ ?? centroid(enemies);
        return { slot: 2, x: c.x, y: c.y, targetId: -1 };
      }
    }
    return null;
  }
}
