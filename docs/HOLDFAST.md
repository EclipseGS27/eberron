# Holdfast: lane-defense mode design

Holdfast is a second game mode for Eberron: The Fractured Age, in the lane-defense genre that Legion TD made popular. You place fighters on a grid in your lane. Scripted creature waves attack it, and you send raiders into your opponent's lane to grow your income. The research behind this design is in `reports/Legion TD 2 game design.md`. This document uses the genre's structure, not Legion TD 2's content: names, factions, units, waves, numbers and art are our own.

Status: M0 (simulation core), M1 (playable against the computer in the browser) and M2 (full ruleset: commanders and wave 10 boons on top of the raiders, Bastion, 21 waves and leak curve) are built. The simulation is in `src/sim/holdfast/` and `src/content/holdfast/`; the browser side (lane board, placement, HUD, end screen) is in `src/client/holdfast/`, reached from the main menu's "Holdfast vs Bot". Numbers marked *(tune)* are starting points to be set by self-play simulation.

**Balance status (M2).** Normal bot against normal bot, with the default commanders (Aaren for Karrnath, Ruehnar for Talenta): matches end around wave 16 (about 16 minutes), and the factions split about 85–73 over 158 games, within noise of even. Swapping the commanders gives 79–78. Hard beats Normal about 3 to 2, and Normal beats Easy 3 to 1.

**Droaam roster.** The waves now use only the Droaam models (§6). After the switch and the Bastion targeting rule, wave 7 was eased 7%; the default commanders then split 79–81 over 160 games, with matches averaging wave 16. Most games are decided at waves 12–14 (Stormwings, Mercenaries, the Coven) or at wave 21.

What M2 found: by the end of M1 the waves had drifted about 20% too soft. Bots that build to the recommended value almost never leaked, nearly every match reached wave 21, and the winner came down to tie-breaks, so win rates measured nothing. The waves were recalibrated with `npm run holdfast-wavecheck` (§6.1), then eased 10% to leave the bots room to spend early gold on miners, then raised 6% to make up for the commanders. Once matches ended on a fallen Bastion again, Talenta turned out to be well behind (58–22 without commanders), so its fighters now get +14% HP and damage at tiers 1–3 and +26% at tiers 4–6.

Earlier changes from the first draft:
- Clanspears carry shields (heavy armor).
- Horncrest horns deal siege damage, so Talenta has an answer to warded waves.
- Raptors reach 4.5 and deal +20% to heavy armor.
- Storm Riders reach 6.5.
- Tyrants cleave like the Colossus.
- Talenta's stat bonus (now +14% and +26%, see above).

Run `npm run holdfast-sim -- 60 normal` after any balance change, and `npm run holdfast-wavecheck` after changing waves or fighters. Batches of 40 games swing by ±6 wins, so compare at least 80 games.

## 1. Why a mode, not a new game

Holdfast lives in this repository as a mode, in its own folders (`src/sim/holdfast/`, `src/content/holdfast/`, `src/client/holdfast/`). It reuses what already works:

| Existing system | Use in Holdfast |
|---|---|
| Deterministic 20 Hz simulation and `stateHash` | Battle simulation, determinism tests, replays saved as seed plus command log |
| Lockstep and PeerJS session | Online 1v1 with no new netcode |
| Combat: damage, statuses, shields, projectiles, troop abilities | Fighters and creatures fight with the same rules |
| 45 models, rendered portraits, audio, HUD style | Fighters, creatures, raiders, the Bastion |
| Rule-based bot and `npm run simulate` | Holdfast bot, a difficulty ladder and mass balance runs |
| Menus, options, credits | A "Holdfast" entry next to Play vs Bot and Online |

The mode stays separate enough to become its own game later: it shares no game rules with the Castle Fight mode and only depends on the engine layer.

## 2. Pillars

1. **Every wave is a budget fight.** Spend gold on fighters to hold this wave, or on miners for income. Spend shards on raiders (attack) or on the Bastion (defense); both raise income permanently.
2. **A learnable puzzle plus a live opponent.** The wave list is the same every game. The variance comes from the opponent's raids, your draft and the wave 10 boon.
3. **Leaks are priced, not fatal.** Early leaks cost a little; late leaks decide the game. One curve controls comeback versus snowball.
4. **Open information.** Everything is visible (builds, gold, income, saved shards) except raids queued for the next wave.
5. **1v1 first.** Legion TD 2 never made 1v1 work as a permanent mode, and our netcode is two-player. Holdfast is designed for 1v1 and solo play against bots.

