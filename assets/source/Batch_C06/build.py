"""Batch C06: Droaam, the Oracle's Dominion (GDD F3), built with the C03/C04 Blender kit.

  <venv with bpy 5.0.1>/bin/python build.py [name ...]  ->  assets/models/<name>.glb, <name>.blend, manifest.json
Humanoids reuse the C04 soldier rig and clip (bones root/chest/head/arm/fore/leg/shin) so the client animates them
the same way; creatures get their own bones and clips (idle/run/attack, plus cast or cleave where the unit has one).
"""
import json
import math as m
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
C03 = os.path.join(HERE, '..', 'Batch_C03')
C04 = os.path.join(HERE, '..', 'Batch_C04')
sys.path.insert(0, C03)
import bpy  # noqa: E402
import c03lib as L  # noqa: E402
from c03lib import masonry, shingles, planks, bands, mix, shade, h3  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

L.blib.__file__ = os.path.join(HERE, 'blib.py')  # .blend files land here
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
exec(open(os.path.join(C03, 'shared.py')).read())


def AROLL(h, t):
    """A02-A04 roll rule (kept so the C04 soldier clip applies unchanged)."""
    return Vector((0, 1, 0)) if abs((t - h).normalized().y) < .95 else Vector((0, 0, 1))


def astart(name):
    start(name)  # resets the scene
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.bone_roll = AROLL


def reshape(bones, fn):
    """Code-sculpt every part bound to one of these bones (exactly, or as the first of a weight list): fn(Vector) -> Vector."""
    for ob, b in M.parts:
        first = b[0] if isinstance(b, (list, tuple)) else b
        if first in bones:
            M.scale_region(ob, fn)


def grow(bones, center, k):
    """Scale the parts of these bones about center by k (a number or (kx, ky, kz))."""
    c = Vector(center)
    kk = Vector(k if isinstance(k, (tuple, list)) else (k, k, k))
    reshape(bones, lambda v: c + (v - c) * kk)


def lift(bones, z0, z1, d):
    """Stretch a neck: verts above z0 move by d, fully from z1 up (the base stays attached)."""
    dv = Vector(d)
    reshape(bones, lambda v: v + dv * max(0, min(1, (v.z - z0) / (z1 - z0))))


# C04's soldier rig, body, clip and kit pieces (sword, kite shield, plate, mail), without its models.
exec(open(os.path.join(C04, 'models_soldiers.py')).read())
BUILDERS.clear()

# ---- Droaam palette: plum, moss, copper, stone (GDD F3) ----------------------------------------
plum = '5a2a4c'; plumlight = '8a4c78'; plumdark = '351a2e'; moss = '5d6b38'; mossdark = '3c4726'
copper = 'b8693a'; copperlight = 'd98b52'; verdigris = '4f9a84'; dstone = '6f6a60'; dstonedark = '4a463f'
gob = '7f8a3c'; gobdark = '5b6328'; ogre = '9a8a62'; ogredark = '6e6044'; hag = '7d8f78'; hagdark = '55634f'
leather = '6a4a32'; rag = '8c7a5a'; hex = 'c56bff'; hexglow = 'ecc0ff'; eye = 'ffd23a'


def dro_emblem(u, v):
    """Droaam: the Daughters of Sora Kell's eye, copper on plum."""
    d = m.hypot((u - .5) * 1.5, v - .55)
    if d < .09:
        return '201018'
    if d < .17:
        return eye
    if abs(v - .55) < .07 and .18 < u < .82 and d < .34:
        return copper
    return None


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
