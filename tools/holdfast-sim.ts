// Holdfast bot-vs-bot matches with a per-match summary and per-wave detail for the first match.
//   npx vite-node tools/holdfast-sim.ts -- [matches=10] [difficulty=normal|easy|hard|easy-hard]
import { runHoldfastMatch } from '../src/sim/holdfast';
import type { BotDifficulty, FactionId } from '../src/sim/types';

const args = process.argv.slice(2).filter((a) => a !== '--');
const n = Number(args[0] ?? 10);
const d = (args[1] ?? 'normal').split('-') as BotDifficulty[];
const diff: [BotDifficulty, BotDifficulty] = [d[0], d[1] ?? d[0]];
const wins = [0, 0, 0];
let totalWaves = 0;
let totalMinutes = 0;
for (let i = 0; i < n; i++) {
  const factions: [FactionId, FactionId] = i % 2 ? ['talenta', 'karrnath'] : ['karrnath', 'talenta'];
  const s = runHoldfastMatch(1000 + i, factions, diff, 20 * 60 * 40);
  const hf = s.hf!;
  const w = s.result?.winner ?? -1;
  wins[w === -1 ? 2 : w]++;
  totalWaves += hf.wave;
  const minutes = s.tick / 20 / 60;
  totalMinutes += minutes;
  const leaks = hf.players.map((p) => p.waveStats.reduce((a, x) => a + x.leaked, 0));
  console.log(
    `#${i} ${factions.join(' v ')} → ${w === -1 ? 'draw' : `P${w} (${factions[w]})`} ${s.result?.reason ?? 'timeout'} ` +
      `wave ${hf.wave}, ${minutes.toFixed(1)} min, leaks ${leaks.join('/')}, income ${hf.players.map((p) => p.income).join('/')}, ` +
      `miners ${hf.players.map((p) => p.miners).join('/')}`,
  );
  if (i === 0) {
    console.log('  wave | value P0/P1 | income | miners | leaked | bastion HP');
    for (let k = 0; k < hf.players[0].waveStats.length; k++) {
      const a = hf.players[0].waveStats[k];
      const b = hf.players[1].waveStats[k];
      if (!a || !b) break;
      console.log(`  ${String(a.wave).padStart(4)} | ${a.value}/${b.value} | ${a.income}/${b.income} | ${a.miners}/${b.miners} | ${a.leaked}/${b.leaked} | ${a.bastionHp}/${b.bastionHp}`);
    }
  }
}
console.log(`P0 ${wins[0]}  P1 ${wins[1]}  draws ${wins[2]}  · avg last wave ${(totalWaves / n).toFixed(1)} · avg ${(totalMinutes / n).toFixed(1)} min`);
