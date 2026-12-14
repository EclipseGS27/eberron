"""Generates docs/art/icon_redo_prompts.md from the review list below."""
import pathlib

STYLE = ("Hand-painted digital fantasy RTS ability icon, square 1:1, thick visible oil-paint brushstrokes, "
         "dramatic rim lighting, rich saturated color, ONE bold subject filling about 80% of the frame, "
         "tight crop, simple painterly background with no secondary scene, strong silhouette and value contrast "
         "that still reads at 64x64 pixels, no text, no letters, no border, no frame, no UI elements.")

FACTION = {
 "K": ("Karrnath Iron Legion palette: blackened charcoal steel, brass and gold trim, crimson cloth banners bearing "
       "a white trident sigil (never gears on banners), glowing cobalt-blue arcane energy, magitech undead. "
       "Cold deep-blue stormy background."),
 "T": ("Talenta clan palette: ochre, terracotta and bone, hide, leather and wood, teal and red feather accents, "
       "bone tusks, painted spiral and zigzag tribal patterns. Warm amber-gold dusty background. "
       "NO metal plate armor, NO gears, NO blue arcane lanterns or crystals, NO crimson banners, NO castles."),
 "N": ("Neutral palette: weathered stone, warm gold and soft white light; no faction banners or sigils. "
       "Muted slate background."),
}

