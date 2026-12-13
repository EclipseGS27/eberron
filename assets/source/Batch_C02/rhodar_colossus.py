"""Rhodar-pattern Colossus — Karrnath T3 monster from the Prototype Vault.
A hunched siege construct: a soul-furnace caged in bone ribs, slab pauldrons, a sunken visored
helm with bone horns, twin exhaust stacks, and a cleaver as tall as itself.

Run: <python with bpy> rhodar_colossus.py
Clips: idle, run, attack (overhead chop), cleave (every third strike: wide two-handed sweep).
"""
import math as m
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blib  # noqa: E402

# palette: Karrnath / Cannith (A03/A04)
steel = '485564'; edge = '82919e'; dark = '202935'; frame = '2b3140'; red = '9e2839'; cyan = '4fe5f2'
ice = '72c5da'; bone = 'cfc0a3'; gold = 'bc8650'; obsidian = '1d1c26'; ember = 'ff8a3a'; soot = '2a2629'
brass = 'c28a3d'; leather = '4a3a30'

M = blib.Model('rhodar_colossus')


def frame_paint(c, n):
    return frame if n.z > -.3 else dark


# ---------------------------------------------------------------- inner frame (smooth-weighted)
torso = M.skin({'spine': [(0, .02, .98, .3), (0, .06, 1.38, .36), (0, .02, 1.78, .44)],
                'neck': [(0, .02, 1.78, .44), (0, -.38, 2.02, .16)]}, frame, frame_paint, 1, ['root', 'chest', 'head'])
for s, side in ((1, 'L'), (-1, 'R')):
    M.skin({'arm': [(s * .55, .02, 1.92, .2), (s * .82, 0, 1.9, .2), (s * .92, -.08, 1.36, .16), (s * .86, -.26, .9, .15)]},
           frame, frame_paint, 1, ['chest', 'upper_arm.' + side, 'forearm.' + side])
    M.skin({'leg': [(s * .26, .02, .98, .2), (s * .36, -.06, .52, .17), (s * .38, .02, .16, .15)]},
           frame, frame_paint, 1, ['root', 'thigh.' + side, 'shin.' + side])

# ---------------------------------------------------------------- torso armour (rigid to 'chest' / 'root')
C = 'chest'
M.frustum(0, .04, 1.4, .56, .42, .62, .74, .5, steel, 8, C, m.pi / 8)            # barrel chest
M.bevel(M.parts[-1][0], .03)
M.frustum(0, .12, 2.02, .72, .42, .1, .66, .38, edge, 8, C, m.pi / 8)             # collar ridge
M.frustum(0, .2, 2.12, .58, .3, .2, .36, .2, steel, 8, C, m.pi / 8)               # hunched back plate
M.bevel(M.parts[-1][0], .02)
M.frustum(0, .22, 2.32, .36, .2, .06, .2, .12, red, 8, C, m.pi / 8)
for k in range(3):
    M.spike(((k - 1) * .2, .26, 2.34), ((k - 1) * .24, .4, 2.62 - abs(k - 1) * .08), .05, bone, C, 5)  # spine ridge
M.box(0, .52, 1.45, .9, .2, .75, dark, C, bevel=.03)                              # back plate
# soul furnace: a cyan core behind a grille of bone ribs
M.frustum(0, -.38, 1.55, .3, .08, .48, .3, .08, obsidian, 8, C)
M.jewel(0, -.47, 1.7, .17, cyan, C)
M.frustum(0, -.43, 1.6, .22, .04, .36, .22, .04, ice, 8, C)
for k in range(4):  # ribs arc over the furnace from the spine
    z = 1.5 + k * .105
    for s in (1, -1):
        M.curve([(s * .42, -.32, z + .04), (s * .3, -.52, z), (s * .08, -.56, z - .03)], .032, .02, bone, C, 5)
M.box(0, -.56, 1.48, .08, .06, .46, bone, C)                                       # sternum
for s in (1, -1):  # glowing vents on the flanks
    for k in range(3):
        M.box(s * .64, -.05 + k * .14, 1.6, .05, .08, .18, ember, C)
# twin exhaust stacks with ember throats
for s in (1, -1):
    M.limb((s * .28, .55, 1.8), (s * .34, .7, 2.6), .11, .09, soot, C, 8)
    for z in (2.15, 2.4):
        M.limb((s * (.28 + .06 * (z - 1.8) / .8), .55 + .15 * (z - 1.8) / .8, z), (s * (.29 + .06 * (z - 1.8) / .8), .56 + .15 * (z - 1.8) / .8, z + .05), .125, .12, edge, C, 8)
    M.limb((s * .34, .7, 2.6), (s * .345, .71, 2.66), .1, .12, dark, C, 8)
    M.gem(s * .34, .7, 2.6, .06, .14, ember, C)
