# Eberron: The Fractured Age

A browser game in the Castle Fight style: you build production, your armies march on their own, and you fight alongside them with one hero. The setting is the Eberron campaign. See `docs/GDD.md` for the full design.

**Vertical slice:** two factions (**Karrnath — The Iron Legion** and **Talenta — Clans of Gatherhold**), each with 8 buildings and 6 troop types, and two champions (**Aaren**, artificer, and **Ruehnar**, lore bard). There is one map, a 1v1 skirmish against a bot with three difficulties, and online 1v1 against a friend.

**Play it:** https://eclipsegs27.github.io/eberron/ (GitHub Pages, rebuilt from `main` on every push).

[Main menu](docs/main-menu.png) · [Faction and hero selection](docs/faction-hero.png)

Choose **Play vs Bot** to select a faction, hero and opponent. **Online** opens the multiplayer lobby. **Options** opens the game settings.

## Running

```bash
npm install
npm run dev        # http://localhost:5173 — Play vs Bot → Faction & Hero → Start Battle
npm test           # Vitest: content validation, determinism, economy invariants, full bot match
npm run build      # typecheck + production bundle in dist/
npm run simulate -- 20 normal   # 20 headless bot-vs-bot matches with a per-match stats line
```

Balance probes: `npx vite-node tools/army.ts` runs faction army fights by tier, and `npx vite-node tools/duel.ts` runs a building-vs-building matrix.

## Controls

The skirmish clock waits for your first order. Choose North or South above the command card, then press 5 twice and 6 twice to send infantry and ranged support together. The first wave leaves at 0:12 and marches at 1.8× speed for its first eight seconds. Later waves march normally.

