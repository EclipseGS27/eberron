// Local match controller: fixed 20 Hz simulation with render interpolation, input, targeting and HUD wiring.
import { Mesh, MeshBuilder, Vector3 } from '@babylonjs/core';
import { BUILDINGS, CHAMPIONS, KEYSTONES, factionBuildings } from '../content';
import * as C from '../sim/constants';
import { canTarget } from '../sim/combat';
import { buildError, buildingAt } from '../sim/economy';
import { CELL, GRID_CELLS, MAP_H, MAP_W, worldToCell } from '../sim/map';
import { Bot } from '../sim/bot';
import { queueCommand, step } from '../sim/sim';
import { createMatch } from '../sim/state';
import type { Command, Entity, GameEvent, Lane, MatchConfig, MatchState } from '../sim/types';
import { Hud, fmtTime } from './hud';
import { Minimap } from './minimap';
import type { AssetLibrary } from './render/assets';
import { EntityView, cellWorld } from './render/entities';
import { FxView } from './render/fx';
import { mat } from './render/placeholders';
import { toWorld, type World } from './render/world';

type Mode = { type: 'none' } | { type: 'build'; defId: string } | { type: 'cast'; slot: number } | { type: 'keystone' };

export interface MatchSummary {
  state: MatchState;
  config: MatchConfig;
}

export class Game {
  readonly state: MatchState;
  private bots: Bot[] = [];
  private readonly me = 0;
  private entities: EntityView;
  private fx: FxView;
  private hud: Hud;
  private minimap: Minimap;
  private speed = 1;
  private paused = false;
  private acc = 0;
  private mode: Mode = { type: 'none' };
  private mouse = { x: 0, y: 0, inside: false };
  private hoverGround: Vector3 | null = null;
  private hoverEntity = -1;
  private keys = new Set<string>();
  private ghost: Mesh;
  private rangeRing: Mesh;
  private aoeDisc: Mesh;
  private disposers: Array<() => void> = [];
  private ended = false;
  private renderObserver: () => void;

  constructor(
    private world: World,
    assets: AssetLibrary,
    ui: HTMLElement,
    readonly config: MatchConfig,
    private onEnd: (summary: MatchSummary) => void,
    private onPauseMenu: () => void,
  ) {
    this.state = createMatch(config);
    config.players.forEach((p, i) => {
      if (p.isBot) this.bots.push(new Bot(i, config.seed, p.botDifficulty ?? 'normal'));
    });
    const me = this.state.players[this.me];
    this.entities = new EntityView(world, assets, me.team);
    this.fx = new FxView(world.scene, this.entities);
    this.hud = new Hud(ui, me, {
      selectBlueprint: (id) => this.toggleBlueprint(id),
      castSlot: (s) => this.beginCast(s),
      tierUnlock: () => this.issue({ type: 'tier_unlock', player: this.me }),
      upgrade: (id) => this.issue({ type: 'upgrade', player: this.me, buildingId: id }),
      sell: (id) => {
        this.issue({ type: 'sell', player: this.me, buildingId: id });
        this.selectBuilding(-1);
      },
      toggleLane: (id) => this.toggleLane(id),
      togglePause: (id) => {
        const b = me.buildings.find((x) => x.id === id);
        if (b) this.issue({ type: 'pause_building', player: this.me, buildingId: id, paused: !b.paused });
      },
      keystone: () => this.setMode(this.mode.type === 'keystone' ? { type: 'none' } : { type: 'keystone' }),
      talent: (c) => this.issue({ type: 'talent_pick', player: this.me, choice: c }),
      anchorBuff: (c) => this.issue({ type: 'anchor_buff', player: this.me, choice: c }),
      setSpeed: (s) => (this.speed = s),
      togglePauseGame: () => this.togglePause(),
      showHelp: () => this.onPauseMenu(),
    });
    this.minimap = new Minimap(ui, me.team, (x, y, button) => {
      if (button === 2) this.issue({ type: 'move', player: this.me, x, y, queue: false });
      else this.centerOn(x, y);
    });

    const scene = world.scene;
    this.ghost = MeshBuilder.CreateBox('ghost', { width: 2 * CELL * 0.95, depth: 2 * CELL * 0.95, height: 0.5 }, scene);
    this.ghost.isPickable = false;
    this.ghost.isVisible = false;
    this.rangeRing = MeshBuilder.CreateTorus('range', { diameter: 2, thickness: 0.05, tessellation: 64 }, scene);
    this.rangeRing.material = mat(scene, '#ffe36b', 1, 0.7);
    this.rangeRing.isVisible = false;
    this.aoeDisc = MeshBuilder.CreateDisc('aoe', { radius: 1, tessellation: 40 }, scene);
    this.aoeDisc.rotation.x = Math.PI / 2;
    this.aoeDisc.material = mat(scene, '#ffe36b', 0.8, 0.25);
    this.aoeDisc.isVisible = false;
    world.gridMeshes.forEach((m, i) => m.setEnabled(Math.floor(i / 2) === me.team));

    this.bindInput();
    const spawn = this.state.entityById.get(me.championEntity)!;
    this.centerOn(spawn.x + 8, spawn.y + 6);
    this.renderObserver = () => this.frame();
    world.scene.onBeforeRenderObservable.add(this.renderObserver);
    this.hud.message('Build production in your grid (top half → north lane, bottom half → south lane). Waves march every 20s.');
  }

