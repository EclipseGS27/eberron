import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateContent } from '../src/content';
import { UNITS } from '../src/content/units';
import {
  Bot,
  createMatch,
  popUsed,
  queueCommand,
  runBotMatch,
  stateHash,
  step,
  type MatchConfig,
  type MatchState,
} from '../src/sim';
import { CHAMPIONS } from '../src/content';
import * as C from '../src/sim/constants';
import { dealDamage, kill } from '../src/sim/combat';
import { canPlace, defaultLane, isPulseTick } from '../src/sim/economy';
import { BUILD_COLS, LANE_PATHS, LANE_Y, MAP_W, entryWaypoint, isBuildable } from '../src/sim/map';
import { popCap, spawnUnit } from '../src/sim/state';

function newMatch(seed = 1): MatchState {
  return createMatch({
    seed,
    players: [
      { faction: 'karrnath', champion: 'aaren', isBot: true, botDifficulty: 'normal' },
      { faction: 'talenta', champion: 'ruehnar', isBot: true, botDifficulty: 'normal' },
    ],
  });
}

describe('content', () => {
  it('validates', () => {
    expect(validateContent()).toEqual([]);
  });
});

describe('simulation', () => {
  it('accelerates the first march only, without changing base speed', () => {
    const distance = (birth: number, elapsed: number) => {
      const s = newMatch();
      s.tick = birth;
      const u = spawnUnit(s, UNITS.undying_legionary, 0, 32, LANE_Y[0], 0);
      s.tick += elapsed;
      const { x, y, speed } = u;
      step(s);
      expect(u.speed).toBe(speed);
      return Math.hypot(u.x - x, u.y - y);
    };
    const normal = distance(C.PREP_TICKS + C.PULSE_TICKS, 1);
    expect(normal).toBeGreaterThan(0);
    expect(distance(C.PREP_TICKS, 1)).toBeCloseTo(normal * 1.8);
    expect(distance(C.PREP_TICKS, C.OPENING_MARCH_TICKS)).toBeCloseTo(normal);
  });

  it('is deterministic for the same seed', () => {
    const a = runBotMatch(42, ['karrnath', 'talenta'], ['aaren', 'ruehnar'], 'normal', C.sec(360));
    const b = runBotMatch(42, ['karrnath', 'talenta'], ['aaren', 'ruehnar'], 'normal', C.sec(360));
    expect(stateHash(a)).toBe(stateHash(b));
    const c = runBotMatch(43, ['karrnath', 'talenta'], ['aaren', 'ruehnar'], 'normal', C.sec(360));
    expect(stateHash(c)).not.toBe(stateHash(a));
  });

  it('keeps gold non-negative, respects the pop cap and only spawns troops on pulses', () => {
    const s = newMatch(7);
    const bots = [new Bot(0, 7, 'hard'), new Bot(1, 7, 'hard')];
    const seen = new Set(s.entities.map((e) => e.id));
    while (s.tick < C.sec(15 * 60) && !s.result) {
      for (const b of bots) for (const cmd of b.think(s)) queueCommand(s, cmd);
      const tick = s.tick;
      step(s);
      for (const p of s.players) expect(p.gold).toBeGreaterThanOrEqual(0);
      for (const e of s.entities) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        if (e.kind === 'unit' && !e.summoned && e.escort === undefined) expect(isPulseTick(tick), `spawn of ${e.defId} at ${tick}`).toBe(true);
      }
      // Housing raises the cap up to POP_MAX (a destroyed house can leave an army briefly over its new cap).
      expect(popUsed(s, 0)).toBeLessThanOrEqual(C.POP_MAX);
      expect(popUsed(s, 1)).toBeLessThanOrEqual(C.POP_MAX);
    }
  });

  it('rejects unaffordable builds', () => {
    const s = newMatch();
    s.players[0].gold = 10;
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 0, cellY: 0, lane: 0 });
    step(s);
    expect(s.players[0].buildings.length).toBe(0);
    expect(s.rejected.length).toBe(1);
  });

  it('lets players build anywhere on their plaza, mirrored per team, with lanes by base half', () => {
    const s = newMatch();
    const [p0, p1] = s.players;
    expect(canPlace(p0, 'ossuary_forge', 10, 0)).toBe(true);
    expect(canPlace(p0, 'ossuary_forge', 3, 7)).toBe(false); // the Nexus
    expect(canPlace(p1, 'hunter_camp', BUILD_COLS - 12, 0)).toBe(true);
    for (let y = 0; y < 17; y++) for (let x = 0; x < BUILD_COLS; x++) expect(isBuildable(1, BUILD_COLS - 1 - x, y)).toBe(isBuildable(0, x, y));
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 10, cellY: 0, lane: defaultLane(p0, 0, 2) });
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 10, cellY: 12, lane: defaultLane(p0, 12, 2) });
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 11, cellY: 12, lane: 0 }); // overlaps
    step(s);
    expect(p0.buildings.map((b) => b.lane)).toEqual([0, 1]);
    expect(s.rejected.length).toBe(1);
  });

  it('applies the damage-type × armor table', () => {
    const s = newMatch();
    const heavy = spawnUnit(s, UNITS.undying_legionary, 1, 48, 14, 0);
    const before = heavy.hp;
    dealDamage(s, null, heavy, 100, 'kinetic');
    expect(before - heavy.hp).toBe(Math.round(100 * C.DAMAGE_MULT.kinetic.heavy));
  });

  it('armory research costs gold, needs the tier and buffs new troops', () => {
    const s = newMatch();
    const p = s.players[0];
    p.gold = 5000;
    queueCommand(s, { type: 'armory', player: 0, kind: 'weapons' });
    step(s);
    expect(p.armory.weapons).toBe(1);
    expect(p.gold).toBe(5000 - C.ARMORY_COST[0]);
    queueCommand(s, { type: 'armory', player: 0, kind: 'weapons' }); // level 2 needs Tier II
    step(s);
    expect(p.armory.weapons).toBe(1);
    const u = spawnUnit(s, UNITS.undying_legionary, 0, 10, 14, 0);
    expect(u.damage).toBeCloseTo(UNITS.undying_legionary.damage * (1 + C.ARMORY_DAMAGE));
  });

  it('a fallen gate chips the Nexus', () => {
    const s = newMatch();
    const gate = s.entities.find((e) => e.structureType === 'gate' && e.team === 1 && e.gateOrder === 0)!;
    const nexus = s.entities.find((e) => e.structureType === 'nexus' && e.team === 1)!;
    dealDamage(s, null, gate, 1e6, 'siege');
    expect(gate.alive).toBe(false);
    expect(nexus.hp).toBe(nexus.maxHp - Math.round(nexus.maxHp * C.NEXUS_CHIP_GATE));
  });

  it('War-horn sends one extra troop per structure on the next wave', () => {
    const count = (reinforce: boolean) => {
      const s = newMatch(5);
      s.players[0].buildings.push({ id: 999, defId: 'ossuary_forge', cellX: 0, cellY: 0, lane: 0, level: 0, startTick: 0, doneTick: 0, completed: true, paused: false, invested: 150, lastSpawnTick: 0, queued: false, entityId: -1 });
      s.teams[0].reinforceNext = reinforce;
      while (s.players[0].stats.unitsSpawned === 0 && s.tick < C.PREP_TICKS + 5) step(s);
      return s.players[0].stats.unitsSpawned;
    };
    expect(count(true)).toBe(count(false) + 1);
  });

  it('sells doctrines at the Nexus for gold, gated by tier', () => {
    const s = newMatch();
    const p = s.players[1];
    p.gold = 2000;
    queueCommand(s, { type: 'doctrine_buy', player: 1, id: 't_caravans' });
    queueCommand(s, { type: 'doctrine_buy', player: 1, id: 't_caravans' }); // already known
    queueCommand(s, { type: 'doctrine_buy', player: 1, id: 't_stampede' }); // needs Tier II
    queueCommand(s, { type: 'doctrine_buy', player: 1, id: 'k_undying' }); // the other faction's
    step(s);
    expect(p.doctrines).toEqual(['t_caravans']);
    expect(p.gold).toBeCloseTo(2000 - C.DOCTRINE_COST[0], 0);
    expect(s.rejected.slice(-3).map((r) => r.reason)).toEqual(['already known', 'requires Tier 2', 'unknown doctrine']);
    p.tier = 2;
    queueCommand(s, { type: 'doctrine_buy', player: 1, id: 't_stampede' });
    step(s);
    expect(p.doctrines).toEqual(['t_caravans', 't_stampede']);
  });

  it('Undying Oath raises a Legionary once', () => {
    const s = newMatch();
    s.players[0].doctrines.push('k_undying');
    const u = spawnUnit(s, UNITS.undying_legionary, 0, 20, 14, 0);
    kill(s, u);
    expect(u.alive).toBe(true);
    expect(u.hp).toBe(Math.round(u.maxHp * 0.3));
    kill(s, u);
    expect(u.alive).toBe(false);
  });

  it('tiers are bought with gold, not unlocked by a timer', () => {
    const s = newMatch();
    const p = s.players[0];
    p.gold = C.TIER2_COST - 1;
    queueCommand(s, { type: 'tier_unlock', player: 0 });
    step(s);
    expect(p.tier).toBe(1);
    p.gold = C.TIER2_COST;
    queueCommand(s, { type: 'tier_unlock', player: 0 });
    step(s);
    expect(p.tier).toBe(2);
    expect(s.tick).toBeLessThan(C.sec(5));
  });

  it('gives the champion a retinue that follows it, costs no population and returns after dying', () => {
    const s = newMatch();
    const p = s.players[0];
    step(s);
    const escorts = () => s.entities.filter((e) => e.alive && e.owner === 0 && e.escort !== undefined);
    expect(escorts().map((e) => e.defId)).toEqual(['augmented_death_knight']);
    expect(popUsed(s, 0)).toBe(0);
    p.gold = C.TIER2_COST;
    queueCommand(s, { type: 'tier_unlock', player: 0 });
    step(s);
    step(s);
    expect(escorts().map((e) => e.defId).sort()).toEqual(['augmented_death_knight', 'harmony_technician']);
    // follows the champion
    const champ = s.entityById.get(p.championEntity)!;
    queueCommand(s, { type: 'move', player: 0, x: champ.x + 14, y: champ.y, queue: false });
    const x0 = champ.x;
    for (let i = 0; i < C.sec(6); i++) step(s);
    expect(champ.x - x0).toBeGreaterThan(10);
    for (const e of escorts()) expect(Math.hypot(e.x - champ.x, e.y - champ.y)).toBeLessThan(C.RETINUE_LEASH);
    // dies, returns after the timer
    const guard = escorts().find((e) => e.defId === 'augmented_death_knight')!;
    kill(s, guard);
    step(s);
    expect(escorts().length).toBe(1);
    for (let i = 0; i < C.RETINUE_RESPAWN; i++) step(s);
    expect(escorts().length).toBe(2);
    // Tier III promotes them
    p.gold = C.TIER3_COST;
    queueCommand(s, { type: 'tier_unlock', player: 0 });
    step(s);
    step(s);
    for (const e of escorts()) expect(e.upgradeLevel).toBe(2);
  });

  it('plays a full bot match to a result', () => {
    const s = runBotMatch(3, ['talenta', 'karrnath'], ['ruehnar', 'aaren'], 'normal');
    expect(s.result).not.toBeNull();
    expect(s.tick).toBeLessThanOrEqual(C.MATCH_CAP_TICKS + 1);
  });
});

