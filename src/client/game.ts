// Local match controller: fixed 20 Hz simulation with render interpolation, input, targeting and HUD wiring.
import { commanderCost, refrainCone, skillUpError, summonError } from '../sim/champions';
import { Matrix, Mesh, MeshBuilder, Vector3 } from '@babylonjs/core';
import { BUILDINGS, CHAMPIONS, DOCTRINES, FACTIONS, KEYSTONES, PLANES, UNITS, factionBuildings } from '../content';
import * as C from '../sim/constants';
import { canTarget } from '../sim/combat';
import { armoryCost, armoryError, buildError, queueError, buildingAt, canPlace, defaultLane, doctrineCost, doctrineError, tierUnlockCost, upgradeError } from '../sim/economy';
import { BUILD_COLS, BUILD_ROWS, CELL, GRID_ORIGIN, MANIFEST_SITES, MAP_H, MAP_W, isBuildable, worldToCell } from '../sim/map';
import { Bot } from '../sim/bot';
import { queueCommand, step } from '../sim/sim';
import type { Link } from './net/link';
import { escapeHtml } from './net/protocol';
import { NetSession, restore } from './net/session';
import { createMatch, popCap, popUsed } from '../sim/state';
import type { Command, Entity, GameEvent, Lane, MatchConfig, MatchState } from '../sim/types';
import { audio } from './audio';
import { BATTLE_TRACKS, battlePlaylist } from './music';
import { Hud, fmtTime, CARD } from './hud';
import { SoundDirector } from './sounds';
import { cameraSettings, qualitySetting } from './settings';
import { Minimap } from './minimap';
import type { AssetLibrary } from './render/assets';
import { EntityView, cellWorld } from './render/entities';
import { FxView } from './render/fx';
import { DECALS, decal, mat } from './render/placeholders';
import { toWorld, type World } from './render/world';

type Mode = { type: 'none' } | { type: 'build'; defId: string } | { type: 'cast'; slot: number } | { type: 'keystone' };

export interface MatchSummary {
  state: MatchState;
  config: MatchConfig;
}

const CAMERA_KEYS = new Set(['w', 'a', 's', 'd']);

export class Game {
  readonly state: MatchState;
  private bots: Bot[] = [];
  /** This machine's player: 0, or 1 when joining someone else's online game. */
  private readonly me: number;
  /** Online match session (null against the computer, or after the other player left). */
  private net: NetSession | null = null;
  /** When the simulation started waiting for the other player's turn (-1 when not waiting). */
  private stallSince = -1;
  private entities: EntityView;
  private fx: FxView;
  private hud: Hud;
  private minimap: Minimap;
  private awaitingOrder = true;
  private speed = 1;
  private paused = false;
  private acc = 0;
  private mode: Mode = { type: 'none' };
  private mouse = { x: 0, y: 0, inside: false };
  private hoverGround: Vector3 | null = null;
  private hoverEntity = -1;
  private keys = new Set<string>();
  private camVel = { x: 0, z: 0 };
  private zoomGoal = 13.5;
  private camLocked = false;
  /** Middle-mouse drag: the ground point grabbed when the button went down. */
  private drag: Vector3 | null = null;
  private ghost: Mesh;
  private rangeRing: Mesh;
  private aoeDisc: Mesh;
  /** Cone preview for direction skills (Lore's Refrain), rebuilt when its range or angle changes. */
  private conePreview: Mesh | null = null;
  private coneKey = '';
  private disposers: Array<() => void> = [];
  private ended = false;
  /** Highest tier the "you can afford it" message has been shown for. */
  private tierNudged = 1;
  private renderObserver: () => void;
  private sounds: SoundDirector;
  private floaters: Array<{ el: HTMLElement; x: number; y: number; t0: number }> = [];
  private ui: HTMLElement;
  private ghostTip: HTMLElement;
  /** Whether the building ghost is on a legal spot (drives the build cursor). */
  private placeOk = true;
  private idleGoldSince = -1;
  private lastNag = -1e9;
  private lastLowHp = -1e9;
  private lastTowerWarn = -1e9;
  private lastShakeSound = 0;
  /** Commander and duo: the computer plays the half of your side you don't (the champion, or the base). */
  private partner: Bot | null = null;
  private partnerTick = -1;
  /** What you steer yourself: the champion's orders, its talents and skill points, and the base. */
  readonly control = { hero: true, progress: true, economy: true };
  private lastNoControl = -1e9;
  private anchorLabel: HTMLElement;
  /** Auto quality: slow frames counted over a sliding few seconds. */
  private perf = { t: 0, frames: 0, slow: 0 };

  constructor(
    private world: World,
    assets: AssetLibrary,
    ui: HTMLElement,
    readonly config: MatchConfig,
    private onEnd: (summary: MatchSummary) => void,
    private onPauseMenu: (tab?: 'menu' | 'help') => void,
    online?: { link: Link; me: number; names: [string, string] },
  ) {
    this.me = online?.me ?? 0;
    this.ui = ui;
    this.zoomGoal = world.zoom;
    this.ghostTip = document.createElement('div');
    this.ghostTip.id = 'ghostTip';
    ui.appendChild(this.ghostTip);
    this.state = createMatch(config);
    config.players.forEach((p, i) => {
      if (p.isBot) this.bots.push(new Bot(i, config.seed, p.botDifficulty ?? 'normal'));
    });
    const me = this.state.players[this.me];
    const duo = this.state.mode === 'duo' ? config.duoRole ?? 'hero' : null;
    if (this.state.mode === 'commander') {
      this.control.hero = false; // the commander fights on its own; you summon it and pick its talents
      this.partner = new Bot(this.me, config.seed + 11, 'hard', { economy: false, champion: true, talents: false });
    } else if (duo === 'hero') {
      this.control.economy = false;
      this.partner = new Bot(this.me, config.seed + 11, 'hard', { economy: true, champion: false, talents: false });
    } else if (duo === 'base') {
      this.control.hero = this.control.progress = false;
      this.partner = new Bot(this.me, config.seed + 11, 'hard', { economy: false, champion: true, talents: true });
    }
    world.setLowQuality(qualitySetting() === 'low');
    this.anchorLabel = document.createElement('div');
    this.anchorLabel.className = 'anchor-label';
    ui.appendChild(this.anchorLabel);
    this.entities = new EntityView(world, assets, me.team);
    this.fx = new FxView(world.scene, this.entities);
    this.hud = new Hud(ui, me, {
      selectBlueprint: (id) => this.toggleBlueprint(id),
      castSlot: (s) => this.beginCast(s),
      skillUp: (s) => this.skillUp(s),
      tierUnlock: () => this.tierUnlock(),
      armory: (k) => this.research(k),
      upgrade: (id) => this.upgrade(id),
      sell: (id) => this.sell(id),
      toggleLane: (id) => this.toggleLane(id),
      togglePause: (id) => {
        const b = me.buildings.find((x) => x.id === id);
        if (b && !this.notMine('economy')) this.issue({ type: 'pause_building', player: this.me, buildingId: id, paused: !b.paused });
      },
      keystone: () => this.notMine('economy') || this.setMode(this.mode.type === 'keystone' ? { type: 'none' } : { type: 'keystone' }),
      talent: (c) => this.notMine('progress') || this.issue({ type: 'talent_pick', player: this.me, choice: c }),
      doctrine: (id) => this.buyDoctrine(id),
      anchorBuff: (c) => this.issue({ type: 'anchor_buff', player: this.me, choice: c }),
      setSpeed: (s) => {
        if (!this.net) this.speed = s;
      },
      togglePauseGame: () => this.togglePause(),
      showHelp: () => this.onPauseMenu('help'),
      showMenu: () => this.onPauseMenu('menu'),
      centerHero: () => {
        const c = this.state.entityById.get(me.championEntity)!;
        this.centerOn(c.x, c.y);
        this.inspect(-1);
      },
      deselect: () => this.selectBuilding(-1),
      baseView: () => this.baseView(),
      recall: () => this.recall(),
      summon: () => this.summon(),
    });
    this.hud.setControl(this.control, this.state.mode, duo);
    this.sounds = new SoundDirector(me.team, (x, y) => {
      this.minimap.ping(x, y);
      this.hud.message('Your base is under attack!', 'bad');
    });
    // Same order for both players (from the shared seed); online, the match clock also picks the track and second.
    audio.setPlaylist(battlePlaylist(config.seed), online ? BATTLE_TRACKS : null);
    this.minimap = new Minimap(this.hud.minimapSlot, me.team, (x, y, button) => {
      if (button === 2) {
        if (!this.notMine('hero')) this.issue({ type: 'move', player: this.me, x, y, queue: false });
      }
      else this.centerOn(x, y);
    });

    const scene = world.scene;
    this.ghost = MeshBuilder.CreateBox('ghost', { width: 2 * CELL * 0.95, depth: 2 * CELL * 0.95, height: 0.5 }, scene);
    this.ghost.isPickable = false;
    this.ghost.isVisible = false;
    this.rangeRing = decal(scene, 'range', DECALS.castRange, '#ffe36b', 2, 0.85);
    this.aoeDisc = decal(scene, 'aoe', DECALS.telegraphCircle, '#ffe36b', 2, 0.9);
    world.gridMeshes.forEach((m) => m.setEnabled(false)); // shown while placing a building

    this.bindInput();
    if (online) this.goOnline(online.link, online.names);
    const spawn = this.state.entityById.get(me.championEntity)!;
    this.centerOn(spawn.x + 8, spawn.y + 6);
    if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = this; // screenshots and debugging
    this.renderObserver = () => this.frame();
    world.scene.onBeforeRenderObservable.add(this.renderObserver);
  }

