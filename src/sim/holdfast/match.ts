// The Holdfast simulation: one call to stepHoldfast() advances the match by one 20 Hz tick.
//
// A wave is a build phase (place, upgrade and sell fighters, hire miners, send raiders, upgrade the Bastion) and a
// battle phase (the wave and the opponent's raiders attack each lane; fighters fight on their own). After every
// battle the fighters stand back on their tiles at full health. A creature that gets past them has leaked: its
// bounty is split between the opponent and the leaker on a curve that steepens from wave 10, and it attacks the
// Bastion. A player whose Bastion falls loses; if both stand after wave 21, the healthier Bastion wins.
//
// Combat (damage, statuses, projectiles, troop abilities) is the Castle Fight code: Holdfast only adds the board,
// the phases, the economy and its own unit behaviour.
import { HF_FIGHTERS, HF_ROSTER, type HfFighterDef } from '../../content/holdfast/fighters';
import {
  BOSS_DAMAGE_BOUNTY,
  HF_RAIDER_BY_ID,
  HF_WAVES,
  creatureBounty,
  raiderCreature,
  waveCreature,
  type HfCreatureDef,
} from '../../content/holdfast/waves';
import type { UnitDef } from '../../content/units';
import {
  AAREN_CONSTRUCT_HP,
  BALLAD_HEAL,
  BALLAD_SECONDS,
  BALLAD_SPEED,
  BALLAD_TARGETS,
  BOON,
  BOON_OFFER,
  BOON_WAVE,
  DEFAULT_COMMANDER,
  HF_BOONS,
  HF_BOON_BY_ID,
  RUEHNAR_AURA_RADIUS,
  RUEHNAR_AURA_SPEED,
  turretDef,
  type HfBoonId,
} from '../../content/holdfast/commanders';
import { nextRandom } from '../rng';
import * as C from '../constants';
import { addStatus, canTarget, dealDamage, edgeDistance, isStunned, tickStatuses } from '../combat';
import * as D from '../dmath';
import { SpatialHash } from '../spatial';
import { aggroFor, baseEntity } from '../state';
import type { Command, Entity, MatchState, Player, Team } from '../types';
import { acquireTarget, moveToward, performAttack, separate, updateDelayed, updateProjectiles, updateStructure, updateUnitAbility } from '../units';
import * as H from './constants';
import { BASTION_Y, LANE_CX, LANE_HALF, LEAK_Y, SPAWN_Y, bastionPos, gridToWorld, inGrid, overlaps } from './layout';
import type { HfCommand, HfConfig, HfFighter, HfPlayer, HfState, HfWaveStats } from './types';

// ── Unit definitions by entity defId ───────────────────────────────────────

const creatureDefs = new Map<string, HfCreatureDef | UnitDef>();

/** The fighter or creature definition behind a Holdfast entity. */
export function hfUnitDef(defId: string): HfFighterDef | HfCreatureDef | UnitDef | undefined {
  return HF_FIGHTERS[defId] ?? creatureDefs.get(defId);
}

// ── Setup ───────────────────────────────────────────────────────────────────

function newWaveStats(wave: number): HfWaveStats {
  return { wave, value: 0, income: 0, miners: 0, leaked: 0, leakGoldLost: 0, leakGoldGained: 0, raidsSent: 0, bastionHp: 0 };
}

export function createHoldfast(config: HfConfig): MatchState {
  if (config.players.length !== 2) throw new Error('Holdfast is 1v1.');
  const state: MatchState = {
    tick: 0,
    seed: config.seed,
    rngState: config.seed | 0,
    nextId: 1,
    entities: [],
    entityById: new Map(),
    projectiles: [],
    delayed: [],
    zones: [],
    anchors: [],
    manifestEnabled: false,
    manifest: null,
    nextManifestTick: Infinity,
    manifestPlanes: [],
    manifestLastSite: -1,
    players: [],
    teams: [
      { buffKind: null, reinforceNext: false, buffUntil: 0, pendingBuffChoice: -1, anchorsCaptured: 0, gatesLost: 0 },
      { buffKind: null, reinforceNext: false, buffUntil: 0, pendingBuffChoice: -1, anchorsCaptured: 0, gatesLost: 0 },
    ],
    pending: [],
    commandLog: [],
    rejected: [],
    events: [],
    result: null,
    nextAnchorTick: Infinity,
    anchorSide: 0,
    mode: 'holdfast',
  };
  const hf: HfState = {
    phase: 'build',
    wave: 1,
    phaseStart: 0,
    phaseEnd: H.FIRST_BUILD_TICKS,
    hasted: false,
    players: [],
    creatures: new Map(),
    nextFighterId: 1,
    boonOffer: [],
  };
  state.hf = hf;
  config.players.forEach((pc, i) => {
    const p: Player = {
      index: i,
      team: i as Team,
      faction: pc.faction,
      champion: pc.faction === 'karrnath' ? 'aaren' : 'ruehnar',
      championEntity: -1,
      isBot: pc.isBot,
      botDifficulty: pc.botDifficulty ?? 'normal',
      gold: H.STARTING_GOLD,
      tier: 1,
      buildings: [],
      soulCharges: 0,
      soulDeaths: 0,
      keystoneReadyAt: Infinity,
      armory: { weapons: 0, armor: 0 },
      retinue: [],
      doctrines: [],
      commander: false,
      commanderReadyAt: 0,
      heroPower: 1,
      stats: { goldSpent: 0, goldEarned: 0, unitsSpawned: 0, unitsLost: 0, troopDamage: 0, championDamage: 0, healing: 0, shielding: 0, structureDamage: 0, anchorsCaptured: 0, capSkipped: 0, lastHits: 0 },
    };
    state.players.push(p);
    const pos = bastionPos(i);
    const bastion = baseEntity(state, {
      kind: 'structure',
      structureType: 'nexus',
      defId: 'hf_bastion',
      team: p.team,
      owner: i,
      faction: pc.faction,
      x: pos.x,
      y: pos.y,
      facing: -Math.PI / 2,
      radius: 1.8,
      hp: H.BASTION_HP,
      maxHp: H.BASTION_HP,
      armor: 'structure',
      damage: H.BASTION_DAMAGE,
      damageType: 'true',
      attackInterval: C.sec(1),
      range: H.BASTION_RANGE,
    });
    hf.players.push({
      shards: 0,
      shardProgress: 0,
      miners: H.STARTING_MINERS,
      income: H.STARTING_INCOME,
      fighters: [],
      raidsNow: [],
      raidsNext: [],
      bastionId: bastion.id,
      bastionLevels: { attack: 0, walls: 0 },
      ready: false,
      shardsSpentThisWave: 0,
      waveStats: [],
      current: newWaveStats(1),
      commander: pc.commander ?? DEFAULT_COMMANDER[pc.faction] ?? 'aaren',
      abilityWave: 0,
      turretAt: null,
      turretId: -1,
      boon: null,
    });
  });
  return state;
}

