"""Batch C03 toolkit: the C01 primitives on top of Blender (blib from C02), plus the surface work Blender makes
cheap: sliced masonry, shingles and planks painted per face, chamfered edges, sculpted ground, faceted rocks,
skin-chain bones, skulls and worms, and per-face tone jitter for a hand-painted look.
"""
import math as m
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'Batch_C02'))
import blib  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

blib.__file__ = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blib.py')
blib.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')


def h3(x, y, z, k=0):
    v = m.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 4.581) * 43758.5453
    return v - m.floor(v)


def noise2(x, y, k=0):
    """Smooth value noise in [0,1]."""
    xi, yi = m.floor(x), m.floor(y)
    xf, yf = x - xi, y - yi
    u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    a, b = h3(xi, yi, 0, k), h3(xi + 1, yi, 0, k)
    c, d = h3(xi, yi + 1, 0, k), h3(xi + 1, yi + 1, 0, k)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


def mix(c1, c2, t):
    a = [int(c1[i:i + 2], 16) for i in (0, 2, 4)]
    b = [int(c2[i:i + 2], 16) for i in (0, 2, 4)]
    return ''.join('%02x' % int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def shade(c, f):
    return ''.join('%02x' % max(0, min(255, int(int(c[i:i + 2], 16) * f))) for i in (0, 2, 4))


def tangent_u(p, n):
    t = Vector((n.y, -n.x, 0))
    if t.length < 1e-4:
        return p.x
    t.normalize()
    return p.x * t.x + p.y * t.y


# ---------------------------------------------------------------- painters
def masonry(c, bw=.2, bh=.11, var=.13, top=None):
    tones = [shade(c, 1 + var), c, shade(c, 1 - var * .8), mix(c, '6b6258', .18)]

    def f(p, n):
        if abs(n.z) > .75:
            if top:
                return top(p, n)
            i, j = m.floor(p.x / (bw * 1.3)), m.floor(p.y / (bw * 1.3))
            return tones[int(h3(i, j, 1) * 4)]
        r = m.floor(p.z / bh + .001)
        u = tangent_u(p, n) / bw + .5 * (r % 2)
        return tones[int(h3(r, m.floor(u), 2) * 4)]
    return f


def shingles(c, rh=.09, var=.3):
    def f(p, n):
        r = m.floor(p.z / rh + .001)
        base = shade(c, 1 + var * .5) if r % 2 else shade(c, 1 - var * .4)
        return shade(base, 1 + (h3(r, m.floor(tangent_u(p, n) / .12), 3) - .5) * var)
    return f


def planks(c, w=.09, axis='u', var=.18):
    def f(p, n):
        q = p.z if axis == 'z' else (tangent_u(p, n) if abs(n.z) < .75 else (p.x if axis == 'u' else p.y))
        k = m.floor(q / w + .001)
        return shade(c, 1 + (h3(k, 0, 4) - .5) * var * 2)
    return f


def bands(cols, axis='z', w=.08, origin=0):
    def f(p, n):
        q = {'z': p.z, 'x': p.x, 'y': p.y}[axis]
        return cols[m.floor((q - origin) / w + .001) % len(cols)]
    return f


# ---------------------------------------------------------------- model
class Model(blib.Model):
    jitter = .07

    def __init__(self, name):
        super().__init__(name)
        self._painters = {}

    def _repaint(self, ob):
        me = ob.data
        color = ob['paint_color']
        painter = self._painters.get(ob.name)
        grade = ob['paint_grade']
        jit = ob.get('jitter', self.jitter)
        attr = me.color_attributes.get('paint') or me.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER')
        if not len(me.vertices):
            return
        zs = [v.co.z for v in me.vertices]
        lo, hi = min(zs), max(zs)
        base = blib.lin(color)
        for poly in me.polygons:
            cen = poly.center
            col = blib.lin(painter(cen, poly.normal)) if painter else base
            f = .69 + .31 * (cen.z - lo) / max(.001, hi - lo) if grade else 1.0
            f *= 1 + (h3(cen.x, cen.y, cen.z, 9) - .5) * 2 * jit
            for li in poly.loop_indices:
                attr.data[li].color = (col[0] * f, col[1] * f, col[2] * f, 1)

    def set_painter(self, ob, painter, grade=None, jitter=None):
        self._painters[ob.name] = painter
        if grade is not None:
            ob['paint_grade'] = grade
        if jitter is not None:
            ob['jitter'] = jitter
        self._repaint(ob)
        return ob

    # -------- slicing (gives painters faces to work with)
    def slice(self, ob, z=None, u=None, v=None, origin=(0, 0, 0)):
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        xs = [p.co.x for p in bm.verts]
        ys = [p.co.y for p in bm.verts]
        zs = [p.co.z for p in bm.verts]
        for step, no, lo, hi, o in ((z, (0, 0, 1), min(zs), max(zs), origin[2]),
                                    (u, (1, 0, 0), min(xs), max(xs), origin[0]),
                                    (v, (0, 1, 0), min(ys), max(ys), origin[1])):
            if not step:
                continue
            k = m.ceil((lo - o) / step + 1e-6)
            while o + k * step < hi - 1e-4:
                c = Vector(no) * (o + k * step)
                geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=c, plane_no=no)
                k += 1
        bm.to_mesh(ob.data)
        bm.free()
        self._repaint(ob)
        return ob

    # -------- C01 primitive signatures
    def box3(self, x, y, z, w, d, h, c, bone=None, bevel=0.0, painter=None, sl=None):
        ob = self.frustum(x, y, z, w * .7071, d * .7071, h, w * .7071, d * .7071, c, 4, bone, m.pi / 4, painter)
        if sl:
            self.slice(ob, *sl)
        if bevel:
            self.bevel(ob, bevel)
        return ob

    def frustum3(self, x, y, z, rx, ry, h, tx, ty, c, n=8, bone=None, angle=0, painter=None, sl=None, bevel=0.0):
        ob = self.frustum(x, y, z, rx, ry, h, tx, ty, c, n, bone, angle, painter)
        if sl:
            self.slice(ob, *sl)
        if bevel:
            self.bevel(ob, bevel)
        return ob

    def ring(self, x, y, z, r, thick, h, c, n=16, bone=None, angle=0, arc=1.0):
        segs = max(1, int(round(n * arc)))
        for i in range(segs):
            a0 = 2 * m.pi * i / n + angle
            a1 = 2 * m.pi * (i + 1) / n + angle
            pts = []
            for zz in (z, z + h):
                for rr in (r - thick / 2, r + thick / 2):
                    for a in (a0, a1):
                        pts.append((x + rr * m.cos(a), y + rr * m.sin(a), zz))
            fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
            self.mesh(pts, fs, c, bone)

    # -------- ground and nature
    def mound(self, x, y, rx, ry, h, c, painter=None, rings=5, segs=20, seed=0, rough=.25, z0=0.0, flat=.6):
        """Sculpted irregular ground plate: flat top of height h, eroded slope to z0 at the rim."""
        vs, fs = [(x, y, z0 + h)], []
        for i in range(1, rings + 1):
            t = i / rings
            for j in range(segs):
                a = m.tau * j / segs + (i % 2) * m.pi / segs
                wob = 1 + rough * (noise2(m.cos(a) * 2.3 + seed, m.sin(a) * 2.3, seed) - .5)
                rr = t * wob
                if t <= flat:
                    zz = h * (1 + .12 * (noise2(rr * m.cos(a) * 5 + seed, rr * m.sin(a) * 5, seed + 3) - .5))
                else:
                    s = (t - flat) / (1 - flat)
                    zz = h * (1 - s ** 1.6) * (1 + .3 * (noise2(a * 3 + seed, s * 3, seed + 5) - .5))
                if i == rings:
                    zz = 0
                vs.append((x + rx * rr * m.cos(a), y + ry * rr * m.sin(a), z0 + zz))
        for j in range(segs):
            fs.append((0, 1 + j, 1 + (j + 1) % segs))
        for i in range(1, rings):
            b0, b1 = 1 + (i - 1) * segs, 1 + i * segs
            for j in range(segs):
                j2 = (j + 1) % segs
                fs.append((b0 + j, b1 + j, b1 + j2))
                fs.append((b0 + j, b1 + j2, b0 + j2))
        vs.append((x, y, z0 - .02))
        last = 1 + (rings - 1) * segs
        for j in range(segs):
            fs.append((len(vs) - 1, last + (j + 1) % segs, last + j))
        return self.mesh(vs, fs, c, None, painter, grade=False)

    def rock(self, x, y, z, s, c, seed=0, flat=.7, bone=None):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
        for v in bm.verts:
            k = .75 + .5 * h3(v.co.x + seed, v.co.y, v.co.z, seed)
            v.co = Vector((v.co.x * s * k, v.co.y * s * k * (.8 + .4 * h3(seed, 1, 2)), max(v.co.z, -.35) * s * k * flat))
            v.co += Vector((x, y, z))
        me = bpy.data.meshes.new('rock')
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new('rock', me)
        bpy.context.collection.objects.link(ob)
        self._paint(ob, c, None, True)
        self.parts.append((ob, bone))
        return ob

    def tuft(self, x, y, z, c, s=1.0, seed=0):
        for i in range(4):
            a = i * m.tau / 4 + h3(x, y, i, seed) * 1.2
            L = (.09 + .06 * h3(x, i, y, seed)) * s
            self.spike((x, y, z), (x + m.cos(a) * L * .45, y + m.sin(a) * L * .45, z + L), .018 * s, c, None, 3)

    def scatter(self, x, y, rx, ry, n, fn, seed=0, keep=None):
        k = 0
        i = 0
        while k < n and i < n * 20:
            i += 1
            a = h3(i, seed, 0, 11) * m.tau
            r = m.sqrt(h3(i, seed, 1, 12))
            px, py = x + rx * r * m.cos(a), y + ry * r * m.sin(a)
            if keep and not keep(px, py):
                continue
            fn(px, py, k)
            k += 1

    # -------- organic
    def bone_skull(self, x, y, z, s, c='e3cf9a', facing=-1, bone=None, horns=None, dark='241d1a'):
        """Big beast skull (Talenta trophies): skin-chain cranium and snout, sculpted sockets, teeth."""
        f = facing
        P = lambda dx, dy, dz: (x + dx * s, y + f * dy * s, z + dz * s)
        sock = [Vector(P(sx * .17, .2, .1)) for sx in (-1, 1)]
        nost = [Vector(P(sx * .05, .55, .06)) for sx in (-1, 1)]

        def paint(p, n):
            for q in sock:
                if (p - q).length < .1 * s:
                    return dark
            for q in nost:
                if (p - q).length < .045 * s:
                    return dark
            return c
        ob = self.skin({'c': [P(0, -.12, .12, ) + (.22 * s, .2 * s), P(0, .08, .1) + (.24 * s, .17 * s),
                              P(0, .32, .04) + (.15 * s, .11 * s), P(0, .58, 0) + (.09 * s, .08 * s)]},
                       c, paint, 1, bone)
        for q in sock:
            self.push(ob, q, .12 * s, -.05 * s)
        # brow ridges and lower jaw
        jaw = self.skin({'j': [P(sx * .12, -.05, -.1) + (.05 * s,) for sx in (-1,)] + [P(0, .5, -.12) + (.06 * s,)] +
                         [P(.12, -.05, -.1) + (.05 * s,)]}, c, None, 0, bone)
        for i in range(5):
            t = i / 4
            for sx in (-1, 1):
                self.spike(P(sx * (.13 - .07 * t), .12 + .4 * t, -.04), P(sx * (.13 - .07 * t), .14 + .4 * t, -.14), .022 * s,
                           'f2ead2', bone, 4)
        if horns:
            for sx in (-1, 1):
                self.curve([P(sx * .16, -.02, .22), P(sx * .3, -.12, .36), P(sx * .38, -.06, .55), P(sx * .36, .08, .7)],
                           .07 * s, .006, horns, bone, 6)
        return ob

    def flag(self, x, y, z, w, h, c, emblem=None, pole='553a28', wave=.04, segs=10, bone=None, side=1):
        """Cloth banner hanging from a crossbar, with a sine ripple and a painted emblem fn(u, v)->hex|None."""
        vs, fs = [], []
        rows = 10
        for j in range(rows + 1):
            for i in range(segs + 1):
                u, v = i / segs, j / rows
                vs.append((x - w / 2 + w * u, y + wave * m.sin(u * m.pi * 2 + v * 2) * (.4 + .6 * v), z - h * v))
        for j in range(rows):
            for i in range(segs):
                a = j * (segs + 1) + i
                fs.append((a, a + 1, a + segs + 2, a + segs + 1))
        # swallowtail
        x0 = x - w / 2

        def paint(p, n):
            u, v = (p.x - x0) / w, (z - p.z) / h
            if emblem:
                e = emblem(u, v)
                if e:
                    return e
            return c
        ob = self.mesh(vs, fs, c, bone, paint, grade=False)
        self.limb((x - w / 2 - .03, y, z + .01), (x + w / 2 + .03, y, z + .01), .014, .014, pole, bone, 5)
        return ob


