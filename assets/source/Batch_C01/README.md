# Fractured Age — C01: models replacing the code placeholders

17 standalone GLBs in the A-batch style, built by `build.py` (pure Python + numpy, no Blender):

- **Karrnath buildings:** siege_laboratory, prototype_vault, ashen_refinery, nexus_core (keystone, animated core)
- **Talenta buildings:** thunder_roost, great_beast_reserve, trade_encampment, worm_shrine (keystone)
- **Map structures:** nexus_karrnath / nexus_talenta (animated crystal), gate_karrnath / gate_talenta, tower_karrnath (swivelling ballista) / tower_talenta, manifest_anchor (orbiting shards)
- **Units:** obsidian_artillery (idle/run/attack: rolling wheels, barrel recoil, skeletal loader), tribal_mender (idle/run/attack: staff-raise heal)

`kit.py` is a port of the A-batch primitives (frustum, box, limb, gem, jewel) and conventions: Z-up authoring with front = -Y, exported Y-up with +Z front, origin at ground centre, one `paint` material, vertex colours graded 0.69→1.0 by height per part, rigid skinning, clips sampled at 9 keys. Rebuild with `python3 build.py`; `manifest.json` lists triangles, clips and sizes.

Gates span X from -2.4 to 2.4 (the lane) and are scaled by width in the client. Preview any model with `npm run dev` → `/tools/model-preview.html`.
