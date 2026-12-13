# Fractured Age — C06: Droaam, the Oracle's Dominion (troops)

The six Droaam troop models from GDD §7 F3, built with the C03/C04 Blender kit (bpy 5.0.1, headless). The palette is the GDD's: plum, moss, copper and stone, with the Daughters' eye as the faction emblem (`dro_emblem` in `build.py`).

| Tier | Unit | Model | Rig and clips |
|---|---|---|---|
| I | Goblin Raider | `goblin_raider` | C04 soldier rig · idle, run, attack (soldier clip) |
| I | Screech Harpy | `screech_harpy` | root/chest/head, arm-wings (wing, wingtip), bird legs, tail · idle (hover and flap), run (leaning flight), attack (lunge, talons rake, screech) |
| II | Ogre Bruiser | `ogre_bruiser` | soldier rig · idle, run (lumbering), attack (overhead club slam) |
| II | Hag Adept | `hag_adept` | soldier rig · idle, run, attack (staff jab), **cast** (free hand flung up; the client plays `cast` for abilities, so it fits the hex) |
| III | Colosseum Engine | `colosseum_engine` | root, throwing arm, four wheels · idle, run (wheels turn), attack (cock and release) |
| III | Chimera | `chimera` | lion body, lion/goat/dragon heads (head + jaw, goat, drake), folded bat wings, serpent tail · idle, run, attack (bite), **cleave** (rears up for the 1s wind-up, then slams; the client already plays `cleave` for heavy hits) |

Details:
- **Sculpting pass:** `build.py` has `grow`, `lift` and `reshape`. They deform every part bound to the given bones after it is built, so proportions can be tuned without rewriting coordinates. They gave the harpy a 1.6× head and a 15% shorter span, and raised the chimera's goat and dragon heads on longer necks.
- **Goblin Raider:** an oversized head with long, ringed ears, a big hooked copper blade and a painted-eye buckler.
- **Screech Harpy:** arm-wings with three layers of feathers, a feather skirt, and wild hair. The mouth is open in the screech.
- **Ogre Bruiser:** a pot belly, heavy forearms and fists, and a skull-trophy belt. The stone-studded club hangs from the fist and drags.
- **Hag Adept:** a hunched, hooded crone with a charm necklace and a caged hex orb on her staff.
- **Colosseum Engine:** an arena-built catapult with a copper prow, gate bars, gladiator shields and a goblin crewman.
- **Chimera:** heavy-shouldered legs on clawed paws; three heads at different heights. The dragon head has ember eyes, and the serpent tail ends in a head of its own.

Wing flap: a wing bone's local Z axis is world +Y under the A-batch roll rule, so a flap is `(0, 0, -side * angle)`. The left and right wings take opposite signs.

Sizes are 3.0–4.3k triangles and 370–560 KB per model, about the same as the C04 soldiers and creatures. The client scales units by role height, so absolute size doesn't matter. Use `modelScale` in `src/content/units.ts` for the big ones (the Ogre at about 1.3, the Chimera at about 1.8, like the Tyrant Beast).

Not built yet: the eight Droaam structures (Mercenary Den, Harpy Eyrie, Ogre Pit, Hex Circle, Arena Foundry, Monster Enclave, Graywall Market, Oracle's Mirror) and the faction's gate, tower and Nexus.

## Build
```bash
<venv with bpy==5.0.1>/bin/python build.py              # everything
<venv>/bin/python build.py chimera ogre_bruiser         # some
```
- It reuses `../Batch_C03/shared.py`, `../Batch_C03/c03lib.py` and C04's soldier rig and kit (`../Batch_C04/models_soldiers.py`, loaded without its models).
- `models_humanoids.py` holds the goblin, ogre and hag; `models_creatures.py` holds the harpy, engine and chimera. `manifest.json` lists triangles, sizes and clips.
- Preview: `assets/previews/Batch_C06_preview.jpg`, or `/tools/model-preview.html` on the dev server.