## 3. Match structure

- **Board:** two lanes side by side, one per player. Each lane has a build grid of **9 wide × 14 deep tiles** with half-tile snapping, a spawn gate at the top and your **Bastion** below the grid. There is no shared path: a creature that gets past your fighters walks to your Bastion and attacks it.
- **Rounds:** 21 waves. Each wave has a **build phase** (30 s; wave 1: 45 s *(tune)*) followed by a **battle phase**.
- **Battle phase:** the wave plus the opponent's raiders spawn at your gate. Fighters engage within their aggro range and fight to the death. The phase ends when both lanes are clear. After 50 s *(tune)* any creature still alive gains haste and heads for the Bastion.
- **Reset:** after each battle, surviving fighters are fully healed and returned to their placed tiles; dead fighters come back too. The grid is a persistent formation you edit between waves.
- **Lose condition:** your Bastion's HP reaches 0. If both survive wave 21, the player whose Bastion has the higher HP fraction wins; if they are equal, it goes to more total value *(tune)*.
- **Match length target:** 15–20 minutes. Most games should end between waves 12 and 18.

## 4. Economy

### 4.1 Currencies

| | Gold | Shards (dragonshards) |
|---|---|---|
| Earned by | Income at the end of each battle, kill bounties, leak gold | Miners, continuously |
| Spent on | Fighters, upgrades, miners | Raiders, Bastion upgrades |
| Banked | Yes, no interest | Yes, across waves |

### 4.2 Starting values *(tune)*

- 250 gold, 0 shards, 1 miner, 20 income per wave.
- **Miner:** 50 gold, produces 1 shard every 10 s from the moment it's bought. Output is ×1.25 from wave 11. Hard cap of 24 miners.
- **Income:** paid at the end of every battle phase. Spending shards raises it permanently:
  - Income raiders and Bastion upgrades: +0.25 income per shard.
  - Power raiders: +0.15 income per shard.
- **Sell:** a fighter placed in the current build phase refunds 100% (undo). Otherwise selling refunds 50%, build phase only.

### 4.3 Leaks (1v1 curve)

When a creature reaches your Bastion, its remaining bounty is split as follows *(tune)*:

| Wave | Attacker (the opponent) gets | Leaker keeps |
|---|---|---|
| 1 | 10% | 90% |
| 5 | 17% | 66% |
| 10 | 47% | 27% |
| 11 | 56% | 20% |
| 12 | 66% | 13% |
| 15 | 100% | 5% |
| 21 | 200% | 5% |

This is Legion TD 2's 1v1 curve as a starting shape: halved attacker gold, with high early compensation for the leaker. Kills made by the Bastion pay the leaker 10% of the bounty.

**Catch-up:** if a player's worker-adjusted value is below 85% of the opponent's, they keep +25% leak compensation *(tune)*. A player far ahead who leaks pays a 50 gold **shutdown bounty**.

### 4.4 Recommended value

The HUD shows the fighter value the next wave needs, plus a margin for the opponent's saved shards:

`recommended(n) = waveValue(n) + 0.6 × opponentSavedShards × (gold per shard rate)`

It is coloured **green** within 10% of your value, **yellow** at 10–20% under, and **red** beyond. It ignores damage types and positioning on purpose: beating it with smart placement is the skill. `waveValue(n)` comes from simulation: the cheapest standard build that holds wave n 90% of the time.

## 5. Fighters

### 5.1 Rosters

Each faction fields 6 base fighters, one per tier, and each has one upgrade. That gives 12 fighters per faction. Base fighters reuse the existing troop models; upgrades start as the same model at ×1.15 scale with a faction tint until new models exist.

