// Run a complete bot-vs-bot match without any renderer.
import { Bot } from './bot';
import { step, queueCommand } from './sim';
import { createMatch } from './state';
import type { BotDifficulty, ChampionId, FactionId, MatchState } from './types';

export function runBotMatch(
  seed: number,
  factions: [FactionId, FactionId],
  champs: [ChampionId, ChampionId],
  difficulty: BotDifficulty | [BotDifficulty, BotDifficulty] = 'normal',
  maxTicks = Infinity,
  manifestZones = false,
): MatchState {
  const diff: [BotDifficulty, BotDifficulty] = Array.isArray(difficulty) ? difficulty : [difficulty, difficulty];
  const state = createMatch({
    seed,
    manifestZones,
    players: [
      { faction: factions[0], champion: champs[0], isBot: true, botDifficulty: diff[0] },
      { faction: factions[1], champion: champs[1], isBot: true, botDifficulty: diff[1] },
    ],
  });
  const bots = [new Bot(0, seed, diff[0]), new Bot(1, seed, diff[1])];
  while (!state.result && state.tick < maxTicks) {
    for (const b of bots) for (const c of b.think(state)) queueCommand(state, c);
    step(state);
  }
  return state;
}
