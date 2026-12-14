// Holdfast creatures, the 21-wave script and raiders (sends). The Mournland spills over: creatures reuse the
// neutral models and Mourning-touched faction troops. Waves are the same every game; each tests one thing.
import type { UnitAbility, UnitDef } from '../units';
import type { ArmorType, DamageType } from '../../sim/types';
import { waveBounty, waveValue } from '../../sim/holdfast/constants';

export interface HfCreatureDef extends Omit<UnitDef, 'faction'> {
  faction: 'neutral';
  flying?: boolean;
  boss?: boolean;
  /** Mourning-touched tint for reused faction models. */
  tint?: string;
}

interface Archetype {
  id: string;
  name: string;
  model: string;
  modelScale?: number;
  armor: ArmorType;
  damageType: DamageType;
  range: number;
  interval: number;
  speed: number;
  radius: number;
  flying?: boolean;
  ability?: UnitAbility;
  projectile?: string;
  tint?: string;
  description: string;
}

const MOURN = '#8a7fa8';

/** Creature archetypes. HP and damage are set per wave from the wave's budget (see waveCreature). */
const ARCHETYPES: Record<string, Archetype> = {
  goblin: { id: 'goblin', name: 'Goblin Cutthroat', model: 'goblin_raider', armor: 'light', damageType: 'kinetic', range: 1.3, interval: 1.0, speed: 3.0, radius: 0.4, description: 'Quick, light and many.' },
  raptor: { id: 'raptor', name: 'Feral Raptor', model: 'raptor_scout', armor: 'light', damageType: 'kinetic', range: 1.3, interval: 0.8, speed: 3.8, radius: 0.45, tint: MOURN, description: 'Fast hunters.' },
  harpy: { id: 'harpy', name: 'Screech Harpy', model: 'screech_harpy', armor: 'light', damageType: 'arcane', range: 3, interval: 1.2, speed: 3.2, radius: 0.45, flying: true, projectile: 'spirit', description: 'Flying: only ranged fighters can hit it.' },
  ogre: { id: 'ogre', name: 'Ogre Bruiser', model: 'ogre_bruiser', modelScale: 1.2, armor: 'heavy', damageType: 'siege', range: 1.8, interval: 1.6, speed: 2.4, radius: 0.9, description: 'A heavy brute.' },
  husk: { id: 'husk', name: 'Mourning Husk', model: 'undying_legionary', armor: 'heavy', damageType: 'kinetic', range: 1.4, interval: 1.1, speed: 2.6, radius: 0.5, tint: MOURN, description: 'Dead soldiers walking out of the dead-grey mist.' },
  hag: { id: 'hag', name: 'Hag Adept', model: 'hag_adept', armor: 'warded', damageType: 'arcane', range: 4, interval: 1.4, speed: 2.6, radius: 0.5, projectile: 'spirit', ability: { kind: 'heal_ally', amount: 40, every: 5, range: 4, ironLegionOnly: false }, description: 'Warded casters that heal each other.' },
  stampede: { id: 'stampede', name: 'Mourning Horncrest', model: 'horncrest_charger', armor: 'heavy', damageType: 'kinetic', range: 1.6, interval: 1.4, speed: 3.0, radius: 0.7, tint: MOURN, ability: { kind: 'charge_slow', slow: 0.3, duration: 2 }, description: 'Charges into the front line.' },
  ironbound: { id: 'ironbound', name: 'Ironbound Husk', model: 'augmented_death_knight', armor: 'heavy', damageType: 'siege', range: 1.5, interval: 1.3, speed: 2.4, radius: 0.7, tint: MOURN, description: 'Plated dead. Tough against everything but arcane.' },
  chimera: { id: 'chimera', name: 'The Chimera', model: 'chimera', modelScale: 1.6, armor: 'warded', damageType: 'siege', range: 2.2, interval: 1.5, speed: 2.2, radius: 1.3, ability: { kind: 'cleave_every', nth: 3, targets: 3, radius: 2.2 }, description: 'Boss. Three heads, one temper.' },
  rider: { id: 'rider', name: 'Raptor Rider', model: 'raptor_scout', modelScale: 1.15, armor: 'light', damageType: 'kinetic', range: 3.2, interval: 0.9, speed: 3.6, radius: 0.5, projectile: 'dart', tint: MOURN, description: 'Fast ranged skirmishers.' },
  griffon: { id: 'griffon', name: 'Mourning Griffon', model: 'griffon', armor: 'light', damageType: 'arcane', range: 3, interval: 1.1, speed: 3.4, radius: 0.6, flying: true, projectile: 'lightning', tint: MOURN, description: 'Flying: only ranged fighters can hit it.' },
  legion: { id: 'legion', name: 'Dead Legion', model: 'undying_legionary', modelScale: 1.1, armor: 'heavy', damageType: 'kinetic', range: 1.4, interval: 1.0, speed: 2.6, radius: 0.5, tint: MOURN, description: 'Grim and numerous.' },
  witch: { id: 'witch', name: 'Coven Witch', model: 'hag_adept', modelScale: 1.15, armor: 'warded', damageType: 'arcane', range: 4.5, interval: 1.5, speed: 2.5, radius: 0.55, projectile: 'spirit', ability: { kind: 'heal_ally', amount: 70, every: 5, range: 4.5, ironLegionOnly: false }, description: 'Warded casters behind a husk screen.' },
  warlord: { id: 'warlord', name: 'Ogre Warlord', model: 'ogre_bruiser', modelScale: 1.6, armor: 'heavy', damageType: 'siege', range: 2.0, interval: 1.5, speed: 2.3, radius: 1.1, ability: { kind: 'roar', attackSlow: 0.2, duration: 4, every: 12, radius: 4 }, description: 'Mini-boss. Its roar slows your fighters.' },
  wraith: { id: 'wraith', name: 'Storm Wraith', model: 'arcbolt_drone', modelScale: 1.3, armor: 'warded', damageType: 'arcane', range: 4.5, interval: 1.6, speed: 2.8, radius: 0.5, projectile: 'lightning', tint: MOURN, ability: { kind: 'chain_lightning', targets: 3, factor: 0.7 }, description: 'Chain lightning: spread your fighters out.' },
  matriarch: { id: 'matriarch', name: 'Harpy Matriarch', model: 'screech_harpy', modelScale: 1.3, armor: 'light', damageType: 'arcane', range: 3.5, interval: 1.4, speed: 3.0, radius: 0.6, flying: true, projectile: 'spirit', description: 'Flying: only ranged fighters can hit it.' },
  dread: { id: 'dread', name: 'Dread Knight of the Mourning', model: 'augmented_death_knight', modelScale: 1.1, armor: 'heavy', damageType: 'kinetic', range: 1.6, interval: 1.4, speed: 2.5, radius: 0.75, tint: MOURN, ability: { kind: 'cleave_every', nth: 2, targets: 3, radius: 2 }, description: 'Cleaving knights.' },
  piercer: { id: 'piercer', name: 'Armor-piercing Husk', model: 'undying_legionary', modelScale: 1.2, armor: 'heavy', damageType: 'true', range: 1.4, interval: 1.1, speed: 2.6, radius: 0.55, tint: MOURN, description: 'True damage: no armor helps. Bring raw HP.' },
  abomination: { id: 'abomination', name: 'Rhodar Abomination', model: 'rhodar_colossus', modelScale: 2.0, armor: 'heavy', damageType: 'siege', range: 2.4, interval: 1.6, speed: 2.1, radius: 1.4, tint: MOURN, ability: { kind: 'cleave_every', nth: 3, targets: 3, radius: 2.2 }, description: 'Boss. A war-construct the Mourning kept.' },
  lord: { id: 'lord', name: 'The Mourning Lord', model: 'tyrant_beast', modelScale: 2.4, armor: 'warded', damageType: 'true', range: 2.6, interval: 1.4, speed: 2.1, radius: 1.5, tint: MOURN, ability: { kind: 'roar', attackSlow: 0.25, duration: 5, every: 10, radius: 5 }, description: 'Final boss.' },
};