| Tier | Cost *(tune)* | Karrnath (base → upgrade) | Talenta (base → upgrade) |
|---|---|---|---|
| T1 | 20 | Undying Legionary → Deathless Centurion | Clanspear → Clan Champion |
| T2 | 40 | Arcbolt Drone → Stormlance Drone | Raptor Scout → Raptor Packleader |
| T3 | 80 | Augmented Death Knight → Dreadforged Knight | Horncrest Charger → Horncrest Trampler |
| T4 | 130 | Harmony Technician → Harmony Overseer | Tribal Mender → Spirit Caller |
| T5 | 180 | Obsidian Artillery → Obsidian Bombard | Storm Rider → Thunder Herald |
| T6 | 260 | Rhodar-pattern Colossus → Rhodar Juggernaut | Tyrant Beast → Primeval Tyrant |

An upgrade costs about 1.0–1.3× the base fighter and is worth more per gold, which rewards committing to a unit.

### 5.2 Stat rules

- Tanks: about 10 HP per gold, low damage.
- Damage dealers: about 0.35 DPS per gold, low HP.
- Splash and auras cost a 15–25% stat penalty.
- Auras reach adjacent tiles (up to 6 neighbours), so placement matters.
- Fighters keep their troop abilities: Legionary self-shield, Death Knight cleave, Mender heals, Storm Rider chain lightning, Tyrant roar, Artillery telegraphed splash.

### 5.3 Damage types for this mode

Holdfast uses a narrow matrix (worst case −20%, best case +20%), so damage type breaks ties between similar choices instead of hard-countering. The Castle Fight matrix stays as it is.

| Attack \ Armor | Light | Heavy | Warded |
|---|---|---|---|
| Kinetic | 120% | 85% | 100% |
| Arcane | 90% | 115% | 80% |
| Siege | 80% | 100% | 120% |
| True (the Bastion, wave 21 boss) | 100% | 100% | 100% |

### 5.4 Drafting

- **Slice:** pick a faction and get its full roster.
- **Later: Warband draft.** Roll 10 fighters from both factions' pools and keep 6, with one reroll. Commander choice (§7) sets how much control you have and what it costs in income. This is how two factions give the variety of many.

## 6. Waves

The 21 waves are the same every game, and each tests one thing. Every creature is one of the Droaam models: goblin raider, screech harpy, ogre bruiser, hag adept, Colosseum Engine and chimera. Each kind first appears plain; later waves bring bigger veteran variants of the same model, marked by a colour tint (`tint` on the archetype, drawn by `AssetLibrary.tintMaterial`) and a tint-coloured edge on the wave preview icon. Raiders all carry one orange tint, so a send reads as a send.

| Wave | Name: creatures | Armor / attack | Tests |
|---|---|---|---|
| 1 | Goblin Cutthroats ×12 | Light / kinetic | Basic hold |
| 2 | Goblin Skulkers ×12 | Light / kinetic, fast | Front line |
| 3 | Goblin Swarm ×20 | Light / kinetic, low HP | Splash |
| 4 | Screech Harpies ×10 | Light / arcane, **flying** | Anti-air (ranged only) |
| 5 | Ogre Bruiser ×1 + Goblin Cutthroats ×8 | Heavy / siege, **mini-boss** | Burst damage |
| 6 | Goblin Shieldbearers ×12 | Heavy / kinetic | Arcane damage |
| 7 | Hag Adepts ×8 | Warded / arcane, ranged, heal each other | Focus fire |
| 8 | Ogre Chargers ×8 | Heavy / kinetic, charge on contact | Tanks |
| 9 | Colosseum Engines ×6 | Heavy / siege, range 6 | Melee that reaches them |
| 10 | **The Chimera** ×1 | Warded / siege, cleave, **boss**, paid per damage dealt | Single-target DPS |
| 11 | Goblin Slingers ×14 | Light / kinetic, ranged, fast | Mid-game value check |
| 12 | Harpy Stormwings ×10 | Light / arcane, **flying**, lightning | Anti-air again |
| 13 | Hobgoblin Mercenaries ×14 | Heavy / kinetic | Raw damage |
| 14 | Coven Hags ×6 + Goblin Shieldbearers ×8 | Warded / arcane, heal, behind a shield wall | Splash plus focus |
| 15 | **Ogre Warlord** ×1 + Ogre Bruisers ×4 | Heavy / siege, roar slows, **mini-boss** | Burst plus tank |
| 16 | Storm Hags ×12 | Warded / arcane, chain lightning | Spread placement |
| 17 | Harpy Matriarchs ×10 | Light / arcane, **flying** | Late anti-air |
| 18 | Ogre Executioners ×8 | Heavy / kinetic, cleave | Tank layers |
| 19 | Arena Champions ×14 | Heavy / true | Raw HP |
| 20 | **The Elder Chimera** ×1 | Heavy / siege, cleave, **boss** | Endgame DPS |
| 21 | **The Daughter of Sora Kell**: Sora Katra ×1 + Ogre Executioners ×4 | Warded / true, ranged, roar, **final boss** | Everything |

