// Probe: how often lane troops with no target walk back toward their own base (the "random retreat" report).
import { Bot } from '../src/sim/bot';
import { createMatch } from '../src/sim/state';
import { queueCommand, step } from '../src/sim/sim';
import { inBase } from '../src/sim/map';
import * as C from '../src/sim/constants';

const seeds = Number(process.argv[2] ?? 3);
let marchTicks = 0;
let backTicks = 0;
const episodes: string[] = [];
for (let seed = 1; seed <= seeds; seed++) {
  const s = createMatch({ seed, players: [
    { faction: 'karrnath', champion: 'aaren', isBot: true, botDifficulty: 'normal' },
    { faction: 'talenta', champion: 'ruehnar', isBot: true, botDifficulty: 'normal' }] });
  const bots = [new Bot(0, seed, 'normal'), new Bot(1, seed, 'normal')];
  const streak = new Map<number, number>();
  while (!s.result && s.tick < C.sec(12 * 60)) {
    for (const b of bots) for (const c of b.think(s)) queueCommand(s, c);
    step(s);
    for (const e of s.entities) {
      if (!e.alive || e.kind !== 'unit' || e.escort !== undefined || e.speed <= 0 || e.summoned) continue;
      if (inBase(e.team, e.x)) continue;
      const dir = e.team === 0 ? 1 : -1;
      const dx = (e.x - e.px) * dir;
      const moved = Math.hypot(e.x - e.px, e.y - e.py) > 0.02;
      if (!moved || !e.moving) { streak.delete(e.id); continue; }
      const hasTarget = e.targetId >= 0;
      if (!hasTarget) marchTicks++;
      if (dx < -0.03) {
        const n = (streak.get(e.id) ?? 0) + 1;
        streak.set(e.id, n);
        if (!hasTarget) backTicks++;
        if (n === C.sec(Number(process.argv[3] ?? 1.5))) {
          const t = s.entityById.get(e.targetId);
          episodes.push(`seed ${seed} t=${(s.tick / 20).toFixed(1)} ${e.defId} team ${e.team} lane ${e.lane} x=${e.x.toFixed(1)} y=${e.y.toFixed(1)} wp=${e.wp} target=${t ? `${t.kind}:${t.defId} at ${t.x.toFixed(1)},${t.y.toFixed(1)}` : 'none'}`);
        }
      } else streak.delete(e.id);
    }
  }
}
console.log(`marching ticks ${marchTicks}, backward with no target ${backTicks} (${((100 * backTicks) / Math.max(1, marchTicks)).toFixed(2)}%)`);
console.log(`episodes of 1.5s+ walking backward: ${episodes.length}`);
const kinds = new Map<string, number>();
for (const ep of episodes) { const k = ep.replace(/.*target=/, '').split(' at')[0].split(':')[0]; kinds.set(k, (kinds.get(k) ?? 0) + 1); }
console.log(kinds);
console.log(episodes.slice(0, 25).join('\n'));
