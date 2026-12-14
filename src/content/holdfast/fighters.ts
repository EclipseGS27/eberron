// Holdfast fighters: each faction's six troops, one per tier, each with one upgrade.
// Design rules (docs/HOLDFAST.md §5): tanks about 10 HP per gold, damage dealers about 0.35–0.45 DPS per gold,
// splash and auras pay for themselves with weaker stats, and an upgrade is worth more per gold than its base.
import { UNITS, type UnitAbility, type UnitDef } from '../units';
import type { ArmorType, DamageType, FactionId } from '../../sim/types';

export interface HfFighterDef extends UnitDef {
  /** The Castle Fight troop it is drawn and voiced as. */
  base: string;
  tier: number;
  /** Gold to place it, or to upgrade into it. */
  cost: number;
  /** Base fighter: the fighter it upgrades into. */
  upgradeTo?: string;
  /** Upgraded fighter: the base it comes from. */
  upgradeOf?: string;
  /** Tint applied to the base model until upgrades have models of their own. */
  tint?: string;
}

interface Spec {
  id: string;
  name: string;
  base: string; // troop the model and behaviour come from
  tier: number;
  cost: number;
  hp: number;
  dps: number;
  armor?: ArmorType;
  damageType?: DamageType;
  range?: number;
  ability?: UnitAbility | null;
  upgradeOf?: string;
  strong: string;
  weak: string;
  description: string;
}

export const HF_FIGHTERS: Record<string, HfFighterDef> = {};
/** Each faction's base fighters, by tier (index 0 = T1). */
export const HF_ROSTER: Record<FactionId, string[]> = { karrnath: [], talenta: [] };

function fighter(s: Spec): HfFighterDef {
  const b = UNITS[s.base];
  const upgraded = !!s.upgradeOf;
  const def: HfFighterDef = {
    ...b,
    id: s.id,
    name: s.name,
    base: s.base,
    tier: s.tier,
    cost: s.cost,
    hp: s.hp,
    damage: +(s.dps * b.interval).toFixed(1),
    armor: s.armor ?? b.armor,
    damageType: s.damageType ?? b.damageType,
    range: s.range ?? b.range,
    speed: Math.max(2.2, b.speed),
    ability: s.ability === null ? undefined : s.ability ?? b.ability,
    bonusVsStructure: undefined,
    strong: s.strong,
    weak: s.weak,
    description: s.description,
    modelScale: upgraded ? 1.15 : 1, // relative to the base troop's drawn size
    upgradeOf: s.upgradeOf,
    tint: upgraded ? (b.faction === 'karrnath' ? '#c04040' : '#40a0c0') : undefined,
  };
  HF_FIGHTERS[def.id] = def;
  if (s.upgradeOf) HF_FIGHTERS[s.upgradeOf].upgradeTo = def.id;
  else HF_ROSTER[b.faction].push(def.id);
  return def;
}

// ── Karrnath: the Iron Legion ────────────────────────────────────────────────
fighter({ id: 'hf_legionary', name: 'Undying Legionary', base: 'undying_legionary', tier: 1, cost: 20, hp: 230, dps: 9,
  strong: 'Light creatures', weak: 'Arcane damage', description: 'Cheap heavy infantry: a wall to hold the front.' });
fighter({ id: 'hf_centurion', name: 'Deathless Centurion', base: 'undying_legionary', tier: 1, cost: 30, hp: 560, dps: 21, upgradeOf: 'hf_legionary',
  ability: { kind: 'self_shield', amount: 60, every: 10 },
  strong: 'Light creatures; long fights', weak: 'Arcane damage', description: 'Shields itself for 60 every 10s.' });

fighter({ id: 'hf_arcbolt', name: 'Arcbolt Drone', base: 'arcbolt_drone', tier: 2, cost: 40, hp: 150, dps: 17,
  strong: 'Heavy armor; hits flying creatures', weak: 'Warded creatures; anything that reaches it', description: 'Ranged arcane bolts.' });
fighter({ id: 'hf_stormlance', name: 'Stormlance Drone', base: 'arcbolt_drone', tier: 2, cost: 45, hp: 330, dps: 40, upgradeOf: 'hf_arcbolt',
  ability: { kind: 'chain_lightning', targets: 2, factor: 0.6 },
  strong: 'Heavy armor and pairs', weak: 'Warded creatures', description: 'Bolts arc to a second target at 60%.' });