- **Scenery:** the lanes sit in a Droaam borderland at dusk (`src/client/holdfast/scenery.ts`, drawn by `board.ts`). It has a painted ground, a glowing Khyber fissure between the lanes, ruins and shard crystals, forests on the flanks, standing stones and bones in the marches the waves come from, and each faction's camp behind its own Bastion. Mist and motes drift over all of it. The props reuse the Castle Fight environment models through the shared `Battlefield` loader.
- **Targeting:** a creature can't attack the Bastion until it has crossed the leak line. Without this rule, the Colosseum Engines (range 6) shelled the Bastion from the grid and won games without ever leaking.
- **Bounty per wave:** 72 + 9 × (n − 1) gold total *(tune)*.
- **Creature stats:** each wave's HP and damage budget is `waveValue(n)` (150 + 85(n−1) + 5(n−1)², so 150 at wave 1, 1,320 at wave 10 and 3,570 at wave 20) times a per-wave tuning factor. `npm run holdfast-wavecheck` measures the smallest army that holds each wave, and the factors keep that within about 10% of `waveValue(n)`. Bosses carry their budget as more HP (×1.2) and less damage (×0.3).
- The two bosses (waves 10 and 20) pay 80% of their bounty per damage dealt and 20% on the kill, so damaging a boss you can't kill is still worth something.

### 6.1 Wave value table (Droaam roster)

The smallest army value (gold in fighters, no commander) that held each wave in at least 3 of 4 seeds, against the recommended value `waveValue(n)`. From `npm run holdfast-wavecheck -- 1 21 4 none`. Values below the target leave room for the bots, which hire miners before fighters; a commander lowers them a further 10–15%.

| Wave | Recommended | Karrnath held at | Talenta held at |
|---|---|---|---|
| 1 | 150 | 138 | 119 |
| 2 | 240 | 197 | 177 |
| 3 | 340 | 314 | 294 |
| 4 | 450 | 470 | 372 |
| 5 | 570 | 587 | 489 |
| 6 | 700 | 665 | 645 |
| 7 | 840 | 801 | 977 |
| 8 | 990 | 918 | 821 |
| 9 | 1,150 | 1,172 | 977 |
| 10 | 1,320 | 1,289 | 1,446 |
| 11 | 1,500 | 1,269 | 1,152 |
| 12 | 1,690 | 1,582 | 1,563 |
| 13 | 1,890 | 1,816 | 1,582 |
| 14 | 2,100 | 2,148 | 2,050 |
| 15 | 2,320 | 2,617 | 1,816 |
| 16 | 2,550 | 2,499 | 2,440 |
| 17 | 2,790 | 2,851 | 2,401 |
| 18 | 3,040 | 3,104 | 2,656 |
| 19 | 3,300 | 3,085 | 2,929 |
| 20 | 3,570 | 4,196 | 3,280 |
| 21 | 3,850 | 4,391 | 2,851 |

These were measured before wave 7 was eased by 7% (to 0.82); the targeting rule above changed waves 7, 9 and 16–17 the most. The wave check builds each army from scratch with all the gold, so it flatters Talenta: in real matches, where armies grow wave by wave, Talenta needed the stat bonus described at the top of this document. Waves 15, 20 and 21 are harder for Karrnath and easier for Talenta here; watch them in playtests.

## 7. Raiders, the Bastion, commanders and boons

### 7.1 Raiders (sends)

Raiders are bought with shards. One bought during the build phase joins the opponent's wave this battle; one bought during the battle joins the next wave. They spawn in the order tanks, then melee, then ranged.

