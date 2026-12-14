// The fixed-step simulation. One call to step() advances the match by one 20 Hz tick.
// Tick order: commands → income/construction → pulse spawns → statuses/zones → movement, targeting
// and attacks → collision → projectiles/delayed effects → cleanup → objectives → win state.
import { updateManifest } from './manifest';
import { castAbility, orderAttack, orderMove, orderStop, orderRecall, pickTalent, skillUp, summonCommander, updateChampion, updateZones } from './champions';
import { canTarget, tickStatuses } from './combat';
import { activateKeystone, buyDoctrine, isPulseTick, processEconomyCommand, resolveWorms, runPulse, updateConstruction, updateIncome } from './economy';
import { checkTimeCap, chooseAnchorBuff, updateAnchors } from './objectives';
import { updateRetinue } from './retinue';
import { SpatialHash } from './spatial';
import type { Command, Entity, MatchState } from './types';
import { applyGateBlocking, separate, updateDelayed, updateProjectiles, updateStructure, updateUnit } from './units';

const hashes = new WeakMap<MatchState, SpatialHash>();

function spatial(state: MatchState): SpatialHash {
  let h = hashes.get(state);
  if (!h) {
    h = new SpatialHash();
    hashes.set(state, h);
  }
  return h;
}

export function queueCommand(state: MatchState, cmd: Command): void {
  state.pending.push(cmd);
}

function applyCommand(state: MatchState, hash: SpatialHash, cmd: Command): string | null {
  const p = state.players[cmd.player];
  if (!p) return 'unknown player';
  const champ = state.entityById.get(p.championEntity)!;
  switch (cmd.type) {
    case 'build':
    case 'sell':
    case 'upgrade':
    case 'set_lane':
    case 'pause_building':
    case 'tier_unlock':
    case 'armory':
      return processEconomyCommand(state, cmd);
    case 'move':
      if (!champ.alive) return 'champion is dead';
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return 'invalid position';
      orderMove(state, champ, cmd.x, cmd.y, cmd.queue);
      return null;
    case 'attack': {
      if (!champ.alive) return 'champion is dead';
      const t = state.entityById.get(cmd.targetId);
      if (!t || !canTarget(state, champ, t)) return 'invalid target';
      orderAttack(champ, t.id);
      return null;
    }
    case 'stop':
      if (!champ.alive) return 'champion is dead';
      orderStop(champ);
      return null;
    case 'cast':
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return 'invalid position';
      return castAbility(state, hash, champ, cmd.slot, cmd.x, cmd.y, cmd.targetId);
    case 'talent_pick':
      return pickTalent(champ, cmd.choice);
    case 'skill_up':
      return skillUp(champ, cmd.slot);
    case 'doctrine_buy':
      return buyDoctrine(state, p, cmd.id);
    case 'activate_keystone':
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return 'invalid position';
      return activateKeystone(state, p, cmd.x, cmd.y);
    case 'anchor_buff':
      return chooseAnchorBuff(state, p.team, cmd.choice);
    case 'recall':
      return orderRecall(state, champ);
    case 'summon_commander':
      return summonCommander(state, p, champ);
    default:
      return 'unknown command';
  }
}

export function step(state: MatchState): void {
  if (state.result) return;
  state.events = [];
  const hash = spatial(state);

  for (const e of state.entities) {
    e.px = e.x;
    e.py = e.y;
  }

  // 1. Accepted commands
  hash.rebuild(state.entities);
  const pending = state.pending;
  state.pending = [];
  for (const cmd of pending) {
    const err = applyCommand(state, hash, cmd);
    if (err) state.rejected.push({ tick: state.tick, cmd, reason: err });
    else state.commandLog.push({ tick: state.tick, cmd });
  }
  if (state.rejected.length > 200) state.rejected.splice(0, state.rejected.length - 200);

  // 2. Income, construction and tiers
  updateIncome(state);
  updateConstruction(state);
  updateRetinue(state);

  // 3. Reinforcement pulse
  if (isPulseTick(state.tick)) runPulse(state);

  // 4. Statuses, zones, behaviour
  hash.rebuild(state.entities);
  for (const e of state.entities) if (e.alive) tickStatuses(state, e);
  updateZones(state, hash);
  updateManifest(state);
  const gates: Entity[] = [];
  for (const e of state.entities) if (e.structureType === 'gate' && e.alive) gates.push(e);
  // Iterate over a snapshot: summons spawned mid-tick act from the next tick.
  const actors = state.entities.slice();
  for (const e of actors) {
    if (e.kind === 'champion') updateChampion(state, hash, e);
    else if (!e.alive) continue;
    else if (e.kind === 'unit') updateUnit(state, hash, e);
    else updateStructure(state, hash, e);
  }

  // 5. Collision and gate blocking
  separate(state, hash);
  for (const e of state.entities) if (e.alive && e.kind === 'unit' && e.escort === undefined) applyGateBlocking(gates, e);

  // 6. Projectiles and delayed effects
  hash.rebuild(state.entities);
  updateProjectiles(state, hash);
  resolveWorms(state, hash);
  updateDelayed(state, hash);

  // 7. Cleanup (champions persist while dead)
  // Dead troops and destroyed or sold player structures leave; champions, gates, towers and the Nexus stay.
  if (state.entities.some((e) => !e.alive && (e.kind === 'unit' || e.structureType === 'building'))) {
    state.entities = state.entities.filter((e) => {
      if (e.alive || e.kind === 'champion' || (e.kind === 'structure' && e.structureType !== 'building')) return true;
      state.entityById.delete(e.id);
      return false;
    });
  }

  // 8. Objectives and win state
  updateAnchors(state);
  checkTimeCap(state);
  state.tick++;
}

/** Deterministic digest of gameplay-relevant state, for replay/determinism checks. */
export function stateHash(state: MatchState): string {
  let h = 2166136261 >>> 0;
  const mix = (n: number) => {
    const v = Math.round(n * 1000) | 0;
    h ^= v & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (v >>> 8) & 0xffffff;
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix(state.tick);
  mix(state.rngState);
  if (state.manifest) {
    mix(state.manifest.site);
    mix(state.manifest.openTick);
    mix(state.manifestPlanes.length);
  }
  for (const e of state.entities) {
    mix(e.id);
    mix(e.x);
    mix(e.y);
    mix(e.hp);
    mix(e.alive ? 1 : 0);
  }
  for (const p of state.players) {
    mix(p.gold);
    mix(p.tier);
    mix(p.buildings.length);
  }
  return h.toString(16).padStart(8, '0');
}
