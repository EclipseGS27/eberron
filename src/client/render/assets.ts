// GLB loading. Each model loads once into an AssetContainer and is instantiated per entity with its own
// animation groups. Models without art fall back to procedural placeholder silhouettes (see placeholders.ts).
import { Color3, LoadAssetContainerAsync, Mesh, StandardMaterial, Texture, TransformNode, Vector3, VertexBuffer, type AnimationGroup, type AssetContainer, type Scene } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { propUV } from './propUV';
import timberUrl from '../../../assets/env/timber.webp?url';
import masonryUrl from '../../../assets/env/masonry.webp?url';
import clipSidecar from '../../../assets/animation/clips.json';

/** B01 clip metadata (assets/animation/clips.json): frame counts at 30 fps, loop flags, event frames, stride. */
export interface ClipInfo {
  frames: number;
  loop: boolean;
  events?: Record<string, number | { frame: number; bone: string }>;
  strideLength?: number;
}
const SIDECAR = (clipSidecar as unknown as { assets: Record<string, { clips: Record<string, ClipInfo> }> }).assets;
/** Clips that loop on models the sidecar doesn't cover (the C02/C03/C06 batches). */
const LOOPING = new Set(['idle', 'run', 'fly', 'repair', 'channel', 'stun', 'sprint', 'charge', 'spear_idle', 'spear_run']);

export function eventFrame(e: number | { frame: number }): number {
  return typeof e === 'number' ? e : e.frame;
}

/** Loader hint for a model URL: binary .glb normally, glTF JSON when a host only serves .json (see tools/glb2json.py). */
export const modelExt = (url: string) => (url.endsWith('.json') ? '.gltf' : '.glb');

const urls = import.meta.glob('../../../assets/models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export const MODEL_URLS: Record<string, string> = Object.fromEntries(
  Object.entries(urls).map(([path, url]) => [path.split('/').pop()!.replace('.glb', ''), url]),
);

export interface ModelInfo {
  container: AssetContainer;
  height: number;
  width: number; // max horizontal extent
  minY: number;
}

export interface ModelInstance {
  root: TransformNode;
  anims: Map<string, AnimationGroup>;
  current: string;
  /** World units per model unit, for stride-matched locomotion. */
  scale: number;
  dispose(): void;
  has(name: string): boolean;
  info(name: string): ClipInfo | undefined;
  /** Clip length in seconds at speed 1. */
  duration(name: string): number;
  /**
   * Play a clip. `loop` defaults to the sidecar's flag. A looping clip that is already playing only has its speed
   * updated; a one-shot restarts. `fromFrame` (30 fps) starts part-way in. Returns false if the model lacks the clip.
   */
  play(name: string, loop?: boolean, speed?: number, fromFrame?: number): boolean;
  /** True while a one-shot started by play() has not reached its last frame. */
  busy(): boolean;
  /** Meshes that can take a hit-flash overlay (instanced meshes can't). */
  flashMeshes: Mesh[];
}

export class AssetLibrary {
  readonly models = new Map<string, ModelInfo>();
  private vertexColorMat: StandardMaterial;
  private tinted = new Map<string, StandardMaterial>();

  constructor(private scene: Scene) {
    // The prototype GLBs are vertex-coloured; glTF PBR materials render near-black without an
    // environment map, so use one shared lit material that reads the vertex colours instead.
    this.vertexColorMat = new StandardMaterial('vertexColor', scene);
    this.vertexColorMat.diffuseColor = Color3.White();
    this.vertexColorMat.specularColor = new Color3(0.06, 0.06, 0.06);
    this.vertexColorMat.emissiveColor = new Color3(0.12, 0.12, 0.12);
  }

  async loadAll(onProgress: (done: number, total: number, name: string) => void): Promise<void> {
    // One surface per faction, shared across every instance of its fortifications.
    const surface = (id: string, url: string, gain: number) => {
      const mat = this.vertexColorMat.clone(id);
      mat.diffuseTexture = new Texture(url, this.scene);
      mat.diffuseColor = new Color3(gain, gain, gain);
      mat.emissiveColor = id === 'fortressTimber' ? new Color3(.21, .16, .12) : new Color3(.08, .08, .09);
      return mat;
    };
    const stone = surface('fortressStone', masonryUrl, 1.64);
    const wood = surface('fortressTimber', timberUrl, 1.85);
    const names = Object.keys(MODEL_URLS);
    let done = 0;
    await Promise.all(
      names.map(async (name) => {
        try {
          const container = await LoadAssetContainerAsync(MODEL_URLS[name], this.scene, { pluginExtension: modelExt(MODEL_URLS[name]) });
          for (const g of container.animationGroups) g.stop();
          const fort = /^(nexus|gate|tower)_(karrnath|talenta)$/.exec(name);
          for (const m of container.meshes) {
            if (fort && m instanceof Mesh && m.material && m.isVerticesDataPresent(VertexBuffer.NormalKind)) {
              // Nexus meshes are scaled up further than gates and towers at spawn.
              propUV(m, false, fort[1] === 'nexus' ? 2.3 : 1.65);
              m.material = fort[2] === 'talenta' ? wood : stone;
            } else if (m.material) m.material = this.vertexColorMat;
            // glTF vertex colours are linear; StandardMaterial expects gamma space.
            const vb = m.getVertexBuffer(VertexBuffer.ColorKind);
            const colors = m.getVerticesData(VertexBuffer.ColorKind);
            if (vb && colors) {
              const size = vb.getSize();
              const out = new Float32Array(colors.length);
              for (let i = 0; i < colors.length; i++) {
                const c = Math.min(1, Math.max(0, colors[i]));
                out[i] = size === 4 && i % 4 === 3 ? c : Math.pow(c, 1 / 2.2);
              }
              m.setVerticesData(VertexBuffer.ColorKind, out, false, size);
            }
          }
          // Measure bounds once from a temporary instance.
          const probe = container.instantiateModelsToScene((n) => n, false);
          const root = probe.rootNodes[0] as TransformNode;
          root.computeWorldMatrix(true);
          const { min, max } = root.getHierarchyBoundingVectors(true);
          const size = max.subtract(min);
          this.models.set(name, { container, height: size.y, width: Math.max(size.x, size.z), minY: min.y });
          probe.animationGroups.forEach((g) => g.dispose());
          probe.skeletons.forEach((s) => s.dispose());
          probe.rootNodes.forEach((n) => n.dispose(false, false));
        } catch (err) {
          console.warn(`Failed to load model ${name}; a placeholder will be used.`, err);
        }
        done++;
        onProgress(done, names.length, name);
      }),
    );
  }