// ── Queries used by the HUD and bots ────────────────────────────────────────

export function fighterValue(hp: HfPlayer): number {
  let v = 0;
  for (const f of hp.fighters) v += f.invested;
  return v;
}

/** The fighter value the next wave calls for: the wave itself plus a margin for the opponent's saved shards. */
export function recommendedValue(state: MatchState, player: number): number {
  const hf = state.hf!;
  const foe = hf.players[1 - player];
  return H.waveValue(hf.wave) + Math.round(0.6 * foe.shards);
}

export function placeError(state: MatchState, player: number, defId: string, hx: number, hy: number): string | null {
  const p = state.players[player];
  const def = HF_FIGHTERS[defId];
  if (!def || def.upgradeOf || !HF_ROSTER[p.faction].includes(defId)) return 'not in your roster';
  if (!inGrid(hx, hy)) return 'outside the grid';
  if (tileTaken(state, player, hx, hy)) return 'tile taken';
  if (p.gold < def.cost) return 'not enough gold';
  return null;
}

function tileTaken(state: MatchState, player: number, hx: number, hy: number): boolean {
  const hp = state.hf!.players[player];
  if (hp.fighters.some((f) => overlaps(f.hx, f.hy, hx, hy))) return true;
  return !!hp.turretAt && overlaps(hp.turretAt.hx, hp.turretAt.hy, hx, hy);
}

/** Why the commander's active ability can't be used now (null if it can). Aaren's turret needs a free tile. */
export function commanderError(state: MatchState, player: number, hx?: number, hy?: number): string | null {
  const hf = state.hf!;
  const hp = hf.players[player];
  if (hf.phase === 'over') return 'the match is over';
  if (hp.commander === 'none') return 'no commander';
  if (hp.abilityWave === hf.wave) return 'already used this wave';
  if (hp.commander === 'ruehnar') {
    if (hf.phase !== 'battle') return 'use it during a battle';
    return null;
  }
  if (hx === undefined || hy === undefined) return 'choose a tile';
  if (!inGrid(hx, hy)) return 'outside the grid';
  if (tileTaken(state, player, hx, hy)) return 'tile taken';
  if (hf.phase === 'battle') {
    // During a battle the turret goes up at once: not on top of a fighter that has moved off its tile either.
    const pos = gridToWorld(player, hx, hy);
    for (const e of state.entities) if (e.alive && e.kind === 'unit' && e.owner === player && !hf.creatures.has(e.id) && Math.hypot(e.x - pos.x, e.y - pos.y) < 1.2) return 'tile taken';
  }
  return null;
}

/** Why a boon can't be chosen (null if it can). */
export function boonError(state: MatchState, player: number, boonId: string, fighterId?: number): string | null {
  const hf = state.hf!;
  const hp = hf.players[player];
  if (!hf.boonOffer.length) return 'no boons on offer yet';
  if (hp.boon) return 'boon already chosen';
  if (!hf.boonOffer.includes(boonId as HfBoonId)) return 'not on offer';
  if (HF_BOON_BY_ID[boonId].targeted && !hp.fighters.some((f) => f.id === fighterId)) return 'choose one of your fighters';
  return null;
}

