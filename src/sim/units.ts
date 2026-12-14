// Automatic troop behaviour: spawn → march → acquire → attack → reacquire → march → die.
import { UNITS, type UnitDef } from '../content';
import * as C from './constants';
import { addShield, addStatus, attackSpeedMult, canTarget, dealDamage, edgeDistance, heal, isStunned, kill, moveSpeedMult } from './combat';
import { CHAMPION_SPAWN, LANE_HALF_WIDTH, LANE_PATHS, MAP_H, MAP_W } from './map';
import type { SpatialHash } from './spatial';
import { hasDoctrine } from './state';
import type { Entity, MatchState } from './types';
import * as D from './dmath';

const MELEE_LIMIT = 2.6;
const SPLASH_FALLOFF = 0.5;
const BACKLINE = new Set(['skirmisher', 'caster', 'support', 'artillery']);
/** How far back toward its own base a lane troop will chase an out-of-range target before giving up on it. */
const CHASE_BACK = 4;
const CHASE_LEASH = 9;

export function acquireTarget(state: MatchState, hash: SpatialHash, e: Entity): Entity | null {
  const flanker = UNITS[e.defId]?.flanker ?? false;
  let best: Entity | null = null;
  let bestScore = Infinity;
  hash.query(e.x, e.y, e.aggro, (o) => {
    if (o.team === e.team || !canTarget(state, e, o)) return;
    if (o.id === e.ignoreId && state.tick < (e.ignoreUntil ?? 0)) return;
    const d = edgeDistance(e, o);
    if (d > e.aggro) return;
    let score = d;
    if (o.kind === 'structure') {
      score += e.role === 'artillery' && d <= e.range ? -50 : 40;
    } else if (o.kind === 'champion') {
      score += 1.5;
    }
    if (flanker && BACKLINE.has(o.role)) score -= 5;
    else if (e.role === 'skirmisher' && (o.role === 'caster' || o.role === 'support')) score -= 2;
    if (score < bestScore) {
      bestScore = score;
      best = o;
    }
  });
  return best;
}

function targetStillValid(state: MatchState, e: Entity, t: Entity | undefined): t is Entity {
  if (!t || !canTarget(state, e, t)) return false;
  return edgeDistance(e, t) <= e.aggro + 2.5;
}

/** Troops and deployables. Champions are handled in champions.ts. */
export function updateUnit(state: MatchState, hash: SpatialHash, e: Entity): void {
  if (e.expireTick >= 0 && state.tick >= e.expireTick) {
    kill(state, e);
    return;
  }
  const def = UNITS[e.defId];
  e.moving = false;
  if (e.attackCd > 0) e.attackCd--;
  if (isStunned(e)) return;

  updateUnitAbility(state, hash, e, def);
  if (e.defId === 'rhodar_colossus' && hasDoctrine(state, e.owner, 'k_stomp')) seismicStomp(state, hash, e);
  if (e.faction === 'karrnath' && (state.tick + e.id) % C.TICK_RATE === 0) harmonyLattice(state, hash, e);

  if (e.escort !== undefined) return escort(state, hash, e, def);

  let target = state.entityById.get(e.targetId);
  if (!targetStillValid(state, e, target) || state.tick >= e.targetLockUntil) {
    const next = acquireTarget(state, hash, e);
    if (next && next.id !== e.targetId) e.targetLockUntil = state.tick + C.TARGET_LOCK_TICKS;
    target = next ?? undefined;
    e.targetId = next ? next.id : -1;
  }

  if (target && e.speed > 0) {
    // Leash: remember where the chase began; give up on a target that would drag the troop back down its lane.
    if (e.leashX === undefined) {
      e.leashX = e.x;
      e.leashY = e.y;
    }
    const back = (e.leashX - e.x) * (e.team === 0 ? 1 : -1);
    if (edgeDistance(e, target) > e.range && (back > CHASE_BACK || D.hypot(e.x - e.leashX, e.y - e.leashY!) > CHASE_LEASH)) {
      e.ignoreId = target.id;
      e.ignoreUntil = state.tick + C.sec(4);
      e.targetId = -1;
      e.leashX = e.leashY = undefined;
      target = undefined;
    }
  }
  if (!target) e.leashX = e.leashY = undefined;

  if (target) {
    e.marchStartTick = state.tick;
    const d = edgeDistance(e, target);
    if (d <= e.range) {
      e.facing = D.atan2(target.y - e.y, target.x - e.x);
      if (e.attackCd <= 0) performAttack(state, hash, e, target, def);
    } else if (e.speed > 0) {
      let speed = e.speed;
      if (def.ability?.kind === 'charge_slow' && e.chargeTargetId !== target.id && d > 1.5) speed *= 1.6;
      moveToward(state, e, target.x, target.y, speed);
    }
    return;
  }

  if (e.speed > 0) march(state, e);
}

