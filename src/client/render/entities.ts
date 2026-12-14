// Mirrors sim entities into the Babylon scene: models, animation state, team rings, HP/shield bars,
// death animations, Ruehnar's griffon and Aaren's deployables.
import { Color3, InstancedMesh, Mesh, MeshBuilder, StandardMaterial, TransformNode, type Scene } from '@babylonjs/core';
import { BUILDINGS, CHAMPIONS, PLANES, UNITS } from '../../content';
import * as C from '../../sim/constants';
import { LANE_HALF_WIDTH } from '../../sim/map';
import type { Entity, MatchState, Player, Team } from '../../sim/types';
import { totalShield } from '../../sim/combat';
import { eventFrame, type AssetLibrary, type ModelInstance } from './assets';
import { DECALS, anchorMesh, decal, gateMesh, gateRubble, mat, nexusMesh, placeholderBuilding, placeholderUnit, towerMesh } from './placeholders';
import { toWorld, yawFor, type World } from './world';
import { BUILDING_FOOTPRINT, CHAMPION_HEIGHT, GRIFFON_COMPANION_SCALE, HOVER, HOVER_BY_MODEL, MODEL_SCALE, REPAIR_DRONE_SCALE, STRUCTURE_SIZE, modelScaleFor, unitScale } from './sizes';
import { hfUnitDef } from '../../sim/holdfast/match';

const ROLE_HEIGHT: Record<string, number> = {
  infantry: 2, skirmisher: 1.4, vanguard: 2.1, artillery: 1.6, caster: 1.8, support: 1.6, monster: 3,
};

const HIT_FLASH = new Color3(1, 0.92, 0.85);

export const TEAM_COLORS: [string, string] = ['#3fa9ff', '#ff5a4a'];

interface Visual {
  id: number;
  root: TransformNode;
  model: ModelInstance | null;
  ring: InstancedMesh | null;
  bar: { node: TransformNode; fill: InstancedMesh; kill: InstancedMesh; shield: InstancedMesh; width: number; killable: boolean } | null;
  yaw: number;
  lastAttackSeen: number;
  lastCastSeen: number;
  lastAbilitySeen: number;
  height: number;
  kind: Entity['kind'];
  griffon?: ModelInstance | null;
  hover: number;
  /** performance.now() until which the model shows a white hit flash. */
  flashUntil: number;
  flashing: boolean;
  wasAlive: boolean;
  lastHitSeen: number;
  /** lastAttackTick at the moment we started the next swing early, so its impact frame lands on the damage tick. */
  anticipated: number;
  /** Effective attack interval in ticks, as of the last attack (attack-speed buffs included). */
  attackTicks: number;
  attackAlt: boolean;
  stance: boolean;
  strikeSeen: number;
  diving: boolean;
  victory: boolean;
  /** performance.now() at which a dead champion's body is hidden (after its death clip). */
  hideAt: number;
}

interface Dying {
  root: TransformNode;
  model: ModelInstance | null;
  t: number;
  /** Seconds the death clip plays before the body sinks. */
  hold: number;
  /** No death clip: fall over instead. */
  topple: boolean;
}

/** One-shots that run to the end even if the entity is already moving. */
const UNINTERRUPTIBLE = new Set(['spawn', 'deploy', 'cast_r', 'spear_end']);
const CAST_CLIPS = ['cast_q', 'cast_w', 'cast_e', 'cast_r'];

/** Frame of a clip's contact moment: impact or release (B01 events), else 40% in. */
function impactFrame(m: ModelInstance, clip: string): number {
  const info = m.info(clip);
  const ev = info?.events;
  const e = ev?.impact ?? ev?.release;
  return e !== undefined ? eventFrame(e) : Math.round((info?.frames ?? m.duration(clip) * 30) * 0.4);
}

export class EntityView {
  private visuals = new Map<number, Visual>();
  private dying: Dying[] = [];
  /** Gadgets playing their expire clip before disposal. */
  private expiring: { dispose(): void; at: number }[] = [];
  private ringBase: Mesh[];
  private barBg: Mesh;
  private barFill: Mesh[];
  private barShield: Mesh;
  private barKill: Mesh;
  private buildingVisuals = new Map<number, { root: TransformNode; model: ModelInstance | null; spawnSeen: number; level: number; completed: boolean; lane: number; laneMarker: Mesh; pips: Mesh[] }>();
  private drones = new Map<number, ModelInstance | TransformNode>();
  private zoneVisuals = new Map<number, TransformNode>();
  private zoneModels = new Map<number, ModelInstance>();
  /** The Manifest Zone: ground disc, rim, turning sigil and drifting motes in the plane's colour. */
  private manifest: { key: string; root: TransformNode; disc: StandardMaterial; rim: StandardMaterial; sigil: TransformNode; motes: Mesh[] } | null = null;
  private anchorVisual: TransformNode | null = null;
  private anchorSpins = true;
  selectedBuilding = -1;
  /** Any entity being inspected (WC3 selection circle: green ally, red enemy). */
  selectedEntity = -1;
  /** Your champion's next hit (alive and near): enemy troops at or below it get a gold bar, the last-hit cue. */
  lastHit: { x: number; y: number; damage: number } | null = null;
  private selectRing: Mesh;
  private unitRing: Mesh[];
  /** Gold outline under the champion's retinue troops. */
  private escortRing: Mesh;