export function upgradeError(state: MatchState, player: number, fighterId: number): string | null {
  const f = state.hf!.players[player].fighters.find((x) => x.id === fighterId);
  if (!f) return 'no such fighter';
  const to = HF_FIGHTERS[f.defId].upgradeTo;
  if (!to) return 'fully upgraded';
  if (state.players[player].gold < HF_FIGHTERS[to].cost) return 'not enough gold';
  return null;
}

export function sellRefund(state: MatchState, f: HfFighter): number {
  const hf = state.hf!;
  if (f.placedWave === hf.wave && hf.phase === 'build') return f.invested;
  const k = hf.players.find((hp) => hp.fighters.includes(f))?.boon === 'pawnbroker' ? BOON.pawnbroker : H.SELL_REFUND;
  return Math.floor(f.invested * k);
}

// ── Fighters ────────────────────────────────────────────────────────────────

function spawnFighter(state: MatchState, player: number, f: HfFighter): Entity {
  const p = state.players[player];
  const hp = state.hf!.players[player];
  const def = HF_FIGHTERS[f.defId];
  const pos = gridToWorld(player, f.hx, f.hy);
  let maxHp = def.hp;
  if (hp.commander === 'aaren' && def.construct) maxHp *= 1 + AAREN_CONSTRUCT_HP;
  if (hp.boon === 'ironhide') maxHp *= 1 + BOON.ironhide;
  if (f.boon === 'titan') maxHp += BOON.titanHp;
  maxHp = Math.round(maxHp);
  const e = baseEntity(state, {
    kind: 'unit',
    defId: def.id,
    team: p.team,
    owner: player,
    faction: p.faction,
    x: pos.x,
    y: pos.y,
    facing: -Math.PI / 2,
    radius: def.radius,
    hp: maxHp,
    maxHp,
    armor: def.armor,
    role: def.role,
    damage: def.damage,
    damageType: def.damageType,
    attackInterval: C.sec(def.interval),
    attackCd: C.sec(0.3),
    range: def.range,
    aggro: H.FIGHTER_AGGRO,
    speed: def.speed,
    construct: def.construct,
    abilityReadyAt: state.tick + (def.ability && 'every' in def.ability ? C.sec(def.ability.every * 0.5) : 0),
  });
  f.entityId = e.id;
  // Lasting boons ride on the fighter as permanent statuses (it is recreated each wave, so they are re-applied).
  if (f.boon === 'overcharge') addStatus(e, { key: 'boon_overcharge', until: Infinity, damageOut: BOON.overcharge });
  if (hp.boon === 'warcry') addStatus(e, { key: 'boon_warcry', until: Infinity, damageOut: BOON.warcry });
  if (hp.boon === 'quickening') addStatus(e, { key: 'boon_quickening', until: Infinity, attackSpeed: BOON.quickening });
  return e;
}

function removeEntity(state: MatchState, id: number): void {
  const e = state.entityById.get(id);
  if (!e) return;
  e.alive = false;
  state.entityById.delete(id);
  state.entities.splice(state.entities.indexOf(e), 1);
}

/** Every fighter back on its tile at full health. */
function resetFighters(state: MatchState): void {
  state.hf!.players.forEach((hp, i) => {
    for (const f of hp.fighters) {
      removeEntity(state, f.entityId);
      spawnFighter(state, i, f);
    }
  });
}

// ── Commands ────────────────────────────────────────────────────────────────

function spend(p: Player, gold: number): void {
  p.gold -= gold;
  p.stats.goldSpent += gold;
}

function earn(state: MatchState, player: number, gold: number): void {
  if (gold <= 0) return;
  const p = state.players[player];
  p.gold += gold;
  p.stats.goldEarned += gold;
}