  // ── Loop ──────────────────────────────────────────────────────────────────

  private frame(): void {
    const dt = Math.min(0.1, this.world.engine.getDeltaTime() / 1000);
    if (!this.paused && !this.ended) {
      this.acc += dt * this.speed;
      let steps = 0;
      while (this.acc >= C.DT && steps < 8) {
        for (const bot of this.bots) for (const cmd of bot.think(this.state)) queueCommand(this.state, cmd);
        step(this.state);
        for (const ev of this.state.events) this.onEvent(ev);
        this.acc -= C.DT;
        steps++;
        if (this.state.result) break;
      }
    }
    const alpha = this.paused ? 1 : Math.min(1, this.acc / C.DT);
    this.panCamera(dt);
    this.updateHover();
    this.entities.selectedBuilding = this.hud.selectedBuilding;
    this.entities.sync(this.state, alpha, this.paused ? 0 : dt, this.hoverEntity);
    this.fx.update(this.state, alpha, this.paused ? 0 : dt);
    this.updateIndicators();
    this.hud.update(this.state);
    this.minimap.draw(this.state, this.viewRect());
    if (this.state.result && !this.ended) {
      this.ended = true;
      setTimeout(() => this.onEnd({ state: this.state, config: this.config }), 1800);
    }
  }

  private onEvent(ev: GameEvent): void {
    this.fx.handle(ev, this.state);
    const myTeam = this.state.players[this.me].team;
    switch (ev.t) {
      case 'gate_down':
        this.hud.message(ev.team === myTeam ? `Your ${ev.order ? 'inner' : 'outer'} ${ev.lane ? 'south' : 'north'} gate has fallen!` : `Enemy ${ev.order ? 'inner' : 'outer'} ${ev.lane ? 'south' : 'north'} gate destroyed! +${C.GATE_BOUNTY} gold`, ev.team === myTeam ? 'bad' : 'good');
        break;
      case 'anchor_spawn':
        this.hud.message('A Manifest Anchor has appeared at the central crossing. Stand in it with your champion to capture.');
        break;
      case 'anchor_captured':
        this.hud.message(ev.team === myTeam ? `Anchor captured! +${C.ANCHOR_GOLD} gold` : 'The enemy captured the Manifest Anchor.', ev.team === myTeam ? 'good' : 'bad');
        break;
      case 'building_done':
        if (ev.player === this.me) {
          const b = this.state.players[this.me].buildings.find((x) => x.id === ev.buildingId);
          if (b) this.hud.message(`${BUILDINGS[b.defId].name} complete.`);
        }
        break;
      case 'death':
        if (ev.kind === 'champion') {
          const e = this.state.entityById.get(ev.id);
          if (e) this.hud.message(e.team === myTeam ? `${CHAMPIONS[e.champ!.defId].name} has fallen.` : `Enemy ${CHAMPIONS[e.champ!.defId].name} slain!`, e.team === myTeam ? 'bad' : 'good');
        }
        break;
      case 'level_up': {
        const e = this.state.entityById.get(ev.id);
        if (e && e.owner === this.me) {
          this.hud.message(`Level ${ev.level}!${ev.level === 3 ? ' Ultimate unlocks at 4:00.' : ''}`);
        }
        break;
      }
      default:
        break;
    }
    if (this.state.tick === C.ULTIMATE_UNLOCK) this.hud.message('Ultimate abilities unlocked (R).', 'good');
    if (this.state.tick === C.TIER2_TIME) this.hud.message('Tier II is available.', 'good');
    if (this.state.tick === C.TIER3_TIME) this.hud.message('Tier III is available.', 'good');
    if (this.state.tick === C.KEYSTONE_TIME) this.hud.message('Keystones can now be built (Tier III).', 'good');
  }

