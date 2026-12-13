"""Batch C01: replaces the 15 procedural placeholders with proper low-poly models in the A-batch style.

python3 build.py   ->  writes assets/models/<name>.glb and manifest.json
Authoring convention (same as A02-A04): Z up, front = -Y, origin at ground centre.
"""
import json
import math as m
import os

import kit

HERE = os.path.dirname(os.path.abspath(__file__))
A = None
manifest = []


def start(name):
    global A
    A = kit.Asset(name)


def finish(clips=None):
    manifest.append(A.finish(clips))


# thin wrappers so the model code reads like the A-batch scripts
def frustum(*a, **k): return A.frustum(*a, **k)
def box(*a, **k): return A.box(*a, **k)
def limb(*a, **k): return A.limb(*a, **k)
def gem(*a, **k): return A.gem(*a, **k)
def jewel(*a, **k): return A.jewel(*a, **k)
def mesh(*a, **k): return A.mesh(*a, **k)
def spike(*a, **k): return A.spike(*a, **k)
def ring(*a, **k): return A.ring(*a, **k)


# ---- shared palettes (A03/A04 values, extended) ---------------------------------------------
# Karrnath / Cannith
stone = '424855'; trim = '85909b'; roof = '272c39'; red = '9f3442'; ice = '72c5da'
steel = '485564'; edge = '82919e'; dark = '202935'; cyan = '4fe5f2'; bone = 'cfc0a3'; gold = 'bc8650'
obsidian = '1d1c26'; soot = '2a2629'; ember = 'ff8a3a'; molten = 'ffc15a'; ash = '9a9894'; brass = 'c28a3d'
# Talenta
wood = '765037'; darkwood = '553a28'; hide = 'b36c35'; cloth = 'd5a66a'; ivory = 'e3cf9a'; grass = '52644c'
jade = '3f9b74'; teal = '3fa7a0'; sand = 'c9a46b'; sanddark = '9c7a4c'; clay = 'a4573a'; feather_red = 'b5453a'
skin = 'c48d5f'; storm = '7fd0f0'
# neutral manifest
violet = 'b98cf0'; lilac = 'e2c8ff'; slate = '4a4458'; slatelight = '7a7290'


# ---- shared Karrnath pieces (from A04, unchanged in spirit) -----------------------------------
def foundation(x=0, y=0, w=1.1, d=.85, c1=stone, c2=trim):
    frustum(x, y, 0, w, d, .13, w * .96, d * .96, c1, 8, angle=m.pi / 8)
    frustum(x, y, .13, w * .96, d * .96, .08, w * .89, d * .89, c2, 8, angle=m.pi / 8)


def pillar(x, y, h=.9, z=.2):
    box(x, y, z, .28, .28, h, stone); box(x, y, z + h, .35, .35, .09, trim)
    frustum(x, y, z + .09 + h, .23, .23, .44, .015, .015, roof, 4, angle=m.pi / 4)


def banner(x, y, z, c=red, w=.28, h=.48):
    box(x, y, z, w, .035, h, c); box(x, y - .028, z + h * .62, w * .29, .025, h * .33, trim)
    frustum(x, y - .02, z - .1, w * .5, .02, .1, .001, .02, c, 4, angle=0)  # pennant tail


def skull(x, y, z, s=1.0, c=bone, facing=-1, bonename=None):
    """Small undead skull facing -Y (facing=-1) or +Y."""
    frustum(x, y, z, .09 * s, .085 * s, .11 * s, .1 * s, .095 * s, c, 8, bonename)
    frustum(x, y, z + .11 * s, .1 * s, .095 * s, .06 * s, .05 * s, .05 * s, c, 8, bonename)
    box(x, y + facing * .06 * s, z - .035 * s, .1 * s, .06 * s, .05 * s, c, bonename)  # jaw
    for sx in (-1, 1):
        box(x + sx * .04 * s, y + facing * .088 * s, z + .05 * s, .045 * s, .02 * s, .04 * s, dark, bonename)


def crenellations(cx, cy, z, w, d, c=trim, size=.12, gap=.24):
    for sx in (-1, 1):
        n = max(2, int(d / gap))
        for i in range(n):
            box(cx + sx * w / 2, cy - d / 2 + (i + .5) * d / n, z, size, size, size * 1.1, c)
    for sy in (-1, 1):
        n = max(2, int(w / gap))
        for i in range(n):
            box(cx - w / 2 + (i + .5) * w / n, cy + sy * d / 2, z, size, size, size * 1.1, c)


# ---- shared Talenta pieces ------------------------------------------------------------------
def tent(x, y, w, d, h, c, pole=wood):
    vs = [(x - w, y - d, .18), (x + w, y - d, .18), (x + w, y + d, .18), (x - w, y + d, .18), (x, y - d, h), (x, y + d, h)]
    mesh(vs, [(0, 1, 4), (0, 4, 5, 3), (1, 2, 5, 4), (2, 3, 5), (0, 3, 2, 1)], c)
    for s in [-1, 1]:
        limb((x + s * w, y - d, .14), (x, y - d, h + .07), .035, .035, pole)
        limb((x + s * w, y + d, .14), (x, y + d, h + .07), .035, .035, pole)
    limb((x, y - d - .12, h + .06), (x, y + d + .12, h + .06), .055, .055, pole)


def round_tent(x, y, r, h, c, band=hide, z=.16):
    frustum(x, y, z, r, r, h * .38, r * .93, r * .93, band, 10)
    frustum(x, y, z + h * .38, r * .93, r * .93, h * .62, .05, .05, c, 10)
    for i in range(10):
        a = i * m.tau / 10
        limb((x + r * .95 * m.cos(a), y + r * .95 * m.sin(a), z + h * .38), (x, y, z + h + .12), .022, .02, darkwood, None, 5)


def stake(x, y, h=.5, r=.075, c=wood, tip=ivory, z=.02):
    frustum(x, y, z, r, r, h, r * .8, r * .8, c, 6)
    frustum(x, y, z + h, r * .8, r * .8, .15, .005, .005, tip, 6)


def fence(x, y, x2, y2, count=5, h=.48):
    for i in range(count):
        t = i / (count - 1); a = x + (x2 - x) * t; b = y + (y2 - y) * t
        stake(a, b, h)
    for z in [.18, .37]:
        limb((x, y, z), (x2, y2, z), .045, .045, wood, None, 6)


def feather(x, y, z, dx, dy, dz, c, w=.06, bonename=None):
    """Flat leaf-shaped feather from (x,y,z) along (dx,dy,dz)."""
    L = m.sqrt(dx * dx + dy * dy + dz * dz)
    ux, uy = -dy / max(L, 1e-6), dx / max(L, 1e-6)
    pts = [(x, y, z), (x + dx * .5 + ux * w, y + dy * .5 + uy * w, z + dz * .5), (x + dx, y + dy, z + dz),
           (x + dx * .5 - ux * w, y + dy * .5 - uy * w, z + dz * .5)]
    mesh(pts, [(0, 1, 2, 3)], c, bonename)


def tusk(base, mid, tip, r, c=ivory, bonename=None):
    limb(base, mid, r, r * .7, c, bonename, 6)
    limb(mid, tip, r * .7, .006, c, bonename, 6)


