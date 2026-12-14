// Headless bot-vs-bot balance runner.
// Usage: npm run simulate -- [matches=8] [difficulty=normal] [zones]
import { BUILDINGS } from '../src/content';
import { TICK_RATE, type BotDifficulty, type ChampionId, type FactionId } from '../src/sim';
import { runBotMatch } from '../src/sim/headless';

const fmt = (ticks: number) => {
  const s = Math.floor(ticks / TICK_RATE);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

{
  const n = Number(process.argv[2] ?? 8);
  const difficulty = (process.argv[3] ?? 'normal') as BotDifficulty;
  const zones = process.argv[4] === 'zones';
  const wins = { karrnath: 0, talenta: 0, draw: 0 };
  let totalLen = 0;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const swap = i % 2 === 1;
    const factions: [FactionId, FactionId] = swap ? ['talenta', 'karrnath'] : ['karrnath', 'talenta'];
    const champs: [ChampionId, ChampionId] = i % 4 < 2 ? ['aaren', 'ruehnar'] : ['ruehnar', 'aaren'];
    const s = runBotMatch(1000 + i, factions, champs, difficulty, Infinity, zones);
    const r = s.result!;
    totalLen += r.tick;
    const winner = r.winner === -1 ? 'draw' : factions[r.winner];
    wins[winner]++;
    const p = s.players;
    const heroShare = p.map((pl) => {
      const tot = pl.stats.troopDamage + pl.stats.championDamage;
      return tot ? Math.round((100 * pl.stats.championDamage) / tot) : 0;
    });
    console.log(
      `#${i} ${factions[0]}(${champs[0]}) vs ${factions[1]}(${champs[1]}) → ${winner} [${r.reason}] at ${fmt(r.tick)} | ` +
        `gates lost ${s.teams[0].gatesLost}/${s.teams[1].gatesLost} | hero dmg share ${heroShare.join('%/')}% | ` +
        `spawned ${p[0].stats.unitsSpawned}/${p[1].stats.unitsSpawned} | tier ${p[0].tier}/${p[1].tier} | ` +
        `anchors ${s.teams[0].anchorsCaptured}/${s.teams[1].anchorsCaptured} | ` +
        `builds ${p.map((pl) => pl.buildings.map((b) => BUILDINGS[b.defId].hotkey + (b.level ? '+' + b.level : '')).join(',')).join(' / ')}`,
    );
  }
  console.log(`\nKarrnath ${wins.karrnath} · Talenta ${wins.talenta} · draws ${wins.draw} · avg length ${fmt(totalLen / n)} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
