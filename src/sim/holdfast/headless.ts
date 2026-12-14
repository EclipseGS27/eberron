// Run a complete Holdfast bot-vs-bot match without any renderer.
import { queueCommand } from '../sim';
import type { BotDifficulty, FactionId, MatchState } from '../types';
import { HoldfastBot } from './bot';
import type { HfCommanderId } from '../../content/holdfast/commanders';
import { createHoldfast, stepHoldfast } from './match';

export function runHoldfastMatch(
  seed: number,
  factions: [FactionId, FactionId],
  difficulty: BotDifficulty | [BotDifficulty, BotDifficulty] = 'normal',
  maxTicks = Infinity,
  commanders?: [HfCommanderId, HfCommanderId],
): MatchState {
  const diff: [BotDifficulty, BotDifficulty] = Array.isArray(difficulty) ? difficulty : [difficulty, difficulty];
  const state = createHoldfast({
    seed,
    players: [
      { faction: factions[0], isBot: true, botDifficulty: diff[0], commander: commanders?.[0] },
      { faction: factions[1], isBot: true, botDifficulty: diff[1], commander: commanders?.[1] },
    ],
  });
  const bots = [new HoldfastBot(0, seed, diff[0]), new HoldfastBot(1, seed, diff[1])];
  while (!state.result && state.tick < maxTicks) {
    for (const b of bots) for (const c of b.think(state)) queueCommand(state, c);
    stepHoldfast(state);
  }
  return state;
}
