// The Fractured Crossing — 160 × 64 logical units: two compact sanctuaries at the ends and a long contested
// field between the outer gates (84 units), Castle Fight style. Sim x grows east, sim y grows south.
// Team 0 holds the west sanctuary, team 1 the east. Lane 0 is north, lane 1 south.
import type { Lane, Team, Vec2 } from './types';

export const MAP_W = 160;
/** Centre line of the map (the crossing). */
export const MID_X = MAP_W / 2;
export const MAP_H = 64;
export const CELL = 1.5; // build-grid cell size in world units
/** Build area per team: the whole sanctuary plaza, in CELL-sized snapping cells (Castle Fight style: build anywhere
 * in your base). Cells near the Nexus and the champion spawn are blocked; see isBuildable(). Buildings are not obstacles:
 * troops and champions walk past them. */
export const BUILD_COLS = 17;
export const BUILD_ROWS = 17;
export const LANE_Y: [number, number] = [14, 50];
export const LANE_HALF_WIDTH = 3.5;

const mirrorX = (p: Vec2): Vec2 => ({ x: MAP_W - p.x, y: p.y });
const mirrorY = (p: Vec2): Vec2 => ({ x: p.x, y: MAP_H - p.y });

export const NEXUS_POS: [Vec2, Vec2] = [
  { x: 6, y: 32 },
  { x: 154, y: 32 },
];

// Gate x positions on each team's side. Order 0 = outer, 1 = inner.
export const GATE_X: [[number, number], [number, number]] = [
  [38, 29],
  [122, 131],
];

/** The x line beyond which a team's sanctuary begins (its inner gates). */
export const BASE_LINE: [number, number] = [GATE_X[0][1], GATE_X[1][1]];

const northPathTeam0: Vec2[] = [
  { x: 20, y: 27 },
  { x: 25, y: LANE_Y[0] },
  { x: 40, y: LANE_Y[0] },
  // the lane bows toward the centre in the open field, then straightens again before the enemy gates
  { x: 60, y: LANE_Y[0] + 2.5 },
  { x: 100, y: LANE_Y[0] + 2.5 },
  { x: 120, y: LANE_Y[0] },
  { x: 135, y: LANE_Y[0] },
  { x: 140, y: 27 },
  { x: 152, y: 31 },
];

function buildPath(team: Team, lane: Lane): Vec2[] {
  let p = northPathTeam0.map((v) => ({ ...v }));
  if (team === 1) p = p.map(mirrorX);
  if (lane === 1) p = p.map(mirrorY);
  return p;
}

export const LANE_PATHS: Vec2[][][] = [
  [buildPath(0, 0), buildPath(0, 1)],
  [buildPath(1, 0), buildPath(1, 1)],
];

/** One tower behind each gate: TOWER_POS[team][lane][gateOrder]. Towers sit beside the lane, toward the map centre. */
export const TOWER_POS: Vec2[][][] = ([0, 1] as Team[]).map((team) =>
  ([0, 1] as Lane[]).map((lane) =>
    [0, 1].map((order) => ({
      x: GATE_X[team][order] + (team === 0 ? -3 : 3),
      y: LANE_Y[lane] + (lane === 0 ? 4.5 : -4.5),
    })),
  ),
);

/** Top-left corner of each team's build area. */
export const GRID_ORIGIN: [Vec2, Vec2] = [
  { x: 0, y: 19.5 },
  { x: MAP_W - BUILD_COLS * CELL, y: 19.5 },
];
/** Buildings centred north of this line feed the north lane by default, south of it the south lane. */
export const LANE_SPLIT_Y = 32;

// Sanctuary geometry, written for team 0 and mirrored for team 1 (kept in step with layout.py, which paints it).
const PLAZA = { cx: 12, cy: 32, hw: 13.5, hh: 13, r: 6 };
function buildableAt(x: number, y: number): boolean {
  // inside the plaza (rounded rectangle), with a margin so footprints stay on the paving
  const qx = Math.abs(x - PLAZA.cx) - PLAZA.hw + PLAZA.r;
  const qy = Math.abs(y - PLAZA.cy) - PLAZA.hh + PLAZA.r;
  const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - PLAZA.r;
  if (sd > -0.9) return false;
  if (Math.hypot(x - NEXUS_POS[0].x, y - NEXUS_POS[0].y) < 4.8) return false;
  if (Math.hypot(x - 10, y - 24) < 2.4) return false; // champion spawn (CHAMPION_SPAWN[0])
  return true;
}

const BUILDABLE: boolean[] = [];
for (let cy = 0; cy < BUILD_ROWS; cy++) {
  for (let cx = 0; cx < BUILD_COLS; cx++) {
    BUILDABLE.push(buildableAt(GRID_ORIGIN[0].x + (cx + 0.5) * CELL, GRID_ORIGIN[0].y + (cy + 0.5) * CELL));
  }
}

/** Can `team` build on cell (cx, cy) of its build area? Team 1's area is the mirror image of team 0's. */
export function isBuildable(team: Team, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= BUILD_COLS || cy >= BUILD_ROWS) return false;
  return BUILDABLE[cy * BUILD_COLS + (team === 0 ? cx : BUILD_COLS - 1 - cx)];
}

export const CHAMPION_SPAWN: [Vec2, Vec2] = [
  { x: 10, y: 24 },
  { x: 150, y: 24 },
];

export const ANCHOR_POS: Vec2[] = [
  { x: MID_X, y: 25.5 },
  { x: MID_X, y: 38.5 },
];

export function cellCenter(team: Team, cellX: number, cellY: number, size = 2): Vec2 {
  const o = GRID_ORIGIN[team];
  return { x: o.x + (cellX + size / 2) * CELL, y: o.y + (cellY + size / 2) * CELL };
}

export function worldToCell(team: Team, x: number, y: number): { cx: number; cy: number } {
  const o = GRID_ORIGIN[team];
  return { cx: Math.floor((x - o.x) / CELL), cy: Math.floor((y - o.y) / CELL) };
}

/** Is (x, y) inside team's sanctuary (behind its inner gates)? */
export function inBase(team: Team, x: number): boolean {
  return team === 0 ? x < BASE_LINE[0] : x > BASE_LINE[1];
}

export function clampToMap(p: Vec2, margin = 1): void {
  p.x = Math.max(margin, Math.min(MAP_W - margin, p.x));
  p.y = Math.max(margin, Math.min(MAP_H - margin, p.y));
}
