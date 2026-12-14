// A running online match: the lockstep scheduler plus desync checks, resync, chat and disconnects.
import { stateHash } from '../../sim/sim';
import type { Command, MatchState } from '../../sim/types';
import type { Link } from './link';
import { Lockstep } from './lockstep';
import type { NetMsg } from './protocol';

/** Input delay in ticks (50 ms each). 4 = 200 ms: room for an ordinary internet round trip plus jitter, so neither side stalls
 * (playtest: 150 ms made matches between distant players stutter). */
export const INPUT_DELAY = 4;
/** Compare state digests every this many ticks. */
const HASH_EVERY = 40;

export interface SessionEvents {
  chat(from: number, text: string): void;
  /** The other player left or the connection dropped. */
  gone(reason: string): void;
  /** The match drifted apart and was resynced from the host. */
  resynced(): void;
}

export class NetSession {
  readonly lockstep: Lockstep;
  private myHashes = new Map<number, string>();
  private theirHashes = new Map<number, string>();
  private epoch = 0;
  private ended = false;
  /** Set when the host's state arrives; Game applies it before its next tick. */
  pendingSync: string | null = null;

  constructor(
    readonly link: Link,
    readonly me: number,
    readonly names: [string, string],
    private state: MatchState,
    private events: SessionEvents,
  ) {
    this.lockstep = new Lockstep(me, INPUT_DELAY, (t, c) => link.send({ k: 'turn', t, c }));
    link.onMessage = (m) => this.receive(m);
    link.onClose = (reason) => this.end(reason === 'leave' ? 'left the match' : reason === 'timeout' ? 'lost connection' : 'disconnected');
  }

  get remote(): number {
    return 1 - this.me;
  }

  get active(): boolean {
    return !this.ended;
  }

  issue(cmd: Command): void {
    this.lockstep.issue(cmd);
  }

  /** After simulating a tick: share a digest every HASH_EVERY ticks. */
  afterStep(): void {
    const t = this.state.tick;
    if (t % HASH_EVERY !== 0) return;
    const h = stateHash(this.state);
    this.myHashes.set(t, h);
    this.link.send({ k: 'hash', t, h, e: this.epoch });
    this.check(t);
  }

  chat(text: string): void {
    this.link.send({ k: 'chat', text: text.slice(0, 200) });
  }

  /** Leave on purpose: tell the other side, then close. */
  leave(): void {
    if (this.ended) return;
    this.link.send({ k: 'leave' });
    this.ended = true;
    setTimeout(() => this.link.close('closed'), 200);
  }

  private end(reason: string): void {
    if (this.ended) return;
    this.ended = true;
    this.events.gone(reason);
  }

  private receive(m: NetMsg): void {
    switch (m.k) {
      case 'turn':
        if (Number.isInteger(m.t) && Array.isArray(m.c)) this.lockstep.receive(m.t, m.c);
        break;
      case 'hash':
        if (m.e !== this.epoch) break; // from before a resync
        this.theirHashes.set(m.t, m.h);
        this.check(m.t);
        break;
      case 'sync':
        if (this.me === 1) {
          this.epoch = m.e;
          this.myHashes.clear();
          this.theirHashes.clear();
          this.pendingSync = m.state;
          this.events.resynced();
        }
        break;
      case 'chat':
        this.events.chat(this.remote, String(m.text ?? '').slice(0, 200));
        break;
      case 'leave':
        this.link.close('leave');
        break;
      default:
        break;
    }
  }

  private check(t: number): void {
    const a = this.myHashes.get(t);
    const b = this.theirHashes.get(t);
    if (a === undefined || b === undefined) return;
    this.myHashes.delete(t);
    this.theirHashes.delete(t);
    if (a === b) return;
    console.warn(`Desync at tick ${t}: ${a} vs ${b}`);
    // The host's simulation is the reference: it sends its whole state and the guest adopts it.
    if (this.me === 0) {
      this.epoch++;
      this.myHashes.clear();
      this.theirHashes.clear();
      this.link.send({ k: 'sync', e: this.epoch, state: snapshot(this.state) });
      this.events.resynced();
    }
  }
}

// ── State snapshots ─────────────────────────────────────────────────────────

/** Serialise a match (JSON has no Infinity/NaN, so they are tagged; entityById is rebuilt on load). */
export function snapshot(state: MatchState): string {
  return JSON.stringify(state, (k, v) => (k === 'entityById' ? undefined : typeof v === 'number' && !Number.isFinite(v) ? { __n: String(v) } : v));
}

/** Replace `target`'s contents with a snapshot, keeping the same object (the renderer and HUD hold it). */
export function restore(target: MatchState, json: string): void {
  const s = JSON.parse(json, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) && typeof v.__n === 'string' && Object.keys(v).length === 1 ? Number(v.__n) : v)) as MatchState;
  for (const k of Object.keys(target)) delete (target as unknown as Record<string, unknown>)[k];
  Object.assign(target, s);
  target.entityById = new Map(target.entities.map((e) => [e.id, e]));
}