def wheel_x(x, y, z, r, c_rim, c_spoke, c_hub, bonename=None, n=10, width=.07, axis='x'):
    """Spoked wheel; axle along X (default) or Y."""
    if axis == 'y':
        pts = [(x + r * m.cos(i * m.tau / n), y, z + r * m.sin(i * m.tau / n)) for i in range(n)]
    else:
        pts = [(x, y + r * m.cos(i * m.tau / n), z + r * m.sin(i * m.tau / n)) for i in range(n)]
    for i in range(n):
        limb(pts[i], pts[(i + 1) % n], width * .55, width * .55, c_rim, bonename, 5)
    for i in range(0, n, 2):
        limb((x, y, z), pts[i], width * .22, width * .22, c_spoke, bonename, 4)
    ax = (width * .9, 0, 0) if axis == 'x' else (0, width * .9, 0)
    limb((x - ax[0], y - ax[1], z), (x + ax[0], y + ax[1], z), width * .75, width * .75, c_hub, bonename, 8)


# ===================================================================================================
# KARRNATH BUILDINGS
# ===================================================================================================
start('siege_laboratory')  # T3 — produces Obsidian Artillery
foundation(w=1.18, d=.98)
box(0, .22, .21, 1.34, 1.0, .74, stone)
frustum(0, .22, .95, .8, .62, .3, .5, .38, roof, 4, angle=m.pi / 4)
crenellations(0, .22, .95, 1.3, .96, trim, .1, .2)
# observatory dome, rear-right, with a sighting slot
frustum(.36, .38, .95, .36, .36, .14, .36, .36, trim, 10)
frustum(.36, .38, 1.09, .36, .36, .16, .3, .3, steel, 10)
frustum(.36, .38, 1.25, .3, .3, .13, .17, .17, steel, 10)
frustum(.36, .38, 1.38, .17, .17, .06, .02, .02, edge, 10)
box(.36, .07, 1.12, .07, .05, .26, dark)
limb((.36, .38, 1.24), (.18, -.02, 1.52), .045, .035, obsidian)  # spotting scope
limb((.18, -.02, 1.52), (.15, -.08, 1.56), .055, .055, cyan)
# smokestack, rear-left, banded
limb((-.48, .55, .9), (-.48, .55, 1.72), .12, .1, roof, None, 8)
for z in (1.1, 1.38, 1.62):
    limb((-.48, .55, z), (-.48, .55, z + .05), .135, .13, trim, None, 8)
limb((-.48, .55, 1.72), (-.48, .55, 1.78), .1, .12, soot, None, 8)
# test cannon on its proving rack, front-left
box(-.42, -.62, .21, .5, .42, .14, dark)
for sx in (-1, 1):
    box(-.42 + sx * .2, -.6, .35, .06, .3, .2, edge)
limb((-.42, -.48, .5), (-.42, -1.08, .78), .13, .1, obsidian, None, 8)
for t in (.2, .55):
    a = (-.42, -.48 - .6 * t, .5 + .28 * t)
    limb(a, (a[0], a[1] - .06, a[2] + .028), .145, .145, cyan, None, 8)
limb((-.42, -1.06, .77), (-.42, -1.14, .81), .14, .15, edge, None, 8)
jewel(-.42, -.42, .62, .08, cyan)
# shell rack, front-right
for i, x in enumerate((.18, .34, .5)):
    frustum(x, -.66, .21, .07, .07, .22, .07, .07, obsidian, 8)
    frustum(x, -.66, .43, .07, .07, .09, .005, .005, cyan if i == 1 else brass, 8)
box(.34, -.66, .21, .5, .2, .05, darkwood)
# crane arm over the yard with a hanging crystal shell
limb((.6, -.1, .95), (.6, -.1, 1.45), .05, .045, edge)
limb((.6, -.1, 1.42), (.1, -.62, 1.45), .04, .035, edge)
limb((.1, -.62, 1.44), (.1, -.62, 1.08), .012, .012, dark)
gem(.1, -.62, .93, .1, .17, ice)
# front door + banners + sigil
box(0, -.29, .23, .38, .1, .52, roof); box(0, -.32, .72, .46, .12, .09, trim)
banner(-.3, -.32, .6); banner(.3, -.32, .6)
jewel(0, -.33, .9, .09, ice)
finish()

start('prototype_vault')  # T3 — produces Rhodar Colossus
foundation(w=1.2, d=1.0)
frustum(0, .12, .21, .82, .72, .95, .72, .62, stone, 4, angle=m.pi / 4)
frustum(0, .12, 1.16, .74, .64, .1, .74, .64, trim, 4, angle=m.pi / 4)
crenellations(0, .12, 1.26, 1.0, .86, trim, .11, .2)
# sloped buttresses on the four corners
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * .58, .12 + sy * .5
        frustum(x, y, .21, .2, .2, .72, .1, .1, roof, 4, angle=m.pi / 4)
        frustum(x, y, .93, .1, .1, .35, .015, .015, edge, 4, angle=m.pi / 4)
# the great sealed door with a glowing seam and a Cannith gear
box(0, -.33, .21, .62, .08, .84, dark)
box(0, -.38, .23, .03, .02, .78, cyan)
limb((0, -.36, .66), (0, -.43, .66), .25, .25, brass, None, 12)
limb((0, -.42, .66), (0, -.46, .66), .15, .15, steel, None, 12)
for i in range(8):
    a = i * m.tau / 8
    box(.29 * m.cos(a), -.39, .64 + .29 * m.sin(a), .07, .06, .07, brass)
jewel(0, -.47, .66, .07, cyan)
# chains crossing the door
for sx in (-1, 1):
    for k in range(5):
        t0 = k / 5; t1 = (k + .8) / 5
        p0 = (sx * (.3 - .6 * t0), -.43, .98 - .62 * t0); p1 = (sx * (.3 - .6 * t1), -.43, .98 - .62 * t1)
        limb(p0, p1, .025, .025, edge, None, 4)
# side vents with ember glow
for sx in (-1, 1):
    for k in range(3):
        box(sx * .63, .02 + k * .2, .55, .04, .12, .05, ember)
# roof: power coils and a large core crystal
for sx in (-1, 1):
    limb((sx * .3, .12, 1.26), (sx * .3, .12, 1.56), .07, .07, brass)
    for k in range(3):
        limb((sx * .3, .12, 1.3 + k * .08), (sx * .3, .12, 1.34 + k * .08), .1, .1, edge)
    limb((sx * .3, .12, 1.56), (0, .12, 1.72), .02, .02, cyan, None, 4)
frustum(0, .12, 1.26, .22, .22, .12, .16, .16, roof, 8)
jewel(0, .12, 1.68, .22, ice)
banner(-.45, -.36, .62); banner(.45, -.36, .62)
finish()

start('ashen_refinery')  # income — renders the dead into ash and coin
foundation(w=1.12, d=.94)
frustum(-.08, .18, .21, .58, .5, .72, .44, .38, stone, 8, angle=m.pi / 8)
frustum(-.08, .18, .93, .44, .38, .08, .44, .38, trim, 8, angle=m.pi / 8)
# firebox mouth
box(-.08, -.26, .24, .42, .1, .34, roof)
box(-.08, -.3, .27, .32, .06, .24, ember)
box(-.08, -.32, .3, .2, .04, .14, molten)
limb((-.32, -.32, .58), (.16, -.32, .58), .04, .04, edge)
# twin chimneys with embers
for x, h in ((-.32, 1.75), (.16, 1.55)):
    limb((x, .32, .93), (x, .32, h), .11, .09, roof, None, 8)
    limb((x, .32, h - .3), (x, .32, h - .26), .125, .12, trim, None, 8)
    limb((x, .32, h), (x, .32, h + .06), .09, .11, soot, None, 8)
    gem(x, .32, h + .02, .06, .1, ember)
