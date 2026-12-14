// Champion control: orders, basic attacks, leveling, respawn and the Aaren / Ruehnar kits.
import { planeMod } from './manifest';
import { CHAMPIONS, UNITS } from '../content';
import * as C from './constants';
import { addShield, addStatus, attackSpeedMult, canTarget, dealDamage, edgeDistance, heal, isStunned, kill, moveSpeedMult } from './combat';
import { BASE_LINE, CHAMPION_SPAWN, LANE_Y, clampToMap, inBase } from './map';
import type { SpatialHash } from './spatial';
import { championDamagePower, spawnUnit } from './state';
import type { Entity, Lane, MatchState, Player, Team, Vec2 } from './types';
import * as D from './dmath';

export function abilityPower(e: Entity): number {
  return (1 + 0.03 * (e.champ!.level - 1)) * championDamagePower(e.champ!.power ?? 1);
}

function applyLevelStats(e: Entity): void {
  const def = CHAMPIONS[e.champ!.defId];
  const lv = e.champ!.level - 1;
  const power = e.champ!.power ?? 1;
  const ratio = e.maxHp > 0 ? e.hp / e.maxHp : 1;
  e.maxHp = Math.round(def.hp * (1 + C.HP_PER_LEVEL * lv) * power);
  e.hp = e.alive ? Math.max(1, e.maxHp * ratio) : 0;
  e.damage = def.damagePerHit * (1 + C.DAMAGE_PER_LEVEL * lv) * championDamagePower(power);
}

// ── Experience, ranks and talents ───────────────────────────────────────────

/** Add experience; levels up as often as it covers. Each level gives a skill point; every third a talent. */
export function grantXp(state: MatchState, e: Entity, amount: number): void {
  const ch = e.champ!;
  if (ch.level >= C.CHAMPION_MAX_LEVEL || amount <= 0) return;
  ch.xp += amount;
  while (ch.level < C.CHAMPION_MAX_LEVEL && ch.xp >= C.xpToNext(ch.level)) {
    ch.xp -= C.xpToNext(ch.level);
    ch.level++;
    ch.skillPoints++;
    applyLevelStats(e);
    state.events.push({ t: 'level_up', id: e.id, level: ch.level });
  }
  if (ch.level >= C.CHAMPION_MAX_LEVEL) ch.xp = 0;
  refreshTalentPending(ch);
}

function refreshTalentPending(ch: NonNullable<Entity['champ']>): void {
  if (ch.talentPending >= 0) return;
  for (let i = 0; i < C.TALENT_LEVELS.length; i++) {
    if (ch.talents[i] === -1 && ch.level >= C.TALENT_LEVELS[i]) {
      ch.talentPending = i;
      return;
    }
  }
}

export function pickTalent(e: Entity, choice: number): string | null {
  const ch = e.champ!;
  if (ch.talentPending < 0) return 'no talent pending';
  if (choice !== 0 && choice !== 1) return 'invalid choice';
  ch.talents[ch.talentPending] = choice;
  ch.talentPending = -1;
  refreshTalentPending(ch);
  return null;
}

/** Why `slot` can't be ranked up now, or null. */
export function skillUpError(e: Entity, slot: number): string | null {
  const ch = e.champ!;
  if (slot < 0 || slot > 3) return 'invalid slot';
  if (ch.skillPoints <= 0) return 'no skill points';
  const r = ch.ranks[slot];
  if (slot === 3) {
    if (r >= C.ULT_MAX_RANK) return 'max rank';
    if (ch.level < C.ULT_RANK_LEVELS[r]) return `needs level ${C.ULT_RANK_LEVELS[r]}`;
  } else {
    if (r >= C.BASIC_MAX_RANK) return 'max rank';
    if (ch.level < 2 * (r + 1) - 2) return `needs level ${2 * (r + 1) - 2}`;
  }
  return null;
}

export function skillUp(e: Entity, slot: number): string | null {
  const err = skillUpError(e, slot);
  if (err) return err;
  e.champ!.ranks[slot]++;
  e.champ!.skillPoints--;
  return null;
}