  constructor(private world: World, private assets: AssetLibrary, private localTeam: Team) {
    const scene = world.scene;
    this.ringBase = TEAM_COLORS.map((c, i) => {
      const d = MeshBuilder.CreateDisc(`ring${i}`, { radius: 0.5, tessellation: 20 }, scene);
      d.rotation.x = Math.PI / 2;
      d.bakeCurrentTransformIntoVertices();
      const m = new StandardMaterial(`ringm${i}`, scene);
      m.diffuseColor = Color3.FromHexString(c);
      m.emissiveColor = Color3.FromHexString(c).scale(0.6);
      m.alpha = 0.55;
      m.disableLighting = true;
      d.material = m;
      d.isVisible = false;
      d.isPickable = false;
      return d;
    });
    this.escortRing = MeshBuilder.CreateTorus('escortRing', { diameter: 1, thickness: 0.07, tessellation: 24 }, scene);
    const em = new StandardMaterial('escortRingM', scene);
    em.diffuseColor = Color3.FromHexString('#f2c14e');
    em.emissiveColor = Color3.FromHexString('#f2c14e').scale(0.8);
    em.disableLighting = true;
    this.escortRing.material = em;
    this.escortRing.isVisible = false;
    this.escortRing.isPickable = false;
    const plane = (name: string, color: string) => {
      const p = MeshBuilder.CreatePlane(name, { width: 1, height: 1 }, scene);
      const m = new StandardMaterial(name + 'm', scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.emissiveColor = Color3.FromHexString(color);
      m.disableLighting = true;
      m.backFaceCulling = false;
      p.material = m;
      p.isVisible = false;
      p.isPickable = false;
      return p;
    };
    this.barBg = plane('barbg', '#111111');
    this.barFill = [plane('barf0', '#43d16b'), plane('barf1', '#e64a3c')];
    this.barShield = plane('barsh', '#cfe8ff');
    this.barKill = plane('barkill', '#ffd34a');
    this.selectRing = decal(scene, 'sel', DECALS.selectionRing, '#ffe36b', 3.8);
    this.unitRing = ['#5cff6e', '#ff4a3a'].map((c, i) => {
      const r = MeshBuilder.CreateTorus('usel' + i, { diameter: 1, thickness: 0.06, tessellation: 40 }, scene);
      r.material = mat(scene, c, 1);
      r.isVisible = false;
      r.isPickable = false;
      return r;
    });
  }

  private scene(): Scene {
    return this.world.scene;
  }

  private createVisual(e: Entity, state: MatchState): Visual {
    const scene = this.scene();
    let model: ModelInstance | null = null;
    let root: TransformNode;
    let height = 2;
    const owner = e.owner >= 0 ? state.players[e.owner] : null;
    const faction = e.kind === 'structure' && e.faction !== 'neutral' ? e.faction : owner ? owner.faction : state.players[e.team].faction;

    if (e.kind === 'structure' && e.structureType === 'building') {
      // A player building's hit points: the building itself is drawn by syncBuildings; this carries its bar.
      root = new TransformNode(`bent${e.id}`, scene);
      height = 3.2;
    } else if (e.kind === 'structure') {
      // Batch C01 models (nexus_/gate_/tower_<faction>), with the procedural meshes as a fallback.
      const kind = e.structureType === 'nexus' ? 'nexus' : e.structureType === 'gate' ? 'gate' : 'tower';
      const inner = e.gateOrder === 1;
      model =
        kind === 'nexus' ? this.assets.instantiate(`nexus_${faction}`, STRUCTURE_SIZE.nexus, true)
        : kind === 'gate' ? this.assets.instantiate(`gate_${faction}`, inner ? STRUCTURE_SIZE.gateInner : STRUCTURE_SIZE.gateOuter, true)
        : this.assets.instantiate(`tower_${faction}`, STRUCTURE_SIZE.tower);
      height = kind === 'nexus' ? 9.4 : kind === 'gate' ? (inner ? 5 : 4.7) : STRUCTURE_SIZE.tower;
      if (model) {
        root = model.root;
        model.play('idle', true);
      } else if (kind === 'nexus') {
        root = nexusMesh(scene, faction);
        height = 10;
      } else if (kind === 'gate') {
        root = gateMesh(scene, faction, inner, LANE_HALF_WIDTH);
        height = 3.5;
      } else {
        root = towerMesh(scene, faction);
        height = 5.2;
      }
      root.getChildMeshes().forEach((m) => this.world.addShadow(m));
    } else {
      const hf = e.kind === 'unit' && !UNITS[e.defId] ? hfUnitDef(e.defId) : undefined;
      const unitDef = e.kind === 'unit' ? UNITS[e.defId] ?? hf : null;
      const modelName = e.kind === 'champion' ? CHAMPIONS[e.champ!.defId].model : unitDef?.model;
      height = 2;
      if (modelName && this.assets.has(modelName)) {
        if (e.kind === 'champion') {
          model = this.assets.instantiate(modelName, CHAMPION_HEIGHT);
          height = CHAMPION_HEIGHT;
        } else {
          const sc = hf ? modelScaleFor(modelName, hf.modelScale) : unitScale(e.defId);
          model = this.assets.instantiateScaled(modelName, sc, hf && 'tint' in hf ? hf.tint : undefined);
          height = this.assets.models.get(modelName)!.height * sc;
        }
      }
      if (model) {
        root = model.root;
        if (!model.play('spawn') && !model.play('deploy')) model.play('idle');
      } else {
        root = placeholderUnit(scene, e.defId, faction);
        height = (ROLE_HEIGHT[e.role] ?? 1.5) * MODEL_SCALE;
        root.scaling.setAll(height / 1.6);
      }
      root.getChildMeshes().forEach((m) => this.world.addShadow(m));
    }

    let ring: InstancedMesh | null = null;
    if (e.kind !== 'structure' || (e.structureType !== 'gate' && e.structureType !== 'building')) {
      ring = this.ringBase[e.team].createInstance(`r${e.id}`);
      const d = e.kind === 'structure' ? e.radius * 2.3 : Math.max(1.1, e.radius * 2.6);
      ring.scaling.set(d, 1, d);
      ring.position.y = 0.05;
      ring.isPickable = false;
      if (e.escort !== undefined) {
        const g = this.escortRing.createInstance(`er${e.id}`);
        g.parent = ring; // follows, hides and disposes with the team ring (ring is scaled by d already)
        g.scaling.set(1.08, 1 / d, 1.08);
        g.isPickable = false;
      }
    }

    const barWidth = e.kind === 'structure' ? (e.structureType === 'nexus' ? 6 : e.structureType === 'building' ? 2.6 : 3.4) : e.kind === 'champion' ? 2.2 : Math.max(1, e.radius * 2.2);
    const node = new TransformNode(`bar${e.id}`, scene);
    node.billboardMode = TransformNode.BILLBOARDMODE_ALL;
    const bg = this.barBg.createInstance(`bb${e.id}`);
    bg.parent = node;
    bg.scaling.set(barWidth + 0.12, e.kind === 'champion' ? 0.32 : 0.22, 1);
    bg.position.z = 0.01;
    // Instances, not clones: every bar in the scene draws in a handful of batched calls.
    const fill = this.barFill[e.team === this.localTeam ? 0 : 1].createInstance(`bf${e.id}`);
    fill.parent = node;
    fill.scaling.set(barWidth, e.kind === 'champion' ? 0.22 : 0.14, 1);
    const kill = this.barKill.createInstance(`bk${e.id}`);
    kill.parent = node;
    kill.scaling.copyFrom(fill.scaling);
    kill.setEnabled(false);
    const shield = this.barShield.createInstance(`bs${e.id}`);
    shield.setEnabled(false);
    shield.parent = node;
    shield.scaling.set(barWidth, 0.08, 1);
    shield.position.y = e.kind === 'champion' ? 0.22 : 0.15;
    node.setEnabled(false);

    const v: Visual = {
      id: e.id, root, model, ring, bar: { node, fill, kill, shield, width: barWidth, killable: false }, yaw: yawFor(e.facing),
      lastAttackSeen: e.lastAttackTick, lastCastSeen: -1, lastAbilitySeen: e.abilityReadyAt, height, kind: e.kind, wasAlive: true,
      hover: e.kind === 'unit' ? HOVER[e.defId] ?? HOVER_BY_MODEL[hfUnitDef(e.defId)?.model ?? ''] ?? 0 : 0,
      flashUntil: 0,
      flashing: false,
      lastHitSeen: e.lastHitTick, anticipated: -1, attackTicks: e.attackInterval, attackAlt: false, stance: false,
      strikeSeen: e.champ?.griffon.strikeReadyAt ?? 0, diving: false, victory: false, hideAt: 0,
    };
    if (e.kind === 'champion' && e.champ!.defId === 'ruehnar') {
      v.griffon = this.assets.instantiateScaled('griffon', GRIFFON_COMPANION_SCALE);
      if (!v.griffon?.play('spawn')) v.griffon?.play('fly');
      v.griffon?.root.getChildMeshes().forEach((m) => this.world.addShadow(m));
    }
    if (e.kind === 'structure' && model) {
      root.rotation.y = e.team === 0 ? Math.PI / 2 : -Math.PI / 2; // face the enemy; gates then span the lane
    } else if (e.kind === 'structure' && e.structureType === 'gate') {
      root.rotation.y = 0; // the wall spans the lane (world z)
    } else {
      root.rotation.y = v.yaw;
    }
    return v;
  }

  sync(state: MatchState, alpha: number, dt: number, hoverId: number): void {
    const seen = new Set<number>();
    for (const e of state.entities) {
      let v = this.visuals.get(e.id);
      if (!e.alive) {
        if (v && e.kind === 'champion') {
          if (v.wasAlive) this.hideChampion(v);
          else if (v.hideAt && performance.now() >= v.hideAt) {
            v.hideAt = 0;
            v.root.setEnabled(false);
            v.griffon?.root.setEnabled(false);
          }
          seen.add(e.id);
          continue;
        }
        if (v && e.kind === 'structure') {
          if (v.wasAlive) this.destroyStructure(v, e);
          seen.add(e.id);
          continue;
        }
        continue;
      }
      if (!v) {
        v = this.createVisual(e, state);
        this.visuals.set(e.id, v);
      }
      if (!v.wasAlive && e.kind === 'champion') {
        v.root.setEnabled(true);
        v.ring?.setEnabled(true);
        v.griffon?.root.setEnabled(true);
        v.wasAlive = true;
        v.hideAt = 0;
        v.stance = false;
        v.lastCastSeen = e.champ!.lastCastTick;
        if (v.model && !v.model.play('spawn')) v.model.play('idle');
        if (v.griffon && !v.griffon.play('spawn')) v.griffon.play('fly');
      }
      seen.add(e.id);
      this.updateVisual(v, e, state, alpha, dt, hoverId);
    }
    for (const [id, v] of this.visuals) {
      if (!seen.has(id)) {
        this.startDying(v);
        this.visuals.delete(id);
      }
    }
    this.dying = this.dying.filter((d) => {
      d.t += dt;
      let k: number;
      if (d.topple) {
        // No death clip: the body topples back (ease-out, with a small bounce), lies a moment, then sinks.
        const fall = Math.min(1, d.t / 0.32);
        const ease = 1 - Math.pow(1 - fall, 3);
        d.root.rotation.x = -(Math.PI / 2.3) * ease + (fall >= 1 ? Math.sin(Math.min(1, (d.t - 0.32) / 0.15) * Math.PI) * 0.06 : 0);
        k = Math.min(1, Math.max(0, (d.t - 0.75) / 0.7));
        d.root.position.y = (d.root.metadata?.baseY ?? 0) * (1 - ease) - k * 1.2;
      } else {
        if (d.t < d.hold) return true; // the death clip plays out, then the body sinks
        k = Math.min(1, (d.t - d.hold) / 0.8);
        d.root.position.y = (d.root.metadata?.baseY ?? 0) - k * 0.9;
        d.root.scaling.setAll(Math.max(0.01, (1 - k * 0.6)) * (d.root.metadata?.baseScale ?? 1));
      }
      if (k >= 1) {
        if (d.model) d.model.dispose();
        else d.root.dispose(false, false);
        return false;
      }
      return true;
    });
    const now = performance.now();
    this.expiring = this.expiring.filter((x) => {
      if (now < x.at) return true;
      x.dispose();
      return false;
    });
    this.syncBuildings(state);
    this.syncDrones(state, alpha);
    this.syncZones(state);
    this.syncAnchor(state);
    this.syncManifest(state);
  }

  private updateVisual(v: Visual, e: Entity, state: MatchState, alpha: number, dt: number, hoverId: number): void {
    const x = e.px + (e.x - e.px) * alpha;
    const y = e.py + (e.y - e.py) * alpha;
    const pos = toWorld(x, y);
    v.root.position.x = pos.x;
    v.root.position.z = pos.z;
    if (v.hover) v.root.position.y = v.hover + Math.sin(performance.now() / 420 + e.id * 1.7) * 0.12;
    const flash = v.flashUntil > performance.now();
    if (flash !== v.flashing && v.model) {
      v.flashing = flash;
      for (const mm of v.model.flashMeshes) {
        mm.renderOverlay = flash;
        mm.overlayColor = HIT_FLASH;
        mm.overlayAlpha = 0.55;
      }
    }
    if (v.ring) {
      v.ring.position.x = pos.x;
      v.ring.position.z = pos.z;
    }
    if (e.kind !== 'structure') {
      const targetYaw = yawFor(e.facing);
      let d = targetYaw - v.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      v.yaw += d * Math.min(1, dt * 12);
      v.root.rotation.y = v.yaw;
      // Spawn invulnerability shimmer
      if (e.kind === 'champion') {
        const vis = e.champ!.invulnerableUntil > state.tick ? 0.55 : 1;
        for (const m of v.root.getChildMeshes()) m.visibility = vis;
      }
      // Ground speed this tick, in world units per second (1 sim unit = 1 world unit), for stride matching.
      const ground = Math.hypot(e.x - e.px, e.y - e.py) * C.TICK_RATE;
      this.animate(v, e, state, ground > 0.05 ? ground : e.speed);
    }
    if (v.griffon && e.champ) {
      const g = e.champ.griffon;
      const gx = g.px + (g.x - g.px) * alpha;
      const gy = g.py + (g.y - g.py) * alpha;
      const diving = g.diveUntil > state.tick;
      const gp = toWorld(gx, gy, diving ? 0.8 : 1.6 + Math.sin(performance.now() / 300) * 0.15);
      const dir = Math.atan2(gy - g.py, gx - g.px);
      v.griffon.root.position.copyFrom(gp);
      if (Math.hypot(g.x - g.px, g.y - g.py) > 0.01) v.griffon.root.rotation.y = yawFor(dir);
      const gm = v.griffon;
      if (diving && !v.diving) {
        // One dive per command, timed so its impact frame lands when the sim resolves the dive.
        const left = (g.diveUntil - state.tick) / C.TICK_RATE;
        const hit = impactFrame(gm, 'dive') / 30;
        gm.play('dive', false, Math.max(0.6, Math.min(2, hit / Math.max(0.05, left))));
      } else if (g.strikeReadyAt !== v.strikeSeen && g.strikeReadyAt > state.tick && !diving) {
        gm.play('strike', false, 1.2); // passive companion strike (its timer just reset)
      } else if (!gm.busy()) gm.play('fly');
      v.diving = diving;
      v.strikeSeen = g.strikeReadyAt;
    }
    // Bars: always for champions/structures, on damage or hover for troops.
    const bar = v.bar!;
    const shield = totalShield(e);
    const quiet = e.kind === 'unit' || e.structureType === 'building'; // bars on damage or hover only
    const showBar = !quiet || e.hp < e.maxHp || shield > 0 || e.id === hoverId;
    bar.node.setEnabled(showBar);
    if (showBar) {
      bar.node.position.set(pos.x, v.height + v.hover + 0.6, pos.z);
      const r = Math.max(0, Math.min(1, e.hp / e.maxHp));
      bar.fill.scaling.x = bar.kill.scaling.x = Math.max(0.001, bar.width * r);
      const lh = this.lastHit;
      const killable = !!lh && e.kind === 'unit' && e.team !== this.localTeam && e.hp + shield <= lh.damage && Math.hypot(e.x - lh.x, e.y - lh.y) < 12;
      if (killable !== bar.killable) {
        bar.killable = killable;
        bar.kill.setEnabled(killable);
        bar.fill.setEnabled(!killable);
      }
      bar.fill.position.x = bar.kill.position.x = -(bar.width * (1 - r)) / 2;
      if (shield > 0) {
        const sr = Math.min(1, shield / e.maxHp);
        bar.shield.setEnabled(true);
        bar.shield.scaling.x = Math.max(0.001, bar.width * sr);
        bar.shield.position.x = -(bar.width * (1 - sr)) / 2;
      } else bar.shield.setEnabled(false);
    }
  }

  /**
   * Chooses the clip for a troop or champion each frame, following the B01 runtime contract
   * (docs/ANIMATION_DESIGN.md section 5): one-shots for casts, abilities, attacks and hits, then the
   * stance-resolved idle or a locomotion loop played at the speed that matches its stride.
   */
  private animate(v: Visual, e: Entity, state: MatchState, groundSpeed: number): void {
    const m = v.model;
    if (!m) {
      // Placeholder bob
      v.root.position.y = e.moving ? Math.abs(Math.sin(performance.now() / 120 + e.id)) * 0.12 : 0;
      return;
    }
    const tick = state.tick;
    const ch = e.champ;
    // Ruehnar's spear stance swaps in the spear_ set; cast_r enters it, spear_end leaves it.
    const stance = !!ch && ch.spearUntil > tick;
    const alias = (n: string) => (stance && m.has('spear_' + n) ? 'spear_' + n : n);
    if (stance !== v.stance) {
      v.stance = stance;
      if (!stance && m.play('spear_end')) return;
    }
    if (state.result) {
      if (ch && !v.victory && state.result.winner === e.team) {
        v.victory = true;
        if (m.play('victory')) return;
      }
      if (!m.busy()) m.play(alias('idle'));
      return;
    }
    if (e.statuses.some((s) => s.stun && s.until > tick) && m.play('stun')) return;

    if (ch && ch.lastCastTick !== v.lastCastSeen && tick - ch.lastCastTick < 4) {
      v.lastCastSeen = ch.lastCastTick;
      const slot = CAST_CLIPS[ch.lastCastSlot];
      const clip = slot === 'cast_q' && stance && m.has('spear_q') ? 'spear_q' : slot && m.has(slot) ? slot : m.has('cast') ? 'cast' : 'attack';
      m.play(clip, false, 1.15);
      return;
    }
    const ability = e.kind === 'unit' ? (UNITS[e.defId] ?? hfUnitDef(e.defId))?.ability : undefined;
    if (e.abilityReadyAt !== v.lastAbilitySeen) {
      // A roar or self-shield resets the timer by its full cooldown; a miss only re-checks half a second later.
      v.lastAbilitySeen = e.abilityReadyAt;
      const clip = ability?.kind === 'roar' ? 'roar' : ability?.kind === 'self_shield' ? 'shield' : '';
      if (clip && e.abilityReadyAt - tick > 40 && m.play(clip, false, 1.2)) return;
    }

    // Attacks. The swing is started early when the next attack is due, so its impact/release frame meets the
    // tick that deals the damage; an attack we did not see coming starts just before its contact frame.
    const attackClip = (count: number, consume: boolean) => {
      if (stance && m.has('spear_attack')) {
        const b = m.has('spear_attack_b') && (consume ? (v.attackAlt = !v.attackAlt) : !v.attackAlt);
        return b ? 'spear_attack_b' : 'spear_attack';
      }
      if (ability?.kind === 'cleave_every' && count % ability.nth === 0 && m.has('cleave')) return 'cleave';
      return m.has('attack') ? 'attack' : m.has('cast') ? 'cast' : '';
    };
    const swingSpeed = (clip: string) => Math.max(1, m.duration(clip) / Math.max(0.2, (v.attackTicks / C.TICK_RATE) * 0.95));
    const target = e.targetId >= 0 ? state.entityById.get(e.targetId) : undefined;
    if (!e.moving && target?.alive && e.attackCd > 0 && v.anticipated !== e.lastAttackTick && !m.busy()) {
      const clip = attackClip(e.attackCount + 1, false);
      if (clip) {
        const speed = swingSpeed(clip);
        const lead = e.attackCd / C.TICK_RATE; // seconds until the next attack
        const hit = impactFrame(m, clip);
        if (lead <= hit / 30 / speed) {
          v.anticipated = e.lastAttackTick;
          attackClip(e.attackCount + 1, true);
          m.play(clip, false, speed, Math.max(0, hit - lead * 30 * speed));
          return;
        }
      }
    }
    if (e.lastAttackTick !== v.lastAttackSeen) {
      const started = v.anticipated === v.lastAttackSeen;
      v.lastAttackSeen = e.lastAttackTick;
      v.attackTicks = Math.max(1, e.attackCd || e.attackInterval);
      if (!started) {
        const clip = attackClip(e.attackCount, true);
        if (clip && m.play(clip, false, swingSpeed(clip), Math.max(0, impactFrame(m, clip) - 2))) return;
      }
    }
    if (ch && e.lastHitTick !== v.lastHitSeen) {
      v.lastHitSeen = e.lastHitTick;
      if (!e.moving && !m.busy() && m.play('hit')) return;
    }

    if (m.busy() && (!e.moving || UNINTERRUPTIBLE.has(m.current))) return;
    if (ch && ch.anchorChannelStart >= 0 && !e.moving && m.play('channel')) return;
    if (!e.moving) {
      m.play(alias('idle'));
      return;
    }
    let clip = alias('run');
    if (e.momentum && m.has('sprint')) clip = 'sprint'; // Talenta Pack Momentum
    if (ability?.kind === 'charge_slow' && target?.alive && e.chargeTargetId !== target.id && m.has('charge')) clip = 'charge';
    if (!m.has(clip)) clip = m.has('fly') && !m.has('run') ? 'fly' : 'run';
    // speedRatio = ground speed / (stride * worldScale / clip length): feet stay planted.
    const info = m.info(clip);
    const speed = info?.strideLength ? (groundSpeed * (info.frames / 30)) / (info.strideLength * m.scale) : 1.2;
    m.play(clip, true, Math.max(0.6, Math.min(1.8, speed)));
  }

  private hideChampion(v: Visual): void {
    v.wasAlive = false;
    v.ring?.setEnabled(false);
    v.bar?.node.setEnabled(false);
    v.griffon?.play('despawn');
    if (v.model?.play('death')) {
      v.hideAt = performance.now() + (v.model.duration('death') + 0.6) * 1000; // fall, then lie a moment
    } else {
      v.root.setEnabled(false);
      v.griffon?.root.setEnabled(false);
    }
  }

  private destroyStructure(v: Visual, e: Entity): void {
    v.wasAlive = false;
    v.bar?.node.setEnabled(false);
    v.ring?.dispose();
    v.ring = null;
    if (e.structureType === 'building') {
      v.root.dispose(false, false);
    } else if (e.structureType === 'gate') {
      v.root.dispose(false, false);
      const r = gateRubble(this.scene(), LANE_HALF_WIDTH);
      r.position = toWorld(e.x, e.y);
      v.root = r;
    } else {
      v.root.metadata = { baseScale: 1 };
      this.dying.push({ root: v.root, model: null, t: 0, hold: 0, topple: false });
    }
  }

  /** White hit flash on an entity's model. */
  flash(id: number): void {
    const v = this.visuals.get(id);
    if (v && v.kind !== 'structure') v.flashUntil = performance.now() + 90;
  }

  private startDying(v: Visual): void {
    v.ring?.dispose();
    v.bar?.node.dispose(false, false);
    v.griffon?.dispose();
    v.root.metadata = { baseScale: v.root.scaling.x, baseY: v.root.position.y };
    let hold = 0;
    let topple = false;
    const m = v.model;
    if (m) {
      for (const mm of m.flashMeshes) mm.renderOverlay = false;
      // Death (or a gadget's expire) plays once and holds its last frame; troops without one topple over.
      const clip = m.has('death') ? 'death' : m.has('expire') ? 'expire' : '';
      if (clip && m.play(clip, false)) hold = m.duration(clip) + 0.25;
      else {
        for (const g of m.anims.values()) g.pause();
        topple = true;
      }
    }
    this.dying.push({ root: v.root, model: v.model, t: 0, hold, topple });
  }

  // ── Player buildings ──────────────────────────────────────────────────────

  private syncBuildings(state: MatchState): void {
    const live = new Set<number>();
    for (const p of state.players) {
      for (const b of p.buildings) {
        if (b.queued && p.team !== this.localTeam) continue; // the enemy's plans stay hidden
        live.add(b.id);
        let bv = this.buildingVisuals.get(b.id);
        if (!bv) {
          bv = this.createBuilding(p, b.id, b.defId, b.cellX, b.cellY, b.lastSpawnTick);
          this.buildingVisuals.set(b.id, bv);
        }
        if (bv.model && bv.completed) {
          // Each reinforcement pulse plays the structure's produce clip, then it returns to its ambient loop.
          if (b.lastSpawnTick !== bv.spawnSeen) {
            bv.spawnSeen = b.lastSpawnTick;
            bv.model.play('produce');
          } else if (!bv.model.busy()) bv.model.play('idle');
        }
        if (b.queued) {
          // Waiting for gold: a faint full-size ghost on its plot.
          bv.root.scaling.y = 1;
          bv.root.getChildMeshes().forEach((m) => (m.visibility = 0.22));
        } else if (!b.completed) {
          const k = Math.max(0.05, Math.min(1, (state.tick - b.startTick) / Math.max(1, b.doneTick - b.startTick)));
          bv.root.scaling.y = k;
          bv.root.getChildMeshes().forEach((m) => (m.visibility = 0.55));
        } else if (!bv.completed) {
          bv.completed = true;
          bv.root.scaling.y = 1;
          bv.root.getChildMeshes().forEach((m) => (m.visibility = 1));
        }
        if (bv.level !== b.level) {
          bv.level = b.level;
          bv.pips.forEach((pip, i) => (pip.isVisible = i < b.level));
        }
        if (bv.lane !== b.lane) {
          bv.lane = b.lane;
          bv.laneMarker.rotation.y = b.lane === 0 ? 0 : Math.PI;
        }
        bv.laneMarker.setEnabled(p.team === this.localTeam && BUILDINGS[b.defId].kind === 'production');
        bv.laneMarker.material = mat(this.scene(), b.paused ? '#777777' : '#ffe36b', 0.8);
      }
    }
    for (const [id, bv] of this.buildingVisuals) {
      if (!live.has(id)) {
        bv.root.dispose(false, false);
        this.buildingVisuals.delete(id);
      }
    }
    // Selection ring
    const sel = this.buildingVisuals.get(this.selectedBuilding);
    this.selectRing.isVisible = !!sel;
    if (sel) {
      this.selectRing.position.copyFrom(sel.root.position);
      this.selectRing.position.y = 0.1;
    }
    const ent = this.selectedEntity >= 0 ? state.entityById.get(this.selectedEntity) : undefined;
    const vis = ent?.alive ? this.visuals.get(ent.id) : undefined;
    this.unitRing.forEach((r, i) => {
      r.isVisible = !!vis && (ent!.team === this.localTeam ? 0 : 1) === i;
      if (r.isVisible) {
        const d = Math.max(1, ent!.radius * 2.6);
        r.scaling.set(d, 1, d);
        r.position.set(vis!.root.position.x, 0.08, vis!.root.position.z);
      }
    });
  }

  private createBuilding(p: Player, id: number, defId: string, cx: number, cy: number, spawnSeen: number) {
    const scene = this.scene();
    const def = BUILDINGS[defId];
    const footprint = def.size * BUILDING_FOOTPRINT;
    const inst = def.model ? this.assets.instantiate(def.model, footprint, true) : null;
    const root = new TransformNode(`bld${id}`, scene);
    const visual = inst ? inst.root : placeholderBuilding(scene, defId, p.faction);
    visual.parent = root;
    if (!inst) visual.scaling.setAll(footprint / 2.8);
    inst?.play('idle', true);
    // Face the enemy.
    visual.rotation.y = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
    root.getChildMeshes().forEach((m) => this.world.addShadow(m));
    const o = { x: 0, y: 0 };
    void o;
    const center = toWorld(0, 0);
    void center;
    const pos = cellWorld(p.team, cx, cy, def.size);
    root.position.copyFrom(pos);
    const laneMarker = MeshBuilder.CreateCylinder(`lm${id}`, { diameterTop: 0, diameterBottom: 0.6, height: 0.8, tessellation: 3 }, scene);
    laneMarker.rotation.x = Math.PI / 2;
    laneMarker.bakeCurrentTransformIntoVertices();
    laneMarker.parent = root;
    laneMarker.position.set(0, 0.25, 0);
    const markerHolder = new TransformNode(`lmh${id}`, scene);
    markerHolder.parent = root;
    laneMarker.parent = markerHolder;
    laneMarker.position.set(0, 0.3, 1.25);
    const pips: Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const pip = MeshBuilder.CreateSphere(`pip${id}_${i}`, { diameter: 0.32 }, scene);
      pip.parent = root;
      pip.position.set(-0.4 + i * 0.8, 2.6, 0);
      pip.material = mat(scene, '#ffd24a', 0.9);
      pip.isVisible = false;
      pips.push(pip);
    }
    return { root, model: inst, spawnSeen, level: 0, completed: false, lane: -1, laneMarker: markerHolder as unknown as Mesh, pips };
  }

