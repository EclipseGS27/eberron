// Construction, upgrades, tiers, income and reinforcement pulses.
import { BUILDINGS, DOCTRINES, KEYSTONES, UNITS } from '../content';
import * as C from './constants';
import { addShield, addStatus, dealDamage } from './combat';
import { CELL, GRID_ORIGIN, LANE_SPLIT_Y, LANE_Y, cellCenter, isBuildable } from './map';
import { nextRandom } from './rng';
import type { SpatialHash } from './spatial';
import { incomePerSecond, popCap, popUsed, spawnBuildingEntity, spawnUnit } from './state';
import type { Building, Entity, Lane, MatchState, Player } from './types';

export function buildingAt(p: Player, cx: number, cy: number): Building | undefined {
  return p.buildings.find((b) => {
    const size = BUILDINGS[b.defId].size;
    return cx >= b.cellX && cx < b.cellX + size && cy >= b.cellY && cy < b.cellY + size;
  });
}

export function canPlace(p: Player, defId: string, cx: number, cy: number): boolean {
  const def = BUILDINGS[defId];
  if (!def) return false;
  for (let y = cy; y < cy + def.size; y++) for (let x = cx; x < cx + def.size; x++) if (!isBuildable(p.team, x, y) || buildingAt(p, x, y)) return false;
  return true;
}

/** The lane a new building feeds: by which half of the base it stands in; one straddling the middle joins the lane
 * with fewer of your troop structures. */
export function defaultLane(p: Player, cy: number, size: number): Lane {
  const y = GRID_ORIGIN[p.team].y + (cy + size / 2) * CELL;
  if (Math.abs(y - LANE_SPLIT_Y) < CELL) {
    const n = [0, 0];
    for (const b of p.buildings) if (BUILDINGS[b.defId].kind === 'production') n[b.lane]++;
    return n[1] < n[0] ? 1 : 0;
  }
  return y < LANE_SPLIT_Y ? 0 : 1;
}

export function upgradeCost(defId: string): number {
  return Math.round(BUILDINGS[defId].cost * C.UPGRADE_COST_FRACTION);
}

export function tierUnlockCost(p: Player): number {
  return p.tier === 1 ? C.TIER2_COST : C.TIER3_COST;
}


/** Why a build would fail, or null if legal. Used by both the command processor and the UI. */
export function buildError(state: MatchState, p: Player, defId: string, cx: number, cy: number): string | null {
  const def = BUILDINGS[defId];
  if (!def || def.faction !== p.faction) return 'unknown building';
  if (def.tier > p.tier) return `requires Tier ${def.tier}`;
  if (def.kind === 'keystone') {
    if (state.tick < C.KEYSTONE_TIME) return `keystone available at ${Math.floor(C.KEYSTONE_TIME / C.sec(60))}:${String(Math.floor((C.KEYSTONE_TIME % C.sec(60)) / C.TICK_RATE)).padStart(2, '0')}`;
    if (p.buildings.some((b) => BUILDINGS[b.defId].kind === 'keystone')) return 'keystone already built';
  }
  if (def.kind === 'keystone' && p.buildings.some((b) => b.queued && BUILDINGS[b.defId].kind === 'keystone')) return 'keystone already queued';
  if (p.gold < def.cost) return 'not enough gold';
  if (!canPlace(p, defId, cx, cy)) return 'invalid placement';
  return null;
}

/** Why a structure can't be queued here (placed now, built once the gold is there), or null. */
export function queueError(state: MatchState, p: Player, defId: string, cx: number, cy: number): string | null {
  const err = buildError(state, p, defId, cx, cy);
  if (err !== 'not enough gold') return err;
  if (!canPlace(p, defId, cx, cy)) return 'invalid placement';
  if (p.buildings.filter((b) => b.queued).length >= C.BUILD_QUEUE_MAX) return 'build queue full';
  return null;
}

/** Start construction: spend the gold and raise the structure entity enemies can attack. */
function startBuilding(state: MatchState, p: Player, b: Building): void {
  const def = BUILDINGS[b.defId];
  spend(p, def.cost);
  b.queued = false;
  b.invested = def.cost;
  b.startTick = state.tick;
  b.doneTick = state.tick + C.BUILD_TIME[def.tier];
  b.entityId = spawnBuildingEntity(state, p, b).id;
}

