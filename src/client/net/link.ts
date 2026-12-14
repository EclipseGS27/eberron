// The connection between two players' browsers.
//
// Online play is peer-to-peer: the host's browser registers a short room code with the public PeerJS signalling
// server (0.peerjs.com), the guest looks that code up, and the two browsers then talk directly over a WebRTC data
// channel (through PeerJS's relay servers when a router blocks a direct link). No game server is involved.
// `?net=local` swaps in a BroadcastChannel between tabs of the same browser, for testing without the internet.
import type { NetMsg } from './protocol';

const PREFIX = 'eberron-fa-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CHUNK = 12000;
const PING_MS = 1500;
/**
 * No message for this long means the other side is gone. Generous, because a slow machine can block its page for many
 * seconds (compiling shaders as the match starts); a closed tab sends 'leave' and a dropped connection closes sooner.
 */
const TIMEOUT_MS = 45000;

export function newCode(): string {
  let s = '';
  for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

export function cleanCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

const localMode = (): boolean => new URLSearchParams(location.search).get('net') === 'local';

/** A raw two-way string channel. */
interface Raw {
  send(s: string): void;
  close(): void;
}

/** One open connection to the other player: JSON messages, split into chunks when large, with a heartbeat. */
export class Link {
  onMessage: (msg: NetMsg) => void = () => {};
  onClose: (reason: string) => void = () => {};
  open = true;
  private heard = performance.now();
  private timer: number;
  private parts = new Map<number, string[]>();
  private nextChunkId = 1;

  constructor(
    private raw: Raw,
    private cleanup: () => void,
  ) {
    this.timer = window.setInterval(() => {
      if (!this.open) return;
      if (performance.now() - this.heard > TIMEOUT_MS) this.close('timeout');
      else this.rawSend('{"k":"ping"}');
    }, PING_MS);
  }

  send(msg: NetMsg): void {
    if (!this.open) return;
    const s = JSON.stringify(msg);
    if (s.length <= CHUNK) return this.rawSend(s);
    const id = this.nextChunkId++;
    const n = Math.ceil(s.length / CHUNK);
    for (let i = 0; i < n; i++) this.rawSend(JSON.stringify({ k: 'chunk', id, i, n, d: s.slice(i * CHUNK, (i + 1) * CHUNK) }));
  }

  /** Called by the transport for every string received. */
  data(s: string): void {
    if (!this.open) return;
    this.heard = performance.now();
    let msg: NetMsg | { k: 'chunk'; id: number; i: number; n: number; d: string } | { k: 'ping' };
    try {
      msg = JSON.parse(s);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.k === 'ping') return;
    if (msg.k === 'chunk') {
      const c = msg;
      const arr = this.parts.get(c.id) ?? new Array<string>(c.n);
      arr[c.i] = c.d;
      this.parts.set(c.id, arr);
      if (arr.filter((x) => x !== undefined).length === c.n) {
        this.parts.delete(c.id);
        this.data(arr.join(''));
      }
      return;
    }
    this.onMessage(msg);
  }

  close(reason = 'closed'): void {
    if (!this.open) return;
    this.open = false;
    window.clearInterval(this.timer);
    try {
      this.raw.close();
    } catch {
      /* already gone */
    }
    this.cleanup();
    this.onClose(reason);
  }

  private rawSend(s: string): void {
    try {
      this.raw.send(s);
    } catch {
      this.close('send failed');
    }
  }
}

/** A room waiting for a guest. */
export interface Room {
  code: string;
  /** Resolves with the connection when a guest arrives. */
  guest: Promise<Link>;
  close(): void;
}

// ── PeerJS (the real thing) ──────────────────────────────────────────────────

type PeerMod = typeof import('peerjs');
let peerMod: Promise<PeerMod> | null = null;
const loadPeer = () => (peerMod ??= import('peerjs'));

function friendlyError(type: string | undefined): string {
  switch (type) {
    case 'peer-unavailable':
      return 'No game with that code. Check the code, or ask your friend to create the game again.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Could not reach the matchmaking server. Check your internet connection and try again.';
    case 'browser-incompatible':
      return 'This browser does not support online play (WebRTC). Try a current Chrome, Edge, Firefox or Safari.';
    default:
      return 'Connection failed' + (type ? ` (${type})` : '') + '. Try again.';
  }
}

function wrapConn(conn: import('peerjs').DataConnection, cleanup: () => void): Link {
  const link = new Link({ send: (s) => conn.send(s), close: () => conn.close() }, cleanup);
  conn.on('data', (d) => link.data(String(d)));
  conn.on('close', () => link.close('closed'));
  conn.on('error', () => link.close('error'));
  return link;
}

async function peerHost(): Promise<Room> {
  const { Peer } = await loadPeer();
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = newCode();
    const peer = new Peer(PREFIX + code, { debug: 0 });
    const ok = await new Promise<boolean | string>((resolve) => {
      peer.on('open', () => resolve(true));
      peer.on('error', (e: { type?: string }) => resolve(e.type === 'unavailable-id' ? false : friendlyError(e.type)));
    });
    if (ok === false) {
      peer.destroy();
      continue;
    }
    if (typeof ok === 'string') {
      peer.destroy();
      throw new Error(ok);
    }
    let taken = false;
    const guest = new Promise<Link>((resolve) => {
      peer.on('connection', (conn) => {
        if (taken) {
          conn.on('open', () => {
            conn.send(JSON.stringify({ k: 'reject', reason: 'This game already has two players.' }));
            setTimeout(() => conn.close(), 500);
          });
          return;
        }
        conn.on('open', () => {
          if (taken) return;
          taken = true;
          // Free the code on the signalling server; the open connection carries on without it.
          resolve(wrapConn(conn, () => peer.destroy()));
          peer.disconnect();
        });
      });
    });
    return { code, guest, close: () => peer.destroy() };
  }
  throw new Error('Could not create a game code. Try again.');
}

