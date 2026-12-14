import * as B from "babylonjs";
import "babylonjs-loaders";
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
const canvas = document.querySelector("canvas")!;
const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true });
const scene = new B.Scene(engine);
scene.clearColor = new B.Color4(0.07, 0.11, 0.16, 1);
const V = B.Vector3;
const camera = new B.ArcRotateCamera("lens", 0, 0, 15, new V(0, 0.8, 0), scene);
camera.mode = B.Camera.ORTHOGRAPHIC_CAMERA;
new B.HemisphericLight("sky", new V(0, 1, 0), scene).intensity = 1.55;
new B.DirectionalLight("rim", new V(-1, -2, -1), scene).intensity = 2;
const lines: B.Vector3[][] = [];
for (let i = -18; i <= 18; i++)
  lines.push(
    [new V(i, 0, -18), new V(i, 0, 18)],
    [new V(-18, 0, i), new V(18, 0, i)],
  );
const grid = B.MeshBuilder.CreateLineSystem("grid", { lines }, scene);
grid.color = new B.Color3(0.15, 0.22, 0.28);
const { assets } = await (await fetch("/animation/clips.json")).json();
const options = (id: string, items: string[]) =>
  (el(id).innerHTML = items.map((x) => "<option>" + x + "</option>").join(""));
options("asset", Object.keys(assets));
let model = "",
  clip = "",
  frame = 0,
  playing = true,
  mode = "",
  extent = 2,
  blend = 0,
  travel = 0;