| Raider | Shards *(tune)* | Kind | Income gained | Note |
|---|---|---|---|---|
| Goblin Cutthroat | 20 | Income | +5 | Cheap filler |
| Screech Harpy | 40 | Income | +10 | Flying |
| Hag Adept | 60 | Power | +9 | Heals raiders |
| Ogre Bruiser | 90 | Income | +22 | Tank |
| Colosseum Engine | 120 | Power | +18 | Siege, outranges most fighters |
| Chimera Whelp | 200 | Power | +30 | Splash, mini-boss |

Raiders are **hidden until the battle starts**: the opponent sees your saved shards but not what you queued (see §9).

### 7.2 The Bastion

- 3,000 HP, +150 per wave, and takes 70% damage from creatures. Its true-damage attack (80, +10 per wave) splashes. It regenerates 0.5% per second during the build phase.
- Two upgrade tracks, 20 shards per level, 10 levels each: **Attack** (+8%) and **Walls** (+6% HP and regeneration). A third track, **Wardstone** (an area pulse), was in the first draft; it is not built, because the Bastion has no area attack to improve.
- Every upgrade raises income like an income raider, so you can invest defensively instead of attacking.

### 7.3 Commanders

Aaren and Ruehnar return as commanders rather than units on the field. Each gives a passive perk and one active ability usable once per wave:

- **Aaren (artificer):** construct fighters get +12% HP. Active (build or battle phase): **Arcbolt Turret**, deployed on a free tile for one battle. During a build phase the tile is reserved and the turret goes up when the battle starts. It has 150 + 75 per wave HP and 6 + 5 per wave DPS (arcane, range 6).
- **Ruehnar (lore bard):** fighters within 3 tiles of your most valuable fighter attack 13% faster. Active (battle only): **Inspiring Ballad**, which heals your four most wounded fighters for 60% of their health and makes them attack 25% faster for 5 seconds.
- A player can also play with no commander (`commander: 'none'`); the calibration tools use it.

Measured with the wave check, each commander lowers the value needed to hold a wave by roughly 10–15%, for both factions. Aaren is a little stronger early and Ruehnar a little stronger late. Aaren's passive helps Karrnath more (Talenta has no constructs); his turret helps both.

Later, commanders also carry the draft playstyles. For example, one could offer "+4 income, lock one fighter" and another "+7 income, no rerolls".

### 7.4 Wave 10 boon

When wave 10's battle ends, both players are offered the **same 3 boons**, drawn at random from a pool of 15, and keep one. A player who hasn't chosen when wave 11's battle starts gets the first offered boon that needs no target. The pool, in `src/content/holdfast/commanders.ts`:

| Boon | Effect |
|---|---|
| Treasury | +350 gold now |
| Patronage | +28 income |
| Shard Rush | +120 shards now |
| Titan's Gift | one fighter: +2,500 HP for the rest of the match |
| Overcharge | one fighter: +60% damage for the rest of the match |
| Siegebreaker | the enemy Bastion loses 20% of its current health |
| Pawnbroker | selling refunds 90% instead of 50% |
| Miners' Guild | +4 miners (up to the cap) and +10 shards |
| Bulwark | your Bastion: +25% maximum health, healed now |
| Great Ballistae | your Bastion deals +60% damage |
| War Cry | all your fighters deal +8% damage |
| Ironhide | all your fighters get +8% HP |
| Quickening | all your fighters attack 8% faster |
| Bounty Hunter | creatures killed in your lane pay +25% gold |
| Warlord's Levy | raiders you send give +50% more income |

Values are scaled to the wave 10 economy, where the recommended value is about 1,300 and income is 40–70. In bot play Titan's Gift and Overcharge are the most picked; the bot prefers them by a fixed order, which is not evidence that they are the strongest.

## 8. UX and onboarding

