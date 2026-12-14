// Manifest Anchors and the time-cap tiebreak.
import * as C from './constants';
import { ANCHOR_POS } from './map';
import type { AnchorChoice, Entity, MatchState, Team } from './types';
import * as D from './dmath';

export function updateAnchors(state: MatchState): void {
  if (state.tick >= state.nextAnchorTick) {
    const pos = ANCHOR_POS[state.anchorSide % ANCHOR_POS.length];
    state.anchorSide++;
    state.nextAnchorTick += C.ANCHOR_INTERVAL;
    state.anchors = [
      {
        id: state.nextId++, x: pos.x, y: pos.y, radius: 3, spawnTick: state.tick, despawnTick: state.tick + C.ANCHOR_LIFETIME,
        channelTeam: -1, channelChampion: -1, channelStart: -1, active: true,
      },
    ];
    state.events.push({ t: 'anchor_spawn', x: pos.x, y: pos.y });
  }

  for (const a of state.anchors) {
    if (!a.active) continue;
    if (state.tick >= a.despawnTick) {
      a.active = false;
      state.events.push({ t: 'anchor_expired' });
      continue;
    }
    const present: [Entity[], Entity[]] = [[], []];
    for (const p of state.players) {
      const e = state.entityById.get(p.championEntity);
      if (e && e.alive && D.hypot(e.x - a.x, e.y - a.y) <= a.radius) present[e.team].push(e);
    }
    const teams = ([0, 1] as Team[]).filter((t) => present[t].length > 0);
    if (teams.length !== 1) {
      a.channelTeam = -1;
      a.channelStart = -1;
      a.channelChampion = -1;
      continue;
    }
    const team = teams[0];
    if (a.channelTeam !== team) {
      a.channelTeam = team;
      a.channelStart = state.tick;
      a.channelChampion = present[team][0].id;
    } else if (state.tick - a.channelStart >= C.ANCHOR_CHANNEL) {
      a.active = false;
      const ts = state.teams[team];
      ts.anchorsCaptured++;
      ts.pendingBuffChoice = state.tick + C.ANCHOR_CHOICE_TIMEOUT;
      for (const p of state.players) {
        if (p.team !== team) continue;
        p.gold += C.ANCHOR_GOLD;
        p.stats.goldEarned += C.ANCHOR_GOLD;
        p.stats.anchorsCaptured++;
      }
      state.events.push({ t: 'anchor_captured', team });
    }
  }
  state.anchors = state.anchors.filter((a) => a.active);

  for (const team of [0, 1] as Team[]) {
    const ts = state.teams[team];
    if (ts.pendingBuffChoice >= 0 && state.tick >= ts.pendingBuffChoice) chooseAnchorBuff(state, team, 'attack');
  }
}

export function chooseAnchorBuff(state: MatchState, team: Team, choice: AnchorChoice): string | null {
  const ts = state.teams[team];
  if (ts.pendingBuffChoice < 0) return 'no anchor reward pending';
  ts.pendingBuffChoice = -1;
  if (choice === 'reinforce') {
    ts.reinforceNext = true;
  } else {
    ts.buffKind = 'attack';
    ts.buffUntil = state.tick + C.ANCHOR_BUFF_TICKS;
  }
  return null;
}

export function checkTimeCap(state: MatchState): void {
  if (state.result || state.tick < C.MATCH_CAP_TICKS) return;
  const nexus = [0, 1].map((t) => state.entities.find((e) => e.structureType === 'nexus' && e.team === t)!);
  const pct = nexus.map((n) => (n.alive ? n.hp / n.maxHp : 0));
  let winner: Team | -1 = -1;
  let reason = 'draw';
  if (Math.abs(pct[0] - pct[1]) > 1e-9) {
    winner = pct[0] > pct[1] ? 0 : 1;
    reason = 'time_nexus_hp';
  } else if (state.teams[0].gatesLost !== state.teams[1].gatesLost) {
    winner = state.teams[0].gatesLost < state.teams[1].gatesLost ? 0 : 1;
    reason = 'time_gates';
  } else if (state.teams[0].anchorsCaptured !== state.teams[1].anchorsCaptured) {
    winner = state.teams[0].anchorsCaptured > state.teams[1].anchorsCaptured ? 0 : 1;
    reason = 'time_anchors';
  }
  state.result = { winner, reason, tick: state.tick };
  state.events.push({ t: 'match_end', winner, reason });
}
