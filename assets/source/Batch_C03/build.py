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
ONLY = set(sys.argv[1:])
M = None
manifest = {}
BUILDERS = []


def model(fn):
    BUILDERS.append(fn)
    return fn


def start(name):
    global M
    M = L.Model(name)


def finish(clips=()):
    if M.bones:
        first = next(iter(M.bones))
        M.parts = [(ob, first if mode is None else mode) for ob, mode in M.parts]
    info = M.finish(list(clips))
    manifest[M.name] = info
    print(f"{info['file']:28s} {info['triangles']:5d} tris  {info['bytes'] // 1024:4d} KB  {info['animations']}")


def bones(spec):
    for n, (piv, end, par) in spec.items():
        M.bone(n, piv, end, par)


# ---- wrappers (C01 call signatures) ------------------------------------------------------------
def frustum(x, y, z, rx, ry, h, tx, ty, c, n=8, bone=None, angle=0, painter=None, sl=None, bevel=0.0):
    return M.frustum3(x, y, z, rx, ry, h, tx, ty, c, n, bone, angle, painter, sl, bevel)


def box(x, y, z, w, d, h, c, bone=None, bevel=0.0, painter=None, sl=None):
    return M.box3(x, y, z, w, d, h, c, bone, bevel, painter, sl)


def limb(a, b, r1, r2, c, bone=None, n=8, painter=None): return M.limb(a, b, r1, r2, c, bone, n, painter)
def gem(x, y, z, w, h, c, bone=None): return M.gem(x, y, z, w, h, c, bone)
def jewel(x, y, z, r, c, bone=None): return M.jewel(x, y, z, r, c, bone)
def mesh(vs, fs, c, bone=None, painter=None): return M.mesh(vs, fs, c, bone, painter)
def spike(a, b, r, c, bone=None, n=5): return M.spike(a, b, r, c, bone, n)
def ring(*a, **k): return M.ring(*a, **k)
def curve(pts, r0, r1, c, bone=None, n=6, painter=None): return M.curve(pts, r0, r1, c, bone, n, painter)


# ---- palettes (C01 values) ---------------------------------------------------------------------
stone = '424855'; trim = '85909b'; roof = '272c39'; red = '9f3442'; ice = '72c5da'
steel = '485564'; edge = '82919e'; dark = '202935'; cyan = '4fe5f2'; bone = 'cfc0a3'; gold = 'bc8650'
obsidian = '1d1c26'; soot = '2a2629'; ember = 'ff8a3a'; molten = 'ffc15a'; ash = '9a9894'; brass = 'c28a3d'
wood = '765037'; darkwood = '553a28'; hide = 'b36c35'; cloth = 'd5a66a'; ivory = 'e3cf9a'; grass = '52644c'
jade = '3f9b74'; teal = '3fa7a0'; sand = 'c9a46b'; sanddark = '9c7a4c'; clay = 'a4573a'; feather_red = 'b5453a'
skin = 'c48d5f'; storm = '7fd0f0'
violet = 'b98cf0'; lilac = 'e2c8ff'; slate = '4a4458'; slatelight = '7a7290'
earth_k = '4a4640'; earth_t = '6f6a3e'
MAS = masonry(stone)
TRIMP = masonry(trim, .3, .5, .08)
ROOF = shingles(roof)
WOOD = planks(wood, .07)
DWOOD = planks(darkwood, .07)


# ---- shared pieces ------------------------------------------------------------------------------
def karr_ground(w, d, seed=0, scorch=None):
    """Packed ash-grey earth around a Karrnath plinth, with rubble, a few weeds and optional scorch marks."""
    def paint(p, n):
        t = L.noise2(p.x * 3 + seed, p.y * 3, seed)
        c = mix('3f3d3b', '5a564e', t)
        if scorch:
            for sx, sy, r in scorch:
                dd = m.hypot(p.x - sx, p.y - sy) / r
                if dd < 1:
                    c = mix('1c1a1a', c, dd ** 1.5)
        return c
    M.mound(0, 0, w * .97, d * .97, .05, earth_k, paint, 4, 22, seed, .08, 0, .55)
    M.scatter(0, 0, w * .92, d * .92, 7, lambda x, y, k: M.rock(x, y, .03, .045 + .03 * h3(k, seed, 3), mix(stone, trim, h3(k, 1, seed)), k + seed),
              seed, keep=lambda x, y: (x / w) ** 2 + (y / d) ** 2 > .7)
    M.scatter(0, 0, w * .92, d * .92, 5, lambda x, y, k: M.tuft(x, y, .04, '4c5a3c', .8, k), seed + 7,
              keep=lambda x, y: (x / w) ** 2 + (y / d) ** 2 > .72)