  /** Test/debug hook: fast-forward the simulation (optionally with the local player on autopilot). */
  debugAdvance(ticks: number, autopilot = false): void {
    const pilot = autopilot ? new Bot(this.me, this.config.seed + 1, 'normal') : null;
    for (let i = 0; i < ticks && !this.state.result; i++) {
      for (const bot of this.bots) for (const cmd of bot.think(this.state)) queueCommand(this.state, cmd);
      if (pilot) for (const cmd of pilot.think(this.state)) queueCommand(this.state, cmd);
      step(this.state);
      for (const ev of this.state.events) if (ev.t !== 'attack' && ev.t !== 'hit') this.onEvent(ev);
    }
  }

  issue(cmd: Command): void {
    if (this.ended) return;
    queueCommand(this.state, cmd);
  }

  togglePause(): void {
    this.paused = !this.paused;
    if (this.paused) this.hud.message('Paused');
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  // ── Camera ────────────────────────────────────────────────────────────────

  centerOn(x: number, y: number): void {
    const w = toWorld(x, y);
    this.world.target.set(Math.max(0, Math.min(MAP_W, w.x)), 0, Math.max(0, Math.min(MAP_H, w.z)) + 0);
    this.world.updateCamera();
  }

  private panCamera(dt: number): void {
    const speed = this.world.zoom * 1.6 * dt;
    let dx = 0;
    let dz = 0;
    if (this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('ArrowUp')) dz += 1;
    if (this.keys.has('ArrowDown')) dz -= 1;
    const edge = 6;
    if (this.mouse.inside && document.pointerLockElement === null) {
      if (this.mouse.x <= edge) dx -= 1;
      if (this.mouse.x >= window.innerWidth - edge) dx += 1;
      if (this.mouse.y <= edge) dz += 1;
      if (this.mouse.y >= window.innerHeight - edge) dz -= 1;
    }
    if (dx || dz) {
      const t = this.world.target;
      t.x = Math.max(0, Math.min(MAP_W, t.x + dx * speed));
      t.z = Math.max(4, Math.min(MAP_H - 4, t.z + dz * speed));
      this.world.updateCamera();
    }
  }

  private viewRect() {
    const corners = [
      [0, 0],
      [window.innerWidth, window.innerHeight],
    ].map(([x, y]) => this.world.pickGround(x, y));
    if (!corners[0] || !corners[1]) return { x0: 0, y0: 0, x1: 0, y1: 0 };
    return { x0: corners[0].x, y0: MAP_H - corners[0].z, x1: corners[1].x, y1: MAP_H - corners[1].z };
  }

  // ── Input ─────────────────────────────────────────────────────────────────

  private bindInput(): void {
    const canvas = this.world.engine.getRenderingCanvas()!;
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void) => {
      target.addEventListener(type, fn as EventListener);
      this.disposers.push(() => target.removeEventListener(type, fn as EventListener));
    };
    on(window, 'mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
    });
    on(document.documentElement as unknown as HTMLElement, 'mouseleave', () => (this.mouse.inside = false));
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(canvas, 'mousedown', (e) => {
      canvas.focus();
      if (e.button === 0) this.leftClick(e.shiftKey);
      else if (e.button === 2) this.rightClick(e.shiftKey);
    });
    on(canvas, 'wheel', (e) => {
      e.preventDefault();
      this.world.zoom = Math.max(12, Math.min(40, this.world.zoom * (e.deltaY > 0 ? 1.1 : 0.9)));
      this.world.updateCamera();
    });
    on(window, 'resize', () => {
      this.world.engine.resize();
      this.world.updateCamera();
    });
    on(window, 'keydown', (e) => this.keyDown(e));
    on(window, 'keyup', (e) => this.keys.delete(e.key));
    on(window, 'blur', () => this.keys.clear());
  }

  private keyDown(e: KeyboardEvent): void {
    if ((e.target as HTMLElement)?.tagName === 'SELECT') return;
    this.keys.add(e.key);
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const me = this.state.players[this.me];
    if (k === 'F10' || k === 'F1' || k === 'F2' || k === 'Tab' || k === ' ') e.preventDefault();
    switch (k) {
      case 'q':
        return this.beginCast(0);
      case 'w':
        return this.beginCast(1);
      case 'e':
        return this.beginCast(2);
      case 'r':
        return this.beginCast(3);
      case 's':
        return this.issue({ type: 'stop', player: this.me });
      case ' ': {
        const c = this.state.entityById.get(me.championEntity)!;
        return this.centerOn(c.x, c.y);
      }
      case 'F1':
        return this.centerOn(me.team === 0 ? 16 : 80, 32);
      case 'F2': {
        const gate = this.state.entities
          .filter((g) => g.alive && g.team === me.team && g.kind === 'structure' && g.hp < g.maxHp)
          .sort((a, b) => b.lastHitTick - a.lastHitTick)[0];
        if (gate) this.centerOn(gate.x, gate.y);
        return;
      }
      case 'g':
        return this.setMode(this.mode.type === 'keystone' ? { type: 'none' } : { type: 'keystone' });
      case 'b':
        if (this.mode.type === 'build') this.setMode({ type: 'none' });
        else this.hud.message('Build: press 1–8 or click a structure in the panel.');
        return;
      case 'u':
        if (this.hud.selectedBuilding >= 0) this.issue({ type: 'upgrade', player: this.me, buildingId: this.hud.selectedBuilding });
        return;
      case 'x':
        if (this.hud.selectedBuilding >= 0) {
          this.issue({ type: 'sell', player: this.me, buildingId: this.hud.selectedBuilding });
          this.selectBuilding(-1);
        }
        return;
      case 'l':
        if (this.hud.selectedBuilding >= 0) this.toggleLane(this.hud.selectedBuilding);
        return;
      case 'p':
        return this.togglePause();
      case 'F10':
        return this.onPauseMenu();
      case 'Escape':
        if (this.mode.type !== 'none') return this.setMode({ type: 'none' });
        if (this.hud.selectedBuilding >= 0) return this.selectBuilding(-1);
        return this.onPauseMenu();
      default: {
        const def = factionBuildings(me.faction).find((b) => b.hotkey === k);
        if (def) this.toggleBlueprint(def.id);
      }
    }
  }

  private setMode(m: Mode): void {
    this.mode = m;
    this.hud.activeBlueprint = m.type === 'build' ? m.defId : null;
    this.hud.activeSlot = m.type === 'cast' ? m.slot : -1;
    this.hud.keystoneTargeting = m.type === 'keystone';
  }

  private toggleBlueprint(defId: string): void {
    if (this.mode.type === 'build' && this.mode.defId === defId) return this.setMode({ type: 'none' });
    const me = this.state.players[this.me];
    const err = buildError(this.state, me, defId, -1, -1);
    if (err && err !== 'invalid placement') {
      this.hud.message(`${BUILDINGS[defId].name}: ${err}`, 'bad');
      return;
    }
    this.setMode({ type: 'build', defId });
  }

  private beginCast(slot: number): void {
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const ab = CHAMPIONS[me.champion].abilities[slot];
    if (!champ.alive) return;
    if (slot === 3 && this.state.tick < C.ULTIMATE_UNLOCK) {
      this.hud.message(`${ab.name} unlocks at ${fmtTime(C.ULTIMATE_UNLOCK)}.`, 'bad');
      return;
    }
    if (champ.champ!.cooldowns[slot] > 0) return;
    if (ab.targeting === 'none') {
      this.issue({ type: 'cast', player: this.me, slot, x: champ.x, y: champ.y, targetId: -1 });
      return;
    }
    // Pressing an ally-targeted skill twice casts it on yourself.
    if (this.mode.type === 'cast' && this.mode.slot === slot && ab.targeting === 'ally') {
      this.issue({ type: 'cast', player: this.me, slot, x: champ.x, y: champ.y, targetId: champ.id });
      return this.setMode({ type: 'none' });
    }
    this.setMode({ type: 'cast', slot });
  }

  private simPoint(): { x: number; y: number } | null {
    if (!this.hoverGround) return null;
    return { x: this.hoverGround.x, y: MAP_H - this.hoverGround.z };
  }

  private leftClick(shift: boolean): void {
    const p = this.simPoint();
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    if (!p) return;
    switch (this.mode.type) {
      case 'build': {
        const def = BUILDINGS[this.mode.defId];
        const { cx, cy } = this.hoverCell(def.size);
        const err = buildError(this.state, me, def.id, cx, cy);
        if (err) {
          this.hud.message(err, 'bad');
          return;
        }
        this.issue({ type: 'build', player: this.me, defId: def.id, cellX: cx, cellY: cy, lane: defaultLane(cy, def.size) });
        if (!shift) this.setMode({ type: 'none' });
        return;
      }
      case 'cast': {
        const slot = this.mode.slot;
        const ab = CHAMPIONS[me.champion].abilities[slot];
        let targetId = -1;
        if (ab.targeting === 'ally') {
          const ally = this.nearestEntity(p.x, p.y, 2, (e) => e.team === me.team && e.kind !== 'structure');
          targetId = ally ? ally.id : champ.id;
        }
        this.issue({ type: 'cast', player: this.me, slot, x: p.x, y: p.y, targetId });
        this.setMode({ type: 'none' });
        return;
      }
      case 'keystone':
        this.issue({ type: 'activate_keystone', player: this.me, x: p.x, y: p.y });
        this.setMode({ type: 'none' });
        return;
      default: {
        // Select own building under cursor
        const { cx, cy } = worldToCell(me.team, p.x, p.y);
        const b = cx >= 0 && cy >= 0 && cx < GRID_CELLS && cy < GRID_CELLS ? buildingAt(me, cx, cy) : undefined;
        this.selectBuilding(b ? b.id : -1);
      }
    }
  }

  private rightClick(shift: boolean): void {
    if (this.mode.type !== 'none') return this.setMode({ type: 'none' });
    const p = this.simPoint();
    if (!p) return;
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const enemy = this.nearestEntity(p.x, p.y, 1.2, (e) => e.team !== me.team && canTarget(this.state, champ, e));
    if (enemy) this.issue({ type: 'attack', player: this.me, targetId: enemy.id });
    else {
      this.issue({ type: 'move', player: this.me, x: p.x, y: p.y, queue: shift });
      this.fx.handle({ t: 'impact', x: p.x, y: p.y, radius: 0.6, kind: 'cleave', team: me.team }, this.state);
    }
  }

  private selectBuilding(id: number): void {
    this.hud.selectedBuilding = id;
  }

  private toggleLane(id: number): void {
    const b = this.state.players[this.me].buildings.find((x) => x.id === id);
    if (b) this.issue({ type: 'set_lane', player: this.me, buildingId: id, lane: (1 - b.lane) as Lane });
  }

  private nearestEntity(x: number, y: number, slack: number, filter: (e: Entity) => boolean): Entity | null {
    let best: Entity | null = null;
    let bestD = Infinity;
    for (const e of this.state.entities) {
      if (!e.alive || !filter(e)) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.radius;
      if (d < slack && d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private hoverCell(size: number) {
    const p = this.simPoint()!;
    const me = this.state.players[this.me];
    const { cx, cy } = worldToCell(me.team, p.x - (size / 2 - 0.5) * CELL, p.y - (size / 2 - 0.5) * CELL);
    return { cx, cy };
  }

  private updateHover(): void {
    this.hoverGround = this.world.pickGround(this.mouse.x, this.mouse.y);
    const p = this.simPoint();
    const e = p ? this.nearestEntity(p.x, p.y, 0.8, () => true) : null;
    this.hoverEntity = e ? e.id : -1;
    const canvas = this.world.engine.getRenderingCanvas()!;
    const me = this.state.players[this.me];
    canvas.style.cursor = this.mode.type !== 'none' ? 'crosshair' : e && e.team !== me.team ? 'pointer' : 'default';
  }

  private updateIndicators(): void {
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const p = this.simPoint();
    this.ghost.isVisible = false;
    this.rangeRing.isVisible = false;
    this.aoeDisc.isVisible = false;
    if (!p) return;
    if (this.mode.type === 'build') {
      const def = BUILDINGS[this.mode.defId];
      const { cx, cy } = this.hoverCell(def.size);
      const ok = !buildError(this.state, me, def.id, cx, cy);
      const inGrid = cx >= 0 && cy >= 0 && cx + def.size <= GRID_CELLS && cy + def.size <= GRID_CELLS;
      if (inGrid) {
        this.ghost.position.copyFrom(cellWorld(me.team, cx, cy, def.size));
        this.ghost.position.y = 0.3;
      } else {
        this.ghost.position.copyFrom(toWorld(p.x, p.y, 0.3));
      }
      this.ghost.material = mat(this.world.scene, ok ? '#43d16b' : '#e64a3c', 0.6, 0.45);
      this.ghost.isVisible = true;
    } else if (this.mode.type === 'cast' && champ.alive) {
      const ab = CHAMPIONS[me.champion].abilities[this.mode.slot];
      const range = ab.id === 'lores_refrain' ? ab.range + (champ.champ!.talents[0] === 0 ? 2 : 0) : ab.range;
      this.rangeRing.position.copyFrom(toWorld(champ.x, champ.y, 0.1));
      this.rangeRing.scaling.set(range, 1, range);
      this.rangeRing.isVisible = true;
      if (ab.radius > 0 || ab.targeting === 'direction') {
        let tx = p.x;
        let ty = p.y;
        const d = Math.hypot(tx - champ.x, ty - champ.y);
        if (ab.targeting === 'point' && d > range) {
          tx = champ.x + ((tx - champ.x) / d) * range;
          ty = champ.y + ((ty - champ.y) / d) * range;
        }
        const r = ab.targeting === 'direction' ? 0.6 : ab.radius + (ab.id === 'griffon_dive' && champ.champ!.talents[1] === 1 ? 1 : 0);
        this.aoeDisc.position.copyFrom(toWorld(tx, ty, 0.12));
        this.aoeDisc.scaling.set(r, r, 1);
        this.aoeDisc.isVisible = true;
      }
    } else if (this.mode.type === 'keystone') {
      const r = KEYSTONES[me.faction].radius;
      this.aoeDisc.position.copyFrom(toWorld(p.x, p.y, 0.12));
      this.aoeDisc.scaling.set(r, r, 1);
      this.aoeDisc.isVisible = true;
    }
  }

  dispose(): void {
    this.world.scene.onBeforeRenderObservable.removeCallback(this.renderObserver);
    this.disposers.forEach((d) => d());
    this.entities.dispose();
    this.hud.dispose();
    this.minimap.dispose();
    this.ghost.dispose();
    this.rangeRing.dispose();
    this.aoeDisc.dispose();
  }
}

/** Top half of the grid feeds the north lane, bottom half the south lane. */
export function defaultLane(cy: number, size: number): Lane {
  return cy + size / 2 <= GRID_CELLS / 2 ? 0 : 1;
}
