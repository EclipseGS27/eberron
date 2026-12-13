"""Batch C05: battlefield props for the Fractured Crossing, built at world scale (1 Blender unit = 1 map unit).

  <venv with bpy 5.0.1>/bin/python props.py [name ...]   ->  assets/env/<name>.glb

Each prop is one static mesh 'body' (vertex-coloured, flat-shaded, the C03 'paint' convention) and, if it has
lit parts (crystals, fire, runes), a second mesh 'glow' that the client renders emissive. The client places
them with thin instances from layout.json (see layout.py).
"""
import json
import math as m
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'Batch_C03'))
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402
import c03lib as L  # noqa: E402
from c03lib import masonry, shingles, planks, mix, shade, h3, noise2  # noqa: E402

OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'env'))
os.makedirs(OUT, exist_ok=True)
ONLY = set(sys.argv[1:])
BUILDERS = []
M = None
GLOW = set()
manifest = {}


def prop(fn):
    BUILDERS.append(fn)
    return fn


class glow:
    """Parts created inside `with glow():` go to the emissive 'glow' mesh."""
    def __enter__(self):
        self.n = len(M.parts)

    def __exit__(self, *a):
        for ob, _ in M.parts[self.n:]:
            GLOW.add(ob.name)


def start(name):
    global M
    M = L.Model(name)
    M.jitter = .09
    GLOW.clear()


def _material():
    mat = bpy.data.materials.new('paint')
    mat.use_nodes = True
    nt = mat.node_tree
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'paint'
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    nt.links.new(vc.outputs[0], bsdf.inputs[0])
    bsdf.inputs['Roughness'].default_value = .9
    return mat


def finish():
    mat = _material()
    groups = {'body': [], 'glow': []}
    for ob, _ in M.parts:
        groups['glow' if ob.name in GLOW else 'body'].append(ob)
    tris = 0
    for name, obs in groups.items():
        if not obs:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for ob in obs:
            ob.select_set(True)
            for p in ob.data.polygons:
                p.use_smooth = False
        bpy.context.view_layer.objects.active = obs[0]
        bpy.ops.object.join()
        j = bpy.context.view_layer.objects.active
        j.name = name
        j.data.name = name
        j.data.materials.clear()
        j.data.materials.append(mat)
        tris += sum(len(p.vertices) - 2 for p in j.data.polygons)
    bpy.ops.object.select_all(action='SELECT')
    path = os.path.join(OUT, M.name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False, export_animations=False)
    lo = Vector((1e9, 1e9, 1e9)); hi = -lo
    for ob in bpy.context.scene.objects:
        for v in ob.data.vertices:
            for k in range(3):
                lo[k] = min(lo[k], v.co[k]); hi[k] = max(hi[k], v.co[k])
    manifest[M.name] = {'triangles': tris, 'bytes': os.path.getsize(path), 'glow': bool(groups['glow']),
                        'size': [round(hi.x - lo.x, 2), round(hi.y - lo.y, 2), round(hi.z - lo.z, 2)]}
    print(f'{M.name:22s} {tris:6d} tris {os.path.getsize(path) // 1024:5d} KB  size {manifest[M.name]["size"]}')


# ------------------------------------------------------------------ shorthands
def frustum(x, y, z, rx, ry, h, tx, ty, c, n=8, angle=0, painter=None, sl=None, bevel=0.0):
    return M.frustum3(x, y, z, rx, ry, h, tx, ty, c, n, None, angle, painter, sl, bevel)


def box(x, y, z, w, d, h, c, bevel=0.0, painter=None, sl=None):
    return M.box3(x, y, z, w, d, h, c, None, bevel, painter, sl)


def limb(a, b, r1, r2, c, n=8, painter=None):
    return M.limb(a, b, r1, r2, c, None, n, painter)


def spike(a, b, r, c, n=5):
    return M.spike(a, b, r, c, None, n)


def mesh(vs, fs, c, painter=None, grade=True):
    return M.mesh(vs, fs, c, None, painter, grade)


