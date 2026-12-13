// Scene, orthographic 3/4 camera, lighting and static map dressing.
import {
  Camera,
  FreeCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Matrix,
  Mesh,
  MeshBuilder,
  Plane,
  Scene,
  ShadowGenerator,
  Vector3,
  type AbstractMesh,
} from '@babylonjs/core';
import { CELL, GRID_CELLS, GRID_ORIGIN, LANE_HALF_WIDTH, LANE_PATHS, MAP_H, MAP_W, BASE_LINE } from '../../sim/map';
import type { Team } from '../../sim/types';
import { mat } from './placeholders';

export const toWorld = (x: number, y: number, h = 0) => new Vector3(x, h, MAP_H - y);
/** Babylon Y rotation that makes a +Z-facing model look along sim heading `facing`. */
export const yawFor = (facing: number) => Math.atan2(Math.cos(facing), -Math.sin(facing));

export class World {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly shadows: ShadowGenerator;
  target = new Vector3(20, 0, MAP_H - 32);
  zoom = 17; // half-height of the orthographic view in world units
  private groundPlane = Plane.FromPositionAndNormal(Vector3.Zero(), Vector3.Up());
  gridMeshes: Mesh[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true, antialias: true }, true);
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.09, 0.1, 0.12, 1);
    this.scene.ambientColor = new Color3(0.3, 0.3, 0.3);
    const cam = new FreeCamera('cam', new Vector3(0, 60, -46), this.scene);
    cam.inputs.clear();
    cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
    cam.minZ = 1;
    cam.maxZ = 400;
    this.camera = cam;

    const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, -0.3), this.scene);
    hemi.intensity = 0.75;
    hemi.groundColor = new Color3(0.32, 0.3, 0.34);
    const sun = new DirectionalLight('sun', new Vector3(-0.45, -1, 0.35), this.scene);
    sun.position = new Vector3(60, 80, 0);
    sun.intensity = 0.9;
    this.shadows = new ShadowGenerator(1024, sun);
    this.shadows.useBlurExponentialShadowMap = false;
    this.shadows.usePercentageCloserFiltering = true;
    this.shadows.bias = 0.002;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 200;

    this.buildMap();
    this.updateCamera();
  }

  private buildMap(): void {
    const s = this.scene;
    const ground = MeshBuilder.CreateGround('ground', { width: MAP_W + 40, height: MAP_H + 40, subdivisions: 1 }, s);
    ground.position.set(MAP_W / 2, -0.02, MAP_H / 2);
    ground.material = mat(s, '#3e4a32');
    ground.receiveShadows = true;
    ground.isPickable = false;

    const field = MeshBuilder.CreateGround('field', { width: MAP_W, height: MAP_H }, s);
    field.position.set(MAP_W / 2, -0.01, MAP_H / 2);
    field.material = mat(s, '#55603f');
    field.receiveShadows = true;

    // Sanctuaries
    const baseW = BASE_LINE[0];
    for (const team of [0, 1] as Team[]) {
      const b = MeshBuilder.CreateGround('base', { width: baseW, height: MAP_H - 4 }, s);
      b.position.set(team === 0 ? baseW / 2 : MAP_W - baseW / 2, 0, MAP_H / 2);
      b.material = mat(s, team === 0 ? '#5b5f62' : '#7a6248');
      b.receiveShadows = true;
    }

    // Lanes as flat ribbons along each path (team 0 paths cover the same ground as team 1's).
    for (const path of LANE_PATHS[0]) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = toWorld(path[i].x, path[i].y);
        const c = toWorld(path[i + 1].x, path[i + 1].y);
        const len = Vector3.Distance(a, c);
        const seg = MeshBuilder.CreateGround('lane', { width: len + LANE_HALF_WIDTH, height: LANE_HALF_WIDTH * 2 }, s);
        seg.position = a.add(c).scale(0.5);
        seg.position.y = 0.01;
        seg.rotation.y = -Math.atan2(c.z - a.z, c.x - a.x);
        seg.material = mat(s, '#8b7b5c');
        seg.receiveShadows = true;
      }
    }
    // Champion-only central crossing
    const cross = MeshBuilder.CreateGround('cross', { width: 6, height: 30 }, s);
    cross.position.set(MAP_W / 2, 0.005, MAP_H / 2);
    cross.material = mat(s, '#6b6a52');

    // Scatter some rocks and trees outside the lanes for depth.
    let seed = 12345;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      const x = 30 + rnd() * 36;
      const y = rnd() * MAP_H;
      if (Math.abs(y - 14) < 6 || Math.abs(y - 50) < 6 || (Math.abs(x - 48) < 5 && y > 18 && y < 46)) continue;
      if (Math.abs(y - 32) < 9 && Math.abs(x - 48) < 8) continue;
      const tree = rnd() < 0.6;
      const m = tree
        ? MeshBuilder.CreateCylinder('t', { diameterTop: 0, diameterBottom: 1.6 + rnd(), height: 2.5 + rnd() * 1.5, tessellation: 6 }, s)
        : MeshBuilder.CreatePolyhedron('r', { type: 2, size: 0.4 + rnd() * 0.6 }, s);
      m.position = toWorld(x, y, tree ? 1.3 : 0.3);
      m.rotation.y = rnd() * 6;
      m.material = mat(s, tree ? '#2f4a2a' : '#6a655c');
      m.isPickable = false;
      this.shadows.addShadowCaster(m);
    }

    // Build grids
    for (const team of [0, 1] as Team[]) {
      const o = GRID_ORIGIN[team];
      const plate = MeshBuilder.CreateGround('grid', { width: GRID_CELLS * CELL, height: GRID_CELLS * CELL }, s);
      plate.position = toWorld(o.x + (GRID_CELLS * CELL) / 2, o.y + (GRID_CELLS * CELL) / 2, 0.02);
      plate.material = mat(s, team === 0 ? '#3d4650' : '#5e4630');
      plate.receiveShadows = true;
      const lines: Vector3[][] = [];
      for (let i = 0; i <= GRID_CELLS; i++) {
        lines.push([toWorld(o.x + i * CELL, o.y, 0.04), toWorld(o.x + i * CELL, o.y + GRID_CELLS * CELL, 0.04)]);
        lines.push([toWorld(o.x, o.y + i * CELL, 0.04), toWorld(o.x + GRID_CELLS * CELL, o.y + i * CELL, 0.04)]);
      }
      const ls = MeshBuilder.CreateLineSystem('gridlines', { lines }, s);
      ls.color = new Color3(0.75, 0.8, 0.85);
      ls.alpha = 0.35;
      ls.isPickable = false;
      this.gridMeshes.push(plate, ls as unknown as Mesh);
    }
  }

  updateCamera(): void {
    const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
    const cam = this.camera;
    cam.orthoTop = this.zoom;
    cam.orthoBottom = -this.zoom;
    cam.orthoLeft = -this.zoom * aspect;
    cam.orthoRight = this.zoom * aspect;
    const t = this.target;
    cam.position.set(t.x, t.y + 60, t.z - 46);
    cam.setTarget(t);
  }

  /** Viewport pixel → point on the ground plane (y = 0), in world space. */
  pickGround(px: number, py: number): Vector3 | null {
    const ray = this.scene.createPickingRay(px, py, Matrix.Identity(), this.camera);
    const d = ray.intersectsPlane(this.groundPlane);
    if (d === null) return null;
    return ray.origin.add(ray.direction.scale(d));
  }

  addShadow(m: AbstractMesh): void {
    this.shadows.addShadowCaster(m, true);
  }
}
