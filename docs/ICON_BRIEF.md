# Icon brief: Eberron, The Fractured Age

Paste this whole document into ChatGPT, then ask it to start with Wave 1.

## The game

Eberron: The Fractured Age is a 3D fantasy lane-battle strategy game played in the browser. Each player builds structures in their base. Every 15 seconds those structures send troops down two lanes, while the player controls one champion hero. The goal is to break the enemy's gates and destroy their Nexus. The interface looks like a classic early-2000s fantasy RTS: dark carved-wood and bronze panels, gold trim, a grid of square command buttons in the bottom-right corner, and a hero portrait in the top-left.

You are painting the **square icons** that go on those buttons, in the doctrine and talent picker popups, and on the scoreboard.

## Style rules (apply to every icon)

- **Hand-painted fantasy RTS button art.** Painterly, rich colour, strong value contrast, soft rim light. Not photoreal, not flat vector, not pixel art, not anime.
- **Full-bleed square.** Paint to all four edges. **No border, frame, bevel, rounded corners, text, numbers, letters or watermark.** The game adds its own gold frame and hotkey label.
- **One clear subject, centred, filling about 70–80% of the square.** It has to read at **32×32 px** and even at **16×16 px**. Use a bold silhouette and few small details.
- **Lighting:** key light from the upper left, a darker vignette toward the corners, and a background with less detail and less saturation than the subject.
- **Consistency:** keep the same rendering style, brush texture, saturation and lighting angle across the whole set. They must look like one family.
- **Output:** a 1024×1024 square PNG, one icon per image. A 2×2 sheet of four icons is fine if it is a clean, evenly spaced grid with no gaps or labels; it will be sliced.
- **File name:** the `id` given in the tables below, e.g. `griffon_dive.png`.

### Faction palettes

| Faction | Look | Colours | Background tint |
|---|---|---|---|
| **Karrnath, the Iron Legion** | Magitech undead: charcoal steel armour, crimson banners, glowing cobalt-blue arcane circuitry, bone, rivets, skulls bound in metal | charcoal, gunmetal, crimson, cobalt glow | cold blue-grey |
| **Talenta, Clans of Gatherhold** | Halfling plains tribes riding dinosaurs: feathers, bone, hide, painted wood, spears, storm spirits | ochre, terracotta, bone white, feather teal accents | warm amber-brown |
| **Neutral** (map objects, gold, UI) | Ancient ruins, dragonshard crystals, gold | stone grey, gold, violet-blue shard glow | dark neutral |

**Tip for staying consistent:** make the first icon, and once it looks right, say "use exactly this style for every following icon". You can also upload a reference picture. Low-resolution renders of the in-game 3D models are in the game's repository, `assets/icons/<name>.png` (for example `undying_legionary.png` and `tyrant_beast.png`). Attach the matching one when painting a unit, building or champion so the icon looks like the model.

## Wave 1: abilities, talents and doctrines (36 icons, highest priority)

These currently use generic placeholder silhouettes or reuse a unit picture, so they gain the most.

### Champion abilities and passives (10)

| id | Name | Champion | Paint |
|---|---|---|---|
| `arcbolt_turret` | Arcbolt Turret (Q) | Aaren, artificer | A compact brass-and-steel tripod turret firing a crackling blue arc bolt |
| `shield_projector` | Shield Projector (W) | Aaren | A small gadget on legs projecting a translucent blue hexagonal dome |
| `repair_drone` | Repair Drone (E) | Aaren | A tiny hovering clockwork drone with a glowing green mending beam |
| `tapestry_array` | Tapestry Array (R, ultimate) | Aaren | Several gadgets linked by glowing threads of light into a woven net pattern |
| `workshop` | Workshop (passive) | Aaren | Crossed wrench and arcane screwdriver over a gear, with sparks |
| `lores_refrain` | Lore's Refrain (Q) | Ruehnar, bard | A cone of glowing violet musical notes and arcane runes blasting outward from a lute |
| `inspiring_ballad` | Inspiring Ballad (W) | Ruehnar | A warm golden note with a soft healing glow and rising light motes |
| `griffon_dive` | Griffon Dive (E) | Ruehnar | A griffon in a steep talons-first dive, with motion streaks and an impact burst below |
| `spear_of_resolve` | Spear of Resolve (R, ultimate) | Ruehnar | An ornate spear thrust forward, wreathed in golden resolve, with a griffon wing behind it |
| `griffon_companion` | Griffon Companion (passive) | Ruehnar | A griffon's head in profile, fierce, with feathers in Talenta teal and ochre |

### Talents (8): each is an upgraded version of an ability above

Keep the base ability's subject and composition, and add a clear twist so the two are related but distinguishable.

