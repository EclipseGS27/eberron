# Legion TD 2: Core Gameplay Loop and Economy

Research date: 2026-12-14. Current live patch line uses year-based versions (v26.x). The latest patch found was v26.11 (6 Nov 2026). Source caveat: the official wiki (legiontd2.wiki.gg, which absorbed the Fandom wiki in Oct 2022) is mostly stubs last edited in 2022 to 2024. Many exact numbers (starting gold, king HP, lane grid, per-merc income, sell refund, phase timers) are not on any page I could reach. legiontd2.fandom.com returned HTTP 402 and wiki.legiontd2.com did not resolve from this session. Where a number is old, its date or patch is given.

## Lane/map layout, leak routing, king and game-over

### Takeaway
Teams (normally 2v2; formerly 4v4) defend one lane per player. Each player's fighters face a fixed wave plus whatever the one opponent assigned to their lane sends. Units that survive a lane run to a shared "catch area" at the team's King, where surviving allied fighters teleport in to help. The match ends when a team's King dies. The King auto-upgrades every wave, casts an AoE spell on a mana counter, has weak regen, and players can buy three upgrade tracks for 20 mythium each.

### Cited Findings
- Format: 2v2 or 4v4. The official guide focuses on 2v2 and gives match length as about 20 minutes. — [Official Gameplay Guide (AutoAttack, Steam, updated Oct 2021)](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- In ranked the game moved from 4v4 to 2 teams of 2. — [LForward guide (v2.10a, Apr 2018)](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- "Each player attacks exactly one other player, determined by lane." — [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628); [wiki Mercenaries](https://legiontd2.wiki.gg/wiki/Mercenaries)
- Once all fighters on a lane die, the remaining creatures run toward the King. — [wiki King](https://legiontd2.wiki.gg/wiki/King)
- On a clear, surviving fighters "teleport to your king to catch allied leaks." — [Game manual](https://beta.legiontd2.com/manual/); [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- The leak-gold page describes a "catch area" by the King. Units that die "in mid" (they carry a haste buff while running down the middle) pay their bounty to the original sender rather than the killer. — [wiki Leak Gold (numbers from patch 12.10)](https://legiontd2.wiki.gg/wiki/Leak_Gold)
- Fighters are fully healed and returned to their original positions after each wave. — [Game manual](https://beta.legiontd2.com/manual/)
- Game over: "protect your king as long as possible"; the match is lost when your King dies. — [wiki King](https://legiontd2.wiki.gg/wiki/King)
- Creatures reaching the King permanently reduce his HP. The King auto-upgrades every wave, but regen is "pretty low," so early leaks matter more. — [LForward guide (2018)](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- King spell cadence (2018): starts each wave at 0 mana, gains 1 mana per hit, and casts its Area spell at 6 mana. The spell also upgrades every wave. — [LForward guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- Kings: Earth King and Sky King. Both have Pure attack and Immaterial defense (type "Special"). — [wiki King](https://legiontd2.wiki.gg/wiki/King)
- King upgrades: 20 mythium each, max level 10 per track, build phase only.
  - Attack: +8% King attack damage per level.
  - Regen: +0.005% of missing HP + 0.005% of max HP per level (as written on the wiki; the units look suspect).
  - Spell: +9% King AoE ability damage per level.
  - — [wiki King (last edit Aug 2022)](https://legiontd2.wiki.gg/wiki/King)
- King upgrades "give the same income as sending mercenaries." — [Game manual](https://beta.legiontd2.com/manual/)
- King spells listed: Chain Frost (bouncing Pure damage, -15% attack speed), Judgement (Pure damage to all nearby), Lightning Hammer (mana-driven bouncing Pure lightning), Immolation (DPS aura). — [wiki King](https://legiontd2.wiki.gg/wiki/King)
- Legion spells that interact with the King: Savior (+90 gold; heals King 10% + 15% of missing HP) and Dark Ritual (+135 gold; King loses 20% of current HP). — [2v2 Essentials guide (Jan 2023)](https://steamcommunity.com/sharedfiles/filedetails/?id=2914058709)
- Mercenary spawn formation: tanks in front of the wave, melee inside it, ranged behind it. Horizontal placement depends on cost and on whether the count of the same type is odd or even. — [wiki Mercenaries](https://legiontd2.wiki.gg/wiki/Mercenaries)
- Disconnects pause the game for up to 60 seconds. — [Game manual](https://beta.legiontd2.com/manual/)

### Inferences
- Map topology: N parallel player lanes per team feed one shared mid path to a single team King. The King is a shared team HP pool and the only lose condition, so one player's leaks are a team problem. That is what drives the "catch" teleport and the send-targeting meta.
- Units that die in mid pay the sender, not the defender, so leaking is never free even when the King is not reached.

### Gaps
- Lane grid size (tile width and height), placement zone, and spawn and exit points: not found on any reachable source. Commonly described in the community as a narrow rectangular build grid per lane, but I have no citable dimensions.
- King base HP, armor, damage, per-wave auto-upgrade amounts, and between-wave healing: not documented on reachable pages.
- Whether Chain Frost, Judgement and the others are King choices, legacy versions, or per-King variants: unclear from the wiki.
- "Sudden death," "Shutdown bounty" and "Surrender" pages exist on the wiki but were not fetched.

## Phase timing and match length

### Takeaway
Each wave is a build phase (about 30 s) followed by a battle phase. There are 21 scripted waves with identical creatures in fixed order every game. Boss waves fall at 10 and 20 (mini-boss at 5, 15 and 21). Most games end before wave 21, often shortly after wave 10. A typical match lasts about 20 minutes.

### Cited Findings
- 21 waves, and "most games will end before wave 21." Enemies have the same stats and order every game. — [Game manual](https://beta.legiontd2.com/manual/)
- Build phase is about 30 seconds; each wave is build phase then battle phase; matches last about 20 min. — [Official guide (2019–2021)](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- Wave 10 is the first boss ("Do or Die"), wave 15 is a mini-boss, wave 20 is the final boss, and wave 21 ends the game. "Most games end after Wave 10." — [LForward guide (2018)](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- Named bosses: Granddaddy (wave 10) and Maccabeus (wave 20). — [wiki Leak Gold](https://legiontd2.wiki.gg/wiki/Leak_Gold)
- Per-wave bounty data from the wiki table:
  - W1: 12 monsters × 6 gold = 72 gold.
  - W5 boss: 36 gold.
  - W10: 150.
  - W15 boss: 68.
  - W20: 300.
  - W21 boss: 120.
  - The table runs to wave 22, which suggests the waves past 21 used in sudden death or endless play.
  - — [wiki Leaking and clearing](https://legiontd2.wiki.gg/wiki/Leaking_and_clearing)
- Legion Spells are picked at wave 11. All players are offered the same three random spells. — [Game manual](https://beta.legiontd2.com/manual/); [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- Clear = maximum gold. Leak = partial gold to you, gold to the opponents, and possible King damage. — [Game manual](https://beta.legiontd2.com/manual/)

### Inferences
- The fixed wave script is central to the design: players learn the waves, so the variation comes from fighter rolls, sends, and Legion Spells.
- A designer could use about 30 s build plus battle (until clear, or until all units reach the King) per wave, at roughly 20 min over 10 to 15 waves, as the pacing target.

### Gaps
- Exact current build-phase seconds and any battle-phase cap or timeout: not found.
- Endless or after-21 behaviour and the sudden-death rules: not fetched.
- A full per-wave creature list with HP: the wiki "Waves" page returned 404.

## Resources: gold, mythium, workers, income

### Takeaway
There are two currencies.
- Gold: income paid at the end of every battle phase, plus kill bounties and leak gold. Spent on fighters and workers.
- Mythium: produced continuously by workers (50 gold each, 1 mythium per 10 s). Spent on mercenary sends and King upgrades.

Spending mythium permanently raises your gold income, so offense and economy are the same action. No interest mechanic was found. Mythium replaces WC3 Legion TD's lumber/"wood" send currency, and the 2-currency send→income loop comes straight from the WC3 original.

### Cited Findings
- Workers: 50 gold, 1 mythium per 10 seconds, start producing immediately. — [wiki Worker](https://legiontd2.wiki.gg/wiki/Worker); [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- "After wave 10, Workers start generating additional mythium." — [Game manual](https://beta.legiontd2.com/manual/)
- A 2018 guide said worker output doubles after wave 15. A guide comment calls this outdated. — [LForward guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- Income rises immediately and permanently whenever you spend mythium (on mercs or King upgrades). At the end of each battle phase you gain gold equal to your income. — [Game manual](https://beta.legiontd2.com/manual/); [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- Gold sources: income, kills, opponent leaks, and damage to the enemy King. — [Game manual](https://beta.legiontd2.com/manual/)
- Worker heuristics:
  - About 1 worker per 40 mythium the attacking opponent spends.
  - Stop training about 3 waves before the expected game end.
  - Train an extra worker if all your Legion spells are defensive.
  - — [wiki Worker](https://legiontd2.wiki.gg/wiki/Worker)
- Recommended worker counts by wave (2018): W1 2–5, W5 5+, W8 9–13, W10 11–18, W11 12–20. Benchmark: about 120 income by Granddaddy (W10); under 100 makes waves 15+ "extremely difficult." — [LForward guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- v12.08 introduced 50% reduced mythium generation during that wave's battle phase for players who don't hold the wave (a leak penalty). I couldn't confirm it is still live. — [search summary of v12.08 notes](https://store.steampowered.com/news/app/469600/view/541115924558645148) (the page body did not load)
- Economy-modifying spells and Masterminds (values as of Jan 2023 unless noted):
  - Investment: +34 income.
  - Allowance: +100 gold.
  - Loan: +200 gold, -34 income.
  - Creditor: 50% of spare gold on W11–13, capped at 170 per wave.
  - Venture: pay up to 105 gold, receive 3× when W12 ends.
  - Embargo: W11–12 locked; +80 gold and +80 mythium after W12.
  - Overwork: workers +60% through W11, then -30% through W12.
  - Mastermind income bonuses: Lock-In +3, Greed +5, Yolo +7, Chaos +5, Castle +45 after W10, Cartel +9 then -36 after W10.
  - — [2v2 Essentials guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2914058709)
- Later spell values differ by patch: All Out Assault is listed as +100 mythium, -12 income, and workers +70% until end of W11 on the current wiki, against -20 income in 2023. — [wiki Legion Spell](https://legiontd2.wiki.gg/wiki/Legion_Spell)
- v26.11 (6 Nov 2026):
  - Overwork W11 worker boost changed from +65% to +70%.
  - Moneylender borrow amount on W9–20 increased by an average of 13%, and borrow ratio on W9–19 by an average of 9%.
  - Starting gold modifiers: Miner -15 → -16, Yolo 4 → 5.
  - Smite costs 82 gold (was 78).
  - Income's weight in power score is down 5%.
  - — [v26.11 notes via joinkult](https://joinkult.gg/games/legion-td-2-multiplayer-tower-defense/patches/v26-11-major-update-61eea512)
- v26.9 added the Swarm Mastermind: +3 income, 6 of 11 roll choices are T1, +1 income and +1 gold per picked T1, no rerolls. v26.10 fixed PvE income from King upgrades. — [search summary of joinkult patch pages](https://joinkult.gg/games/legion-td-2-multiplayer-tower-defense/patches/v26-9-major-update-440a6faa)

### Inferences
- The live game still uses 50 g workers and a 10 s/mythium baseline, with spells and Masterminds layering percentage modifiers on top. "Miner" and "Yolo" now carry starting-gold offsets, which implies a fixed base starting gold that Masterminds modify.
- There is no evidence of an interest-on-banked-gold mechanic. Banking value happens through Creditor, Venture or Loan spells instead.

### Gaps
- Base starting gold, starting workers and starting mythium: not found in any reachable source. Do not assume a number.
- Worker cap or worker upgrade mechanics, and the exact post-wave-10 worker bonus: not found.
- Base starting income: not found.

## Mercenaries / sends

### Takeaway
There are 24 mercenaries costing 20–400 mythium. Hiring one adds permanent income to the sender (the Snail: 20 mythium → +6 income). "Power" mercs give less income per mythium than "income" mercs. A merc hired in the build phase joins the opponent's wave that battle phase; one hired during battle joins the next wave. Mythium can be banked for multi-wave "saves."

### Cited Findings
- Mercenary roster and mythium costs:

  | Merc | Cost | Note |
  |---|---|---|
  | Snail | 20 | Income send |
  | Robo | 40 | Ranged |
  | Lizard | 40 | Ranged |
  | Dragon Turtle | 40 | Tank |
  | Brute | 60 | Slows enemy attack speed |
  | Fiend | 60 | Tanky |
  | Hermit | 80 | Heals allies |
  | Dino | 80 | Very tanky |
  | Imp | 100 | Spawns an extra Imp |
  | Cannoneer | 100 | Ranged |
  | Safety Mole | 120 | Damage-reduction aura |
  | Drake | 120 | Fire damage |
  | Pack Leader | 160 | Damage aura |
  | Mimic | 160 | Gains gold on kill |
  | Honey Bear | 180 | Heals on death |
  | Witch | 200 | Summons Froggos |
  | Ogre | 200 | Every 3rd attack deals bonus damage |
  | Ghost Knight | 240 | Resists auto-attacks |
  | Four Eyes | 240 | Damage ramps on the same target |
  | Centaur | 280 | Cleaves 5 |
  | Shaman | 320 | Damage and attack-speed aura |
  | Siege Ram | 320 | Resists ranged |
  | Needler | 360 | 3 needles per attack |
  | Kraken | 400 | Grows stronger over the game |

  — [wiki Mercenaries (rev. Mar 2024)](https://legiontd2.wiki.gg/wiki/Mercenaries)
- Snail income is +6. A brief Early Access patch set it to +7, reverted within 24 h. — [wiki Snail](https://legiontd2.wiki.gg/wiki/Snail)
- Power mercs give reduced income; "income sends" are the non-power mercs. — [wiki Mercenaries](https://legiontd2.wiki.gg/wiki/Mercenaries)
- Timing: build-phase hires attack at battle start; battle-phase hires attack at the next wave's battle. Mythium can be saved across waves. — [wiki Mercenaries](https://legiontd2.wiki.gg/wiki/Mercenaries); [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- An AUTO option sends mercenaries automatically at the end of each wave. — [Game manual](https://beta.legiontd2.com/manual/)
- Send-saving advice (2018): avoid saves of 3+ waves before W10. A 2–3 wave save is usually needed to kill a team in one wave. — [LForward guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- Send-related spells (2023): Press the Attack +70 mythium; All Out Assault +100 mythium; Lizard Army gives free Lizards on W11/12/13 (1/2/3) plus +50 mythium; Counterattack +50 mythium per leak plus 50 up front. — [2v2 Essentials guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2914058709)
- "Recommended value" adds a margin for the mythium the enemy could send, including aggressive spells. — [wiki Recommended value](https://legiontd2.wiki.gg/wiki/Recommended_value)

### Inferences
- Income per mythium appears to decline with cost and power: the Snail returns 0.30 income per mythium. This makes cheap sends the "eco" choice and expensive sends the "kill" choice.
- In practice the send limit is the bankable mythium itself. No explicit cap per send was found.

### Gaps
- Income granted for each merc other than the Snail, and merc HP and damage: not on reachable pages.
- Per-merc unlock or wave restrictions and any send cap: not found. The wiki does not mention a limit.
- The income value of a King upgrade is "same as mercs," but the exact number for a 20-mythium upgrade (probably equal to the Snail's +6) was not confirmed.

## Leaks: bounty, split, recovery

### Takeaway
A leak triggers three payouts, all scaled by wave. Exact numbers below are from patch 12.10 (2024–25 era).
- Hourglass Gold to the attacking team: grows from 20% of the remaining bounty at W1 to 402% at W21.
- Leaker Compensation to the leaker: 75% at W1, falling to 5% from W11.
- Kill Gold to whoever kills the unit in the catch area: 10%.

Rubber-banding (an equalizer, plus leak pity for players behind on Worker Power Score) softens snowballing.

### Cited Findings
- Hourglass Gold = Remaining Bounty × LeakModifier × Scaling × Equalizer × Weight.
  - LeakModifier by wave:

    | Wave | Modifier |
    |---|---|
    | W1–2 | 20% |
    | W3–4 | 28% |
    | W5 | 34% |
    | W6 | 42% |
    | W7 | 52% |
    | W8 | 64% |
    | W9 | 78% |
    | W10 | 94% |
    | W11 | 112% |
    | W12 | 132% |
    | W13 | 154% |
    | W14 | 178% |
    | W15 | 204% |
    | W16 | 232% |
    | W17 | 262% |
    | W18 | 294% |
    | W19 | 328% |
    | W20 | 364% |
    | W21 | 402% |

  - 1v1 halves the modifier.
  - Weights for the attacker and teammates: 2v2 = 1.34× / 0.66×; 3v3 = 1.98× / 0.51× each; 4v4 = 2.68× / 0.44× each.
  - Equalizer: diff = clamp(lowest team power score / sum of team power scores, MinClamp, 1). In 2v2 (MinClamp 0.40) the richest player gets 5×diff−2 and the poorest gets −5×diff+3.
  - Bosses: Gold = Modifiers × (Constant + %HP × Remaining Bounty), with Constant 25 for Granddaddy (W10) and 50 for Maccabeus (W20).
  - — [wiki Leak Gold (12.10 numbers)](https://legiontd2.wiki.gg/wiki/Leak_Gold)
- Leaker Compensation = Remaining Bounty × LeakerModifier.
  - Team modes: W1 75%, W2 73%, W3 69%, W4 68%, W5 66%, W6 60%, W7 51%, W8 41%, W9 30%, W10 18%, W11+ 5%.
  - 1v1: W1 90% down to W12 13%, then W13+ 5%.
  - Leak Pity: if your Worker Power Score (Power Score + 50 × workers) is below the game average, bonus = 2.5 − 2.5 × (yours/average). Final modifier = min(1.0, base + bonus). At 80% of average the bonus is +0.5; at 60% it is +1.0.
  - — [wiki Leak Gold](https://legiontd2.wiki.gg/wiki/Leak_Gold)
- Kill Gold for catch-area kills = 10% of unit bounty. Mid deaths pay the original sender. King kills split the bounty across the attacking team via the equalizer and weights, with the leaker's compensation added to the leaker's share. — [wiki Leak Gold](https://legiontd2.wiki.gg/wiki/Leak_Gold)
- Historical values (2018): leaker bounty 40% at W1 falling to 0% by W14; holder 15%; enemy team 55% at W1 rising to 95% at W21; "Pillage" gold for King damage scaled from 1 g per 5% King HP to 1 g per 0.25%. — [LForward guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1204407320)
- Intentional-leak spells: Fiesta gives +14–50 gold per leak, scaling with wave; Counterattack gives +50 mythium per leak. Guides advise against leaking deliberately after W10. — [2v2 Essentials guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2914058709)

### Inferences
- Before about W10 leaks are cheap. The leaker keeps most of the bounty and the attacker earns little, so early leaking for economy is a valid strategy. After W10 the attacker's gain exceeds 100% of the bounty while the leaker keeps 5%, which turns late leaks into decisive swings.
- For an original design, the attacker-gain and leaker-retain curves are the main levers on comeback versus snowball.

### Gaps
- Live (v26.x) values may differ from 12.10, and I found no newer table.
- The current Pillage / King-damage gold formula: only 2018 values were found.

## Fighters: placement, upgrading, selling, value

### Takeaway
Each player drafts 6 fighters (Mastermind: pick 6 of 10). Rerolls swap up to 4 fighters. Fighters cost gold, are placed in your lane's grid during the build phase, upgrade in tiers, and reset to full HP and their original positions after each wave. Recommended Value is the game's per-wave estimate of how much fighter gold you need. Selling refunds a fraction, and the Pawn Shop spell raises it to 90%, which implies the base is lower.

### Cited Findings
- 6 fighters available. One reroll at any time gives 4 new fighters plus the original 6. Mastermind starts with 10 options and you choose 6, including at least one fighter costing 10–25 gold. — [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- Current manual: "Once per game, you can use a Reroll to swap out up to 4 fighters." — [Game manual](https://beta.legiontd2.com/manual/)
- Attack and defense typing multiplies damage by 75%–125%. Most auras affect up to 6 adjacent fighters. — [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- Recommended Value is shown each wave and estimates the gold you should have in fighters to hold the wave. It equals a base value plus a margin for the enemy's possible mythium send, ignoring typing and positioning.
  - Green indicator: within 10%.
  - Yellow: 10–20% off.
  - Two red blocks: more than 20% off.
  - — [wiki Recommended value](https://legiontd2.wiki.gg/wiki/Recommended_value); "required value is usually within ±20%" per [Official guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1793195628)
- Pawn Shop: sell fighters for a 90% refund for the rest of the game, plus 75 gold (+85 in other versions). Sacrifice: full-value refund plus 85 gold. — [2v2 Essentials guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2914058709); [wiki Legion Spell](https://legiontd2.wiki.gg/wiki/Legion_Spell)
- Shop-like spells: Smite costs 82 gold (v26.11, up from 78). — [v26.11 notes](https://joinkult.gg/games/legion-td-2-multiplayer-tower-defense/patches/v26-11-major-update-61eea512)

### Inferences
- The base sell refund is below 90%, probably 50% (the usual genre convention), possibly with full refund in the same build phase, but this is unverified.

### Gaps
- Base sell refund percentage, undeploy rules, upgrade-tier costs, the full grid size and placement rules: none were on reachable pages. Wiki pages "Dual building," "Stash," "Pathing & Targeting," "Send order" and "Split" exist but were not fetched.
- Recommended Value numbers per wave: the wiki gives no table.
