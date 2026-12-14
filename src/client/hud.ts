// WC3-style heads-up display: top resource bar and wave dial, multiboard, hero icon, and the bottom console
// (minimap slot, portrait + info panel, 4×3 command card). Reads match state; sends intent back via callbacks.
import { abilityPower, commanderCost, rankCooldown, rankPower, skillUpError, summonError } from '../sim/champions';
import { escapeHtml } from './net/protocol';
import { BUILDINGS, CHAMPIONS, DOCTRINES, FACTIONS, KEYSTONES, PLANES, UNITS, doctrineChoices, factionBuildings, type BuildingDef, type UnitDef } from '../content';
import * as C from '../sim/constants';
import { armoryCost, armoryError, buildError, doctrineError, keystoneError, nextPulseTick, tierUnlockCost, upgradeCost, upgradeError } from '../sim/economy';
import { incomePerSecond, popCap, popUsed } from '../sim/state';
import { MANIFEST_SITES } from '../sim/map';
import { overtimeMult, totalShield } from '../sim/combat';
import type { ArmorType, Building, Entity, GameMode, Lane, MatchState, Player } from '../sim/types';
import { audio } from './audio';
import { icon } from './icons';

const ICON_URLS = import.meta.glob('../../assets/icons/portrait/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const PAINTED_URLS = import.meta.glob('../../assets/icons/painted/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const EMBLEM_URLS = import.meta.glob('../../assets/icons/emblem/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Glyph emblem for an id (assets/icons/emblem/<id>.svg: doctrines, talents, blessings), or ''. */
export const emblemUrl = (id: string): string => EMBLEM_URLS[`../../assets/icons/emblem/${id}.svg`] ?? '';
/** Content ids whose painted icon has a different name. */
const PAINTED_ALIAS: Record<string, string> = { aaren_turret: 'arcbolt_turret_unit' };
/** Painted icon for an id, if one exists (assets/icons/painted/<id>.webp). */
export const paintedUrl = (id: string | undefined): string => (id && PAINTED_URLS[`../../assets/icons/painted/${PAINTED_ALIAS[id] ?? id}.webp`]) || '';
/** Icon art for the first key that has any: painted icons win, then the rendered model icons. */
export const iconUrl = (...keys: Array<string | undefined>): string => {
  for (const k of keys) if (paintedUrl(k)) return paintedUrl(k);
  for (const k of keys) if (k && ICON_URLS[`../../assets/icons/portrait/${k}.png`]) return ICON_URLS[`../../assets/icons/portrait/${k}.png`];
  return '';
};
/** Show the result of a purchase in the command card and selection panel. */
/** Command-card slots for structures (the champion's four abilities follow them). */
export const CARD = 10;

function purchaseArtId(def: BuildingDef): string {
  if (def.unit) return def.unit;
  if (def.kind === 'income' || def.kind === 'housing') return 'crest_' + def.faction;
  return def.faction === 'karrnath' ? 'overclock' : 'sandworm_emergence';
}
/** Corner glyph naming what a structure is for: gold, army space or the keystone. */
function roleBadge(def: BuildingDef): string {
  const g = def.kind === 'income' ? 'gold' : def.kind === 'housing' ? 'house' : def.kind === 'keystone' ? 'crown' : '';
  return g ? `<span class="badge ${def.kind}">${icon(g)}</span>` : '';
}
/** A painted icon as an <img>, or the silhouette glyph when there is no painting. */
export const art = (id: string, glyph = id, cls = 'gi big'): string => {
  const url = paintedUrl(id);
  return url ? `<img class="art" src="${url}" alt="">` : icon(glyph, cls);
};
/** Small inline emblem (info lines, popups), falling back to a glyph. */
export const artSmall = (id: string, glyph = id): string => {
  const url = paintedUrl(id);
  return url ? `<img class="arts" src="${url}" alt="">` : icon(glyph);
};

export interface HudCallbacks {
  selectBlueprint(defId: string): void;
  castSlot(slot: number): void;
  skillUp(slot: number): void;
  tierUnlock(): void;
  armory(kind: 'weapons' | 'armor'): void;
  upgrade(buildingId: number): void;
  sell(buildingId: number): void;
  toggleLane(buildingId: number): void;
  togglePause(buildingId: number): void;
  keystone(): void;
  talent(choice: number): void;
  doctrine(id: string): void;
  anchorBuff(choice: 'attack' | 'reinforce'): void;
  setSpeed(speed: number): void;
  togglePauseGame(): void;
  showHelp(): void;
  showMenu(): void;
  centerHero(): void;
  deselect(): void;
  baseView(): void;
  recall(): void;
  summon(): void;
}

export const fmtTime = (ticks: number) => {
  const s = Math.max(0, Math.floor(ticks / C.TICK_RATE));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (html) el.innerHTML = html;
  return el;
};

const DMG_NAME: Record<string, string> = { kinetic: 'Normal', arcane: 'Magic', siege: 'Siege' };
const ARMOR_NAME: Record<string, string> = { light: 'Light', heavy: 'Heavy', structure: 'Fortified', hero: 'Hero' };
const STRUCT_NAME: Record<string, string> = { nexus: 'Nexus', gate: 'Gate', tower: 'Watch Tower' };

/** Icon model for an entity (portrait art). */
export function entityModel(e: Entity): string | undefined {
  if (e.kind === 'champion') return e.defId;
  if (e.kind === 'structure') return e.structureType === 'building' ? purchaseArtId(BUILDINGS[e.defId]) : `${e.structureType}_${e.faction}`;
  return UNITS[e.defId] ? e.defId : undefined;
}
/** Fallback model render for an entity whose id has no emblem. */
const entityFallback = (e: Entity): string | undefined => (e.kind === 'unit' ? UNITS[e.defId]?.model : undefined);

function entityName(e: Entity): string {
  if (e.kind === 'champion') return CHAMPIONS[e.defId as 'aaren' | 'ruehnar'].name;
  if (e.kind === 'structure') {
    if (e.structureType === 'gate') return `${e.gateOrder ? 'Inner' : 'Outer'} ${e.gateLane ? 'South' : 'North'} Gate`;
    if (e.structureType === 'building') return BUILDINGS[e.defId]?.name ?? 'Building';
    return STRUCT_NAME[e.structureType ?? ''] ?? 'Structure';
  }
  return UNITS[e.defId]?.name ?? e.defId;
}

interface Slot {
  btn: HTMLButtonElement;
  key: string;
}

export class Hud {
  readonly root: HTMLElement;
  readonly minimapSlot: HTMLElement;
  private els: Record<string, HTMLElement> = {};
  private slots: Slot[] = [];
  private abLabels: HTMLElement[] = [];
  private upBtns: HTMLButtonElement[] = [];
  private pipEls: HTMLElement[] = [];
  private tooltip: HTMLElement;
  private tipFn: (() => string) | null = null;
  private tipEl: HTMLElement | null = null;
  private lastText = 0;
  private infoKey = '';
  private stateRef: MatchState | null = null;
  activeBlueprint: string | null = null;
  activeSlot = -1;
  keystoneTargeting = false;
  selectedBuilding = -1;
  /** Entity being inspected in the info panel (-1: your champion). */
  inspected = -1;
  /** Highlight affordable build buttons (gold is piling up / nothing built yet). */
  nudgeBuild = false;
  private popupAt = 0;
  private popupTick = 0;
  /** Set by the game while paused: freezes popup auto-pick timers. */
  paused = false;
  /** Online match: both players' names (scoreboard). Null against the computer. */
  names: [string, string] | null = null;
  private waveFlashUntil = 0;
  private waveFlashText = '';

  constructor(parent: HTMLElement, private player: Player, private cb: HudCallbacks) {
    this.root = h('div', { id: 'hud', class: `theme-${player.faction}` });
    parent.appendChild(this.root);
    this.fitScale();
    window.addEventListener('resize', this.fitScale);
    this.buildTop();
    this.buildMultiboard();
    this.buildHeroIcon();
    this.buildObjectives();
    const con = this.buildConsole();
    this.buildTier(con);
    this.minimapSlot = con.querySelector('.c-map') as HTMLElement;
    this.root.appendChild((this.els.messages = h('div', { id: 'messages' })));
    this.root.appendChild((this.els.popup = h('div', { class: 'popup wc-frame', style: 'display:none' })));
    this.root.appendChild((this.els.doctrines = h('div', { id: 'doctrines', class: 'wc-frame', style: 'display:none' })));
    this.tooltip = h('div', { id: 'tooltip', class: 'wc-frame' });
    this.root.appendChild(this.tooltip);
    // Click sounds on every HUD button.
    this.root.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b) audio.ui(b.disabled || b.classList.contains('dim') ? 'ui_error' : 'ui_click', 0.8);
    });
  }

  private fitScale = (): void => {
    const k = Math.max(0.62, Math.min(1.3, Math.min(window.innerWidth / 1600, window.innerHeight / 900)));
    this.root.style.setProperty('--k', String(k));
  };

  /** WC3 tooltips sit in a fixed box above the command card. */
  private tip(el: HTMLElement, text: () => string): void {
    el.addEventListener('mouseenter', () => {
      this.tipFn = text;
      this.tipEl = el;
      const t = text();
      this.tooltip.innerHTML = t;
      this.tooltip.style.display = t ? 'block' : 'none';
      audio.ui('ui_hover', 0.35);
    });
    el.addEventListener('mouseleave', () => {
      this.tipFn = null;
      this.tipEl = null;
      this.tooltip.style.display = 'none';
    });
  }

  // ── Top bar ───────────────────────────────────────────────────────────────

  private buildTop(): void {
    const top = h('div', { id: 'topbar' });
    top.innerHTML = `
      <div class="tb-left wc-strip">
        <button class="tb-btn" id="tbMenu">${icon('crown')}Menu <span class="hk">F10</span></button>
        <button class="tb-btn" id="tbHelp"><svg aria-hidden="true" class="gi" viewBox="0 0 24 24"><path d="M1 4Q6 2 11 6V21Q6 17 1 19ZM23 4Q18 2 13 6V21Q18 17 23 19Z"/></svg>Help <span class="hk">F9</span></button>
        <button id="scores" class="tb-btn">${icon('trophy')}Score <span class="hk">Tab</span></button><div class="speed" role="group" aria-label="Game speed and pause"><button id="sp1">1×</button><button id="sp2">2×</button><button id="tbPause" title="Pause / resume (P)">❚❚</button></div><time id="elapsed">0:00</time>
      </div>
      <div class="tb-center">
        <div class="wing ally"><div class="wlabel">${icon('crown')} <span>Your Nexus</span> <b id="nexA"></b></div><div class="wbar"><div id="nexAbar"></div></div><div class="pips" id="gatesA"></div></div>
        <div class="dial" id="dial"><div class="dial-ring" id="dialRing"></div><div class="dial-face"><div id="clock">0:00</div><div id="clockSub">wave</div></div></div>
        <div class="wing enemy"><div class="wlabel"><b id="nexB"></b> <span>Enemy Nexus</span> ${icon('crown')}</div><div class="wbar"><div id="nexBbar"></div></div><div class="pips" id="gatesB"></div></div>
        <div id="lanes" class="wc-frame"><div class="lane" id="laneN"><span class="ln">N</span><div class="lbar"><div class="la"></div><i class="lmid"></i></div><span class="lv"></span><span class="lc"></span></div><div class="lane" id="laneS"><span class="ln">S</span><div class="lbar"><div class="la"></div><i class="lmid"></i></div><span class="lv"></span><span class="lc"></span></div></div>
      </div>
      <div class="tb-right wc-strip">
        <div class="res" id="resGold">${icon('gold', 'gi gold')}<b id="gold">0</b></div>
        <div class="res" id="resIncome">${icon('income', 'gi inc')}<b id="income">+0</b><small>/s</small></div>
        <div class="res" id="resArmy">${icon('army', 'gi army')}<b id="pop">0/0</b></div>
        <button class="res armbtn" id="armW">${artSmall('armory_weapons', 'damage')}<b id="armWl">0</b><small>F</small></button>
        <button class="res armbtn" id="armA">${artSmall('armory_armor', 'armor')}<b id="armAl">0</b><small>V</small></button>
        <button class="res docbtn" id="docBtn"><img class="arts" src="${emblemUrl('crest_' + this.player.faction)}" alt=""><b id="docN">0</b><small>N</small></button>
      </div>`;
    this.root.appendChild(top);
    for (const id of ['elapsed', 'tbPause', 'clock', 'clockSub', 'dialRing', 'nexA', 'nexB', 'nexAbar', 'nexBbar', 'gatesA', 'gatesB', 'gold', 'income', 'pop', 'resGold', 'resIncome', 'resArmy', 'dial', 'armW', 'armA', 'armWl', 'armAl', 'docBtn', 'docN'])
      this.els[id] = top.querySelector('#' + id)!;
    (top.querySelector('#tbMenu') as HTMLElement).onclick = () => this.cb.showMenu();
    (top.querySelector('#tbHelp') as HTMLElement).onclick = () => this.cb.showHelp();
    const speeds = top.querySelectorAll<HTMLButtonElement>('#sp1, #sp2');
    speeds.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === 0));
      button.onclick = () => {
        this.cb.setSpeed(index + 1);
        speeds.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      };
    });
    this.els.scores = top.querySelector('#scores')!;
    this.els.scores.onclick = () => this.toggleScoreboard();
    (top.querySelector('#tbPause') as HTMLElement).onclick = () => this.cb.togglePauseGame();
    this.els.armW.onclick = () => this.cb.armory('weapons');
    this.els.armA.onclick = () => this.cb.armory('armor');
    this.els.docBtn.onclick = () => this.toggleDoctrines();
    this.tip(this.els.docBtn, () => `<h4>Doctrines <span class="hk">(N)</span></h4>Army-wide upgrades. Cost ${C.DOCTRINE_COST.join(' / ')} by tier.\n<span class="muted">Known: ${this.player.doctrines.length ? this.player.doctrines.map((id) => DOCTRINES[id].name).join(', ') : 'none yet'}</span>`);
    const armTip = (kind: 'weapons' | 'armor') => () => {
      const lvl = this.player.armory[kind];
      const name = kind === 'weapons' ? 'Weapons' : 'Armor';
      const per = kind === 'weapons' ? `+${Math.round(C.ARMORY_DAMAGE * 100)}% damage` : `+${Math.round(C.ARMORY_HP * 100)}% HP`;
      if (lvl >= C.ARMORY_MAX) return `<h4>${name} III</h4>Fully researched: all your new troops have ${kind === 'weapons' ? `+${Math.round(C.ARMORY_DAMAGE * 300)}% damage` : `+${Math.round(C.ARMORY_HP * 300)}% HP`}.`;
      const err = armoryError(this.player, kind);
      return `<h4>Research ${name} ${['I', 'II', 'III'][lvl]} <span class="hk">(${kind === 'weapons' ? 'F' : 'V'})</span></h4>${this.cost(armoryCost(lvl))}New troops: ${per}. <span class="muted">Needs Tier ${['I', 'II', 'III'][lvl]}.</span>${err && err !== 'not enough gold' ? `\n<span class="bad">${err[0].toUpperCase() + err.slice(1)}</span>` : ''}`;
    };
    this.tip(this.els.armW, armTip('weapons'));
    this.tip(this.els.armA, armTip('armor'));
    this.els.lanes = top.querySelector('#lanes')!;
    this.tip(this.els.lanes, () => '<h4>Lane strength</h4>Yours (blue) vs theirs (red). Icons: their main troops.\nLosing a lane? Switch a structure there (L) or send your champion.');
    this.tip(this.els.resGold, () => `<h4>Gold</h4>Gate kill: <b class="goldtxt">+${C.GATE_BOUNTY}</b>. Enemy building: <b class="goldtxt">+${Math.round(C.BUILDING_BOUNTY * 100)}%</b> of its cost.`);
    this.tip(this.els.resIncome, () => `<h4>Income</h4>Gold per second. More: income structure (C).`);
    this.tip(this.els.resArmy, () => `<h4>Army</h4>Troops / cap. At the cap, waves are skipped.\n${icon('house')} Each house (R): +${C.POP_PER_HOUSE} cap, up to ${C.POP_MAX}.`);
    this.tip(this.els.dial, () => `<h4>Waves</h4>Every ${C.PULSE_TICKS / C.TICK_RATE}s each structure sends its troops.`);
  }

  // ── Tier panel ────────────────────────────────────────────────────────────
  // A tab on the console rail above the command card, next to the structures each tier unlocks. It fills with gold
  // toward the next tier and lights up (with a coin clink, from the game) once the tier is affordable.

  private buildTier(con: HTMLElement): void {
    const el = h('button', { id: 'tierPanel', class: 'wc-frame' });
    el.innerHTML = `<span class="tp-icon">${icon('tier', 'gi tier')}</span><span class="tp-text"><b id="tpTitle"></b><small id="tpSub"></small></span><span class="tp-cost" id="tpCost"></span><span class="hk">T</span><i class="tp-bar"><i id="tpFill"></i></i>`;
    el.onclick = () => this.cb.tierUnlock();
    con.appendChild(el);
    this.els.tierPanel = el;
    for (const id of ['tpTitle', 'tpSub', 'tpCost', 'tpFill']) this.els[id] = el.querySelector('#' + id)!;
    const p = this.player;
    const roman = ['', 'I', 'II', 'III'];
    this.tip(el, () => {
      if (p.tier >= 3) return `<h4>Tier III</h4>All three tiers unlocked. Spend spare gold on upgrades (U), the Armory (F / V) and your Keystone.`;
      const next = factionBuildings(p.faction).filter((b) => b.tier === p.tier + 1);
      const line = (b: BuildingDef) => {
        if (b.kind === 'keystone') return `· <b>${b.name}</b> (keystone, from ${fmtTime(C.KEYSTONE_TIME)})`;
        if (b.kind === 'income') return `· <b>${b.name}</b> (income)`;
        const u = b.unit ? UNITS[b.unit] : null;
        return `· <b>${b.name}</b>${u ? `: ${u.name}${u.strong ? `\n   <span class="goodtxt">Strong vs ${u.strong}</span>` : ''}` : ''}`;
      };
      return `<h4>Unlock Tier ${roman[p.tier + 1]} <span class="hk">(T)</span></h4>${this.cost(tierUnlockCost(p))}<b>Unlocks:</b>\n${next.map(line).join('\n')}\n· Structure upgrade level ${p.tier} (U on a selected structure)\n· Armory level ${p.tier + 1}\n· ${this.retinueNote(p.tier + 1)}\n<span class="muted">Build a front line first: early tiers leave less gold for troops.</span>`;
    });
  }

  private updateTier(state: MatchState): void {
    const p = this.player;
    const el = this.els.tierPanel;
    const roman = ['', 'I', 'II', 'III'];
    const maxed = p.tier >= 3;
    el.classList.toggle('maxed', maxed);
    if (maxed) return;
    const cost = tierUnlockCost(p);
    const ready = p.gold >= cost;
    // Affordable from the start (600 gold vs 450), but it only starts to glow once the opening is over, at the same
    // moment the game says so: the first gold belongs in troops.
    el.classList.toggle('ready', ready);
    el.classList.toggle('glow', ready && state.tick > C.PREP_TICKS + C.sec(30));
    const title = ready ? `Tier ${roman[p.tier + 1]} ready` : `Tier ${roman[p.tier + 1]}`;
    const next = factionBuildings(p.faction).filter((b) => b.tier === p.tier + 1 && b.kind === 'production').map((b) => b.name);
    const sub = ready ? 'Click or press T to unlock' : `${cost - Math.floor(p.gold)} more gold · unlocks ${next.join(', ')}`;
    if (this.els.tpTitle.textContent !== title) this.els.tpTitle.textContent = title;
    if (this.els.tpSub.textContent !== sub) this.els.tpSub.textContent = sub;
    const c = `${icon('gold', 'gi gold')}${cost}`;
    if (this.els.tpCost.innerHTML !== c) this.els.tpCost.innerHTML = c;
    this.els.tpFill.style.width = `${Math.min(100, (100 * p.gold) / cost)}%`;
  }

  /** The next tier just became affordable: flash the tier panel once. */
  tierReadyFlash(): void {
    const el = this.els.tierPanel;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  /** What buying tier n does to the champion's retinue. */
  private retinueNote(n: number): string {
    const [guard, support] = FACTIONS[this.player.faction].retinue.map((id) => UNITS[id].name);
    if (n === 2) return `Retinue: a <b>${support}</b> joins your ${guard} at your champion's side`;
    return `Retinue: your ${guard} and ${support} are promoted to level 2`;
  }

  private cost(gold: number): string {
    const ok = this.player.gold >= gold;
    return `<div class="tcost ${ok ? '' : 'short'}">${icon('gold', 'gi gold')} ${gold}</div>`;
  }

  // ── Objectives tracker (WC3 quest log / MOBA objective timers) ────────────
  // Always-visible list of what to do next: the next tier, the Manifest Anchor, the enemy gates and the next timed
  // milestone. Each row has a tooltip that explains the rule in full. Click the title (or press O) to collapse it.

  private buildObjectives(): void {
    const box = h('div', { id: 'objectives', class: 'wc-frame' });
    box.innerHTML = `<div class="ob-title"><span>${icon('trophy')} Objectives</span><span class="hk">O</span></div>
      <div class="ob-row" id="opening"></div>
      <div class="ob-row" id="obAnchor"></div><div class="ob-row hidden" id="obZone"></div><div class="ob-row" id="obGates"></div><div class="ob-row" id="obNext"></div>`;
    this.root.appendChild(box);
    this.els.objectives = box;
    if (localStorage.getItem('fa_obj_collapsed') === '1') box.classList.add('collapsed');
    (box.querySelector('.ob-title') as HTMLElement).onclick = () => this.toggleObjectives();
    for (const id of ['opening', 'obAnchor', 'obZone', 'obGates', 'obNext']) this.els[id] = box.querySelector('#' + id)!;
    this.tip(this.els.obAnchor, () => `<h4>${artSmall('manifest_anchor', 'anchor')} Manifest Anchor</h4><b>How to capture:</b> stand your <b>champion</b> in the glowing circle for ${C.ANCHOR_CHANNEL / C.TICK_RATE}s, with no enemy champion inside.\nReward: <b class="goldtxt">+${C.ANCHOR_GOLD} gold</b> and a blessing: <b>Fury</b> (+${Math.round(C.ANCHOR_BUFF_VALUE * 100)}% attack speed) or <b>War-horn</b> (+1 troop per structure next wave).\n<span class="muted">From ${fmtTime(C.ANCHOR_FIRST)}, every ${C.ANCHOR_INTERVAL / C.TICK_RATE}s, alternating lanes.</span>`);
    this.tip(this.els.obZone, () => {
      const z = this.stateRef?.manifest;
      const intro = `Opens mid-field every ${C.ZONE_INTERVAL / C.TICK_RATE / 60} min from ${fmtTime(C.ZONE_FIRST)}, for ${C.ZONE_DURATION / C.TICK_RATE}s. Affects both armies inside.`;
      if (!z) return `<h4>Manifest Zones</h4>${intro}`;
      const d = PLANES[z.plane];
      return `<h4><i class="ob-plane" style="background:${d.color}"></i> ${d.plane}: ${d.name}</h4><b>Inside:</b> ${d.effect}.\n<b>Favours:</b> ${d.favours}.\n\n<span class="muted">${intro}</span>`;
    });
    this.tip(this.els.obGates, () => `<h4>${icon('gate')} Enemy defences</h4>Outer gate → inner gate → Nexus, in each lane.\nGate: <b class="goldtxt">+${C.GATE_BOUNTY}</b>, −${Math.round(C.NEXUS_CHIP_GATE * 100)}% Nexus. Tower: −${Math.round(C.NEXUS_CHIP_TOWER * 100)}% Nexus.\nBoth gates of a lane down: their Nexus and buildings are open.`);
    this.tip(this.els.obNext, () => {
      const rows = this.milestones(this.stateRef?.tick ?? 0).map((m) => `${m.done ? '<span class="muted">' : ''}${fmtTime(m.at)} · <b>${m.name}</b>: ${m.what}${m.done ? '</span>' : ''}`);
      return `<h4>${icon('hourglass')} Match timeline</h4>${rows.join('\n')}`;
    });
  }

  toggleObjectives(): void {
    const c = this.els.objectives.classList.toggle('collapsed');
    localStorage.setItem('fa_obj_collapsed', c ? '1' : '0');
  }

  private milestones(tick: number): { at: number; name: string; what: string; done: boolean }[] {
    const list = [
      { at: C.ANCHOR_FIRST, name: 'First Manifest Anchor', what: 'capture it with your champion' },
      { at: C.KEYSTONE_TIME, name: 'Keystone', what: 'build your faction\'s keystone (needs Tier III), then G to use it' },
      { at: C.OVERTIME_START, name: 'Sudden death', what: `structures take +${Math.round(C.OVERTIME_RAMP * 100)}% damage per minute` },
      { at: C.MATCH_CAP_TICKS, name: 'Time limit', what: 'highest Nexus HP wins, then gates, then anchors' },
      ...(this.stateRef?.manifestEnabled
        ? [0, 1, 2, 3].map((k) => C.ZONE_FIRST + k * C.ZONE_INTERVAL).filter((at) => at < C.MATCH_CAP_TICKS).map((at) => ({ at, name: 'Manifest Zone', what: 'a plane opens a zone mid-field' }))
        : []),
    ].sort((a, b) => a.at - b.at);
    return list.map((m) => ({ ...m, done: tick >= m.at }));
  }

  private updateObjectives(state: MatchState): void {
    const p = this.player;
    const set = (el: HTMLElement, html: string, cls = '') => {
      if (el.dataset.k !== html + cls) {
        el.dataset.k = html + cls;
        el.innerHTML = html;
        el.className = `ob-row ${cls}`;
      }
    };
    const opening = state.tick < C.sec(40);
    this.els.objectives.classList.toggle('opening', opening);
    if (opening) {
      const producers = p.buildings.filter(b => BUILDINGS[b.defId].kind === 'production');
      const first = producers[0];
      const next = factionBuildings(p.faction).find(d => d.hotkey === (first && BUILDINGS[first.defId].hotkey === '5' ? '6' : '5'))!;
      const lane = this.quickLane === 0 ? 'north' : 'south';
      const heading = !first ? 'Raise your first wave' : 'Reinforce your line';
      const instruction = p.gold < next.cost ? `Save ${Math.ceil(next.cost - p.gold)} gold for ${next.name}.`
        : `Press ${next.hotkey} twice for ${next.name} in the ${lane} lane.`;
      const guide = producers.length < 2
        ? `<b>${heading}</b><small>${instruction} ${state.tick === 0 ? 'Your first order starts the clock.' : 'Troops march automatically.'}</small>`
        : `<b>Lead the charge</b><small>Right-click the minimap to send ${CHAMPIONS[p.champion].name} down the ${first.lane === 0 ? 'north' : 'south'} lane. Hold Space to follow.</small>`;
      set(this.els.opening, `<div>${guide}</div>`, 'ready');
    }
    // Manifest Anchor
    const a = state.anchors.find((x) => x.active);
    if (a) {
      const where = a.y < 32 ? 'north' : 'south';
      const mine = a.channelTeam === p.team;
      const theirs = a.channelTeam >= 0 && !mine;
      const prog = a.channelStart >= 0 ? Math.min(100, Math.round((100 * (state.tick - a.channelStart)) / C.ANCHOR_CHANNEL)) : 0;
      set(
        this.els.obAnchor,
        `${artSmall('manifest_anchor', 'anchor')}<div><b>Anchor</b> active, ${where} centre · ${fmtTime(a.despawnTick - state.tick)}<small>${mine ? 'Capturing…' : theirs ? '<span class="bad">The enemy is capturing it!</span>' : `Send your champion: +${C.ANCHOR_GOLD}g and a blessing`}</small>${a.channelStart >= 0 ? `<i class="ob-bar ${theirs ? 'enemy' : ''}"><i style="width:${prog}%"></i></i>` : ''}</div>`,
        theirs ? 'alert' : 'ready',
      );
    } else if (state.tick < C.MATCH_CAP_TICKS) {
      const where = state.anchorSide % 2 === 0 ? 'north' : 'south';
      set(this.els.obAnchor, `${artSmall('manifest_anchor', 'anchor')}<div><b>Anchor</b> in ${fmtTime(Math.max(0, state.nextAnchorTick - state.tick))}<small>${where} centre · captured ${state.teams[p.team].anchorsCaptured} – ${state.teams[1 - p.team].anchorsCaptured}</small></div>`);
    }
    // Manifest Zone (optional rule)
    if (!state.manifestEnabled) set(this.els.obZone, '', 'hidden');
    else {
      const z = state.manifest;
      if (!z) set(this.els.obZone, `<i class="ob-plane"></i><div><b>Manifest Zone</b> in ${fmtTime(Math.max(0, state.nextManifestTick - state.tick))}<small>A plane opens a zone mid-field</small></div>`);
      else {
        const d = PLANES[z.plane];
        const where = MANIFEST_SITES[z.site].name;
        const dot = `<i class="ob-plane" style="background:${d.color}"></i>`;
        if (state.tick < z.openTick) set(this.els.obZone, `${dot}<div><b>${d.plane}</b> opens in ${fmtTime(z.openTick - state.tick)}<small>${d.name}, ${where}: ${d.effect}</small></div>`, 'soon');
        else {
          const surge = state.tick >= z.surgeTick;
          set(this.els.obZone, `${dot}<div><b>${d.plane}</b> · ${where} · ${fmtTime(z.closeTick - state.tick)}<small>${surge ? '<span class="goldtxt">Coterminous surge!</span> ' : ''}${d.effect}</small></div>`, surge ? 'ready' : '');
        }
      }
    }
    // Gates
    const enemy = 1 - p.team;
    const gates = state.entities.filter((e) => e.kind === 'structure' && e.team === enemy && e.structureType === 'gate');
    const down = gates.filter((g) => !g.alive).length;
    const open = ([0, 1] as const).filter((lane) => gates.filter((g) => g.gateLane === lane && !g.alive).length === 2).map((l) => (l ? 'south' : 'north'));
    const nexus = state.entities.find((e) => e.kind === 'structure' && e.team === enemy && e.structureType === 'nexus');
    const nx = nexus ? Math.round((100 * nexus.hp) / nexus.maxHp) : 0;
    set(
      this.els.obGates,
      `${icon('gate')}<div><b>Enemy gates</b> ${down}/${gates.length} broken<small>${open.length ? `<span class="goodtxt">The ${open.join(' and ')} lane is open: push the Nexus (${nx}%)</span>` : `Each gate: +${C.GATE_BOUNTY}g, −${Math.round(C.NEXUS_CHIP_GATE * 100)}% enemy Nexus`}</small></div>`,
      open.length ? 'ready' : '',
    );
    // Next milestone
    const m = this.milestones(state.tick).find((x) => !x.done && !x.name.startsWith('Tier') && !x.name.startsWith('First') && !x.name.startsWith('Manifest'));
    if (m) set(this.els.obNext, `${icon('hourglass')}<div><b>${m.name}</b> in ${fmtTime(m.at - state.tick)}<small>${m.what}</small></div>`, m.at - state.tick < C.sec(15) ? 'soon' : '');
    else set(this.els.obNext, '', 'hidden');
  }

  // ── Multiboard (Castle Fight scoreboard) ──────────────────────────────────

  toggleScoreboard(): void {
    this.els.board.hidden = !this.els.board.hidden;
    this.els.scores.setAttribute('aria-pressed', String(!this.els.board.hidden));
  }

  private buildMultiboard(): void {
    const mb = h('div', { id: 'multiboard', class: 'wc-frame' });
    mb.innerHTML = `<div class="mb-title"><span>Fractured Crossing</span><span id="mbTime">0:00</span></div>
      <table><thead><tr><th>Player</th><th title="Nexus HP">${icon('crown')}</th><th title="Gates standing">${icon('gate')}</th><th title="Income/s">${icon('income')}</th><th title="Army">${icon('army')}</th><th title="Troops lost">${icon('skull')}</th></tr></thead><tbody id="mbBody"></tbody></table>`;
    const title = mb.querySelector('.mb-title') as HTMLElement;
    this.els.board = mb;
    mb.hidden = true;
    title.onclick = () => this.toggleScoreboard();
    this.root.appendChild(mb);
    this.els.mbBody = mb.querySelector('#mbBody')!;
    this.els.mbTime = mb.querySelector('#mbTime')!;
  }

  private buildHeroIcon(): void {
    const def = CHAMPIONS[this.player.champion];
    const hi = h('button', { id: 'heroIcon', 'aria-label': 'Center on ' + def.name });
    hi.innerHTML = `<img src="${iconUrl(this.player.champion)}" alt=""><span class="lvl" id="hiLvl">1</span><span class="sp" id="hiSp"></span><div class="hb"><div id="hiHp"></div></div><div class="xb"><div id="hiXp"></div></div><div class="dead" id="hiDead"></div>`;
    hi.onclick = () => this.cb.centerHero();
    const faction = FACTIONS[this.player.faction];
    const passives = faction.id === 'karrnath' ? artSmall('harmony_lattice') + artSmall('soul_recycling') : artSmall('pack_momentum');
    this.tip(hi, () => `<h4>${def.name}</h4>${def.title}\nClick or Space: centre the camera on your champion.\n\n${passives} <b>${faction.passive.name}</b>\n${faction.passive.description}`);
    this.root.appendChild(hi);
    this.els.heroIcon = hi;
    this.els.hiLvl = hi.querySelector('#hiLvl')!;
    this.els.hiHp = hi.querySelector('#hiHp')!;
    this.els.hiXp = hi.querySelector('#hiXp')!;
    this.els.hiSp = hi.querySelector('#hiSp')!;
    this.els.hiDead = hi.querySelector('#hiDead')!;
  }

  // ── Console ───────────────────────────────────────────────────────────────

  quickLane: Lane = 0;

  private buildConsole(): HTMLElement {
    const con = h('div', { id: 'console' });
    con.innerHTML = `
      <div class="c-mapwrap"><div class="c-map"></div></div>
      <div class="c-mid">
        <div class="portrait"><div class="pframe"><img id="pImg" alt=""></div><div class="life"><i></i></div><div class="phealth" id="pHp"></div><div class="pmana" id="pSub"></div></div>
        <div class="info" id="info"></div>
        <div class="abar" id="abar"></div>
      </div>
      <div class="c-card"><div class="cmdcard" id="card"></div></div>`;
    this.root.appendChild(con);
    const lanes = h('div', { id: 'quick-lanes' });
    lanes.innerHTML = '<span>Quick build</span><button aria-pressed="true">North</button><button aria-pressed="false">South</button>';
    const buttons = lanes.querySelectorAll('button');
    buttons.forEach((button, index) => {
      button.onclick = () => {
        this.quickLane = index as Lane;
        buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      };
    });
    con.querySelector('.c-card')!.prepend(lanes);
    this.els.quickLanes = lanes;
    // Base view, recall and (commander mode) summon: one click each, above the minimap.
    const acts = h('div', { class: 'hero-actions' });
    const base = h('button', { 'aria-label': 'View base' }, `${icon('gate')}Base <span class="hk">B</span>`);
    base.onclick = () => this.cb.baseView();
    this.tip(base, () => '<h4>Base view <span class="hk">(B)</span></h4>Camera to your Nexus. Space: back to your champion.');
    const recall = h('button', { 'aria-label': 'Recall champion' }, `${icon('return')}Recall <span class="hk">⇧B</span>`);
    recall.onclick = () => this.cb.recall();
    this.tip(recall, () => `<h4>Recall <span class="hk">(Shift+B)</span></h4>Stand still ${C.RECALL_TICKS / C.TICK_RATE}s, then return to base.\n<span class="muted">Damage, moving or casting cancels it.</span>`);
    const summon = h('button', { 'aria-label': 'Summon commander' }, '');
    summon.onclick = () => this.cb.summon();
    this.tip(summon, () => `<h4>Summon commander <span class="hk">(E)</span></h4>Your champion joins the fight and acts on its own: ${Math.round((C.COMMANDER_POWER - 1) * 100)}% stronger than usual. Pick its lane under Quick build, its talents when offered.\nCost: ${C.COMMANDER_COST} + ${C.COMMANDER_COST_PER_LEVEL} per level. If it falls, summon it again once it has regrouped.`);
    acts.append(base, recall, summon);
    con.appendChild(acts);
    this.els.actRecall = recall;
    this.els.actSummon = summon;
    con.querySelector('.c-mapwrap')!.appendChild(this.els.lanes);
    const card = con.querySelector('#card') as HTMLElement;
    // Slots 0–9: the command card (structures, or the selected structure's orders).
    // Slots 10–13: the champion's abilities 1–4, in their own bar beside the hero info.
    const abar = con.querySelector('#abar') as HTMLElement;
    for (let i = 0; i < CARD + 4; i++) {
      const btn = h('button', { class: 'cmd empty' });
      this.slots.push({ btn, key: '' });
      if (i < CARD) card.appendChild(btn);
      else {
        // Icon on the left (with the rank-up + on its corner), name and rank pips beside it.
        const wrap = h('div', { class: 'aslot' });
        const iconBox = h('div', { class: 'aicon' });
        const meta = h('div', { class: 'ameta' });
        const label = h('div', { class: 'aname' });
        const j = i - CARD;
        const up = h('button', { class: 'lvup', 'aria-label': 'Rank up (Ctrl+' + (j + 1) + ')' }, '+');
        up.onclick = (ev) => {
          ev.stopPropagation();
          this.cb.skillUp(j);
        };
        this.tip(up, () => this.rankUpTip(j));
        const pips = h('div', { class: 'rpips' });
        iconBox.append(btn, up);
        meta.append(label, pips);
        wrap.append(iconBox, meta);
        this.upBtns.push(up);
        this.pipEls.push(pips);
        abar.appendChild(wrap);
        this.abLabels.push(label);
      }
    }
    this.els.pImg = con.querySelector('#pImg')!;
    this.els.life = con.querySelector('.life i')!;
    this.els.pHp = con.querySelector('#pHp')!;
    this.els.pSub = con.querySelector('#pSub')!;
    this.els.info = con.querySelector('#info')!;
    return con;
  }

  private control = { hero: true, progress: true, economy: true };
  private mode: GameMode = 'classic';

  /** Commander and duo: grey out the half of the side the computer plays for you. */
  setControl(control: { hero: boolean; progress: boolean; economy: boolean }, mode: GameMode, duo: 'hero' | 'base' | null): void {
    this.control = control;
    this.mode = mode;
    this.root.classList.toggle('no-economy', !control.economy);
    this.root.classList.toggle('no-hero', !control.hero);
    this.els.actRecall.style.display = control.hero ? '' : 'none';
    this.els.actSummon.style.display = mode === 'commander' ? '' : 'none';
    if (mode === 'commander') (this.els.quickLanes.querySelector('span') as HTMLElement).textContent = 'Lane';
    if (duo) this.message(duo === 'hero' ? 'Duo: you steer the champion, your partner builds. Champions hit far harder in Duo.' : 'Duo: you build, your partner steers the champion. Champions hit far harder in Duo.', 'gold', 9000);
    if (mode === 'commander') this.message('Commander: build an army, then summon your commander (E). It fights on its own.', 'gold', 9000);
  }

  private updateActions(state: MatchState, champ: Entity): void {
    const ch = champ.champ!;
    this.els.actRecall.classList.toggle('on', ch.recallStart >= 0);
    this.els.actRecall.classList.toggle('dim', !champ.alive);
    if (this.mode !== 'commander') return;
    const err = summonError(state, this.player, champ);
    const html = err === 'already in the field' ? `${icon('crown')}In the field`
      : err === 'regrouping' ? `${icon('hourglass')}Regroup ${Math.ceil((this.player.commanderReadyAt - state.tick) / C.TICK_RATE)}s`
        : `${icon('crown')}Summon <b class="goldtxt">${commanderCost(champ)}</b> <span class="hk">E</span>`;
    if (this.els.actSummon.innerHTML !== html) this.els.actSummon.innerHTML = html;
    this.els.actSummon.classList.toggle('ready', !err);
    this.els.actSummon.classList.toggle('dim', !!err && err !== 'already in the field');
  }

  /** Fill a command-card slot. Re-renders only when `key` changes. */
  private setSlot(i: number, key: string, html: string, onClick: (() => void) | null, tip: (() => string) | null): void {
    const s = this.slots[i];
    if (s.key === key) return;
    s.key = key;
    const hovered = s.btn.matches(':hover');
    const fresh = h('button', { class: 'cmd' });
    s.btn.replaceWith(fresh);
    s.btn = fresh;
    fresh.innerHTML = html;
    fresh.classList.toggle('empty', !onClick);
    if (onClick) fresh.onclick = onClick;
    if (tip) this.tip(fresh, tip);
    if (hovered) {
      this.tipFn = tip;
      this.tipEl = tip ? fresh : null;
      this.tooltip.style.display = tip ? 'block' : 'none';
    }
  }

  private champ() {
    return this.stateRef?.entityById.get(this.player.championEntity)?.champ;
  }

  /** Quiet "not yet" feedback on a command-card slot instead of a chat message. */
  shakeSlot(i: number): void {
    const b = this.slots[i]?.btn;
    if (!b) return;
    b.classList.remove('shake');
    void b.offsetWidth;
    b.classList.add('shake');
  }

  /** Flash the wave dial when your own wave leaves the base. */
  waveFlash(text: string): void {
    this.waveFlashUntil = performance.now() + 2200;
    this.waveFlashText = text;
    const d = this.els.dial;
    d.classList.remove('fire');
    void d.offsetWidth;
    d.classList.add('fire');
  }

  /** Big centred banner for match-defining moments (gate falls, keystones, sudden death). */
  announce(text: string, kind: 'good' | 'bad' | '' = ''): void {
    const el = h('div', { class: `announce ${kind}` }, text);
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  get popupOpen(): string {
    return this.els.popup.dataset.key ?? '';
  }

  message(text: string, kind: '' | 'good' | 'bad' | 'gold' = '', ms = 6000): void {
    const m = h('div', { class: `msg ${kind}` }, text);
    if (ms !== 6000) m.style.animationDuration = `${ms}ms`;
    this.els.messages.appendChild(m);
    setTimeout(() => m.remove(), ms);
    while (this.els.messages.children.length > 6) this.els.messages.firstChild!.remove();
  }

  update(state: MatchState, force = false): void {
    this.stateRef = state;
    const now = performance.now();
    const p = this.player;
    const champ = state.entityById.get(p.championEntity)!;
    const ch = champ.champ!;

    // Every frame: wave dial and the command card (cooldown sweeps).
    const pulseIn = nextPulseTick(state.tick) - state.tick;
    this.els.dialRing.style.setProperty('--p', String(1 - pulseIn / C.PULSE_TICKS));
    this.updateCard(state, p, champ);

    if (!force && now - this.lastText < 100) return;
    this.lastText = now;
    this.updateObjectives(state);
    this.updateActions(state, champ);
    // A tooltip whose button was replaced or left without a mouseleave must not stick on screen.
    if (this.tipFn && (!this.tipEl || !this.tipEl.isConnected || !this.tipEl.matches(':hover'))) {
      this.tipFn = null;
      this.tipEl = null;
      this.tooltip.style.display = 'none';
    }
    if (this.tipFn) {
      const t = this.tipFn();
      if (this.tooltip.innerHTML !== t) this.tooltip.innerHTML = t;
    }

    this.els.clock.textContent = state.tick ? Math.ceil(pulseIn / C.TICK_RATE) + 's' : 'Ready';
    this.els.elapsed.textContent = fmtTime(state.tick);
    this.els.tbPause.textContent = this.paused ? '▶' : '❚❚';
    this.els.tbPause.setAttribute('aria-label', this.paused ? 'Resume' : 'Pause');
    const sd = state.tick >= C.OVERTIME_START;
    this.els.dial.classList.toggle('sudden', sd);
    if (sd) {
      this.els.clockSub.dataset.sd = `×${+overtimeMult(state.tick).toFixed(2)} dmg`;
    }
    this.els.mbTime.textContent = fmtTime(state.tick);
    this.els.clockSub.textContent = this.paused ? 'Paused' : state.tick === 0 ? 'Planning' :
      now < this.waveFlashUntil ? this.waveFlashText : sd ? this.els.clockSub.dataset.sd! : 'Next wave';
    this.els.lanes.style.visibility = state.tick < C.PREP_TICKS ? 'hidden' : ''; // keeps its space: nothing shifts
    this.updateLanes(state);
    const nexus = [0, 1].map((t) => state.entities.find((e) => e.structureType === 'nexus' && e.team === t)!);
    const mine = nexus[p.team];
    const theirs = nexus[1 - p.team];
    this.els.nexA.textContent = `${Math.ceil(mine.hp)}`;
    this.els.nexB.textContent = `${Math.ceil(theirs.hp)}`;
    this.els.nexAbar.style.width = `${(100 * mine.hp) / mine.maxHp}%`;
    this.els.nexBbar.style.width = `${(100 * theirs.hp) / theirs.maxHp}%`;
    const pips = (team: number) => {
      const gates = state.entities.filter((e) => e.structureType === 'gate' && e.team === team).sort((a, b) => (a.gateLane! - b.gateLane!) * 2 + (a.gateOrder! - b.gateOrder!));
      return gates.map((g) => `<i class="${g.alive ? '' : 'down'}"></i>`).join('');
    };
    const ga = pips(p.team);
    const gb = pips(1 - p.team);
    if (this.els.gatesA.innerHTML !== ga) this.els.gatesA.innerHTML = ga;
    if (this.els.gatesB.innerHTML !== gb) this.els.gatesB.innerHTML = gb;

    this.els.gold.textContent = String(Math.floor(p.gold));
    this.els.resGold.classList.toggle('idle', this.nudgeBuild);
    this.els.income.textContent = `+${incomePerSecond(p).toFixed(1)}`;
    const pop = popUsed(state, p.index);
    const cap = popCap(p);
    this.els.pop.textContent = `${pop}/${cap}`;
    this.els.resArmy.classList.toggle('capped', pop >= cap);
    this.updateTier(state);

    this.els.hiLvl.textContent = String(ch.level);
    this.els.hiXp.style.width = `${ch.level >= C.CHAMPION_MAX_LEVEL ? 100 : (100 * ch.xp) / C.xpToNext(ch.level)}%`;
    const sp = ch.skillPoints > 0 ? `+${ch.skillPoints}` : '';
    if (this.els.hiSp.textContent !== sp) this.els.hiSp.textContent = sp;
    this.els.hiHp.style.width = `${champ.alive ? (100 * champ.hp) / champ.maxHp : 0}%`;
    this.els.hiDead.style.display = champ.alive ? 'none' : 'flex';
    for (const [kind, btn, lbl] of [['weapons', 'armW', 'armWl'], ['armor', 'armA', 'armAl']] as const) {
      const lvl = p.armory[kind];
      const t = ['0', 'I', 'II', 'III'][lvl];
      if (this.els[lbl].textContent !== t) this.els[lbl].textContent = t;
      const err = armoryError(p, kind);
      (this.els[btn] as HTMLButtonElement).classList.toggle('ready', !err);
      (this.els[btn] as HTMLButtonElement).classList.toggle('maxed', lvl >= C.ARMORY_MAX);
    }
    this.els.heroIcon.classList.toggle('low', champ.alive && champ.hp < champ.maxHp * 0.3);
    this.els.hiDead.textContent = champ.alive ? '' : `${Math.ceil((ch.respawnAt - state.tick) / 20)}`;

    const known = String(p.doctrines.length);
    if (this.els.docN.textContent !== known) this.els.docN.textContent = known;
    this.els.docBtn.classList.toggle('ready', doctrineChoicesAll(p).some((d) => !doctrineError(p, d.id)));
    this.els.docBtn.classList.toggle('on', this.doctrinesOpen);
    if (this.doctrinesOpen) this.renderDoctrines(p);
    this.updateMultiboard(state, nexus);
    this.updateInfo(state);
    this.updatePopup(state);
  }

  private updateLanes(state: MatchState): void {
    const pow = [
      [0, 0],
      [0, 0],
    ]; // [lane][ally/enemy]
    const cnt = [
      [0, 0],
      [0, 0],
    ];
    const foes: Array<Map<string, number>> = [new Map(), new Map()];
    for (const e of state.entities) {
      if (!e.alive || e.kind !== 'unit' || e.escort !== undefined) continue;
      const side = e.team === this.player.team ? 0 : 1;
      const dps = e.attackInterval > 0 ? (e.damage * C.TICK_RATE) / e.attackInterval : 0;
      pow[e.lane][side] += Math.sqrt(Math.max(1, e.hp) * Math.max(1, dps));
      cnt[e.lane][side]++;
      if (side === 1 && !e.summoned) foes[e.lane].set(e.defId, (foes[e.lane].get(e.defId) ?? 0) + e.pop);
    }
    (['laneN', 'laneS'] as const).forEach((id, lane) => {
      const el = this.els.lanes.querySelector('#' + id) as HTMLElement;
      const [a, b] = pow[lane];
      const frac = a + b > 0 ? a / (a + b) : 0.5;
      (el.querySelector('.la') as HTMLElement).style.width = `${frac * 100}%`;
      const lv = el.querySelector('.lv') as HTMLElement;
      const txt = `${cnt[lane][0]} vs ${cnt[lane][1]}`;
      if (lv.textContent !== txt) lv.textContent = txt;
      // The enemy's two biggest troop types in this lane (scouting at a glance).
      const top = [...foes[lane].entries()].sort((x, y) => y[1] - x[1]).slice(0, 2);
      const lc = el.querySelector('.lc') as HTMLElement;
      const key = top.map(([id]) => id).join(',');
      if (lc.dataset.k !== key) {
        lc.dataset.k = key;
        lc.innerHTML = top.map(([id]) => `<img src="${iconUrl(id, UNITS[id]?.model)}" title="${UNITS[id]?.name ?? id}" alt="">`).join('');
      }
      el.classList.toggle('losing', a + b > 0 && frac < 0.35);
      el.classList.toggle('winning', a + b > 0 && frac > 0.65);
    });
  }

  private updateMultiboard(state: MatchState, nexus: Entity[]): void {
    const rows = state.players.map((pl, i) => {
      const nx = nexus[pl.team];
      const gates = state.entities.filter((e) => e.structureType === 'gate' && e.team === pl.team && e.alive).length;
      const color = i === this.player.index ? 'var(--ally)' : 'var(--enemy)';
      const champ = state.entityById.get(pl.championEntity)!.champ!;
      const docs = pl.doctrines.map(id => DOCTRINES[id].name).join(' · ');
      return `<tr><td><i class="dot" style="background:${color}"></i>${i === this.player.index ? 'You' : this.names ? escapeHtml(this.names[i]) : 'Computer'} <span class="muted">${FACTIONS[pl.faction].name.split(' ')[0]} · ${CHAMPIONS[pl.champion].name} ${champ.level}</span>${docs ? `<div class="docs">${docs}</div>` : ''}</td><td>${Math.round((100 * nx.hp) / nx.maxHp)}%</td><td>${gates}/4</td><td>${incomePerSecond(pl).toFixed(1)}</td><td>${popUsed(state, i)}</td><td>${pl.stats.unitsLost}</td></tr>`;
    });
    const html = rows.join('');
    if (this.els.mbBody.innerHTML !== html) this.els.mbBody.innerHTML = html;
  }

  // ── Info panel (portrait + stats) ─────────────────────────────────────────

  private updateInfo(state: MatchState): void {
    const p = this.player;
    const b = p.buildings.find((x) => x.id === this.selectedBuilding);
    if (b) {
      this.root.classList.remove('hero-selected');
      return this.infoBuilding(state, b);
    }
    let e = this.inspected >= 0 ? state.entityById.get(this.inspected) : undefined;
    if (!e || !e.alive) {
      this.inspected = -1;
      e = state.entityById.get(p.championEntity)!;
    }
    this.root.classList.toggle('hero-selected', e.id === p.championEntity);
    this.infoEntity(state, e);
  }

  private setPortrait(model: string | undefined, hp: number, maxHp: number, sub: string, alive = true, fallback?: string): void {
    const url = iconUrl(model, fallback);
    const img = this.els.pImg as HTMLImageElement;
    if (img.dataset.m !== (model ?? '')) {
      img.dataset.m = model ?? '';
      img.src = url;
      img.style.visibility = url ? 'visible' : 'hidden';
    }
    const pct = maxHp > 0 ? hp / maxHp : 0;
    this.els.life.style.width = Math.min(100, Math.max(0, pct * 100)) + '%';
    this.els.life.style.backgroundColor = pct > 0.6 ? '#76bf83' : pct > 0.3 ? '#e9bd69' : '#ed7065';
    this.els.pHp.textContent = alive ? `${Math.ceil(hp)} / ${Math.round(maxHp)}` : 'Fallen';
    this.els.pHp.style.color = pct > 0.6 ? '#ace28d' : pct > 0.3 ? '#ffdb74' : '#ff8572';
    if (this.els.pSub.innerHTML !== sub) this.els.pSub.innerHTML = sub;
  }

  private infoEntity(state: MatchState, e: Entity): void {
    const mineTeam = e.team === this.player.team;
    const shield = totalShield(e);
    this.setPortrait(e.kind === 'structure' && e.structureType !== 'building' ? 'crest_' + e.faction : entityModel(e), e.hp, e.maxHp, shield > 0 ? `<span style="color:#bfe3ff">+${Math.round(shield)} shield</span>` : '', e.alive, entityFallback(e));
    const statuses = [...new Set(e.statuses.filter((s) => s.until > state.tick).map((s) => s.key.replace(/_/g, ' ')))];
    const dps = e.attackInterval > 0 ? (e.damage * C.TICK_RATE) / e.attackInterval : 0;
    const key = [e.id, e.damage, e.speed, statuses.join(), e.champ?.level, Math.floor((e.champ?.xp ?? 0) / 5), e.champ?.talents.join(), e.alive, e.alive ? 0 : Math.floor(state.tick / 20)].join('|');
    if (key === this.infoKey) return;
    this.infoKey = key;
    let line2 = '';
    let extra = '';
    if (e.kind === 'champion') {
      const def = CHAMPIONS[e.defId as 'aaren' | 'ruehnar'];
      const ch = e.champ!;
      const xpLine = ch.level >= C.CHAMPION_MAX_LEVEL ? 'max level' : `${Math.floor(ch.xp)} / ${C.xpToNext(ch.level)} XP`;
      line2 = `Level ${ch.level} ${def.title} · ${xpLine}`;
      const tals = ch.talents.map((c, tier) => (c >= 0 ? def.talents[tier][c].name : null)).filter(Boolean);
      const stats = `<div class="hero-stats"><span>${icon('damage')}<b>${Math.round(e.damage)}</b> ${DMG_NAME[e.damageType]} · ${dps.toFixed(0)} DPS · range ${e.range.toFixed(1)}</span><span>${icon('armor')}<b>${ARMOR_NAME[e.armor] ?? e.armor}</b> armor · speed ${e.speed.toFixed(1)}</span></div>`;
      extra = `${stats}<div class="iline">${e.defId === 'aaren' ? artSmall('workshop') : artSmall('griffon_companion', 'griffon')}<span><b>${def.passive.name}:</b> <span class="muted">${def.passive.description}</span></span></div>${tals.length ? `<div class="iline"><span>Talents: <b>${tals.join(', ')}</b></span></div>` : ''}`;
      if (!e.alive) extra += `<div class="iline bad">Respawning in ${Math.ceil((ch.respawnAt - state.tick) / 20)}s</div>`;
    } else if (e.kind === 'unit') {
      const u = UNITS[e.defId];
      line2 = `${u ? u.role[0].toUpperCase() + u.role.slice(1) : ''}${e.upgradeLevel ? ` · upgrade ${e.upgradeLevel}` : ''}${e.summoned ? ' · summoned' : ''}`;
      extra = u ? counterLines(u, 'iline vs') || `<div class="iline muted">${u.description}</div>` : '';
    } else {
      line2 = e.structureType === 'nexus' ? 'Destroy it to win.' : e.structureType === 'gate' ? 'Blocks the lane.' : e.structureType === 'building'
        ? `Kill it: <b class="goldtxt">+${Math.round(BUILDINGS[e.defId].cost * C.BUILDING_BOUNTY)}</b> gold` : 'Defends the base.';
    }
    const effects = statuses.length ? `<div class="iline buffs">${statuses.map(s => `<span class="buff">${s}</span>`).join('')}</div>` : '';
    if (e.kind === 'champion') {
      this.els.info.innerHTML = `<div class="hero-summary">
        <div class="hero-heading"><span class="iname ${mineTeam ? '' : 'enemy'}">${entityName(e)}</span>
          <span class="isub">${line2}</span></div>
        ${extra}${effects}</div>`;
      return;
    }
    this.els.info.innerHTML = `<div class="icol">
      <div class="iname ${mineTeam ? '' : 'enemy'}">${entityName(e)}</div><div class="isub">${line2}</div>
      <div class="stats">
        ${e.damage > 0 ? `<div class="stat">${icon('damage')}<span><b>${Math.round(e.damage)}</b> ${DMG_NAME[e.damageType]}<small>${dps.toFixed(0)} DPS<br>Range&nbsp;${e.range.toFixed(1)}</small></span></div>` : ''}
        <div class="stat">${icon('armor')}<span><b>${ARMOR_NAME[e.armor] ?? e.armor}</b> armor${e.kind !== 'structure' ? `<small>Speed&nbsp;${e.speed.toFixed(1)}</small>` : ''}</span></div>
      </div>
      ${effects}</div>
      <div class="icol2">${extra}</div>`;
  }

  private infoBuilding(state: MatchState, b: Building): void {
    const def = BUILDINGS[b.defId];
    const unit = def.unit ? UNITS[def.unit] : null;
    const ent = b.entityId >= 0 ? state.entityById.get(b.entityId) : undefined;
    const build = b.queued ? 0 : b.completed ? 1 : Math.max(0, Math.min(1, (state.tick - b.startTick) / Math.max(1, b.doneTick - b.startTick)));
    this.setPortrait(purchaseArtId(def), 1, 1, '');
    const hpFrac = ent ? ent.hp / ent.maxHp : 1;
    this.els.life.style.width = (b.completed ? hpFrac : build) * 100 + '%';
    this.els.life.style.backgroundColor = b.queued ? '#8a8a8a' : hpFrac < 0.35 ? '#ed7065' : b.paused ? '#e9bd69' : '#76bf83';
    this.els.pHp.textContent = b.queued ? 'Queued' : ent ? `${Math.ceil(ent.hp)} / ${Math.round(ent.maxHp)}` : `${Math.round(build * 100)}%`;
    this.els.pHp.style.color = b.queued ? '#cfcfcf' : hpFrac < 0.35 ? '#ff8572' : '#3cff4f';
    const pulseIn = nextPulseTick(state.tick) - state.tick;
    const key = ['b', b.id, b.level, b.lane, b.paused, b.completed, b.queued, Math.floor(build * 50), Math.ceil(pulseIn / 20), Math.ceil(this.player.gold / 10)].join('|');
    if (key === this.infoKey) return;
    this.infoKey = key;
    const status = b.queued
      ? `<div class="progress"><div style="width:${Math.min(100, (this.player.gold / def.cost) * 100)}%"></div><span>${icon('hourglass')} Waiting for gold: ${Math.floor(this.player.gold)} / ${def.cost}</span></div>`
      : !b.completed
        ? `<div class="progress"><div style="width:${build * 100}%"></div><span>${icon('hammer')} ${Math.ceil((b.doneTick - state.tick) / 20)}s</span></div>`
        : unit && !b.paused
          ? `<div class="progress wave"><div style="width:${(1 - pulseIn / C.PULSE_TICKS) * 100}%"></div><span>Next wave ${Math.ceil(pulseIn / 20)}s</span></div>`
          : '';
    const kind = def.kind === 'income' ? 'Income' : def.kind === 'housing' ? 'House' : def.kind === 'keystone' ? 'Keystone' : `Level ${b.level}/2`;
    this.els.info.innerHTML = `<div class="icol">
      <div class="iname">${def.name}</div>
      ${unit ? `<div class="produces"><img src="${iconUrl(unit.id, unit.model)}" alt=""><div><b>${unit.perPulse}× ${unit.name}</b><br><span class="muted">${icon('lane')} ${b.lane === 0 ? 'North' : 'South'} lane</span></div></div>` : `<div class="isub">${kind} · ${def.description}</div>`}
      </div><div class="icol2">${unit ? counterLines(unit, 'iline vs') : ''}
      ${status}</div>`;
  }

  // ── Command card ──────────────────────────────────────────────────────────

  private updateCard(state: MatchState, p: Player, champ: Entity): void {
    const b = p.buildings.find((x) => x.id === this.selectedBuilding);
    this.root.classList.toggle('inspecting-building', !!b);
    if (b) this.cardBuilding(p, b);
    else this.cardDefault(state, p);
    this.updateAbilities(state, p, champ);
  }

  private cardDefault(state: MatchState, p: Player): void {
    const defs = factionBuildings(p.faction);
    const ks = KEYSTONES[p.faction];
    defs.forEach((def, i) => {
      // Once the keystone structure stands, its slot becomes the keystone power.
      if (def.kind === 'keystone' && p.buildings.some((x) => x.defId === def.id && x.completed)) {
        const err = keystoneError(state, p);
        const cdLeft = err === 'on cooldown' ? (p.keystoneReadyAt - state.tick) / 20 : 0;
        const frac = cdLeft > 0 ? cdLeft / ks.cooldown : 0;
        const k = `ks|${err}|${Math.ceil(cdLeft * 4)}|${this.keystoneTargeting}`;
        this.setSlot(
          i,
          k,
          `${p.faction === 'karrnath' ? art('overclock') : art('sandworm_emergence', 'sandworm')}<span class="hk">G</span>${cdLeft > 0 ? `<div class="sweep" style="--p:${frac}"></div><span class="cdnum">${Math.ceil(cdLeft)}</span>` : ''}`,
          () => this.cb.keystone(),
          () => `<h4>${p.faction === 'talenta' ? artSmall('sandworm') + ' ' : ''}${ks.name} <span class="hk">(G)</span></h4><div class="tcd">${ks.cooldown}s cooldown · radius ${ks.radius}</div>${ks.description}${err && err !== 'on cooldown' ? `\n<span class="bad">${err}</span>` : ''}`,
        );
        this.slots[i].btn.classList.add('ab');
        this.slots[i].btn.classList.toggle('cd', cdLeft > 0);
        this.slots[i].btn.classList.toggle('active', this.keystoneTargeting);
        this.slots[i].btn.classList.toggle('dim', !!err && err !== 'on cooldown');
        return;
      }
      const err = buildError(state, p, def.id, -1, -1);
      const locked = def.tier > p.tier || (def.kind === 'keystone' && state.tick < C.KEYSTONE_TIME);
      const poor = !locked && p.gold < def.cost;
      const otherErr = !!err && err !== 'invalid placement' && !locked && !poor;
      const k = `b|${def.id}|${locked}|${poor}|${otherErr}|${this.activeBlueprint === def.id}`;
      this.setSlot(
        i,
        k,
        `<img src="${iconUrl(purchaseArtId(def))}" alt="">${roleBadge(def)}<span class="hk">${def.hotkey.toUpperCase()}</span><span class="cost">${def.cost}</span>${locked ? `<span class="lock">${def.kind === 'keystone' ? fmtTime(C.KEYSTONE_TIME) : 'Tier ' + ['', 'I', 'II', 'III'][def.tier]}</span>` : ''}`,
        () => this.cb.selectBlueprint(def.id),
        () => buildingTooltip(def, this.player, state),
      );
      const btn = this.slots[i].btn;
      btn.classList.add('bld');
      btn.classList.toggle('locked', locked);
      btn.classList.toggle('poor', poor);
      btn.classList.toggle('dim', otherErr);
      btn.classList.toggle('active', this.activeBlueprint === def.id);
      btn.classList.toggle('nudge', this.nudgeBuild && (!err || err === 'invalid placement') && def.kind === 'production' && this.activeBlueprint === null && p.buildings.length * 4 < 36);
    });
  }

  private updateAbilities(_state: MatchState, p: Player, champ: Entity): void {
    const ch = champ.champ!;
    const abilities = CHAMPIONS[p.champion].abilities;
    abilities.forEach((a, j) => {
      const i = CARD + j;
      const cd = ch.cooldowns[j];
      const rank = ch.ranks[j];
      const locked = rank <= 0;
      const dead = !champ.alive;
      const cdS = cd / C.TICK_RATE;
      const fullCd = rankCooldown(ch, j, a.cooldown);
      const frac = locked ? 0 : cd > 0 ? cd / (fullCd * C.TICK_RATE) : 0;

      const canUp = !skillUpError(champ, j);
      this.upBtns[j].classList.toggle('show', canUp);
      const maxRank = j === 3 ? C.ULT_MAX_RANK : C.BASIC_MAX_RANK;
      const pips = Array.from({ length: maxRank }, (_, r) => `<i class="${r < rank ? 'on' : ''}"></i>`).join('');
      if (this.pipEls[j].innerHTML !== pips) this.pipEls[j].innerHTML = pips;
      const lockText = j === 3 && ch.level < C.ULT_RANK_LEVELS[0] ? `Lv ${C.ULT_RANK_LEVELS[0]}` : 'Learn';
      const k = `a|${j}|${Math.ceil(cdS * 4)}|${locked}|${dead}|${this.activeSlot === j}|${rank}|${lockText}`;
      this.setSlot(
        i,
        k,
        `${art(a.id)}<span class="hk">${a.key}</span>${locked ? `<span class="lock">${lockText}</span>` : ''}${frac > 0 ? `<div class="sweep" style="--p:${Math.min(1, frac)}"></div><span class="cdnum">${Math.ceil(cdS)}</span>` : ''}`,
        () => this.cb.castSlot(j),
        () => {
          const c = this.champ();
          const tal = c ? talentNote(this.player.champion, j, c.talents) : '';
          const summon = ({ arcbolt_turret: 'arcbolt_turret_unit', repair_drone: 'repair_drone_unit', griffon_dive: 'griffon' } as Record<string, string>)[a.id];
          const r = c ? c.ranks[j] : 1;
          const pow = c ? Math.round((rankPower(c, j) - 1) * 100) : 0;
          const cdNow = c ? Math.round(rankCooldown(c, j, a.cooldown) * 10) / 10 : a.cooldown;
          const max = j === 3 ? C.ULT_MAX_RANK : C.BASIC_MAX_RANK;
          const rankLine = r > 0 ? `Rank ${r}/${max}${pow ? ` · +${pow}% power` : ''}` : 'Not learned';
          const nextLine = j === 3
            ? `Ranks at levels ${C.ULT_RANK_LEVELS.join(', ')}: +${Math.round(C.ULT_RANK_POWER * 100)}% power and −${C.ULT_RANK_COOLDOWN}s cooldown each.`
            : `Each rank: +${Math.round(C.RANK_POWER * 100)}% power, −${Math.round(C.RANK_COOLDOWN * 100)}% cooldown (rank r needs level 2r−2).`;
          return `<h4>${summon ? artSmall(summon) + ' ' : ''}${a.name} <span class="hk">(${a.key})</span></h4><div class="tcd">${cdNow}s cooldown${a.range ? ` · range ${a.range}` : ''}${a.targeting === 'ally' ? ' · press twice to cast on yourself' : ''} · ${rankLine}</div>${a.description}\n<span class="muted">${nextLine} Rank up with + or Ctrl+${a.key}.</span>${tal}`;
        },
      );
      const btn = this.slots[i].btn;
      btn.classList.add('ab');
      btn.classList.toggle('active', this.activeSlot === j);
      btn.classList.toggle('dim', dead);
      btn.classList.toggle('unlearned', locked);
      btn.classList.toggle('cd', !locked && frac > 0);
      if (this.abLabels[j].textContent !== a.name) this.abLabels[j].textContent = a.name;
      this.abLabels[j].parentElement!.parentElement!.classList.toggle('unlearned', locked);
    });
  }

  /** Hovering the + over an ability: exactly what the next rank changes. */
  private rankUpTip(j: number): string {
    const state = this.stateRef;
    const champ = state?.entityById.get(this.player.championEntity);
    const c = champ?.champ;
    if (!champ || !c) return '';
    const a = CHAMPIONS[this.player.champion].abilities[j];
    const r = c.ranks[j];
    const max = j === 3 ? C.ULT_MAX_RANK : C.BASIC_MAX_RANK;
    const err = skillUpError(champ, j);
    const next = { ...c, ranks: c.ranks.map((v, i) => (i === j ? v + 1 : v)) as typeof c.ranks };
    const ap = abilityPower(champ);
    const sec = (v: number) => `${Math.round(v * 10) / 10}s`;
    const hk = `<span class="hk">(Ctrl+${a.key})</span>`;
    const why = err && err !== 'no skill points' ? `\n<span class="bad">${err[0].toUpperCase() + err.slice(1)}</span>` : '';
    if (r <= 0) {
      const vals = (a.scales ?? []).map((sc) => `${sc.label}: <b>${Math.round(sc.base * ap * rankPower(next, j))}</b>`);
      return `<h4>Learn ${a.name} ${hk}</h4>${a.description}${vals.length ? '\n' + vals.join('\n') : ''}\nCooldown: <b>${sec(rankCooldown(next, j, a.cooldown))}</b>${why}`;
    }
    if (r >= max) return `<h4>${a.name}</h4>Max rank (${max}/${max}).`;
    const rows = (a.scales ?? []).map((sc) => `${sc.label}: ${Math.round(sc.base * ap * rankPower(c, j))} → <b class="goodtxt">${Math.round(sc.base * ap * rankPower(next, j))}</b>`);
    rows.push(`Cooldown: ${sec(rankCooldown(c, j, a.cooldown))} → <b class="goodtxt">${sec(rankCooldown(next, j, a.cooldown))}</b>`);
    return `<h4>Rank up ${a.name}: ${r} → ${r + 1} of ${max} ${hk}</h4>${rows.join('\n')}${why}`;
  }

  private cardBuilding(p: Player, b: Building): void {
    const def = BUILDINGS[b.defId];
    const upErr = upgradeError(p, b);
    const refund = b.completed ? Math.floor(b.invested * C.SELL_REFUND) : b.invested;
    const prod = def.kind === 'production';
    for (let i = 0; i < CARD; i++) {
      let k = `e${i}`;
      let html = '';
      let click: (() => void) | null = null;
      let tip: (() => string) | null = null;
      if (prod && i === 0) {
        k = `up|${b.id}|${b.level}|${upErr}`;
        const why = !upErr || upErr === 'not enough gold' ? '' : upErr === 'max level' ? 'Max' : upErr === 'under construction' ? 'Building' : upErr.replace('requires ', '').replace(/Tier (\d)/, (_m, n) => 'Tier ' + ['', 'I', 'II', 'III'][Number(n)]);
        html = `${icon('upgrade', 'gi big')}<span class="hk">U</span>${b.level < 2 ? `<span class="cost">${upgradeCost(b.defId)}</span>` : ''}${why ? `<span class="lock">${why}</span>` : ''}`;
        click = () => this.cb.upgrade(b.id);
        tip = () => {
          const e = upgradeError(this.player, b);
          return `<h4>Upgrade to level ${Math.min(2, b.level + 1)} <span class="hk">(U)</span></h4>${b.level < 2 ? this.cost(upgradeCost(b.defId)) : ''}Troops from this structure get +12% HP and damage.\n<span class="muted">Level 1 needs Tier II, level 2 needs Tier III.</span>${e ? `\n<span class="bad">${e[0].toUpperCase() + e.slice(1)}</span>` : ''}`;
        };
      } else if (prod && i === 1) {
        k = `lane|${b.id}|${b.lane}`;
        html = `${icon('lane', 'gi big')}<span class="hk">L</span><span class="tag">${b.lane === 0 ? 'N' : 'S'}</span>`;
        click = () => this.cb.toggleLane(b.id);
        tip = () => `<h4>Switch lane <span class="hk">(L)</span></h4>Now sending troops down the <b>${b.lane === 0 ? 'north' : 'south'}</b> lane.`;
      } else if (prod && i === 2) {
        k = `pause|${b.id}|${b.paused}`;
        html = `<span class="glyph">${b.paused ? '▶' : '❚❚'}</span><span class="hk">Z</span>`;
        click = () => this.cb.togglePause(b.id);
        tip = () => `<h4>${b.paused ? 'Resume' : 'Hold'} production <span class="hk">(Z)</span></h4>${b.paused ? 'Send troops again each wave.' : 'Stop sending troops (frees army space).'}`;
      } else if (i === CARD - 2) {
        k = `sell|${b.id}|${refund}|${b.completed}`;
        html = `${icon(b.completed ? 'sell' : 'cancel', 'gi big')}<span class="hk">X</span>${refund > 0 ? `<span class="cost plus">+${refund}</span>` : ''}`;
        click = () => this.cb.sell(b.id);
        tip = () => `<h4>${b.completed ? 'Sell' : b.queued ? 'Remove from queue' : 'Cancel construction'} <span class="hk">(X)</span></h4>${refund > 0 ? `Refund <b class="goldtxt">${refund}</b> gold.` : 'Nothing spent yet.'}`;
      } else if (i === CARD - 1) {
        k = 'back';
        html = `${icon('cancel', 'gi big')}<span class="hk">Esc</span>`;
        click = () => this.cb.deselect();
        tip = () => '<h4>Back <span class="hk">(Esc)</span></h4>Return to construction and abilities.';
      }
      this.setSlot(i, k, html, click, tip);
      this.slots[i].btn.classList.toggle('dim', i === 0 && !!upErr);
    }
  }

  private updatePopup(state: MatchState): void {
    const p = this.player;
    const ch = state.entityById.get(p.championEntity)!.champ!;
    const popup = this.els.popup;
    let key = '';
    if (ch.talentPending >= 0 && this.control.progress) key = `talent${ch.talentPending}`; // in Duo (base) your partner picks
    else if (state.teams[p.team].pendingBuffChoice >= 0) key = 'anchor';
    if (popup.dataset.key === key) {
      if (key) this.popupTimer(key);
      return;
    }
    popup.dataset.key = key;
    this.popupAt = this.popupTick = performance.now();
    if (!key) {
      popup.style.display = 'none';
      return;
    }
    audio.ui('level_up', 0.7);
    popup.style.display = 'flex';
    popup.classList.remove('fresh');
    void popup.offsetWidth;
    popup.classList.add('fresh');
    if (key.startsWith('talent')) {
      const tier = ch.talentPending;
      const opts = CHAMPIONS[p.champion].talents[tier];
      popup.innerHTML = `<h3>Level ${C.TALENT_LEVELS[tier]}: choose a talent <span class="muted">(permanent)</span></h3><div class="choices"></div><div class="ptimer"></div>`;
      const row = popup.querySelector('.choices')!;
      opts.forEach((t, i) => {
        const b = h('button', {}, `<div class="dhead"><b><span class="hk">⇧${i + 1}</span> ${t.name}</b></div><span class="muted">${t.description}</span>`);
        b.onclick = () => this.cb.talent(i);
        row.appendChild(b);
      });
    } else {
      popup.innerHTML = `<h3>${artSmall('manifest_anchor', 'anchor')} Manifest Anchor captured: choose a blessing</h3><div class="choices"></div><div class="ptimer"></div>`;
      const row = popup.querySelector('.choices')!;
      const a = h('button', {}, `<div class="dhead">${artSmall('blessing_fury', 'swords')}<b><span class="hk">⇧1</span> Fury</b></div><span class="muted">+${Math.round(C.ANCHOR_BUFF_VALUE * 100)}% attack speed for your whole army for ${C.ANCHOR_BUFF_TICKS / C.TICK_RATE}s</span>`);
      a.onclick = () => this.cb.anchorBuff('attack');
      const m = h('button', {}, `<div class="dhead">${artSmall('blessing_warhorn', 'army')}<b><span class="hk">⇧2</span> War-horn</b></div><span class="muted">Every troop structure sends one extra troop on the next wave</span>`);
      m.onclick = () => this.cb.anchorBuff('reinforce');
      row.append(a, m);
    }
    this.popupTimer(key);
  }

  /** Popups pick the first option by themselves after a while, so they never block a busy player. */
  private popupTimer(key: string): void {
    const now = performance.now();
    if (this.paused) this.popupAt += now - this.popupTick;
    this.popupTick = now;
    const limit = key === 'anchor' ? 10 : 20;
    const left = limit - (performance.now() - this.popupAt) / 1000;
    const el = this.els.popup.querySelector('.ptimer') as HTMLElement | null;
    if (el) {
      const t = `Click or Shift+1/2 · picks <b>${key === 'anchor' ? 'Fury' : 'the first'}</b> in ${Math.max(0, Math.ceil(left))}s`;
      if (el.innerHTML !== t) el.innerHTML = t;
    }
    if (left <= 0) {
      this.popupAt = performance.now() + 5000; // don't re-fire while the command is in flight
      this.choosePopup(0);
    }
  }

  /** Pick option `i` of the open popup (keyboard or timeout). Returns false when no popup is open. */
  choosePopup(i: number): boolean {
    const key = this.els.popup.dataset.key ?? '';
    if (!key) return false;
    if (key.startsWith('talent')) {
      if (i > 1) return false;
      this.cb.talent(i);
    } else if (i > 1) return false;
    else this.cb.anchorBuff(i === 0 ? 'attack' : 'reinforce');
    audio.ui('ui_confirm', 0.8);
    return true;
  }

  // ── Nexus: doctrines ──────────────────────────────────────────────────────

  doctrinesOpen = false;
  private doctrineKey = '';

  toggleDoctrines(open = !this.doctrinesOpen): void {
    if (open === this.doctrinesOpen) return;
    this.doctrinesOpen = open;
    this.doctrineKey = '';
    this.els.doctrines.style.display = open ? 'block' : 'none';
    audio.ui(open ? 'ui_open' : 'ui_close', 0.6);
    if (open) this.renderDoctrines(this.player);
  }

  private renderDoctrines(p: Player): void {
    const all = doctrineChoicesAll(p);
    const key = all.map((d) => `${d.id}:${doctrineError(p, d.id)}`).join('|') + p.buildings.length;
    if (key === this.doctrineKey) return;
    this.doctrineKey = key;
    const roman = ['I', 'II', 'III'];
    const el = this.els.doctrines;
    el.innerHTML = `<header><img src="${emblemUrl('crest_' + p.faction)}" alt=""><div><h3>Nexus · Doctrines</h3><span class="muted">Army-wide upgrades for ${FACTIONS[p.faction].name}. Buy as many as you can afford; each needs its army tier.</span></div><button class="dclose" aria-label="Close">✕ <span class="hk">N</span></button></header>
      <div class="dcols">${[0, 1, 2].map((tier) => `<section><h4>Tier ${roman[tier]} <span class="dcost">${icon('gold', 'gi gold')} ${C.DOCTRINE_COST[tier]}</span></h4>${doctrineChoices(p.faction, tier).map((d) => {
        const err = doctrineError(p, d.id);
        const owned = err === 'already known';
        const locked = !!err && err.startsWith('requires');
        const poor = err === 'not enough gold';
        const own = d.building ? p.buildings.filter((b) => b.defId === d.building).length : -1;
        const fit = d.building ? (own > 0 ? `<span class="goodtxt">You have ${own} ${BUILDINGS[d.building].name}${own > 1 ? 's' : ''}</span>` : `<span class="muted">For ${BUILDINGS[d.building].name}</span>`) : '<span class="muted">Army-wide</span>';
        const state = owned ? '<span class="dstate own">Known</span>' : locked ? `<span class="dstate lock">Needs Tier ${roman[tier]}</span>` : `<span class="dstate ${poor ? 'poor' : 'buy'}">Buy · ${C.DOCTRINE_COST[tier]}</span>`;
        return `<button class="dcard ${owned ? 'owned' : ''} ${locked ? 'locked' : ''} ${poor ? 'poor' : ''}" data-id="${d.id}"><img src="${emblemUrl(d.id)}" alt=""><div><b>${d.name}</b><p>${d.description}</p>${fit}</div>${state}</button>`;
      }).join('')}</section>`).join('')}</div>`;
    el.querySelector<HTMLButtonElement>('.dclose')!.onclick = () => this.toggleDoctrines(false);
    el.querySelectorAll<HTMLButtonElement>('.dcard').forEach((b) => (b.onclick = () => this.cb.doctrine(b.dataset.id!)));
  }

  /** Online match: no game speed or pause buttons (both players share one clock). */
  setOnline(names: [string, string]): void {
    this.names = names;
    this.root.querySelector('#topbar .speed')?.remove();
  }

  /** Centre banner while the simulation waits for the other player (null hides it). */
  waiting(text: string | null): void {
    let el = this.root.querySelector('#netWait') as HTMLElement | null;
    if (!text) return void el?.remove();
    if (!el) {
      el = h('div', { id: 'netWait', class: 'wc-frame' });
      this.root.appendChild(el);
    }
    if (el.textContent !== text) el.textContent = text;
  }

  /** Open the chat box; `send` gets the text on Enter. Esc or an empty line closes it. */
  openChat(send: (text: string) => void): void {
    if (this.root.querySelector('#chatBox')) return;
    const box = h('div', { id: 'chatBox', class: 'wc-frame' }, '<span>Say:</span><input maxlength="200" autocomplete="off">');
    const input = box.querySelector('input')!;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true; // removing the box fires blur, which calls close again
      box.remove();
    };
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const t = input.value.trim();
        if (t) send(t);
        close();
      } else if (e.key === 'Escape') close();
    };
    input.onkeyup = (e) => e.stopPropagation();
    input.onblur = close;
    this.root.appendChild(box);
    input.focus();
  }

  /** A chat line in the message log (text is escaped). */
  chatLine(name: string, text: string, mine: boolean): void {
    this.message(`<b class="${mine ? 'chatme' : 'chatthem'}">${escapeHtml(name)}:</b> ${escapeHtml(text)}`, '', 12000);
  }

  dispose(): void {
    window.removeEventListener('resize', this.fitScale);
    this.root.remove();
  }
}

