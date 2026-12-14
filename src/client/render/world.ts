// Scene, orthographic 3/4 camera, lighting and static map dressing.
import {
  Camera,
  FreeCamera,
  Color3,
  Color4,
  DirectionalLight,
  DefaultRenderingPipeline,
  ImageProcessingConfiguration,
  ColorCurves,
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
import { BUILD_COLS, BUILD_ROWS, CELL, GRID_ORIGIN, LANE_SPLIT_Y, MAP_H, MAP_W, isBuildable } from '../../sim/map';
import type { Team } from '../../sim/types';
import { mat } from './placeholders';
import { Battlefield, type Scenery } from './battlefield';

export const toWorld = (x: number, y: number, h = 0) => new Vector3(x, h, MAP_H - y);
/** Babylon Y rotation that makes a +Z-facing model look along sim heading `facing`. */
export const yawFor = (facing: number) => Math.atan2(Math.cos(facing), -Math.sin(facing));

export class World {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly shadows: ShadowGenerator;
  target = new Vector3(20, 0, MAP_H - 32);
  zoom = 13.5; // half-height of the orthographic view in world units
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
    this.scene.fogColor = new Color3(0.51, 0.55, 0.64);
    this.scene.fogStart = 81;
    this.scene.fogEnd = 190;
    const cam = new FreeCamera('cam', new Vector3(0, 60, -46), this.scene);
    cam.inputs.clear();
    cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
    cam.minZ = 1;
    cam.maxZ = 400;
    this.camera = cam;

    const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, -0.3), this.scene);
    hemi.intensity = 0.62;
    hemi.diffuse = new Color3(.77,.86,1);
    hemi.groundColor = new Color3(0.32, 0.3, 0.34);
    const sun = new DirectionalLight('sun', new Vector3(-.85, -1, .58), this.scene);
    sun.position = new Vector3(60, 80, 0);
    sun.intensity = 1.04;
    sun.diffuse = new Color3(1,.81,.57);
    this.shadows = new ShadowGenerator(1024, sun);
    this.shadows.useBlurExponentialShadowMap = false;
    this.shadows.usePercentageCloserFiltering = true;
    this.shadows.bias = 0.002;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 200;

    this.buildMap();
    this.grade(cam);
    this.updateCamera();
  }

  /** Colour grade: filmic tone mapping, a little more contrast and saturation, a soft vignette, light sharpening, MSAA. */
  private grade(cam: Camera): void {
    const p = new DefaultRenderingPipeline('post', false, this.scene, [cam]);
    this.pipeline = p;
    p.samples = 4;
    p.fxaaEnabled = false;
    p.sharpenEnabled = true;
    p.sharpen.edgeAmount = 0.08;
    p.sharpen.colorAmount = 1;
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
    ip.exposure = 1.08;
    ip.contrast = 1.06;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 1.4;
    ip.vignetteStretch = 0.6;
    ip.vignetteColor = new Color4(0.02, 0.03, 0.06, 0);
    ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    const curves = new ColorCurves();
    curves.globalSaturation = -8;
    curves.shadowsHue = 215;
    curves.shadowsDensity = 12;
    curves.shadowsSaturation = 12;
    curves.highlightsHue = 40;
    curves.highlightsDensity = 14;
    curves.highlightsSaturation = 25;
    ip.colorCurvesEnabled = true;
    ip.colorCurves = curves;
  }

  /** Build-area overlay (shown for the local team while placing): every buildable cell, the north/south split and
   * N/S labels. The battlefield itself loads in loadBattlefield(). */
  private buildMap(): void {
    const s = this.scene;
    for (const team of [0, 1] as Team[]) {
      const o = GRID_ORIGIN[team];
      const lines: Vector3[][] = [];
      const at = (cx: number, cy: number) => toWorld(o.x + cx * CELL, o.y + cy * CELL, 0.04);
      for (let cy = 0; cy <= BUILD_ROWS; cy++) {
        for (let cx = 0; cx <= BUILD_COLS; cx++) {
          const here = isBuildable(team, cx, cy);
          // edge above this cell, and edge left of it, where either neighbour is buildable
          if (cx < BUILD_COLS && (here || isBuildable(team, cx, cy - 1))) lines.push([at(cx, cy), at(cx + 1, cy)]);
          if (cy < BUILD_ROWS && (here || isBuildable(team, cx - 1, cy))) lines.push([at(cx, cy), at(cx, cy + 1)]);
        }
      }
      const ls = MeshBuilder.CreateLineSystem('gridlines', { lines }, s);
      ls.color = team === 0 ? new Color3(0.55, 0.95, 1) : new Color3(1, 0.85, 0.55);
      ls.alpha = 0.22;
      ls.isPickable = false;
      // Lane split: buildings north of this line feed the north lane, south of it the south lane.
      const x0 = o.x - 0.4;
      const x1 = o.x + BUILD_COLS * CELL + 0.4;
      const split = MeshBuilder.CreateLineSystem('gridsplit', {
        lines: [[toWorld(x0, LANE_SPLIT_Y, 0.06), toWorld(x1, LANE_SPLIT_Y, 0.06)]],
      }, s);
      split.color = new Color3(1, 0.9, 0.45);
      split.alpha = 0.8;
      split.isPickable = false;
      split.parent = ls;
      for (const [label, y] of [['N', LANE_SPLIT_Y - 2.2], ['S', LANE_SPLIT_Y + 2.2]] as const) {
        const plane = MeshBuilder.CreatePlane('gridlabel', { size: 2.4 }, s);
        const tex = new DynamicTexture('gridlabelTex', { width: 64, height: 64 }, s, false);
        tex.hasAlpha = true;
        tex.drawText(label, null, 50, 'bold 48px serif', '#ffe9a0', 'transparent', true);
        const m = new StandardMaterial('gridlabelMat', s);
        m.diffuseTexture = tex;
        m.emissiveColor = new Color3(1, 1, 1);
        m.disableLighting = true;
        m.useAlphaFromDiffuseTexture = true;
        plane.material = m;
        // On the field-facing edge of the base.
        const lx = team === 0 ? x1 + 1.2 : x0 - 1.2;
        plane.position.copyFrom(toWorld(lx, y, 0.08));
        plane.rotation.x = Math.PI / 2;
        plane.isPickable = false;
        plane.parent = ls;
      }
      ls.setEnabled(false);
      this.gridMeshes.push(ls as unknown as Mesh);
    }
  }

  /** Terrain, props, water (Batch C05). Falls back to a plain field if the assets fail. */
  async loadBattlefield(onProgress?: (done: number, total: number) => void, scenery?: Scenery): Promise<void> {
    try {
      // Holdfast passes its own scenery and draws its own ground.
      this.battlefield = new Battlefield(this.scene, scenery);
      await this.battlefield.load(onProgress);
    } catch (err) {
      console.error('battlefield failed to load', err);
      if (scenery) return;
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

  private pipeline: DefaultRenderingPipeline | null = null;
  lowQuality = false;

  /** Low: render at CSS-pixel resolution or a bit under, no MSAA, sharpening or shadows. */
  setLowQuality(low: boolean): void {
    this.lowQuality = low;
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(low ? 1.25 : 1 / dpr);
    if (this.pipeline) {
      this.pipeline.samples = low ? 1 : 4;
      this.pipeline.sharpenEnabled = !low;
    }
    for (const l of this.scene.lights) l.shadowEnabled = !low;
  }

  addShadow(m: AbstractMesh): void {
    this.shadows.addShadowCaster(m, true);
  }
}