export function armoryCost(level: number): number {
  return C.ARMORY_COST[Math.min(level, C.ARMORY_COST.length - 1)];
}

export function armoryError(p: Player, kind: 'weapons' | 'armor'): string | null {
  const lvl = p.armory[kind];
  if (lvl >= C.ARMORY_MAX) return 'fully researched';
  if (lvl + 1 > p.tier) return `requires Tier ${lvl + 1}`;
  if (p.gold < armoryCost(lvl)) return 'not enough gold';
  return null;
}

export function upgradeError(p: Player, b: Building | undefined): string | null {
  if (!b) return 'no such building';
  const def = BUILDINGS[b.defId];
  if (def.kind !== 'production') return 'cannot upgrade';
  if (!b.completed) return 'under construction';
  if (b.level >= C.MAX_UPGRADE) return 'max level';
  if (b.level + 1 > p.tier - 1) return `requires Tier ${b.level + 2}`;
  if (p.gold < upgradeCost(b.defId)) return 'not enough gold';
  return null;
}

function spend(p: Player, amount: number): void {
  p.gold -= amount;
  p.stats.goldSpent += amount;
}

export function processEconomyCommand(state: MatchState, cmd: Extract<import('./types').Command, { type: 'build' | 'sell' | 'upgrade' | 'set_lane' | 'pause_building' | 'tier_unlock' | 'armory' }>): string | null {
  const p = state.players[cmd.player];
  switch (cmd.type) {
    case 'build': {
      // Short of gold: the structure is queued on the spot and starts once it can be paid for.
      const err = queueError(state, p, cmd.defId, cmd.cellX, cmd.cellY);
      if (err) return err;
      const def = BUILDINGS[cmd.defId];
      const b: Building = {
        id: state.nextId++, defId: def.id, cellX: cmd.cellX, cellY: cmd.cellY, lane: cmd.lane === 1 ? 1 : 0, level: 0,
        startTick: state.tick, doneTick: state.tick, completed: false, paused: false,
        invested: 0, lastSpawnTick: -1, queued: true, entityId: -1,
      };
      p.buildings.push(b);
      // Only start now if nothing queued earlier is still waiting (the queue keeps its order).
      if (p.gold >= def.cost && !p.buildings.some((x) => x.queued && x !== b)) startBuilding(state, p, b);
      return null;
    }
    case 'sell': {
      const i = p.buildings.findIndex((b) => b.id === cmd.buildingId);
      if (i < 0) return 'no such building';
      const b = p.buildings[i];
      const refund = b.completed ? Math.floor(b.invested * C.SELL_REFUND) : b.invested; // cancel = full refund
      p.gold += refund;
      p.stats.goldSpent -= refund;
      removeBuilding(state, p, b);
      return null;
    }
    case 'upgrade': {
      const b = p.buildings.find((x) => x.id === cmd.buildingId);
      const err = upgradeError(p, b);
      if (err) return err;
      const cost = upgradeCost(b!.defId);
      spend(p, cost);
      b!.level++;
      b!.invested += cost;
      return null;
    }
    case 'set_lane': {
      const b = p.buildings.find((x) => x.id === cmd.buildingId);
      if (!b) return 'no such building';
      b.lane = cmd.lane === 1 ? 1 : 0;
      return null;
    }
    case 'pause_building': {
      const b = p.buildings.find((x) => x.id === cmd.buildingId);
      if (!b) return 'no such building';
      b.paused = !!cmd.paused;
      return null;
    }
    case 'tier_unlock': {
      if (p.tier >= 3) return 'max tier';
      const cost = tierUnlockCost(p);
      if (p.gold < cost) return 'not enough gold';
      spend(p, cost);
      p.tier++;
      return null;
    }
    case 'armory': {
      if (cmd.kind !== 'weapons' && cmd.kind !== 'armor') return 'invalid research';
      const err = armoryError(p, cmd.kind);
      if (err) return err;
      spend(p, armoryCost(p.armory[cmd.kind]));
      p.armory[cmd.kind]++;
      state.events.push({ t: 'armory', player: p.index, kind: cmd.kind, level: p.armory[cmd.kind] });
      return null;
    }
  }
}

// ── Doctrines ───────────────────────────────────────────────────────────────

