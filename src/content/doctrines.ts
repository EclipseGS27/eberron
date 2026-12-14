// Doctrines: army-wide unit progression. Three times a match each player picks one of three faction
// doctrines. Each one gives a troop type a new behaviour (or opens an economy / keystone plan), so the
// picks steer which structures are worth building. Behaviour lives in sim/units.ts, combat.ts, economy.ts.
import type { FactionId } from '../sim/types';

export interface DoctrineDef {
  id: string;
  faction: FactionId;
  tier: number; // 0, 1, 2: which pick it belongs to
  name: string;
  /** Building whose troops it changes (icon and "build around this" hint); none for economy/keystone picks. */
  building?: string;
  icon: string; // icon model key (assets/icons) or game-icon name
  description: string;
}

export const DOCTRINES: Record<string, DoctrineDef> = {};
const add = (d: DoctrineDef) => (DOCTRINES[d.id] = d);

// ── Karrnath ─────────────────────────────────────────────────────────────────
add({ id: 'k_undying', faction: 'karrnath', tier: 0, name: 'Undying Oath', building: 'ossuary_forge', icon: 'undying_legionary',
  description: 'Legionaries rise once at 30% HP.' });
add({ id: 'k_capacitors', faction: 'karrnath', tier: 0, name: 'Arc Capacitors', building: 'rail_workshop', icon: 'arcbolt_drone',
  description: 'Every 3rd Drone shot chains to 2 more (60%).' });
add({ id: 'k_tithe', faction: 'karrnath', tier: 0, name: 'Soul Tithe', icon: 'ashen_refinery',
  description: '+4 gold per troop of yours that dies.' });

add({ id: 'k_bulwark', faction: 'karrnath', tier: 1, name: 'Bulwark Protocol', building: 'obsidian_foundry', icon: 'augmented_death_knight',
  description: 'Death Knight shields also cover 4 nearby allies (35).' });
add({ id: 'k_repairs', faction: 'karrnath', tier: 1, name: 'Field Repairs', building: 'relay_lab', icon: 'repair_drone',
  description: 'Technicians repair 2× as often, +30 shield.' });
add({ id: 'k_breach', faction: 'karrnath', tier: 1, name: 'Breaching Drill', building: 'ossuary_forge', icon: 'undying_legionary',
  description: 'Legionaries and Death Knights: +40% vs structures.' });

add({ id: 'k_concussive', faction: 'karrnath', tier: 2, name: 'Concussive Shells', building: 'siege_laboratory', icon: 'obsidian_artillery',
  description: 'Artillery splash +0.4, slows 30% for 2.5s.' });
add({ id: 'k_stomp', faction: 'karrnath', tier: 2, name: 'Seismic Stomp', building: 'prototype_vault', icon: 'rhodar_colossus',
  description: 'Colossus stomps every 9s: 45 dmg, 0.7s stun.' });
add({ id: 'k_overclock', faction: 'karrnath', tier: 2, name: 'Overclock Protocol', building: 'nexus_core', icon: 'nexus_core',
  description: 'Overclock: 20s faster recharge, lasts 14s.' });

// ── Talenta ──────────────────────────────────────────────────────────────────
add({ id: 't_pounce', faction: 'talenta', tier: 0, name: 'Pounce', building: 'raptor_pen', icon: 'raptor_scout',
  description: 'Raptors\' first hit on each target: ×2 damage.' });
add({ id: 't_spearwall', faction: 'talenta', tier: 0, name: 'Spear Wall', building: 'hunter_camp', icon: 'clanspear',
  description: 'Clanspears vs heavy: +30% damage, 45% slow.' });
add({ id: 't_caravans', faction: 'talenta', tier: 0, name: 'Trade Caravans', icon: 'trade_encampment',
  description: 'Income structures: +0.75 gold/s each.' });

add({ id: 't_stampede', faction: 'talenta', tier: 1, name: 'Stampede', building: 'beast_enclosure', icon: 'horncrest_charger',
  description: 'Horncrest charges stun for 1s.' });
add({ id: 't_wards', faction: 'talenta', tier: 1, name: 'Spirit Wards', building: 'spirit_lodge', icon: 'tribal_mender',
  description: 'Mender heals: −25% damage taken for 3s.' });
add({ id: 't_hunt', faction: 'talenta', tier: 1, name: 'Wild Hunt', icon: 'clanspear',
  description: 'Pack Momentum: 2× faster, first hit +60%.' });

add({ id: 't_thunder', faction: 'talenta', tier: 2, name: 'Thunderhead', building: 'thunder_roost', icon: 'griffon',
  description: 'Storm Rider lightning: 4 more jumps, less falloff.' });
add({ id: 't_apex', faction: 'talenta', tier: 2, name: 'Apex Predator', building: 'great_beast_reserve', icon: 'tyrant_beast',
  description: 'Tyrant Beasts: 30% lifesteal, roar every 9s.' });
add({ id: 't_worm', faction: 'talenta', tier: 2, name: 'Call of the Deep', building: 'worm_shrine', icon: 'worm_shrine',
  description: 'Sandworm: 20s faster recharge, 650 damage.' });

export function doctrineChoices(faction: FactionId, tier: number): DoctrineDef[] {
  return Object.values(DOCTRINES).filter((d) => d.faction === faction && d.tier === tier);
}
