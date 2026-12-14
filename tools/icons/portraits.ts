// Renders a portrait of every GLB in assets/models (transparent 256 px PNG, three-quarter view, key + rim light).
// Run by tools/icons/render_portraits.cjs, which saves them to assets/icons/portrait/.
import { ArcRotateCamera, Color3, Color4, DirectionalLight, Engine, HemisphericLight, Scene, Vector3 } from '@babylonjs/core';
import { AssetLibrary, MODEL_URLS } from '../../src/client/render/assets';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, antialias: true, alpha: true });

const scene = new Scene(engine);
scene.clearColor = new Color4(0, 0, 0, 0);
const hemi = new HemisphericLight('h', new Vector3(0, 1, 0), scene);
hemi.intensity = 0.55;
hemi.groundColor = new Color3(0.25, 0.22, 0.28);
const key = new DirectionalLight('k', new Vector3(-0.6, -0.8, 0.5), scene);
key.intensity = 1.05;
const rim = new DirectionalLight('r', new Vector3(0.7, -0.2, -0.9), scene);
rim.intensity = 0.7;
rim.diffuse = new Color3(1, 0.93, 0.8);
const cam = new ArcRotateCamera('c', 0, 1.15, 10, Vector3.Zero(), scene);
cam.fov = 0.5;
const assets = new AssetLibrary(scene);
await assets.loadAll(() => {});

/** Per-model framing: how much of the height to show from the top (1 = whole model), and the camera yaw. */
const BUST: Record<string, number> = { aaren: 0.55, ruehnar: 0.55, clanspear: 0.75, tribal_mender: 0.75, undying_legionary: 0.8, augmented_death_knight: 0.8 };
const YAW: Record<string, number> = {};

engine.runRenderLoop(() => scene.render());
/** Wait n rendered frames; optionally read the canvas right after the last one (the drawing buffer is only valid then). */
function frames(n: number, read = false): Promise<string> {
  return new Promise((resolve) => {
    const o = scene.onAfterRenderObservable.add(() => {
      if (--n > 0) return;
      scene.onAfterRenderObservable.remove(o);
      resolve(read ? canvas.toDataURL('image/png') : '');
    });
  });
}

async function render(name: string): Promise<string> {
  const m = assets.instantiate(name, 2)!;
  m.play('idle', true);
  await frames(2);
  m.root.computeWorldMatrix(true);
  const { min, max } = m.root.getHierarchyBoundingVectors(true);
  const part = BUST[name] ?? 1;
  const lo = max.y - (max.y - min.y) * part;
  const center = new Vector3((min.x + max.x) / 2, (lo + max.y) / 2, (min.z + max.z) / 2);
  const size = Math.max(max.y - lo, (max.x - min.x) * 0.8, (max.z - min.z) * 0.8);
  cam.target = center;
  cam.alpha = YAW[name] ?? Math.PI / 2 - 0.62; // three-quarter view of a model facing +z
  cam.beta = part < 1 ? 1.45 : 1.12;
  cam.radius = (size * 1.15) / (2 * Math.tan(cam.fov / 2));
  const url = await frames(3, true);
  m.dispose();
  return url;
}

(window as unknown as { renderAll: () => Promise<Record<string, string>> }).renderAll = async () => {
  const out: Record<string, string> = {};
  for (const name of Object.keys(MODEL_URLS)) out[name] = await render(name);
  return out;
};
(window as unknown as { ready: boolean; BABYLON_SCENE: Scene }).BABYLON_SCENE = scene;
(window as unknown as { ready: boolean }).ready = true;
