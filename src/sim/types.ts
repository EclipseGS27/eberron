// Pure simulation types. Nothing in src/sim may import Babylon, DOM or networking code.

export type Team = 0 | 1;
export type Lane = 0 | 1; // 0 = north, 1 = south
export type FactionId = 'karrnath' | 'talenta';
export type ChampionId = 'aaren' | 'ruehnar';
export type DamageType = 'kinetic' | 'arcane' | 'siege' | 'true';
export type ArmorType = 'light' | 'heavy' | 'structure' | 'hero' | 'warded';
export type Role = 'infantry' | 'skirmisher' | 'vanguard' | 'artillery' | 'caster' | 'support' | 'monster';
export type EntityKind = 'unit' | 'champion' | 'structure';
export type StructureType = 'nexus' | 'gate' | 'tower' | 'building';

export interface Vec2 {
  x: number;
  y: number;
}

/** A timed modifier. Statuses with the same key refresh instead of stacking. */
export interface Status {
  key: string;
  until: number; // tick at which it expires (exclusive)
  slow?: number; // fraction of movement removed (0.3 = 30% slow). Slows do not stack: strongest wins.
  attackSpeed?: number; // additive attack-speed bonus (negative = slowed attacks)
  moveSpeed?: number; // additive movement bonus
  damageOut?: number; // additive outgoing damage bonus
  mitigation?: number; // additive incoming damage reduction, clamped globally
  stun?: boolean;
  healPerTick?: number; // heal over time
  sourceId?: number;
}

export interface Shield {
  key: string;
  amount: number;
  until: number;
}

export interface ChampionState {
  defId: ChampionId;
  player: number;
  level: number;
  cooldowns: [number, number, number, number]; // ticks remaining for abilities 1-4
  order: ChampionOrder;
  queue: Vec2[];
  idleX: number; // leash point for idle auto-attacks
  idleY: number;
  respawnAt: number; // tick; meaningful while dead
  invulnerableUntil: number;
  /** Experience toward the next level (resets on level up). */
  xp: number;
  /** Ability ranks: basics start at 1, the ultimate at 0 (learned from level 4). */
  ranks: [number, number, number, number];
  skillPoints: number;
  talents: [number, number, number, number]; // one tier every 3 levels; -1 = not chosen, 0/1 = choice index
  talentPending: number; // index of talent tier awaiting choice, -1 none
  // Aaren
  gadgetCount: number;
  workshopReady: boolean;
  workshopLastTick: number;
  // Ruehnar
  spearUntil: number;
  griffon: { x: number; y: number; px: number; py: number; strikeReadyAt: number; diveUntil: number; diveX: number; diveY: number };
  // Shared
  anchorChannelStart: number; // -1 when not channelling
  castFlashUntil: number;
  lastCastSlot: number;
  lastCastTick: number;
  deaths: number;
  /** Strength multiplier (HP, damage, abilities): 1, higher in Commander and Duo modes. */
  power: number;
  /** Recall to the shrine: the tick the channel started (-1 when not recalling). */
  recallStart: number;
}

export type ChampionOrder =
  | { type: 'idle' }
  | { type: 'move'; x: number; y: number }
  | { type: 'attack'; targetId: number };

export interface Entity {
  id: number;
  /** The plane of the open Manifest Zone this entity stands in (troops and champions only). */
  plane?: import('../content/planes').PlaneId;
  kind: EntityKind;
  defId: string;
  team: Team;
  owner: number; // player index, -1 for team-owned structures
  faction: FactionId | 'neutral';
  x: number;
  y: number;
  px: number; // previous tick position, for render interpolation
  py: number;
  facing: number; // radians, 0 = +x
  radius: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  armor: ArmorType;
  role: Role | 'champion' | 'structure';
  // Attack
  damage: number;
  damageType: DamageType;
  attackInterval: number; // ticks
  attackCd: number; // ticks remaining
  range: number;
  aggro: number;
  speed: number; // units per second
  targetId: number;
  targetLockUntil: number;
  // Lane behaviour (troops)
  lane: Lane;
  wp: number;
  slot: number; // lateral offset in lane formation
  // Modifiers
  statuses: Status[];
  shields: Shield[];
  // Bookkeeping
  summoned: boolean;
  construct: boolean;
  pop: number;
  upgradeLevel: number;
  spawnTick: number;
  expireTick: number; // -1 = never
  lastAttackTick: number;
  lastHitTick: number;
  lastCombatTick: number;
  marchStartTick: number;
  momentum: boolean; // Talenta Pack Momentum primed
  attackCount: number;
  abilityReadyAt: number; // unit special-ability timer
  chargeTargetId: number; // horncrest: target already charged
  risen?: boolean; // Undying Oath: already rose once
  doctrineReadyAt?: number; // doctrine-granted ability timer (Seismic Stomp)
  moving: boolean;
  structureType?: StructureType;
  gateLane?: Lane;
  gateOrder?: number; // 0 = outer, 1 = inner
  champ?: ChampionState;
  /** Retinue troop: the champion entity it follows (undefined for lane troops). */
  escort?: number;
  /** Where a lane troop left its march to chase a target; it gives up a chase that drags it too far back. */
  leashX?: number;
  leashY?: number;
  /** A target given up on (out-chased), ignored until ignoreUntil. */
  ignoreId?: number;
  ignoreUntil?: number;
  /** Player structure (structureType 'building'): the Building it stands for. */
  buildingId?: number;
  /** Holdfast: a flying creature. Only ranged attackers can hit it. */
  flying?: boolean;
}