  // ── Loop ──────────────────────────────────────────────────────────────────

  /** Announcements for the match clock: the sudden-death warning and its start, and the time limit. */
  private pacingCalls(): void {
    const t = this.state.tick;
    const me = this.state.players[this.me];
    // Tiers are bought, not timed: tell the player once when the next one becomes affordable.
    if (me.tier < 3 && t > C.PREP_TICKS + C.sec(30) && this.tierNudged < me.tier + 1 && me.gold >= tierUnlockCost(me)) {
      this.tierNudged = me.tier + 1;
      const n = me.tier + 1;
      const names = factionBuildings(me.faction).filter((b) => b.tier === n && b.kind !== 'keystone').map((b) => b.name);
      const extra = n === 2 ? ` and a ${UNITS[FACTIONS[me.faction].retinue[1]].name} for your champion's retinue` : ', and levels up your retinue';
      this.hud.message(`You can afford Tier ${n === 2 ? 'II' : 'III'}: press T (${tierUnlockCost(me)} gold) for ${names.join(', ')}${extra}.`, 'good');
      if (!this.ended) audio.ui('gold', 0.8);
      this.hud.tierReadyFlash();
    }
    if (t === C.ANCHOR_FIRST - C.sec(10)) this.hud.message('A Manifest Anchor lights up mid-map in 10 seconds: stand your champion in it to capture gold and a blessing.', 'gold');
    if (t === C.KEYSTONE_TIME) this.hud.message('Keystones can now be built (Tier III).', 'good');
    if (t === C.OVERTIME_START - C.sec(30)) this.hud.message('Sudden death in 30 seconds: structures will take more damage every minute.', 'bad');
    if (t === C.OVERTIME_START) {
      this.hud.message(`Sudden death! Structures take +${Math.round(C.OVERTIME_RAMP * 100)}% damage per minute (up to ×${1 + C.OVERTIME_MAX}). The match ends at ${fmtTime(C.MATCH_CAP_TICKS)}.`, 'bad');
      this.hud.announce('Sudden death', 'bad');
      audio.ui('horn');
    }
    if (t > C.OVERTIME_START && (t - C.OVERTIME_START) % C.sec(60) === 0) {
      const min = (t - C.OVERTIME_START) / C.sec(60) + 1;
      this.hud.message(`Sudden death: structures take +${Math.round(Math.min(C.OVERTIME_MAX, C.OVERTIME_RAMP * min) * 100)}% damage.`, 'bad');
    }
    if (t === C.MATCH_CAP_TICKS - C.sec(60)) this.hud.message('One minute left: the side with more Nexus health wins.', 'bad');
  }

  /** When your own structures send their troops, flash the wave dial and say how many went where. */
  private waveCue(): void {
    if (!this.state.events.some((ev) => ev.t === 'pulse')) return;
    const me = this.state.players[this.me];
    const lanes = [0, 0];
    for (const ev of this.state.events) {
      if (ev.t !== 'spawn') continue;
      const e = this.state.entityById.get(ev.id);
      if (e && e.kind === 'unit' && e.owner === this.me && !e.summoned && e.escort === undefined) lanes[e.lane]++;
    }
    const n = lanes[0] + lanes[1];
    if (!n) {
      const prod = me.buildings.some((b) => BUILDINGS[b.defId].kind === 'production' && b.completed && !b.paused);
      if (!prod && this.state.tick >= C.PREP_TICKS) this.hud.waveFlash('no troops!');
      return;
    }
    this.hud.waveFlash(`sent ${n} ▸`);
    audio.ui('bell', 0.35);
  }

  /** Gentle coaching for new players: unspent gold, a hurt champion, standing under enemy towers. */
  private coach(): void {
    const t = this.state.tick;
    if (t % 10 !== 0) return; // twice a second is plenty
    const me = this.state.players[this.me];
    const prodDefs = factionBuildings(me.faction).filter((d) => d.kind === 'production' && d.tier <= me.tier);
    const cheapest = Math.min(...prodDefs.map((d) => d.cost));
    const prodCount = me.buildings.filter((b) => BUILDINGS[b.defId].kind === 'production').length;
    const idle = t >= C.sec(4) && me.gold >= cheapest && (prodCount === 0 || me.gold >= Math.max(300, cheapest * 1.6));
    this.hud.nudgeBuild = idle;
    if (idle) {
      if (this.idleGoldSince < 0) this.idleGoldSince = t;
      if (t - this.idleGoldSince >= C.sec(prodCount === 0 ? 6 : 12) && t - this.lastNag >= C.sec(30)) {
        this.lastNag = t;
        this.hud.message(
          prodCount === 0
            ? 'Build a troop structure: press 5, then click anywhere on your base plaza.'
            : popUsed(this.state, this.me) >= popCap(me) - 6
              ? popCap(me) < C.POP_MAX
                ? `Army nearly full: build a house (R) for +${C.POP_PER_HOUSE} army cap.`
                : `${Math.floor(me.gold)} gold unspent: research Weapons (F) or Armor (V), or upgrade structures (U).`
              : `${Math.floor(me.gold)} gold unspent: more structures mean bigger waves (keys 5–0).`,
          'gold',
        );
      }
    } else this.idleGoldSince = -1;

    const champ = this.state.entityById.get(me.championEntity)!;
    if (!champ.alive) return;
    if (champ.hp < champ.maxHp * 0.3 && t - this.lastLowHp >= C.sec(20)) {
      this.lastLowHp = t;
      this.hud.message(`${CHAMPIONS[me.champion].name} is badly hurt: pull back to heal near your Nexus.`, 'bad');
      audio.ui('alarm', 0.35);
    }
    if (t - this.lastTowerWarn >= C.sec(25)) {
      const tower = this.state.entities.find(
        (e) => e.alive && e.kind === 'structure' && e.team !== me.team && e.damage > 0 && Math.hypot(e.x - champ.x, e.y - champ.y) <= e.range + e.radius + champ.radius,
      );
      if (tower && champ.hp < champ.maxHp * 0.75) {
        this.lastTowerWarn = t;
        this.hud.message('You are in range of an enemy tower: it hits champions hard. Let your troops go first.', 'bad');
      }
    }
  }

