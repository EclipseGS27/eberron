// Army unit definitions for the vertical slice (Karrnath vs Talenta).
// Base numbers come from the GDD §6 archetype table; faction modifiers from §7.
import type { ArmorType, DamageType, FactionId, Role } from '../sim/types';

export interface UnitDef {
  id: string;
  name: string;
  faction: FactionId;
  role: Role;
  armor: ArmorType;
  damageType: DamageType;
  hp: number;
  damage: number;
  interval: number; // seconds
  range: number;
  speed: number;
  radius: number;
  pop: number;
  perPulse: number;
  construct: boolean;
  /** Model key in assets/models (without .glb). Missing → placeholder silhouette. */
  model?: string;
  modelScale?: number;
  ability?: UnitAbility;
  bonusVsHeavy?: number; // extra damage fraction against heavy armor
  bonusVsStructure?: number; // extra damage fraction against gates, towers and the Nexus
  flanker?: boolean; // prefers ranged backline targets over the nearest enemy
  projectile?: string; // visual key for ranged attacks
  /** What this troop is built to beat: the reason to build it. Shown first in tooltips. */
  strong?: string;
  /** What beats it. */
  weak?: string;
  description: string;
}

export type UnitAbility =
  | { kind: 'self_shield'; amount: number; every: number }
  | { kind: 'heal_ally'; amount: number; every: number; range: number; ironLegionOnly: boolean }
  | { kind: 'siege_shot'; telegraph: number; splash: number }
  | { kind: 'cleave_every'; nth: number; targets: number; radius: number }
  | { kind: 'charge_slow'; slow: number; duration: number }
  | { kind: 'chain_lightning'; targets: number; factor: number }
  | { kind: 'roar'; attackSlow: number; duration: number; every: number; radius: number };

interface Archetype {
  hp: number;
  damage: number;
  interval: number;
  range: number;
  speed: number;
  radius: number;
  armor: ArmorType;
  perPulse: number;
  pop: number;
}

const ARCHETYPES: Record<Role, Archetype> = {
  infantry: { hp: 300, damage: 30, interval: 1.0, range: 1.4, speed: 3.0, radius: 0.45, armor: 'light', perPulse: 2, pop: 1 },
  skirmisher: { hp: 200, damage: 25, interval: 0.9, range: 5.0, speed: 3.4, radius: 0.4, armor: 'light', perPulse: 2, pop: 1 },
  vanguard: { hp: 650, damage: 38, interval: 1.4, range: 1.5, speed: 2.4, radius: 0.7, armor: 'heavy', perPulse: 1, pop: 1 },
  artillery: { hp: 240, damage: 105, interval: 2.4, range: 8.0, speed: 2.1, radius: 0.65, armor: 'light', perPulse: 1, pop: 1 },
  caster: { hp: 230, damage: 45, interval: 1.6, range: 5.5, speed: 2.6, radius: 0.5, armor: 'light', perPulse: 1, pop: 1 },
  support: { hp: 260, damage: 18, interval: 1.5, range: 4.5, speed: 2.6, radius: 0.45, armor: 'light', perPulse: 1, pop: 1 },
  monster: { hp: 1300, damage: 95, interval: 1.7, range: 2.0, speed: 2.4, radius: 1.1, armor: 'heavy', perPulse: 1, pop: 3 },
};

type UnitSpec = Omit<UnitDef, keyof Archetype | 'interval'> &
  Partial<Archetype> & { hpMod?: number; speedMod?: number; interval?: number };

function unit(spec: UnitSpec): UnitDef {
  const a = ARCHETYPES[spec.role];
  return {
    ...a,
    ...spec,
    hp: Math.round((spec.hp ?? a.hp) * (1 + (spec.hpMod ?? 0))),
    speed: +((spec.speed ?? a.speed) * (1 + (spec.speedMod ?? 0))).toFixed(2),
    interval: spec.interval ?? a.interval,
  };
}

export const UNITS: Record<string, UnitDef> = {};
const add = (u: UnitDef) => (UNITS[u.id] = u);