  // ── Deployables and zones ────────────────────────────────────────────────

  private syncDrones(state: MatchState, alpha: number): void {
    const live = new Set<number>();
    for (const e of state.entities) {
      if (!e.alive || !e.statuses.some((s) => s.key === 'repair_drone')) continue;
      live.add(e.id);
      let d = this.drones.get(e.id);
      if (!d) {
        d = this.assets.instantiateScaled('repair_drone', REPAIR_DRONE_SCALE) ?? MeshBuilder.CreateSphere('drone', { diameter: 0.5 }, this.scene());
        if ('play' in d && !d.play('spawn')) d.play('repair');
        this.drones.set(e.id, d);
      }
      if ('play' in d && !d.busy()) d.play('repair');
      const node = 'root' in d ? d.root : d;
      const x = e.px + (e.x - e.px) * alpha;
      const y = e.py + (e.y - e.py) * alpha;
      node.position.copyFrom(toWorld(x + Math.cos(performance.now() / 250) * 0.6, y + Math.sin(performance.now() / 250) * 0.6, 2.6));
    }
    for (const [id, d] of this.drones) {
      if (!live.has(id)) {
        if ('anims' in d) {
          if (d.play('expire')) this.expiring.push({ dispose: () => d.dispose(), at: performance.now() + d.duration('expire') * 1000 });
          else d.dispose();
        } else (d as TransformNode).dispose(false, false);
        this.drones.delete(id);
      }
    }
  }

