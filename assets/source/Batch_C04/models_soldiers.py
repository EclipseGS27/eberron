# A02/A03 foot soldiers: one smooth-weighted body, armour and kit rigid on ChatGPT's bones and clips.

HUMAN_BONES = ['root', 'chest', 'head', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'shin.L', 'shin.R']


def soldier_rig():
    B = M.bone
    B('root', (0, 0, .70), (0, 0, .91)); B('chest', (0, 0, .91), (0, 0, 1.23), 'root'); B('head', (0, 0, 1.23), (0, 0, 1.5), 'chest')
    for s, sd in ((1, 'L'), (-1, 'R')):
        B('arm.' + sd, (s * .29, 0, 1.18), (s * .38, 0, .94), 'chest', s)
        B('fore.' + sd, (s * .38, 0, .94), (s * .41, -.03, .72), 'arm.' + sd, s)
        B('leg.' + sd, (s * .12, 0, .78), (s * .18, 0, .43), 'root', s)
        B('shin.' + sd, (s * .18, 0, .43), (s * .19, 0, .13), 'leg.' + sd, s)


def soldier_body(painter, bulk=1.0):
    k = bulk
    ch = {'spine': [(0, 0, .64, .19 * k, .13 * k), (0, 0, .8, .17 * k, .12 * k), (0, 0, .98, .21 * k, .14 * k), (0, 0, 1.13, .2 * k, .13 * k), (0, 0, 1.24, .065)]}
    for s, sd in ((1, 'L'), (-1, 'R')):
        ch['arm' + sd] = [(0, 0, 1.13, .2 * k, .13 * k), (s * .29, 0, 1.15, .085 * k), (s * .38, 0, .94, .065 * k), (s * .41, -.03, .72, .055 * k), (s * .42, -.05, .66, .06 * k)]
        ch['leg' + sd] = [(0, 0, .64, .19 * k, .13 * k), (s * .12, 0, .68, .1 * k), (s * .18, 0, .43, .08 * k), (s * .19, 0, .13, .065 * k)]
    return M.skin(ch, dark, painter, 1, HUMAN_BONES, root=(0, 0, .8))


def soldier_clip(n, t, mode):  # ChatGPT's A02/A03 soldier clip, unchanged
    a = 2 * m.pi * t; s = 1 if n.endswith('L') else -1; part = n.split('.')[0]; p = m.sin(a); h = (1 - m.cos(a)) / 2
    if mode == 'run': return ({'leg': .67 * s * p, 'shin': -.8 * max(0, m.cos(a) * s), 'arm': -.4 * s * p, 'fore': .27, 'chest': .10}.get(part, 0), 0, 0)
    if mode == 'attack': return ({'arm': (1.4 if s > 0 else .15) * h, 'fore': .5 * h, 'chest': .15 * h}.get(part, 0), .3 * h if part == 'chest' else 0, 0)
    return (.045 * p if part in ('chest', 'head') else 0, 0, 0)


SOLDIER_CLIPS = [(nm, d, lambda b, t, nm=nm: soldier_clip(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 30)]]


def mail(c):
    return lambda p, n: shade(c, 1.18) if (int(p.z * 40) + int((p.x + p.y) * 30)) % 2 else c


