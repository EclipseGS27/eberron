import { expect, it } from 'vitest';
import { withLandmarks } from '../src/client/render/landmarks';
import { BUILD_COLS, BUILD_ROWS, CELL, GRID_ORIGIN, LANE_HALF_WIDTH, LANE_PATHS, ANCHOR_POS, MANIFEST_SITES } from '../src/sim/map';

it('keeps landmark centers outside the construction grids, objectives and troop corridors', () => {
  for (const [name, items] of Object.entries(withLandmarks({}))) {
    for (const [x, y] of items) {
      const label = name + ' at ' + x + ', ' + y;
      for (const o of GRID_ORIGIN) {
        expect(x < o.x || x > o.x + BUILD_COLS * CELL || y < o.y || y > o.y + BUILD_ROWS * CELL, label).toBe(true);
      }
      for (const site of [...ANCHOR_POS, ...MANIFEST_SITES]) {
        expect(Math.hypot(x - site.x, y - site.y), label).toBeGreaterThan(5);
      }
      for (const path of LANE_PATHS.flat()) {
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], dx = path[i].x - a.x, dy = path[i].y - a.y;
          const t = Math.max(0, Math.min(1, ((x-a.x)*dx + (y-a.y)*dy) / (dx*dx + dy*dy)));
          expect(Math.hypot(x - a.x - dx*t, y - a.y - dy*t), label).toBeGreaterThan(LANE_HALF_WIDTH + .8);
        }
      }
    }
  }
});

it('does not accumulate duplicate props on rematch', () => {
  const layout = { kbanner: [] };
  const first = withLandmarks(layout);
  expect(layout.kbanner).toHaveLength(0);
  expect(withLandmarks(layout)).toEqual(first);
});