let container: B.AssetContainer, partner: B.AssetContainer;
let actors: B.InstantiatedEntries[] = [];
let marks: B.AbstractMesh[] = [];
const cache = new Map<string, B.AssetContainer>();
async function load(a: string) {
  if (!cache.has(a)) {
    const c = await B.SceneLoader.LoadAssetContainerAsync(
      "/models/",
      a + ".glb",
      scene,
    );
    c.animationGroups.forEach((g) => g.stop());
    cache.set(a, c);
  }
  return cache.get(a)!;
}
// Evaluate all animated transforms, restoring bind values for absent tracks.
function sampler(c: B.AssetContainer) {
  const rest = new Map<any, Record<string, any>>();
  for (const g of c.animationGroups)
    for (const { target, animation } of g.targetedAnimations) {
      if (!rest.has(target)) rest.set(target, {});
      const k = animation.targetProperty;
      rest.get(target)![k] ??= target[k].clone();
    }
  let prior = new Map<any, Record<string, any>>();
  return (n: string, f: number, mix = 1, snapshot = false) => {
    const g = c.animationGroups.find((g) => g.name === n)!;
    if (snapshot)
      prior = new Map(
        [...rest].map(([node, props]) => [
          node,
          Object.fromEntries(
            Object.keys(props).map((k) => [k, node[k].clone()]),
          ),
        ]),
      );
    for (const [node, props] of rest)
      for (const k in props) node[k].copyFrom(props[k]);
    for (const { target, animation } of g.targetedAnimations)
      target[animation.targetProperty].copyFrom(
        animation.evaluate((f * animation.framePerSecond) / 30),
      );
    if (mix < 1)
      for (const [node, props] of prior)
        for (const k in props) {
          const fn =
            k === "rotationQuaternion" ? B.Quaternion.Slerp : B.Vector3.Lerp;
          node[k].copyFrom(fn(props[k], node[k], mix));
        }
  };
}
const samplers = new Map<B.AssetContainer, ReturnType<typeof sampler>>();
function bind(c: B.AssetContainer) {
  if (!samplers.has(c)) samplers.set(c, sampler(c));
  return samplers.get(c)!;
}
let pose: ReturnType<typeof sampler>, other: ReturnType<typeof sampler>;
const info = () => assets[model].clips[clip];
function play(b: boolean) {
  playing = b;
  el("play").textContent = b ? "Pause" : "Play";
}
function select(n: string, fade = true) {
  clip = el("clip").value = n;
  frame = 0;
  blend = fade ? 0.12 : 0;
  const c = info();
  el("time").max = c.frames;
  el("events").innerHTML = Object.entries(c.events || {})
    .map(
      ([name, v]: [string, any], i) =>
        '<span style="left:' +
        (100 * (v.frame ?? v)) / c.frames +
        "%;top:" +
        18 * (i % 2) +
        'px">' +
        name +
        "</span>",
    )
    .join("");
  pose(n, 0, fade ? 0 : 1, true);
  play(true);
}
async function show(a: string) {
  mode = "";
  travel = 0;
  for (const c of cache.values()) c.removeAllFromScene();
  actors.forEach((o) => o.dispose());
  actors = [];
  marks.forEach((m) => m.dispose());
  marks = [];
  const next = await load(a);
  model = el("asset").value = a;
  container = next;
  container.addAllToScene();
  container.meshes[0].position.setAll(0);
  pose = bind(container);
  options("clip", Object.keys(assets[a].clips));
  select("idle", false);
  extent =
    a === "griffon"
      ? 2.65
      : assets[a].clips.produce
        ? 2.05
        : a.includes("drone") || a.includes("turret") || a.includes("projector")
          ? 1.05
          : 1.65;
}
function draw(dt: number) {
  const c = info(),
    speed = +el("speed").value;
  const velocity =
    (
      {
        aaren: 4.4,
        ruehnar: clip === "spear_run" ? 5.5 : 4.4,
        clanspear: clip === "sprint" ? 3.9675 : 3.45,
        arcbolt_drone: 3.4,
        raptor_scout: 4.08,
        augmented_death_knight: 2.4,
        horncrest_charger: 2.4,
      } as Record<string, number>
    )[model] ?? 3;
  const walk = mode === "walk" && c.strideLength;
  if (playing) {
    frame += dt * speed * (walk ? (velocity * c.frames) / c.strideLength : 30);
    if (frame >= c.frames) {
      if (c.loop) frame %= c.frames;
      else if (mode === "sync") {
        if (frame >= 46) frame = 0;
      } else {
        frame = c.frames;
        play(false);
      }
    }
    if (walk) {
      travel += velocity * dt * speed;
      const z = (travel % 12) - 6;
      container.meshes[0].position.z = z;
      if (
        !marks.length ||
        Math.abs(marks.at(-1)!.position.z - z) >= c.strideLength / 2
      ) {
        const m = B.MeshBuilder.CreateBox(
          "track",
          { width: 0.12, height: 0.01, depth: 0.2 },
          scene,
        );
        m.position.set(frame < c.frames / 2 ? 0.16 : -0.16, 0, z);
        marks.push(m);
        if (marks.length > 16) marks.shift()!.dispose();
      }
    }
  }
  blend = Math.max(0, blend - dt);
  pose(clip, Math.min(frame, c.frames), 1 - blend / 0.12);
  if (mode === "sync") other("dive", Math.max(0, frame - 10));
  camera.alpha = Math.PI / 2 + (+el("yaw").value * Math.PI) / 180;
  camera.beta = ((90 - Number(el("pitch").value)) * Math.PI) / 180;
  camera.target.set(
    0,
    mode === "crowd" ? 0 : extent * 0.4,
    walk ? container.meshes[0].position.z : 0,
  );
  camera.orthoTop = extent;
  camera.orthoBottom = -extent;
  camera.orthoRight = (extent * canvas.width) / canvas.height;
  camera.orthoLeft = -camera.orthoRight;
  scene.render();
  el("frame").value = Math.floor(frame) + " / " + c.frames + " f";
  el("fps").value = Math.round(engine.getFps()) + " FPS";
  el("time").value = String(frame);
  el("rate").value = speed + "×";
}
async function crowd() {
  await show("undying_legionary");
  container.removeAllFromScene();
  mode = "crowd";
  select("run", false);
  extent = 18;
  for (const a of ["undying_legionary", "clanspear"]) {
    const c = await load(a);
    for (let i = 0; i < 120; i++) {
      const actor = c.instantiateModelsToScene((name) => name);
      (actor.rootNodes[0] as B.TransformNode).position.set(
        ((i % 20) - 9.5) * 1.45,
        0,
        (Math.floor(i / 20) - (a === "clanspear" ? 6 : 0)) * 1.8,
      );
      const run = actor.animationGroups.find((g) => g.name === "run")!;
      run.start(true).goToFrame(Math.random() * run.to);
      actors.push(actor);
    }
  }
}
el("asset").onchange = () => show(el("asset").value);
el("clip").onchange = () => select(el("clip").value);
el("play").onclick = () => {
  if (frame >= info().frames) frame = 0;
  play(!playing);
};
function seek(f: number) {
  play(false);
  blend = 0;
  frame = Math.min(info().frames, Math.max(0, f));
  draw(0);
}
el("step").onclick = () => seek(frame + 1);
el("back").onclick = () => seek(frame - 1);
el("time").oninput = () => seek(+el("time").value);
el("walk").onclick = async () => {
  const n = info().strideLength ? clip : "run";
  await show(assets[model].clips.run ? model : "clanspear");
  select(n);
  mode = "walk";
};
el("crowd").onclick = crowd;
el("sync").onclick = async () => {
  await show("ruehnar");
  partner = await load("griffon");
  partner.addAllToScene();
  other = bind(partner);
  container.meshes[0].position.x = -1.4;
  partner.meshes[0].position.x = 1.4;
  extent = 3;
  select("cast_e");
  mode = "sync";
};
await show("aaren");
window.onresize = () => engine.resize();
Object.assign(window, {
  lab: { assets, show, select, seek, crowd, canvas, draw },
});
engine.runRenderLoop(() => draw(Math.min(0.1, engine.getDeltaTime() / 1000)));
