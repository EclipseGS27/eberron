// Holdfast board: two lane floors with their build grids, the leak line, the rift each Droaam wave comes out of,
// and the placement ghost. The fighters, creatures and Bastions themselves are drawn by EntityView.
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Texture, type Scene } from '@babylonjs/core';
import masonryUrl from '../../../assets/env/masonry.webp?url';
import { BASTION_Y, GRID_BOTTOM, GRID_H, GRID_TOP, GRID_W, LANE_CX, LANE_HALF, LEAK_Y, SPAWN_Y, TILE, gridLeft, gridToWorld } from '../../sim/holdfast/layout';
import { MAP_H, MAP_W } from '../../sim/map';
import { toWorld } from '../render/world';

function material(scene: Scene, name: string, color: string, alpha = 1, emissive = 0): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(color);
  m.specularColor = Color3.Black();
  if (emissive) m.emissiveColor = Color3.FromHexString(color).scale(emissive);
  m.alpha = alpha;
  return m;
}

export class HoldfastBoard {
  private meshes: Mesh[] = [];
  private grids: Mesh[] = [];
  readonly ghost: Mesh;
  private ghostOk: StandardMaterial;
  private ghostBad: StandardMaterial;
  readonly selection: Mesh;
  private rifts: Mesh[] = [];
  private t = 0;

  constructor(private scene: Scene, private me: number) {
    const s = scene;
    // Ground: the grey borderland at Droaam's edge.
    const ground = MeshBuilder.CreateGround('hfGround', { width: MAP_W + 80, height: MAP_H + 80 }, s);
    ground.position.set(MAP_W / 2, -0.03, MAP_H / 2);
    ground.material = material(s, 'hfGroundM', '#3b3d42');
    ground.receiveShadows = true;
    ground.isPickable = false;
    this.meshes.push(ground);

    for (const lane of [0, 1]) this.buildLane(lane);

    this.ghostOk = material(s, 'hfGhostOk', '#63de8a', 0.45, 0.6);
    this.ghostBad = material(s, 'hfGhostBad', '#ff5d4f', 0.45, 0.6);
    this.ghost = MeshBuilder.CreateBox('hfGhost', { width: TILE * 0.92, depth: TILE * 0.92, height: 0.12 }, s);
    this.ghost.material = this.ghostOk;
    this.ghost.isPickable = false;
    this.ghost.setEnabled(false);
    this.selection = MeshBuilder.CreateTorus('hfSel', { diameter: TILE * 1.1, thickness: 0.08, tessellation: 40 }, s);
    this.selection.material = material(s, 'hfSelM', '#ffe36b', 1, 1);
    this.selection.isPickable = false;
    this.selection.setEnabled(false);
  }