interface Group {
  creature: string;
  count: number;
  /** Share of the wave's HP and damage budget carried by one creature, relative to the others (default 1). */
  weight?: number;
}

export interface HfWaveDef {
  wave: number;
  name: string;
  groups: Group[];
  boss?: boolean;
  tip: string;
}

const W = (wave: number, name: string, groups: Group[], tip: string, boss = false): HfWaveDef => ({ wave, name, groups, tip, boss });

export const HF_WAVES: HfWaveDef[] = [
  W(1, 'Goblin Cutthroats', [{ creature: 'goblin', count: 12 }], 'A simple test: hold the line.'),
  W(2, 'Feral Raptors', [{ creature: 'raptor', count: 12 }], 'Fast: a solid front line stops them.'),
  W(3, 'Goblin Swarm', [{ creature: 'goblin', count: 20 }], 'Many weak creatures: splash and cleave shine.'),
  W(4, 'Screech Harpies', [{ creature: 'harpy', count: 10 }], 'Flying! Only ranged fighters can hit them.'),
  W(5, 'Ogre Bruiser', [{ creature: 'ogre', count: 1, weight: 6 }, { creature: 'goblin', count: 8 }], 'Mini-boss: focus it down.', true),
  W(6, 'Mourning Husks', [{ creature: 'husk', count: 12 }], 'Heavy armor: arcane damage cuts through.'),
  W(7, 'Hag Adepts', [{ creature: 'hag', count: 8 }], 'Warded healers: siege damage and focus fire.'),
  W(8, 'Horncrest Stampede', [{ creature: 'stampede', count: 8 }], 'They charge: put tanks in front.'),
  W(9, 'Ironbound Husks', [{ creature: 'ironbound', count: 10 }], 'Very heavy armor: bring arcane damage.'),
  W(10, 'The Chimera', [{ creature: 'chimera', count: 1 }], 'Boss. Pays for every point of damage dealt, kill or not.', true),
  W(11, 'Raptor Riders', [{ creature: 'rider', count: 14 }], 'Fast ranged skirmishers.'),
  W(12, 'Mourning Griffons', [{ creature: 'griffon', count: 10 }], 'Flying again: enough ranged fighters?'),
  W(13, 'Dead Legion', [{ creature: 'legion', count: 14 }], 'A tide of heavy infantry.'),
  W(14, 'Witch Coven', [{ creature: 'witch', count: 6 }, { creature: 'husk', count: 8, weight: 0.7 }], 'Warded healers behind a screen of husks.'),
  W(15, 'Ogre Warlord', [{ creature: 'warlord', count: 1, weight: 6 }, { creature: 'ogre', count: 4 }], 'Mini-boss: its roar slows your fighters.', true),
  W(16, 'Storm Wraiths', [{ creature: 'wraith', count: 12 }], 'Chain lightning: do not bunch up.'),
  W(17, 'Harpy Matriarchs', [{ creature: 'matriarch', count: 10 }], 'Late flyers: a lot of ranged damage needed.'),
  W(18, 'Dread Knights', [{ creature: 'dread', count: 8 }], 'Cleaving knights: layer your tanks.'),
  W(19, 'Armor-piercing Husks', [{ creature: 'piercer', count: 14 }], 'True damage: armor does not matter, HP does.'),
  W(20, 'Rhodar Abomination', [{ creature: 'abomination', count: 1 }], 'Boss. Pays for every point of damage dealt.', true),
  W(21, 'The Mourning Lord', [{ creature: 'lord', count: 1, weight: 4 }, { creature: 'dread', count: 4 }], 'The final wave.', true),
];