# crucible on a frame, right
for sx in (-1, 1):
    limb((.62 + sx * .17, -.05, .21), (.62 + sx * .17, -.05, .72), .03, .03, edge)
limb((.45, -.05, .72), (.79, -.05, .72), .03, .03, edge)
frustum(.62, -.05, .38, .1, .1, .22, .2, .2, gold, 8)
frustum(.62, -.05, .6, .17, .17, .02, .17, .17, molten, 8)
limb((.48, -.1, .55), (.25, -.35, .32), .03, .02, gold)  # pour spout
# ash heaps and bone piles, left
for x, y, r in ((-.75, -.45, .22), (-.6, -.7, .16)):
    frustum(x, y, .2, r, r, r * .7, .02, .02, ash, 7)
for k in range(4):
    a = k * 1.3
    limb((-.72 + .1 * m.cos(a), -.45 + .1 * m.sin(a), .25), (-.72 + .25 * m.cos(a), -.45 + .22 * m.sin(a), .38), .025, .02, bone, None, 5)
skull(-.75, -.48, .4, .8)
# coin chest at the front
box(.3, -.6, .21, .3, .2, .16, darkwood); box(.3, -.6, .37, .32, .22, .04, gold)
for k in range(3):
    frustum(.22 + k * .08, -.6, .41, .04, .04, .02, .04, .04, molten, 6)
banner(-.45, -.18, .55)
finish()

start('nexus_core')  # Keystone — Overclock
foundation(w=1.15, d=1.15)
frustum(0, 0, .21, .78, .78, .14, .66, .66, stone, 8, angle=m.pi / 8)
frustum(0, 0, .35, .66, .66, .1, .5, .5, trim, 8, angle=m.pi / 8)
# tapered pylon
frustum(0, 0, .45, .3, .3, 1.05, .14, .14, steel, 4, angle=m.pi / 4)
for k in range(4):
    z = .6 + k * .22
    frustum(0, 0, z, .28 - k * .035, .28 - k * .035, .05, .27 - k * .035, .27 - k * .035, cyan if k % 2 else edge, 4, angle=m.pi / 4)
# three conductor arms with emitter tips
for i in range(3):
    a = i * m.tau / 3 + m.pi / 2
    x, y = .58 * m.cos(a), .58 * m.sin(a)
    box(x, y, .35, .2, .2, .1, roof)
    limb((x, y, .45), (x * .9, y * .9, 1.1), .06, .045, edge)
    limb((x * .9, y * .9, 1.1), (x * .55, y * .55, 1.42), .045, .03, edge)
    jewel(x * .55, y * .55, 1.47, .07, cyan)
    limb((x * .55, y * .55, 1.47), (0, 0, 1.68), .012, .012, cyan, None, 4)
# floating core crystal with a halo of rings (animated on a 'core' bone)
jewel(0, 0, 1.72, .26, ice, 'core')
ring(0, 0, 1.66, .42, .05, .05, brass, 16, 'core')
for i in range(4):
    a = i * m.tau / 4
    gem(.42 * m.cos(a), .42 * m.sin(a), 1.62, .05, .14, cyan, 'core')
banner(0, -.54, .48, red, .3, .3)
for k in range(8):
    a = k * m.tau / 8 + m.pi / 8
    box(1.0 * m.cos(a), 1.0 * m.sin(a), .21, .1, .1, .08, trim)
A.bones({'base': ((0, 0, 0), (0, 0, 1.4), None), 'core': ((0, 0, 1.72), (0, 0, 2.0), 'base')})
finish([('idle', 90, lambda n, t: (0, 0, m.tau * t if n == 'core' else 0))])

# ===================================================================================================
# TALENTA BUILDINGS
# ===================================================================================================
start('thunder_roost')  # T3 — produces Storm Riders
frustum(0, 0, 0, 1.05, .92, .14, .98, .86, grass, 8, angle=m.pi / 8)
frustum(0, 0, .14, .98, .86, .05, .92, .8, sand, 8, angle=m.pi / 8)
# carved roost pole with coloured bands
limb((0, .1, .16), (0, .1, 1.55), .17, .13, wood, None, 8)
for k, c in enumerate((feather_red, teal, cloth, feather_red)):
    z = .45 + k * .26
    limb((0, .1, z), (0, .1, z + .07), .175 - k * .01, .17 - k * .01, c, None, 8)
box(0, -.04, 1.0, .16, .06, .16, ivory)  # carved face
box(0, -.075, 1.04, .1, .02, .03, dark)
# braces
for i in range(3):
    a = i * m.tau / 3 + .4
    limb((.6 * m.cos(a), .1 + .6 * m.sin(a), .16), (.12 * m.cos(a), .1 + .12 * m.sin(a), 1.25), .045, .04, darkwood)
# nest platform
frustum(0, .1, 1.5, .4, .4, .1, .62, .62, darkwood, 10)
frustum(0, .1, 1.6, .62, .62, .08, .58, .58, sand, 10)
for i in range(14):  # twig rim
    a = i * m.tau / 14
    limb((.58 * m.cos(a), .1 + .58 * m.sin(a), 1.62), (.66 * m.cos(a + .45), .1 + .66 * m.sin(a + .45), 1.76), .03, .02, wood, None, 4)
for x, y, c in ((-.14, .18, ivory), (.12, .02, 'd9e6e8')):
    frustum(x, y, 1.66, .07, .07, .1, .1, .1, c, 8); frustum(x, y, 1.76, .1, .1, .1, .02, .02, c, 8)
# storm-catcher spikes and feathers
for i in range(4):
    a = i * m.tau / 4 + .8
    x, y = .5 * m.cos(a), .1 + .5 * m.sin(a)
    spike((x, y, 1.68), (x * 1.5, y * 1.4 + .02, 2.08), .04, ivory)
    gem(x * 1.5, y * 1.4 + .02, 2.08, .05, .13, storm)
    feather(x * 1.1, y * 1.05, 1.7, x * .4, y * .3, .35, teal if i % 2 else feather_red, .06)
# ladder
for sx in (-1, 1):
    limb((sx * .1, -.38, .18), (sx * .1, -.2, 1.55), .02, .02, wood, None, 4)
for k in range(6):
    t = (k + .5) / 6
    limb((-.1, -.38 + .18 * t, .18 + 1.37 * t), (.1, -.38 + .18 * t, .18 + 1.37 * t), .015, .015, cloth, None, 4)
# ground: feed trough + small hide shelter
tent(.55, -.35, .22, .2, .45, hide)
box(-.6, -.35, .19, .36, .16, .1, darkwood)
frustum(-.6, -.35, .29, .14, .06, .02, .14, .06, '6aa0b8', 4, angle=m.pi / 4)
finish()

