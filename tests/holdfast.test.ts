import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HF_FIGHTERS, HF_ROSTER } from '../src/content/holdfast/fighters';
import { HF_RAIDERS, HF_WAVES, allCreatureDefs } from '../src/content/holdfast/waves';
import {
  HF,
  LEAK_Y,
  createHoldfast,
  holdfastHash,
  runHoldfastMatch,
  stepHoldfast,
} from '../src/sim/holdfast';
import { queueCommand } from '../src/sim/sim';
import type { Command, MatchState } from '../src/sim/types';

const MODELS = join(__dirname, '..', 'assets', 'models');

function newMatch(): MatchState {
  return createHoldfast({ seed: 7, players: [{ faction: 'karrnath', isBot: false }, { faction: 'talenta', isBot: false }] });
}

function run(s: MatchState, cmds: Command[]): void {
  for (const c of cmds) queueCommand(s, c);
  stepHoldfast(s);
}

describe('holdfast content', () => {
  it('gives each faction six base fighters, one per tier, each with one upgrade', () => {
    for (const f of ['karrnath', 'talenta'] as const) {
      const roster = HF_ROSTER[f];
      expect(roster.map((id) => HF_FIGHTERS[id].tier)).toEqual([1, 2, 3, 4, 5, 6]);
      for (const id of roster) {
        const up = HF_FIGHTERS[id].upgradeTo;
        expect(up, id).toBeDefined();
        expect(HF_FIGHTERS[up!].upgradeOf).toBe(id);
      }
    }
  });

  it('has a model file for every fighter and creature', () => {
    const defs = [...Object.values(HF_FIGHTERS), ...allCreatureDefs()];
    for (const d of defs) expect(existsSync(join(MODELS, `${d.model}.glb`)), `${d.id}: ${d.model}`).toBe(true);
  });

  it('scripts 21 waves with bosses at 10 and 20 and flyers at 4, 12 and 17', () => {
    expect(HF_WAVES).toHaveLength(HF.WAVE_COUNT);
    expect(HF_WAVES[9].boss).toBe(true);
    expect(HF_WAVES[19].boss).toBe(true);
    const flying = allCreatureDefs().filter((d) => d.flying && d.id.startsWith('hfc_')).map((d) => Number(d.id.split('_w')[1]));
    expect([...new Set(flying)].sort((a, b) => a - b)).toEqual([4, 12, 17]);
    expect(HF_RAIDERS.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps the leak curve cheap early and harsh late', () => {
    expect(HF.ATTACKER_SHARE[1]).toBeCloseTo(0.1);
    expect(HF.ATTACKER_SHARE[21]).toBeCloseTo(2.0);
    expect(HF.LEAKER_SHARE[1]).toBeCloseTo(0.9);
    expect(HF.LEAKER_SHARE[15]).toBeCloseTo(0.05);
    for (let w = 2; w <= HF.WAVE_COUNT; w++) expect(HF.ATTACKER_SHARE[w]).toBeGreaterThanOrEqual(HF.ATTACKER_SHARE[w - 1]);
  });
});

describe('holdfast rules', () => {
  it('places fighters on free tiles of the grid and charges for them', () => {
    const s = newMatch();
    run(s, [
      { type: 'hf_place', player: 0, defId: 'hf_legionary', hx: 8, hy: 6 },
      { type: 'hf_place', player: 0, defId: 'hf_legionary', hx: 9, hy: 7 }, // overlaps the first
      { type: 'hf_place', player: 0, defId: 'hf_legionary', hx: 17, hy: 6 }, // off the grid
      { type: 'hf_place', player: 0, defId: 'hf_clanspear', hx: 2, hy: 2 }, // not in Karrnath's roster
    ]);
    expect(s.hf!.players[0].fighters).toHaveLength(1);
    expect(s.players[0].gold).toBe(HF.STARTING_GOLD - 20);
    expect(s.rejected.map((r) => r.reason)).toEqual(['tile taken', 'outside the grid', 'not in your roster']);
  });

  it('refunds in full in the wave a fighter was placed, half afterwards', () => {
    const s = newMatch();
    run(s, [{ type: 'hf_place', player: 0, defId: 'hf_death_knight', hx: 8, hy: 8 }]);
    const id = s.hf!.players[0].fighters[0].id;
    run(s, [{ type: 'hf_sell', player: 0, fighterId: id }]);
    expect(s.players[0].gold).toBe(HF.STARTING_GOLD);
    run(s, [{ type: 'hf_place', player: 0, defId: 'hf_death_knight', hx: 8, hy: 8 }]);
    s.hf!.players[0].fighters[0].placedWave = 0; // as if placed last wave
    const id2 = s.hf!.players[0].fighters[0].id;
    run(s, [{ type: 'hf_sell', player: 0, fighterId: id2 }]);
    expect(s.players[0].gold).toBe(HF.STARTING_GOLD - 80 + 40);
  });

  it('upgrades a fighter in place', () => {
    const s = newMatch();
    run(s, [{ type: 'hf_place', player: 0, defId: 'hf_legionary', hx: 8, hy: 8 }]);
    const f = s.hf!.players[0].fighters[0];
    run(s, [{ type: 'hf_upgrade', player: 0, fighterId: f.id, to: 'hf_centurion' }]);
    expect(f.defId).toBe('hf_centurion');
    expect(f.invested).toBe(50);
    expect(s.entityById.get(f.entityId)!.maxHp).toBe(HF_FIGHTERS.hf_centurion.hp);
  });

  it('mines one shard per miner every 10 seconds', () => {
    const s = newMatch();
    for (let i = 0; i < 200; i++) stepHoldfast(s);
    expect(s.hf!.players[0].shards).toBe(HF.STARTING_MINERS);
  });

  it('turns shards spent on raiders into income and sends them into the opponent lane', () => {
    const s = newMatch();
    s.hf!.players[1].shards = 40;
    run(s, [{ type: 'hf_raid', player: 1, raiderId: 'r_goblin' }, { type: 'hf_raid', player: 1, raiderId: 'r_goblin' }]);
    expect(s.hf!.players[1].income).toBe(HF.STARTING_INCOME + 10);
    run(s, [{ type: 'hf_ready', player: 0 }, { type: 'hf_ready', player: 1 }]);
    stepHoldfast(s);
    expect(s.hf!.phase).toBe('battle');
    const raiders = [...s.hf!.creatures.values()].filter((c) => c.raider);
    expect(raiders).toHaveLength(2);
    expect(raiders.every((c) => c.lane === 0 && c.sender === 1)).toBe(true);
  });

  it('pays leak gold to the opponent when a creature reaches the Bastion', () => {
    const s = newMatch();
    run(s, [{ type: 'hf_ready', player: 0 }, { type: 'hf_ready', player: 1 }]);
    stepHoldfast(s);
    const [id, c] = [...s.hf!.creatures].find(([, x]) => x.lane === 0)!;
    const e = s.entityById.get(id)!;
    const before = s.players[1].gold;
    e.y = LEAK_Y + 0.5;
    stepHoldfast(s);
    expect(c.leaked).toBe(true);
    expect(s.players[1].gold).toBe(before + Math.round(c.bounty * HF.ATTACKER_SHARE[1]));
    expect(s.hf!.players[0].current.leaked).toBe(1);
  });

  it('resets fighters to full health on their tiles after every battle', () => {
    const s = newMatch();
    run(s, [{ type: 'hf_place', player: 0, defId: 'hf_death_knight', hx: 8, hy: 4 }, { type: 'hf_ready', player: 0 }, { type: 'hf_ready', player: 1 }]);
    while (s.hf!.phase === 'build') stepHoldfast(s);
    while (s.hf!.phase === 'battle' && !s.result) stepHoldfast(s);
    expect(s.hf!.wave).toBe(2);
    const f = s.hf!.players[0].fighters[0];
    const e = s.entityById.get(f.entityId)!;
    expect(e.alive).toBe(true);
    expect(e.hp).toBe(e.maxHp);
    expect(s.hf!.players[0].waveStats).toHaveLength(1);
  });
});

describe('holdfast matches', () => {
  it('plays a full bot match to a result', () => {
    const s = runHoldfastMatch(3, ['karrnath', 'talenta'], 'normal', 20 * 60 * 40);
    expect(s.result).not.toBeNull();
    expect(s.hf!.wave).toBeGreaterThanOrEqual(8);
  });

  it('is deterministic for the same seed', () => {
    const a = runHoldfastMatch(11, ['talenta', 'karrnath'], 'normal', 20 * 60 * 12);
    const b = runHoldfastMatch(11, ['talenta', 'karrnath'], 'normal', 20 * 60 * 12);
    expect(holdfastHash(a)).toBe(holdfastHash(b));
    expect(a.commandLog.length).toBe(b.commandLog.length);
  });
});