function applyCommand(state: MatchState, cmd: Command): string | null {
  const hf = state.hf!;
  if (!cmd.type.startsWith('hf_')) return 'not a Holdfast command';
  const c = cmd as HfCommand;
  const p = state.players[c.player];
  const hp = hf.players[c.player];
  if (!p || !hp) return 'unknown player';
  switch (c.type) {
    case 'hf_place': {
      const err = placeError(state, c.player, c.defId, c.hx, c.hy);
      if (err) return err;
      const def = HF_FIGHTERS[c.defId];
      spend(p, def.cost);
      const f: HfFighter = { id: hf.nextFighterId++, defId: def.id, hx: c.hx, hy: c.hy, invested: def.cost, placedWave: hf.wave, entityId: -1 };
      hp.fighters.push(f);
      // Placed during a battle, it joins from the next wave.
      if (hf.phase === 'build') spawnFighter(state, c.player, f);
      return null;
    }
    case 'hf_upgrade': {
      const err = upgradeError(state, c.player, c.fighterId);
      if (err) return err;
      const f = hp.fighters.find((x) => x.id === c.fighterId)!;
      const to = HF_FIGHTERS[f.defId].upgradeTo!;
      if (c.to !== to) return 'wrong upgrade';
      spend(p, HF_FIGHTERS[to].cost);
      f.defId = to;
      f.invested += HF_FIGHTERS[to].cost;
      if (hf.phase === 'build') {
        f.placedWave = hf.wave;
        removeEntity(state, f.entityId);
        spawnFighter(state, c.player, f);
      }
      return null;
    }
    case 'hf_sell': {
      if (hf.phase !== 'build') return 'sell during the build phase';
      const f = hp.fighters.find((x) => x.id === c.fighterId);
      if (!f) return 'no such fighter';
      const refund = sellRefund(state, f);
      p.gold += refund;
      p.stats.goldSpent -= Math.min(p.stats.goldSpent, refund);
      removeEntity(state, f.entityId);
      hp.fighters.splice(hp.fighters.indexOf(f), 1);
      return null;
    }
    case 'hf_miner':
      if (hp.miners >= H.MINER_CAP) return 'miner cap';
      if (p.gold < H.MINER_COST) return 'not enough gold';
      spend(p, H.MINER_COST);
      hp.miners++;
      return null;
    case 'hf_raid': {
      const r = HF_RAIDER_BY_ID[c.raiderId];
      if (!r) return 'unknown raider';
      if (hp.shards < r.shards) return 'not enough shards';
      hp.shards -= r.shards;
      hp.income += hp.boon === 'warlords' ? Math.round(r.income * (1 + BOON.warlords)) : r.income;
      hp.current.raidsSent += r.shards;
      (hf.phase === 'build' ? hp.raidsNow : hp.raidsNext).push(r.id);
      return null;
    }
    case 'hf_bastion': {
      if (hf.phase !== 'build') return 'upgrade during the build phase';
      const lvl = hp.bastionLevels[c.track];
      if (lvl >= H.BASTION_MAX_LEVEL) return 'max level';
      if (hp.shards < H.BASTION_UPGRADE_COST) return 'not enough shards';
      hp.shards -= H.BASTION_UPGRADE_COST;
      hp.income += Math.round(H.BASTION_UPGRADE_COST * H.BASTION_INCOME_PER_SHARD);
      hp.bastionLevels[c.track] = lvl + 1;
      const b = state.entityById.get(hp.bastionId)!;
      if (c.track === 'attack') b.damage = bastionDamage(hf.wave, lvl + 1, hp.boon);
      else {
        const gain = Math.round(bastionBaseHp(hf.wave) * H.BASTION_WALLS_PER_LEVEL);
        b.maxHp += gain;
        b.hp += gain;
      }
      return null;
    }
    case 'hf_commander': {
      const err = commanderError(state, c.player, c.hx, c.hy);
      if (err) return err;
      hp.abilityWave = hf.wave;
      if (hp.commander === 'ruehnar') ballad(state, c.player);
      else if (hf.phase === 'battle') spawnTurret(state, c.player, c.hx!, c.hy!);
      else hp.turretAt = { hx: c.hx!, hy: c.hy! };
      return null;
    }
    case 'hf_boon': {
      const err = boonError(state, c.player, c.boonId, c.fighterId);
      if (err) return err;
      grantBoon(state, c.player, c.boonId as HfBoonId, c.fighterId);
      return null;
    }
    case 'hf_ready':
      if (hf.phase !== 'build') return 'not in a build phase';
      hp.ready = true;
      return null;
    default:
      return 'unknown command';
  }
}

function bastionDamage(wave: number, attackLevel: number, boon: HfBoonId | null): number {
  const base = (H.BASTION_DAMAGE + H.BASTION_DAMAGE_PER_WAVE * (wave - 1)) * (1 + H.BASTION_ATTACK_PER_LEVEL * attackLevel);
  return Math.round(base * (boon === 'ballistae' ? 1 + BOON.ballistae : 1));
}

// ── Commanders ──────────────────────────────────────────────────────────────

function spawnTurret(state: MatchState, player: number, hx: number, hy: number): void {
  const hf = state.hf!;
  const p = state.players[player];
  const def = turretDef(hf.wave);
  creatureDefs.set(def.id, def);
  const pos = gridToWorld(player, hx, hy);
  const e = baseEntity(state, {
    kind: 'unit',
    defId: def.id,
    team: p.team,
    owner: player,
    faction: p.faction,
    x: pos.x,
    y: pos.y,
    facing: -Math.PI / 2,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    armor: def.armor,
    role: def.role,
    damage: def.damage,
    damageType: def.damageType,
    attackInterval: C.sec(def.interval),
    attackCd: C.sec(0.3),
    range: def.range,
    aggro: H.FIGHTER_AGGRO,
    speed: 0,
    construct: true,
  });
  hf.players[player].turretId = e.id;
  state.events.push({ t: 'spawn', id: e.id });
}

/** Ruehnar's Inspiring Ballad: the most wounded fighters heal and attack faster for a few seconds. */
function ballad(state: MatchState, player: number): void {
  const hp = state.hf!.players[player];
  const wounded = hp.fighters
    .map((f) => state.entityById.get(f.entityId))
    .filter((e): e is Entity => !!e && e.alive && e.hp < e.maxHp)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id)
    .slice(0, BALLAD_TARGETS);
  for (const e of wounded) {
    const amount = Math.min(e.maxHp - e.hp, e.maxHp * BALLAD_HEAL);
    e.hp += amount;
    state.players[player].stats.healing += amount;
    addStatus(e, { key: 'ballad', until: state.tick + C.sec(BALLAD_SECONDS), attackSpeed: BALLAD_SPEED });
    state.events.push({ t: 'heal', id: e.id, amount });
  }
}

