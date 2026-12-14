// Holdfast scenery: the Droaam borderland around the two lanes. A deterministic prop layout (drawn by the shared
// Battlefield prop loader), plus the painted ground textures and the glowing fissure path the board draws.
// Visual dressing only: nothing here touches the simulation.
import type { FactionId } from '../../sim/types';
import type { PropLayout, Scenery } from '../render/battlefield';
import { BASTION_Y, LANE_CX, LANE_HALF } from '../../sim/holdfast/layout';

/** Sim rectangle the ground covers: [x0, y0, x1, y1]. Wider than the camera can pan to at full zoom-out. */
export const GROUND_RECT: [number, number, number, number] = [-60, -60, 220, 112];
/** Lane span along y (top of the lane floor to behind the Bastion). */
const LANE_TOP = -1;
const LANE_BOTTOM = BASTION_Y + 6;

/** The fissure between the lanes: its centre x at a given sim y, and its half width. */
export function fissureX(y: number): number {
  return 80 + 3.6 * Math.sin(y * 0.085 + 0.6) + 1.7 * Math.sin(y * 0.23 + 2.1);
}
export function fissureHalfWidth(y: number): number {
  return 1.1 + 0.45 * Math.sin(y * 0.19 + 1.3) + 0.25 * Math.sin(y * 0.61);
}

function rng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

/** Distance from (x, y) to the nearest lane's footprint (walls included); 0 inside it. */
function laneDistance(x: number, y: number): number {
  let best = Infinity;
  for (const cx of LANE_CX) {
    const dx = Math.max(0, Math.abs(x - cx) - (LANE_HALF + 0.9));
    const dy = Math.max(0, LANE_TOP - y, y - LANE_BOTTOM);
    best = Math.min(best, Math.hypot(dx, dy));
  }
  return best;
}

/** The open ground above each lane where the waves come from: kept clear of big props. */
function inMouth(x: number, y: number): boolean {
  return y < LANE_TOP && y > -16 && LANE_CX.some((cx) => Math.abs(x - cx) < LANE_HALF + 2 + (LANE_TOP - y) * 0.35);
}

const TREES = ['pine_1', 'pine_2', 'pine_3', 'pine_1', 'pine_2', 'pine_3', 'tree_amber_8', 'tree_gold_6', 'tree_oak_3'];

/** Props and their colour fit for the borderland. `factions[i]` owns lane i: its camp sits behind that Bastion. */
export function holdfastScenery(factions: [FactionId, FactionId]): Scenery {
  return {
    props: holdfastProps(factions),
    // The Castle Fight rocks and scrub are pale and mossy for a green field; weather them for the dark marches.
    tints: {
      boulder: [0.52, 0.42, 0.48], rock_1: [0.64, 0.56, 0.6], rock_2: [0.64, 0.56, 0.6], rock_3: [0.64, 0.56, 0.6],
      cliff_1: [0.62, 0.58, 0.6], cliff_2: [0.62, 0.58, 0.6], cliff_3: [0.62, 0.58, 0.6],
      bush_1: [0.8, 0.72, 0.62], bush_2: [0.8, 0.72, 0.62], tuft_1: [0.9, 0.82, 0.65], tuft_2: [0.9, 0.82, 0.65],
    },
  };
}

