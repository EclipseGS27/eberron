"""Batch C05: the Fractured Crossing battlefield. Heightfield, painted ground textures and prop placements.

  <venv>/bin/python -I layout.py      ->  assets/env/terrain_core.webp, terrain_outer.webp, detail.webp, layout.json
                                          and _height.npy (read by terrain.py, which builds terrain.glb)

Everything here is in sim coordinates: x grows east (0..160), y grows south (0..64), heights in map units.
The play rectangle stays exactly flat at height 0 (units walk on the y=0 plane); everything around it is dressing:
a forested plateau behind cliffs to the north, west and east, and a river ravine with a waterfall to the south.
"""
import json
import math as m
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'env'))
os.makedirs(OUT, exist_ok=True)

MAP_W, MAP_H = 160, 64
MID = MAP_W / 2  # the central crossing
D = MAP_W - 96  # extra length of the contested field compared with the first (96-unit) layout
LANE_HW = 3.5
GRID = [(9.5, 27.5), (MAP_W - 18.5, 27.5)]  # build-grid top-left corners, 9 x 9
NEXUS = [(6, 32), (MAP_W - 6, 32)]
GATE_X = [(38, 29), (MAP_W - 38, MAP_W - 29)]
LANE_Y = (14, 50)
TOWERS = [(gx + (-3 if t == 0 else 3), ly + (4.5 if li == 0 else -4.5)) for t in (0, 1) for gx in GATE_X[t] for li, ly in enumerate(LANE_Y)]
ANCHORS = [(MID, 25.5), (MID, 38.5)]
SPAWNS = [(10, 24), (MAP_W - 10, 24)]
POOL = (MID, 57.6, 2.1)
# mid-field shrines: rune circles with standing stones halfway between the outer gates and the crossing
SHRINES = [(59, 32), (MAP_W - 59, 32)]

# full terrain extent and texture regions
EXT = (-72.0, -56.0, 168.0 + D, 120.0)  # x0, y0, x1, y1
CORE = (-8.0, -8.0, 104.0 + D, 72.0)
CORE_PPU = 32
OUTER_PPU = 8
HRES = 0.5

LANES = []
for flip in (False, True):
    pts = [(8, 31), (20, 27), (25, 14), (40, 14), (60, 16.5), (MAP_W - 60, 16.5), (MAP_W - 40, 14), (MAP_W - 25, 14), (MAP_W - 20, 27), (MAP_W - 8, 31)]
    LANES.append([(x, MAP_H - y) if flip else (x, y) for x, y in pts])


# ------------------------------------------------------------------ noise
_rng = np.random.default_rng(7)
_LAT = _rng.random((8, 256, 256)).astype(np.float32)


def vnoise(X, Y, f, k=0):
    x, y = X * f + 17.3 * k, Y * f + 9.1 * k
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    xf, yf = (x - xi).astype(np.float32), (y - yi).astype(np.float32)
    u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    L = _LAT[k % 8]
    a = L[xi & 255, yi & 255]; b = L[(xi + 1) & 255, yi & 255]
    c = L[xi & 255, (yi + 1) & 255]; d = L[(xi + 1) & 255, (yi + 1) & 255]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


def fbm(X, Y, f, k=0, oct=4, g=.5):
    s, amp, tot = 0, 1.0, 0
    for i in range(oct):
        s = s + amp * vnoise(X, Y, f * 2 ** i, k + i)
        tot += amp
        amp *= g
    return s / tot


def n1(t, f, k):  # 1-D noise
    t = np.asarray(t, dtype=np.float64)
    return vnoise(t, np.zeros_like(t) + 3.3 * k, f, k)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the land
def yN(x): return 2.4 + 1.9 * n1(x, .09, 1) + .6 * n1(x, .35, 2)
def xW(y): return -2.6 - 1.6 * n1(y, .1, 3)
def xE(y): return MAP_W + 2.6 + 1.6 * n1(y, .1, 4)
def yS(x):
    v = 61.7 + 1.3 * n1(x, .08, 5) + .4 * n1(x, .4, 6)
    return v + (62.0 - v) * np.exp(-((np.asarray(x) - MID) / 3.5) ** 2)
def yB(x): return 82.0 + 2.5 * n1(x, .07, 7)
def yR(x): return 71.5 + 2.6 * np.sin(np.asarray(x) * .055 + .8) + 1.2 * n1(x, .15, 8)


PLATEAU = 3.4
RIVER_Z = -4.6


def height(X, Y):
    X = np.asarray(X, np.float64); Y = np.asarray(Y, np.float64)
    d = np.maximum.reduce([yN(X) - Y, xW(Y) - X, X - xE(Y)])
    hills = fbm(X, Y, .045, 2, 4)
    plat = PLATEAU * smooth(0, 1.0, d) + .05 * np.maximum(d - 1, 0) + 2.4 * (hills - .4) * smooth(2, 12, d) + .25 * smooth(.6, 2, d) * vnoise(X, Y, .5, 3)
    H = np.where(d > 0, plat, 0.0)
    # ravine
    ys = yS(X); yb = yB(X); yr = yR(X)
    inr = Y > ys
    bank = -4.35 + .25 * vnoise(X, Y, .3, 4)
    ch = np.abs(Y - yr)
    bed = np.where(ch < 4.2, RIVER_Z - .9 * smooth(4.2, 2.5, ch) - .1, bank + .3 * smooth(4.5, 8, ch) * vnoise(X, Y, .2, 5))
    drop = smooth(0, 1.1, Y - ys)
    rav = 0 * (1 - drop) + bed * drop
    south = -1.0 + 3.2 * smooth(1.5, 18, Y - yb) + 1.6 * (hills - .4) * smooth(3, 14, Y - yb)
    rise = smooth(0, 1.2, Y - yb)
    rav = rav * (1 - rise) + south * rise
    H = np.where(inr, np.minimum(np.where(d > 0, plat, 0), 0) * 0 + rav, H)
    # spring pool and stream to the waterfall
    px, py, pr = POOL
    dp = np.hypot(X - px, Y - py)
    H = np.where(dp < pr + .4, np.minimum(H, -.45 * smooth(pr + .4, pr - .6, dp)), H)
    st = (np.abs(X - px) < 1.1) & (Y > py) & (Y <= ys + .05)
    H = np.where(st, np.minimum(H, -.35 * smooth(1.1, .6, np.abs(X - px))), H)
    return H