/** Ruehnar's passive, set at the start of each battle around the most valuable fighter. */
function ruehnarAura(state: MatchState, player: number): void {
  const hp = state.hf!.players[player];
  let best: HfFighter | null = null;
  for (const f of hp.fighters) {
    if (!state.entityById.get(f.entityId)?.alive) continue;
    if (!best || f.invested > best.invested || (f.invested === best.invested && f.id < best.id)) best = f;
  }
  if (!best) return;
  const c = state.entityById.get(best.entityId)!;
  for (const f of hp.fighters) {
    const e = state.entityById.get(f.entityId);
    if (e?.alive && Math.hypot(e.x - c.x, e.y - c.y) <= RUEHNAR_AURA_RADIUS + 0.01) addStatus(e, { key: 'ruehnar_aura', until: Infinity, attackSpeed: RUEHNAR_AURA_SPEED });
  }
}

// ── Boons ───────────────────────────────────────────────────────────────────

/** Three different boons from the pool, the same for both players. */
function offerBoons(state: MatchState): void {
  const pool = HF_BOONS.map((b) => b.id);
  const offer: HfBoonId[] = [];
  while (offer.length < BOON_OFFER) offer.push(pool.splice(Math.floor(nextRandom(state) * pool.length), 1)[0]);
  state.hf!.boonOffer = offer;
}

function grantBoon(state: MatchState, player: number, id: HfBoonId, fighterId?: number): void {
  const hf = state.hf!;
  const hp = hf.players[player];
  const p = state.players[player];
  hp.boon = id;
  const bastion = state.entityById.get(hp.bastionId)!;
  switch (id) {
    case 'treasury':
      earn(state, player, BOON.treasury);
      break;
    case 'patronage':
      hp.income += BOON.patronage;
      break;
    case 'shard_rush':
      hp.shards += BOON.shardRush;
      break;
    case 'titan':
    case 'overcharge': {
      const f = hp.fighters.find((x) => x.id === fighterId)!;
      f.boon = id;
      if (hf.phase === 'build') {
        removeEntity(state, f.entityId);
        spawnFighter(state, player, f);
      }
      break;
    }
    case 'siegebreaker': {
      const foe = state.entityById.get(hf.players[1 - player].bastionId)!;
      if (foe.alive) foe.hp = Math.max(1, foe.hp * (1 - BOON.siegebreaker));
      break;
    }
    case 'guild':
      hp.miners = Math.min(H.MINER_CAP, hp.miners + BOON.guildMiners);
      hp.shards += BOON.guildShards;
      break;
    case 'bulwark': {
      const gain = Math.round(bastion.maxHp * BOON.bulwark);
      bastion.maxHp += gain;
      bastion.hp += gain;
      break;
    }
    case 'ballistae':
      bastion.damage = bastionDamage(hf.wave, hp.bastionLevels.attack, id);
      break;
    case 'ironhide':
    case 'warcry':
    case 'quickening':
      if (hf.phase === 'build') {
        for (const f of hp.fighters) {
          removeEntity(state, f.entityId);
          spawnFighter(state, player, f);
        }
      }
      break;
    case 'pawnbroker':
    case 'bounty':
    case 'warlords':
      break; // read where they apply
  }
  void p;
}

/** A player who hasn't chosen by the first battle after the offer gets the first boon that needs no target. */
function autoBoon(state: MatchState, player: number): void {
  const hf = state.hf!;
  const hp = hf.players[player];
  if (hp.boon || !hf.boonOffer.length) return;
  const untargeted = hf.boonOffer.find((id) => !HF_BOON_BY_ID[id].targeted);
  if (untargeted) return grantBoon(state, player, untargeted);
  const top = [...hp.fighters].sort((a, b) => b.invested - a.invested || a.id - b.id)[0];
  if (top) grantBoon(state, player, hf.boonOffer[0], top.id);
  else grantBoon(state, player, 'treasury');
}

function bastionBaseHp(wave: number): number {
  return H.BASTION_HP + H.BASTION_HP_PER_WAVE * (wave - 1);
}

// ── Creatures ───────────────────────────────────────────────────────────────

function spawnCreature(state: MatchState, lane: number, def: HfCreatureDef, x: number, y: number, bounty: number, sender: number, raider?: string): Entity {
  creatureDefs.set(def.id, def);
  const defender = state.players[lane];
  const e = baseEntity(state, {
    kind: 'unit',
    defId: def.id,
    team: (1 - defender.team) as Team,
    owner: sender,
    faction: 'neutral',
    x,
    y,
    facing: Math.PI / 2,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    armor: def.armor,
    role: def.role,
    damage: def.damage,
    damageType: def.damageType,
    attackInterval: C.sec(def.interval),
    attackCd: C.sec(0.5),
    range: def.range,
    aggro: aggroFor(def.range),
    speed: def.speed,
    flying: def.flying,
    abilityReadyAt: state.tick + (def.ability && 'every' in def.ability ? C.sec(def.ability.every * 0.5) : 0),
  });
  // Spread the column across the lane: each creature walks its own line toward the Bastion.
  e.slot = Math.max(-LANE_HALF + 2, Math.min(LANE_HALF - 2, x - LANE_CX[lane])) * 0.5;
  state.hf!.creatures.set(e.id, { lane, bounty, sender, leaked: false, boss: !!def.boss, raider });
  state.events.push({ t: 'spawn', id: e.id });
  return e;
}

