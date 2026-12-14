// Entry point: lobby → loading screen → match → victory/defeat and score screen. WC3-style menus.
import { BUILDINGS, CHAMPIONS, DOCTRINES, FACTIONS, PLANES, validateContent } from '../content';
import { cameraSettings, setCameraSetting } from './settings';
import { BUILD_COLS, BUILD_ROWS, GRID_ORIGIN, CELL, LANE_HALF_WIDTH, LANE_PATHS, MAP_H, MAP_W } from '../sim/map';
import type { BotDifficulty, ChampionId, FactionId, MatchConfig, MatchState } from '../sim/types';
import * as C from '../sim/constants';
import { audio, type AudioSettings } from './audio';
import { Game, type MatchSummary } from './game';
import { fmtTime, iconUrl } from './hud';
import { AssetLibrary } from './render/assets';
import { World } from './render/world';

const FACTION_ART = import.meta.glob('../../assets/ui/faction/*/*_crest_large_normal.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const crestUrl = (f: string): string => FACTION_ART[`../../assets/ui/faction/${f}/ui_faction_${f}_crest_large_normal.webp`] ?? '';

const ui = document.getElementById('ui')!;
const canvas = document.getElementById('game') as HTMLCanvasElement;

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

const HELP = `
  <b>Goal</b>: destroy the enemy Nexus. Break an outer gate, then the inner gate, to expose it.<br>
  <b>Build</b>: 5–0 for troop structures, C for income, G for the keystone, or click a structure on the command card, then click anywhere on your base plaza (not right next to the Nexus). Structures in the northern half of your base feed the north lane, those in the southern half the south lane; change a structure's lane any time with L. Hold Shift to place several. Press the hotkey twice to quick-build near the front of your base without moving the camera.<br>
  <b>Waves</b>: every ${C.PULSE_TICKS / C.TICK_RATE}s each production structure sends its troops. The ring around the clock fills up to the next wave.<br>
  <b>Structures</b>: click one of yours: U upgrade · L switch lane · Z hold production · X sell · Esc back.<br>
  <b>Champion</b>: right-click to move or attack, Shift+right-click to queue moves, H stop. Abilities 1 2 3 4; targeted skills: press the key, then left-click (right-click cancels). Press an ally skill twice to cast it on yourself.<br>
  <b>Objectives panel</b> (top left, O to fold it): your next tier, the Manifest Anchor, the enemy gates and the next match milestone. Hover a row for the full rules.<br>
  <b>Tiers</b>: T buys the next tier (Tier II ${C.TIER2_COST} gold, Tier III ${C.TIER3_COST}) whenever you can afford it: new structures, stronger troops and a bigger retinue. Teching early means fewer structures now. Keystone structures from ${fmtTime(C.KEYSTONE_TIME)}; once built, G activates its power.<br>
  <b>Retinue</b>: your champion is escorted by faction troops that follow it and join its fights: a bodyguard from the start, a support troop from Tier II (it heals or shields), both promoted at Tier III. They cost no population and return at your shrine ${C.RETINUE_RESPAWN / C.TICK_RATE}s after falling.<br>
  <b>Doctrines</b>: at ${C.DOCTRINE_TIMES.map(fmtTime).join(', ')} choose one of three faction doctrines (click, or Shift+1 / 2 / 3). Each gives one troop type a new ability (Legionaries that rise again, stunning Colossi, Raptors that pounce, Storm Riders whose lightning jumps further…) or opens an economy or keystone plan. Build around them. The scoreboard shows both sides' doctrines: hover the icons.<br>
  <b>Armory</b>: F researches Weapons (+${Math.round(C.ARMORY_DAMAGE * 100)}% troop damage per level), V researches Armor (+${Math.round(C.ARMORY_HP * 100)}% troop HP). Three levels each (${C.ARMORY_COST.join(' / ')} gold), level n needs Tier n. Spend spare gold here once your army is near the population cap.<br>
  <b>Anchors</b>: from ${fmtTime(C.ANCHOR_FIRST)} a Manifest Anchor appears mid-map. Stand in it for 4s with no enemy champion nearby for ${C.ANCHOR_GOLD} gold and a blessing: Fury (+${Math.round(C.ANCHOR_BUFF_VALUE * 100)}% attack speed for ${C.ANCHOR_BUFF_TICKS / C.TICK_RATE}s) or War-horn (one extra troop per structure next wave).<br>
  <b>Manifest Zones</b> (optional rule, ticked on the main menu): every ${C.ZONE_INTERVAL / C.TICK_RATE / 60} minutes from ${fmtTime(C.ZONE_FIRST)} a plane opens a zone mid-field for ${C.ZONE_DURATION / C.TICK_RATE}s (${C.ZONE_WARNING / C.TICK_RATE}s warning). Its rules apply to both armies inside it, never to structures, and it surges for the last ${C.ZONE_SURGE / C.TICK_RATE}s: ${Object.values(PLANES).map((d) => `<i>${d.plane}</i> (${d.effect})`).join(', ')}.<br>
  <b>Gates &amp; Nexus</b>: each gate you break knocks ${Math.round(C.NEXUS_CHIP_GATE * 100)}% off the enemy Nexus, each tower ${Math.round(C.NEXUS_CHIP_TOWER * 100)}%.<br>
  <b>Pace</b>: matches last 10–15 minutes. Sudden death starts at ${fmtTime(C.OVERTIME_START)} (structures take more damage every minute); at ${fmtTime(C.MATCH_CAP_TICKS)} the side with more Nexus health wins.<br>
  <b>Inspect</b>: left-click any unit or structure to see its stats in the console.<br>
  <b>Counters</b> (damage dealt, %):<table class="dmgtab"><tr><th></th><th>Light</th><th>Heavy</th><th>Buildings</th><th>Champion</th></tr>${(['kinetic', 'arcane', 'siege'] as const).map((d) => `<tr><td>${{ kinetic: 'Normal', arcane: 'Magic', siege: 'Siege' }[d]}</td>${(['light', 'heavy', 'structure', 'hero'] as const).map((a) => `<td class="${C.DAMAGE_MULT[d][a] >= 1.1 ? 'hi' : C.DAMAGE_MULT[d][a] <= 0.85 ? 'lo' : ''}">${Math.round(C.DAMAGE_MULT[d][a] * 100)}</td>`).join('')}</tr>`).join('')}</table>Troop tooltips show each unit's matchups, including bonuses like the Clanspear's +30% against heavy armor.<br>
  <b>Camera</b>: WASD, arrows or screen edges to pan (speed and edge scrolling in Options), hold the middle mouse button and drag to grab the map, wheel to zoom toward the cursor, tap Space to centre on your champion or hold it to follow them, Y to lock the camera to your champion, F1 base, F2 last damaged structure, click the minimap (right-click there moves your champion).<br>
  <b>Game</b>: P pause · F10 menu · Esc cancel / deselect · F9 help · 1×/2× speed (top left). Talent and blessing choices: click, or Shift+1 / 2 / 3.`;

const TIPS = [
  'Income structures pay for themselves in under two and a half minutes. Build one early.',
  'Your army has a cap. When it is full, waves are skipped: upgrade instead of building more.',
  'Gates pay a bounty when they fall. Push one lane hard rather than both a little.',
  'Siege troops wreck gates; heavy troops hold the line. Mix them.',
  'Your champion levels up over time. Fight beside your waves; do not dive alone.',
  'Manifest Anchors give gold and a 20-second blessing for your whole army.',
  'Switch a structure to the other lane (L) to answer where the enemy is pushing.',
  'Holding production (Z) frees army space for stronger troops later.',
];

function teardown(): void {
  game?.dispose();
  game = null;
  world?.engine.dispose();
  world = null;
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
  return `<div class="choice ${selected ? 'sel' : ''}" data-faction="${f}"><img class="crest" src="${crestUrl(f) || iconUrl('nexus_' + f)}" alt=""><div>
    <h3 style="color:${d.color}">${d.name}</h3><div class="sub">${d.subtitle}</div>
    <p><b>${d.passive.name}:</b> <span class="muted">${d.passive.description}</span></p></div></div>`;
}

function championCard(c: ChampionId, selected: boolean): string {
  const d = CHAMPIONS[c];
  return `<div class="choice ${selected ? 'sel' : ''}" data-champion="${c}"><img src="${iconUrl(c)}" alt=""><div>
    <h3>${d.name}</h3><div class="sub">${d.title} · ${d.range > 3 ? 'ranged' : 'melee'} · ${d.hp} HP</div>
    <p><b>${d.passive.name}:</b> <span class="muted">${d.passive.description}</span></p>
    <ul>${d.abilities.map((a) => `<li><b>${a.key} ${a.name}</b> <span class="muted">(${a.cooldown}s) ${a.description}</span></li>`).join('')}</ul></div></div>`;
}

function showMenu(): void {
  ui.innerHTML = '';
  audio.setPlaylist(['menu']);
  const o = document.createElement('div');
  o.className = 'overlay bg-menu';
  const render = () => {
    o.innerHTML = `<div class="card wc-frame">
      <div class="title">Eberron: The Fractured Age</div>
      <div class="subtitle">Build your army. Lead your champion. Break the chains of fate.</div>
      <div class="lobby">
        <div>
          <div class="wc-h">Players</div>
          <table class="slots"><tr><th>Slot</th><th>Faction</th><th>Champion</th><th>Team</th></tr>
            <tr><td><i class="dot" style="background:var(--ally)"></i><b>You</b></td><td>${FACTIONS[sel.faction].name}</td><td>${CHAMPIONS[sel.champion].name}</td><td>1</td></tr>
            <tr><td><i class="dot" style="background:var(--enemy)"></i>Computer <select id="diff">${(['easy', 'normal', 'hard'] as BotDifficulty[]).map((d) => `<option value="${d}" ${sel.difficulty === d ? 'selected' : ''}>(${d[0].toUpperCase() + d.slice(1)})</option>`).join('')}</select></td>
              <td><select id="ef">${(['karrnath', 'talenta'] as FactionId[]).map((f) => `<option value="${f}" ${sel.enemyFaction === f ? 'selected' : ''}>${FACTIONS[f].name}</option>`).join('')}</select></td>
              <td><select id="ec">${(['aaren', 'ruehnar'] as ChampionId[]).map((c) => `<option value="${c}" ${sel.enemyChampion === c ? 'selected' : ''}>${CHAMPIONS[c].name}</option>`).join('')}</select></td><td>2</td></tr>
          </table>
          <div class="wc-h">Your faction</div><div class="choiceRow">${(['karrnath', 'talenta'] as FactionId[]).map((f) => factionCard(f, sel.faction === f)).join('')}</div>
          <div class="wc-h">Your champion</div><div class="choiceRow">${(['aaren', 'ruehnar'] as ChampionId[]).map((c) => championCard(c, sel.champion === c)).join('')}</div>
        </div>
        <div class="mapcard">
          <div class="wc-h">Map: The Fractured Crossing</div>
          <div id="mapSlot"></div>
          <div class="desc">Two lanes, two bases. Production structures send waves down their lane every ${C.PULSE_TICKS / C.TICK_RATE} seconds; your champion fights beside them. Break both gates on a lane to reach the enemy Nexus.<br><br>
            Seed <input id="seed" type="number" value="${sel.seed || ''}" placeholder="random" style="width:100px"></div>
          <div class="wc-h">Optional rules</div>
          <label class="ruleOpt" title="From ${fmtTime(C.ZONE_FIRST)}, every ${C.ZONE_INTERVAL / C.TICK_RATE / 60} minutes a plane grows coterminous and a zone opens on the field for ${C.ZONE_DURATION / C.TICK_RATE}s. Its rules apply to both armies inside it."><input type="checkbox" id="zones" ${sel.zones ? 'checked' : ''}> <b>Manifest Zones</b><small>Planar zones open mid-field every ${C.ZONE_INTERVAL / C.TICK_RATE / 60} minutes and change the rules of the fight inside them.</small></label>
          <div class="startRow"><button class="wc-btn" id="start">Start Game</button></div>
          <div class="startRow"><button class="wc-btn alt" id="opts">Options</button><button class="wc-btn alt" id="how">How to Play</button></div>
        </div>
      </div>
      <p class="muted" style="font-size:11px;margin-top:12px;text-align:center">Vertical slice · Karrnath vs Talenta · all balance values provisional.</p>
    </div>`;
    o.querySelector('#mapSlot')!.appendChild(mapPreview());
    o.querySelectorAll<HTMLElement>('[data-faction]').forEach((el) => (el.onclick = () => { sel.faction = el.dataset.faction as FactionId; sel.enemyFaction = sel.faction === 'karrnath' ? 'talenta' : 'karrnath'; audio.ui('ui_select'); render(); }));
    o.querySelectorAll<HTMLElement>('[data-champion]').forEach((el) => (el.onclick = () => { sel.champion = el.dataset.champion as ChampionId; sel.enemyChampion = sel.champion === 'aaren' ? 'ruehnar' : 'aaren'; audio.ui('ui_select'); render(); }));
    (o.querySelector('#ef') as HTMLSelectElement).onchange = (e) => (sel.enemyFaction = (e.target as HTMLSelectElement).value as FactionId);
    (o.querySelector('#ec') as HTMLSelectElement).onchange = (e) => (sel.enemyChampion = (e.target as HTMLSelectElement).value as ChampionId);
    (o.querySelector('#diff') as HTMLSelectElement).onchange = (e) => (sel.difficulty = (e.target as HTMLSelectElement).value as BotDifficulty);
    (o.querySelector('#zones') as HTMLInputElement).onchange = (e) => (sel.zones = (e.target as HTMLInputElement).checked);
    (o.querySelector('#seed') as HTMLInputElement).onchange = (e) => (sel.seed = Number((e.target as HTMLInputElement).value) || 0);
    (o.querySelector('#start') as HTMLButtonElement).onclick = () => {
      localStorage.setItem('fa_selection', JSON.stringify(sel));
      audio.ui('ui_confirm');
      void startMatch();
    };
    (o.querySelector('#opts') as HTMLButtonElement).onclick = () => showDialog('options');
    (o.querySelector('#how') as HTMLButtonElement).onclick = () => showDialog('help');
    o.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', () => audio.ui('ui_click')));
  };
  render();
  ui.appendChild(o);
}

async function startMatch(): Promise<void> {
  ui.innerHTML = '';
  const loading = document.createElement('div');
  loading.className = `overlay bg-loading-${sel.faction}`;
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  loading.innerHTML = `<div class="loading"><img class="loadcrest" src="${crestUrl(sel.faction)}" alt=""><div class="title">The Fractured Crossing</div>
    <div class="subtitle">${FACTIONS[sel.faction].name} · ${CHAMPIONS[sel.champion].name} &nbsp;vs&nbsp; ${FACTIONS[sel.enemyFaction].name} · ${CHAMPIONS[sel.enemyChampion].name}</div>
    <div class="muted" id="ltext">Loading models…</div><div id="loadingBar"><div></div></div><div class="tip tipplate"><b class="gold">Tip:</b> ${tip}</div></div>`;
  ui.appendChild(loading);

  teardown();
  world = new World(canvas);
  const assets = new AssetLibrary(world.scene);
  const bar = loading.querySelector('#loadingBar > div') as HTMLElement;
  await Promise.all([
    assets.loadAll((done, total, name) => {
      bar.style.width = `${(100 * done) / total}%`;
      (loading.querySelector('#ltext') as HTMLElement).textContent = `Loading ${name} (${done}/${total})`;
    }),
    audio.load(),
    world.loadBattlefield(),
  ]);
  const config: MatchConfig = {
    seed: sel.seed || Math.floor(Math.random() * 1e9),
    manifestZones: !!sel.zones,
    players: [
      { faction: sel.faction, champion: sel.champion, isBot: false },
      { faction: sel.enemyFaction, champion: sel.enemyChampion, isBot: true, botDifficulty: sel.difficulty },
    ],
  };
  loading.remove();
  const w = world;
  game = new Game(w, assets, ui, config, showEnd, showPauseMenu);
  w.engine.runRenderLoop(() => w.scene.render());
  canvas.focus();
  (window as unknown as { __game: Game; __audio: typeof audio }).__game = game;
  (window as unknown as { __audio: typeof audio }).__audio = audio;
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
    <div class="opt"><span>Screen-edge scrolling</span><input type="checkbox" id="edgePan" ${cam.edgePan ? 'checked' : ''} style="justify-self:start"><span></span></div>`;
}

function bindOptions(root: HTMLElement): void {
  root.querySelectorAll<HTMLInputElement>('input[data-cam]').forEach((inp) => {
    inp.oninput = () => {
      const k = inp.dataset.cam as 'panSpeed' | 'zoomSpeed';
      setCameraSetting(k, Number(inp.value) / 100);
      (root.querySelector(`[data-cv="${k}"]`) as HTMLElement).textContent = inp.value;
    };
  });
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
  <b>Music</b>: RandomMind, "Medieval: Exploration" (CC0) · cynicmusic, "Battle Theme A" (CC0) · Alexandr Zhelanov, "Fantasy Armies" (CC-BY 3.0) · Umplix, "Call to War" (CC0) · DST, "GrassLands Theme" (CC0).<br>
  <b>Painted icons and interface art</b>: made for this project (assets/icons/painted, assets/ui). <b>Glyphs</b>: game-icons.net by Lorc and Delapouite (CC BY 3.0). <b>Font</b>: Cinzel by Natanael Gama (SIL OFL).<br>
  Full list: assets/audio/CREDITS.md.</div>`;

/** Lobby dialogs (options / help) shown over the main menu. */
function showDialog(tab: 'options' | 'help'): void {
  const o = document.createElement('div');
  o.className = 'overlay dim';
  o.innerHTML = `<div class="card wc-frame" style="max-width:760px"><div class="title" style="font-size:28px">${tab === 'options' ? 'Options' : 'How to Play'}</div>
    <div style="margin:14px 0">${tab === 'options' ? optionsHtml() + '<div class="wc-h">Credits</div>' + CREDITS : `<div class="help">${HELP}</div>`}</div>
    <div class="startRow"><button class="wc-btn" id="ok">OK</button></div></div>`;
  ui.appendChild(o);
  bindOptions(o);
  const close = () => {
    audio.ui('ui_close');
    o.remove();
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
        ? `<div class="menu-col"><button class="wc-btn" id="resume">Return to Game</button><button class="wc-btn alt" data-tab="help">Help</button><button class="wc-btn alt" data-tab="options">Options</button><button class="wc-btn alt" id="restart">Restart</button><button class="wc-btn alt" id="quit">End Game</button></div>`
        : cur === 'help'
          ? `<div class="help">${HELP}</div>`
          : cur === 'options'
            ? optionsHtml()
            : CREDITS;
    o.innerHTML = `<div class="card wc-frame" style="max-width:${cur === 'menu' ? 420 : 760}px"><div class="title" style="font-size:28px">Game Paused</div>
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
  const won = r.winner === s.players[0].team;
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
    ${endTips(s, won)}
    <table class="stats"><tr><th></th><th>You</th><th>Computer</th></tr>${rows.map(([n, f, hi]) => `<tr><td>${n}</td>${cell(f, 0, hi)}${cell(f, 1, hi)}</tr>`).join('')}</table>
    <div class="startRow"><button class="wc-btn" id="again">Rematch</button><button class="wc-btn alt" id="menu">Main Menu</button></div></div>`;
  ui.appendChild(o);
  (o.querySelector('#again') as HTMLButtonElement).onclick = () => void startMatch();
  (o.querySelector('#menu') as HTMLButtonElement).onclick = () => {
    teardown();
    showMenu();
  };
}

/** Two or three plain-language pointers drawn from the player's match stats (shown mostly after a loss). */
function endTips(s: MatchState, won: boolean): string {
  const me = s.players[0];
  const foe = s.players[1];
  const st = me.stats;
  const tips: string[] = [];
  const unspent = st.goldEarned - st.goldSpent;
  const prod = me.buildings.filter((b) => BUILDINGS[b.defId].kind === 'production').length;
  const income = me.buildings.filter((b) => BUILDINGS[b.defId].kind === 'income').length;
  const deaths = s.entityById.get(me.championEntity)!.champ!.deaths;
  if (prod < 3) tips.push('Build more troop structures early: every one adds soldiers to <i>every</i> wave.');
  if (unspent > 600) tips.push(`You finished with ${Math.round(unspent)} gold unspent. Gold in the bank does nothing: spend it as it arrives (Armory research A / D once your army is near the population cap).`);
  if (s.tick > C.sec(420) && me.armory.weapons + me.armory.armor === 0) tips.push('Research Weapons (A) and Armor (D): every level makes your whole army stronger.');
  if (st.unitsSpawned < foe.stats.unitsSpawned * 0.75) tips.push(`The computer sent ${foe.stats.unitsSpawned} troops to your ${st.unitsSpawned}. Out-produce it with more buildings and upgrades.`);
  if (me.tier < 3 && s.tick > C.sec(480)) tips.push('Unlock higher tiers (T) for stronger troops; Tier III also opens your Keystone.');
  if (income === 0 && s.tick > C.sec(180)) tips.push('An income structure pays for itself in a few minutes when built early.');
  if (deaths >= 4) tips.push(`Your champion fell ${deaths} times. Retreat when low on health, and stay out of tower range.`);
  if (st.anchorsCaptured === 0 && s.tick > C.ANCHOR_FIRST + C.sec(30)) tips.push('Capture Manifest Anchors in the centre for gold and an army-wide blessing.');
  if (!tips.length) return '';
  return `<div class="endtips"><div class="wc-h">${won ? 'To win faster' : 'Next time'}</div><ul>${tips.slice(0, 3).map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
}

showMenu();
