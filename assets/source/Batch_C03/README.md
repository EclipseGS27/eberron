# Fractured Age — C03: the C01 models rebuilt in Blender

All 17 C01 models remade with the C02 Blender method (bpy 5.0, headless). Same names, footprints, bone names and clip names, so the client needs no changes. **These supersede C01's outputs:** running `Batch_C01/build.py` again would overwrite them with the older versions.

## What changed from C01
- **Surfaces are painted per face, not per part.** Meshes are sliced into courses and blocks, then painted. That gives masonry with tonal stones, slate shingles, plank grain, hide panels, banded clay and striped awnings. Each face also gets a slight tone jitter for a hand-painted feel.
- **Edges and ground.** Heavy stone and armour edges are chamfered, so they catch the light. Buildings sit on sculpted ground with rocks and grass tufts: ash-grey earth with scorch marks for Karrnath, grass and trampled dirt for Talenta.
- **Organic forms are grown, not stacked.** Beast skulls, the undead skulls and the halfling body are skin chains with sculpted eye sockets. The sandworm is a swept Catmull-Rom tube with banded segments and a pale belly.
- **Smooth-weighted rig on the Tribal Mender.** Its body bends at hips, shoulders and knees. Armour, mask and staff stay rigid.
- **More story in each scene:**
  - Thunder Roost: a storm-raptor nesting on its eggs.
  - Great Beast Reserve: a tail curling out of the beast house, plus claw gouges and tracks.
  - Ashen Refinery: an undead stoker, poured ingots and spilled coin.
  - Prototype Vault: a chained vault door, warning stripes, and spare construct parts.
  - Trade Encampment: hanging gourds and a spit roast over the fire.
  - Both Nexuses: braziers, glowing windows and a campfire.
  - Karrnath banners now carry a skull emblem.
- **Clips:** the spins on `nexus_*`, `nexus_core` and `manifest_anchor`, and the tower swivel, now turn about world Z (`ry` on Blender's vertical bones).

## Build
```bash
<venv with bpy==5.0.1>/bin/python build.py            # everything
<venv>/bin/python build.py siege_laboratory worm_shrine  # some
```
- `build.py`: shared pieces and palettes.
- `models_karrnath.py`, `models_talenta.py`, `models_map.py`, `models_units.py`: one function per model.
- `c03lib.py`: slicing, painters, the ground mound, rocks, the tube, skulls and flags, all on top of `../Batch_C02/blib.py`.
- `manifest.json`: triangles, sizes and clips. Each model also writes an editable `<name>.blend` here.

Budgets are about 2k–7k triangles per building (Nexus Karrnath about 10.6k) and about 3–4k per unit. That is 3–5 times C01, mostly from the sliced masonry.
