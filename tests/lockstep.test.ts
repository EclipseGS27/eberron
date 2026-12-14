// Online play: two lockstep machines joined by a laggy fake connection must simulate exactly the same match.
import { describe, expect, it } from 'vitest';
import { Bot, createMatch, queueCommand, stateHash, step, type Command, type MatchConfig, type MatchState } from '../src/sim';
import { Lockstep } from '../src/client/net/lockstep';
import { restore, snapshot } from '../src/client/net/session';

const config: MatchConfig = {
  seed: 4242,
  players: [
    { faction: 'karrnath', champion: 'aaren', isBot: false },
    { faction: 'talenta', champion: 'ruehnar', isBot: false },
  ],
};

interface Machine {
  state: MatchState;
  ls: Lockstep;
  bots: Bot[];
  inbox: Array<{ at: number; t: number; c: Command[] }>;
  hashes: Map<number, string>;
}

/** Two machines over a fake laggy connection; each local player is played by `players(me)` (bots that only issue). */
function playOnline(cfg: MatchConfig, players: (me: number) => Bot[], END: number) {
  {
    const machines: Machine[] = [];
    let clock = 0;
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (const me of [0, 1]) {
      const m: Machine = {
        state: createMatch(cfg),
        ls: null as unknown as Lockstep,
        bots: players(me),
        inbox: [],
        hashes: new Map(),
      };
      m.ls = new Lockstep(me, 3, (t, c) => machines[1 - me].inbox.push({ at: clock + 20 + rand() * 180, t, c: JSON.parse(JSON.stringify(c)) }));
      machines.push(m);
    }
    let stalls = 0;
    for (clock = 0; machines.some((m) => m.state.tick < END); clock += 10) {
      for (const m of machines) {
        m.inbox = m.inbox.filter((x) => (x.at <= clock ? (m.ls.receive(x.t, x.c), false) : true));
        if (rand() < 0.4 || m.state.tick >= END) continue; // uneven frame pacing
        const t = m.state.tick;
        // Each machine's local player acts only through the scheduler.
        for (const bot of m.bots) for (const c of bot.think(m.state)) m.ls.issue(c);
        m.ls.prepare(t);
        if (!m.ls.ready(t)) {
          stalls++;
          continue;
        }
        for (const c of m.ls.commands(t)) queueCommand(m.state, c);
        step(m.state);
        if (m.state.tick % 40 === 0) m.hashes.set(m.state.tick, stateHash(m.state));
      }
    }
    return { machines, stalls };
  }
}

describe('lockstep', () => {
  it('keeps two machines identical under random latency and uneven frame rates', () => {
    const END = 20 * 60 * 4; // four minutes of play
    const { machines: [a, b], stalls } = playOnline(config, (me) => [new Bot(me, 99 + me, 'normal')], END);
    expect(a.state.tick).toBe(END);
    expect(b.state.tick).toBe(END);
    expect(a.state.commandLog.length).toBeGreaterThan(20);
    expect(a.state.commandLog).toEqual(b.state.commandLog);
    for (const [t, h] of a.hashes) expect(b.hashes.get(t), `tick ${t}`).toBe(h);
    expect(stalls).toBeGreaterThan(0); // the latency really was felt
  });

  it('stays identical in Commander mode, where each machine also runs its own commander pilot', () => {
    const END = 20 * 60 * 4;
    // As in the client: the person builds (here a base-only bot), the computer pilots the summoned champion.
    const { machines: [a, b] } = playOnline({ ...config, mode: 'commander' }, (me) => [
      new Bot(me, 99 + me, 'normal', { economy: true, champion: false, talents: true }),
      new Bot(me, 199 + me, 'hard', { economy: false, champion: true, talents: false }),
    ], END);
    expect(a.state.tick).toBe(END);
    expect(a.state.commandLog.some(({ cmd }) => cmd.type === 'summon_commander')).toBe(true);
    expect(a.state.commandLog.some(({ cmd }) => cmd.type === 'move' || cmd.type === 'attack')).toBe(true); // the pilot steered it
    expect(a.state.commandLog).toEqual(b.state.commandLog);
    expect(stateHash(b.state)).toBe(stateHash(a.state));
  });

  it('restores a snapshot that then continues identically', () => {
    const a = createMatch({ ...config, players: config.players.map((p) => ({ ...p, isBot: true })) });
    const bots = [new Bot(0, 1, 'hard'), new Bot(1, 2, 'hard')];
    const run = (s: MatchState, n: number, bs: Bot[]) => {
      for (let i = 0; i < n; i++) {
        for (const bot of bs) for (const c of bot.think(s)) queueCommand(s, c);
        step(s);
      }
    };
    run(a, 20 * 200, bots);
    const b = createMatch(config);
    restore(b, snapshot(a));
    expect(stateHash(b)).toBe(stateHash(a));
    expect(b.entityById.size).toBe(a.entityById.size);
    // Same commands from here on: the copies must stay in step (no bots, whose private state is not in the snapshot).
    run(a, 20 * 60, []);
    run(b, 20 * 60, []);
    expect(stateHash(b)).toBe(stateHash(a));
  });
});
