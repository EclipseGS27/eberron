// Messages between the two players' browsers. Everything is JSON; see link.ts for transport and session.ts for play.
import type { ChampionId, Command, FactionId, MatchConfig } from '../../sim/types';

/** Bumped whenever the simulation or protocol changes, so mismatched versions refuse to play instead of desyncing. */
export const PROTOCOL = 2; // 2: the room carries the game mode
/** The build both players must share (set by Vite to the build time; see vite.config.ts). */
export const BUILD: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';

export interface Seat {
  name: string;
  faction: FactionId;
  champion: ChampionId;
}

/** Modes two people can play against each other online. */
export type OnlineMode = 'classic' | 'commander';

export type NetMsg =
  /** Local test transport: a guest announcing itself. */
  | { k: 'knock' }
  /** Guest → host on connect. */
  | { k: 'hello'; protocol: number; build: string; seat: Seat }
  /** Either side changed name, faction or champion in the lobby. */
  | { k: 'seat'; seat: Seat }
  /** Host → guest: the room as it stands. */
  | { k: 'room'; host: Seat; zones: boolean; mode: OnlineMode }
  | { k: 'reject'; reason: string }
  /** Host → guest: begin loading this match. The host is player 0, the guest player 1. */
  | { k: 'start'; config: MatchConfig; names: [string, string] }
  /** Finished loading models and sounds. */
  | { k: 'loaded' }
  /** A sealed lockstep turn: commands for tick t. */
  | { k: 'turn'; t: number; c: Command[] }
  /** State digest after simulating up to tick t, for desync detection. `e` is the resync epoch. */
  | { k: 'hash'; t: number; h: string; e: number }
  /** Host → guest: full state to recover from a desync. */
  | { k: 'sync'; e: number; state: string }
  | { k: 'chat'; text: string }
  /** Leaving on purpose (back to menu, closed the game). */
  | { k: 'leave' };

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function cleanName(s: unknown): string {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 18);
  return t || 'Friend';
}
