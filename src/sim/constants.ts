// Tuning values. Paced for 10–15 minute matches (the GDD v3 numbers aimed at 30–40); still provisional.
import type { ArmorType, DamageType } from './types';

export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
export const sec = (s: number) => Math.round(s * TICK_RATE);

export const LATTICE_CAP = 0.10;
export const MOMENTUM_BONUS = 1.35;
export const OPENING_MARCH_TICKS = sec(8);
export const PREP_TICKS = sec(12);
export const PULSE_TICKS = sec(15); // 300 ticks
export const MATCH_CAP_TICKS = sec(16 * 60);
export const OVERTIME_START = sec(10 * 60); // sudden death: structure damage ramps up each minute
export const OVERTIME_RAMP = 0.25; // +25% structure damage per overtime minute
export const OVERTIME_MAX = 1; // capped at ×2

export const STARTING_GOLD = 600;
export const BASE_INCOME = 6.5; // gold/sec
export const INCOME_BUILDING_BONUS = 1.5;
// Tiers are bought, not timed: going up early means fewer structures now (Castle Fight's tech-vs-army choice).
// Opening gold is 600, so a Tier II rush skips the first waves; most players buy it at 1:15–2:00.
export const TIER2_COST = 450;
export const TIER3_COST = 800;
/** Champion retinue: troops that follow your champion. Tier I one bodyguard, Tier II a support too, Tier III upgrades both. */
export const RETINUE_RESPAWN = sec(30);
export const RETINUE_LEASH = 9; // further than this from the champion: drop the fight and regroup
export const RETINUE_ASSIST = 7; // only fight enemies this close to the champion
// Manifest Zones (optional): a plane grows coterminous at 3:00, 7:00, 11:00 and 15:00 (docs/MANIFEST_ZONES.md).
export const ZONE_FIRST = sec(180);
export const ZONE_INTERVAL = sec(240);
export const ZONE_WARNING = sec(20);
export const ZONE_DURATION = sec(120);
export const ZONE_SURGE = sec(20); // the last 20s: radius ×1.3, effects ×1.5
export const ZONE_RADIUS = 7;
export const ZONE_SURGE_RADIUS = 1.3;
export const ZONE_SURGE_POWER = 1.5;
export const KEYSTONE_TIME = sec(7 * 60);
export const BUILD_TIME = [0, sec(4), sec(6), sec(9)];
export const SELL_REFUND = 0.6;
export const GATE_BOUNTY = 90;
/** Army population: the base cap, raised by housing structures (Legion Barracks / Clan Longhouse) up to POP_MAX. */
export const POP_CAP = 50;
export const POP_PER_HOUSE = 10;
export const POP_MAX = 100;
/** Queued structures waiting for gold, per player. */
export const BUILD_QUEUE_MAX = 6;
/** Player structures can be attacked once enemies are inside the base. HP = base + per gold of cost. */
export const BUILDING_HP_BASE = 450;
export const BUILDING_HP_PER_GOLD = 2.2;
/** A destroyed enemy structure pays this share of its cost to the side that broke it. */
export const BUILDING_BOUNTY = 0.3;
export const UPGRADE_COST_FRACTION = 0.6;
export const UPGRADE_BONUS = 0.12;
export const MAX_UPGRADE = 2;
// Armory: army-wide research, the late-game gold sink. Level n needs Tier n.
export const ARMORY_COST = [300, 550, 850];
export const ARMORY_DAMAGE = 0.08; // per weapons level
export const ARMORY_HP = 0.1; // per armor level
export const ARMORY_MAX = 3;

export const NEXUS_HP = 3500;
export const OUTER_GATE_HP = 2700;
export const INNER_GATE_HP = 3000;
/** Losing a gate or tower chips this fraction of the Nexus's max HP, so the Nexus bar tracks the whole match. */
export const NEXUS_CHIP_GATE = 0.08;
export const NEXUS_CHIP_TOWER = 0.05;
export const TOWER_HP = 1500;
export const TOWER_DAMAGE = 100;
export const TOWER_RANGE = 8;
export const TOWER_SPLASH = 1.6; // splash (50% damage) punishes blobs pushing into defenses
export const NEXUS_DAMAGE = 85;
export const NEXUS_SPLASH = 1.5;

export const MAX_MITIGATION = 0.6;
export const TARGET_LOCK_TICKS = sec(1);