/** Wave budget at wave 1: total creature HP and DPS that a 150-value build should just about hold. (tune) */
const HP_PER_VALUE = 4.8;
const DPS_PER_VALUE = 0.4;
/** Per-wave fine tuning of the budget, set from tools/holdfast-wavecheck.ts. (tune) */
export const WAVE_TUNING: number[] = [
  1, // index 0 unused
  0.9, 0.98, 1.36, 0.98, 1.0, 1.0, 0.88, 1.19, 1.45, 1.08, // waves 1–10
  1.27, 1.23, 1.53, 1.33, 1.55, 0.72, 1.13, 1.02, 1.41, 0.84, 1.19, // waves 11–21
];
/** Bosses carry their wave's budget as HP more than damage: a long fight, not a one-shot. */
const BOSS_HP = 1.2;
const BOSS_DPS = 0.3;
/** Bosses pay this fraction of their bounty per damage dealt, the rest on the kill. */
export const BOSS_DAMAGE_BOUNTY = 0.8;

/** The concrete creature def for a group in a wave: stats are the wave's budget split by weight. */
export function waveCreature(wave: number, group: Group): HfCreatureDef {
  const w = HF_WAVES[wave - 1];
  const a = ARCHETYPES[group.creature];
  const totalWeight = w.groups.reduce((s, g) => s + g.count * (g.weight ?? 1), 0);
  const share = (group.weight ?? 1) / totalWeight;
  const value = waveValue(wave) * WAVE_TUNING[wave];
  const boss = !!w.boss && ((group.weight ?? 1) > 1 || w.groups.length === 1);
  const hp = Math.max(20, Math.round(value * HP_PER_VALUE * share * (boss ? BOSS_HP : 1)));
  const dps = value * DPS_PER_VALUE * share * (boss ? BOSS_DPS : 1);
  return {
    id: `hfc_${a.id}_w${wave}`,
    name: a.name,
    faction: 'neutral',
    role: a.range >= 2.6 ? 'skirmisher' : 'infantry',
    armor: a.armor,
    damageType: a.damageType,
    hp,
    damage: +(dps * a.interval).toFixed(1),
    interval: a.interval,
    range: a.range,
    speed: a.speed,
    radius: a.radius,
    pop: 0,
    perPulse: 0,
    construct: false,
    model: a.model,
    modelScale: a.modelScale,
    ability: a.ability,
    projectile: a.projectile,
    flying: a.flying,
    boss,
    tint: a.tint,
    description: a.description,
  };
}

