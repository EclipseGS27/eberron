// Mirrors sim entities into the Babylon scene: models, animation state, team rings, HP/shield bars,
// death animations, Ruehnar's griffon and Aaren's deployables.
import { Color3, InstancedMesh, Mesh, MeshBuilder, StandardMaterial, TransformNode, type Scene } from '@babylonjs/core';
import { BUILDINGS, CHAMPIONS, PLANES, UNITS } from '../../content';
import * as C from '../../sim/constants';
import { LANE_HALF_WIDTH } from '../../sim/map';
import type { Entity, MatchState, Player, Team } from '../../sim/types';
import { totalShield } from '../../sim/combat';
import type { AssetLibrary, ModelInstance } from './assets';
import { DECALS, anchorMesh, decal, gateMesh, gateRubble, mat, nexusMesh, placeholderBuilding, placeholderUnit, towerMesh } from './placeholders';
import { toWorld, yawFor, type World } from './world';
import { BUILDING_FOOTPRINT, CHAMPION_HEIGHT, GRIFFON_COMPANION_SCALE, HOVER, MODEL_SCALE, REPAIR_DRONE_SCALE, STRUCTURE_SIZE, unitScale } from './sizes';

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
  bar: { node: TransformNode; fill: Mesh; shield: Mesh; width: number } | null;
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
}

interface Dying {
  root: TransformNode;
  model: ModelInstance | null;
  t: number;
}

export class EntityView {
  private visuals = new Map<number, Visual>();
  private dying: Dying[] = [];
  private ringBase: Mesh[];
  private barBg: Mesh;
  private barFill: Mesh[];
  private barShield: Mesh;
  private buildingVisuals = new Map<number, { root: TransformNode; level: number; completed: boolean; lane: number; laneMarker: Mesh; pips: Mesh[] }>();
  private drones = new Map<number, ModelInstance | TransformNode>();
  private zoneVisuals = new Map<number, TransformNode>();
  /** The Manifest Zone: ground disc, rim, turning sigil and drifting motes in the plane's colour. */
  private manifest: { key: string; root: TransformNode; disc: StandardMaterial; rim: StandardMaterial; sigil: TransformNode; motes: Mesh[] } | null = null;
  private anchorVisual: TransformNode | null = null;
  private anchorSpins = true;
  selectedBuilding = -1;
  /** Any entity being inspected (WC3 selection circle: green ally, red enemy). */
  selectedEntity = -1;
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
    const faction = owner ? owner.faction : state.players[e.team].faction;

    if (e.kind === 'structure') {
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
      const unitDef = e.kind === 'unit' ? UNITS[e.defId] : null;
      const modelName = e.kind === 'champion' ? CHAMPIONS[e.champ!.defId].model : unitDef?.model;
      height = 2;
      if (modelName && this.assets.has(modelName)) {
        if (e.kind === 'champion') {
          model = this.assets.instantiate(modelName, CHAMPION_HEIGHT);
          height = CHAMPION_HEIGHT;
        } else {
          const sc = unitScale(e.defId);
          model = this.assets.instantiateScaled(modelName, sc);
          height = this.assets.models.get(modelName)!.height * sc;
        }
      }
      if (model) {
        root = model.root;
        model.play('idle', true);
      } else {
        root = placeholderUnit(scene, e.defId, faction);
        height = (ROLE_HEIGHT[e.role] ?? 1.5) * MODEL_SCALE;
        root.scaling.setAll(height / 1.6);
      }
      root.getChildMeshes().forEach((m) => this.world.addShadow(m));
    }

