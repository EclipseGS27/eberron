"""Tyrant Beast — Talenta T3 monster. A rust-hided tyrannosaur war-beast in a bone war-mask,
carrying a clan howdah and a halfling beast-caller.

Run: <python with bpy> tyrant_beast.py
Pivots (metres, Z up, front -Y) are placed first; everything hangs off them.
Clips: idle, run, attack (bite), roar (ability).
"""
import math as m
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blib  # noqa: E402

# palette: Talenta (A04) + beast hide
hide = '8a4f2a'; hide_dark = '4a2c1d'; belly = 'e0cfa0'; throat = 'c9a77a'
ivory = 'e3cf9a'; tooth = 'f2ead2'; wood = '765037'; darkwood = '553a28'; cloth = 'd5a66a'
teal = '3fa7a0'; red = 'b5453a'; jade = '3f9b74'; eye = 'f0b93a'; pupil = '1e1a14'; skin = 'c48d5f'
leather = '6b4423'; steel = 'b3c4b6'


def hide_paint(c, n):
    """Belly and throat pale, tiger stripes over the back and flanks, pale underside of the tail."""
    if n.z < -.35 or (c.z < 1.35 and c.y < .4 and abs(c.x) < .35 and n.z < .1):
        return belly
    if c.y < -1.0 and n.z < .2 and c.z < 2.05:
        return throat
    band = m.sin(c.y * 7.2 + abs(c.x) * 3.0 + c.z * 1.5)
    if n.z > -.2 and band > .62 and c.y > -1.25:
        return hide_dark
    return hide


def leg_paint(c, n):
    if .78 < c.z < .9 and abs(c.x) > .3:
        return teal  # clan war-paint band
    if n.z < -.5:
        return belly
    if c.z > 1.0 and m.sin(c.y * 8 + c.z * 4) > .7:
        return hide_dark
    return hide


M = blib.Model('tyrant_beast')

# ---------------------------------------------------------------- body: one skin chain nose -> tail
spine = [
    (0, 2.45, 1.02, .04), (0, 2.0, 1.2, .1), (0, 1.5, 1.38, .19), (0, 1.0, 1.52, .3),
    (0, .45, 1.62, .45), (0, -.1, 1.6, .53), (0, -.58, 1.64, .48), (0, -.92, 1.86, .37),
    (0, -1.12, 2.06, .34), (0, -1.38, 2.22, .41), (0, -1.78, 2.15, .3), (0, -2.1, 2.08, .18),
]
body = M.skin({'spine': spine}, hide, hide_paint, subdiv=1, bone=['root', 'chest', 'neck', 'head', 'tail1', 'tail2', 'tail3'])
# sculpt: deep chest keel, slab-sided boxy skull, heavy brow, slimmer tail root sides


def sculpt(v):
    if v.y < -1.2 and v.z > 1.9:  # skull: narrower snout, flatter top
        k = min(1, (-1.2 - v.y) / .8)
        v.x *= 1 - .22 * k
        if v.z > 2.25:
            v.z = 2.25 + (v.z - 2.25) * (1 - .35 * k)
    if -.9 < v.y < .3 and v.z < 1.4:  # chest keel hangs lower
        v.z -= .1 * (1 - abs(v.y + .3) / .6)
    if v.y > .7:  # tail: taller than wide
        v.x *= .86
    return v


M.scale_region(body, sculpt)
M.push(body, (0, -1.4, 2.52), .3, .07, (0, 0, 1))      # brow mass
M.push(body, (0, -.15, 1.05), .5, .08, (0, 0, -1))       # belly sag

# lower jaw (rigid to 'jaw'), hinged under the ear
jaw = M.skin({'jaw': [(0, -1.3, 2.0, .25), (0, -1.68, 1.92, .19), (0, -2.04, 1.9, .12)]}, throat,
             lambda c, n: belly if n.z < -.2 else hide, subdiv=1, bone='jaw')
M.scale_region(jaw, lambda v: (setattr(v, 'z', v.z - .05 if v.z < 1.95 else v.z), v)[1])

