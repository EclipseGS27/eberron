// Maps match events to sounds: weapon swings and impacts per unit, deaths, abilities, keystones and alerts.
import { hfUnitDef } from '../sim/holdfast/match';
import type { Entity, GameEvent, MatchState } from '../sim/types';
import { audio } from './audio';

interface Voice {
  attack: string[]; // played at the attacker
  impact?: string; // played at the target for melee blows
  death: string[];
  spawn?: string;
  vol?: number;
}

const UNIT: Record<string, Voice> = {
  undying_legionary: { attack: ['swing'], impact: 'blade', death: ['bones', 'undead'] },
  arcbolt_drone: { attack: ['arcbolt'], death: ['construct_die'], vol: 0.7 },
  augmented_death_knight: { attack: ['swing'], impact: 'clash', death: ['metal_break', 'undead'] },
  harmony_technician: { attack: ['arcbolt'], death: ['construct_die'], vol: 0.6 },
  obsidian_artillery: { attack: ['cannon'], death: ['construct_die', 'metal_break'] },
  rhodar_colossus: { attack: ['swing'], impact: 'heavy_hit', death: ['collapse', 'metal_break'], spawn: 'giant' },
  clanspear: { attack: ['swing'], impact: 'flesh', death: ['hurt'] },
  raptor_scout: { attack: ['dart'], death: ['raptor_die', 'bones'], vol: 0.8 },
  horncrest_charger: { attack: ['beast_grunt'], impact: 'heavy_hit', death: ['beast_grunt'], spawn: 'beast_grunt' },
  tribal_mender: { attack: ['spirit'], death: ['hurt'], vol: 0.7 },
  storm_rider: { attack: ['lightning'], death: ['beast_grunt'], vol: 0.8 },
  tyrant_beast: { attack: ['bite'], impact: 'heavy_hit', death: ['roar_big'], spawn: 'roar_big' },
  aaren_turret: { attack: ['arcbolt'], death: ['construct_die'], vol: 0.6 },
};

const CHAMPION: Record<string, Voice> = {
  aaren: { attack: ['arcbolt'], death: ['grunt'] },
  ruehnar: { attack: ['swing'], impact: 'blade', death: ['hurt'] },
};

const CAST: Record<string, string[]> = {
  arcbolt_turret: ['turret_deploy'],
  shield_projector: ['shield'],
  repair_drone: ['arcbolt'],
  tapestry_array: ['array'],
  lores_refrain: ['refrain'],
  inspiring_ballad: ['ballad'],
  griffon_dive: ['dive'],
  spear_of_resolve: ['spear_form'],
};

export class SoundDirector {
  private alarmAt = -1e9;

  constructor(
    private myTeam: number,
    private onAlert: (x: number, y: number) => void,
  ) {}