def catmull(pts, per=4):
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        for k in range(per):
            t = k / per
            p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2])
    return out


def _tube(self, pts, radii, c, bone=None, n=12, per=4, painter=None, cap=True):
    """Smooth swept tube (Catmull-Rom path, parallel-transport frames). radii: per control point (r or (rx, ry))."""
    path = catmull(pts, per)
    rr = [(r, r) if not isinstance(r, (tuple, list)) else r for r in radii]
    rs = []
    for i in range(len(rr) - 1):
        for k in range(per):
            t = k / per
            rs.append((rr[i][0] + (rr[i + 1][0] - rr[i][0]) * t, rr[i][1] + (rr[i + 1][1] - rr[i][1]) * t))
    rs.append(rr[-1])
    vs, fs = [], []
    t0 = (path[1] - path[0]).normalized()
    nrm = Vector((1, 0, 0)) if abs(t0.x) < .9 else Vector((0, 1, 0))
    nrm = (nrm - t0 * nrm.dot(t0)).normalized()
    for i, p in enumerate(path):
        tg = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        nrm = (nrm - tg * nrm.dot(tg)).normalized()
        bn = tg.cross(nrm)
        for j in range(n):
            a = m.tau * j / n
            vs.append(tuple(p + nrm * (m.cos(a) * rs[i][0]) + bn * (m.sin(a) * rs[i][1])))
    for i in range(len(path) - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            fs.append((a, b, b + n, a + n))
    if cap:
        fs.append(tuple(reversed(range(n))))
        fs.append(tuple(range((len(path) - 1) * n, len(path) * n)))
    ob = self.mesh(vs, fs, c, bone, painter, grade=False)
    return ob, path


Model.tube = _tube