start('great_beast_reserve')  # T3 — houses the Tyrant Beast
frustum(0, 0, 0, 1.15, .98, .14, 1.08, .92, grass, 8, angle=m.pi / 8)
frustum(0, 0, .14, 1.08, .92, .04, 1.02, .86, sand, 8, angle=m.pi / 8)
# heavy log palisade, open at the front for the skull gate
for x1, y1, x2, y2, n in ((-.9, -.55, -.9, .72, 7), (.9, -.55, .9, .72, 7), (-.9, .72, .9, .72, 9)):
    for i in range(n):
        t = i / (n - 1)
        stake(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, .62, .085)
    limb((x1, y1, .45), (x2, y2, .45), .04, .04, darkwood, None, 5)
for sx in (-1, 1):
    for i in range(3):
        stake(sx * (.9 - i * .16), -.62, .62, .085)
# hide-roofed beast house at the back
tent(0, .32, .62, .34, .98, hide)
box(0, .02, .18, .36, .05, .44, darkwood)
# the giant skull gate
for sx in (-1, 1):
    limb((sx * .36, -.66, .16), (sx * .32, -.66, .98), .1, .08, darkwood, None, 6)
frustum(0, -.7, .86, .34, .24, .22, .28, .2, ivory, 8)  # cranium
frustum(0, -.84, .78, .22, .14, .18, .18, .12, ivory, 8)  # snout
for sx in (-1, 1):
    box(sx * .14, -.92, .95, .09, .05, .07, dark)  # eye sockets
    tusk((sx * .26, -.72, 1.02), (sx * .48, -.78, 1.2), (sx * .5, -.95, 1.38), .06)  # brow horns
for i in range(6):  # teeth
    x = -.15 + i * .06
    spike((x, -.96, .8), (x, -.99, .68), .02, 'f2ead2', None, 4)
# meat rack + water trough inside
limb((.5, -.2, .18), (.5, -.2, .62), .025, .025, wood, None, 4)
limb((.72, -.2, .18), (.72, -.2, .62), .025, .025, wood, None, 4)
limb((.48, -.2, .6), (.74, -.2, .6), .02, .02, wood, None, 4)
for k in range(2):
    limb((.56 + k * .1, -.2, .6), (.56 + k * .1, -.2, .44), .045, .035, clay, None, 6)
box(-.55, -.25, .18, .32, .14, .1, darkwood); box(-.55, -.25, .27, .26, .09, .02, '6aa0b8')
# great rib arch over the house
for k in range(3):
    y = .12 + k * .22
    for sx in (-1, 1):
        tusk((sx * .7, y, .18), (sx * .62, y, .82), (sx * .1, y, 1.22), .05)
finish()

start('trade_encampment')  # income — Talenta caravan market
frustum(0, 0, 0, 1.1, .92, .12, 1.04, .86, grass, 8, angle=m.pi / 8)
frustum(0, 0, .12, 1.04, .86, .04, .98, .8, sand, 8, angle=m.pi / 8)
round_tent(-.5, .32, .36, .85, cloth, hide)
tent(.42, .42, .3, .26, .62, hide)
# covered wagon
box(.2, -.32, .3, .72, .38, .14, wood)
for sx in (-1, 1):
    for sy in (-1, 1):
        wheel_x(.2 + sx * .25, -.32 + sy * .21, .2, .16, darkwood, wood, ivory, None, 8, .06, 'y')
for k in range(4):
    x = -.1 + k * .2
    pts = [(x, -.32 + .19 * m.cos(a), .44 + .3 * m.sin(a)) for a in [i * m.pi / 6 for i in range(7)]]
    for i in range(6):
        limb(pts[i], pts[i + 1], .016, .016, darkwood, None, 4)
mesh([(-.16, -.13, .44), (.56, -.13, .44), (.56, -.32, .76), (-.16, -.32, .76)], [(0, 1, 2, 3)], 'efe0bc')
mesh([(-.16, -.51, .44), (-.16, -.32, .76), (.56, -.32, .76), (.56, -.51, .44)], [(0, 1, 2, 3)], 'efe0bc')
limb((-.16, -.32, .36), (-.56, -.32, .28), .025, .025, darkwood, None, 4)  # tongue
# market awning with striped cloth
for x, y in ((-.82, -.3), (-.82, -.72), (-.32, -.3), (-.32, -.72)):
    limb((x, y, .16), (x, y, .62), .025, .025, wood, None, 4)
for k in range(4):
    x0 = -.86 + k * .14
    mesh([(x0, -.26, .66), (x0 + .14, -.26, .66), (x0 + .14, -.76, .56), (x0, -.76, .56)], [(0, 1, 2, 3)], feather_red if k % 2 else cloth)
box(-.57, -.5, .16, .42, .24, .22, darkwood)
for k, c in enumerate((teal, molten, clay)):
    frustum(-.7 + k * .13, -.5, .38, .05, .05, .07, .045, .045, c, 6)
# crates, sacks, coin pile
for x, y, s in ((.72, -.05, .2), (.82, -.28, .16), (.72, -.24, .14)):
    box(x, y, .16, s, s, s, wood)
    box(x, y - s / 2 - .005, .16 + s * .45, s * .9, .01, .02, darkwood)
for x, y in ((.6, .05), (.48, .1)):
    frustum(x, y, .16, .07, .07, .1, .085, .085, cloth, 7); frustum(x, y, .26, .085, .085, .06, .02, .02, cloth, 7)
frustum(.1, -.7, .16, .1, .1, .05, .02, .02, molten, 8)
# campfire
for i in range(5):
    a = i * m.tau / 5
    box(.02 + .1 * m.cos(a), .15 + .1 * m.sin(a), .16, .05, .05, .04, ash)
gem(.02, .15, .17, .06, .14, ember)
finish()

start('worm_shrine')  # Keystone — Sandworm Emergence
frustum(0, 0, 0, 1.12, 1.12, .12, 1.06, 1.06, sanddark, 10)
frustum(0, 0, .12, 1.06, 1.06, .1, .8, .8, sand, 10)
frustum(0, 0, .22, .6, .6, .06, .52, .52, sanddark, 10)  # the pit rim
# ring of standing stones with jade glyphs
for i in range(7):
    a = i * m.tau / 7 + .2
    x, y = .9 * m.cos(a), .9 * m.sin(a)
    if y < -.6 and abs(x) < .4:
        continue
    frustum(x, y, .15, .1, .08, .46, .07, .06, sanddark, 5, angle=a)
    box(x * 1.02, y * 1.02, .4, .06, .06, .08, jade)
# the worm bursting from the pit: segments on a rising curve
pts = []
for k in range(9):
    t = k / 8
    pts.append((.0 + .2 * m.sin(t * 2.2), .25 - .62 * t, .2 + 1.55 * m.sin(t * m.pi * .66)))
for k in range(8):
    r = .36 - k * .01
    limb(pts[k], pts[k + 1], r, r - .012, 'b98a5a' if k % 2 else 'a07448', None, 10)
    limb(pts[k + 1], (pts[k + 1][0], pts[k + 1][1] + .01, pts[k + 1][2] - .01), r + .02, r + .02, '6f4d32', None, 10)
