---
name: eberron-icon-design
description: Design, review, or integrate original Eberron RTS icons for troops, production, structures, champions, abilities, talents, doctrines and HUD actions. Use for icon briefs, style studies, new sets, and small-size or state readability problems.
---

# Eberron icon design

## Start with the player's choice

Identify the action, what appears beside it and its closest confusing alternative. Read the relevant definitions in src/content and the current branch's src/client/hud.ts, icons.ts and style.css. Record the content ID, resolved art ID, surface, overlay and intended meaning. Separate paintings, tiny monochrome glyphs, cursors, map markers and portrait frames when counting scope. A file in assets/icons/painted alone does not prove the HUD uses it.

## Art direction

Use original characters and motifs with the readable proportions of classic early-2000s RTS art. Use broad painted planes, a strong directional light, deliberate darks and a single material highlight. Weathering should describe form. Keep the backdrop quiet. Avoid stone frames, mobile-style gloss, ornamental gold edging, gratuitous glows, floating particles and baked-in UI text. Preserve the game's character likenesses and faction lore. Use existing licensed art only within its terms. Never trace another game's icons.

- Karrnath uses engineered joints, angular iron, ivory and cold blue accents. Talenta uses asymmetric curves, sinew, ochre hide, feather crests and carved jade. Distinguish both by shape in grayscale.
- Use a face or distinctive body part for a unit, a strong architectural profile for a building, and a gesture or visible change for a spell. A talent should visibly alter the parent motif.
- At small sizes, start with light, midtone and shadow shapes. Reserve the top-left key and bottom-right price areas. Keep critical features away from the outside edge. Check CSS zoom and crop in the current branch.
- Tiny status glyphs need simple contours with visible gaps. Keep semantic text available in the HUD.

## Work in short visual trials

For a new direction, first compare four representative designs, unless a different scope was requested. Suggested test set follows.

| ID | Essential read | Distinction |
|---|---|---|
| undying_legionary | Bone jaw under a squared iron brow | Heavy horizontal mass |
| raptor_scout | Long narrow snout and swept crest | Forward diagonal, visible jaw gap |
| arcbolt_turret_unit | Wide planted base and paired conductors | Stationary object |
| arcbolt_turret | One bolt jumping between split copper prongs | Activation, bright diagonal break |

Review the trial before scaling up. Keep the requested deliverable in scope. Use two or three approved examples as visual references when available. Record light direction, edge hardness, subject scale, palette and negative space. Keep these consistent while changing the silhouette and narrative of each icon. Reject duplicate art, repeated recolors and unrelated filler. If using a sheet, inspect every cell individually for bleed, clipping and shifted subjects.

## Review before shipping

1. Start the project's Vite dev server with npm run dev. Open /tools/icon-review.html on its local port. It uses the project's CSS with sample keys, prices and timers. Select candidate images locally to compare before overwriting any files.
2. Check 56 px, 45 px and 35 px. Toggle Build and Ability. Compare unframed art, ready, locked and cooldown views. Check the smallest actual inline size separately in game.
3. Hide names and try to identify the alternatives by silhouette. Switch to grayscale. If a distinction disappears, change the pose, angle or light mass. Avoid relying on color alone. Ask for player recognition feedback when feasible. Never claim a human test from an automated check.
4. Inspect a real command card and selection panel for both factions. Verify the correct artwork appears for each ID including aliases, generated talent keys and structure fallbacks. Keep dynamic prices, keycaps, state frames and timers separate. Verify tooltips still explain the action.
5. When integrating, preserve the project's WebP paths unless migrating deliberately. Check for duplicate or missing files, run npm test and npm run build, and report exactly what was visually inspected. A passing build says nothing about which icons players can distinguish.

See [research notes](references.md) for public sources and scope.