def foundation(x=0, y=0, w=1.1, d=.85, c1=stone, c2=trim):
    frustum(x, y, 0, w, d, .13, w * .96, d * .96, c1, 8, angle=m.pi / 8, painter=masonry(c1, .22, .13), sl=(.13, .22, .22), bevel=.015)
    frustum(x, y, .13, w * .96, d * .96, .08, w * .89, d * .89, c2, 8, angle=m.pi / 8, painter=masonry(c2, .28, .2, .08), sl=(None, .26, .26), bevel=.012)


def pillar(x, y, h=.9, z=.2):
    box(x, y, z, .28, .28, h, stone, painter=MAS, sl=(.11,), bevel=.015); box(x, y, z + h, .35, .35, .09, trim, bevel=.012)
    frustum(x, y, z + .09 + h, .23, .23, .44, .015, .015, roof, 4, angle=m.pi / 4, painter=ROOF, sl=(.08,))


def karr_emblem(u, v):
    """Karrnath banner: bone-white crowned skull on red, dark hem."""
    if v > .86:
        return '5e1d27'
    du, dv = (u - .5) * 1.3, v - .42
    if dv * dv + du * du < .045 and not (dv > .0 and abs(du) > .06 and abs(du) < .16 and dv < .09):
        return bone
    if abs(du) < .05 and .23 < v < .3:
        return gold
    return None


def banner(x, y, z, c=red, w=.28, h=.48):
    M.flag(x, y - .01, z + h, w, h, c, karr_emblem, dark, .025)
    spike((x - w / 2 - .04, y - .01, z + h + .01), (x - w / 2 - .09, y - .01, z + h + .01), .02, gold, None, 4)
    spike((x + w / 2 + .04, y - .01, z + h + .01), (x + w / 2 + .09, y - .01, z + h + .01), .02, gold, None, 4)


def skull(x, y, z, s=1.0, c=bone, facing=-1, bonename=None):
    """Small undead skull: skin-chain cranium with sculpted sockets."""
    f = facing
    sock = [L.Vector((x + sx * .045 * s, y + f * .1 * s, z + .06 * s)) for sx in (-1, 1)]

    def paint(p, n):
        if any((p - q).length < .04 * s for q in sock):
            return '1a1416'
        return '3a2e2a' if abs(p.x - x) < .015 * s and f * (p.y - y) > .07 * s and z - .01 * s < p.z < z + .03 * s else c
    ob = M.skin({'s': [(x, y + f * .02 * s, z - .01 * s, .09 * s, .085 * s), (x, y, z + .08 * s, .125 * s, .115 * s),
                       (x, y - f * .01 * s, z + .16 * s, .09 * s, .085 * s)]}, c, paint, 1, bonename or 'smooth')
    for q in sock:
        M.push(ob, q, .055 * s, -.025 * s)
    box(x, y + f * .06 * s, z - .055 * s, .1 * s, .06 * s, .045 * s, c, bonename)
    for i in range(4):
        box(x - .033 * s + i * .022 * s, y + f * .09 * s, z - .025 * s, .016 * s, .012 * s, .02 * s, 'f2ead2', bonename)


def crenellations(cx, cy, z, w, d, c=trim, size=.12, gap=.24):
    for sx in (-1, 1):
        n = max(2, int(d / gap))
        for i in range(n):
            box(cx + sx * w / 2, cy - d / 2 + (i + .5) * d / n, z, size, size, size * 1.1, c, bevel=.012)
    for sy in (-1, 1):
        n = max(2, int(w / gap))
        for i in range(n):
            box(cx - w / 2 + (i + .5) * w / n, cy + sy * d / 2, z, size, size, size * 1.1, c, bevel=.012)