fighter({ id: 'hf_death_knight', name: 'Augmented Death Knight', base: 'augmented_death_knight', tier: 3, cost: 80, hp: 840, dps: 21,
  strong: 'Holding a wide front', weak: 'Arcane damage', description: 'Vanguard tank. Shields itself for 70 every 12s.' });
fighter({ id: 'hf_dreadforged', name: 'Dreadforged Knight', base: 'augmented_death_knight', tier: 3, cost: 90, hp: 1850, dps: 46, upgradeOf: 'hf_death_knight',
  ability: { kind: 'self_shield', amount: 160, every: 10 },
  strong: 'Bosses and long fights', weak: 'Arcane damage', description: 'Shields itself for 160 every 10s.' });

fighter({ id: 'hf_technician', name: 'Harmony Technician', base: 'harmony_technician', tier: 4, cost: 130, hp: 600, dps: 22,
  ability: { kind: 'heal_ally', amount: 45, every: 4, range: 4.5, ironLegionOnly: false },
  strong: 'Keeps the front line standing', weak: 'Flying and fast creatures that reach the back', description: 'Repairs the weakest nearby fighter for 45 every 4s.' });
fighter({ id: 'hf_overseer', name: 'Harmony Overseer', base: 'harmony_technician', tier: 4, cost: 130, hp: 1150, dps: 44, upgradeOf: 'hf_technician',
  ability: { kind: 'heal_ally', amount: 95, every: 4, range: 5, ironLegionOnly: false },
  strong: 'Long fights against bosses', weak: 'Burst and splash', description: 'Repairs the weakest nearby fighter for 95 every 4s.' });

fighter({ id: 'hf_artillery', name: 'Obsidian Artillery', base: 'obsidian_artillery', tier: 5, cost: 180, hp: 620, dps: 52,
  ability: { kind: 'siege_shot', telegraph: 0.8, splash: 1.2 },
  strong: 'Warded creatures and clumps', weak: 'Light swarms; cannot stop flyers fast', description: 'Long-range shells that splash after a short delay.' });
fighter({ id: 'hf_bombard', name: 'Obsidian Bombard', base: 'obsidian_artillery', tier: 5, cost: 200, hp: 1250, dps: 110, upgradeOf: 'hf_artillery',
  ability: { kind: 'siege_shot', telegraph: 0.8, splash: 1.6 },
  strong: 'Warded creatures and big waves', weak: 'Light swarms', description: 'Heavier shells with a wider blast.' });

fighter({ id: 'hf_colossus', name: 'Rhodar-pattern Colossus', base: 'rhodar_colossus', tier: 6, cost: 260, hp: 2700, dps: 62,
  strong: 'Crowds (cleaves 4)', weak: 'Arcane damage', description: 'Every second strike cleaves up to 4 creatures.' });
fighter({ id: 'hf_juggernaut', name: 'Rhodar Juggernaut', base: 'rhodar_colossus', tier: 6, cost: 300, hp: 5800, dps: 135, upgradeOf: 'hf_colossus',
  strong: 'Everything on the ground', weak: 'Flying creatures', description: 'A walking fortress. Cleaves up to 4.' });

// ── Talenta: Clans of Gatherhold ─────────────────────────────────────────────
fighter({ id: 'hf_clanspear', name: 'Clanspear', base: 'clanspear', tier: 1, cost: 20, hp: 200, dps: 11, armor: 'heavy',
  strong: 'Light creatures; +30% against heavy armor', weak: 'Kinetic damage', description: 'Cheap spear infantry.' });
fighter({ id: 'hf_clan_champion', name: 'Clan Champion', base: 'clanspear', tier: 1, cost: 30, hp: 500, dps: 25, armor: 'heavy', upgradeOf: 'hf_clanspear',
  strong: 'Heavy armor (+30%)', weak: 'Kinetic damage', description: 'A veteran spear. +30% damage to heavy armor.' });

fighter({ id: 'hf_raptor', name: 'Raptor Scout', base: 'raptor_scout', tier: 2, cost: 40, hp: 170, dps: 16, range: 4.5,
  strong: 'Light and flying creatures; barbed darts +20% against heavy armor', weak: 'Warded creatures', description: 'Fast ranged darts.' });
fighter({ id: 'hf_packleader', name: 'Raptor Packleader', base: 'raptor_scout', tier: 2, cost: 45, hp: 380, dps: 37, range: 4.5, upgradeOf: 'hf_raptor',
  strong: 'Light and flying creatures; +20% against heavy armor', weak: 'Warded creatures', description: 'Leads the pack: more darts, tougher hide.' });