describe('manifest zones', () => {
  const zoneMatch = (on: boolean, seed = 7) =>
    createMatch({
      seed,
      manifestZones: on,
      players: [
        { faction: 'karrnath', champion: 'aaren', isBot: true },
        { faction: 'talenta', champion: 'ruehnar', isBot: true },
      ],
    });

  it('are off unless the match turns them on', () => {
    const s = zoneMatch(false);
    while (s.tick < C.ZONE_FIRST + 5) step(s);
    expect(s.manifest).toBeNull();
  });

  it('warn 20s ahead, open on schedule on a symmetric site, and never repeat a plane', () => {
    const s = zoneMatch(true);
    const seen: { plane: string; site: number; warn: number; open: number }[] = [];
    while (s.tick < C.MATCH_CAP_TICKS - 1 && !s.result) {
      step(s);
      if (s.manifest && !seen.some((z) => z.open === s.manifest!.openTick))
        seen.push({ plane: s.manifest.plane, site: s.manifest.site, warn: s.manifest.warnTick, open: s.manifest.openTick });
      if (s.tick > C.ZONE_FIRST + 2 * C.ZONE_INTERVAL + 5) break;
    }
    expect(seen.map((z) => z.open)).toEqual([C.ZONE_FIRST, C.ZONE_FIRST + C.ZONE_INTERVAL, C.ZONE_FIRST + 2 * C.ZONE_INTERVAL]);
    for (const z of seen) expect(z.open - z.warn).toBe(C.ZONE_WARNING);
    expect(new Set(seen.map((z) => z.plane)).size).toBe(seen.length);
    for (let i = 1; i < seen.length; i++) expect(seen[i].site).not.toBe(seen[i - 1].site);
    // the 11:00 zone opens during sudden death: a high-swing plane
    expect(['fernia', 'risia', 'mabar', 'shavarath']).toContain(seen[2].plane);
  });

  it('applies the plane to troops of both teams inside, never outside and never to structures', () => {
    const s = zoneMatch(true);
    while (s.tick < C.ZONE_FIRST + 1) step(s);
    const z = s.manifest!;
    const a = spawnUnit(s, UNITS.undying_legionary, 0, z.x, z.y, 0);
    const b = spawnUnit(s, UNITS.clanspear, 1, z.x + 1, z.y, 0);
    const far = spawnUnit(s, UNITS.clanspear, 1, z.x + C.ZONE_RADIUS + 6, z.y, 0);
    step(s);
    expect(a.plane).toBe(z.plane);
    expect(b.plane).toBe(z.plane);
    expect(far.plane).toBeUndefined();
    expect(s.entities.some((e) => e.kind === 'structure' && e.plane)).toBe(false);
  });

  it('Warfield raises damage both ways inside', () => {
    const s = zoneMatch(true);
    while (s.tick < C.ZONE_FIRST + 1) step(s);
    s.manifest!.plane = 'shavarath';
    const z = s.manifest!;
    const t = spawnUnit(s, UNITS.undying_legionary, 0, z.x, z.y, 0);
    step(s);
    const before = t.hp;
    dealDamage(s, null, t, 100, 'kinetic');
    expect(before - t.hp).toBe(Math.round(100 * C.DAMAGE_MULT.kinetic.heavy * 1.25));
  });

  it('is deterministic with zones on', () => {
    const run = () => {
      const s = zoneMatch(true, 11);
      const bots = [new Bot(0, 11, 'normal'), new Bot(1, 11, 'normal')];
      while (s.tick < C.ZONE_FIRST + C.sec(60)) {
        for (const b of bots) for (const c of b.think(s)) queueCommand(s, c);
        step(s);
      }
      return stateHash(s);
    };
    expect(run()).toBe(run());
  });
});