/** Power multiplier from an ability's rank. */
export function rankPower(ch: NonNullable<Entity['champ']>, slot: number): number {
  const r = Math.max(1, ch.ranks[slot]);
  return slot === 3 ? 1 + C.ULT_RANK_POWER * (r - 1) : 1 + C.RANK_POWER * (r - 1);
}

/** Cooldown in seconds at the ability's current rank (talents applied separately). */
export function rankCooldown(ch: NonNullable<Entity['champ']>, slot: number, base: number): number {
  const r = Math.max(1, ch.ranks[slot]);
  if (slot === 3) return Math.max(20, base - C.ULT_RANK_COOLDOWN * (r - 1));
  let cd = base * (1 - C.RANK_COOLDOWN * (r - 1));
  if (ch.defId === 'aaren' && ch.talents[3] === 1) cd *= 0.8; // Master Artificer
  if (ch.defId === 'ruehnar' && slot === 0 && ch.talents[2] === 0) cd -= 3; // Skald's Cadence
  return cd;
}

export function spearActive(state: MatchState, e: Entity): boolean {
  return e.champ!.spearUntil > state.tick;
}

/** The cone Lore's Refrain sweeps right now: the spear-form thrust, or the song (wider with Skald's Cadence). */
export function refrainCone(state: MatchState, e: Entity): { range: number; half: number } {
  if (spearActive(state, e)) return { range: 3, half: (80 * Math.PI) / 180 };
  return { range: 6, half: ((e.champ!.talents[2] === 0 ? 50 : 35) * Math.PI) / 180 };
}

/** Enemy champions may not enter a sanctuary until one of its inner gates has fallen. */
export function canEnterBase(state: MatchState, champTeam: Team, baseTeam: Team): boolean {
  if (champTeam === baseTeam) return true;
  for (const s of state.entities) {
    if (s.structureType === 'gate' && s.team === baseTeam && s.gateOrder === 1 && !s.alive) return true;
  }
  return false;
}

function clampChampion(state: MatchState, e: Entity): void {
  const p: Vec2 = { x: e.x, y: e.y };
  clampToMap(p, 1);
  const enemy = (1 - e.team) as Team;
  if (!canEnterBase(state, e.team, enemy)) {
    if (enemy === 0) p.x = Math.max(p.x, BASE_LINE[0] + 0.5);
    else p.x = Math.min(p.x, BASE_LINE[1] - 0.5);
  }
  e.x = p.x;
  e.y = p.y;
}

function moveChampion(state: MatchState, e: Entity, gx: number, gy: number): boolean {
  const dx = gx - e.x;
  const dy = gy - e.y;
  const dist = D.hypot(dx, dy);
  if (dist < 0.1) return true;
  const step = Math.min(dist, e.speed * moveSpeedMult(state, e) * C.DT);
  e.x += (dx / dist) * step;
  e.y += (dy / dist) * step;
  e.facing = D.atan2(dy, dx);
  e.moving = true;
  return dist - step < 0.1;
}

function nearestEnemy(state: MatchState, hash: SpatialHash, e: Entity, x: number, y: number, r: number, allowStructures: boolean): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  hash.query(x, y, r, (o) => {
    if (o.team === e.team || !canTarget(state, e, o)) return;
    if (o.kind === 'structure' && !allowStructures) return;
    const d = D.hypot(o.x - x, o.y - y) - o.radius + (o.kind === 'structure' ? 3 : 0);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  });
  return best;
}