function doctrineChoicesAll(p: Player) {
  return [0, 1, 2].flatMap((t) => doctrineChoices(p.faction, t));
}

function talentNote(champ: Player['champion'], slot: number, chosen: number[]): string {
  const tal = CHAMPIONS[champ].talents;
  const notes: string[] = [];
  chosen.forEach((c, tier) => {
    if (c < 0) return;
    const t = tal[tier][c];
    const name = CHAMPIONS[champ].abilities[slot].name;
    if (t.description.includes(name.split(' ')[0]) || t.description.toLowerCase().includes(name.split(' ').pop()!.toLowerCase())) {
      notes.push(`<span class="goodtxt">Talent: ${t.name}: ${t.description}</span>`);
    }
  });
  return notes.length ? '\n' + notes.join('\n') : '';
}

const pctClass = (m: number) => (m >= 1.1 ? 'goodtxt' : m <= 0.85 ? 'bad' : 'muted');

/** "Deals: Light 125% · Heavy 75% · Buildings 60%" and "Takes: Normal 75% · Magic 135% · Siege 90%". */
export function matchupLine(u: { damageType: keyof typeof C.DAMAGE_MULT; armor: ArmorType; bonusVsHeavy?: number; bonusVsStructure?: number }): string {
  const out = (['light', 'heavy', 'structure'] as const).map((a) => {
    let m = C.DAMAGE_MULT[u.damageType][a];
    if (a === 'heavy' && u.bonusVsHeavy) m *= 1 + u.bonusVsHeavy;
    if (a === 'structure' && u.bonusVsStructure) m *= 1 + u.bonusVsStructure;
    return `<span class="${pctClass(m)}">${a === 'structure' ? 'Buildings' : ARMOR_NAME[a]} ${Math.round(m * 100)}%</span>`;
  });
  const inc = (['kinetic', 'arcane', 'siege'] as const).map((d) => {
    const m = C.DAMAGE_MULT[d][u.armor];
    return `<span class="${m >= 1.1 ? 'bad' : m <= 0.85 ? 'goodtxt' : 'muted'}">${DMG_NAME[d]} ${Math.round(m * 100)}%</span>`;
  });
  return `<span class="muted">Deals:</span> ${out.join(' · ')}\n<span class="muted">Takes:</span> ${inc.join(' · ')}`;
}

