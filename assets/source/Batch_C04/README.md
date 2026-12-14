# Fractured Age — C04: the ChatGPT models (A02–A04) rebuilt in Blender

All 20 A-batch models remade with the C03 Blender method (bpy 5.0, headless). Names, bone names and clip names are unchanged, so the client needs no changes. **These supersede A02–A04's outputs:** running those older build scripts would overwrite them.

| Group | Models |
|---|---|
| Heroes | aaren, ruehnar |
| Soldiers | undying_legionary, augmented_death_knight, clanspear |
| Creatures | raptor_scout, horncrest_charger, griffon |
| Gadgets | arcbolt_turret, shield_projector, repair_drone, arcbolt_drone |
| Buildings | ossuary_forge, rail_workshop, bone_bastion, ledger_annex, hunter_camp, raptor_pen, beast_enclosure, spirit_lodge |

## What changed
- **Buildings** get the C03 treatment: sliced masonry and shingles, planks, hide panels, sculpted ground with rocks and tufts, Karrnath skull banners and Talenta emblems, plus scene detail (a sleeping raptor in the pen, for example). Footprints stay within about 5% of A, except bone_bastion, which is about 8% wider, so it shows about 7% smaller in game.
- **Soldiers** have skin-chain bodies smooth-weighted over the A rig. The legionary and death knight have skulls under the helm, a tabard or cape, a diamond-section sword and a kite shield. The Clanspear gets a painted face, a feather kilt, bone pauldrons and a painted shield.
- **Creatures** have swept-tube bodies, skin-chain heads and jaws, and smooth legs. The griffon has an eagle/lion coat and three layers of feathers. The charger has a ringed frill and harness.
- **Gadgets** are riveted, with coils and glowing pods. Drone hulls are skin chains.
- **Heroes** keep ChatGPT's hand-tuned chibi profiles and face shaping (they were already detailed). They are re-meshed with per-face tone and limb blend weights, and get extra kit:
  - Aaren: arc coils and a power cable from the generator to the gauntlet, a tool belt and a spanner.
  - Rue: a griffon feather in the hair, a lashed spear with pennant feathers, a talon bracer and a hide pouch.
- **Clips:** ChatGPT's clip functions are kept verbatim. `astart` sets A's bone roll so they apply unchanged. Keys are linear.
- **Heights** stay within about 4% of A for most units. The exceptions are the griffon (1.77→1.69), arcbolt_turret (.68→.73) and arcbolt_drone (.33→.30). The client scales units by height, so on screen they are the same height as before; only their bulk relative to that height has changed.

## Build
```bash
<venv with bpy==5.0.1>/bin/python build.py              # everything
<venv>/bin/python build.py griffon aaren                # some
```
- It uses `../Batch_C03/shared.py` (helpers and palettes) and `../Batch_C03/c03lib.py`.
- `models_buildings.py`, `models_soldiers.py`, `models_creatures.py`, `models_gadgets.py`, `models_heroes.py`: one function per model.
- `manifest.json`: triangles, sizes and clips. Each model also writes an editable `<name>.blend` here.

GLBs total about 8 MB, up from about 2.2 MB for A. Buildings grew most (bone_bastion 32 KB → 442 KB; ossuary_forge 56 KB → 841 KB).
