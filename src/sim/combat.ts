// Damage, healing, shields, statuses, targeting rules and deaths.
import { PLANES } from '../content/planes';
import { BUILDINGS } from '../content/buildings';
import * as C from './constants';
import { planeMod } from './manifest';
import { LANE_HALF_WIDTH } from './map';
import type { DamageType, Entity, MatchState, Status, Team } from './types';
import * as D from './dmath';
import { grantXp } from './champions';
import { HF_DAMAGE_MULT } from './holdfast/constants';

// ── Statuses ────────────────────────────────────────────────────────────────

export function addStatus(e: Entity, s: Status): void {
  // Daanvi (Lawful Ground): no slows or stuns inside the zone
  if (e.plane && PLANES[e.plane].noControl && (s.slow || s.stun) && s.key !== 'rising') return;
  const i = e.statuses.findIndex((x) => x.key === s.key);
  if (i >= 0) e.statuses[i] = s; // same-named statuses refresh, never stack
  else e.statuses.push(s);
}

export function hasStatus(e: Entity, key: string): boolean {
  return e.statuses.some((s) => s.key === key);
}

export function isStunned(e: Entity): boolean {
  return e.statuses.some((s) => s.stun);
}

function sum(e: Entity, field: 'attackSpeed' | 'moveSpeed' | 'damageOut' | 'mitigation'): number {
  let t = 0;
  for (const s of e.statuses) t += s[field] ?? 0;
  return t;
}

export function teamBuff(state: MatchState, team: Team, kind: 'attack'): number {
  const t = state.teams[team];
  return t.buffKind === kind && state.tick < t.buffUntil ? C.ANCHOR_BUFF_VALUE : 0;
}

export function attackSpeedMult(state: MatchState, e: Entity): number {
  return Math.max(0.4, 1 + sum(e, 'attackSpeed') + teamBuff(state, e.team, 'attack') + planeMod(state, e, 'attackSpeed'));
}

export function moveSpeedMult(state: MatchState, e: Entity): number {
  let slow = 0;
  for (const s of e.statuses) if (s.slow && s.slow > slow) slow = s.slow;
  return Math.max(0, (1 + sum(e, 'moveSpeed')) * (1 - slow) * (1 + planeMod(state, e, 'moveSpeed')));
}

export function outgoingMult(e: Entity): number {
  return Math.max(0, 1 + sum(e, 'damageOut'));
}

export function addShield(state: MatchState, target: Entity, key: string, amount: number, ticks: number, owner: number): void {
  if (!target.alive || target.kind === 'structure') return;
  const existing = target.shields.find((s) => s.key === key);
  if (existing) {
    existing.amount = Math.max(existing.amount, amount);
    existing.until = state.tick + ticks;
  } else {
    target.shields.push({ key, amount, until: state.tick + ticks });
  }
  if (owner >= 0) state.players[owner].stats.shielding += amount;
  state.events.push({ t: 'shield', id: target.id, amount });
}

export function heal(state: MatchState, target: Entity, amount: number, owner: number): number {
  if (!target.alive || target.kind === 'structure') return 0;
  const healed = Math.min(amount, target.maxHp - target.hp);
  if (healed <= 0) return 0;
  target.hp += healed;
  if (owner >= 0) state.players[owner].stats.healing += healed;
  state.events.push({ t: 'heal', id: target.id, amount: Math.round(healed) });
  return healed;
}

export function tickStatuses(state: MatchState, e: Entity): void {
  if (e.statuses.length) {
    for (const s of e.statuses) {
      if (s.healPerTick) heal(state, e, s.healPerTick, s.sourceId !== undefined ? ownerOf(state, s.sourceId) : -1);
    }
    e.statuses = e.statuses.filter((s) => s.until > state.tick);
  }
  if (e.shields.length) e.shields = e.shields.filter((s) => s.until > state.tick && s.amount > 0);
}

function ownerOf(state: MatchState, id: number): number {
  const e = state.entityById.get(id);
  return e ? e.owner : -1;
}

export function totalShield(e: Entity): number {
  let t = 0;
  for (const s of e.shields) t += s.amount;
  return t;
}

// ── Geometry & targeting ────────────────────────────────────────────────────

/** Distance from a's edge to b's edge. Gates are treated as a wall segment across the lane. */
export function edgeDistance(a: Entity, b: Entity): number {
  if (b.structureType === 'gate') {
    const dy = Math.max(0, Math.abs(a.y - b.y) - LANE_HALF_WIDTH);
    const dx = Math.abs(a.x - b.x);
    return D.hypot(dx, dy) - 0.7 - a.radius;
  }
  return D.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;
}

