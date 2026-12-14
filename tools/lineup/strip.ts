// Dev tool: frames of one clip for every troop and champion (`?anim=attack&frames=5`), side view and game view.
import { Camera, Color3, Color4, DirectionalLight, Engine, FreeCamera, HemisphericLight, Matrix, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { AssetLibrary } from '../../src/client/render/assets';
import { UNITS } from '../../src/content';
import { unitScale, CHAMPION_HEIGHT } from '../../src/client/render/sizes';

const q = new URLSearchParams(location.search);
const anim = q.get('anim') ?? 'attack';
const frames = Number(q.get('frames') ?? 5);
const side = q.has('side');
const canvas = document.getElementById('c') as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, antialias: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.36, 0.42, 0.38, 1);
new HemisphericLight('h', new Vector3(0.2, 1, -0.3), scene).intensity = 0.8;
new DirectionalLight('s', new Vector3(-0.45, -1, 0.35), scene).intensity = 0.9;
const ground = MeshBuilder.CreateGround('g', { width: 400, height: 400 }, scene);
const gm = new StandardMaterial('gm', scene); gm.diffuseColor = new Color3(0.4, 0.46, 0.33); gm.alpha = side ? 0.35 : 1; ground.material = gm;
const assets = new AssetLibrary(scene);
await assets.loadAll(() => {});
const rows: [string, number, string][] = [];
for (const u of Object.values(UNITS)) rows.push([u.model!, unitScale(u.id), u.id]);
rows.push(['aaren', -1, 'aaren'], ['ruehnar', -1, 'ruehnar']);
const only = q.get('only');
const list = rows.filter((r) => !only || only.split(',').includes(r[2]));
const labels: { text: string; p: Vector3 }[] = [];
list.forEach(([model, sc, id], row) => {
  for (let f = 0; f < frames; f++) {
    const m = sc < 0 ? assets.instantiate(model, CHAMPION_HEIGHT) : assets.instantiateScaled(model, sc);
    if (!m) continue;
    const clip = m.anims.get(anim) ?? m.anims.get(anim === 'attack' ? 'cast' : 'idle');
    m.root.position.set(f * 7, 0, -row * 8);
    m.root.rotation.y = -Math.PI / 2; // facing +x (screen right), the way team 0 marches
    if (clip) {
      clip.start(false, 1, clip.from, clip.to);
      clip.goToFrame(clip.from + ((clip.to - clip.from) * f) / Math.max(1, frames - 1));
      clip.pause();
    }
    if (f === 0) labels.push({ text: id, p: new Vector3(-4, 0, -row * 8) });
  }
});
const cam = new FreeCamera('cam', side ? new Vector3(((frames - 1) * 7) / 2, 2, 60) : new Vector3(((frames - 1) * 7) / 2, 60, 46), scene);
cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
const h = (list.length * 8) / 2 + 2;
const a = innerWidth / innerHeight;
const zw = Math.max(h, ((frames * 7) / 2 + 6) / a);
cam.orthoTop = zw; cam.orthoBottom = -zw; cam.orthoLeft = -zw * a; cam.orthoRight = zw * a;
cam.setTarget(side ? new Vector3(((frames - 1) * 7) / 2, 2, 0) : new Vector3(((frames - 1) * 7) / 2, 0, -((list.length - 1) * 8) / 2));
if (side) { cam.position.z = -60; cam.setTarget(new Vector3(((frames - 1) * 7) / 2, 2, 0)); }
const div = document.getElementById('labels')!;
engine.runRenderLoop(() => {
  scene.render();
  div.innerHTML = labels.map((l) => { const s = Vector3.Project(l.p, Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight())); return `<span style="left:${s.x / devicePixelRatio}px;top:${s.y / devicePixelRatio}px">${l.text}</span>`; }).join('');
});
(window as unknown as { ready: boolean }).ready = true;
