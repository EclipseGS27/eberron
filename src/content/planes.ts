// The planes a Manifest Zone can open onto (docs/MANIFEST_ZONES.md). Each row is a set of modifiers the sim
// applies to troops and champions of BOTH teams standing inside the zone; structures are never affected.
export type PlaneId = 'fernia' | 'risia' | 'irian' | 'mabar' | 'shavarath' | 'lamannia' | 'daanvi' | 'thelanis';

export interface PlaneDef {
  id: PlaneId;
  plane: string; // the plane's name
  name: string; // what the zone is called on the map
  color: string;
  dps?: number; // damage per second to everything inside
  healPct?: number; // fraction of max HP healed per second
  regenPct?: number; // fraction of max HP regenerated per second by troops that haven't attacked for 2s
  damageOut?: number; // +fraction damage dealt
  damageIn?: number; // +fraction damage taken
  moveSpeed?: number; // +fraction (negative slows)
  attackSpeed?: number;
  range?: number; // +fraction attack range (min 1.5)
  rangedDamage?: number; // +fraction damage of ranged attacks fired from inside
  lifesteal?: number;
  noControl?: boolean; // slows and stuns can't be applied
  flatten?: boolean; // damage-type multipliers move halfway to 1.0
  abilityDamage?: number; // +fraction champion ability damage
  killGold?: number; // gold to the killer's owner per troop killed inside
  deathGoldToFoe?: number; // gold to the opponent per troop of yours dying inside
  effect: string; // one-line rules text
  favours: string;
  highSwing: boolean; // eligible for the sudden-death zone
}

export const PLANES: Record<PlaneId, PlaneDef> = {
  fernia: { id: 'fernia', plane: 'Fernia', name: 'Burning Ground', color: '#ff6a2a', dps: 18, damageOut: 0.2,
    effect: 'everything inside burns for 18/s; damage dealt +20%', favours: 'short, brutal fights and tanky melee', highSwing: true },
  risia: { id: 'risia', plane: 'Risia', name: 'Frozen Ford', color: '#8fd8ff', moveSpeed: -0.35, attackSpeed: -0.2,
    effect: 'move speed −35%, attack speed −20%', favours: 'ranged lines and artillery holding the far side', highSwing: true },
  irian: { id: 'irian', plane: 'Irian', name: 'Dawnlight', color: '#fff1b0', healPct: 0.02,
    effect: 'everyone inside heals 2% of max HP per second', favours: 'high-HP armies that fight longest', highSwing: false },
  mabar: { id: 'mabar', plane: 'Mabar', name: 'Gloom', color: '#8a5cc8', range: -0.3, lifesteal: 0.2,
    effect: 'attack range −30%; 20% lifesteal for everyone', favours: 'melee rushes and divers', highSwing: true },
  shavarath: { id: 'shavarath', plane: 'Shavarath', name: 'Warfield', color: '#d23a3a', damageOut: 0.25, damageIn: 0.25, killGold: 3,
    effect: 'damage dealt and taken +25%; every kill inside pays 3 gold', favours: 'whoever has the bigger army right now', highSwing: true },
  lamannia: { id: 'lamannia', plane: 'Lamannia', name: 'Overgrowth', color: '#5fbf4a', rangedDamage: -0.3, regenPct: 0.015,
    effect: 'ranged attacks from inside deal −30%; troops out of combat regrow 1.5% HP/s', favours: 'melee and beasts', highSwing: false },
  daanvi: { id: 'daanvi', plane: 'Daanvi', name: 'Lawful Ground', color: '#d4a84a', noControl: true, flatten: true,
    effect: 'no slows or stuns; damage-type counters count half', favours: 'armies losing the counter matchup', highSwing: false },
  thelanis: { id: 'thelanis', plane: 'Thelanis', name: 'Fey Bargain', color: '#9fe8c8', abilityDamage: 0.4, deathGoldToFoe: 4,
    effect: 'champion abilities deal +40%; each troop dying inside pays its enemy 4 gold', favours: 'champion play', highSwing: false },
};

export const PLANE_IDS = Object.keys(PLANES) as PlaneId[];
