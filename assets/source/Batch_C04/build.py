"""Batch C04: ChatGPT's A02-A04 models rebuilt with the C03 Blender method.

  <venv with bpy 5.0.1>/bin/python build.py [name ...]  ->  assets/models/<name>.glb, <name>.blend, manifest.json
Same names, footprints, bone names and clips as A02-A04. Animated A-batch models keep ChatGPT's bones (pivot -> end,
same roll rule), so his clip functions are used unchanged.
"""
import json
import math as m
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
C03 = os.path.join(HERE, '..', 'Batch_C03')
sys.path.insert(0, C03)
import bpy  # noqa: E402
import c03lib as L  # noqa: E402
from c03lib import masonry, shingles, planks, bands, mix, shade, h3  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

L.blib.__file__ = os.path.join(HERE, 'blib.py')  # .blend files land here
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
exec(open(os.path.join(C03, 'shared.py')).read())


def AROLL(h, t):
    """A02-A04 roll rule."""
    return Vector((0, 1, 0)) if abs((t - h).normalized().y) < .95 else Vector((0, 0, 1))


def astart(name):
    start(name)
    M.bone_roll = AROLL


for f in sorted(os.listdir(HERE)):
    if f.startswith('models_') and f.endswith('.py'):
        exec(open(os.path.join(HERE, f)).read())

for fn in BUILDERS:
    if not ONLY or fn.__name__ in ONLY:
        fn()

mf = os.path.join(HERE, 'manifest.json')
old = json.load(open(mf)) if os.path.exists(mf) else {}
old.update(manifest)
json.dump(old, open(mf, 'w'), indent=2)
