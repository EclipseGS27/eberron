# Legion TD 2: UX, Technology, AI, Matchmaking and Tooling (state as of Dec 2026)

Source note: most findings come from AutoAttack's own Steam announcements and patch notes (300 posts, Jan 2019 to Dec 2026), pulled through Steam's public news API, and from the official OpenAPI spec at swagger.legiontd2.com/openapi.yaml. Steam news URL pattern: `https://store.steampowered.com/news/app/469600/view/<gid>`. SteamDB and Fandom pages returned 403/402, and the PC Gamer interview body could not be fetched. The "Developer Blog: Data-Oriented Game Enforcer" post (2025-04-01) is an April Fools joke and is not used as evidence.

Context: Legion TD 2 entered Early Access in Nov 2017 and fully launched Oct 1, 2021 ([Steam store](https://store.steampowered.com/app/469600/Legion_TD_2/)). Ninja Kiwi (owned by MTG) acquired AutoAttack Games on Apr 16, 2024. The team "continues to operate as an independent team" with developers in the US, South Korea, Germany, Chile and France ([MTG press release](https://www.mtg.com/press-releases/ninja-kiwi-acquires-autoattack-games-the-studio-behind-legion-td-2/)). In 2020 it described itself as "a 4-person indie team" (Lisk, Jules, Curing, Dani) ([New Player Welcome Guide, 2020](https://store.steampowered.com/news/app/469600/view/3127131079131230904)). Since 2026, patches are versioned by year and month (v26.1 … v26.12) and ship roughly monthly ([v26.12](https://store.steampowered.com/news/app/469600/view/1851095567576305)).

## Onboarding: tutorial, campaign/PvE, bots, recommended value, wave previews, tooltips, post-game stats, in-game suggestions

### Takeaway
LTD2 does not rely on one tutorial. It stacks many layers of decision support, most added after launch: a short tutorial and a campaign, a ladder of bot difficulties, a "Recommended Value" number for how much fighter value you should have against the next wave, a waves bar and Wave Info window that show upcoming waves' types, a Wave Strength Bar on your roll, an in-game "Game Coach" that calls out mistakes, first-time popups, an in-game Game Manual, and detailed post-game stats. For a small team, Recommended Value, the waves bar, the coach warnings and per-wave post-game stats are the highest-leverage features to copy.

### Cited Findings
**Tutorial, campaign, gating**
- 2021 New Player Experience patch: tutorial pacing was improved. The 3rd tutorial mission became mandatory "to help players learn about sending before income". The 7th tutorial mission (1v1 vs bot) was removed "in favor of the campaign". The minimum level for Classic/Ranked went up to 3, so "partially playing through the tutorial or campaign is now required before going into matchmade games" — [7.04 Campaign & Imp, Mar 2021](https://store.steampowered.com/news/app/469600/view/4048146376716159424)
- Campaign (first map Crystal Coast): 7 missions with 3 star tiers and essence rewards per star, playable solo or in a party of up to 4 — [7.04](https://store.steampowered.com/news/app/469600/view/4048146376716159424). Later campaigns: Desert Ridge (Dec 2022) and Floating Isles (Oct 2023). Steam lists the campaign at about 8-12 hours plus 10 AI levels, and says single-player and co-op need an internet connection — [Steam store](https://store.steampowered.com/app/469600/Legion_TD_2/)
- Campaign 2-star rework (2024): you choose 1, 2 or 3 stars before a mission. The old 2-star condition was "not leaking 40%+ on any wave", which "unexpectedly punished many cases of smart risk-taking". It was replaced with "King starts with 30% health" — [v11.03, Apr 2024](https://store.steampowered.com/news/app/469600/view/6474562312184797355)
- Campaign has a Restart button, only in the first 20 minutes "due to some technical limitations" — [8.04, Oct 2021](https://store.steampowered.com/news/app/469600/view/4698935641770719905)
- "Tutorial and campaign are now visually recommended for new players"; Play vs AI difficulties were renamed to Bronze/Silver/… — [7.05, Apr 2021](https://store.steampowered.com/news/app/469600/view/4570566564995968448)
- New Fighter Positioning tutorial (2022): "We saw a pattern of feedback from new players who felt the game was too simple, since they felt positioning didn't matter." The same patch added an in-game Codex "Game Manual" tab and "First-Time" popups that show manual content the first time a player meets a mechanic (picking a legion, pinging the ground, joining a guild). The popups are hidden for older accounts — [New Game Coach & Game Manual, Jun 2022](https://store.steampowered.com/news/app/469600/view/4480532686365974998)
- The devs' own new-player path: finish the tutorial ("It's not perfect, but it helps"), play Easy vs AI, then Medium vs AI, then Classic (4v4) and Ranked (2v2). "This game is not easy, but it's worth it." — [New Player Welcome Guide, May 2020](https://store.steampowered.com/news/app/469600/view/3127131079131230904)
- Steam store features list includes "Dynamic in-game tips" and "special new-player matchmaking" — [Steam store](https://store.steampowered.com/app/469600/Legion_TD_2/)

**Game Coach (in-game suggestions)**
- Game Coach launched Apr 2021: "gives you real-time feedback during the game… calls out big mistakes and also gives you a pat on the back when playing well". It is aimed at new players and can be disabled — [7.05](https://store.steampowered.com/news/app/469600/view/4570566564995968448). Initially the coach was on for a player's first 10 wins — [7.04](https://store.steampowered.com/news/app/469600/view/4048146376716159424)
- Game Coach 2.0 (2022): personalities sold in the shop (Cheerful, Darth) with 20 dialogue lines each, an options tab to toggle individual tips, and optional sound effects. Tuning: it no longer criticises wins, and it only warns about unspent gold for players with 10 or fewer wins — [Jun 2022](https://store.steampowered.com/news/app/469600/view/4480532686365974998)
- 2025: "Reduced false positive warnings for no tanks/DPS". So the coach warns when a build lacks tanks or DPS — [v12.05, Jun 2025](https://store.steampowered.com/news/app/469600/view/1802354289544605)

**Recommended Value and power score**
- Recommended (fighter) value is shown in game and in post-game stats with colour bands: 70-80% of recommended value is red in the in-game UI, and post-game colouring was fixed to match — [v11.03](https://store.steampowered.com/news/app/469600/view/6474562312184797355)
- The formula is tuned over time:
  - weighted more toward mythium (the send currency), i.e. it accounts for the opponent's ability to send mercenaries — [Oct 2023](https://store.steampowered.com/news/app/469600/view/5220292521186722088)
  - accounts better for offensive Legion Spells from the attacker (Giant Snail, Lizard Army, Robo Squad) — [v11.02, Mar 2024](https://store.steampowered.com/news/app/469600/view/5688680204374479276)
  - improved accuracy on waves 11, 13 and 16, "Thanks to Drachir and Ofma" (top community players) — [v11.05 notes, Jun 2024](https://store.steampowered.com/news/app/469600/view/5746109972546454035)
  - raised slightly to account for mercenary buffs — [v12.00 hotfixes, Jan 2025](https://store.steampowered.com/news/app/469600/view/1787858252884409)
- Hidden-information design: the devs worried that pinging an enemy's value showed "misleading recommended value" — [v11.02](https://store.steampowered.com/news/app/469600/view/5688680204374479276). Power-score adjustments also exist "to better conceal legion spell selection" and so that "you can't use power score as easily to deduce an opposing player's mastermind" ([v12.01](https://store.steampowered.com/news/app/469600/view/1790848102611884), [v11.09](https://store.steampowered.com/news/app/469600/view/6211118320242606122)). This shows the tension between helpful indicators and leaking hidden information.
- Power Score also drives a comeback mechanic ("going on fire"): "When players save mythium, the enemy team is now less likely to go on fire" — [Happy Halloween! patch, Oct 2022](https://store.steampowered.com/news/app/469600/view/4613399405940809589)

**Wave previews and info overlays**
- Waves Bar (Nov 2021): shows upcoming waves "without having to check the Wave Info window", whether your opponent is saving mythium, and what sends you received (via tooltip). Every wave can be pinged: left-click a future wave = "expecting a send", right-click = "thinking about sending" — [New Features & QoL, Nov 2021](https://store.steampowered.com/news/app/469600/view/4971405952706154581)
- Wave Info and Attack Effectiveness are movable windows whose positions persist between sessions — [8.04](https://store.steampowered.com/news/app/469600/view/4698935641770719905)
- Fighter Roles icons (AoE, Mana, etc.) shown while drafting rolls, with an arrow if the role applies only to an upgrade — [Nov 2021](https://store.steampowered.com/news/app/469600/view/4971405952706154581)
- Wave Strength Bar (Mastermind Roll Selection 2.0, 2024): rates how strong your roll is against each wave. It "mainly looks at damage and defense types, and is not intended to be perfectly accurate. It's just a starting point/sanity check, especially for newer players." — [v11.02](https://store.steampowered.com/news/app/469600/view/5688680204374479276). Past waves are greyed out, with a high-contrast colour-blind variant — [v11.03](https://store.steampowered.com/news/app/469600/view/6474562312184797355)
- Mythium tooltip shows estimated mythium at the end of the build phase — [Gatling Gun & Vulcan Cannon, Dec 2021](https://store.steampowered.com/news/app/469600/view/4224936215391589264)
- Scouting Overlay (Dec 2026) is now built in: "Previously, this was only available as a third-party app. Because it can give strategic advantages, it's only fair that all players have access to it." — [v26.12, Dec 2026](https://store.steampowered.com/news/app/469600/view/1851095567576305)

**In-game and post-game stats**
- Damage Tracker (2021): per-fighter damage and damage-taken chart. Bars are green if the unit is alive and grey if dead; hover highlights the unit and click selects it — [8.04](https://store.steampowered.com/news/app/469600/view/4698935641770719905). 2025: attack vs ability breakdown, and right-click a row to ping its stats to chat — [v12.02, Mar 2025](https://store.steampowered.com/news/app/469600/view/1793384379410149)
- Post-game stats include average catch %, mythium received, leak %, and an MVP score weighted by leak % and catch % — [v4.05, Oct 2019](https://store.steampowered.com/news/app/469600/view/2426802221730968390). Hovering average leak % shows a per-wave breakdown — [v12.04, May 2025](https://store.steampowered.com/news/app/469600/view/1799088287852629)
- Optional clear/leak timer message — [v12.02](https://store.steampowered.com/news/app/469600/view/1793384379410149)
- Post-game builds are saved for reuse ("Fixed Golem harden not properly saving in postgame builds") — [v12.06 Hotfixes, Jul 2025](https://store.steampowered.com/news/app/469600/view/1805431065468120)
- A sandbox exists ("Evolved units now properly load into sandbox"), and older patch notes describe a `-load` command to load saved builds from logs — [v26.1 Hotfixes](https://store.steampowered.com/news/app/469600/view/1819386365124199) / [v4.05](https://store.steampowered.com/news/app/469600/view/2426802221730968390)
- The API exposes per-wave arrays (netWorth, workers, income, mercs sent and received, leaks, build per wave). This suggests the post-game graphs are built from the same per-wave data (see Tools section).

### Inferences
- The pattern to copy: show one headline number (Recommended Value, with red/yellow/green bands), a strip of upcoming waves with armour/attack type icons, and a coach that warns about a few high-impact mistakes (unspent gold, no tank, no DPS, saving vs income). Gate tips by experience (≤10 wins) and let players toggle each one.
- Indicators that read opponent state (power score, recommended value against sends) can leak hidden choices, so a 1v1 game should decide early what the HUD reveals.
- Because the coach and Recommended Value are tuned with data from top players, log per-wave state from day one.

### Gaps
- I found no exact formula for Recommended Value or Power Score; it is not public.
- No screenshots or official doc listing everything the Game Coach checks.
- I could not confirm the current number of tutorial missions in 2026.

## HUD and controls

### Takeaway
The game is mouse-first with RTS-style hotkeys: left-click to act, right-click to ping, TAB for a scoreboard of every build, number keys to jump the camera to lanes, Shift-click to queue workers, mercenaries and king upgrades. Fighters snap to a 9×14 build grid. Pings are central (ping wheel, ping waves, ping units, ping stats). The game has a colour-blind mode, configurable hotkeys and movable windows.

### Cited Findings
- Basic controls: left-click for most things; "Right-click to ping. Most units, icons, and UI elements can be pinged"; right-click + drag for shot-call pings; "TAB to see an overview of your, your teammate's, and your opponents' builds"; Shift+left-click to queue workers/mercenaries/king upgrades and Shift+right-click to unqueue; 1 pans to your lane; 3 pans to the lane you're attacking — [KosGames basic controls guide](https://kosgames.com/legion-td-2-basic-controls-5237/)
- Build grid: 9 wide × 14 long, with coordinates (1.0,1.0) bottom-left to (1.0,14.0) top-left. Coordinate text is optional (Options → Interface → Enable Build Grid Position Text, off by default) — [Gamer Journalist](https://gamerjournalist.com/legion-td-2-enable-coordinates-build-grid-position-text/); confirmed in [v11.03 notes](https://store.steampowered.com/news/app/469600/view/6474562312184797355). Positions use half-tiles (the API shows "fire_elemental_unit_id:0.5|6"), so placement is on a half-step grid.
- Camera bookmarks (1, 3, Space) jump to the fighters during battle — [6.03, Sep 2020](https://store.steampowered.com/news/app/469600/view/3819572206274666905). The "Lock Camera" hotkey was removed as "more trouble than it is worth" — [6.00](https://store.steampowered.com/news/app/469600/view/3384966595876131383)
- Command-card hotkeys follow position (an ability's slot determines its R/T key), and Sacrifice was moved so "No more accidentally sacrificed kitties!" — [Gatling Gun & Vulcan Cannon, Dec 2021](https://store.steampowered.com/news/app/469600/view/4224936215391589264). Mercenary queueing via hotkeys (default Shift+A, Shift+S…), customizable in Options > Controls — [Slime Larva patch, Sep 2022](https://store.steampowered.com/news/app/469600/view/6258337460544678245). An option to disable Legion Spell hotkeys to prevent accidental casts — [Feb 2023](https://store.steampowered.com/news/app/469600/view/5035622743880358813)
- Ally fighter placement previews are visible to allies and spectators — [Feb 2023](https://store.steampowered.com/news/app/469600/view/5035622743880358813)
- Ping wheel: added in 2021 and extended to 10 slots in 2025, including "Push Workers!" and wave-specific pings, plus a scale slider and a legacy option — [v12.02](https://store.steampowered.com/news/app/469600/view/1793384379410149), [v12.03](https://store.steampowered.com/news/app/469600/view/1796631172265078). Muted players have strict ping limits — [v4.05](https://store.steampowered.com/news/app/469600/view/2426802221730968390)
- Chat: Shift+Enter for /all, Ctrl+Enter for party — [6.03](https://store.steampowered.com/news/app/469600/view/3819572206274666905). Pause/unpause button in Custom, Play vs AI and Campaign — [Happy Halloween!, Oct 2022](https://store.steampowered.com/news/app/469600/view/4613399405940809589)
- Accessibility: Color Blind graphics mode shows "bonus/resistant" text instead of numbers in tooltips — [Nov 2021](https://store.steampowered.com/news/app/469600/view/4971405952706154581). High-contrast Wave Strength Bar — [v11.03](https://store.steampowered.com/news/app/469600/view/6474562312184797355). Interface in 30 languages, audio English only — [Steam store](https://store.steampowered.com/app/469600/Legion_TD_2/)
- UI tech: the API docs point to icons under `Legion TD 2_Data\uiresources\AeonGT\hud\img\icons` — [OpenAPI spec](https://swagger.legiontd2.com/openapi.yaml). "uiresources" plus "GT" match Coherent Labs' HTML/CSS UI middleware for Unity (Coherent GT/Gameface renders HTML views to a texture in-engine — [Coherent docs](https://docs.coherent-labs.com/cpp-gameface/what_is_gfp/overview/)). This is my inference, not confirmed by the developer.

### Inferences
- The HUD is likely HTML/CSS (Coherent GT) over a Unity 3D scene, which is a natural fit for a browser TypeScript game: DOM/HTML HUD over a canvas/WebGL battlefield.
- Must-haves to replicate: half-step grid snap with ghost preview, Shift-queue, TAB scoreboard, lane-jump keys, context pings on everything, movable info windows, and a colour-blind text mode.

### Gaps
- No full official hotkey table. The official wiki on fandom was blocked (402), and wiki.gg had no controls page I could reach.
- No official confirmation of the Coherent GT UI middleware.

## Netcode, servers, reconnects, leavers/AFK, replays, spectating, engine

### Takeaway
LTD2 is a Unity game on developer-hosted dedicated game servers. Since 2020 these are Azure/PlayFab-based (previously AWS), with separate lobby servers. The battle simulation appears to be server-authoritative with client-side rendering, not peer-to-peer lockstep. The devs said in 2024 that battles are "not completely deterministic", and I found no mention of desync or lockstep. Disconnects trigger auto-reconnect, an auto-pause of up to 60 s, and a takeover bot that plays for the absent player. AFK detection and "FairPlay" penalties are automatic. Spectating exists, with a delay and win probability. I found no evidence of a player-facing replay system.

### Cited Findings
- Engine: Unity, upgraded in 8.00 ("This patch upgrades our Unity engine… Some Mac OS users may be unable to play due to a Unity issue") — [8.00 Season 8, Jul 2021](https://store.steampowered.com/news/app/469600/view/4036897704055236309)
- Server 2.0 (Jan 2020), "a major refactor to our lobby server, game server, and matchmaking code" after 6 months of work:
  - "Matchmaking across different lobbies"
  - "Servers run off of a completely new Microsoft Azure-based framework instead of AWS"
  - "Complete refactor to the way servers spin up and down"
  - "New logic for how players connect and reconnect to servers"
  - matchmaking uses "Microsoft's Azure PlayFab matchmaking system"
  - "If a player fails to connect, the matchmaker will re-queue everyone instead of starting the game with a missing player"

  — [Server 2.0](https://store.steampowered.com/news/app/469600/view/2597949245048715413)
- They upgraded the PlayFab GameserverSDK, which implies PlayFab Multiplayer Servers host the game servers — [v5.04, Feb 2020](https://store.steampowered.com/news/app/469600/view/2578812118958177287). There is a backup matchmaker for when PlayFab is down — [7.06, May 2021](https://store.steampowered.com/news/app/469600/view/4072920612515846575)
- Steam: "Global servers… All multiplayer is cross-region, hosted on our servers" — [Steam store](https://store.steampowered.com/app/469600/Legion_TD_2/)
- Simulation determinism: "Pathing & targeting should behave more consistently now… though not completely deterministic. As an example, we ran 1,000 battle simulations with a Gateguard built at (1, 7) against a Snail on Wave 1… previous patch it cleared 76/1000 times… With the improvements, it cleared 1000/1000 times." — [v11.01, Feb 2024](https://store.steampowered.com/news/app/469600/view/5582843074941787387). Earlier moves toward determinism: leak gold changed from random to deterministic rounding ("1.5 rounds up and always gives 2 gold") — [8.00](https://store.steampowered.com/news/app/469600/view/4036897704055236309). Evasion uses "pseudo RNG, which makes it more deterministic and less random" — [v4.05](https://store.steampowered.com/news/app/469600/view/2426802221730968390)
- Client/server split clues: "Rewrote client-side movement rendering" for a performance boost — [7.02](https://store.steampowered.com/news/app/469600/view/4483864038805772190). "(client-side bug)" labels on reconnect UI bugs — [v12.06 Hotfixes, Jul 2025](https://store.steampowered.com/news/app/469600/view/1805431065468120)
- Reconnect:
  - auto-reconnect added in 2019 — [2x Chaos Weekend & v4.06, Nov 2019](https://store.steampowered.com/news/app/469600/view/2448198215011555271)
  - retry after 7 s if the connection fails — [6.03](https://store.steampowered.com/news/app/469600/view/3819572206274666905)
  - auto-pause "for up to 60 seconds until they return. Any player can skip waiting" — [Nov 2021](https://store.steampowered.com/news/app/469600/view/4971405952706154581)
  - "5 second countdown to give the reconnecting player a little time to get their bearings before the game unpauses" — [Feb 2023](https://store.steampowered.com/news/app/469600/view/5035622743880358813)
  - Reconnect bugs recur in patch notes for years (state restored wrongly, e.g. mastermind re-pick, merc hire caps), so it is a persistent source of bugs — [v12.00 hotfixes](https://store.steampowered.com/news/app/469600/view/1787858252884409)
- Takeover bots: bots take over for disconnected or AFK players in Classic and Ranked — [7.04](https://store.steampowered.com/news/app/469600/view/4048146376716159424). Example fixes:
  - "a takeover bot would continue to act for a reconnected player for one wave build phase" — [7.05](https://store.steampowered.com/news/app/469600/view/4570566564995968448)
  - takeover bots "use Stash when a player had been disconnected for 5 minutes" — [v12.04](https://store.steampowered.com/news/app/469600/view/1799088287852629)
  - "Fixed takeover bots unexpectedly training Workers late game" — [v12.05](https://store.steampowered.com/news/app/469600/view/1802354289544605)

  In a 2022 Nova Cup match, a disconnect "on wave 6 and never returned, making it our first ever bot game" — [Nova Cup Recap: September 2022](https://store.steampowered.com/news/app/469600/view/4588629064114399316)
- AFK and leavers:
  - AFK detection triggers after 80 s of inactivity before wave 6 and 120 s after — [v5.03, Jan 2020](https://store.steampowered.com/news/app/469600/view/2609208878382207969)
  - "leaving and afk'ing are automatically punished, so they don't need to be reported"; griefing is reported via the TAB scoreboard; abuse is reported post-game, with limited "report ammo" (1 restored per 8 games, max 2) — [7.02](https://store.steampowered.com/news/app/469600/view/4483864038805772190)
  - FairPlay 2.0 is "much more likely to punish players who… consistently but moderately leav[e] games" — [5.06, Apr 2020](https://store.steampowered.com/news/app/469600/view/3112493747272366484)
  - Match Canceled (tie) if a player fails to connect on wave 1; party members who abandoned are also punished — [v5.00](https://store.steampowered.com/news/app/469600/view/3370312875253739099), [v11.05 hotfixes](https://store.steampowered.com/news/app/469600/view/5746109972546454035)
  - suspicious-player "[!]" flag in post-game, ignored when no players could connect ("likely the server's fault") — [v11.07](https://store.steampowered.com/news/app/469600/view/5963414363405731494)
  - a player who was disconnected for 4+ waves but returns and wins gets the win — [v4.02, Jul 2019](https://store.steampowered.com/news/app/469600/view/3364670677182802250)
- Spectating:
  - beta spectator mode for tournament hosts/admins (2020-21) — [7.02](https://store.steampowered.com/news/app/469600/view/4483864038805772190)
  - later a public `/spectate` command and spectator UI with openings, builds, net worth and "+/- recommended value" — [Apr 2022](https://store.steampowered.com/news/app/469600/view/4348797798078353208)
  - win-probability formula that accounts for game rating — [v11.02](https://store.steampowered.com/news/app/469600/view/5688680204374479276)
  - "Spectator delay increased by 30 seconds" — [v11.00.5, Jan 2024](https://store.steampowered.com/news/app/469600/view/6300039510135413804)
  - queued mercs and AUTO shown in the spectator UI — [v12.03](https://store.steampowered.com/news/app/469600/view/1796631172265078)
  - a "Top Match 24/7 stream" — [v26.12](https://store.steampowered.com/news/app/469600/view/1851095567576305)
- Replays: searching all 300 announcements (2019-2026) for "replay" found nothing. The closest features are saved post-game builds, the sandbox, and loading builds from logs.

### Inferences
- The architecture is most likely server-authoritative simulation streamed to clients. The evidence: dedicated PlayFab/Azure servers, client "movement rendering", takeover bots acting server-side, spectators joining mid-game with a delay, and admitted non-determinism (true lockstep would desync). For a browser 1v1 game, a deterministic TypeScript simulation lets you do better than LTD2 on several fronts:
  - a server-authoritative sim, or lockstep with server relay, and replays as input logs
  - cheap spectating (send inputs plus snapshots)
  - "1,000-simulation" balance tests offline, like the devs did in Feb 2024
- Copy the leaver stack: auto-reconnect, short auto-pause with a skip vote, a resume countdown, a takeover bot, cancel the match if someone fails to load on wave 1, and automatic AFK/leave penalties. Reconnect state restoration needs dedicated tests; LTD2 has fixed reconnect bugs for 7+ years.

### Gaps
- No public statement explicitly saying "server-authoritative" or "lockstep", and no tick rate, bandwidth or protocol details (TCP/UDP/WebSocket unknown).
- I found no GDC talk or engineering blog. The PC Gamer interview body could not be retrieved.
- Replay absence is inferred from patch-note silence, not stated outright.

## AI and bots: how they play, difficulty levels, queue filling, PvE

### Takeaway
The bots are scripted heuristic AIs, not ML, and the team has improved them repeatedly (major overhauls in 2019 and 2021, new tiers in 2023). Play vs AI has rank-themed difficulties up to Grandmaster, and the higher tiers get bonus income. Bots play Mastermind to teach players about it. Easy bots are designed to make typical newbie mistakes. The same AI powers takeover bots for leavers. Bots do not fill matchmade queues; PvE is a separate queue and modes.

### Cited Findings
- Play vs AI queue added Jan 2019 with Easy, Medium and Hard: "great for practicing and for players that prefer a PvE experience" — [v3.0](https://store.steampowered.com/news/app/469600/view/2711631078219635718)
- AI Overhaul (2019): "Smarter about building and positioning; Smarter about sending mercenaries; Select legion spells; Properly use auras" — [v4.05](https://store.steampowered.com/news/app/469600/view/2426802221730968390)
- 2021 rework — [7.04](https://store.steampowered.com/news/app/469600/view/4048146376716159424):
  - "Bots now play mastermind, instead of legions, to make them more dynamic and to help players familiarize themselves against mastermind"
  - "Beginner and Easy bots no longer forget to build, but now make mistakes that new players often make"
  - "Hard bots no longer cheat with income"
  - "Insane bots bonus income reduced from +65 to +50"
  - bot names show a difficulty letter (B/E/M/H/I)
- Difficulties renamed to Bronze/Silver/Gold/…, with a new tier between Easy and Medium — [7.05](https://store.steampowered.com/news/app/469600/view/4570566564995968448). The wiki lists Unranked, Bronze, Silver, Gold, Platinum, Diamond, with Diamond getting "+50 income wave 1" and parties up to 4 — [wiki.gg Play vs. AI (2022 stub)](https://legiontd2.wiki.gg/wiki/Play_vs._AI)
- New AI tiers Expert → Grandmaster (2023); Diamond made easier because it "was previously way too big of a jump from Platinum"; "Terminator" trophies for beating Grandmaster — [Jul 2023](https://store.steampowered.com/news/app/469600/view/5124582150171415069)
- Behaviour tuning:
  - "Platinum, Diamond, and Campaign Hard bots now play more aggressively and take more risks in the early game. This means it's no longer always correct to try to outscale them." — [Season 2022, Jan 2022](https://store.steampowered.com/news/app/469600/view/4224939245934448355)
  - bots "smarter about sending vs. dual building/eco building" — [Nov 2021](https://store.steampowered.com/news/app/469600/view/4971405952706154581)
  - "improved some fighter placement… smarter about sending with teammates" — [v11.02](https://store.steampowered.com/news/app/469600/view/5688680204374479276)
- Takeover bot heuristics: preference to upgrade existing fighters over building new ones — [6.05 Shop & Guilds, Nov 2020](https://store.steampowered.com/news/app/469600/view/3856733252001040819); autosend mirrors allies; saves on wave 21+ if an ally saves — [Major Balance Patch & Weekly Quests, Sep 2023](https://store.steampowered.com/news/app/469600/view/5141476355662167755)
- PvE modes:
  - "PvE" Classic mode (2024): instead of mercenary sends from opponents, "all players receive the same-random sends… roughly 50% chance to receive a send each wave", with anti-streak adjustment; "Recommended value is similarly scaled" — [v11.03](https://store.steampowered.com/news/app/469600/view/6474562312184797355)
  - "Leaning into PvE as a more hardcore survival mode" — [v11.10, Nov 2024](https://store.steampowered.com/news/app/469600/view/1783238125198644)
  - PvE AI sends every wave on 21+ without spending the team's mythium — [v12.07, Aug 2025](https://store.steampowered.com/news/app/469600/view/1807966710809015)
- Queue filling: Server 2.0 re-queues everyone rather than starting with a missing player ([Server 2.0](https://store.steampowered.com/news/app/469600/view/2597949245048715413)); bots appear only as takeovers or in vs-AI/PvE. I found no evidence of bots silently filling ranked queues.

### Inferences
- For a 1v1 browser game: build one heuristic bot with knobs (build accuracy, send timing, positioning quality, bonus income at top tiers) and reuse it for (a) a difficulty ladder named after rank tiers, (b) takeover for disconnects, and (c) tutorial opponents. Give low tiers deliberate human-like mistakes rather than handicaps like "forgets to build".
- Showing difficulty in the bot's name and offering trophies for beating the top tier are cheap motivational features.

### Gaps
- No technical description of the bot architecture (decision trees, utility AI, search). Bonus-income values for 2023+ tiers are not published.

## Matchmaking and ranking

### Takeaway
Ranked is a 2v2 Elo ladder with visible ratings, 200-point tier bands from Bronze 1000 to Legend 2800, yearly seasons with soft resets, 10 placement games at 2× rating, and rating decay above 2600. Classic is a looser 4v4 mode with hidden rating, an auto-balancer and mode voting. 1v1 is not a permanent queue; it runs as a monthly weekend "Featured Event" with skill-based matching and an Event Points leaderboard. Parties of up to 8 are supported, and the duo rating formula penalises large rating gaps.

### Cited Findings
- Rank thresholds (2025 and 2026 seasons): Bronze 1000, Silver 1200, Gold 1400, Platinum 1600, Diamond 1800, Expert 2000, Master 2200, Senior Master 2400, Grandmaster 2600, Legend 2800 — [Season 2026 Ends Soon!, Nov 2026](https://store.steampowered.com/news/app/469600/view/1850460852998164). Top-ladder titles: GOAT (Top 1), Raidboss (2-10), Champion (11-25), Pro (26-50), Elite (51-100) — [Season 2023 Ends Soon!](https://store.steampowered.com/news/app/469600/view/5382426458996003499)
- Elo; average ~1200; Elo won always visible, Elo losses hidden unless you change a setting — [third-party guide (gameplay.tips, formerly re-actor.net)](https://re-actor.net/legion-td-2-rating-ranks-and-matchmaking-explained); lower confidence.
- New players start at 800 Elo instead of 1000 but gain more for wins; a new-player queue makes new players "much more likely to match with each other" — [7.04](https://store.steampowered.com/news/app/469600/view/4048146376716159424)
- Placement: the first 10 ranked games of a season give 2× rating changes — [v5.00](https://store.steampowered.com/news/app/469600/view/3370312875253739099)
- Seasons: now yearly (Season 2026, Season 2027 starting Jan 11, 2027). Ranked is disabled during the changeover, and ratings are soft-reset — [Season 2026 Ends Soon!](https://store.steampowered.com/news/app/469600/view/1850460852998164)
- Rating decay: players rated 2600+ who have not played ranked in 2+ weeks lose 10 points per day — [Season 2023 Ends Soon!](https://store.steampowered.com/news/app/469600/view/5382426458996003499)
- Duo rating formula penalises large rating gaps; "At 2800+ rating, it will now be impossible to smurf boost" — [v11.07](https://store.steampowered.com/news/app/469600/view/5963414363405731494)
- Matchmaker: Azure PlayFab, cross-lobby; no "find any game ASAP" button for 1500+; "smarter about accelerating and adjusting for the number of players online"; Classic pairs similar-skill players in lane match-ups — [Server 2.0](https://store.steampowered.com/news/app/469600/view/2597949245048715413). For players rated 2100+: "longer queue times but higher-quality matches" — [5.05, Apr 2020](https://store.steampowered.com/news/app/469600/view/2978509755350756526). Estimated queue time is displayed (improved in several patches).
- Classic 4v4: auto-balancer shuffles teams, 4-stacks are kept together — [7.02](https://store.steampowered.com/news/app/469600/view/4483864038805772190); hidden-rating SBMM "very loose" for queue speed — [8.04](https://store.steampowered.com/news/app/469600/view/4698935641770719905); mode voting with auto-vote option — [v11.02](https://store.steampowered.com/news/app/469600/view/5688680204374479276)
- Parties up to 8 — [7.05](https://store.steampowered.com/news/app/469600/view/4570566564995968448). Matchmaking Scouter (paid unlock) warns if up to 10 specified players are in queue or lobby — [v11.08](https://store.steampowered.com/news/app/469600/view/6250522009515836148)
- 1v1 Featured Event: "Skill-based matchmaking… Visible ratings… Event Points (EP) leaderboard: Gain EP by winning games. Harder opponents earn you more EP. Additionally, +3 EP each game". Later: no EP loss on defeat, starting EP 100→0, and 1v1 MMR no longer resets if the previous event was recent — [Welcome 220,000 new players, Jul 2025](https://store.steampowered.com/news/app/469600/view/1806064758758246). Monthly 1v1 weekend events continue through Dec 2026 (Dec 11-13) — [v26.12](https://store.steampowered.com/news/app/469600/view/1851095567576305)
- API queue types: Normal, Classic, Arcade, Coop, Custom, Pve — [OpenAPI spec](https://swagger.legiontd2.com/openapi.yaml)
- Player base context: 220,000 new players joined in a few days during the Epic Games Store free-to-keep week (Jul 2025) — [Jul 2025](https://store.steampowered.com/news/app/469600/view/1806064758758246)

### Inferences
- LTD2 has never had enough population to keep a permanent 1v1 queue next to 2v2 and 4v4. It concentrates 1v1 into scheduled weekend events. A small 1v1-only browser game faces the same liquidity problem, so options include scheduled ranked windows, bot backfill for casual queues, a widening Elo search window over time, and an estimated queue time display.
- Copy: 200-point named tiers, a lower start rating with boosted gains for new accounts, placement multipliers, top-end decay, and yearly soft resets.

### Gaps
- No published K-factor or exact Elo formula. The current ranked queue is 2v2 (Steam store: "Matchmade 2v2 and 4v4"), but no exact party restrictions for ranked were found. No actual queue-time statistics.

## Developer writing on engineering and design philosophy

### Takeaway
AutoAttack's public writing is mostly patch notes with short rationales, plus occasional dev blogs, the main one being "Design Philosophy: Game Balance" (Jules, 2024). The core principles: trust data, read roll data rather than built-unit data, balance Ranked for top ladder, balance for the present, and accept that high-variance fun beats neutral balance. Engineering writing is limited to Server 2.0. No GDC talk was found.

### Cited Findings
- Balance philosophy (Jules, Jul 25, 2024) — [Design Philosophy: Game Balance](https://store.steampowered.com/news/app/469600/view/5963413094347386115):
  - "Trust the data… from hundreds of thousands of games and tens of thousands of players"
  - Drachbot "closely matches our internal data"
  - "Listen to the community" when data lacks
  - "Balance for Ranked… In Classic, we only balance outliers"
  - "We default to balancing for top ladder"
  - "Balance for the present"
  - "More balanced doesn't always mean more fun"
  - They use roll data (pick/win when a unit appears in a roll) because built-unit win rate is confounded (e.g., Doomsday Machine, which players only afford when already winning)
  - "As you climb the ladder… pick rate [becomes] the more predictive variable"
- Patch notes include a "Balance Watchlist" section and one-line rationales on each change (e.g., "Low pick rate and win rate") — [v26.12](https://store.steampowered.com/news/app/469600/view/1851095567576305)
- Design intent from press: the game focuses on "strategy, theorycraft, and math, with less micro and more macro" (PC Gamer interview summary via search snippet; full article could not be fetched) — [PC Gamer](https://pcgamer.com/legion-td-2s-creators-on-the-return-of-a-classic-warcraft-custom-game)
- Community channels: Discord is the "main channel of communication", plus /r/LegionTD2; Jules ran a "Gameplay & Balance AMA" in 2025 — [v12.05](https://store.steampowered.com/news/app/469600/view/1802354289544605)
- Server engineering: see Server 2.0 above.
- New-player retention rationale: "Getting destroyed in your first few games of any competitive game is highly correlated with quitting" (Lisk, explaining matchmaking changes) — [5.05](https://store.steampowered.com/news/app/469600/view/2978509755350756526)

### Inferences
- Build telemetry and per-roll logging into the engine early; LTD2's balance process depends on it, and the community stats site works as an external balance dashboard.

### Gaps
- No GDC talks, no engineering blog on Unity architecture or netcode, and no access to the Reddit AMA text (not fetched).

## Third-party tools and the public API

### Takeaway
The official public API (apiv2.legiontd2.com, AWS API Gateway + Lambda, key via developer.legiontd2.com) exposes player profiles, match history and full per-wave match telemetry, plus static game data (units, waves, spells, abilities, research). Drachbot is the dominant community stats site and is endorsed and linked from the in-game profile. In 2025 GRID ("GRID Play") was added as a data partner. In Dec 2026 a scouting overlay that previously existed only as a third-party app was built into the game.

### Cited Findings
- API basics — [OpenAPI spec](https://swagger.legiontd2.com/openapi.yaml), [Swagger UI](https://swagger.legiontd2.com/):
  - "x-api-key" header with a key from developer.legiontd2.com
  - limits: 5 req/s, 100 burst, 1,000 requests/day
  - matches older than one year are not served; 2018-2021 history is offered as a ~22 GB MongoDB BSON archive on cdn.legiontd2.com
  - icons on cdn.legiontd2.com
  - hosted on AWS API Gateway → Lambda (us-east-2)
- Endpoints:
  - /players/byId, /players/byName, /players/bestFriends, /players/matchHistory, /players/stats (sortable leaderboard)
  - /units/byId, /units/byName, /units/byVersion (versioned unit stats)
  - /games (filters: version, queueType, date, sort), /games/byId
  - /info/legions, /info/waves, /info/spells, /info/abilities, /info/research, /info/descriptions
- Match fields: version, date, queueType, endingWave, gameElo, playerCount, humanCount, left/rightKingPercentHp per wave, gameLength, spellChoices, kingSpell.
- Per-player fields: legion, workers, value, gameResult, overallElo, classicElo, legionSpecificElo, fighters, mercenaries, stayedUntilEnd, leftAtSeconds, chosenSpell(+Location), partySize, partyMembers, firstWaveFighters, rolls, eco, mvpScore, leakValue, leaksCaughtValue, and per-wave arrays:
  - netWorthPerWave, workersPerWave, incomePerWave
  - mercenariesSentPerWave, mercenariesReceivedPerWave
  - leaksPerWave, buildPerWave (format "unit_id:x|y")
  - kingUpgradesPerWave, opponentKingUpgradesPerWave

  A valuePerWave property (including stacks) was added later — (SteamDB patch-note snippet surfaced in web search; exact patch not verified).
- Unit stats include goldCost, mythiumCost, incomeBonus, armorType, attackType, attackMode, hp, mp, attackSpeed, range, moveType, upgradesFrom/To, totalValue, infoTier, and derived comparisons (avgHp, avgDmg, etc.). Waves include levelNum, amount, prepareTime, totalReward — [OpenAPI spec](https://swagger.legiontd2.com/openapi.yaml)
- Drachbot (by Drachir, then rank #1 player): mastermind, opening, legion spell and unit win/pick rates — [Drachbot announcement, Jul 2024](https://store.steampowered.com/news/app/469600/view/5842939267326747909). The in-game profile links to Drachbot (search snippet citing SteamDB patch notes). It also hosts the 1v1 EP leaderboard — [Jul 2025](https://store.steampowered.com/news/app/469600/view/1806064758758246)
- Current Drachbot site (drach.bot), patch v26.12: MM/Megamind/Opener/Send/Match-Up/Spell/Roll/Unit/Wave/Game stats with win-rate uncertainty margins; live games; event leaderboard; pro leaks; rank and wave distributions; a "Roll Draft Sim"; profiles; a Drachbot Overlay (GitHub-hosted) for streamers; a Twitch/Discord bot. Data is Ranked 2v2, about 21.3K games analysed for v26.12 — [drach.bot](https://drach.bot/)
- GRID partnership (Aug 2025): "GRID Play" provides in-game data for the full player base for leaderboards, post-match breakdowns and community dashboards, plus a developer portal with analytics — [GRID](https://grid.gg/grid-ninja-kiwi-legion-td2-partnership/)
- Overwolf lists LTD2 with overlay support only, without game-events support — [Overwolf dev forum](https://discuss.developers.overwolf.com/t/cant-find-api-for-available-game/476)
- Built-in Scouting Overlay replaced a third-party app for fairness — [v26.12](https://store.steampowered.com/news/app/469600/view/1851095567576305)
- ltd2.pro: the site loads, but the fetched page showed only its title, and no search results describe it. Its purpose and owner are unverified.

### Inferences
- The API schema doubles as a template for the match record a deterministic browser game should persist: per-wave arrays of net worth, workers, income, sends, leaks and builds (with positions), plus king HP per wave. With a deterministic sim, adding the seed and input log makes this a full replay.
- Publishing an official API with strict rate limits let the community build the stats and overlay ecosystem at no cost to the team. When an overlay gives a competitive edge, the devs eventually build it into the client for fairness.

### Gaps
- What ltd2.pro offers; the third-party scouting app the devs replaced (name not stated); GRID Play API specifics; whether the in-game Drachbot link is still present in 2026 (not verified first-hand).