/** Bounty for one creature of a group. */
export function creatureBounty(wave: number, group: Group): number {
  const w = HF_WAVES[wave - 1];
  const totalWeight = w.groups.reduce((s, g) => s + g.count * (g.weight ?? 1), 0);
  return Math.max(1, Math.round((waveBounty(wave) * (group.weight ?? 1)) / totalWeight));
}

// ── Raiders (sends) ──────────────────────────────────────────────────────────

export interface HfRaiderDef {
  id: string;
  name: string;
  creature: string; // archetype
  count: number;
  shards: number;
  /** Income gained when bought. Income raiders give more; power raiders hit harder. */
  income: number;
  kind: 'income' | 'power';
  hp: number;
  dps: number;
  /** Gold the defender earns for killing one. */
  bounty: number;
  description: string;
}

export const HF_RAIDERS: HfRaiderDef[] = [
  { id: 'r_goblin', name: 'Goblin Cutthroat', creature: 'goblin', count: 1, shards: 20, income: 5, kind: 'income', hp: 160, dps: 10, bounty: 5, description: 'Cheap filler. +5 income.' },
  { id: 'r_harpy', name: 'Screech Harpy', creature: 'harpy', count: 1, shards: 40, income: 10, kind: 'income', hp: 220, dps: 16, bounty: 9, description: 'Flying. +10 income.' },
  { id: 'r_hag', name: 'Hag Adept', creature: 'hag', count: 1, shards: 60, income: 9, kind: 'power', hp: 340, dps: 18, bounty: 12, description: 'Heals the creatures around it. +9 income.' },
  { id: 'r_ogre', name: 'Ogre Bruiser', creature: 'ogre', count: 1, shards: 90, income: 22, kind: 'income', hp: 1000, dps: 26, bounty: 18, description: 'A tank. +22 income.' },
  { id: 'r_raptors', name: 'Raptor Pack', creature: 'raptor', count: 3, shards: 120, income: 18, kind: 'power', hp: 300, dps: 22, bounty: 8, description: 'Three fast hunters. +18 income.' },
  { id: 'r_chimera', name: 'Chimera Whelp', creature: 'chimera', count: 1, shards: 200, income: 30, kind: 'power', hp: 1900, dps: 70, bounty: 40, description: 'Splash damage, mini-boss. +30 income.' },
];
export const HF_RAIDER_BY_ID: Record<string, HfRaiderDef> = Object.fromEntries(HF_RAIDERS.map((r) => [r.id, r]));

export function raiderCreature(r: HfRaiderDef): HfCreatureDef {
  const a = ARCHETYPES[r.creature];
  return {
    id: `hfr_${r.id}`,
    name: r.name,
    faction: 'neutral',
    role: a.range >= 2.6 ? 'skirmisher' : 'infantry',
    armor: a.armor,
    damageType: a.damageType,
    hp: r.hp,
    damage: +(r.dps * a.interval).toFixed(1),
    interval: a.interval,
    range: a.range,
    speed: a.speed,
    radius: r.id === 'r_chimera' ? 1.0 : a.radius,
    pop: 0,
    perPulse: 0,
    construct: false,
    model: a.model,
    modelScale: r.id === 'r_chimera' ? 1.1 : a.modelScale,
    ability: a.ability,
    projectile: a.projectile,
    flying: a.flying,
    tint: '#d06030',
    description: r.description,
  };
}

/** Every creature def that can appear (for the renderer and content validation). */
export function allCreatureDefs(): HfCreatureDef[] {
  const out: HfCreatureDef[] = [];
  for (const w of HF_WAVES) for (const g of w.groups) out.push(waveCreature(w.wave, g));
  for (const r of HF_RAIDERS) out.push(raiderCreature(r));
  return out;
}

export const HF_ARCHETYPES = ARCHETYPES;
