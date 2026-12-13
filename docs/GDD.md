# EBERRON: THE FRACTURED AGE
## Game Design Document — v4 — browser-first production specification
**Owner:** George Sowidan | **Status:** proposed design, pre-production | **Target:** Desktop browsers first; Windows wrapper later, Babylon.js + TypeScript

> Build your army. Lead your champion. Break the chains of fate.

## 1. Executive vision

The Fractured Age is a competitive fantasy army battler in which players command asymmetric armies drawn from George's tabletop campaign while personally controlling a powerful champion. Construction and economy determine what marches into battle; positioning, timely spells, and teamwork determine whether those forces survive. It combines the accessibility of automatic army combat with the moment-to-moment agency of a hero-focused RTS.

The fiction is a standalone, noncanonical conflict inside the Inbetween: echoes of nations, friendships, villains and lost timelines collide as the Architect's reality fractures. Each match is an alternate possibility rather than a retelling or alteration of the completed campaign. Champions can fight alongside or against one another regardless of their original allegiances. The game uses the campaign's original characters and invented mechanics; references to the published Eberron setting are intended for a private campaign project. A public commercial release would require appropriate permissions or original replacement names, lore and visual designs.

### Design pillars
1. **Armies are the strategy.** Composition, economy and counterplay matter more than individual hero damage.
2. **Champions are the agency.** Players have meaningful actions during every battle, but cannot replace an army.
3. **Factions genuinely differ.** Each has a strategic engine, not merely a different color scheme.
4. **Readable spectacle.** Large battles, memorable silhouettes, clearly telegraphed spells, no dependence on precision unit micro.
5. **Campaign resonance.** Familiar character relationships and story mechanics become playable systems, not just references.
6. **Finishable first.** A small complete local game precedes online multiplayer and a large content roster.

### Audience and product
Existing campaign players, nostalgic custom-map players, RTS players who dislike heavy micromanagement, and people who enjoy asymmetric builds. Sessions should allow a losing team to recover without making early investment irrelevant. No permanent power progression, paid stat advantages, or randomized purchases.

## 2. Game overview

| Feature | First release target |
|---|---|
| Platform | Desktop Chrome/Edge/Firefox; mouse and keyboard; optional Windows wrapper |
| Modes | Skirmish vs bots, local sandbox; online 1v1 and 2v2 after networking milestone |
| Match length | 20–30 minutes, hard cap 35 minutes |
| Camera | Orthographic, elevated 3/4 view, pan/zoom |
| Match structure | Continuous battle, synchronized reinforcement pulses |
| Victory | Destroy opposing Nexus; tiebreak at cap |
| Player role | Build, upgrade, command one champion, direct army rally policy |
| Launch scope | 4 factions, 12 champions, 1 competitive map |
| Expansion scope | additional factions and maps after release, cooperative scenarios |

No manual control of ordinary soldiers. No worker harvesting, building outside your own territory, hero inventory courier, or freeform RTS technology tree. These are deliberate exclusions to reduce complexity and maintain focus.

## 3. Match loop

### Before the battle
Choose mode, team, faction and champion independently. In ranked play, faction duplicates are allowed across teams but not within a team; champion duplicates are disallowed within a team. Opposing selections become visible after lock-in. Players have 45 seconds to choose, with a random eligible choice on timeout. A 20-second preparation period provides starting resources and building placement. Players may read enemy faction and champion summaries without seeing hidden building plans.

### During the battle
- Every 20 seconds all production structures release their queued reinforcement into their lane.
- Spend gold to establish production, improve units or unlock a higher tier.
- Fight with your champion using four abilities, basic attacks and movement.
- Adjust army policy at base: balanced, protect champion, focus frontline, or advance aggressively. Policy changes apply to the next wave, avoiding unit micromanagement.
- Fight over two rotating Manifest Anchors for economic or tactical advantage.
- React to rival investments by switching production, purchasing counters, or improving complementary units.
- Unlock a faction signature project and a champion ascension as the match escalates.
- Break enemy defensive gates and defeat their Nexus.

### Match pacing
| Phase | Time | Expected decisions |
|---|---|---|
| Opening | 0–4 min | Establish income and first production, learn opponent |
| Contest | 4–10 min | Tier II, counters, first Anchor, hero engagement |
| Escalation | 10–17 min | Tier III, lane pressure, battleground events |
| Endgame | 17–30 min | Keystone projects, ascension, coordinated siege |
| Overtime | 30–35 min | Increasing siege pressure and final tiebreak |

A Nexus reaching zero HP ends the match immediately. At 35 minutes compare Nexus HP percentage, then destroyed gates, then total Anchor captures; a complete tie is a draw. No hidden score or kill-count tiebreak.

## 4. Map: The Fractured Crossing

A symmetrical 96 × 64 logical-cell battlefield. Two team sanctuaries sit at opposite ends. Two parallel paths connect them, with central crossing routes available **only to champions**. Each team lane has one outer gate and one inner gate, with independent HP. Armies advance from a protected staging area to the opposite base. There are no build plots or build grids: each team's sanctuary, from its map edge up to its outer gate line (about 24 × 64 cells), is open ground on which its players may build anywhere legal. Ordinary armies cannot be blocked by player structures.

**Free placement.** A structure may go anywhere inside its team's territory, provided it lies outside every no-build zone: the lane roads (marked, 6 cells wide), the 3-cell apron around each gate, the Nexus, the champion respawn platform, the lane staging areas and the 2-cell map border. Structures need 1 clear cell around them, so units can always leave and the base always stays walkable. Positions snap to the 1-cell logical grid used for simulation and validation; this keeps placement deterministic and is not a build grid the player sees. In 2v2 both teammates share the sanctuary on a first-come basis, and each structure flies its owner's banner color.

**Where you build matters.** Units appear at their structure's exit, walk to their lane's staging point and then follow the lane. Each production structure feeds one lane, by default the lane with the shorter path from where it stands; the player can switch it in the building panel from the next pulse. To keep waves together, a player's units in one pulse wait at the staging point until the last of them arrives, or for 4 seconds, and then march together. Building near a lane mouth gets units into a fight sooner; building deep in the sanctuary keeps space by the lanes free for later structures and the Keystone. In 2v2 each player still has a primary lane, which sets the default for new structures, bot behavior and threatened-gate alerts, but any structure may feed either lane.

Gates cannot be repaired above 75% after first damage; no repairs during an active attack. A fallen gate stays destroyed. Towers threaten attackers but cannot shoot through intact enemy gates. Bases prohibit enemy champion entry behind the inner gate until it falls.

Anchors sit on the central crossings, reachable by champions without crossing the gates. First spawns at 4:00, then every 3 minutes, alternating sides. Channel 4 seconds while no enemy champion contests the radius. Captured Anchor grants 60 gold per allied player and a choice of a 20-second team-wide +10% movement speed or +10% attack speed. One buff per team; no stacking. Capture resumes at zero after interruption. Unclaimed Anchor despawns after 90 seconds.

While placing a structure, the ghost shows its footprint, the lane it will feed, its route to the staging point and an estimated march time. Camera shortcuts jump to champion (Space), base (F1), and threatened gate (F2). Minimap displays armies, visible heroes, gates and Anchor state. Rear construction is visible only to its owner/team until scouting reveals it, with fog disabled for the earliest prototype.

### Later maps
- **Siege of Gatherhold:** arid cliffs and ruins, dinosaur silhouettes, seasonal sandstorm slow fields.
- **The Ashen Spires:** snowy Karrnath factory approach, periodic neutral supply objective; avoid arbitrary lane blockage.
- **The Lighthouse of Dollurh:** island bridges and spirit geometry, temporary planar buffs.
Map variants use the same competitive distances, lane topology and objective budget until balance is proven.

## 5. Economy and construction

All numbers below are initial tuning hypotheses, not tested balance.

| Parameter | Initial value |
|---|---:|
| Starting gold | 420 |
| Passive income | 8 gold/sec |
| Reinforcement pulse | 20 sec |
| Build time | 5 sec Tier I; 8 sec Tier II; 12 sec Tier III |
| Tier II unlock | 480 gold, available after 3 min |
| Tier III unlock | 850 gold, available after 10 min |
| Building sell refund | 60% of purchase and upgrade costs |
| Combat income | No personal last-hit gold |
| Team gate bounty | 90 gold to each opposing player |
| Max army | 60 population slots per player |
| Champion attribute upgrades | None purchased separately at MVP |
| Structure limit | 10 per player plus Keystone; free placement inside own territory |
| Nexus / outer gate / inner gate HP | 12,000 / 3,500 / 5,000 |

