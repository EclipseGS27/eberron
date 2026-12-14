import { BUILDINGS, CHAMPIONS, UNITS, type UnitDef } from '../content';
import * as C from './constants';
import { CHAMPION_SPAWN, GATE_X, LANE_Y, NEXUS_POS, TOWER_POS, entryWaypoint } from './map';
import type { Entity, Lane, MatchConfig, MatchState, Player, Team, TeamState } from './types';

function baseEntity(state: MatchState, partial: Partial<Entity> & Pick<Entity, 'kind' | 'defId' | 'team' | 'x' | 'y'>): Entity {
  const e: Entity = {
    id: state.nextId++,
    owner: -1,
    faction: 'neutral',
    px: partial.x,
    py: partial.y,
    facing: partial.team === 0 ? 0 : Math.PI,
    radius: 0.5,
    alive: true,
    hp: 1,
    maxHp: 1,
    armor: 'light',
    role: 'structure',
    damage: 0,
    damageType: 'kinetic',
    attackInterval: C.sec(1),
    attackCd: 0,
    range: 0,
    aggro: 0,
    speed: 0,
    targetId: -1,
    targetLockUntil: 0,
    lane: 0,
    wp: 0,
    slot: 0,
    statuses: [],
    shields: [],
    summoned: false,
    construct: false,
    pop: 0,
    upgradeLevel: 0,
    spawnTick: state.tick,
    expireTick: -1,
    lastAttackTick: -9999,
    lastHitTick: -9999,
    lastCombatTick: -9999,
    marchStartTick: state.tick,
    momentum: false,
    attackCount: 0,
    abilityReadyAt: 0,
    chargeTargetId: -1,
    moving: false,
    ...partial,
  };
  state.entities.push(e);
  state.entityById.set(e.id, e);
  return e;
}

export function aggroFor(range: number): number {
  return Math.max(range + 2.5, 6.5);
}

export function spawnUnit(
  state: MatchState,
  def: UnitDef,
  owner: number,
  x: number,
  y: number,
  lane: Lane,
  opts: { upgradeLevel?: number; summoned?: boolean; lifetimeTicks?: number } = {},
): Entity {
  const player = state.players[owner];
  const lvl = opts.upgradeLevel ?? 0;
  const mult = 1 + C.UPGRADE_BONUS * lvl;
  // Armory research applies to wave troops (not champion summons).
  const arm = opts.summoned ? { weapons: 0, armor: 0 } : player.armory;
  const hp = Math.round(def.hp * mult * (1 + C.ARMORY_HP * arm.armor));
  const e = baseEntity(state, {
    kind: 'unit',
    defId: def.id,
    team: player.team,
    owner,
    faction: player.faction,
    x,
    y,
    radius: def.radius,
    hp,
    maxHp: hp,
    armor: def.armor,
    role: def.role,
    damage: def.damage * mult * (1 + C.ARMORY_DAMAGE * arm.weapons),
    damageType: def.damageType,
    attackInterval: C.sec(def.interval),
    attackCd: C.sec(0.3),
    range: def.range,
    aggro: aggroFor(def.range),
    speed: def.speed,
    lane,
    wp: entryWaypoint(player.team, lane, x, y),
    slot: 0,
    summoned: opts.summoned ?? false,
    construct: def.construct,
    pop: def.pop,
    upgradeLevel: lvl,
    expireTick: opts.lifetimeTicks ? state.tick + opts.lifetimeTicks : -1,
    abilityReadyAt: state.tick + (def.ability && 'every' in def.ability ? C.sec(def.ability.every * 0.5) : 0),
  });
  state.events.push({ t: 'spawn', id: e.id });
  return e;
}

export function spawnChampion(state: MatchState, playerIdx: number): Entity {
  const p = state.players[playerIdx];
  const def = CHAMPIONS[p.champion];
  const pos = CHAMPION_SPAWN[p.team];
  const e = baseEntity(state, {
    kind: 'champion',
    defId: def.id,
    team: p.team,
    owner: playerIdx,
    faction: p.faction,
    x: pos.x,
    y: pos.y,
    radius: 0.6,
    hp: def.hp,
    maxHp: def.hp,
    armor: 'hero',
    role: 'champion',
    damage: def.damagePerHit,
    damageType: def.damageType,
    attackInterval: C.sec(def.attackInterval),
    range: def.range,
    aggro: 6.5,
    speed: def.speed,
    champ: {
      defId: def.id,
      player: playerIdx,
      level: 1,
      cooldowns: [0, 0, 0, 0],
      order: { type: 'idle' },
      queue: [],
      idleX: pos.x,
      idleY: pos.y,
      respawnAt: 0,
      invulnerableUntil: C.SPAWN_INVULN,
      xp: 0,
      ranks: [1, 1, 1, 0],
      skillPoints: 0,
      talents: [-1, -1, -1, -1],
      talentPending: -1,
      gadgetCount: 0,
      workshopReady: false,
      workshopLastTick: -99999,
      spearUntil: 0,
      griffon: { x: pos.x - 1, y: pos.y - 1, px: pos.x - 1, py: pos.y - 1, strikeReadyAt: 0, diveUntil: 0, diveX: 0, diveY: 0 },
      anchorChannelStart: -1,
      castFlashUntil: 0,
      lastCastSlot: -1,
      lastCastTick: -9999,
      deaths: 0,
    },
  });
  p.championEntity = e.id;
  return e;
}