export function updateChampion(state: MatchState, hash: SpatialHash, e: Entity): void {
  const ch = e.champ!;
  e.moving = false;

  if (e.alive && state.tick >= C.PREP_TICKS) grantXp(state, e, C.XP_TRICKLE * C.DT);

  if (!e.alive) {
    if (state.tick >= ch.respawnAt) respawn(state, e);
    return;
  }

  for (let i = 0; i < 4; i++) if (ch.cooldowns[i] > 0) ch.cooldowns[i]--;
  if (e.attackCd > 0) e.attackCd--;

  // Regeneration: slow everywhere, fast at the fountain.
  let regen = C.CHAMPION_REGEN;
  if (inBase(e.team, e.x)) regen += e.maxHp * C.FOUNTAIN_REGEN;
  if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + regen * C.DT);

  updateGriffon(state, e);
  if (isStunned(e)) {
    ch.recallStart = -1;
    return;
  }
  if (ch.recallStart >= 0) {
    // Recalling: stand still until the channel completes, then return to the shrine.
    if (state.tick - ch.recallStart >= C.RECALL_TICKS) {
      const home = CHAMPION_SPAWN[e.team];
      ch.recallStart = -1;
      e.x = e.px = home.x;
      e.y = e.py = home.y;
      ch.griffon.x = home.x - 1;
      ch.griffon.y = home.y - 1;
      setIdle(e);
      state.events.push({ t: 'impact', x: home.x, y: home.y, radius: 1.6, kind: 'recall', team: e.team });
    }
    return;
  }

  const spear = spearActive(state, e);
  const def = CHAMPIONS[ch.defId];
  e.range = spear ? 2.0 : Math.max(1.5, def.range * (1 + planeMod(state, e, 'range')));

  const order = ch.order;
  if (order.type === 'move') {
    if (moveChampion(state, e, order.x, order.y)) {
      const next = ch.queue.shift();
      if (next) ch.order = { type: 'move', x: next.x, y: next.y };
      else setIdle(e);
    }
  } else if (order.type === 'attack') {
    const t = state.entityById.get(order.targetId);
    if (!t || !canTarget(state, e, t)) {
      setIdle(e);
    } else if (edgeDistance(e, t) <= e.range) {
      basicAttack(state, hash, e, t);
    } else {
      moveChampion(state, e, t.x, t.y);
    }
  } else {
    // Idle: auto-attack nearby enemies, leashed to where the champion stopped.
    const reach = Math.max(e.range, 3) + 1.5;
    let t = state.entityById.get(e.targetId);
    if (!t || !canTarget(state, e, t) || D.hypot(t.x - ch.idleX, t.y - ch.idleY) > reach + 2) {
      t = nearestEnemy(state, hash, e, e.x, e.y, reach, true) ?? undefined;
      e.targetId = t ? t.id : -1;
    }
    if (t) {
      if (edgeDistance(e, t) <= e.range) basicAttack(state, hash, e, t);
      else moveChampion(state, e, t.x, t.y);
    } else if (D.hypot(e.x - ch.idleX, e.y - ch.idleY) > 0.5) {
      moveChampion(state, e, ch.idleX, ch.idleY);
    }
  }
  clampChampion(state, e);
}

function setIdle(e: Entity): void {
  const ch = e.champ!;
  ch.order = { type: 'idle' };
  ch.idleX = e.x;
  ch.idleY = e.y;
  e.targetId = -1;
}

function respawn(state: MatchState, e: Entity): void {
  const ch = e.champ!;
  const pos = CHAMPION_SPAWN[e.team];
  e.alive = true;
  e.x = e.px = pos.x;
  e.y = e.py = pos.y;
  e.hp = e.maxHp;
  e.statuses = [];
  e.shields = [];
  e.targetId = -1;
  ch.invulnerableUntil = state.tick + C.SPAWN_INVULN;
  ch.griffon.x = pos.x - 1;
  ch.griffon.y = pos.y - 1;
  setIdle(e);
  state.events.push({ t: 'spawn', id: e.id });
}