An income structure costs 220 gold and grants +1.5 gold/sec, maximum 3 per player. Simple break-even is about 147 seconds, ignoring opportunity cost. A player can sell structures but cannot reclaim gold in combat or while a structure is constructing. Construction may be canceled for a full refund before completion; once complete normal selling applies. Building upgrades retain the footprint and replace the existing production recipe. Automatic spawn has no per-wave cost. Reinforcements exceeding cap are skipped, not banked. Player sees a cap warning and can sell or pause buildings.

No kill snowball: gold primarily comes from time and objectives. Gates grant a limited one-off reward. A losing team retains full passive income, and its champions respawn closer to a pushed fight; no invisible damage bonuses. Players cannot transfer gold in MVP.

### Construction interaction
Click blueprint → ghost follows cursor anywhere in your territory, snapping to logical cells → green/red footprint with the reason it is invalid (outside territory, no-build zone, overlap or missing clearance, structure limit, gold) plus lane and route preview → click confirms (the exit automatically faces the structure's lane route) → reserve cells and subtract gold atomically → construction countdown → activated structure joins next eligible pulse. Right-click cancels selection. Structures are protected from enemy attacks; tactical decisions target armies and gates, not economic griefing. In endgame, pushing Nexus is decisive. A signature project occupies 2 × 2 and replaces rather than duplicates a faction's strategic centerpiece.

## 6. Combat system

### Unit archetypes
| Role | HP | Damage/hit | Attack interval | Range (units) | Move speed |
|---|---:|---:|---:|---:|---:|
| Infantry | 300 | 30 | 1.0 s | 1.4 | 3.0 |
| Skirmisher | 200 | 25 | 0.9 s | 5.0 | 3.4 |
| Vanguard | 650 | 38 | 1.4 s | 1.5 | 2.4 |
| Artillery | 240 | 105 | 2.4 s | 8.0 | 2.1 |
| Caster | 230 | 45 | 1.6 s | 5.5 | 2.6 |
| Support | 260 | 18 | 1.5 s | 4.5 | 2.6 |
| Monster | 1,300 | 95 | 1.7 s | 2.0 | 2.4 |

These values describe neutral reference units; faction variants modify them by bounded percentages. World units are logical, not pixels. No random critical hits or evasion in competitive mode. Damage types: kinetic, arcane, siege. Armor tags: light, heavy, structure. Multipliers:

| Attack / target | Light | Heavy | Structure |
|---|---:|---:|---:|
| Kinetic | 1.15 | 0.80 | 0.65 |
| Arcane | 0.90 | 1.15 | 0.75 |
| Siege | 0.80 | 1.00 | 1.45 |

Final damage = base × type multiplier × outgoing modifiers × incoming modifiers, rounded once to nearest integer. Clamp combined incoming mitigation to 60%. Shields absorb final damage before HP. Healing is a separate event; no overheal unless ability explicitly creates a shield. Friendly fire disabled. Status effects use categories: buffs, debuffs, hard control, displacement. Same-named statuses refresh duration, do not stack unless defined. Hard control on champions capped at 1.5 seconds per hit with 3 seconds of 50% reduction after expiry. Bosses resist displacement and receive only slow rather than stun.

### Automatic behavior
States: spawn → march → acquire → attack/cast → reacquire → march → die. Units follow authored lane waypoints with a small lateral slot offset. Within engagement radius they check nearest valid opposing target, role priorities and assigned policy. Artillery prefers structures if in range; skirmishers prioritize uncovered casters; vanguards protect allies by intercepting near enemies; casters cast on eligible groups. Target lock persists 1 second unless target dies, becomes unreachable or goes out of range. No global search every frame. Use a spatial hash for proximity and a steering separation radius to avoid stacks; no per-unit full-map navigation requests. Champions use navigation and collision separate from army routing.

Gate cannot be attacked until ahead-of-gate blockers within its engagement area are cleared or explicitly targeted by artillery. Units automatically retarget Nexus after last lane gate falls. Flight is a cosmetic/role trait in MVP, not an entirely independent movement layer. Flying units obey lanes and can be targeted by ranged and melee abilities (melee represents interception when they attack).

### Combat readability
Colored ground targeting rings precede major attacks by at least 0.5 seconds. Use silhouette, shape and icon in addition to team color. HP bars on hover, reduced crowd bars by default; prominent bars for heroes, elite units and structures. Status icons show duration. Camera shake limited and toggleable. Telegraphs appear above scenery, below units. Avoid overlapping flashes. Damage numbers optional.

## 7. Faction roster and identity

Four launch factions deliberately cover different playstyles. Remaining factions are expansions. The champion system is independent; faction portraits and champion selections can form noncanonical combinations through the Inbetween framing. All army unit names and mechanics in the tables are proposed adaptations rather than statements of campaign canon.

### Common roster structure
Every faction has six regular production choices: two early, two mid-tier, two late; one economic structure; one signature project. Standard prices: T1 150/180, T2 280/320, T3 460/520, signature 900. A unit recipe produces 2 infantry, 2 skirmishers, 1 vanguard, 1 artillery, 1 caster/support, or 1 monster per pulse, subject to cap. Each faction's named units below override these counts explicitly where specified. Upgrades cost 60% of basic building price per level, max two; +12% HP and damage per level, additive; ranks cannot exceed unlocked tier minus one. Noncombat utility scales only if its card says so.

### F1. Karrnath — The Iron Legion (merged Cannith and Karrnath)
**Color:** charcoal steel, crimson standards, cobalt arcane circuits. **Role:** magitech undead, defensive sustain and technological scaling.
**Passive: Harmony Lattice.** Every three nearby Iron Legion units gain +5% attack speed, maximum 15%, checked once per second within 5 units. **Soul Recycling:** every five non-summoned Iron Legion deaths grants a charge (cap 3); next pulse consumes one to shield nearest injured allied Iron Legion unit for 100 HP for 5s. No recursive charges or revived units. Both systems should be tuned together.
| Tier | Building / unit | Recipe and function |
|---|---|---|
| I | Ossuary Forge / Undying Legionary | 2 heavy infantry; +10% HP |
| I | Rail Workshop / Arcbolt Drone | 2 skirmishers; arcane shots |
| II | Obsidian Foundry / Augmented Death Knight | 1 vanguard; 90 self shield every 12s |
| II | Relay Lab / Harmony Technician | 1 support; repairs/heals 60 allied Iron Legion HP every 5s |
| III | Siege Laboratory / Obsidian Artillery | 1 artillery; siege shot, 0.8s telegraph |
| III | Prototype Vault / Rhodar-pattern Colossus | 1 monster; every third strike cleaves 3 targets |
| Keystone | Nexus Core | Overclock: +25% attack speed for nearby Iron Legion troops for 8s, CD 75s |
Economy: Ashen Refinery. Counterplay: arcane damage against heavy armor, spread pressure and support disruption. Cannith is a thematic component, not an independent playable faction.

### F2. Talenta — Clans of Gatherhold
**Color:** ochre, terracotta, bone, feather accents. **Style:** momentum, fast beasts, frontline support. **Source:** Rex, Vala, Mora, the siege and worm ritual (sessions 50–53).
**Passive: Pack Momentum.** Units that have marched uninterrupted for 4s gain +15% speed until first attack; first attack deals +20% damage. Re-trigger only after 8s out of combat.
| Tier | Building / unit | Recipe and function |
|---|---|---|
| I | Hunter Camp / Clanspear | 2 infantry; +15% speed; kinetic |
| I | Raptor Pen / Raptor Scout | 2 skirmishers; short ranged attacks; +20% speed |
| II | Beast Enclosure / Horncrest Charger | 1 vanguard; charge slows enemy by 30% for 2s |
| II | Spirit Lodge / Tribal Mender | 1 support; heals 75 HP to weakest nearby ally every 6s |
| III | Thunder Roost / Storm Rider | 1 caster; lightning hits up to 3 targets at 70% damage |
| III | Great Beast Reserve / Tyrant Beast | 1 monster; roar slows nearby attack speed 15% for 4s every 15s |
| Keystone | Worm Shrine | Sandworm emergence, line damage 260, knockback non-elites, cooldown 80s |
Economy: Trade Encampment. Counters: durable defensive lines, slows, sustained ranged pressure. Strong opening tempo and flanks; less reliable in long stationary engagements.

### F3. Droaam — The Oracle's Dominion
**Color:** plum, moss, copper, stone. **Style:** diverse monsters, debuffs, conditional control. **Source:** Graywall, colosseum, Zenathra and the Oracle (sessions 57–74).
**Passive: Exploit Weakness.** First hit from a Droaam unit on a target affected by hard control or slow deals +15% damage, internal cooldown per target 5s.
| Tier | Building / unit | Recipe and function |
|---|---|---|
| I | Mercenary Den / Goblin Raider | 2 infantry; light, fast |
| I | Harpy Eyrie / Screech Harpy | 2 skirmishers; applies short reveal |
| II | Ogre Pit / Ogre Bruiser | 1 vanguard; every third attack slows 25% |
| II | Hex Circle / Hag Adept | 1 caster; places 15% damage vulnerability for 3s every 9s |
| III | Arena Foundry / Colosseum Engine | 1 artillery; siege, splash |
| III | Monster Enclave / Chimera | 1 monster; cleave with 1s ability wind-up |
| Keystone | Oracle's Mirror | Predictive zone: enemies marked after 2s take 180 arcane damage and are slowed for 3s; cooldown 75s |
Economy: Graywall Market. Counters: cleanse, spread formations, sustained ranged damage; relatively fragile early.

### F4. Argonnessen — The Dragon Host
**Color:** ivory, jade, gold and volcanic black. **Style:** low-count elite armies, long-range breath attacks, defensive scales. Replaces the Abyss/Architect as a playable faction; neither Abyss nor Architect armies are playable in this scope. The Architect may remain a story-only antagonist.
**Passive: Ancient Scales.** Elite dragon units reduce the first incoming hit every 8s by 35%; no stacking with duplicate scale statuses. Ancient Dragons occupy 3 population slots, Wyverns 2, all other regular units 1.
| Tier | Building / unit | Recipe and function |
|---|---|---|
| I | Scale Barracks / Dragonborn Sentry | 2 infantry, heavy, +10% HP |
| I | Drake Roost / Drake Scout | 1 skirmisher, +25% HP, +15% speed |
| II | Wyrm Guard Hall / Scale Warden | 1 vanguard, shields self 100 every 10s |
| II | Prophecy Spire / Prophecy Seer | 1 support, grants nearest elite +15% attack speed for 4s every 10s |
| III | Wyvern Eyrie / Storm Wyvern | 1 artillery, lightning splash; range 7 |
| III | Ancient Aerie / Ancient Dragon | 1 monster, cone breath every 12s, 180 arcane, 1s telegraph |
| Keystone | Dragon King's Seat | Target lane: allied units gain 20% mitigation for 6s and dragon breath cooldowns reduce by 3s; 90s CD |
Economy: Hoard Treasury. Counterplay: cheap swarm pressure, arcane damage, spread armies. Flying is visual only until a separate air-combat system is justified. Ancient Dragons use 3 population; Wyverns use 2. No instant global devastation.

### Expansion factions (not MVP)
| Faction | Core engine | Proposed army | Signature |
|---|---|---|---|
| Vadalis | Select beast mutations at construction; mutually exclusive | Hellhounds, great apes, yetis, modified raptors, dragon riders | Luthar's Summoning Array |
| Twilight Sanctuary | Shields, planar adaptation, rescue | Sanctuary guards, astral scouts, living shadows, planar adepts, allied spirits | Manor Key: brief reinforcement portal |
| Dal Quor | Dream marks and temporary illusions; no permanent control | Dream shades, nightmare stalkers, quori vessels, psychic casters | Moon of Dreams |
| Dollurh | Collect fading echoes; revive limited temporary shades | Wandering shades, husks, soul wardens, crystal guardians | Ledger of Breath |
| Aundair | Spell themes and cooldown cycles | Spellblades, ward mages, arcane batteries, elementals | Aurala's Conclave |
| Independent Clans / Resistance | Flexible contracts and infiltration | Changeling agents, militia, scouts, saboteurs | Communications Uprising |

Only promote an expansion faction if its engine and visual identity are different from existing factions. Create an inexpensive greybox balance pass before commissioning art.

## 8. Champion design

Each player controls one champion with right-click move/attack, Q/W/E/R skills, and a contextual interact key F. Skills have fixed cooldowns, no shared mana bar at launch; Lathan has his own personal purse. Basic attacks require range and respect cooldown. Hold Shift for queued movement (maximum five waypoints). Stop command S cancels current movement, not already resolved attacks. Cast indicator communicates range and area. Clicking friendly unit does not cause attack. Champions do not collide with allied units strongly enough to block their movement.

Base level 1 HP 950, DPS 45, range 1.8 melee or 5.5 ranged, speed 4.4. Role variants: tank +25% HP/-15% DPS, assassin +15% speed/-15% HP, support -10% DPS, mage long range/-15% HP. All begin with Q/W/E; R unlocks at 4 min. Levels gained automatically every 2 minutes to level 10, +5% base HP and DPS per level; no individual last-hit XP. At 8 min choose one of four Technique talents and at 16 min one of four Mastery talents (see Talent system); choices cannot be changed. Numbers below are level-1 values; ability damage/healing scales +3% per level. Respawn at allied base after 12s + 0.8s per elapsed minute capped at 32s. No gold loss on hero death, no enemy hero kill bounty. Spawn invulnerability 3s, ends if attacking/casting.

**Cap:** hero abilities should contribute no more than roughly 25–35% of sustained team combat damage in normal tests. Hero ultimates cannot damage Nexus directly. Enemy champions take 70% of stated ability damage, buildings take no champion ability damage unless specifically stated; basic attacks may damage gates at 50% output.

### Talent system
Talents are each champion's mid-match identity choice. No talent is a plain stat increase. Each one changes what an ability does, how it is aimed or what it triggers, or gives the player's army a new automatic ability. Where a talent includes a number, it is there to make the new behavior work, not as a +X upgrade.

| Tier | Unlock | The four options, always in this order |
|---|---|---|
| Technique | 8 min | Q rework · W rework · E rework · Warband |
| Mastery | 16 min | R variant · R variant · passive rework · Warband |

- **Choosing.** Pick one talent per tier; the pick lasts the whole match. When a choice is waiting, the talent button on the hero bar pulses; click it or press T (rebindable) to open four cards. The game keeps running and the choice waits until made. Teammates can see that it is pending. Bots pick from a preference table for their difficulty. Picking Warband at both tiers is allowed and gives the army two granted abilities.
- **Reworks** change behavior, not the slot. The ability keeps its key, cooldown and level scaling unless the talent says otherwise. Its tooltip, cast indicator and effects switch to the new version, with a different shape or tint so opponents can tell which version is coming. Transformations (Mora, Khazarath, Ruehnar) use the reworked Q/W/E wherever the transformation keeps those skills.
- **Warband talents** give automatic abilities to units produced by the champion owner's own structures: units already on the field receive them at once, and new units receive them as they spawn. They are defined by unit role (infantry, skirmisher, vanguard, artillery, caster, support, monster), so they work with every faction. They never apply to a teammate's units, or to champion summons unless stated. The unit's AI triggers them; the player never controls units by hand. Affected units show the champion's sigil on their banner or shoulder, and the hover tooltip lists the granted ability. The same Warband ability never stacks with itself.
- **Temporary units** created by talents (shades, sketches, raptors, copies, hired guards, afterimages) share a cap of 8 per player with base-kit summons. They use no population, trigger no death-based effects (Soul Recycling, Martyr's Rite, Coin Pouches, Unquiet Ranks and similar), and can never be revived or copied.
- **Allegiance changes** last at most 8 seconds and never affect champions, bosses or Keystone effects. The unit keeps its current HP and returns to its owner, and it counts toward neither player's caps.
- **Death prevention** ("cannot drop below 1 HP", "set to 10% HP instead") is not resurrection and triggers at most once per unit per cast. Hard control from talents obeys the champion control cap.
- **Budget.** Damage from Warband abilities is logged as its own talent category and counts toward the hero damage-share cap. Target: no more than about 8% of an army's total damage in tests.

### Launch kits — revised from the player's class descriptions

All kits are original RTS interpretations. Stats and cooldowns are provisional. Q/W/E unlock at start, R at minute four; each champion offers four Technique talents at minute eight and four Mastery talents at minute sixteen. Ability values are level-one before global scaling. CDs in seconds. Ordinary troop damage and healing follow the global rules. Every hero uses the same four-slot UI even when transformed.

#### Vala — Ranger (ranged DPS / hunter)
Passive: Hunter's Focus — every third basic arrow against the same target adds 35 damage; switching target resets count.
- Q Piercing Volley (8s): line length 8, 125 kinetic damage, hits up to 4 enemies.
- W Snare Trap (13s): place trap within 6, lasts 12s, first enemy within 1.5 triggers 80 damage and 40% slow for 3s; max 2 traps.
- E Woodland Step (12s): dash 4 units, next arrow slows by 25% for 2s.
- R Wild Hunt (70s): mark up to 5 enemies in radius 5 for 8s; Vala gains 25% attack speed against marks; allies deal 10% more damage to them.
- **Technique (8 min), pick 1 of 4:**
  - *Fan of Arrows* (Q): Piercing Volley becomes a 50° cone of range 6 that hits every enemy inside for 90 instead of a 4-target line.
  - *Tripwire* (W): two traps within 6 of each other are joined by a visible tripwire. An enemy crossing the wire springs both traps at once; troops are rooted for 1s, champions are slowed instead.
  - *Vault and Loose* (E): Woodland Step ends with a free Piercing Volley in the dash direction at 50% damage. It does not start Q's cooldown.
  - *Packhunters* (Warband): your skirmishers learn Hunter's Focus. Every third shot on the same target adds 20 damage, and they switch to enemies marked by Wild Hunt when one is in range.
- **Mastery (16 min), pick 1 of 4:**
  - *The Long Hunt* (R): Wild Hunt marks one enemy champion or elite unit for 12s. The mark reveals it and makes it take 20% more damage from every allied source. If it dies while marked, Wild Hunt's cooldown drops by 40s.
  - *Arrow Storm* (R): Wild Hunt becomes a 3s channel. Vala roots herself and rains six volleys of 45 damage over radius 5. Every enemy hit is marked for 5s.
  - *Predator's Patience* (passive): Hunter's Focus no longer resets when Vala switches targets. Each target keeps its own count for 6s, and the third-shot bonus also slows by 25% for 1.5s.
  - *Trapper's Kit* (Warband): your infantry carry snares. When one dies, it leaves a snare where it fell for 8s (40 damage and a 30% slow for 2s on the first enemy to step in). Maximum 4 active per player.
Art: bow, quiver, trap, arrow trail, marks; actual outfit from player reference. No permanent melee bruiser role.

#### Mora — Dinosaur Druid (shapeshifting tank / summoner)
Passive: Primeval Instinct — healing a beast grants it 10% movement speed for 4s.
- Q Raptor Call (12s): summon one raptor (220 HP, 25 DPS, 12s duration, max 1).
- W Ancient Grove (14s): area radius 3 heals allies 30/sec for 4s.
- E Horned Charge (14s): briefly assume ceratopsian form and charge 5 units, 110 damage and 0.75s stun to troops.
- R Apex Wild Shape (80s): transform into tyrannosaur for 12s, +35% max/current HP and melee cone attacks, Q/W/E retain cooldowns and use roar-themed visual equivalents. Restore remaining HP percentage on exit; death ends transformation.
- **Technique (8 min), pick 1 of 4:**
  - *Pack Call* (Q): Raptor Call summons two small raptors (130 HP, 15 DPS, 12s, max 2). On arrival each one leaps to the farthest enemy within 5.
  - *Walking Grove* (W): Ancient Grove moves with Mora for its whole duration, at radius 2.5.
  - *Stampede* (E): Horned Charge no longer stuns. It scoops up the first 3 troops it hits and drops them at the end of the charge for 110 damage; bosses and elites are only damaged. Allies Mora charges through gain 20% movement speed for 3s.
  - *Primal Kinship* (Warband): your vanguards and monsters count as beasts for Primeval Instinct and gain Feral Surge. Once per life, at 40% HP, they heal 15% of max HP over 3s and gain 15% attack speed for 4s.
- **Mastery (16 min), pick 1 of 4:**
  - *Matriarch* (R): Apex Wild Shape calls a tyrannosaur instead of becoming one: 1,400 HP, 80 DPS, 12s. It follows Mora, who stays in druid form, and her Ancient Grove heals it for double.
  - *Extinction Roar* (R): transforming starts with a roar in radius 5. Enemy troops flee for 1.25s (counts as hard control); enemy champions are slowed by 40% for 2s.
  - *Old Blood* (passive): Primeval Instinct now applies to every ally Mora heals, and beasts she heals also gain 15% attack speed for 4s.
  - *Dino Wranglers* (Warband): each pulse, one of your infantry arrives mounted on a raptor. When the rider dies, the raptor fights on for 10s (150 HP, 18 DPS). It uses no population.
Art: normal form, raptor companion, horned charge form, tyrannosaur form, leaves/dust and roar.

#### Aaren — Artificer (gadgets / engineer support)
Passive: Workshop — every third gadget cast reduces next basic ability CD by 2s, once per 10s.
- Q Arcbolt Turret (12s): deploy turret within 6; 250 HP, 30 DPS, 12s, max 1.
- W Shield Projector (14s): deploy emitter, allies in radius 3 receive 100 shield once on entry, lasts 6s, max 1.
- E Repair Drone (12s): target ally within 7, drone heals 120 over 3s; +30 for constructs.
- R Tapestry Array (75s): activate network of gadgets in radius 5 for 8s, allies gain 15% attack speed and 40 shield every 3s.
- **Technique (8 min), pick 1 of 4:**
  - *Walker Turret* (Q): the Arcbolt Turret grows legs and follows Aaren, staying within 4 of him (200 HP, 30 DPS, 12s).
  - *Repulsor Dome* (W): Shield Projector raises a dome of radius 3 instead of granting shields. Ranged attacks and projectiles fired from outside the dome deal 40% less damage to allies inside it.
  - *Drone Swarm* (E): Repair Drone splits into 3 drones. Each one latches onto the lowest-HP ally within 5 of the target and heals it 50 over 3s; the construct bonus still applies.
  - *Field Retrofits* (Warband): your skirmishers carry a fold-out mini-turret. The first time each one enters combat in a life, it deploys the turret beside itself (80 HP, 10 DPS, 6s).
- **Mastery (16 min), pick 1 of 4:**
  - *Overclocked Array* (R): Tapestry Array stops buffing allies. Instead, lightning arcs between all of Aaren's active gadgets for 8s, dealing 40 arcane per second to enemies on each arc, and the turret attacks 50% faster.
  - *Grand Workshop* (R): Tapestry Array places a stationary workshop within 6 for 10s. Every 2s it assembles a drone (120 HP, 18 DPS, max 5) that lasts until 6s after the workshop closes.
  - *Salvage* (passive): when a gadget expires or is destroyed, it explodes for 60 arcane in radius 2 and takes 2s off that gadget's cooldown.
  - *Construct Integration* (Warband): Aaren's healing treats all your units as constructs (+30 bonus). Each of your support units carries a tiny repair drone: every 8s its heal also lands on a second ally.
Art: tool rig, turret, projector, repair drone, connecting energy cables. Deployables are not permanent buildings.

#### Ruehnar — Lore Bard (mounted support / spear powerup)
Passive: Griffon Companion — persistent cosmetic/functional companion follows Rue, cannot block armies; when Rue casts a skill, griffon strikes nearest enemy for 30 damage, internal CD 6s.
- Q Lore's Refrain (8s): cone range 6, 100 arcane and 10% allied attack-speed buff for 3s.
- W Inspiring Ballad (13s): heal ally 115 and cleanse a slow.
- E Griffon Dive (14s): target area within 8, griffon swoops for 115 damage and applies 25% slow for 2s.
- R Spear of Resolve (75s): 12s melee powerup, +25% movement, +30% basic damage, spear thrusts cleave; Q becomes spear sweep, W/E retain support/griffon effects and all cooldowns persist.
- **Technique (8 min), pick 1 of 4:**
  - *Marching Cadence* (Q): Lore's Refrain becomes a 6s song around Rue (radius 4). Allies inside gain 10% attack speed and 10% movement speed. Each enemy that enters the song takes 30 arcane damage once.
  - *Duet* (W): Inspiring Ballad heals its target for 115, then bounces to 2 more allies within 4 for 60% each. Only the first target is cleansed.
  - *Griffon's Grip* (E): Griffon Dive grabs the first ordinary enemy troop it hits and drops it 4 units toward Rue. Champions, elites and bosses are slowed by 40% for 1.5s instead.
  - *Battle Hymn* (Warband): when 4 or more of your units fight within 4 of each other, they sing a Rally Verse once every 15s: each heals 40 and deals 10% more damage for 4s.
- **Mastery (16 min), pick 1 of 4:**
  - *Skyborne Lance* (R): Spear of Resolve mounts Rue on the griffon for 10s. She ignores unit collision and moves 40% faster, and her basic attacks become dive strikes that hit radius 1.5. Gate and base entry rules still apply.
  - *War Banner* (R): Rue drives the spear into the ground within 8 instead of wielding it. For 10s, allied troops within 5 of the banner gain 25% movement speed and 20% damage, and their attacks cleave one extra target.
  - *Bonded Wings* (passive): the griffon strikes on every ability cast (internal cooldown 3s). When Rue drops below 30% HP, it shields her for 150, once per 30s.
  - *Heraldic Griffons* (Warband): each pulse, a spirit griffon escorts the highest-HP unit you release. It strikes the escorted unit's target for 25 every 4s and vanishes when that unit dies.
Art: bard base pose and instrument reference, spear stance attacks, griffon ground/fly/dive, music notes.

#### Rook — Blood of Vol Paladin (martyr / frontline guardian)
Passive: Sacred Life — first ally saved from lethal damage by Rook's shield every 20s heals Rook 80; trigger when shield absorbs a hit that would otherwise kill.
- Q Blood Oath (9s): melee strike for 130; Rook spends 4% current HP (cannot self-kill), shields closest ally for 90.
- W Martyr's Bond (15s): link ally within 7 for 5s; Rook takes 25% redirected final damage (not re-mitigated), breaks beyond 9 or on death.
- E Lay on Hands (14s): heal target 160, spends 8% current HP; self-target is allowed, cost paid first.
- R Refusal of Death (85s): for 6s allied troops in radius 5 receive 130 shield and 15% mitigation; Rook loses 12% current HP on cast; no true resurrection.
- **Technique (8 min), pick 1 of 4:**
  - *Oath of Many* (Q): Blood Oath splits its shield across up to 3 nearest allies, 60 each. The HP cost is unchanged.
  - *Chain of Martyrs* (W): Martyr's Bond links up to 3 allied troops within 5 instead of one ally, redirecting 20% from each. A link breaks when its troop dies.
  - *Transfusion* (E): Lay on Hands becomes a 2s beam that heals 100 per second while Rook loses 4% of current HP per second. Rook can move at 50% speed while channeling.
  - *Shieldbrothers* (Warband): your vanguards gain Bodyguard. Once every 10s, when an ally within 3 would take a single hit over 60 damage, the vanguard steps in and takes that hit with 30% mitigation instead.
- **Mastery (16 min), pick 1 of 4:**
  - *Last Stand* (R): Refusal of Death centers on Rook instead of shielding troops. For 5s Rook cannot drop below 1 HP, and 50% of the damage taken by allied troops within 5 is redirected to him. When it ends, he heals 30% of the damage he absorbed.
  - *Bloodline Covenant* (R): replaces the shield. For 6s, an allied troop within 5 that would die is set to 10% HP instead, once per unit per cast. This is death prevention, not resurrection.
  - *Sanguine Font* (passive): 50% of all HP Rook spends is stored as Blood (cap 200). His next heal or shield adds the stored Blood to its amount.
  - *Martyr's Rite* (Warband): when one of your units dies, the nearest allied unit within 4 gains a 60 shield for 4s. Each unit can receive this at most once every 6s.
Art: paladin armor, shield/weapon based on player reference, blood-red sigils, sacrifice link. Martyr themes expressed as protection, not permanent self-destruction.

#### Dior — Manifest Zone Cleric (zone controller)
Passive: planar attunement cycles Fernia, Mabar, Irian after each zone closure; HUD shows next plane.
- Q Open Manifest Zone (10s): create radius 3 for 5s, max 1. Fernia burns 35/sec, Mabar slows enemies 30%, Irian heals allies 35/sec; new cast closes previous zone.
- W Close Manifest Zone (12s): collapse active zone within 10, triggering 100 area damage for Fernia, 1s troop stun for Mabar, 110 area heal for Irian. Without zone, cleanse self and nearest ally.
- E Planar Passage (14s): short blink 5 units and 80 shield.
- R Convergence (80s): open three adjacent small zones for 8s with corresponding effects at 70% strength; separate from Q and cannot be detonated by W.
- **Technique (8 min), pick 1 of 4:**
  - *Wandering Zone* (Q): Open Manifest Zone is cast on an allied champion or troop and travels with it at radius 2.5.
  - *Planar Lance* (W): Close Manifest Zone hurls the zone's essence forward, applying its closing effect along a line of length 8 instead of in the zone's area.
  - *Portal Pair* (E): Planar Passage leaves an entry portal at Dior's starting point and an exit up to 5 away for 4s. Allied champions and troops that walk into the entry come out of the exit. Portals cannot cross gates or lead into blocked areas.
  - *Attuned Host* (Warband): your casters and supports share Dior's current plane. Fernia: their attacks burn for 10 per second for 3s. Mabar: their attacks slow by 10%. Irian: every 6s they heal the weakest ally within 4 for 30.
- **Mastery (16 min), pick 1 of 4:**
  - *Coterminous* (R): Convergence becomes one large zone of radius 6 at full strength. For 8s it shifts plane every 2s: Fernia, Mabar, Irian, Fernia.
  - *Planar Breach* (R): Convergence calls an outsider from Dior's current plane for 10s. Fernia: fire elemental (600 HP, 55 DPS, splashing burn). Mabar: shadow (400 HP, 40 DPS, attacks slow). Irian: angel (500 HP, heals allies in radius 3 for 40 per second).
  - *Planar Choice* (passive): attunement stops cycling on its own. Hold Q to open a three-plane radial and release on the plane to open.
  - *Manifest Ground* (Warband): when 3 of your units die within 4 of each other inside 5s, a small zone of Dior's current plane forms there (radius 2, 4s). At most once every 10s per player.
Art: three planar portal types, opening/closing effects, zone sigils. Expiry advances attunement once; replaces also count as closure.

#### Argo — Level 20 Wizard (paint / creation)
Passive: Living Canvas — constructs and painted spells persist 15% longer (not hard CC).
- Q Painted Bolt (8s): draw line of color, 120 arcane damage to first 3 enemies.
- W Ink Wall (14s): create a painted wall zone for 5s; slows enemy movement 35%, does not block lane navigation.
- E Paint into Existence (16s): summon painted guardian (280 HP, 24 DPS, 10s), max 1.
- R Masterpiece (85s): paint targeted landscape radius 5, after 1.5s manifests a creature that attacks for 8s (600 HP, 60 DPS); impact deals 120.
- **Technique (8 min), pick 1 of 4:**
  - *Splatter* (Q): Painted Bolt stops at the first enemy and bursts in radius 2.5 for 90. The splash leaves a puddle for 3s that slows enemies by 20%.
  - *Decoy Canvas* (W): Ink Wall paints a flat decoy regiment (600 HP in total) instead of a wall. For 4s, enemy troops within 5 must attack the decoy.
  - *Sketch Squad* (E): Paint into Existence paints three quick sketches (100 HP, 12 DPS, 8s) instead of one guardian. They copy the attack style, melee or ranged, of the nearest allied troop.
  - *Palette Rotation* (Warband): each pulse your released units are painted the next color in a fixed cycle. Crimson: attacks burn for 8 per second for 3s. Cobalt: attacks slow by 10% for 2s. Gold: damage becomes arcane.
- **Mastery (16 min), pick 1 of 4:**
  - *Sculpted in Ink* (R): Masterpiece copies the highest-HP enemy troop in the target area (never a champion or boss) and creates it on Argo's side at full stats for 10s. With no valid model, it paints the default creature.
  - *Living Fresco* (R): Masterpiece paints the ground in radius 5 for 8s instead of creating one creature. Allied troops standing in it are painted; when a painted troop dies, it bursts into an ink copy that fights for 3s at 50% damage. Copies cannot be painted again.
  - *Wet Paint* (passive): every painted effect leaves paint on the ground for 3s after it ends. Allies in paint move 15% faster; enemies in paint are slowed by 15%.
  - *Ink-Born* (Warband): the first of your production buildings to release each pulse also paints a sketch copy of one of its units at 50% HP and damage, lasting 15s. It uses no population.
Art: brush/staff and palette as supplied, paint strokes, ink wall, summoned silhouettes, materialization. No generic blue wizard particles.

#### Nadia — Death Warlock (necromancy / damage)
Passive: Death Mark — each ability hit applies mark for 4s; second mark triggers 35 damage, 4s internal CD per target.
- Q Reaper's Line (8s): spectral line 7, 125 arcane.
- W Raise Echo (14s): summon temporary shade at targeted nearby troop death marker, 200 HP, 25 DPS, 12s, max 2; no corpses available, creates weaker shade at target with 100 HP. No permanent hero resurrection.
- E Pact's Price (15s): spend 8% current HP for 160 shield, lasts 5s.
- R Unbound Fate (85s): radius 4, 2s telegraph, 280 arcane; enemies under 20% HP take +50% (not instant execute).
- **Technique (8 min), pick 1 of 4:**
  - *Returning Scythe* (Q): Reaper's Line flies back to Nadia after reaching full length, hitting enemies again for 60%. The return does not add a second mark.
  - *Echo Chorus* (W): Raise Echo raises up to 3 weaker shades (120 HP, 15 DPS) from the 3 most recent troop death markers within 6, allied or enemy.
  - *Blood Price* (E): Pact's Price tethers an enemy within 5 for 4s instead of granting a shield. Nadia drains 40 per second from it (60% against champions) and heals by that amount. The 8% HP cost is paid first.
  - *Deathless Discipline* (Warband): your units' attacks apply Death Mark, at most once per target every 8s. Only Nadia's ability hits can detonate marks.
- **Mastery (16 min), pick 1 of 4:**
  - *Harvest* (R): Unbound Fate loses its low-HP bonus. Instead, each enemy that dies from it, or within 3s after it, rises as a 6s shade for Nadia (100 HP, 20 DPS, max 6).
  - *Doom* (R): Unbound Fate targets a single enemy champion or elite and shows it a 4s countdown. When the countdown ends, it deals 280 plus 25% of all damage the target took during the countdown.
  - *Reaper's Due* (passive): when a Death Mark detonates, it jumps to the nearest unmarked enemy within 3 and marks it.
  - *Unquiet Ranks* (Warband): when one of your infantry dies, it rises once as a shade for 5s at 50% damage. Shades never trigger death effects and cannot rise again.
Art: death magic, pacts, spectral summons, scythe/implement only if supplied character reference supports it.

#### Khazarath — Bladesinger Wizard (mobile spellblade / dragon)
Passive: Bladesong — spell cast grants 10% attack speed for 4s, refreshes.
- Q Arcane Flourish (8s): blade sweep for 125 arcane, dash 2 units.
- W Bladesong Ward (14s): 170 shield and 15% speed for 5s.
- E Spellstep (12s): blink within 5; next basic attack adds 75 arcane.
- R Dragon Ascension (85s): dragon form 12s, +30% max/current HP, cone breath basic attacks, Q becomes breath line, W/E retain ward and short movement. Preserve cooldowns and remaining HP percentage on return.
- **Technique (8 min), pick 1 of 4:**
  - *Riposte* (Q): Arcane Flourish opens with a 0.75s parry stance before the sweep. If he is attacked during the stance, the sweep deals double damage and dashes toward the attacker.
  - *Mirror Ward* (W): Bladesong Ward reflects 30% of the damage it absorbs back at melee attackers as arcane, and no longer grants speed.
  - *Returning Step* (E): Spellstep can be recast within 3s to blink back to where Khazarath started.
  - *Bladesinger Drill* (Warband): every 4th attack by your infantry is a flourish that hits all enemies in a 120° arc in front of them for 50% damage.
- **Mastery (16 min), pick 1 of 4:**
  - *Wyrmblade* (R): Khazarath binds the dragon into his blade for 10s instead of transforming. His basic attacks become arcane breath lines of length 4, and his Q dash goes twice as far and leaves a 2s fire trail (30 per second).
  - *Draconic Descent* (R): Dragon Ascension begins with a takeoff. Khazarath lands within 10 (never across gates) for 150 damage in radius 3, then stays in dragon form for the remaining 9s.
  - *Unending Song* (passive): Bladesong stacks up to 3 times. At 3 stacks his next basic attack also releases a crescent wave along a line of length 5 for 80.
  - *Dragonsworn* (Warband): your vanguards and monsters gain a breath attack every 14s: a cone of length 4 that deals 90 arcane after a 1s telegraph.
Art: bladesinger sword, spell trails, entire separate dragon mesh/rig and breath effects.

#### Nulne — Time Wizard (control / tempo)
Passive: Temporal Residue — every fourth skill cast reduces own basic cooldowns by 1s.
- Q Delay (8s): bolt 110 arcane, slow 30% 3s.
- W Accelerate (14s): ally gains 25% attack and move speed for 5s.
- E Rewind Step (16s): return to recorded position 3s earlier, restore up to 120 HP lost in that interval; cannot reverse death, costs, captures, cooldowns or cross closed gates.
- R Borrowed Seconds (90s): 1s telegraph, radius 4; stasis ordinary enemies for 2s, champions slowed 50% for 2s, no global pause.
- **Technique (8 min), pick 1 of 4:**
  - *Echo Bolt* (Q): Delay leaves a temporal echo where it lands. 2s later, the bolt fires again from that spot at 60% damage and slow.
  - *Haste Field* (W): Accelerate becomes a zone of radius 3 for 5s. Allies inside gain 20% attack and movement speed, and enemies inside lose 15% attack speed.
  - *Swap* (E): Rewind Step swaps Nulne with an allied troop or champion within 7 after a 0.5s delay instead of rewinding, and both gain a 60 shield.
  - *Afterimages* (Warband): when one of your units dies, a fading afterimage replays its attacks from its last 2s at 50% damage, then disappears.
- **Mastery (16 min), pick 1 of 4:**
  - *Time Loop* (R): Borrowed Seconds records allied troops and champions in radius 4. After 4s, each one that has lost HP returns to the HP it had at the cast. Dead units do not return.
  - *Foretold Strike* (R): Borrowed Seconds lands 3s in the future with a 3s telegraph, but covers radius 6 and holds ordinary enemies in stasis for 3s.
  - *Paradox* (passive): every 4th skill cast makes the next basic ability cast twice. The echo fires 1s later at the same target at 50% strength.
  - *Stitch in Time* (Warband): once per life, when one of your units would drop below 25% HP, it rewinds to its HP from 3s earlier, restoring at most 150.
Art: clocks, reversed particles, afterimages, freeze field; character silhouette from reference.

#### Lathan — The Wealth Manifestor (economic caster)
Passive: Private Purse — regenerate 4 personal gold/sec, cap 100, starts 60; separate from construction gold. No conversion or transfer; existing cooldowns still apply.
- Q Buy a Blade (8s, 16 purse): manifested projectile, 125 kinetic.
- W Emergency Purchase (14s, 24 purse): immediately materialize shield for ally, 180 HP 5s.
- E Hire Reinforcements (16s, 28 purse): summon 2 contracted guards (180 HP, 20 DPS each, 12s), max 2.
- R Everything Has a Price (85s, 60 purse): purchase temporary bombardment, radius 4, 3 pulses of 95 siege-type damage to units over 4s, no structures.
- **Technique (8 min), pick 1 of 4:**
  - *Bulk Order* (Q): Buy a Blade fires three blades in a fan of 60 damage each, for 24 purse.
  - *Insurance Policy* (W): Emergency Purchase insures an ally for 8s instead of granting a shield. Lethal damage to that ally is prevented, and it heals 200. If the policy expires unused, half its purse cost is refunded.
  - *Bodyguard Contract* (E): Hire Reinforcements hires one bodyguard (350 HP, 20 DPS, 12s) who follows an allied champion and steps in front of the first 3 basic attacks aimed at them.
  - *Coin Pouches* (Warband): your units carry coin pouches. When one dies, its pouch heals the nearest allied unit for 40 and adds 2 to Lathan's purse; the purse cap still applies.
- **Mastery (16 min), pick 1 of 4:**
  - *Hostile Takeover* (R): Everything Has a Price buys an enemy vanguard or monster within 8 (never a champion or boss). It fights for Lathan's team for 8s, then returns to its owner with its current HP.
  - *Market Crash* (R): the bombardment spends Lathan's whole purse (minimum 60). Each pulse deals 1.5 more damage for every gold spent above 60.
  - *Debt* (passive): Lathan can cast without enough purse, down to −60. While the purse is negative, it regenerates at half speed.
  - *Hazard Pay* (Warband): whenever Lathan spends purse, your units within 6 of him gain 15% attack speed for 3s.
Art: coins, receipt/seal, golden materialization, hired guards, bought weapons. Personal purse preserves identity without sacrificing army viability or enabling an economic exploit.

#### Nikita — Solar Sniper (long-range artillery)
Passive: Solar Focus — standing still for 2s grants next basic attack +30% range and +35 damage; movement clears focus.
- Q Sunbeam (10s): aim line range 12; 0.8s telegraph, 160 arcane to up to 3 enemies.
- W Solar Sight (13s): reveal enemy units in target area for 5s, own range +1.5 for 4s.
- E Reposition (12s): roll 4 units, brief 25% speed boost.
- R Zenith Shot (85s): 1.5s wind-up line length 15, 320 arcane, damage falls 15% per target to minimum 60%; movement/interrupt cancels and sets 15s CD.
- **Technique (8 min), pick 1 of 4:**
  - *Prism* (Q): Sunbeam splits into three beams in a 30° fan, each with range 10, dealing 100 to up to 2 enemies.
  - *Flare* (W): Solar Sight fires a flare that reveals the area and blinds enemy troops in radius 3 for 2s. Blinded troops deal 50% damage; there is no random miss chance.
  - *Sun Mirror* (E): Reposition leaves a mirror at Nikita's starting point for 6s. While it stands, her Sunbeam also fires from the mirror toward the same target point.
  - *Sun-Trained Gunners* (Warband): your artillery gain Solar Focus. After standing still for 2s, their next shot has 20% more range and deals 25 more damage.
- **Mastery (16 min), pick 1 of 4:**
  - *High Noon* (R): Zenith Shot becomes a strike from above on a circle of radius 3 anywhere within 20 that Nikita can see. It deals 300 with no fall-off after a 2.5s telegraph, and moving does not cancel it.
  - *Sunfire Barrage* (R): Zenith Shot becomes three shots of 160 along a line of length 15, fired within 6s, each with a 0.8s wind-up. Nikita can move between shots.
  - *Daylight* (passive): moving and Reposition no longer clear Solar Focus. Only taking damage from a champion clears it.
  - *Sunlit Standards* (Warband): your casters and supports carry sun mirrors. Every 10s, the one with the most enemies within 4 flashes for 40 arcane in radius 2.5.
Art: sniper weapon per character reference, muzzle charge, bright solar beam, reticle. No generic engineer kit.

### Reserve roster
Do not develop further playable characters until the twelve above pass acceptance. Theo is excluded from playable content and assets for now. Existing lore references are not an instruction to model him.

## 9. Ascension, relics and signature mechanics

Ascension 8/16-minute talents (four options per tier, see Talent system) are deterministic and available equally to all players; no random offers. A champion is never required to reach a level through kills. At 17 minutes, if Tier III is unlocked, purchase your faction's Keystone. Effects show targeted ground preview and cooldown next to champion bar; one activation per player per cooldown. No global full-screen instant kills. At minute 30 siege attacks deal +10% structure damage per minute, capped at +50% by minute 35.

Optional later unranked modifier: **The Unmaker.** Neutral relic spawns at 12 minutes. Capturing it offers one charge of a 5s radius anti-shield/anti-resurrection field, visible to both teams. It cannot instantly kill heroes or permanent characters. Optional alternate map modifiers: Fernia eruptions, Mabar shadows, Irian springs, Dal Quor nightmare lanes. All are announced 10s ahead, mirrored and tested separately; not in ranked initial release.

## 10. Modes

**Tutorial:** scripted 8-minute tutorial covering build, spawn pulse, hero movement, counter chart, Anchor and gate. Pause between steps, highlight input, allow replay.
**Skirmish:** 1v1 against bot, difficulty, faction/champion and seed selection. Offline no account required. Pause, restart, speed ×1/×2 for single-player only.
**Sandbox:** grant gold, select unit matchup, spawn waves, freeze AI, inspect combat history. Debug controls unavailable in multiplayer.
**Online:** private room code first, then public casual queue if population supports it; 1v1 and 2v2, no drop-in. Ranked is deferred until reliability and balance.
**Cooperative Chronicles (expansion):** two players versus faction-themed scripted assaults. Siege of Gatherhold (protect gate, Luthar waves); Nexus Uprising (disable relays while surviving Rhodar); The 19th Ascension (survive Hermit phases); The Inbetween (Architect and Abyss echoes). These are original scenario designs based on campaign events, not recreations of tabletop encounter maps. Co-op failure on Nexus collapse; checkpoints at phase boundaries, three difficulty levels. Boss mechanics require readable telegraphs and explicit objectives, not merely higher HP.

## 11. UX and presentation

Main menu: Play, Champions, Factions, Settings, Credits. Play opens mode/room screen, then faction/champion select, then match. Codex shows locked/unreleased faction previews only after content is implemented.
In-game HUD: top center match clock/pulse timer and team Nexus bars; top left gold, income, tier and cap; bottom left minimap; bottom center portrait, HP, QWER, talent button (opens the four-card choice) and respawn timer; bottom right build panel (tier tabs, costs, footprints and recipe descriptions). Context panel on hover explains unit role, damage type, targets and numerical cooldown. No popups obscure battlefield center. Combat log and settings collapsible. End screen displays result, timeline, gold spent, damage categories, healing/shielding, structures and objective contributions, not just kills.

Controls: right-click move/attack; left-click select/confirm; QWER skills; T talent choice; B building menu; 1–6 build shortcuts when menu open; Esc cancel/pause offline; Tab scoreboard; mouse wheel zoom; WASD camera pan optional (W conflicts with ability, so default camera uses edge-scroll/arrows); Space center hero. Rebind all gameplay keys. Tooltips state exact affected target, amount, duration and cooldown. Add color-blind palettes, text scaling, reduced flashes/shake, separate music/SFX/voice sliders, cursor scale and subtitles. Provide keyboard navigation for menus.

## 12. Art and audio direction
Stylized 3D, hand-painted fantasy miniatures, orthographic isometric camera. No sprite-sheet pipeline. Blender source files and GLB runtime assets, shared humanoid rig, specialist creature rigs. Real-time material/shader and particle VFX. See 3D_ASSET_SPEC.md for complete budgets, asset IDs, animation contracts and acceptance tests. Use original or appropriately licensed audio, and character reference approval before final models.

## 13. Technical design
Browser-first Babylon.js renderer, TypeScript simulation, React DOM interface, Vite build tooling, Colyseus authoritative multiplayer server (after local vertical slice), optional Electron Windows packaging. Pin installed dependency versions via lockfile during bootstrap. WebGL2 is baseline; optional WebGPU feature-tested, same gameplay. The simulation never imports Babylon, React or networking APIs. Use XZ ground plane, abstract logical units, integer tick counter at 20Hz and seeded RNG; presentation interpolates immutable snapshots at display rate. Match commands are validated at authority before applying. Local authority runs same pure simulation as server. Web worker optional after profiling; no mandatory worker or cross-origin isolation.

Packages: sim (state, command processor, spatial hash, economy, placement (territory, no-build zones, clearance), combat, abilities, talents, AI, objectives), content (typed data and validation), protocol (commands/snapshots/version), client (Babylon scene, asset loader, HUD, input, interpolation), server (Colyseus rooms and security), tools (asset validation), tests (unit, integration, browser). Use npm workspaces, Vitest, Playwright where installed, ESLint and TypeScript strict mode. No secrets in browser environment variables. Static client deployment on HTTPS; multiplayer server separately hosted with WSS, restricted origins, rate limits and validated room membership. No paid deployment until approved.

Data contracts: UnitDef, BuildingDef, ChampionDef, AbilityDef (operations damage/heal/shield/status/dash/summon/displace/cleanse/taunt/tether/redirect/record-restore/allegiance), TalentDef (tier, slot, operations modify_params | replace_ability | add_trigger | grant_unit_ability with role filter), UnitAbilityDef for Warband grants, MapDef (territories, no-build zones, lane roads and staging points) and MatchState with monotonic entity IDs. Each definition uses stable snake_case ID. Commands: build (any legal position), set_building_lane, sell, upgrade, tier_unlock, move, attack, cast, capture, lane_assignment, talent_pick, activate_keystone. Validate ownership, funds, cooldowns, positions, targets and phase; never trust client damage or HP. Fixed tick order: accepted commands → income/tier → spawns → movement → target acquisition → cast/attack events → damage/healing → deaths/cleanup → objectives → win state. Log seed and accepted command stream. Validate determinism on same build/runtime, not guarantee cross-platform bit equality.

Networking: authoritative server ticks at 20Hz, snapshots 10–15Hz, ordered commands with sequence numbers, interpolation and conservative own-hero prediction. Reconnect reservation 90s, bot takeover, content/protocol hash compatibility. Never send unfogged enemy state if fog enabled. Private room codes first; no ranked until evidence of reliability. Offline pause allowed, online no pause. Browser visibility changes must not stop server authority; reconnect/resync on resume.

Performance: 240 troops plus heroes at 1080p, aim 60 FPS on nominated test PC, 30 FPS low tier; measure frame time, draw calls, skeleton updates and memory under actual gameplay. Use pooled meshes/VFX, instancing for static props and validated animation sharing, LOD and offscreen animation throttling. Client asset loading has progress, failure/retry and disposal on match exit. No WebGPU-only shader in baseline. Test context-loss and fallback. 

## 14. Production plan
See DEVELOPMENT_BACKLOG.md for ordered stages and acceptance gates. First slice is Karrnath vs Talenta, Vala and Aaren with all of their talents, three early units per faction, one map with free placement, one bot. Do not implement multiplayer, remaining hero kits or final art before a local complete match. Start asset proof in parallel only after approved references. All durations are estimates; no promise of GPT-6.3 performance. 
## 15. QA and acceptance

### Automated
- Same seed and accepted command sequence produces same server-side score and state hash on same build/platform.
- Gold never negative; invalid/double purchase rejected; refund correct; no overlapping footprints; no placement outside own territory, in a no-build zone or without clearance; every exit and lane route stays reachable after any legal placement sequence.
- Pulse interval exactly 400 ticks at 20 Hz; no spawn beyond cap; dead entity removed; temporary units expire.
- Damage type coefficients, shields, status refresh, control cap, healing cap and death ordering verified.
- No soul charge from summons, no infinite resurrection, no cooldown bypass from respawn.
- Champion blink cannot cross gate restrictions or leave legal map.
- Anchor capture blocked by enemy champion; reward granted once; overtime draw/tiebreak deterministic.
- Bot only uses legal commands; all faction/champion data validates on load.
- Every champion has exactly four talents per tier in the fixed slot order; no talent is a pure stat change; Warband grants reach only the owner's units; temporary-unit cap, allegiance limits and death-trigger exclusions hold.

### Playtest matrix
Run 4 factions × 4 factions × 3 bot seeds (48 matches) initially; alternate sides and mirror map. Record win rate, match length, unit production, hero damage share, gate loss timestamps, Anchor choices, build distribution, building placement heatmaps, talent pick rates and resource waste. A sample of 48 is a smoke test, not statistical balance proof. For human testing, run at least 10 mixed-skill matches per core matchup before major balance judgments. Investigate persistent faction win rates outside 45–55%, average match length outside 20–30 minutes, dominant build reaching >60% usage, any talent above 45% or below 10% pick rate within its tier, and heroes exceeding 35% sustained army-plus-hero damage. Evaluate fun and agency qualitatively alongside metrics.

Multiplayer tests: 50/100/200 ms latency, 1–5% packet loss, disconnect during cast/build, restart/rematch, duplicate command sequences, mismatch content hash, simultaneous team attacks and overnight bot soak. UI tests at 1280×720, 1920×1080 and ultrawide; keyboard rebinding; color-blind palettes; rig/clip/pivot checks. Test minimap, tooltips and end screen for truthful state.

### First playable acceptance
Player can start local match, build legal structures, recruit automatic waves, control a champion, fight a bot, see clear HP/damage, capture an objective, destroy gate and Nexus, finish and restart without crashes. Both sides have a meaningful build choice. No missing art blocks functionality; placeholder silhouettes are acceptable.

## 16. Risks and decisions still open
- **Campaign fidelity:** supplied notes cover sessions 48–113, including duplicated session numbers; earlier arcs, exact character appearances, all player sheets and final post-campaign status are not supplied. Confirm before committing narrative and skill canon.
- **IP and distribution:** use private campaign prototype; obtain rights or replace third-party setting references for public distribution. Character artwork and player voice recordings require permission appropriate to use.
- **Scale:** too many units, factions and bespoke abilities can overwhelm code and balancing. Maintain 4-faction launch and 2-faction slice.
- **Hero overload:** avoid army irrelevance by testing damage share, gate damage rules and respawn time.
- **Passive downtime:** anchors and hero control should provide meaningful actions; if players ignore either, revise objective placement and rewards.
- **Snowball:** no kill gold, capped economy and timed tiers help but require validation.
- **Networking:** not a minor add-on; design authoritative state early, implement after offline loop.
- **Art:** recognizable silhouettes matter more than oversized 3D models; test animation before scaling production.
- **Building vulnerability (open):** in Castle Fight, enemy units attack your buildings, so where you place them is also a defensive choice. Here structures stay invulnerable, and placement only affects routing and tempo. Recommendation: playtest free placement first, then try a variant where army units (never champion abilities) can damage structures once that lane's inner gate has fallen.
- **Talent complexity:** 96 bespoke talents is a large scope. The vertical slice implements only Vala's and Aaren's 16 talents; other champions get theirs as their kits enter production.
- **Unresolved:** final title, exact character roster, online service, budget, and commercial intent. Defaults here are recommendations, not user-approved commitments.

## 17. Definition of success
A player who has never played the campaign understands the game within one match. Campaign players recognize their characters through mechanics and relationships, not simply names. Two different factions demand genuinely different decisions. Heroes create clutch moments without replacing the strategic army. Matches finish cleanly, run smoothly and encourage an immediate rematch. The first complete playable version remains achievable even if every expansion feature is cut.

### Source notes
Primary design inspiration: user-supplied campaign recap, Pasted text(1).txt, sessions 48–113. Specifically Gatherhold and Vadalis (50–53), Karrnath and Nexus (54–66), Graywall and Oracle (68–74), Manor and Dollurh (82–100), Argonnessen and final conflict (104–113). All prices, skill names, timings, balance values, maps and product decisions in this document are original proposed design values, not extracted rules or verified benchmarks.


## 18. Locked decisions
Four playable factions (Karrnath incorporates Cannith), 12 named heroes, 24 units, 32 faction buildings. No Abyss faction or Theo. Browser is first platform; downloadable Windows wrapper is later. Stylized 3D is the approved direction, subject to the technical art proof. All balance numbers provisional. Lathan personal purse remains a proposed gameplay adaptation. Talents offer four options per tier and change behavior rather than stats. Buildings are placed freely within your own territory; there are no build grids.