/** Retinue troop: keep formation behind the champion, help with what the champion fights, regroup when left
 * behind. While the champion is dead, hold the shrine. */
function escort(state: MatchState, hash: SpatialHash, e: Entity, def: UnitDef): void {
  const champ = state.entityById.get(e.escort!);
  const alive = !!champ && champ.alive;
  const home = CHAMPION_SPAWN[e.team];
  const ax = alive ? champ!.x : home.x;
  const ay = alive ? champ!.y : home.y;
  // formation point: behind and beside the champion (or around the shrine)
  const face = alive ? champ!.facing : e.team === 0 ? 0 : Math.PI;
  const side = e.slot === 0 ? 1 : -1;
  const fx = ax - D.cos(face) * 1.3 + D.cos(face + Math.PI / 2) * side * 1.1;
  const fy = ay - D.sin(face) * 1.3 + D.sin(face + Math.PI / 2) * side * 1.1;
  const catchUp = Math.max(e.speed, C.CHAMPION_SPEED * 1.1);
  if (D.hypot(ax - e.x, ay - e.y) > C.RETINUE_LEASH) {
    e.targetId = -1;
    moveToward(state, e, fx, fy, catchUp);
    return;
  }
  let target = state.entityById.get(e.targetId);
  const near = (t: Entity) => D.hypot(t.x - ax, t.y - ay) <= C.RETINUE_ASSIST;
  if (!targetStillValid(state, e, target) || !near(target) || state.tick >= e.targetLockUntil) {
    // the champion's own target first, then the nearest enemy close to the champion
    const ord = alive ? champ!.champ!.order : null;
    let next: Entity | null = null;
    if (ord && ord.type === 'attack') {
      const t = state.entityById.get(ord.targetId);
      if (t && canTarget(state, e, t) && near(t)) next = t;
    }
    if (!next) {
      const t = acquireTarget(state, hash, e);
      if (t && near(t)) next = t;
    }
    if (next && next.id !== e.targetId) e.targetLockUntil = state.tick + C.TARGET_LOCK_TICKS;
    target = next ?? undefined;
    e.targetId = next ? next.id : -1;
  }
  if (target) {
    const d = edgeDistance(e, target);
    if (d <= e.range) {
      e.facing = D.atan2(target.y - e.y, target.x - e.x);
      if (e.attackCd <= 0) performAttack(state, hash, e, target, def);
    } else moveToward(state, e, target.x, target.y, e.speed);
    return;
  }
  if (D.hypot(fx - e.x, fy - e.y) > 0.7) moveToward(state, e, fx, fy, D.hypot(fx - e.x, fy - e.y) > 3 ? catchUp : e.speed);
}

export function moveToward(state: MatchState, e: Entity, gx: number, gy: number, baseSpeed: number): void {
  const dx = gx - e.x;
  const dy = gy - e.y;
  const dist = D.hypot(dx, dy);
  if (dist < 0.05) return;
  let speed = baseSpeed * moveSpeedMult(state, e);
  if (e.momentum) speed *= 1.15;
  const step = Math.min(dist, speed * C.DT);
  e.x += (dx / dist) * step;
  e.y += (dy / dist) * step;
  e.facing = D.atan2(dy, dx);
  e.moving = step > 0.001;
}