/** The first thing a troop tooltip says: what it beats and what beats it. */
export function counterLines(u: UnitDef, cls = 'vs'): string {
  if (!u.strong && !u.weak) return '';
  return `${u.strong ? `<div class="${cls} good"><b>Strong vs</b> ${u.strong}</div>` : ''}${u.weak ? `<div class="${cls} bad"><b>Weak vs</b> ${u.weak}</div>` : ''}`;
}

function buildingTooltip(def: BuildingDef, p: Player, state: MatchState): string {
  // Building name, then what it makes right under it, then numbers as icons: no paragraphs.
  const short = p.gold < def.cost;
  const u = def.unit ? UNITS[def.unit] : null;
  let s = `<h4>${def.name} <span class="hk">(${def.hotkey.toUpperCase()})</span></h4>`;
  if (u) s += `<div class="tunit"><img src="${iconUrl(u.id, u.model)}" alt=""><b>${u.perPulse}× ${u.name}</b><span class="muted"> / wave</span></div>`;
  else s += `<div class="tunit">${def.description}</div>`;
  s += `<div class="tcost ${short ? 'short' : ''}">${icon('gold', 'gi gold')} ${def.cost}<span class="muted"> · ${def.kind === 'keystone' ? `${fmtTime(C.KEYSTONE_TIME)}, Tier III` : 'Tier ' + ['', 'I', 'II', 'III'][def.tier]}</span></div>`;
  if (u) {
    s += `<div class="tstats"><span>${icon('damage')}${u.damage}</span><span>${icon('armor')}${u.hp}</span><span>${icon('speed')}${u.speed}</span><span>${icon('range')}${u.range}</span><span class="muted">${ARMOR_NAME[u.armor]} · ${DMG_NAME[u.damageType]}</span></div>`;
    s += counterLines(u);
  }
  if (def.kind === 'keystone') {
    const ks = Object.values(KEYSTONES).find((k) => k.building === def.id)!;
    s += `<b>${ks.name}</b>: ${ks.description}`;
  }
  for (const id of p.doctrines) {
    const d = DOCTRINES[id];
    if (d.building === def.id || (id === 'k_breach' && def.id === 'obsidian_foundry')) s += `\n<span class="goodtxt">${d.name}: ${d.description}</span>`;
  }
  const err = buildError(state, p, def.id, -1, -1);
  const queueFull = p.buildings.filter((b) => b.queued).length >= C.BUILD_QUEUE_MAX;
  if (err === 'not enough gold') s += queueFull ? `\n<span class="bad">Build queue full</span>` : `\n<span class="muted">Short of gold: place it to queue it.</span>`;
  else if (err && err !== 'invalid placement') s += `\n<span class="bad">${err[0].toUpperCase() + err.slice(1)}</span>`;
  return s;
}
