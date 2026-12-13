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
import { CELL, GRID_CELLS, GRID_ORIGIN, MAP_H, MAP_W } from '../../sim/map';
import type { Team } from '../../sim/types';
import { mat } from './placeholders';
import { Battlefield } from './battlefield';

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
  battlefield: Battlefield | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true, antialias: true }, true);
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.42, 0.52, 0.48, 1);
    this.scene.ambientColor = new Color3(0.3, 0.3, 0.3);
    // Light haze over distant ground (the far plateaus and the ravine floor), from depth in view space.
    this.scene.fogMode = Scene.FOGMODE_LINEAR;
    this.scene.fogColor = new Color3(0.46, 0.56, 0.52);
    this.scene.fogStart = 95;
    this.scene.fogEnd = 190;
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

  /** Build-grid lines (shown for the local team while placing). The battlefield itself loads in loadBattlefield(). */
  private buildMap(): void {
    const s = this.scene;
    for (const team of [0, 1] as Team[]) {
      const o = GRID_ORIGIN[team];
      const lines: Vector3[][] = [];
      for (let i = 0; i <= GRID_CELLS; i++) {
        lines.push([toWorld(o.x + i * CELL, o.y, 0.04), toWorld(o.x + i * CELL, o.y + GRID_CELLS * CELL, 0.04)]);
        lines.push([toWorld(o.x, o.y + i * CELL, 0.04), toWorld(o.x + GRID_CELLS * CELL, o.y + i * CELL, 0.04)]);
      }
      const ls = MeshBuilder.CreateLineSystem('gridlines', { lines }, s);
      ls.color = team === 0 ? new Color3(0.55, 0.95, 1) : new Color3(1, 0.85, 0.55);
      ls.alpha = 0.3;
      ls.isPickable = false;
      this.gridMeshes.push(ls as unknown as Mesh);
    }
  }

  /** Terrain, props, water (Batch C05). Falls back to a plain field if the assets fail. */
  async loadBattlefield(onProgress?: (done: number, total: number) => void): Promise<void> {
    try {
      this.battlefield = new Battlefield(this.scene);
      await this.battlefield.load(onProgress);
    } catch (err) {
      console.error('battlefield failed to load', err);
      const ground = MeshBuilder.CreateGround('ground', { width: MAP_W + 60, height: MAP_H + 60 }, this.scene);
      ground.position.set(MAP_W / 2, -0.02, MAP_H / 2);
      ground.material = mat(this.scene, '#55603f');
      ground.receiveShadows = true;
      ground.isPickable = false;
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