def kite_shield(x, y, z, w, h, c, rim, emblem, bone_, boss=None):
    """Kite shield facing -Y: beveled plate, painted emblem, rim, boss."""
    vs = [(x - w / 2, y, z + h * .85), (x + w / 2, y, z + h * .85), (x + w * .42, y, z + h * .35), (x, y, z), (x - w * .42, y, z + h * .35),
          (x - w / 2, y, z + h), (x + w / 2, y, z + h)]
    def paint(p, n):
        u, v = (p.x - x + w / 2) / w, (p.z - z) / h
        e = emblem(u, v) if emblem else None
        return e or c
    ob = mesh([(x - w / 2, y, z + h), (x + w / 2, y, z + h), (x + w / 2, y, z + h * .6), (x, y, z), (x - w / 2, y, z + h * .6)], [(0, 1, 2, 3, 4)], c, bone_, paint)
    M.slice(ob, .03, .03)
    back = mesh([(x - w / 2, y + .03, z + h), (x - w / 2, y + .03, z + h * .6), (x, y + .03, z), (x + w / 2, y + .03, z + h * .6), (x + w / 2, y + .03, z + h)], [(0, 1, 2, 3, 4)], rim, bone_)
    pts = [(x - w / 2, y - .005, z + h), (x + w / 2, y - .005, z + h), (x + w / 2, y - .005, z + h * .6), (x, y - .005, z), (x - w / 2, y - .005, z + h * .6), (x - w / 2, y - .005, z + h)]
    for a, b in zip(pts, pts[1:]):
        limb(a, b, .018, .018, rim, bone_, 4)
    if boss:
        jewel(x, y - .03, z + h * .62, .05, boss, bone_)


def sword(x, y, z0, z1, bone_, blade=edge, grip=gold):
    limb((x, y, z0), (x, y, z0 + .2), .024, .026, '3a2a20', bone_, 6)
    for k in range(3):
        limb((x, y, z0 + .03 + k * .06), (x, y, z0 + .05 + k * .06), .03, .03, grip, bone_, 6)
    jewel(x, y, z0 - .02, .035, grip, bone_)
    box(x, y, z0 + .2, .26, .06, .05, grip, bone_, bevel=.01)
    for sx in (-1, 1):
        spike((x + sx * .12, y, z0 + .225), (x + sx * .17, y, z0 + .27), .025, grip, bone_, 4)
    # blade: diamond section, fuller painted dark
    L_ = z1 - z0 - .25
    vs = [(x, y - .05, z0 + .25), (x + .05, y, z0 + .25), (x, y + .05, z0 + .25), (x - .05, y, z0 + .25),
          (x, y - .04, z0 + .25 + L_ * .85), (x + .04, y, z0 + .25 + L_ * .85), (x, y + .04, z0 + .25 + L_ * .85), (x - .04, y, z0 + .25 + L_ * .85), (x, y, z1)]
    fs = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8), (3, 2, 1, 0)]
    ob = mesh(vs, fs, blade, bone_, lambda p, n: shade(blade, 1.25) if abs(n.x) > abs(n.y) else blade)
    M.slice(ob, .08)


def plate(x, y, z, w, d, h, c, bone_, trimc=None, bev=.02):
    box(x, y, z, w, d, h, c, bone_, bevel=bev)
    if trimc:
        box(x, y, z + h - .02, w + .01, d + .01, .03, trimc, bone_, bevel=.006)