# ---------------------------------------------------------------- legs: hip, knee (forward), ankle (back), toes
for s, side in ((1, 'L'), (-1, 'R')):
    hip = (s * .3, .32, 1.55); knee = (s * .5, .02, 1.02); ankle = (s * .48, .44, .46); ball = (s * .46, .12, .11)
    leg = M.skin({'leg': [hip + (.42,), knee + (.29,), ankle + (.14,), ball + (.11,), (s * .46, -.1, .07, .08)]},
                 hide, leg_paint, subdiv=1, bone=['thigh.' + side, 'shin.' + side, 'foot.' + side])
    M.push(leg, (s * .42, .3, 1.3), .35, .07)  # thigh muscle
    for dx in (-.09, 0, .09):  # three forward toes + claws
        M.limb((s * .46 + dx, .1, .1), (s * .46 + dx * 1.6, -.22, .06), .055, .04, hide, 'foot.' + side, 6)
        M.spike((s * .46 + dx * 1.6, -.2, .07), (s * .46 + dx * 1.8, -.36, .02), .04, ivory, 'foot.' + side, 5)
    M.spike((s * .47, .3, .2), (s * .5, .48, .06), .03, ivory, 'foot.' + side, 5)  # dew claw
    # small arms with two claws
    sh = (s * .34, -.64, 1.42); el = (s * .46, -.8, 1.2); hd = (s * .42, -.96, 1.28)
    M.limb(sh, el, .1, .075, hide, 'arm.' + side, 7)
    M.limb(el, hd, .075, .055, hide, 'arm.' + side, 7)
    for dz in (.03, -.04):
        M.spike((hd[0], hd[1], hd[2] + dz), (hd[0] + s * .02, hd[1] - .12, hd[2] + dz - .05), .022, ivory, 'arm.' + side, 4)

# ---------------------------------------------------------------- head: eyes, teeth, bone war-mask, horns
for s in (1, -1):
    M.box(s * .3, -1.5, 2.36, .07, .13, .08, eye, 'head')
    M.box(s * .335, -1.5, 2.37, .015, .05, .07, pupil, 'head')
    for i in range(7):  # upper teeth
        t = i / 6
        y = -1.52 - .52 * t
        x = s * (.2 - .08 * t)
        M.spike((x, y, 2.02), (x * .98, y - .02, 1.86 - .03 * (i % 2)), .032 - .008 * t, tooth, 'head', 4)
    for i in range(5):  # lower teeth
        t = i / 4
        y = -1.6 - .4 * t
        x = s * (.16 - .06 * t)
        M.spike((x, y, 1.96), (x, y - .02, 2.07), .025, tooth, 'jaw', 4)
    # war-mask cheek plates and swept horns
    M.frustum(s * .3, -1.62, 2.24, .05, .2, .2, .04, .14, ivory, 6, 'head')
    M.curve([(s * .26, -1.36, 2.46), (s * .42, -1.16, 2.52), (s * .56, -.96, 2.5), (s * .62, -.8, 2.4)], .085, .01, ivory, 'head', 6)
    M.curve([(s * .22, -1.66, 2.42), (s * .27, -1.76, 2.54)], .035, .004, ivory, 'head', 5)  # brow knobs
M.frustum(0, -1.58, 2.4, .22, .3, .1, .16, .22, ivory, 8, 'head')  # forehead plate
M.frustum(0, -1.58, 2.5, .16, .22, .05, .06, .1, ivory, 8, 'head')
M.spike((0, -1.92, 2.3), (0, -2.04, 2.5), .065, ivory, 'head', 6)  # nose horn
M.box(0, -1.6, 2.54, .07, .12, .04, teal, 'head')  # painted clan mark
for k in range(3):
    M.box(0, -1.2 + k * .1, 2.52 - k * .03, .04, .06, .03, red, 'head')

# ---------------------------------------------------------------- dorsal quills (feathers) and tail spikes
def quill(y, z, h, c, bone, lean=.25):
    M.mesh([(-.025, y + .04, z), (.025, y + .04, z), (0, y + lean * h + .07, z + h), (0, y - .03, z + .02)],
           [(0, 1, 2), (1, 0, 3), (0, 2, 3), (1, 3, 2)], c, bone)


