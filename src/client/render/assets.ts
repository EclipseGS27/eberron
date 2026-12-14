// GLB loading. Each model loads once into an AssetContainer and is instantiated per entity with its own
// animation groups. Models without art fall back to procedural placeholder silhouettes (see placeholders.ts).
import { Color3, LoadAssetContainerAsync, Mesh, StandardMaterial, TransformNode, Vector3, VertexBuffer, type AnimationGroup, type AssetContainer, type Scene } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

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
  dispose(): void;
  play(name: string, loop: boolean, speed?: number): void;
  /** Change the playback rate of the current clip. */
  setSpeed(speed: number): void;
  /** Clip length in seconds at speed 1 (0 if missing). */
  length(name: string): number;
  /** Meshes that can take a hit-flash overlay (instanced meshes can't). */
  flashMeshes: Mesh[];
}

export class AssetLibrary {
  readonly models = new Map<string, ModelInfo>();
  private vertexColorMat: StandardMaterial;

  constructor(private scene: Scene) {
    // The prototype GLBs are vertex-coloured; glTF PBR materials render near-black without an
    // environment map, so use one shared lit material that reads the vertex colours instead.
    this.vertexColorMat = new StandardMaterial('vertexColor', scene);
    this.vertexColorMat.diffuseColor = Color3.White();
    this.vertexColorMat.specularColor = new Color3(0.06, 0.06, 0.06);
    this.vertexColorMat.emissiveColor = new Color3(0.12, 0.12, 0.12);
  }

  async loadAll(onProgress: (done: number, total: number, name: string) => void): Promise<void> {
    const names = Object.keys(MODEL_URLS);
    let done = 0;
    await Promise.all(
      names.map(async (name) => {
        try {
          const container = await LoadAssetContainerAsync(MODEL_URLS[name], this.scene, { pluginExtension: modelExt(MODEL_URLS[name]) });
          for (const g of container.animationGroups) g.stop();
          for (const m of container.meshes) {
            if (m.material) m.material = this.vertexColorMat;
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
  instantiateScaled(name: string, scale: number): ModelInstance | null {
    const info = this.models.get(name);
    if (!info) return null;
    const inst = info.container.instantiateModelsToScene((n) => n, false);
    const gltfRoot = inst.rootNodes[0] as TransformNode;
    const holder = new TransformNode(`${name}_holder`, this.scene);
    gltfRoot.parent = holder;
    gltfRoot.scaling.scaleInPlace(scale);
    gltfRoot.position = new Vector3(0, -info.minY * scale, 0);
    for (const m of gltfRoot.getChildMeshes()) {
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = false;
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
    const mi: ModelInstance = {
      root: holder,
      anims,
      current: '',
      dispose() {
        inst.animationGroups.forEach((g) => g.dispose());
        inst.skeletons.forEach((s) => s.dispose());
        holder.dispose(false, false);
      },
      flashMeshes,
      length(anim: string) {
        const g = anims.get(anim);
        if (!g) return 0;
        const fps = g.targetedAnimations[0]?.animation.framePerSecond ?? 30;
        return (g.to - g.from) / fps;
      },
      setSpeed(speed: number) {
        const g = anims.get(mi.current);
        if (g) g.speedRatio = speed;
      },
      play(anim: string, loop: boolean, speed = 1) {
        if (mi.current === anim && loop) {
          const g = anims.get(anim);
          if (g) g.speedRatio = speed;
          return;
        }
        const g = anims.get(anim);
        if (!g) return;
        for (const other of anims.values()) if (other !== g) other.stop();
        g.start(loop, speed, g.from, g.to, false);
        mi.current = anim;
      },
    };
    return mi;
  }
}