    let ring: InstancedMesh | null = null;
    if (e.kind !== 'structure' || e.structureType !== 'gate') {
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

    const barWidth = e.kind === 'structure' ? (e.structureType === 'nexus' ? 6 : 3.4) : e.kind === 'champion' ? 2.2 : Math.max(1, e.radius * 2.2);
    const node = new TransformNode(`bar${e.id}`, scene);
    node.billboardMode = TransformNode.BILLBOARDMODE_ALL;
    const bg = this.barBg.createInstance(`bb${e.id}`);
    bg.parent = node;
    bg.scaling.set(barWidth + 0.12, e.kind === 'champion' ? 0.32 : 0.22, 1);
    bg.position.z = 0.01;
    const fill = this.barFill[e.team === this.localTeam ? 0 : 1].clone(`bf${e.id}`);
    fill.isVisible = true;
    fill.parent = node;
    fill.scaling.set(barWidth, e.kind === 'champion' ? 0.22 : 0.14, 1);
    const shield = this.barShield.clone(`bs${e.id}`);
    shield.isVisible = false;
    shield.parent = node;
    shield.scaling.set(barWidth, 0.08, 1);
    shield.position.y = e.kind === 'champion' ? 0.22 : 0.15;
    node.setEnabled(false);

    const v: Visual = {
      id: e.id, root, model, ring, bar: { node, fill, shield, width: barWidth }, yaw: yawFor(e.facing),
      lastAttackSeen: e.lastAttackTick, lastCastSeen: -1, lastAbilitySeen: e.abilityReadyAt, height, kind: e.kind, wasAlive: true,
      hover: e.kind === 'unit' ? HOVER[e.defId] ?? 0 : 0,
      flashUntil: 0,
      flashing: false,
    };
    if (e.kind === 'champion' && e.champ!.defId === 'ruehnar') {
      v.griffon = this.assets.instantiateScaled('griffon', GRIFFON_COMPANION_SCALE);
      v.griffon?.play('fly', true);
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
      if (d.model) {
        // Troops topple back (ease-out, with a small bounce), lie a moment, then sink into the ground.
        const fall = Math.min(1, d.t / 0.32);
        const ease = 1 - Math.pow(1 - fall, 3);
        d.root.rotation.x = -(Math.PI / 2.3) * ease + (fall >= 1 ? Math.sin(Math.min(1, (d.t - 0.32) / 0.15) * Math.PI) * 0.06 : 0);
        k = Math.min(1, Math.max(0, (d.t - 0.75) / 0.7));
        d.root.position.y = (d.root.metadata?.baseY ?? 0) * (1 - ease) - k * 1.2;
      } else {
        k = Math.min(1, d.t / 0.8);
        d.root.position.y = -k * 0.9;
        d.root.scaling.setAll(Math.max(0.01, (1 - k * 0.6)) * (d.root.metadata?.baseScale ?? 1));
      }
      if (k >= 1) {
        if (d.model) d.model.dispose();
        else d.root.dispose(false, false);
        return false;
      }
      return true;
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
      this.animate(v, e, state);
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
      v.griffon.play(diving ? 'dive' : 'fly', true);
    }
    // Bars: always for champions/structures, on damage or hover for troops.
    const bar = v.bar!;
    const shield = totalShield(e);
    const showBar = e.kind !== 'unit' || e.hp < e.maxHp || shield > 0 || e.id === hoverId;
    bar.node.setEnabled(showBar);
    if (showBar) {
      bar.node.position.set(pos.x, v.height + v.hover + 0.6, pos.z);
      const r = Math.max(0, Math.min(1, e.hp / e.maxHp));
      bar.fill.scaling.x = Math.max(0.001, bar.width * r);
      bar.fill.position.x = -(bar.width * (1 - r)) / 2;
      if (shield > 0) {
        const sr = Math.min(1, shield / e.maxHp);
        bar.shield.isVisible = true;
        bar.shield.scaling.x = Math.max(0.001, bar.width * sr);
        bar.shield.position.x = -(bar.width * (1 - sr)) / 2;
      } else bar.shield.isVisible = false;
    }
  }