fighter({ id: 'hf_horncrest', name: 'Horncrest Charger', base: 'horncrest_charger', tier: 3, cost: 80, hp: 800, dps: 23, damageType: 'siege',
  strong: 'Warded creatures (siege horns); slows what it charges', weak: 'Arcane damage', description: 'Charges each new target, slowing it by 30% for 2s.' });
fighter({ id: 'hf_trampler', name: 'Horncrest Trampler', base: 'horncrest_charger', tier: 3, cost: 90, hp: 1800, dps: 48, damageType: 'siege', upgradeOf: 'hf_horncrest',
  ability: { kind: 'charge_slow', slow: 0.45, duration: 2.5 },
  strong: 'Warded creatures and bosses', weak: 'Arcane damage', description: 'Charges slow by 45% for 2.5s.' });

fighter({ id: 'hf_mender', name: 'Tribal Mender', base: 'tribal_mender', tier: 4, cost: 130, hp: 560, dps: 20,
  ability: { kind: 'heal_ally', amount: 55, every: 5, range: 4.5, ironLegionOnly: false },
  strong: 'Keeps the front line standing', weak: 'Creatures that reach the back', description: 'Heals the weakest nearby fighter for 55 every 5s.' });
fighter({ id: 'hf_spirit_caller', name: 'Spirit Caller', base: 'tribal_mender', tier: 4, cost: 130, hp: 1100, dps: 40, upgradeOf: 'hf_mender',
  ability: { kind: 'heal_ally', amount: 115, every: 5, range: 5, ironLegionOnly: false },
  strong: 'Long fights against bosses', weak: 'Burst and splash', description: 'Heals the weakest nearby fighter for 115 every 5s.' });

fighter({ id: 'hf_storm_rider', name: 'Storm Rider', base: 'storm_rider', tier: 5, cost: 180, hp: 640, dps: 50,
  strong: 'Heavy armor and groups (chains to 3)', weak: 'Warded creatures', description: 'Lightning arcs to 2 more targets at 70%.' });
fighter({ id: 'hf_thunder_herald', name: 'Thunder Herald', base: 'storm_rider', tier: 5, cost: 200, hp: 1300, dps: 105, upgradeOf: 'hf_storm_rider',
  ability: { kind: 'chain_lightning', targets: 4, factor: 0.75 },
  strong: 'Heavy armor and big waves', weak: 'Warded creatures', description: 'Lightning arcs to 3 more targets at 75%.' });

fighter({ id: 'hf_tyrant', name: 'Tyrant Beast', base: 'tyrant_beast', tier: 6, cost: 260, hp: 2600, dps: 66,
  ability: { kind: 'cleave_every', nth: 2, targets: 4, radius: 2.4 },
  strong: 'Crowds (its tail sweeps 4)', weak: 'Arcane damage', description: 'Every second strike sweeps up to 4 creatures.' });
fighter({ id: 'hf_primeval', name: 'Primeval Tyrant', base: 'tyrant_beast', tier: 6, cost: 300, hp: 5600, dps: 140, upgradeOf: 'hf_tyrant',
  ability: { kind: 'cleave_every', nth: 2, targets: 5, radius: 2.6 },
  strong: 'Everything on the ground', weak: 'Flying creatures', description: 'Every second strike sweeps up to 5 creatures.' });

HF_FIGHTERS.hf_raptor.bonusVsHeavy = 0.2;
HF_FIGHTERS.hf_packleader.bonusVsHeavy = 0.2;

// Faction balance: in wave calibration (tools/holdfast-wavecheck.ts) Talenta needed about 12% more value than
// Karrnath to hold the same waves. Its fighters get +6% HP and damage, and Clanspears carry shields (heavy armor) so its cheapest front line
// stands up to the kinetic waves like the Legionary does.
// Its tier 4–6 fighters fight closer to the danger than Karrnath's Artillery (range 8), so they get +12% more.
for (const d of Object.values(HF_FIGHTERS)) {
  if (d.faction !== 'talenta') continue;
  const k = d.tier >= 4 ? 1.26 : 1.14;
  d.hp = Math.round(d.hp * k);
  d.damage = +(d.damage * k).toFixed(1);
}
HF_FIGHTERS.hf_storm_rider.range = HF_FIGHTERS.hf_thunder_herald.range = 6.5;

/** Total gold for a fighter of this def from scratch (base plus upgrade). */
export function fighterValue(defId: string): number {
  const d = HF_FIGHTERS[defId];
  return d.upgradeOf ? HF_FIGHTERS[d.upgradeOf].cost + d.cost : d.cost;
}