function march(state: MatchState, e: Entity): void {
  const path = LANE_PATHS[e.team][e.lane];
  // A troop that chased a target past its next waypoint must not walk back to it (the "random retreat"): skip every
  // waypoint it is already level with or beyond along its lane segment.
  while (e.wp > 0 && e.wp < path.length - 1) {
    const a = path[e.wp - 1];
    const b = path[e.wp];
    const sx = b.x - a.x;
    const sy = b.y - a.y;
    const t = ((e.x - a.x) * sx + (e.y - a.y) * sy) / (sx * sx + sy * sy);
    if (t < 0.97) break;
    e.wp++;
  }
  const wp = Math.min(e.wp, path.length - 1);
  const target = path[wp];
  let gx = target.x;
  let gy = target.y;
  if (wp > 0 && wp < path.length - 1) {
    const prev = path[wp - 1];
    const sx = target.x - prev.x;
    const sy = target.y - prev.y;
    const len = D.hypot(sx, sy) || 1;
    gx += (-sy / len) * e.slot;
    gy += (sx / len) * e.slot;
  }
  if (D.hypot(gx - e.x, gy - e.y) < 1.4 && e.wp < path.length - 1) e.wp++;
  // Only the opening wave rushes out. Pursuit and attack speed stay unchanged.
  const opening = !e.summoned && e.spawnTick === C.PREP_TICKS && state.tick < C.PREP_TICKS + C.OPENING_MARCH_TICKS;
  moveToward(state, e, gx, gy, e.speed * (opening ? 1.8 : 1));

  // Talenta Pack Momentum: 4s of uninterrupted marching and 8s out of combat primes the next attack.
  if (e.faction === 'talenta' && !e.summoned && !e.momentum) {
    const k = hasDoctrine(state, e.owner, 't_hunt') ? 0.5 : 1; // Wild Hunt: primes twice as fast
    if (state.tick - e.marchStartTick >= C.sec(4 * k) && state.tick - e.lastCombatTick >= C.sec(8 * k)) e.momentum = true;
  }
}