def field_mask(X, Y):
    """Inside the flat play field (not plateau, not ravine)."""
    return (Y >= yN(X)) & (X >= xW(Y)) & (X <= xE(Y)) & (Y <= yS(X))


# ------------------------------------------------------------------ distance helpers
def seg_dist(X, Y, a, b):
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
    return np.hypot(X - (ax + t * dx), Y - (ay + t * dy)), t


def lane_dist(X, Y):
    """Distance to the nearest lane centreline, and the arc length along that lane (for curb blocks)."""
    best = np.full(np.shape(X), 1e9, np.float32)
    s_at = np.zeros(np.shape(X), np.float32)
    for pts in LANES:
        s0 = 0.0
        for a, b in zip(pts, pts[1:]):
            d, t = seg_dist(X, Y, a, b)
            L = m.hypot(b[0] - a[0], b[1] - a[1])
            sel = d < best
            best = np.where(sel, d, best)
            s_at = np.where(sel, s0 + t * L, s_at)
            s0 += L
    return best, s_at


def rrect(X, Y, cx, cy, hw, hh, r):
    qx = np.abs(X - cx) - hw + r
    qy = np.abs(Y - cy) - hh + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


PLAZA = [(12.0, 32.0, 13.5, 13.0, 6.0), (MAP_W - 12.0, 32.0, 13.5, 13.0, 6.0)]


# ------------------------------------------------------------------ placements
class Layout:
    def __init__(self):
        self.items = {}
        self.foot = []  # (x, y, r) occupied footprints
        self.shadows = []  # (x, y, r, h) for baked shadows

    def add(self, name, x, y, rot=0.0, s=1.0, z=None, sy=None, sz=None, r=1.0, h=1.0, shadow=True):
        zz = float(height(x, y)) if z is None else z
        self.items.setdefault(name, []).append([round(x, 3), round(y, 3), round(zz, 3), round(rot, 3), round(s, 3),
                                                round(sy if sy is not None else s, 3), round(sz if sz is not None else s, 3)])
        self.foot.append((x, y, r * s))
        if shadow:
            self.shadows.append((x, y, r * s, h * (sz if sz is not None else s)))

    def free(self, x, y, r):
        for fx, fy, fr in self.foot:
            if (x - fx) ** 2 + (y - fy) ** 2 < (r + fr) ** 2:
                return False
        return True


rng = np.random.default_rng(2026)
LY = Layout()
sc = lambda a: float(np.asarray(a).ravel()[0])


def important(x, y, pad=0.0):
    """Ground the players need to see or walk: lanes, plazas, grids, gates, towers, anchors, the crossing path."""
    d, _ = lane_dist(np.array([x]), np.array([y]))
    if d[0] < LANE_HW + .9 + pad:
        return True
    for (cx, cy, hw, hh, r) in PLAZA:
        if sc(rrect(np.array([x]), np.array([y]), cx, cy, hw, hh, r)) < .8 + pad:
            return True
    for t in (0, 1):
        for gx in GATE_X[t]:
            for ly in LANE_Y:
                if abs(x - gx) < 2.6 + pad and abs(y - ly) < 5.6 + pad:
                    return True
    for tx, ty in TOWERS:
        if m.hypot(x - tx, y - ty) < 2.8 + pad:
            return True
    for ax, ay in ANCHORS:
        if m.hypot(x - ax, y - ay) < 4.4 + pad:
            return True
    if abs(x - MID) < 2.4 + pad and 16 < y < 48:
        return True
    if m.hypot(x - MID, y - 32) < 5.2 + pad:
        return True
    for fx in (38, MAP_W - 38):
        if m.hypot(x - fx, y - 32) < 2.6 + pad:
            return True
    for fx, fy in SHRINES:
        if m.hypot(x - fx, y - fy) < 3.6 + pad:
            return True
    for sx, sy in SPAWNS:
        if m.hypot(x - sx, y - sy) < 2.5 + pad:
            return True
    px, py, pr = POOL
    if m.hypot(x - px, y - py) < pr + 1 + pad or (abs(x - px) < 1.8 + pad and y > py):
        return True
    return False


def occludes(x, y, h):
    """A tall prop hides the ground north of it (the camera looks north): keep that ground clear of lanes etc."""
    k = 0.0
    while k <= h * .8:
        if important(x, y - k, -.6):
            return True
        k += .7
    return False


TREES = ['tree_oak_1', 'tree_oak_2', 'tree_oak_3', 'tree_lush_4', 'tree_lush_5', 'tree_gold_6', 'tree_gold_7', 'tree_amber_8']
PINES = ['pine_1', 'pine_2', 'pine_3']


def pick_tree(x, y, pine_bias=0.0):
    g = float(fbm(np.array([x]), np.array([y]), .06, 6, 2)[0])
    if rng.random() < .15 + pine_bias + .3 * (g < .42):
        return PINES[rng.integers(3)], 1.15
    if g > .58 and rng.random() < .7:
        return TREES[5 + rng.integers(3)], 1.0
    return TREES[rng.integers(5)], 1.0


# ---- cliffs: rows of rock columns along the plateau edges and the ravine
def cliff_row(points, base_z, top_z, outward):
    for x, y in points:
        name = f'cliff_{1 + rng.integers(3)}'
        hgt = top_z(x, y) - base_z(x, y)
        s = .95 + .35 * rng.random()
        LY.add(name, x, y, rng.random() * 6.28, s, z=base_z(x, y), sz=max(.3, hgt / 4.0) * (1 + .08 * rng.random()), r=1.4, h=0, shadow=False)


