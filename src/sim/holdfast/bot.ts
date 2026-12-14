// Rule-based Holdfast bot. Once per build phase it plans the whole wave: build up to its value target (the
// recommended value times a difficulty factor), favouring upgrades once its army has some, then hire miners with
// what's left, and spend shards on raiders or the Bastion. Lower difficulties make human mistakes: they underbuild,
// skip miners and send raiders the moment they can afford one.
import { HF_FIGHTERS, HF_ROSTER } from '../../content/holdfast/fighters';
import { HF_RAIDERS, HF_WAVES, waveCreature } from '../../content/holdfast/waves';
import { Rng } from '../rng';
import { sec } from '../constants';
import type { BotDifficulty, Command, MatchState } from '../types';
import * as H from './constants';
import { HX_MAX, HY_MAX, overlaps } from './layout';
import { fighterValue, recommendedValue } from './match';

interface Profile {
  valueMult: number;
  /** Miners wanted by wave w: base + perWave × w. */
  minerBase: number;
  minerPerWave: number;
  /** Shards kept back before sending (saving up makes bigger, scarier raids). */
  raidSave: number;
  bastionChance: number;
  upgradeBias: number;
  /** Chance to plan a wave badly (no anti-air, random placement). */
  sloppiness: number;
}

const PROFILES: Record<BotDifficulty, Profile> = {
  easy: { valueMult: 0.85, minerBase: 1, minerPerWave: 0.5, raidSave: 0, bastionChance: 0.05, upgradeBias: 0.3, sloppiness: 0.35 },
  normal: { valueMult: 1.0, minerBase: 2, minerPerWave: 1.2, raidSave: 40, bastionChance: 0.15, upgradeBias: 0.55, sloppiness: 0.1 },
  hard: { valueMult: 1.0, minerBase: 3, minerPerWave: 1.5, raidSave: 90, bastionChance: 0.2, upgradeBias: 0.7, sloppiness: 0 },
};

const FRONT = new Set(['infantry', 'vanguard', 'monster']);

export class HoldfastBot {
  private rng: Rng;
  private profile: Profile;
  private plannedWave = 0;
  /** Start the battle as soon as the plan is in (headless runs); a person's opponent waits for the timer. */
  readyEarly = false;
  /** Calibration: spend every coin on fighters (no miners, no shards). */
  armyOnly = false;

  constructor(public readonly player: number, seed: number, difficulty: BotDifficulty) {
    this.rng = new Rng((seed ^ ((player + 1) * 104729)) | 0);
    this.profile = PROFILES[difficulty];
  }

  think(state: MatchState): Command[] {
    const hf = state.hf!;
    if (hf.phase !== 'build' || this.plannedWave === hf.wave) return [];
    if (state.tick - hf.phaseStart < sec(1)) return [];
    this.plannedWave = hf.wave;
    return this.plan(state);
  }