function basicAttack(state: MatchState, hash: SpatialHash, e: Entity, t: Entity): void {
  e.facing = D.atan2(t.y - e.y, t.x - e.x);
  if (e.attackCd > 0) return;
  const ch = e.champ!;
  const def = CHAMPIONS[ch.defId];
  ch.invulnerableUntil = Math.min(ch.invulnerableUntil, state.tick);
  e.attackCd = Math.max(1, Math.round(e.attackInterval / attackSpeedMult(state, e)));
  e.lastAttackTick = state.tick;
  e.lastCombatTick = state.tick;
  if (spearActive(state, e)) {
    state.events.push({ t: 'attack', from: e.id, to: t.id, ranged: false });
    const legend = ch.talents[3] === 0; // Legend of the Spear
    const spearMult = (legend ? 1.5 : 1.3) * (1 + C.ULT_RANK_POWER * 0.5 * (Math.max(1, ch.ranks[3]) - 1));
    const dealt = dealDamage(state, e, t, e.damage, 'kinetic', { fromChampion: true, bonusMult: spearMult });
    if (ch.talents[1] === 0 && dealt > 0) heal(state, e, dealt * 0.35, e.owner);
    let extra = legend ? 4 : 2;
    hash.query(t.x, t.y, 1.6, (o) => {
      if (extra <= 0 || o === t || o.team === e.team || o.kind === 'structure' || !canTarget(state, e, o)) return;
      extra--;
      dealDamage(state, e, o, e.damage * 0.6, 'kinetic', { fromChampion: true, bonusMult: spearMult });
    });
    return;
  }
  state.events.push({ t: 'attack', from: e.id, to: t.id, ranged: true });
  state.projectiles.push({
    id: state.nextId++, team: e.team, sourceId: e.id, owner: e.owner, targetId: t.id,
    x: e.x, y: e.y, px: e.x, py: e.y, speed: 18, damage: e.damage, damageType: def.damageType,
    visual: def.projectile, fromChampion: true, isAbility: false, chain: 0, chainFactor: 0, hitIds: [], splash: 0,
  });
}

function updateGriffon(state: MatchState, e: Entity): void {
  const ch = e.champ!;
  if (ch.defId !== 'ruehnar') return;
  const g = ch.griffon;
  g.px = g.x;
  g.py = g.y;
  let tx: number;
  let ty: number;
  let speed: number;
  if (g.diveUntil > state.tick) {
    tx = g.diveX;
    ty = g.diveY;
    speed = 22;
  } else {
    tx = e.x - D.cos(e.facing) * 1.4 + D.sin(e.facing) * 0.9;
    ty = e.y - D.sin(e.facing) * 1.4 - D.cos(e.facing) * 0.9;
    speed = Math.max(6, D.hypot(tx - g.x, ty - g.y) * 3);
  }
  const dx = tx - g.x;
  const dy = ty - g.y;
  const d = D.hypot(dx, dy);
  if (d > 0.01) {
    const step = Math.min(d, speed * C.DT);
    g.x += (dx / d) * step;
    g.y += (dy / d) * step;
  }
}

// ── Orders ──────────────────────────────────────────────────────────────────

export function orderMove(state: MatchState, e: Entity, x: number, y: number, queue: boolean): void {
  const ch = e.champ!;
  ch.recallStart = -1;
  const p = { x, y };
  clampToMap(p, 1);
  if (queue && ch.order.type === 'move') {
    if (ch.queue.length < 4) ch.queue.push(p);
    return;
  }
  ch.queue = [];
  ch.order = { type: 'move', x: p.x, y: p.y };
  void state;
}

export function orderAttack(e: Entity, targetId: number): void {
  e.champ!.recallStart = -1;
  e.champ!.order = { type: 'attack', targetId };
  e.champ!.queue = [];
  e.targetId = targetId;
}

export function orderStop(e: Entity): void {
  e.champ!.queue = [];
  e.champ!.recallStart = -1;
  setIdle(e);
}

/** Recall: channel for a few seconds (damage, stuns and new orders cancel it), then return to the shrine. */
export function orderRecall(state: MatchState, e: Entity): string | null {
  const ch = e.champ!;
  if (!e.alive) return 'champion is dead';
  if (ch.recallStart >= 0) return 'already recalling';
  if (isStunned(e)) return 'stunned';
  ch.queue = [];
  setIdle(e);
  ch.recallStart = state.tick;
  state.events.push({ t: 'telegraph', x: e.x, y: e.y, radius: 1.2, ticks: C.RECALL_TICKS, team: e.team, kind: 'recall' });
  return null;
}

