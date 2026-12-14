// Army matchup sandbox: N pulses of building A's output vs N pulses of building B's output, mid-lane.
// Usage: npm run duel -- [pulses=4]
import { BUILDINGS, UNITS } from '../src/content';
import { createMatch, step, type MatchState } from '../src/sim';
import { spawnUnit } from '../src/sim/state';

function duel(aBuilding: string, bBuilding: string, pulses: number, seed = 7): { winner: string; survivorsHpPct: number; seconds: number } {
  const state: MatchState = createMatch({
    seed,
    players: [
      { faction: BUILDINGS[aBuilding].faction, champion: 'aaren', isBot: true },
      { faction: BUILDINGS[bBuilding].faction, champion: 'ruehnar', isBot: true },
    ],
  });
  // Park champions out of the way and keep them dead-still.
  for (const e of state.entities) if (e.kind === 'champion') { e.alive = false; e.champ!.respawnAt = Infinity; }
  const make = (b: string, owner: number) => {
    const u = UNITS[BUILDINGS[b].unit!];
    for (let i = 0; i < u.perPulse * pulses; i++) {
      const x = owner === 0 ? 44 - (i % 3) : 52 + (i % 3);
      const e = spawnUnit(state, u, owner, x, 14 + ((i * 1.3) % 5) - 2.5, 0);
      e.slot = ((i * 1.7) % 4) - 2;
      e.wp = 2;
      e.marchStartTick = -9999;
    }
  };
  make(aBuilding, 0);
  make(bBuilding, 1);
  const start = state.tick;
  const alive = (t: number) => state.entities.filter((e) => e.alive && e.kind === 'unit' && e.team === t);
  while (alive(0).length && alive(1).length && state.tick - start < 20 * 120) step(state);
  const a = alive(0);
  const b = alive(1);
  const surv = a.length ? a : b;
  const pct = surv.reduce((s, e) => s + e.hp, 0) / surv.reduce((s, e) => s + e.maxHp, 0) || 0;
  return { winner: a.length && !b.length ? aBuilding : b.length && !a.length ? bBuilding : 'timeout', survivorsHpPct: Math.round(pct * 100), seconds: Math.round((state.tick - start) / 20) };
}

const pulses = Number(process.argv[2] ?? 4);
const k = Object.values(BUILDINGS).filter((b) => b.faction === 'karrnath' && b.kind === 'production');
const t = Object.values(BUILDINGS).filter((b) => b.faction === 'talenta' && b.kind === 'production');
console.log(`Matchups (${pulses} pulses each). Cell = winner (survivor HP%), cost-normalised value in brackets is (talenta cost / karrnath cost).`);
for (const kb of k) {
  const row = t.map((tb) => {
    const r = duel(kb.id, tb.id, pulses);
    const tag = r.winner === kb.id ? 'K' : r.winner === tb.id ? 'T' : '=';
    return `${tb.id.padEnd(19)} ${tag}${String(r.survivorsHpPct).padStart(3)}%`;
  });
  console.log(kb.id.padEnd(18), '|', row.join(' | '));
}
