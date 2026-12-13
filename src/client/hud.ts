// DOM heads-up display. Reads match state; sends player intent back through callbacks.
import { BUILDINGS, CHAMPIONS, FACTIONS, KEYSTONES, UNITS, factionBuildings, type BuildingDef } from '../content';
import * as C from '../sim/constants';
import { buildError, keystoneError, nextPulseTick, tierUnlockCost, tierUnlockTime, upgradeCost, upgradeError } from '../sim/economy';
import { incomePerSecond, popUsed } from '../sim/state';
import { totalShield } from '../sim/combat';
import type { MatchState, Player } from '../sim/types';

export interface HudCallbacks {
  selectBlueprint(defId: string): void;
  castSlot(slot: number): void;
  tierUnlock(): void;
  upgrade(buildingId: number): void;
  sell(buildingId: number): void;
  toggleLane(buildingId: number): void;
  togglePause(buildingId: number): void;
  keystone(): void;
  talent(choice: number): void;
  anchorBuff(choice: 'attack' | 'move'): void;
  setSpeed(speed: number): void;
  togglePauseGame(): void;
  showHelp(): void;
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

export class Hud {
  readonly root: HTMLElement;
  private els: Record<string, HTMLElement> = {};
  private buildButtons = new Map<string, HTMLButtonElement>();
  private abilityButtons: HTMLButtonElement[] = [];
  private tooltip: HTMLElement;
  private lastText = 0;
  activeBlueprint: string | null = null;
  activeSlot = -1;
  keystoneTargeting = false;
  selectedBuilding = -1;

  constructor(parent: HTMLElement, private player: Player, private cb: HudCallbacks) {
    this.root = h('div', { id: 'hud' });
    parent.appendChild(this.root);
    this.tooltip = h('div', { id: 'tooltip', class: 'panel' });
    this.root.appendChild(this.tooltip);
    this.buildTop();
    this.buildResources();
    this.buildHero();
    this.buildBuildPanel();
    this.root.appendChild((this.els.messages = h('div', { id: 'messages' })));
    this.root.appendChild((this.els.popup = h('div', { class: 'popup panel', style: 'display:none' })));
  }

  private tip(el: HTMLElement, text: () => string): void {
    el.addEventListener('mouseenter', () => {
      this.tooltip.innerHTML = text();
      this.tooltip.style.display = 'block';
    });
    el.addEventListener('mousemove', (e) => {
      const r = this.tooltip.getBoundingClientRect();
      this.tooltip.style.left = `${Math.min(window.innerWidth - r.width - 8, e.clientX + 14)}px`;
      this.tooltip.style.top = `${Math.max(8, e.clientY - r.height - 12)}px`;
    });
    el.addEventListener('mouseleave', () => (this.tooltip.style.display = 'none'));
  }

  private buildTop(): void {
    const top = h('div', { id: 'topbar', class: 'panel' });
    top.innerHTML = `
      <div class="nexus ally"><div>Your Nexus <span id="nexA"></span></div><div class="bar"><div id="nexAbar"></div></div><div class="muted" id="gatesA"></div></div>
      <div><div id="clock">0:00</div><div id="pulse"><div id="pulseBar"></div></div><div id="clockSub"></div></div>
      <div class="nexus enemy"><div><span id="nexB"></span> Enemy Nexus</div><div class="bar"><div id="nexBbar" style="margin-left:auto"></div></div><div class="muted" id="gatesB"></div></div>`;
    this.root.appendChild(top);
    const tr = h('div', { id: 'topright', class: 'panel' });
    const pause = h('button', {}, '⏸');
    pause.onclick = () => this.cb.togglePauseGame();
    this.tip(pause, () => 'Pause (P / Esc)');
    const sp1 = h('button', {}, '1×');
    sp1.onclick = () => this.cb.setSpeed(1);
    const sp2 = h('button', {}, '2×');
    sp2.onclick = () => this.cb.setSpeed(2);
    const help = h('button', {}, '?');
    help.onclick = () => this.cb.showHelp();
    this.tip(help, () => 'Controls (F10)');
    tr.append(pause, sp1, sp2, help);
    this.root.appendChild(tr);
    for (const id of ['clock', 'pulseBar', 'clockSub', 'nexA', 'nexB', 'nexAbar', 'nexBbar', 'gatesA', 'gatesB']) this.els[id] = top.querySelector('#' + id)!;
  }