export function doctrineCost(id: string): number {
  return C.DOCTRINE_COST[DOCTRINES[id]?.tier ?? 0];
}

/** Why a doctrine can't be bought now, or null. */
export function doctrineError(p: Player, id: string): string | null {
  const d = DOCTRINES[id];
  if (!d || d.faction !== p.faction) return 'unknown doctrine';
  if (p.doctrines.includes(id)) return 'already known';
  if (d.tier + 1 > p.tier) return `requires Tier ${d.tier + 1}`;
  if (p.gold < doctrineCost(id)) return 'not enough gold';
  return null;
}

export function buyDoctrine(state: MatchState, p: Player, id: string): string | null {
  const err = doctrineError(p, id);
  if (err) return err;
  spend(p, doctrineCost(id));
  p.doctrines.push(id);
  state.events.push({ t: 'doctrine', player: p.index, id });
  return null;
}

export function keystoneError(state: MatchState, p: Player): string | null {
  const ks = KEYSTONES[p.faction];
  const b = p.buildings.find((x) => x.defId === ks.building);
  if (!b || !b.completed) return 'keystone not built';
  if (state.tick < p.keystoneReadyAt) return 'on cooldown';
  return null;
}

const WORM_LENGTH = 16;
const WORM_HALF_WIDTH = 2;

export function activateKeystone(state: MatchState, p: Player, x: number, y: number): string | null {
  const err = keystoneError(state, p);
  if (err) return err;
  const ks = KEYSTONES[p.faction];
  const fast = p.doctrines.includes('k_overclock') || p.doctrines.includes('t_worm');
  p.keystoneReadyAt = state.tick + C.sec(ks.cooldown - (fast ? 20 : 0));
  if (p.faction === 'karrnath') {
    const proto = p.doctrines.includes('k_overclock');
    state.zones.push({
      id: state.nextId++, kind: 'overclock', team: p.team, owner: p.index, sourceId: -1, x, y, radius: ks.radius,
      start: state.tick, until: state.tick + C.sec(proto ? 14 : 10), amount: 1, touched: [], nextPulse: 0,
    });
    state.events.push({ t: 'impact', x, y, radius: ks.radius, kind: 'overclock', team: p.team });
    state.events.push({ t: 'keystone', team: p.team, faction: p.faction, x, y });
  } else {
    state.events.push({ t: 'keystone', team: p.team, faction: p.faction, x, y });
    // Sandworm Emergence: a line along the lane through the target point, after a 1s telegraph.
    state.events.push({ t: 'line', x1: x - WORM_LENGTH / 2, y1: y, x2: x + WORM_LENGTH / 2, y2: y, width: WORM_HALF_WIDTH * 2, kind: 'worm_warning', team: p.team });
    state.delayed.push({
      id: state.nextId++, at: state.tick + C.sec(1), team: p.team, sourceId: -1, owner: p.index, x, y, radius: 0,
      damage: p.doctrines.includes('t_worm') ? 650 : 420, damageType: 'kinetic', kind: 'worm', fromChampion: false, isAbility: false, hitsStructures: false,
    });
  }
  return null;
}

/** Sandworm resolution is a line, not a circle, so it is handled here when the delayed marker fires. */
export function resolveWorms(state: MatchState, hash: SpatialHash): void {
  const due = state.delayed.filter((d) => d.kind === 'worm' && d.at <= state.tick);
  if (!due.length) return;
  state.delayed = state.delayed.filter((d) => !(d.kind === 'worm' && d.at <= state.tick));
  for (const d of due) {
    const len = WORM_LENGTH;
    const half = WORM_HALF_WIDTH;
    const victims: Entity[] = [];
    hash.query(d.x, d.y, len / 2 + 1, (o) => {
      if (o.team === d.team || o.kind === 'structure' || !o.alive) return;
      if (Math.abs(o.x - d.x) <= len / 2 + o.radius && Math.abs(o.y - d.y) <= half + o.radius) victims.push(o);
    });
    const push = d.team === 0 ? 1 : -1; // knock enemies back toward their own base
    for (const o of victims) {
      dealDamage(state, null, o, d.damage, d.damageType, { owner: d.owner, ability: o.kind === 'champion' });
      const elite = o.kind === 'champion' || o.role === 'vanguard' || o.role === 'monster';
      if (o.alive && !elite) o.x += push * 3;
      if (o.alive) addStatus(o, { key: 'worm_stun', until: state.tick + C.sec(1.5), stun: true });
    }
    state.events.push({ t: 'line', x1: d.x - len / 2, y1: d.y, x2: d.x + len / 2, y2: d.y, width: half * 2, kind: 'worm', team: d.team });
  }
}

