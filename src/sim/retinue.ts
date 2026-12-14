// Champion retinue: a few faction troops that follow the champion instead of marching a lane.
// Tier I: a bodyguard. Tier II: adds a support troop. Tier III: both are upgraded (level 2).
// A fallen retinue troop returns at the champion's shrine after RETINUE_RESPAWN. Retinue troops cost no
// population, get Armory research, and are not counted in lane strength.
import { FACTIONS, UNITS } from '../content';
import * as C from './constants';
import { CHAMPION_SPAWN, LANE_SPLIT_Y } from './map';
import { spawnUnit } from './state';
import type { Entity, MatchState, Player } from './types';

export function retinueSize(p: Player): number {
  return p.tier >= 2 ? 2 : 1;
}

export function retinueLevel(p: Player): number {
  return p.tier >= 3 ? 2 : 0;
}

export function updateRetinue(state: MatchState): void {
  for (const p of state.players) {
    const ids = FACTIONS[p.faction].retinue;
    while (p.retinue.length < retinueSize(p)) p.retinue.push({ defId: ids[p.retinue.length], entityId: -1, respawnAt: state.tick });
    const champ = state.entityById.get(p.championEntity);
    for (const slot of p.retinue) {
      const e = slot.entityId >= 0 ? state.entityById.get(slot.entityId) : undefined;
      if (e && e.alive) {
        upgradeInPlace(e, retinueLevel(p));
        continue;
      }
      if (slot.entityId >= 0) {
        // just fell: start the return timer
        slot.entityId = -1;
        slot.respawnAt = state.tick + C.RETINUE_RESPAWN;
      }
      if (state.tick < slot.respawnAt || !champ) continue;
      const home = CHAMPION_SPAWN[p.team];
      const k = p.retinue.indexOf(slot);
      const u = spawnUnit(state, UNITS[slot.defId], p.index, home.x + (k ? -1.2 : 1.2), home.y + 1.2, home.y < LANE_SPLIT_Y ? 0 : 1, {
        upgradeLevel: retinueLevel(p),
      });
      u.escort = champ.id;
      u.pop = 0;
      u.slot = k;
      slot.entityId = u.id;
    }
  }
}

/** Tier III reached while the troop is alive: raise it to the new level without resetting its health ratio. */
function upgradeInPlace(e: Entity, level: number): void {
  if (e.upgradeLevel >= level) return;
  const k = (1 + C.UPGRADE_BONUS * level) / (1 + C.UPGRADE_BONUS * e.upgradeLevel);
  e.maxHp = Math.round(e.maxHp * k);
  e.hp = Math.round(e.hp * k);
  e.damage *= k;
  e.upgradeLevel = level;
}