export const CHAMPION_BASE_HP = 950;
export const CHAMPION_BASE_DPS = 45;
export const CHAMPION_SPEED = 4.4;
// Champion experience (MOBA style): champions near an enemy's death share its experience; the last hit also pays gold.
export const CHAMPION_MAX_LEVEL = 12;
/** Experience needed to go from `level` to the next one. */
export const xpToNext = (level: number) => 120 + 100 * (level - 1);
export const XP_RADIUS = 10; // champions this close to a dying enemy share its experience
export const XP_TRICKLE = 1; // per second while alive, so a champion holding its base never falls hopelessly behind
export const XP_PER_TROOP_HP = 1 / 14; // a 300 HP infantryman is worth about 21
export const XP_CHAMPION_KILL = 120; // + 30 per victim level
export const XP_STRUCTURE = 160; // a gate or tower: every enemy champion on the map
export const LAST_HIT_GOLD_BASE = 4;
export const LAST_HIT_GOLD_PER_HP = 1 / 60; // a 300 HP infantryman pays 9
/** Simpler farming: an enemy troop dying near your champion pays this share of its bounty even without the last hit.
 * The champion's own last hit (or its summons') pays the full bounty. */
export const NEARBY_KILL_GOLD = 0.5;
export const CHAMPION_BOUNTY = 60; // + 10 per victim level
export const HP_PER_LEVEL = 0.07;
export const DAMAGE_PER_LEVEL = 0.06;
/** Talents: a choice at levels 3, 6, 9 and 12. */
export const TALENT_LEVELS = [3, 6, 9, 12];
/** Ability ranks. A basic ability reaches rank r at level 2r − 2; the ultimate is learned at 4, 8 and 12. */
export const BASIC_MAX_RANK = 5;
export const ULT_MAX_RANK = 3;
export const ULT_RANK_LEVELS = [4, 8, 12];
export const RANK_POWER = 0.15; // per basic rank above 1
export const RANK_COOLDOWN = 0.05; // basic cooldown cut per rank above 1
export const ULT_RANK_POWER = 0.3; // per ultimate rank above 1
export const ULT_RANK_COOLDOWN = 10; // seconds off the ultimate per rank above 1
export const RESPAWN_BASE = 8;
export const RESPAWN_PER_MIN = 1.2;
export const RESPAWN_CAP = 20;
export const SPAWN_INVULN = sec(3);
export const ABILITY_VS_CHAMPION = 0.7;
export const CHAMPION_BASIC_VS_GATE = 0.5;
/** Recall: channel this long (any damage cancels it), then return to the shrine. */
export const RECALL_TICKS = sec(3);
/** Commander mode: the champion is summoned with gold and fights on its own; it is much stronger to make up for it. */
export const COMMANDER_COST = 300;
export const COMMANDER_COST_PER_LEVEL = 25; // re-summoning a higher-level commander costs more
export const COMMANDER_POWER = 1.7;
/** Duo mode: one player steers the champion, the other builds, so champions carry far more weight. */
export const DUO_POWER = 1.8;
export const FOUNTAIN_REGEN = 0.06; // fraction of max HP per second inside own base
export const CHAMPION_REGEN = 2; // HP per second anywhere

// Doctrines: army-wide unit progression, bought at the Nexus. A doctrine of tier n needs army Tier n.
export const DOCTRINE_COST = [200, 350, 550];

export const ANCHOR_FIRST = sec(100);
export const ANCHOR_INTERVAL = sec(90);
export const ANCHOR_CHANNEL = sec(4);
export const ANCHOR_LIFETIME = sec(60);
export const ANCHOR_GOLD = 100;
export const ANCHOR_BUFF_TICKS = sec(30);
export const ANCHOR_BUFF_VALUE = 0.2; // Fury: +20% attack speed
export const ANCHOR_CHOICE_TIMEOUT = sec(10);

export const DAMAGE_MULT: Record<DamageType, Record<ArmorType, number>> = {
  // Wider spreads than the GDD draft so counter-building matters (playtest: 0.8–1.15 was too flat).
  kinetic: { light: 1.25, heavy: 0.75, structure: 0.6, hero: 1.0, warded: 1.0 },
  arcane: { light: 0.8, heavy: 1.25, structure: 0.7, hero: 1.0, warded: 1.0 },
  siege: { light: 0.6, heavy: 0.9, structure: 1.5, hero: 0.6, warded: 1.0 },
  true: { light: 1, heavy: 1, structure: 1, hero: 1, warded: 1 },
};
