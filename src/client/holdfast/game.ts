// Holdfast match controller: fixed 20 Hz simulation against the computer, the lane camera, fighter placement and the
// HUD. The simulation lives in src/sim/holdfast; this file only reads its state and queues commands.
import { Matrix, Vector3 } from '@babylonjs/core';
import * as C from '../../sim/constants';
import { queueCommand } from '../../sim/sim';
import type { Command, GameEvent, MatchState } from '../../sim/types';
import { HF, HoldfastBot, boonError, commanderError, createHoldfast, fighterValue, placeError, recommendedValue, sellRefund, stepHoldfast, upgradeError } from '../../sim/holdfast';
import { BOON_WAVE, HF_BOON_BY_ID, HF_COMMANDERS, turretDef } from '../../content/holdfast/commanders';
import type { HfConfig, HfFighter } from '../../sim/holdfast/types';
import { BASTION_Y, GRID_TOP, LANE_CX, gridToWorld, worldToGrid } from '../../sim/holdfast/layout';
import { HF_FIGHTERS, HF_ROSTER, type HfFighterDef } from '../../content/holdfast/fighters';
import { HF_ARCHETYPES, HF_RAIDERS, HF_WAVES } from '../../content/holdfast/waves';
import { FACTIONS } from '../../content';
import { audio } from '../audio';
import { battlePlaylist } from '../music';
import { iconUrl } from '../hud';
import { SoundDirector } from '../sounds';
import { cameraSettings, qualitySetting } from '../settings';
import type { AssetLibrary } from '../render/assets';
import { EntityView } from '../render/entities';
import { FxView } from '../render/fx';
import { toWorld, type World } from '../render/world';
import { HoldfastBoard } from './board';
import './holdfast.css';

export interface HoldfastSummary {
  state: MatchState;
  config: HfConfig;
  me: number;
}

type Mode = { type: 'none' } | { type: 'place'; defId: string } | { type: 'turret' } | { type: 'boon'; boonId: string };

const DAMAGE_NAMES: Record<string, string> = { kinetic: 'Normal', arcane: 'Magic', siege: 'Siege', true: 'True' };
const ARMOR_NAMES: Record<string, string> = { light: 'Light', heavy: 'Heavy', warded: 'Warded', structure: 'Structure', hero: 'Hero' };

const secs = (ticks: number) => Math.max(0, Math.ceil(ticks / C.TICK_RATE));

export class HoldfastGame {
  readonly state: MatchState;
  private readonly me = 0;
  private bots: HoldfastBot[] = [];
  private entities: EntityView;
  private fx: FxView;
  private sounds: SoundDirector;
  private board: HoldfastBoard;
  private root: HTMLElement;
  private acc = 0;
  private paused = false;
  private ended = false;
  private mode: Mode = { type: 'none' };
  private selected = -1; // fighter id
  private keys = new Set<string>();
  private mouse = { x: 0, y: 0, inside: false };
  private zoomGoal = 22;
  private viewLane = 0;
  private camGoal: { x: number; z: number } | null = null;
  private disposers: Array<() => void> = [];
  private renderObserver: () => void;
  private lastPhase = '';
  private lastWave = 0;
  private rejectedSeen = 0;
  private floaters: Array<{ el: HTMLElement; x: number; y: number; t: number }> = [];
  private hudKey = '';
  private boonKey = '';
  private el: Record<string, HTMLElement> = {};
  private pauseEl: HTMLElement | null = null;

  constructor(
    private world: World,
    assets: AssetLibrary,
    private ui: HTMLElement,
    readonly config: HfConfig,
    private onEnd: (summary: HoldfastSummary) => void,
    private onQuit: () => void,
  ) {
    this.state = createHoldfast(config);
    config.players.forEach((p, i) => {
      if (p.isBot) this.bots.push(new HoldfastBot(i, config.seed, p.botDifficulty ?? 'normal'));
    });
    world.setLowQuality(qualitySetting() === 'low');
    world.gridMeshes.forEach((m) => m.setEnabled(false));
    this.entities = new EntityView(world, assets, this.state.players[this.me].team);
    this.fx = new FxView(world.scene, this.entities);
    this.sounds = new SoundDirector(this.state.players[this.me].team, () => {});
    this.board = new HoldfastBoard(world.scene, this.me);
    audio.setPlaylist(battlePlaylist(config.seed));

    this.root = document.createElement('div');
    this.root.id = 'hfHud';
    ui.appendChild(this.root);
    this.buildHud();

    this.viewLane = this.me;
    const c = toWorld(LANE_CX[this.me], (GRID_TOP + BASTION_Y) / 2 + 4);
    world.target.set(c.x, 0, c.z);
    world.zoom = this.zoomGoal;
    world.updateCamera();

    this.bindInput();
    if (import.meta.env.DEV) (window as unknown as { __hf: HoldfastGame }).__hf = this;
    this.renderObserver = () => this.frame();
    world.scene.onBeforeRenderObservable.add(this.renderObserver);
    this.message(`Wave 1 in ${secs(this.state.hf!.phaseEnd)}s. Place fighters on your grid (1–6), then press Ready.`, 'gold', 9000);
  }

  // ── Loop ──────────────────────────────────────────────────────────────────