  private buildResources(): void {
    const r = h('div', { id: 'resources', class: 'panel' });
    r.innerHTML = `
      <div><span class="big gold" id="gold">0</span> <span class="muted">gold</span> <span class="muted" id="income"></span></div>
      <div id="tierLine"></div>
      <div id="pop" class="muted"></div>
      <div id="passiveLine" class="muted" style="font-size:11px"></div>`;
    const tierBtn = h('button', { id: 'tierBtn' });
    tierBtn.onclick = () => this.cb.tierUnlock();
    this.tip(tierBtn, () => {
      const p = this.player;
      if (p.tier >= 3) return 'All tiers unlocked.';
      return `<b>Unlock Tier ${p.tier + 1}</b>\nCost ${tierUnlockCost(p)} gold, available at ${fmtTime(tierUnlockTime(p))}.\nUnlocks Tier ${p.tier + 1} structures and upgrade level ${p.tier}.`;
    });
    r.appendChild(tierBtn);
    this.root.appendChild(r);
    for (const id of ['gold', 'income', 'tierLine', 'pop', 'passiveLine']) this.els[id] = r.querySelector('#' + id)!;
    this.els.tierBtn = tierBtn;
    const f = FACTIONS[this.player.faction];
    this.tip(this.els.passiveLine, () => `<b>${f.passive.name}</b>\n${f.passive.description}`);
  }

  private buildHero(): void {
    const def = CHAMPIONS[this.player.champion];
    const hero = h('div', { id: 'hero', class: 'panel' });
    const portrait = h('div', { id: 'portrait' });
    portrait.innerHTML = `<div class="name">${def.name}</div><div class="muted">${def.title} · <span id="lvl">Lv 1</span></div>
      <div class="hpbar"><div class="fill" id="hpFill"></div><div class="shield" id="hpShield"></div><span id="hpText"></span></div>
      <div id="passive"><b>${def.passive.name}</b></div>`;
    this.tip(portrait.querySelector('#passive')! as HTMLElement, () => `<b>${def.passive.name}</b> (passive)\n${def.passive.description}`);
    const abil = h('div', { id: 'abilities' });
    def.abilities.forEach((a, i) => {
      const b = h('button', { class: 'ability' }, `<span class="key">${a.key}</span><span>${a.name}</span><div class="cd" style="display:none"></div>`);
      b.onclick = () => this.cb.castSlot(i);
      this.tip(b, () => {
        const ch = this.champ();
        const tal = ch ? talentNote(this.player.champion, i, ch.talents) : '';
        return `<b>[${a.key}] ${a.name}</b> · ${a.cooldown}s cooldown${a.range ? ` · range ${a.range}` : ''}\n${a.description}${i === 3 ? '\nUnlocks at 4:00.' : ''}${tal}`;
      });
      this.abilityButtons.push(b);
      abil.appendChild(b);
    });
    const respawn = h('div', { id: 'respawn' });
    hero.append(portrait, abil, respawn);
    this.root.appendChild(hero);
    this.els.lvl = portrait.querySelector('#lvl')!;
    this.els.hpFill = portrait.querySelector('#hpFill')!;
    this.els.hpShield = portrait.querySelector('#hpShield')!;
    this.els.hpText = portrait.querySelector('#hpText')!;
    this.els.respawn = respawn;
  }

  private buildBuildPanel(): void {
    const panel = h('div', { id: 'build', class: 'panel' });
    panel.innerHTML = `<h3><span>Construction (B)</span><span class="muted" id="buildHint"></span></h3>`;
    const grid = h('div', { id: 'buildGrid' });
    for (const def of factionBuildings(this.player.faction)) {
      const b = h('button', { class: 'bbtn' });
      b.innerHTML = `<div><span class="key">${def.hotkey}</span> ${def.name}</div><span class="tier">${def.kind === 'keystone' ? '★' : 'T' + def.tier}</span><div class="cost">${def.cost}g</div>`;
      b.onclick = () => this.cb.selectBlueprint(def.id);
      this.tip(b, () => buildingTooltip(def));
      this.buildButtons.set(def.id, b);
      grid.appendChild(b);
    }
    panel.appendChild(grid);
    const ks = KEYSTONES[this.player.faction];
    const ksBtn = h('button', { id: 'keystoneBtn' }, `★ ${ks.name} (G)`);
    ksBtn.onclick = () => this.cb.keystone();
    this.tip(ksBtn, () => `<b>${ks.name}</b> · ${ks.cooldown}s cooldown\n${ks.description}\nRequires the ${BUILDINGS[ks.building].name}.`);
    panel.appendChild(ksBtn);
    const sel = h('div', { id: 'selection' });
    panel.appendChild(sel);
    this.root.appendChild(panel);
    this.els.selection = sel;
    this.els.keystoneBtn = ksBtn;
    this.els.buildHint = panel.querySelector('#buildHint')!;
  }