describe('architecture', () => {
  it('keeps the simulation free of renderer and DOM imports', () => {
    const dir = join(__dirname, '../src/sim');
    for (const f of readdirSync(dir, { recursive: true }) as string[]) {
      if (!f.endsWith('.ts')) continue;
      const src = readFileSync(join(dir, f), 'utf8');
      expect(src, f).not.toMatch(/@babylonjs|from ['"]\.\.\/client|\bdocument\.|\bwindow\./);
    }
  });
});

describe('troop spawn path', () => {
  it('troops never start by walking back into the plaza', () => {
    for (const team of [0, 1] as const) {
      for (const lane of [0, 1] as const) {
        const path = LANE_PATHS[team][lane];
        // every buildable spot in the plaza: the first waypoint must not be further from the lane exit than the troop is
        for (let y = 20; y <= 44; y += 2) {
          for (let x = 2; x <= 24; x += 2) {
            const sx = team === 0 ? x : MAP_W - x;
            const wp = entryWaypoint(team, lane, sx, y);
            const exit = path[1];
            const here = Math.hypot(exit.x - sx, exit.y - y);
            const via = Math.hypot(path[wp].x - sx, path[wp].y - y) + (wp === 0 ? Math.hypot(exit.x - path[0].x, exit.y - path[0].y) : 0);
            expect(via).toBeLessThanOrEqual(here * 1.6 + 0.01);
            // a troop in its lane's half heads straight for the lane, never back toward the Nexus first
            if ((lane === 0 && y < 27) || (lane === 1 && y > 37)) expect(wp).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
    // mid-field spawns (champion summons) head on down the lane, not back to base
    expect(entryWaypoint(0, 0, 80, LANE_Y[0] + 2.5)).toBeGreaterThanOrEqual(4);
  });
});

describe('champion progression', () => {
  it('shares experience and part of the bounty with nearby champions; a last hit pays in full', () => {
    const s = newMatch(3);
    const aaren = s.entityById.get(s.players[0].championEntity)!;
    aaren.x = 60;
    aaren.y = LANE_Y[0];
    const foe = spawnUnit(s, UNITS.clanspear, 1, 63, LANE_Y[0], 0);
    const gold = s.players[0].gold;
    kill(s, foe); // killed by something else: experience and a share of the bounty
    expect(aaren.champ!.xp).toBeGreaterThan(0);
    const share = s.players[0].gold - gold;
    expect(share).toBeGreaterThan(0);
    const xp = aaren.champ!.xp;
    const far = spawnUnit(s, UNITS.clanspear, 1, 60 + C.XP_RADIUS + 5, LANE_Y[0], 0);
    const before = s.players[0].gold;
    kill(s, far);
    expect(aaren.champ!.xp).toBe(xp);
    expect(s.players[0].gold).toBe(before);
    const lastHit = spawnUnit(s, UNITS.clanspear, 1, 62, LANE_Y[0], 0);
    lastHit.hp = 1;
    dealDamage(s, aaren, lastHit, 50, 'arcane', { fromChampion: true });
    expect(lastHit.alive).toBe(false);
    expect(s.players[0].gold - before).toBeGreaterThan(share);
    expect(s.players[0].stats.lastHits).toBe(1);
  });

  it('levels up into skill points, ultimate ranks and a talent at level 3', () => {
    const s = newMatch(4);
    const champ = s.entityById.get(s.players[0].championEntity)!;
    const hp = champ.maxHp;
    s.pending = [];
    queueCommand(s, { type: 'cast', player: 0, slot: 3, x: champ.x, y: champ.y, targetId: -1 });
    step(s);
    expect(s.rejected.at(-1)?.reason).toMatch(/level 4/);
    for (let i = 0; i < 400 && champ.champ!.level < 4; i++) {
      const u = spawnUnit(s, UNITS.clanspear, 1, champ.x + 1, champ.y, 0);
      kill(s, u);
    }
    expect(champ.champ!.level).toBe(4);
    expect(champ.maxHp).toBeGreaterThan(hp);
    expect(champ.champ!.skillPoints).toBe(3);
    expect(champ.champ!.talentPending).toBe(0);
    queueCommand(s, { type: 'skill_up', player: 0, slot: 3 });
    queueCommand(s, { type: 'skill_up', player: 0, slot: 0 });
    queueCommand(s, { type: 'skill_up', player: 0, slot: 0 });
    queueCommand(s, { type: 'skill_up', player: 0, slot: 0 }); // rank 4 needs level 6
    queueCommand(s, { type: 'talent_pick', player: 0, choice: 1 });
    step(s);
    expect(champ.champ!.ranks).toEqual([3, 1, 1, 1]);
    expect(champ.champ!.skillPoints).toBe(0);
    expect(champ.champ!.talents[0]).toBe(1);
  });
});

describe('playtest round 2', () => {
  const match = (players: MatchConfig['players'], mode?: MatchConfig['mode']) => createMatch({ seed: 9, players, mode });
  const kt = (bot = false): MatchConfig['players'] => [
    { faction: 'karrnath', champion: 'aaren', isBot: bot },
    { faction: 'talenta', champion: 'ruehnar', isBot: bot },
  ];

  it('puts each faction on its own home ground whatever the player order', () => {
    const s = match([kt()[1], kt()[0]]);
    expect(s.players[0].faction).toBe('talenta');
    expect(s.players[0].team).toBe(1); // the eastern camp
    expect(s.players[1].team).toBe(0); // the western flagstones
    const nexus = s.entities.find((e) => e.structureType === 'nexus' && e.team === 1)!;
    expect(nexus.faction).toBe('talenta');
    const champ = s.entityById.get(s.players[0].championEntity)!;
    expect(champ.x).toBeGreaterThan(MAP_W / 2);
  });

  it('queues a structure placed without the gold, and starts it once paid for', () => {
    const s = match(kt());
    const p = s.players[0];
    p.gold = 50;
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 10, cellY: 2, lane: 0 });
    step(s);
    expect(p.buildings).toHaveLength(1);
    expect(p.buildings[0].queued).toBe(true);
    expect(p.gold).toBe(50);
    p.gold = 400;
    step(s);
    expect(p.buildings[0].queued).toBe(false);
    expect(p.gold).toBe(250);
    expect(s.entityById.get(p.buildings[0].entityId)?.structureType).toBe('building');
  });

  it('raises the army cap with housing', () => {
    const s = match(kt());
    const p = s.players[0];
    expect(popCap(p)).toBe(C.POP_CAP);
    queueCommand(s, { type: 'build', player: 0, defId: 'legion_barracks', cellX: 10, cellY: 2, lane: 0 });
    for (let i = 0; i < C.sec(5); i++) step(s);
    expect(popCap(p)).toBe(C.POP_CAP + C.POP_PER_HOUSE);
  });

  it('lets enemies destroy a player structure once an inner gate is down, paying a bounty', () => {
    const s = match(kt());
    const p = s.players[0];
    queueCommand(s, { type: 'build', player: 0, defId: 'ossuary_forge', cellX: 10, cellY: 2, lane: 0 });
    step(s);
    const body = s.entityById.get(p.buildings[0].entityId)!;
    dealDamage(s, null, body, 1e6, 'siege');
    expect(body.alive).toBe(true); // walls up: out of reach
    const inner = s.entities.find((e) => e.structureType === 'gate' && e.team === p.team && e.gateOrder === 1 && e.gateLane === 0)!;
    const outer = s.entities.find((e) => e.structureType === 'gate' && e.team === p.team && e.gateOrder === 0 && e.gateLane === 0)!;
    kill(s, outer);
    kill(s, inner);
    const foeGold = s.players[1].gold;
    dealDamage(s, null, body, 1e6, 'siege');
    expect(body.alive).toBe(false);
    expect(p.buildings).toHaveLength(0);
    expect(s.players[1].gold).toBeGreaterThan(foeGold);
  });

  it('recalls the champion to the shrine, and damage interrupts it', () => {
    const s = match(kt());
    const champ = s.entityById.get(s.players[0].championEntity)!;
    champ.x = 70;
    champ.y = 30;
    champ.champ!.invulnerableUntil = 0;
    queueCommand(s, { type: 'recall', player: 0 });
    step(s);
    step(s);
    dealDamage(s, null, champ, 10, 'kinetic');
    for (let i = 0; i < C.RECALL_TICKS + 2; i++) step(s);
    expect(champ.x).toBeCloseTo(70, 0);
    queueCommand(s, { type: 'recall', player: 0 });
    for (let i = 0; i < C.RECALL_TICKS + 3; i++) step(s);
    expect(champ.x).toBeLessThan(20);
  });

  it('Commander mode: the champion is bought, stronger, and stays down until bought again', () => {
    const s = match(kt(), 'commander');
    const p = s.players[0];
    const champ = s.entityById.get(p.championEntity)!;
    expect(champ.alive).toBe(false);
    for (let i = 0; i < 40; i++) step(s);
    expect(champ.alive).toBe(false);
    p.gold = 1000;
    queueCommand(s, { type: 'summon_commander', player: 0 });
    step(s);
    expect(champ.alive).toBe(true);
    expect(p.gold).toBeLessThan(1000);
    expect(champ.maxHp).toBeGreaterThan(CHAMPIONS.aaren.hp * 1.5);
    kill(s, champ);
    for (let i = 0; i < C.sec(40); i++) step(s);
    expect(champ.alive).toBe(false);
  });

  it('marching troops never walk back to a waypoint they already passed', () => {
    const s = match(kt());
    const path = LANE_PATHS[0][0];
    const u = spawnUnit(s, UNITS.undying_legionary, 0, path[4].x + 6, path[4].y, 0);
    u.wp = 4;
    const x0 = u.x;
    for (let i = 0; i < 20; i++) step(s);
    expect(u.x).toBeGreaterThan(x0);
  });
});