  private frame(): void {
    const dt = Math.min(0.1, this.world.engine.getDeltaTime() / 1000);
    if (!this.paused && !this.ended) {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= C.DT && steps < 8) {
        for (const bot of this.bots) for (const cmd of bot.think(this.state)) queueCommand(this.state, cmd);
        stepHoldfast(this.state);
        for (const ev of this.state.events) this.onEvent(ev);
        this.acc -= C.DT;
        steps++;
        if (this.state.result) break;
      }
    }
    const alpha = this.paused ? 1 : Math.min(1, this.acc / C.DT);
    this.panCamera(dt);
    this.world.tickShake(dt);
    this.watchPhase();
    this.watchRejected();
    const sel = this.selectedFighter();
    this.entities.selectedEntity = sel ? sel.entityId : -1;
    this.entities.sync(this.state, alpha, this.paused ? 0 : dt, -1);
    this.fx.update(this.state, alpha, this.paused ? 0 : dt);
    this.board.update(this.paused ? 0 : dt);
    this.updateGhost();
    this.updateSelectionRing();
    this.updateHud();
    this.updateFloaters(dt);
    if (this.state.result && !this.ended) {
      this.ended = true;
      setTimeout(() => this.onEnd({ state: this.state, config: this.config, me: this.me }), 2000);
    }
  }

  private onEvent(ev: GameEvent): void {
    this.fx.handle(ev, this.state);
    this.sounds.handle(ev, this.state);
    if (ev.t === 'hit' && ev.amount > 0) this.entities.flash(ev.id);
    if (ev.t === 'bounty' && ev.player === this.me) this.floatText(ev.x, ev.y, `+${ev.gold}`);
  }

  /** Announce phase changes: wave start, wave cleared, leaks. */
  private watchPhase(): void {
    const hf = this.state.hf!;
    const key = `${hf.phase}:${hf.wave}`;
    if (key === this.lastPhase) return;
    const prevWave = this.lastWave;
    this.lastPhase = key;
    this.lastWave = hf.wave;
    if (hf.phase === 'battle') {
      const w = HF_WAVES[hf.wave - 1];
      this.message(`Wave ${hf.wave}: ${w.name}${w.boss ? ' (boss)' : ''}`, w.boss ? 'bad' : 'gold', 4000);
      audio.ui('ui_confirm');
      this.board.setBuildPhase(false);
    } else if (hf.phase === 'build') {
      this.board.setBuildPhase(true);
      if (prevWave && hf.wave > 1) {
        const s = hf.players[this.me].waveStats.at(-1);
        if (s) {
          const leaks = s.leaked ? `${s.leaked} leaked (−${s.leakGoldLost} gold)` : 'no leaks';
          this.message(`Wave ${s.wave} cleared: ${leaks}. +${s.income} income paid.`, s.leaked ? 'bad' : 'good', 6000);
        }
      }
    }
  }

  private watchRejected(): void {
    const r = this.state.rejected;
    if (r.length < this.rejectedSeen) this.rejectedSeen = 0;
    for (; this.rejectedSeen < r.length; this.rejectedSeen++) {
      const x = r[this.rejectedSeen];
      if ('player' in x.cmd && x.cmd.player === this.me) this.message(capital(x.reason), 'bad');
    }
  }

  private issue(cmd: Command): void {
    if (this.state.result) return;
    queueCommand(this.state, cmd);
  }

  // ── Camera ────────────────────────────────────────────────────────────────

  private focusLane(lane: number): void {
    this.viewLane = lane;
    const c = toWorld(LANE_CX[lane], (GRID_TOP + BASTION_Y) / 2 + 4);
    this.camGoal = { x: c.x, z: c.z };
  }

  private panCamera(dt: number): void {
    const w = this.world;
    if (Math.abs(this.zoomGoal - w.zoom) > 0.01) {
      w.zoom += (this.zoomGoal - w.zoom) * (1 - Math.exp(-dt * 12));
    }
    let dx = 0;
    let dz = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) dx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) dz += 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) dz -= 1;
    if (dx || dz) {
      this.camGoal = null;
      const speed = w.zoom * 2 * cameraSettings().panSpeed;
      w.target.x += dx * speed * dt;
      w.target.z += dz * speed * dt;
    } else if (this.camGoal) {
      const k = 1 - Math.exp(-dt * 8);
      w.target.x += (this.camGoal.x - w.target.x) * k;
      w.target.z += (this.camGoal.z - w.target.z) * k;
      if (Math.abs(this.camGoal.x - w.target.x) < 0.05 && Math.abs(this.camGoal.z - w.target.z) < 0.05) this.camGoal = null;
    }
    w.target.x = Math.max(20, Math.min(140, w.target.x));
    w.target.z = Math.max(10, Math.min(64, w.target.z));
    w.updateCamera();
  }

  // ── Input ─────────────────────────────────────────────────────────────────

  private bindInput(): void {
    const canvas = this.world.engine.getRenderingCanvas()!;
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.disposers.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, 'pointermove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
    });
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(canvas, 'pointerdown', (e) => {
      canvas.focus();
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      if (e.button === 0) this.leftClick(e.shiftKey);
      else if (e.button === 2) {
        if (this.mode.type !== 'none') this.setMode({ type: 'none' });
        else this.select(-1);
      }
    });
    on(canvas, 'wheel', (e) => {
      e.preventDefault();
      const d = Math.max(-1, Math.min(1, e.deltaY / (e.deltaMode === 1 ? 3 : 100)));
      this.zoomGoal = Math.max(10, Math.min(30, this.zoomGoal * Math.pow(1.15, d * cameraSettings().zoomSpeed)));
    }, { passive: false });
    on(window, 'resize', () => {
      this.world.engine.resize();
      this.world.updateCamera();
    });
    on(window, 'keydown', (e) => this.keyDown(e));
    on(window, 'keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    on(window, 'blur', () => this.keys.clear());
  }

  private keyDown(e: KeyboardEvent): void {
    if (this.ended) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    if (this.pauseEl) {
      if (k === 'escape' || k === 'f10' || k === 'p') {
        e.preventDefault();
        this.closePauseMenu();
      }
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
      this.keys.add(k);
      e.preventDefault();
      return;
    }
    const roster = HF_ROSTER[this.state.players[this.me].faction];
    if (/^[1-6]$/.test(k)) {
      const id = roster[Number(k) - 1];
      if (id) this.togglePlace(id);
    } else if (k === 'm') this.buyMiner();
    else if (k === 'q') this.useCommander();
    else if (k === 'r') this.ready();
    else if (k === 'u') this.upgradeSelected();
    else if (k === 'x') this.sellSelected();
    else if (k === 'tab') {
      e.preventDefault();
      this.focusLane(1 - this.viewLane);
    } else if (k === ' ') {
      e.preventDefault();
      this.focusLane(this.me);
    } else if (k === 'escape') {
      if (this.mode.type !== 'none') this.setMode({ type: 'none' });
      else if (this.selected >= 0) this.select(-1);
      else this.openPauseMenu();
    } else if (k === 'p' || k === 'f10') {
      e.preventDefault();
      this.openPauseMenu();
    } else return;
    e.preventDefault();
  }

  private hoverGrid(): { hx: number; hy: number } | null {
    if (!this.mouse.inside) return null;
    const g = this.world.pickGround(this.mouse.x, this.mouse.y);
    if (!g) return null;
    return worldToGrid(this.me, g.x, 64 - g.z);
  }

  private leftClick(shift: boolean): void {
    if (this.mode.type === 'turret') {
      const cell = this.hoverGrid();
      const err = cell ? commanderError(this.state, this.me, cell.hx, cell.hy) : 'deploy it on your own grid';
      if (err || !cell) {
        audio.ui('ui_error');
        return this.message(capital(err ?? ''), 'bad');
      }
      this.issue({ type: 'hf_commander', player: this.me, hx: cell.hx, hy: cell.hy });
      audio.ui('ui_build');
      this.message(this.state.hf!.phase === 'battle' ? 'Arcbolt Turret deployed.' : 'Arcbolt Turret ready: it goes up when the battle starts.', 'good');
      return this.setMode({ type: 'none' });
    }
    if (this.mode.type === 'boon') {
      const f = this.fighterAt();
      if (!f) return this.message('Click one of your fighters to receive the boon (right-click to cancel).', 'bad');
      const err = boonError(this.state, this.me, this.mode.boonId, f.id);
      if (err) return this.message(capital(err), 'bad');
      this.issue({ type: 'hf_boon', player: this.me, boonId: this.mode.boonId, fighterId: f.id });
      audio.ui('ui_confirm');
      this.message(`${HF_BOON_BY_ID[this.mode.boonId].name}: granted to ${HF_FIGHTERS[f.defId].name}.`, 'good');
      return this.setMode({ type: 'none' });
    }
    if (this.mode.type === 'place') {
      const cell = this.hoverGrid();
      if (!cell) return this.message('Place fighters on your own grid.', 'bad');
      const err = placeError(this.state, this.me, this.mode.defId, cell.hx, cell.hy);
      if (err) {
        audio.ui('ui_error');
        return this.message(capital(err), 'bad');
      }
      this.issue({ type: 'hf_place', player: this.me, defId: this.mode.defId, hx: cell.hx, hy: cell.hy });
      audio.ui('ui_build');
      const def = HF_FIGHTERS[this.mode.defId];
      if (!shift || this.state.players[this.me].gold - def.cost < def.cost) this.setMode({ type: 'none' });
      return;
    }
    this.select(this.fighterAt()?.id ?? -1);
  }

  /** Your fighter nearest the cursor, within about a tile. */
  private fighterAt(): HfFighter | null {
    const g = this.world.pickGround(this.mouse.x, this.mouse.y);
    if (!g) return null;
    const x = g.x;
    const y = 64 - g.z;
    let best: HfFighter | null = null;
    let bd = 1.3;
    for (const f of this.state.hf!.players[this.me].fighters) {
      const e = this.state.entityById.get(f.entityId);
      const p = e?.alive ? { x: e.x, y: e.y } : gridToWorld(this.me, f.hx, f.hy);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /** Q: the commander's ability. Aaren's turret asks for a tile; Ruehnar's Ballad plays at once. */
  private useCommander(): void {
    const hp = this.state.hf!.players[this.me];
    if (hp.commander === 'none') return;
    if (this.mode.type === 'turret') return this.setMode({ type: 'none' });
    if (hp.commander === 'aaren') {
      const err = commanderError(this.state, this.me, 0, 0);
      if (err === 'already used this wave' || err === 'the match is over') {
        audio.ui('ui_error');
        return this.message(capital(err), 'bad');
      }
      this.select(-1);
      this.setMode({ type: 'turret' });
      this.message('Click a free tile on your grid for the Arcbolt Turret.', 'gold');
      return;
    }
    const err = commanderError(this.state, this.me);
    if (err) {
      audio.ui('ui_error');
      return this.message(capital(err), 'bad');
    }
    this.issue({ type: 'hf_commander', player: this.me });
    audio.ui('ui_confirm');
    this.message('Inspiring Ballad!', 'good');
  }

  private chooseBoon(id: string): void {
    const def = HF_BOON_BY_ID[id];
    if (def.targeted) {
      if (!this.state.hf!.players[this.me].fighters.length) return this.message('Place a fighter first: this boon goes to one fighter.', 'bad');
      this.select(-1);
      this.setMode({ type: 'boon', boonId: id });
      this.message(`${def.name}: click the fighter to receive it.`, 'gold', 6000);
      return;
    }
    this.issue({ type: 'hf_boon', player: this.me, boonId: id });
    audio.ui('ui_confirm');
    this.message(`${def.name}: ${def.description}`, 'good', 6000);
  }

  private setMode(m: Mode): void {
    this.mode = m;
    if (m.type === 'none') this.board.hideGhost();
    this.hudKey = '';
  }

  private togglePlace(defId: string): void {
    if (this.mode.type === 'place' && this.mode.defId === defId) return this.setMode({ type: 'none' });
    const def = HF_FIGHTERS[defId];
    if (this.state.players[this.me].gold < def.cost) {
      audio.ui('ui_error');
      return this.message(`Not enough gold for ${def.name} (${def.cost}).`, 'bad');
    }
    this.select(-1);
    this.setMode({ type: 'place', defId });
    audio.ui('ui_select');
  }

  private select(id: number): void {
    this.selected = id;
    if (id >= 0) this.setMode({ type: 'none' });
    this.hudKey = '';
  }

  private selectedFighter(): HfFighter | null {
    if (this.selected < 0) return null;
    const f = this.state.hf!.players[this.me].fighters.find((x) => x.id === this.selected);
    if (!f) this.selected = -1;
    return f ?? null;
  }

  private buyMiner(): void {
    this.issue({ type: 'hf_miner', player: this.me });
    audio.ui('ui_click');
  }

  private ready(): void {
    const hf = this.state.hf!;
    if (hf.phase !== 'build') return;
    if (hf.players[this.me].ready) return;
    this.issue({ type: 'hf_ready', player: this.me });
    audio.ui('ui_confirm');
    // The computer is ready as soon as you are: no waiting on a bot.
    for (const b of this.bots) this.issue({ type: 'hf_ready', player: b.player });
  }

  private upgradeSelected(): void {
    const f = this.selectedFighter();
    if (!f) return;
    const to = HF_FIGHTERS[f.defId].upgradeTo;
    const err = upgradeError(this.state, this.me, f.id);
    if (err || !to) {
      audio.ui('ui_error');
      return this.message(capital(err ?? 'fully upgraded'), 'bad');
    }
    this.issue({ type: 'hf_upgrade', player: this.me, fighterId: f.id, to });
    audio.ui('ui_build');
  }

  private sellSelected(): void {
    const f = this.selectedFighter();
    if (!f) return;
    if (this.state.hf!.phase !== 'build') return this.message('Sell during the build phase.', 'bad');
    this.issue({ type: 'hf_sell', player: this.me, fighterId: f.id });
    this.select(-1);
    audio.ui('ui_click');
  }

  // ── World overlays ────────────────────────────────────────────────────────

  private updateGhost(): void {
    if (this.mode.type !== 'place' && this.mode.type !== 'turret') return;
    const cell = this.hoverGrid();
    if (!cell) return this.board.hideGhost();
    if (this.mode.type === 'turret') return this.board.showGhost(cell.hx, cell.hy, !commanderError(this.state, this.me, cell.hx, cell.hy));
    const ok = !placeError(this.state, this.me, this.mode.defId, cell.hx, cell.hy);
    this.board.showGhost(cell.hx, cell.hy, ok);
  }

  private updateSelectionRing(): void {
    const f = this.selectedFighter();
    if (!f) return this.board.select(null);
    const e = this.state.entityById.get(f.entityId);
    const p = e?.alive ? e : gridToWorld(this.me, f.hx, f.hy);
    this.board.select(p.x, p.y);
  }

  private screenPos(x: number, y: number, h = 1.5): { x: number; y: number } | null {
    const scene = this.world.scene;
    const cam = scene.activeCamera;
    if (!cam) return null;
    const eng = this.world.engine;
    const p = Vector3.Project(toWorld(x, y, h), Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(eng.getRenderWidth(), eng.getRenderHeight()));
    const k = eng.getRenderingCanvasClientRect();
    if (!k) return null;
    return { x: (p.x / eng.getRenderWidth()) * k.width + k.left, y: (p.y / eng.getRenderHeight()) * k.height + k.top };
  }

  private floatText(x: number, y: number, text: string): void {
    const el = document.createElement('div');
    el.className = 'hf-float';
    el.textContent = text;
    this.root.appendChild(el);
    this.floaters.push({ el, x, y, t: 0 });
    if (this.floaters.length > 40) this.floaters.shift()!.el.remove();
  }

  private updateFloaters(dt: number): void {
    this.floaters = this.floaters.filter((f) => {
      f.t += dt;
      if (f.t > 1.4) {
        f.el.remove();
        return false;
      }
      const p = this.screenPos(f.x, f.y, 2 + f.t * 1.5);
      if (p) {
        f.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
        f.el.style.opacity = String(Math.min(1, 2.2 - f.t * 1.6));
      }
      return true;
    });
  }

  // ── HUD ───────────────────────────────────────────────────────────────────

  private buildHud(): void {
    const me = this.state.players[this.me];
    const foe = this.state.players[1 - this.me];
    const roster = HF_ROSTER[me.faction];
    this.root.innerHTML = `
      <div class="hf-top">
        <div class="hf-panel hf-res">
          <span class="gold" title="Gold: buys fighters, upgrades and miners">◆ <b id="hfGold"></b></span>
          <span title="Income: paid at the end of every wave">Income <b id="hfIncome"></b></span>
          <span class="shard" title="Shards: buy raiders and Bastion upgrades. Your miners produce them.">◈ <b id="hfShards"></b></span>
          <span title="Miners: each makes about one shard every 10 seconds">Miners <b id="hfMiners"></b></span>
        </div>
        <div class="hf-panel hf-wave">
          <div class="hf-wavename" id="hfWaveName"></div>
          <div class="hf-phase" id="hfPhase"></div>
          <button class="wc-btn hf-ready" id="hfReady" title="Start the wave now (R)">Ready (R)</button>
        </div>
        <div class="hf-panel hf-foe">
          <div class="hf-foehead"><img src="${iconUrl('crest_' + foe.faction)}" alt=""> Computer · ${FACTIONS[foe.faction].name}</div>
          <div id="hfFoe"></div>
        </div>
      </div>
      <div class="hf-bastions">
        <div class="hf-bar mine"><span>Your Bastion</span><i id="hfMyHp"></i><em id="hfMyHpT"></em></div>
        <div class="hf-bar theirs"><span>Enemy Bastion</span><i id="hfFoeHp"></i><em id="hfFoeHpT"></em></div>
      </div>
      <div class="hf-left hf-panel" id="hfPreview"></div>
      <div class="hf-boons hf-panel" id="hfBoons" style="display:none"></div>
      <div class="hf-msgs" id="hfMsgs"></div>
      <div class="hf-bottom">
        <div class="hf-panel hf-value">
          <div class="hf-h">Army value</div>
          <div class="hf-valbar"><i id="hfValFill"></i><b id="hfValMark"></b></div>
          <div class="hf-valtext" id="hfValText"></div>
        </div>
        <div class="hf-panel hf-build">
          <div class="hf-h">Fighters <small>1–6 · Shift-click to keep placing</small></div>
          <div class="hf-cards">${roster.map((id, i) => this.fighterCard(HF_FIGHTERS[id], i + 1)).join('')}</div>
        </div>
        <div class="hf-panel hf-cmd" id="hfCmd"></div>
        <div class="hf-panel hf-side" id="hfSide"></div>
        <div class="hf-panel hf-raids">
          <div class="hf-h">Raiders <small>shards → enemy lane, +income</small></div>
          <div class="hf-raidgrid">${HF_RAIDERS.map((r) => `<button class="hf-raid" data-raid="${r.id}" title="${r.name}: ${r.description} ${r.hp} HP, ${r.dps} DPS${r.count > 1 ? ' each' : ''}.">
            <img src="${iconUrl(HF_ARCHETYPES[r.creature].model)}" alt="" onerror="this.style.visibility='hidden'">
            <span>${r.name}${r.count > 1 ? ' ×' + r.count : ''}</span><em>◈${r.shards} · +${r.income}</em></button>`).join('')}</div>
          <div class="hf-queued" id="hfQueued"></div>
        </div>
      </div>
      <button class="wc-btn alt hf-menu" id="hfMenu" title="Menu (F10)">Menu</button>
      <div class="hf-help" id="hfHelp">WASD pan · wheel zoom · Tab other lane · Space your lane · Q commander · M miner · U upgrade · X sell · R ready · P pause</div>`;
    const q = (id: string) => this.root.querySelector<HTMLElement>('#' + id)!;
    for (const id of ['hfGold', 'hfIncome', 'hfShards', 'hfMiners', 'hfWaveName', 'hfPhase', 'hfReady', 'hfFoe', 'hfMyHp', 'hfMyHpT', 'hfFoeHp', 'hfFoeHpT', 'hfPreview', 'hfMsgs', 'hfValFill', 'hfValMark', 'hfValText', 'hfSide', 'hfQueued', 'hfCmd', 'hfBoons']) this.el[id] = q(id);
    q('hfReady').onclick = () => this.ready();
    q('hfMenu').onclick = () => this.openPauseMenu();
    this.root.querySelectorAll<HTMLElement>('[data-fighter]').forEach((b) => (b.onclick = () => this.togglePlace(b.dataset.fighter!)));
    this.root.querySelectorAll<HTMLElement>('[data-raid]').forEach((b) => (b.onclick = () => {
      this.issue({ type: 'hf_raid', player: this.me, raiderId: b.dataset.raid! });
      audio.ui('ui_click');
    }));
    // Panels that are rebuilt as numbers change act on press, through one listener per panel, so a click is never
    // lost to a rebuild between press and release.
    const onPress = (panel: HTMLElement, fn: (t: HTMLElement) => void) =>
      panel.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        const t = (ev.target as HTMLElement).closest<HTMLElement>('button');
        if (t) fn(t);
      });
    onPress(this.el.hfSide, (t) => {
      if (t.id === 'hfUp') this.upgradeSelected();
      else if (t.id === 'hfSell') this.sellSelected();
      else if (t.id === 'hfMiner') this.buyMiner();
      else if (t.dataset.bastion) {
        this.issue({ type: 'hf_bastion', player: this.me, track: t.dataset.bastion as 'attack' | 'walls' });
        audio.ui('ui_click');
      }
    });
    onPress(this.el.hfCmd, (t) => t.id === 'hfQ' && this.useCommander());
    onPress(this.el.hfBoons, (t) => t.dataset.boon && this.chooseBoon(t.dataset.boon));
    // Clicks on the HUD never reach the canvas.
    this.root.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button, .hf-panel')) e.stopPropagation();
    });
  }

  private fighterCard(d: HfFighterDef, key: number): string {
    const up = d.upgradeTo ? HF_FIGHTERS[d.upgradeTo] : null;
    const tip = `${d.name} (tier ${d.tier}): ${d.description} ${d.hp} HP, ${Math.round(d.damage / d.interval)} DPS, ${DAMAGE_NAMES[d.damageType]} damage, ${ARMOR_NAMES[d.armor]} armor, range ${d.range}.${up ? ` Upgrades to ${up.name} for ${up.cost}.` : ''}`;
    return `<button class="hf-card" data-fighter="${d.id}" title="${tip}">
      <img src="${iconUrl(d.base)}" alt="" onerror="this.style.visibility='hidden'"><kbd>${key}</kbd>
      <span>${d.name}</span><em>◆${d.cost}</em></button>`;
  }

  private updateHud(): void {
    const s = this.state;
    const hf = s.hf!;
    const me = s.players[this.me];
    const hp = hf.players[this.me];
    const foeP = s.players[1 - this.me];
    const foe = hf.players[1 - this.me];
    const e = this.el;
    e.hfGold.textContent = String(Math.floor(me.gold));
    e.hfIncome.textContent = String(Math.floor(hp.income));
    e.hfShards.textContent = String(hp.shards);
    e.hfMiners.textContent = String(hp.miners);
    const w = HF_WAVES[hf.wave - 1];
    e.hfWaveName.textContent = `Wave ${hf.wave}/${HF.WAVE_COUNT} · ${w.name}${w.boss ? ' · Boss' : ''}`;
    if (hf.phase === 'build') {
      e.hfPhase.textContent = `Build phase · ${secs(hf.phaseEnd - s.tick)}s`;
      e.hfPhase.className = 'hf-phase build';
    } else if (hf.phase === 'battle') {
      const left = [...hf.creatures.values()].filter((c) => c.lane === this.me).length;
      e.hfPhase.textContent = `Battle · ${left} in your lane${hf.hasted ? ' · creatures hasted!' : ''}`;
      e.hfPhase.className = 'hf-phase battle';
    } else e.hfPhase.textContent = '';
    (e.hfReady as HTMLButtonElement).disabled = hf.phase !== 'build' || hp.ready;
    e.hfReady.textContent = hp.ready ? 'Ready ✓' : 'Ready (R)';

    const bar = (fill: HTMLElement, text: HTMLElement, id: number) => {
      const b = s.entityById.get(id);
      const k = b ? Math.max(0, b.hp / b.maxHp) : 0;
      fill.style.width = `${k * 100}%`;
      text.textContent = b ? `${Math.ceil(Math.max(0, b.hp))} / ${b.maxHp}` : '';
    };
    bar(e.hfMyHp, e.hfMyHpT, hp.bastionId);
    bar(e.hfFoeHp, e.hfFoeHpT, foe.bastionId);

    const value = fighterValue(hp);
    const rec = recommendedValue(s, this.me);
    const max = Math.max(value, rec) * 1.25 || 1;
    e.hfValFill.style.width = `${(value / max) * 100}%`;
    e.hfValFill.className = value >= rec ? 'ok' : value >= rec * 0.85 ? 'close' : 'low';
    e.hfValMark.style.left = `${(rec / max) * 100}%`;
    e.hfValText.innerHTML = `<b>${value}</b> of <b>${rec}</b> recommended for wave ${hf.wave}`;

    // Things that change rarely: rebuild only when their inputs change.
    const sel = this.selectedFighter();
    const key = [hp.abilityWave, hp.turretAt ? 1 : 0, hp.boon, foe.boon, hf.boonOffer.length, this.mode.type, hf.phase, hf.wave, Math.floor(me.gold), hp.shards, hp.miners, hp.fighters.length, sel?.id, sel?.defId, this.mode.type === 'place' ? this.mode.defId : '', hp.bastionLevels.attack, hp.bastionLevels.walls, hp.raidsNow.length, hp.raidsNext.length, foe.fighters.length, foe.income, foe.shards, foe.miners, foeP.gold > 0].join('|');
    if (key === this.hudKey) return;
    this.hudKey = key;

    this.root.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach((b) => {
      const d = HF_FIGHTERS[b.dataset.fighter!];
      b.classList.toggle('poor', me.gold < d.cost);
      b.classList.toggle('active', this.mode.type === 'place' && this.mode.defId === d.id);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-raid]').forEach((b) => {
      const r = HF_RAIDERS.find((x) => x.id === b.dataset.raid)!;
      b.classList.toggle('poor', hp.shards < r.shards);
    });
    const raidName = (id: string) => HF_RAIDERS.find((r) => r.id === id)?.name ?? id;
    const q = [...hp.raidsNow.map((r) => raidName(r)), ...hp.raidsNext.map((r) => raidName(r) + ' (next wave)')];
    e.hfQueued.textContent = q.length ? `Sending: ${q.join(', ')}` : '';

    const foeCmd = foe.commander === 'none' ? 'no commander' : HF_COMMANDERS[foe.commander].name;
    e.hfFoe.innerHTML = `<div>Army value <b>${fighterValue(foe)}</b> · Income <b>${Math.floor(foe.income)}</b></div>
      <div>Miners <b>${foe.miners}</b> · Shards saved <b class="shard">${foe.shards}</b>${foe.shards >= 60 ? ' <span class="warn">raid likely</span>' : ''}</div>
      <div>Commander <b>${foeCmd}</b>${foe.boon ? ` · Boon <b>${HF_BOON_BY_ID[foe.boon].name}</b>` : ''}</div>`;
    e.hfCmd.innerHTML = this.commanderHtml();
    const offer = hf.boonOffer.length && !hp.boon;
    e.hfBoons.style.display = offer ? '' : 'none';
    const boonKey = `${hf.boonOffer.join()}|${hp.boon}|${this.mode.type === 'boon' ? this.mode.boonId : ''}`;
    if (offer && boonKey !== this.boonKey) {
      this.boonKey = boonKey;
      e.hfBoons.innerHTML = `<div class="hf-h">Wave ${BOON_WAVE} boon <small>keep one · picked for you when the battle starts</small></div>
        ${hf.boonOffer.map((id) => {
          const b = HF_BOON_BY_ID[id];
          const active = this.mode.type === 'boon' && this.mode.boonId === id;
          return `<button class="hf-boon ${active ? 'active' : ''}" data-boon="${id}"><b>${b.name}</b><span>${b.description}</span>${b.targeted ? '<em>Choose a fighter</em>' : ''}</button>`;
        }).join('')}`;
    }

    e.hfSide.innerHTML = sel ? this.selectedHtml(sel) : this.economyHtml();

    e.hfPreview.innerHTML = this.previewHtml();
  }

  private economyHtml(): string {
    const hf = this.state.hf!;
    const hp = hf.players[this.me];
    const me = this.state.players[this.me];
    const lv = hp.bastionLevels;
    const bCost = HF.BASTION_UPGRADE_COST;
    const build = hf.phase === 'build';
    return `<div class="hf-h">Economy</div>
      <button class="hf-act ${me.gold < HF.MINER_COST || hp.miners >= HF.MINER_CAP ? 'poor' : ''}" id="hfMiner" title="A miner makes shards for the rest of the match. Shards buy raiders, which raise your income.">
        <b>Hire Miner (M)</b><em>◆${HF.MINER_COST} · ${hp.miners}/${HF.MINER_CAP}</em></button>
      <div class="hf-h">Bastion <small>build phase only</small></div>
      <button class="hf-act ${!build || hp.shards < bCost || lv.attack >= HF.BASTION_MAX_LEVEL ? 'poor' : ''}" data-bastion="attack" title="+${Math.round(HF.BASTION_ATTACK_PER_LEVEL * 100)}% Bastion damage per level, and +income.">
        <b>Ballistae ${lv.attack}/${HF.BASTION_MAX_LEVEL}</b><em>◈${bCost}</em></button>
      <button class="hf-act ${!build || hp.shards < bCost || lv.walls >= HF.BASTION_MAX_LEVEL ? 'poor' : ''}" data-bastion="walls" title="+${Math.round(HF.BASTION_WALLS_PER_LEVEL * 100)}% Bastion health per level, and +income.">
        <b>Walls ${lv.walls}/${HF.BASTION_MAX_LEVEL}</b><em>◈${bCost}</em></button>`;
  }

  private commanderHtml(): string {
    const hf = this.state.hf!;
    const hp = hf.players[this.me];
    if (hp.commander === 'none') return '<div class="hf-h">No commander</div>';
    const c = HF_COMMANDERS[hp.commander];
    const used = hp.abilityWave === hf.wave;
    let status: string;
    if (used) status = hp.turretAt ? 'Turret set: goes up with the battle' : 'Used this wave';
    else if (c.active.when === 'battle' && hf.phase !== 'battle') status = 'Ready in the battle';
    else status = this.mode.type === 'turret' ? 'Click a tile…' : 'Ready';
    const extra = hp.commander === 'aaren' ? ` ${turretDef(hf.wave).description}` : '';
    return `<div class="hf-sel"><img src="${iconUrl(hp.commander)}" alt="" onerror="this.style.visibility='hidden'"><div><b>${c.name}</b><small>${c.title}</small></div></div>
      <div class="hf-desc">${c.passive}</div>
      <button class="hf-act ${used || status === 'Ready in the battle' ? 'poor' : ''} ${this.mode.type === 'turret' ? 'active' : ''}" id="hfQ" title="${c.active.description}${extra}"><b>${c.active.name} (Q)</b><em class="hf-status">${status}</em></button>`;
  }

  private selectedHtml(f: HfFighter): string {
    const d = HF_FIGHTERS[f.defId];
    const up = d.upgradeTo ? HF_FIGHTERS[d.upgradeTo] : null;
    const me = this.state.players[this.me];
    const build = this.state.hf!.phase === 'build';
    const refund = sellRefund(this.state, f);
    return `<div class="hf-sel"><img src="${iconUrl(d.base)}" alt="" onerror="this.style.visibility='hidden'"><div><b>${d.name}</b><small>Tier ${d.tier} · value ${f.invested}</small></div></div>
      <div class="hf-stats">${d.hp} HP · ${Math.round(d.damage / d.interval)} DPS · range ${d.range}<br>${DAMAGE_NAMES[d.damageType]} damage · ${ARMOR_NAMES[d.armor]} armor</div>
      <div class="hf-desc">${d.description}</div>
      ${f.boon ? `<div class="hf-desc gold">Boon: ${HF_BOON_BY_ID[f.boon].name}</div>` : ''}
      ${up ? `<button class="hf-act ${me.gold < up.cost ? 'poor' : ''}" id="hfUp" title="${up.name}: ${up.hp} HP, ${Math.round(up.damage / up.interval)} DPS. ${up.description}"><b>Upgrade (U) → ${up.name}</b><em>◆${up.cost}</em></button>` : '<div class="hf-desc">Fully upgraded.</div>'}
      <button class="hf-act ${build ? '' : 'poor'}" id="hfSell" title="${refund === f.invested ? 'Full refund: placed this build phase.' : 'Half refund.'}"><b>Sell (X)</b><em>+◆${refund}</em></button>`;
  }

  private previewHtml(): string {
    const hf = this.state.hf!;
    const w = HF_WAVES[hf.wave - 1];
    const next = HF_WAVES[hf.wave];
    const groups = w.groups.map((g) => {
      const a = HF_ARCHETYPES[g.creature];
      const tags = [ARMOR_NAMES[a.armor], DAMAGE_NAMES[a.damageType], a.flying ? 'Flying' : a.range >= 2.6 ? 'Ranged' : 'Melee'].join(' · ');
      return `<div class="hf-grp" title="${a.description}"><img src="${iconUrl(a.model)}" alt=""${a.tint ? ` style="box-shadow:0 0 0 2px ${a.tint}, inset 0 0 12px ${a.tint}"` : ''} onerror="this.style.visibility='hidden'"><div><b>${g.count}× ${a.name}</b><small>${tags}</small></div></div>`;
    });
    return `<div class="hf-h">${hf.phase === 'battle' ? 'This wave' : 'Next wave'}: ${hf.wave}${w.boss ? ' <span class="warn">Boss</span>' : ''}</div>
      ${groups.join('')}<div class="hf-tip">${w.tip}</div>
      ${next ? `<div class="hf-after">Then wave ${next.wave}: ${next.name}${next.boss ? ' (boss)' : ''}</div>` : '<div class="hf-after">Final wave.</div>'}`;
  }

  message(text: string, kind: 'good' | 'bad' | 'gold' | '' = '', ms = 4000): void {
    const el = document.createElement('div');
    el.className = `msg ${kind}`;
    el.textContent = text;
    el.style.animationDuration = `${ms}ms`;
    const box = this.el.hfMsgs;
    if (!box) return;
    box.appendChild(el);
    while (box.children.length > 5) box.firstElementChild!.remove();
    setTimeout(() => el.remove(), ms);
  }

  // ── Pause menu ────────────────────────────────────────────────────────────

  private openPauseMenu(): void {
    if (this.pauseEl || this.ended) return;
    this.paused = true;
    const o = document.createElement('div');
    o.className = 'overlay dim';
    o.innerHTML = `<div class="card wc-frame" style="max-width:520px"><div class="title" style="font-size:28px">Game Paused</div>
      <div class="hf-howto">
        <p><b>Goal</b>: outlast the other Bastion. ${HF.WAVE_COUNT} waves come down both lanes; every creature that reaches your Bastion hurts it and gives part of its gold to your opponent.</p>
        <p><b>Build</b>: place fighters on your grid between waves (1–6). They fight on their own and stand back up each wave. Click one to upgrade (U) or sell (X); selling in the same build phase refunds everything.</p>
        <p><b>Economy</b>: income is paid after every wave. Miners (M) make shards. Shards send raiders into the enemy lane, and each raider raises your income for good.</p>
        <p><b>Value</b>: the bar shows your army against what the coming wave calls for.</p>
        <p><b>Commander</b>: a lasting perk, plus an ability once per wave (Q). <b>Boon</b>: after wave ${BOON_WAVE} both players choose one of the same three.</p>
      </div>
      <div class="startRow"><button class="wc-btn" id="resume">Resume</button><button class="wc-btn alt" id="quit">Surrender</button></div></div>`;
    this.ui.appendChild(o);
    this.pauseEl = o;
    o.querySelector<HTMLButtonElement>('#resume')!.onclick = () => this.closePauseMenu();
    o.querySelector<HTMLButtonElement>('#quit')!.onclick = () => {
      this.closePauseMenu();
      this.onQuit();
    };
  }

  private closePauseMenu(): void {
    this.pauseEl?.remove();
    this.pauseEl = null;
    this.paused = false;
    this.world.engine.getRenderingCanvas()?.focus();
  }

  dispose(): void {
    this.world.scene.onBeforeRenderObservable.removeCallback(this.renderObserver);
    this.disposers.forEach((d) => d());
    this.entities.dispose();
    this.board.dispose();
    this.floaters.forEach((f) => f.el.remove());
    this.pauseEl?.remove();
    this.root.remove();
  }
}

function capital(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) + '.' : s;
}