  handle(ev: GameEvent, s: MatchState): void {
    switch (ev.t) {
      case 'attack': {
        const a = s.entityById.get(ev.from);
        const t = s.entityById.get(ev.to);
        if (!a) return;
        const v = this.voiceOf(a);
        if (!v) return;
        const k = v.attack[Math.floor(Math.random() * v.attack.length)];
        audio.playAt(k, a.x, a.y, 0.55 * (v.vol ?? 1));
        if (!ev.ranged && v.impact && t) audio.playAt(t.armor === 'heavy' || t.armor === 'structure' ? (v.impact === 'flesh' ? 'clash' : v.impact) : v.impact, t.x, t.y, 0.55 * (v.vol ?? 1), 0.08);
        return;
      }
      case 'hit': {
        const t = s.entityById.get(ev.id);
        if (!t || t.team !== this.myTeam || t.kind !== 'structure') return;
        // WC3-style "we are under attack" when an off-screen structure of ours is hit.
        const l = audio.listener;
        const onScreen = l && Math.abs(t.x - l.x) < l.hw && Math.abs(t.y - l.y) < l.hh;
        if (!onScreen && s.tick - this.alarmAt > 20 * 20) {
          this.alarmAt = s.tick;
          audio.play('alarm', { vol: 0.7 });
          this.onAlert(t.x, t.y);
        }
        return;
      }
      case 'death': {
        if (ev.kind === 'structure') {
          audio.playAt('collapse', ev.x, ev.y, 1);
          audio.playAt('explosion', ev.x, ev.y, 0.8, 0.15);
          return;
        }
        const v = ev.kind === 'champion' ? CHAMPION[ev.defId] : UNIT[ev.defId];
        if (v) for (const k of v.death) audio.playAt(k, ev.x, ev.y, 0.7 * (v.vol ?? 1));
        return;
      }
      case 'spawn': {
        const e = s.entityById.get(ev.id);
        const v = e && UNIT[e.defId];
        if (e && v?.spawn) audio.playAt(v.spawn, e.x, e.y, 0.55);
        return;
      }
      case 'cast': {
        const keys = CAST[ev.ability];
        if (keys) for (const k of keys) audio.playAt(k, ev.x, ev.y, 0.9);
        return;
      }
      case 'impact':
        if (ev.kind === 'siege_shell' || ev.kind === 'shell_splash') audio.playAt('shell_hit', ev.x, ev.y, 0.7);
        else if (ev.kind === 'overclock') audio.playAt('overclock', ev.x, ev.y, 1);
        else if (ev.kind === 'griffon_dive') audio.playAt('heavy_hit', ev.x, ev.y, 0.9);
        else if (ev.kind === 'roar') audio.playAt('roar_big', ev.x, ev.y, 0.8);
        else if (ev.kind === 'lightning_splash') audio.playAt('arcane_hit', ev.x, ev.y, 0.5);
        return;
      case 'line':
        if (ev.kind === 'worm_warning') audio.playAt('worm', (ev.x1 + ev.x2) / 2, ev.y1, 0.8);
        else if (ev.kind === 'worm') {
          audio.playAt('collapse', (ev.x1 + ev.x2) / 2, ev.y1, 1);
          audio.playAt('roar_big', (ev.x1 + ev.x2) / 2, ev.y1, 0.9, 0.2);
        }
        return;
      case 'heal': {
        const t = s.entityById.get(ev.id);
        // Only the big champion heals chime; troop healers fire every few seconds and the bright chime grated.
        if (t && ev.amount >= 100) audio.playAt('heal', t.x, t.y, 0.3);
        return;
      }
      case 'gate_down':
        audio.duck(3);
        audio.play('horn', { vol: ev.team === this.myTeam ? 0.9 : 0.7, pitch: 0 });
        if (ev.team !== this.myTeam) audio.play('gold', { vol: 0.8, delay: 0.6 });
        return;
      case 'anchor_spawn':
        // Its own cue (not the wave bell): a map objective is up for grabs.
        audio.duck(2);
        audio.play('objective', { vol: 0.9, pitch: 0 });
        return;
      case 'zone_warning':
        audio.play('horn', { vol: 0.6, pitch: 0 });
        return;
      case 'zone_open':
        audio.duck(2);
        audio.play('objective', { vol: 0.9, pitch: 0 });
        return;
      case 'anchor_captured':
        audio.play(ev.team === this.myTeam ? 'jingle_good' : 'jingle_bad', { vol: 0.8, pitch: 0 });
        return;
      case 'level_up': {
        const e = s.entityById.get(ev.id);
        if (e && e.team === this.myTeam && e.kind === 'champion') audio.play('level_up', { vol: 0.8, pitch: 0 });
        return;
      }
      case 'match_end':
        audio.stopMusic(1);
        audio.play(ev.winner === this.myTeam ? 'victory' : 'defeat', { vol: 1, pitch: 0, bus: 'music' });
        return;
      default:
        return;
    }
  }

  private voiceOf(e: Entity): Voice | undefined {
    if (e.kind === 'champion') return CHAMPION[e.defId];
    if (e.kind === 'structure') return { attack: [e.faction === 'talenta' ? 'dart' : 'arcbolt'], death: [], vol: 0.7 };
    if (UNIT[e.defId]) return UNIT[e.defId];
    // Holdfast fighters speak with their base troop's voice; creatures that reuse a troop model, with that troop's.
    const hf = hfUnitDef(e.defId);
    if (!hf) return undefined;
    if ('base' in hf) return UNIT[hf.base];
    return UNIT[hf.model ?? ''] ?? (hf.range >= 2.6 ? UNIT.raptor_scout : UNIT.clanspear);
  }
}
