// Holdfast board geometry. Two lanes side by side, one per player. Creatures enter at the top of a lane (low y),
// cross the build grid and, if they get through, reach the Bastion at the bottom.
//
// Fighters stand on a 9 × 14 tile grid and snap to half tiles: a position (hx, hy) is in half-tile steps, so
// hx ∈ [0, 16] and hy ∈ [0, 26], and a fighter covers one tile (two half steps each way).
import type { Vec2 } from '../types';

export const TILE = 1.5;
export const GRID_W = 9;
export const GRID_H = 14;
export const HX_MAX = GRID_W * 2 - 2; // 16
export const HY_MAX = GRID_H * 2 - 2; // 26

/** Lane centre x for each player. The map is 160 × 64, matching the Castle Fight bounds. */
export const LANE_CX = [44, 116];
export const SPAWN_Y = 6;
export const GRID_TOP = 10;
export const GRID_BOTTOM = GRID_TOP + GRID_H * TILE; // 31
/** A creature crossing this line has leaked: leak gold is settled and it goes for the Bastion. */
export const LEAK_Y = GRID_BOTTOM + 2.5;
export const BASTION_Y = GRID_BOTTOM + 8;
export const LANE_HALF = (GRID_W * TILE) / 2 + 1.5;

export function gridLeft(player: number): number {
  return LANE_CX[player] - (GRID_W * TILE) / 2;
}

/** World position of a fighter standing at (hx, hy) on a player's grid. */
export function gridToWorld(player: number, hx: number, hy: number): Vec2 {
  return { x: gridLeft(player) + (hx + 1) * (TILE / 2), y: GRID_TOP + (hy + 1) * (TILE / 2) };
}

/** Nearest valid grid position for a world point, or null when outside the grid. */
export function worldToGrid(player: number, x: number, y: number): { hx: number; hy: number } | null {
  const hx = Math.round((x - gridLeft(player)) / (TILE / 2) - 1);
  const hy = Math.round((y - GRID_TOP) / (TILE / 2) - 1);
  if (hx < 0 || hy < 0 || hx > HX_MAX || hy > HY_MAX) return null;
  return { hx, hy };
}

export function inGrid(hx: number, hy: number): boolean {
  return Number.isInteger(hx) && Number.isInteger(hy) && hx >= 0 && hy >= 0 && hx <= HX_MAX && hy <= HY_MAX;
}

/** Two fighters overlap when their tiles do (less than one tile apart on both axes). */
export function overlaps(ax: number, ay: number, bx: number, by: number): boolean {
  return Math.abs(ax - bx) < 2 && Math.abs(ay - by) < 2;
}

export function bastionPos(player: number): Vec2 {
  return { x: LANE_CX[player], y: BASTION_Y };
}
