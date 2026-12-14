import { LATTICE_CAP, MOMENTUM_BONUS } from '../sim/constants';
import type { FactionId } from '../sim/types';
import { BUILDINGS, KEYSTONES } from './buildings';
import { CHAMPIONS } from './champions';
import { UNITS } from './units';

export * from './buildings';
export * from './doctrines';
export * from './champions';
export * from './units';
export * from './planes';

export interface FactionDef {
  id: FactionId;
  name: string;
  subtitle: string;
  passive: { name: string; description: string };
  color: string;
  /** Champion retinue: [bodyguard from Tier I, support from Tier II]. */
  retinue: [string, string];
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  karrnath: {
    id: 'karrnath',
    name: 'Karrnath',
    subtitle: 'The Iron Legion',
    color: '#9fb4d8',
    retinue: ['augmented_death_knight', 'harmony_technician'],
    passive: {
      name: 'Harmony Lattice · Soul Recycling',
      description:
        `Every 3 nearby Iron Legion units grant +5% attack speed (max ${Math.round(LATTICE_CAP * 100)}%). Every 5 troop deaths store a soul charge (max 3); each pulse spends one to shield the most injured troop for 100.`,
    },
  },
  talenta: {
    id: 'talenta',
    name: 'Talenta',
    subtitle: 'Clans of Gatherhold',
    color: '#e0a35c',
    retinue: ['clanspear', 'tribal_mender'],
    passive: {
      name: 'Pack Momentum',
      description: `After 4s marching and 8s out of combat, troops gain +15% speed until their first strike, which deals +${Math.round((MOMENTUM_BONUS - 1) * 100)}% damage.`,
    },
  },
};

/** Validate content on load. Returns a list of problems (empty = valid). */
export function validateContent(): string[] {
  const errors: string[] = [];
  const idRe = /^[a-z][a-z0-9_]*$/;
  for (const [key, u] of Object.entries(UNITS)) {
    if (key !== u.id) errors.push(`unit key ${key} != id ${u.id}`);
    if (!idRe.test(u.id)) errors.push(`unit id not snake_case: ${u.id}`);
    if (u.hp <= 0 || u.damage < 0 || u.interval <= 0 || u.range <= 0) errors.push(`unit ${u.id} has invalid stats`);
  }
  for (const [key, b] of Object.entries(BUILDINGS)) {
    if (key !== b.id) errors.push(`building key ${key} != id ${b.id}`);
    if (!idRe.test(b.id)) errors.push(`building id not snake_case: ${b.id}`);
    if (b.kind === 'production') {
      if (!b.unit || !UNITS[b.unit]) errors.push(`building ${b.id} produces unknown unit ${b.unit}`);
      else if (UNITS[b.unit].faction !== b.faction) errors.push(`building ${b.id} produces a unit of another faction`);
    }
    if (b.tier < 1 || b.tier > 3) errors.push(`building ${b.id} invalid tier`);
  }
  for (const f of Object.keys(FACTIONS) as FactionId[]) {
    const ks = KEYSTONES[f];
    if (!BUILDINGS[ks.building] || BUILDINGS[ks.building].kind !== 'keystone') errors.push(`faction ${f} keystone missing`);
    const prod = Object.values(BUILDINGS).filter((b) => b.faction === f && b.kind === 'production');
    if (prod.length !== 6) errors.push(`faction ${f} should have 6 production buildings, has ${prod.length}`);
    const hotkeys = new Set(Object.values(BUILDINGS).filter((b) => b.faction === f).map((b) => b.hotkey));
    if (hotkeys.size !== Object.values(BUILDINGS).filter((b) => b.faction === f).length) errors.push(`faction ${f} has duplicate hotkeys`);
  }
  for (const c of Object.values(CHAMPIONS)) {
    if (c.abilities.map((a) => a.key).join('') !== '1234') errors.push(`champion ${c.id} ability keys must be 1234`);
  }
  return errors;
}
