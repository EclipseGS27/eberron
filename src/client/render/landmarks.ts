// Visual dressing only. Never modify the shared layout or the simulation map.
type Placement = [number, number, number, number, number, number, number];
type Props = Record<string, Placement[]>;

export function withLandmarks(source: Props): Props {
  const props: Props = {};
  // Small clearings for the abandoned caravan, rib cage and ruined shrine.
  const clearings = [[62, 24.6, 4], [116, 26, 3.8], [113, 24, 1.8], [129.5, 21.7, 1.6], [93, 37, 3.4]];
  for (const [name, items] of Object.entries(source)) {
    props[name] = /^(tree_|pine_|bush_|rock_|stump|log)/.test(name)
      ? items.filter(([x, y]) => !clearings.some(([cx, cy, r]) => Math.hypot(x-cx, y-cy) < r))
      : items.slice();
  }
  const place = (name: string, x: number, y: number, yaw = 0, scale = 1) => {
    (props[name] ??= []).push([x, y, 0, yaw, scale, scale, scale]);
  };

  // The field-facing edges of the two encampments, outside the build grids.
  for (const y of [16.8, 47.2]) {
    place('kbanner', 19, y, -.18, 1.15);
    place('kbrazier', 17.4, y, 0, 1.08);
    place('tbanner', 141, y, .22, 1.15);
    place('tfire', 142.6, y, 0, 1.1);
  }
  for (const y of [21.7, 42.3]) {
    place('kbanner', 30.6, y, .35);
    place('kbrazier', 35.6, y);
    place('ttotem', 129.5, y, -.25, .92);
    place('tbanner', 123.8, y, .25);
  }
  place('tskeleton', 116, 26, -.28, .55);
  place('ttotem', 113, 24, .24);
  place('tfire', 118.4, 23.3);

  // A broken wheel, scattered cargo and the remnants of a roadside camp.
  place('wreck', 62, 24.8, -.34, 1.18);
  place('kcrates', 59.6, 25.9, .56, .86);
  place('ttent', 64.5, 26.6, -.55, .9);
  place('tfire', 64.8, 23.9, 0, .85);
  // A shattered arch framing a seam of red dragonshards.
  place('ruin_arch_broken', 93, 36.3, -.27, .87);
  place('ruin_wall', 95.8, 38.1, 1.22, .68);
  place('shard_eberron', 92.6, 37.3, .25, 1.32);
  place('shard_eberron', 91.4, 38, -.4, .63);
  fillBackwoods(props);
  return props;
}

const TREES = ['tree_oak_1', 'tree_oak_2', 'tree_oak_3', 'tree_lush_4', 'tree_lush_5', 'tree_gold_6', 'tree_gold_7', 'tree_amber_8', 'pine_1', 'pine_2', 'pine_3'];

/** Close the bare clearings behind both sanctuaries (west of x = −3, east of x = 163) with woodland, using the
 * battlefield's own tree models. Deterministic; each tree takes its ground height from the props around it. */
function fillBackwoods(props: Props): void {
  let seed = 0x2f6e2b1;
  const rand = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
    return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296;
  };
  const solid: [number, number][] = [];
  const ground: Placement[] = [];
  for (const [name, items] of Object.entries(props)) {
    for (const it of items) {
      ground.push(it);
      if (/^(tree_|pine_|cliff_|boulder|ruin_|standing_stone|rune_stone|shard_|kwall|ktower|ttower|tpalisade)/.test(name)) solid.push([it[0], it[1]]);
    }
  }
  const heightAt = (x: number, y: number): number => {
    const near = ground
      .map((p) => ({ p, d: Math.hypot(p[0] - x, p[1] - y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 6);
    let w = 0;
    let z = 0;
    for (const { p, d } of near) {
      const k = 1 / Math.max(0.5, d) ** 2;
      w += k;
      z += p[2] * k;
    }
    return w ? z / w : 0;
  };
  const free = (x: number, y: number, r: number) => !solid.some(([sx, sy]) => Math.abs(sx - x) < r && Math.abs(sy - y) < r && Math.hypot(sx - x, sy - y) < r);
  const step = 2.7;
  for (const [x0, x1] of [[-40, -3], [163, 200]]) {
    for (let y = -6; y <= 70; y += step) {
      for (let x = x0; x <= x1; x += step) {
        const px = x + (rand() - 0.5) * step * 0.8;
        const py = y + (rand() - 0.5) * step * 0.8;
        if (!free(px, py, 2.2)) continue;
        const name = TREES[Math.floor(rand() * TREES.length)];
        const s = 0.88 + rand() * 0.4;
        (props[name] ??= []).push([px, py, heightAt(px, py), rand() * Math.PI * 2, s, s, s]);
        solid.push([px, py]);
      }
    }
  }
}
