# Legion TD 2: Competitive Strategy and High-Level Play (as of Dec 2026)

Research caveat: this pass was cut short by a tool usage limit. About 17 searches/fetches were done. Several key sources failed to load: the official v26.9 patch body, the official esports page (too large), wiki strategy/leak pages (404), drachbot/ltd2.pro stats (not indexed by search), and Reddit threads. So a lot of the hard data asked for (opener win rates, value-at-wave tables, tier lists) is missing; see the Gaps sections. Several SEO sites (switchbladegaming.com, re-actor.net, kosgames, yekbot) showed up in results. The search tool itself flagged switchbladegaming's "verified" claims as unconfirmable, so those are not used as fact here.

## 1. Fundamental trade-offs: value vs income, workers, saving vs sending

### Takeaway
The core loop is a three-way budget split. Gold goes to fighters (defense "value") or workers (mythium income). Mythium goes to sends (mercenaries) or king upgrades, and both permanently raise gold income. Skill shows up in spending the minimum on fighters that still clears the wave, and in reading the opponent's spending to time workers, saves and sends.

### Cited Findings
- Worker: costs 50 gold and produces 1 mythium per 10 seconds, starting right after training. Workers should be trained as early as possible. — [LTD2 Wiki: Worker](https://legiontd2.wiki.gg/wiki/Worker)
- The stated core strategy is to clear waves with as little fighter value as possible and put the surplus into workers. Too few workers means low mythium, weak offense and poor late-game scaling. Too many means you can't clear waves, which loses gold and king HP. — [LTD2 Wiki: Worker](https://legiontd2.wiki.gg/wiki/Worker)
- Worker heuristics from the wiki:
  - Don't train workers if the attacking opponent spent no mythium last wave (it signals a save, so a big send is coming).
  - Do train if you are above recommended value or have good attack/armor typing vs the next wave.
  - About 1 worker per 40 mythium the attacking opponent spends (less accurate late).
  - Train an extra worker if all your legion spells are defensive, fewer if any are offensive.
  - Train fewer while you are saving mythium.
  - Stop training about 3 waves before you expect the game to end. — [LTD2 Wiki: Worker](https://legiontd2.wiki.gg/wiki/Worker)
- The in-game "recommended value" is the benchmark that beginner guides anchor to. Keep fighter value near it, then train workers immediately with the rest. Spend all gold each wave, even the last ~20 on a cheap fighter. Don't save mythium too long, because that loses income gold. — [Steamah beginner openings guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/)
- Concrete opening scripts (Yozora / Antler / Green Devil): build the opener center-left on wave 1 and go to 3 workers (ranked) or 2 (classic). Add a 4th during the wave 1 battle. Build nothing on wave 2. Worker count on waves 2-3 depends on mythium received so far: no send means stay at 4; 20-40 mythium means 5; 60+ means 6 (classic is one fewer). Each opener has a named weak wave: Yozora wave 5, Antler waves 7-8, Green Devil wave 4. Place the opener so it "tanks most, but not all, of each wave." — [Steamah beginner openings guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/)
- Spending mythium on mercs or king upgrades raises gold income immediately and permanently, so hoarding has a compounding cost. A third-party guide's rule: "never save more than 3 waves in early game (waves 1–10)." Also: if the opponent saves for a long time or upgrades king often, risk an extra worker. — search-result snippets from [gameplay.tips advanced guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html) / [naguide](https://naguide.com/?p=65220) (snippet; the full naguide page returned 403)
- A third-party article frames the wave 1 mythium choice as king up vs save vs snail (send), suggesting roughly King up 55% / Save 30% / Snail 15%. Source quality is low (the page now redirects to gameplay.tips), so read it as opinion. — [re-actor.net (search snippet)](https://re-actor.net/legion-td-2-how-to-evaluate-wave-1-mythium-decisions-king-up-save-or-snail/)
- Example of a send timing heuristic: send tank mercs (Snail, Dragon Turtle) during wave 10's build phase, before the opponent upgrades. The Embargo legion spell blocks sends and king upgrades until after wave 12. — search snippet, [gameplay.tips advanced guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Advanced-guide points on the value/income duel:
  - If the opponent overbuilds with fewer workers than you, answer their send with income send + king upgrades, since they are unlikely to leak you.
  - If they heavily underbuild, they can't afford a long save, so defend with income + king and take the economic lead.
  - A heavily invested worker player can later "force a resend."
  - "Pushing workers to no send at a power spike" and sending on a wave where the opponent is saving gold for a better unit are high-risk, high-reward reads.
  - Once momentum is gained it is "very hard to regain." — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- "Lines": your send line and the opponent's are linked. Predict their send by asking what you would do in their position. Shifting a send by one wave (6 or 8 instead of the standard 7) can throw off an opponent expecting the usual line. Trading king HP to skip a wave buys pressure but is risky. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)

### Inferences
- Depth comes from hidden-information economics. Fighters are visible, but intent (save vs spend) has to be inferred from mythium spending and worker counts. The "no mythium spent = save incoming" rule shows that each player's spending is a public signal both sides read and bluff around.
- Compound income from spending mythium is a deliberate anti-hoarding mechanic. It turns "when to all-in" into a real cost-benefit timing decision rather than always saving for the biggest send.
- Named standard "lines" (e.g. a wave 7 save) show a known meta that players deviate from on purpose. That is a sign of a mature mind-game layer.

### Gaps
- No actual numeric "recommended value per wave" table was found. Drachbot/ltd2.pro were not indexed by search and weren't fetched.
- Current exact income-per-mythium conversion rates (merc income values) and king upgrade costs were not retrieved.

## 2. Leak management

### Takeaway
Leaking is a deliberate, priced trade-off, not an automatic failure. Leaked units go to the king, and the gold they are worth is split between teams. Patch history shows the devs repeatedly retuning how punishing leaks are by wave: lighter early (waves 1-10), harsher late (11-21).

### Cited Findings
- Patch history (dates vary by patch):
  - One patch made leaking less punishing on waves 1-10 and more punishing on waves 11-21, and cut leak gold on waves 2-21 (an indirect Fiesta buff).
  - An earlier patch changed king-bounty splits: the leaker's share falls from 40% at wave 1 to 0% at wave 21, while the opposing team's share rises from 45% to 85%. Bounty gold now arrives the instant the king kills a unit, with fractional bounties rounded probabilistically.
  - At one point the player causing a leak got about 35% more gold than their teammates.
  - The king's Impale vs wave 6 was changed so the king takes more damage from small leaks and less from large ones. — [SteamDB patch notes index (search snippets)](https://steamdb.info/patchnotes/15345445); [SteamDB 7555096](https://steamdb.info/patchnotes/7555096)
- The Fiesta mastermind rewards leaking directly: +8 to 48 gold per leak, scaling with wave number. — [LTD2 Wiki: Mastermind](https://legiontd2.wiki.gg/wiki/Mastermind)
- Matching a non-income send with income send + king upgrades keeps you even in the income game "if your expected leak is small." So players budget an expected leak rather than always overbuilding. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Placing the opener so it "tanks most, but not all, of each wave" accepts small, controlled pressure. A Green Devil player at 5 workers on wave 2 should add one cheap unit on the right side "or you may leak to a Snail." — [Steamah guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/)
- An anecdotal Steam thread says 4 workers may not afford a Hermit send by wave 4, so the poster needed 5 early workers without leaking. — [Steam discussion](https://steamcommunity.com/app/469600/discussions/0/3117032860244040987)

### Inferences
- The leak-share curve is a key designer lever. Early leaks are recoverable, which encourages greed and creates skill expression; late leaks are decisive, which ensures games end.
- Fiesta shows the devs turning a "failure" state into a viable strategy, which widens the strategy space.

### Gaps
- The current leak-percentage display and accepted community thresholds (e.g. "leak under X% at wave Y is fine") weren't sourced.
- Wave-specific advice (bosses on waves 5/10/15/20 in some versions, flying waves, magic waves) wasn't found in fetchable sources. The wiki's wave pages should be checked.

## 3. Positioning, upgrades and selling

### Takeaway
Positioning matters through aggro control: share aggro, protect high-value units, and split aggro to manipulate wave and merc targeting. Upgrades often give more value per gold than base units, so taking them early is a power spike.

### Cited Findings
- A "power spike" is when a fighter is worth more than its cost. Causes include good ability use, auras/synergies, split-aggro positioning, and AoE or consort effects that change merc targeting. Value is lost by over-investing in low-tier fighters, placing expensive fighters where they die at once, or having an unbalanced tank/DPS mix. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Example: a lifesteal Nightmare can hold larger sends while running about 100-200 value under recommended, depending on the wave. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Upgrades are often worth more than base units, so get them early. Expensive fighters defend long saves better, so plan to have them ready for a specific wave. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Openers are placed center-left on wave 1 per beginner scripts. — [Steamah guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/)
- Selling: the Scrapper mastermind raises the sell rate to 90% (+2 income), which implies the default sell rate is lower. — [LTD2 Wiki: Mastermind](https://legiontd2.wiki.gg/wiki/Mastermind)
- The Shepherd mastermind gives a sheep that can be repositioned each wave. — [LTD2 Wiki: Mastermind](https://legiontd2.wiki.gg/wiki/Mastermind)

### Inferences
- The grid-plus-aggro system makes placement an active skill rather than layout trivia. The value-under-recommended example shows positioning converting directly into economy (workers).

### Gaps
- The default sell/undeploy rate and rules (e.g. undeploy within the same build phase for a full refund) weren't confirmed in this pass.
- Specific placement tricks (stacking, front-line "tank, then splash behind", corner placements vs flying) weren't sourced.

## 4. Scouting and counter-building

### Takeaway
Scouting is central. Players read the opponent's fighters and typing, worker count and mythium spending to predict sends, and choose sends that hit the opponent's weakest upcoming wave or typing hole.

### Cited Findings
- Train workers when you have "good attack or defense typing against the next wave." — [LTD2 Wiki: Worker](https://legiontd2.wiki.gg/wiki/Worker)
- If the opponent overbuilds, consider a later-wave send. If they underbuild, target their nearest weak wave. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Counter-typing example: placing a Harbinger or Holy Avenger on wave 8 is a high-risk, high-reward move when the opponent shows mainly pierce damage. — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Roll selection should cover your build's weak waves. The opener matters more than late-game synergy ("you can't reach late game if early is lost"). — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)

### Inferences
- Rock-paper-scissors typing plus published per-unit weak waves give scouting concrete payoffs: each opener has a known window to punish.

### Gaps
- The current attack/armor type multiplier table wasn't fetched.

## 5. Team play: 4v4 Classic vs 2v2 Ranked vs 1v1

### Takeaway
2v2 is the ranked mode, and 4v4 Classic is unranked/auto-balanced, which makes it the more casual mode. 1v1 has appeared as a featured mode. Teams share a king and split leak bounties, so teammates must coordinate sends and cover each other's weak waves.

### Cited Findings
- Ranked is 2v2 with skill-based matching. Classic is 4v4, unranked, less balanced, auto-balanced teams with card drops and bonus essence. A later patch reportedly matched Classic by a hidden 4v4 rating; current status unconfirmed. Ranked has disconnect protection: if a teammate is gone 2+ waves and absent at the end, or 4+ waves total, you lose only half the rating on a loss. — [LTD2 Fandom Wiki: Matchmaking](https://legiontd2.fandom.com/wiki/Matchmaking)
- Beginner scripts differ by mode: classic openings use one fewer worker than ranked at each step. — [Steamah guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/)
- A 1v1 featured game mode was announced alongside a season end. — [Steam announcement](https://steamcommunity.com/games/469600/announcements/detail/3147449279802931830)
- Predicting the opponent's send includes asking "can your teammate cover the send." — [gameplay.tips Advanced Game Guide](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Forum complaints about 2v2 teammates cite griefing, cursing and mismatched strategy philosophies. These are anecdotes. — [Steam discussion](https://steamcommunity.com/app/469600/discussions/0/3057367140532989608)
- Tournaments are played as 2v2 teams. — [Steam: Superstar Cup announcement](https://store.steampowered.com/news/app/469600/view/3149700446299326281)

### Inferences
- Shared king and shared leak gold make teammates economically interdependent. That makes coordination a skill axis, and also a major frustration vector (one weak teammate leaks into a shared king).

### Gaps
- Specific king-defense tactics, ping/communication conventions and per-mode meta differences weren't sourced.

## 6. Mastermind / roll strategy and meta evolution

### Takeaway
Masterminds trade rerolls and roll control for income/gold. By late 2026 the list had grown to around 24 playstyles, and the devs balance them by popularity and win rate at high MMR, as in v26.9 (Sept 2026), which added Swarm and retuned Scrapper.

### Cited Findings
- Mastermind list (wiki, edited 25 Nov 2026):
  - Lock-In: +4 income, lock a fighter
  - Greed: +5 income
  - Redraw: +4 income, infinite random rerolls
  - Yolo: +7 income, +5 gold, no rerolls
  - Chaos: +3 income, +4 gold, new roll every wave
  - Hybrid: +5 income, every fighter random
  - Fiesta: leak gold
  - Cash Out: +21 gold
  - Castle: +48 income after wave 10
  - Cartel: +9 income, then -39 after wave 10
  - Champion: one fighter gets +13% attack speed and damage reduction; -15 income after wave 10
  - Kingsguard: +3 income, king buffs
  - Double Lock-In: +1 income, lock 2 fighters
  - Megamind: random mastermind, +1 gold
  - Ace: top-damage fighter scales each wave
  - Aristocrat: no T1s, income for T6s
  - Evolution: evolved forms
  - Miner: workers 5 gold cheaper, -16 starting gold
  - Moneylender: borrow gold for income
  - Saboteur: +6 income, +3 gold, no king upgrades
  - Scrapper: 90% sell rate
  - Shepherd: repositionable sheep
  - Stash: piggybank
  - Swarm: always 6 T1s, bonus per T1 — [LTD2 Wiki: Mastermind](https://legiontd2.wiki.gg/wiki/Mastermind)
- Lock-In is the default for new players. Lock the base form of your main opener (e.g. lock Gargoyle to open Green Devil) and reuse it. — [Steamah guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/)
- v26.9 Major Update (Sept 11, 2026): new mastermind Swarm, a Rift Trader mini-rework, early-game meta changes. A hotfix put Scrapper "in a much more balanced spot, but still slightly on the strong side." Shepherd's lack of popularity "even in high MMR suggests it needs a buff." — [Steam: v26.9 Major Update](https://steamcommunity.com/games/469600/announcements/detail/685264724715110411) (via search summary; direct fetch returned only page chrome)
- Tournament rules history (Masters Cup II): each team bans one legion, Mastermind cannot be banned, Atlantean auto-banned. — [Matcherino: Masters Cup II](https://matcherino.com/tournaments/11453)

### Inferences
- The mastermind design gives a clear consistency-vs-economy dial: more control (Lock-In, Redraw) means less income, and more randomness (Yolo, Chaos) means more income. It formalises the risk appetite that separates players.
- Banning/auto-banning legions in tournaments suggests periodic legion imbalance (Atlantean at the time).

### Gaps
- No current legion tier list or opener win-rate data (drachbot/ltd2.pro) was retrieved. Season-by-season meta history (e.g. which legions/masterminds dominated 2023-2026) is missing.

## 7. Skill tiers and beginner mistakes

### Takeaway
Beginners follow scripted openers anchored to recommended value. Mid-level players learn worker heuristics and weak waves. Top players play the read-based "lines" game: bluffing saves, shifting send waves, running under value via positioning, and keeping momentum.

### Cited Findings
- Beginner mistakes implied by the guides:
  - Not spending all gold.
  - Saving mythium too long.
  - Too many or too few workers.
  - Over-investing in low-tier fighters.
  - Placing expensive fighters where they die.
  - Unbalanced tank/DPS mix. — [Steamah guide](https://steamah.com/legion-td-2-beginners-openings-mastermind-lock-ins-guide/); [gameplay.tips](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)
- Value is "approximate and comes from experience, not an in-game number" (as opposed to the recommended-value display). — [gameplay.tips](https://gameplay.tips/guides/legion-td-2-advanced-game-guide.html)

### Inferences
- The recommended-value number is an onboarding crutch that top players learn to beat, which is a good design pattern: a visible baseline that experts deviate from.

### Gaps
- No MMR distributions or rank-specific stats were found.

## 8. Competitive scene and creators

### Takeaway
LTD2 esports is small and community-scale: 2v2 cups with prize pools in the hundreds to roughly $1,000. Visibility is driven mainly by Twitch streamers and the official yearly ladder.

### Cited Findings
- Superstar Cup (Nov 27-28, 2021): 12 teams, 7-game Swiss into playoffs, about $1,000 prize.
  - 1st: Ganked by Bananas (Xmithie and Widderson; Xmithie is the former LoL pro)
  - 2nd: Atomic Pyro (Gaara, XGod37)
  - T-3rd: Crash and Burn (Firebat, Ashton Butcher) and Nekrspirit (Nekrpain, Greenspirit) — [Steam news](https://store.steampowered.com/news/app/469600/view/3149700446299326281); [GamesPress](https://www.gamespress.com/12-Teams-One-Winner-Legion-TD-2-Reveals-Its-Superstar-Cup)
- Masters Cup II: 10-game Swiss, crowdfunded prize pool $489.76 (50/30/20 split). — [Matcherino](https://matcherino.com/tournaments/11453)
- A "March Nova Cup" with VODs is referenced in patch notes. — [SteamDB 8479308](https://steamdb.info/patchnotes/8479308)
- The devs published a Season 2025 Top-100 Ladder Points list and monthly streamer shoutouts. The Feb 2026 list included DoofusMcdooface, Aatrociity, aesirprenke, koka1n1ttv and zarcz15. — [Steam announcements feed (search summary)](https://store.steampowered.com/news/posts/?feed=steam_community_announcements&appids=469600&enddate=1770973628)
- Third-party Twitch rankings for 2026 list DoofusMcdooface, aatrociity, aesirprenke, lucychan911, DarknessBrolyReborn, ICOO11 and zarcz15 among the top streamers. — [twitchstats.net](https://twitchstats.net/game/493489-Legion%20TD%202); [TwitchMetrics Oct 2026](https://www.twitchmetrics.net/channels/viewership?game=Legion+TD+2)
- The official esports page exists, but its content couldn't be fetched (too large). — [legiontd2.com esports](https://beta.legiontd2.com/esports/)

### Gaps
- No 2024-2026 tournament results, Liquipedia page or names of current top-ladder players were confirmed. Drachir/Drachbot (the community stats bot) wasn't verified via a source in this pass.