/** A block of creatures above the grid, `perRow` across, rows stacked back toward the lane entrance. */
function formation(lane: number, index: number, total: number, startRow: number, radius: number): { x: number; y: number } {
  const perRow = Math.min(6, total);
  const row = Math.floor(index / perRow) + startRow;
  const col = index % perRow;
  const inRow = Math.min(perRow, total - Math.floor(index / perRow) * perRow);
  const gap = Math.max(1.6, radius * 2.4);
  const x = LANE_CX[lane] + (col - (inRow - 1) / 2) * gap;
  const y = Math.max(0.8, SPAWN_Y - row * 1.6);
  return { x, y };
}

function spawnWave(state: MatchState): void {
  const hf = state.hf!;
  const wave = HF_WAVES[hf.wave - 1];
  for (let lane = 0; lane < 2; lane++) {
    let row = 0;
    // Raiders lead tank-first; the scripted wave follows.
    const sender = 1 - lane;
    const raids = hf.players[sender].raidsNow;
    const raidDefs = raids.map((id) => HF_RAIDER_BY_ID[id]);
    raidDefs.sort((a, b) => b.hp - a.hp);
    let n = 0;
    const total = raidDefs.reduce((s, r) => s + r.count, 0);
    for (const r of raidDefs) {
      const def = raiderCreature(r);
      for (let k = 0; k < r.count; k++) {
        const pos = formation(lane, n++, total, row, def.radius);
        spawnCreature(state, lane, def, pos.x, pos.y + 3, r.bounty, sender, r.id);
      }
    }
    row = 0;
    for (const g of wave.groups) {
      const def = waveCreature(hf.wave, g);
      const bounty = creatureBounty(hf.wave, g);
      for (let k = 0; k < g.count; k++) {
        const pos = formation(lane, k, g.count, row, def.radius);
        spawnCreature(state, lane, def, pos.x, pos.y, bounty, -1);
      }
      row += Math.ceil(g.count / Math.min(6, g.count));
    }
  }
}

function targetStillValid(state: MatchState, e: Entity, t: Entity | undefined): t is Entity {
  return !!t && canTarget(state, e, t) && edgeDistance(e, t) <= e.aggro + 2.5;
}

/** Shared fight logic: keep or pick a target, then attack it or close in. Returns false when there is nothing to fight. */
function fight(state: MatchState, hash: SpatialHash, e: Entity, def: UnitDef): boolean {
  let target = state.entityById.get(e.targetId);
  if (!targetStillValid(state, e, target) || state.tick >= e.targetLockUntil) {
    const next = acquireTarget(state, hash, e);
    if (next && next.id !== e.targetId) e.targetLockUntil = state.tick + C.TARGET_LOCK_TICKS;
    target = next ?? undefined;
    e.targetId = next ? next.id : -1;
  }
  if (!target) return false;
  // A creature has to get past the fighters (leak) before it may attack the Bastion: ranged creatures would
  // otherwise shell it from inside the grid without ever leaking.
  if (target.kind === 'structure') {
    const c = state.hf!.creatures.get(e.id);
    if (c && !c.leaked) {
      e.targetId = -1;
      return false;
    }
  }
  const d = edgeDistance(e, target);
  if (d <= e.range) {
    e.facing = D.atan2(target.y - e.y, target.x - e.x);
    if (e.attackCd <= 0) performAttack(state, hash, e, target, def);
  } else if (e.speed > 0) {
    let speed = e.speed;
    if (def.ability?.kind === 'charge_slow' && e.chargeTargetId !== target.id && d > 1.5) speed *= 1.6;
    moveToward(state, e, target.x, target.y, speed);
  }
  return true;
}

function updateHfUnit(state: MatchState, hash: SpatialHash, e: Entity): void {
  const def = hfUnitDef(e.defId) as UnitDef | undefined;
  if (!def) return;
  e.moving = false;
  if (e.attackCd > 0) e.attackCd--;
  if (isStunned(e)) return;
  updateUnitAbility(state, hash, e, def);
  if (fight(state, hash, e, def)) return;
  const c = state.hf!.creatures.get(e.id);
  if (c) moveToward(state, e, LANE_CX[c.lane] + e.slot, BASTION_Y, e.speed); // creatures march on the Bastion
  // Fighters with nothing in reach hold where they stand.
}

// ── Leaks and bounties ──────────────────────────────────────────────────────

function checkLeaks(state: MatchState): void {
  const hf = state.hf!;
  for (const [id, c] of hf.creatures) {
    if (c.leaked) continue;
    const e = state.entityById.get(id);
    if (!e || !e.alive || e.y < LEAK_Y) continue;
    c.leaked = true;
    leak(state, e, c);
  }
}