export function updateIncome(state: MatchState): void {
  if (state.tick < C.PREP_TICKS) return;
  for (const p of state.players) {
    const g = incomePerSecond(p) * C.DT;
    p.gold += g;
    p.stats.goldEarned += g;
  }
}

/** Take a structure off the map (sold, cancelled or destroyed). */
export function removeBuilding(state: MatchState, p: Player, b: Building): void {
  const i = p.buildings.indexOf(b);
  if (i >= 0) p.buildings.splice(i, 1);
  const e = b.entityId >= 0 ? state.entityById.get(b.entityId) : undefined;
  if (e && e.alive) {
    e.alive = false;
    e.hp = 0;
  }
  b.entityId = -1;
}

export function updateConstruction(state: MatchState): void {
  for (const p of state.players) {
    // The build queue, in order: start the next structure as soon as there is gold for it.
    for (const b of p.buildings) {
      if (!b.queued) continue;
      if (p.gold < BUILDINGS[b.defId].cost) break;
      startBuilding(state, p, b);
    }
    for (const b of p.buildings) {
      if (b.queued) continue;
      if (!b.completed && state.tick >= b.doneTick) {
        b.completed = true;
        state.events.push({ t: 'building_done', player: p.index, buildingId: b.id });
      }
    }
  }
}

export function nextPulseTick(tick: number): number {
  if (tick < C.PREP_TICKS) return C.PREP_TICKS;
  return C.PREP_TICKS + (Math.floor((tick - C.PREP_TICKS) / C.PULSE_TICKS) + 1) * C.PULSE_TICKS;
}

export function isPulseTick(tick: number): boolean {
  return tick >= C.PREP_TICKS && (tick - C.PREP_TICKS) % C.PULSE_TICKS === 0;
}

export function runPulse(state: MatchState): void {
  state.events.push({ t: 'pulse', tick: state.tick });
  const bonus = [state.teams[0].reinforceNext, state.teams[1].reinforceNext];
  state.teams[0].reinforceNext = state.teams[1].reinforceNext = false;
  for (const p of state.players) {
    let pop = popUsed(state, p.index);
    const cap = popCap(p);
    for (const b of p.buildings) {
      const def = BUILDINGS[b.defId];
      if (def.kind !== 'production' || !b.completed || b.paused) continue;
      const u = UNITS[def.unit!];
      const pos = cellCenter(p.team, b.cellX, b.cellY, def.size);
      const count = u.perPulse + (bonus[p.team] ? 1 : 0);
      for (let i = 0; i < count; i++) {
        if (pop + u.pop > cap) {
          p.stats.capSkipped++;
          continue; // skipped, not banked
        }
        pop += u.pop;
        const jitterY = (nextRandom(state) - 0.5) * 1.2;
        const unit = spawnUnit(state, u, p.index, pos.x + (p.team === 0 ? 1.5 : -1.5), pos.y + jitterY, b.lane, { upgradeLevel: b.level });
        unit.slot = (nextRandom(state) - 0.5) * 4.4;
        unit.y += (LANE_Y[b.lane as Lane] > pos.y ? 0.6 : -0.6);
        p.stats.unitsSpawned++;
      }
      b.lastSpawnTick = state.tick;
    }
    // Soul Recycling: spend a charge to shield the most injured Iron Legion troop.
    if (p.faction === 'karrnath' && p.soulCharges > 0) {
      let best: Entity | null = null;
      let ratio = 1;
      for (const e of state.entities) {
        if (!e.alive || e.kind !== 'unit' || e.owner !== p.index || e.faction !== 'karrnath') continue;
        const r = e.hp / e.maxHp;
        if (r < ratio) {
          ratio = r;
          best = e;
        }
      }
      if (best) {
        p.soulCharges--;
        addShield(state, best, 'soul_recycling', 100, C.sec(5), p.index);
      }
    }
  }
}