for k, (y, z, h, b) in enumerate([(-1.08, 2.33, .34, 'neck'), (-.96, 2.22, .4, 'neck'), (-.84, 2.12, .44, 'chest'),
                                  (.66, 2.08, .36, 'root'), (.86, 2.0, .32, 'tail1'), (1.06, 1.88, .26, 'tail1'),
                                  (1.28, 1.76, .2, 'tail1'), (1.52, 1.62, .15, 'tail2'), (1.78, 1.48, .11, 'tail2')]):
    quill(y, z, h * .85, (teal, red)[k % 2], b)

# ---------------------------------------------------------------- harness, blanket and howdah (rigid to 'chest')
for y in (-.42, .22):  # girth straps
    pts = [(.56 * m.cos(a), y, 1.6 + .55 * m.sin(a)) for a in [i * m.pi / 6 for i in range(-1, 8)]]
    for i in range(len(pts) - 1):
        M.limb(pts[i], pts[i + 1], .028, .028, leather, 'chest', 4)
for s in (1, -1):  # hide blanket draped down each flank, fringed with clan colours
    M.mesh([(s * .36, -.55, 2.16), (s * .36, .4, 2.16), (s * .58, .42, 1.55), (s * .58, -.57, 1.55)], [(0, 1, 2, 3)], 'b36c35', 'chest')
    for k in range(6):
        y0 = -.55 + k * .16
        M.mesh([(s * .583, y0, 1.56), (s * .583, y0 + .16, 1.56), (s * .59, y0 + .08, 1.44)], [(0, 1, 2)], (teal, red, cloth)[k % 3], 'chest')
    M.box(s * .58, -.07, 1.62, .02, .9, .05, cloth, 'chest')
M.box(0, -.08, 2.14, .78, 1.0, .1, darkwood, 'chest', bevel=.02)  # platform
for sx in (-1, 1):
    for sy in (-1, 1):
        M.limb((sx * .36, -.08 + sy * .46, 2.24), (sx * .36, -.08 + sy * .46, 2.5), .025, .02, wood, 'chest', 5)
        M.spike((sx * .36, -.08 + sy * .46, 2.5), (sx * .36, -.08 + sy * .46, 2.6), .025, ivory, 'chest', 5)
for sx in (-1, 1):
    M.limb((sx * .36, -.54, 2.42), (sx * .36, .38, 2.42), .02, .02, wood, 'chest', 4)
M.limb((-.36, -.54, 2.42), (.36, -.54, 2.42), .02, .02, wood, 'chest', 4)
M.limb((-.36, .38, 2.42), (.36, .38, 2.42), .02, .02, wood, 'chest', 4)
for sx in (-1, 1):  # hide side panels
    M.mesh([(sx * .37, -.5, 2.24), (sx * .37, .34, 2.24), (sx * .37, .34, 2.38), (sx * .37, -.5, 2.38)], [(0, 1, 2, 3)], 'c48a4a', 'chest')
# clan standard at the back of the howdah
M.limb((.25, .34, 2.2), (.25, .34, 3.35), .025, .02, darkwood, 'chest', 5)
M.mesh([(.25, .34, 3.3), (.25, .34, 2.95), (.25, .95, 3.05), (.25, .85, 3.22)], [(0, 1, 2, 3)], red, 'chest')
M.mesh([(.252, .45, 3.22), (.252, .45, 3.04), (.252, .7, 3.1), (.252, .68, 3.18)], [(0, 1, 2, 3)], teal, 'chest')
M.gem(.25, .34, 3.35, .05, .14, jade, 'chest')
for k in range(3):
    M.mesh([(.25, .32, 3.1 - k * .08), (.25, .36, 3.1 - k * .08), (.27, .4, 2.92 - k * .08)], [(0, 1, 2)], (ivory, teal, red)[k], 'chest')

