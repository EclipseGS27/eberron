import { Wind, windSurface } from './wind';
import { withLandmarks } from './landmarks';
import { propUV } from './propUV';
import timberUrl from '../../../assets/env/timber.webp?url';
// The Fractured Crossing battlefield (Batch C05): textured terrain, Blender-built props placed with thin instances,
// animated water and a waterfall, glowing crystals and fires. All static; built once per match.
import {
  BoundingInfo,
  Color3,
  Color4,
  DynamicTexture,
  GlowLayer,
  LoadAssetContainerAsync,
  Matrix,
  Mesh,
  ParticleSystem,
  Quaternion,
  StandardMaterial,
  Texture,
  Vector3,
  VertexBuffer,
  type AbstractMesh,
  type Scene,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { MAP_H, MID_X } from '../../sim/map';
import { modelExt } from './assets';
import layoutJson from '../../../assets/env/layout.json';
import coreTexUrl from '../../../assets/env/dusk.webp?url';
import outerTexUrl from '../../../assets/env/terrain_outer.webp?url';
import canopyUrl from '../../../assets/env/canopy.webp?url';
import masonryUrl from '../../../assets/env/masonry.webp?url';
import detailUrl from '../../../assets/env/detail.png?url';

const glbs = import.meta.glob('../../../assets/env/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const ENV_URLS: Record<string, string> = Object.fromEntries(
  Object.entries(glbs).map(([p, u]) => [p.split('/').pop()!.replace('.glb', ''), u]),
);

interface Layout {
  core: [number, number, number, number];
  ext: [number, number, number, number];
  props: Record<string, [number, number, number, number, number, number, number][]>;
}
const baseLayout = layoutJson as unknown as Layout;
const layout = { ...baseLayout, props: withLandmarks(baseLayout.props) };

/** URL of the painted ground texture and the sim rectangle it covers (the minimap uses it as its background). */
export const GROUND_TEXTURE = { url: coreTexUrl, rect: layout.core };

// Glow colours for the emissive parts, by prop (fed to the glow layer).
const GLOW: Record<string, Color3> = {
  ktower: Color3.FromHexString('#6fe3f0'), kwall: Color3.FromHexString('#4fe5f2'), klamp: Color3.FromHexString('#7fe8f5'),
  kobelisk: Color3.FromHexString('#4fe5f2'), kbrazier: Color3.FromHexString('#ff9a40'), tfire: Color3.FromHexString('#ff9a40'),
  rune_stone: Color3.FromHexString('#c8a8ff'), shard_siberys: Color3.FromHexString('#ffd36a'),
  shard_eberron: Color3.FromHexString('#ff5a40'), shard_khyber: Color3.FromHexString('#9f7bff'),
};

function gammaVertexColors(m: AbstractMesh): void {
  const vb = m.getVertexBuffer(VertexBuffer.ColorKind);
  const colors = m.getVerticesData(VertexBuffer.ColorKind);
  if (!vb || !colors) return;
  const size = vb.getSize();
  const out = new Float32Array(colors.length);
  for (let i = 0; i < colors.length; i++) {
    const c = Math.min(1, Math.max(0, colors[i]));
    out[i] = size === 4 && i % 4 === 3 ? c : Math.pow(c, 1 / 2.2);
  }
  m.setVerticesData(VertexBuffer.ColorKind, out, false, size);
}

/** Planar UVs from world positions: u along x, v along sim y, over the sim rectangle `r`. */
function planarUV(m: Mesh, r: [number, number, number, number], tile = 1): void {
  const pos = m.getVerticesData(VertexBuffer.PositionKind)!;
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0, k = 0; i < pos.length; i += 3, k += 2) {
    const sx = pos[i];
    const sy = MAP_H - pos[i + 2];
    uv[k] = ((sx - r[0]) / (r[2] - r[0])) * tile;
    uv[k + 1] = (1 - (sy - r[1]) / (r[3] - r[1])) * tile;
  }
  m.setVerticesData(VertexBuffer.UVKind, uv, false, 2);
}