export function performAttack(state: MatchState, hash: SpatialHash, e: Entity, target: Entity, def: UnitDef): void {
  e.attackCd = Math.max(1, Math.round(e.attackInterval / attackSpeedMult(state, e)));
  e.lastAttackTick = state.tick;
  e.lastCombatTick = state.tick;
  e.attackCount++;
  let bonus = def.bonusVsHeavy && target.armor === 'heavy' ? 1 + def.bonusVsHeavy : 1;
  if (def.bonusVsStructure && target.kind === 'structure') bonus *= 1 + def.bonusVsStructure;
  if (e.momentum) {
    bonus *= hasDoctrine(state, e.owner, 't_hunt') ? 1.6 : C.MOMENTUM_BONUS;
    e.momentum = false;
  }
  // Doctrines that change how specific troops attack.
  if (e.defId === 'raptor_scout' && e.chargeTargetId !== target.id && hasDoctrine(state, e.owner, 't_pounce')) {
    e.chargeTargetId = target.id;
    bonus *= 2;
  }
  if ((e.defId === 'undying_legionary' || e.defId === 'augmented_death_knight') && target.kind === 'structure' && hasDoctrine(state, e.owner, 'k_breach')) bonus *= 1.4;
  const ranged = e.range >= MELEE_LIMIT;
  state.events.push({ t: 'attack', from: e.id, to: target.id, ranged });
  const ab = def.ability;

  if (ab?.kind === 'siege_shot') {
    const delay = C.sec(ab.telegraph);
    const conc = hasDoctrine(state, e.owner, 'k_concussive');
    const splash = ab.splash + (conc ? 0.4 : 0);
    state.delayed.push({
      id: state.nextId++, at: state.tick + delay, team: e.team, sourceId: e.id, owner: e.owner,
      x: target.x, y: target.y, radius: splash, damage: e.damage * bonus, damageType: e.damageType,
      kind: 'siege_shell', fromChampion: false, isAbility: false, hitsStructures: true,
      slow: conc ? { value: 0.3, ticks: C.sec(2.5) } : undefined,
    });
    state.events.push({ t: 'telegraph', x: target.x, y: target.y, radius: splash, ticks: delay, team: e.team, kind: 'siege' });
    return;
  }

  if (ranged) {
    let chain = ab?.kind === 'chain_lightning' ? ab.targets - 1 : 0;
    let chainFactor = ab?.kind === 'chain_lightning' ? ab.factor : 0;
    if (chain && hasDoctrine(state, e.owner, 't_thunder')) {
      chain += 2;
      chainFactor = 0.85;
    }
    if (e.defId === 'arcbolt_drone' && e.attackCount % 3 === 0 && hasDoctrine(state, e.owner, 'k_capacitors')) {
      chain = 2;
      chainFactor = 0.6;
    }
    state.projectiles.push({
      id: state.nextId++, team: e.team, sourceId: e.id, owner: e.owner, targetId: target.id,
      x: e.x, y: e.y, px: e.x, py: e.y, speed: 16, damage: e.damage * bonus, damageType: e.damageType,
      visual: def.projectile ?? 'bolt', fromChampion: false, isAbility: false,
      chain,
      chainFactor,
      hitIds: [], splash: 0,
    });
    return;
  }

  // Melee
  const dealt = dealDamage(state, e, target, e.damage, e.damageType, { bonusMult: bonus });
  if (ab?.kind === 'charge_slow' && e.chargeTargetId !== target.id) {
    e.chargeTargetId = target.id;
    if (target.kind !== 'structure') {
      addStatus(target, { key: 'horncrest_charge', until: state.tick + C.sec(ab.duration), slow: ab.slow });
      if (hasDoctrine(state, e.owner, 't_stampede')) addStatus(target, { key: 'stampede', until: state.tick + C.sec(1), stun: true });
    }
  }
  if (e.defId === 'clanspear' && target.armor === 'heavy' && target.kind !== 'structure' && hasDoctrine(state, e.owner, 't_spearwall')) {
    if (target.alive) dealDamage(state, e, target, e.damage * 0.3, e.damageType, { bonusMult: bonus });
    addStatus(target, { key: 'spear_wall', until: state.tick + C.sec(2), slow: 0.45 });
  }
  if (e.defId === 'tyrant_beast' && dealt > 0 && hasDoctrine(state, e.owner, 't_apex')) heal(state, e, dealt * 0.3, e.owner);
  if (ab?.kind === 'cleave_every' && e.attackCount % ab.nth === 0) {
    let extra = ab.targets - 1;
    hash.query(target.x, target.y, ab.radius, (o) => {
      if (extra <= 0 || o === target || o.team === e.team || o.kind === 'structure' || !canTarget(state, e, o)) return;
      extra--;
      dealDamage(state, e, o, e.damage, e.damageType, { bonusMult: bonus });
    });
    state.events.push({ t: 'impact', x: target.x, y: target.y, radius: ab.radius, kind: 'cleave', team: e.team });
  }
}

