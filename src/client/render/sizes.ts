// How big each model is drawn. The GLBs share one authoring scale (a human is about 2 units tall), so troops and
// champions are drawn at that scale times MODEL_SCALE, with a small per-unit adjustment, which keeps their sizes
// relative to each other. (Sizing every model to a height per role made flat models like the drones and the turret
// many times wider than a person.) Structures are sized by height or footprint in world units.
// Check changes with the lineup tool: npm run dev, then open /tools/lineup/.

/** World units per model unit for troops and champions. */
export const MODEL_SCALE = 1.65;

/** Per-unit multiplier on MODEL_SCALE. */
const UNIT_SCALE: Record<string, number> = {
  undying_legionary: 1.15,
  arcbolt_drone: 1.3,
  augmented_death_knight: 1.1,
  harmony_technician: 1.3, // repair_drone model
  obsidian_artillery: 1.1,
  rhodar_colossus: 1.15,
  clanspear: 1,
  raptor_scout: 1,
  horncrest_charger: 1.1,
  tribal_mender: 1.15,
  storm_rider: 0.85, // griffon model
  tyrant_beast: 0.95,
  aaren_turret: 1.2,
};

/** Scale factor (world units per model unit) for a troop or summon. */
export const unitScale = (defId: string): number => MODEL_SCALE * (UNIT_SCALE[defId] ?? 1);

/** The same adjustment by model file, for Holdfast fighters and creatures that reuse troop and creature models. */
const MODEL_ADJUST: Record<string, number> = {
  undying_legionary: 1.15,
  arcbolt_drone: 1.3,
  augmented_death_knight: 1.1,
  repair_drone: 1.3,
  obsidian_artillery: 1.1,
  rhodar_colossus: 1.15,
  horncrest_charger: 1.1,
  tribal_mender: 1.15,
  griffon: 0.85,
  tyrant_beast: 0.95,
};

/** Holdfast units: the model's usual size times the unit's own relative scale (upgrades and bosses are bigger). */
export const modelScaleFor = (model: string, relative = 1): number => MODEL_SCALE * (MODEL_ADJUST[model] ?? 1) * relative;

/** Champions are drawn to one height, a head taller than infantry, so they stand out in a crowd. */
export const CHAMPION_HEIGHT = 4.0;

/** Ruehnar's griffon companion and Aaren's repair drone, as scale factors. */
export const GRIFFON_COMPANION_SCALE = MODEL_SCALE * 0.62;
export const REPAIR_DRONE_SCALE = MODEL_SCALE * 0.8;

/** Player buildings: footprint width per grid cell of building size (a cell is 1.5 units). */
export const BUILDING_FOOTPRINT = 1.65;

export const STRUCTURE_SIZE = {
  nexus: 8.4, // footprint width
  tower: 5.6, // height
  gateOuter: 8.8, // width: must span the lane walls
  gateInner: 9.4,
  anchor: 4.6, // width
  shieldProjector: 1.6, // height
};

/** Flying troops float this high (world units) and bob gently. */
export const HOVER: Record<string, number> = {
  arcbolt_drone: 1.1,
  harmony_technician: 1.2,
};

/** Hover height by model, for Holdfast units. */
export const HOVER_BY_MODEL: Record<string, number> = {
  arcbolt_drone: 1.1,
  repair_drone: 1.2,
  screech_harpy: 1.6,
  griffon: 1.4,
};
