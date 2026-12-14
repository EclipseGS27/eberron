// Entry point: lobby → loading screen → match → victory/defeat and score screen. WC3-style menus.
import { BUILDINGS, CHAMPIONS, DOCTRINES, FACTIONS, PLANES, validateContent } from '../content';
import { cameraSettings, qualitySetting, setCameraSetting, setQualitySetting, type Quality } from './settings';
import { BUILD_COLS, BUILD_ROWS, GRID_ORIGIN, CELL, LANE_HALF_WIDTH, LANE_PATHS, MAP_H, MAP_W } from '../sim/map';
import type { BotDifficulty, ChampionId, FactionId, MatchConfig, MatchState } from '../sim/types';
import * as C from '../sim/constants';
import { audio, type AudioSettings } from './audio';
import { Game, type MatchSummary } from './game';
import { cleanCode, hostRoom, joinRoom, type Link, type Room } from './net/link';
import { BUILD, PROTOCOL, cleanName, escapeHtml, type NetMsg, type OnlineMode, type Seat } from './net/protocol';
import { fmtTime, iconUrl } from './hud';

import { AssetLibrary } from './render/assets';
import { HoldfastGame, type HoldfastSummary } from './holdfast/game';
import { holdfastScenery } from './holdfast/scenery';
import type { Scenery } from './render/battlefield';
import { HF_FIGHTERS, HF_ROSTER } from '../content/holdfast/fighters';
import { HF_WAVES } from '../content/holdfast/waves';
import { BOON_WAVE, DEFAULT_COMMANDER, HF_BOON_BY_ID, HF_COMMANDERS, type HfCommanderId } from '../content/holdfast/commanders';
import { HF } from '../sim/holdfast';
import type { HfConfig } from '../sim/holdfast/types';
import { World } from './render/world';

const crestUrl = (f: string): string => iconUrl('crest_' + f);

// No browser context menu anywhere in the game UI. Text fields keep it so a room code or name can still be pasted.
document.addEventListener('contextmenu', (e) => {
  const t = e.target as HTMLElement | null;
  if (t instanceof HTMLTextAreaElement) return;
  if (t instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button', 'submit'].includes(t.type)) return;
  e.preventDefault();
});

const ui = document.getElementById('ui')!;
let canvas = document.getElementById('game') as HTMLCanvasElement;

/** Each match gets a brand-new canvas, and so a brand-new WebGL context. Reusing the old canvas handed the new engine
 * the disposed engine's context, which left the last frame of the previous fight on screen and the new match frozen. */
function freshCanvas(): void {
  const next = document.createElement('canvas');
  next.id = 'game';
  next.tabIndex = 0;
  canvas.replaceWith(next);
  canvas = next;
}

const problems = validateContent();
if (problems.length) console.error('Content validation failed:', problems);

interface Selection {
  faction: FactionId;
  champion: ChampionId;
  enemyFaction: FactionId;
  enemyChampion: ChampionId;
  difficulty: BotDifficulty;
  seed: number;
  /** Optional rule: Manifest Zones (off by default). */
  zones?: boolean;
  /** Classic, Commander, or Duo with the half you play. */
  mode?: 'classic' | 'commander' | 'duo-hero' | 'duo-base';
}

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem('fa_selection') ?? 'null') as Selection | null;
  } catch {
    return null;
  }
})();

const sel: Selection = saved ?? { faction: 'karrnath', champion: 'aaren', enemyFaction: 'talenta', enemyChampion: 'ruehnar', difficulty: 'easy', seed: 0 }; // first match on Easy (playtest: Normal overwhelms new players)

let world: World | null = null;
let game: Game | null = null;
let hfGame: HoldfastGame | null = null;
/** Set while an online match runs: which player this machine is and both names. */
let online: { me: number; names: [string, string] } | null = null;
/** Closes whatever the online lobby has open (a room waiting for a guest, or a connection). */
let lobbyCleanup: (() => void) | null = null;

const HELP = `
  <b>Goal</b>: destroy the enemy Nexus. Outer gate → inner gate → Nexus.<br>
  <b>Build</b>: 5–0 troops · C income · R house (+${C.POP_PER_HOUSE} army cap) · G keystone. Click your base plaza to place; hotkey twice = quick-build. Short of gold? Place it anyway: it queues and starts when paid for (up to ${C.BUILD_QUEUE_MAX}).<br>
  <b>Structures</b>: click one: U upgrade · L lane · Z hold · X sell/cancel. Enemies can destroy them once a lane's inner gate falls (+${Math.round(C.BUILDING_BOUNTY * 100)}% of cost to the killer's side).<br>
  <b>Champion</b>: right-click move/attack · H stop · 1–4 abilities · Shift+B recall home (${C.RECALL_TICKS / C.TICK_RATE}s, damage cancels).<br>
  <b>Levels &amp; gold</b>: enemies dying near your champion give XP and a share of gold; the killing blow pays full gold. Ctrl+1–4 or + ranks up an ability.<br>
  <b>Tiers</b>: T (${C.TIER2_COST} / ${C.TIER3_COST}). <b>Armory</b>: F weapons, V armor. <b>Doctrines</b>: N.<br>
  <b>Manifest Anchor</b>: from ${fmtTime(C.ANCHOR_FIRST)}. Stand your champion in the circle ${C.ANCHOR_CHANNEL / C.TICK_RATE}s: +${C.ANCHOR_GOLD} gold and a blessing.<br>
  <b>Keystones</b>: from ${fmtTime(C.KEYSTONE_TIME)} (Tier III). Once built, G fires it.<br>
  <b>Modes</b>: <i>Classic</i>, you do both. <i>Commander</i>: your champion fights on its own; summon it with gold (E), pick its lane (North/South) and talents. <i>Duo</i>: you play the champion or the base, the computer plays the other half; champions are much stronger.<br>
  <b>Manifest Zones</b> (optional): ${Object.values(PLANES).map((d) => `<i>${d.plane}</i> (${d.effect})`).join(', ')}.<br>
  <b>Pace</b>: sudden death at ${fmtTime(C.OVERTIME_START)}; time limit ${fmtTime(C.MATCH_CAP_TICKS)} (more Nexus health wins).<br>
  <b>Counters</b> (damage dealt, %):<table class="dmgtab"><tr><th></th><th>Light</th><th>Heavy</th><th>Buildings</th><th>Champion</th></tr>${(['kinetic', 'arcane', 'siege'] as const).map((d) => `<tr><td>${{ kinetic: 'Normal', arcane: 'Magic', siege: 'Siege' }[d]}</td>${(['light', 'heavy', 'structure', 'hero'] as const).map((a) => `<td class="${C.DAMAGE_MULT[d][a] >= 1.1 ? 'hi' : C.DAMAGE_MULT[d][a] <= 0.85 ? 'lo' : ''}">${Math.round(C.DAMAGE_MULT[d][a] * 100)}</td>`).join('')}</tr>`).join('')}</table>
  <b>Camera</b>: WASD / edges pan · wheel zoom · Space champion · B base · Y lock · F2 last damaged structure.<br>
  <b>Online</b>: Play Online with a Friend (Classic). Enter chats.<br>
  <b>Game</b>: P pause · F10 menu · Esc cancel · F9 help · Tab scoreboard · Shift+1/2/3 pick talents and blessings.`;

