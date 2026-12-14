"""Batch C03: the 17 C01 models rebuilt in Blender with the C02 method.

  <venv with bpy 5.0.1>/bin/python build.py [name ...]   ->  assets/models/<name>.glb, <name>.blend, manifest.json
Same contract as A02-A04 and C01: Z up, front -Y, origin at ground centre, one 'paint' material, same footprints and
clip names, so the client needs no changes.
"""
import json
import math as m
import os
import sys

import bpy
import c03lib as L
from c03lib import masonry, shingles, planks, bands, mix, shade, h3

HERE = os.path.dirname(os.path.abspath(__file__))
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
exec(open(os.path.join(HERE, 'shared.py')).read())

exec(open(os.path.join(HERE, 'models_karrnath.py')).read())
exec(open(os.path.join(HERE, 'models_talenta.py')).read()) if os.path.exists(os.path.join(HERE, 'models_talenta.py')) else None
exec(open(os.path.join(HERE, 'models_map.py')).read()) if os.path.exists(os.path.join(HERE, 'models_map.py')) else None
exec(open(os.path.join(HERE, 'models_units.py')).read()) if os.path.exists(os.path.join(HERE, 'models_units.py')) else None

for fn in BUILDERS:
    if not ONLY or fn.__name__ in ONLY:
        fn()

mf = os.path.join(HERE, 'manifest.json')
old = json.load(open(mf)) if os.path.exists(mf) else {}
old.update(manifest)
json.dump(old, open(mf, 'w'), indent=2)