xs = np.arange(-60, 157 + D, 2.1)
cliff_row([(x + rng.random() * .6, sc(yN(x)) - .7) for x in xs if xW(sc(yN(x))) - 1 < x < xE(sc(yN(x))) + 1 or True],
          lambda x, y: -.6, lambda x, y: PLATEAU + .2, (0, -1))
ys_ = np.arange(-40, 61, 2.1)
cliff_row([(sc(xW(y)) - .7, y + rng.random() * .6) for y in ys_ if y > yN(sc(xW(y))) - 1], lambda x, y: -.6, lambda x, y: PLATEAU + .2, (-1, 0))
cliff_row([(sc(xE(y)) + .7, y + rng.random() * .6) for y in ys_ if y > yN(sc(xE(y))) - 1], lambda x, y: -.6, lambda x, y: PLATEAU + .2, (1, 0))
# ravine north wall (faces the camera): from the river bank up to the field
rav = [(x + rng.random() * .5, sc(yS(x)) + .75) for x in np.arange(-66, 163 + D, 2.0) if abs(x - MID) > 2.2]
cliff_row(rav, lambda x, y: RIVER_Z - .2, lambda x, y: (PLATEAU + .2) if (x < sc(xW(y)) or x > sc(xE(y))) else .18, (0, 1))
# ravine south wall
cliff_row([(x + rng.random() * .5, sc(yB(x)) + 1.2) for x in np.arange(-66, 163 + D, 2.4)], lambda x, y: RIVER_Z - .2, lambda x, y: -.8, (0, -1))
# waterfall lip stones
for sx in (-1, 1):
    LY.add('cliff_3', MID + sx * 2.0, sc(yS(MID)) + .6, rng.random() * 6, .8, z=RIVER_Z - .2, sz=(4.8 / 4), r=1.2, h=0, shadow=False)


# ---- forests on the plateaus and the south bank (Poisson-ish dart throwing on a coarse grid)
def forest(region, spacing, n_try, pine_bias=0.0, clear=.66):
    x0, y0, x1, y1 = region
    for _ in range(n_try):
        x, y = x0 + rng.random() * (x1 - x0), y0 + rng.random() * (y1 - y0)
        hz = float(height(x, y))
        d_out = max(sc(yN(x)) - y, sc(xW(y)) - x, x - sc(xE(y)))
        south = y > sc(yB(x)) + 2.4
        if not ((d_out > 2.2 and y < sc(yS(x)) - 1.5) or south):
            continue
        if float(fbm(np.array([x]), np.array([y]), .05, 4, 3)[0]) > clear:  # meadows
            continue
        if not LY.free(x, y, spacing * .5):
            continue
        name, k = pick_tree(x, y, pine_bias + (.25 if south else 0))
        s = (.85 + .4 * rng.random()) * k
        LY.add(name, x, y, rng.random() * 6.28, s, z=hz - .1, r=spacing * .5 / s, h=4.6)


forest((-62, -38, 158 + D, 4), 2.3, 10400)
forest((-62, 4, 1, 62), 2.3, 2500)
forest((95 + D, 4, 158 + D, 62), 2.3, 2500)
forest((-62, 80, 158 + D, 112), 2.5, 7800, .2)

# meadow dressing on plateaus: rocks, bushes, flowers, ruins
for _ in range(1170):
    x, y = -60 + rng.random() * (216 + D), -42 + rng.random() * 160
    d_out = max(sc(yN(x)) - y, sc(xW(y)) - x, x - sc(xE(y)))
    ok = (d_out > 1.8 and y < sc(yS(x)) - 1.5) or y > sc(yB(x)) + 2.6
    if not ok or not LY.free(x, y, .8):
        continue
    r = rng.random()
    name = ('bush_1', 'bush_2', 'bush_flower', 'rock_1', 'rock_2', 'flowers_violet', 'flowers_white', 'tuft_2')[int(r * 8)]
    LY.add(name, x, y, rng.random() * 6.28, .9 + .5 * rng.random(), r=.6, h=.8)

# plateau ruins (an old causeway of arches on the northern heights, as in the concept)
for x, y, nm, rot in ((14, -6.5, 'ruin_arch', 0), (22, -7.5, 'ruin_wall', .1), (31, -6, 'ruin_arch_broken', -.15), (42, -7.2, 'ruin_arch', -.05),
                      (51, -6.4, 'ruin_wall', .15), (60, -8, 'ruin_arch_broken', 0), (70, -7, 'ruin_column', 0), (84, -8, 'ruin_arch', .05),
                      (92, -6.8, 'ruin_column_broken', 0), (101, -7.5, 'ruin_wall', -.2), (111, -6.3, 'ruin_arch_broken', .2), (120, -7.2, 'ruin_arch', .1),
                      (133, -7.5, 'ruin_wall', -.2), (143, -6.3, 'ruin_arch_broken', .2),
                      (-9, 14, 'ruin_column', 0), (-10, 46, 'ruin_wall', 1.57), (106 + D, 18, 'ruin_arch', 1.57), (105 + D, 47, 'ruin_column_broken', 0),
                      (40, -14, 'ruin_column', 0), (MID, -14, 'standing_stone', 0), (88 + D, -12, 'standing_stone', .5), (2, -10, 'standing_stone', 2.0)):
    LY.add(nm, x, y, rot, 1.0, r=2.5, h=3.5)
for x, y, nm in ((24, -4.8, 'shard_siberys'), (66, -4.5, 'shard_eberron'), (98, -4.6, 'shard_khyber'), (130, -4.5, 'shard_siberys'),
                 (-6.5, 30, 'shard_khyber'), (102.5 + D, 33, 'shard_siberys'),
                 (30, 84.5, 'shard_khyber'), (70, 85, 'shard_eberron'), (102, 84.5, 'shard_siberys'), (134, 85, 'shard_eberron')):
    LY.add(nm, x, y, rng.random() * 6, 1.3, r=1.2, h=1.5)

