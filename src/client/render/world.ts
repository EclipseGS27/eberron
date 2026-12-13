// Scene, orthographic 3/4 camera, lighting and static map dressing.
import {
  Camera,
  FreeCamera,
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  StandardMaterial,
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
  private shakeAmt = 0;

  /** Kick the camera (decays over ~0.5s). Bigger events add more. */
  shake(amount: number): void {
    this.shakeAmt = Math.min(1.2, this.shakeAmt + amount);
  }

  /** Per-frame camera shake decay. */
  tickShake(dt: number): void {
    if (this.shakeAmt <= 0.001) return;
    this.shakeAmt *= Math.exp(-dt * 6);
    if (this.shakeAmt < 0.01) this.shakeAmt = 0;
    this.updateCamera();
  }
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
      // Lane split: the top two rows feed the north lane, the bottom two the south lane, the middle row is flexible.
      const y1 = o.y + 2 * CELL;
      const y2 = o.y + 4 * CELL;
      const split = MeshBuilder.CreateLineSystem('gridsplit', {
        lines: [
          [toWorld(o.x - 0.6, y1, 0.06), toWorld(o.x + GRID_CELLS * CELL + 0.6, y1, 0.06)],
          [toWorld(o.x - 0.6, y2, 0.06), toWorld(o.x + GRID_CELLS * CELL + 0.6, y2, 0.06)],
        ],
      }, s);
      split.color = new Color3(1, 0.9, 0.45);
      split.alpha = 0.75;
      split.isPickable = false;
      split.parent = ls;
      for (const [label, y] of [['N', o.y + CELL], ['S', o.y + 5 * CELL]] as const) {
        const plane = MeshBuilder.CreatePlane('gridlabel', { size: 2 }, s);
        const tex = new DynamicTexture('gridlabelTex', { width: 64, height: 64 }, s, false);
        tex.hasAlpha = true;
        tex.drawText(label, null, 50, 'bold 48px serif', '#ffe9a0', 'transparent', true);
        const m = new StandardMaterial('gridlabelMat', s);
        m.diffuseTexture = tex;
        m.emissiveColor = new Color3(1, 1, 1);
        m.disableLighting = true;
        m.useAlphaFromDiffuseTexture = true;
        plane.material = m;
        // On the lane-facing edge of the grid (the Nexus model hides the other side).
        const lx = team === 0 ? o.x + GRID_CELLS * CELL + 1.1 : o.x - 1.1;
        plane.position.copyFrom(toWorld(lx, y, 0.08));
        plane.rotation.x = Math.PI / 2;
        plane.isPickable = false;
        plane.parent = ls;
      }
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
    const s = this.shakeAmt;
    const ox = s ? (Math.random() - 0.5) * s : 0;
    const oz = s ? (Math.random() - 0.5) * s : 0;
    cam.position.set(t.x + ox, t.y + 60, t.z - 46 + oz);
    cam.setTarget(new Vector3(t.x + ox, t.y, t.z + oz));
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
