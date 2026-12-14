// Uniform-grid spatial hash rebuilt once per tick. Avoids global O(n²) searches.
import { MAP_H, MAP_W } from './map';
import type { Entity } from './types';

const CELL = 4;
const COLS = Math.ceil(MAP_W / CELL) + 1;
const ROWS = Math.ceil(MAP_H / CELL) + 1;

export class SpatialHash {
  private cells: Entity[][] = Array.from({ length: COLS * ROWS }, () => []);

  rebuild(entities: readonly Entity[]): void {
    for (const c of this.cells) c.length = 0;
    for (const e of entities) {
      if (!e.alive) continue;
      this.cells[this.index(e.x, e.y)].push(e);
    }
  }

  private index(x: number, y: number): number {
    const cx = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
    const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    return cy * COLS + cx;
  }

  /** Calls fn for every live entity whose centre is within r (+ its radius) of (x, y). Order is deterministic. */
  query(x: number, y: number, r: number, fn: (e: Entity, d2: number) => void): void {
    const reach = r + 3; // structures and monsters have large radii
    const x0 = Math.max(0, Math.floor((x - reach) / CELL));
    const x1 = Math.min(COLS - 1, Math.floor((x + reach) / CELL));
    const y0 = Math.max(0, Math.floor((y - reach) / CELL));
    const y1 = Math.min(ROWS - 1, Math.floor((y + reach) / CELL));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const e of this.cells[cy * COLS + cx]) {
          if (!e.alive) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          const d2 = dx * dx + dy * dy;
          const lim = r + e.radius;
          if (d2 <= lim * lim) fn(e, d2);
        }
      }
    }
  }
}