@model
def undying_legionary():  # Karrnath T1: risen legionary in Karrnathi plate
    astart('undying_legionary')
    soldier_rig()
    soldier_body(mail('2a3340'))
    # cuirass, faulds, red tabard
    frustum(0, 0, .86, .2, .145, .3, .3, .19, steel, 10, 'chest', painter=planks(steel, .08, 'z', .1), sl=(.075,), bevel=.015)
    frustum(0, 0, 1.13, .33, .21, .1, .26, .16, edge, 10, 'chest', bevel=.012)
    frustum(0, 0, .62, .21, .15, .26, .22, .16, '303a48', 10, 'root', painter=planks('303a48', .065, 'z', .2), sl=(.065,), bevel=.01)
    M.flag(0, -.17, .9, .18, .36, red, karr_emblem, dark, .01, 4, 'root')
    gem(0, -.2, 1.0, .07, .14, cyan, 'chest')
    frustum(0, 0, .85, .21, .15, .05, .21, .15, '3a2a20', 10, 'root')
    jewel(0, -.16, .87, .035, gold, 'root')
    # head: skull with glowing eyes under a visored helm
    hb = 'head'
    skull(0, -.02, 1.27, 1.05, bone, -1, hb)
    for sx in (-1, 1):
        jewel(sx * .047, -.115, 1.34, .022, cyan, hb)
    frustum(0, .015, 1.35, .18, .17, .16, .13, .12, steel, 10, hb, painter=planks(steel, .06, 'u', .1), sl=(None, .06), bevel=.012)
    frustum(0, .015, 1.51, .13, .12, .05, .04, .04, edge, 10, hb)
    box(0, -.13, 1.38, .29, .06, .05, dark, hb, bevel=.008)
    for s in (-1, 1):
        box(s * .075, -.165, 1.395, .065, .012, .022, cyan, hb)
        box(s * .17, 0, 1.28, .04, .14, .16, steel, hb, bevel=.01)  # cheek guards
    spike((0, .02, 1.53), (0, .12, 1.58), .025, red, hb, 4)
    for s, sd in ((1, 'L'), (-1, 'R')):
        a, f, t, l = 'arm.' + sd, 'fore.' + sd, 'leg.' + sd, 'shin.' + sd
        # layered pauldron
        for k in range(3):
            frustum(s * (.32 + .02 * k), 0, 1.15 - .07 * k, .17 - .01 * k, .18 - .01 * k, .07, .14 - .01 * k, .14 - .01 * k, steel if k % 2 == 0 else edge, 10, a, bevel=.008)
        frustum(s * .32, 0, 1.18, .17, .18, .05, .12, .12, edge, 10, a, bevel=.008)
        limb((s * .38, 0, .95), (s * .42, -.03, .74), .095, .085, steel, f, 10)
        frustum(s * .41, -.02, .7, .07, .07, .08, .085, .085, dark, 8, f, bevel=.008)
        limb((s * .14, 0, .62), (s * .17, 0, .5), .11, .1, steel, t, 10)
        limb((s * .18, 0, .43), (s * .19, 0, .16), .1, .09, steel, l, 10, painter=planks(steel, .06, 'z', .1))
        frustum(s * .18, -.03, .38, .09, .07, .1, .07, .05, edge, 8, l, bevel=.01)  # knee cop
        box(s * .19, -.075, .02, .2, .32, .13, steel, l, bevel=.025)
        box(s * .19, -.2, .02, .17, .1, .08, edge, l, bevel=.015)
        if s > 0:
            sword(.42, -.07, .62, 1.62, f)
        else:
            kite_shield(-.47, -.17, .6, .3, .5, red, steel, karr_emblem, f, cyan)
    finish(SOLDIER_CLIPS)