# ---- the ravine: river rocks, bank boulders, a ruined bridge
for _ in range(284):
    x = -62 + rng.random() * (220 + D)
    yr = sc(yR(x))
    y = yr + (rng.random() - .5) * 15
    if not (sc(yS(x)) + 1.8 < y < sc(yB(x)) - .6) or not LY.free(x, y, .8):
        continue
    inwater = abs(y - yr) < 3.8
    nm = ('rock_1', 'rock_2', 'rock_3', 'boulder')[rng.integers(4)] if inwater or rng.random() < .55 else ('bush_1', 'tuft_2', 'tuft_1')[rng.integers(3)]
    LY.add(nm, x, y, rng.random() * 6, .7 + .5 * rng.random(), z=float(height(x, y)) - (.25 if inwater else 0), r=.8, h=.6)
for bx in (21.0, MAP_W - 21.0):
    LY.add('bridge', bx, (sc(yS(bx)) + sc(yB(bx))) / 2 + .3, 0, 1.0, z=-3.45, sy=(sc(yB(bx)) - sc(yS(bx)) + 1.5) / 16.4, r=3, h=1, shadow=False)

# ---- walls: Karrnath curtain walls and towers flank the western gates, a Talenta palisade the eastern ones
def wall_run(kind_wall, kind_tower, x, y0, y1, end_tower=False):
    """A wall along y from y0 to y1 at x (segments overlap a little so the run reads as continuous)."""
    n = max(1, int(m.ceil(abs(y1 - y0) / 3.8)))
    for i in range(n):
        yc = y0 + (i + .5) * (y1 - y0) / n
        LY.add(kind_wall, x, yc, m.pi / 2, 1.0, sy=1.0, r=1.0, h=2.4)
    if end_tower:
        LY.add(kind_tower, x, y1, rng.random() * .3, .8, r=1.1, h=5)


for t, (kw, kt) in enumerate((('kwall', 'ktower'), ('tpalisade', 'ttower'))):
    ts = .85 if t == 0 else .72
    for gi, gx in enumerate(GATE_X[t]):
        # north lane: a tower beside the gate and a wing wall into the cliff; south lane: into the ravine
        LY.add(kt, gx, 8.4, .2, ts, r=1.2, h=5)
        wall_run(kw, kt, gx, 8.4 - 1.1, sc(yN(gx)) - .6)
        LY.add(kt, gx, 64 - 8.4, .2, ts, r=1.2, h=5)
        wall_run(kw, kt, gx, 64 - 8.4 + 1.1, sc(yS(gx)) - 1.6)
        if gi == 1:  # the inner gates continue as the sanctuary wall, leaving the middle open
            wall_run(kw, kt, gx, 18.9, 24.2, True)
            wall_run(kw, kt, gx, 64 - 18.9, 64 - 24.2, True)

# ---- sanctuary dressing
K = [('kobelisk', 23.6, 32, 0), ('kbrazier', 1.8, 21.5, 0), ('kbrazier', 1.8, 42.5, 0), ('kbrazier', 21.5, 40.5, 0), ('kbrazier', 21.5, 23.5, 0),
     ('kbanner', 4.5, 25.0, 0), ('kbanner', 4.5, 39.0, 0), ('kbanner', 14, 22.8, 0), ('kbanner', 14, 41.2, 0),
     ('klamp', 8.6, 26.4, 0), ('klamp', 19.4, 26.4, 3.14), ('klamp', 8.6, 37.6, 0), ('klamp', 19.4, 37.6, 3.14),
     ('kcrates', 2.5, 46.5, .4), ('kcrates', 3.0, 17.6, -.3), ('kcrates', 25.8, 44.2, 1.2), ('kobelisk', 8, 47.5, 0),
     ('klamp', 26.8, 26.0, 0), ('klamp', 26.8, 38.0, 0)]
for nm, x, y, rot in K:
    LY.add(nm, x, y, rot, 1.0, r=.8, h=3)
T = [('ttotem', 72.4, 32, 0), ('tfire', 94.0, 22.5, 0), ('tfire', 94.0, 41.5, 0), ('ttent', 93.5, 18.8, .3), ('ttent', 93.8, 45.5, -.2),
     ('ttent', 89.5, 46.8, 1.0), ('track', 89.8, 18.2, .2), ('track', 75.0, 44.4, -.4),
     ('tbanner', 91.5, 25.0, 0), ('tbanner', 91.5, 39.0, 0), ('tbanner', 82, 22.8, 0), ('tbanner', 82, 41.2, 0),
     ('ttotem', 76.6, 26.4, 0), ('ttotem', 76.6, 37.6, 0), ('ttotem', 87.4, 26.4, 0), ('ttotem', 87.4, 37.6, 0),
     ('tskeleton', 82.5, 58.0, .05)]
for nm, x, y, rot in T:  # coordinates written for the 96-unit map: shift east with the sanctuary
    LY.add(nm, x + D, y, rot, 1.0, r=.8 if nm != 'tskeleton' else 4.5, h=2.5)

# ---- the central crossing: ruined rotunda, anchor stones, crystal fonts
LY.add('ruin_arch', MID, 32, 0, 1.0, r=1.0, h=3)  # arch straddles the crossing path
for i, a in enumerate((25, 55, 125, 155, 205, 235, 305, 335)):
    x, y = MID + 5.6 * m.cos(m.radians(a)), 32 + 5.6 * m.sin(m.radians(a))
    LY.add('ruin_column_broken' if i % 3 == 1 else 'ruin_column', x, y, rng.random() * 6, .95, r=.6, h=3)
for ax, ay in ANCHORS:
    for a in (40, 140, 220, 320):
        LY.add('rune_stone', ax + 4.9 * m.cos(m.radians(a)), ay + 4.9 * m.sin(m.radians(a)), m.radians(a) + 1.57, .85, r=.6, h=2.2)
for fx in (38, MAP_W - 38):
    LY.add('shard_khyber', fx, 32, rng.random() * 6, 1.25, r=1.0, h=1.6)
    for a in (0, 120, 240):
        LY.add('standing_stone', fx + 2.9 * m.cos(m.radians(a + 30)), 32 + 2.9 * m.sin(m.radians(a + 30)), m.radians(a), .7, r=.6, h=1.5)