# mouth: flared ring of teeth facing forward/down
hx, hy, hz = pts[-1]
limb((hx, hy, hz), (hx, hy - .2, hz - .16), .3, .44, 'c9946a', None, 12)
limb((hx, hy - .16, hz - .13), (hx, hy - .21, hz - .17), .36, .36, 'a85f45', None, 12)
for i in range(12):
    a = i * m.tau / 12
    bx, bz = .36 * m.cos(a), .36 * m.sin(a)
    spike((hx + bx, hy - .2, hz - .16 + bz * .8), (hx + bx * .3, hy - .36, hz - .28 + bz * .25), .045, 'f2ead2', None, 4)
limb((hx, hy - .1, hz - .08), (hx, hy - .15, hz - .12), .22, .22, '2a1a16', None, 12)
# offerings and totems
for sx in (-1, 1):
    limb((sx * .55, -.65, .2), (sx * .55, -.65, .95), .05, .045, wood, None, 6)
    tusk((sx * .55, -.65, .95), (sx * .7, -.7, 1.05), (sx * .78, -.62, 1.22), .035)
    tusk((sx * .55, -.65, .95), (sx * .4, -.7, 1.05), (sx * .33, -.62, 1.22), .035)
    gem(sx * .55, -.65, 1.0, .07, .18, jade)
    feather(sx * .55, -.66, .82, sx * .12, -.05, -.25, teal, .04)
finish()

# ===================================================================================================
# MAP STRUCTURES
# ===================================================================================================
start('nexus_karrnath')
foundation(w=1.25, d=1.25)
frustum(0, 0, .21, 1.0, 1.0, .16, .92, .92, stone, 8, angle=m.pi / 8)
frustum(0, 0, .37, .82, .82, .62, .74, .74, stone, 8, angle=m.pi / 8)
frustum(0, 0, .99, .76, .76, .07, .76, .76, trim, 8, angle=m.pi / 8)
for i in range(16):  # parapet
    a = i * m.tau / 16
    box(.74 * m.cos(a), .74 * m.sin(a), 1.06, .12, .12, .12, trim)
frustum(0, 0, 1.06, .52, .52, .55, .44, .44, steel, 8, angle=m.pi / 8)
frustum(0, 0, 1.61, .48, .48, .07, .48, .48, edge, 8, angle=m.pi / 8)
frustum(0, 0, 1.68, .36, .36, .22, .2, .2, roof, 8, angle=m.pi / 8)
# four corner towers with spires and banners
for i in range(4):
    a = i * m.tau / 4 + m.pi / 4
    x, y = .9 * m.cos(a), .9 * m.sin(a)
    frustum(x, y, .21, .24, .24, 1.15, .2, .2, stone, 8, angle=m.pi / 8)
    frustum(x, y, 1.36, .25, .25, .07, .25, .25, trim, 8, angle=m.pi / 8)
    frustum(x, y, 1.43, .25, .25, .5, .01, .01, roof, 8, angle=m.pi / 8)
    banner(x, y - .26, .78, red, .2, .38) if y < 0 else None
# gatehouse
box(0, -.84, .21, .5, .24, .66, stone); box(0, -.97, .21, .3, .04, .48, dark)
for k in range(4):
    box(-.105 + k * .07, -1.0, .23, .018, .02, .44, edge)
box(0, -.86, .87, .58, .3, .08, trim)
skull(0, -1.0, .73, 1.1)
# the soul crystal held in bone ribs
for i in range(6):
    a = i * m.tau / 6
    tusk((.26 * m.cos(a), .26 * m.sin(a), 1.88), (.36 * m.cos(a), .36 * m.sin(a), 2.15), (.16 * m.cos(a), .16 * m.sin(a), 2.5), .05, bone, 'core')
jewel(0, 0, 2.3, .3, ice, 'core')
for sx in (-1, 1):
    banner(sx * .42, -.8, .55, red, .22, .4)
A.bones({'base': ((0, 0, 0), (0, 0, 1.8), None), 'core': ((0, 0, 2.2), (0, 0, 2.6), 'base')})
finish([('idle', 120, lambda n, t: (0, 0, m.tau * t if n == 'core' else 0))])

start('nexus_talenta')
frustum(0, 0, 0, 1.3, 1.3, .14, 1.22, 1.22, grass, 10)
frustum(0, 0, .14, 1.22, 1.22, .18, 1.0, 1.0, sand, 10)  # mound
# palisade ring with a front opening
for i in range(22):
    a = i * m.tau / 22
    x, y = 1.06 * m.cos(a), 1.06 * m.sin(a)
    if y < -.85 and abs(x) < .35:
        continue
    stake(x, y, .42, .07, wood, ivory, .12)
# great longhouse
round_tent(0, .12, .66, 1.25, cloth, hide, .32)
for i in range(5):
    a = i * m.tau / 5 + .3
    feather(.5 * m.cos(a), .12 + .5 * m.sin(a), 1.0, .12 * m.cos(a), .12 * m.sin(a), -.25, teal if i % 2 else feather_red, .05)
# huge dinosaur skull over the door
frustum(0, -.56, .52, .26, .2, .2, .22, .16, ivory, 8)
frustum(0, -.7, .48, .16, .12, .16, .13, .1, ivory, 8)
for sx in (-1, 1):
    box(sx * .1, -.74, .62, .07, .04, .06, dark)
    tusk((sx * .2, -.58, .7), (sx * .38, -.66, .84), (sx * .4, -.8, 1.0), .05)
spike((0, -.76, .64), (0, -.92, .78), .04, 'f2ead2')
box(0, -.58, .32, .26, .06, .22, darkwood)
# tusks cradling the clan crystal on top
for i in range(4):
    a = i * m.tau / 4 + m.pi / 4
    tusk((.1 * m.cos(a), .12 + .1 * m.sin(a), 1.5), (.3 * m.cos(a), .12 + .3 * m.sin(a), 1.75), (.12 * m.cos(a), .12 + .12 * m.sin(a), 2.05), .045, ivory, 'core')
jewel(0, .12, 1.88, .26, jade, 'core')
# side tents, drums, totems
for sx in (-1, 1):
    tent(sx * .78, .38, .2, .18, .5, hide)
    limb((sx * .55, -.75, .3), (sx * .55, -.75, 1.15), .06, .05, wood, None, 6)
    for k, c in enumerate((feather_red, teal, cloth)):
        limb((sx * .55, -.75, .55 + k * .18), (sx * .55, -.75, .6 + k * .18), .07, .065, c, None, 6)
    gem(sx * .55, -.75, 1.15, .08, .2, jade)
frustum(.62, -.35, .3, .1, .1, .14, .1, .1, clay, 8); frustum(.62, -.35, .44, .1, .1, .02, .1, .1, cloth, 8)
A.bones({'base': ((0, 0, 0), (0, 0, 1.5), None), 'core': ((0, .12, 1.85), (0, .12, 2.1), 'base')})
finish([('idle', 120, lambda n, t: (0, 0, m.tau * t if n == 'core' else 0))])

# Gates span X in [-2, 2] (the lane), thickness along Y. The client scales them by width.
start('gate_karrnath')
for sx in (-1, 1):  # flanking towers
    x = sx * 1.72
    frustum(x, 0, 0, .38, .38, 1.5, .32, .32, stone, 8, angle=m.pi / 8)
    frustum(x, 0, 1.5, .38, .38, .08, .38, .38, trim, 8, angle=m.pi / 8)
    frustum(x, 0, 1.58, .36, .36, .6, .01, .01, roof, 8, angle=m.pi / 8)
    banner(x, -.38, .7, red, .28, .5)