  private champ() {
    return this.stateRef?.entityById.get(this.player.championEntity)?.champ;
  }

  private stateRef: MatchState | null = null;

  message(text: string, kind: '' | 'good' | 'bad' = ''): void {
    const m = h('div', { class: `msg ${kind}` }, text);
    this.els.messages.prepend(m);
    setTimeout(() => m.remove(), 4000);
    while (this.els.messages.children.length > 5) this.els.messages.lastChild!.remove();
  }

  update(state: MatchState, force = false): void {
    this.stateRef = state;
    const now = performance.now();
    const p = this.player;
    const champ = state.entityById.get(p.championEntity)!;
    const ch = champ.champ!;

    // Fast-changing bits every frame
    this.abilityButtons.forEach((b, i) => {
      const cd = ch.cooldowns[i];
      const locked = i === 3 && state.tick < C.ULTIMATE_UNLOCK;
      const cdEl = b.querySelector('.cd') as HTMLElement;
      if (locked) {
        cdEl.style.display = 'flex';
        cdEl.textContent = fmtTime(C.ULTIMATE_UNLOCK - state.tick);
        cdEl.style.fontSize = '12px';
      } else if (cd > 0) {
        cdEl.style.display = 'flex';
        cdEl.style.fontSize = '18px';
        cdEl.textContent = String(Math.ceil(cd / C.TICK_RATE));
      } else cdEl.style.display = 'none';
      b.classList.toggle('active', this.activeSlot === i);
      b.classList.toggle('ready', !locked && cd <= 0);
    });
    const pulseIn = nextPulseTick(state.tick) - state.tick;
    (this.els.pulseBar as HTMLElement).style.width = `${100 - (pulseIn / C.PULSE_TICKS) * 100}%`;

    if (!force && now - this.lastText < 100) return;
    this.lastText = now;

    this.els.clock.textContent = fmtTime(state.tick);
    this.els.clockSub.textContent = state.tick < C.PREP_TICKS ? `Preparation · first wave in ${Math.ceil(pulseIn / 20)}s` : `Next wave in ${Math.ceil(pulseIn / 20)}s`;
    const nexus = [0, 1].map((t) => state.entities.find((e) => e.structureType === 'nexus' && e.team === t)!);
    const mine = nexus[p.team];
    const theirs = nexus[1 - p.team];
    this.els.nexA.textContent = `${Math.ceil(mine.hp)}`;
    this.els.nexB.textContent = `${Math.ceil(theirs.hp)}`;
    this.els.nexAbar.style.width = `${(100 * mine.hp) / mine.maxHp}%`;
    this.els.nexBbar.style.width = `${(100 * theirs.hp) / theirs.maxHp}%`;
    this.els.gatesA.textContent = `Gates lost: ${state.teams[p.team].gatesLost}/4`;
    this.els.gatesB.textContent = `Gates lost: ${state.teams[1 - p.team].gatesLost}/4`;

    this.els.gold.textContent = String(Math.floor(p.gold));
    this.els.income.textContent = `+${incomePerSecond(p).toFixed(1)}/s`;
    this.els.tierLine.innerHTML = `Tier <b>${p.tier}</b>`;
    const pop = popUsed(state, p.index);
    this.els.pop.innerHTML = `Army ${pop}/${C.POP_CAP}${pop >= C.POP_CAP ? ' <span style="color:#ff9a8a">CAP — waves skipped</span>' : ''}`;
    this.els.passiveLine.innerHTML =
      p.faction === 'karrnath' ? `Soul charges: ${p.soulCharges}/3 · next in ${5 - p.soulDeaths} deaths` : 'Pack Momentum active on marching troops';
    const tierBtn = this.els.tierBtn as HTMLButtonElement;
    if (p.tier >= 3) {
      tierBtn.textContent = 'Tier III unlocked';
      tierBtn.disabled = true;
    } else {
      const t = tierUnlockTime(p);
      tierBtn.textContent = state.tick < t ? `Tier ${p.tier + 1} at ${fmtTime(t)}` : `Unlock Tier ${p.tier + 1} (${tierUnlockCost(p)}g)`;
      tierBtn.disabled = state.tick < t || p.gold < tierUnlockCost(p);
      tierBtn.classList.toggle('primary', !tierBtn.disabled);
    }

    // Hero
    this.els.lvl.textContent = `Lv ${ch.level}`;
    const hpPct = (100 * champ.hp) / champ.maxHp;
    this.els.hpFill.style.width = `${champ.alive ? hpPct : 0}%`;
    this.els.hpShield.style.width = `${Math.min(100, (100 * totalShield(champ)) / champ.maxHp)}%`;
    this.els.hpText.textContent = champ.alive ? `${Math.ceil(champ.hp)} / ${champ.maxHp}` : 'Fallen';
    if (!champ.alive) {
      this.els.respawn.style.display = 'flex';
      this.els.respawn.textContent = `Respawning in ${Math.ceil((ch.respawnAt - state.tick) / 20)}s`;
    } else this.els.respawn.style.display = 'none';

    // Build buttons
    for (const [id, b] of this.buildButtons) {
      const def = BUILDINGS[id];
      const err = buildError(state, p, id, -1, -1); // placement always "invalid" here; check the rest
      const locked = def.tier > p.tier || (def.kind === 'keystone' && state.tick < C.KEYSTONE_TIME);
      b.classList.toggle('locked', locked);
      b.classList.toggle('selected', this.activeBlueprint === id);
      b.disabled = !!err && err !== 'invalid placement';
    }
    this.els.buildHint.textContent = this.activeBlueprint ? 'click grid · right-click cancel' : '';
    const ksErr = keystoneError(state, p);
    const ksBtn = this.els.keystoneBtn as HTMLButtonElement;
    ksBtn.disabled = !!ksErr;
    ksBtn.style.display = p.buildings.some((b) => b.defId === KEYSTONES[p.faction].building) ? 'block' : 'none';
    ksBtn.textContent = ksErr === 'on cooldown' ? `★ ${KEYSTONES[p.faction].name} — ${Math.ceil((p.keystoneReadyAt - state.tick) / 20)}s` : `★ ${KEYSTONES[p.faction].name} (G)`;
    ksBtn.classList.toggle('active', this.keystoneTargeting);

    this.updateSelection(state);
    this.updatePopup(state);
  }

