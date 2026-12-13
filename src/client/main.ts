// Entry point: menu → asset loading → match → end screen.
import { CHAMPIONS, FACTIONS, validateContent } from '../content';
import type { BotDifficulty, ChampionId, FactionId, MatchConfig } from '../sim/types';
import { Game, type MatchSummary } from './game';
import { fmtTime } from './hud';
import { AssetLibrary } from './render/assets';
import { World } from './render/world';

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
}

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem('fa_selection') ?? 'null') as Selection | null;
  } catch {
    return null;
  }
})();

const sel: Selection = saved ?? {
  faction: 'karrnath',
  champion: 'aaren',
  enemyFaction: 'talenta',
  enemyChampion: 'ruehnar',
  difficulty: 'normal',
  seed: 0,
};

let world: World | null = null;
let game: Game | null = null;

const HELP = `
  <b>Goal</b> — destroy the enemy Nexus. Break an outer gate, then the inner gate, to expose the Nexus.<br>
  <b>Economy</b> — gold flows automatically. Production buildings send their troops every 20s along their lane. The top half of your grid feeds the north lane, the bottom half the south lane (toggle with L).<br>
  <b>Champion</b> — right-click to move or attack, Shift+right-click to queue moves, S to stop.<br>
  <b>Abilities</b> — Q W E R. Targeted skills: press the key, then left-click (right-click cancels). Press an ally skill twice to cast it on yourself.<br>
  <b>Build</b> — 1–8 or click a structure, then click your grid. U upgrade · X sell · L switch lane.<br>
  <b>Tiers</b> — Tier II at 3:00, Tier III at 10:00, Keystone at 17:00 (G to activate).<br>
  <b>Anchors</b> — from 4:00 a Manifest Anchor appears mid-map. Stand in it 4s with no enemy champion nearby for gold and a team blessing.<br>
  <b>Camera</b> — arrows or screen edges to pan, wheel to zoom, Space centre on hero, F1 base, F2 last damaged structure, minimap click.<br>
  <b>Game</b> — P pause · Esc menu/cancel · 1×/2× speed (top right).`;

function factionCard(f: FactionId, selected: boolean): string {
  const d = FACTIONS[f];
  return `<div class="choice ${selected ? 'sel' : ''}" data-faction="${f}">
    <h3 style="color:${d.color}">${d.name}</h3><div class="sub">${d.subtitle}</div>
    <p><b>${d.passive.name}</b></p><p class="muted">${d.passive.description}</p></div>`;
}

function championCard(c: ChampionId, selected: boolean): string {
  const d = CHAMPIONS[c];
  return `<div class="choice ${selected ? 'sel' : ''}" data-champion="${c}">
    <h3>${d.name}</h3><div class="sub">${d.title} · ${d.range > 3 ? 'ranged' : 'melee'} · ${d.hp} HP</div>
    <p><b>${d.passive.name}:</b> <span class="muted">${d.passive.description}</span></p>
    <ul>${d.abilities.map((a) => `<li><b>${a.key} ${a.name}</b> <span class="muted">(${a.cooldown}s) ${a.description}</span></li>`).join('')}</ul></div>`;
}

