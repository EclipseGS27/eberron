// Holdfast mode (lane defense) state. Pure data: no Babylon, DOM or networking.
import type { FactionId } from '../types';
import type { HfBoonId, HfCommanderId } from '../../content/holdfast/commanders';

export type HfPhase = 'build' | 'battle' | 'over';

/** A fighter placed on a player's grid. Its entity is recreated at full health for every battle. */
export interface HfFighter {
  id: number;
  defId: string;
  /** Grid position in half-tile steps (see layout.ts). */
  hx: number;
  hy: number;
  /** Gold put into this fighter (purchase plus upgrades): its value. */
  invested: number;
  /** Wave in which it was placed or last upgraded: sells for a full refund until that wave's battle starts. */
  placedWave: number;
  entityId: number;
  /** A wave 10 boon bound to this fighter (lost if it is sold). */
  boon?: 'titan' | 'overcharge';
}

export interface HfWaveStats {
  wave: number;
  value: number;
  income: number;
  miners: number;
  leaked: number; // creatures that reached the Bastion
  leakGoldLost: number;
  leakGoldGained: number;
  raidsSent: number; // shards spent on raiders
  bastionHp: number;
}

export interface HfPlayer {
  shards: number;
  /** Shard production progress in sub-units (see MINER_* constants). */
  shardProgress: number;
  miners: number;
  income: number;
  fighters: HfFighter[];
  /** Raiders bought during the build phase: they join the opponent's wave when this battle starts. */
  raidsNow: string[];
  /** Raiders bought during a battle: they join the opponent's next wave. */
  raidsNext: string[];
  bastionId: number;
  bastionLevels: { attack: number; walls: number };
  /** Asked to start the battle early (the battle starts once every player is ready). */
  ready: boolean;
  /** Shards spent on raiders this build phase (shown to the opponent only as a total). */
  shardsSpentThisWave: number;
  waveStats: HfWaveStats[];
  current: HfWaveStats;
  commander: HfCommanderId;
  /** Wave in which the commander's active ability was last used (0 = never). */
  abilityWave: number;
  /** Aaren's turret, deployed during a build phase: it appears when the battle starts. */
  turretAt: { hx: number; hy: number } | null;
  /** Entity of the turret standing in this battle (-1 = none). */
  turretId: number;
  /** The wave 10 boon this player kept (null until chosen). */
  boon: HfBoonId | null;
}

export interface HfCreature {
  /** Player whose lane this creature is in (the defender). */
  lane: number;
  bounty: number;
  /** Player who sent it, or -1 for the scripted wave. */
  sender: number;
  leaked: boolean;
  boss: boolean;
  /** Raider id, for raiders. */
  raider?: string;
}

export interface HfState {
  phase: HfPhase;
  /** The wave being prepared (build phase) or fought (battle phase), 1-based. */
  wave: number;
  phaseStart: number;
  phaseEnd: number; // build phase: when the battle starts
  hasted: boolean;
  players: HfPlayer[];
  creatures: Map<number, HfCreature>;
  nextFighterId: number;
  /** The three boons both players choose from once wave 10 is over (empty before). */
  boonOffer: HfBoonId[];
}

export type HfCommand =
  | { type: 'hf_place'; player: number; defId: string; hx: number; hy: number }
  | { type: 'hf_upgrade'; player: number; fighterId: number; to: string }
  | { type: 'hf_sell'; player: number; fighterId: number }
  | { type: 'hf_miner'; player: number }
  | { type: 'hf_raid'; player: number; raiderId: string }
  | { type: 'hf_bastion'; player: number; track: 'attack' | 'walls' }
  | { type: 'hf_ready'; player: number }
  /** The commander's active ability; Aaren's turret needs a tile. */
  | { type: 'hf_commander'; player: number; hx?: number; hy?: number }
  /** Keep one of the offered boons; a targeted boon names the fighter. */
  | { type: 'hf_boon'; player: number; boonId: string; fighterId?: number };

export interface HfConfig {
  seed: number;
  players: Array<{ faction: FactionId; isBot: boolean; botDifficulty?: import('../types').BotDifficulty; commander?: HfCommanderId }>;
}