@model
def augmented_death_knight():  # Karrnath T2: Cannith-augmented death knight
    astart('augmented_death_knight')
    soldier_rig()
    soldier_body(mail('262a36'), 1.06)
    frustum(0, 0, .86, .21, .15, .31, .33, .2, '404354', 10, 'chest', painter=planks('404354', .08, 'z', .1), sl=(.075,), bevel=.015)
    frustum(0, 0, 1.14, .4, .25, .13, .31, .19, edge, 10, 'chest', bevel=.015)
    for i in range(3):  # augment runes and a soul-core in the chest
        box(0, -.215, .98 + i * .09, .19, .05, .035, cyan, 'chest', bevel=.006)
    jewel(0, -.22, 1.2, .045, 'bff8ff', 'chest')
    for s in (-1, 1):  # conduit tubes
        curve([(s * .1, -.19, 1.2), (s * .18, -.16, 1.05), (s * .14, -.18, .9)], .016, .016, cyan, 'chest', 5)
    frustum(0, 0, .62, .22, .16, .26, .23, .17, '303442', 10, 'root', painter=planks('303442', .065, 'z', .2), sl=(.065,), bevel=.01)
    M.flag(0, -.18, .9, .2, .38, '5e1d27', karr_emblem, dark, .01, 4, 'root')
    # cape
    M.flag(0, .17, 1.2, .5, .78, '3a1a22', None, dark, .035, 6, 'chest')
    hb = 'head'
    skull(0, -.02, 1.27, 1.05, bone, -1, hb)
    frustum(0, .015, 1.35, .19, .18, .18, .12, .12, '3a4250', 10, hb, painter=planks('3a4250', .06, 'u', .1), sl=(None, .06), bevel=.012)
    box(0, -.14, 1.38, .3, .06, .05, dark, hb, bevel=.008)
    for s in (-1, 1):
        box(s * .075, -.175, 1.395, .07, .012, .024, cyan, hb)
        curve([(s * .1, .02, 1.48), (s * .2, .04, 1.58), (s * .24, .02, 1.72), (s * .2, -.02, 1.82)], .06, .004, edge, hb, 6)
    for s, sd in ((1, 'L'), (-1, 'R')):
        a, f, t, l = 'arm.' + sd, 'fore.' + sd, 'leg.' + sd, 'shin.' + sd
        for k in range(3):
            frustum(s * (.32 + .02 * k), 0, 1.16 - .08 * k, .22 - .015 * k, .22 - .015 * k, .08, .17 - .015 * k, .17 - .015 * k, steel if k % 2 == 0 else edge, 10, a, bevel=.01)
        frustum(s * .32, 0, 1.2, .21, .21, .06, .14, .14, edge, 10, a, bevel=.01)
        for k in range(3):
            spike((s * (.28 + .06 * k), .01, 1.24), (s * (.36 + .1 * k), .02, 1.48 + .06 * (1 - abs(k - 1))), .045, edge if k != 1 else bone, a, 5)
        limb((s * .38, 0, .95), (s * .42, -.03, .74), .1, .09, steel, f, 10)
        for k in range(2):
            limb((s * .39, -.02, .86 + k * .06), (s * .395, -.02, .88 + k * .06), .105, .105, cyan if k == 0 else edge, f, 10)
        limb((s * .14, 0, .62), (s * .17, 0, .5), .115, .1, steel, t, 10)
        limb((s * .18, 0, .43), (s * .19, 0, .16), .105, .095, steel, l, 10, painter=planks(steel, .06, 'z', .1))
        frustum(s * .18, -.03, .38, .1, .08, .1, .07, .05, edge, 8, l, bevel=.01)
        spike((s * .18, -.1, .42), (s * .18, -.2, .44), .025, edge, l, 4)
        box(s * .19, -.075, .02, .22, .34, .14, steel, l, bevel=.025)
        if s > 0:
            sword(.42, -.07, .62, 1.7, f, edge, gold)
            for k in range(3):
                box(.42, -.07, 1.0 + k * .15, .012, .055, .05, cyan, f)
        else:
            kite_shield(-.48, -.18, .58, .34, .56, '7a2230', edge, karr_emblem, f, cyan)
    finish(SOLDIER_CLIPS)