  private updateSelection(state: MatchState): void {
    const p = this.player;
    const b = p.buildings.find((x) => x.id === this.selectedBuilding);
    const sel = this.els.selection;
    if (!b) {
      sel.style.display = 'none';
      sel.dataset.key = '';
      return;
    }
    sel.style.display = 'flex';
    const def = BUILDINGS[b.defId];
    const upErr = upgradeError(p, b);
    const refund = b.completed ? Math.floor(b.invested * C.SELL_REFUND) : b.invested;
    const key = [b.id, b.level, b.lane, b.paused, b.completed, upErr, refund, Math.floor(state.tick / 20)].join('|');
    if (sel.dataset.key === key) return;
    sel.dataset.key = key;
    const unit = def.unit ? UNITS[def.unit] : null;
    const status = b.completed ? (b.paused ? 'Paused' : 'Active') : `Building… ${Math.ceil((b.doneTick - state.tick) / 20)}s`;
    sel.innerHTML = `<div><b>${def.name}</b> ${def.kind === 'production' ? `· Level ${b.level}/2` : ''} · <span class="muted">${status}</span></div>
      ${unit ? `<div class="muted">${unit.perPulse}× ${unit.name} per wave → <b>${b.lane === 0 ? 'North' : 'South'} lane</b></div>` : `<div class="muted">${def.description}</div>`}
      <div class="row"></div>`;
    const row = sel.querySelector('.row')!;
    if (def.kind === 'production') {
      const up = h('button', {}, `Upgrade (U) ${b.level < 2 ? upgradeCost(b.defId) + 'g' : ''}`) as HTMLButtonElement;
      up.disabled = !!upErr;
      up.title = upErr ?? '+12% HP and damage for troops from this building';
      up.onclick = () => this.cb.upgrade(b.id);
      const lane = h('button', {}, `Lane: ${b.lane === 0 ? 'North' : 'South'} (L)`);
      lane.onclick = () => this.cb.toggleLane(b.id);
      const pause = h('button', {}, b.paused ? 'Resume' : 'Pause');
      pause.onclick = () => this.cb.togglePause(b.id);
      row.append(up, lane, pause);
    }
    const sell = h('button', {}, `${b.completed ? 'Sell' : 'Cancel'} (X) +${refund}g`);
    sell.onclick = () => this.cb.sell(b.id);
    row.append(sell);
  }