def door(x, y, z, w, h, c=darkwood, strap=edge, arch=True):
    box(x, y, z, w, .06, h, c, painter=planks(c, w / 4.01), sl=(None, w / 4))
    for t in (.25, .7):
        box(x, y - .035, z + h * t, w * 1.02, .015, .035, strap)
    jewel(x + w * .3, y - .05, z + h * .45, .02, strap)


def chain(a, b, links=6, r=.025, c=edge, bone=None):
    for k in range(links):
        t0, t1 = k / links, (k + .8) / links
        p0 = [a[i] + (b[i] - a[i]) * t0 for i in range(3)]
        p1 = [a[i] + (b[i] - a[i]) * t1 for i in range(3)]
        limb(p0, p1, r, r, c, bone, 4)


# ---- Talenta shared pieces --------------------------------------------------------------------
def tal_ground(rx, ry, h=.16, seed=0, n_rocks=6, n_tufts=12, dirt=None):
    def paint(p, n):
        t = L.noise2(p.x * 2.6 + seed, p.y * 2.6, seed)
        c = mix('4c6145', '6e7a4b', t) if n.z < .93 or p.z < h * .8 else mix('7c8a52', '5d7248', t)
        if dirt:
            for sx, sy, r in dirt:
                dd = m.hypot(p.x - sx, p.y - sy) / r
                if dd < 1 and p.z > h * .7:
                    c = mix(mix(sand, sanddark, t), c, dd ** 2)
        return c
    M.mound(0, 0, rx, ry, h, grass, paint, 5, 24, seed, .22, 0, .62)
    M.scatter(0, 0, rx * .95, ry * .95, n_rocks, lambda x, y, k: M.rock(x, y, .04, .04 + .035 * h3(k, seed, 5), mix('7a7468', '9a917e', h3(k, 2, seed)), k + seed),
              seed, keep=lambda x, y: (x / rx) ** 2 + (y / ry) ** 2 > .7)
    M.scatter(0, 0, rx * .97, ry * .97, n_tufts, lambda x, y, k: M.tuft(x, y, .05 if (x / rx) ** 2 + (y / ry) ** 2 > .75 else h, ('6f8a45', '8a9a55', '5c7a40')[k % 3], 1.0, k),
              seed + 3, keep=lambda x, y: (x / rx) ** 2 + (y / ry) ** 2 > .6)


HIDEP = lambda c: (lambda p, n: shade(c, 1 + .14 * (L.noise2(p.x * 7, p.y * 7 + p.z * 7, 2) - .5) * 2) if not (int(p.z * 11) % 4 == 0) else shade(c, .82))


def tent(x, y, w, d, h, c, pole=wood, z=.18):
    vs = [(x - w, y - d, z), (x + w, y - d, z), (x + w, y + d, z), (x - w, y + d, z), (x, y - d, h), (x, y + d, h)]
    ob = mesh(vs, [(0, 1, 4), (0, 4, 5, 3), (1, 2, 5, 4), (2, 3, 5), (0, 3, 2, 1)], c, painter=HIDEP(c))
    M.slice(ob, .07, None, .1)
    for s in [-1, 1]:
        limb((x + s * w, y - d, z - .04), (x, y - d, h + .07), .035, .035, pole)
        limb((x + s * w, y + d, z - .04), (x, y + d, h + .07), .035, .035, pole)
    limb((x, y - d - .12, h + .06), (x, y + d + .12, h + .06), .055, .055, pole)
    for s in (-1, 1):  # guy ropes and pegs
        limb((x + s * w * .6, y - d, z + (h - z) * .4), (x + s * (w + .14), y - d - .1, z - .02), .006, .006, 'cdb48a', None, 3)