function holdfastProps(factions: [FactionId, FactionId]): PropLayout {
  const props: PropLayout = {};
  const rand = rng(0x51ab7e3);
  const place = (name: string, x: number, y: number, yaw = rand() * Math.PI * 2, scale = 1, h = 0) => {
    (props[name] ??= []).push([x, y, h, yaw, scale, scale, scale]);
  };
  const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
  const solid: [number, number, number][] = []; // x, y, radius of every large prop placed by hand
  const hand = (name: string, x: number, y: number, yaw: number, scale = 1, r = 1.6) => {
    place(name, x, y, yaw, scale);
    solid.push([x, y, r * scale]);
  };

  // ── Each faction's camp behind its own Bastion, and its braziers along the lane walls ──
  LANE_CX.forEach((cx, lane) => {
    const k = factions[lane] === 'karrnath';
    const wall = k ? 'kwall' : 'tpalisade';
    const tower = k ? 'ktower' : 'ttower';
    const banner = k ? 'kbanner' : 'tbanner';
    const fire = k ? 'kbrazier' : 'tfire';
    const yBack = LANE_BOTTOM + 4.5;
    // A rampart behind the Bastion, with a tower at each end.
    for (let x = cx - 13; x <= cx + 13.01; x += 2.4) hand(wall, x, yBack, 0, 1, 1.3);
    hand(tower, cx - 14.5, yBack, 0.2, k ? 0.85 : 0.78, 2.4);
    hand(tower, cx + 14.5, yBack, -0.2, k ? 0.85 : 0.78, 2.4);
    // The wall returns forward along each side of the Bastion.
    for (const side of [-1, 1]) {
      for (let y = yBack - 2.4; y >= BASTION_Y - 6; y -= 2.4) hand(wall, cx + side * 14.5, y, Math.PI / 2, 1, 1.3);
      hand(tower, cx + side * 14.5, BASTION_Y - 8, 0.1, k ? 0.8 : 0.72, 2.4);
      // Braziers and banners outside the lane walls, from the rift down to the Bastion.
      for (const y of [1, 13, 25]) hand(fire, cx + side * (LANE_HALF + 2.3), y, 0, k ? 1 : 0.9, 0.8);
      hand(banner, cx + side * (LANE_HALF + 2.6), -3.2, side * 0.2, 1.1, 0.8);
      hand(banner, cx + side * (LANE_HALF + 2.4), BASTION_Y - 3.5, -side * 0.25, 1.05, 0.8);
    }
    // Camp life behind the rampart.
    if (k) {
      hand('kobelisk', cx, yBack + 5, 0, 1.1, 1.4);
      hand('kcrates', cx - 7, yBack + 3.5, 0.4, 1, 1.4);
      hand('kcrates', cx + 8, yBack + 4.5, -0.6, 0.9, 1.4);
      hand('klamp', cx - 4, yBack + 2.2, 0, 1, 0.6);
      hand('klamp', cx + 4, yBack + 2.2, 0, 1, 0.6);
      hand('kbrazier', cx - 10, yBack + 6, 0, 1.1, 0.8);
      hand('kbrazier', cx + 10, yBack + 6, 0, 1.1, 0.8);
      hand('kbanner', cx - 2, yBack + 7.5, 0.1, 1.2, 0.8);
    } else {
      hand('ttent', cx - 7, yBack + 4, 0.3, 1, 2.2);
      hand('ttent', cx + 7.5, yBack + 5, -0.5, 1, 2.2);
      hand('ttent', cx + 1, yBack + 9, 1.2, 0.95, 2.2);
      hand('ttotem', cx - 2.5, yBack + 3, 0.2, 1, 0.8);
      hand('tfire', cx + 1.5, yBack + 4.5, 0, 1.1, 0.8);
      hand('tfire', cx - 11, yBack + 7, 0, 0.9, 0.8);
      hand('tbanner', cx + 11, yBack + 3, -0.2, 1.15, 0.8);
      hand('tskeleton', cx - 12, yBack + 10, 0.6, 0.5, 2);
    }
  });

  // ── The Droaam marches above the lanes: where the waves come from ──
  for (const cx of LANE_CX) {
    // Stones ring each rift mouth; the rune stones glow.
    for (const side of [-1, 1]) {
      hand('standing_stone', cx + side * 13.5, -9, side * 0.3, 0.85, 1.2);
      hand('rune_stone', cx + side * 11.8, -5.5, side * 0.8, 0.85, 1);
      hand('standing_stone', cx + side * 16, -15, -side * 0.4, 0.75, 1.2);
    }
    hand('ruin_arch_broken', cx - 3, -21, 0.08, 1.1, 2.6);
    hand('ruin_column_broken', cx + 7, -20, 0.6, 1, 1);
    hand('ruin_column', cx - 9, -19.5, 0.2, 1, 1);
  }
  hand('tskeleton', 60, -12, 0.4, 0.8, 2.5); // a great beast's bones between the rifts
  hand('wreck', 97, -10, -0.5, 1.15, 2.5); // a smashed Droaam war cart
  hand('kcrates', 94.5, -8.4, 0.7, 0.8, 1.2);
  hand('tskeleton', 135, -24, -0.9, 0.6, 2);
  hand('tskeleton', 22, -26, 1.4, 0.55, 2);

  // ── Between the lanes: an old road through ruins, split by a glowing Khyber fissure ──
  const ruins: [string, number, number, number, number][] = [
    ['ruin_arch', 64, 10, 0.12, 1], ['ruin_column', 61, 4, 0, 1], ['ruin_column_broken', 66.5, 16, 0.5, 1],
    ['ruin_wall', 96, 22, 1.5, 0.9], ['ruin_column', 99, 15, 0, 1], ['ruin_column_broken', 95, 29, 1.1, 0.95],
    ['ruin_arch_broken', 65, 38, -0.2, 1], ['ruin_wall', 62, 44, 0.3, 0.8], ['ruin_column', 98, 42, 0, 1],
    ['ruin_arch_broken', 95, 52, 0.25, 0.95], ['ruin_column_broken', 67, 56, 2, 1],
  ];
  for (const [n, x, y, yaw, sc] of ruins) hand(n, x, y, yaw, sc, 2.2);
  for (const [x, y] of [[71, 24], [89, 33], [72, 46], [88, 8]]) {
    hand('standing_stone', x, y, rand() * 6, 0.7, 1);
  }
  // Khyber shards crystallising along the fissure lips.
  for (let y = -40; y <= 100; y += 7 + rand() * 6) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = fissureX(y) + side * (fissureHalfWidth(y) + 0.9 + rand() * 0.8);
    hand('shard_khyber', x, y, rand() * 6, 0.5 + rand() * 0.45, 0.8);
    if (rand() < 0.5) hand('shard_khyber', x + side * 1.1, y + 1.2, rand() * 6, 0.3 + rand() * 0.25, 0.5);
  }
  for (const [x, y] of [[74, 0], [86, 27], [70, 50]]) hand('shard_siberys', x, y, rand() * 6, 0.7, 0.8);

  // ── Scatter: rocks, scrub, and forests thickening away from the lanes ──
  const [gx0, gy0, gx1, gy1] = GROUND_RECT;
  const step = 2.6;
  for (let gy = gy0; gy < gy1; gy += step) {
    for (let gx = gx0; gx < gx1; gx += step) {
      const x = gx + rand() * step;
      const y = gy + rand() * step;
      const d = laneDistance(x, y);
      if (d < 1.2) continue;
      const fd = Math.abs(x - fissureX(y)) - fissureHalfWidth(y);
      if (fd < 0.6) continue;
      if (solid.some(([sx, sy, r]) => Math.hypot(sx - x, sy - y) < r + 0.6)) continue;
      const between = x > LANE_CX[0] && x < LANE_CX[1];
      const mouth = inMouth(x, y);
      const r = rand();
      // Forest: none between the lanes, none in the rift mouths, denser the further out.
      const forest = between || mouth || y < -24 ? 0 : Math.min(0.62, Math.max(0, (d - 5) / 16) * 0.62);
      if (r < forest) {
        place(pick(TREES), x, y, rand() * 6.3, 0.8 + rand() * 0.5);
        continue;
      }
      const q = rand();
      if (y < -24 && !mouth) {
        // The far badlands: crags and boulders.
        if (q < 0.22) place(pick(['cliff_1', 'cliff_2', 'cliff_3']), x, y, rand() * 6.3, 0.9 + rand() * 0.4, -1.2);
        else if (q < 0.4) place('boulder', x, y, rand() * 6.3, 0.8 + rand() * 0.5);
        else if (q < 0.55) place(pick(['rock_1', 'rock_2', 'rock_3']), x, y, rand() * 6.3, 0.8 + rand() * 0.5);
        else if (q < 0.68) place('tuft_1', x, y, rand() * 6.3, 0.9 + rand() * 0.5);
        else if (q < 0.72) place(pick(['stump', 'log']), x, y, rand() * 6.3, 0.9 + rand() * 0.3);
        continue;
      }
      if (q < 0.07) place(pick(['rock_1', 'rock_2', 'rock_3']), x, y, rand() * 6.3, 0.7 + rand() * 0.6);
      else if (q < 0.1 && !mouth) place('boulder', x, y, rand() * 6.3, 0.7 + rand() * 0.5);
      else if (q < 0.42) place(rand() < 0.65 ? 'tuft_1' : 'tuft_2', x, y, rand() * 6.3, 0.8 + rand() * 0.6);
      else if (q < 0.47) place(pick(['bush_1', 'bush_2']), x, y, rand() * 6.3, 0.75 + rand() * 0.5);
      else if (q < 0.49) place('flowers_violet', x, y, rand() * 6.3, 0.8 + rand() * 0.4);
      else if (q < 0.51) place(pick(['stump', 'log']), x, y, rand() * 6.3, 0.85 + rand() * 0.3);
    }
  }
  return props;
}

