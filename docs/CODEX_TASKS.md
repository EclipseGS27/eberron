# Large tasks for Codex

These are self-contained pieces of work for a coding agent with repository access. Each one is meant to be a separate branch and pull request. Work through them in order: the earlier ones unblock or de-risk the later ones.

## Ground rules (read first)

- **Read before writing:** `README.md` (what exists and how it fits together), `docs/GDD.md` (the design; the README's "Deviations from the GDD" section overrides it) and the code under `src/`.
- **Layout:**
  - `src/sim/`: deterministic simulation at 20 Hz. It must **never** import Babylon, the DOM or `Math.random`; use `state.rng` from `src/sim/rng.ts`. Players act only through commands (`applyCommand`, `processEconomyCommand`).
  - `src/content/`: typed data for units, buildings, champions and doctrines.
  - `src/client/`: Babylon.js rendering (`render/`), DOM HUD (`hud.ts`), input and camera (`game.ts`) and menus (`main.ts`).
  - `tools/simulate.ts`: headless bot-vs-bot matches (`npm run simulate`).
- **Every PR must pass** `npm run typecheck` and `npm test`, and add tests for new sim rules in `tests/`.
- **Check the bots still finish games:** run about 12 headless bot matches (`npm run simulate`, or `runBotMatch` from `src/sim/headless.ts`). Every match must end with a winner or at the 16:00 limit, and the average length should stay around 10–15 minutes.
- **Don't tune existing balance numbers** unless the task says to. Balance gets its own pass later.
- **One branch per task**, named `codex/<task-name>`. Don't rename or move shared files (`types.ts`, `hud.ts`, `game.ts`) as part of a feature, because other work is happening on them at the same time.
- **Update `README.md`** ("What's in", "Controls" and "Deviations") when behaviour changes.
- **Art:** new units and buildings without 3D models may use placeholders. `src/client/render/placeholders.ts` already handles missing models; reuse the closest existing model, as the README's "Model substitutions" list does.

---

## 1. Painted icon integration (small, do first)

Painted icons are being made from `docs/ICON_BRIEF.md` and will land in `assets/icons/painted/<id>.png`.

- Load them with `import.meta.glob`, the same way `hud.ts` loads `assets/icons/*.png`.
- Wherever the HUD shows an icon (command-card ability buttons, build buttons, the hero portrait, talent and doctrine choice popups, scoreboard doctrine badges, armory, anchor blessings and tooltips), use the painted icon if one exists for that id. Otherwise fall back to the current silhouette (`icons.ts`) or model render (`assets/icons/`).
- Give doctrines and talents their own icon ids (see the brief) instead of reusing unit pictures.
- Full-bleed painted icons need different CSS from the inset silhouettes: no inset, `object-fit: cover`, and the existing gold frame on top.
- **Done when:** with an empty `painted/` folder nothing changes; with any subset present, those buttons switch over; and it is verified with a Playwright screenshot.

## 2. Settings menu (medium)

From GDD §11. Add a Settings screen reachable from the main menu and the pause/Esc menu, saved in `localStorage`:

- Volume sliders for master, music and effects (the audio code is in `src/client/audio.ts` and `sounds.ts`).
- Key rebinding for Q/W/E/R, build, sell, lane switch, camera centring and the like, with conflict detection and a "reset to defaults" button.
- Camera options: edge-scroll on/off and speed, zoom speed.
- UI scale (the HUD already uses `--k` / `--u` CSS variables).
- Reduced screen shake and flashes, and a colour-blind team palette option.
- **Done when:** settings survive a reload, rebinding works in game, and tests cover the binding conflict logic.

## 3. Third faction: Droaam, the Oracle's Dominion (large)

Fully specified in GDD §7 "F3. Droaam". Implement it end to end:

- **Content:** six production buildings and units (Goblin Raider, Screech Harpy, Ogre Bruiser, Hag Adept, Colosseum Engine, Chimera), the Graywall Market income building and the Oracle's Mirror keystone.
- **Faction passive:** Exploit Weakness.
- **Doctrines:** nine new ones (three per tier) in the same shape as `src/content/doctrines.ts`. Each should give one troop type a new behaviour, not just more stats.
- **Sim support:** the new ability kinds (reveal, vulnerability mark, ogre slow on every third attack, chimera wind-up cleave, Oracle's Mirror delayed zone).
- **Bot:** a build order and lane logic for Droaam in `src/sim/bot.ts`.
- **Client:** faction select in the lobby, theme colours, the troop models that already exist (`goblin_raider`, `screech_harpy`, `ogre_bruiser`, `hag_adept`, `colosseum_engine`, `chimera`, from `assets/source/Batch_C06`; the hag has a `cast` clip and the chimera a `cleave` clip), placeholder structure models, and the faction's gate, tower and Nexus on the map (reuse existing ones tinted, or placeholders).
- **Done when:** Droaam versus each faction plays to completion in headless matches with no crashes, plus tests for each new ability.
- Widening `FactionId` in `types.ts` will touch many switch statements. Keep that a mechanical change.

## 4. More champions: Vala and Mora (large)

Both are Talenta-themed and fully specified in GDD §8.

- **Vala (ranger):** Hunter's Focus passive; Piercing Volley, Snare Trap, Woodland Step (a dash) and Wild Hunt (marks).
- **Mora (dinosaur druid):** Primeval Instinct passive; Raptor Call (a summon), Ancient Grove, Horned Charge and Apex Wild Shape (a transformation that changes the model and attacks).
- **Talents:** four per champion, following the existing style. Talents must **change how an ability behaves**, as in `src/content/champions.ts` (e.g. "Twin Turrets", "Talon Strike"), not add flat stats.
- **Sim and client:** new operations in `src/sim/champions.ts` (dash, trap entities, marks, transformation), visual effects in `src/client/render/fx.ts`, and champion select in the lobby.
- **Bot:** the bot champion must be able to play them, and the end screen must show their stats.
- **Done when:** each new champion wins a reasonable share of headless matches against Aaren and Ruehnar (not 0% or 100%), with tests per ability.

## 5. Tutorial and Sandbox modes (medium–large)

From GDD §10.

- **Tutorial:** a scripted, roughly 8-minute guided match covering:
  - building, the spawn pulse, moving the hero and casting;
  - the counter chart;
  - capturing a Manifest Anchor;
  - breaking a gate.
  It needs step prompts that highlight the right UI element, pauses between steps, and a skip button. Drive it from a small step-script data file, not hard-coded `if`s.
- **Sandbox:** a debug match with a side panel to grant gold, spawn any unit for either team in either lane, freeze the bot, change game speed and show a combat log. `window.__game.debugAdvance` already exists as a starting point.
- **Done when:** both modes appear on the main menu and a Playwright script can walk through the whole tutorial.

## 6. Army policy (medium)

Listed as "not implemented yet" in the README. Add a per-lane army stance the player can toggle: **Balanced / Protect (hold near own towers) / Frontline (tanks lead, ranged hang back) / Aggressive (push and dive structures)**.

- Implement it as a sim command plus troop targeting and movement weights in `src/sim/units.ts`, with HUD buttons near the lane bars.
- The bot should switch stance based on lane strength.
- **Done when:** headless duels show each stance producing measurably different behaviour (e.g. where fights happen and gate damage timing), with tests.

## 7. Online multiplayer: private rooms (very large; plan first)

GDD §13 describes it: a Colyseus authoritative server reusing the same `src/sim`, room codes, 20 Hz server ticks, snapshot interpolation on the client and reconnect.

- Start with a written design (`docs/NETCODE.md`) and get it reviewed before coding.
- Then build: an npm workspace `server/`, a protocol package (commands, snapshots, versioning) and client changes so local play and online play share one code path.
- 1v1 private rooms only. No matchmaking, no ranked.
- **Done when:** two browser tabs can play a full match through a local server, with tests that inject 100 ms latency and 2% packet loss.

## 8. Performance pass (medium)

The GDD's target is 240 troops plus heroes at 60 FPS.

- Build a stress scene (both sides at full population in both lanes, plus doctrines and effects) and record frame time, draw calls and memory.
- Optimise the biggest costs: thin-instance or instance troop meshes per model, pool effects, freeze static props (the battlefield has about 4,800 placements), add LOD and throttle animation for distant units.
- **Done when:** a before/after table is in the PR and there are no visual regressions, checked with Playwright screenshots.

## 9. CI and tooling (small)

- Add a GitHub Actions workflow running `npm ci`, `npm run typecheck`, `npm test` and a short headless match batch (e.g. 6 matches, failing if any crashes or runs past the time limit).
- Add ESLint (TypeScript strict) with a rule blocking imports of Babylon or the DOM from `src/sim`.
- Add a determinism test: the same seed and command stream must give the same final state hash.

## 10. Fourth faction: Argonnessen, the Dragon Host (large; after 3)

Same shape as task 3, using GDD §7 "F4. Argonnessen":

- An elite, low-count army where population slots vary per unit (Ancient Dragon 3, Wyvern 2).
- The Ancient Scales passive.
- Breath-cone attacks with a telegraph.
- The Dragon King's Seat keystone.

---

### Not for Codex (left with Claude)

These need the Blender pipeline or touch systems being changed right now:

- New 3D models (Harmony Technician, Storm Rider, Obsidian Foundry, Relay Lab and any new faction units) and battlefield terrain.
- Publishing the playable build.
- Balance tuning.
