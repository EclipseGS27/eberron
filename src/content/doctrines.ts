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
  description: 'Undying Legionaries rise once when slain, with 30% HP, after a 1s stagger.' });
add({ id: 'k_capacitors', faction: 'karrnath', tier: 0, name: 'Arc Capacitors', building: 'rail_workshop', icon: 'arcbolt_drone',
  description: 'Every third Arcbolt Drone shot arcs to 2 more enemies at 60% damage.' });
add({ id: 'k_tithe', faction: 'karrnath', tier: 0, name: 'Soul Tithe', icon: 'ashen_refinery',
  description: 'Each of your troops that dies pays 4 gold. Feeds a wide, aggressive army.' });

add({ id: 'k_bulwark', faction: 'karrnath', tier: 1, name: 'Bulwark Protocol', building: 'obsidian_foundry', icon: 'augmented_death_knight',
  description: 'When a Death Knight raises its shield, up to 4 allies within 2.5 also gain a 35 shield.' });
add({ id: 'k_repairs', faction: 'karrnath', tier: 1, name: 'Field Repairs', building: 'relay_lab', icon: 'repair_drone',
  description: 'Harmony Technicians repair twice as often, and each repair also grants a 30 shield.' });
add({ id: 'k_breach', faction: 'karrnath', tier: 1, name: 'Breaching Drill', building: 'ossuary_forge', icon: 'undying_legionary',
  description: 'Legionaries and Death Knights deal +40% damage to gates, towers and the Nexus.' });

add({ id: 'k_concussive', faction: 'karrnath', tier: 2, name: 'Concussive Shells', building: 'siege_laboratory', icon: 'obsidian_artillery',
  description: 'Artillery shells splash wider (+0.4) and slow everything they hit by 30% for 2.5s.' });
add({ id: 'k_stomp', faction: 'karrnath', tier: 2, name: 'Seismic Stomp', building: 'prototype_vault', icon: 'rhodar_colossus',
  description: 'Every 9s a Colossus stomps: 45 damage and a 0.7s stun to enemies within 2.6.' });
add({ id: 'k_overclock', faction: 'karrnath', tier: 2, name: 'Overclock Protocol', building: 'nexus_core', icon: 'nexus_core',
  description: 'Overclock recharges 30s faster, lasts 12s and also gives +15% movement speed.' });

// ── Talenta ──────────────────────────────────────────────────────────────────
add({ id: 't_pounce', faction: 'talenta', tier: 0, name: 'Pounce', building: 'raptor_pen', icon: 'raptor_scout',
  description: 'A Raptor Scout\'s first strike on each new target deals double damage.' });
add({ id: 't_spearwall', faction: 'talenta', tier: 0, name: 'Spear Wall', building: 'hunter_camp', icon: 'clanspear',
  description: 'Clanspear hits on heavy-armored enemies deal +30% damage and slow them by 45% for 2s.' });
add({ id: 't_caravans', faction: 'talenta', tier: 0, name: 'Trade Caravans', icon: 'trade_encampment',
  description: 'Income structures pay +0.75 gold/s more each, and you may build one extra.' });

add({ id: 't_stampede', faction: 'talenta', tier: 1, name: 'Stampede', building: 'beast_enclosure', icon: 'horncrest_charger',
  description: 'A Horncrest Charger\'s charge also stuns its target for 1s.' });
add({ id: 't_wards', faction: 'talenta', tier: 1, name: 'Spirit Wards', building: 'spirit_lodge', icon: 'tribal_mender',
  description: 'Tribal Mender heals also make the target take 25% less damage for 3s.' });
add({ id: 't_hunt', faction: 'talenta', tier: 1, name: 'Wild Hunt', icon: 'clanspear',
  description: 'Pack Momentum primes twice as fast and its first strike hits for +60% instead of +35%.' });

add({ id: 't_thunder', faction: 'talenta', tier: 2, name: 'Thunderhead', building: 'thunder_roost', icon: 'griffon',
  description: 'Storm Rider lightning arcs to 4 more enemies (from 2) and loses less power per jump.' });
add({ id: 't_apex', faction: 'talenta', tier: 2, name: 'Apex Predator', building: 'great_beast_reserve', icon: 'tyrant_beast',
  description: 'Tyrant Beasts heal for 30% of the damage they deal and roar every 9s.' });
add({ id: 't_worm', faction: 'talenta', tier: 2, name: 'Call of the Deep', building: 'worm_shrine', icon: 'worm_shrine',
  description: 'Sandworm Emergence recharges 45s faster and deals 450 damage (from 260).' });

export function doctrineChoices(faction: FactionId, tier: number): DoctrineDef[] {
  return Object.values(DOCTRINES).filter((d) => d.faction === faction && d.tier === tier);
}
