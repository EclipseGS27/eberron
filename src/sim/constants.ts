// Tuning values. All numbers are provisional hypotheses from GDD v3 §5–§8, not tested balance.
import type { ArmorType, DamageType } from './types';

export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
export const sec = (s: number) => Math.round(s * TICK_RATE);

export const PREP_TICKS = sec(20);
export const PULSE_TICKS = sec(20); // 400 ticks
export const MATCH_CAP_TICKS = sec(35 * 60);
export const OVERTIME_START = sec(30 * 60);

export const STARTING_GOLD = 420;
export const BASE_INCOME = 5; // gold/sec (GDD proposed 8; bots left ~58% of gold unspent at 8)
export const INCOME_BUILDING_BONUS = 1.5;
export const MAX_INCOME_BUILDINGS = 3;
export const TIER2_COST = 480;
export const TIER2_TIME = sec(3 * 60);
export const TIER3_COST = 850;
export const TIER3_TIME = sec(10 * 60);
export const KEYSTONE_TIME = sec(17 * 60);
export const BUILD_TIME = [0, sec(5), sec(8), sec(12)];
export const SELL_REFUND = 0.6;
export const GATE_BOUNTY = 90;
export const POP_CAP = 60;
export const UPGRADE_COST_FRACTION = 0.6;
export const UPGRADE_BONUS = 0.12;
export const MAX_UPGRADE = 2;

export const NEXUS_HP = 12000;
export const OUTER_GATE_HP = 3500;
export const INNER_GATE_HP = 5000;
export const TOWER_HP = 2600;
export const TOWER_DAMAGE = 100;
export const TOWER_RANGE = 8;
export const TOWER_SPLASH = 1.6; // splash (50% damage) punishes blobs pushing into defenses
export const NEXUS_DAMAGE = 140;
export const NEXUS_SPLASH = 2;

export const MAX_MITIGATION = 0.6;
export const TARGET_LOCK_TICKS = sec(1);

export const CHAMPION_BASE_HP = 950;
export const CHAMPION_BASE_DPS = 45;
export const CHAMPION_SPEED = 4.4;
export const CHAMPION_LEVEL_TICKS = sec(120);
export const CHAMPION_MAX_LEVEL = 10;
export const ULTIMATE_UNLOCK = sec(4 * 60);
export const TALENT_TIMES = [sec(8 * 60), sec(16 * 60)];
export const RESPAWN_BASE = 12;
export const RESPAWN_PER_MIN = 0.8;
export const RESPAWN_CAP = 32;
export const SPAWN_INVULN = sec(3);
export const ABILITY_VS_CHAMPION = 0.7;
export const CHAMPION_BASIC_VS_GATE = 0.5;
export const FOUNTAIN_REGEN = 0.06; // fraction of max HP per second inside own base
export const CHAMPION_REGEN = 2; // HP per second anywhere

export const ANCHOR_FIRST = sec(4 * 60);
export const ANCHOR_INTERVAL = sec(3 * 60);
export const ANCHOR_CHANNEL = sec(4);
export const ANCHOR_LIFETIME = sec(90);
export const ANCHOR_GOLD = 60;
export const ANCHOR_BUFF_TICKS = sec(20);
export const ANCHOR_BUFF_VALUE = 0.1;
export const ANCHOR_CHOICE_TIMEOUT = sec(10);

export const DAMAGE_MULT: Record<DamageType, Record<ArmorType, number>> = {
  kinetic: { light: 1.15, heavy: 0.8, structure: 0.65, hero: 1.0 },
  arcane: { light: 0.9, heavy: 1.15, structure: 0.75, hero: 1.0 },
  siege: { light: 0.8, heavy: 1.0, structure: 1.45, hero: 0.75 },
};