def round_tent(x, y, r, h, c, band=hide, z=.16, n=10):
    frustum(x, y, z, r, r, h * .38, r * .93, r * .93, band, n, painter=planks(band, .1), sl=(None, .1, .1), bevel=0)
    top = frustum(x, y, z + h * .38, r * .93, r * .93, h * .62, .05, .05, c, n, painter=HIDEP(c), sl=(.07,))
    for i in range(n):
        a = i * m.tau / n
        limb((x + r * .95 * m.cos(a), y + r * .95 * m.sin(a), z + h * .38), (x, y, z + h + .12), .022, .02, darkwood, None, 5)
    # door flap and painted band
    for k in range(3):
        a = -m.pi / 2 + (k - 1) * .35
        box(x + r * .95 * m.cos(a), y + r * .95 * m.sin(a), z + h * .2, .07, .03, .06, (feather_red, teal, cloth)[k])


def stake(x, y, h=.5, r=.075, c=wood, tip=ivory, z=.02, lean=0.0):
    a = (x, y, z); b = (x + lean * m.cos(x * 9), y + lean * m.sin(y * 9), z + h)
    limb(a, b, r, r * .85, c, None, 6, planks(c, .05, 'z', .1))
    spike(b, (b[0], b[1], b[2] + .16), r * .85, tip if tip else c, None, 6)
    limb((b[0], b[1], b[2] - .14), (b[0], b[1], b[2] - .1), r * .95, r * .95, 'c8b48a', None, 6)  # lashing


def fence(x, y, x2, y2, count=5, h=.48):
    for i in range(count):
        t = i / (count - 1); a = x + (x2 - x) * t; b = y + (y2 - y) * t
        stake(a, b, h)
    for z in [.18, .37]:
        limb((x, y, z), (x2, y2, z), .045, .045, wood, None, 6)


def feather(x, y, z, dx, dy, dz, c, w=.06, bonename=None, tip=None):
    Lg = m.sqrt(dx * dx + dy * dy + dz * dz)
    ux, uy = -dy / max(Lg, 1e-6), dx / max(Lg, 1e-6)
    pts = [(x, y, z), (x + dx * .3 + ux * w * .8, y + dy * .3 + uy * w * .8, z + dz * .3), (x + dx * .65 + ux * w, y + dy * .65 + uy * w, z + dz * .65),
           (x + dx, y + dy, z + dz), (x + dx * .65 - ux * w, y + dy * .65 - uy * w, z + dz * .65), (x + dx * .3 - ux * w * .8, y + dy * .3 - uy * w * .8, z + dz * .3),
           (x + dx * .5, y + dy * .5, z + dz * .5 + .004)]
    tipc = tip or shade(c, .55)
    mesh([pts[0], pts[1], pts[2], pts[4], pts[5]], [(0, 1, 2, 3, 4)], c, bonename)
    mesh([pts[2], pts[3], pts[4]], [(0, 1, 2)], tipc, bonename)


def tusk(base, mid, tip, r, c=ivory, bonename=None):
    pts = []
    for i in range(5):
        t = i / 4
        pts.append(tuple((1 - t) ** 2 * base[k] + 2 * (1 - t) * t * mid[k] + t * t * tip[k] for k in range(3)))
    curve(pts, r, .005, c, bonename, 6, lambda p, n: c)


def wheel_x(x, y, z, r, c_rim, c_spoke, c_hub, bonename=None, n=10, width=.07, axis='x'):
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


def fire(x, y, z, s=1.0, bonename=None):
    for k, (c, w, hh) in enumerate(((ember, .07, .16), (molten, .045, .13), ('fff0b0', .025, .08))):
        for j in range(3 if k < 2 else 1):
            a = j * m.tau / 3 + k
            off = .025 * s if k < 2 else 0
            gem(x + off * m.cos(a), y + off * m.sin(a), z, w * s, hh * s * (1 + .2 * j), c, bonename)


def smoke(x, y, z, s=1.0, c='5a5656', bonename=None):
    for k, (dx, dz, r) in enumerate(((0, 0, .07), (.05, .12, .095), (.13, .25, .11), (.24, .36, .09))):
        M.rock(x + dx * s, y + dx * .4 * s, z + dz * s, r * s, mix(c, 'a8a4a0', k / 3), k + 40 + int(x * 10), 1.0, bonename)


def tal_emblem(u, v):
    if abs(v - .45) < .06 or abs(u - .5) < .05 and v < .75:
        return teal
    if v > .85:
        return '7a2c24'
    return None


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
