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
  return props;
}
