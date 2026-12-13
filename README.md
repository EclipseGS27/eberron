# Eberron: The Fractured Age

A browser game in the Castle Fight style: you build production, your armies march on their own, and you fight alongside them with one hero. The setting is the Eberron campaign. See `docs/GDD.md` for the full design.

**Vertical slice:** two factions (**Karrnath — The Iron Legion** and **Talenta — Clans of Gatherhold**), each with 8 buildings and 6 troop types, and two champions (**Aaren**, artificer, and **Ruehnar**, lore bard). There is one map, a 1v1 skirmish against a bot, and three bot difficulties.

## Running

```bash
npm install
npm run dev        # http://localhost:5173 — pick faction/champion/opponent, press Start
npm test           # Vitest: content validation, determinism, economy invariants, full bot match
npm run build      # typecheck + production bundle in dist/
npm run simulate -- 20 normal   # 20 headless bot-vs-bot matches with a per-match stats line
```

Balance probes: `npx vite-node tools/army.ts` runs faction army fights by tier, and `npx vite-node tools/duel.ts` runs a building-vs-building matrix.

## Controls

| Input | Action |
|---|---|
| Right-click | Move the champion, or attack what's under the cursor (Shift queues waypoints) |
| Q W E R | Abilities. Point skills show a target preview; press an ally skill twice to self-cast |
| S | Stop |
| 1–8 | Building blueprint; click a grid cell to place, right-click to cancel |
| Click building → U / X / L | Upgrade / sell / switch lane |
| G | Faction keystone power (once the keystone building is built) |
| Space / F1 / F2 | Centre on hero / base / last structure under attack |
| Arrows, screen edge, mouse wheel, minimap | Camera |
| P, Esc | Pause, menu |

## Architecture

```
src/sim/       Deterministic simulation (no Babylon, no DOM). 20 Hz fixed tick, seeded RNG kept in state,
               validated command queue + command log, FNV state hash. Bots emit ordinary commands.
src/content/   Data: units, buildings, keystones, champions, factions (+ validateContent()).
src/client/    Babylon.js renderer (interpolated), DOM HUD, minimap, input, menus.
tools/         Headless balance tools.
tests/         Vitest.
```

Each tick runs in this order: commands → income/construction → pulse spawns → statuses/zones → actors → separation → gate blocking → projectiles/worms/delayed effects → cleanup → anchors and time cap. Online play will need the same commands sent in lockstep. The sim already treats humans and bots the same way.

### What's in

- **Economy:** gold income, a 6×6 build grid, tier unlocks (T2 at 3:00, T3 at 10:00), income buildings, two upgrade levels per building, selling for 60% (cancelling during construction refunds 100%), a 60 population cap, and 20-second reinforcement pulses.
- **Map:** two lanes, two gates per lane per side (the inner gate is only exposed once the outer one falls), one defensive tower behind each gate, and the Nexus.
- **Combat:** damage types × armor, shields, slows, stuns, splash, chain lightning, delayed artillery shells with telegraphs, and flankers that dive the backline.
- **Faction passives:** Karrnath's Soul Recycling (troop deaths charge a shield) and Harmony Lattice. Talenta's Pack Momentum.
- **Keystones:** Karrnath's Overclock zone and Talenta's Sandworm Emergence.
- **Champions:** four abilities each plus a passive, leveling to 10, the ultimate at 4:00, talent picks at 8 and 16 minutes, and a respawn timer.
- **Manifest Anchors:** rotating capture points that pay gold and grant a buff.
- **Match end:** the 35-minute cap with tiebreaks, and an end screen with stats.

## Deviations from the GDD

The deviations were made during implementation and balancing. Each one is open for discussion.

- **The HUD is plain DOM, not React.** The HUD is small, and this keeps the build simple. Moving to React later is easy.
- **Base income is 5 gold/s** (the GDD says 8). At 8, players had more gold than buildings to spend it on before the 3:00 tier unlock.
- **Towers:** I added one defensive tower behind each gate, and both towers and the Nexus deal splash damage. Without them, the first army advantage snowballed and matches ended in 5–8 minutes. Bot matches now average about 27 minutes.
- **Harmony Lattice** is capped at a 10% bonus, and **Pack Momentum** is a 35% first-hit bonus.
- **Unit stats:** several values were tuned (Clanspear HP, Storm Rider, Rhodar Colossus, Death Knight shield, artillery splash). Talenta units also got a bonus against structures. All values are in `src/content/units.ts`.
- **Not implemented yet:** army policy (balanced/protect/frontline/aggressive), relics/ascension, 2v2 and networking.
- **Model substitutions while assets are missing:**
  - Obsidian Foundry uses `bone_bastion`.
  - Relay Lab uses `ledger_annex`.
  - Harmony Technician uses `repair_drone`.
  - Storm Rider uses `griffon`.

## Balance status

In 32 bot-vs-bot matches (normal difficulty), Karrnath wins about 62%. That figure is still being tuned.

## Assets

- `assets/source/Batch_C01`: 17 models (T3/income/keystone buildings, both Nexus, gates, towers, Manifest Anchor, Obsidian Artillery, Tribal Mender), generated by a numpy port of the A-batch kit.
- `assets/source/Batch_C03`: the same 17 C01 models rebuilt in Blender, with sliced masonry and shingles, sculpted ground, skin-chain skulls and bodies, and a swept-tube sandworm. These replace the C01 GLBs.
- `assets/source/Batch_C02`: Tyrant Beast and Rhodar Colossus, built in Blender (bpy) with skin-chain bodies and smooth-weighted rigs.
- `assets/source/Batch_C04`: the 20 ChatGPT models (heroes, soldiers, creatures, gadgets and A-batch buildings) rebuilt in Blender in the C03 style. These replace the A02–A04 GLBs.


`assets/models/` holds 20 GLB prototypes (Y-up, vertex colors, named animation clips). `assets/source/` holds the generation scripts and manifests, and `assets/previews/` holds contact sheets. The client gives every model a shared vertex-color material because the PBR materials render nearly black without an environment map.