  private frame(): void {
    const raw = this.world.engine.getDeltaTime() / 1000;
    const dt = Math.min(0.1, raw);
    this.watchPerf(raw);
    if (this.net && !this.ended) {
      this.netFrame(dt);
      if (this.net && !this.state.result) audio.syncMusic(this.state.tick * C.DT);
    }
    else if (!this.awaitingOrder && !this.paused && !this.ended) {
      this.acc += dt * this.speed;
      let steps = 0;
      while (this.acc >= C.DT && steps < 8) {
        for (const bot of this.bots) for (const cmd of bot.think(this.state)) queueCommand(this.state, cmd);
        this.partnerThink();
        step(this.state);
        for (const ev of this.state.events) this.onEvent(ev);
        this.waveCue();
        this.pacingCalls();
        this.coach();
        this.acc -= C.DT;
        steps++;
        if (this.state.result) break;
      }
    }
    const alpha = this.paused ? 1 : Math.min(1, this.acc / C.DT);
    this.panCamera(dt);
    this.world.tickShake(dt);
    this.updateHover();
    this.entities.selectedBuilding = this.hud.selectedBuilding;
    this.entities.selectedEntity = this.hud.selectedBuilding >= 0 ? -1 : this.hud.inspected >= 0 ? this.hud.inspected : this.state.players[this.me].championEntity;
    const champ = this.state.entityById.get(this.state.players[this.me].championEntity);
    this.entities.lastHit = champ?.alive ? { x: champ.x, y: champ.y, damage: champ.damage * 0.9 } : null; // a little margin for armor
    this.entities.sync(this.state, alpha, this.paused ? 0 : dt, this.hoverEntity);
    this.fx.update(this.state, alpha, this.paused ? 0 : dt);
    this.updateIndicators();
    this.hud.update(this.state);
    const vr = this.viewRect();
    this.minimap.draw(this.state, vr);
    audio.listener = { x: (vr.x0 + vr.x1) / 2, y: (vr.y0 + vr.y1) / 2, hw: Math.abs(vr.x1 - vr.x0) / 2, hh: Math.abs(vr.y1 - vr.y0) / 2 };
    this.updateFloaters();
    this.updateAnchorLabel();
    if (this.state.result && !this.ended) {
      this.ended = true;
      setTimeout(() => this.onEnd({ state: this.state, config: this.config }), 1800);
    }
  }

  /** Auto quality: after four poor seconds in a row (under ~35 fps) switch to Low once and say so. */
  private watchPerf(raw: number): void {
    if (qualitySetting() !== 'auto' || this.world.lowQuality || this.paused || this.awaitingOrder || document.hidden) return;
    const p = this.perf;
    p.t += raw;
    p.frames++;
    if (p.t < 1) return;
    const fps = p.frames / p.t;
    p.t = p.frames = 0;
    p.slow = fps < 35 ? p.slow + 1 : 0;
    if (p.slow >= 4) {
      this.world.setLowQuality(true);
      this.hud.message('Frame rate was low: switched to Low graphics (F10 › Options to change).', 'gold', 8000);
    }
  }

  private onEvent(ev: GameEvent): void {
    this.fx.handle(ev, this.state);
    this.sounds.handle(ev, this.state);
    if (ev.t === 'hit' && ev.amount > 0) this.entities.flash(ev.id);
    const myTeam = this.state.players[this.me].team;
    switch (ev.t) {
      case 'gate_down': {
        const g = this.state.entityById.get(ev.id);
        if (g && ev.team !== myTeam) this.floatText(g.x, g.y, `+${C.GATE_BOUNTY}`, 'gold');
        if (g && ev.team === myTeam) this.minimap.ping(g.x, g.y);
        this.hud.message(ev.team === myTeam ? `Your ${ev.order ? 'inner' : 'outer'} ${ev.lane ? 'south' : 'north'} gate has fallen! Your Nexus loses ${Math.round(C.NEXUS_CHIP_GATE * 100)}%.` : `Enemy ${ev.order ? 'inner' : 'outer'} ${ev.lane ? 'south' : 'north'} gate destroyed! +${C.GATE_BOUNTY} gold, their Nexus −${Math.round(C.NEXUS_CHIP_GATE * 100)}%`, ev.team === myTeam ? 'bad' : 'good');
        this.hud.announce(ev.team === myTeam ? 'Gate lost' : 'Gate destroyed', ev.team === myTeam ? 'bad' : 'good');
        break;
      }
      case 'anchor_spawn':
        this.minimap.ping(ev.x, ev.y, '#e2b8ff');
        this.hud.message('A Manifest Anchor has appeared at the central crossing. Stand in it with your champion to capture.');
        break;
      case 'zone_warning': {
        const z = this.state.manifest!;
        const d = PLANES[z.plane];
        this.minimap.ping(z.x, z.y, d.color);
        this.hud.message(`${d.plane} grows coterminous! ${d.name} opens at the ${MANIFEST_SITES[z.site].name} in ${C.ZONE_WARNING / C.TICK_RATE} seconds: ${d.effect}.`, 'gold');
        break;
      }
      case 'zone_open': {
        const d = PLANES[this.state.manifest!.plane];
        this.hud.announce(`${d.plane}: ${d.name}`, 'good');
        break;
      }
      case 'zone_surge':
        this.hud.message(`${PLANES[this.state.manifest!.plane].plane} surges: the zone grows and its effects strengthen for the last ${C.ZONE_SURGE / C.TICK_RATE} seconds.`, 'gold');
        break;
      case 'zone_close':
        this.hud.message('The manifest zone fades.');
        break;
      case 'anchor_captured':
        this.hud.message(ev.team === myTeam ? `Anchor captured! +${C.ANCHOR_GOLD} gold: choose a blessing.` : 'The enemy captured the Manifest Anchor.', ev.team === myTeam ? 'good' : 'bad');
        audio.ui(ev.team === myTeam ? 'jingle_good' : 'jingle_bad', 0.7);
        break;
      case 'structure_down': {
        const nexus = this.state.entities.find((n) => n.structureType === 'nexus' && n.team === ev.team);
        if (nexus && ev.chip > 0) this.floatText(nexus.x, nexus.y, `−${ev.chip}`, ev.team === myTeam ? 'bad' : 'gold');
        this.world.shake(ev.kind === 'gate' ? 0.9 : 0.5);
        if (ev.kind === 'tower') this.hud.message(ev.team === myTeam ? 'One of your towers fell: your Nexus is weakened.' : 'Enemy tower destroyed: their Nexus is weakened.', ev.team === myTeam ? 'bad' : 'good');
        break;
      }
      case 'keystone':
        this.world.shake(1.1);
        this.hud.announce(KEYSTONES[ev.faction].name, ev.team === myTeam ? 'good' : 'bad');
        audio.ui('horn', ev.team === myTeam ? 0.9 : 0.6);
        this.minimap.ping(ev.x, ev.y, ev.team === myTeam ? '#ffe36b' : '#ff6a5a');
        this.hud.message(ev.team === myTeam ? `${KEYSTONES[ev.faction].name}!` : `The enemy unleashes ${KEYSTONES[ev.faction].name}!`, ev.team === myTeam ? 'good' : 'bad');
        break;
      case 'doctrine': {
        const d = DOCTRINES[ev.id];
        if (ev.player === this.me) {
          this.hud.message(`Doctrine adopted: ${d.name}.`, 'good');
          this.hud.announce(d.name, 'good');
        } else this.hud.message(`The enemy adopts ${d.name}: ${d.description}`, 'bad');
        break;
      }
      case 'risen': {
        const e = this.state.entityById.get(ev.id);
        if (e && e.owner === this.me && Math.random() < 0.15) this.floatText(e.x, e.y, 'Undying!', 'good');
        break;
      }
      case 'armory':
        if (ev.player === this.me) this.hud.message(`${ev.kind === 'weapons' ? 'Weapons' : 'Armor'} ${['', 'I', 'II', 'III'][ev.level]} researched: new troops get ${ev.kind === 'weapons' ? `+${Math.round(C.ARMORY_DAMAGE * 100 * ev.level)}% damage` : `+${Math.round(C.ARMORY_HP * 100 * ev.level)}% HP`}.`, 'good');
        break;
      case 'building_done':
        if (ev.player === this.me) {
          const b = this.state.players[this.me].buildings.find((x) => x.id === ev.buildingId);
          if (b) {
            this.hud.message(`${BUILDINGS[b.defId].name} complete.`);
            const c = cellWorld(this.state.players[this.me].team, b.cellX, b.cellY, BUILDINGS[b.defId].size);
            audio.playAt('build_done', c.x, MAP_H - c.z, 0.9);
          }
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
        if (e && e.owner === this.me && this.control.progress) {
          const ult = C.ULT_RANK_LEVELS.includes(ev.level) ? ' Your ultimate can rank up.' : '';
          const tal = C.TALENT_LEVELS.includes(ev.level) ? ' Choose a talent.' : '';
          this.hud.message(`Level ${ev.level}! Spend your skill point: click + over an ability, or Ctrl+1–4.${ult}${tal}`, 'good');
        }
        break;
      }
      case 'bounty':
        if (ev.player === this.me) this.floatText(ev.x, ev.y, `+${ev.gold}`, 'gold');
        break;
      case 'building_lost': {
        const mine = ev.player === this.me;
        const name = BUILDINGS[ev.defId].name;
        this.world.shake(0.4);
        if (mine) {
          this.minimap.ping(ev.x, ev.y);
          this.hud.message(`Your ${name} was destroyed!`, 'bad');
        } else {
          if (ev.bounty > 0) this.floatText(ev.x, ev.y, `+${ev.bounty}`, 'gold');
          this.hud.message(`Enemy ${name} destroyed! +${ev.bounty} gold`, 'good');
        }
        break;
      }
      case 'commander': {
        const mine = ev.player === this.me;
        this.minimap.ping(ev.x, ev.y, mine ? '#ffe36b' : '#ff6a5a');
        this.hud.announce(mine ? 'Commander summoned' : 'Enemy commander!', mine ? 'good' : 'bad');
        audio.ui('horn', 0.6);
        break;
      }
      default:
        break;
    }
  }