// ── Karrnath: the Iron Legion ────────────────────────────────────────────────
add(unit({
  id: 'undying_legionary', name: 'Undying Legionary', faction: 'karrnath', role: 'infantry', armor: 'heavy',
  damageType: 'kinetic', hpMod: 0.1, damage: 27, construct: false, model: 'undying_legionary',
  strong: 'Light troops: Clanspears, Raptor Scouts and Tribal Menders', weak: 'Magic damage (Storm Riders) and armor-piercing spears and horns',
  description: 'Heavy infantry. Two per wave. +10% HP.',
}));
add(unit({
  id: 'arcbolt_drone', name: 'Arcbolt Drone', faction: 'karrnath', role: 'skirmisher',
  damageType: 'arcane', hp: 230, damage: 29, construct: true, model: 'arcbolt_drone', projectile: 'arcbolt',
  strong: 'Heavy armor: Horncrest Chargers, Tyrant Beasts and Legionaries', weak: 'Normal damage: Clanspears and Raptor Scouts tear through its light frame',
  description: 'Skirmisher. Two per wave. Arcane bolts, strong against heavy armor.',
}));
add(unit({
  id: 'augmented_death_knight', name: 'Augmented Death Knight', faction: 'karrnath', role: 'vanguard',
  damageType: 'kinetic', construct: true, model: 'augmented_death_knight',
  ability: { kind: 'self_shield', amount: 70, every: 12 },
  strong: 'Light troops; its shield soaks the hits for the line behind it', weak: 'Magic damage (Storm Riders) and armor-piercing horns and spears',
  description: 'Vanguard. Projects a 70 HP self-shield every 12s.',
}));
add(unit({
  id: 'harmony_technician', name: 'Harmony Technician', faction: 'karrnath', role: 'support',
  damageType: 'arcane', construct: true, model: 'repair_drone', modelScale: 1.1, projectile: 'arcbolt',
  ability: { kind: 'heal_ally', amount: 60, every: 5, range: 4.5, ironLegionOnly: true },
  strong: 'Long fights: keeps damaged Iron Legion constructs alive', weak: 'Raptor Scouts, which dive past the front line onto healers',
  description: 'Support. Repairs 60 HP on an injured Iron Legion ally every 5s.',
}));
add(unit({
  id: 'obsidian_artillery', name: 'Obsidian Artillery', faction: 'karrnath', role: 'artillery',
  damageType: 'siege', hp: 300, construct: true, model: 'obsidian_artillery', projectile: 'shell',
  ability: { kind: 'siege_shot', telegraph: 0.8, splash: 1.0 },
  strong: 'Gates, towers and the Nexus (150% damage), and slow clumps of troops', weak: 'Swarms of light troops (it deals them only 60%) and Raptor Scouts that reach it',
  description: 'Artillery. Siege shells land after a 0.8s telegraph, splash 1.0. Crushes structures, weak against light troops.',
}));
add(unit({
  id: 'rhodar_colossus', name: 'Rhodar-pattern Colossus', faction: 'karrnath', role: 'monster',
  damageType: 'kinetic', damage: 84, hpMod: 0.05, bonusVsStructure: 0.35, construct: true, model: 'rhodar_colossus', modelScale: 1.75,
  ability: { kind: 'cleave_every', nth: 2, targets: 4, radius: 2.4 },
  strong: 'Crowds of light troops (cleaves 4) and structures (+35%)', weak: 'Magic damage (Storm Riders) and anti-armor units',
  description: 'Monster (3 pop). Every second strike cleaves up to 4 targets. +35% damage to structures.',
}));