const TIPS = [
  'Income structures pay for themselves in under two and a half minutes. Build one early.',
  'Your army has a cap. Houses (R) raise it; when it is full, waves are skipped.',
  'Gates pay a bounty when they fall. Push one lane hard rather than both a little.',
  'Siege troops wreck gates; heavy troops hold the line. Mix them.',
  'Enemies dying near your champion give XP and a share of gold. Fight beside your waves.',
  'Manifest Anchors give gold and a 20-second blessing for your whole army.',
  'Switch a structure to the other lane (L) to answer where the enemy is pushing.',
  'Holding production (Z) frees army space for stronger troops later.',
];

function teardown(): void {
  lobbyCleanup?.();
  lobbyCleanup = null;
  game?.dispose();
  game = null;
  hfGame?.dispose();
  hfGame = null;
  if (world) {
    const gl = world.engine._gl as WebGLRenderingContext | null;
    world.engine.stopRenderLoop();
    world.engine.dispose();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    world = null;
    freshCanvas();
  }
}

/** Small painted map preview for the lobby. */
function mapPreview(): HTMLCanvasElement {
  const s = 3;
  const c = document.createElement('canvas');
  c.width = MAP_W * s;
  c.height = MAP_H * s;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, c.width, 0);
  grd.addColorStop(0, '#4b4f55');
  grd.addColorStop(0.32, '#55603e');
  grd.addColorStop(0.68, '#5b6a3a');
  grd.addColorStop(1, '#7a6248');
  g.fillStyle = grd;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#b8a47e';
  g.lineWidth = LANE_HALF_WIDTH * 2 * s;
  g.lineJoin = 'round';
  for (const path of LANE_PATHS[0]) {
    g.beginPath();
    path.forEach((p, i) => (i ? g.lineTo(p.x * s, p.y * s) : g.moveTo(p.x * s, p.y * s)));
    g.stroke();
  }
  GRID_ORIGIN.forEach((o, i) => {
    g.fillStyle = i ? 'rgba(255,90,74,0.35)' : 'rgba(63,169,255,0.35)';
    g.fillRect(o.x * s, o.y * s, BUILD_COLS * CELL * s, BUILD_ROWS * CELL * s);
  });
  g.fillStyle = '#e2b8ff';
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, 5, 0, Math.PI * 2);
  g.fill();
  return c;
}

function factionCard(f: FactionId, selected: boolean): string {
  const d = FACTIONS[f];
  const iron = f === 'karrnath';
  return `<button class="choice ${selected ? 'sel' : ''}" aria-pressed="${selected}" data-faction="${f}">
    <img src="${iconUrl(iron ? 'rhodar_colossus' : 'tyrant_beast')}" alt="">
    <span><strong>${d.name}</strong><em>${d.subtitle}</em>
    ${iron ? 'Mass your ranks. Fallen soldiers shield the survivors.' : 'Charge in packs. Send raptors after ranged troops.'}</span>
    <img class="crest" src="${crestUrl(f)}" alt=""></button>`;
}

function championCard(c: ChampionId, selected: boolean): string {
  const d = CHAMPIONS[c];
  return `<button class="choice ${selected ? 'sel' : ''}" aria-pressed="${selected}" data-champion="${c}">
    <img src="${iconUrl(c)}" alt=""><span><strong>${d.name}</strong><em>${d.title}</em>
    ${c === 'aaren' ? 'Deploy turrets and shield your front line.' : 'Heal allies with song and call your griffon into battle.'}</span></button>`;
}

function showMenu(): void {
  canvas.tabIndex = -1;
  ui.innerHTML = '';
  audio.setPlaylist(['menu']);
  const o = document.createElement('div');
  o.className = 'overlay title-screen';
  o.innerHTML = `<main class="front">
    <h1>Eberron<span>The Fractured Age</span></h1>
    <nav aria-label="Main menu">
      <button id="bot">Castle Fight vs Bot</button>
      <button id="hf">Holdfast vs Bot</button>
      <button id="online">Online</button>
      <button id="opts">Options</button>
    </nav>
  </main>`;
  o.querySelector<HTMLButtonElement>('#bot')!.onclick = showSelection;
  o.querySelector<HTMLButtonElement>('#hf')!.onclick = showHoldfastSelection;
  o.querySelector<HTMLButtonElement>('#online')!.onclick = () => showOnline();
  o.querySelector<HTMLButtonElement>('#opts')!.onclick = () => showDialog('options');
  o.querySelectorAll('button').forEach(b => b.addEventListener('click', () => audio.ui('ui_click')));
  ui.appendChild(o);
}

