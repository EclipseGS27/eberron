// Champion definitions: stats and ability metadata. Ability behaviour lives in sim/champions.ts.
import type { ChampionId, DamageType } from '../sim/types';

export type Targeting = 'none' | 'point' | 'ally' | 'direction';

export interface AbilityDef {
  id: string;
  key: '1' | '2' | '3' | '4';
  name: string;
  cooldown: number; // seconds
  range: number;
  radius: number; // area preview radius (0 = none)
  targeting: Targeting;
  description: string;
  /** The numbers rank power multiplies (before level and talents), for the rank-up preview. */
  scales?: { label: string; base: number }[];
}

export interface TalentDef {
  name: string;
  description: string;
}

export interface ChampionDef {
  id: ChampionId;
  name: string;
  title: string;
  model: string;
  hp: number;
  damagePerHit: number;
  attackInterval: number;
  range: number;
  speed: number;
  damageType: DamageType;
  projectile: string;
  passive: { name: string; description: string };
  abilities: [AbilityDef, AbilityDef, AbilityDef, AbilityDef];
  /** One pair per talent tier, offered at levels 3, 6, 9 and 12. */
  talents: [TalentDef, TalentDef][];
}

const SUPPORT_DPS = 45 * 0.9; // support role: −10% DPS

export const CHAMPIONS: Record<ChampionId, ChampionDef> = {
  aaren: {
    id: 'aaren',
    name: 'Aaren',
    title: 'Artificer',
    model: 'aaren',
    hp: 950,
    damagePerHit: SUPPORT_DPS,
    attackInterval: 1.0,
    range: 5.5,
    speed: 4.4,
    damageType: 'arcane',
    projectile: 'arcbolt',
    passive: {
      name: 'Workshop',
      description: 'Every third gadget cast cuts the next basic ability cooldown by 2s (once per 10s).',
    },
    abilities: [
      { id: 'arcbolt_turret', key: '1', name: 'Arcbolt Turret', cooldown: 12, range: 6, radius: 0.8, targeting: 'point', description: 'Deploy a turret (300 HP, 42 DPS) for 12s. Max 1.', scales: [{ label: 'Turret damage per shot', base: 42 }] },
      { id: 'shield_projector', key: '2', name: 'Shield Projector', cooldown: 14, range: 6, radius: 3, targeting: 'point', description: 'Emitter for 6s: allies entering radius 3 gain a 100 shield once.', scales: [{ label: 'Shield', base: 100 }] },
      { id: 'repair_drone', key: '3', name: 'Repair Drone', cooldown: 12, range: 7, radius: 0, targeting: 'ally', description: 'Drone heals an ally 120 over 3s (+30 on constructs).', scales: [{ label: 'Heal', base: 120 }] },
      { id: 'tapestry_array', key: '4', name: 'Tapestry Array', cooldown: 75, range: 0, radius: 5, targeting: 'none', description: 'Gadget network radius 5 for 8s: allies gain +15% attack speed and 40 shield every 3s.', scales: [{ label: 'Shield per pulse', base: 40 }] },
    ],
    talents: [
      [
        { name: 'Twin Turrets', description: 'Arcbolt Turret: keep two turrets deployed at once.' },
        { name: 'Pulse Emitter', description: 'Shield Projector re-shields everyone inside every 2s (70% strength).' },
      ],
      [
        { name: 'Storm Lattice', description: 'Tapestry Array also zaps every enemy inside for 70 each pulse.' },
        { name: 'Drone Swarm', description: 'Repair Drone also heals up to 2 more injured allies near the target (60%).' },
      ],
      [
        { name: 'Overcharged Coils', description: 'Arcbolt Turrets attack 30% faster and have +150 HP.' },
        { name: 'Hardlight Barrier', description: 'Shield Projector shields are 50% stronger.' },
      ],
      [
        { name: 'Grand Tapestry', description: 'Tapestry Array covers radius 7 and lasts 12s.' },
        { name: 'Master Artificer', description: 'Basic ability cooldowns are 20% shorter.' },
      ],
    ],
  },
  ruehnar: {
    id: 'ruehnar',
    name: 'Ruehnar',
    title: 'Lore Bard',
    model: 'ruehnar',
    hp: 950,
    damagePerHit: SUPPORT_DPS,
    attackInterval: 1.0,
    range: 5.0,
    speed: 4.4,
    damageType: 'kinetic',
    projectile: 'note',
    passive: {
      name: 'Griffon Companion',
      description: 'When Rue casts a skill, his griffon strikes the nearest enemy for 30 (6s internal cooldown).',
    },
    abilities: [
      { id: 'lores_refrain', key: '1', name: "Lore's Refrain", cooldown: 8, range: 6, radius: 0, targeting: 'direction', description: 'Cone: 80 arcane to enemies, +10% attack speed to allies for 3s. Spear form: a 100 kinetic sweep.', scales: [{ label: 'Cone damage', base: 80 }, { label: 'Spear-form sweep', base: 100 }] },
      { id: 'inspiring_ballad', key: '2', name: 'Inspiring Ballad', cooldown: 13, range: 7, radius: 0, targeting: 'ally', description: 'Heal an ally 115 and cleanse slows.', scales: [{ label: 'Heal', base: 115 }] },
      { id: 'griffon_dive', key: '3', name: 'Griffon Dive', cooldown: 14, range: 8, radius: 2, targeting: 'point', description: 'Griffon swoops: 115 damage in radius 2 and 25% slow for 2s.', scales: [{ label: 'Damage', base: 115 }] },
      { id: 'spear_of_resolve', key: '4', name: 'Spear of Resolve', cooldown: 75, range: 0, radius: 0, targeting: 'none', description: '12s spear form: +25% move speed, +30% basic damage, melee thrusts cleave.' },
    ],
    talents: [
      [
        { name: 'Echoing Verse', description: "Lore's Refrain echoes 0.8s later where it ends, hitting again for 60%." },
        { name: 'Rallying Ballad', description: 'Inspiring Ballad also heals and cleanses every ally within 3.5 of the target (60%).' },
      ],
      [
        { name: 'Unbroken Resolve', description: 'Spear of Resolve: basic attacks heal Rue for 35% of the damage, and it lasts +3s.' },
        { name: 'Talon Strike', description: 'Griffon Dive stuns for 1s instead of slowing, and readies the griffon to strike again.' },
      ],
      [
        { name: "Skald's Cadence", description: "Lore's Refrain recharges 3s faster and its cone is wider (50°)." },
        { name: 'Sky Hunter', description: 'The griffon strikes every 3s (from 6s) for 60 damage (from 30).' },
      ],
      [
        { name: 'Legend of the Spear', description: 'Spear of Resolve: +50% basic damage (from 30%) and thrusts cleave 4 enemies (from 2).' },
        { name: 'Anthem of Heroes', description: 'Inspiring Ballad also grants a 120 shield and +20% attack speed for 4s.' },
      ],
    ],
  },
};