export interface Building {
  id: number;
  defId: string;
  cellX: number;
  cellY: number;
  lane: Lane;
  level: number;
  startTick: number;
  doneTick: number;
  completed: boolean;
  paused: boolean;
  invested: number; // gold spent on purchase + upgrades
  lastSpawnTick: number;
  /** Queued: placed without the gold for it; construction starts (and the gold is spent) once it can be paid. */
  queued: boolean;
  /** The structure entity enemies can attack (-1 while queued). */
  entityId: number;
}

export interface PlayerStats {
  goldSpent: number;
  goldEarned: number;
  unitsSpawned: number;
  unitsLost: number;
  troopDamage: number;
  championDamage: number;
  healing: number;
  shielding: number;
  structureDamage: number;
  anchorsCaptured: number;
  capSkipped: number;
  lastHits: number;
}

export interface Player {
  index: number;
  team: Team;
  faction: FactionId;
  champion: ChampionId;
  championEntity: number;
  isBot: boolean;
  botDifficulty: BotDifficulty;
  gold: number;
  tier: number; // 1..3
  buildings: Building[];
  soulCharges: number;
  soulDeaths: number;
  keystoneReadyAt: number;
  /** Doctrine ids bought so far, at the Nexus. */
  doctrines: string[];
  /** Armory research: army-wide weapon / armor levels (0..3). */
  armory: { weapons: number; armor: number };
  /** Commander mode: the champion fights on its own and is summoned with gold. */
  commander: boolean;
  /** Commander mode: earliest tick the commander can be summoned again (after a death). */
  commanderReadyAt: number;
  /** Champion strength multiplier (HP, damage, ability power): 1, more in Commander and Duo modes. */
  heroPower: number;
  /** Champion retinue slots: which troop, its entity (-1 none) and when a fallen one returns. */
  retinue: { defId: string; entityId: number; respawnAt: number }[];
  stats: PlayerStats;
}

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export interface Projectile {
  id: number;
  team: Team;
  sourceId: number;
  owner: number;
  targetId: number;
  x: number;
  y: number;
  px: number;
  py: number;
  speed: number;
  damage: number;
  damageType: DamageType;
  visual: string;
  fromChampion: boolean;
  isAbility: boolean;
  chain: number; // remaining extra chain targets
  chainFactor: number;
  hitIds: number[];
  splash: number;
  applySlow?: { value: number; ticks: number };
}

export interface DelayedEffect {
  id: number;
  at: number;
  team: Team;
  sourceId: number;
  owner: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  damageType: DamageType;
  kind: string;
  fromChampion: boolean;
  isAbility: boolean;
  slow?: { value: number; ticks: number };
  stun?: number; // ticks
  hitsStructures: boolean;
}

export type ZoneKind = 'shield_projector' | 'tapestry_array' | 'overclock';

export interface Zone {
  id: number;
  kind: ZoneKind;
  team: Team;
  owner: number;
  sourceId: number;
  x: number;
  y: number;
  radius: number;
  start: number;
  until: number;
  amount: number;
  touched: number[]; // entity ids already affected (projector: once per entry)
  nextPulse: number;
  /** Talent variant: projector re-pulses, array zaps enemies. */
  variant?: 'pulse' | 'zap';
}

export interface Anchor {
  id: number;
  x: number;
  y: number;
  radius: number;
  spawnTick: number;
  despawnTick: number;
  channelTeam: Team | -1;
  channelChampion: number;
  channelStart: number;
  active: boolean;
}

export interface TeamState {
  buffKind: 'attack' | null;
  /** War-horn blessing: every production structure sends one extra troop on the next wave. */
  reinforceNext: boolean;
  buffUntil: number;
  pendingBuffChoice: number; // tick deadline, -1 none
  anchorsCaptured: number;
  gatesLost: number;
}