| id | Talent | Twist on the base icon |
|---|---|---|
| `talent_twin_turrets` | Twin Turrets | Two Arcbolt turrets side by side |
| `talent_pulse_emitter` | Pulse Emitter | The shield dome with repeating concentric pulse rings |
| `talent_storm_lattice` | Storm Lattice | The Tapestry net crackling with blue lightning |
| `talent_drone_swarm` | Drone Swarm | Three repair drones in formation |
| `talent_echoing_verse` | Echoing Verse | The note cone repeated twice, with the second as a fainter echo |
| `talent_rallying_ballad` | Rallying Ballad | Golden notes radiating in a ring and healing many |
| `talent_unbroken_resolve` | Unbroken Resolve | The spear with a red life-drain glow flowing back up the shaft |
| `talent_talon_strike` | Talon Strike | Griffon talons striking, with stars or a stun ring at the impact point |

### Doctrines (18): army-wide upgrades picked every 3 minutes

Each doctrine gives one troop type a new trick. Show the troop **doing the trick**, not just standing there.

**Karrnath:**

| id | Doctrine | Paint |
|---|---|---|
| `k_undying` | Undying Oath | An undead legionary's armoured hand bursting up from cracked earth, with cobalt soul-fire |
| `k_capacitors` | Arc Capacitors | A floating drone discharging a chain of lightning that forks to three points |
| `k_tithe` | Soul Tithe | A ghostly soul wisp turning into a gold coin above an ash-filled crucible |
| `k_bulwark` | Bulwark Protocol | A heavy knight's tower shield projecting a wide blue barrier over smaller figures |
| `k_repairs` | Field Repairs | A mechanical arm welding armour plate with green repair sparks and a shield glint |
| `k_breach` | Breaching Drill | An iron drill-spear smashing through a stone gate wall in an explosion of rubble |
| `k_concussive` | Concussive Shells | A dark obsidian shell exploding in a wide shockwave ring with blue frost-like slow trails |
| `k_stomp` | Seismic Stomp | A giant construct's iron foot slamming the ground, with cracks radiating and dust ring |
| `k_overclock` | Overclock Protocol | A glowing arcane core spinning, gears blurred with speed, with crimson heat-vent glow |

**Talenta:**

| id | Doctrine | Paint |
|---|---|---|
| `t_pounce` | Pounce | A raptor mid-leap, claws forward, eyes fierce |
| `t_spearwall` | Spear Wall | A row of bone-tipped spears braced forward, with a piercing impact on armour |
| `t_caravans` | Trade Caravans | A laden pack-dinosaur and wagon with a pile of gold coins |
| `t_stampede` | Stampede | A horned dinosaur charging head-on through a dust cloud, with a stun impact burst |
| `t_wards` | Spirit Wards | A tribal totem casting a translucent spirit shield shaped like a feathered ward |
| `t_hunt` | Wild Hunt | Three sets of glowing predator eyes in tall grass, about to strike |
| `t_thunder` | Thunderhead | A rider on a storm beast beneath a black thundercloud, with lightning branching wide |
| `t_apex` | Apex Predator | A huge tyrant dinosaur skull roaring, with red life-steal wisps |
| `t_worm` | Call of the Deep | A colossal sandworm maw erupting from desert sand, rows of teeth |

## Wave 2: units and champion portraits (18 icons)

Use **head-and-shoulders portraits** for people and creatures, and the whole body for small machines. Attach the matching `assets/icons/<id>.png` render as a reference.

| id | Name | Faction | Notes |
|---|---|---|---|
| `aaren` | Aaren (champion portrait) | Karrnath | Artificer: goggles, tool harness, brass gadgets, confident. This is also used at 64 px as the hero portrait. |
| `ruehnar` | Ruehnar (champion portrait) | Talenta | Lore bard: spear and lute, feathered cloak, with a griffon behind the shoulder |
| `undying_legionary` | Undying Legionary | Karrnath | Skeletal soldier in charcoal plate with cobalt eye-glow and a crimson tabard |
| `arcbolt_drone` | Arcbolt Drone | Karrnath | A floating metal sphere drone with a cobalt lens and crackling arcs |
| `augmented_death_knight` | Augmented Death Knight | Karrnath | A towering undead knight with mechanical augments and a great shield |
| `harmony_technician` | Harmony Technician | Karrnath | A hooded undead engineer with a glowing repair tool *(no 3D model yet; the icon will be the first art for this unit)* |
| `obsidian_artillery` | Obsidian Artillery | Karrnath | A black-glass cannon on iron wheels with a cobalt-glowing barrel |
| `rhodar_colossus` | Rhodar-pattern Colossus | Karrnath | A massive iron-and-bone war construct with glowing chest core |
| `clanspear` | Clanspear | Talenta | A halfling warrior with a bone spear, face paint and a feather headdress |
| `raptor_scout` | Raptor Scout | Talenta | A halfling rider on a sleek raptor |
| `horncrest_charger` | Horncrest Charger | Talenta | A three-horned dinosaur with tribal paint, head lowered to charge |
| `tribal_mender` | Tribal Mender | Talenta | A halfling shaman with a glowing herb pouch and spirit lights |
| `storm_rider` | Storm Rider | Talenta | A rider on a winged storm beast trailing lightning *(no 3D model yet)* |
| `tyrant_beast` | Tyrant Beast | Talenta | A huge tyrannosaur-like beast, painted with war stripes, roaring |
| `griffon` | Griffon | Talenta | Ruehnar's griffon companion, full head |
| `sandworm` | Sandworm | Talenta | A giant sandworm rearing out of the ground |
| `arcbolt_turret_unit` | Arcbolt Turret (unit) | Karrnath | The deployed turret seen as a unit, slightly more detailed than the ability icon |
| `repair_drone_unit` | Repair Drone (unit) | Karrnath | The drone as a unit |