for sx, sy in SHRINES:  # a ring of six standing stones around a Siberys shard
    LY.add('shard_siberys', sx, sy, rng.random() * 6, 1.1, r=1.0, h=1.6)
    for a in range(0, 360, 60):
        LY.add('standing_stone', sx + 3.9 * m.cos(m.radians(a)), sy + 3.9 * m.sin(m.radians(a)), m.radians(a) + 1.57, .75, r=.6, h=1.6)


# ---- field dressing: groves on the central island and the strips beside the lanes
def scatter(region, n, choices, rmin, tall=False, smin=.8, smax=1.25, inside=None):
    x0, y0, x1, y1 = region
    k = 0
    for _ in range(n * 40):
        if k >= n:
            break
        x, y = x0 + rng.random() * (x1 - x0), y0 + rng.random() * (y1 - y0)
        if not field_mask(np.array([x]), np.array([y]))[0]:
            continue
        if inside and not inside(x, y):
            continue
        if important(x, y) or not LY.free(x, y, rmin):
            continue
        s = smin + (smax - smin) * rng.random()
        if tall and occludes(x, y, 4.5 * s):
            continue
        nm = choices[rng.integers(len(choices))]
        if callable(nm):
            nm, kk = nm(x, y)
            s *= kk
        LY.add(nm, x, y, rng.random() * 6.28, s, r=rmin / s, h=4.5 if tall else .8)
        k += 1


tree_pick = lambda x, y: pick_tree(x, y)
island = (27, 20, MAP_W - 27, 44)
scatter(island, 72, [tree_pick], 1.7, True, .75, 1.05)
scatter(island, 100, ['bush_1', 'bush_2', 'bush_flower', 'rock_1', 'rock_3'], .8)
scatter(island, 14, ['ruin_wall', 'ruin_column_broken', 'ruin_arch_broken', 'standing_stone'], 2.2)
scatter(island, 10, ['shard_eberron', 'shard_siberys'], 1.2)
for strip in ((-2, 1, MAP_W + 2, 12.5), (-2, 51.5, MAP_W + 2, 63)):
    scatter(strip, 46, [tree_pick], 1.7, True, .7, 1.0)
    scatter(strip, 80, ['bush_1', 'bush_2', 'bush_flower', 'rock_1', 'rock_2', 'rock_3', 'log', 'stump'], .8)
    scatter(strip, 8, ['shard_siberys', 'shard_khyber', 'ruin_column_broken', 'boulder'], 1.5)
sanct = lambda x, y: x < 27 or x > MAP_W - 27
scatter((-2, 1, MAP_W + 2, 63), 18, ['bush_1', 'bush_2', 'rock_1', 'rock_3', 'stump'], .8, inside=sanct)
# grass tufts and flowers everywhere in the field (cheap, many)
scatter((-2, 1, MAP_W + 2, 63), 1100, ['tuft_1', 'tuft_1', 'tuft_2'], .35, smin=.8, smax=1.5)
scatter((-2, 1, MAP_W + 2, 63), 160, ['flowers_violet', 'flowers_white'], .5, smin=.8, smax=1.3)