export function updateUnitAbility(state: MatchState, hash: SpatialHash, e: Entity, def: UnitDef): void {
  const ab = def.ability;
  if (!ab || state.tick < e.abilityReadyAt) return;
  switch (ab.kind) {
    case 'self_shield':
      addShield(state, e, 'adk_shield', ab.amount, C.sec(ab.every), e.owner);
      e.abilityReadyAt = state.tick + C.sec(ab.every);
      if (hasDoctrine(state, e.owner, 'k_bulwark')) {
        let n = 4;
        hash.query(e.x, e.y, 2.5, (o) => {
          if (n <= 0 || o === e || o.team !== e.team || o.kind === 'structure' || !o.alive) return;
          n--;
          addShield(state, o, 'bulwark', 35, C.sec(6), e.owner);
        });
      }
      break;
    case 'heal_ally': {
      let best: Entity | null = null;
      let bestRatio = 1;
      hash.query(e.x, e.y, ab.range, (o) => {
        if (o.team !== e.team || o.kind === 'structure' || o.hp >= o.maxHp) return;
        if (ab.ironLegionOnly && o.id !== e.escort && (o.kind !== 'unit' || o.faction !== 'karrnath')) return;
        const ratio = o.hp / o.maxHp;
        if (ratio < bestRatio) {
          bestRatio = ratio;
          best = o;
        }
      });
      if (best) {
        const b = best as Entity;
        heal(state, b, ab.amount * (1 + C.UPGRADE_BONUS * e.upgradeLevel), e.owner);
        state.events.push({ t: 'chain', from: e.id, to: b.id });
        let every = ab.every;
        if (e.defId === 'harmony_technician' && hasDoctrine(state, e.owner, 'k_repairs')) {
          every /= 2;
          addShield(state, b, 'field_repairs', 30, C.sec(4), e.owner);
        }
        if (e.defId === 'tribal_mender' && hasDoctrine(state, e.owner, 't_wards')) addStatus(b, { key: 'spirit_ward', until: state.tick + C.sec(3), mitigation: 0.25 });
        e.abilityReadyAt = state.tick + C.sec(every);
      } else {
        e.abilityReadyAt = state.tick + C.sec(0.5);
      }
      break;
    }
    case 'roar': {
      let any = false;
      hash.query(e.x, e.y, ab.radius, (o) => {
        if (o.team === e.team || o.kind === 'structure' || !o.alive) return;
        any = true;
        addStatus(o, { key: 'tyrant_roar', until: state.tick + C.sec(ab.duration), attackSpeed: -ab.attackSlow });
      });
      if (any) {
        state.events.push({ t: 'impact', x: e.x, y: e.y, radius: ab.radius, kind: 'roar', team: e.team });
        e.abilityReadyAt = state.tick + C.sec(hasDoctrine(state, e.owner, 't_apex') ? 9 : ab.every);
      } else {
        e.abilityReadyAt = state.tick + C.sec(0.5);
      }
      break;
    }
    default:
      break;
  }
}

/** Seismic Stomp doctrine: periodic stun around the Colossus once enemies are close. */
function seismicStomp(state: MatchState, hash: SpatialHash, e: Entity): void {
  if (state.tick < (e.doctrineReadyAt ?? 0)) return;
  const victims: Entity[] = [];
  hash.query(e.x, e.y, 2.6 + 1, (o) => {
    if (o.team === e.team || o.kind === 'structure' || !o.alive || !canTarget(state, e, o)) return;
    if (D.hypot(o.x - e.x, o.y - e.y) - o.radius <= 2.6) victims.push(o);
  });
  if (!victims.length) {
    e.doctrineReadyAt = state.tick + C.sec(0.5);
    return;
  }
  e.doctrineReadyAt = state.tick + C.sec(9);
  for (const o of victims) {
    dealDamage(state, e, o, 45, 'kinetic', {});
    if (o.alive) addStatus(o, { key: 'stomp', until: state.tick + C.sec(0.7), stun: true });
  }
  state.events.push({ t: 'impact', x: e.x, y: e.y, radius: 2.6, kind: 'stomp', team: e.team });
}

function harmonyLattice(state: MatchState, hash: SpatialHash, e: Entity): void {
  let n = 0;
  hash.query(e.x, e.y, 5, (o) => {
    if (o !== e && o.team === e.team && o.kind === 'unit' && o.faction === 'karrnath') n++;
  });
  const bonus = Math.min(C.LATTICE_CAP, Math.floor(n / 3) * 0.05);
  if (bonus > 0) addStatus(e, { key: 'harmony_lattice', until: state.tick + C.TICK_RATE + 1, attackSpeed: bonus });
}