  private syncZones(state: MatchState): void {
    const live = new Set<number>();
    const scene = this.scene();
    for (const z of state.zones) {
      live.add(z.id);
      let node = this.zoneVisuals.get(z.id);
      if (!node) {
        node = new TransformNode(`zone${z.id}`, scene);
        const color = z.kind === 'shield_projector' ? '#9fe1ff' : z.kind === 'tapestry_array' ? '#ffd27a' : '#ff6a3a';
        const disc = MeshBuilder.CreateDisc(`zd${z.id}`, { radius: z.radius, tessellation: 48 }, scene);
        disc.rotation.x = Math.PI / 2;
        disc.position.y = 0.06;
        disc.material = mat(scene, color, 0.8, 0.18);
        disc.parent = node;
        const ring = MeshBuilder.CreateTorus(`zr${z.id}`, { diameter: z.radius * 2, thickness: 0.12, tessellation: 48 }, scene);
        ring.position.y = 0.08;
        ring.material = mat(scene, color, 1);
        ring.parent = node;
        if (z.kind === 'shield_projector') {
          const m = this.assets.instantiate('shield_projector', STRUCTURE_SIZE.shieldProjector);
          if (m) {
            m.root.parent = node;
            if (!m.play('deploy')) m.play('idle');
            this.zoneModels.set(z.id, m);
          }
        }
        node.position = toWorld(z.x, z.y);
        this.zoneVisuals.set(z.id, node);
      }
      const pulse = 1 + Math.sin(performance.now() / 200) * 0.03;
      node.scaling.set(pulse, 1, pulse);
      const zm = this.zoneModels.get(z.id);
      if (zm && !zm.busy()) zm.play('idle');
    }
    for (const [id, n] of this.zoneVisuals) {
      if (!live.has(id)) {
        const zm = this.zoneModels.get(id);
        this.zoneModels.delete(id);
        if (zm && zm.has('expire')) {
          // The projector sinks (its expire clip) after the zone disc is gone.
          zm.root.parent = null;
          zm.root.position.copyFrom(n.position);
          zm.play('expire');
          this.expiring.push({ dispose: () => zm.dispose(), at: performance.now() + zm.duration('expire') * 1000 });
        }
        n.dispose(false, false);
        this.zoneVisuals.delete(id);
      }
    }
  }

