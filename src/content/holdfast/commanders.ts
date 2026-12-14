// Holdfast commanders and wave 10 boons (docs/HOLDFAST.md §7.3 and §7.4).
// A commander is picked before the match: a passive perk plus one active ability usable once per wave.
// After wave 10 both players are offered the same three boons and keep one.
import { UNITS, type UnitDef } from '../units';

/** 'none' plays without a commander (calibration and tests). */
export type HfCommanderId = 'aaren' | 'ruehnar' | 'none';

export interface HfCommanderDef {
  id: Exclude<HfCommanderId, 'none'>;
  name: string;
  title: string;
  passive: string;
  active: { name: string; description: string; when: 'any' | 'battle'; targeted: boolean };
}

export const HF_COMMANDERS: Record<Exclude<HfCommanderId, 'none'>, HfCommanderDef> = {
  aaren: {
    id: 'aaren',
    name: "Aaren d'Cannith",
    title: 'Artificer',
    passive: 'Construct fighters get +12% HP.',
    active: {
      name: 'Arcbolt Turret',
      description: 'Deploy a turret on a free tile of your grid for one battle. It grows stronger every wave. Once per wave.',
      when: 'any',
      targeted: true,
    },
  },
  ruehnar: {
    id: 'ruehnar',
    name: 'Ruehnar',
    title: 'Lore Bard',
    passive: 'Fighters within 3 tiles of your most valuable fighter attack 13% faster.',
    active: {
      name: 'Inspiring Ballad',
      description: 'During a battle: your four most wounded fighters heal 60% of their health and attack 25% faster for 5s. Once per wave.',
      when: 'battle',
      targeted: false,
    },
  },
};

/** Default commander for a faction (the bot's choice, and the first pick offered). */
export const DEFAULT_COMMANDER: Record<string, HfCommanderId> = { karrnath: 'aaren', talenta: 'ruehnar' };

export const AAREN_CONSTRUCT_HP = 0.12;
export const RUEHNAR_AURA_SPEED = 0.13;
export const RUEHNAR_AURA_RADIUS = 4.5; // world units: 3 tiles
export const BALLAD_HEAL = 0.6;
export const BALLAD_SPEED = 0.25;
export const BALLAD_SECONDS = 5;
export const BALLAD_TARGETS = 4;

/** The Arcbolt Turret for a given wave: drawn from Aaren's Castle Fight turret, scaled with the wave. */
export function turretDef(wave: number): UnitDef & { id: string } {
  const b = UNITS.aaren_turret;
  const dps = 6 + 5 * (wave - 1);
  return {
    ...b,
    id: `hf_turret_w${wave}`,
    hp: 150 + 75 * (wave - 1),
    damage: +(dps * b.interval).toFixed(1),
    range: 6,
    description: `Aaren's turret: ${dps} DPS for this battle.`,
  };
}

// ── Boons ────────────────────────────────────────────────────────────────────

export type HfBoonId =
  | 'treasury' | 'patronage' | 'shard_rush' | 'titan' | 'overcharge' | 'siegebreaker' | 'pawnbroker' | 'guild'
  | 'bulwark' | 'ballistae' | 'warcry' | 'ironhide' | 'quickening' | 'bounty' | 'warlords';

export interface HfBoonDef {
  id: HfBoonId;
  name: string;
  description: string;
  /** Applied to one fighter you choose. */
  targeted?: boolean;
}

export const BOON_WAVE = 10;
export const BOON_OFFER = 3;

/** About 100 gold ≈ 100 shards ≈ 30 income at wave 10, scaled up for the size of the economy by then. */
export const HF_BOONS: HfBoonDef[] = [
  { id: 'treasury', name: 'Treasury', description: '+350 gold now.' },
  { id: 'patronage', name: 'Patronage', description: '+28 income.' },
  { id: 'shard_rush', name: 'Shard Rush', description: '+120 shards now.' },
  { id: 'titan', name: "Titan's Gift", description: 'One fighter gets +2,500 HP for the rest of the match.', targeted: true },
  { id: 'overcharge', name: 'Overcharge', description: 'One fighter deals +60% damage for the rest of the match.', targeted: true },
  { id: 'siegebreaker', name: 'Siegebreaker', description: "The enemy Bastion loses 20% of its current health." },
  { id: 'pawnbroker', name: 'Pawnbroker', description: 'Selling refunds 90% from now on (instead of 50%).' },
  { id: 'guild', name: "Miners' Guild", description: '+4 miners (up to the cap) and +10 shards.' },
  { id: 'bulwark', name: 'Bulwark', description: 'Your Bastion gets +25% maximum health, healed now.' },
  { id: 'ballistae', name: 'Great Ballistae', description: 'Your Bastion deals +60% damage.' },
  { id: 'warcry', name: 'War Cry', description: 'All your fighters deal +8% damage.' },
  { id: 'ironhide', name: 'Ironhide', description: 'All your fighters get +8% HP.' },
  { id: 'quickening', name: 'Quickening', description: 'All your fighters attack 8% faster.' },
  { id: 'bounty', name: 'Bounty Hunter', description: 'Creatures killed in your lane pay +25% gold.' },
  { id: 'warlords', name: "Warlord's Levy", description: 'Raiders you send give +50% more income.' },
];

export const HF_BOON_BY_ID: Record<string, HfBoonDef> = Object.fromEntries(HF_BOONS.map((b) => [b.id, b]));

export const BOON = {
  treasury: 350,
  patronage: 28,
  shardRush: 120,
  titanHp: 2500,
  overcharge: 0.6,
  siegebreaker: 0.2,
  pawnbroker: 0.9,
  guildMiners: 4,
  guildShards: 10,
  bulwark: 0.25,
  ballistae: 0.6,
  warcry: 0.08,
  ironhide: 0.08,
  quickening: 0.08,
  bounty: 0.25,
  warlords: 0.5,
};