# (filename, faction, section, why, subject)
ICONS = [
 # 1. Wrong faction
 ("beast_enclosure","T","1 Wrong faction","Painted as Karrnath (crimson banners, blue lanterns, gears).",
  "Three-quarter isometric view of a circular wooden palisade pen made of sharpened logs lashed with rope, giant curved tusks arching over the gate, ochre hide awnings with teal feather tassels, a horned triceratops-like beast inside, dusty ground."),
 ("thunder_roost","T","1 Wrong faction","Crimson Karrnath banners and blue lanterns.",
  "A tall wooden lookout roost built onto a jagged rock spire, lashed timber platforms, ochre and terracotta cloth canopy, feather totems, a great storm eagle perched on top with wings half spread, amber-lit storm clouds with one bright white-gold lightning bolt behind."),
 ("storm_rider","T","1 Wrong faction","Rider dressed as Karrnath; Karrnath castle in background.",
  "A halfling Talenta rider in hide and feathered leathers, face painted with red stripes, raising a bone-and-wood javelin crackling with white-gold lightning, riding a storm eagle in a steep bank, sky only behind, no buildings."),
 ("t_thunder","T","1 Wrong faction","Duplicate of storm_rider, also Karrnath-dressed.",
  "Close-up of a bone-tipped javelin held overhead by a feathered Talenta hand, a forked white-gold lightning bolt striking down onto it and splitting into three branches, storm-eagle feathers swirling around. Ability icon, not a character portrait."),
 ("t_spearwall","T","1 Wrong faction","Karrnath legionaries + gear banners under a t_ name. Confirm faction; prompt assumes Talenta.",
  "A tight row of Talenta clan warriors bracing long bone-tipped spears forward in a wall, seen from a low side angle, hide shields with spiral patterns, feather crests, the spear points dominating the foreground, dust kicking up."),
 ("worm_shrine","T","1 Wrong faction","Red drapes and blue flames read Karrnath.",
  "Three-quarter isometric ring of sandstone monoliths carved with spiral worm glyphs around a deep sand pit, terracotta cloth wraps on the stones, amber firebowls, faint sand swirling up out of the pit."),
 # 2. Duplicates
 ("sandworm","T","2 Duplicate","Same as sandworm_emergence and t_worm.",
  "Full side-on body of a colossal segmented sandworm arching out of a dune and back in, like a sea serpent, ridged terracotta hide, the whole curve visible, mouth closed or only slightly open."),
 ("sandworm_emergence","T","2 Duplicate","Same as sandworm and t_worm.",
  "A straight line of ground eruption bursting toward the viewer: sand and rocks blasting upward in a long trench, the worm's open ring of teeth just breaking the surface at the far end. The line of debris is the focus."),
 ("t_worm","T","2 Duplicate","Same as sandworm and sandworm_emergence.",
  "A carved sandstone ritual disc with a coiled spiral worm glyph glowing amber, sand pouring off its edges, two crossed feathers below. Emblem-like, not a creature."),
 ("griffon_companion","T","2 Duplicate","Same eagle head as griffon.",
  "Full-body griffon standing loyally in profile, eagle front and lion hindquarters, folded wings, ochre and teal feathered harness, one foreleg raised, a lute strap and spear tied to its saddle hinting at its bard partner."),
 ("arcbolt_turret","K","2 Duplicate","Ability icon identical to arcbolt_turret_unit.",
  "A compact brass-and-steel arcbolt turret dropping from above onto the ground, legs unfolding mid-deploy, a glowing cobalt placement ring on the ground beneath it, motion lines showing it landing."),
 ("repair_drone","K","2 Duplicate","Too close to repair_drone_unit.",
  "A small brass repair drone sweeping down along a curved dotted flight path toward a cracked steel plate, a green restorative beam with small plus-shaped sparks mending the crack. Show the action of sending it."),
 ("t_stampede","T","2 Duplicate","Same composition as horncrest_charger.",
  "Side-on view of a herd of three horned dinosaurs stampeding left to right in a line, overlapping silhouettes, a huge rolling dust cloud behind them, motion streaks."),
 ("talent_echoing_verse","N","2 Duplicate","Same as lores_refrain (lute + purple notes).",
  "A widening cone of golden musical sound waves with three concentric echo arcs expanding outward, music notes riding the arcs, a small lute at the narrow end. Gold and teal, NO purple."),
 ("talent_pulse_emitter","K","2 Duplicate","Same blue hex dome as shield_projector.",
  "A shield projector emitter with a DOUBLE-layered cobalt energy shell, the outer layer brighter and thicker, plus a bold glowing chevron pointing up to show an upgrade."),
 ("k_bulwark","K","2 Duplicate","Another blue hex dome.",
  "A wall of tall interlocking tower shields held by skull-helmed undead legionaries, crimson trident sigils on the shields, cobalt runes glowing along the shield seams. No dome."),
 # 3. Readability (Karrnath building cluster)
 ("ashen_refinery","K","3 Readability","Indistinct from other Karrnath buildings at small size.",
  "Tight crop of a squat refinery dominated by ONE huge glowing crucible pouring molten ash-orange slag, two tall smokestacks behind. The crucible is the silhouette."),
 ("obsidian_foundry","K","3 Readability","Indistinct from other Karrnath buildings.",
  "Tight crop of a foundry whose roof erupts in jagged black obsidian spikes glowing with red molten cracks. The spikes are the silhouette."),
 ("ossuary_forge","K","3 Readability","Indistinct from other Karrnath buildings.",
  "Tight crop of a forge built inside a giant ribcage, curved bone arches forming the roof, cobalt flame inside, skulls stacked at the base. The ribcage is the silhouette."),
 ("siege_laboratory","K","3 Readability","Indistinct from other Karrnath buildings.",
  "Tight crop of a workshop with ONE massive cannon barrel jutting diagonally out of its roof toward the upper right, cobalt runes along the barrel. The barrel is the silhouette."),
 ("rail_workshop","K","3 Readability","Indistinct from other Karrnath buildings.",
  "Tight low-angle crop of iron rails curving toward the viewer out of a workshop arch, a small armored rail cart on the tracks in front. The rails and cart are the silhouette."),
 ("prototype_vault","K","3 Readability","Indistinct from other Karrnath buildings.",
  "Front-facing huge round vault door with radial bolts and a glowing cobalt keystone in the center, filling most of the frame."),
 ("relay_lab","K","3 Readability","Indistinct from tower_karrnath and nexus_core.",
  "Tight crop of a tall tesla-coil spire with stacked brass rings, cobalt arcs leaping between the rings, small lab building at its base. NO crystal on top."),
 ("t_caravans","T","3 Readability","Busy scene, small subject.",
  "One heavily laden pack-lizard seen in three-quarter view, saddlebags overflowing with gold coins and trade goods, ochre blanket with tribal pattern. Single subject."),
 ("trade_encampment","T","3 Readability","Busy market scene, no silhouette.",
  "One large striped ochre and teal trade tent with a tusk frame, a chest of gold coins and stacked goods in front. Single structure, tight crop."),
 ("talent_rallying_ballad","N","3 Readability","Five characters plus notes; unreadable at small size.",
  "A single golden war-horn-shaped lute neck raised upward with a radiant ring of golden music notes and small plus signs circling it. No people."),
 ("great_beast_reserve","T","3 Readability","Reads like gate_talenta.",
  "Three-quarter view of an enormous open-roof stone and timber arena; the head and neck of a tyrannosaur-like beast rises above the wall, roaring. The beast is the focus, not the gate."),
 ("t_hunt","T","3 Readability","All-green, turns to mush at small size; green off-palette.",
  "Two bright amber predator eyes and a painted red stripe glaring out from tall dry golden savanna grass, the grass framing a dark gap around the eyes, high contrast."),
 # 4. Convention breaks
 ("talent_talon_strike","T","4 Convention","Cartoon stars read as stun.",
  "A griffon's talons raking diagonally across the frame leaving three bright white-gold slash trails, feathers and debris flying. No stars."),
 ("harmony_lattice","K","4 Convention","Living human soldiers and diagram style.",
  "Three skull-helmed undead legionaries standing shoulder to shoulder, glowing cobalt circuit lines running between their armor and linking them in a triangle, painted scene, not a diagram."),
 ("k_stomp","K","4 Convention","Warm brown background on a Karrnath icon.",
  "A colossal armored magitech foot slamming down, the shockwave cracking stone in a ring of cobalt light, cold blue dust and dark storm background."),
 ("k_breach","K","4 Convention","Warm brown background on a Karrnath icon.",
  "A cobalt-glowing steel drill ram punching through a stone gate wall, chunks flying, crimson trident cloth on the ram, cold blue-grey dust and dark background."),
 ("lores_refrain","N","4 Convention","Purple is reserved for neutral objectives and future Droaam plum.",
  "A finely carved lute with a cone of golden and teal arcane music notes streaming outward. Gold and teal, NO purple."),
 ("blessing_fury","N","4 Convention","No faction; orange fire off-palette. Assign a faction, then add that faction's palette line.",
  "A clenched gauntleted fist wreathed in surging energy, knuckles forward toward the viewer, sparks flying."),
]

