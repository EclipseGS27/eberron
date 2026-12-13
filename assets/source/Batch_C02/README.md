# Fractured Age — C02: Tyrant Beast and Rhodar Colossus

Two T3 monsters built in real Blender (bpy 5.0, headless), replacing the scaled-up raptor and Death Knight stand-ins.

| Model | Tris | Bones | Clips |
| --- | --- | --- | --- |
| `tyrant_beast.glb` — rust-hided tyrannosaur war-beast in a bone war-mask, clan howdah, halfling beast-caller | ~3.0k | 17 | idle, run, attack (bite), roar (ability) |
| `rhodar_colossus.glb` — hunched siege construct, soul-furnace in a bone ribcage, exhaust stacks, man-sized cleaver | ~3.9k | 13 | idle, run, attack (overhead chop), cleave (every third strike) |

The client plays `roar` when the Tyrant's roar fires and `cleave` on the Colossus's every-third cleaving strike.

## How they are built

- `blib.py`: toolkit. Organic bodies use a **skin chain**: joints with radii, a Skin modifier, then Subdivision, then sculpted with `push` and region deforms. Armor uses the A-batch primitives, with bevels on the heavy plates. Paint is per face, so it keeps the low-poly look, using the same palette and conventions as A02–A04: Z up, front −Y, one `paint` material driven by vertex colour, flat shading.
- **Rig:** joints are placed first and everything hangs off them. Flesh gets **smooth weights** (up to 3 influences, by distance to each bone's segment, with each limb restricted to its own side). Armor, horns, teeth, weapons and riders are **rigid** to one bone. That is the step up from the rigid-only A-batch rigs: the tyrant's body bends along its spine and tail.
- **Clips:** named actions on NLA tracks, exported with Blender's glTF exporter, sampled at 13 keys.
- **Method:** adapted from the `blender-image-to-3d` skill (github.com/majidmanzarpour/blender-game-skills, MIT). In order: silhouette first, then the joints, then forms, then detail. Each pass is checked from the game's camera and at gameplay size.

## Rebuilding

```bash
python3.11 -m venv .venv && .venv/bin/pip install bpy==5.0.1   # Blender as a Python module (Python 3.11)
.venv/bin/python tyrant_beast.py
.venv/bin/python rhodar_colossus.py
```

Each script writes `assets/models/<name>.glb` and an editable `<name>.blend` here. Preview on the dev server at `/tools/model-preview.html`.
