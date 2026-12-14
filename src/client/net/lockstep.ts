// Lockstep turn scheduler for a two-player online match.
//
// Both machines run the same deterministic simulation. Instead of sending game state, each side sends only its own
// commands, stamped with the tick they take effect on: commands issued while tick t is current are scheduled for
// tick t + delay and sent straight away. A tick is simulated once both players' commands for it are known (an empty
// list counts), so both machines apply the same commands on the same tick. The delay hides network latency: at
// 20 ticks a second, a delay of 3 gives each message 150 ms to arrive before anyone has to wait for it.
//
// No DOM or networking here (see session.ts), so the scheduler can be unit-tested with a fake connection.
import type { Command } from '../../sim/types';

/** Ticks of command history kept after they are simulated, so a resynced machine can replay from the snapshot. */
const KEEP = 400;

export class Lockstep {
  /** Per player: tick → that player's commands for the tick. */
  private turns: Array<Map<number, Command[]>> = [new Map(), new Map()];
  private outgoing: Command[] = [];
  /** Last tick whose local turn has been sealed and sent. */
  private sealed: number;
  /** Highest tick the remote player has sent a turn for. */
  remoteLatest: number;

  constructor(
    readonly me: number,
    readonly delay: number,
    private send: (tick: number, cmds: Command[]) => void,
  ) {
    for (let t = 0; t < delay; t++) for (const m of this.turns) m.set(t, []);
    this.sealed = delay - 1;
    this.remoteLatest = delay - 1;
  }

  get remote(): number {
    return 1 - this.me;
  }

  /** Queue a local command for the next sealed turn. */
  issue(cmd: Command): void {
    this.outgoing.push({ ...cmd, player: this.me });
  }

  /** Seal and send the local turns up to tick + delay. Call before trying to simulate `tick`. */
  prepare(tick: number): void {
    while (this.sealed < tick + this.delay) {
      this.sealed++;
      const cmds = this.outgoing;
      this.outgoing = [];
      this.turns[this.me].set(this.sealed, cmds);
      this.send(this.sealed, cmds);
    }
  }

  /** A turn from the other player. Commands claiming to be from anyone else are re-stamped as theirs. */
  receive(tick: number, cmds: Command[]): void {
    this.turns[this.remote].set(tick, cmds.map((c) => ({ ...c, player: this.remote })));
    if (tick > this.remoteLatest) this.remoteLatest = tick;
  }

  ready(tick: number): boolean {
    return this.turns[0].has(tick) && this.turns[1].has(tick);
  }

  /** Both players' commands for `tick`, player 0 first, so every machine queues them in the same order. */
  commands(tick: number): Command[] {
    const out = [...this.turns[0].get(tick)!, ...this.turns[1].get(tick)!];
    const old = tick - KEEP;
    for (const m of this.turns) m.delete(old);
    return out;
  }
}