export function isGateUp(state: MatchState, team: Team, lane: number, order: number): boolean {
  for (const e of state.entities) {
    if (e.alive && e.structureType === 'gate' && e.team === team && e.gateLane === lane && e.gateOrder === order) return true;
  }
  return false;
}

export function anyInnerGateDown(state: MatchState, team: Team): boolean {
  return !isGateUp(state, team, 0, 1) || !isGateUp(state, team, 1, 1);
}

/** Structure protection: inner gates need the outer gate gone, a tower needs the gate it guards gone, the Nexus needs any inner gate gone. */
export function structureExposed(state: MatchState, s: Entity): boolean {
  switch (s.structureType) {
    case 'gate':
      return s.gateOrder === 0 || !isGateUp(state, s.team, s.gateLane!, 0);
    case 'tower':
      return !isGateUp(state, s.team, s.gateLane!, s.gateOrder!);
    case 'nexus':
    case 'building':
      // A player's structures stand behind the walls: open to attack once enemies can get into the base.
      return anyInnerGateDown(state, s.team);
    default:
      return false;
  }
}

export function canTarget(state: MatchState, attacker: Entity, target: Entity): boolean {
  if (!target.alive || target.team === attacker.team) return false;
  if (target.flying && attacker.range < 2.6) return false; // Holdfast: flying creatures need ranged attackers
  if (target.kind === 'champion' && target.champ!.invulnerableUntil > state.tick) return false;
  if (target.kind === 'structure') return structureExposed(state, target);
  return true;
}

// ── Damage ──────────────────────────────────────────────────────────────────

export interface DamageOpts {
  ability?: boolean; // champion ability damage (70% vs champions, never hits structures)
  fromChampion?: boolean;
  owner?: number; // player credited
  sourceId?: number;
  bonusMult?: number;
}

export function dealDamage(state: MatchState, source: Entity | null, target: Entity, base: number, type: DamageType, opts: DamageOpts = {}): number {
  if (!target.alive) return 0;
  if (target.kind === 'champion' && target.champ!.invulnerableUntil > state.tick) return 0;
  if (target.kind === 'structure') {
    if (opts.ability) return 0;
    if (!structureExposed(state, target)) return 0;
  }
  const holdfast = state.mode === 'holdfast';
  let mult = (holdfast ? HF_DAMAGE_MULT : C.DAMAGE_MULT)[type][target.armor];
  // Manifest Zone rules (troops and champions only: zones never touch structures)
  const planar = target.kind !== 'structure' && (!!target.plane || !!source?.plane);
  if (planar) {
    if ((target.plane && PLANES[target.plane].flatten) || (source?.plane && PLANES[source.plane].flatten)) mult = 1 + (mult - 1) / 2;
    mult *= 1 + planeMod(state, target, 'damageIn');
    if (source) {
      mult *= 1 + planeMod(state, source, 'damageOut');
      if (opts.ability && source.kind === 'champion') mult *= 1 + planeMod(state, source, 'abilityDamage');
      if (!opts.ability && source.range >= 2.6) mult *= 1 + planeMod(state, source, 'rangedDamage');
    }
  }
  if (source) mult *= outgoingMult(source);
  if (opts.bonusMult) mult *= opts.bonusMult;
  if (opts.ability && target.kind === 'champion') mult *= C.ABILITY_VS_CHAMPION;
  if (opts.fromChampion && !opts.ability && target.structureType === 'gate') mult *= C.CHAMPION_BASIC_VS_GATE;
  if (target.kind === 'structure' && !holdfast && state.tick >= C.OVERTIME_START) {
    mult *= overtimeMult(state.tick);
  }
  let mitigation = 0;
  for (const s of target.statuses) mitigation += s.mitigation ?? 0;
  mitigation = Math.max(0, Math.min(C.MAX_MITIGATION, mitigation));
  let amount = Math.round(base * mult * (1 - mitigation)); // rounded once
  if (amount <= 0) return 0;
  const dealt = amount;
  for (const sh of target.shields) {
    if (amount <= 0) break;
    const absorbed = Math.min(sh.amount, amount);
    sh.amount -= absorbed;
    amount -= absorbed;
  }
  target.hp -= amount;
  if (target.champ && amount > 0) target.champ.recallStart = -1; // damage interrupts a recall
  target.lastHitTick = state.tick;
  target.lastCombatTick = state.tick;
  const owner = opts.owner ?? (source ? source.owner : -1);
  if (owner >= 0) {
    const st = state.players[owner].stats;
    if (opts.fromChampion) st.championDamage += dealt;
    else st.troopDamage += dealt;
    if (target.kind === 'structure') st.structureDamage += dealt;
  }
  state.events.push({ t: 'hit', id: target.id, amount: dealt, x: target.x, y: target.y, ability: !!opts.ability });
  if (planar && source && source.alive) {
    const ls = planeMod(state, source, 'lifesteal');
    if (ls > 0) heal(state, source, dealt * ls, source.owner);
  }
  if (target.hp <= 0) {
    if (target.plane && target.kind === 'unit') zoneDeathGold(state, target, owner);
    // A last hit counts when the champion struck it, or one of the champion's own summons (Aaren's turret).
    const lastHit = opts.fromChampion || (source && source.summoned && source.kind === 'unit') ? owner : -1;
    kill(state, target, lastHit);
  }
  return dealt;
}