for sx in (-1, 1):  # wall sections
    box(sx * .87, 0, 0, 1.0, .5, 1.12, stone)
    box(sx * .87, 0, 1.12, 1.04, .56, .06, trim)
    for k in range(4):
        box(sx * (.5 + k * .25), -.2, 1.18, .12, .12, .14, trim)
        box(sx * (.5 + k * .25), .2, 1.18, .12, .12, .14, trim)
# gatehouse arch with portcullis
box(0, 0, 0, .78, .62, 1.38, stone)
box(0, -.3, 0, .52, .04, .92, dark)
for k in range(5):
    box(-.2 + k * .1, -.33, .02, .025, .025, .88, edge)
for k in range(4):
    box(0, -.33, .15 + k * .22, .5, .025, .025, edge)
box(0, 0, 1.38, .86, .7, .08, trim)
crenellations(0, 0, 1.46, .8, .64, trim, .11, .2)
skull(0, -.33, 1.08, 1.2)
jewel(0, 0, 1.68, .14, ice)
finish()

start('gate_talenta')
for row, y in enumerate((0, .24)):  # double palisade, staggered
    for i in range(14):
        x = -1.55 + i * .24 + row * .12
        if abs(x) < .45 or abs(x) > 1.62:
            continue
        h = 1.05 + .12 * ((i * 7 + row) % 3) - row * .12
        frustum(x, y, 0, .13, .13, h, .12, .12, wood if (i + row) % 2 else darkwood, 7)
        frustum(x, y, h, .12, .12, .2, .005, .005, ivory, 7)
for sx in (-1, 1):
    limb((sx * 1.6, -.15, .35), (sx * .45, -.15, .35), .05, .05, darkwood, None, 5)
    limb((sx * 1.6, -.15, .8), (sx * .45, -.15, .8), .05, .05, darkwood, None, 5)
    box(sx * 1.02, .5, .62, 1.15, .3, .05, darkwood)  # fighting walkway behind
    for k in range(3):
        limb((sx * (.6 + k * .4), .6, 0), (sx * (.6 + k * .4), .6, .62), .035, .035, wood, None, 5)
    # round log bastion with a hide roof at each end of the wall
    bx = sx * 1.95
    for i in range(10):
        a = i * m.tau / 10
        frustum(bx + .4 * m.cos(a), .12 + .4 * m.sin(a), 0, .1, .1, 1.3, .09, .09, wood if i % 2 else darkwood, 6)
    frustum(bx, .12, 1.25, .46, .46, .07, .5, .5, darkwood, 10)
    frustum(bx, .12, 1.32, .54, .54, .42, .03, .03, hide, 10)
    for i in range(10):
        a = i * m.tau / 10
        limb((bx + .54 * m.cos(a), .12 + .54 * m.sin(a), 1.33), (bx, .12, 1.8), .02, .016, darkwood, None, 4)
    for k, c in enumerate((feather_red, teal)):
        limb((bx, .12, .45 + k * .3), (bx, .12, .5 + k * .3), .5, .5, c, None, 10)
    gem(bx, .12, 1.76, .06, .18, jade)
    tusk((bx + sx * .3, -.25, 1.35), (bx + sx * .5, -.42, 1.4), (bx + sx * .55, -.55, 1.6), .04)
# gate posts crowned with horned skulls
for sx in (-1, 1):
    x = sx * .5
    limb((x, 0, 0), (x, 0, 1.75), .17, .14, darkwood, None, 8)
    for k, c in enumerate((feather_red, teal)):
        limb((x, 0, .9 + k * .3), (x, 0, .97 + k * .3), .18, .17, c, None, 8)
    frustum(x, -.02, 1.75, .14, .12, .14, .12, .1, ivory, 8)
    tusk((x - .1, -.02, 1.85), (x - .22, -.05, 1.98), (x - .2, -.15, 2.14), .035)
    tusk((x + .1, -.02, 1.85), (x + .22, -.05, 1.98), (x + .2, -.15, 2.14), .035)
    box(x, -.14, 1.8, .14, .04, .05, dark)
# log doors with cross-bracing and hide shield
for sx in (-1, 1):
    for k in range(3):
        x = sx * (.08 + k * .12)
        frustum(x, 0, 0, .065, .065, 1.15, .06, .06, wood, 6)
    limb((sx * .04, -.08, .2), (sx * .36, -.08, .95), .03, .03, darkwood, None, 4)
limb((-.4, -.09, .6), (.4, -.09, .6), .035, .035, darkwood, None, 4)
limb((0, -.1, .72), (0, -.16, .72), .2, .2, hide, None, 10)
limb((0, -.16, .72), (0, -.18, .72), .08, .08, jade, None, 6)
feather(-.45, -.18, 1.35, -.05, -.02, -.35, teal, .05)
feather(.45, -.18, 1.35, .05, -.02, -.35, feather_red, .05)
finish()

start('tower_karrnath')
foundation(w=.62, d=.62)
frustum(0, 0, .21, .42, .42, 1.6, .34, .34, stone, 8, angle=m.pi / 8)
for z in (.7, 1.25):
    frustum(0, 0, z, .42 - (z - .21) * .05, .42 - (z - .21) * .05, .05, .41 - (z - .21) * .05, .41 - (z - .21) * .05, trim, 8, angle=m.pi / 8)
box(0, -.37, .95, .06, .04, .22, cyan); box(0, -.37, .5, .2, .05, .3, dark)
frustum(0, 0, 1.81, .38, .38, .12, .48, .48, trim, 8, angle=m.pi / 8)
for i in range(8):
    a = i * m.tau / 8 + m.pi / 8
    box(.44 * m.cos(a), .44 * m.sin(a), 1.93, .13, .13, .14, trim)
# crystal ballista on a swivel ('head' bone)
frustum(0, 0, 1.93, .2, .2, .12, .18, .18, roof, 8, None, m.pi / 8)
box(0, 0, 2.05, .26, .36, .1, dark, 'head')
limb((0, .2, 2.12), (0, -.42, 2.12), .05, .04, obsidian, 'head')
for sx in (-1, 1):
    limb((0, -.16, 2.12), (sx * .32, -.02, 2.14), .035, .02, edge, 'head', 5)
    limb((sx * .32, -.02, 2.14), (0, .14, 2.12), .006, .006, bone, 'head', 3)
jewel(0, -.46, 2.12, .06, cyan, 'head')
jewel(0, .05, 2.3, .1, ice, 'head')
banner(0, -.4, 1.35, red, .24, .38)
A.bones({'base': ((0, 0, 0), (0, 0, 2.0), None), 'head': ((0, 0, 2.05), (0, 0, 2.4), 'base')})
finish([('idle', 120, lambda n, t: (0, 0, .5 * m.sin(m.tau * t) if n == 'head' else 0)),
        ('attack', 18, lambda n, t: (.12 * m.sin(m.pi * t) if n == 'head' else 0, 0, 0))])

start('tower_talenta')
frustum(0, 0, 0, .6, .6, .1, .55, .55, sand, 8)
for sx in (-1, 1):  # four splayed legs
    for sy in (-1, 1):
        limb((sx * .42, sy * .42, .08), (sx * .24, sy * .24, 1.55), .07, .055, wood, None, 6)