  private syncManifest(state: MatchState): void {
    const z = state.manifest;
    const key = z ? `${z.plane}@${z.openTick}` : '';
    if (this.manifest && this.manifest.key !== key) {
      this.manifest.root.dispose(false, true);
      this.manifest = null;
    }
    if (!z) return;
    const scene = this.scene();
    if (!this.manifest) {
      const color = Color3.FromHexString(PLANES[z.plane].color);
      const root = new TransformNode('manifest', scene);
      root.position = toWorld(z.x, z.y);
      const discM = new StandardMaterial('mzDisc', scene);
      discM.diffuseColor = color;
      discM.emissiveColor = color.scale(0.7);
      discM.specularColor = Color3.Black();
      discM.backFaceCulling = false;
      discM.alpha = 0;
      const rimM = new StandardMaterial('mzRim', scene);
      rimM.diffuseColor = color;
      rimM.emissiveColor = color;
      rimM.disableLighting = true;
      const R = C.ZONE_RADIUS;
      const disc = MeshBuilder.CreateDisc('mzD', { radius: R, tessellation: 64 }, scene);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.32; // above the rotunda floor and road decals
      disc.material = discM;
      discM.disableDepthWrite = true;
      const rim = MeshBuilder.CreateTorus('mzR', { diameter: R * 2, thickness: 0.22, tessellation: 64 }, scene);
      rim.position.y = 0.34;
      rim.material = rimM;
      // sigil: an inner ring and eight spokes, turning slowly
      const sigil = new TransformNode('mzS', scene);
      sigil.parent = root;
      const inner = MeshBuilder.CreateTorus('mzI', { diameter: R * 1.1, thickness: 0.1, tessellation: 48 }, scene);
      inner.position.y = 0.33;
      inner.material = rimM;
      inner.parent = sigil;
      for (let k = 0; k < 8; k++) {
        const spoke = MeshBuilder.CreateBox('mzK', { width: 0.12, height: 0.03, depth: R * 0.32 }, scene);
        const a = (k / 8) * Math.PI * 2;
        spoke.position.set(Math.sin(a) * R * 0.72, 0.33, Math.cos(a) * R * 0.72);
        spoke.rotation.y = a;
        spoke.material = rimM;
        spoke.parent = sigil;
      }
      const motes: Mesh[] = [];
      for (let k = 0; k < 18; k++) {
        const m = MeshBuilder.CreateSphere('mzM', { diameter: 0.28, segments: 4 }, scene);
        m.material = rimM;
        m.parent = root;
        motes.push(m);
      }
      for (const m of [disc, rim, inner, ...motes]) m.isPickable = false;
      disc.parent = root;
      rim.parent = root;
      this.manifest = { key, root, disc: discM, rim: rimM, sigil, motes };
    }
    const v = this.manifest;
    const now = performance.now() / 1000;
    const open = state.tick >= z.openTick;
    const surge = state.tick >= z.surgeTick;
    // warning: a flickering outline only; open: tinted ground; surge: bigger and pulsing
    v.disc.alpha = open ? (surge ? 0.3 + 0.08 * Math.sin(now * 6) : 0.22) : 0;
    v.rim.alpha = open ? 1 : 0.45 + 0.35 * Math.sin(now * 5);
    const fadeOut = Math.max(0, Math.min(1, (z.closeTick - state.tick) / C.sec(3)));
    v.disc.alpha *= fadeOut;
    const s = surge ? C.ZONE_SURGE_RADIUS * (1 + 0.025 * Math.sin(now * 6)) : 1;
    v.root.scaling.set(s, 1, s);
    v.sigil.rotation.y = now * 0.25;
    v.sigil.setEnabled(open);
    v.motes.forEach((m, k) => {
      m.setEnabled(open);
      const a = k * 2.4 + now * 0.3;
      const r = C.ZONE_RADIUS * (0.15 + 0.8 * ((k * 0.37) % 1));
      const h = ((now * 0.6 + k * 0.23) % 1);
      m.position.set(Math.cos(a) * r, 0.3 + h * 3, Math.sin(a) * r);
      m.scaling.setAll(1 - h);
    });
  }