/** Shavarath pays the killer, Thelanis pays the dead troop's enemy. */
function zoneDeathGold(state: MatchState, target: Entity, killer: number): void {
  const def = PLANES[target.plane!];
  const pay = (p: number, g: number) => {
    if (p < 0 || !g) return;
    state.players[p].gold += g;
    state.players[p].stats.goldEarned += g;
  };
  pay(killer, def.killGold ?? 0);
  const foe = state.players.find((p) => p.team !== target.team);
  if (foe) pay(foe.index, def.deathGoldToFoe ?? 0);
}

/** Sudden-death structure damage multiplier (1 before overtime). */
export function overtimeMult(tick: number): number {
  if (tick < C.OVERTIME_START) return 1;
  const minutes = Math.floor((tick - C.OVERTIME_START) / C.sec(60)) + 1;
  return 1 + Math.min(C.OVERTIME_MAX, C.OVERTIME_RAMP * minutes);
}

/** A fallen gate or tower chips the owner's Nexus (never below 1 HP: the last blow must be dealt in person). */
function chipNexus(state: MatchState, s: Entity): void {
  const nexus = state.entities.find((n) => n.alive && n.structureType === 'nexus' && n.team === s.team);
  if (!nexus) return;
  const frac = s.structureType === 'gate' ? C.NEXUS_CHIP_GATE : C.NEXUS_CHIP_TOWER;
  const chip = Math.min(nexus.hp - 1, Math.round(nexus.maxHp * frac));
  if (chip > 0) {
    nexus.hp -= chip;
    state.events.push({ t: 'hit', id: nexus.id, amount: chip, x: nexus.x, y: nexus.y, ability: false });
  }
  state.events.push({ t: 'structure_down', id: s.id, team: s.team, x: s.x, y: s.y, kind: s.structureType as 'gate' | 'tower', chip: Math.max(0, chip) });
}

/** Experience for the enemy champions near a death, and gold for a champion's last hit. */
function rewardDeath(state: MatchState, e: Entity, lastHit: number): void {
  let xp = 0;
  let gold = 0;
  if (e.kind === 'unit') {
    const share = e.summoned ? 0.5 : 1;
    xp = e.maxHp * C.XP_PER_TROOP_HP * share;
    gold = Math.round((C.LAST_HIT_GOLD_BASE + e.maxHp * C.LAST_HIT_GOLD_PER_HP) * share);
  } else if (e.kind === 'champion') {
    xp = C.XP_CHAMPION_KILL + 30 * e.champ!.level;
    gold = C.CHAMPION_BOUNTY + 10 * e.champ!.level;
  } else if (e.structureType === 'gate' || e.structureType === 'tower') {
    for (const c of state.entities) if (c.kind === 'champion' && c.team !== e.team) grantXp(state, c, C.XP_STRUCTURE);
    return;
  } else if (e.structureType === 'building') {
    xp = C.XP_STRUCTURE / 2;
  }
  // Experience for every enemy champion close by; gold for the last hit, and a share for simply being close
  // (farming should reward fighting beside your waves, not frame-perfect timing).
  const paid = new Set<number>();
  if (gold > 0 && lastHit >= 0 && state.players[lastHit].team !== e.team) {
    const p = state.players[lastHit];
    p.gold += gold;
    p.stats.goldEarned += gold;
    p.stats.lastHits++;
    paid.add(lastHit);
    state.events.push({ t: 'bounty', player: lastHit, gold, x: e.x, y: e.y });
  }
  for (const c of state.entities) {
    if (c.kind !== 'champion' || !c.alive || c.team === e.team) continue;
    if (D.hypot(c.x - e.x, c.y - e.y) > C.XP_RADIUS) continue;
    if (xp > 0) grantXp(state, c, xp);
    const share = Math.round(gold * C.NEARBY_KILL_GOLD);
    if (share > 0 && !paid.has(c.owner)) {
      paid.add(c.owner);
      const p = state.players[c.owner];
      p.gold += share;
      p.stats.goldEarned += share;
      state.events.push({ t: 'bounty', player: c.owner, gold: share, x: e.x, y: e.y });
    }
  }
}