# waist: armoured belt, red tabard with the Karrnath skull, trophies
M.frustum(0, .03, .96, .42, .34, .2, .46, .36, dark, 8, 'root', m.pi / 8)
M.frustum(0, .03, 1.12, .47, .37, .06, .47, .37, gold, 8, 'root', m.pi / 8)
M.mesh([(-.24, -.38, 1.1), (.24, -.38, 1.1), (.2, -.42, .5), (0, -.44, .42), (-.2, -.42, .5)], [(0, 1, 2, 3, 4)], red, 'root')
M.mesh([(-.24, .4, 1.1), (.24, .4, 1.1), (.2, .44, .55), (-.2, .44, .55)], [(3, 2, 1, 0)], red, 'root')
M.frustum(0, -.43, .8, .07, .02, .1, .08, .02, bone, 8, 'root')                      # skull sigil
M.box(0, -.445, .83, .1, .01, .03, dark, 'root')
for s in (1, -1):  # hanging skull trophies on chains
    M.limb((s * .38, -.25, 1.0), (s * .4, -.3, .78), .012, .012, edge, 'root', 4)
    M.frustum(s * .4, -.3, .68, .06, .055, .09, .065, .06, bone, 8, 'root')
    M.box(s * .4, -.35, .72, .07, .02, .025, dark, 'root')

# ---------------------------------------------------------------- helm: sunk between the shoulders
H = 'head'
M.box(0, -.38, 1.9, .56, .34, .1, edge, H, bevel=.02)                              # gorget
M.frustum(0, -.44, 2.0, .21, .2, .24, .18, .17, dark, 8, H, m.pi / 8)
M.frustum(0, -.44, 2.24, .18, .17, .06, .09, .09, steel, 8, H, m.pi / 8)
M.box(0, -.44, 2.24, .06, .4, .1, red, H)                                           # crest
M.box(0, -.63, 2.1, .3, .06, .08, steel, H)
M.box(0, -.665, 2.115, .26, .015, .045, cyan, H)                                    # visor glow
M.box(0, -.62, 2.0, .16, .05, .09, steel, H)                                        # jaw guard
for s in (1, -1):
    M.curve([(s * .17, -.46, 2.16), (s * .34, -.52, 2.24), (s * .44, -.66, 2.4), (s * .42, -.78, 2.52)], .06, .006, bone, H, 6)

# ---------------------------------------------------------------- arms: slab pauldrons, gauntlets, fists
for s, side in ((1, 'L'), (-1, 'R')):
    U, F, P = 'upper_arm.' + side, 'forearm.' + side, 'hand.' + side
    sh = (s * .8, 0, 1.92)
    M.frustum(sh[0], 0, 1.86, .4, .36, .22, .44, .4, steel, 8, U, m.pi / 8)
    M.bevel(M.parts[-1][0], .025)
    M.frustum(sh[0], 0, 2.08, .44, .4, .12, .3, .27, edge, 8, U, m.pi / 8)
    M.frustum(sh[0], 0, 2.2, .3, .27, .06, .18, .16, steel, 8, U, m.pi / 8)
    M.frustum(sh[0] + s * .02, 0, 1.8, .46, .42, .07, .44, .4, red, 8, U, m.pi / 8)    # red trim
    for k, (dx, dy) in enumerate(((.12, -.14), (.2, .12), (-.02, .2))):
        M.spike((sh[0] + s * dx, dy, 2.22), (sh[0] + s * (dx + .12), dy * 1.3, 2.52 - k * .06), .06, edge, U, 5)
    M.frustum(s * .9, -.06, 1.48, .2, .2, .3, .21, .21, steel, 8, U)                    # bicep plate
    M.frustum(s * .9, -.12, 1.32, .15, .15, .1, .2, .2, edge, 8, F)                      # elbow cop
    M.frustum(s * .88, -.2, .92, .24, .24, .42, .2, .2, steel, 8, F)                      # gauntlet
    M.bevel(M.parts[-1][0], .02)
    M.frustum(s * .88, -.2, 1.06, .245, .245, .05, .245, .245, brass, 8, F)
    M.box(s * .87, -.3, .66, .3, .3, .28, dark, P, bevel=.03)                             # fist
    for k in range(3):
        M.spike((s * .87 + (k - 1) * .09, -.45, .78), (s * .87 + (k - 1) * .1, -.58, .8), .035, edge, P, 4)