// ── Ground textures ─────────────────────────────────────────────────────────────────────────────────────────

/** Map a sim point to a pixel on the ground texture. */
function toPx(x: number, y: number, w: number, h: number): [number, number] {
  const [x0, y0, x1, y1] = GROUND_RECT;
  return [((x - x0) / (x1 - x0)) * w, ((y - y0) / (y1 - y0)) * h];
}

/**
 * Paint the borderland's colour map: mossy dark earth, dry grass on the flanks, worn roads leading into each lane,
 * scorched ground around the rifts, and the fissure's dark trench with a violet glow seeping from it.
 */
export function paintGround(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = rng(0x6a1d55);
  const ppu = w / (GROUND_RECT[2] - GROUND_RECT[0]); // pixels per world unit
  ctx.fillStyle = '#3b3a2c';
  ctx.fillRect(0, 0, w, h);
  const blob = (x: number, y: number, r: number, color: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', String(alpha)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // Large patches: moss, dry grass, bare earth.
  const patches = ['rgba(66,74,46,A)', 'rgba(96,86,60,A)', 'rgba(52,46,38,A)', 'rgba(80,78,74,A)', 'rgba(104,92,66,A)'];
  for (let i = 0; i < 520; i++) {
    blob(rand() * w, rand() * h, (6 + rand() * 22) * ppu, patches[i % patches.length], 0.25 + rand() * 0.35);
  }
  // Fine mottling.
  for (let i = 0; i < 7000; i++) {
    const c = rand() < 0.5 ? 'rgba(30,28,22,A)' : 'rgba(120,112,80,A)';
    blob(rand() * w, rand() * h, (0.5 + rand() * 1.8) * ppu, c, 0.12 + rand() * 0.18);
  }
  // Scorched marches at the top, darkest around the rift mouths.
  const top = toPx(80, -30, w, h);
  const gTop = ctx.createLinearGradient(0, 0, 0, top[1] + 30 * ppu);
  gTop.addColorStop(0, 'rgba(28,22,30,0.85)');
  gTop.addColorStop(0.7, 'rgba(36,30,36,0.45)');
  gTop.addColorStop(1, 'rgba(36,30,36,0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, w, top[1] + 30 * ppu);
  for (const cx of LANE_CX) {
    const [px, py] = toPx(cx, -4, w, h);
    blob(px, py, 16 * ppu, 'rgba(30,22,36,A)', 0.8);
    blob(px, py, 9 * ppu, 'rgba(70,40,90,A)', 0.35);
  }
  // Worn roads: one into each lane mouth from the badlands, one out the back of each camp.
  ctx.lineCap = 'round';
  for (const cx of LANE_CX) {
    for (const [y0, y1, wobble] of [[-60, -2, 3], [LANE_BOTTOM, 112, 2]] as const) {
      for (const [width, color] of [[11, 'rgba(92,80,58,0.55)'], [6.5, 'rgba(118,104,76,0.5)']] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * ppu;
        ctx.beginPath();
        for (let y = y0; y <= y1; y += 2) {
          const [px, py] = toPx(cx + wobble * Math.sin(y * 0.11 + cx), y, w, h);
          if (y === y0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
  }
  // Ruts and pebbles on the roads.
  for (let i = 0; i < 900; i++) {
    const cx = LANE_CX[i % 2];
    const y = rand() < 0.6 ? -60 + rand() * 58 : LANE_BOTTOM + rand() * 66;
    const [px, py] = toPx(cx + (rand() - 0.5) * 8, y, w, h);
    blob(px, py, (0.3 + rand() * 0.6) * ppu, rand() < 0.5 ? 'rgba(150,136,104,A)' : 'rgba(50,44,34,A)', 0.5);
  }
  // The fissure: a violet bloom on the ground, scorched lips, then the black trench.
  const trench = (halfExtra: number, style: string, blur = 0) => {
    ctx.save();
    ctx.filter = blur ? `blur(${blur * ppu}px)` : 'none';
    ctx.fillStyle = style;
    ctx.beginPath();
    for (let y = -62; y <= 114; y += 1) {
      const [px, py] = toPx(fissureX(y) - fissureHalfWidth(y) - halfExtra, y, w, h);
      if (y === -62) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let y = 114; y >= -62; y -= 1) {
      const [px, py] = toPx(fissureX(y) + fissureHalfWidth(y) + halfExtra, y, w, h);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  trench(4.5, 'rgba(120,70,170,0.28)', 3);
  trench(1.6, 'rgba(40,26,44,0.9)', 0.8);
  trench(0.25, 'rgba(14,8,18,1)');
  // Hairline cracks branching off the fissure.
  ctx.strokeStyle = 'rgba(20,12,24,0.8)';
  for (let i = 0; i < 70; i++) {
    const y = -60 + rand() * 172;
    const side = rand() < 0.5 ? -1 : 1;
    let x = fissureX(y) + side * fissureHalfWidth(y);
    let yy = y;
    ctx.lineWidth = (0.18 + rand() * 0.25) * ppu;
    ctx.beginPath();
    ctx.moveTo(...toPx(x, yy, w, h));
    const n = 3 + Math.floor(rand() * 5);
    for (let j = 0; j < n; j++) {
      x += side * (0.8 + rand() * 1.6);
      yy += (rand() - 0.5) * 2.2;
      ctx.lineTo(...toPx(x, yy, w, h));
    }
    ctx.stroke();
  }
  // Each lane's apron: packed earth along the walls.
  for (const cx of LANE_CX) {
    for (const side of [-1, 1]) {
      const [px0, py0] = toPx(cx + side * (LANE_HALF + 0.6) - (side > 0 ? 0 : 2.6), LANE_TOP - 1, w, h);
      const [px1, py1] = toPx(cx + side * (LANE_HALF + 0.6) + (side > 0 ? 2.6 : 0), LANE_BOTTOM, w, h);
      const g = ctx.createLinearGradient(side > 0 ? px0 : px1, 0, side > 0 ? px1 : px0, 0);
      g.addColorStop(0, 'rgba(70,62,46,0.7)');
      g.addColorStop(1, 'rgba(70,62,46,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
    }
  }
}