  private updatePopup(state: MatchState): void {
    const p = this.player;
    const ch = state.entityById.get(p.championEntity)!.champ!;
    const popup = this.els.popup;
    let key = '';
    if (ch.talentPending >= 0) key = `talent${ch.talentPending}`;
    else if (state.teams[p.team].pendingBuffChoice >= 0) key = 'anchor';
    if (popup.dataset.key === key) return;
    popup.dataset.key = key;
    if (!key) {
      popup.style.display = 'none';
      return;
    }
    popup.style.display = 'flex';
    if (key.startsWith('talent')) {
      const tier = ch.talentPending;
      const opts = CHAMPIONS[p.champion].talents[tier];
      popup.innerHTML = `<h3>${tier === 0 ? '8' : '16'}-minute talent — choose one (permanent)</h3><div class="choices"></div>`;
      const row = popup.querySelector('.choices')!;
      opts.forEach((t, i) => {
        const b = h('button', {}, `<b>${t.name}</b><br><span class="muted">${t.description}</span>`);
        b.onclick = () => this.cb.talent(i);
        row.appendChild(b);
      });
    } else {
      popup.innerHTML = `<h3>Manifest Anchor captured — choose a 20s team blessing</h3><div class="choices"></div>`;
      const row = popup.querySelector('.choices')!;
      const a = h('button', {}, '<b>Fury</b><br><span class="muted">+10% attack speed for the whole team</span>');
      a.onclick = () => this.cb.anchorBuff('attack');
      const m = h('button', {}, '<b>Haste</b><br><span class="muted">+10% movement speed for the whole team</span>');
      m.onclick = () => this.cb.anchorBuff('move');
      row.append(a, m);
    }
  }

  dispose(): void {
    this.root.remove();
  }
}

function talentNote(champ: Player['champion'], slot: number, chosen: [number, number]): string {
  const tal = CHAMPIONS[champ].talents;
  const notes: string[] = [];
  chosen.forEach((c, tier) => {
    if (c < 0) return;
    const t = tal[tier][c];
    if (t.description.includes(CHAMPIONS[champ].abilities[slot].name.split(' ')[0]) || t.description.toLowerCase().includes(CHAMPIONS[champ].abilities[slot].name.split(' ').pop()!.toLowerCase())) {
      notes.push(`Talent: ${t.name} — ${t.description}`);
    }
  });
  return notes.length ? '\n' + notes.join('\n') : '';
}

function buildingTooltip(def: BuildingDef): string {
  let s = `<b>${def.name}</b> · ${def.cost} gold · ${def.kind === 'keystone' ? 'Keystone (17:00, Tier III)' : 'Tier ' + def.tier}\n${def.description}`;
  if (def.unit) {
    const u = UNITS[def.unit];
    s += `\n\n<b>${u.name}</b> — ${u.role}, ${u.armor} armor, ${u.damageType} damage\nHP ${u.hp} · ${u.damage} dmg / ${u.interval}s · range ${u.range} · speed ${u.speed}\n${u.description}`;
  }
  if (def.kind === 'keystone') {
    const ks = Object.values(KEYSTONES).find((k) => k.building === def.id)!;
    s += `\n\n<b>${ks.name}</b>: ${ks.description}`;
  }
  return s;
}