# ---------------------------------------------------------------- halfling beast-caller (bone 'rider')
R = 'rider'
M.frustum(0, -.2, 2.24, .13, .1, .16, .15, .12, 'b36c35', 8, R)        # hips/kilt
M.frustum(0, -.2, 2.4, .13, .1, .2, .17, .12, cloth, 8, R)              # torso
M.frustum(0, -.2, 2.56, .19, .14, .05, .15, .11, teal, 8, R)            # feather mantle
M.frustum(0, -.2, 2.61, .1, .1, .15, .11, .11, skin, 8, R)              # head
M.frustum(0, -.19, 2.74, .12, .12, .06, .07, .07, '4a3028', 8, R)       # hair
for k in range(4):
    a = (k - 1.5) * .35
    M.mesh([(0, -.12, 2.78), (.02, -.12, 2.78), (.16 * m.sin(a), -.02, 2.98 + .02 * k)], [(0, 1, 2)], (red, teal, ivory, red)[k], R)
for s in (1, -1):
    M.box(s * .04, -.3, 2.68, .035, .01, .025, '1e1a14', R)
    M.limb((s * .15, -.2, 2.54), (s * .2, -.32, 2.42), .04, .035, skin, R, 6)
    M.limb((s * .08, -.26, 2.26), (s * .17, -.42, 2.2), .05, .045, 'b36c35', R, 6)  # legs astride
M.limb((.2, -.05, 2.15), (.2, -.82, 2.92), .018, .016, darkwood, R, 5)     # goad-spear
M.limb((.2, -.82, 2.92), (.2, -.94, 3.04), .04, .003, steel, R, 4)
M.mesh([(.2, -.74, 2.86), (.2, -.7, 2.8), (.21, -.62, 2.66)], [(0, 1, 2)], teal, R)
M.limb((-.2, -.32, 2.42), (-.24, -.5, 2.5), .03, .02, ivory, R, 5)         # war horn
M.limb((-.24, -.5, 2.5), (-.22, -.58, 2.62), .045, .05, ivory, R, 6)

# ---------------------------------------------------------------- skeleton (pivots first)
M.bone('root', (0, .35, 1.6), (0, -.1, 1.6))
M.bone('chest', (0, -.1, 1.6), (0, -.62, 1.66), 'root')
M.bone('neck', (0, -.78, 1.76), (0, -1.12, 2.06), 'chest')
M.bone('head', (0, -1.22, 2.14), (0, -2.1, 2.1), 'neck')
M.bone('jaw', (0, -1.3, 2.0), (0, -2.04, 1.9), 'head')
M.bone('tail1', (0, .62, 1.6), (0, 1.5, 1.38), 'root')
M.bone('tail2', (0, 1.5, 1.38), (0, 2.0, 1.2), 'tail1')
M.bone('tail3', (0, 2.0, 1.2), (0, 2.45, 1.02), 'tail2')
for s, side in ((1, 'L'), (-1, 'R')):
    M.bone('thigh.' + side, (s * .3, .32, 1.55), (s * .5, .02, 1.02), 'root', s)
    M.bone('shin.' + side, (s * .5, .02, 1.02), (s * .48, .44, .46), 'thigh.' + side, s)
    M.bone('foot.' + side, (s * .48, .44, .46), (s * .46, -.1, .07), 'shin.' + side, s)
    M.bone('arm.' + side, (s * .34, -.64, 1.42), (s * .42, -.96, 1.28), 'chest', s)
M.bone('rider', (0, -.2, 2.22), (0, -.2, 2.8), 'chest')