// ── Structures (Nexus & towers) ─────────────────────────────────────────────

export function updateStructure(state: MatchState, hash: SpatialHash, s: Entity): void {
  if (s.damage <= 0) return;
  if (s.attackCd > 0) {
    s.attackCd--;
    return;
  }
  let best: Entity | null = null;
  let bestD = Infinity;
  hash.query(s.x, s.y, s.range, (o) => {
    if (o.team === s.team || o.kind === 'structure' || !canTarget(state, s, o)) return;
    const d = edgeDistance(s, o) + (o.kind === 'champion' ? 1 : 0);
    if (d <= s.range && d < bestD) {
      bestD = d;
      best = o;
    }
  });
  if (!best) return;
  const t = best as Entity;
  s.attackCd = s.attackInterval;
  s.lastAttackTick = state.tick;
  state.events.push({ t: 'attack', from: s.id, to: t.id, ranged: true });
  state.projectiles.push({
    id: state.nextId++, team: s.team, sourceId: s.id, owner: -1, targetId: t.id,
    x: s.x, y: s.y, px: s.x, py: s.y, speed: 20, damage: s.damage, damageType: s.damageType,
    visual: s.structureType === 'nexus' ? 'nexus' : 'tower', fromChampion: false, isAbility: false, chain: 0, chainFactor: 0, hitIds: [],
    splash: s.structureType === 'nexus' ? C.NEXUS_SPLASH : C.TOWER_SPLASH,
  });
}

// ── Projectiles & delayed effects ───────────────────────────────────────────

export function updateProjectiles(state: MatchState, hash: SpatialHash): void {
  const keep = [];
  for (const p of state.projectiles) {
    p.px = p.x;
    p.py = p.y;
    const t = state.entityById.get(p.targetId);
    if (!t || !t.alive) continue; // fizzle
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const dist = D.hypot(dx, dy);
    const step = p.speed * C.DT;
    if (dist <= step + t.radius * 0.5) {
      const source = state.entityById.get(p.sourceId) ?? null;
      dealDamage(state, source, t, p.damage, p.damageType, { ability: p.isAbility, fromChampion: p.fromChampion, owner: p.owner });
      p.hitIds.push(t.id);
      if (p.splash > 0) {
        const others: Entity[] = [];
        hash.query(t.x, t.y, p.splash, (o) => {
          if (o !== t && o.team !== p.team && o.kind !== 'structure' && o.alive) others.push(o);
        });
        for (const o of others) dealDamage(state, source, o, p.damage * SPLASH_FALLOFF, p.damageType, { ability: p.isAbility, fromChampion: p.fromChampion, owner: p.owner });
        state.events.push({ t: 'impact', x: t.x, y: t.y, radius: p.splash, kind: p.visual + '_splash', team: p.team });
      }
      if (p.applySlow && t.alive && t.kind !== 'structure') {
        addStatus(t, { key: 'proj_slow_' + p.visual, until: state.tick + p.applySlow.ticks, slow: p.applySlow.value });
      }
      if (p.chain > 0) chainLightning(state, hash, p, t, source);
      continue;
    }
    p.x += (dx / dist) * step;
    p.y += (dy / dist) * step;
    keep.push(p);
  }
  state.projectiles = keep;
}