function showSelection(): void {
  ui.innerHTML = '';
  const o = document.createElement('div');
  o.className = 'overlay bg-menu';
  const render = () => {
    const expanded = o.querySelector('details')?.open;
    const focused = o.querySelector<HTMLElement>('.choice:focus')?.dataset;
    const scroll = o.querySelector('.card')?.scrollTop ?? 0;
    o.innerHTML = `<div class="card wc-frame">
      <header class="draft-head">
        <button class="wc-btn alt" id="back">‹ Back</button>
        <h1>Faction &amp; Hero</h1>
        <button class="wc-btn alt" id="how">How to Play</button>
      </header>
      <div class="lobby">
        <div>
          <div class="wc-h">Your faction</div><div class="choiceRow">${(['karrnath', 'talenta'] as FactionId[]).map((f) => factionCard(f, sel.faction === f)).join('')}</div>
          <div class="wc-h">Your hero</div><div class="choiceRow">${(['aaren', 'ruehnar'] as ChampionId[]).map((c) => championCard(c, sel.champion === c)).join('')}</div>
        </div>
        <div class="mapcard">
          <div class="wc-h">Map: The Fractured Crossing</div>
          <div id="mapSlot"></div>
          <p class="desc">Break both gates in one lane. Destroy the enemy Nexus.</p>
          <div class="wc-h">Opponent</div>
          <div class="opponent">
            <label>Faction<select id="ef">${(['karrnath','talenta'] as FactionId[]).map((d) => `<option value="${d}" ${sel.enemyFaction === d ? 'selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></label>
            <label>Hero<select id="ec">${(['aaren','ruehnar'] as ChampionId[]).map((d) => `<option value="${d}" ${sel.enemyChampion === d ? 'selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></label>
            <label>Mode<select id="mode">${([['classic', 'Classic'], ['commander', 'Commander'], ['duo-hero', 'Duo: you are the hero'], ['duo-base', 'Duo: you run the base']] as const).map(([v, n]) => `<option value="${v}" ${(sel.mode ?? 'classic') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
            <label>Difficulty<select id="diff">${(['easy','normal','hard'] as BotDifficulty[]).map((d) => `<option value="${d}" ${sel.difficulty === d ? 'selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></label>
          </div>
          <details><summary>Match settings</summary>
          <label>Seed <input id="seed" type="number" value="${sel.seed || ''}" placeholder="random" style="width:100px"></label>
          <label class="ruleOpt" title="From ${fmtTime(C.ZONE_FIRST)}, every ${C.ZONE_INTERVAL / C.TICK_RATE / 60} minutes a plane grows coterminous and a zone opens on the field for ${C.ZONE_DURATION / C.TICK_RATE}s. Its rules apply to both armies inside it."><input type="checkbox" id="zones" ${sel.zones ? 'checked' : ''}> <b>Manifest Zones</b><small>Planar zones open mid-field every ${C.ZONE_INTERVAL / C.TICK_RATE / 60} minutes and change the rules of the fight inside them.</small></label>
          </details>
          <div class="startRow"><button class="wc-btn" id="start">Start Battle</button></div>
        </div>
      </div>
    </div>`;
    if (expanded) o.querySelector('details')!.open = true;
    o.querySelector('.card')!.scrollTop = scroll;
    if (focused) o.querySelector<HTMLElement>(focused.faction ? '[data-faction].sel' : '[data-champion].sel')?.focus({preventScroll:true});
    o.querySelector('#mapSlot')!.appendChild(mapPreview());
    o.querySelectorAll<HTMLElement>('[data-faction]').forEach((el) => (el.onclick = () => { sel.faction = el.dataset.faction as FactionId; sel.enemyFaction = sel.faction === 'karrnath' ? 'talenta' : 'karrnath'; audio.ui('ui_select'); render(); }));
    o.querySelectorAll<HTMLElement>('[data-champion]').forEach((el) => (el.onclick = () => { sel.champion = el.dataset.champion as ChampionId; sel.enemyChampion = sel.champion === 'aaren' ? 'ruehnar' : 'aaren'; audio.ui('ui_select'); render(); }));
    (o.querySelector('#ef') as HTMLSelectElement).onchange = (e) => (sel.enemyFaction = (e.target as HTMLSelectElement).value as FactionId);
    (o.querySelector('#ec') as HTMLSelectElement).onchange = (e) => (sel.enemyChampion = (e.target as HTMLSelectElement).value as ChampionId);
    (o.querySelector('#diff') as HTMLSelectElement).onchange = (e) => (sel.difficulty = (e.target as HTMLSelectElement).value as BotDifficulty);
    (o.querySelector('#mode') as HTMLSelectElement).onchange = (e) => (sel.mode = (e.target as HTMLSelectElement).value as Selection['mode']);
    (o.querySelector('#zones') as HTMLInputElement).onchange = (e) => (sel.zones = (e.target as HTMLInputElement).checked);
    (o.querySelector('#seed') as HTMLInputElement).onchange = (e) => (sel.seed = Number((e.target as HTMLInputElement).value) || 0);
    (o.querySelector('#start') as HTMLButtonElement).onclick = () => {
      localStorage.setItem('fa_selection', JSON.stringify(sel));
      audio.ui('ui_confirm');
      void startMatch();
    };
    o.querySelector<HTMLButtonElement>('#back')!.onclick = showMenu;
    (o.querySelector('#how') as HTMLButtonElement).onclick = () => showDialog('help');
    o.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', () => audio.ui('ui_click')));
  };
  render();
  ui.appendChild(o);
}

async function startMatch(): Promise<void> {
  online = null;
  const config: MatchConfig = {
    seed: sel.seed || Math.floor(Math.random() * 1e9),
    manifestZones: !!sel.zones,
    mode: sel.mode === 'commander' ? 'commander' : sel.mode?.startsWith('duo') ? 'duo' : 'classic',
    duoRole: sel.mode === 'duo-base' ? 'base' : 'hero',
    players: [
      { faction: sel.faction, champion: sel.champion, isBot: false },
      { faction: sel.enemyFaction, champion: sel.enemyChampion, isBot: true, botDifficulty: sel.difficulty },
    ],
  };
  const loaded = await loadMatch(config, 0);
  loaded.loading.remove();
  launch(loaded.world, loaded.assets, config);
}

/** Loading screen: build the world and load models and sounds for `config`, seen from player `me`. */
async function loadMatch(config: MatchConfig, me: number, vsLabel?: string) {
  return loadWorld(config.players[me].faction, 'The Fractured Crossing', `${FACTIONS[config.players[me].faction].name} · ${CHAMPIONS[config.players[me].champion].name} &nbsp;vs&nbsp; ${vsLabel ? escapeHtml(vsLabel) + ' · ' : ''}${FACTIONS[config.players[1 - me].faction].name} · ${CHAMPIONS[config.players[1 - me].champion].name}`, TIPS, true);
}

/**
 * Loading screen, then a fresh World with models and sounds loaded. `battlefield`: true loads the Castle Fight
 * battlefield; a Scenery loads only its props (Holdfast).
 */
async function loadWorld(faction: FactionId, title: string, subtitle: string, tips: string[], battlefield: boolean | Scenery) {
  ui.innerHTML = '';
  const loading = document.createElement('div');
  loading.className = `overlay bg-loading-${faction}`;
  const tip = tips[Math.floor(Math.random() * tips.length)];
  loading.innerHTML = `<div class="loading"><img class="loadcrest" src="${crestUrl(faction)}" alt=""><div class="title">${title}</div>
    <div class="subtitle">${subtitle}</div>
    <div class="muted" id="ltext">Loading models…</div><div id="loadingBar"><div></div></div><div class="tip tipplate"><b class="gold">Tip:</b> ${tip}</div></div>`;
  ui.appendChild(loading);

  teardown();
  canvas.tabIndex = 0;
  const w = (world = new World(canvas));
  const assets = new AssetLibrary(w.scene);
  const bar = loading.querySelector('#loadingBar > div') as HTMLElement;
  await Promise.all([
    assets.loadAll((done, total, name) => {
      bar.style.width = `${(100 * done) / total}%`;
      (loading.querySelector('#ltext') as HTMLElement).textContent = `Loading ${name} (${done}/${total})`;
    }),
    audio.load(),
    battlefield ? w.loadBattlefield(undefined, battlefield === true ? undefined : battlefield) : Promise.resolve(),
  ]);
  return { world: w, assets, loading };
}

function launch(w: World, assets: AssetLibrary, config: MatchConfig, net?: { link: Link; me: number; names: [string, string] }): Game {
  const g = (game = new Game(w, assets, ui, config, showEnd, showPauseMenu, net));
  w.engine.runRenderLoop(() => w.scene.render());
  canvas.focus();
  (window as unknown as { __game: Game; __audio: typeof audio }).__game = g;
  (window as unknown as { __audio: typeof audio }).__audio = audio;
  return g;
}

// ── Online lobby ────────────────────────────────────────────────────────────

const myName = (): string => {
  try {
    return localStorage.getItem('fa_name') ?? '';
  } catch {
    return '';
  }
};

/** The public website (GitHub Pages); online play needs a normal browser tab, not an embedded preview. */
const SITE = 'https://eclipsegs27.github.io/eberron/';
const embedded = (() => {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
})();

function inviteLink(code: string): string {
  return `${location.origin}${location.pathname}#join-${code}`;
}

function seatRow(seat: Seat | null, label: string, color: string): string {
  if (!seat) return `<tr><td><i class="dot" style="background:${color}"></i><span class="muted">${label}</span></td><td class="muted">waiting…</td><td></td></tr>`;
  return `<tr><td><i class="dot" style="background:${color}"></i><b>${escapeHtml(seat.name)}</b> <span class="muted">${label}</span></td><td>${FACTIONS[seat.faction].name}</td><td>${CHAMPIONS[seat.champion].name}</td></tr>`;
}

/**
 * Play with a friend: one player creates a game and sends the code (or invite link), the other joins with it.
 * The browsers then connect directly (see net/link.ts); the host starts the match.
 */
function showOnline(joinCode = ''): void {
  lobbyCleanup?.();
  lobbyCleanup = null;
  ui.innerHTML = '';
  audio.setPlaylist(['menu']);
  type Phase = 'choose' | 'creating' | 'hosting' | 'joining' | 'room';
  let phase: Phase = 'choose';
  let role: 'host' | 'guest' | null = null;
  let code = cleanCode(joinCode);
  let status = '';
  let statusBad = false;
  let room: Room | null = null;
  let link: Link | null = null;
  let other: Seat | null = null;
  let zones = !!sel.zones;
  let mode: OnlineMode = sel.mode === 'commander' ? 'commander' : 'classic';
  let name = myName();
  const seat = (): Seat => ({ name: cleanName(name), faction: sel.faction, champion: sel.champion });
  const say = (text: string, bad = false) => {
    status = text;
    statusBad = bad;
  };

  const closeAll = () => {
    if (link?.open) {
      link.send({ k: 'leave' });
      const l = link;
      setTimeout(() => l.close('closed'), 150);
    }
    room?.close();
    link = null;
    room = null;
    other = null;
  };
  lobbyCleanup = closeAll;

  const backToChoose = (msg: string, bad = true) => {
    closeAll();
    phase = 'choose';
    role = null;
    say(msg, bad);
    render();
  };

  const listen = (l: Link) => {
    l.onClose = () => {
      if (link !== l) return;
      link = null;
      backToChoose(role === 'host' ? `${other ? escapeHtml(other.name) : 'Your friend'} left the game.` : 'The host closed the game.');
    };
    l.onMessage = (m: NetMsg) => {
      if (link !== l) return;
      switch (m.k) {
        case 'hello':
          if (role !== 'host') return;
          if (m.protocol !== PROTOCOL || m.build !== BUILD) {
            l.send({ k: 'reject', reason: 'You are running a different version of the game. Both players should reload the page (Ctrl+F5) and try again.' });
            setTimeout(() => l.close('closed'), 300);
            return;
          }
          other = { ...m.seat, name: cleanName(m.seat?.name) };
          phase = 'room';
          say(`${escapeHtml(other.name)} joined. Press Start Match when you are both ready.`, false);
          audio.ui('level_up', 0.6);
          l.send({ k: 'room', host: seat(), zones, mode });
          render();
          break;
        case 'seat':
          other = { ...m.seat, name: cleanName(m.seat?.name) };
          render();
          break;
        case 'room':
          if (role !== 'guest') return;
          other = { ...m.host, name: cleanName(m.host?.name) };
          zones = !!m.zones;
          mode = m.mode === 'commander' ? 'commander' : 'classic';
          if (phase !== 'room') audio.ui('level_up', 0.6);
          phase = 'room';
          say(`Connected to ${escapeHtml(other.name)}. Waiting for them to start the match…`, false);
          render();
          break;
        case 'reject':
          backToChoose(escapeHtml(String(m.reason)));
          break;
        case 'start':
          if (role !== 'guest' || !other) return;
          lobbyCleanup = null;
          void startOnline(m.config, l, 1, [cleanName(m.names[0]), cleanName(m.names[1])]);
          break;
        default:
          break;
      }
    };
  };

  const create = async () => {
    name = (o.querySelector('#oname') as HTMLInputElement).value;
    phase = 'creating';
    role = 'host';
    say('Creating a game…', false);
    render();
    try {
      const r = await hostRoom();
      if (phase !== 'creating') return r.close();
      room = r;
      code = r.code;
      phase = 'hosting';
      say('Send the code or the invite link to your friend. This page must stay open.', false);
      render();
      const l = await r.guest;
      if (room !== r) return l.close('closed');
      link = l;
      listen(l);
    } catch (err) {
      backToChoose((err as Error).message);
    }
  };

  const join = async () => {
    name = (o.querySelector('#oname') as HTMLInputElement).value;
    code = cleanCode((o.querySelector('#ocode') as HTMLInputElement).value);
    if (code.length !== 5) {
      say('Enter the 5-character code your friend sent you.', true);
      return render();
    }
    phase = 'joining';
    role = 'guest';
    say(`Connecting to game ${code}…`, false);
    render();
    try {
      const l = await joinRoom(code);
      if (phase !== 'joining') return l.close('closed');
      link = l;
      listen(l);
      l.send({ k: 'hello', protocol: PROTOCOL, build: BUILD, seat: seat() });
    } catch (err) {
      backToChoose((err as Error).message);
    }
  };

  const start = () => {
    if (role !== 'host' || !link || !other) return;
    const names: [string, string] = [seat().name, other.name];
    const config: MatchConfig = {
      seed: Math.floor(Math.random() * 1e9),
      manifestZones: zones,
      mode,
      players: [
        { faction: sel.faction, champion: sel.champion, isBot: false },
        { faction: other.faction, champion: other.champion, isBot: false },
      ],
    };
    link.send({ k: 'start', config, names });
    lobbyCleanup = null;
    void startOnline(config, link, 0, names);
  };

  /** Name, faction or champion changed: tell the other player. */
  const seatChanged = () => {
    try {
      localStorage.setItem('fa_name', name);
      localStorage.setItem('fa_selection', JSON.stringify(sel));
    } catch {
      /* private mode */
    }
    if (!link) return;
    if (role === 'host') link.send({ k: 'room', host: seat(), zones, mode });
    else link.send({ k: 'seat', seat: seat() });
  };

  const o = document.createElement('div');
  o.className = 'overlay bg-menu';
  const render = () => {
    const busy = phase === 'creating' || phase === 'joining';
    const right =
      phase === 'choose' || busy
        ? `<div class="wc-h">Create a game</div>
           <p class="muted">You get a code to send to your friend.</p>
           <div class="startRow"><button class="wc-btn" id="create" ${busy ? 'disabled' : ''}>Create Game</button></div>
           <div class="wc-h" style="margin-top:18px">Join a friend's game</div>
           <div class="joinRow"><input id="ocode" maxlength="5" placeholder="CODE" value="${code}" autocomplete="off" spellcheck="false"><button class="wc-btn" id="join" ${busy ? 'disabled' : ''}>Join</button></div>`
        : phase === 'hosting'
          ? `<div class="wc-h">Your game code</div>
             <div class="roomcode" id="roomcode">${code}</div>
             <div class="startRow"><button class="wc-btn alt" id="copy">Copy Invite Link</button></div>
             <p class="muted waitline">Waiting for your friend to join…</p>`
          : `<div class="wc-h">Players</div>
             <table class="slots"><tr><th>Player</th><th>Faction</th><th>Champion</th></tr>
               ${role === 'host' ? seatRow(seat(), '(you, host)', 'var(--ally)') + seatRow(other, '', 'var(--enemy)') : seatRow(other, '(host)', 'var(--enemy)') + seatRow(seat(), '(you)', 'var(--ally)')}
             </table>
             <label class="ruleOpt omode">Mode <select id="omode" ${role === 'host' ? '' : 'disabled'}>${([['classic', 'Classic'], ['commander', 'Commander']] as const).map(([v, n]) => `<option value="${v}" ${mode === v ? 'selected' : ''}>${n}</option>`).join('')}</select><small>${mode === 'commander' ? 'You build; summon your champion with gold (E) and it fights on its own.' : 'You build and steer your champion.'}</small></label>
             <label class="ruleOpt"><input type="checkbox" id="ozones" ${zones ? 'checked' : ''} ${role === 'host' ? '' : 'disabled'}> <b>Manifest Zones</b><small>${role === 'host' ? 'Optional rule: planar zones open mid-field.' : 'The host chooses the rules.'}</small></label>
             ${role === 'host' ? '<div class="startRow"><button class="wc-btn" id="ostart">Start Match</button></div>' : '<p class="muted waitline">Waiting for the host to start…</p>'}`;
    o.innerHTML = `<div class="card wc-frame">
      <div class="title">Play with a Friend</div>
      <div class="subtitle">Your browsers connect directly to each other. You play one side each; the host starts the match.</div>
      ${embedded ? `<p class="netstatus bad">Online play may not work inside an embedded preview, which blocks direct browser connections. If it fails, open the game at <a href="${SITE}" target="_blank" rel="noopener">${SITE}</a>.</p>` : ''}
      <div class="lobby">
        <div>
          <div class="wc-h">Your name</div>
          <input id="oname" class="nameInput" maxlength="18" placeholder="Your name" value="${escapeHtml(name)}" autocomplete="off">
          <div class="wc-h">Your faction</div><div class="choiceRow">${(['karrnath', 'talenta'] as FactionId[]).map((f) => factionCard(f, sel.faction === f)).join('')}</div>
          <div class="wc-h">Your champion</div><div class="choiceRow">${(['aaren', 'ruehnar'] as ChampionId[]).map((c) => championCard(c, sel.champion === c)).join('')}</div>
        </div>
        <div class="mapcard">
          ${right}
          ${status ? `<p class="netstatus ${statusBad ? 'bad' : ''}">${status}</p>` : ''}
          <div class="startRow"><button class="wc-btn alt" id="oback">${phase === 'choose' ? 'Back' : 'Leave'}</button></div>
        </div>
      </div>
    </div>`;
    const nameIn = o.querySelector('#oname') as HTMLInputElement;
    nameIn.oninput = () => (name = nameIn.value);
    nameIn.onchange = seatChanged;
    o.querySelectorAll<HTMLElement>('[data-faction]').forEach((el) => (el.onclick = () => { sel.faction = el.dataset.faction as FactionId; audio.ui('ui_select'); seatChanged(); render(); }));
    o.querySelectorAll<HTMLElement>('[data-champion]').forEach((el) => (el.onclick = () => { sel.champion = el.dataset.champion as ChampionId; audio.ui('ui_select'); seatChanged(); render(); }));
    (o.querySelector('#create') as HTMLButtonElement | null)?.addEventListener('click', () => void create());
    (o.querySelector('#join') as HTMLButtonElement | null)?.addEventListener('click', () => void join());
    const codeIn = o.querySelector('#ocode') as HTMLInputElement | null;
    if (codeIn) {
      codeIn.oninput = () => (codeIn.value = cleanCode(codeIn.value));
      codeIn.onkeydown = (e) => {
        if (e.key === 'Enter') void join();
      };
    }
    (o.querySelector('#copy') as HTMLButtonElement | null)?.addEventListener('click', async (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      try {
        await navigator.clipboard.writeText(inviteLink(code));
        btn.textContent = 'Link Copied!';
      } catch {
        btn.textContent = inviteLink(code);
      }
    });
    (o.querySelector('#ozones') as HTMLInputElement | null)?.addEventListener('change', (e) => {
      zones = (e.target as HTMLInputElement).checked;
      sel.zones = zones;
      seatChanged();
    });
    (o.querySelector('#omode') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
      mode = (e.target as HTMLSelectElement).value === 'commander' ? 'commander' : 'classic';
      sel.mode = mode;
      seatChanged();
      render();
    });
    (o.querySelector('#ostart') as HTMLButtonElement | null)?.addEventListener('click', () => {
      audio.ui('ui_confirm');
      start();
    });
    (o.querySelector('#oback') as HTMLButtonElement).onclick = () => {
      if (phase === 'choose') {
        lobbyCleanup = null;
        closeAll();
        history.replaceState(null, '', location.pathname + location.search);
        showMenu();
      } else backToChoose('', false);
    };
    o.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', () => audio.ui('ui_click')));
  };
  render();
  ui.appendChild(o);
  if (code.length === 5) setTimeout(() => (o.querySelector('#join') as HTMLButtonElement | null)?.focus(), 50);
}

/** Load the match, wait until the other player has loaded too, then play. */
async function startOnline(config: MatchConfig, link: Link, me: number, names: [string, string]): Promise<void> {
  let theyLoaded = false;
  let gone = false;
  const early: NetMsg[] = []; // turns that arrive before our Game exists
  link.onMessage = (m) => {
    if (m.k === 'loaded') theyLoaded = true;
    else if (m.k === 'leave') link.close('leave');
    else early.push(m);
  };
  link.onClose = () => (gone = true);
  const loaded = await loadMatch(config, me, names[1 - me]);
  const text = loaded.loading.querySelector('#ltext') as HTMLElement;
  link.send({ k: 'loaded' });
  while (!theyLoaded && !gone) {
    text.textContent = `Waiting for ${names[1 - me]} to finish loading…`;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (gone) {
    teardown();
    showOnline();
    return;
  }
  loaded.loading.remove();
  online = { me, names };
  launch(loaded.world, loaded.assets, config, { link, me, names });
  for (const m of early) link.onMessage(m);
}

function optionsHtml(): string {
  const s = audio.settings;
  const cam = cameraSettings();
  const row = (k: keyof AudioSettings, label: string) =>
    `<div class="opt"><span>${label}</span><input type="range" min="0" max="100" value="${Math.round((s[k] as number) * 100)}" data-k="${k}"><span data-v="${k}">${Math.round((s[k] as number) * 100)}</span></div>`;
  return `${row('master', 'Master volume')}${row('music', 'Music')}${row('sfx', 'Sound effects')}${row('ui', 'Interface')}
    <div class="opt"><span>Mute all</span><input type="checkbox" id="mute" ${s.muted ? 'checked' : ''} style="justify-self:start"><span></span></div>
    <div class="wc-h">Camera</div>
    <div class="opt"><span>Pan speed</span><input type="range" min="40" max="250" value="${Math.round(cam.panSpeed * 100)}" data-cam="panSpeed"><span data-cv="panSpeed">${Math.round(cam.panSpeed * 100)}</span></div>
    <div class="opt"><span>Zoom speed</span><input type="range" min="40" max="250" value="${Math.round(cam.zoomSpeed * 100)}" data-cam="zoomSpeed"><span data-cv="zoomSpeed">${Math.round(cam.zoomSpeed * 100)}</span></div>
    <div class="opt"><span>Screen-edge scrolling</span><input type="checkbox" id="edgePan" ${cam.edgePan ? 'checked' : ''} style="justify-self:start"><span></span></div>
    <div class="wc-h">Graphics</div>
    <div class="opt"><span>Quality</span><select id="quality">${(['auto', 'high', 'low'] as Quality[]).map((q) => `<option value="${q}" ${qualitySetting() === q ? 'selected' : ''}>${{ auto: 'Auto (drops to Low if slow)', high: 'High', low: 'Low (faster)' }[q]}</option>`).join('')}</select><span></span></div>`;
}

function bindOptions(root: HTMLElement): void {
  root.querySelectorAll<HTMLInputElement>('input[data-cam]').forEach((inp) => {
    inp.oninput = () => {
      const k = inp.dataset.cam as 'panSpeed' | 'zoomSpeed';
      setCameraSetting(k, Number(inp.value) / 100);
      (root.querySelector(`[data-cv="${k}"]`) as HTMLElement).textContent = inp.value;
    };
  });
  const quality = root.querySelector('#quality') as HTMLSelectElement | null;
  if (quality) quality.onchange = () => {
    setQualitySetting(quality.value as Quality);
    world?.setLowQuality(quality.value === 'low');
  };
  const edge = root.querySelector('#edgePan') as HTMLInputElement | null;
  if (edge) edge.onchange = () => setCameraSetting('edgePan', edge.checked);
  root.querySelectorAll<HTMLInputElement>('input[type=range][data-k]').forEach((inp) => {
    inp.oninput = () => {
      const k = inp.dataset.k as keyof AudioSettings;
      audio.setVolume(k, Number(inp.value) / 100);
      (root.querySelector(`[data-v="${k}"]`) as HTMLElement).textContent = inp.value;
    };
    inp.onchange = () => audio.ui('ui_click');
  });
  const mute = root.querySelector('#mute') as HTMLInputElement | null;
  if (mute) mute.onchange = () => audio.setVolume('muted', mute.checked);
}

const CREDITS = `<div class="credits">
  <b>Sound effects</b> (CC0 unless noted), from OpenGameArt.org: Kenney (RPG Audio, Interface Sounds, Music Jingles) · rubberduck (80 CC0 creature SFX, 80 CC0 RPG SFX, 100 CC0 SFX) · untamedpixels (150 combat sound effects) · artisticdude (RPG Sound Pack, Swishes) · StarNinjas (sword sounds) · Vehicle (Fantasy weapons &amp; apparel, tinysized SFX) · remaxim (melee sounds) · JaggedStone (magic spell SFX) · Joth, pauliuw (explosions) · StumpyStrust (horn) · Spring Spring (fanfares).<br>
  <b>Music</b>: RandomMind, "Medieval: Exploration" (CC0) · eclipsegs, "The Last Noble Theme" · Tracy W. Bush, Derek Duke, Jason Hayes &amp; Glenn Stafford, <i>Warcraft III: The Frozen Throne</i> soundtrack (© Blizzard Entertainment).<br>
  <b>Icons</b>: glyphs from game-icons.net by Lorc, Delapouite and contributors (CC BY 3.0), composed for this project; troop and structure portraits are rendered from the game's models. <b>Font</b>: Cinzel by Natanael Gama (SIL OFL).<br>
  <b>Title art</b>: <i>Eberron: Rising from the Last War</i> wallpaper (© 2019 Wizards of the Coast LLC), text removed.<br>
  Full list: assets/audio/CREDITS.md.</div>`;

/** Lobby dialogs (options / help) shown over the main menu. */
function showDialog(tab: 'options' | 'help'): void {
  const o = document.createElement('div');
  o.className = 'overlay dim';
  o.innerHTML = `<div class="card wc-frame" style="max-width:760px"><div class="title" style="font-size:28px">${tab === 'options' ? 'Options' : 'How to Play'}</div>
    <div style="margin:14px 0">${tab === 'options' ? optionsHtml() + '<div class="wc-h">Credits</div>' + CREDITS : `<div class="help">${HELP}</div>`}</div>
    <div class="startRow"><button class="wc-btn" id="ok">OK</button></div></div>`;
  const previous = document.activeElement as HTMLElement | null;
  const menu = ui.querySelector<HTMLElement>('.title-screen, .bg-menu');
  if (menu) menu.inert = true;
  ui.appendChild(o);
  o.querySelector<HTMLElement>('#ok')!.focus({preventScroll:true});
  bindOptions(o);
  const close = () => {
    audio.ui('ui_close');
    o.remove();
    if (menu) menu.inert = false;
    previous?.focus();
    window.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  window.addEventListener('keydown', onKey, true);
  o.addEventListener('pointerdown', (e) => {
    if (e.target === o) close(); // click outside the card
  });
  (o.querySelector('#ok') as HTMLButtonElement).onclick = close;
}

function showPauseMenu(tab: 'menu' | 'help' = 'menu'): void {
  if (!game || document.getElementById('pauseMenu')) return;
  game.setPaused(true);
  audio.ui('ui_open');
  const o = document.createElement('div');
  o.className = 'overlay dim';
  o.id = 'pauseMenu';
  let cur: 'menu' | 'help' | 'options' | 'credits' = tab;
  const onKey = (e: KeyboardEvent) => {
    if ((e.key === 'Escape' || e.key === 'F10' || e.key === 'F9') && document.getElementById('pauseMenu')) {
      e.stopPropagation();
      e.preventDefault();
      close();
    }
  };
  const close = () => {
    o.remove();
    window.removeEventListener('keydown', onKey, true);
    game?.setPaused(false);
    audio.ui('ui_close');
    canvas.focus();
  };
  const render = () => {
    const body =
      cur === 'menu'
        ? `<div class="menu-col"><button class="wc-btn" id="resume">Return to Game</button><button class="wc-btn alt" data-tab="help">Help</button><button class="wc-btn alt" data-tab="options">Options</button>${online ? '' : '<button class="wc-btn alt" id="restart">Restart</button>'}<button class="wc-btn alt" id="quit">${online ? 'Leave Match' : 'End Game'}</button></div>`
        : cur === 'help'
          ? `<div class="help">${HELP}</div>`
          : cur === 'options'
            ? optionsHtml()
            : CREDITS;
    o.innerHTML = `<div class="card wc-frame" style="max-width:${cur === 'menu' ? 420 : 760}px"><div class="title" style="font-size:28px">${online ? 'Game Menu' : 'Game Paused'}</div>${online ? '<div class="subtitle">Online match: the game keeps running while this menu is open.</div>' : ''}
      <div class="tabs">${(['menu', 'help', 'options', 'credits'] as const).map((t) => `<button data-tab="${t}" class="${cur === t ? 'on' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
      <div style="margin:10px 0">${body}</div>
      ${cur !== 'menu' ? '<div class="startRow"><button class="wc-btn" id="resume">Return to Game</button></div>' : ''}</div>`;
    o.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => (b.onclick = () => { cur = b.dataset.tab as typeof cur; audio.ui('ui_click'); render(); }));
    (o.querySelector('#resume') as HTMLButtonElement | null)?.addEventListener('click', close);
    (o.querySelector('#restart') as HTMLButtonElement | null)?.addEventListener('click', () => {
      window.removeEventListener('keydown', onKey, true);
      void startMatch();
    });
    (o.querySelector('#quit') as HTMLButtonElement | null)?.addEventListener('click', () => {
      window.removeEventListener('keydown', onKey, true);
      teardown();
      online = null;
      showMenu();
    });
    bindOptions(o);
  };
  render();
  ui.appendChild(o);
  setTimeout(() => window.addEventListener('keydown', onKey, true), 0);
}

function showEnd(summary: MatchSummary): void {
  const s = summary.state;
  const r = s.result!;
  const me = online?.me ?? 0;
  const won = r.winner === s.players[me].team;
  const reasons: Record<string, string> = {
    nexus_destroyed: 'Nexus destroyed',
    time_nexus_hp: 'Time limit: higher Nexus HP',
    time_gates: 'Time limit: fewer gates lost',
    time_anchors: 'Time limit: more anchors captured',
    draw: 'Time limit: draw',
  };
  const rows: Array<[string, (i: number) => number | string, boolean?]> = [
    ['Faction', (i) => FACTIONS[s.players[i].faction].name],
    ['Champion', (i) => CHAMPIONS[s.players[i].champion].name],
    ['Gold earned', (i) => Math.round(s.players[i].stats.goldEarned), true],
    ['Gold spent', (i) => Math.round(s.players[i].stats.goldSpent), true],
    ['Troops sent', (i) => s.players[i].stats.unitsSpawned, true],
    ['Troops lost', (i) => s.players[i].stats.unitsLost],
    ['Troop damage', (i) => Math.round(s.players[i].stats.troopDamage), true],
    ['Champion damage', (i) => Math.round(s.players[i].stats.championDamage), true],
    ['Structure damage', (i) => Math.round(s.players[i].stats.structureDamage), true],
    ['Healing', (i) => Math.round(s.players[i].stats.healing), true],
    ['Shielding', (i) => Math.round(s.players[i].stats.shielding), true],
    ['Anchors', (i) => s.players[i].stats.anchorsCaptured, true],
    ['Doctrines', (i) => s.players[i].doctrines.map((id) => DOCTRINES[id].name).join(', ') || '—'],
    ['Gates lost', (i) => s.teams[s.players[i].team].gatesLost],
    ['Champion deaths', (i) => s.entityById.get(s.players[i].championEntity)!.champ!.deaths],
  ];
  const cell = (f: (i: number) => number | string, i: number, hi?: boolean) => {
    const v = f(i);
    const best = hi && typeof v === 'number' && v > (f(1 - i) as number);
    return `<td class="${best ? 'best' : ''}">${v}</td>`;
  };
  const color = r.winner === -1 ? '#ddd' : won ? '#ffe08a' : '#ff7a6a';
  const o = document.createElement('div');
  const outcome = r.winner === -1 ? 'draw' : won ? 'victory' : 'defeat';
  o.className = `overlay dim result-${outcome}`;
  o.innerHTML = `<div class="card wc-frame" style="max-width:660px">
    <div class="banner banner-${outcome}" style="color:${color}">${r.winner === -1 ? 'Draw' : won ? 'Victory!' : 'Defeat'}</div>
    <div class="subtitle">${reasons[r.reason] ?? r.reason} · ${fmtTime(r.tick)} · seed ${s.seed}</div>
    ${endTips(s, won, me)}
    <table class="stats"><tr><th></th><th>You</th><th>${online ? escapeHtml(online.names[1 - me]) : 'Computer'}</th></tr>${rows.map(([n, f, hi]) => `<tr><td>${n}</td>${cell(f, me, hi)}${cell(f, 1 - me, hi)}</tr>`).join('')}</table>
    <div class="startRow">${online ? '<button class="wc-btn" id="again">Play Online Again</button>' : '<button class="wc-btn" id="again">Rematch</button>'}<button class="wc-btn alt" id="menu">Main Menu</button></div></div>`;
  ui.appendChild(o);
  (o.querySelector('#again') as HTMLButtonElement).onclick = () => {
    if (online) {
      teardown();
      online = null;
      showOnline();
    } else void startMatch();
  };
  (o.querySelector('#menu') as HTMLButtonElement).onclick = () => {
    teardown();
    online = null;
    showMenu();
  };
}

/** Two or three plain-language pointers drawn from the player's match stats (shown mostly after a loss). */
function endTips(s: MatchState, won: boolean, meIdx = 0): string {
  const me = s.players[meIdx];
  const foe = s.players[1 - meIdx];
  const st = me.stats;
  const tips: string[] = [];
  const unspent = st.goldEarned - st.goldSpent;
  const prod = me.buildings.filter((b) => BUILDINGS[b.defId].kind === 'production').length;
  const income = me.buildings.filter((b) => BUILDINGS[b.defId].kind === 'income').length;
  const deaths = s.entityById.get(me.championEntity)!.champ!.deaths;
  if (prod < 3) tips.push('Build more troop structures early: every one adds soldiers to <i>every</i> wave.');
  if (unspent > 600) tips.push(`You finished with ${Math.round(unspent)} gold unspent. Gold in the bank does nothing: spend it as it arrives (Armory research F / V once your army is near the population cap).`);
  if (s.tick > C.sec(420) && me.armory.weapons + me.armory.armor === 0) tips.push('Research Weapons (F) and Armor (V): every level makes your whole army stronger.');
  if (st.unitsSpawned < foe.stats.unitsSpawned * 0.75) tips.push(`${online ? 'Your opponent' : 'The computer'} sent ${foe.stats.unitsSpawned} troops to your ${st.unitsSpawned}. Out-produce them with more buildings and upgrades.`);
  if (me.tier < 3 && s.tick > C.sec(480)) tips.push('Unlock higher tiers (T) for stronger troops; Tier III also opens your Keystone.');
  if (income === 0 && s.tick > C.sec(180)) tips.push('An income structure pays for itself in a few minutes when built early.');
  if (deaths >= 4) tips.push(`Your champion fell ${deaths} times. Retreat when low on health, and stay out of tower range.`);
  if (st.anchorsCaptured === 0 && s.tick > C.ANCHOR_FIRST + C.sec(30)) tips.push('Capture Manifest Anchors in the centre for gold and an army-wide blessing.');
  if (!tips.length) return '';
  return `<div class="endtips"><div class="wc-h">${won ? 'To win faster' : 'Next time'}</div><ul>${tips.slice(0, 3).map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
}

// ── Holdfast (lane defense) ─────────────────────────────────────────────────

interface HfSelection {
  faction: FactionId;
  commander?: HfCommanderId;
  enemyFaction: FactionId;
  difficulty: BotDifficulty;
  seed: number;
}

const hfSel: HfSelection = (() => {
  try {
    const v = JSON.parse(localStorage.getItem('hf_selection') ?? 'null') as HfSelection | null;
    if (v?.faction) return v;
  } catch {
    /* fall through */
  }
  return { faction: 'karrnath', enemyFaction: 'talenta', difficulty: 'easy', seed: 0 };
})();

const HF_TIPS = [
  'Watch the value bar: below the recommended value, expect leaks.',
  'Miners pay off over the whole match. Hire them early.',
  'Raiders raise your income for good, and leaks they cause pay you gold.',
  'Only ranged fighters can hit flying creatures. Check the next wave.',
  'Selling a fighter in the same build phase you placed it refunds everything.',
  'Upgrading a fighter is worth more per gold than buying a new one.',
  'Your fighters stand back up at full health after every wave.',
];

function showHoldfastSelection(): void {
  ui.innerHTML = '';
  const o = document.createElement('div');
  o.className = 'overlay bg-menu';
  const render = () => {
    const roster = HF_ROSTER[hfSel.faction].map((id) => HF_FIGHTERS[id]);
    o.innerHTML = `<div class="card wc-frame">
      <header class="draft-head">
        <button class="wc-btn alt" id="back">‹ Back</button>
        <h1>Holdfast</h1>
        <span></span>
      </header>
      <p class="desc" style="text-align:center;margin-top:0">Lane defense. Build an army on your grid between waves; it fights on its own. ${HF.WAVE_COUNT} waves of Droaam warbands come down both lanes, plus whatever your opponent sends. Outlast the other Bastion.</p>
      <div class="lobby">
        <div>
          <div class="wc-h">Your faction</div><div class="choiceRow">${(['karrnath', 'talenta'] as FactionId[]).map((f) => factionCard(f, hfSel.faction === f)).join('')}</div>
          <div class="wc-h">Your commander <small class="muted">a lasting perk, and an ability once per wave (Q)</small></div>
          <div class="choiceRow">${(['aaren', 'ruehnar'] as const).map((c) => {
            const d = HF_COMMANDERS[c];
            const on = (hfSel.commander ?? DEFAULT_COMMANDER[hfSel.faction]) === c;
            return `<button class="choice ${on ? 'sel' : ''}" aria-pressed="${on}" data-hfcmd="${c}"><img src="${iconUrl(c)}" alt=""><span><strong>${d.name}</strong><em>${d.title}</em>
              ${d.passive}<br><b>${d.active.name}</b>: ${d.active.description}</span></button>`;
          }).join('')}</div>
          <div class="wc-h">Your fighters</div>
          <div class="hf-rosterpick">${roster.map((d) => `<div title="${d.description}"><img src="${iconUrl(d.base)}" alt=""><b>${d.name}</b><small>Tier ${d.tier} · ${d.cost} gold</small></div>`).join('')}</div>
        </div>
        <div class="mapcard">
          <div class="wc-h">Opponent</div>
          <div class="opponent">
            <label>Faction<select id="ef">${(['karrnath', 'talenta'] as FactionId[]).map((d) => `<option value="${d}" ${hfSel.enemyFaction === d ? 'selected' : ''}>${FACTIONS[d].name}</option>`).join('')}</select></label>
            <label>Difficulty<select id="diff">${(['easy', 'normal', 'hard'] as BotDifficulty[]).map((d) => `<option value="${d}" ${hfSel.difficulty === d ? 'selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></label>
          </div>
          <div class="wc-h">How it plays</div>
          <ul class="hf-rules">
            <li><b>Build phase</b> (${HF.BUILD_TICKS / C.TICK_RATE}s): place and upgrade fighters, hire miners, send raiders.</li>
            <li><b>Battle</b>: the wave walks down your lane. Leaks hurt your Bastion and pay your opponent.</li>
            <li><b>Income</b> is paid after each wave. Miners make shards; shards buy raiders, which raise income.</li>
            <li>After wave ${BOON_WAVE} both players choose one of the same three <b>boons</b>.</li>
            <li>Bosses on waves ${HF_WAVES.filter((w) => w.boss).map((w) => w.wave).join(', ')}. Flyers on waves ${HF_WAVES.filter((w) => w.groups.some((g) => ['harpy', 'griffon', 'matriarch'].includes(g.creature))).map((w) => w.wave).join(', ')}.</li>
          </ul>
          <details><summary>Match settings</summary>
          <label>Seed <input id="seed" type="number" value="${hfSel.seed || ''}" placeholder="random" style="width:100px"></label>
          </details>
          <div class="startRow"><button class="wc-btn" id="start">Start</button></div>
        </div>
      </div>
    </div>`;
    o.querySelectorAll<HTMLElement>('[data-faction]').forEach((el) => (el.onclick = () => {
      hfSel.faction = el.dataset.faction as FactionId;
      hfSel.enemyFaction = hfSel.faction === 'karrnath' ? 'talenta' : 'karrnath';
      audio.ui('ui_select');
      render();
    }));
    o.querySelectorAll<HTMLElement>('[data-hfcmd]').forEach((el) => (el.onclick = () => {
      hfSel.commander = el.dataset.hfcmd as HfCommanderId;
      audio.ui('ui_select');
      render();
    }));
    (o.querySelector('#ef') as HTMLSelectElement).onchange = (e) => (hfSel.enemyFaction = (e.target as HTMLSelectElement).value as FactionId);
    (o.querySelector('#diff') as HTMLSelectElement).onchange = (e) => (hfSel.difficulty = (e.target as HTMLSelectElement).value as BotDifficulty);
    (o.querySelector('#seed') as HTMLInputElement).onchange = (e) => (hfSel.seed = Number((e.target as HTMLInputElement).value) || 0);
    (o.querySelector('#start') as HTMLButtonElement).onclick = () => {
      localStorage.setItem('hf_selection', JSON.stringify(hfSel));
      audio.ui('ui_confirm');
      void startHoldfast();
    };
    o.querySelector<HTMLButtonElement>('#back')!.onclick = showMenu;
    o.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', () => audio.ui('ui_click')));
  };
  render();
  ui.appendChild(o);
}

async function startHoldfast(): Promise<void> {
  online = null;
  const config: HfConfig = {
    seed: hfSel.seed || Math.floor(Math.random() * 1e9),
    players: [
      { faction: hfSel.faction, isBot: false, commander: hfSel.commander ?? DEFAULT_COMMANDER[hfSel.faction] },
      { faction: hfSel.enemyFaction, isBot: true, botDifficulty: hfSel.difficulty, commander: DEFAULT_COMMANDER[hfSel.enemyFaction] },
    ],
  };
  const sub = `${FACTIONS[hfSel.faction].name} &nbsp;vs&nbsp; Computer (${hfSel.difficulty}) · ${FACTIONS[hfSel.enemyFaction].name}`;
  const loaded = await loadWorld(hfSel.faction, 'Holdfast', sub, HF_TIPS, holdfastScenery([config.players[0].faction, config.players[1].faction]));
  loaded.loading.remove();
  const w = loaded.world;
  hfGame = new HoldfastGame(w, loaded.assets, ui, config, showHoldfastEnd, () => {
    teardown();
    showMenu();
  });
  w.engine.runRenderLoop(() => w.scene.render());
  canvas.focus();
}

function showHoldfastEnd(summary: HoldfastSummary): void {
  const s = summary.state;
  const r = s.result!;
  const me = summary.me;
  const won = r.winner === s.players[me].team;
  const outcome = r.winner === -1 ? 'draw' : won ? 'victory' : 'defeat';
  const color = r.winner === -1 ? '#ddd' : won ? '#ffe08a' : '#ff7a6a';
  const hf = s.hf!;
  const mine = hf.players[me].waveStats;
  const theirs = hf.players[1 - me].waveStats;
  const reason = r.reason === 'waves_survived' ? `Survived all ${HF.WAVE_COUNT} waves: ${won ? 'your Bastion stood stronger' : 'their Bastion stood stronger'}` : won ? 'Their Bastion fell' : 'Your Bastion fell';
  const rows = mine.map((m, i) => {
    const t = theirs[i];
    return `<tr><td>${m.wave}</td><td>${m.value}</td><td class="${m.leaked ? 'bad' : ''}">${m.leaked}</td><td>${m.income}</td><td>${m.raidsSent}</td><td>${Math.round(m.bastionHp)}</td>
      <td>${t ? t.value : ''}</td><td class="${t?.leaked ? 'bad' : ''}">${t ? t.leaked : ''}</td><td>${t ? t.income : ''}</td></tr>`;
  });
  const o = document.createElement('div');
  o.className = `overlay dim result-${outcome}`;
  o.innerHTML = `<div class="card wc-frame" style="max-width:700px">
    <div class="banner banner-${outcome}" style="color:${color}">${r.winner === -1 ? 'Draw' : won ? 'Victory!' : 'Defeat'}</div>
    <div class="subtitle">${reason} · wave ${hf.wave} · ${fmtTime(r.tick)} · seed ${s.seed}</div>
    <div class="hf-endsides">${[me, 1 - me].map((i) => {
      const p = hf.players[i];
      const cmd = p.commander === 'none' ? 'No commander' : HF_COMMANDERS[p.commander].name;
      return `<div><b>${i === me ? 'You' : 'Computer'}</b> · ${FACTIONS[s.players[i].faction].name} · ${cmd} · boon: ${p.boon ? HF_BOON_BY_ID[p.boon].name : '—'}</div>`;
    }).join('')}</div>
    <div class="hf-endwrap"><table class="stats hf-endtable"><tr><th>Wave</th><th>Your value</th><th>Leaked</th><th>Income</th><th>Raids ◈</th><th>Bastion</th><th>Their value</th><th>Leaked</th><th>Income</th></tr>${rows.join('')}</table></div>
    <div class="startRow"><button class="wc-btn" id="again">Rematch</button><button class="wc-btn alt" id="menu">Main Menu</button></div></div>`;
  ui.appendChild(o);
  (o.querySelector('#again') as HTMLButtonElement).onclick = () => void startHoldfast();
  (o.querySelector('#menu') as HTMLButtonElement).onclick = () => {
    teardown();
    showMenu();
  };
}

const invite = /^#join-([A-Za-z0-9]{5})$/.exec(location.hash);
if (invite) showOnline(invite[1]);
else showMenu();