/** Gold to summon (or re-summon) a Commander-mode champion. */
export function commanderCost(e: Entity): number {
  return C.COMMANDER_COST + C.COMMANDER_COST_PER_LEVEL * (e.champ!.level - 1);
}

export function summonError(state: MatchState, p: Player, e: Entity): string | null {
  if (!p.commander) return 'not a commander match';
  if (e.alive) return 'already in the field';
  if (state.tick < p.commanderReadyAt) return 'regrouping';
  if (p.gold < commanderCost(e)) return 'not enough gold';
  return null;
}

/** Commander mode: pay to bring the champion onto the field at the shrine. */
export function summonCommander(state: MatchState, p: Player, e: Entity): string | null {
  const err = summonError(state, p, e);
  if (err) return err;
  const cost = commanderCost(e);
  p.gold -= cost;
  p.stats.goldSpent += cost;
  respawn(state, e);
  state.events.push({ t: 'commander', player: p.index, x: e.x, y: e.y });
  return null;
}

// ── Abilities ───────────────────────────────────────────────────────────────

/** Validates and performs a cast. Returns an error string on rejection. */
export function castAbility(state: MatchState, hash: SpatialHash, e: Entity, slot: number, x: number, y: number, targetId: number): string | null {
  const ch = e.champ!;
  if (!e.alive) return 'champion is dead';
  if (slot < 0 || slot > 3) return 'invalid slot';
  if (ch.cooldowns[slot] > 0) return 'on cooldown';
  ch.recallStart = -1;
  if (ch.ranks[slot] <= 0) return slot === 3 ? `ultimate is learned at level ${C.ULT_RANK_LEVELS[0]}` : 'not learned';
  if (isStunned(e)) return 'stunned';
  const def = CHAMPIONS[ch.defId];
  const ab = def.abilities[slot];

  // Clamp point targets to range rather than rejecting.
  let px = x;
  let py = y;
  if (ab.targeting === 'point' || ab.targeting === 'direction') {
    const dx = x - e.x;
    const dy = y - e.y;
    const d = D.hypot(dx, dy);
    const range = ab.targeting === 'point' ? ab.range : Math.max(d, 0.01);
    if (d > range && d > 0) {
      px = e.x + (dx / d) * range;
      py = e.y + (dy / d) * range;
    }
    const p = { x: px, y: py };
    clampToMap(p, 1);
    px = p.x;
    py = p.y;
  }
  let ally: Entity = e;
  if (ab.targeting === 'ally') {
    const t = state.entityById.get(targetId);
    if (t && t.alive && t.team === e.team && t.kind !== 'structure' && D.hypot(t.x - e.x, t.y - e.y) <= ab.range + t.radius + 0.5) ally = t;
  }

  const ap = abilityPower(e) * rankPower(ch, slot);
  let cooldown = C.sec(rankCooldown(ch, slot, ab.cooldown));

  if (ch.defId === 'aaren') {
    if (slot < 3) {
      if (ch.workshopReady) {
        cooldown = Math.max(0, cooldown - C.sec(2));
        ch.workshopReady = false;
      }
      ch.gadgetCount++;
      if (ch.gadgetCount >= 3 && state.tick - ch.workshopLastTick >= C.sec(10)) {
        ch.gadgetCount = 0;
        ch.workshopReady = true;
        ch.workshopLastTick = state.tick;
      }
    }
    castAaren(state, e, slot, px, py, ally, ap);
  } else {
    castRuehnar(state, hash, e, slot, px, py, ally, ap);
    griffonStrike(state, hash, e, ap);
  }

  ch.cooldowns[slot] = cooldown;
  ch.invulnerableUntil = Math.min(ch.invulnerableUntil, state.tick);
  ch.lastCastSlot = slot;
  ch.lastCastTick = state.tick;
  const tx = ab.targeting === 'ally' ? ally.x : px;
  const ty = ab.targeting === 'ally' ? ally.y : py;
  state.events.push({ t: 'cast', id: e.id, slot, ability: ab.id, x: e.x, y: e.y, tx, ty });
  if (ab.targeting !== 'none') e.facing = D.atan2(ty - e.y, tx - e.x) || e.facing;
  return null;
}