function leak(state: MatchState, e: Entity, c: import('./types').HfCreature): void {
  const hf = state.hf!;
  const wave = hf.wave;
  const defender = c.lane;
  const attacker = 1 - defender;
  let bounty = c.bounty;
  // A boss pays for the damage it took before it got through.
  if (c.boss) {
    const dmgShare = Math.round(bounty * BOSS_DAMAGE_BOUNTY * (1 - e.hp / e.maxHp));
    earn(state, defender, dmgShare);
    bounty -= dmgShare;
  }
  const toAttacker = Math.round(bounty * H.ATTACKER_SHARE[wave]);
  const toLeaker = c.sender < 0 ? Math.round(bounty * H.LEAKER_SHARE[wave]) : 0;
  earn(state, attacker, toAttacker);
  earn(state, defender, toLeaker);
  const dp = hf.players[defender].current;
  dp.leaked++;
  dp.leakGoldLost += bounty - toLeaker;
  hf.players[attacker].current.leakGoldGained += toAttacker;
  if (toAttacker > 0) state.events.push({ t: 'bounty', player: attacker, gold: toAttacker, x: e.x, y: e.y });
}

/** Dead creatures pay their bounty to the defender (leaked ones already settled) and leave the board. */
function settleDeaths(state: MatchState): void {
  const hf = state.hf!;
  for (const [id, c] of hf.creatures) {
    const e = state.entityById.get(id);
    if (e && e.alive) continue;
    hf.creatures.delete(id);
    if (!e) continue;
    if (!c.leaked) {
      const gold = hf.players[c.lane].boon === 'bounty' ? Math.round(c.bounty * (1 + BOON.bounty)) : c.bounty;
      earn(state, c.lane, gold);
      state.events.push({ t: 'bounty', player: c.lane, gold, x: e.x, y: e.y });
    }
  }
}

// ── Phases ──────────────────────────────────────────────────────────────────

function startBattle(state: MatchState): void {
  const hf = state.hf!;
  hf.phase = 'battle';
  hf.phaseStart = state.tick;
  hf.hasted = false;
  hf.players.forEach((hp, i) => {
    hp.ready = false;
    for (const f of hp.fighters) f.placedWave = Math.min(f.placedWave, hf.wave - 1); // no more full refunds
    if (hf.wave > BOON_WAVE) autoBoon(state, i);
    if (hp.turretAt) {
      spawnTurret(state, i, hp.turretAt.hx, hp.turretAt.hy);
      hp.turretAt = null;
    }
    if (hp.commander === 'ruehnar') ruehnarAura(state, i);
  });
  spawnWave(state);
  for (const hp of hf.players) hp.raidsNow = [];
  state.events.push({ t: 'pulse', tick: state.tick });
}

function endBattle(state: MatchState): void {
  const hf = state.hf!;
  // Income, then the per-wave record.
  hf.players.forEach((hp, i) => {
    earn(state, i, hp.income);
    const b = state.entityById.get(hp.bastionId)!;
    Object.assign(hp.current, { value: fighterValue(hp), income: hp.income, miners: hp.miners, bastionHp: Math.max(0, Math.round(b.hp)) });
    hp.waveStats.push(hp.current);
  });
  // Clear the board: creatures, shots and shells; fighters back on their tiles.
  for (const e of state.entities.slice()) if (e.kind === 'unit') removeEntity(state, e.id);
  hf.creatures.clear();
  state.projectiles = [];
  state.delayed = [];
  for (const hp of hf.players) hp.turretId = -1;
  if (hf.wave >= H.WAVE_COUNT) return finish(state);
  if (hf.wave === BOON_WAVE) offerBoons(state);
  hf.wave++;
  hf.players.forEach((hp, i) => {
    hp.raidsNow = hp.raidsNext;
    hp.raidsNext = [];
    hp.shardsSpentThisWave = 0;
    hp.current = newWaveStats(hf.wave);
    // The Bastion grows a little every wave.
    const b = state.entityById.get(hp.bastionId)!;
    if (b.alive) {
      const gain = Math.round(H.BASTION_HP_PER_WAVE * (1 + H.BASTION_WALLS_PER_LEVEL * hp.bastionLevels.walls));
      b.maxHp += gain;
      b.hp += gain;
      b.damage = bastionDamage(hf.wave, hp.bastionLevels.attack, hp.boon);
    }
    void i;
  });
  resetFighters(state);
  hf.phase = 'build';
  hf.phaseStart = state.tick;
  hf.phaseEnd = state.tick + H.BUILD_TICKS;
}

/** Both Bastions stood through the last wave: the healthier one wins, then the bigger army. */
function finish(state: MatchState): void {
  const hf = state.hf!;
  hf.phase = 'over';
  const frac = hf.players.map((hp) => {
    const b = state.entityById.get(hp.bastionId)!;
    return b.hp / b.maxHp;
  });
  let winner: Team | -1 = -1;
  if (Math.abs(frac[0] - frac[1]) > 1e-9) winner = (frac[0] > frac[1] ? 0 : 1) as Team;
  else {
    const v = hf.players.map(fighterValue);
    if (v[0] !== v[1]) winner = (v[0] > v[1] ? 0 : 1) as Team;
  }
  const w = winner === -1 ? -1 : state.players[winner].team;
  state.result = { winner: w, reason: 'waves_survived', tick: state.tick };
  state.events.push({ t: 'match_end', winner: w, reason: 'waves_survived' });
}