# ---------------------------------------------------------------- clips
# Bones point +Z with zero roll: rx pitches (negative lifts a forward-pointing part, swings a
# hanging limb forward), ry yaws about world Z.
def clip(mode):
    def f(b, t):
        a = m.tau * t
        s = 1 if b.endswith('L') else -1
        p = m.sin(a)
        if mode == 'idle':
            return {'chest': (.03 * m.sin(a), 0, 0), 'neck': (.05 * m.sin(a + .5), .12 * m.sin(a), 0),
                    'head': (-.04 * m.sin(a + 1), .1 * m.sin(a + .7), 0), 'jaw': (.05 + .05 * m.sin(a * 2), 0, 0),
                    'tail1': (0, .1 * m.sin(a), 0), 'tail2': (0, .12 * m.sin(a - .8), 0), 'tail3': (0, .16 * m.sin(a - 1.6), 0),
                    'rider': (.04 * m.sin(a * 2), .15 * m.sin(a), 0),
                    'arm.L': (.1 * m.sin(a), 0, 0), 'arm.R': (.1 * m.sin(a + .4), 0, 0)}.get(b)
        if mode == 'run':  # heavy stomp: in-place, root dips on each footfall
            k = b.split('.')[0]
            ph = s * p
            if k == 'thigh':
                return (-.55 * ph, 0, 0)
            if k == 'shin':
                return (.7 * max(0, -m.cos(a) * s) + .1, 0, 0)
            if k == 'foot':
                return (-.35 * max(0, -m.cos(a) * s) + .25 * ph, 0, 0)
            if b == 'root':
                return ((.04 * m.sin(2 * a), .06 * p, 0), (0, -.06 * abs(m.sin(a)), 0))
            return {'chest': (-.04 * m.sin(2 * a), -.04 * p, 0), 'neck': (.06 * m.sin(2 * a + .6), .05 * p, 0),
                    'head': (-.05 * m.sin(2 * a + 1), 0, 0), 'tail1': (0, -.12 * p, 0), 'tail2': (0, -.14 * m.sin(a - .7), 0),
                    'tail3': (0, -.16 * m.sin(a - 1.4), 0), 'rider': (.1 * m.sin(2 * a), 0, 0),
                    'arm.L': (-.3 * p, 0, 0), 'arm.R': (.3 * p, 0, 0), 'jaw': (.1, 0, 0)}.get(b)
        if mode == 'attack':  # rear back, then a lunging bite that snaps shut
            if t < .35:
                u = t / .35
                w = m.sin(u * m.pi / 2)
                return {'neck': (-.35 * w, 0, 0), 'head': (-.15 * w, 0, 0), 'jaw': (.55 * w, 0, 0), 'chest': (-.08 * w, 0, 0),
                        'tail1': (.1 * w, 0, 0), 'rider': (-.2 * w, 0, 0)}.get(b)
            if t < .55:
                u = (t - .35) / .2
                return {'neck': (-.35 + .85 * u, 0, 0), 'head': (-.15 + .4 * u, 0, 0), 'jaw': (.55 + .15 * u if u < .7 else .7 * (1 - u) / .3, 0, 0),
                        'chest': (-.08 + .2 * u, 0, 0), 'tail1': (.1 - .25 * u, 0, 0), 'rider': (-.2 + .35 * u, 0, 0)}.get(b)
            u = (t - .55) / .45
            w = 1 - u * u
            return {'neck': (.5 * w, 0, 0), 'head': (.25 * w, 0, 0), 'jaw': (0, 0, 0), 'chest': (.12 * w, 0, 0),
                    'tail1': (-.15 * w, 0, 0), 'rider': (.15 * w, 0, 0)}.get(b)
        if mode == 'roar':  # head thrown up, jaw wide, shaking; the rider blows the war horn
            w = m.sin(min(1, t / .25) * m.pi / 2) * (1 if t < .8 else (1 - t) / .2)
            shake = .06 * m.sin(a * 9) * w
            return {'chest': (-.12 * w, 0, 0), 'neck': (-.5 * w, shake, 0), 'head': (-.3 * w, shake * 1.5, 0),
                    'jaw': (.85 * w, 0, 0), 'arm.L': (-.6 * w, 0, 0), 'arm.R': (-.6 * w, 0, 0),
                    'tail1': (-.15 * w, 0, 0), 'tail2': (-.1 * w, 0, 0), 'rider': (-.25 * w, 0, -.15 * w)}.get(b)
        return None
    return f


info = M.finish([('idle', 90, clip('idle')), ('run', 28, clip('run')), ('attack', 30, clip('attack')), ('roar', 48, clip('roar'))])
print(info)
