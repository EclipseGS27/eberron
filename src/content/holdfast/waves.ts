// Holdfast creatures, the 21-wave script and raiders (sends). Droaam marches: every wave is drawn from the Droaam
// models (goblins, harpies, ogres, hags, the Colosseum Engine, the chimera). Waves are the same every game; each
// tests one thing.
import type { UnitAbility, UnitDef } from '../units';
import type { ArmorType, DamageType } from '../../sim/types';
import { waveBounty, waveValue } from '../../sim/holdfast/constants';

export interface HfCreatureDef extends Omit<UnitDef, 'faction'> {
  faction: 'neutral';
  flying?: boolean;
  boss?: boolean;
  /** Colour wash that marks a veteran variant of a shared model (see AssetLibrary.tintMaterial). */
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

// Every creature is Droaam's: the Oracle's Dominion sends its warbands down both lanes. Six models carry the whole
// bestiary. Each first appears plain, and later waves bring larger, tinted veterans of the same kind. Tints are
// blended over the model's own colours by the renderer.
const ARCHETYPES: Record<string, Archetype> = {
  // Waves 1–5: goblins, harpies and the first ogre.
  goblin: { id: 'goblin', name: 'Goblin Cutthroat', model: 'goblin_raider', armor: 'light', damageType: 'kinetic', range: 1.3, interval: 1.0, speed: 3.0, radius: 0.4, description: 'Quick, light and many.' },
  skulker: { id: 'skulker', name: 'Goblin Skulker', model: 'goblin_raider', modelScale: 0.9, armor: 'light', damageType: 'kinetic', range: 1.3, interval: 0.8, speed: 3.8, radius: 0.45, tint: '#7fae55', description: 'Fast runners that slip past a thin line.' },
  harpy: { id: 'harpy', name: 'Screech Harpy', model: 'screech_harpy', armor: 'light', damageType: 'arcane', range: 3, interval: 1.2, speed: 3.2, radius: 0.45, flying: true, projectile: 'spirit', description: 'Flying: only ranged fighters can hit it.' },
  ogre: { id: 'ogre', name: 'Ogre Bruiser', model: 'ogre_bruiser', modelScale: 1.2, armor: 'heavy', damageType: 'siege', range: 1.8, interval: 1.6, speed: 2.4, radius: 0.9, description: 'A heavy brute.' },
  // Waves 6–10: shields, hags, ogre packs, the Colosseum's engines and the Chimera.
  shieldbearer: { id: 'shieldbearer', name: 'Goblin Shieldbearer', model: 'goblin_raider', modelScale: 1.1, armor: 'heavy', damageType: 'kinetic', range: 1.4, interval: 1.1, speed: 2.6, radius: 0.5, tint: '#8f9bb0', description: 'Goblins behind iron shields: arcane damage cuts through.' },
  hag: { id: 'hag', name: 'Hag Adept', model: 'hag_adept', armor: 'warded', damageType: 'arcane', range: 4, interval: 1.4, speed: 2.6, radius: 0.5, projectile: 'spirit', ability: { kind: 'heal_ally', amount: 40, every: 5, range: 4, ironLegionOnly: false }, description: 'Warded casters that heal each other.' },
  charger: { id: 'charger', name: 'Ogre Charger', model: 'ogre_bruiser', modelScale: 1.05, armor: 'heavy', damageType: 'kinetic', range: 1.6, interval: 1.4, speed: 3.0, radius: 0.7, tint: '#c8743f', ability: { kind: 'charge_slow', slow: 0.3, duration: 2 }, description: 'Charges into the front line.' },
  engine: { id: 'engine', name: 'Colosseum Engine', model: 'colosseum_engine', modelScale: 1.15, armor: 'heavy', damageType: 'siege', range: 6, interval: 2.4, speed: 2.0, radius: 0.85, projectile: 'shell', description: 'Arena catapults: they outrange most fighters. Reach them fast.' },
  chimera: { id: 'chimera', name: 'The Chimera', model: 'chimera', modelScale: 1.6, armor: 'warded', damageType: 'siege', range: 2.2, interval: 1.5, speed: 2.2, radius: 1.3, ability: { kind: 'cleave_every', nth: 3, targets: 3, radius: 2.2 }, description: 'Boss. Three heads, one temper.' },
  // Waves 11–16: veterans of every kind.
  slinger: { id: 'slinger', name: 'Goblin Slinger', model: 'goblin_raider', modelScale: 0.95, armor: 'light', damageType: 'kinetic', range: 3.2, interval: 0.9, speed: 3.6, radius: 0.5, projectile: 'dart', tint: '#d9a441', description: 'Fast ranged skirmishers.' },
  stormwing: { id: 'stormwing', name: 'Harpy Stormwing', model: 'screech_harpy', modelScale: 1.1, armor: 'light', damageType: 'arcane', range: 3, interval: 1.1, speed: 3.4, radius: 0.6, flying: true, projectile: 'lightning', tint: '#5f95de', description: 'Flying: only ranged fighters can hit it.' },
  mercenary: { id: 'mercenary', name: 'Hobgoblin Mercenary', model: 'goblin_raider', modelScale: 1.25, armor: 'heavy', damageType: 'kinetic', range: 1.4, interval: 1.0, speed: 2.6, radius: 0.5, tint: '#c9643c', description: 'Graywall sellswords: grim and numerous.' },
  coven: { id: 'coven', name: 'Coven Hag', model: 'hag_adept', modelScale: 1.15, armor: 'warded', damageType: 'arcane', range: 4.5, interval: 1.5, speed: 2.5, radius: 0.55, projectile: 'spirit', tint: '#a070e0', ability: { kind: 'heal_ally', amount: 70, every: 5, range: 4.5, ironLegionOnly: false }, description: 'Warded casters behind a shield wall.' },
  warlord: { id: 'warlord', name: 'Ogre Warlord', model: 'ogre_bruiser', modelScale: 1.6, armor: 'heavy', damageType: 'siege', range: 2.0, interval: 1.5, speed: 2.3, radius: 1.1, tint: '#8c3b2e', ability: { kind: 'roar', attackSlow: 0.2, duration: 4, every: 12, radius: 4 }, description: 'Mini-boss. Its roar slows your fighters.' },
  stormhag: { id: 'stormhag', name: 'Storm Hag', model: 'hag_adept', modelScale: 1.05, armor: 'warded', damageType: 'arcane', range: 4.5, interval: 1.6, speed: 2.8, radius: 0.5, projectile: 'lightning', tint: '#4cc3e8', ability: { kind: 'chain_lightning', targets: 3, factor: 0.7 }, description: 'Chain lightning: spread your fighters out.' },
  // Waves 17–21: the elite, and the Daughters of Sora Kell.
  matriarch: { id: 'matriarch', name: 'Harpy Matriarch', model: 'screech_harpy', modelScale: 1.3, armor: 'light', damageType: 'arcane', range: 3.5, interval: 1.4, speed: 3.0, radius: 0.6, flying: true, projectile: 'spirit', tint: '#d0508f', description: 'Flying: only ranged fighters can hit it.' },
  executioner: { id: 'executioner', name: 'Ogre Executioner', model: 'ogre_bruiser', modelScale: 1.15, armor: 'heavy', damageType: 'kinetic', range: 1.6, interval: 1.4, speed: 2.5, radius: 0.75, tint: '#5d6070', ability: { kind: 'cleave_every', nth: 2, targets: 3, radius: 2 }, description: 'Cleaving brutes: layer your tanks.' },
  champion: { id: 'champion', name: 'Arena Champion', model: 'goblin_raider', modelScale: 1.3, armor: 'heavy', damageType: 'true', range: 1.4, interval: 1.1, speed: 2.6, radius: 0.55, tint: '#e8c35a', description: 'True damage: no armor helps. Bring raw HP.' },
  elder: { id: 'elder', name: 'The Elder Chimera', model: 'chimera', modelScale: 2.2, armor: 'heavy', damageType: 'siege', range: 2.4, interval: 1.6, speed: 2.1, radius: 1.4, tint: '#d4552f', ability: { kind: 'cleave_every', nth: 3, targets: 3, radius: 2.2 }, description: 'Boss. The oldest beast of the Barrens.' },
  daughter: { id: 'daughter', name: 'Sora Katra', model: 'hag_adept', modelScale: 2.4, armor: 'warded', damageType: 'true', range: 2.6, interval: 1.4, speed: 2.1, radius: 1.5, tint: '#6b2c91', ability: { kind: 'roar', attackSlow: 0.25, duration: 5, every: 10, radius: 5 }, description: 'Final boss: a Daughter of Sora Kell, ruler of Droaam.' },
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
  W(2, 'Goblin Skulkers', [{ creature: 'skulker', count: 12 }], 'Fast: a solid front line stops them.'),
  W(3, 'Goblin Swarm', [{ creature: 'goblin', count: 20 }], 'Many weak creatures: splash and cleave shine.'),
  W(4, 'Screech Harpies', [{ creature: 'harpy', count: 10 }], 'Flying! Only ranged fighters can hit them.'),
  W(5, 'Ogre Bruiser', [{ creature: 'ogre', count: 1, weight: 6 }, { creature: 'goblin', count: 8 }], 'Mini-boss: focus it down.', true),
  W(6, 'Goblin Shieldbearers', [{ creature: 'shieldbearer', count: 12 }], 'Heavy armor: arcane damage cuts through.'),
  W(7, 'Hag Adepts', [{ creature: 'hag', count: 8 }], 'Warded healers: siege damage and focus fire.'),
  W(8, 'Ogre Chargers', [{ creature: 'charger', count: 8 }], 'They charge: put tanks in front.'),
  W(9, 'Colosseum Engines', [{ creature: 'engine', count: 6 }], 'Siege engines that outrange you: tough melee fighters reach them first.'),
  W(10, 'The Chimera', [{ creature: 'chimera', count: 1 }], 'Boss. Pays for every point of damage dealt, kill or not.', true),
  W(11, 'Goblin Slingers', [{ creature: 'slinger', count: 14 }], 'Fast ranged skirmishers.'),
  W(12, 'Harpy Stormwings', [{ creature: 'stormwing', count: 10 }], 'Flying again: enough ranged fighters?'),
  W(13, 'Hobgoblin Mercenaries', [{ creature: 'mercenary', count: 14 }], 'A tide of heavy infantry.'),
  W(14, 'Hag Coven', [{ creature: 'coven', count: 6 }, { creature: 'shieldbearer', count: 8, weight: 0.7 }], 'Warded healers behind a shield wall.'),
  W(15, 'Ogre Warlord', [{ creature: 'warlord', count: 1, weight: 6 }, { creature: 'ogre', count: 4 }], 'Mini-boss: its roar slows your fighters.', true),
  W(16, 'Storm Hags', [{ creature: 'stormhag', count: 12 }], 'Chain lightning: do not bunch up.'),
  W(17, 'Harpy Matriarchs', [{ creature: 'matriarch', count: 10 }], 'Late flyers: a lot of ranged damage needed.'),
  W(18, 'Ogre Executioners', [{ creature: 'executioner', count: 8 }], 'Cleaving brutes: layer your tanks.'),
  W(19, 'Arena Champions', [{ creature: 'champion', count: 14 }], 'True damage: armor does not matter, HP does.'),
  W(20, 'The Elder Chimera', [{ creature: 'elder', count: 1 }], 'Boss. Pays for every point of damage dealt.', true),
  W(21, 'The Daughter of Sora Kell', [{ creature: 'daughter', count: 1, weight: 4 }, { creature: 'executioner', count: 4 }], 'The final wave: Sora Katra and her guard.', true),
];

/** Wave budget at wave 1: total creature HP and DPS that a 150-value build should just about hold. (tune) */
const HP_PER_VALUE = 4.8;
const DPS_PER_VALUE = 0.4;
/** Per-wave fine tuning of the budget, set from tools/holdfast-wavecheck.ts. (tune) */
export const WAVE_TUNING: number[] = [
  1, // index 0 unused
  0.9, 0.98, 1.36, 0.98, 1.0, 1.0, 0.82, 1.19, 0.98, 1.08, // waves 1–10 (recalibrated for the Droaam roster)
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
  { id: 'r_engine', name: 'Colosseum Engine', creature: 'engine', count: 1, shards: 120, income: 18, kind: 'power', hp: 950, dps: 55, bounty: 24, description: 'A siege engine that outranges most fighters. +18 income.' },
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