// ── Step ────────────────────────────────────────────────────────────────────

const hashes = new WeakMap<MatchState, SpatialHash>();
function spatial(state: MatchState): SpatialHash {
  let h = hashes.get(state);
  if (!h) {
    h = new SpatialHash();
    hashes.set(state, h);
  }
  return h;
}

function mine(state: MatchState): void {
  const hf = state.hf!;
  const per = hf.wave >= H.LATE_WAVE ? H.MINER_UNITS_LATE : H.MINER_UNITS_EARLY;
  for (const hp of hf.players) {
    hp.shardProgress += hp.miners * per;
    while (hp.shardProgress >= H.SHARD_UNITS) {
      hp.shardProgress -= H.SHARD_UNITS;
      hp.shards++;
    }
  }
}

export function stepHoldfast(state: MatchState): void {
  if (state.result) return;
  const hf = state.hf!;
  state.events = [];
  const hash = spatial(state);
  for (const e of state.entities) {
    e.px = e.x;
    e.py = e.y;
  }

  // 1. Commands
  const pending = state.pending;
  state.pending = [];
  for (const cmd of pending) {
    const err = applyCommand(state, cmd);
    if (err) state.rejected.push({ tick: state.tick, cmd, reason: err });
    else state.commandLog.push({ tick: state.tick, cmd });
  }
  if (state.rejected.length > 200) state.rejected.splice(0, state.rejected.length - 200);

  // 2. Miners
  mine(state);

  if (hf.phase === 'build') {
    // 3a. Build phase: Bastions mend; the battle starts on time or once both players are ready.
    for (const hp of hf.players) {
      const b = state.entityById.get(hp.bastionId)!;
      if (b.alive) b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * H.BASTION_REGEN) / C.TICK_RATE);
    }
    if (state.tick >= hf.phaseEnd || hf.players.every((hp) => hp.ready)) startBattle(state);
  } else if (hf.phase === 'battle') {
    // 3b. Battle phase
    hash.rebuild(state.entities);
    for (const e of state.entities) if (e.alive) tickStatuses(state, e);
    const actors = state.entities.slice();
    for (const e of actors) {
      if (!e.alive) continue;
      if (e.kind === 'unit') updateHfUnit(state, hash, e);
      else updateStructure(state, hash, e);
    }
    separate(state, hash);
    hash.rebuild(state.entities);
    updateProjectiles(state, hash);
    updateDelayed(state, hash);
    checkLeaks(state);
    settleDeaths(state);
    if (state.result) {
      state.tick++;
      return;
    }

    // Stragglers: haste, then a forced break-through.
    const elapsed = state.tick - hf.phaseStart;
    if (!hf.hasted && elapsed >= H.BATTLE_HASTE_TICKS) {
      hf.hasted = true;
      for (const id of hf.creatures.keys()) {
        const e = state.entityById.get(id);
        if (e?.alive) addStatus(e, { key: 'hf_haste', until: Infinity, moveSpeed: 1.0, attackSpeed: 0.5 });
      }
    }
    if (elapsed >= H.BATTLE_CAP_TICKS) breakThrough(state);
    if (state.result) {
      state.tick++;
      return;
    }
    if (hf.creatures.size === 0) endBattle(state);
  }
  state.tick++;
}

/** The battle cap: every creature still standing reaches the Bastion at once. */
function breakThrough(state: MatchState): void {
  const hf = state.hf!;
  for (const [id, c] of [...hf.creatures]) {
    const e = state.entityById.get(id);
    if (!e || !e.alive) continue;
    if (!c.leaked) {
      c.leaked = true;
      leak(state, e, c);
    }
    const bastion = state.entityById.get(hf.players[c.lane].bastionId)!;
    dealDamage(state, null, bastion, Math.max(10, e.hp * H.CAP_LEAK_DAMAGE), 'true', {});
    e.alive = false;
    if (state.result) return;
  }
  settleDeaths(state);
}

/** Deterministic digest of gameplay-relevant state, for replay/determinism checks. */
export function holdfastHash(state: MatchState): string {
  let h = 2166136261 >>> 0;
  const mix = (n: number) => {
    const v = Math.round(n * 1000) | 0;
    h ^= v & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (v >>> 8) & 0xffffff;
    h = Math.imul(h, 16777619) >>> 0;
  };
  const hf = state.hf!;
  mix(state.tick);
  mix(hf.wave);
  for (const e of state.entities) {
    mix(e.id);
    mix(e.x);
    mix(e.y);
    mix(e.hp);
  }
  state.players.forEach((p, i) => {
    const hp = hf.players[i];
    mix(p.gold);
    mix(hp.shards);
    mix(hp.income);
    mix(hp.miners);
    mix(hp.fighters.length);
    mix(hp.abilityWave);
    mix(hp.boon ? HF_BOONS.findIndex((b) => b.id === hp.boon) : -1);
  });
  for (const id of hf.boonOffer) mix(HF_BOONS.findIndex((b) => b.id === id));
  return h.toString(16).padStart(8, '0');
}

export { H as HF };