- **Build:** click a fighter card (hotkeys 1–6), and the ghost snaps to the grid with its aura radius shown. Shift keeps the blueprint. U upgrades the selected fighter and X sells it.
- **Header strip:** the next 3 waves with icons, armor and attack type, flying and boss markers. Hovering shows the wave's tip.
- **Value bar:** your value against recommended, with the green/yellow/red colour.
- **Opponent panel:** their value, income, miners and saved shards. Tab shows their whole grid, and key 2 moves the camera to their lane.
- **Coach:** toggleable warnings, for example "No anti-air for wave 4", "Opponent is saving 120 shards", "Miners idle: you're at cap" or "Gold unspent at battle start".
- **Post-game:** per-wave graphs of value, income, miners, leaks and raids, plus a replay button.
- **Solo ladder:** bots named by rank (Recruit, Veteran, Captain, Warlord, Legend). Lower tiers make human mistakes, such as overbuilding, never saving and ignoring flying waves, and top tiers get bonus income.
- **Tutorial:** three guided waves against a Recruit bot, then free play.

## 9. Technical design

- **Simulation:** `src/sim/holdfast/` adds a `HoldfastState` built on the shared `Entity` type and a `stepHoldfast()` function with its own tick order:
  1. commands
  2. phase clock (build, battle, reset)
  3. income and miners
  4. statuses
  5. fighter and creature behaviour
  6. collision
  7. projectiles
  8. leaks and the Bastion
  9. win check

  Damage, statuses, shields, projectiles and troop abilities are reused from `combat.ts` and `units.ts`. Fighters need a new "hold and engage" behaviour: they leave their tile to chase targets within aggro and return when the battle resets. Creatures walk a straight lane path to the Bastion.
- **Commands:** `hf_place`, `hf_upgrade`, `hf_sell`, `hf_miner`, `hf_raid`, `hf_bastion`, `hf_ready`, `hf_boon` and `hf_commander`. They travel through the existing lockstep unchanged.
- **Hidden raids:** in lockstep both machines hold every command, so a modified client could read queued raids. A commit-reveal scheme fixes this: during the build phase `hf_raid_commit` sends a hash of the raid list plus a salt, and at battle start `hf_raid_reveal` sends the list, which is rejected if the hash doesn't match. The slice applies raids in the clear, and commit-reveal follows before any ranked play.
- **Determinism:** the existing determinism tests are extended to Holdfast. A full bot-versus-bot match must produce the same `stateHash` twice.
- **Replays:** the seed, mode config and command log, saved as JSON and replayed through `stepHoldfast`.
- **Disconnects:** a 60 s pause that the other player can skip. After that, the Holdfast bot takes over the missing player by issuing commands into the lockstep stream, so both machines stay in sync.
- **Balance tooling:**
  - `npm run holdfast-sim`: N bot-versus-bot matches with per-wave stats.
  - `tools/holdfast-wavecheck.ts`: finds the cheapest standard build that holds each wave, which gives `waveValue(n)`.
  - Every balance change is run against both before merging.
- **Telemetry:** per-wave arrays (value, income, miners, leaks, raids sent and received, fighter positions) are stored with each match record from day one.

## 10. Build plan

| Milestone | Contents | Done when |
|---|---|---|
| **M0: simulation core** ✓ | Grid, placement, phases, waves 1–10, fighters for both factions, leaks, Bastion, gold, income, miners | A headless test plays 10 waves with a scripted build; determinism test passes |
| **M1: playable vs bot** ✓ | Lane scene, placement UI, HUD (value bar, wave strip, opponent panel), Holdfast bot (one tier), menu entry | You can play a full match against the bot in the browser |
| **M2: full ruleset** ✓ | Raiders, Bastion upgrades, waves 11–21 and bosses, wave 10 boons, leak curve, commanders | Bot-versus-bot sim runs 21 waves; first `waveValue` table (§6.1) |
| **M3: online** | Holdfast over the existing lockstep, commit-reveal raids, disconnect takeover, replays | Two browsers finish a match with matching hashes |
| **M4: onboarding** | Tutorial, coach, post-game graphs, bot ladder, upgrade models | A new player can learn without reading docs |
| **M5: depth** | Warband draft, commander playstyles, balance pass from mass sims | 1,000-match sim with no dominant opener |

## 11. Open questions

1. **Format:** 1v1 is the primary format here. Do you also want 2v2 (shared Bastion, needs four-player netcode) on the roadmap?
2. **Setting names:** Holdfast keeps the Eberron names (Karrnath, Talenta, Mournland, dragonshards), which belong to Wizards of the Coast. Generic names would be needed before any commercial release.
3. **Castle Fight mode:** does it stay as the second mode, or will Holdfast replace it as the main menu's default?
