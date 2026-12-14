# Legion TD 2: content design (units, damage types, waves, legions/Mastermind, mercs, spells)

Research date: 2026-12-14. Main sources: the official community wiki (legiontd2.wiki.gg, several pages last edited 25 Nov 2026), the official site's unit pages and game manual (beta.legiontd2.com), and one 2026 strategy guide (switchbladegaming.com). The old Fandom wiki returned HTTP 402 and could not be read, and breezewiki mirrors were bot-blocked. SteamDB patch pages returned 403. The wiki's stat infoboxes do not carry HP, DPS or bounty fields, so per-unit numbers came from the official unit pages, which I could only sample.

## 1. Attack types, defense types and the damage multiplier matrix

### Takeaway
There are 4 attack types and 5 defense types. Multipliers are kept in a narrow band of 75% to 125%. Pure and Immaterial are both neutral. Type matters a lot at the margins: it decides which fighters you build for a given wave and which mercs you send. It never makes a unit useless, though, because the worst case is −25%.

### Cited Findings
- Matrix (attack vs. defense): Pierce: Swift +20%, Fortified −20%, Natural −15%, Arcane +15%. Impact: Swift −20%, Fortified +15%, Natural −10%, Arcane +15%. Magic: Swift 0%, Fortified +5%, Natural +25%, Arcane −25%. Pure has "no advantage or disadvantage". Immaterial defense is "equally effective against all damage types". — [LTD2 Wiki: Attack & Defense Types](https://legiontd2.wiki.gg/wiki/Armor_Types) (last edited 12 Feb 2024)
- An independent 2026 guide gives the same figures as percentages (Magic 125% vs Natural, 105% vs Fortified, 75% vs Arcane; Impact 115% vs Arcane/Fortified, 80% vs Swift, 90% vs Natural; Pierce 120% vs Swift, 115% vs Arcane, 85% vs Natural, 80% vs Fortified). This suggests the matrix has not changed through 2026. — [Switchblade Gaming wave composition guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)
- The official manual says "75% to 125%" and that the full table is shown in-game (F11). — [LTD2 Game Manual](https://beta.legiontd2.com/manual/)
- Pure-attack units listed: Proton/Atom, Radiant Halo/Arc of Justice, Ocean Templar, and the spell of Disciple/Starcaller. "Very few units" have Immaterial defense; Wave 21 Legion Lord is one. — [LTD2 Wiki](https://legiontd2.wiki.gg/wiki/Armor_Types)
- Proton (T1 Element) has Immaterial defense and Pure damage, so a player unit can be fully type-neutral both ways. — [Official unit page: Proton](https://beta.legiontd2.com/units/proton/); [Wiki: Proton](https://legiontd2.wiki.gg/wiki/Proton)
- "Ability damage" is a modifier tag, not a separate type. Some effects, such as the Sorcerer spell and Rogue Wave's attacks, amplify it. — [LTD2 Wiki](https://legiontd2.wiki.gg/wiki/Armor_Types)
- The Recommended Value HUD does not account for type advantages or positioning, so judging types is left to the player. — [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)

### Inferences
- The matrix is not a simple rock-paper-scissors. Arcane is weak to both Pierce and Impact (+15%) but resists Magic (−25%). Fortified punishes Pierce. Natural is the only defense Magic hits hard (+25%). Each attack type has one clearly best target (Pierce→Swift, Impact→Fortified/Arcane, Magic→Natural) and one clearly worst. A designer copying this should keep the narrow band so that type is a tiebreaker on value, not a hard counter.
- Pure/Immaterial gives a "safe" neutral option. Its cost is no upside. LTD2 keeps it rare (a few units plus the final boss).

### Gaps
- No source states when the matrix last changed or what earlier values were.
- No source gives the exact Immaterial multipliers. "Equally effective" is read as 100% across the board.

## 2. Legions, fighter tiers/costs, upgrade trees, Mastermind

### Takeaway
The official manual describes 8 legions with 12–15 fighters each (counting upgrades). Each legion has about six basic fighters, one per tier (T1–T6), and each upgrades into 1–2 forms, sometimes 3. Ranked play requires Mastermind, a builder with no fighters of its own. It drafts a roll from all legions, and how it drafts depends on one of 20+ "Playstyles". Each playstyle trades starting income and gold against the flexibility of the roll.

### Cited Findings
- "8 factions, each with 12-15 fighters." Reroll: "once per game, swaps up to 4 fighters." Mastermind "has no fighters of its own… draft a roll from all legions, method depending on the Playstyle". Gatling Gun and Sakura are Mastermind-only. Ranked requires Mastermind. — [LTD2 Game Manual](https://beta.legiontd2.com/manual/)
- Legion rosters from the wiki fighter index (a 2022 revision; arrows show upgrades):
  - Element: Proton→Atom→Nucleus (build-once; supercharges Atoms/Protons); Aqua Spirit→Rogue Wave (bounce + slow); Fire Elemental; Windhawk→Violet; Mudman→Golem; Disciple→Starcaller (mana aura); Fire Lord→Fenix (mana shield).
  - Mech: Peewee (paid Booster)→Veteran; Bazooka→Zeus or Pyro (two paths); Tempest→Leviathan (flying aura); APS→MPS (attack-speed aura); Berserker→Fatalizer (ramping damage); Millennium→Doomsday Machine.
  - Forsaken: Bone Warrior (three paths: Fire Archer, Dark Mage, Bone Crusher); Gargoyle→Green Devil; Gateguard→Harbinger (summons); Butcher→Head Chef (lifesteal aura); Nightmare→Doppelganger; Lord of Death→Hades.
  - Grove: Buzz→Consort (poison on death); Ranger→Daphne (boss damage); Wileshroom→Canopie; Honeyflower→Deathcap; Antler→Whitemane (damage reduction aura); Banana Bunk→Banana Haven (reflect).
  - Atlantean: Pollywog→Devilfish/Seraphin (can "Adapt" between them); Angler→Bounty Hunter→Kingpin (stacks on enemy deaths); Sea Serpent→Deepcoiler; Grarl→Ocean Templar (high sell %, heal aura); King Claw→Priestess of the Abyss; Eggsack→Hydra (splits into 3 hydralings).
  - Nomad: Looter→Pack Rat (gathers mythium); Harpy→Sky Queen; Warg→Lioness or Alpha Male (cheap/expensive neighbour synergy); Desert Pilgrim→Lost Chieftain; Sand Badger→Iron Scales; Great Boar→Red Eyes.
  - Shrine: Masked Spirit→False Maiden; Hell Raiser→Nekomata; Infiltrator→Orchid; Eternal Wanderer→Samurai Soul (revive); Yozora→Arctaire (chill aura); Soul Gate→Hell Gate (summoner).
  - Divine: Chained Fist→Oathbreaker→Oathbreaker Final Form; Golden Buckler→Royal Guard; Sacred Steed→Pegasus (mana restore); Elite Archer→Trinity Archer; Radiant Halo→Arc of Justice; Holy Avenger→Sovereign.
  - Mastermind-pool extras: Gatling Gun→Vulcan Cannon, Seedling, Chloropixie, Sakura, Shadow Dancer, Dread Knight, Slime Larva/Siren, Howler→Sunfang, Seadragon, Lifebinder, Cursed Casket, Cage of Pain, Iron Maiden, Treant, Tree of Life/Knowledge, Dwarf Banker, Big Wig, Pirate Skeleton→Spectral Scallywag, Goblin Copter→Whirlybird, Crab Warlock→Crabomancer, Warp Wing, Void Manta, Rift Trader→Rift Baron, Pyra→Unleashed Pyra, Scrappy→Super Scrappy, Pipsqueak→Lumerian, Pulsebot→Skybot, Crawling Catapult→Wandering Trebuchet, Mr. Brewpot→Dr. Brewpot. — [LTD2 Wiki: Fighters](https://legiontd2.wiki.gg/wiki/Fighters)
- The official unit list also includes later or extra units not on the 2022 wiki index: Hellion/Elite Hellion, Nightcrawler/Elite Nightcrawler, Thanatos, Undead Dragon, Reactor, Sheep, Heroic Mr Brewpot/Rift Trader/Scrappy, and summons such as Chaos Hound, Cerberus, Crabling, Pincer and Hydraling. — [Official Units list](https://beta.legiontd2.com/units/)
- Sample fighter stats from the official unit pages (cost = cumulative gold value):

  | Unit | Tier | Cost | HP | DPS | Range | Atk/Def | Notes |
  |---|---|---|---|---|---|---|---|
  | Proton | T1 | 20 | 120 | 11.98 | 300 | Pure/Immaterial | flying; DPS ramps up to 120 s |
  | Chained Fist | T1 | 20 | 220 | 7.14 | 100 (melee) | Impact/Fortified | cheap tank |
  | Mudman | T4 | 140 | 1330 | 39.26 | 100 | Impact/Fortified | Harden: −17.5% damage taken next wave, +17.5% the wave after |
  | Elite Archer | T4 | 145 | 900 | 26.46 | 450 | Pierce/Arcane | air; multishot (4 arrows) |
  | Hydra | T6 (basic) | 420 | 2070 | 106.61 | 100 | Impact/Natural | splits into 3 hydralings on death |
  | Doomsday Machine | T6 upgr. | 715 (290+425) | 4900 | 411.52 | 550 | Impact/Arcane | 75 impact AoE on killing blow |
  — [Proton](https://beta.legiontd2.com/units/proton/), [Chained Fist](https://beta.legiontd2.com/units/chained-fist/), [Mudman](https://beta.legiontd2.com/units/mudman/), [Elite Archer](https://beta.legiontd2.com/units/elite-archer/), [Hydra](https://beta.legiontd2.com/units/hydra/), [Doomsday Machine](https://beta.legiontd2.com/units/doomsday-machine/)
- Other cost data points from patch posts: Harpy (T2) 35 gold + 1 supply; Warg (T3) 85 gold + 1 supply; Eternal Wanderer (T4) 125 gold. — [Steam News v2.41](https://store.steampowered.com/news/app/469600/view/5153763150562531380) (older patch)
- Mastermind: you start with 10 options and select 6 fighters. The wiki advises including one cheap 10–25 gold fighter, mixing tank and DPS, and diversifying attack/defense types and costs. Playstyles (exact text, as of 25 Nov 2026):
  Lock-In +4 income, lock 1 fighter, auto-drafted roll · Greed +5 income · Redraw +4 income, infinite random rerolls · Yolo +7 income +5 gold, fully random, no rerolls · Chaos +3 income +4 gold, new roll every wave · Hybrid +5 income, every fighter random · Fiesta: gain 8–48 gold when you leak (scales with wave) · Cash Out +21 gold · Castle +48 income after wave 10 · Cartel +9 income, −39 income after wave 10 · Champion: one fighter +13% attack speed and damage reduction, −15 income after wave 10 · Kingsguard +3 income, king +10% attack speed/damage reduction · Double Lock-In +1 income, lock 2 · Megamind +1 gold, random other playstyle · Ace: top damage-dealer gains +50 HP and +1.15% attack speed per wave · Aristocrat +4 income, no T1, income for building/upgrading T6 · Evolution +3 income +2 gold, every unit has an Evolved form · Miner: workers 5 gold cheaper, start −16 gold · Moneylender +3 income +3 gold, borrow gold once per wave at an income cost · Saboteur +6 income +3 gold, cannot upgrade king · Scrapper +2 income, 90% sell rate · Shepherd: start with a repositionable Sheep · Stash +2 income, 11-gold piggybank that grows · Swarm +2 income +2 gold, +1 income/gold per T1, always 6 T1s, no rerolls. — [LTD2 Wiki: Mastermind](https://legiontd2.wiki.gg/wiki/Mastermind)
- An old Hybrid patch shows average per-tier cost targets of about T3 80→81, T4 128→130, T5 179→180, T6 255→254 (probably average basic-unit cost per tier). — [Legion TD 2 7.04 patch](https://beta.legiontd2.com/updates/v704-campaign-imp/) (older build)

### Inferences
- Cost curve (inferred from the samples above): T1 about 15–25, T2 about 35, T3 about 80–85, T4 about 125–145, T5 about 180, basic T6 about 250–420. Upgrades often cost more than the base unit (Doomsday: 290 base + 425 upgrade).
- Value efficiency: Chained Fist gets 11 HP per gold and Mudman 9.5 HP per gold, so tanks keep a fairly flat HP/gold. DPS per gold rises steeply for top-end upgrades: Doomsday gets about 0.58 DPS per gold, against about 0.28 for Mudman and 0.6 for Proton at full ramp. Expensive upgrades buy concentrated DPS, range and density per supply, while cheap units are capped by supply (each fighter costs supply).
- Playstyle design rule: every playstyle is priced in income or gold. Flexibility costs income: Redraw/Lock-In +4, Greed +5 with no special effect, Yolo +7 +5 gold with no control. Time-shifted economy is the second axis: Castle pays late, Cartel pays early and is taxed late. This is a clean template for "draft-variance vs. economy" tuning.
- Legion identity rules: each legion has a theme mechanic (Atlantean stacks/adapt, Nomad neighbour synergies and mythium gathering, Shrine revive/summon, Divine armor/ramping, Element mana, Mech auras/ramping, Grove poison/boss damage, Forsaken regen/summons/lifesteal). It also has one economy unit, a high-sell-% or income unit (Grarl, Pirate Skeleton, Pack Rat, Dwarf Banker, Chloropixie).

### Gaps
- No complete current cost/HP/DPS table for all ~150 units could be retrieved. The wiki infoboxes lack stats, and only sampled official pages were read.
- Supply/population cap rules (starting cap, how it grows, max) were not found. The wiki "Supply" page returned 404 and the manual does not state them. Do not assume numbers.
- Which legions are currently live vs. retired in non-Mastermind modes is not confirmed for late 2026.

## 3. Waves 1–21

### Takeaway
There are 21 fixed waves with the same order and stats every game. Bosses come at 5, 10, 15, 20 and 21, and flying waves at 4 and 17. Most waves have a single identity trait (swarm, ranged, magic-resistant, armor-amplify, self-healing boss). Wave strength is communicated through a "Recommended Value" number that adjusts for the opponent's saved mythium.

### Cited Findings
- Wave list (count; notes): 1 Crab 12×; 2 Wale 12×; 3 Hopper 18× (swarm); 4 Flying Chicken 12× (flying); 5 Scorpion 8× + 1 Boss; 6 Rocko 6× (each hit amplifies damage from all Rockos on that target); 7 Sludge 10× (magic-resistant); 8 Kobra 12× (medium range, magic); 9 Carapace 12× (resists ranged); 10 Granddaddy 1× Boss; 11 Quill Shooter 12× (long range); 12 Mantis 12× (high damage); 13 Drill Golem 6× (tanky, hits hard); 14 Killer Slug 12× (magic-resistant); 15 Quadrapus 8× + 1 Boss (short range, magic); 16 Cardinal 18× (high-damage swarm); 17 Metal Dragon 12× (flying, magic-resistant); 18 Wale Chief 6×; 19 Dire Toad 12× (medium range, "pierces through armor"); 20 Maccabeus 1× (each kill heals it and raises its damage); 21 Legion Lord 10× + 1 Boss (returns stronger after being killed; Immaterial). — [Wiki Template:Wave/Overview](https://legiontd2.wiki.gg/wiki/Template:Wave/Overview); [Wiki: Wave](https://legiontd2.wiki.gg/wiki/Wave)
- The template source has commented-out entries for "Scorpion King" (W5), "Giant Quadrapus" (W15) and "Legion King" (W21), which shows the boss variants were revised. — [Template source](https://legiontd2.wiki.gg/wiki/Template:Wave/Overview?action=raw)
- Wave 1: Crab, Pierce attack / Fortified defense, 6 gold each (72 total). About 150+ fighter value holds it. — [Wiki: Crab](https://legiontd2.wiki.gg/wiki/Crab)
- Wave 2: 12 Wales × 7 gold = 84. — [Wiki: Wale (search snippet)](https://legiontd2.wiki.gg/wiki/Wale)
- Wave 10 Granddaddy: Impact/Arcane, 150 gold total (125 from damage dealt, 25 for the kill), so the bounty is paid per damage dealt. Single-target DPS fighters are recommended (Berserker, Daphne, Holy Avenger, Millennium, Radiant Halo). — [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)
- "21 rounds… Most games will end before wave 21." Enemies have identical stats and order every game. — [Game Manual](https://beta.legiontd2.com/manual/)
- Recommended Value: shows an approximate fighter-value target per wave and is adjusted by the opponent's saved mythium. The HUD shows green within 10%, yellow at 10–20% and red at 20%+. Clearing gives maximum gold, and surviving fighters teleport to the king to catch allied leaks. — [Game Manual](https://beta.legiontd2.com/manual/); [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)
- Leak penalties: you lose gold, opponents get extra gold, and the king takes damage. A leak under 20% in waves 1–10 is "sometimes valid", and penalties scale sharply after wave 10. A player ahead in Power Score is "on fire" and gives a Shutdown Bounty if they leak. — [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/); [Game Manual](https://beta.legiontd2.com/manual/)

### Inferences
- Bounty per creature rises slowly (6 at W1, 7 at W2) while count stays near 12. Total wave gold grows roughly linearly; W10's 150 is about 2× W1. The "swarm vs. few big" pattern (18× / 12× / 6× / 1×) varies AoE vs. single-target value rather than raw difficulty.
- Waves seem designed as counter-checks: Sludge/Killer Slug/Metal Dragon punish Magic-heavy builds, Carapace punishes ranged, Rocko punishes a single tank, Maccabeus punishes low DPS. Each wave tests one dimension of a build.

### Gaps
- Per-wave HP, damage, attack/defense type (except W1 and W10), bounty and recommended-value numbers were not retrievable. The wiki overview omits them and the manual shows them only as an image. A designer will need the in-game guide or the official API.
- No reliable source on whether waves beyond 21 or endless scaling exist in the current game.

## 4. Economy, mercenaries, king

### Takeaway
There are two currencies. Gold pays for fighters and workers. Mythium, produced by workers, is spent on mercenaries or king upgrades, and every mythium spent permanently raises income (gold per wave). Mercs therefore work as both an attack and an investment. "Power mercs" deal more pressure but give less income.

### Cited Findings
- Workers produce 1 mythium per 10 s, with extra output after wave 10. Income is paid as gold at the end of each battle. King upgrades (attack, regen, spell damage) give "the same income as sending mercenaries". — [Game Manual](https://beta.legiontd2.com/manual/)
- Benchmarks: 7–9 workers by W6, 11–18 workers and 120+ income by W10. "For every 40 mythium the opponent spent last wave, they likely trained one worker." — [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)
- Merc roster (mythium; class; ability): Snail 20 Tank (income); Robo 40 Ranged; Lizard 40 Ranged; Dragon Turtle 40 Tank; Brute 60 Melee (slows attack speed); Fiend 60 Tank; Hermit 80 Ranged (heals); Dino 80 Tank; Imp 100 Melee (spawns 2); Cannoneer 100 Ranged; Safety Mole 120 Melee (damage-reduction aura); Drake 120 Ranged; Pack Leader 160 Melee (damage aura); Mimic 160 Melee (gold on kill); Honey Bear 180 (heals on death); Witch 200 Ranged (summons Froggos); Ogre 200 Melee (every 3rd hit bonus); Ghost Knight 240 Tank (reduced auto-attack damage); Four Eyes 240 Ranged (ramping); Centaur 280 Melee (cleaves 5); Shaman 320 Ranged (damage/attack-speed aura); Siege Ram 320 Tank (resists ranged); Needler 360 Ranged (3 needles); Kraken 400 Tank (grows over game). Tanks spawn in front of the wave, melee inside, ranged behind. Mercs sent during the build phase attack this wave, and during the battle phase the next wave. — [Wiki: Mercenaries](https://legiontd2.wiki.gg/wiki/Mercenaries) (last edited 11 Mar 2024)
- Power mercs: Four Eyes, Shaman, Ogre, Centaur, Witch. Pack Leader is the default income merc. — [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)

### Inferences
- The merc cost ladder runs in steps of 20–40 mythium from 20 to 400. Each merc has a role tag (Tank/Melee/Ranged) and one mechanic, which mirrors fighter design.

### Gaps
- Income per merc, merc attack/defense types and merc stats were not retrieved.
- Starting gold/mythium/income, worker cost, and king HP/upgrade costs are not in the readable sources.

## 5. Legion Spells (chosen after wave 10)

### Takeaway
After wave 10, every player must pick one of the same 3 random spells from a pool of about 38. Spells fall into three groups: economy/tempo (gold, mythium, income), single-fighter "carry" buffs, and king/aggression effects. They are tuned so that a flat +gold option (Allowance +100) sits next to multi-wave investments of higher expected value.

### Cited Findings
- Timing and selection: "After wave 10 ends, you must select and use one Legion Spell before wave 11 spawns". All players get the same three random options. — [Wiki: Legion Spell](https://legiontd2.wiki.gg/wiki/Legion_Spell) (edited 25 Nov 2026); the manual says "pick one of three from a pool of 25+" — [Game Manual](https://beta.legiontd2.com/manual/)
- Selected exact effects: Allowance +100 gold; Investment +31 income; Press The Attack +80 mythium; Loan +100 gold +80 mythium −30 income; All Out Assault +100 mythium −12 income; Venture: pay up to 100 gold, get 3× after W12; Titan +1500 HP; Divine Blessing +1800 HP +20% attack speed (lost permanently on death); Guardian Angel revive with up to 1500 HP; Hypercarry +3.9% attack speed/lifesteal/ability vamp per wave; Villain: target takes +20% damage (12% if the caster is ranged, ⅓ effect vs. bosses); Glacial Touch 97% slow (80% vs. bosses), 48 pure explosion; Pulverizer stun every 3 attacks (5 ranged); Sacrifice refunds a fighter at full value +92 gold; Pawn Shop 90% sell refund +75 gold; Smite +82 gold and 30% of enemy king's current HP; Black Market +60 income after W13; Prosperity 155 gold to you / 30 to the opponent. The full list of 38 is on the wiki page. — [Wiki: Legion Spell](https://legiontd2.wiki.gg/wiki/Legion_Spell)
- Historical tuning example: Glacial Touch damage was reduced from 65 to 50 in an older patch. It is now listed as 48. — [SteamDB patch snippet via search](https://steamdb.info/patchnotes/10462766)

### Inferences
- The exchange rates the spells imply are roughly 100 gold ≈ 80–100 mythium ≈ 31 income ≈ 1500 HP on one fighter. Ranged versions of carry buffs are reduced by roughly 40–60% and boss effects by ⅓–⅕, which is a consistent rule for scaling effects against range and bosses.

### Gaps
- How the 38 spells are split between the live pool and other pools or modes is unclear.

## 6. How AutoAttack balances content

### Takeaway
Balance comes through frequent numbered patches (v2.x through 7.x+, with notes on Steam and the official site). Changes are often small (±1 damage, ±1–2 gold on tier averages) and many are aimed at openings and the early-game economy. Public Test Realms are used before content patches.

### Cited Findings
- Example patches: a v2.41 content patch added Warg/Lioness/Alpha Male together with a Public Test Realm — [Steam News v2.41](https://store.steampowered.com/news/app/469600/view/5153763150562531380). The 7.04 patch adjusted Hybrid tier costs by 1–2 gold — [7.04 patch](https://beta.legiontd2.com/updates/v704-campaign-imp/). A patch "buffed cheap units and nerfed strategy-limiting openings" (e.g. Pollywog damage 8→9). Another changed wave 10, 14 and 17 attack speeds — [SteamDB patch snippets](https://steamdb.info/patchnotes/16930751).
- The guide mentions a "Season 2025" multiplier on worker output after W10. — [Switchblade guide](https://www.switchbladegaming.com/strategy-games/legion-td-2/wave-composition-guide/)

### Inferences
- The developer appears to tune with small integer nudges on costs and damage, plus seasonal economy multipliers, rather than redesigning units.

### Gaps
- I could not read a 2026 patch log. The official news page rendered empty and SteamDB returned 403. The patch cadence for 2026, the current version number and the stats tools the developer uses internally (drachbot/ltd2.pro win-rate data) are unverified.