// ── Talenta: Clans of Gatherhold ─────────────────────────────────────────────
add(unit({
  id: 'clanspear', name: 'Clanspear', faction: 'talenta', role: 'infantry',
  damageType: 'kinetic', speedMod: 0.15, hp: 312, bonusVsHeavy: 0.3, bonusVsStructure: 0.3, construct: false, model: 'clanspear',
  strong: 'Light troops, and holds up against heavy armor (+30% spears)', weak: 'Normal damage and splash: Legionaries, Death Knights, Colossus cleaves',
  description: 'Infantry. Two per wave. +15% speed. Spears deal +30% damage to heavy armor.',
}));
add(unit({
  id: 'raptor_scout', name: 'Raptor Scout', faction: 'talenta', role: 'skirmisher',
  damageType: 'kinetic', speedMod: 0.2, range: 3.5, hp: 220, damage: 27, bonusVsStructure: 0.3, flanker: true, construct: false, model: 'raptor_scout', projectile: 'dart',
  strong: 'Ranged troops behind the front line: Drones, Technicians, Artillery', weak: 'Melee front lines that catch it: Legionaries and Death Knights',
  description: 'Skirmisher. Two per wave. +20% speed. Flanks: hunts ranged units behind the enemy front line.',
}));
add(unit({
  id: 'horncrest_charger', name: 'Horncrest Charger', faction: 'talenta', role: 'vanguard',
  damageType: 'kinetic', hp: 820, bonusVsHeavy: 0.3, bonusVsStructure: 1.0, construct: false, model: 'horncrest_charger',
  ability: { kind: 'charge_slow', slow: 0.3, duration: 2 },
  strong: 'Gates and towers (+100%) and heavy armor (+30%)', weak: 'Magic damage: Arcbolt Drones and Harmony Technicians',
  description: 'Vanguard. Charges each new target, slowing it by 30% for 2s. Horns deal +30% to heavy armor and +100% to structures.',
}));
add(unit({
  id: 'tribal_mender', name: 'Tribal Mender', faction: 'talenta', role: 'support',
  damageType: 'arcane', construct: false, model: 'tribal_mender', projectile: 'spirit',
  ability: { kind: 'heal_ally', amount: 75, every: 6, range: 4.5, ironLegionOnly: false },
  strong: 'Long fights: heals the weakest ally of any kind', weak: 'Splash and divers: Artillery shells, Colossus cleaves',
  description: 'Support. Heals the weakest nearby ally for 75 every 6s.',
}));
add(unit({
  id: 'storm_rider', name: 'Storm Rider', faction: 'talenta', role: 'caster',
  damageType: 'arcane', hp: 320, damage: 68, construct: false, model: 'griffon', modelScale: 0.9, projectile: 'lightning',
  ability: { kind: 'chain_lightning', targets: 3, factor: 0.7 },
  strong: 'Heavy armor and tight groups (lightning chains to 3)', weak: 'Normal damage: Legionaries, Death Knights, anything that reaches it',
  description: 'Caster. Lightning arcs to 2 more targets at 70% damage.',
}));
add(unit({
  id: 'tyrant_beast', name: 'Tyrant Beast', faction: 'talenta', role: 'monster',
  damageType: 'kinetic', hpMod: 0.1, damage: 100, bonusVsStructure: 1.0, construct: false, model: 'tyrant_beast', modelScale: 2.1,
  ability: { kind: 'roar', attackSlow: 0.15, duration: 4, every: 15, radius: 4 },
  strong: 'Structures (+100%) and big brawls (its roar slows enemy attacks)', weak: 'Magic damage: Arcbolt Drones',
  description: 'Monster (3 pop). Roars every 15s, slowing nearby enemy attacks by 15% for 4s. +100% damage to structures.',
}));

// Faction balance: in bot-vs-bot sims at the 10–15 minute pacing, Karrnath won 12 of 12. Talenta's wave units
// get +13% HP and damage (re-tuned after the wider damage table), which brings it to about even.
for (const u of Object.values(UNITS)) {
  if (u.faction === 'talenta' && u.perPulse > 0) {
    u.hp = Math.round(u.hp * 1.13);
    u.damage = Math.round(u.damage * 1.13);
  }
}

// ── Champion summons ─────────────────────────────────────────────────────────
add({
  id: 'aaren_turret', name: 'Arcbolt Turret', faction: 'karrnath', role: 'skirmisher', armor: 'heavy',
  damageType: 'arcane', hp: 300, damage: 42, interval: 1.0, range: 6, speed: 0, radius: 0.6, pop: 0,
  perPulse: 0, construct: true, model: 'arcbolt_turret', projectile: 'arcbolt',
  description: 'Aaren deployable. 300 HP, 42 DPS, 12s.',
});