  /** Test/debug hook: fast-forward the simulation (optionally with the local player on autopilot). */
  debugAdvance(ticks: number, autopilot = false): void {
    const pilot = autopilot ? new Bot(this.me, this.config.seed + 1, 'normal') : null;
    for (let i = 0; i < ticks && !this.state.result; i++) {
      for (const bot of this.bots) for (const cmd of bot.think(this.state)) queueCommand(this.state, cmd);
      if (pilot) for (const cmd of pilot.think(this.state)) queueCommand(this.state, cmd);
      this.partnerThink();
      step(this.state);
      for (const ev of this.state.events) if (ev.t !== 'attack' && ev.t !== 'hit') this.onEvent(ev);
      this.waveCue();
      this.coach();
    }
  }

  /** The computer half of your side (commander and duo): it follows the lane you pick under Quick build. */
  private partnerThink(): void {
    if (!this.partner || this.partnerTick === this.state.tick) return; // once per tick (online, a stalled tick is retried)
    this.partnerTick = this.state.tick;
    if (this.state.mode === 'commander') this.partner.laneHint = this.hud.quickLane;
    const cmds = this.partner.think(this.state);
    // Online, the pilot's orders travel like yours: through the lockstep, so both machines apply them on the same tick.
    for (const cmd of cmds) {
      if (this.net) this.net.issue(cmd);
      else queueCommand(this.state, cmd);
    }
  }

  /** Why you can't do that yourself in this mode (shown at most every few seconds), or false when you can. */
  private notMine(what: 'hero' | 'progress' | 'economy'): boolean {
    if (this.control[what]) return false;
    const now = performance.now();
    if (now - this.lastNoControl > 2500) {
      this.lastNoControl = now;
      this.hud.message(
        what === 'economy' ? 'Your partner runs the base: you steer the champion.'
          : this.state.mode === 'commander' ? 'Your commander fights on its own. Pick its lane under Quick build.'
            : 'Your partner steers the champion: you run the base.',
        'gold',
      );
    }
    return true;
  }

  issue(cmd: Command): void {
    if (this.ended) return;
    this.awaitingOrder = false;
    if (this.net) this.net.issue(cmd);
    else queueCommand(this.state, cmd);
  }

  // ── Online play ───────────────────────────────────────────────────────────

  private goOnline(link: Link, names: [string, string]): void {
    const other = names[1 - this.me];
    this.awaitingOrder = false; // both clocks start together; the opening prompt is for solo play
    this.net = new NetSession(link, this.me, names, this.state, {
      chat: (from, text) => {
        this.hud.chatLine(names[from], text, false);
        audio.ui('ui_click', 0.6);
      },
      gone: (reason) => {
        if (this.ended || this.state.result) return;
        // Keep the match going: the computer takes over the other side from here.
        this.net = null;
        audio.unsyncMusic(); // solo from here: the clock can pause, so let the playlist run on its own
        this.hud.waiting(null);
        this.bots.push(new Bot(1 - this.me, this.config.seed + 7, 'normal'));
        this.hud.message(`${escapeHtml(other)} ${reason}. The computer has taken over their side.`, 'bad', 10000);
      },
      resynced: () => this.hud.message('The match drifted out of sync and was repaired from the host\'s copy.', 'gold'),
    });
    // Closing the tab: tell the other player at once rather than letting them wait for a timeout.
    const onHide = () => this.net?.leave();
    window.addEventListener('pagehide', onHide);
    this.disposers.push(() => window.removeEventListener('pagehide', onHide));
    this.hud.setOnline(names);
    this.hud.message(`Online match against <b>${escapeHtml(other)}</b>. Press Enter to chat.`, 'gold', 10000);
  }

  /** Lockstep: simulate a tick only once both players' commands for it have arrived. */
  private netFrame(dt: number): void {
    const net = this.net!;
    const ls = net.lockstep;
    if (net.pendingSync) {
      restore(this.state, net.pendingSync);
      net.pendingSync = null;
      this.acc = 0;
    }
    this.acc += dt;
    // Running behind the other player (say, after a slow frame): catch up a little faster.
    if (ls.remoteLatest - this.state.tick > ls.delay + 3) this.acc += dt * 0.5;
    let steps = 0;
    let stalled = false;
    while (this.acc >= C.DT && steps < 8) {
      const t = this.state.tick;
      this.partnerThink();
      ls.prepare(t);
      if (!ls.ready(t)) {
        stalled = true;
        break;
      }
      for (const cmd of ls.commands(t)) queueCommand(this.state, cmd);
      step(this.state);
      net.afterStep();
      for (const ev of this.state.events) this.onEvent(ev);
      this.waveCue();
      this.pacingCalls();
      this.coach();
      this.acc -= C.DT;
      steps++;
      if (this.state.result) break;
      if (this.net !== net) return; // the other player left mid-loop
    }
    if (stalled) {
      this.acc = Math.min(this.acc, C.DT); // don't bank time while waiting
      const now = performance.now();
      if (this.stallSince < 0) this.stallSince = now;
      if (now - this.stallSince > 700) this.hud.waiting(`Waiting for ${net.names[net.remote]}…`);
    } else if (this.stallSince >= 0) {
      this.stallSince = -1;
      this.hud.waiting(null);
    }
  }

  togglePause(): void {
    if (this.net) return this.hud.message('Online matches can\'t be paused.', 'bad');
    this.paused = !this.paused;
    this.hud.paused = this.paused;
    if (this.paused) this.hud.message('Paused');
  }

  setPaused(p: boolean): void {
    if (this.net) return;
    this.paused = p;
    this.hud.paused = p;
  }

