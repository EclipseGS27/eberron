// Dev tool: every troop, champion, summon and structure at its in-game size, in rows, from the game camera angle.
// Open http://localhost:5173/tools/lineup/ with `npm run dev`. Sizes come from src/client/render/sizes.ts.
import { Camera, Color3, Color4, DirectionalLight, Engine, FreeCamera, HemisphericLight, Matrix, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { AssetLibrary } from '../../src/client/render/assets';
import { UNITS, CHAMPIONS } from '../../src/content';
import { unitScale, CHAMPION_HEIGHT, STRUCTURE_SIZE, BUILDING_FOOTPRINT, GRIFFON_COMPANION_SCALE } from '../../src/client/render/sizes';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, antialias: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.36, 0.42, 0.38, 1);
new HemisphericLight('h', new Vector3(0.2, 1, -0.3), scene).intensity = 0.8;
new DirectionalLight('s', new Vector3(-0.45, -1, 0.35), scene).intensity = 0.9;
const zoom = Number(new URLSearchParams(location.search).get('zoom') ?? 14);
const cx = 28, cz = 6;
const cam = new FreeCamera('cam', new Vector3(cx, 60, cz - 46), scene);
cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
const aspect = innerWidth / innerHeight;
cam.orthoTop = zoom; cam.orthoBottom = -zoom; cam.orthoLeft = -zoom * aspect; cam.orthoRight = zoom * aspect;
cam.setTarget(new Vector3(cx, 0, cz));
const ground = MeshBuilder.CreateGround('g', { width: 200, height: 200 }, scene);
const gm = new StandardMaterial('gm', scene); gm.diffuseColor = new Color3(0.4, 0.46, 0.33); gm.specularColor = Color3.Black(); ground.material = gm;
const labels: { text: string; p: Vector3 }[] = [];

function ring(x: number, z: number, r: number) {
  const t = MeshBuilder.CreateTorus('r', { diameter: r * 2, thickness: 0.05, tessellation: 32 }, scene);
  t.position.set(x, 0.03, z);
  const m = new StandardMaterial('rm', scene); m.emissiveColor = new Color3(0.4, 0.8, 1); m.disableLighting = true; t.material = m;
}

const assets = new AssetLibrary(scene);
await assets.loadAll(() => {});
const place = (model: string, size: number, x: number, z: number, label: string, byWidth = false, r = 0, scaled = false) => {
  const m = scaled ? assets.instantiateScaled(model, size) : assets.instantiate(model, size, byWidth);
  if (scaled) size *= assets.models.get(model)?.height ?? 0;
  if (!m) return;
  m.root.position.set(x, 0, z);
  m.root.rotation.y = -Math.PI / 2; // face +x like a team-0 troop marching east... then turn to camera a bit
  m.root.rotation.y = Math.PI;
  const anim = new URLSearchParams(location.search).get('anim') ?? 'idle';
  if (m.anims.has(anim)) m.play(anim, true); else m.play('idle', true);
  if (location.search.includes('clips')) console.log(model, [...m.anims.keys()].join(','));
  if (r) ring(x, z, r);
  labels.push({ text: `${label} ${size.toFixed(1)}`, p: new Vector3(x, 0, z - 1.2) });
};
// Row 1: Karrnath troops + Aaren + turret. Row 2: Talenta + Ruehnar. Row 3: structures.
let x = 0;
for (const u of Object.values(UNITS).filter((u) => u.faction === 'karrnath')) { place(u.model!, unitScale(u.id), x, 16, u.name.split(' ').pop()!, false, u.radius, true); x += 5.5; }
place(CHAMPIONS.aaren.model, CHAMPION_HEIGHT, x, 16, 'Aaren', false, 0.6); x += 5.5;
x = 0;
for (const u of Object.values(UNITS).filter((u) => u.faction === 'talenta')) { place(u.model!, unitScale(u.id), x, 7, u.name.split(' ').pop()!, false, u.radius, true); x += 5.5; }
place(CHAMPIONS.ruehnar.model, CHAMPION_HEIGHT, x, 7, 'Ruehnar', false, 0.6); x += 5.5;
place('griffon', GRIFFON_COMPANION_SCALE, x, 7, 'griffon pet', false, 0, true);
x = 0;
place('tower_karrnath', STRUCTURE_SIZE.tower, x, -3, 'tower'); x += 5;
place('ossuary_forge', BUILDING_FOOTPRINT * 2, x, -3, 'forge', true); x += 5;
place('hunter_camp', BUILDING_FOOTPRINT * 2, x, -3, 'camp', true); x += 5;
place('nexus_karrnath', STRUCTURE_SIZE.nexus, x + 3, -3, 'nexus', true); x += 11;
place('manifest_anchor', STRUCTURE_SIZE.anchor, x, -3, 'anchor', true); x += 6;
place('shield_projector', STRUCTURE_SIZE.shieldProjector, x, -3, 'projector');

const div = document.getElementById('labels')!;
engine.runRenderLoop(() => {
  scene.render();
  div.innerHTML = labels.map((l) => { const s = Vector3.Project(l.p, Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight())); return `<span style="left:${s.x / devicePixelRatio}px;top:${s.y / devicePixelRatio}px">${l.text}</span>`; }).join('');
});
(window as unknown as { ready: boolean }).ready = true;
if (location.search.includes('dump')) console.log(JSON.stringify([...assets.models].map(([k, v]) => [k, +v.height.toFixed(2), +v.width.toFixed(2), +(v.width / v.height).toFixed(2)])));