for z in (.5, 1.0):
    w = .42 - (z / 1.55) * .18
    for sx in (-1, 1):
        limb((sx * w, -w, z), (sx * w, w, z + .18), .03, .03, darkwood, None, 4)
        limb((-w, sx * w, z), (w, sx * w, z + .18), .03, .03, darkwood, None, 4)
frustum(0, 0, 1.52, .38, .38, .08, .4, .4, darkwood, 8)
for i in range(10):  # rail stakes
    a = i * m.tau / 10
    stake(.36 * m.cos(a), .36 * m.sin(a), .22, .03, wood, ivory, 1.6)
for sx in (-1, 1):
    for sy in (-1, 1):
        limb((sx * .28, sy * .28, 1.6), (sx * .28, sy * .28, 2.0), .025, .025, wood, None, 4)
frustum(0, 0, 1.98, .5, .5, .08, .46, .46, hide, 8)
frustum(0, 0, 2.06, .46, .46, .38, .02, .02, hide, 8)
for i in range(8):
    a = i * m.tau / 8
    limb((.47 * m.cos(a), .47 * m.sin(a), 2.0), (0, 0, 2.48), .018, .015, darkwood, None, 4)
# signal drum + horn on the platform, jade charm on top
frustum(.12, .1, 1.6, .1, .1, .16, .1, .1, clay, 8); frustum(.12, .1, 1.76, .1, .1, .02, .1, .1, cloth, 8)
tusk((-.15, -.1, 1.75), (-.3, -.25, 1.82), (-.28, -.42, 1.95), .04)
gem(0, 0, 2.44, .07, .2, jade)
feather(.46, -.1, 1.98, .08, -.04, -.32, teal, .05)
feather(-.46, .1, 1.98, -.08, .04, -.32, feather_red, .05)
finish()

start('manifest_anchor')
frustum(0, 0, 0, .95, .95, .12, .88, .88, slate, 6, angle=m.pi / 6)
frustum(0, 0, .12, .78, .78, .1, .64, .64, slatelight, 6, angle=m.pi / 6)
frustum(0, 0, .22, .46, .46, .1, .38, .38, slate, 6, angle=m.pi / 6)
for i in range(6):  # rune inlays
    a = i * m.tau / 6
    box(.72 * m.cos(a), .72 * m.sin(a), .2, .16, .05, .03, violet)
# obelisk
frustum(0, 0, .32, .16, .16, 1.0, .1, .1, slate, 4, angle=m.pi / 4)
for z in (.55, .85):
    box(0, -.14 + z * .02, z, .05, .03, .14, lilac)
jewel(0, 0, 1.5, .2, violet, 'core')
# fractured shards orbiting on the 'core' bone
for i in range(5):
    a = i * m.tau / 5
    r = .6
    gem(r * m.cos(a), r * m.sin(a), .9 + .18 * m.sin(i * 2.1), .07 + .02 * (i % 2), .26, lilac if i % 2 else violet, 'core')
for i in range(3):
    a = i * m.tau / 3 + .5
    frustum(.95 * m.cos(a), .95 * m.sin(a), .1, .12, .1, .5, .07, .06, slatelight, 5, None, a)
    gem(.95 * m.cos(a), .95 * m.sin(a), .6, .06, .16, violet)
A.bones({'base': ((0, 0, 0), (0, 0, 1.0), None), 'core': ((0, 0, 1.0), (0, 0, 1.6), 'base')})
finish([('idle', 150, lambda n, t: (0, 0, m.tau * t if n == 'core' else 0))])

# ===================================================================================================
# UNITS
# ===================================================================================================
start('obsidian_artillery')  # Karrnath T3 siege: obsidian mortar on a bone-spoked carriage, undead loader
spec = {'root': ((0, 0, .45), (0, 0, .7), None),
        'barrel': ((0, -.05, .78), (0, -.6, 1.05), 'root'),
        'wheel.L': ((.5, .05, .38), (.7, .05, .38), 'root'), 'wheel.R': ((-.5, .05, .38), (-.7, .05, .38), 'root'),
        'crew': ((-.62, .6, .05), (-.62, .6, .9), 'root'), 'crewarm': ((-.62, .5, .8), (-.4, .2, .8), 'crew')}
box(0, .1, .3, .7, .95, .18, steel, 'root')
box(0, .1, .48, .56, .7, .08, dark, 'root')
limb((0, .55, .35), (0, 1.05, .06), .07, .05, roof, 'root')  # trail
box(0, 1.05, .02, .22, .16, .08, edge, 'root')
for sx in (-1, 1):
    box(sx * .25, -.1, .56, .08, .4, .26, edge, 'root')  # trunnion cheeks
    limb((sx * .42, .05, .38), (sx * .55, .05, .38), .04, .04, dark, 'root', 6)
skull(0, -.42, .37, 1.0, bone, -1, 'root')
banner(.3, .5, .55, red, .2, .3)
limb((.3, .52, .5), (.3, .52, 1.1), .015, .015, dark, 'root', 4)
# barrel: squat obsidian mortar with cyan rune bands, glowing breech
limb((0, .15, .72), (0, -.5, 1.24), .22, .17, obsidian, 'barrel', 10)
for t in (.15, .5, .82):
    a = (0, .15 - .65 * t, .72 + .52 * t)
    limb(a, (0, a[1] - .04, a[2] + .032), .225 - .045 * t, .225 - .045 * t, cyan if t == .5 else edge, 'barrel', 10)
limb((0, -.49, 1.23), (0, -.59, 1.31), .2, .23, edge, 'barrel', 10)
limb((0, -.58, 1.305), (0, -.6, 1.322), .15, .15, '0c0b10', 'barrel', 10)
jewel(0, .26, .84, .12, cyan, 'barrel')
for sx in (-1, 1):
    limb((sx * .2, -.1, .95), (sx * .34, .12, 1.2), .03, .004, bone, 'barrel', 5)  # bone vanes
for sx, nm in ((1, 'wheel.L'), (-1, 'wheel.R')):
    wheel_x(sx * .56, .05, .38, .34, roof, bone, edge, nm, 10, .07)
# skeletal loader at the rear-left with a rammer
c = 'crew'
limb((-.68, .62, .05), (-.66, .6, .42), .045, .035, bone, c, 5); limb((-.56, .62, .05), (-.58, .6, .42), .045, .035, bone, c, 5)
frustum(-.62, .6, .4, .13, .09, .3, .15, .1, dark, 6, c)  # tabard
box(-.62, .55, .48, .2, .02, .2, red, c)
for k in range(3):
    limb((-.72, .6, .5 + k * .07), (-.52, .6, .5 + k * .07), .016, .016, bone, c, 4)
skull(-.62, .6, .78, 1.0, bone, -1, c)
frustum(-.62, .6, .9, .12, .12, .06, .09, .09, steel, 8, c)
box(-.6, .535, .855, .13, .015, .02, cyan, c)
limb((-.62, .55, .74), (-.42, .25, .78), .03, .025, bone, 'crewarm', 5)
limb((-.42, .25, .78), (-.42, -.25, .9), .025, .025, darkwood, 'crewarm', 4)
limb((-.42, -.25, .9), (-.42, -.32, .92), .05, .05, edge, 'crewarm', 6)
A.bones(spec)


