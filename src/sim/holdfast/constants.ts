// Holdfast tuning. Values marked (tune) are starting points, to be set by self-play simulation
// (tools/holdfast-sim.ts, tools/holdfast-wavecheck.ts). See docs/HOLDFAST.md.
import type { ArmorType, DamageType } from '../types';
import { sec } from '../constants';

export const WAVE_COUNT = 21;
export const BUILD_TICKS = sec(30); // (tune)
export const FIRST_BUILD_TICKS = sec(45); // (tune)
/** After this long in a battle, surviving creatures gain haste and push for the Bastion. */
export const BATTLE_HASTE_TICKS = sec(50); // (tune)
/** After this long, whatever is left breaks through: it is removed and damages the Bastion. */
export const BATTLE_CAP_TICKS = sec(90); // (tune)
export const CAP_LEAK_DAMAGE = 0.25; // fraction of a creature's remaining HP dealt to the Bastion at the cap

export const STARTING_GOLD = 250; // (tune)
export const STARTING_INCOME = 20; // gold per wave (tune)
export const STARTING_MINERS = 1;
export const MINER_COST = 50;
export const MINER_CAP = 24;
/** A miner makes 1 shard per 10 s: progress units per shard, and units per miner per tick (×1.25 from wave 11). */
export const SHARD_UNITS = 800;
export const MINER_UNITS_EARLY = 4;
export const MINER_UNITS_LATE = 5;
export const LATE_WAVE = 11;

export const SELL_REFUND = 0.5;

export const BASTION_HP = 3000; // (tune)
export const BASTION_HP_PER_WAVE = 150;
export const BASTION_DAMAGE = 80;
/** The Bastion's attack grows on its own every wave. */
export const BASTION_DAMAGE_PER_WAVE = 10;
export const BASTION_RANGE = 7;
export const BASTION_REGEN = 0.005; // of max HP per second, build phase only
export const BASTION_UPGRADE_COST = 20; // shards per level
export const BASTION_MAX_LEVEL = 10;
export const BASTION_ATTACK_PER_LEVEL = 0.08;
export const BASTION_WALLS_PER_LEVEL = 0.06;
export const BASTION_INCOME_PER_SHARD = 0.25;

/** Fighters seek creatures this far away: a lane is narrow, so they defend all of it. */
export const FIGHTER_AGGRO = 12;

/**
 * Leak gold (1v1). When a creature reaches the Bastion, its bounty is split: the attacker (opponent) gets
 * ATTACKER_SHARE[wave], the leaker keeps LEAKER_SHARE[wave]. Index = wave (1..21); values between the anchors
 * are interpolated. Early leaks are cheap; from wave 11 they decide games. (tune)
 */
const lerpTable = (anchors: Array<[number, number]>): number[] => {
  const out: number[] = [0];
  for (let w = 1; w <= WAVE_COUNT; w++) {
    let v = anchors[anchors.length - 1][1];
    for (let i = 0; i < anchors.length - 1; i++) {
      const [w0, v0] = anchors[i];
      const [w1, v1] = anchors[i + 1];
      if (w >= w0 && w <= w1) {
        v = v0 + ((v1 - v0) * (w - w0)) / (w1 - w0);
        break;
      }
    }
    out.push(v);
  }
  return out;
};
export const ATTACKER_SHARE = lerpTable([[1, 0.1], [5, 0.17], [10, 0.47], [11, 0.56], [12, 0.66], [15, 1.0], [21, 2.0]]);
export const LEAKER_SHARE = lerpTable([[1, 0.9], [5, 0.66], [10, 0.27], [11, 0.2], [12, 0.13], [15, 0.05], [21, 0.05]]);

/** Narrow damage table: worst case −20%, best +20%. Typing breaks ties, it never makes a unit useless. */
export const HF_DAMAGE_MULT: Record<DamageType, Record<ArmorType, number>> = {
  // Structure: the Bastion takes 70% damage, so one bad wave hurts without ending the game.
  kinetic: { light: 1.2, heavy: 0.85, warded: 1.0, structure: 0.7, hero: 1 },
  arcane: { light: 0.9, heavy: 1.15, warded: 0.8, structure: 0.7, hero: 1 },
  siege: { light: 0.8, heavy: 1.0, warded: 1.2, structure: 0.7, hero: 1 },
  true: { light: 1, heavy: 1, warded: 1, structure: 0.7, hero: 1 },
};

/** The fighter value a wave needs (gold of fighters on the grid), before the opponent's raids. (tune: wavecheck) */
export function waveValue(wave: number): number {
  const n = wave - 1;
  return Math.round(150 + 85 * n + 5 * n * n);
}

/** Bounty for the whole scripted wave, split across its creatures. */
export function waveBounty(wave: number): number {
  return 72 + 9 * (wave - 1);
}