export type GameEvent =
  | { t: 'attack'; from: number; to: number; ranged: boolean }
  | { t: 'hit'; id: number; amount: number; x: number; y: number; ability: boolean }
  | { t: 'heal'; id: number; amount: number }
  | { t: 'shield'; id: number; amount: number }
  | { t: 'death'; id: number; x: number; y: number; defId: string; team: Team; kind: EntityKind }
  | { t: 'spawn'; id: number }
  | { t: 'cast'; id: number; slot: number; ability: string; x: number; y: number; tx: number; ty: number }
  | { t: 'telegraph'; x: number; y: number; radius: number; ticks: number; team: Team; kind: string }
  | { t: 'impact'; x: number; y: number; radius: number; kind: string; team: Team }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; kind: string; team: Team }
  | { t: 'cone'; x: number; y: number; dir: number; range: number; halfAngle: number; kind: string; team: Team }
  | { t: 'chain'; from: number; to: number }
  | { t: 'griffon_strike'; champ: number; target: number }
  | { t: 'gate_down'; id: number; team: Team; lane: Lane; order: number }
  | { t: 'structure_down'; id: number; team: Team; x: number; y: number; kind: 'gate' | 'tower'; chip: number }
  | { t: 'keystone'; team: Team; faction: FactionId; x: number; y: number }
  | { t: 'armory'; player: number; kind: 'weapons' | 'armor'; level: number }
  | { t: 'doctrine'; player: number; id: string }
  | { t: 'risen'; id: number }
  | { t: 'anchor_spawn'; x: number; y: number }
  | { t: 'anchor_captured'; team: Team }
  | { t: 'anchor_expired' }
  | { t: 'zone_warning' }
  | { t: 'zone_open' }
  | { t: 'zone_surge' }
  | { t: 'zone_close' }
  | { t: 'building_done'; player: number; buildingId: number }
  | { t: 'building_lost'; player: number; defId: string; x: number; y: number; bounty: number }
  | { t: 'commander'; player: number; x: number; y: number }
  | { t: 'pulse'; tick: number }
  | { t: 'level_up'; id: number; level: number }
  | { t: 'bounty'; player: number; gold: number; x: number; y: number }
  | { t: 'message'; text: string; team: Team | -1 }
  | { t: 'match_end'; winner: Team | -1; reason: string };

export type Command =
  | { type: 'build'; player: number; defId: string; cellX: number; cellY: number; lane: Lane }
  | { type: 'sell'; player: number; buildingId: number }
  | { type: 'upgrade'; player: number; buildingId: number }
  | { type: 'set_lane'; player: number; buildingId: number; lane: Lane }
  | { type: 'pause_building'; player: number; buildingId: number; paused: boolean }
  | { type: 'tier_unlock'; player: number }
  | { type: 'armory'; player: number; kind: 'weapons' | 'armor' }
  | { type: 'move'; player: number; x: number; y: number; queue: boolean }
  | { type: 'attack'; player: number; targetId: number }
  | { type: 'stop'; player: number }
  | { type: 'cast'; player: number; slot: number; x: number; y: number; targetId: number }
  | { type: 'talent_pick'; player: number; choice: number }
  | { type: 'skill_up'; player: number; slot: number }
  | { type: 'doctrine_buy'; player: number; id: string }
  | { type: 'activate_keystone'; player: number; x: number; y: number }
  | { type: 'anchor_buff'; player: number; choice: AnchorChoice }
  | { type: 'recall'; player: number }
  | { type: 'summon_commander'; player: number }
  | import('./holdfast/types').HfCommand;

export type AnchorChoice = 'attack' | 'reinforce';

export interface MatchConfig {
  seed: number;
  players: Array<{ faction: FactionId; champion: ChampionId; isBot: boolean; botDifficulty?: BotDifficulty }>;
  /** Manifest Zones (a main-menu option, off by default). */
  manifestZones?: boolean;
  /** Classic (you steer your champion), Commander (your champion fights on its own and is summoned with gold),
   * or Duo (two people share a side: one steers the champion, one builds; champions are much stronger). */
  mode?: GameMode;
  /** Duo against the computer: which half of your side you play (the computer plays the other). Client only. */
  duoRole?: 'hero' | 'base';
}

export type GameMode = 'classic' | 'commander' | 'duo' | 'holdfast';

export interface ManifestZone {
  plane: import('../content/planes').PlaneId;
  site: number; // index into MANIFEST_SITES
  x: number;
  y: number;
  warnTick: number;
  openTick: number;
  surgeTick: number;
  closeTick: number;
}

export interface MatchResult {
  winner: Team | -1;
  reason: string;
  tick: number;
}

export interface MatchState {
  tick: number;
  seed: number;
  rngState: number;
  nextId: number;
  entities: Entity[];
  entityById: Map<number, Entity>;
  projectiles: Projectile[];
  delayed: DelayedEffect[];
  zones: Zone[];
  anchors: Anchor[];
  manifestEnabled: boolean;
  /** The zone being announced or open, if any. */
  manifest: ManifestZone | null;
  nextManifestTick: number; // when the next zone opens (its warning comes ZONE_WARNING earlier)
  manifestPlanes: import('../content/planes').PlaneId[]; // planes used so far (no repeats)
  manifestLastSite: number;
  players: Player[];
  teams: [TeamState, TeamState];
  pending: Command[];
  commandLog: Array<{ tick: number; cmd: Command }>;
  rejected: Array<{ tick: number; cmd: Command; reason: string }>;
  events: GameEvent[];
  result: MatchResult | null;
  nextAnchorTick: number;
  anchorSide: number;
  mode: GameMode;
  /** Holdfast mode state (lane defense). Absent in the Castle Fight modes. */
  hf?: import('./holdfast/types').HfState;
}