function chainLightning(state: MatchState, hash: SpatialHash, p: { team: number; hitIds: number[]; chain: number; chainFactor: number; damage: number; damageType: Entity['damageType']; owner: number }, from: Entity, source: Entity | null): void {
  let last = from;
  let damage = p.damage;
  for (let i = 0; i < p.chain; i++) {
    let next: Entity | null = null;
    let bestD = Infinity;
    hash.query(last.x, last.y, 3.5, (o) => {
      if (o.team === p.team || o.kind === 'structure' || p.hitIds.includes(o.id) || !o.alive) return;
      const d = (o.x - last.x) * (o.x - last.x) + (o.y - last.y) * (o.y - last.y);
      if (d < bestD) {
        bestD = d;
        next = o;
      }
    });
    if (!next) break;
    const n = next as Entity;
    damage *= i === 0 ? p.chainFactor : 1;
    state.events.push({ t: 'chain', from: last.id, to: n.id });
    dealDamage(state, source, n, damage, p.damageType, { owner: p.owner });
    p.hitIds.push(n.id);
    last = n;
  }
}

export function updateDelayed(state: MatchState, hash: SpatialHash): void {
  if (!state.delayed.length) return;
  const keep = [];
  for (const d of state.delayed) {
    if (state.tick < d.at) {
      keep.push(d);
      continue;
    }
    const source = state.entityById.get(d.sourceId) ?? null;
    const victims: Entity[] = [];
    hash.query(d.x, d.y, d.radius, (o) => {
      if (o.team === d.team || !o.alive) return;
      if (o.kind === 'structure' && (!d.hitsStructures || d.isAbility)) return;
      victims.push(o);
    });
    for (const o of victims) {
      dealDamage(state, source, o, d.damage, d.damageType, { ability: d.isAbility, fromChampion: d.fromChampion, owner: d.owner });
      if (d.slow && o.alive && o.kind !== 'structure') addStatus(o, { key: d.kind + '_slow', until: state.tick + d.slow.ticks, slow: d.slow.value });
      if (d.stun && o.alive && o.kind !== 'structure') addStatus(o, { key: d.kind + '_stun', until: state.tick + d.stun, stun: true });
    }
    state.events.push({ t: 'impact', x: d.x, y: d.y, radius: d.radius, kind: d.kind, team: d.team });
  }
  state.delayed = keep;
}

// ── Collision ───────────────────────────────────────────────────────────────

/** Gates physically block enemy troops; allies pass through their own gates. */
export function applyGateBlocking(gates: Entity[], e: Entity): void {
  for (const g of gates) {
    if (!g.alive || g.team === e.team || g.gateLane !== e.lane) continue;
    if (Math.abs(e.y - g.y) > LANE_HALF_WIDTH + 2) continue;
    const line = 0.7 + e.radius;
    if (e.team === 0 && e.px <= g.x - line + 0.01 && e.x > g.x - line) e.x = g.x - line;
    if (e.team === 1 && e.px >= g.x + line - 0.01 && e.x < g.x + line) e.x = g.x + line;
  }
}

export function separate(state: MatchState, hash: SpatialHash): void {
  for (const a of state.entities) {
    if (!a.alive || a.kind === 'structure' || a.speed <= 0) continue;
    hash.query(a.x, a.y, a.radius + 1.2, (b) => {
      // Gates block with their own rule; player structures are not obstacles (troops spawn beside and walk past them).
      if (b === a || !b.alive || b.structureType === 'gate' || b.structureType === 'building') return;
      // Champions are never body-blocked by allied troops.
      if (a.team === b.team && (a.kind === 'champion' || b.kind === 'champion')) return;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) return;
      const d = Math.sqrt(d2) || 0.001;
      const overlap = min - d;
      const nx = d2 > 0 ? dx / d : (a.id % 2 ? 1 : -1);
      const ny = d2 > 0 ? dy / d : 0;
      const bStatic = b.kind === 'structure' || b.speed <= 0;
      if (bStatic) {
        a.x += nx * overlap;
        a.y += ny * overlap;
      } else if (a.id < b.id) {
        const share = overlap * 0.5;
        a.x += nx * share;
        a.y += ny * share;
        b.x -= nx * share;
        b.y -= ny * share;
      }
    });
    a.x = Math.max(0.5, Math.min(MAP_W - 0.5, a.x));
    a.y = Math.max(0.5, Math.min(MAP_H - 0.5, a.y));
  }
}