function rippleTexture(scene: Scene, name: string, streaks: boolean): DynamicTexture {
  const size = 256;
  const t = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const g = t.getContext() as CanvasRenderingContext2D;
  g.fillStyle = streaks ? '#bfe4f0' : '#2f6f7c';
  g.fillRect(0, 0, size, size);
  let seed = streaks ? 7 : 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < (streaks ? 160 : 260); i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const a = 0.08 + rnd() * 0.3;
    g.strokeStyle = streaks ? `rgba(255,255,255,${a + 0.2})` : `rgba(${150 + rnd() * 80},${220 + rnd() * 35},255,${a})`;
    g.lineWidth = streaks ? 1 + rnd() * 3 : 1 + rnd() * 2;
    g.beginPath();
    if (streaks) {
      const len = 30 + rnd() * 90;
      for (const dx of [0, size, -size]) for (const dy of [0, size, -size]) {
        g.moveTo(x + dx, y + dy);
        g.lineTo(x + dx + (rnd() - 0.5) * 2, y + dy + len);
      }
    } else {
      const len = 8 + rnd() * 26;
      for (const dx of [0, size, -size]) for (const dy of [0, size, -size]) {
        g.moveTo(x + dx, y + dy);
        g.quadraticCurveTo(x + dx + len / 2, y + dy - 3, x + dx + len, y + dy);
      }
    }
    g.stroke();
  }
  t.update();
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}

export function dotTexture(scene: Scene): DynamicTexture {
  const t = new DynamicTexture('mist', { width: 64, height: 64 }, scene, false);
  const g = t.getContext() as CanvasRenderingContext2D;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  t.update();
  t.hasAlpha = true;
  return t;
}

export class Battlefield {
  private leaves?: Texture;
  private masonry?: Texture;
  private timber?: Texture;
  private waterMats: { mat: StandardMaterial; du: number; dv: number }[] = [];
  private fires: { mat: StandardMaterial; phase: number }[] = [];
  private t = 0;
  glow: GlowLayer | null = null;

  constructor(private scene: Scene) {}

  async load(onProgress?: (done: number, total: number) => void): Promise<void> {
    const names = Object.keys(layout.props).filter((n) => ENV_URLS[n]);
    const total = names.length + 1;
    let done = 0;
    const tick = () => onProgress?.(++done, total);
    this.glow = new GlowLayer('envGlow', this.scene, { blurKernelSize: 32, mainTextureRatio: 0.5 });
    this.glow.intensity = 0.7;
    this.glow.customEmissiveColorSelector = (mesh, _sub, _mat, result) => {
      const gc = (mesh as Mesh & { _glowColor?: Color3 })._glowColor;
      if (gc) result.set(gc.r, gc.g, gc.b, 1);
      else result.set(0, 0, 0, 0);
    };
    await Promise.all([this.loadTerrain().then(tick), ...names.map((n) => this.loadProp(n).then(tick))]);
    this.mist();
    this.firePlumes();
    this.scene.onBeforeRenderObservable.add(() => this.animate(this.scene.getEngine().getDeltaTime() / 1000));
  }