## Wave 3: buildings (16 icons)

Paint a **three-quarter view of the building on a small patch of ground**, like a miniature on a base.

| id | Building | Faction | Produces / role |
|---|---|---|---|
| `ossuary_forge` | Ossuary Forge | Karrnath | Undying Legionaries; a bone-and-iron forge with a cobalt furnace |
| `rail_workshop` | Rail Workshop | Karrnath | Arcbolt Drones; a workshop with rails and a crane |
| `obsidian_foundry` | Obsidian Foundry | Karrnath | Death Knights *(no 3D model yet)*; a black-glass foundry with molten crimson seams |
| `relay_lab` | Relay Lab | Karrnath | Technicians *(no 3D model yet)*; a tower with a relay antenna and cobalt crystal coils |
| `siege_laboratory` | Siege Laboratory | Karrnath | Artillery |
| `prototype_vault` | Prototype Vault | Karrnath | Colossus; a sealed iron vault door with glowing seams |
| `ashen_refinery` | Ashen Refinery | Karrnath | Income; smokestacks and ash crucibles |
| `nexus_core` | Nexus Core | Karrnath | Keystone; a floating arcane core in an iron cage |
| `hunter_camp` | Hunter Camp | Talenta | Clanspears; hide tents, a spear rack and a fire |
| `raptor_pen` | Raptor Pen | Talenta | Raptors; a wooden palisade pen |
| `beast_enclosure` | Beast Enclosure | Talenta | Horncrests; a large log enclosure |
| `spirit_lodge` | Spirit Lodge | Talenta | Menders; a painted lodge with spirit smoke |
| `thunder_roost` | Thunder Roost | Talenta | Storm Riders; a tall roost on a rock spire under clouds |
| `great_beast_reserve` | Great Beast Reserve | Talenta | Tyrant Beasts; giant bone gates |
| `trade_encampment` | Trade Encampment | Talenta | Income; market stalls and caravans |
| `worm_shrine` | Worm Shrine | Talenta | Keystone; a stone ring shrine over a sand pit |

## Wave 4: faction, map and armory (16 icons)

| id | Name | Paint |
|---|---|---|
| `crest_karrnath` | Karrnath crest | A crimson banner with a charcoal skull bound in cobalt-glowing iron |
| `crest_talenta` | Talenta crest | An ochre hide shield with a painted dinosaur skull and feathers |
| `soul_recycling` | Soul Recycling (Karrnath passive) | Blue soul wisps spiralling into a shield shape |
| `harmony_lattice` | Harmony Lattice (Karrnath passive) | Three soldier silhouettes connected by a glowing cobalt triangle |
| `pack_momentum` | Pack Momentum (Talenta passive) | Raptor and beast footprints with speed streaks |
| `overclock` | Overclock (Karrnath keystone ability) | An arcane core blazing with energy, with an attack-speed motion blur |
| `sandworm_emergence` | Sandworm Emergence (Talenta keystone ability) | A long line of erupting sand with the worm breaching |
| `gate_karrnath` | Karrnath gate | An iron portcullis gate in a dark stone wall |
| `gate_talenta` | Talenta gate | A log palisade gate with bone decorations |
| `tower_karrnath` | Karrnath tower | A dark iron watchtower with a cobalt beacon |
| `tower_talenta` | Talenta tower | A wooden lookout tower with hides and feathers |
| `manifest_anchor` | Manifest Anchor (capture point) | A glowing dragonshard crystal in an ancient stone ring |
| `blessing_fury` | Fury blessing | A clenched fist wreathed in red-orange fire |
| `blessing_warhorn` | War-horn blessing | A great curved horn blowing, with sound waves |
| `armory_weapons` | Armory: Weapons | Crossed swords over an anvil with sparks |
| `armory_armor` | Armory: Armor | A breastplate on an anvil with a protective glint |

## Optional Wave 5: small interface glyphs

The top bar uses tiny monochrome glyphs (gold, income, army size, tier, timer). The current ones work. Only do these if the rest are finished, as **simple single-colour emblems on a transparent background**, not paintings: `ui_gold` (coin stack), `ui_income` (coin with an up arrow), `ui_army` (helmet), `ui_tier` (three stacked chevrons), `ui_timer` (hourglass).

## Delivery

- Name every PNG exactly by its `id`.
- Put them in a folder or a zip and hand them back to Claude or Codex. They go into `assets/icons/painted/`, and the game will use a painted icon wherever one exists and fall back to the current placeholder otherwise. Partial sets are fine.