# ================================================================== PAINT
def C(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def lerp(a, b, t):
    t = np.asarray(t, np.float32)[..., None]
    return a + (b - a) * t


G_DEEP, G_MID, G_LIGHT, G_YEL = C('3f6a24'), C('5a8a2e'), C('7fa53a'), C('a5ad45')
DIRT, DIRT_D = C('8c6b45'), C('6b4f33')
COBBLE = [C('a39883'), C('968b77'), C('b2a78f'), C('8a8170'), C('a8a08c')]
MORTAR = C('5a5143')
ROCK, ROCK_D = C('9c9384'), C('6f675b')
KSTONE = [C('6a717d'), C('5e6571'), C('767c87'), C('646a76')]
KMORTAR = C('34373e')
TEARTH, TEARTH_D, TEARTH_L = C('b58f58'), C('94713f'), C('caa86e')
VIOLET = C('c5a6ff')
CYAN = C('6fe3f0')


def voronoi(X, Y, cell, seed):
    gx, gy = X / cell, Y / cell
    ix, iy = np.floor(gx).astype(np.int64), np.floor(gy).astype(np.int64)
    F1 = np.full(X.shape, 9.0, np.float32); F2 = np.full(X.shape, 9.0, np.float32)
    ID = np.zeros(X.shape, np.int64)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            cx, cy = ix + di, iy + dj
            hsh = (cx * 73856093 ^ cy * 19349663 ^ seed * 83492791) & 0xffffff
            jx = ((hsh * 1103515245 + 12345) & 0xffff) / 65535.0
            jy = ((hsh * 22695477 + 1) & 0xffff) / 65535.0
            px, py = cx + .15 + .7 * jx, cy + .15 + .7 * jy
            d = np.hypot(gx - px, gy - py).astype(np.float32)
            sel = d < F1
            F2 = np.where(sel, F1, np.minimum(F2, d))
            ID = np.where(sel, hsh, ID)
            F1 = np.where(sel, d, F1)
    return F1 * cell, F2 * cell, ID


def stones(X, Y, cell, seed, palette, mortar, gap=.05):
    """Cobbles/flagstones: per-cell colour, mortar joints, a bevel lit from the south-east."""
    F1, F2, ID = voronoi(X, Y, cell, seed)
    e = F2 - F1
    pal = np.stack(palette)
    col = pal[ID % len(palette)] * (.9 + .2 * ((ID >> 5) % 97 / 96.0))[..., None]
    # bevel: compare with a sample offset toward the light
    F1b, F2b, IDb = voronoi(X - .06 * cell, Y - .06 * cell, cell, seed)
    eb = np.where(IDb == ID, F2b - F1b, 0)
    lit = np.clip((e - eb) * 6 / cell, -1, 1)
    col = col * (1 + .18 * lit[..., None]) * (.85 + .15 * np.clip(e / (cell * .25), 0, 1))[..., None]
    joint = smooth(gap * cell * 1.6, gap * cell * .5, e)
    col = lerp(col, mortar, joint)
    return col, joint


def flagstones(X, Y, w, h, palette, mortar, gap=.05, seed=0):
    row = np.floor(Y / h)
    off = (row % 2) * w * .5 + (row % 3) * w * .17
    col_i = np.floor((X + off) / w)
    fx = (X + off) / w - col_i
    fy = Y / h - row
    ex = np.minimum(fx, 1 - fx) * w
    ey = np.minimum(fy, 1 - fy) * h
    e = np.minimum(ex, ey)
    idx = ((col_i.astype(np.int64) * 7919 + row.astype(np.int64) * 104729 + seed) % 1000)
    pal = np.stack(palette)
    col = pal[idx % len(palette)] * (.9 + .2 * (idx / 999.0))[..., None]
    lit = np.where(fx < .5, .12, -.06) * smooth(.12, 0, ex) + np.where(fy < .5, .1, -.1) * smooth(.12, 0, ey)
    col = col * (1 + lit[..., None])
    joint = smooth(gap * 1.6, gap * .4, e)
    return lerp(col, mortar, joint), joint


def paint(region, ppu, fine=True):
    x0, y0, x1, y1 = region
    W, H = int((x1 - x0) * ppu), int((y1 - y0) * ppu)
    xs = x0 + (np.arange(W, dtype=np.float32) + .5) / ppu
    ys = y0 + (np.arange(H, dtype=np.float32) + .5) / ppu
    X, Y = np.meshgrid(xs, ys)
    print('paint', W, H)
    Hh = height(X, Y).astype(np.float32)
    gy_, gx_ = np.gradient(Hh, 1 / ppu)
    slope = np.hypot(gx_, gy_)

    # --- grass
    big = fbm(X, Y, .035, 0, 3)
    med = fbm(X, Y, .18, 3, 3)
    fin = vnoise(X, Y, 3.2, 5) if fine else .5
    col = lerp(G_DEEP, G_MID, smooth(.25, .6, big))
    col = lerp(col, G_LIGHT, smooth(.5, .8, med) * .8)
    col = lerp(col, G_YEL, smooth(.62, .82, big) * .55)
    if fine:  # brush strokes: stretched noise for blades
        strokes = vnoise(X * 3.0, Y * .9, 2.4, 6)
        col = col * (.88 + .2 * strokes[..., None]) * (.94 + .1 * fin[..., None])
    # plateau tops a touch cooler and darker, ravine banks wetter
    col = col * (1 - .06 * smooth(.5, 3, Hh))[..., None]
    # dirt patches in the field
    dp = fbm(X, Y, .12, 7, 3)
    col = lerp(col, lerp(DIRT, DIRT_D, vnoise(X, Y, 1.3, 2)), smooth(.66, .74, dp) * .75)

    # --- rock on steep ground, gravel on the ravine floor
    strata = (np.sin(Hh * 4.2 + vnoise(X, Y, .6, 4) * 3) * .5 + .5)
    rockc = lerp(ROCK_D, ROCK, strata * .7 + .3 * vnoise(X, Y, 2, 7))
    col = lerp(col, rockc, smooth(1.2, 2.6, slope))
    ravine = (Y > yS(X)) & (Y < yB(X) + 1)
    gravel = lerp(C('857c6a'), C('a89f8a'), vnoise(X, Y, 2.5, 1))
    wet = smooth(-3.9, -4.5, Hh)
    bankmix = np.where(ravine, smooth(.45, .3, fbm(X, Y, .25, 2, 2)) * .9, 0) + np.where(ravine, wet, 0)
    col = lerp(col, gravel, np.clip(bankmix, 0, 1))
    col = lerp(col, C('2c3a34'), np.where(ravine, smooth(-4.7, -5.3, Hh), 0))

    if fine:
        # --- lanes: dirt shoulder, curb blocks, cobbles
        d, s = lane_dist(X, Y)
        ragged = (vnoise(X, Y, .9, 3) - .5) * .9
        shoulder = smooth(LANE_HW + 1.3 + ragged, LANE_HW + .3, d)
        col = lerp(col, lerp(DIRT, C('a28058'), vnoise(X, Y, 2, 4)), shoulder * .85)
        road = d < LANE_HW + .25 + .15 * ragged
        cob, joint = stones(X, Y, .52, 1, COBBLE, MORTAR)
        # worn: grass in the joints near the edges, dusty centre
        edge = smooth(LANE_HW - 1.2, LANE_HW, d)
        cob = lerp(cob, lerp(G_DEEP, G_MID, .5), joint * edge * .8)
        cob = lerp(cob, C('b9a684'), smooth(.55, .8, fbm(X, Y, .3, 9, 2)) * .35)
        col = np.where(road[..., None], cob, col)
        # curbs: long blocks along the edges
        cb = (d > LANE_HW - .45) & road
        blk = np.floor(s / .95)
        bt = (s / .95 - blk)
        curb = lerp(C('8b8170'), C('a49a86'), (blk.astype(np.int64) * 37 % 11) / 10.0)
        curb = lerp(curb, MORTAR, smooth(.08, .02, np.minimum(bt, 1 - bt)))
        curb = curb * (1 - .25 * smooth(LANE_HW - .1, LANE_HW + .2, d))[..., None]
        col = np.where(cb[..., None], curb, col)

        # --- crossing path, rotunda, anchor circles, fonts
        pathd = np.abs(X - MID + .35 * np.sin(Y * .25)) - (1.55 + .25 * vnoise(X, Y, .8, 2))
        inpath = (pathd < 0) & (Y > 16.5) & (Y < 47.5)
        fs, fj = stones(X, Y, .8, 2, [C('9f9580'), C('8f866f'), C('aea38b')], lerp(G_DEEP, G_MID, .4)[None, None, :] * np.ones((1, 1, 1), np.float32), .09)
        col = np.where(inpath[..., None], lerp(col, fs, smooth(0, -.35, pathd)), col)

        def rune_circle(cx, cy, R, glow, ring_w=.32, seed=0, cracked=0.0):
            nonlocal col
            r = np.hypot(X - cx, Y - cy)
            a = np.arctan2(Y - cy, X - cx)
            disk = r < R
            ringi = np.floor(r / .7)
            segs = np.maximum(6, (ringi * 6 + 6))
            seg = np.floor((a / (2 * np.pi) + .5) * segs + ringi * .37)
            idx = (ringi * 31 + seg * 7 + seed) % 5
            pal = np.stack([C('a89e88'), C('9a907b'), C('b5ab94'), C('8e8571'), C('a29882')])
            base = pal[idx.astype(np.int64)]
            rf = r / .7 - ringi
            af = (a / (2 * np.pi) + .5) * segs + ringi * .37 - seg
            jt = np.minimum(np.minimum(rf, 1 - rf) * .7, np.minimum(af, 1 - af) * (2 * np.pi * np.maximum(r, .3) / segs))
            base = lerp(base, MORTAR, smooth(.05, .015, jt))
            # rune band
            rb = np.abs(r - (R - .75))
            glyph = (np.sin(a * 22 + np.sin(a * 5) * 2) > .2) & (rb < ring_w * .45)
            base = lerp(base, C('3d3a45'), smooth(ring_w * .7, ring_w * .5, rb))
            base = np.where(glyph[..., None], glow, base)
            # centre sigil
            star = (np.abs(np.sin(a * 4)) * .55 + .25 > r) & (r < .8)
            base = np.where(star[..., None], glow * .92, base)
            if cracked:
                cr = vnoise(X, Y, 1.4, seed + 3)
                base = lerp(base, lerp(G_DEEP, G_MID, .5), smooth(cracked, cracked + .05, cr))
            rim = smooth(R, R - .3, r)
            col = np.where(disk[..., None], lerp(col, base, rim), col)
            col = col * (1 - .25 * smooth(.6, 0, np.abs(r - R)) * (r > R))[..., None]

        for ax, ay in ANCHORS:
            rune_circle(ax, ay, 3.4, VIOLET, .34, 11)
        rune_circle(MID, 32, 3.0, C('8fd9ff'), .28, 5, cracked=.7)
        for fx in (38, MAP_W - 38):
            rune_circle(fx, 32, 2.2, VIOLET, .22, 7)
        for sx, sy in SHRINES:
            rune_circle(sx, sy, 2.6, C('ffd36a'), .26, 9, cracked=.45)

        # --- plazas
        for t, (cx, cy, hw, hh, r) in enumerate(PLAZA):
            sd = rrect(X, Y, cx, cy, hw, hh, r) + .35 * (vnoise(X, Y, .7, 8 + t) - .5)
            inside = sd < 0
            if t == 0:
                fl, fj = flagstones(X, Y, 1.25, .82, KSTONE, KMORTAR, .06, 3)
                border = (sd > -.75)
                bc, _ = flagstones(X + .3, Y, .55, 1.4, [C('80868f'), C('737a84')], KMORTAR, .08, 9)
                fl = np.where(border[..., None], bc, fl)
                fl = fl * (1 - .12 * smooth(.6, .75, fbm(X, Y, .4, 10, 2)))[..., None]  # soot and wear
            else:
                tn = fbm(X, Y, .5, 11, 3)
                fl = lerp(TEARTH_D, TEARTH, smooth(.3, .7, tn))
                fl = lerp(fl, TEARTH_L, smooth(.6, .8, vnoise(X, Y, 1.7, 4)) * .6)
                pb, pj = stones(X, Y, .45, 7, [C('a99d86'), C('8f8470'), C('b8ad95')], TEARTH_D, .2)
                peb = vnoise(X, Y, 1.1, 12) > .74
                fl = np.where((peb & (pj < .5))[..., None], pb, fl)
                rr = np.hypot(X - NEXUS[1][0], Y - NEXUS[1][1])
                ringm = (np.abs(rr - 6.6) < .28) | (np.abs(rr - 7.4) < .12)
                fl = np.where(ringm[..., None], C('7a4a2a'), fl)
                # painted ochre rays
                aa = np.arctan2(Y - NEXUS[1][1], X - NEXUS[1][0])
                rays = (np.abs(np.sin(aa * 6)) < .12) & (rr > 7.6) & (rr < 9.5)
                fl = np.where(rays[..., None], lerp(fl, C('a8502e'), .6), fl)
                fl = lerp(fl, lerp(G_DEEP, G_MID, .5), smooth(-1.4, 0, sd) * smooth(.45, .6, vnoise(X, Y, 1.5, 6)))
            col = np.where(inside[..., None], fl, col)
            col = col * (1 - .3 * smooth(.5, 0, np.abs(sd)) * (sd > 0))[..., None]

        # --- build grids
        for t, (gx, gy) in enumerate(GRID):
            lx, ly = X - gx, Y - gy
            ins = (lx > -.45) & (lx < 9.45) & (ly > -.45) & (ly < 9.45)
            inner = (lx > 0) & (lx < 9) & (ly > 0) & (ly < 9)
            if t == 0:
                cell = lerp(C('5b6472'), C('6c7482'), vnoise(X, Y, 1.5, 2))
                fx, fy = (lx / 1.5) % 1, (ly / 1.5) % 1
                jt = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * 1.5
                cell = cell * (1 + .1 * (np.where(fx < .5, 1, -1) * smooth(.1, 0, np.minimum(fx, 1 - fx) * 1.5)))[..., None]
                cell = lerp(cell, KMORTAR, smooth(.06, .02, jt))
                frame = lerp(C('8c939c'), C('7a828c'), vnoise(X, Y, 3, 3))
                runes = (np.sin((lx + ly) * 9) > .6) & ((np.abs(lx + .22) < .1) | (np.abs(lx - 9.22) < .1) | (np.abs(ly + .22) < .1) | (np.abs(ly - 9.22) < .1))
                frame = np.where(runes[..., None], CYAN * .85, frame)
            else:
                cell = lerp(C('a58254'), C('b8935f'), vnoise(X, Y, 1.5, 2))
                fx, fy = (lx / 1.5) % 1, (ly / 1.5) % 1
                jt = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * 1.5
                cell = lerp(cell, C('7b5a36'), smooth(.05, .015, jt))
                pl = np.floor(np.where((lx < 0) | (lx > 9), ly, lx) / .7)
                frame = lerp(C('6e4a2e'), C('85593a'), (pl % 3) / 2)
                frame = frame * (.85 + .15 * vnoise(X * 3, Y * .5, 3, 5))[..., None]
            col = np.where(ins[..., None], np.where(inner[..., None], cell, frame), col)
            col = col * (1 - .3 * smooth(.35, 0, np.minimum(np.abs(np.maximum(np.abs(lx - 4.5), np.abs(ly - 4.5)) - 4.95), 9)) * ~ins)[..., None]

        # --- spring pool rim
        px, py, pr = POOL
        dp = np.hypot(X - px, Y - py)
        rim = (dp > pr - .2) & (dp < pr + .5)
        rs, _ = stones(X, Y, .45, 13, [C('9a9180'), C('8a826f'), C('aaa18c')], MORTAR, .1)
        col = np.where(rim[..., None], rs, col)

        # --- flowers and pebbles: speckles
        built = road | inpath | (np.hypot(X - MID, Y - 32) < 4)
        for ax, ay in ANCHORS + SHRINES:
            built |= np.hypot(X - ax, Y - ay) < 4
        for (cx, cy, hw, hh, r) in PLAZA:
            built |= rrect(X, Y, cx, cy, hw, hh, r) < .6
        fl_mask = (vnoise(X, Y, 9, 9) > .86) & (fbm(X, Y, .2, 13, 2) > .62) & ~built & (Hh > -1)
        hue = vnoise(X, Y, .3, 14)
        fcol = np.where((hue > .55)[..., None], C('c2a2f2'), np.where((hue > .3)[..., None], C('f2eee0'), C('f0d36a')))
        col = np.where(fl_mask[..., None], fcol, col)

    # --- baked shadows of placed props, contact darkening
    sh = np.ones(X.shape, np.float32)
    for (x, y, r, h) in LY.shadows:
        if not (x0 - 8 < x < x1 + 8 and y0 - 8 < y < y1 + 8):
            continue
        ox, oy = x - .45 * h * .5, y - .35 * h * .5
        R = r * 1.1 + h * .18
        i0, i1 = int((oy - R * 1.6 - y0) * ppu), int((oy + R * 1.6 - y0) * ppu) + 1
        j0, j1 = int((ox - R * 1.6 - x0) * ppu), int((ox + R * 1.6 - x0) * ppu) + 1
        i0, j0 = max(i0, 0), max(j0, 0)
        i1, j1 = min(i1, H), min(j1, W)
        if i0 >= i1 or j0 >= j1:
            continue
        sx, sy = X[i0:i1, j0:j1], Y[i0:i1, j0:j1]
        dd = ((sx - ox) / (R * 1.15)) ** 2 + ((sy - oy) / R) ** 2
        a = np.exp(-dd * 1.6) * .42
        dc = ((sx - x) ** 2 + (sy - y) ** 2) / (r * .8) ** 2
        a = np.maximum(a, np.exp(-dc * 2.2) * .3)
        sh[i0:i1, j0:j1] *= (1 - a)
    col = col * sh[..., None]
    # cliff feet: ambient occlusion where the ground meets a rise
    col = col * (1 - .25 * smooth(.3, 1.4, slope) * smooth(1.0, .0, Hh) * (Hh > -3.8))[..., None]
    img = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
    return img


if __name__ == '__main__':
    # heightfield for terrain.py
    hx = np.arange(EXT[0], EXT[2] + 1e-6, HRES)
    hy = np.arange(EXT[1], EXT[3] + 1e-6, HRES)
    HX, HY = np.meshgrid(hx, hy)
    Hgrid = height(HX, HY).astype(np.float32)
    # river surface line and waterfall lip for terrain.py
    np.save(os.path.join(HERE, '_height.npy'), Hgrid)
    lines = {'ext': EXT, 'hres': HRES, 'core': CORE, 'river_z': RIVER_Z,
             'yS': [[float(x), float(yS(x))] for x in np.arange(EXT[0], EXT[2] + 1, 1.0)],
             'yB': [[float(x), float(yB(x))] for x in np.arange(EXT[0], EXT[2] + 1, 1.0)],
             'yR': [[float(x), float(yR(x))] for x in np.arange(EXT[0], EXT[2] + 1, 1.0)],
             'pool': POOL}
    json.dump(lines, open(os.path.join(HERE, '_lines.json'), 'w'))
    print('height', Hgrid.shape, Hgrid.min(), Hgrid.max())

    total = sum(len(v) for v in LY.items.values())
    print('placements', total, {k: len(v) for k, v in sorted(LY.items.items())})
    json.dump({'core': CORE, 'ext': EXT, 'props': LY.items}, open(os.path.join(OUT, 'layout.json'), 'w'), separators=(',', ':'))

    paint(CORE, CORE_PPU, True).save(os.path.join(OUT, 'terrain_core.webp'), quality=80, method=5)
    paint(EXT, OUTER_PPU, False).save(os.path.join(OUT, 'terrain_outer.webp'), quality=80, method=5)
    # detail map (Babylon convention: R diffuse detail around .5, G/A normal, B roughness)
    t = np.arange(512, dtype=np.float32) / 512
    DX, DY = np.meshgrid(t, t)
    acc = np.zeros_like(DX)
    for i, f in enumerate((8, 16, 32, 64)):
        acc += (np.sin(DX * f * 2 * np.pi + i) * np.sin(DY * f * 2 * np.pi + i * 2) + vnoise(DX * f, DY * f, 1, i) - .5) * (.5 ** i)
    acc = (acc - acc.mean()) / (acc.std() * 6) + .5
    det = np.stack([acc, np.full_like(acc, .5), np.full_like(acc, .5), np.full_like(acc, .5)], -1)
    Image.fromarray((np.clip(det, 0, 1) * 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'detail.png'))
    for f in ('terrain_core.webp', 'terrain_outer.webp', 'detail.png', 'layout.json'):
        print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