  private plan(state: MatchState): Command[] {
    const out: Command[] = [];
    const hf = state.hf!;
    const me = this.player;
    const p = state.players[me];
    const hp = hf.players[me];
    const prof = this.profile;
    let gold = p.gold;
    let value = fighterValue(hp);
    const target = this.armyOnly ? Infinity : recommendedValue(state, me) * prof.valueMult;
    const taken = hp.fighters.map((f) => ({ hx: f.hx, hy: f.hy }));
    const upgraded = new Set<number>();
    const roster = HF_ROSTER[p.faction];
    const maxTier = Math.min(6, 1 + Math.floor((hf.wave + 1) / 2));
    const flying = HF_WAVES[hf.wave - 1].groups.some((g) => waveCreature(hf.wave, g).flying);
    const ranged = hp.fighters.filter((f) => HF_FIGHTERS[f.defId].range >= 2.6).reduce((s, f) => s + f.invested, 0);
    const sloppy = this.rng.next() < prof.sloppiness;

    const place = (defId: string): boolean => {
      const def = HF_FIGHTERS[defId];
      if (gold < def.cost) return false;
      const spot = this.findSpot(taken, FRONT.has(def.role), sloppy);
      if (!spot) return false;
      taken.push(spot);
      out.push({ type: 'hf_place', player: me, defId, hx: spot.hx, hy: spot.hy });
      gold -= def.cost;
      value += def.cost;
      return true;
    };

    // Miners first: income compounds, so they come out of this wave's budget before the army does.
    const wantMiners = this.armyOnly ? 0 : Math.min(H.MINER_CAP, Math.round(prof.minerBase + prof.minerPerWave * hf.wave));
    let miners = hp.miners;
    const floor = target * (hf.wave <= 8 ? 0.75 : 0.85); // early leaks are cheap: lean on miners then
    while (miners < wantMiners && gold - H.MINER_COST >= Math.max(0, floor - value)) {
      out.push({ type: 'hf_miner', player: me });
      gold -= H.MINER_COST;
      miners++;
    }

    // Flying wave coming: make sure about a third of the value can shoot up.
    if (flying && !sloppy) {
      const want = this.armyOnly ? gold : target;
      const rangedIds = roster.filter((id) => HF_FIGHTERS[id].range >= 2.6 && HF_FIGHTERS[id].tier <= maxTier);
      let need = want * 0.4 - ranged;
      while (need > 0 && rangedIds.length) {
        const id = rangedIds.filter((x) => HF_FIGHTERS[x].cost <= gold).pop();
        if (!id || !place(id)) break;
        need -= HF_FIGHTERS[id].cost;
      }
    }

    let guard = 40;
    while (value < target && guard-- > 0) {
      // Upgrade an existing fighter, or place a new one.
      const upgrades = hp.fighters.filter((f) => !upgraded.has(f.id) && HF_FIGHTERS[f.defId].upgradeTo && HF_FIGHTERS[HF_FIGHTERS[f.defId].upgradeTo!].cost <= gold);
      if (upgrades.length && this.rng.next() < prof.upgradeBias) {
        upgrades.sort((a, b) => HF_FIGHTERS[b.defId].tier - HF_FIGHTERS[a.defId].tier);
        const f = upgrades[0];
        const to = HF_FIGHTERS[f.defId].upgradeTo!;
        out.push({ type: 'hf_upgrade', player: me, fighterId: f.id, to });
        upgraded.add(f.id);
        gold -= HF_FIGHTERS[to].cost;
        value += HF_FIGHTERS[to].cost;
        continue;
      }
      const options = roster.filter((id) => HF_FIGHTERS[id].tier <= maxTier && HF_FIGHTERS[id].cost <= gold);
      if (!options.length) break;
      // Lean toward the best tier on offer, with some variety.
      const pick = options[Math.max(0, options.length - 1 - Math.floor(this.rng.next() * Math.min(3, options.length)))];
      if (!place(pick)) break;
    }

    // Shards: the Bastion sometimes, raiders otherwise, keeping some back to build up a bigger raid.
    let shards = this.armyOnly ? 0 : hp.shards;
    if (shards >= H.BASTION_UPGRADE_COST && this.rng.next() < prof.bastionChance) {
      const track = hp.bastionLevels.attack <= hp.bastionLevels.walls ? 'attack' : 'walls';
      if (hp.bastionLevels[track] < H.BASTION_MAX_LEVEL) {
        out.push({ type: 'hf_bastion', player: me, track });
        shards -= H.BASTION_UPGRADE_COST;
      }
    }
    if (shards >= prof.raidSave + 20) {
      const sorted = [...HF_RAIDERS].sort((a, b) => b.shards - a.shards);
      let budget = shards;
      for (const r of sorted) {
        while (budget >= r.shards && out.length < 60) {
          out.push({ type: 'hf_raid', player: me, raiderId: r.id });
          budget -= r.shards;
        }
      }
    }
    if (this.readyEarly) out.push({ type: 'hf_ready', player: me });
    return out;
  }

  /** A free tile: tanks in the front rows, ranged behind, filling from the middle of the lane outward. */
  private findSpot(taken: Array<{ hx: number; hy: number }>, front: boolean, sloppy: boolean): { hx: number; hy: number } | null {
    const rows = front ? [6, 8, 10, 4, 12, 2, 14] : [14, 16, 12, 18, 20, 10, 22];
    const mid = HX_MAX / 2;
    const cols: number[] = [];
    for (let d = 0; d <= mid; d += 2) {
      cols.push(mid - d);
      if (d) cols.push(mid + d);
    }
    if (sloppy) {
      for (let i = 0; i < 30; i++) {
        const hx = Math.floor(this.rng.next() * (HX_MAX + 1));
        const hy = Math.floor(this.rng.next() * (HY_MAX + 1));
        if (!taken.some((t) => overlaps(t.hx, t.hy, hx, hy))) return { hx, hy };
      }
    }
    for (const hy of rows) for (const hx of cols) if (!taken.some((t) => overlaps(t.hx, t.hy, hx, hy))) return { hx, hy };
    return null;
  }
}
