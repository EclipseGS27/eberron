// Studio renderer for GLB models: open /tools/model-preview.html on the dev server, then call show(name, clip, fraction).
import { Color3, Color4, DirectionalLight, Engine, FreeCamera, HemisphericLight, LoadAssetContainerAsync, Camera, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer, ShadowGenerator, MeshBuilder } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
const canvas = document.getElementById('c') as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.86, 0.87, 0.89, 1);
const hemi = new HemisphericLight('h', new Vector3(0.2, 1, -0.3), scene); hemi.intensity = 0.7; hemi.groundColor = new Color3(0.45, 0.45, 0.5);
const sun = new DirectionalLight('d', new Vector3(-0.45, -1, 0.55), scene); sun.intensity = 0.85; sun.position = new Vector3(10, 20, -10);
const sg = new ShadowGenerator(2048, sun); sg.usePercentageCloserFiltering = true; sg.bias = 0.002;
const ground = MeshBuilder.CreateGround('g', { width: 40, height: 40 }, scene); ground.receiveShadows = true;
const gm = new StandardMaterial('gm', scene); gm.diffuseColor = new Color3(0.86, 0.87, 0.89); gm.specularColor = Color3.Black(); gm.emissiveColor = new Color3(0.55,0.56,0.58); ground.material = gm;
const cam = new FreeCamera('c', new Vector3(3, 4, 5), scene); cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
const mat = new StandardMaterial('vc', scene); mat.diffuseColor = Color3.White(); mat.specularColor = new Color3(0.06,0.06,0.06); mat.emissiveColor = new Color3(0.12,0.12,0.12); mat.backFaceCulling = false;
let cur: any = null;
(window as any).show = async (name: string, anim: string | null, frac: number, yaw = 0) => {
  if (cur) { cur.animationGroups.forEach((g: any) => g.dispose()); cur.rootNodes.forEach((n: any) => n.dispose()); }
  const c = await LoadAssetContainerAsync(`/assets/models/${name}.glb`, scene);
  for (const m of c.meshes) {
    if (m.material) m.material = mat;
    const vb = m.getVertexBuffer(VertexBuffer.ColorKind); const col = m.getVerticesData(VertexBuffer.ColorKind);
    if (vb && col) { const sz = vb.getSize(); const out = new Float32Array(col.length); for (let i = 0; i < col.length; i++) out[i] = sz === 4 && i % 4 === 3 ? col[i] : Math.pow(Math.min(1, col[i]), 1 / 2.2); m.setVerticesData(VertexBuffer.ColorKind, out, false, sz); }
  }
  cur = c.instantiateModelsToScene((n) => n, false);
  const root = cur.rootNodes[0] as TransformNode; root.rotation = new Vector3(0, yaw, 0);
  for (const g of cur.animationGroups) g.stop();
  if (anim) { const g = cur.animationGroups.find((g: any) => g.name.endsWith(anim)); if (g) { g.start(false, 1, g.from, g.to); g.goToFrame(g.from + (g.to - g.from) * frac); g.pause(); } }
  for (const m of root.getChildMeshes()) { sg.addShadowCaster(m); m.computeWorldMatrix(true); }
  scene.render();
  root.computeWorldMatrix(true);
  const { min, max } = root.getHierarchyBoundingVectors(true);
  const ctr = min.add(max).scale(0.5); const ext = max.subtract(min); const s = Math.max(ext.x, ext.y * 1.1, ext.z) * 0.95;
  cam.position = ctr.add(new Vector3(3, 4, -5).normalize().scale(30)); cam.setTarget(ctr);
  cam.orthoLeft = -s * 0.75 * 600 / 560; cam.orthoRight = s * 0.75 * 600 / 560; cam.orthoTop = s * 0.75; cam.orthoBottom = -s * 0.75;
  for (let i = 0; i < 3; i++) scene.render();
  return true;
};
(window as any).ready = true;

// Icon mode: transparent background, no ground, framed as a full view (buildings) or a bust (units),
// used by tools/render-icons.cjs to make the HUD's portraits and command-card icons.
(window as any).icon = async (name: string, bust: boolean, yaw = 0.5) => {
  await (window as any).show(name, null, 0, yaw);
  ground.setEnabled(false);
  scene.clearColor = new Color4(0, 0, 0, 0);
  const root = cur.rootNodes[0] as TransformNode;
  const { min, max } = root.getHierarchyBoundingVectors(true);
  const ext = max.subtract(min);
  let ctr = min.add(max).scale(0.5);
  let s = Math.max(ext.x, ext.y, ext.z) * 0.5;
  if (bust) { s = Math.max(ext.x, ext.z, ext.y * 0.75) * 0.42; ctr = new Vector3(ctr.x, max.y - s * 1.05, ctr.z); }
  const dir = new Vector3(1.2, 1.1, -3).normalize();
  cam.position = ctr.add(dir.scale(30)); cam.setTarget(ctr);
  cam.orthoLeft = -s; cam.orthoRight = s; cam.orthoTop = s; cam.orthoBottom = -s;
  for (let i = 0; i < 3; i++) scene.render();
  return true;
};
