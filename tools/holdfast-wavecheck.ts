// Holdfast wave calibration: for each wave, the smallest fighter value (built by the bot's planner, gold only)
// that holds the wave without a leak in most seeds, per faction. Compare with waveValue(n) to tune the waves.
//   npx vite-node tools/holdfast-wavecheck.ts -- [fromWave=1] [toWave=21] [seeds=4] [commander=none|aaren|ruehnar]
// With a commander, the fighters get its passive and the bot uses its active ability (the waves are tuned without).
import { HoldfastBot, createHoldfast, stepHoldfast } from '../src/sim/holdfast';
import { HF } from '../src/sim/holdfast';
import { queueCommand } from '../src/sim/sim';
import type { FactionId } from '../src/sim/types';
import type { HfCommanderId } from '../src/content/holdfast/commanders';

const args = process.argv.slice(2).filter((a) => a !== '--');
const from = Number(args[0] ?? 1);
const to = Number(args[1] ?? HF.WAVE_COUNT);
const seeds = Number(args[2] ?? 4);
const commander = (args[3] ?? 'none') as HfCommanderId;

/** Leaks when `faction` (player 0) has `value` gold of fighters against wave `wave`. */
function leaksAt(faction: FactionId, wave: number, value: number, seed: number): number {
  const s = createHoldfast({ seed, players: [{ faction, isBot: true, commander }, { faction, isBot: true, commander: 'none' as HfCommanderId }] });
  const hf = s.hf!;
  hf.wave = wave;
  s.players[0].gold = value;
  s.players[1].gold = 0;
  const dummy = s.entityById.get(hf.players[1].bastionId)!; // the empty lane must not end the match
  dummy.hp = dummy.maxHp = 1e9;
  const bot = new HoldfastBot(0, seed, 'hard');
  bot.armyOnly = true;
  s.tick = hf.phaseStart + 20;
  for (const c of bot.think(s)) queueCommand(s, c);
  stepHoldfast(s);
  hf.phaseEnd = s.tick; // start the battle now
  const startWave = hf.wave;
  while (hf.wave === startWave && !s.result && s.tick < 200000) {
    for (const c of bot.think(s)) queueCommand(s, c); // commander abilities during the battle
    stepHoldfast(s);
  }
  return hf.players[0].waveStats.at(-1)?.leaked ?? 99;
}

function minValue(faction: FactionId, wave: number): number {
  let lo = 20;
  let hi = 20000;
  const holds = (v: number) => {
    let ok = 0;
    for (let k = 0; k < seeds; k++) if (leaksAt(faction, wave, v, 77 + k) === 0) ok++;
    return ok >= Math.ceil(seeds * 0.75);
  };
  while (hi - lo > 20) {
    const mid = Math.round((lo + hi) / 2);
    if (holds(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

{
  console.log('wave | target | karrnath | talenta | suggested tuning ×');
  const tuning: number[] = [];
  for (let w = from; w <= to; w++) {
    const k = minValue('karrnath', w);
    const t = minValue('talenta', w);
    const target = HF.waveValue(w);
    const need = (k + t) / 2;
    const mult = +(target / need).toFixed(2);
    tuning.push(mult);
    console.log(`${String(w).padStart(4)} | ${String(target).padStart(6)} | ${String(k).padStart(8)} | ${String(t).padStart(7)} | ${mult}`);
  }
  console.log('tuning:', JSON.stringify(tuning));
}