function laneNear(y: number): Lane {
  return Math.abs(y - LANE_Y[0]) < Math.abs(y - LANE_Y[1]) ? 0 : 1;
}

function castAaren(state: MatchState, e: Entity, slot: number, x: number, y: number, ally: Entity, ap: number): void {
  const ch = e.champ!;
  switch (slot) {
    case 0: {
      // Max one turret (Twin Turrets: two); the oldest is recalled.
      const max = ch.talents[0] === 0 ? 2 : 1;
      const mine = state.entities.filter((o) => o.alive && o.defId === 'aaren_turret' && o.owner === e.owner).sort((a, b) => a.spawnTick - b.spawnTick);
      while (mine.length >= max) kill(state, mine.shift()!);
      const turret = spawnUnit(state, UNITS.aaren_turret, e.owner, x, y, laneNear(y), { summoned: true, lifetimeTicks: C.sec(12) });
      turret.damage = 42 * ap;
      if (ch.talents[2] === 0) {
        // Overcharged Coils
        turret.attackInterval = Math.max(1, Math.round(turret.attackInterval / 1.3));
        turret.maxHp += 150;
        turret.hp += 150;
      }
      turret.faction = e.faction === 'neutral' ? 'karrnath' : e.faction;
      break;
    }
    case 1: {
      state.zones = state.zones.filter((z) => !(z.kind === 'shield_projector' && z.owner === e.owner));
      state.zones.push({
        id: state.nextId++, kind: 'shield_projector', team: e.team, owner: e.owner, sourceId: e.id, x, y, radius: 3,
        start: state.tick, until: state.tick + C.sec(6), amount: 100 * ap * (ch.talents[0] === 1 ? 0.7 : 1) * (ch.talents[2] === 1 ? 1.5 : 1), touched: [],
        nextPulse: ch.talents[0] === 1 ? state.tick + C.sec(2) : 0, variant: ch.talents[0] === 1 ? 'pulse' : undefined,
      });
      break;
    }
    case 2: {
      const total = (120 + (ally.construct ? 30 : 0)) * ap;
      const ticks = C.sec(3);
      addStatus(ally, { key: 'repair_drone', until: state.tick + ticks, healPerTick: total / ticks, sourceId: e.id });
      if (ch.talents[1] === 1) {
        // Drone Swarm: two more drones peel off to the most injured allies near the target.
        const extra = state.entities
          .filter((o) => o.alive && o !== ally && o.team === e.team && o.kind !== 'structure' && o.hp < o.maxHp && D.hypot(o.x - ally.x, o.y - ally.y) <= 4)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
          .slice(0, 2);
        for (const o of extra) {
          addStatus(o, { key: 'repair_drone', until: state.tick + ticks, healPerTick: (total * 0.6) / ticks, sourceId: e.id });
          state.events.push({ t: 'chain', from: ally.id, to: o.id });
        }
      }
      break;
    }
    case 3: {
      const grand = ch.talents[3] === 0; // Grand Tapestry
      const dur = C.sec(grand ? 12 : 8);
      state.zones.push({
        id: state.nextId++, kind: 'tapestry_array', team: e.team, owner: e.owner, sourceId: e.id, x: e.x, y: e.y, radius: grand ? 7 : 5,
        start: state.tick, until: state.tick + dur, amount: 40 * ap, touched: [], nextPulse: state.tick,
        variant: ch.talents[1] === 0 ? 'zap' : undefined,
      });
      break;
    }
  }
}

function inCone(e: Entity, o: Entity, dir: number, range: number, half: number): boolean {
  const dx = o.x - e.x;
  const dy = o.y - e.y;
  const d = D.hypot(dx, dy);
  if (d - o.radius > range) return false;
  if (d < 0.5) return true;
  let a = D.atan2(dy, dx) - dir;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return Math.abs(a) <= half;
}