def artillery(n, t, mode):
    p = m.sin(m.tau * t); h = m.sin(m.pi * t)
    if mode == 'run':
        if n.startswith('wheel'):
            return (m.tau * t, 0, 0)
        if n == 'crew':
            return (.12 * p, 0, 0)
        return (.025 * p if n == 'root' else 0, 0, 0)
    if mode == 'attack':
        k = max(0.0, 1 - t * 2.2)  # sharp recoil then settle
        return {'barrel': (-.28 * k - .05 * h, 0, 0), 'root': (.06 * k, 0, 0), 'crewarm': (-.5 * h, 0, .3 * h),
                'crew': (.1 * h, 0, 0)}.get(n, (0, 0, 0))
    return {'barrel': (.03 * p, 0, 0), 'crew': (.04 * p, 0, .06 * p)}.get(n, (0, 0, 0))


finish([(nm, d, lambda b, t, nm=nm: artillery(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 30)]])

start('tribal_mender')  # Talenta T2 support: halfling shaman with a raptor-skull mask and spirit staff
spec = {'root': ((0, 0, .5), (0, 0, .66), None), 'chest': ((0, 0, .66), (0, 0, .92), 'root'),
        'head': ((0, 0, .92), (0, 0, 1.2), 'chest')}
frustum(0, 0, .44, .17, .12, .24, .19, .14, hide, 8, 'root')  # kilt
for k in range(6):
    a = -m.pi / 2 + (k - 2.5) * .35
    feather(.19 * m.cos(a), .14 * m.sin(a), .46, .02 * m.cos(a), .02 * m.sin(a), -.16, cloth if k % 2 else teal, .04, 'root')
frustum(0, 0, .66, .17, .12, .24, .24, .16, cloth, 8, 'chest')
frustum(0, 0, .86, .26, .18, .07, .2, .14, teal, 8, 'chest')  # feather mantle
for k in range(7):
    a = m.pi / 2 + (k - 3) * .38
    feather(.2 * m.cos(a), .16 * m.sin(a), .92, .05 * m.cos(a), .12 * m.sin(a) + .05, -.38, (teal, feather_red, cloth)[k % 3], .06, 'chest')
for k in range(5):  # bead necklace
    a = -m.pi / 2 + (k - 2) * .4
    box(.17 * m.cos(a), .14 * m.sin(a) - .02, .8, .035, .035, .035, jade if k == 2 else ivory, 'chest')
box(.12, -.1, .62, .1, .06, .1, darkwood, 'root'); box(-.12, -.06, .6, .08, .06, .09, hide, 'root')  # pouches
# head: round halfling face under a raptor-skull mask, feather crest
frustum(0, 0, .92, .14, .14, .2, .16, .15, skin, 8, 'head')
frustum(0, .01, 1.12, .16, .15, .07, .1, .1, '4a3028', 8, 'head')
frustum(0, -.1, 1.02, .15, .07, .12, .13, .06, ivory, 6, 'head')  # mask cranium
limb((0, -.14, 1.04), (0, -.3, .99), .06, .02, ivory, 'head', 6)  # snout
for sx in (-1, 1):
    box(sx * .06, -.17, 1.08, .045, .02, .035, '1f6f58', 'head')
    spike((sx * .08, -.08, 1.13), (sx * .12, .06, 1.27), .025, ivory, 'head')
for k in range(5):
    a = (k - 2) * .32
    feather(.03 * m.sin(a), .1, 1.14, .25 * m.sin(a), .1, .32 * m.cos(a), (feather_red, teal, cloth)[k % 3], .05, 'head')
for s in (-1, 1):
    side = 'L' if s > 0 else 'R'; a = 'arm.' + side; f = 'fore.' + side; tl = 'leg.' + side; l = 'shin.' + side
    spec[a] = ((s * .22, 0, .86), (s * .29, 0, .68), 'chest'); spec[f] = ((s * .29, 0, .68), (s * .31, -.05, .52), a)
    spec[tl] = ((s * .09, 0, .5), (s * .12, 0, .28), 'root'); spec[l] = ((s * .12, 0, .28), (s * .12, 0, .08), tl)
    limb((s * .22, 0, .87), (s * .29, 0, .68), .065, .05, skin, a)
    box(s * .25, 0, .8, .13, .12, .1, hide, a)
    limb((s * .29, 0, .69), (s * .31, -.05, .52), .055, .045, skin, f)
    limb((s * .29, 0, .6), (s * .3, -.02, .55), .062, .062, jade, f, 6)  # bracer
    limb((s * .09, 0, .5), (s * .12, 0, .28), .08, .06, hide, tl)
    limb((s * .12, 0, .28), (s * .12, 0, .08), .06, .055, skin, l)
    box(s * .12, -.05, 0, .13, .22, .08, skin, l)  # big halfling feet
    box(s * .12, .02, .06, .12, .12, .07, '4a3028', l)  # foot fur
    if s > 0:
        # spirit staff: twisted shaft, claw cradle holding a jade heart-stone, hanging feathers
        limb((.33, -.1, .05), (.33, -.1, 1.25), .022, .02, darkwood, f, 5)
        for k in range(3):
            ang = k * m.tau / 3
            tusk((.33 + .03 * m.cos(ang), -.1 + .03 * m.sin(ang), 1.2), (.33 + .09 * m.cos(ang), -.1 + .09 * m.sin(ang), 1.3), (.33 + .03 * m.cos(ang), -.1 + .03 * m.sin(ang), 1.43), .02, ivory, f)
        jewel(.33, -.1, 1.33, .07, '7be3a8', f)
        for k in (-1, 1):
            limb((.33, -.1, 1.18), (.33 + k * .06, -.12, 1.06), .006, .006, cloth, f, 3)
            feather(.33 + k * .06, -.12, 1.06, 0, 0, -.14, teal if k > 0 else feather_red, .03, f)
    else:
        frustum(-.32, -.08, .44, .06, .06, .08, .07, .07, clay, 6, f)  # herb bowl
        gem(-.32, -.08, .5, .045, .1, '9cf08c', f)
A.bones(spec)


def mender(n, t, mode):
    a = m.tau * t; s = 1 if n.endswith('L') else -1; part = n.split('.')[0]; p = m.sin(a); h = (1 - m.cos(a)) / 2
    if mode == 'run':
        return ({'leg': .7 * s * p, 'shin': -.85 * max(0, m.cos(a) * s), 'arm': -.45 * s * p, 'fore': .3, 'chest': .12}.get(part, 0), 0, 0)
    if mode == 'attack':  # raise the staff, bowl forward: a heal
        return ({'arm': (-1.25 if s > 0 else -.9) * h, 'fore': (1.0 if s > 0 else -.5) * h, 'chest': .1 * h, 'head': .12 * h}.get(part, 0), 0, 0)
    return (.05 * p if part in ('chest', 'head') else 0, 0, .04 * p if part == 'head' else 0)


finish([(nm, d, lambda b, t, nm=nm: mender(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 30)]])

with open(os.path.join(HERE, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=2)
for e in manifest:
    print(f"{e['file']:28s} {e['triangles']:5d} tris  {e['bytes'] // 1024:4d} KB  {e['animations']}")