# the cleaver, gripped in the right fist: haft forward and down, a blade as tall as a man
P = 'hand.R'
M.limb((-.87, -.1, .98), (-.87, -1.3, .18), .05, .05, leather, P, 6)
M.limb((-.87, -.06, 1.0), (-.87, -.14, .95), .07, .07, brass, P, 6)                        # pommel
for k in range(3):
    t = .25 + k * .07
    a = (-.87, -.1 - 1.2 * t, .98 - .8 * t)
    M.limb(a, (a[0], a[1] - .03, a[2] - .02), .055, .055, gold, P, 6)


def prism(pts, x, th, col, bone):
    n = len(pts)
    vs = [(x - th, y, z) for y, z in pts] + [(x + th, y, z) for y, z in pts]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    M.mesh(vs, fs, col, bone)


blade = [(-.82, 1.02), (-1.5, 1.32), (-1.86, .34), (-1.6, .02), (-1.14, .04), (-.92, .52)]
prism(blade, -.87, .035, obsidian, P)
prism([(-1.5, 1.32), (-1.6, 1.36), (-1.97, .32), (-1.86, .34)], -.87, .022, edge, P)        # honed edge
prism([(-1.45, 1.17), (-1.5, 1.17), (-1.76, .38), (-1.71, .38)], -.87, .042, cyan, P)       # rune channel
for k in range(3):
    prism([(-1.06 - k * .13, .96 - k * .2), (-1.13 - k * .13, .98 - k * .2), (-1.18 - k * .13, .82 - k * .2), (-1.11 - k * .13, .8 - k * .2)], -.87, .042, cyan, P)
M.spike((-.87, -1.0, .62), (-.87, -.74, .18), .05, bone, P, 4)                              # bone back-spike
M.frustum(-.87, -1.3, .1, .06, .06, .1, .04, .04, brass, 6, P)                              # haft cap

# ---------------------------------------------------------------- legs: thigh plates, knee cops, sabatons
for s, side in ((1, 'L'), (-1, 'R')):
    T, S = 'thigh.' + side, 'shin.' + side
    M.frustum(s * .3, -.04, .62, .2, .2, .34, .23, .23, steel, 8, T)
    M.frustum(s * .37, -.14, .46, .14, .12, .14, .1, .08, edge, 6, S)
    M.spike((s * .37, -.22, .53), (s * .38, -.36, .6), .05, edge, S, 4)
    M.frustum(s * .38, -.02, .12, .2, .2, .32, .16, .16, steel, 8, S)
    M.bevel(M.parts[-1][0], .02)
    M.box(s * .38, -.1, 0, .36, .52, .14, dark, S, bevel=.03)
    M.box(s * .38, -.3, .02, .32, .16, .1, edge, S, bevel=.02)

# ---------------------------------------------------------------- skeleton
M.bone('root', (0, .02, 1.0), (0, .06, 1.38))
M.bone('chest', (0, .06, 1.38), (0, .02, 1.9), 'root')
M.bone('head', (0, -.36, 1.94), (0, -.44, 2.3), 'chest')
for s, side in ((1, 'L'), (-1, 'R')):
    M.bone('upper_arm.' + side, (s * .8, 0, 1.92), (s * .92, -.08, 1.36), 'chest', s)
    M.bone('forearm.' + side, (s * .92, -.08, 1.36), (s * .86, -.26, .9), 'upper_arm.' + side, s)
    M.bone('hand.' + side, (s * .87, -.24, .9), (s * .87, -.3, .6), 'forearm.' + side, s)
    M.bone('thigh.' + side, (s * .26, .02, .98), (s * .36, -.06, .52), 'root', s)
    M.bone('shin.' + side, (s * .36, -.06, .52), (s * .38, .02, .12), 'thigh.' + side, s)


def ease(u):
    return u * u * (3 - 2 * u)