def blob(x, y, z, rx, ry, rz, c, painter=None, seed=0, rough=.22, sub=1):
    """Displaced icosphere: canopy clumps, bushes, boulders."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        k = 1 + rough * (h3(v.co.x * 3.1 + seed, v.co.y * 3.1, v.co.z * 3.1, seed) - .5) * 2
        v.co = Vector((x + v.co.x * rx * k, y + v.co.y * ry * k, z + v.co.z * rz * k))
    me = bpy.data.meshes.new('blob')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('blob', me)
    bpy.context.collection.objects.link(ob)
    M._paint(ob, c, painter, False)
    M.parts.append((ob, None))
    return ob


# ------------------------------------------------------------------ palettes
bark = '5b4232'; bark_d = '3d2c22'; bark_l = '7a5a40'
rock = 'a59d8e'; rock_d = '7b7366'; rock_l = 'c2baa8'; moss = '6f8d3a'
stone = '424855'; trim = '85909b'; roof = '272c39'; red = '9f3442'; ice = '72c5da'; cyan = '4fe5f2'
steel = '485564'; edge = '82919e'; gold = 'bc8650'; bone = 'cfc0a3'; ivory = 'e3cf9a'
wood = '765037'; darkwood = '553a28'; hide = 'b36c35'; cloth = 'd5a66a'; teal = '3fa7a0'; clay = 'a4573a'
ruin = 'b3a892'; ruin_d = '8d8473'; ruin_l = 'cfc5ae'; fire1 = 'ff8a3a'; fire2 = 'ffc15a'; fire3 = 'fff0b0'

LEAF = {
    'oak': ('3e6a28', '5c8c30', '8db03e'),
    'lush': ('2f5f2c', '4c8236', '79a845'),
    'gold': ('8a7a22', 'b5a332', 'e0c858'),
    'amber': ('9a5f22', 'c9862e', 'eab454'),
    'pine': ('20442c', '2f5e38', '4b7f46'),
}


def leaf_painter(kind, seed=0):
    dk, md, lt = LEAF[kind]

    def f(p, n):
        t = h3(p.x * 5.3, p.y * 5.3, p.z * 5.3, seed)
        if n.z > .55:
            c = mix(md, lt, .45 + .55 * t)
        elif n.z > -.1:
            c = mix(dk, md, .35 + .65 * t)
        else:
            c = mix(shade(dk, .7), dk, t)
        # sun from +x/+y (south-east in map space): warm the lit side
        lit = max(0, n.x * .35 + n.y * .25 + n.z * .5)
        return shade(c, .86 + .3 * lit)
    return f


def rock_painter(c=rock, mossy=.55, seed=0, strata=0.0):
    def f(p, n):
        t = h3(p.x * 4.1, p.y * 4.1, p.z * 4.1, seed)
        base = mix(shade(c, .82), shade(c, 1.12), t)
        if strata and int(p.z / strata + noise2(p.x * .7, p.y * .7, seed) * 1.5) % 3 == 0:
            base = shade(base, .86)
        if n.z > mossy:
            return mix(base, mix(moss, '7f9c40', t), .55) if t > .35 else mix(base, moss, .25)
        lit = max(0, n.x * .3 + n.y * .2 + n.z * .4)
        return shade(base, .84 + .32 * lit)
    return f


# ================================================================== NATURE
def trunk(x, y, h, r, seed, roots=4, c=bark):
    bp = lambda p, n: mix(shade(c, .8), shade(c, 1.15), h3(p.x * 9, p.y * 9, p.z * 4, seed))
    lean = Vector((.15 * (h3(seed, 1, 2) - .5), .15 * (h3(seed, 2, 1) - .5), 0))
    top = Vector((x, y, h)) + lean * h
    limb((x, y, -.15), top, r, r * .55, c, 7, bp)
    for i in range(roots):
        a = i * m.tau / roots + h3(seed, i, 3)
        limb((x, y, .45), (x + m.cos(a) * r * 2.6, y + m.sin(a) * r * 2.6, -.08), r * .55, r * .2, c, 5, bp)
    return top


def oak(name, kind, seed, h=2.0, spread=1.6, clumps=6, r=.2):
    start(name)
    top = trunk(0, 0, h, r, seed)
    # branches to the clumps
    pts = []
    for i in range(clumps):
        a = i * m.tau / clumps + h3(seed, i, 7) * .8
        d = spread * (.45 + .4 * h3(i, seed, 1))
        pz = h + .3 + .9 * h3(i, seed, 2)
        pts.append((top.x + m.cos(a) * d, top.y + m.sin(a) * d, pz))
        limb(tuple(top - Vector((0, 0, .4))), (top.x + m.cos(a) * d * .7, top.y + m.sin(a) * d * .7, pz - .2), r * .5, r * .2, bark, 5)
    pts.append((top.x, top.y, h + 1.5))
    lp = leaf_painter(kind, seed)
    for i, (px, py, pz) in enumerate(pts):
        s = (1.0 if i == len(pts) - 1 else .78 + .3 * h3(i, seed, 4)) * spread * .62
        blob(px, py, pz, s, s, s * .78, LEAF[kind][1], lp, seed + i, .3)
    finish()


def pine(name, seed, h=4.2, r=1.25, tiers=4, kind='pine'):
    start(name)
    trunk(0, 0, h * .4, .14, seed, 3, bark_d)
    lp = leaf_painter(kind, seed)
    for i in range(tiers):
        t = i / tiers
        z0 = h * (.22 + .19 * i)
        rr = r * (1 - t * .62)
        n = 8
        ob = frustum(0, 0, z0, rr, rr, h * .34, .02, .02, LEAF[kind][1], n, angle=i * .4 + seed, painter=lp)
        # jagged drooping rim
        for v in ob.data.vertices:
            if v.co.z < z0 + .01:
                a = m.atan2(v.co.y, v.co.x)
                v.co.z -= .22 * h3(a * 3, i, seed)
                k = 1 + .18 * (h3(a * 5, i, seed + 1) - .5)
                v.co.x *= k
                v.co.y *= k
        M._repaint(ob)
    finish()


def bush(name, seed, kind='lush', s=1.0, flowers=None):
    start(name)
    lp = leaf_painter(kind, seed)
    for i in range(4):
        a = i * m.tau / 4 + h3(seed, i, 2)
        d = .35 * s * (i > 0)
        rr = s * (.55 if i == 0 else .4 + .1 * h3(i, seed, 3))
        blob(m.cos(a) * d, m.sin(a) * d, rr * .55, rr, rr, rr * .8, LEAF[kind][1], lp, seed + i, .28)
    if flowers:
        for i in range(9):
            a = h3(i, seed, 5) * m.tau
            d = .45 * s * m.sqrt(h3(i, seed, 6))
            with glow() if False else _nul():
                M.jewel(m.cos(a) * d, m.sin(a) * d, .62 * s + .18 * s * h3(i, seed, 8), .07 * s, flowers[i % len(flowers)], None)
    finish()


class _nul:
    def __enter__(self): pass
    def __exit__(self, *a): pass


def boulder(name, seed, s=1.0, flat=.65, c=rock, mossy=.5, extra=2):
    start(name)
    rp = rock_painter(c, mossy, seed)
    blob(0, 0, s * .25, s, s * .85, s * flat, c, rp, seed, .38)
    for i in range(extra):
        a = h3(seed, i, 1) * m.tau
        ss = s * (.35 + .2 * h3(i, seed, 2))
        blob(m.cos(a) * s * .95, m.sin(a) * s * .9, ss * .2, ss, ss * .9, ss * .6, c, rp, seed + 10 + i, .4)
    finish()


def tuft(name, seed, c1='5c8a32', c2='8fb040', n=7, h=.45):
    start(name)
    for i in range(n):
        a = i * m.tau / n + h3(i, seed, 1)
        L_ = h * (.6 + .6 * h3(i, seed, 2))
        d = .08 * h3(i, seed, 3)
        mesh([(m.cos(a) * d - .04 * m.sin(a), m.sin(a) * d + .04 * m.cos(a), 0), (m.cos(a) * d + .04 * m.sin(a), m.sin(a) * d - .04 * m.cos(a), 0),
              (m.cos(a) * (d + L_ * .45), m.sin(a) * (d + L_ * .45), L_)], [(0, 1, 2)], mix(c1, c2, h3(i, seed, 4)), grade=False)
        M.parts[-1][0].data.polygons[0].use_smooth = False
    finish()


def flowers(name, seed, cols):
    start(name)
    for i in range(14):
        a = h3(i, seed, 1) * m.tau
        d = .55 * m.sqrt(h3(i, seed, 2))
        x, y = m.cos(a) * d, m.sin(a) * d
        hh = .22 + .18 * h3(i, seed, 3)
        limb((x, y, 0), (x, y, hh), .018, .012, '4f7a2c', 3)
        M.jewel(x, y, hh + .03, .06, cols[i % len(cols)], None)
    for i in range(5):
        a = i * m.tau / 5
        mesh([(m.cos(a) * .1, m.sin(a) * .1, 0), (m.cos(a) * .55, m.sin(a) * .55, .05), (m.cos(a + .5) * .4, m.sin(a + .5) * .4, .14)], [(0, 1, 2)], '5c8a32', grade=False)
    finish()


def log(name, seed):
    start(name)
    bp = lambda p, n: mix(shade(bark, .8), shade(bark, 1.15), h3(p.x * 9, p.y * 2, p.z * 9, seed)) if abs(n.x) < .9 else mix('b08a5a', 'c9a46b', h3(p.y * 30, p.z * 30, 1))
    limb((-1.3, 0, .28), (1.3, .1, .25), .3, .26, bark, 8, bp)
    limb((.3, 0, .4), (.7, .5, .9), .09, .05, bark, 5)
    boulder_bits = [blob(-.6, .1, .55, .25, .2, .12, moss, rock_painter(moss, -1), seed, .4)]
    finish()


def stump(name, seed):
    start(name)
    trunk(0, 0, .55, .32, seed, 5)
    frustum(0, 0, .5, .3, .3, .05, .29, .29, 'c9a46b', 7, painter=lambda p, n: 'c9a46b' if n.z > .9 else bark)
    finish()


# ---- cliffs: a ring of faceted rock columns, nominal 4 high, grass cap on top
def cliff(name, seed, r=1.6, h=4.0, cols=5, cap=True, c=rock):
    start(name)
    rp = rock_painter(c, 2, seed, strata=.45)
    for i in range(cols):
        a = i * m.tau / cols + h3(seed, i, 1) * .6
        d = r * (.35 + .35 * h3(i, seed, 2)) * (i > 0)
        cx, cy = m.cos(a) * d, m.sin(a) * d
        rr = r * (.5 + .25 * h3(i, seed, 3))
        hh = h * (.82 + .18 * h3(i, seed, 4)) if i else h
        n = 6
        ob = frustum(cx, cy, -1.0, rr, rr, hh + 1.0, rr * .82, rr * .82, c, n, angle=h3(i, seed, 5) * 3, painter=rp, sl=(.55,))
        for v in ob.data.vertices:
            k = 1 + .22 * (h3(v.co.x * 3, v.co.y * 3, v.co.z * 1.7, seed + i) - .5)
            v.co.x = cx + (v.co.x - cx) * k
            v.co.y = cy + (v.co.y - cy) * k
        M._repaint(ob)
        if cap:
            gp = lambda p, n: mix('5f8a30', '8aac3e', h3(p.x * 6, p.y * 6, 0, seed)) if n.z > .3 else mix('4b6b28', '5f8a30', h3(p.x * 6, p.y * 6, 1, seed))
            g = frustum(cx, cy, hh - .02, rr * .9, rr * .9, .2, rr * .72, rr * .72, '5f8a30', n, angle=h3(i, seed, 5) * 3, painter=gp)
            for v in g.data.vertices:
                k = 1 + .25 * (h3(v.co.x * 3, v.co.y * 3, 0, seed + i) - .5)
                v.co.x = cx + (v.co.x - cx) * k * 1.05
                v.co.y = cy + (v.co.y - cy) * k * 1.05
            M._repaint(g)
    finish()


# ================================================================== RUINS
RUINP = lambda c=ruin: masonry(c, .5, .32, .12)


def column(x, y, h, r=.32, broken=False, seed=0, z=0.0):
    frustum(x, y, z, r * 1.45, r * 1.45, .28, r * 1.35, r * 1.35, ruin_d, 8, painter=RUINP(ruin_d), bevel=.03)
    ob = frustum(x, y, z + .28, r, r, h, r * .9, r * .9, ruin, 10, painter=lambda p, n: shade(ruin, .92 + .16 * h3(int(m.atan2(p.y - y, p.x - x) * 1.6), 0, int(p.z * 2), seed)), sl=(.55,))
    if broken:
        for v in ob.data.vertices:
            if v.co.z > z + .28 + h - .01:
                a = m.atan2(v.co.y - y, v.co.x - x)
                v.co.z -= h * .35 * h3(a * 2, seed, 1)
        M._repaint(ob)
    else:
        frustum(x, y, z + .28 + h, r * 1.05, r * 1.05, .22, r * 1.45, r * 1.45, ruin_l, 8, painter=RUINP(ruin_l), bevel=.03)


def arch(x, y, span, h, depth=.9, seed=0, broken=0.0, c=ruin):
    """Masonry arch along X: two piers and a semicircular voussoir ring. broken: fraction of the ring missing."""
    pw = .9
    for s in (-1, 1):
        px = x + s * (span / 2 + pw / 2)
        box(px, y, 0, pw * 1.2, depth * 1.2, .35, ruin_d, .03, RUINP(ruin_d))
        box(px, y, .35, pw, depth, h - .35, c, .02, RUINP(c), sl=(.4,))
        box(px, y, h, pw * 1.12, depth * 1.1, .22, ruin_l, .02)
    R = span / 2 + pw / 2
    n = 9
    for i in range(n):
        if broken and (i / (n - 1) > 1 - broken):
            continue
        a0, a1 = m.pi - i * m.pi / n, m.pi - (i + 1) * m.pi / n
        r0, r1 = span / 2, span / 2 + pw
        vs = []
        for yy in (y - depth / 2, y + depth / 2):
            for a in (a0, a1):
                for rr in (r0, r1):
                    vs.append((x + rr * m.cos(a), yy, h + .22 + rr * m.sin(a) * .8))
        fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        mesh(vs, fs, shade(c, .95 + .1 * h3(i, seed, 2)), painter=None)
    # keystone
    if not broken:
        box(x, y, h + .22 + (span / 2) * .8, .5, depth * 1.12, pw * .9, ruin_l, .02)


def vines(x0, y0, z0, z1, seed, c='4f7a2c'):
    for i in range(3):
        a = (x0 + .15 * (h3(i, seed, 1) - .5), y0, z0)
        b = (x0 + .3 * (h3(i, seed, 2) - .5), y0, z1 * (.5 + .4 * h3(i, seed, 3)))
        limb(a, b, .05, .03, c, 4)
        blob(b[0], b[1], b[2], .22, .14, .18, c, leaf_painter('lush', seed + i), seed + i, .3, 1)


def rubble(cx, cy, n, rad, seed, c=ruin):
    for i in range(n):
        a = h3(i, seed, 1) * m.tau
        d = rad * m.sqrt(h3(i, seed, 2))
        s = .14 + .16 * h3(i, seed, 3)
        b = box(cx + m.cos(a) * d, cy + m.sin(a) * d, 0, s * 1.6, s, s, shade(c, .85 + .25 * h3(i, seed, 4)), .02)
        for v in b.data.vertices:
            v.co = Vector((v.co.x, v.co.y, v.co.z))
        b.rotation_euler = (0, 0, h3(i, seed, 5) * 3)


@prop
def ruin_arch():
    start('ruin_arch')
    arch(0, 0, 4.4, 3.2, .95, 3)
    vines(-2.4, -.5, .4, 3.0, 4)
    rubble(0, 0, 10, 3.2, 5)
    finish()


@prop
def ruin_arch_broken():
    start('ruin_arch_broken')
    arch(0, 0, 3.6, 2.8, .9, 7, broken=.45)
    vines(1.9, -.48, .3, 2.2, 8)
    rubble(1.5, 0, 12, 2.2, 9)
    finish()


@prop
def ruin_column():
    start('ruin_column')
    column(0, 0, 2.8, seed=2)
    vines(0, -.34, .3, 2.0, 3)
    finish()


@prop
def ruin_column_broken():
    start('ruin_column_broken')
    column(0, 0, 1.9, broken=True, seed=5)
    # fallen drum
    limb((.7, .3, .3), (1.8, .9, .32), .3, .3, ruin, 10)
    rubble(.6, .2, 6, 1.0, 6)
    finish()


@prop
def ruin_wall():
    start('ruin_wall')
    for i in range(5):
        hh = 2.2 * (.35 + .65 * h3(i, 2, 3)) if i not in (0,) else 2.4
        ob = box(-2 + i, 0, 0, 1.0, .7, hh, ruin, .02, RUINP(), sl=(.32, .5))
        for v in ob.data.vertices:
            if v.co.z > hh - .01:
                v.co.z -= .5 * h3(v.co.x * 4, v.co.y, 1, i)
        M._repaint(ob)
    box(0, 0, 0, 5.3, .95, .3, ruin_d, .03, RUINP(ruin_d))
    vines(-1.1, -.38, .3, 1.9, 11)
    rubble(0, -.9, 9, 1.6, 12)
    finish()


@prop
def rune_stone():
    start('rune_stone')
    ob = frustum(0, 0, -.2, .42, .26, 2.3, .3, .18, '6a6578', 6, painter=rock_painter('6a6578', .8, 3, .5))
    for v in ob.data.vertices:
        if v.co.z > 2:
            v.co.z += .3 * h3(v.co.x * 5, v.co.y * 5, 0)
    M._repaint(ob)
    with glow():
        for i in range(4):
            box(0, -.27 + .02 * i, .55 + i * .38, .16 + .08 * h3(i, 0, 1), .04, .08 + .12 * h3(i, 1, 1), 'c8a8ff')
    boulder_ring(0, 0, .7, 5, 4)
    finish()


def boulder_ring(x, y, r, n, seed):
    for i in range(n):
        a = i * m.tau / n + h3(i, seed, 1)
        M.rock(x + m.cos(a) * r, y + m.sin(a) * r, .05, .16 + .1 * h3(i, seed, 2), rock, seed + i, .7)
        M._painters[M.parts[-1][0].name] = rock_painter(rock, .55, seed + i)
        M._repaint(M.parts[-1][0])


@prop
def standing_stone():
    start('standing_stone')
    for i, (x, y, h) in enumerate(((0, 0, 2.0), (.9, .3, 1.3))):
        ob = frustum(x, y, -.2, .38, .3, h + .2, .26, .2, ruin_d, 5, angle=i, painter=rock_painter(ruin_d, .75, i + 2, .4))
        for v in ob.data.vertices:
            if v.co.z > h - .1:
                v.co.z += .25 * (h3(v.co.x * 5, v.co.y * 5, i) - .5)
        M._repaint(ob)
    finish()


# ================================================================== DRAGONSHARDS
SHARD = {'siberys': ('ffd36a', 'fff2b0'), 'eberron': ('ff4f3a', 'ffb0a0'), 'khyber': ('8f6bff', 'd2c2ff')}


def shard_cluster(name, kind, seed, s=1.0, n=6):
    start(name)
    rp = rock_painter('6f6a62', .6, seed)
    blob(0, 0, .1 * s, .75 * s, .65 * s, .35 * s, '6f6a62', rp, seed, .4)
    c, c2 = SHARD[kind]
    with glow():
        for i in range(n):
            a = i * m.tau / n + h3(seed, i, 1)
            tilt = .45 * (i > 0)
            L_ = s * (1.5 if i == 0 else .6 + .7 * h3(i, seed, 2))
            b = Vector((m.cos(a) * .3 * s * (i > 0), m.sin(a) * .3 * s * (i > 0), .15 * s))
            d = Vector((m.cos(a) * tilt, m.sin(a) * tilt, 1)).normalized()
            r = s * (.16 if i == 0 else .08 + .05 * h3(i, seed, 3))
            limb(tuple(b), tuple(b + d * L_ * .78), r, r * .9, mix(c, c2, h3(i, seed, 4) * .5), 6)
            spike(tuple(b + d * L_ * .78), tuple(b + d * L_), r * .9, c2, 6)
    finish()


# ================================================================== KARRNATH
KMAS = masonry(stone, .42, .26, .14)
KTRIM = masonry(trim, .5, .4, .08)


def karr_emblem(u, v):
    if v > .88:
        return '5e1d27'
    du, dv = (u - .5) * 1.3, v - .42
    if dv * dv + du * du < .045 and not (dv > .0 and abs(du) > .06 and abs(du) < .16 and dv < .09):
        return bone
    if abs(du) < .05 and .23 < v < .3:
        return gold
    return None


def crenels(x0, x1, y, z, d, c=trim, size=.32, gap=.6):
    n = int((x1 - x0) / gap)
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        box(x, y, z, size, d, size * 1.1, c, .02)


@prop
def kwall():
    """Karrnath curtain wall, 4 long along X, 2.4 high, centred on the origin."""
    start('kwall')
    box(0, 0, 0, 4.06, 1.25, .45, shade(stone, .85), .04, masonry(shade(stone, .85), .5, .45, .1))
    box(0, 0, .45, 4.0, 1.05, 1.75, stone, .03, KMAS, sl=(.26, .42))
    box(0, 0, 2.2, 4.06, 1.18, .16, trim, .02, KTRIM)
    crenels(-2, 2, -.42, 2.36, .3)
    crenels(-2, 2, .42, 2.36, .3)
    with glow():
        for sx in (-1, 1):
            box(sx * 1.0, -.53, 1.2, .1, .02, .36, cyan)
    finish()


@prop
def ktower():
    """Karrnath wall tower with a soul-crystal finial and a red banner, ~6 high."""
    start('ktower')
    frustum(0, 0, 0, 1.35, 1.35, .5, 1.28, 1.28, shade(stone, .85), 8, m.pi / 8, masonry(shade(stone, .85), .5, .5), bevel=.04)
    frustum(0, 0, .5, 1.15, 1.15, 3.1, 1.02, 1.02, stone, 8, m.pi / 8, KMAS, sl=(.3,), bevel=.03)
    frustum(0, 0, 3.6, 1.22, 1.22, .25, 1.22, 1.22, trim, 8, m.pi / 8, KTRIM, bevel=.02)
    for i in range(8):
        a = i * m.tau / 8 + m.pi / 8
        box(1.05 * m.cos(a), 1.05 * m.sin(a), 3.85, .38, .38, .38, trim, .02)
    frustum(0, 0, 3.85, .7, .7, 1.4, .03, .03, roof, 8, m.pi / 8, shingles(roof, .18), sl=(.18,))
    limb((0, 0, 5.1), (0, 0, 5.55), .05, .05, steel, 6)
    with glow():
        M.gem(0, 0, 5.4, .2, .7, ice)
        for i in range(4):
            a = i * m.tau / 4 + m.pi / 8
            box(1.09 * m.cos(a), 1.09 * m.sin(a), 2.5, .14, .14, .45, cyan)
    M.flag(0, -1.12, 3.35, .8, 1.5, red, karr_emblem, '553a28', .03)
    for sx in (-1, 1):
        spike((sx * .45, -1.12, 3.36), (sx * .55, -1.12, 3.36), .03, gold, 4)
    finish()


@prop
def kbrazier():
    start('kbrazier')
    box(0, 0, 0, .7, .7, .22, shade(stone, .9), .03, KMAS)
    for i in range(3):
        a = i * m.tau / 3
        limb((.28 * m.cos(a), .28 * m.sin(a), .2), (.12 * m.cos(a), .12 * m.sin(a), 1.0), .045, .035, steel, 5)
    frustum(0, 0, 1.0, .22, .22, .25, .42, .42, steel, 8, painter=planks(steel, .12, 'u', .15))
    frustum(0, 0, 1.24, .4, .4, .05, .38, .38, '2a2426', 8)
    with glow():
        for k, (c, w, hh) in enumerate(((fire1, .2, .55), (fire2, .13, .45), (fire3, .07, .3))):
            for j in range(3 if k < 2 else 1):
                a = j * m.tau / 3 + k
                off = .09 if k < 2 else 0
                M.gem(off * m.cos(a), off * m.sin(a), 1.25, w, hh * (1 + .2 * j), c)
    finish()


@prop
def klamp():
    start('klamp')
    box(0, 0, 0, .5, .5, .2, shade(stone, .9), .03)
    limb((0, 0, .2), (0, 0, 2.5), .07, .055, steel, 6)
    limb((0, 0, 2.35), (.45, 0, 2.55), .03, .03, steel, 4)
    frustum(.45, 0, 2.05, .12, .12, .42, .12, .12, steel, 6)
    with glow():
        M.gem(.45, 0, 2.1, .1, .34, ice)
        M.gem(0, 0, 2.5, .08, .3, cyan)
    finish()


@prop
def kbanner():
    start('kbanner')
    box(0, 0, 0, .55, .55, .25, shade(stone, .9), .03)
    limb((0, 0, .25), (0, 0, 3.9), .06, .05, darkwood, 6)
    limb((-.5, 0, 3.7), (.5, 0, 3.7), .035, .035, steel, 5)
    M.flag(0, -.05, 3.68, .95, 2.1, red, karr_emblem, '553a28', .05)
    spike((0, 0, 3.9), (0, 0, 4.25), .06, gold, 4)
    finish()


@prop
def kobelisk():
    """War memorial obelisk: four soul-blue rune channels and a skull crest."""
    start('kobelisk')
    frustum(0, 0, 0, 1.25, 1.25, .35, 1.15, 1.15, shade(stone, .85), 4, m.pi / 4, KMAS, bevel=.04)
    frustum(0, 0, .35, .95, .95, .4, .85, .85, trim, 4, m.pi / 4, KTRIM, bevel=.03)
    frustum(0, 0, .75, .62, .62, 4.2, .4, .4, stone, 4, m.pi / 4, KMAS, sl=(.5,), bevel=.02)
    frustum(0, 0, 4.95, .4, .4, .6, .02, .02, trim, 4, m.pi / 4, bevel=.01)
    with glow():
        for i in range(4):
            a = i * m.pi / 2
            for k in range(5):
                z = 1.2 + k * .65
                rr = .62 - (.22 * (z - .75) / 4.2) + .01
                box(rr * m.cos(a) * .7071 * 1.0, rr * m.sin(a) * .7071 * 1.0, z, .09, .09, .38, cyan)
    for i in range(4):
        a = i * m.pi / 2 + m.pi / 4
        M.rock(1.4 * m.cos(a), 1.4 * m.sin(a), .05, .22, ruin_d, i, .6)
    finish()


@prop
def kcrates():
    start('kcrates')
    for i, (x, y, z, s) in enumerate(((0, 0, 0, .8), (.85, .1, 0, .7), (.4, .05, .8, .65))):
        box(x, y, z, s, s, s, wood, .02, planks(wood, .16, 'u', .2))
        for e in (-1, 1):
            box(x + e * s * .48, y, z, .06, s * 1.02, s, darkwood)
    for i, (x, y) in enumerate(((-.7, .5), (-.95, -.3))):
        frustum(x, y, 0, .3, .3, .75, .32, .32, wood, 10, painter=planks(wood, .1, 'u', .2))
        for z in (.15, .6):
            frustum(x, y, z, .325, .325, .05, .325, .325, steel, 10)
    finish()


# ================================================================== TALENTA
def stake_(x, y, h, r=.13, c=wood, tip=ivory, lean=0.0, seed=0):
    b = (x + lean * (h3(seed, x, 1) - .5), y + lean * (h3(seed, y, 2) - .5), h)
    limb((x, y, -.1), b, r, r * .85, c, 6, planks(c, .07, 'z', .14))
    spike(b, (b[0], b[1], b[2] + .45), r * .85, tip if tip else c, 6)
    limb((b[0], b[1], b[2] - .35), (b[0], b[1], b[2] - .25), r * .98, r * .98, 'c8b48a', 6)


@prop
def tpalisade():
    """Talenta palisade, 4 long along X: sharpened stakes with bone tips, two lashed rails."""
    start('tpalisade')
    for i in range(11):
        x = -2 + (i + .5) * 4 / 11
        stake_(x, .05 * m.sin(i * 2.1), 1.7 + .45 * h3(i, 3, 1), .17, wood, ivory if i % 3 == 1 else wood, .15, i)
    for z in (.5, 1.25):
        limb((-2.05, -.18, z), (2.05, -.18, z), .07, .07, darkwood, 6)
    with _nul():
        M.flag(.9, -.26, 1.35, .45, .6, teal, None, darkwood, .02)
    finish()


@prop
def ttower():
    """Talenta lookout: four lashed stilts, plank deck, hide roof, clan banner, ~5.5 high."""
    start('ttower')
    for sx in (-1, 1):
        for sy in (-1, 1):
            limb((sx * .95, sy * .95, -.1), (sx * .7, sy * .7, 3.3), .12, .1, wood, 6, planks(wood, .07, 'z'))
    for z in (1.0, 2.0):
        for sx, sy, ex, ey in ((-1, -1, 1, 1), (1, -1, -1, 1)):
            limb((sx * .88 * (1 - z * .08), sy * .88 * (1 - z * .08), z), (ex * .8 * (1 - z * .08), ey * .8 * (1 - z * .08), z + .8), .05, .05, darkwood, 5)
    box(0, 0, 3.0, 2.0, 2.0, .2, wood, .02, planks(wood, .2, 'u', .2))
    for sx in (-1, 1):
        box(sx * .95, 0, 3.2, .12, 2.0, .5, darkwood)
        box(0, sx * .95, 3.2, 2.0, .12, .5, darkwood)
    for sx in (-1, 1):
        for sy in (-1, 1):
            limb((sx * .85, sy * .85, 3.2), (sx * .7, sy * .7, 4.3), .06, .06, wood, 5)
    frustum(0, 0, 4.2, 1.45, 1.45, 1.1, .05, .05, hide, 4, m.pi / 4, lambda p, n: shade(hide, .9 + .2 * h3(int(p.z * 5), 0, 0)), sl=(.22,))
    spike((0, 0, 5.2), (0, 0, 5.9), .05, ivory, 5)
    M.flag(0, -1.0, 3.0, .7, 1.2, clay, lambda u, v: teal if abs(v - .45) < .07 or abs(u - .5) < .06 and v < .75 else ('7a2c24' if v > .85 else None), darkwood, .03)
    finish()


@prop
def ttotem():
    start('ttotem')
    limb((0, 0, -.1), (0, 0, 3.6), .32, .28, wood, 8, planks(wood, .08, 'z', .15))
    for i, (z, c) in enumerate(((.7, clay), (1.6, teal), (2.5, cloth))):
        frustum(0, 0, z, .36, .36, .7, .33, .33, c, 8, painter=lambda p, n, c=c: shade(c, .95 + .1 * h3(int(p.z * 9), 0, 0)))
        for sx in (-1, 1):  # eyes
            box(sx * .13, -.34, z + .45, .12, .06, .1, '1e1612')
        box(0, -.36, z + .15, .3, .06, .08, ivory)
    for sx in (-1, 1):  # wings
        mesh([(sx * .3, 0, 3.0), (sx * 1.35, -.05, 3.35), (sx * 1.25, 0, 3.05), (sx * .3, 0, 2.7)], [(0, 1, 2, 3)], teal)
        for k in range(3):
            limb((sx * (.6 + .3 * k), -.02, 3.1 + .05 * k), (sx * (.7 + .3 * k), -.02, 2.75), .04, .02, (clay, cloth, 'b5453a')[k], 4)
    frustum(0, 0, 3.5, .38, .38, .3, .1, .1, ivory, 8)
    finish()


@prop
def tskeleton():
    """Half-buried great-beast skeleton: arching ribs, spine and a horned skull. ~9 long."""
    start('tskeleton')
    bp = lambda p, n: mix('cdbd98', 'e8dcbc', h3(p.x * 6, p.y * 6, p.z * 6, 3))
    spine = [(-4.5 + i * .9, 0, 2.2 + .6 * m.sin(i / 9 * m.pi) - (.9 if i < 1 else 0)) for i in range(10)]
    M.curve(spine, .22, .12, ivory, None, 6, bp)
    for i in range(2, 8):
        x = spine[i][0]
        for s in (-1, 1):
            pts = [(x, 0, spine[i][2]), (x + .1, s * 1.3, spine[i][2] - .1), (x + .25, s * 1.9, spine[i][2] - 1.0), (x + .35, s * 1.8, -.3)]
            M.curve(pts, .16, .08, ivory, None, 6, bp)
    # skull at +x end, half buried
    sx = 4.6
    blob(sx, 0, .7, 1.1, .8, .7, ivory, bp, 3, .2)
    blob(sx + 1.1, 0, .45, .8, .5, .4, ivory, bp, 4, .2)
    for s in (-1, 1):
        box(sx + .2, s * .55, .85, .35, .1, .25, '2a2018')
        M.curve([(sx - .3, s * .55, 1.1), (sx - .7, s * 1.1, 1.8), (sx - .4, s * 1.4, 2.6)], .2, .03, ivory, None, 6, bp)
    for i in range(5):
        spike((sx + .9 + i * .2, s * .25, .2), (sx + .95 + i * .2, .25, -.05), .05, 'f2ead2', 4)
    M.mound(0, 0, 3.6, 2.6, .25, '8a7a4a', lambda p, n: mix('7d6d44', 'a08c58', h3(p.x * 2, p.y * 2, 0)), 4, 22, 5, .3, -.15, .4)
    finish()


@prop
def tfire():
    start('tfire')
    for i in range(8):
        a = i * m.tau / 8
        M.rock(.65 * m.cos(a), .65 * m.sin(a), .05, .2, rock, i, .7)
    for i in range(3):
        a = i * m.tau / 3
        limb((.45 * m.cos(a), .45 * m.sin(a), .05), (.05 * m.cos(a + 2), .05 * m.sin(a + 2), .35), .07, .06, bark, 5)
    with glow():
        for k, (c, w, hh) in enumerate(((fire1, .2, .6), (fire2, .13, .5), (fire3, .07, .32))):
            for j in range(3 if k < 2 else 1):
                a = j * m.tau / 3 + k
                off = .1 if k < 2 else 0
                M.gem(off * m.cos(a), off * m.sin(a), .1, w, hh * (1 + .2 * j), c)
    finish()


@prop
def track():
    """Hide-drying rack with a pelt and bone charms."""
    start('track')
    for s in (-1, 1):
        limb((s * 1.0, 0, -.1), (s * .9, 0, 2.0), .07, .06, wood, 5)
    limb((-1.1, 0, 1.9), (1.1, 0, 1.9), .06, .06, wood, 5)
    vs = [(-.75, -.02, 1.85), (.75, -.02, 1.85), (.85, -.05, .8), (.4, -.04, .55), (-.3, -.04, .6), (-.8, -.05, .85)]
    mesh(vs, [tuple(range(6))], hide, lambda p, n: mix(hide, cloth, h3(p.x * 6, p.z * 6, 0)))
    for i in range(3):
        limb((-.6 + .6 * i, 0, 1.88), (-.6 + .6 * i, 0, 1.6), .015, .015, 'c8b48a', 3)
        M.jewel(-.6 + .6 * i, 0, 1.55, .07, ivory, None)
    finish()


@prop
def ttent():
    start('ttent')
    r, h = 1.3, 2.2
    n = 9
    frustum(0, 0, 0, r, r, h * .3, r * .93, r * .93, hide, n, painter=planks(hide, .25), sl=(None, .3, .3))
    frustum(0, 0, h * .3, r * .93, r * .93, h * .7, .06, .06, cloth, n, painter=lambda p, n: shade(cloth, .9 + .2 * h3(int(p.z * 6), 0, 0)) if int(p.z * 6) % 3 else clay)
    for i in range(n):
        a = i * m.tau / n
        limb((r * .95 * m.cos(a), r * .95 * m.sin(a), h * .3), (0, 0, h + .3), .04, .035, darkwood, 4)
    box(0, -r * .93, 0, .5, .08, .9, '2a2018')
    finish()


@prop
def tbanner():
    start('tbanner')
    limb((0, 0, -.1), (0, 0, 3.6), .07, .06, wood, 6)
    limb((-.45, 0, 3.4), (.45, 0, 3.4), .04, .04, darkwood, 5)
    M.flag(0, -.05, 3.38, .85, 1.8, clay, lambda u, v: teal if abs(v - .45) < .07 or abs(u - .5) < .06 and v < .75 else ('7a2c24' if v > .85 else None), darkwood, .05)
    for i in range(3):
        limb((-.3 + .3 * i, -.05, 3.4), (-.32 + .3 * i, -.1, 3.0), .03, .015, ('b5453a', teal, ivory)[i], 4)
    M.bone_skull(0, -.08, 3.75, .55, ivory, -1)
    finish()


@prop
def bridge():
    """Old stone bridge along Y (16 long), three arches, broken parapet."""
    start('bridge')
    Lh = 8.0
    for i, y in enumerate((-4.5, 0, 4.5)):
        for s in (-1, 1):
            pass
    box(0, 0, 0, 3.4, 16.4, .5, ruin, .03, RUINP(), sl=(None, None, .8))
    for M_ in M.parts[-1:]:
        for v in M_[0].data.vertices:
            v.co.z += .55 * (1 - (v.co.y / 8.2) ** 2) + 3.0
        M._repaint(M_[0])
    for i, y in enumerate((-5.2, 0, 5.2)):
        box(0, y, -5.5, 2.6, 1.5, 8.6, ruin_d, .03, RUINP(ruin_d), sl=(.5,))
        frustum(0, y - 0, -5.5, 1.5, 1.2, .6, 1.4, 1.1, ruin_d, 6)
    for s in (-1, 1):
        for i in range(16):
            y = -7.75 + i * 1.03
            if (s > 0 and 5 < i < 9) or (s < 0 and i == 12):
                continue
            z = 3.5 + .55 * (1 - (y / 8.2) ** 2)
            box(s * 1.5, y, z, .35, 1.0, .5 + .1 * h3(i, s, 1), ruin_l, .02)
    finish()


# ================================================================== registry
for kind, seeds in (('oak', (1, 2, 3)), ('lush', (4, 5)), ('gold', (6, 7)), ('amber', (8,))):
    for s in seeds:
        nm = f'tree_{kind}_{s}'
        BUILDERS.append((lambda nm=nm, kind=kind, s=s: oak(nm, kind, s, 1.9 + .5 * h3(s, 1, 1), 1.5 + .4 * h3(s, 2, 2), 6 + s % 2)))
        BUILDERS[-1].__name__ = nm
for s in (1, 2, 3):
    BUILDERS.append(lambda s=s: pine(f'pine_{s}', s, 4.0 + .8 * h3(s, 3, 1), 1.2 + .2 * h3(s, 4, 1), 4 + s % 2))
    BUILDERS[-1].__name__ = f'pine_{s}'
for nm, fn in (('bush_1', lambda: bush('bush_1', 1)), ('bush_2', lambda: bush('bush_2', 2, 'oak', 1.2)),
               ('bush_flower', lambda: bush('bush_flower', 3, 'lush', .9, ['c9a0ff', 'f4f0ff', 'b07ae8'])),
               ('rock_1', lambda: boulder('rock_1', 1, .7, .7, rock, .82)), ('rock_2', lambda: boulder('rock_2', 2, 1.1, .55, rock, .8)),
               ('rock_3', lambda: boulder('rock_3', 3, .5, .8, rock_l, .85, 1)), ('boulder', lambda: boulder('boulder', 4, 1.8, .6, rock, .75, 3)),
               ('tuft_1', lambda: tuft('tuft_1', 1)), ('tuft_2', lambda: tuft('tuft_2', 2, '7a9a3a', 'b8b850', 9, .55)),
               ('flowers_violet', lambda: flowers('flowers_violet', 1, ['b48cf0', 'd9c2ff', '8f63d8'])),
               ('flowers_white', lambda: flowers('flowers_white', 2, ['f4f0e6', 'ffe28a', 'f4f0e6'])),
               ('log', lambda: log('log', 1)), ('stump', lambda: stump('stump', 2)),
               ('cliff_1', lambda: cliff('cliff_1', 1)), ('cliff_2', lambda: cliff('cliff_2', 2, 1.9, 4.0, 6)),
               ('cliff_3', lambda: cliff('cliff_3', 3, 1.4, 4.0, 4)),
               ('shard_siberys', lambda: shard_cluster('shard_siberys', 'siberys', 1)),
               ('shard_eberron', lambda: shard_cluster('shard_eberron', 'eberron', 2, .8)),
               ('shard_khyber', lambda: shard_cluster('shard_khyber', 'khyber', 3, 1.1, 7))):
    fn.__name__ = nm
    BUILDERS.append(fn)

if __name__ == '__main__':
    for fn in BUILDERS:
        if not ONLY or fn.__name__ in ONLY:
            fn()
    mf = os.path.join(HERE, 'props_manifest.json')
    old = json.load(open(mf)) if os.path.exists(mf) else {}
    old.update(manifest)
    json.dump(dict(sorted(old.items())), open(mf, 'w'), indent=1)