out = ["# Icon redo prompts",
       "",
       "Generated by `assets/source/icon_tools/build_redo_prompts.py` from the art-lead review of `Eberron_Painted_Icons`.",
       "",
       "**How to use:** attach 2 reference icons from the kept set so the style matches:",
       "- Karrnath (K): `undying_legionary.png` and `k_undying.png`",
       "- Talenta (T): `raptor_scout.png` and `pack_momentum.png`",
       "- Neutral (N): `spear_of_resolve.png` and `workshop.png`",
       "",
       "Paste each prompt whole. Generate at 1024x1024, then shrink it to 64 px and check that it still reads.",
       "",
       "**Merge, don't redo:** `overclock` and `k_overclock` are the same Keystone. Keep `overclock` (its chevrons read as attack speed) and retire `k_overclock` unless the `k_` set defines a different effect.",
       "",
       "**Unchanged:** every other icon in the pack.",
       ""]
sec=None
for f,fac,s,why,subj in ICONS:
    if s!=sec:
        out += [f"## {s}", ""]; sec=s
    out += [f"### `{f}.png` ({fac})", f"_Why:_ {why}", "", "```", f"{STYLE} {FACTION[fac]} Subject: {subj}", "```", ""]
p = pathlib.Path(__file__).resolve().parents[3] / "docs/art/icon_redo_prompts.md"
p.write_text("\n".join(out))
print(p, len(ICONS))
