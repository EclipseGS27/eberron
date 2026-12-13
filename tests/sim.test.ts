import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateContent } from '../src/content';
import { UNITS } from '../src/content/units';
import {
  Bot,
  createMatch,
  popUsed,
  queueCommand,
  runBotMatch,
  stateHash,
  step,
  type MatchState,
} from '../src/sim';
import * as C from '../src/sim/constants';
import { dealDamage } from '../src/sim/combat';
import { isPulseTick } from '../src/sim/economy';
import { spawnUnit } from '../src/sim/state';

function newMatch(seed = 1): MatchState {
  return createMatch({
    seed,
    players: [
      { faction: 'karrnath', champion: 'aaren', isBot: true, botDifficulty: 'normal' },
      { faction: 'talenta', champion: 'ruehnar', isBot: true, botDifficulty: 'normal' },
    ],
  });
}

describe('content', () => {
  it('validates', () => {
    expect(validateContent()).toEqual([]);
  });
});

describe('simulation', () => {
  it('is deterministic for the same seed', () => {
    const a = runBotMatch(42, ['karrnath', 'talenta'], ['aaren', 'ruehnar'], 'normal', C.sec(360));
    const b = runBotMatch(42, ['karrnath', 'talenta'], ['aaren', 'ruehnar'], 'normal', C.sec(360));
    expect(stateHash(a)).toBe(stateHash(b));
    const c = runBotMatch(43, ['karrnath', 'talenta'], ['aaren', 'ruehnar'], 'normal', C.sec(360));
    expect(stateHash(c)).not.toBe(stateHash(a));
  });

  it('keeps gold non-negative, respects the pop cap and only spawns troops on pulses', () => {
    const s = newMatch(7);
    const bots = [new Bot(0, 7, 'hard'), new Bot(1, 7, 'hard')];
    const seen = new Set(s.entities.map((e) => e.id));
    while (s.tick < C.sec(15 * 60) && !s.result) {
      for (const b of bots) for (const cmd of b.think(s)) queueCommand(s, cmd);
      const tick = s.tick;
      step(s);
      for (const p of s.players) expect(p.gold).toBeGreaterThanOrEqual(0);
      for (const e of s.entities) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        if (e.kind === 'unit' && !e.summoned) expect(isPulseTick(tick), `spawn of ${e.defId} at ${tick}`).toBe(true);
      }
      expect(popUsed(s, 0)).toBeLessThanOrEqual(C.POP_CAP);
      expect(popUsed(s, 1)).toBeLessThanOrEqual(C.POP_CAP);
    }
  });

  it('rejects unaffordable builds', () => {
    const s = newMatch();
    s.players[0].gold = 10;
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 0, cellY: 0, lane: 0 });
    step(s);
    expect(s.players[0].buildings.length).toBe(0);
    expect(s.rejected.length).toBe(1);
  });

  it('applies the damage-type × armor table', () => {
    const s = newMatch();
    const heavy = spawnUnit(s, UNITS.undying_legionary, 1, 48, 14, 0);
    const before = heavy.hp;
    dealDamage(s, null, heavy, 100, 'kinetic');
    expect(before - heavy.hp).toBe(Math.round(100 * C.DAMAGE_MULT.kinetic.heavy));
  });

  it('plays a full bot match to a result', () => {
    const s = runBotMatch(3, ['talenta', 'karrnath'], ['ruehnar', 'aaren'], 'normal');
    expect(s.result).not.toBeNull();
    expect(s.tick).toBeLessThanOrEqual(C.MATCH_CAP_TICKS + 1);
  });
});

describe('architecture', () => {
  it('keeps the simulation free of renderer and DOM imports', () => {
    const dir = join(__dirname, '../src/sim');
    for (const f of readdirSync(dir)) {
      const src = readFileSync(join(dir, f), 'utf8');
      expect(src, f).not.toMatch(/@babylonjs|from ['"]\.\.\/client|\bdocument\.|\bwindow\./);
    }
  });
});