  /**
   * The shared vertex-colour material washed toward a colour (#rrggbb), cached per tint. Variants of one model
   * (a goblin and a goblin champion) read as different creatures without new art. The tint is normalised to full
   * brightness and blended in part, so it recolours the vertex colours rather than darkening them.
   */
  private tintMaterial(hex: string): StandardMaterial {
    let mat = this.tinted.get(hex);
    if (mat) return mat;
    const c = Color3.FromHexString(hex);
    const peak = Math.max(c.r, c.g, c.b, 0.01);
    const n = new Color3(c.r / peak, c.g / peak, c.b / peak);
    const k = 0.6;
    mat = this.vertexColorMat.clone(`tint_${hex}`);
    mat.diffuseColor = Color3.Lerp(Color3.White(), n, k);
    mat.emissiveColor = Color3.Lerp(this.vertexColorMat.emissiveColor, c.scale(0.35), 0.7);
    this.tinted.set(hex, mat);
    return mat;
  }

  has(name: string | undefined): name is string {
    return !!name && this.models.has(name);
  }

  /**
   * Instantiate a model scaled so its height (or footprint width, if byWidth) equals `size`.
   * Returns null when the model is unavailable.
   */
  instantiate(name: string, size: number, byWidth = false): ModelInstance | null {
    const info = this.models.get(name);
    if (!info) return null;
    return this.instantiateScaled(name, size / Math.max(0.001, byWidth ? info.width : info.height));
  }

  /** Instantiate a model at `scale` world units per model unit (keeps the authored relative sizes). */
  instantiateScaled(name: string, scale: number, tint?: string): ModelInstance | null {
    const info = this.models.get(name);
    if (!info) return null;
    const inst = info.container.instantiateModelsToScene((n) => n, false);
    const gltfRoot = inst.rootNodes[0] as TransformNode;
    const holder = new TransformNode(`${name}_holder`, this.scene);
    gltfRoot.parent = holder;
    gltfRoot.scaling.scaleInPlace(scale);
    gltfRoot.position = new Vector3(0, -info.minY * scale, 0);
    const tintMat = tint ? this.tintMaterial(tint) : null;
    for (const m of gltfRoot.getChildMeshes()) {
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = false;
      if (tintMat && m.material === this.vertexColorMat) m.material = tintMat;
    }
    const anims = new Map<string, AnimationGroup>();
    for (const g of inst.animationGroups) {
      g.stop();
      // Cross-fade between clips instead of snapping from one pose to the next.
      g.enableBlending = true;
      g.blendingSpeed = 0.12;
      anims.set(g.name.replace(/^Clone of /, ''), g);
    }
    const flashMeshes = gltfRoot.getChildMeshes().filter((m): m is Mesh => m instanceof Mesh);
    const clips = SIDECAR[name]?.clips ?? {};
    let busyUntil = 0;
    let looping = false;
    const mi: ModelInstance = {
      root: holder,
      anims,
      current: '',
      scale,
      dispose() {
        inst.animationGroups.forEach((g) => g.dispose());
        inst.skeletons.forEach((s) => s.dispose());
        holder.dispose(false, false);
      },
      flashMeshes,
      has: (anim) => anims.has(anim),
      info: (anim) => clips[anim],
      duration(anim) {
        const c = clips[anim];
        if (c) return c.frames / 30;
        const g = anims.get(anim);
        return g ? (g.to - g.from) / 60 : 0; // the glTF loader keys at 60 frames per second
      },
      play(anim, loop, speed = 1, fromFrame = 0) {
        const g = anims.get(anim);
        if (!g) return false;
        const lp = loop ?? clips[anim]?.loop ?? LOOPING.has(anim);
        if (mi.current === anim && lp && looping && g.isPlaying) {
          g.speedRatio = speed;
          return true;
        }
        for (const other of anims.values()) if (other !== g) other.stop();
        const frames = clips[anim]?.frames;
        const from = frames && fromFrame > 0 ? g.from + ((g.to - g.from) * Math.min(fromFrame, frames)) / frames : g.from;
        g.start(lp, speed, from, g.to, false);
        mi.current = anim;
        looping = lp;
        busyUntil = lp ? 0 : performance.now() + ((mi.duration(anim) * (g.to - from)) / Math.max(1e-6, g.to - g.from) / speed) * 1000;
        return true;
      },
      busy: () => performance.now() < busyUntil,
    };
    return mi;
  }
}
