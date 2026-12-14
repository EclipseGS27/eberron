// Faction army balance probe: one full tier-2 wave per side, randomised formations, many seeds.
// Usage: npm run army -- [seeds=20] [upgradeLevel=1]
import { BUILDINGS, UNITS } from '../src/content';
import { createMatch, step, type FactionId } from '../src/sim';
import { Rng } from '../src/sim/rng';
import { spawnUnit } from '../src/sim/state';

const COMPS: Record<FactionId, string[]> = {
  karrnath: ['ossuary_forge', 'ossuary_forge', 'rail_workshop', 'rail_workshop', 'obsidian_foundry', 'obsidian_foundry', 'relay_lab'],
  talenta: ['hunter_camp', 'hunter_camp', 'raptor_pen', 'raptor_pen', 'beast_enclosure', 'beast_enclosure', 'spirit_lodge'],
};

export function wave(f: [FactionId, FactionId], seed: number, level: number, comps = COMPS): number {
  const state = createMatch({ seed, players: [{ faction: f[0], champion: 'aaren', isBot: true }, { faction: f[1], champion: 'ruehnar', isBot: true }] });
  for (const e of state.entities) if (e.kind === 'champion') { e.alive = false; e.champ!.respawnAt = Infinity; }
  const rng = new Rng(seed * 97);
  ([0, 1] as const).forEach((owner) => {
    comps[f[owner]].forEach((b) => {
      const u = UNITS[BUILDINGS[b].unit!];
      for (let i = 0; i < u.perPulse; i++) {
        const dx = rng.next() * 4;
        const e = spawnUnit(state, u, owner, owner === 0 ? 44 - dx : 52 + dx, 14 + (rng.next() - 0.5) * 5, 0, { upgradeLevel: level });
        e.wp = 2;
        e.slot = (rng.next() - 0.5) * 4;
      }
    });
  });
  const alive = (t: number) => state.entities.filter((e) => e.alive && e.kind === 'unit' && e.team === t);
  while (alive(0).length && alive(1).length && state.tick < 2400) step(state);
  // Positive = west wins, magnitude = surviving HP fraction of the winner.
  const hp = (t: number) => alive(t).reduce((s, e) => s + e.hp, 0) / Math.max(1, state.entities.filter((e) => e.kind === 'unit' && e.team === t).reduce((s, e) => s + e.maxHp, 0));
  return hp(0) - hp(1);
}

export function probe(seeds: number, level: number, comps = COMPS) {
  let kWins = 0;
  let margin = 0;
  for (let s = 1; s <= seeds; s++) {
    const a = wave(['karrnath', 'talenta'], s, level, comps);
    const b = -wave(['talenta', 'karrnath'], s, level, comps);
    for (const r of [a, b]) {
      if (r > 0) kWins++;
      margin += r;
    }
  }
  return { karrnathWinPct: Math.round((100 * kWins) / (2 * seeds)), avgMargin: +(margin / (2 * seeds)).toFixed(3) };
}

const seeds = Number(process.argv[2] ?? 20);
const level = Number(process.argv[3] ?? 1);
console.log('T2 armies:', JSON.stringify(probe(seeds, level)));
const t1 = { karrnath: ['ossuary_forge', 'ossuary_forge', 'rail_workshop', 'rail_workshop'], talenta: ['hunter_camp', 'hunter_camp', 'raptor_pen', 'raptor_pen'] };
console.log('T1 armies:', JSON.stringify(probe(seeds, 0, t1)));
const t3 = {
  karrnath: [...COMPS.karrnath.slice(2), 'siege_laboratory', 'prototype_vault'],
  talenta: [...COMPS.talenta.slice(2), 'thunder_roost', 'great_beast_reserve'],
};
console.log('T3 armies:', JSON.stringify(probe(seeds, 2, t3)));
