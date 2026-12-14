// Holdfast board: two lane floors with their build grids, the leak line, the rift each Droaam wave comes out of,
// and the placement ghost. The fighters, creatures and Bastions themselves are drawn by EntityView.
import { Color3, Color4, DynamicTexture, Engine, Mesh, MeshBuilder, ParticleSystem, StandardMaterial, Texture, Vector3, Vector4, type GlowLayer, type Scene } from '@babylonjs/core';
import masonryUrl from '../../../assets/env/masonry.webp?url';
import detailUrl from '../../../assets/env/detail.png?url';
import { GROUND_RECT, fissureHalfWidth, fissureX, paintGround } from './scenery';
import { dotTexture } from '../render/battlefield';
import { BASTION_Y, GRID_BOTTOM, GRID_H, GRID_TOP, GRID_W, LANE_CX, LANE_HALF, LEAK_Y, SPAWN_Y, TILE, gridLeft, gridToWorld } from '../../sim/holdfast/layout';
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
  private particles: ParticleSystem[] = [];
  private fissureMat: StandardMaterial | null = null;
  private riftMats: StandardMaterial[] = [];
  private t = 0;

  constructor(private scene: Scene, private me: number) {
    const s = scene;
    this.buildGround();
    this.buildFissure();
    for (const lane of [0, 1]) this.buildLane(lane);
    this.buildAtmosphere();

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

    // Low masonry walls along both sides, capped with a lighter coping.
    const len = bottom - top;
    const wm = material(s, `hfWallM${lane}`, '#b8b0a0');
    const wt = new Texture(masonryUrl, s);
    wm.diffuseTexture = wt;
    const cap = material(s, `hfCapM${lane}`, '#8a8478');
    for (const side of [-1, 1]) {
      // Box faces: back, front, right, left, top, bottom; repeat the masonry every 2.5 units along the wall.
      const faceUV = [new Vector4(0, 0, 0.4, 0.5), new Vector4(0, 0, 0.4, 0.5), new Vector4(0, 0, len / 2.5, 0.5), new Vector4(0, 0, len / 2.5, 0.5), new Vector4(0, 0, 0.4, len / 2.5), new Vector4(0, 0, 0.4, len / 2.5)];
      const wall = MeshBuilder.CreateBox(`hfWall${lane}${side}`, { width: 0.9, height: 1.2, depth: len, faceUV, wrap: true }, s);
      wall.position.copyFrom(toWorld(cx + side * (LANE_HALF + 0.45), (top + bottom) / 2, 0.6));
      wall.material = wm;
      wall.receiveShadows = true;
      wall.isPickable = false;
      this.meshes.push(wall);
      const coping = MeshBuilder.CreateBox(`hfCap${lane}${side}`, { width: 1.1, height: 0.16, depth: len + 0.2 }, s);
      coping.position.copyFrom(toWorld(cx + side * (LANE_HALF + 0.45), (top + bottom) / 2, 1.27));
      coping.material = cap;
      coping.isPickable = false;
      this.meshes.push(coping);
      // Buttresses every few tiles.
      for (let y = top + 3; y < bottom - 1; y += 6) {
        const b = MeshBuilder.CreateBox(`hfButt${lane}${side}${y}`, { width: 0.7, height: 1.5, depth: 1.1 }, s);
        b.position.copyFrom(toWorld(cx + side * (LANE_HALF + 1.15), y, 0.75));
        b.material = wm;
        b.receiveShadows = true;
        b.isPickable = false;
        this.meshes.push(b);
      }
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
    const rm = new StandardMaterial(`hfRiftM${lane}`, s);
    rm.diffuseTexture = riftTexture(s);
    rm.diffuseTexture.hasAlpha = true;
    rm.useAlphaFromDiffuseTexture = true;
    rm.emissiveColor = Color3.White();
    rm.disableLighting = true;
    rm.alphaMode = Engine.ALPHA_ADD;
    rift.material = rm;
    rift.isPickable = false;
    this.riftMats.push(rm);
    this.rifts.push(rift);
    this.glow(rift, '#9a5cff');
    // Sparks and motes boiling up out of the rift.
    const p = new ParticleSystem(`hfRiftMotes${lane}`, 160, s);
    p.particleTexture = dotTexture(s);
    p.emitter = toWorld(cx, SPAWN_Y - 2.5, 0.1);
    const r = LANE_HALF * 0.7;
    p.startPositionFunction = (_m, out) => {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r;
      const c = toWorld(cx, SPAWN_Y - 2.5, 0.1);
      out.set(c.x + Math.cos(a) * d, 0.1, c.z + Math.sin(a) * d * 0.45);
    };
    p.startDirectionFunction = (_m, out) => out.set((Math.random() - 0.5) * 0.4, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 0.4);
    p.minLifeTime = 1.2;
    p.maxLifeTime = 2.8;
    p.emitRate = 45;
    p.blendMode = ParticleSystem.BLENDMODE_ADD;
    p.addSizeGradient(0, 0.22).addSizeGradient(1, 0.05);
    p.addColorGradient(0, new Color4(0.85, 0.6, 1, 0.9)).addColorGradient(0.6, new Color4(0.55, 0.25, 0.95, 0.6)).addColorGradient(1, new Color4(0.2, 0.05, 0.4, 0));
    p.start();
    this.particles.push(p);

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

  /** The shared glow layer (made by the scenery loader), if there is one. */
  private glow(m: Mesh, color: string): void {
    const gl = this.scene.getGlowLayerByName('envGlow') as GlowLayer | null;
    if (!gl) return;
    (m as Mesh & { _glowColor?: Color3 })._glowColor = Color3.FromHexString(color);
    gl.addIncludedOnlyMesh(m);
  }

  /** The borderland floor: a painted colour map over the whole area, with tiled grit and cracks on top. */
  private buildGround(): void {
    const s = this.scene;
    const [x0, y0, x1, y1] = GROUND_RECT;
    const ground = MeshBuilder.CreateGround('hfGround', { width: x1 - x0, height: y1 - y0 }, s);
    ground.position.copyFrom(toWorld((x0 + x1) / 2, (y0 + y1) / 2, -0.03));
    const W = 2048;
    const H = Math.round((W * (y1 - y0)) / (x1 - x0));
    const color = new DynamicTexture('hfGroundTex', { width: W, height: H }, s, true);
    paintGround(color.getContext() as unknown as CanvasRenderingContext2D, W, H);
    color.update(true);
    color.wrapU = color.wrapV = Texture.CLAMP_ADDRESSMODE;
    const detail = new Texture(detailUrl, s);
    detail.uScale = (x1 - x0) / 6;
    detail.vScale = (y1 - y0) / 6;
    const m = new StandardMaterial('hfGroundM', s);
    m.diffuseTexture = color;
    m.diffuseColor = new Color3(1.25, 1.2, 1.2);
    m.specularColor = Color3.Black();
    m.detailMap.texture = detail;
    m.detailMap.isEnabled = true;
    m.detailMap.diffuseBlendLevel = 0.3;
    m.detailMap.bumpLevel = 0;
    ground.material = m;
    ground.receiveShadows = true;
    ground.isPickable = false;
    this.meshes.push(ground);
  }

  /** The Khyber fissure between the lanes: a glowing ribbon down the painted trench, with motes rising out of it. */
  private buildFissure(): void {
    const s = this.scene;
    const [, y0, , y1] = GROUND_RECT;
    const left: Vector3[] = [];
    const right: Vector3[] = [];
    for (let y = y0; y <= y1; y += 1) {
      const w = fissureHalfWidth(y) * 0.8;
      left.push(toWorld(fissureX(y) - w, y, 0.0));
      right.push(toWorld(fissureX(y) + w, y, 0.0));
    }
    const ribbon = MeshBuilder.CreateRibbon('hfFissure', { pathArray: [left, right], sideOrientation: Mesh.DOUBLESIDE }, s);
    const m = new StandardMaterial('hfFissureM', s);
    const tex = fissureTexture(s);
    tex.uScale = (y1 - y0) / 14;
    m.diffuseTexture = tex;
    m.diffuseTexture.hasAlpha = true;
    m.useAlphaFromDiffuseTexture = true;
    m.emissiveColor = Color3.White();
    m.disableLighting = true;
    m.alphaMode = Engine.ALPHA_ADD;
    ribbon.material = m;
    ribbon.isPickable = false;
    this.fissureMat = m;
    this.meshes.push(ribbon);
    this.glow(ribbon, '#b26bff');

    const p = new ParticleSystem('hfFissureMotes', 700, s);
    p.particleTexture = dotTexture(s);
    p.emitter = Vector3.Zero();
    p.startPositionFunction = (_m, out) => {
      const y = y0 + Math.random() * (y1 - y0);
      const at = toWorld(fissureX(y) + (Math.random() - 0.5) * fissureHalfWidth(y) * 1.4, y, 0.05);
      out.copyFrom(at);
    };
    p.startDirectionFunction = (_m, out) => out.set((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 1.1, (Math.random() - 0.5) * 0.3);
    p.minLifeTime = 1.8;
    p.maxLifeTime = 3.6;
    p.emitRate = 170;
    p.blendMode = ParticleSystem.BLENDMODE_ADD;
    p.addSizeGradient(0, 0.18).addSizeGradient(1, 0.04);
    p.addColorGradient(0, new Color4(0.95, 0.7, 1, 0.85)).addColorGradient(0.5, new Color4(0.6, 0.3, 1, 0.55)).addColorGradient(1, new Color4(0.25, 0.08, 0.5, 0));
    p.preWarmCycles = 120;
    p.start();
    this.particles.push(p);
  }

  /** Low drifting mist over the whole borderland, thicker in the marches above the lanes. */
  private buildAtmosphere(): void {
    const s = this.scene;
    const [x0, y0, x1, y1] = GROUND_RECT;
    const p = new ParticleSystem('hfMist', 520, s);
    p.particleTexture = dotTexture(s);
    p.emitter = Vector3.Zero();
    p.startPositionFunction = (_m, out) => {
      // Half the mist spawns in the marches above the lanes.
      const y = Math.random() < 0.5 ? y0 + Math.random() * 60 : y0 + Math.random() * (y1 - y0);
      out.copyFrom(toWorld(x0 + Math.random() * (x1 - x0), y, 0.4 + Math.random() * 1.2));
    };
    p.startDirectionFunction = (_m, out) => out.set(0.35 + Math.random() * 0.3, 0, -0.1 + Math.random() * 0.2);
    p.minLifeTime = 14;
    p.maxLifeTime = 24;
    p.emitRate = 28;
    p.preWarmCycles = 400;
    p.preWarmStepOffset = 4;
    p.minSize = 9;
    p.maxSize = 17;
    p.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    p.addColorGradient(0, new Color4(0.62, 0.6, 0.72, 0)).addColorGradient(0.3, new Color4(0.62, 0.6, 0.72, 0.075)).addColorGradient(0.7, new Color4(0.6, 0.58, 0.7, 0.075)).addColorGradient(1, new Color4(0.6, 0.58, 0.7, 0));
    p.billboardMode = ParticleSystem.BILLBOARDMODE_ALL;
    p.start();
    this.particles.push(p);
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
    if (this.fissureMat) {
      const tex = this.fissureMat.diffuseTexture as Texture;
      tex.uOffset = (tex.uOffset + dt * 0.02) % 1;
      const pulse = 0.85 + 0.15 * Math.sin(this.t * 1.3) + 0.05 * Math.sin(this.t * 4.1);
      this.fissureMat.emissiveColor.set(pulse, pulse, pulse);
    }
    for (const m of this.riftMats) {
      const pulse = 0.6 + 0.12 * Math.sin(this.t * 2.2);
      m.emissiveColor.set(pulse, pulse, pulse);
    }
    this.selection.rotation.y = this.t;
  }

  dispose(): void {
    for (const p of this.particles) p.dispose();
    for (const m of [...this.meshes, ...this.grids, ...this.rifts, this.ghost, this.selection]) m.dispose(false, true);
  }
}

/** Glow along the fissure: bright core fading to the edges (v across), with brighter knots drifting along it (u). */
function fissureTexture(scene: Scene): DynamicTexture {
  const W = 256;
  const H = 64;
  const t = new DynamicTexture('hfFissureTex', { width: W, height: H }, scene, true);
  const g = t.getContext() as unknown as CanvasRenderingContext2D;
  g.clearRect(0, 0, W, H);
  const across = g.createLinearGradient(0, 0, 0, H);
  across.addColorStop(0, 'rgba(90,30,160,0)');
  across.addColorStop(0.3, 'rgba(150,70,230,0.55)');
  across.addColorStop(0.5, 'rgba(255,200,255,1)');
  across.addColorStop(0.7, 'rgba(150,70,230,0.55)');
  across.addColorStop(1, 'rgba(90,30,160,0)');
  g.fillStyle = across;
  g.fillRect(0, 0, W, H);
  // Darker gaps along the length, so the light seems to flow.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 18; i++) {
    const x = (i / 18) * W + Math.sin(i * 7.1) * 6;
    const grd = g.createRadialGradient(x, H / 2, 0, x, H / 2, 14 + (i % 3) * 5);
    grd.addColorStop(0, 'rgba(0,0,0,0.65)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - 24, 0, 48, H);
  }
  g.globalCompositeOperation = 'source-over';
  t.update();
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.CLAMP_ADDRESSMODE;
  return t;
}

/** A swirling violet vortex for the rift discs. */
function riftTexture(scene: Scene): DynamicTexture {
  const S = 256;
  const t = new DynamicTexture('hfRiftTex', { width: S, height: S }, scene, true);
  const g = t.getContext() as unknown as CanvasRenderingContext2D;
  g.clearRect(0, 0, S, S);
  const c = S / 2;
  const base = g.createRadialGradient(c, c, 0, c, c, c);
  base.addColorStop(0, 'rgba(255,220,255,0.95)');
  base.addColorStop(0.25, 'rgba(170,90,255,0.75)');
  base.addColorStop(0.7, 'rgba(80,30,150,0.45)');
  base.addColorStop(1, 'rgba(40,10,80,0)');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // Spiral arms.
  g.lineCap = 'round';
  for (let arm = 0; arm < 5; arm++) {
    g.beginPath();
    for (let k = 0; k <= 60; k++) {
      const f = k / 60;
      const a = arm * ((Math.PI * 2) / 5) + f * 4.2;
      const r = 8 + f * (c - 14);
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.strokeStyle = 'rgba(235,190,255,0.55)';
    g.lineWidth = 5;
    g.stroke();
  }
  t.update();
  return t;
}