  private animate(v: Visual, e: Entity, state: MatchState): void {
    const m = v.model;
    if (!m) {
      // Placeholder bob
      v.root.position.y = e.moving ? Math.abs(Math.sin(performance.now() / 120 + e.id)) * 0.12 : 0;
      return;
    }
    if (e.kind === 'champion' && e.champ!.lastCastTick !== v.lastCastSeen && state.tick - e.champ!.lastCastTick < 4) {
      v.lastCastSeen = e.champ!.lastCastTick;
      m.current = '';
      m.play(m.anims.has('cast') ? 'cast' : 'attack', false, 1.4);
      return;
    }
    const ability = e.kind === 'unit' ? UNITS[e.defId]?.ability : undefined;
    if (e.abilityReadyAt !== v.lastAbilitySeen) {
      // A roar resets the timer by its full cooldown; a miss only re-checks half a second later.
      v.lastAbilitySeen = e.abilityReadyAt;
      if (ability?.kind === 'roar' && m.anims.has('roar') && e.abilityReadyAt - state.tick > 40) {
        m.current = '';
        m.play('roar', false, 1.2);
        return;
      }
    }
    if (e.lastAttackTick !== v.lastAttackSeen) {
      v.lastAttackSeen = e.lastAttackTick;
      const heavy = ability?.kind === 'cleave_every' && e.attackCount % ability.nth === 0 && m.anims.has('cleave');
      const clip = heavy ? 'cleave' : m.anims.has('attack') ? 'attack' : m.anims.has('cast') ? 'cast' : '';
      if (clip) {
        m.current = '';
        // Fit the swing inside the attack interval, so fast attackers don't loop half-finished swings.
        const interval = e.attackInterval / C.TICK_RATE;
        m.play(clip, false, Math.max(1, Math.min(3, m.length(clip) / Math.max(0.2, interval * 0.85))));
        return;
      }
    }
    const busy = ['attack', 'cast', 'cleave', 'roar'].includes(m.current) && m.anims.get(m.current)?.isPlaying;
    if (busy && !e.moving) return;
    // Run cycles scale with move speed (and inversely with body size), which keeps feet from skating.
    const runRate = Math.max(0.7, Math.min(1.8, (e.speed / Math.max(1.5, v.height)) * 1.35));
    m.play(e.moving ? 'run' : 'idle', true, e.moving ? runRate : 1);
  }

  private hideChampion(v: Visual): void {
    v.wasAlive = false;
    v.root.setEnabled(false);
    v.ring?.setEnabled(false);
    v.bar?.node.setEnabled(false);
    v.griffon?.root.setEnabled(false);
  }

  private destroyStructure(v: Visual, e: Entity): void {
    v.wasAlive = false;
    v.bar?.node.setEnabled(false);
    v.ring?.dispose();
    v.ring = null;
    if (e.structureType === 'gate') {
      v.root.dispose(false, false);
      const r = gateRubble(this.scene(), LANE_HALF_WIDTH);
      r.position = toWorld(e.x, e.y);
      v.root = r;
    } else {
      v.root.metadata = { baseScale: 1 };
      this.dying.push({ root: v.root, model: null, t: 0 });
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
    if (v.model) {
      for (const g of v.model.anims.values()) g.pause();
      for (const mm of v.model.flashMeshes) mm.renderOverlay = false;
    }
    this.dying.push({ root: v.root, model: v.model, t: 0 });
  }

  // ── Player buildings ──────────────────────────────────────────────────────

  private syncBuildings(state: MatchState): void {
    const live = new Set<number>();
    for (const p of state.players) {
      for (const b of p.buildings) {
        live.add(b.id);
        let bv = this.buildingVisuals.get(b.id);
        if (!bv) {
          bv = this.createBuilding(p, b.id, b.defId, b.cellX, b.cellY);
          this.buildingVisuals.set(b.id, bv);
        }
        if (!b.completed) {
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

  private createBuilding(p: Player, id: number, defId: string, cx: number, cy: number) {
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
    return { root, level: 0, completed: false, lane: -1, laneMarker: markerHolder as unknown as Mesh, pips };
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
        if ('play' in d) d.play('repair', true);
        this.drones.set(e.id, d);
      }
      const node = 'root' in d ? d.root : d;
      const x = e.px + (e.x - e.px) * alpha;
      const y = e.py + (e.y - e.py) * alpha;
      node.position.copyFrom(toWorld(x + Math.cos(performance.now() / 250) * 0.6, y + Math.sin(performance.now() / 250) * 0.6, 2.6));
    }
    for (const [id, d] of this.drones) {
      if (!live.has(id)) {
        if ('dispose' in d && 'anims' in d) d.dispose();
        else (d as TransformNode).dispose(false, false);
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
            m.play('idle', true);
          }
        }
        node.position = toWorld(z.x, z.y);
        this.zoneVisuals.set(z.id, node);
      }
      const pulse = 1 + Math.sin(performance.now() / 200) * 0.03;
      node.scaling.set(pulse, 1, pulse);
    }
    for (const [id, n] of this.zoneVisuals) {
      if (!live.has(id)) {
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