async function peerJoin(code: string): Promise<Link> {
  const { Peer } = await loadPeer();
  const peer = new Peer({ debug: 0 });
  return new Promise<Link>((resolve, reject) => {
    const fail = (msg: string) => {
      clearTimeout(timer);
      peer.destroy();
      reject(new Error(msg));
    };
    const timer = window.setTimeout(() => fail('Your friend\'s browser did not answer. Make sure their game is still waiting on the "Create game" screen, then try again.'), 20000);
    peer.on('error', (e: { type?: string }) => fail(friendlyError(e.type)));
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'raw' });
      conn.on('open', () => {
        clearTimeout(timer);
        resolve(wrapConn(conn, () => peer.destroy()));
      });
    });
  });
}

// ── BroadcastChannel (two tabs of one browser; ?net=local) ──────────────────

function localHost(): Promise<Room> {
  const code = newCode();
  const ch = new BroadcastChannel(PREFIX + code);
  let link: Link | null = null;
  const guest = new Promise<Link>((resolve) => {
    ch.onmessage = (ev) => {
      const { from, s } = ev.data as { from: string; s: string };
      if (from !== 'guest') return;
      if (!link) {
        link = new Link({ send: (x) => ch.postMessage({ from: 'host', s: x }), close: () => ch.postMessage({ from: 'host', s: '{"k":"leave"}' }) }, () => ch.close());
        resolve(link);
      }
      link.data(s);
    };
  });
  return Promise.resolve({ code, guest, close: () => ch.close() });
}

function localJoin(code: string): Promise<Link> {
  const ch = new BroadcastChannel(PREFIX + code);
  const link = new Link({ send: (x) => ch.postMessage({ from: 'guest', s: x }), close: () => ch.postMessage({ from: 'guest', s: '{"k":"leave"}' }) }, () => ch.close());
  ch.onmessage = (ev) => {
    const { from, s } = ev.data as { from: string; s: string };
    if (from === 'host') link.data(s);
  };
  link.send({ k: 'knock' });
  return Promise.resolve(link);
}

export const hostRoom = (): Promise<Room> => (localMode() ? localHost() : peerHost());
export const joinRoom = (code: string): Promise<Link> => (localMode() ? localJoin(code) : peerJoin(code));
