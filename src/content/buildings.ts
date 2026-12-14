// Faction structures. Production buildings release their recipe every reinforcement pulse.
import type { FactionId } from '../sim/types';

export type BuildingKind = 'production' | 'income' | 'keystone' | 'housing';

export interface BuildingDef {
  id: string;
  name: string;
  faction: FactionId;
  kind: BuildingKind;
  tier: number;
  cost: number;
  unit?: string;
  model?: string;
  size: number; // footprint in cells (square)
  hotkey: string;
  description: string;
}

export interface KeystoneDef {
  building: string;
  name: string;
  cooldown: number; // seconds
  radius: number;
  description: string;
}

export const BUILDINGS: Record<string, BuildingDef> = {};
const add = (b: BuildingDef) => (BUILDINGS[b.id] = b);

// Karrnath. GDD v3 names; the A04 models bone_bastion / ledger_annex stand in for Obsidian Foundry / Relay Lab.
add({ id: 'ossuary_forge', name: 'Ossuary Forge', faction: 'karrnath', kind: 'production', tier: 1, cost: 150, unit: 'undying_legionary', model: 'ossuary_forge', size: 2, hotkey: '5', description: '2 Undying Legionaries per wave.' });
add({ id: 'rail_workshop', name: 'Rail Workshop', faction: 'karrnath', kind: 'production', tier: 1, cost: 180, unit: 'arcbolt_drone', model: 'rail_workshop', size: 2, hotkey: '6', description: '2 Arcbolt Drones per wave.' });
add({ id: 'obsidian_foundry', name: 'Obsidian Foundry', faction: 'karrnath', kind: 'production', tier: 2, cost: 280, unit: 'augmented_death_knight', model: 'bone_bastion', size: 2, hotkey: '7', description: '1 Augmented Death Knight per wave.' });
add({ id: 'relay_lab', name: 'Relay Lab', faction: 'karrnath', kind: 'production', tier: 2, cost: 320, unit: 'harmony_technician', model: 'ledger_annex', size: 2, hotkey: '8', description: '1 Harmony Technician per wave.' });
add({ id: 'siege_laboratory', name: 'Siege Laboratory', faction: 'karrnath', kind: 'production', tier: 3, cost: 460, unit: 'obsidian_artillery', model: 'siege_laboratory', size: 2, hotkey: '9', description: '1 Obsidian Artillery per wave.' });
add({ id: 'prototype_vault', name: 'Prototype Vault', faction: 'karrnath', kind: 'production', tier: 3, cost: 520, unit: 'rhodar_colossus', model: 'prototype_vault', size: 2, hotkey: '0', description: '1 Rhodar-pattern Colossus per wave.' });
add({ id: 'ashen_refinery', name: 'Ashen Refinery', faction: 'karrnath', kind: 'income', tier: 1, cost: 220, model: 'ashen_refinery', size: 2, hotkey: 'c', description: '+1.5 gold/sec.' });
add({ id: 'legion_barracks', name: 'Legion Barracks', faction: 'karrnath', kind: 'housing', tier: 1, cost: 110, size: 2, hotkey: 'r', description: '+10 army cap.' });
add({ id: 'nexus_core', name: 'Nexus Core', faction: 'karrnath', kind: 'keystone', tier: 3, cost: 900, model: 'nexus_core', size: 2, hotkey: 'g', description: 'Keystone. Unlocks Overclock.' });

// Talenta
add({ id: 'hunter_camp', name: 'Hunter Camp', faction: 'talenta', kind: 'production', tier: 1, cost: 150, unit: 'clanspear', model: 'hunter_camp', size: 2, hotkey: '5', description: '2 Clanspears per wave.' });
add({ id: 'raptor_pen', name: 'Raptor Pen', faction: 'talenta', kind: 'production', tier: 1, cost: 180, unit: 'raptor_scout', model: 'raptor_pen', size: 2, hotkey: '6', description: '2 Raptor Scouts per wave.' });
add({ id: 'beast_enclosure', name: 'Beast Enclosure', faction: 'talenta', kind: 'production', tier: 2, cost: 280, unit: 'horncrest_charger', model: 'beast_enclosure', size: 2, hotkey: '7', description: '1 Horncrest Charger per wave.' });
add({ id: 'spirit_lodge', name: 'Spirit Lodge', faction: 'talenta', kind: 'production', tier: 2, cost: 320, unit: 'tribal_mender', model: 'spirit_lodge', size: 2, hotkey: '8', description: '1 Tribal Mender per wave.' });
add({ id: 'thunder_roost', name: 'Thunder Roost', faction: 'talenta', kind: 'production', tier: 3, cost: 460, unit: 'storm_rider', model: 'thunder_roost', size: 2, hotkey: '9', description: '1 Storm Rider per wave.' });
add({ id: 'great_beast_reserve', name: 'Great Beast Reserve', faction: 'talenta', kind: 'production', tier: 3, cost: 520, unit: 'tyrant_beast', model: 'great_beast_reserve', size: 2, hotkey: '0', description: '1 Tyrant Beast per wave.' });
add({ id: 'trade_encampment', name: 'Trade Encampment', faction: 'talenta', kind: 'income', tier: 1, cost: 220, model: 'trade_encampment', size: 2, hotkey: 'c', description: '+1.5 gold/sec.' });
add({ id: 'clan_longhouse', name: 'Clan Longhouse', faction: 'talenta', kind: 'housing', tier: 1, cost: 110, size: 2, hotkey: 'r', description: '+10 army cap.' });
add({ id: 'worm_shrine', name: 'Worm Shrine', faction: 'talenta', kind: 'keystone', tier: 3, cost: 900, model: 'worm_shrine', size: 2, hotkey: 'g', description: 'Keystone. Unlocks Sandworm Emergence.' });

export const KEYSTONES: Record<FactionId, KeystoneDef> = {
  karrnath: { building: 'nexus_core', name: 'Overclock', cooldown: 60, radius: 8, description: 'Troops in the area: +45% attack speed, +25% damage, +20% speed and a 120 shield for 10s.' },
  talenta: { building: 'worm_shrine', name: 'Sandworm Emergence', cooldown: 60, radius: 8, description: 'A sandworm erupts along the lane: 420 damage, 1.5s stun, knocks back non-elite troops.' },
};

export function factionBuildings(faction: FactionId): BuildingDef[] {
  return Object.values(BUILDINGS).filter((b) => b.faction === faction);
}
