// Web Audio sound system: recorded effects (CC0/CC-BY packs, see assets/audio/CREDITS.md) on separate
// buses with saved volumes, random variations and pitch, per-sound voice limits, positional pan/falloff
// from the camera view, and a streamed music playlist with crossfades.

const SFX_URLS = import.meta.glob('../../assets/audio/sfx/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const MUSIC_URLS = import.meta.glob('../../assets/audio/music/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export type Bus = 'sfx' | 'ui' | 'music';

export interface AudioSettings {
  master: number;
  sfx: number;
  ui: number;
  music: number;
  muted: boolean;
}

const DEFAULTS: AudioSettings = { master: 0.8, sfx: 0.8, ui: 0.7, music: 0.45, muted: false };

/** Per-sound limits: at most `voices` playing at once and `gap` ms between starts. */
const LIMITS: Record<string, { voices: number; gap: number }> = {
  swing: { voices: 3, gap: 70 },
  clash: { voices: 3, gap: 80 },
  blade: { voices: 3, gap: 80 },
  flesh: { voices: 3, gap: 80 },
  heavy_hit: { voices: 2, gap: 120 },
  bite: { voices: 2, gap: 110 },
  arcbolt: { voices: 3, gap: 90 },
  dart: { voices: 3, gap: 80 },
  cannon: { voices: 2, gap: 200 },
  spirit: { voices: 2, gap: 160 },
  lightning: { voices: 2, gap: 200 },
  arcane_hit: { voices: 2, gap: 120 },
  hurt: { voices: 1, gap: 400 },
  raptor_die: { voices: 1, gap: 500 },
  bones: { voices: 2, gap: 140 },
  undead: { voices: 1, gap: 400 },
  raptor: { voices: 1, gap: 600 },
  beast_grunt: { voices: 1, gap: 500 },
  roar_big: { voices: 1, gap: 1500 },
  giant: { voices: 1, gap: 1500 },
  alarm: { voices: 1, gap: 8000 },
  heal: { voices: 1, gap: 900 },
  shield: { voices: 2, gap: 250 },
  ui_hover: { voices: 1, gap: 60 },
  objective: { voices: 1, gap: 3000 },
};
const DEFAULT_LIMIT = { voices: 4, gap: 30 };
const MAX_VOICES = 28;

export interface Listener {
  /** Centre of the camera view and its half extents, in sim coordinates. */
  x: number;
  y: number;
  hw: number;
  hh: number;
}

class AudioManager {
  settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private gains: Record<'master' | Bus, GainNode> | null = null;
  private buffers = new Map<string, AudioBuffer[]>();
  private lastIdx = new Map<string, number>();
  private playing = new Map<string, number>();
  private lastStart = new Map<string, number>();
  private voices = 0;
  private loading: Promise<void> | null = null;
  private music: { el: HTMLAudioElement; gain: GainNode; key: string } | null = null;
  private playlist: string[] = [];
  private playlistPos = 0;
  /** Track lengths when the playlist follows a shared clock (online), else null. */
  private syncLengths: Record<string, number> | null = null;
  listener: Listener | null = null;

  constructor() {
    let saved: Partial<AudioSettings> = {};
    try {
      saved = JSON.parse(localStorage.getItem('fa_audio') ?? '{}');
    } catch {
      /* ignore */
    }
    this.settings = { ...DEFAULTS, ...saved };
    // Browsers only allow audio after a user gesture.
    const unlock = () => {
      this.init();
      void this.ctx?.resume();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
  }

  private init(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    const master = this.ctx.createGain();
    // A gentle compressor keeps big fights from clipping.
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master.connect(comp).connect(this.ctx.destination);
    const bus = () => {
      const g = this.ctx!.createGain();
      g.connect(master);
      return g;
    };
    this.gains = { master, sfx: bus(), ui: bus(), music: bus() };
    this.applyVolumes();
    void this.load();
    if (this.playlist.length && !this.music && !this.syncLengths) this.startTrack(this.playlist[this.playlistPos]);
  }

  /** Decode every effect once. Safe to call repeatedly. */
  load(): Promise<void> {
    if (!this.ctx) return Promise.resolve();
    if (this.loading) return this.loading;
    const ctx = this.ctx;
    this.loading = Promise.all(
      Object.entries(SFX_URLS).map(async ([path, url]) => {
        const file = path.split('/').pop()!.replace('.mp3', '');
        const key = file.replace(/_\d+$/, '');
        try {
          const data = await (await fetch(url)).arrayBuffer();
          const buf = await ctx.decodeAudioData(data);
          const list = this.buffers.get(key) ?? [];
          list.push(buf);
          this.buffers.set(key, list);
        } catch (err) {
          console.warn('audio: failed to load', file, err);
        }
      }),
    ).then(() => undefined);
    return this.loading;
  }

  setVolume(k: keyof AudioSettings, v: number | boolean): void {
    (this.settings as unknown as Record<string, number | boolean>)[k] = v;
    localStorage.setItem('fa_audio', JSON.stringify(this.settings));
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.gains || !this.ctx) return;
    const s = this.settings;
    const t = this.ctx.currentTime;
    this.gains.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.02);
    this.gains.sfx.gain.setTargetAtTime(s.sfx, t, 0.02);
    this.gains.ui.gain.setTargetAtTime(s.ui, t, 0.02);
    this.gains.music.gain.setTargetAtTime(s.music, t, 0.02);
  }

  has(key: string): boolean {
    return this.buffers.has(key);
  }

  /** Play a non-positional sound. Returns false when skipped (limits, not loaded, muted). */
  play(key: string, opts: { vol?: number; pan?: number; pitch?: number; bus?: Bus; delay?: number } = {}): boolean {
    const ctx = this.ctx;
    const bufs = this.buffers.get(key);
    if (!ctx || !this.gains || !bufs?.length || ctx.state !== 'running') return false;
    const now = performance.now();
    const lim = LIMITS[key] ?? DEFAULT_LIMIT;
    if ((this.playing.get(key) ?? 0) >= lim.voices || now - (this.lastStart.get(key) ?? -1e9) < lim.gap || this.voices >= MAX_VOICES) return false;
    // Random variation, never the same one twice in a row.
    let i = Math.floor(Math.random() * bufs.length);
    if (bufs.length > 1 && i === this.lastIdx.get(key)) i = (i + 1) % bufs.length;
    this.lastIdx.set(key, i);
    const src = ctx.createBufferSource();
    src.buffer = bufs[i];
    const jitter = opts.pitch ?? 0.06;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
    const g = ctx.createGain();
    g.gain.value = opts.vol ?? 1;
    let node: AudioNode = src.connect(g);
    if (opts.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      node = node.connect(p);
    }
    node.connect(this.gains[opts.bus ?? 'sfx']);
    this.playing.set(key, (this.playing.get(key) ?? 0) + 1);
    this.lastStart.set(key, now);
    this.voices++;
    src.onended = () => {
      this.playing.set(key, (this.playing.get(key) ?? 1) - 1);
      this.voices--;
    };
    src.start(ctx.currentTime + (opts.delay ?? 0));
    return true;
  }

  /** Play a sound at a map position: full volume on screen, fading to silence ~1 screen away, panned by x. */
  playAt(key: string, x: number, y: number, vol = 1, delay = 0): boolean {
    const l = this.listener;
    if (!l) return this.play(key, { vol, delay });
    const dx = (x - l.x) / Math.max(1, l.hw);
    const dy = (y - l.y) / Math.max(1, l.hh);
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    const fall = d <= 1 ? 1 - 0.25 * d : Math.max(0, 0.75 * (1 - (d - 1) / 0.9));
    if (fall <= 0.04) return false;
    return this.play(key, { vol: vol * fall, pan: Math.max(-0.75, Math.min(0.75, dx * 0.6)), delay });
  }

  ui(key: string, vol = 1): void {
    this.play(key, { vol, bus: 'ui', pitch: 0.02 });
  }

  // ── Music ────────────────────────────────────────────────────────────────

  /**
   * Loop through these tracks (keys of assets/audio/music), crossfading between them. With `lengths`, the playlist
   * follows a shared clock instead: call syncMusic every frame and every client plays the same track at the same second.
   */
  setPlaylist(keys: string[], lengths: Record<string, number> | null = null): void {
    const same = keys.join() === this.playlist.join() && !!lengths === !!this.syncLengths;
    this.playlist = keys.filter((k) => MUSIC_URLS[`../../assets/audio/music/${k}.mp3`]);
    this.syncLengths = lengths;
    if (same && this.music) return;
    this.playlistPos = 0;
    if (lengths) return; // syncMusic picks the track and the second
    if (this.ctx && this.playlist.length) this.startTrack(this.playlist[0]);
    else if (!this.playlist.length) this.stopMusic();
  }

  /** Stop following the shared clock: the current track plays on and the playlist continues from it. */
  unsyncMusic(): void {
    this.syncLengths = null;
    if (this.music?.el.ended && this.playlist.length) {
      this.music = null;
      this.playlistPos = (this.playlistPos + 1) % this.playlist.length;
      this.startTrack(this.playlist[this.playlistPos]);
    }
  }

  /** Synced playlist: play whatever the shared clock (seconds since the match began) says, seeking if we drift. */
  syncMusic(seconds: number): void {
    const lengths = this.syncLengths;
    if (!lengths || !this.ctx || !this.playlist.length) return;
    const total = this.playlist.reduce((a, k) => a + (lengths[k] ?? 0), 0);
    if (total <= 0) return;
    let t = seconds % total;
    let i = 0;
    while (i < this.playlist.length - 1 && t >= (lengths[this.playlist[i]] ?? 0)) t -= lengths[this.playlist[i++]] ?? 0;
    const key = this.playlist[i];
    if (this.music?.key !== key) {
      this.playlistPos = i;
      this.startTrack(key, t);
    } else if (!this.music.el.seeking && this.music.el.readyState >= 1 && Math.abs(this.music.el.currentTime - t) > 1.5) {
      this.music.el.currentTime = t;
    }
  }

  stopMusic(fade = 1.5): void {
    if (!this.music || !this.ctx) return;
    const m = this.music;
    this.music = null;
    m.gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 4);
    setTimeout(() => m.el.pause(), fade * 1000 + 200);
  }

  private startTrack(key: string, at = 0): void {
    if (!this.ctx || !this.gains) return;
    if (this.music?.key === key) return;
    this.stopMusic(2.5);
    const el = new Audio(MUSIC_URLS[`../../assets/audio/music/${key}.mp3`]);
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    const src = this.ctx.createMediaElementSource(el);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(this.gains.music);
    gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.8);
    if (at > 0) el.currentTime = at;
    el.onended = () => {
      if (this.music?.el !== el || this.syncLengths) return; // synced: syncMusic moves to the next track
      this.music = null;
      this.playlistPos = (this.playlistPos + 1) % this.playlist.length;
      this.startTrack(this.playlist[this.playlistPos]);
    };
    if (this.playlist.length === 1 && !this.syncLengths) el.loop = true;
    this.music = { el, gain, key };
    void el.play().catch(() => undefined);
  }

  /** Briefly lower the music under an important sound (victory, gate falls). */
  duck(seconds = 3, level = 0.35): void {
    if (!this.music || !this.ctx) return;
    const g = this.music.gain.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.08);
    g.setTargetAtTime(1, t + seconds, 0.6);
  }
}

export const audio = new AudioManager();
