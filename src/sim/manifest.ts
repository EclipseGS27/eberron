// Manifest Zones (optional, docs/MANIFEST_ZONES.md): at 3:00, 7:00, 11:00 and 15:00 a plane grows coterminous and a
// zone opens on a symmetric site for two minutes, after a 20s warning. Everyone inside (troops and champions, both
// teams; never structures) plays by that plane's rules. For the last 20s the zone surges: bigger and stronger.
// Sites and planes are drawn with state.rng: no plane twice per match, no site twice in a row, and the zones that
// open during sudden death draw only from the high-swing planes.
import { PLANES, PLANE_IDS, UNITS, type PlaneDef } from '../content';
import { heal, kill } from './combat';
import * as C from './constants';
import { MANIFEST_SITES } from './map';
import { nextRandom } from './rng';
import type { Entity, MatchState } from './types';
import * as D from './dmath';

type Numeric = 'dps' | 'healPct' | 'regenPct' | 'damageOut' | 'damageIn' | 'moveSpeed' | 'attackSpeed' | 'range' | 'rangedDamage' | 'lifesteal' | 'abilityDamage';

export function zoneOpen(state: MatchState): boolean {
  const z = state.manifest;
  return !!z && state.tick >= z.openTick && state.tick < z.closeTick;
}

export function zoneSurging(state: MatchState): boolean {
  const z = state.manifest;
  return !!z && state.tick >= z.surgeTick && state.tick < z.closeTick;
}

export function zoneRadius(state: MatchState): number {
  return C.ZONE_RADIUS * (zoneSurging(state) ? C.ZONE_SURGE_RADIUS : 1);
}

export function planeOf(e: Entity): PlaneDef | null {
  return e.plane ? PLANES[e.plane] : null;
}

/** A plane's numeric modifier for an entity inside the zone (0 outside), scaled up during the surge. */
export function planeMod(state: MatchState, e: Entity, key: Numeric): number {
  if (!e.plane) return 0;
  const v = PLANES[e.plane][key];
  return v ? v * (zoneSurging(state) ? C.ZONE_SURGE_POWER : 1) : 0;
}

function pick<T>(state: MatchState, arr: T[]): T {
  return arr[Math.floor(nextRandom(state) * arr.length) % arr.length];
}

function announce(state: MatchState): void {
  const openTick = state.nextManifestTick;
  const sites = MANIFEST_SITES.map((_, i) => i).filter((i) => i !== state.manifestLastSite);
  const site = pick(state, sites);
  let planes = PLANE_IDS.filter((p) => !state.manifestPlanes.includes(p));
  if (openTick >= C.OVERTIME_START) {
    const swing = planes.filter((p) => PLANES[p].highSwing);
    if (swing.length) planes = swing;
  }
  if (!planes.length) planes = PLANE_IDS.slice();
  const plane = pick(state, planes);
  state.manifestPlanes.push(plane);
  state.manifestLastSite = site;
  const closeTick = Math.min(openTick + C.ZONE_DURATION, C.MATCH_CAP_TICKS);
  state.manifest = { plane, site, x: MANIFEST_SITES[site].x, y: MANIFEST_SITES[site].y, warnTick: state.tick, openTick, surgeTick: closeTick - C.ZONE_SURGE, closeTick };
  state.events.push({ t: 'zone_warning' });
}

export function updateManifest(state: MatchState): void {
  for (const e of state.entities) if (e.plane) e.plane = undefined;
  if (!state.manifestEnabled) return;
  const t = state.tick;
  if (!state.manifest && t >= state.nextManifestTick - C.ZONE_WARNING && state.nextManifestTick < C.MATCH_CAP_TICKS) announce(state);
  const z = state.manifest;
  if (!z) return;
  if (t === z.openTick) state.events.push({ t: 'zone_open' });
  if (t === z.surgeTick) state.events.push({ t: 'zone_surge' });
  if (t >= z.closeTick) {
    state.manifest = null;
    state.nextManifestTick += C.ZONE_INTERVAL;
    state.events.push({ t: 'zone_close' });
    restoreRanges(state);
    return;
  }
  if (t < z.openTick) return;

  const r = zoneRadius(state);
  const perSecond = (t - z.openTick) % C.TICK_RATE === 0;
  const def = PLANES[z.plane];
  for (const e of state.entities) {
    if (!e.alive || e.kind === 'structure') continue;
    if (D.hypot(e.x - z.x, e.y - z.y) > r + e.radius) continue;
    e.plane = z.plane;
    if (!perSecond) continue;
    if (def.dps) burn(state, e, def.dps * (zoneSurging(state) ? C.ZONE_SURGE_POWER : 1));
    if (def.healPct) heal(state, e, e.maxHp * planeMod(state, e, 'healPct'), -1);
    if (def.regenPct && e.kind === 'unit' && t - e.lastCombatTick >= C.sec(2)) heal(state, e, e.maxHp * planeMod(state, e, 'regenPct'), -1);
  }
  restoreRanges(state);
}

/** Troop attack range follows the plane (Mabar shortens it); champions apply it in their own update. */
function restoreRanges(state: MatchState): void {
  for (const e of state.entities) {
    if (e.kind !== 'unit' || !e.alive) continue;
    const def = UNITS[e.defId];
    if (!def) continue;
    const k = 1 + planeMod(state, e, 'range');
    e.range = k === 1 ? def.range : Math.max(1.5, def.range * k);
  }
}

/** Planar damage: ignores armor and shields, never kills an invulnerable champion. */
function burn(state: MatchState, e: Entity, amount: number): void {
  if (e.kind === 'champion' && e.champ!.invulnerableUntil > state.tick) return;
  const dealt = Math.round(amount);
  e.hp -= dealt;
  state.events.push({ t: 'hit', id: e.id, amount: dealt, x: e.x, y: e.y, ability: true });
  if (e.hp <= 0) kill(state, e);
}
