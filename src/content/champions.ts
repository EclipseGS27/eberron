// Champion definitions: stats and ability metadata. Ability behaviour lives in sim/champions.ts.
import type { ChampionId, DamageType } from '../sim/types';

export type Targeting = 'none' | 'point' | 'ally' | 'direction';

export interface AbilityDef {
  id: string;
  key: 'Q' | 'W' | 'E' | 'R';
  name: string;
  cooldown: number; // seconds
  range: number;
  radius: number; // area preview radius (0 = none)
  targeting: Targeting;
  description: string;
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
  talents: [[TalentDef, TalentDef], [TalentDef, TalentDef]];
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
      { id: 'arcbolt_turret', key: 'Q', name: 'Arcbolt Turret', cooldown: 12, range: 6, radius: 0.8, targeting: 'point', description: 'Deploy a turret (250 HP, 30 DPS) for 12s. Max 1.' },
      { id: 'shield_projector', key: 'W', name: 'Shield Projector', cooldown: 14, range: 6, radius: 3, targeting: 'point', description: 'Emitter for 6s: allies entering radius 3 gain a 100 shield once.' },
      { id: 'repair_drone', key: 'E', name: 'Repair Drone', cooldown: 12, range: 7, radius: 0, targeting: 'ally', description: 'Drone heals an ally 120 over 3s (+30 on constructs).' },
      { id: 'tapestry_array', key: 'R', name: 'Tapestry Array', cooldown: 75, range: 0, radius: 5, targeting: 'none', description: 'Gadget network radius 5 for 8s: allies gain +15% attack speed and 40 shield every 3s.' },
    ],
    talents: [
      [
        { name: 'Overcharged Coils', description: 'Turret +8 DPS.' },
        { name: 'Layered Wards', description: 'Projector shield +50.' },
      ],
      [
        { name: 'Extended Tapestry', description: 'Array lasts +2s.' },
        { name: 'Field Surgeon', description: 'Drone heals +60.' },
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
      { id: 'lores_refrain', key: 'Q', name: "Lore's Refrain", cooldown: 8, range: 6, radius: 0, targeting: 'direction', description: 'Cone: 100 arcane to enemies, +10% attack speed to allies for 3s. Spear form: a 120 kinetic sweep.' },
      { id: 'inspiring_ballad', key: 'W', name: 'Inspiring Ballad', cooldown: 13, range: 7, radius: 0, targeting: 'ally', description: 'Heal an ally 115 and cleanse slows.' },
      { id: 'griffon_dive', key: 'E', name: 'Griffon Dive', cooldown: 14, range: 8, radius: 2, targeting: 'point', description: 'Griffon swoops: 115 damage in radius 2 and 25% slow for 2s.' },
      { id: 'spear_of_resolve', key: 'R', name: 'Spear of Resolve', cooldown: 75, range: 0, radius: 0, targeting: 'none', description: '12s spear form: +25% move speed, +30% basic damage, melee thrusts cleave.' },
    ],
    talents: [
      [
        { name: 'Far-Carrying Verse', description: "Lore's Refrain range +2." },
        { name: 'Swelling Chorus', description: 'Inspiring Ballad heals +50.' },
      ],
      [
        { name: 'Unbroken Resolve', description: 'Spear of Resolve lasts +3s.' },
        { name: 'Wide Talons', description: 'Griffon Dive radius +1.' },
      ],
    ],
  },
};