def clip(mode):
    def f(b, t):
        a = m.tau * t
        s = 1 if b.endswith('L') else -1
        p = m.sin(a)
        k = b.split('.')[0]
        if mode == 'idle':  # slow furnace breathing, head scanning, cleaver resting
            return {'chest': (.035 * m.sin(a), .05 * m.sin(a * .5 * 2), 0), 'head': (-.04 * m.sin(a), .25 * m.sin(a), 0),
                    'upper_arm.L': (.06 * m.sin(a + 1), 0, 0), 'upper_arm.R': (.04 * m.sin(a), 0, 0),
                    'forearm.L': (-.08 * m.sin(a + 1), 0, 0)}.get(b)
        if mode == 'run':  # lumbering stomp, shoulders rolling
            if k == 'thigh':
                return (-.45 * s * p, 0, 0)
            if k == 'shin':
                return (.6 * max(0, -m.cos(a) * s), 0, 0)
            if b == 'root':
                return ((0, .08 * p, -.05 * p), (0, -.05 * abs(m.sin(a)), 0))
            return {'chest': (.12, -.12 * p, .06 * p), 'head': (-.1, .1 * p, 0),
                    'upper_arm.L': (.35 * p, 0, 0), 'upper_arm.R': (-.25 * p - .15, 0, 0),
                    'forearm.L': (-.25, 0, 0), 'forearm.R': (-.2, 0, 0)}.get(b)
        if mode == 'attack':  # overhead chop with the cleaver arm
            if t < .4:
                w = ease(t / .4)
                return {'upper_arm.R': (-2.5 * w, 0, -.2 * w), 'forearm.R': (-.6 * w, 0, 0), 'hand.R': (.3 * w, 0, 0),
                        'chest': (-.15 * w, .25 * w, 0), 'head': (-.05 * w, 0, 0), 'upper_arm.L': (-.3 * w, 0, .25 * w)}.get(b)
            if t < .58:
                u = ease((t - .4) / .18)
                return {'upper_arm.R': (-2.5 + 2.2 * u, 0, -.2 + .2 * u), 'forearm.R': (-.6 + .45 * u, 0, 0), 'hand.R': (.3 - .1 * u, 0, 0),
                        'chest': (-.15 + .45 * u, .25 - .45 * u, 0), 'root': ((.05 * u, 0, 0), (0, -.08 * u, 0)),
                        'upper_arm.L': (-.3 + .2 * u, 0, .25), 'thigh.L': (-.25 * u, 0, 0), 'shin.L': (.2 * u, 0, 0)}.get(b)
            w = 1 - ease((t - .58) / .42)
            return {'upper_arm.R': (-.3 * w, 0, 0), 'forearm.R': (-.15 * w, 0, 0), 'hand.R': (.2 * w, 0, 0),
                    'chest': (.3 * w, -.2 * w, 0), 'root': ((.05 * w, 0, 0), (0, -.08 * w, 0)),
                    'upper_arm.L': (-.1 * w, 0, .25 * w), 'thigh.L': (-.25 * w, 0, 0), 'shin.L': (.2 * w, 0, 0)}.get(b)
        if mode == 'cleave':  # wind the torso right, then a full sweep across the front
            if t < .42:
                w = ease(t / .42)
                return {'chest': (-.1 * w, -.9 * w, 0), 'root': ((0, -.25 * w, 0), (0, -.06 * w, 0)),
                        'upper_arm.R': (-1.2 * w, 0, -.5 * w), 'forearm.R': (-.4 * w, 0, 0), 'hand.R': (.6 * w, 0, 0),
                        'upper_arm.L': (-.9 * w, 0, .2 * w), 'forearm.L': (-.8 * w, 0, 0), 'head': (0, .3 * w, 0),
                        'thigh.R': (.2 * w, 0, 0), 'thigh.L': (-.2 * w, 0, 0)}.get(b)
            if t < .62:
                u = ease((t - .42) / .2)
                return {'chest': (-.1 + .3 * u, -.9 + 2.0 * u, 0), 'root': ((0, -.25 + .55 * u, 0), (0, -.06 - .04 * u, 0)),
                        'upper_arm.R': (-1.2 - .1 * u, 0, -.5 + .9 * u), 'forearm.R': (-.4 + .3 * u, 0, 0), 'hand.R': (.6 - .3 * u, 0, 0),
                        'upper_arm.L': (-.9 + .4 * u, 0, .2 - .5 * u), 'forearm.L': (-.8, 0, 0), 'head': (0, .3 - .6 * u, 0),
                        'thigh.R': (.2 - .4 * u, 0, 0), 'thigh.L': (-.2 + .4 * u, 0, 0)}.get(b)
            w = 1 - ease((t - .62) / .38)
            return {'chest': (.2 * w, 1.1 * w, 0), 'root': ((0, .3 * w, 0), (0, -.1 * w, 0)),
                    'upper_arm.R': (-1.3 * w, 0, .4 * w), 'forearm.R': (-.1 * w, 0, 0), 'hand.R': (.3 * w, 0, 0),
                    'upper_arm.L': (-.5 * w, 0, -.3 * w), 'forearm.L': (-.8 * w, 0, 0), 'head': (0, -.3 * w, 0),
                    'thigh.R': (-.2 * w, 0, 0), 'thigh.L': (.2 * w, 0, 0)}.get(b)
        return None
    return f


print(M.finish([('idle', 90, clip('idle')), ('run', 30, clip('run')), ('attack', 36, clip('attack')), ('cleave', 44, clip('cleave'))]))