  private buildLane(lane: number): void {
    const s = this.scene;
    const mine = lane === this.me;
    const cx = LANE_CX[lane];
    const top = -1;
    const bottom = BASTION_Y + 6;
    // Lane floor: worn flagstones.
    const floor = MeshBuilder.CreateGround(`hfFloor${lane}`, { width: LANE_HALF * 2, height: bottom - top }, s);
    floor.position.copyFrom(toWorld(cx, (top + bottom) / 2, 0));
    const fm = material(s, `hfFloorM${lane}`, mine ? '#a7a08c' : '#8c8478');
    const tex = new Texture(masonryUrl, s);
    tex.uScale = (LANE_HALF * 2) / 6;
    tex.vScale = (bottom - top) / 6;
    fm.diffuseTexture = tex;
    floor.material = fm;
    floor.receiveShadows = true;
    floor.isPickable = false;
    this.meshes.push(floor);

    // Low walls along both sides.
    for (const side of [-1, 1]) {
      const wall = MeshBuilder.CreateBox(`hfWall${lane}${side}`, { width: 0.8, height: 1.1, depth: bottom - top }, s);
      wall.position.copyFrom(toWorld(cx + side * (LANE_HALF + 0.4), (top + bottom) / 2, 0.55));
      wall.material = material(s, `hfWallM${lane}${side}`, '#5b5850');
      wall.receiveShadows = true;
      wall.isPickable = false;
      this.meshes.push(wall);
    }

    // Build grid: tile lines, brighter on your own lane.
    const left = gridLeft(lane);
    const lines: import('@babylonjs/core').Vector3[][] = [];
    for (let i = 0; i <= GRID_W; i++) lines.push([toWorld(left + i * TILE, GRID_TOP, 0.03), toWorld(left + i * TILE, GRID_BOTTOM, 0.03)]);
    for (let j = 0; j <= GRID_H; j++) lines.push([toWorld(left, GRID_TOP + j * TILE, 0.03), toWorld(left + GRID_W * TILE, GRID_TOP + j * TILE, 0.03)]);
    const grid = MeshBuilder.CreateLineSystem(`hfGrid${lane}`, { lines }, s);
    grid.color = mine ? new Color3(0.55, 0.95, 1) : new Color3(1, 0.75, 0.6);
    grid.alpha = mine ? 0.35 : 0.15;
    grid.isPickable = false;
    this.grids.push(grid as unknown as Mesh);

    // Leak line: past it, a creature has leaked.
    const leak = MeshBuilder.CreateGround(`hfLeak${lane}`, { width: LANE_HALF * 2, height: 0.25 }, s);
    leak.position.copyFrom(toWorld(cx, LEAK_Y, 0.04));
    leak.material = material(s, `hfLeakM${lane}`, '#ff5d4f', 0.75, 0.8);
    leak.isPickable = false;
    this.meshes.push(leak);

    // The rift each wave pours out of.
    const rift = MeshBuilder.CreateDisc(`hfRift${lane}`, { radius: LANE_HALF * 0.75, tessellation: 48 }, s);
    rift.rotation.x = Math.PI / 2;
    rift.scaling.y = 0.45;
    rift.position.copyFrom(toWorld(cx, SPAWN_Y - 2.5, 0.05));
    rift.material = material(s, `hfRiftM${lane}`, '#8a7fa8', 0.55, 0.9);
    rift.isPickable = false;
    this.rifts.push(rift);

    // Lane name plate above the rift.
    const plate = MeshBuilder.CreatePlane(`hfPlate${lane}`, { width: 8, height: 1.4 }, s);
    const pt = new DynamicTexture(`hfPlateT${lane}`, { width: 512, height: 90 }, s, false);
    pt.hasAlpha = true;
    pt.drawText(mine ? 'YOUR LANE' : 'ENEMY LANE', null, 64, 'bold 56px Cinzel, serif', mine ? '#9fd8ff' : '#ff9b8e', 'transparent', true);
    const pm = new StandardMaterial(`hfPlateM${lane}`, s);
    pm.diffuseTexture = pt;
    pm.useAlphaFromDiffuseTexture = true;
    pm.emissiveColor = Color3.White();
    pm.disableLighting = true;
    plate.material = pm;
    plate.rotation.x = Math.PI / 2;
    plate.position.copyFrom(toWorld(cx, -2.2, 0.06));
    plate.isPickable = false;
    this.meshes.push(plate);
  }

  /** Placement preview at grid position (hx, hy) of your lane, or hidden. */
  showGhost(hx: number, hy: number, ok: boolean): void {
    const p = gridToWorld(this.me, hx, hy);
    this.ghost.position.copyFrom(toWorld(p.x, p.y, 0.08));
    this.ghost.material = ok ? this.ghostOk : this.ghostBad;
    this.ghost.setEnabled(true);
  }

  hideGhost(): void {
    this.ghost.setEnabled(false);
  }

  select(x: number | null, y = 0): void {
    if (x === null) return void this.selection.setEnabled(false);
    this.selection.position.copyFrom(toWorld(x, y, 0.1));
    this.selection.setEnabled(true);
  }

  /** Grid emphasis: bright while you can build. */
  setBuildPhase(build: boolean): void {
    const g = this.grids[this.me] as unknown as { alpha: number };
    g.alpha = build ? 0.4 : 0.12;
  }

  update(dt: number): void {
    this.t += dt;
    for (const r of this.rifts) r.rotation.y = this.t * 0.25;
    this.selection.rotation.y = this.t;
  }

  dispose(): void {
    for (const m of [...this.meshes, ...this.grids, ...this.rifts, this.ghost, this.selection]) m.dispose(false, true);
  }
}