function showMenu(): void {
  ui.innerHTML = '';
  const o = document.createElement('div');
  o.className = 'overlay';
  const render = () => {
    o.innerHTML = `<div class="card panel">
      <div class="title">Eberron: The Fractured Age</div>
      <div class="subtitle">Build your army. Lead your champion. Break the chains of fate.</div>
      <h2>Your faction</h2><div class="choiceRow">${(['karrnath', 'talenta'] as FactionId[]).map((f) => factionCard(f, sel.faction === f)).join('')}</div>
      <h2>Your champion</h2><div class="choiceRow">${(['aaren', 'ruehnar'] as ChampionId[]).map((c) => championCard(c, sel.champion === c)).join('')}</div>
      <div class="formRow">
        <label>Opponent faction <select id="ef">${(['karrnath', 'talenta'] as FactionId[]).map((f) => `<option value="${f}" ${sel.enemyFaction === f ? 'selected' : ''}>${FACTIONS[f].name}</option>`).join('')}</select></label>
        <label>Opponent champion <select id="ec">${(['aaren', 'ruehnar'] as ChampionId[]).map((c) => `<option value="${c}" ${sel.enemyChampion === c ? 'selected' : ''}>${CHAMPIONS[c].name}</option>`).join('')}</select></label>
        <label>Bot <select id="diff">${(['easy', 'normal', 'hard'] as BotDifficulty[]).map((d) => `<option value="${d}" ${sel.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        <label>Seed <input id="seed" type="number" value="${sel.seed || ''}" placeholder="random" style="width:90px;background:#23262e;color:#ece6d8;border:1px solid #555;border-radius:4px;padding:3px 6px"></label>
      </div>
      <div class="startRow"><button class="primary" id="start">Start skirmish</button></div>
      <h3 style="margin-top:16px">How to play</h3><div class="help">${HELP}</div>
      <p class="muted" style="font-size:11px;margin-top:12px">Vertical slice · Karrnath vs Talenta · Aaren & Ruehnar · all balance values provisional. Placeholder shapes stand in for units and buildings without models yet.</p>
    </div>`;
    o.querySelectorAll<HTMLElement>('[data-faction]').forEach((el) => (el.onclick = () => { sel.faction = el.dataset.faction as FactionId; sel.enemyFaction = sel.faction === 'karrnath' ? 'talenta' : 'karrnath'; render(); }));
    o.querySelectorAll<HTMLElement>('[data-champion]').forEach((el) => (el.onclick = () => { sel.champion = el.dataset.champion as ChampionId; sel.enemyChampion = sel.champion === 'aaren' ? 'ruehnar' : 'aaren'; render(); }));
    (o.querySelector('#ef') as HTMLSelectElement).onchange = (e) => (sel.enemyFaction = (e.target as HTMLSelectElement).value as FactionId);
    (o.querySelector('#ec') as HTMLSelectElement).onchange = (e) => (sel.enemyChampion = (e.target as HTMLSelectElement).value as ChampionId);
    (o.querySelector('#diff') as HTMLSelectElement).onchange = (e) => (sel.difficulty = (e.target as HTMLSelectElement).value as BotDifficulty);
    (o.querySelector('#seed') as HTMLInputElement).onchange = (e) => (sel.seed = Number((e.target as HTMLInputElement).value) || 0);
    (o.querySelector('#start') as HTMLButtonElement).onclick = () => {
      localStorage.setItem('fa_selection', JSON.stringify(sel));
      void startMatch();
    };
  };
  render();
  ui.appendChild(o);
}

async function startMatch(): Promise<void> {
  ui.innerHTML = '';
  const loading = document.createElement('div');
  loading.className = 'overlay';
  loading.innerHTML = `<div style="text-align:center"><div class="title">The Fractured Crossing</div><div class="muted" id="ltext">Loading models…</div><div id="loadingBar"><div></div></div></div>`;
  ui.appendChild(loading);

  game?.dispose();
  game = null;
  world?.engine.dispose();
  world = new World(canvas);
  const assets = new AssetLibrary(world.scene);
  const bar = loading.querySelector('#loadingBar > div') as HTMLElement;
  await assets.loadAll((done, total, name) => {
    bar.style.width = `${(100 * done) / total}%`;
    (loading.querySelector('#ltext') as HTMLElement).textContent = `Loading ${name} (${done}/${total})`;
  });
  const config: MatchConfig = {
    seed: sel.seed || Math.floor(Math.random() * 1e9),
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
  (window as unknown as { __game: Game }).__game = game;
}

function showPauseMenu(): void {
  if (!game || document.getElementById('pauseMenu')) return;
  game.setPaused(true);
  const o = document.createElement('div');
  o.className = 'overlay';
  o.id = 'pauseMenu';
  o.innerHTML = `<div class="card panel" style="max-width:720px"><div class="title">Paused</div>
    <div class="help" style="margin:14px 0">${HELP}</div>
    <div class="startRow" style="gap:10px"><button class="primary" id="resume">Resume</button><button id="restart">Restart</button><button id="quit">Quit to menu</button></div></div>`;
  ui.appendChild(o);
  const close = () => {
    o.remove();
    game?.setPaused(false);
    canvas.focus();
  };
  (o.querySelector('#resume') as HTMLButtonElement).onclick = close;
  (o.querySelector('#restart') as HTMLButtonElement).onclick = () => void startMatch();
  (o.querySelector('#quit') as HTMLButtonElement).onclick = () => {
    game?.dispose();
    game = null;
    world?.engine.dispose();
    world = null;
    showMenu();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && document.getElementById('pauseMenu')) {
      e.stopPropagation();
      window.removeEventListener('keydown', onKey, true);
      close();
    }
  };
  setTimeout(() => window.addEventListener('keydown', onKey, true), 0);
}

function showEnd(summary: MatchSummary): void {
  const s = summary.state;
  const r = s.result!;
  const won = r.winner === s.players[0].team;
  const reasons: Record<string, string> = {
    nexus_destroyed: 'Nexus destroyed',
    time_nexus_hp: 'Time limit — higher Nexus HP',
    time_gates: 'Time limit — fewer gates lost',
    time_anchors: 'Time limit — more anchors captured',
    draw: 'Time limit — draw',
  };
  const rows: Array<[string, (i: number) => string]> = [
    ['Faction', (i) => FACTIONS[s.players[i].faction].name],
    ['Champion', (i) => CHAMPIONS[s.players[i].champion].name],
    ['Gold earned', (i) => String(Math.round(s.players[i].stats.goldEarned))],
    ['Gold spent', (i) => String(Math.round(s.players[i].stats.goldSpent))],
    ['Troops sent', (i) => String(s.players[i].stats.unitsSpawned)],
    ['Troops lost', (i) => String(s.players[i].stats.unitsLost)],
    ['Troop damage', (i) => String(Math.round(s.players[i].stats.troopDamage))],
    ['Champion damage', (i) => String(Math.round(s.players[i].stats.championDamage))],
    ['Structure damage', (i) => String(Math.round(s.players[i].stats.structureDamage))],
    ['Healing', (i) => String(Math.round(s.players[i].stats.healing))],
    ['Shielding', (i) => String(Math.round(s.players[i].stats.shielding))],
    ['Anchors', (i) => String(s.players[i].stats.anchorsCaptured)],
    ['Gates lost', (i) => String(s.teams[s.players[i].team].gatesLost)],
    ['Champion deaths', (i) => String(s.entityById.get(s.players[i].championEntity)!.champ!.deaths)],
  ];
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="card panel" style="max-width:640px">
    <div class="title" style="color:${r.winner === -1 ? '#ccc' : won ? '#9af0b0' : '#ff9a8a'}">${r.winner === -1 ? 'Draw' : won ? 'Victory' : 'Defeat'}</div>
    <div class="subtitle">${reasons[r.reason] ?? r.reason} · ${fmtTime(r.tick)} · seed ${s.seed}</div>
    <table class="stats"><tr><th></th><th>You</th><th>Bot</th></tr>${rows.map(([n, f]) => `<tr><td>${n}</td><td>${f(0)}</td><td>${f(1)}</td></tr>`).join('')}</table>
    <div class="startRow" style="gap:10px"><button class="primary" id="again">Rematch</button><button id="menu">Main menu</button></div></div>`;
  ui.appendChild(o);
  (o.querySelector('#again') as HTMLButtonElement).onclick = () => void startMatch();
  (o.querySelector('#menu') as HTMLButtonElement).onclick = () => {
    game?.dispose();
    game = null;
    world?.engine.dispose();
    world = null;
    showMenu();
  };
}

showMenu();