  // ── Camera ────────────────────────────────────────────────────────────────

  centerOn(x: number, y: number): void {
    const w = toWorld(x, y);
    this.camVel.x = this.camVel.z = 0;
    this.world.target.set(Math.max(0, Math.min(MAP_W, w.x)), 0, Math.max(0, Math.min(MAP_H, w.z)) + 0);
    this.world.updateCamera();
  }

  /**
   * RTS/MOBA camera. Arrow keys and the screen edge accelerate and glide to a stop rather than starting and stopping
   * dead; the edge zone is wider and ramps up toward the very edge; middle-drag grabs the ground (the point under the
   * cursor stays under it); the wheel zooms smoothly toward the cursor; holding Space follows the champion and Y locks
   * the camera to them (League of Legends style).
   */
  private panCamera(dt: number): void {
    const cs = cameraSettings();
    const w = this.world;
    // Smooth zoom toward the cursor: keep the ground point under the mouse fixed while the zoom eases.
    if (Math.abs(this.zoomGoal - w.zoom) > 0.01) {
      const anchor = this.mouse.inside ? w.pickGround(this.mouse.x, this.mouse.y) : null;
      w.zoom += (this.zoomGoal - w.zoom) * (1 - Math.exp(-dt * 14));
      w.updateCamera();
      const after = anchor ? w.pickGround(this.mouse.x, this.mouse.y) : null;
      if (anchor && after) {
        w.target.x += anchor.x - after.x;
        w.target.z += anchor.z - after.z;
      }
    }
    const champ = this.state.entityById.get(this.state.players[this.me].championEntity);
    if (this.drag) {
      this.camVel.x = this.camVel.z = 0;
    } else if ((this.keys.has(' ') || this.camLocked) && champ?.alive) {
      const c = toWorld(champ.x, champ.y);
      const k = 1 - Math.exp(-dt * 10);
      w.target.x += (c.x - w.target.x) * k;
      w.target.z += (c.z - w.target.z) * k;
      this.camVel.x = this.camVel.z = 0;
    } else {
      let dx = 0;
      let dz = 0;
      if (this.keys.has('ArrowLeft') || this.keys.has('a')) dx -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('d')) dx += 1;
      if (this.keys.has('ArrowUp') || this.keys.has('w')) dz += 1;
      if (this.keys.has('ArrowDown') || this.keys.has('s')) dz -= 1;
      if (cs.edgePan && this.mouse.inside && document.hasFocus()) {
        const zone = 18;
        const ramp = (d: number) => (d < zone ? 0.45 + 0.55 * (1 - Math.max(0, d) / zone) : 0);
        dx -= ramp(this.mouse.x);
        dx += ramp(window.innerWidth - 1 - this.mouse.x);
        dz += ramp(this.mouse.y);
        dz -= ramp(window.innerHeight - 1 - this.mouse.y);
      }
      const len = Math.hypot(dx, dz);
      if (len > 1) {
        dx /= len;
        dz /= len;
      }
      const top = w.zoom * 2.1 * cs.panSpeed; // world units per second, so the screen moves at the same rate at any zoom
      // Quick ramp-up (about 0.1s) and a slightly longer glide out, so taps are precise and long pans feel fluid.
      const k = 1 - Math.exp(-dt * (dx || dz ? 16 : 10));
      this.camVel.x += (dx * top - this.camVel.x) * k;
      this.camVel.z += (dz * top - this.camVel.z) * k;
      if (Math.abs(this.camVel.x) < 0.01 && Math.abs(this.camVel.z) < 0.01) this.camVel.x = this.camVel.z = 0;
      w.target.x += this.camVel.x * dt;
      w.target.z += this.camVel.z * dt;
    }
    this.clampCamera();
    w.updateCamera();
  }

  private clampCamera(): void {
    const t = this.world.target;
    t.x = Math.max(0, Math.min(MAP_W, t.x));
    t.z = Math.max(4, Math.min(MAP_H - 4, t.z));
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
    on(window, 'pointermove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
      if (this.drag) {
        // Keep the grabbed ground point under the cursor.
        const now = this.world.pickGround(e.clientX, e.clientY);
        if (now) {
          this.world.target.x += this.drag.x - now.x;
          this.world.target.z += this.drag.z - now.z;
          this.clampCamera();
          this.world.updateCamera();
        }
      }
    });
    on(window, 'pointerup', (e) => {
      if (e.button === 1 && this.drag) {
        this.drag = null;
        canvas.style.cursor = '';
      }
    });
    on(canvas, 'auxclick', (e) => e.preventDefault()); // no middle-click autoscroll / paste
    on(document.documentElement as unknown as HTMLElement, 'mouseleave', () => (this.mouse.inside = false));
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    // pointerdown, not mousedown: Babylon's scene input calls preventDefault on pointerdown, which suppresses the
    // compatibility mouse events, so a mousedown listener never fires on the canvas.
    on(canvas, 'pointerdown', (e) => {
      canvas.focus();
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
      this.hoverGround = this.world.pickGround(e.clientX, e.clientY); // per-frame value can be a frame stale
      if (e.button === 1) {
        e.preventDefault();
        this.drag = this.hoverGround;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
        return;
      }
      if (e.button === 0) this.leftClick(e.shiftKey);
      else if (e.button === 2) this.rightClick(e.shiftKey);
    });
    on(canvas, 'wheel', (e) => {
      e.preventDefault();
      // Trackpads send many small deltas, mouse wheels a few big ones: scale by the delta rather than per event.
      const d = Math.max(-1, Math.min(1, e.deltaY / (e.deltaMode === 1 ? 3 : 100)));
      this.zoomGoal = Math.max(9, Math.min(28, this.zoomGoal * Math.pow(1.18, d * cameraSettings().zoomSpeed)));
    });
    on(window, 'resize', () => {
      this.world.engine.resize();
      this.world.updateCamera();
    });
    on(window, 'keydown', (e) => this.keyDown(e));
    on(window, 'keyup', (e) => {
      this.keys.delete(e.key);
      this.keys.delete(e.key.toLowerCase());
      this.keys.delete(e.key.toUpperCase());
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.drag = null;
    });
  }

  private keyDown(e: KeyboardEvent): void {
    if ((e.target as HTMLElement)?.tagName === 'SELECT') return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // Ctrl+1–4: rank up an ability with a skill point (MOBA style).
    if (e.ctrlKey && /^Digit[1-4]$/.test(e.code)) {
      e.preventDefault();
      this.skillUp(Number(e.code.slice(5)) - 1);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.keys.add(k);
    const me = this.state.players[this.me];
    if (k === 'F10' || k === 'F9' || k === 'F1' || k === 'F2' || k === 'Tab' || k === ' ') e.preventDefault();
    if (k === 'Tab') {
      if (!e.repeat) this.hud.toggleScoreboard();
      return;
    }
    if (k === 'Enter' && this.net) {
      e.preventDefault();
      this.keys.clear();
      const net = this.net;
      this.hud.openChat((text) => {
        net.chat(text);
        this.hud.chatLine(net.names[this.me], text, true);
      });
      return;
    }
    // While a talent / doctrine / blessing choice is open, Shift+1/2/3 pick it (1–4 stay the abilities).
    if (e.shiftKey && /^Digit[123]$/.test(e.code) && this.hud.popupOpen) {
      if (this.hud.choosePopup(Number(e.code.slice(5)) - 1)) return;
    }
    if (CAMERA_KEYS.has(k)) return; // WASD pans the camera (read every frame in panCamera)
    switch (k) {
      case '1':
      case '2':
      case '3':
      case '4':
        return this.beginCast(Number(k) - 1);
      case 'h':
        if (this.notMine('hero')) return;
        return this.issue({ type: 'stop', player: this.me });
      case 't':
        return this.tierUnlock();
      case 'f':
        return this.research('weapons');
      case 'v':
        return this.research('armor');
      case 'z':
        if (this.hud.selectedBuilding >= 0 && !this.notMine('economy')) {
          const b = me.buildings.find((x) => x.id === this.hud.selectedBuilding);
          if (b) this.issue({ type: 'pause_building', player: this.me, buildingId: b.id, paused: !b.paused });
        }
        return;
      case ' ': {
        if (e.repeat) return;
        const c = this.state.entityById.get(me.championEntity)!;
        this.inspect(-1);
        return this.centerOn(c.x, c.y);
      }
      case 'o':
        return this.hud.toggleObjectives();
      case 'n':
        return this.hud.toggleDoctrines();
      case 'y':
        this.camLocked = !this.camLocked;
        return this.hud.message(this.camLocked ? 'Camera locked to your champion (Y to unlock).' : 'Camera unlocked.');
      case 'F1':
        return this.baseView();
      case 'F2': {
        const gate = this.state.entities
          .filter((g) => g.alive && g.team === me.team && g.kind === 'structure' && g.hp < g.maxHp)
          .sort((a, b) => b.lastHitTick - a.lastHitTick)[0];
        if (gate) this.centerOn(gate.x, gate.y);
        return;
      }
      case 'g': {
        if (this.notMine('economy')) return;
        // G builds the keystone structure; once it stands, G fires its power.
        const ks = factionBuildings(me.faction).find((b) => b.kind === 'keystone');
        if (ks && !me.buildings.some((b) => b.defId === ks.id && b.completed)) return this.toggleBlueprint(ks.id);
        return this.setMode(this.mode.type === 'keystone' ? { type: 'none' } : { type: 'keystone' });
      }
      case 'b':
        // B: look at your base (as Space looks at your champion). Shift+B: your champion walks home by recall.
        if (this.mode.type !== 'none') this.setMode({ type: 'none' });
        if (e.shiftKey) return this.recall();
        return this.baseView();
      case 'e':
        return this.summon();
      case 'u':
        if (this.hud.selectedBuilding >= 0) this.upgrade(this.hud.selectedBuilding);
        return;
      case 'x':
        if (this.hud.selectedBuilding >= 0) this.sell(this.hud.selectedBuilding);
        return;
      case 'l':
        if (this.hud.selectedBuilding >= 0) this.toggleLane(this.hud.selectedBuilding);
        return;
      case 'p':
        return this.togglePause();
      case 'F10':
        return this.onPauseMenu('menu');
      case 'F9':
        return this.onPauseMenu('help');
      case 'Escape':
        if (this.mode.type !== 'none') return this.setMode({ type: 'none' });
        if (this.hud.doctrinesOpen) return this.hud.toggleDoctrines(false);
        if (this.hud.selectedBuilding >= 0) return this.selectBuilding(-1);
        if (this.hud.inspected >= 0) return this.inspect(-1);
        return; // Esc only cancels / deselects; the menu is F10 (a stray Esc after selling used to eat clicks)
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
    const me = this.state.players[this.me];
    this.world.gridMeshes.forEach((g, i) => g.setEnabled(m.type === 'build' && i === me.team));
  }

  private toggleBlueprint(defId: string): void {
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    // Second press of the same hotkey: quick-build in the next free slot, so you never have to leave your champion.
    if (this.mode.type === 'build' && this.mode.defId === defId) {
      this.setMode({ type: 'none' });
      return this.quickBuild(defId);
    }
    const err = buildError(this.state, me, defId, -1, -1);
    const queueFull = me.buildings.filter((b) => b.queued).length >= C.BUILD_QUEUE_MAX;
    if (err && err !== 'invalid placement' && (err !== 'not enough gold' || queueFull)) {
      this.error(`${BUILDINGS[defId].name}: ${queueFull && err === 'not enough gold' ? 'build queue full' : err}`);
      return;
    }
    audio.ui('ui_select', 0.7);
    this.setMode({ type: 'build', defId });
  }

  /** Place a structure at the free spot nearest the front of the base, in the selected lane. */
  private quickBuild(defId: string): void {
    const me = this.state.players[this.me];
    const def = BUILDINGS[defId];
    const lane = this.hud.quickLane;
    const o = GRID_ORIGIN[me.team];
    const fx = me.team === 0 ? 17 : MAP_W - 17;
    const spots: { cx: number; cy: number; d: number }[] = [];
    for (let cy = 0; cy <= BUILD_ROWS - def.size; cy++) {
      for (let cx = 0; cx <= BUILD_COLS - def.size; cx++) {
        if (!canPlace(me, defId, cx, cy)) continue;
        const y = o.y + (cy + def.size / 2) * CELL;
        const wrongHalf = (y < 32) !== (lane === 0);
        spots.push({ cx, cy, d: Math.hypot(o.x + (cx + def.size / 2) * CELL - fx, y - (lane === 0 ? 26 : 38)) + (wrongHalf ? 100 : 0) });
      }
    }
    spots.sort((a, b) => a.d - b.d);
    for (const { cx, cy } of spots) {
      {
        if (queueError(this.state, me, defId, cx, cy)) continue;
        const short = me.gold < def.cost || me.buildings.some((b) => b.queued);
        this.issue({ type: 'build', player: this.me, defId, cellX: cx, cellY: cy, lane });
        audio.play('build_start', { vol: 0.9, bus: 'ui' });
        const c = cellWorld(me.team, cx, cy, def.size);
        this.floatText(c.x, MAP_H - c.z, short ? `${def.name} queued` : def.name, short ? 'gold' : 'good');
        return;
      }
    }
    const err = queueError(this.state, me, defId, -1, -1);
    this.error(err && err !== 'invalid placement' ? this.placementReason(defId, -1, -1, err) : 'Your grid is full: sell a structure (X) to make room.');
  }

  private buyDoctrine(id: string): void {
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    const err = doctrineError(me, id);
    if (err === 'already known') return;
    if (err === 'not enough gold') return this.error(`Not enough gold: ${DOCTRINES[id].name} costs ${doctrineCost(id)} (you have ${Math.floor(me.gold)}).`);
    if (err) return this.error(`${DOCTRINES[id].name}: ${err.replace('requires', 'needs army')}. Press T to buy the next tier.`);
    audio.ui('ui_confirm', 0.8);
    this.issue({ type: 'doctrine_buy', player: this.me, id });
  }

  skillUp(slot: number): void {
    if (this.notMine('progress')) return;
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const err = skillUpError(champ, slot);
    if (err) {
      this.error(err === 'no skill points' ? 'No skill points: level up by fighting near enemy troops as they fall.' : `${CHAMPIONS[me.champion].abilities[slot].name}: ${err}.`);
      return;
    }
    audio.ui('level_up', 0.5);
    this.issue({ type: 'skill_up', player: this.me, slot });
  }

  private beginCast(slot: number): void {
    if (this.notMine('hero')) return;
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const ab = CHAMPIONS[me.champion].abilities[slot];
    if (!champ.alive) return;
    if (champ.champ!.ranks[slot] <= 0) {
      this.error(`${ab.name} is not learned yet: spend a skill point on it (from level ${C.ULT_RANK_LEVELS[0]}).`);
      return;
    }
    if (champ.champ!.cooldowns[slot] > 0) {
      // No chat line: the button already shows the countdown. Shake it with a soft tick.
      this.hud.shakeSlot(CARD + slot);
      const now = performance.now();
      if (now - this.lastShakeSound > 400) audio.ui('ui_error', 0.3);
      this.lastShakeSound = now;
      return;
    }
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
        const err = queueError(this.state, me, def.id, cx, cy);
        if (err) {
          this.error(this.placementReason(def.id, cx, cy, err));
          return;
        }
        // Short of gold (or behind other queued work): it waits on its plot and starts once paid for.
        if (me.gold < def.cost || me.buildings.some((b) => b.queued)) {
          const c = cellWorld(me.team, cx, cy, def.size);
          this.floatText(c.x, MAP_H - c.z, 'Queued', 'gold');
        }
        this.issue({ type: 'build', player: this.me, defId: def.id, cellX: cx, cellY: cy, lane: defaultLane(me, cy, def.size) });
        audio.play('build_start', { vol: 0.9, bus: 'ui' });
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
        // Select own building under cursor, else inspect any unit or structure (WC3 click-select).
        const { cx, cy } = worldToCell(me.team, p.x, p.y);
        const b = cx >= 0 && cy >= 0 && cx < BUILD_COLS && cy < BUILD_ROWS ? buildingAt(me, cx, cy) : undefined;
        if (b) {
          this.selectBuilding(b.id);
          audio.ui('ui_select', 0.6);
          return;
        }
        this.selectBuilding(-1);
        const e = this.nearestEntity(p.x, p.y, 0.9, () => true);
        this.inspect(e ? e.id : -1);
        // Your Nexus is the doctrine shop.
        if (e && e.structureType === 'nexus' && e.team === me.team) this.hud.toggleDoctrines(true);
        if (e) audio.ui('ui_select', 0.5);
      }
    }
  }

  private rightClick(shift: boolean): void {
    if (this.mode.type !== 'none') return this.setMode({ type: 'none' });
    if (this.notMine('hero')) return;
    const p = this.simPoint();
    if (!p) return;
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const enemy = this.nearestEntity(p.x, p.y, 1.2, (e) => e.team !== me.team && canTarget(this.state, champ, e));
    if (enemy) {
      this.issue({ type: 'attack', player: this.me, targetId: enemy.id });
      this.fx.handle({ t: 'impact', x: enemy.x, y: enemy.y, radius: 0.6, kind: 'cleave', team: 1 - me.team as 0 | 1 }, this.state);
    } else {
      this.issue({ type: 'move', player: this.me, x: p.x, y: p.y, queue: shift });
      this.fx.handle({ t: 'impact', x: p.x, y: p.y, radius: 0.6, kind: 'cleave', team: me.team }, this.state);
    }
  }

  private selectBuilding(id: number): void {
    this.hud.selectedBuilding = id;
  }

  private inspect(id: number): void {
    const me = this.state.players[this.me];
    this.hud.inspected = id === me.championEntity ? -1 : id;
  }

  /** Plain-language reason a build can't go where the cursor is. */
  private placementReason(defId: string, cx: number, cy: number, err: string): string {
    const def = BUILDINGS[defId];
    const me = this.state.players[this.me];
    if (err === 'not enough gold') return `Not enough gold: ${def.name} costs ${def.cost} (you have ${Math.floor(me.gold)}).`;
    if (err === 'build queue full') return `Build queue full (${C.BUILD_QUEUE_MAX}): wait for gold, or cancel one (X).`;
    if (err !== 'invalid placement') return err[0].toUpperCase() + err.slice(1) + '.';
    let open = true;
    for (let y = cy; y < cy + def.size; y++) for (let x = cx; x < cx + def.size; x++) if (!isBuildable(me.team, x, y)) open = false;
    if (!open) return 'Build on your base plaza, away from the Nexus.';
    return 'Something is already built there: pick an empty spot.';
  }

  private error(text: string): void {
    this.hud.message(text, 'bad');
    audio.ui('ui_error', 0.8);
  }

  private tierUnlock(): void {
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    if (me.tier >= 3) return this.error('All tiers are unlocked.');
    if (me.gold < tierUnlockCost(me)) return this.error(`Not enough gold: Tier ${['', 'I', 'II', 'III'][me.tier + 1]} costs ${tierUnlockCost(me)}.`);
    this.issue({ type: 'tier_unlock', player: this.me });
    audio.play('jingle_good', { vol: 0.8, pitch: 0, bus: 'ui' });
    this.hud.message(`Tier ${['', 'I', 'II', 'III'][me.tier + 1]} unlocked!`, 'good');
  }

  private research(kind: 'weapons' | 'armor'): void {
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    const err = armoryError(me, kind);
    const name = kind === 'weapons' ? 'Weapons' : 'Armor';
    if (err === 'not enough gold') return this.error(`Not enough gold: ${name} ${['I', 'II', 'III'][me.armory[kind]]} costs ${armoryCost(me.armory[kind])}.`);
    if (err) return this.error(`${name}: ${err}.`);
    this.issue({ type: 'armory', player: this.me, kind });
    audio.play('upgrade', { vol: 0.9, bus: 'ui' });
  }

  private upgrade(id: number): void {
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    const b = me.buildings.find((x) => x.id === id);
    if (!b) return;
    const err = upgradeError(me, b);
    if (err) return this.error(err[0].toUpperCase() + err.slice(1) + '.');
    this.issue({ type: 'upgrade', player: this.me, buildingId: id });
    audio.play('upgrade', { vol: 0.8, bus: 'ui' });
  }

  private sell(id: number): void {
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    const b = me.buildings.find((x) => x.id === id);
    if (!b) return;
    const refund = b.completed ? Math.floor(b.invested * C.SELL_REFUND) : b.invested;
    const c = cellWorld(me.team, b.cellX, b.cellY, BUILDINGS[b.defId].size);
    this.issue({ type: 'sell', player: this.me, buildingId: id });
    audio.play('ui_sell', { vol: 0.9, bus: 'ui' });
    this.floatText(c.x, MAP_H - c.z, `+${refund}`, 'gold');
    this.selectBuilding(-1);
  }

  /** Camera to your own Nexus (B), the way Space jumps to your champion. */
  private baseView(): void {
    const me = this.state.players[this.me];
    const nexus = this.state.entities.find((e) => e.structureType === 'nexus' && e.team === me.team);
    if (nexus) this.centerOn(nexus.x + (me.team === 0 ? 6 : -6), nexus.y);
    this.camLocked = false;
  }

  /** Shift+B: the champion stands still for a few seconds, then returns to the base (taking damage stops it). */
  private recall(): void {
    if (this.notMine('hero')) return;
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    if (!champ.alive) return this.error('Your champion is down.');
    if (champ.champ!.recallStart >= 0) return;
    this.issue({ type: 'recall', player: this.me });
    this.hud.message(`Recalling: ${C.RECALL_TICKS / C.TICK_RATE}s, stand still. Taking damage cancels it.`, 'gold', 3500);
  }

  /** Commander mode (E): pay to bring your commander onto the field. */
  private summon(): void {
    if (this.state.mode !== 'commander') return;
    if (this.notMine('economy')) return;
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const err = summonError(this.state, me, champ);
    if (err === 'already in the field') return this.hud.message('Your commander is already fighting.', 'gold');
    if (err === 'regrouping') return this.error(`Your commander regroups: ready in ${Math.ceil((me.commanderReadyAt - this.state.tick) / C.TICK_RATE)}s.`);
    if (err === 'not enough gold') return this.error(`Not enough gold: summoning costs ${commanderCost(champ)}.`);
    if (err) return this.error(err);
    this.issue({ type: 'summon_commander', player: this.me });
  }

  /** WC3-style floating combat text at a map position (e.g. gold bounties). */
  floatText(x: number, y: number, text: string, cls: string): void {
    const el = document.createElement('div');
    el.className = `floater ${cls}`;
    el.textContent = text;
    this.ui.appendChild(el);
    this.floaters.push({ el, x, y, t0: performance.now() });
  }

  private updateFloaters(): void {
    const now = performance.now();
    const eng = this.world.engine;
    const w = eng.getRenderWidth();
    const hgt = eng.getRenderHeight();
    const sx = window.innerWidth / w;
    const sy = window.innerHeight / hgt;
    const vp = this.world.camera.viewport.toGlobal(w, hgt);
    const tm = this.world.scene.getTransformMatrix();
    this.floaters = this.floaters.filter((f) => {
      const t = (now - f.t0) / 1600;
      if (t >= 1) {
        f.el.remove();
        return false;
      }
      const p = Vector3.Project(toWorld(f.x, f.y, 1.5 + t * 2), Matrix.Identity(), tm, vp);
      f.el.style.transform = `translate(${p.x * sx}px, ${p.y * sy}px) translate(-50%, -50%)`;
      f.el.style.opacity = String(t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3);
      return true;
    });
  }

  /** A label over the live Manifest Anchor saying how to take it, and the capture progress while channelled. */
  private updateAnchorLabel(): void {
    const el = this.anchorLabel;
    const a = this.state.anchors.find((x) => x.active);
    if (!a || this.state.result) {
      el.style.display = 'none';
      return;
    }
    const myTeam = this.state.players[this.me].team;
    const left = Math.max(0, Math.ceil((a.despawnTick - this.state.tick) / C.TICK_RATE));
    let html: string;
    if (a.channelTeam >= 0) {
      const k = Math.min(1, (this.state.tick - a.channelStart) / C.ANCHOR_CHANNEL);
      const ours = a.channelTeam === myTeam;
      html = `<b class="${ours ? 'goodtxt' : 'bad'}">${ours ? 'Capturing' : 'Enemy capturing!'}</b><div class="abar2 ${ours ? '' : 'foe'}"><i style="width:${k * 100}%"></i></div>`;
    } else {
      const commander = this.state.mode === 'commander' || !this.control.hero;
      html = `<b>Manifest Anchor</b><span>${commander ? 'Your champion' : 'Stand your champion here'} ${C.ANCHOR_CHANNEL / C.TICK_RATE}s → <b class="goldtxt">+${C.ANCHOR_GOLD}</b></span><small>${left}s left</small>`;
    }
    if (el.innerHTML !== html) el.innerHTML = html;
    const eng = this.world.engine;
    const w = eng.getRenderWidth();
    const hgt = eng.getRenderHeight();
    const vp = this.world.camera.viewport.toGlobal(w, hgt);
    const pt = Vector3.Project(toWorld(a.x, a.y, 3.2), Matrix.Identity(), this.world.scene.getTransformMatrix(), vp);
    const x = (pt.x * window.innerWidth) / w;
    const y = (pt.y * window.innerHeight) / hgt;
    const onScreen = pt.z > 0 && pt.z < 1 && x > -100 && x < window.innerWidth + 100 && y > 0 && y < window.innerHeight - 200;
    el.style.display = onScreen ? 'flex' : 'none';
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  private toggleLane(id: number): void {
    if (this.notMine('economy')) return;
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
    // Cursors (SVG, in style.css), chosen from data-cursor.
    canvas.dataset.cursor =
      this.mode.type === 'build' ? (this.placeOk ? 'build' : 'nobuild') : this.mode.type !== 'none' ? 'target' : e ? (e.team !== me.team ? 'enemy' : 'friendly') : 'default';
  }

  private updateIndicators(): void {
    const me = this.state.players[this.me];
    const champ = this.state.entityById.get(me.championEntity)!;
    const p = this.simPoint();
    this.ghost.isVisible = false;
    this.rangeRing.isVisible = false;
    this.aoeDisc.isVisible = false;
    if (this.conePreview) this.conePreview.isVisible = false;
    this.ghostTip.style.display = 'none';
    if (!p) return;
    if (this.mode.type === 'build') {
      const def = BUILDINGS[this.mode.defId];
      const { cx, cy } = this.hoverCell(def.size);
      const err = queueError(this.state, me, def.id, cx, cy);
      const ok = !err;
      const queued = ok && (me.gold < def.cost || me.buildings.some((b) => b.queued));
      this.placeOk = ok;
      if (queued) {
        const t = `Queue: starts at ${def.cost} gold`;
        if (this.ghostTip.textContent !== t) this.ghostTip.textContent = t;
        this.ghostTip.style.left = `${this.mouse.x}px`;
        this.ghostTip.style.top = `${this.mouse.y}px`;
        this.ghostTip.style.display = 'block';
      }
      if (err) {
        const t = this.placementReason(def.id, cx, cy, err);
        if (this.ghostTip.textContent !== t) this.ghostTip.textContent = t;
        this.ghostTip.style.left = `${this.mouse.x}px`;
        this.ghostTip.style.top = `${this.mouse.y}px`;
        this.ghostTip.style.display = 'block';
      }
      const inArea = cx >= 0 && cy >= 0 && cx + def.size <= BUILD_COLS && cy + def.size <= BUILD_ROWS;
      if (inArea) {
        this.ghost.position.copyFrom(cellWorld(me.team, cx, cy, def.size));
        this.ghost.position.y = 0.3;
      } else {
        this.ghost.position.copyFrom(toWorld(p.x, p.y, 0.3));
      }
      this.ghost.material = mat(this.world.scene, !ok ? '#e64a3c' : queued ? '#f2c14e' : '#43d16b', 0.6, 0.45);
      this.ghost.isVisible = true;
    } else if (this.mode.type === 'cast' && champ.alive) {
      const ab = CHAMPIONS[me.champion].abilities[this.mode.slot];
      const range = ab.range;
      this.rangeRing.position.copyFrom(toWorld(champ.x, champ.y, 0.1));
      this.rangeRing.scaling.set(range, 1, range);
      this.rangeRing.isVisible = true;
      if (ab.targeting === 'direction') {
        // Show the cone the skill really sweeps, from the champion toward the cursor.
        const { range: r, half } = refrainCone(this.state, champ);
        this.rangeRing.scaling.set(r, 1, r);
        const cone = this.cone(r, half);
        cone.position.copyFrom(toWorld(champ.x, champ.y, 0.13));
        cone.rotation.y = Math.atan2(p.y - champ.y, p.x - champ.x);
        cone.isVisible = true;
      } else if (ab.radius > 0) {
        let tx = p.x;
        let ty = p.y;
        const d = Math.hypot(tx - champ.x, ty - champ.y);
        if (ab.targeting === 'point' && d > range) {
          tx = champ.x + ((tx - champ.x) / d) * range;
          ty = champ.y + ((ty - champ.y) / d) * range;
        }
        const r = ab.radius;
        this.aoeDisc.position.copyFrom(toWorld(tx, ty, 0.12));
        this.aoeDisc.scaling.set(r, 1, r);
        this.aoeDisc.isVisible = true;
      }
    } else if (this.mode.type === 'keystone') {
      const r = KEYSTONES[me.faction].radius;
      this.aoeDisc.position.copyFrom(toWorld(p.x, p.y, 0.12));
      this.aoeDisc.scaling.set(r, 1, r);
      this.aoeDisc.isVisible = true;
    }
  }

  /** A flat cone of radius `range` and half-angle `half`, centred on heading 0 (rotate it with rotation.y). */
  private cone(range: number, half: number): Mesh {
    const key = `${range}|${half}`;
    if (this.conePreview && this.coneKey === key) return this.conePreview;
    this.conePreview?.dispose();
    const m = MeshBuilder.CreateDisc('conePreview', { radius: range, tessellation: 48, arc: half / Math.PI }, this.world.scene);
    // Same convention as the cast effect in fx.ts: sim heading θ is world rotation.y θ once the arc is centred.
    m.rotation.x = Math.PI / 2;
    m.rotation.y = half;
    m.bakeCurrentTransformIntoVertices();
    m.material = mat(this.world.scene, '#ffe36b', 0.8, 0.32);
    m.isPickable = false;
    this.conePreview = m;
    this.coneKey = key;
    return m;
  }

  dispose(): void {
    this.net?.leave();
    this.net = null;
    this.world.scene.onBeforeRenderObservable.removeCallback(this.renderObserver);
    this.disposers.forEach((d) => d());
    this.entities.dispose();
    this.floaters.forEach((f) => f.el.remove());
    this.anchorLabel.remove();
    this.hud.dispose();
    this.minimap.dispose();
    this.ghost.dispose();
    this.rangeRing.dispose();
    this.aoeDisc.dispose();
    this.conePreview?.dispose();
  }
}