function castRuehnar(state: MatchState, hash: SpatialHash, e: Entity, slot: number, x: number, y: number, ally: Entity, ap: number): void {
  const ch = e.champ!;
  switch (slot) {
    case 0: {
      const dir = D.atan2(y - e.y, x - e.x);
      const { range, half } = refrainCone(state, e);
      if (spearActive(state, e)) {
        const victims: Entity[] = [];
        hash.query(e.x, e.y, range, (o) => {
          if (o.team !== e.team && o.kind !== 'structure' && canTarget(state, e, o) && inCone(e, o, dir, range, half)) victims.push(o);
        });
        for (const o of victims) dealDamage(state, e, o, 100 * ap, 'kinetic', { ability: true, fromChampion: true });
        state.events.push({ t: 'cone', x: e.x, y: e.y, dir, range, halfAngle: half, kind: 'spear_sweep', team: e.team });
      } else {
        const victims: Entity[] = [];
        const allies: Entity[] = [e];
        hash.query(e.x, e.y, range, (o) => {
          if (o.kind === 'structure' || !inCone(e, o, dir, range, half)) return;
          if (o.team === e.team) {
            if (o !== e) allies.push(o);
          } else if (canTarget(state, e, o)) victims.push(o);
        });
        for (const o of victims) dealDamage(state, e, o, 80 * ap, 'arcane', { ability: true, fromChampion: true });
        for (const a of allies) addStatus(a, { key: 'lores_refrain', until: state.tick + C.sec(3), attackSpeed: 0.1 });
        state.events.push({ t: 'cone', x: e.x, y: e.y, dir, range, halfAngle: half, kind: 'lores_refrain', team: e.team });
        if (ch.talents[0] === 0) {
          // Echoing Verse: the song rebounds where the cone ends.
          const ex = e.x + D.cos(dir) * (range - 2);
          const ey = e.y + D.sin(dir) * (range - 2);
          const delay = C.sec(0.8);
          state.delayed.push({
            id: state.nextId++, at: state.tick + delay, team: e.team, sourceId: e.id, owner: e.owner, x: ex, y: ey, radius: 2.6,
            damage: 80 * 0.6 * ap, damageType: 'arcane', kind: 'refrain_echo', fromChampion: true, isAbility: true, hitsStructures: false,
          });
          state.events.push({ t: 'telegraph', x: ex, y: ey, radius: 2.6, ticks: delay, team: e.team, kind: 'refrain_echo' });
        }
      }
      break;
    }
    case 1: {
      heal(state, ally, 115 * ap, e.owner);
      ally.statuses = ally.statuses.filter((s) => !s.slow);
      if (ch.talents[3] === 1) {
        // Anthem of Heroes
        addShield(state, ally, 'anthem', 120 * ap, C.sec(4), e.owner);
        addStatus(ally, { key: 'anthem', until: state.tick + C.sec(4), attackSpeed: 0.2 });
      }
      if (ch.talents[0] === 1) {
        // Rallying Ballad: the whole group around the target.
        hash.query(ally.x, ally.y, 3.5, (o) => {
          if (o === ally || o.team !== e.team || o.kind === 'structure' || !o.alive) return;
          if (D.hypot(o.x - ally.x, o.y - ally.y) > 3.5) return;
          heal(state, o, 115 * 0.6 * ap, e.owner);
          o.statuses = o.statuses.filter((s) => !s.slow);
        });
        state.events.push({ t: 'impact', x: ally.x, y: ally.y, radius: 3.5, kind: 'ballad', team: e.team });
      }
      break;
    }
    case 2: {
      const delay = C.sec(0.5);
      ch.griffon.diveUntil = state.tick + delay;
      ch.griffon.diveX = x;
      ch.griffon.diveY = y;
      const radius = 2;
      const talon = ch.talents[1] === 1;
      state.delayed.push({
        id: state.nextId++, at: state.tick + delay, team: e.team, sourceId: e.id, owner: e.owner, x, y, radius,
        damage: 115 * ap, damageType: 'kinetic', kind: 'griffon_dive', fromChampion: true, isAbility: true,
        slow: talon ? undefined : { value: 0.25, ticks: C.sec(2) }, stun: talon ? C.sec(1) : undefined, hitsStructures: false,
      });
      if (talon) ch.griffon.strikeReadyAt = state.tick; // Talon Strike: the griffon is ready to strike again
      state.events.push({ t: 'telegraph', x, y, radius, ticks: delay, team: e.team, kind: 'griffon_dive' });
      break;
    }
    case 3: {
      const dur = C.sec(12 + (ch.talents[1] === 0 ? 3 : 0)); // Unbroken Resolve: +3s and lifesteal
      ch.spearUntil = state.tick + dur;
      addStatus(e, { key: 'spear_of_resolve', until: state.tick + dur, moveSpeed: 0.25 });
      break;
    }
  }
}