  private async loadTerrain(): Promise<void> {
    const s = this.scene;
    const c = await LoadAssetContainerAsync(ENV_URLS.terrain, s, { pluginExtension: modelExt(ENV_URLS.terrain) });
    c.addAllToScene();
    const detail = new Texture(detailUrl, s);
    const mk = (name: string, url: string, tiles: number) => {
      const m = new StandardMaterial(name, s);
      m.diffuseTexture = new Texture(url, s, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      (m.diffuseTexture as Texture).wrapU = (m.diffuseTexture as Texture).wrapV = Texture.CLAMP_ADDRESSMODE;
      m.specularColor = Color3.Black();
      m.backFaceCulling = false;
      m.detailMap.texture = detail;
      m.detailMap.isEnabled = true;
      m.detailMap.diffuseBlendLevel = 0.045;
      m.detailMap.bumpLevel = 0;
      detail.uScale = detail.vScale = tiles;
      return m;
    };
    const coreMat = mk('groundCore', coreTexUrl, 28);
    const outerMat = mk('groundOuter', outerTexUrl, 60);
    for (const m of c.meshes) {
      if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
      m.parent = null; // identity root: Babylon (x, y, z) = (sim x, height, 64 - sim y), see terrain.py
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      if (m.name.startsWith('terrain_core')) {
        planarUV(m, layout.core);
        m.material = coreMat;
        m.receiveShadows = true;
      } else if (m.name.startsWith('terrain_outer')) {
        planarUV(m, layout.ext);
        m.material = outerMat;
      } else if (m.name.startsWith('water') || m.name.startsWith('waterfall')) {
        this.water(m);
      }
      m.freezeWorldMatrix();
    }
    c.rootNodes.filter((n) => n.name === '__root__').forEach((n) => n.dispose(true));
  }

  private water(m: Mesh): void {
    const s = this.scene;
    const fall = m.name.startsWith('waterfall');
    const pos = m.getVerticesData(VertexBuffer.PositionKind)!;
    const uv = new Float32Array((pos.length / 3) * 2);
    for (let i = 0, k = 0; i < pos.length; i += 3, k += 2) {
      uv[k] = pos[i] / (fall ? 2.5 : 9);
      uv[k + 1] = fall ? -pos[i + 1] / 2.2 : pos[i + 2] / 9;
    }
    m.setVerticesData(VertexBuffer.UVKind, uv, false, 2);
    const mat = new StandardMaterial(m.name, s);
    mat.backFaceCulling = false;
    if (fall) {
      mat.diffuseTexture = rippleTexture(s, 'fallTex', true);
      mat.emissiveColor = new Color3(0.35, 0.42, 0.45);
      mat.alpha = 0.88;
      mat.specularColor = new Color3(0.3, 0.3, 0.3);
      this.waterMats.push({ mat, du: 0, dv: 1.1 });
    } else {
      mat.diffuseTexture = rippleTexture(s, m.name + 'Tex', false);
      mat.diffuseColor = new Color3(0.85, 0.95, 1);
      mat.emissiveColor = new Color3(0.05, 0.12, 0.14);
      mat.specularColor = new Color3(0.55, 0.6, 0.6);
      mat.specularPower = 48;
      mat.alpha = 0.86;
      this.waterMats.push({ mat, du: m.name === 'water_river' ? 0.035 : 0.01, dv: m.name === 'water_river' ? 0.004 : -0.05 });
    }
    m.material = mat;
    m.isPickable = false;
  }

  private async loadProp(name: string): Promise<void> {
    const s = this.scene;
    const c = await LoadAssetContainerAsync(ENV_URLS[name], s, { pluginExtension: modelExt(ENV_URLS[name]) });
    c.addAllToScene();
    // Bucket instances into 24-unit chunks: each chunk is its own mesh, so the camera culls
    // the chunks it cannot see instead of drawing every tree on the map every frame.
    const chunks = new Map<string, Float32Array>();
    {
      const groups = new Map<string, number[][]>();
      for (const it of layout.props[name]) {
        const key = `${Math.floor(it[0] / 24)},${Math.floor(it[1] / 24)}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(it);
      }
      const mtx = new Matrix();
      const q = new Quaternion();
      for (const [key, items] of groups) {
        const buf = new Float32Array(items.length * 16);
        items.forEach(([x, y, z, rot, sx, sy, sz], i) => {
          Quaternion.RotationYawPitchRollToRef(rot, 0, 0, q);
          // Blender x, y, z -> Babylon x, z, -y (identity root), so Blender's y scale applies to Babylon z
          Matrix.ComposeToRef(new Vector3(sx, sz, sy), q, new Vector3(x, z, MAP_H - y), mtx);
          mtx.copyToArray(buf, i * 16);
        });
        chunks.set(key, buf);
      }
    }
    for (const m of c.meshes) {
      if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
      m.parent = null;
      gammaVertexColors(m);
      const glowing = m.name.startsWith('glow');
      const mat = new StandardMaterial(`${name}_${m.name}`, s);
      mat.backFaceCulling = false;
      if (glowing) {
        mat.disableLighting = true;
        mat.emissiveColor = Color3.Black();
        if (name === 'kbrazier' || name === 'tfire') {
          this.fires.push({ mat, phase: name === 'tfire' ? 1.7 : 0 });
        }
        const gc = GLOW[name] ?? Color3.White();
        this.glow?.addIncludedOnlyMesh(m);
        (m as Mesh & { _glowColor?: Color3 })._glowColor = gc;
      } else {
        mat.diffuseColor = /^(tree|pine|bush|tuft)/.test(name) ? new Color3(.76,.70,.83) : Color3.White();
        if (/^(tree_|bush_|pine_|cliff_)/.test(name)) {
          propUV(m, true);
          mat.diffuseTexture = this.leaves ??= new Texture(canopyUrl, s);
          mat.diffuseColor = name.startsWith('cliff_') ? new Color3(1.28, 1.24, 1.56) : new Color3(1.65, 1.48, 1.8);
        } else if (/^(tpalisade|ttower)$/.test(name)) {
          propUV(m, false);
          mat.diffuseTexture = this.timber ??= new Texture(timberUrl, s);
          mat.diffuseColor = new Color3(1.86, 1.76, 1.64);
        } else if (/^(kwall|ktower|ruin_)/.test(name)) {
          propUV(m, false);
          mat.diffuseTexture = this.masonry ??= new Texture(masonryUrl, s);
          mat.diffuseColor = new Color3(1.42, 1.38, 1.34);
        }
        mat.specularColor = new Color3(0.04, 0.04, 0.04);
        mat.emissiveColor = new Color3(.055,.065,.105);
      }
      const surface = windSurface(name, glowing);
      if (surface) {
        const top = name === 'kbanner' ? 3.67 : name === 'tbanner' ? 3.36 : name === 'kbrazier' ? 1.25 : .24;
        new Wind(mat, surface, () => this.t, top);
      }
      m.material = mat;
      m.isPickable = false;
      m.refreshBoundingInfo();
      const bb = m.getBoundingInfo().boundingBox;
      const r = Math.max(Math.abs(bb.minimum.x), bb.maximum.x, Math.abs(bb.minimum.z), bb.maximum.z, 1);
      const ext = new Vector3(r, Math.max(bb.maximum.y, Math.abs(bb.minimum.y), 1), r);
      let first = true;
      for (const [key, buf] of chunks) {
        const target = first ? m : (m.clone(`${m.name}_${key}`, null, true, false) as Mesh);
        if (!first) target.makeGeometryUnique(); // thin-instance buffers live on the geometry
        if (!first) (target as Mesh & { _glowColor?: Color3 })._glowColor = (m as Mesh & { _glowColor?: Color3 })._glowColor;
        if (!first && glowing) this.glow?.addIncludedOnlyMesh(target);
        target.thinInstanceSetBuffer('matrix', buf, 16, true);
        // Bounds: every instance position, padded by the model's own extent (scaled up to 1.6x).
        const lo = new Vector3(Infinity, Infinity, Infinity);
        const hi = new Vector3(-Infinity, -Infinity, -Infinity);
        for (let i = 0; i < buf.length; i += 16) {
          const p = new Vector3(buf[i + 12], buf[i + 13], buf[i + 14]);
          lo.minimizeInPlace(p);
          hi.maximizeInPlace(p);
        }
        const pad = ext.scale(1.6);
        if (surface) pad.addInPlaceFromFloats(.65, .25, .55);
        target.setBoundingInfo(new BoundingInfo(lo.subtract(pad), hi.add(pad)));
        target.doNotSyncBoundingInfo = true;
        target.freezeWorldMatrix();
        first = false;
      }
    }
    c.rootNodes.filter((n) => n.name === '__root__').forEach((n) => n.dispose(true));
  }

  // Two shared systems for all fires. Emit in rotation so each source gets an equal share.
  private firePlumes(): void {
    const sources = ['kbrazier', 'tfire'].flatMap(name =>
      layout.props[name].map(([x, y, z, , , , height]) =>
        new Vector3(x, z + height * (name === 'kbrazier' ? 1.65 : .58), MAP_H - y)));
    if (!sources.length) return;
    const sprite = dotTexture(this.scene);
    for (const smoke of [true, false]) {
      const ps = new ParticleSystem(smoke ? 'woodsmoke' : 'embers', sources.length * 24, this.scene);
      ps.particleTexture = sprite;
      ps.emitter = Vector3.Zero();
      let next = 0;
      ps.startPositionFunction = (_, out) => {
        const source = sources[next++ % sources.length];
        out.set(source.x + (Math.random() - .5) * .26, source.y, source.z + (Math.random() - .5) * .24);
      };
      ps.startDirectionFunction = (_, out) => {
        const drift = .5 + .20 * Math.sin(this.t * 2.1) + Math.random() * .4;
        out.set(drift, (smoke ? .95 : 1.6) + Math.random() * .75, drift * .42 + Math.random() * .24);
      };
      ps.updateSpeed = 1 / 60;
      ps.emitRate = sources.length * (smoke ? 6 : 9);
      ps.minLifeTime = smoke ? 1.9 : .55;
      ps.maxLifeTime = smoke ? 3.2 : 1.55;
      if (smoke) {
        ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
        ps.addSizeGradient(0, .36).addSizeGradient(1, 1.85);
        ps.addColorGradient(0, new Color4(.28, .22, .20, 0))
          .addColorGradient(.22, new Color4(.39, .36, .34, .26))
          .addColorGradient(1, new Color4(.68, .65, .61, 0));
      } else {
        ps.blendMode = ParticleSystem.BLENDMODE_ADD;
        ps.gravity.set(0, -.95, 0);
        ps.addSizeGradient(0, .14, .22).addSizeGradient(1, .04);
        ps.addColorGradient(0, new Color4(1, .86, .32, 1))
          .addColorGradient(.55, new Color4(1, .38, .07, .92))
          .addColorGradient(1, new Color4(.8, .16, .01, 0));
      }
      ps.start();
    }
  }

  /** Spray at the foot of the waterfall. */
  private mist(): void {
    const ps = new ParticleSystem('mist', 120, this.scene);
    ps.particleTexture = dotTexture(this.scene);
    ps.emitter = new Vector3(MID_X, -4.4, MAP_H - 63.6);
    ps.minEmitBox = new Vector3(-1.6, 0, -0.6);
    ps.maxEmitBox = new Vector3(1.6, 0.3, 0.6);
    ps.color1 = new Color4(1, 1, 1, 0.35);
    ps.color2 = new Color4(0.85, 0.95, 1, 0.25);
    ps.colorDead = new Color4(1, 1, 1, 0);
    ps.minSize = 0.8;
    ps.maxSize = 2.2;
    ps.minLifeTime = 1.2;
    ps.maxLifeTime = 2.4;
    ps.emitRate = 45;
    ps.direction1 = new Vector3(-0.6, 1.2, 0.8);
    ps.direction2 = new Vector3(0.6, 2.2, 1.6);
    ps.minEmitPower = 0.4;
    ps.maxEmitPower = 1.0;
    ps.gravity = new Vector3(0, -0.2, 0);
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
  }

  private animate(dt: number): void {
    this.t += Math.min(dt, 0.1);
    for (const w of this.waterMats) {
      const tex = w.mat.diffuseTexture as Texture;
      tex.uOffset = (tex.uOffset + w.du * dt) % 1;
      tex.vOffset = (tex.vOffset + w.dv * dt) % 1;
    }
    for (const { mat, phase } of this.fires) {
      const t = this.t + phase;
      const heat = .87 + .09 * Math.sin(9 * t) + .04 * Math.sin(17 * t);
      mat.emissiveColor.set(1.4 * heat, .96 * heat, .4 * heat);
    }
    if (this.glow) this.glow.intensity = 0.65 + 0.12 * Math.sin(this.t * 1.7);
  }
}