| Input | Action |
|---|---|
| Right-click | Move the champion, or attack what's under the cursor (Shift queues waypoints) |
| 1 2 3 4 | Abilities. Point skills show their area and Lore's Refrain shows its cone; press an ally skill twice to self-cast |
| H | Stop |
| 5–0, C, R, G | Building blueprint (troops, income, house, keystone); click anywhere on your base plaza to place, right-click to cancel. Press the key twice to quick-build near the front of your base in the selected lane. Short of gold, it is placed anyway and queued (up to 6): it starts once paid for, in order |
| Tab | Toggle the scoreboard |
| Click building → U / L / Z / X / Esc | Upgrade / switch lane / hold production / sell / back |
| Left-click a unit or structure | Inspect it in the console (portrait, HP, damage, armor, buffs) |
| T, or the tier panel above the command card | Buy the next tier (Tier II 450 gold, Tier III 800). The panel fills with gold and lights up once you can afford it |
| F / V | Armory research: Weapons / Armor (army-wide, three levels each) |
| Shift+1 / 2 (popup open) | Pick a talent or Anchor blessing (auto-picks after a timeout) |
| Ctrl+1 / 2 / 3 / 4 | Spend a skill point to rank up an ability (or click the + above it) |
| N, or click your Nexus | Open the Nexus doctrine shop |
| G | Faction keystone power (the keystone's command-card slot turns into it once built) |
| Space (tap / hold) / Y / B or F1 / F2 | Centre on hero / follow hero while held / lock camera to hero / your base / last structure under attack |
| Shift+B | Recall: the champion stands still 3s, then returns to base (damage, moving or casting cancels it). Also a button above the minimap |
| E | Commander mode: summon your commander (also a button above the minimap) |
| WASD, arrows, screen edge, middle-drag, mouse wheel, minimap | Camera: pans accelerate and glide, middle-drag grabs the ground, the wheel zooms toward the cursor (right-click the minimap to move the champion). Pan/zoom speed and edge scrolling are in Options |
| P · F10 · F9 · Esc | Pause · game menu (Help, Options with volume sliders, Credits) · help · cancel / deselect |

## The battlefield

The Fractured Crossing is built in Blender (`assets/source/Batch_C05`). The play field is a flat valley, 160 × 64 units. In the Castle Fight style, the two sanctuaries are compact and most of the map is the contested field between the outer gates (84 units, about 30 seconds of marching):
- two cobbled lanes that bow toward the centre in the open field, and a ruined rotunda in the middle;
- rune circles at the Manifest Anchors, and a stone-ring shrine on each half of the field;
- a Karrnath flagstone plaza in the west and a Talenta camp in the east, with gate walls, towers and faction dressing.

Forested plateaus rise behind cliffs to the north, west and east. To the south the field drops into a river ravine. The ground is a hand-painted texture (the minimap shows the same picture), and about 4,800 props are drawn with thin instances.

## Interface and sound

[Opening HUD](docs/hud-opening.png) · [In-match HUD](docs/hud-match.png)

The HUD keeps the wave countdown between both Nexus bars. Lane pressure appears beside the minimap.
The bronze inlay uses the faction color. Cinzel headings pair with locally bundled [Alegreya Sans](assets/fonts/Alegreya-Sans-OFL.txt) for stats, objectives and ability names.
The console's hero tray shows the champion's stats and passive with the four abilities (1–4) in a row beneath; an unlearned
ability is greyed out, and hovering its + shows exactly what the next rank improves. Production controls (5–0, C, G) sit on
the right, under the tier panel. Every troop tooltip leads with what it is strong and weak against. The console is
accented in red for Karrnath and jade for Talenta. The [40 painted icons](docs/painted-icons.png) in `assets/icons/painted/` cover troops, champions, abilities, companions, faction crests and passives, research, blessings and the Manifest Anchor.
Production buttons show the troops they train. Income buttons use faction crests and keystones show their powers. Talent and doctrine options use text.
Open `/tools/icon-review.html` on the Vite dev server to compare ready, locked and cooldown states.
The painted UI pack in `assets/ui/` dresses the
panels, command-card slots, tooltips, popups, buttons, tabs, sliders, the portrait rings and the minimap frame (9-slice
`border-image` rules at the end of `src/client/style.css`), and supplies the cursors, minimap markers, faction crests, the
menu, loading and result backgrounds, the victory/defeat banners, and the range, target and selection decals on the ground.

Sound is recorded effects from free packs (CC0) and music (a CC0 menu theme, one Suno track and the *Frozen Throne* soundtrack, the last for private use only), credited in
`assets/audio/CREDITS.md` and rebuilt by `assets/source/audio/build_audio.py`. `src/client/audio.ts` mixes them on
master/music/effects/interface buses with saved volumes, random variations and pitch, per-sound voice limits, and
camera-based falloff and panning; `src/client/sounds.ts` maps game events to sounds (weapon swings and impacts per
unit, deaths, spawns of big creatures, abilities, keystones, gates, anchors, level-ups, victory and defeat), plays a
drum-and-crash cue (Kenney's CC0 jingles) when a map objective opens (a Manifest Anchor or Zone), a coin clink when the
next tier becomes affordable, and a gong with a minimap ping when an off-screen structure of yours is attacked.

## Online play

**Online** on the main menu. One player presses Create Game and sends the 5-letter code, or the invite link (`…/#join-CODE`). The other enters the code and presses Join. Each player picks a name, faction and champion, the host can turn on Manifest Zones, and the host presses Start Match. Enter opens chat during the match.

How it works:
- **Peer-to-peer, no game server.** The host's browser registers its code with the free public PeerJS signalling server (`0.peerjs.com`). The guest looks the code up, and the two browsers then connect directly over a WebRTC data channel. When a router blocks a direct connection, traffic goes through PeerJS's public relay (TURN) servers. Code: `src/client/net/link.ts`.
- **Lockstep.** Both browsers run the same deterministic simulation, and each sends only its own commands, stamped for the tick three ticks ahead (150 ms of hidden latency). A tick is simulated once both players' commands for it have arrived. If one is late, the game waits and shows "Waiting for …". Code: `src/client/net/lockstep.ts`.
- **Determinism across browsers.** `Math.hypot`, `sin`, `cos`, `atan2` and `**` round differently in Chrome, Firefox and Safari, so the simulation uses `src/sim/dmath.ts`. Those functions are built only from `+ − × ÷` and `Math.sqrt`, which every browser computes identically.
- **Desync check and repair.** Every 2 seconds the players compare a digest of the match state. If they differ, the host sends its whole state and the guest adopts it. Code: `src/client/net/session.ts`.
- **Leaving.** If a player leaves or loses the connection for 20 seconds, the computer takes over their side and the match continues.
- **Versions.** Both players must run the same build. A mismatched build is refused in the lobby with a message to reload.

Limits:
- 1v1, Classic or Commander (the host picks the mode in the lobby; each machine pilots its own commander and sends the pilot's orders through the lockstep like any other). Duo is against the computer only.
- Input delay is 200 ms (4 ticks): enough for an ordinary internet round trip with jitter.
- No pausing or 2× speed online.
- A player who switches to another browser tab stalls the match until they come back, because browsers stop drawing frames in background tabs.
- `tests/lockstep.test.ts` plays two machines over a fake laggy connection and checks that they stay identical.
- To test two tabs on one computer without the internet, open the game with `?net=local`.

## Publishing

`.github/workflows/pages.yml` runs on every push to `main`. It typechecks, runs the tests, builds, and deploys `dist/` to GitHub Pages. It needs one setting: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Architecture

```
src/sim/       Deterministic simulation (no Babylon, no DOM). 20 Hz fixed tick, seeded RNG kept in state,
               validated command queue + command log, FNV state hash. Bots emit ordinary commands.
src/content/   Data: units, buildings, keystones, champions, factions (+ validateContent()).
src/client/    Babylon.js renderer (interpolated), WC3-style DOM HUD, minimap, input, menus, audio.
src/client/net/  Online play: PeerJS/BroadcastChannel links, lockstep scheduler, match session (resync, chat).
tools/         Headless balance tools.
tests/         Vitest.
```

Each tick runs in this order: commands → income/construction → pulse spawns → statuses/zones → actors → separation → gate blocking → projectiles/worms/delayed effects → cleanup → anchors and time cap. Online play sends these same commands in lockstep (see Online play). The sim treats humans and bots the same way.

### What's in

- **Economy:** gold income, free building anywhere on your base plaza, Castle Fight style, snapped to 1.5-unit cells and kept clear of the Nexus (structures in the northern half feed the north lane, the southern half the south lane, L switches), tiers bought with gold whenever you can afford them (Tier II 450, Tier III 800: teching early means fewer structures now), income buildings (no limit), two upgrade levels per building, selling for 60% (cancelling during construction refunds 100%), a build queue (place a structure you can't afford yet: it waits on its plot and starts when paid for, up to 6, in order), a 50 army cap raised by houses (Legion Barracks / Clan Longhouse, 110 gold, +10 each, up to 100), and 15-second reinforcement pulses. Player buildings can be destroyed: they have hit points (450 + 2.2 × cost), become attackable once one of the owner's inner gates falls (like the Nexus), and pay 30% of their cost to the side that breaks them.
- **Manifest Zones (optional rule, match settings):** at 3:00, 7:00, 11:00 and 15:00 a plane opens a zone mid-field for 2 minutes. Eight planes, each with one or two rules that apply to both armies inside it (Fernia burns and boosts damage, Risia slows, Mabar shortens range and grants lifesteal, and so on). Design and differences in `docs/MANIFEST_ZONES.md`.
- **Champion retinue:** each champion is escorted by faction troops that follow it, regroup when it moves on, and join its fights: a bodyguard from the start (Augmented Death Knight / Clanspear), a support troop from Tier II (Harmony Technician / Tribal Mender, both of which heal the champion), and both promoted to level 2 at Tier III. They cost no population, take Armory research, return at the shrine 30s after falling, and wear a gold ring.
- **Armory:** army-wide Weapons (+8% damage) and Armor (+10% HP) research, three levels each (300 / 550 / 850 gold, level n needs Tier n). This is the late-game gold sink.
- **Map:** two lanes, two gates per lane per side (the inner gate is only exposed once the outer one falls), one defensive tower behind each gate, and the Nexus. Every gate that falls knocks 8% off its Nexus, every tower 5%, so the Nexus bar tracks the whole match.
- **Combat:** damage types × armor, shields, slows, stuns, splash, chain lightning, delayed artillery shells with telegraphs, and flankers that dive the backline.
- **Doctrines:** bought at your Nexus (click it, press N or use the top-bar button): 200 / 350 / 550 gold for the three doctrine tiers, each needing that army tier, as many as you can afford. Most give one troop type a new ability rather than more stats:
  - **Karrnath.** Tier 1: Undying Oath (a Legionary rises once at 30% HP), Arc Capacitors (every third Drone shot chains) or Soul Tithe (+4 gold per troop death). Tier 2: Bulwark Protocol (a Death Knight's shield also covers nearby allies), Field Repairs (Technicians repair twice as often and add a shield) or Breaching Drill (Legionaries and Death Knights deal +40% to structures). Tier 3: Concussive Shells (wider, slowing artillery splash), Seismic Stomp (Colossi stomp and stun) or Overclock Protocol (a longer, faster, more frequent keystone).
  - **Talenta.** Tier 1: Pounce (a Raptor's first hit on each target deals double), Spear Wall (Clanspears hit and slow heavy units) or Trade Caravans (more income per income building). Tier 2: Stampede (Horncrest charges stun), Spirit Wards (Mender heals add damage reduction) or Wild Hunt (Pack Momentum primes twice as fast and hits harder). Tier 3: Thunderhead (Storm Rider lightning jumps further), Apex Predator (Tyrant Beasts heal off damage and roar) or Call of the Deep (a stronger, more frequent Sandworm).
  - The scoreboard shows both players' doctrines, so the opponent's choices can be scouted.
- **Faction passives:** Karrnath's Soul Recycling (troop deaths charge a shield) and Harmony Lattice. Talenta's Pack Momentum.
- **Keystones:** Karrnath's Overclock zone (+45% attack speed, +25% damage, +20% speed and a 120 shield for 10s) and Talenta's Sandworm Emergence (420 damage, 1.5s stun and knock-back along a 16-unit line). 60s cooldown, radius 8.
- **Modes:** *Classic*. *Commander*: your champion is not steered; you summon it for gold (300 + 25 per level) and it fights on its own, 70% stronger, in the lane you pick under Quick build; you still choose its talents; if it falls you summon it again once its timer runs out. *Duo*: one side is shared by a hero player and a base player, and champions are 80% stronger. Against the computer you pick the half you play (Duo: hero, or Duo: base) and the computer plays the other half. Commander also works online; Duo is against the computer only (an online Duo needs the lockstep to carry two people per side).
- **Graphics quality:** Options › Graphics. Auto starts on High and switches to Low after four seconds under ~35 fps; Low renders at a lower resolution without MSAA, sharpening or shadows. Health bars are GPU instances.
- **Champions:** four abilities each plus a passive and a respawn timer. Champions level MOBA style, up to 12: experience comes from enemy troops, champions, gates and towers falling within 10 paces, the last hit pays full gold, and every other enemy champion within those 10 paces gets half of it, so being near the fight is enough. Each level adds HP and damage and a skill point that ranks up an ability (more power, shorter cooldown); the ultimate is learned at 4, 8 and 12. Talents, at levels 3, 6, 9 and 12, change how an ability works: Twin Turrets, Pulse Emitter, Storm Lattice, Drone Swarm, Overcharged Coils, Hardlight Barrier, Grand Tapestry and Master Artificer for Aaren; Echoing Verse, Rallying Ballad, Unbroken Resolve, Talon Strike, Skald's Cadence, Sky Hunter, Legend of the Spear and Anthem of Heroes for Ruehnar.
- **Manifest Anchors:** rotating capture points that pay 100 gold and a blessing: Fury (+20% attack speed for 30s) or War-horn (one extra troop per structure on the next wave).
- **Match end:** sudden death from 10:00 (structures take +25% damage per minute, up to ×2), a 16-minute cap with tiebreaks, and an end screen with stats and tips.
- **Readability:** lane-strength bars with the enemy's main troop types per lane, matchup percentages in every troop tooltip, a damage table on the Help page, placement reasons, build nudges, champion low-health and tower warnings.

## Deviations from the GDD

The deviations were made during implementation and balancing. Each one is open for discussion.

- **The HUD is plain DOM, not React.** It keeps the build simple. Moving to React later is easy.
- **Pacing is 10–15 minutes** (the GDD aimed at 30–40): 600 starting gold, 6.5 gold/s, 15-second waves, tiers bought with gold rather than unlocked on a timer, and sudden death from 10:00. All values are in `src/sim/constants.ts`.
- **Towers:** I added one defensive tower behind each gate, and both towers and the Nexus deal splash damage. Without them, the first army advantage snowballed.
- **Harmony Lattice** is capped at a 10% bonus, and **Pack Momentum** is a 35% first-hit bonus.
- **Unit stats and the damage table** were tuned after two playtests (a Castle Fight veteran and a game designer): damage-type spreads widened to 0.6–1.5×, artillery splash cut, Colossus, Drone and Horncrest buffed, Aaren's turret buffed and Ruehnar's Refrain trimmed. All values are in `src/content/units.ts` and `src/sim/constants.ts`.
- **Not implemented yet:** army policy (balanced/protect/frontline/aggressive), relics/ascension, 2v2 and networking.
- **Model substitutions while assets are missing:**
  - Obsidian Foundry uses `bone_bastion`.
  - Relay Lab uses `ledger_annex`.
  - Harmony Technician uses `repair_drone`.
  - Storm Rider uses `griffon`.

## Playtest round 3 changes

- **Faction sides:** Karrnath always plays from the west stone plaza and Talenta from the east camp, whichever faction you pick (mirror matches keep the old order).
- **Troops walking backwards:** troops that chased an enemy past a lane waypoint used to walk back to it. Waypoints now advance once passed, and a chase is dropped (and the target ignored for 4s) when it would drag a troop more than 4 paces back or 9 from its lane. `tools/retreat-probe.ts` measures it: backward marching ticks fell from 1.4% to 0.03%.
- **Readability:** shorter tooltips and help, the produced troop right under each building's name, stats as icons, role badges on the command card (gold, house, crown), a label over the Manifest Anchor that says how to capture it and shows capture progress, enemy health bars that turn gold when your champion's next hit kills.
- **No more jumping UI:** hidden console parts keep their space; the command card has ten fixed slots.
- After these changes, `npm run simulate -- 8 normal` ends every match by Nexus destruction (average 11:12).

## Balance status

After the second playtest round (headless sims, `tools/simulate.ts` plus scripted strategy duels):

- **Faction balance:** with doctrines, the last 144 bot-vs-bot matches on Normal went Karrnath 74, Talenta 70 (single 48-game seed sets swing between about 40% and 65%). Each doctrine wins between about 35% and 65% of the games it is picked in.
- **Length:** bot matches average 12.3–13.3 minutes; about 6% reach the 16:00 limit.
- **Counters:** no single build wins everything any more. Artillery beats Storm Riders and mixed Talenta, but Tyrant Beasts beat artillery. Colossus armies hold well but mostly win at the time limit.
- **Champions:** Aaren and Ruehnar win about evenly (Aaren 14 of 24).

## Assets

- `assets/source/Batch_C01`: 17 models (T3/income/keystone buildings, both Nexus, gates, towers, Manifest Anchor, Obsidian Artillery, Tribal Mender), generated by a numpy port of the A-batch kit.
- `assets/source/Batch_C03`: the same 17 C01 models rebuilt in Blender, with sliced masonry and shingles, sculpted ground, skin-chain skulls and bodies, and a swept-tube sandworm. These replace the C01 GLBs.
- `assets/source/Batch_C02`: Tyrant Beast and Rhodar Colossus, built in Blender (bpy) with skin-chain bodies and smooth-weighted rigs.
- `assets/source/Batch_C06`: the six Droaam troops (Goblin Raider, Screech Harpy, Ogre Bruiser, Hag Adept, Colosseum Engine, Chimera), built in Blender in the C04 style. They're ready for the Droaam faction (Codex task 3); its structures aren't built yet.
- `assets/source/Batch_C04`: the 20 ChatGPT models (heroes, soldiers, creatures, gadgets and A-batch buildings) rebuilt in Blender in the C03 style. These replace the A02–A04 GLBs.


- `assets/icons/painted/` contains 40 painted WebP icons at 256 px.

`assets/models/` holds 20 GLB prototypes (Y-up, vertex colors, named animation clips). `assets/source/` holds the generation scripts and manifests, and `assets/previews/` holds contact sheets. The client gives every model a shared vertex-color material because the PBR materials render nearly black without an environment map.

## B01 animation pass


The 20 GLBs now contain 105 named clips. [Build and inspect them](assets/source/anim/README.md) or browse the [contact strips](assets/previews/anim/). The [runtime sidecar](assets/animation/clips.json) records clip lengths, presentation events and stride distances. The simulation remains authoritative.

B01 is baked onto the C04 Blender rebuilds the game ships (`assets/source/Batch_C04/build.py`). In game, `src/client/render/entities.ts` plays them by the B01 runtime contract: Q/W/E/R casts, Ruehnar's spear stance (`spear_*`, entered by `cast_r`, left with `spear_end`), the griffon's dive (timed to the sim's dive) and passive strike, spawn/deploy on arrival, death/expire held before the body sinks, champion hit/stun/channel/victory, the Death Knight's shield, Clanspear sprint under Pack Momentum, the Horncrest charge, and each structure's `produce` on its reinforcement pulse. Swings start early so the impact or release frame lands on the tick that deals damage. Locomotion plays at the speed that matches `strideLength`.