/** A player structure was destroyed: it comes off the owner's base and pays a bounty to the side that broke it. */
function loseBuilding(state: MatchState, e: Entity): void {
  const owner = state.players[e.owner];
  const b = owner?.buildings.find((x) => x.id === e.buildingId);
  if (!owner || !b) return;
  owner.buildings.splice(owner.buildings.indexOf(b), 1);
  b.entityId = -1;
  const bounty = Math.round(BUILDINGS[b.defId].cost * C.BUILDING_BOUNTY);
  for (const p of state.players) {
    if (p.team === e.team) continue;
    p.gold += bounty;
    p.stats.goldEarned += bounty;
  }
  state.events.push({ t: 'building_lost', player: owner.index, defId: b.defId, x: e.x, y: e.y, bounty });
}

export function kill(state: MatchState, e: Entity, lastHit = -1): void {
  if (!e.alive) return;
  // Undying Oath: a Legionary rises once instead of dying (not when it simply expires).
  if (e.kind === 'unit' && e.defId === 'undying_legionary' && !e.risen && e.owner >= 0 && state.players[e.owner].doctrines.includes('k_undying')) {
    e.risen = true;
    e.hp = Math.round(e.maxHp * 0.3);
    e.shields = [];
    addStatus(e, { key: 'rising', until: state.tick + C.sec(1), stun: true });
    state.events.push({ t: 'risen', id: e.id });
    return;
  }
  e.alive = false;
  e.hp = 0;
  rewardDeath(state, e, lastHit);
  state.events.push({ t: 'death', id: e.id, x: e.x, y: e.y, defId: e.defId, team: e.team, kind: e.kind });
  if (e.kind === 'unit') {
    if (e.owner >= 0 && !e.summoned) {
      const p = state.players[e.owner];
      p.stats.unitsLost++;
      if (p.doctrines.includes('k_tithe')) {
        p.gold += 4;
        p.stats.goldEarned += 4;
      }
      if (p.faction === 'karrnath') {
        p.soulDeaths++;
        if (p.soulDeaths >= 5) {
          p.soulDeaths -= 5;
          p.soulCharges = Math.min(3, p.soulCharges + 1);
        }
      }
    }
  } else if (e.kind === 'champion') {
    const ch = e.champ!;
    const minutes = state.tick / C.sec(60);
    const respawnSec = Math.min(C.RESPAWN_CAP, C.RESPAWN_BASE + C.RESPAWN_PER_MIN * minutes);
    ch.respawnAt = state.tick + C.sec(respawnSec);
    ch.deaths++;
    ch.order = { type: 'idle' };
    ch.queue = [];
    ch.anchorChannelStart = -1;
    ch.recallStart = -1;
    ch.spearUntil = 0;
    // Commander mode: a fallen commander stays down until it is summoned again.
    const owner = state.players[e.owner];
    if (owner?.commander) {
      owner.commanderReadyAt = ch.respawnAt;
      ch.respawnAt = Infinity;
    }
    e.statuses = [];
    e.shields = [];
  } else if (e.kind === 'structure') {
    if (e.structureType === 'building') loseBuilding(state, e);
    if (e.structureType === 'gate' || e.structureType === 'tower') chipNexus(state, e);
    if (e.structureType === 'gate') {
      state.teams[e.team].gatesLost++;
      for (const p of state.players) {
        if (p.team !== e.team) {
          p.gold += C.GATE_BOUNTY;
          p.stats.goldEarned += C.GATE_BOUNTY;
        }
      }
      state.events.push({ t: 'gate_down', id: e.id, team: e.team, lane: e.gateLane!, order: e.gateOrder! });
    } else if (e.structureType === 'nexus') {
      const winner = (1 - e.team) as Team;
      state.result = { winner, reason: 'nexus_destroyed', tick: state.tick };
      state.events.push({ t: 'match_end', winner, reason: 'nexus_destroyed' });
    }
  }
}