@model
def clanspear():  # Talenta T1: halfling spear-warrior of the clans
    astart('clanspear')
    soldier_rig()

    def bodyp(p, n):
        if abs(p.x) > .27 and p.z > .7:
            return '7be3a8' if .78 < p.z < .82 else skin
        if p.z < .4:
            return skin
        if p.z < .7:
            return '374c43'
        return '854c2e'
    soldier_body(bodyp, .96)
    frustum(0, 0, .87, .19, .14, .3, .3, .19, '854c2e', 10, 'chest', painter=planks('854c2e', .05, 'z', .14), sl=(.05,), bevel=.01)
    for k in range(4):  # bone-plate vest
        box(0, -.18 + .005 * k, .92 + k * .07, .24 - .02 * k, .03, .05, ivory, 'chest', bevel=.008)
    frustum(0, 0, 1.12, .3, .19, .07, .22, .13, 'cfad69', 10, 'chest', bevel=.01)
    frustum(0, 0, .6, .21, .15, .28, .23, .17, '374c43', 10, 'root', painter=planks('374c43', .05, 'u', .2), sl=(None, .05, .05))
    for k in range(7):
        a = -m.pi / 2 + (k - 3) * .3
        feather(.23 * m.cos(a), .17 * m.sin(a), .64, .01 * m.cos(a), .01 * m.sin(a), -.18, (feather_red, teal, cloth)[k % 3], .04, 'root')
    frustum(0, 0, .86, .21, .15, .05, .21, .15, '3a2a20', 10, 'root')
    for k in range(5):
        jewel(-.1 + k * .05, -.16, .84, .018, (ivory, jade, ivory, feather_red, ivory)[k], 'root')
    hb = 'head'
    M.skin({'h': [(0, 0, 1.27, .11), (0, -.01, 1.38, .155, .145), (0, 0, 1.49, .11)]}, skin,
           lambda p, n: '4a3028' if (n.y > 0 and p.z > 1.33) or p.z > 1.47 else skin, 1, hb)
    for sx in (-1, 1):
        spike((sx * .13, 0, 1.38), (sx * .2, .03, 1.45), .035, skin, hb, 4)
        box(sx * .055, -.145, 1.385, .045, .012, .04, '2c2526', hb)
        box(sx * .055, -.142, 1.43, .06, .012, .012, '4a3028', hb)
        box(sx * .095, -.13, 1.34, .035, .012, .05, '3fa7a0', hb)  # war paint
    box(0, -.145, 1.33, .03, .03, .04, shade(skin, .9), hb)
    ring(0, 0, 1.43, .152, .025, .035, '374c43', 16, hb)  # headband
    for i in range(5):
        feather(0, .07, 1.5 + i * .02, (i - 2) * .05, .12, .2, ('b56e41', teal, cloth, feather_red, 'b56e41')[i], .04, hb)
    for s, sd in ((1, 'L'), (-1, 'R')):
        a, f, t, l = 'arm.' + sd, 'fore.' + sd, 'leg.' + sd, 'shin.' + sd
        frustum(s * .32, 0, 1.06, .16, .17, .12, .1, .1, ivory, 8, a, bevel=.01)  # bone pauldron
        for k in range(3):
            spike((s * (.28 + .05 * k), 0, 1.15), (s * (.31 + .07 * k), .02, 1.26), .025, ivory, a, 4)
        limb((s * .39, -.01, .9), (s * .41, -.03, .78), .08, .075, 'cfad69', f, 8)
        box(s * .19, -.075, .02, .21, .33, .14, '854c2e', l, bevel=.03)
        box(s * .19, .02, .1, .2, .14, .1, '4a3028', l, bevel=.02)
        limb((s * .185, 0, .2), (s * .185, 0, .36), .085, .08, 'cfad69', l, 8, bands(['cfad69', '854c2e'], 'z', .03))
        if s > 0:
            limb((.42, -.07, .05), (.42, -.07, 1.76), .023, .023, '653b28', f, 6, planks('653b28', .04, 'z', .2))
            for k in range(3):
                limb((.42, -.07, 1.6 + k * .03), (.42, -.07, 1.62 + k * .03), .03, .03, 'c8b48a', f, 6)
            M.skin({'s': [(.42, -.07, 1.74, .03, .012), (.42, -.07, 1.86, .06, .018), (.42, -.07, 2.02, .005)]}, 'b3c4b6', None, 1, f)
            feather(.42, -.08, 1.7, .05, -.02, -.2, feather_red, .03, f)
        else:
            limb((-.47, -.12, .84), (-.47, -.18, .84), .22, .22, '627c45', f, 14,
                 lambda p, n: (cloth if m.hypot(p.x + .47, p.z - .84) > .17 else ('627c45' if m.hypot(p.x + .47, p.z - .84) > .07 else feather_red)))
            limb((-.47, -.18, .84), (-.47, -.21, .84), .05, .05, 'cbb369', f, 8)
            for k in range(6):
                aa = k * m.tau / 6
                spike((-.47 + .2 * m.cos(aa), -.19, .84 + .2 * m.sin(aa)), (-.47 + .24 * m.cos(aa), -.22, .84 + .24 * m.sin(aa)), .015, ivory, f, 3)
    finish(SOLDIER_CLIPS)
