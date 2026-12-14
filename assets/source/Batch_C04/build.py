"""Batch C04: ChatGPT's A02-A04 models rebuilt with the C03 Blender method, animated with B01.

  <venv with bpy 5.x>/bin/python build.py [name ...]  ->  assets/models/<name>.glb, <name>.blend, manifest.json,
                                                          assets/animation/clips.json
Same names, footprints and bone names as A02-A04 (pivot -> end, same roll rule). Every model listed in the B01 contract
(../anim/spec.json) gets B01's clips, keyed by ../anim/animate.py's bake(); the old placeholder clips are ignored.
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


# ---- B01 animation (assets/source/anim): bake the clip contract onto the C04 rigs -------------------------------
ANIM = os.path.join(HERE, '..', 'anim')
sys.path.insert(0, ANIM)
import argparse  # noqa: E402
import animate  # noqa: E402
from clips_karrnath import parts as B01_PARTS  # noqa: E402

CLIPS = os.path.join(HERE, '..', '..', 'animation', 'clips.json')
animate.args = argparse.Namespace(asset=None)
animate.data = json.load(open(CLIPS)) if os.path.exists(CLIPS) else dict(
    meta=dict(fps=30, worldScaleAssumed=1, generator='assets/source/Batch_C04/build.py + assets/source/anim/animate.py', version='B01'),
    assets={})
_static_finish = finish


def finish(clips=()):
    name = M.name
    if name not in animate.spec:
        return _static_finish(clips)
    if name in B01_PARTS:  # structures: B01 base / detail / lever bones on the moving parts
        animate.structure(name, M.parts, lambda spec: [M.bone(n, h, t, p) for n, (h, t, p) in spec.items()])
        moving = {}
        for ob, bone in M.parts:
            moving[bone] = moving.get(bone, 0) + 1
        print(f"{name:28s} parts per bone: {moving}")
    _static_finish(())
    animate.bake(name, bpy.data.objects['rig'])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'))
    path = os.path.join(HERE, '..', '..', 'models', name + '.glb')
    manifest[name].update(animations=list(animate.spec[name]), bytes=os.path.getsize(path))
    print(f"{'':28s} B01: {len(animate.spec[name])} clips, {manifest[name]['bytes'] // 1024} KB")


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
os.makedirs(os.path.dirname(CLIPS), exist_ok=True)
animate.data['meta']['generator'] = 'assets/source/Batch_C04/build.py + assets/source/anim/animate.py'
open(CLIPS, 'w').write(json.dumps(animate.data, indent=2, sort_keys=True) + '\n')