function griffonStrike(state: MatchState, hash: SpatialHash, e: Entity, ap: number): void {
  const ch = e.champ!;
  if (state.tick < ch.griffon.strikeReadyAt) return;
  const t = nearestEnemy(state, hash, e, e.x, e.y, 7, false);
  if (!t) return;
  const hunter = ch.talents[2] === 1; // Sky Hunter
  ch.griffon.strikeReadyAt = state.tick + C.sec(hunter ? 3 : 6);
  dealDamage(state, e, t, (hunter ? 60 : 30) * ap, 'kinetic', { ability: true, fromChampion: true });
  state.events.push({ t: 'griffon_strike', champ: e.id, target: t.id });
}

// ── Zones (projector, array, overclock) ─────────────────────────────────────

export function updateZones(state: MatchState, hash: SpatialHash): void {
  if (!state.zones.length) return;
  state.zones = state.zones.filter((z) => z.until > state.tick);
  for (const z of state.zones) {
    const pulse = z.kind === 'tapestry_array' && state.tick >= z.nextPulse;
    if (pulse) z.nextPulse = state.tick + C.sec(3);
    // Pulse Emitter: the projector forgets who it shielded every 2s, so everyone inside is topped up again.
    if (z.kind === 'shield_projector' && z.variant === 'pulse' && state.tick >= z.nextPulse) {
      z.touched = [];
      z.nextPulse = state.tick + C.sec(2);
    }
    // Storm Lattice: each array pulse zaps enemies inside.
    if (pulse && z.variant === 'zap') {
      const src = state.entityById.get(z.sourceId) ?? null;
      const foes: Entity[] = [];
      hash.query(z.x, z.y, z.radius, (o) => {
        if (o.team === z.team || o.kind === 'structure' || !o.alive || D.hypot(o.x - z.x, o.y - z.y) > z.radius) return;
        foes.push(o);
      });
      for (const o of foes) {
        dealDamage(state, src, o, 70, 'arcane', { ability: true, fromChampion: true, owner: z.owner });
        if (src) state.events.push({ t: 'chain', from: src.id, to: o.id });
      }
    }
    hash.query(z.x, z.y, z.radius, (o) => {
      if (o.team !== z.team || o.kind === 'structure' || !o.alive) return;
      if (D.hypot(o.x - z.x, o.y - z.y) > z.radius) return;
      switch (z.kind) {
        case 'shield_projector':
          if (!z.touched.includes(o.id)) {
            z.touched.push(o.id);
            addShield(state, o, 'shield_projector', z.amount, C.sec(6), z.owner);
          }
          break;
        case 'tapestry_array':
          addStatus(o, { key: 'tapestry_array', until: state.tick + 2, attackSpeed: 0.15 });
          if (pulse) addShield(state, o, 'tapestry_array', z.amount, C.sec(3), z.owner);
          break;
        case 'overclock':
          if (o.kind === 'unit') {
            addStatus(o, { key: 'overclock', until: z.until, attackSpeed: 0.45, damageOut: 0.25, moveSpeed: 0.2 });
            if (!z.touched.includes(o.id)) {
              z.touched.push(o.id);
              addShield(state, o, 'overclock', 120, z.until - state.tick, z.owner);
            }
          }
          break;
      }
    });
  }
}