function spawnStructures(state: MatchState, team: Team): void {
  const nexus = NEXUS_POS[team];
  baseEntity(state, {
    kind: 'structure',
    structureType: 'nexus',
    defId: 'nexus',
    team,
    x: nexus.x,
    y: nexus.y,
    radius: 3,
    hp: C.NEXUS_HP,
    maxHp: C.NEXUS_HP,
    armor: 'structure',
    damage: C.NEXUS_DAMAGE,
    damageType: 'kinetic',
    attackInterval: C.sec(1.2),
    range: 9,
    aggro: 9,
  });
  for (const lane of [0, 1] as Lane[]) {
    for (const order of [0, 1]) {
      const hp = order === 0 ? C.OUTER_GATE_HP : C.INNER_GATE_HP;
      baseEntity(state, {
        kind: 'structure',
        structureType: 'gate',
        defId: order === 0 ? 'outer_gate' : 'inner_gate',
        team,
        x: GATE_X[team][order],
        y: LANE_Y[lane],
        radius: 1.2,
        hp,
        maxHp: hp,
        armor: 'structure',
        gateLane: lane,
        gateOrder: order,
        lane,
      });
    }
    for (const order of [0, 1]) {
      const tp = TOWER_POS[team][lane][order];
      baseEntity(state, {
        kind: 'structure',
        structureType: 'tower',
        defId: 'tower',
        team,
        x: tp.x,
        y: tp.y,
        radius: 1.1,
        hp: C.TOWER_HP,
        maxHp: C.TOWER_HP,
        armor: 'structure',
        damage: C.TOWER_DAMAGE,
        damageType: 'kinetic',
        attackInterval: C.sec(1),
        range: C.TOWER_RANGE,
        aggro: C.TOWER_RANGE,
        lane,
        gateLane: lane,
        gateOrder: order,
      });
    }
  }
}

function newTeam(): TeamState {
  return { buffKind: null, reinforceNext: false, buffUntil: 0, pendingBuffChoice: -1, anchorsCaptured: 0, gatesLost: 0 };
}

export function createMatch(config: MatchConfig): MatchState {
  if (config.players.length !== 2) throw new Error('The vertical slice supports exactly 2 players (1v1).');
  const state: MatchState = {
    tick: 0,
    seed: config.seed,
    rngState: config.seed | 0,
    nextId: 1,
    entities: [],
    entityById: new Map(),
    projectiles: [],
    delayed: [],
    zones: [],
    anchors: [],
    manifestEnabled: !!config.manifestZones,
    manifest: null,
    nextManifestTick: C.ZONE_FIRST,
    manifestPlanes: [],
    manifestLastSite: -1,
    players: [],
    teams: [newTeam(), newTeam()],
    pending: [],
    commandLog: [],
    rejected: [],
    events: [],
    result: null,
    nextAnchorTick: C.ANCHOR_FIRST,
    anchorSide: 0,
  };
  config.players.forEach((pc, i) => {
    const p: Player = {
      index: i,
      team: i as Team,
      faction: pc.faction,
      champion: pc.champion,
      championEntity: -1,
      isBot: pc.isBot,
      botDifficulty: pc.botDifficulty ?? 'normal',
      gold: C.STARTING_GOLD,
      tier: 1,
      buildings: [],
      soulCharges: 0,
      soulDeaths: 0,
      keystoneReadyAt: 0,
      armory: { weapons: 0, armor: 0 },
      retinue: [],
      doctrines: [],
      doctrinePending: -1,
      stats: {
        goldSpent: 0,
        goldEarned: 0,
        unitsSpawned: 0,
        unitsLost: 0,
        troopDamage: 0,
        championDamage: 0,
        healing: 0,
        shielding: 0,
        structureDamage: 0,
        anchorsCaptured: 0,
        capSkipped: 0,
        lastHits: 0,
      },
    };
    state.players.push(p);
  });
  spawnStructures(state, 0);
  spawnStructures(state, 1);
  state.players.forEach((p) => spawnChampion(state, p.index));
  return state;
}

export function getEntity(state: MatchState, id: number): Entity | undefined {
  const e = state.entityById.get(id);
  return e && e.alive ? e : undefined;
}

export function unitDef(id: string): UnitDef {
  const d = UNITS[id];
  if (!d) throw new Error(`Unknown unit ${id}`);
  return d;
}

export function popUsed(state: MatchState, player: number): number {
  let n = 0;
  for (const e of state.entities) if (e.alive && e.kind === 'unit' && e.owner === player) n += e.pop;
  return n;
}

export function incomePerSecond(p: Player): number {
  const n = p.buildings.filter((b) => b.completed && BUILDINGS[b.defId].kind === 'income').length;
  const per = C.INCOME_BUILDING_BONUS + (p.doctrines.includes('t_caravans') ? 0.75 : 0);
  return C.BASE_INCOME + per * n;
}

/** Does the player who owns this entity have a doctrine? */
export function hasDoctrine(state: MatchState, owner: number, id: string): boolean {
  return owner >= 0 && state.players[owner].doctrines.includes(id);
}