  private syncAnchor(state: MatchState): void {
    const a = state.anchors.find((x) => x.active);
    if (!a) {
      this.anchorVisual?.setEnabled(false);
      return;
    }
    if (!this.anchorVisual) {
      const model = this.assets.instantiate('manifest_anchor', STRUCTURE_SIZE.anchor, true);
      if (model) {
        const holder = new TransformNode('anchor', this.scene());
        model.root.parent = holder;
        model.play('idle', true);
        model.root.getChildMeshes().forEach((m) => this.world.addShadow(m));
        const ring = MeshBuilder.CreateTorus('ar', { diameter: 6, thickness: 0.15, tessellation: 48 }, this.scene());
        ring.position.y = 0.08;
        ring.material = mat(this.scene(), '#d8a3ff', 0.9);
        ring.parent = holder;
        ring.isPickable = false;
        this.anchorVisual = holder;
        this.anchorSpins = false;
      } else this.anchorVisual = anchorMesh(this.scene());
    }
    this.anchorVisual.setEnabled(true);
    this.anchorVisual.position = toWorld(a.x, a.y);
    if (this.anchorSpins) this.anchorVisual.rotation.y = performance.now() / 900;
    const channel = a.channelTeam >= 0 ? (state.tick - a.channelStart) / 80 : 0;
    this.anchorVisual.scaling.setAll(1 + channel * 0.25);
  }

  /** World-space position of a live entity's visual (for FX anchoring). */
  positionOf(id: number): { x: number; z: number; h: number } | null {
    const v = this.visuals.get(id);
    if (!v) return null;
    return { x: v.root.position.x, z: v.root.position.z, h: v.height };
  }

  dispose(): void {
    for (const v of this.visuals.values()) {
      v.model?.dispose();
      v.root.dispose(false, false);
      v.ring?.dispose();
      v.bar?.node.dispose(false, false);
      v.griffon?.dispose();
    }
    this.visuals.clear();
  }
}

export function cellWorld(team: Team, cx: number, cy: number, size: number) {
  const o = gridOrigin(team);
  return toWorld(o.x + (cx + size / 2) * 1.5, o.y + (cy + size / 2) * 1.5, 0);
}

import { GRID_ORIGIN } from '../../sim/map';
function gridOrigin(team: Team) {
  return GRID_ORIGIN[team];
}
