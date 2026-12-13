# A03 Cannith gadgets: Aaren's turret, shield projector and drones. ChatGPT's bones and clips, unchanged.
brz = '765038'; blk = '312c37'; cop = '9c4931'; lgt = 'e4ba63'; blu = '52d8ed'


def rivets(cx, cy, z, r, n, c, bone_):
    for i in range(n):
        a = i * m.tau / n
        jewel(cx + r * m.cos(a), cy + r * m.sin(a), z, .014, c, bone_)


def coil(a, b, r, n, c, bone_):
    for k in range(n):
        t = (k + .5) / n
        p = [a[i] + (b[i] - a[i]) * t for i in range(3)]
        q = [a[i] + (b[i] - a[i]) * (t + .35 / n) for i in range(3)]
        limb(p, q, r, r, c, bone_, 10)


@model
def arcbolt_turret():
    astart('arcbolt_turret')
    bones({'base': ((0, 0, 0), (0, 0, .31), None), 'head': ((0, 0, .31), (0, 0, .58), 'base')})
    b = 'base'
    frustum(0, 0, 0, .37, .37, .1, .33, .33, blk, 10, b, painter=planks(blk, .1, 'u', .15), bevel=.012)
    frustum(0, 0, .1, .33, .33, .04, .3, .3, brass, 10, b)
    rivets(0, 0, .12, .31, 10, lgt, b)
    for i in range(3):
        a = i * m.tau / 3
        limb((.2 * m.cos(a), .2 * m.sin(a), .18), (.44 * m.cos(a), .44 * m.sin(a), .04), .07, .06, brz, b, 8)
        box(.46 * m.cos(a), .46 * m.sin(a), 0, .13, .13, .05, blk, b, bevel=.01)
        spike((.46 * m.cos(a), .46 * m.sin(a), .01), (.5 * m.cos(a), .5 * m.sin(a), -.06), .03, edge, b, 4)
        curve([(.15 * m.cos(a + .5), .15 * m.sin(a + .5), .2), (.3 * m.cos(a + .6), .3 * m.sin(a + .6), .12), (.4 * m.cos(a + .5), .4 * m.sin(a + .5), .03)], .014, .014, cop, b, 4)
    frustum(0, 0, .14, .22, .22, .17, .18, .18, brass, 10, b, painter=bands([brass, shade(brass, .8)], 'z', .04, .14), bevel=.01)
    h = 'head'
    frustum(0, 0, .31, .19, .24, .24, .2, .22, cop, 10, h, painter=planks(cop, .07, 'u', .14), sl=(None, .07), bevel=.015)
    frustum(0, 0, .55, .2, .22, .03, .16, .18, brass, 10, h)
    jewel(0, 0, .55, .115, blu, h)
    jewel(0, 0, .55, .07, 'd8fbff', h)
    for i in range(4):
        a = i * m.tau / 4 + m.pi / 4
        curve([(.1 * m.cos(a), .1 * m.sin(a), .54), (.16 * m.cos(a), .16 * m.sin(a), .6), (.08 * m.cos(a), .08 * m.sin(a), .66)], .02, .004, brass, h, 4)
    box(0, -.2, .38, .12, .05, .1, blk, h, bevel=.01)
    jewel(0, -.23, .43, .03, blu, h)
    for s in (-1, 1):
        limb((s * .12, -.02, .42), (s * .12, -.51, .42), .075, .06, blk, h, 10)
        coil((s * .12, -.12, .42), (s * .12, -.42, .42), .085, 4, brass, h)
        limb((s * .12, -.4, .42), (s * .12, -.53, .42), .1, .1, brass, h, 10)
        limb((s * .12, -.53, .42), (s * .12, -.56, .42), .065, .055, blu, h, 10)
        limb((s * .12, -.555, .42), (s * .12, -.565, .42), .04, .04, 'd8fbff', h, 8)
        box(s * .2, .02, .36, .05, .22, .12, brz, h, bevel=.01)
    finish([('idle', 60, lambda n, t: (0, .35 * m.sin(m.tau * t) if n == 'head' else 0, 0)), ('attack', 16, lambda n, t: (.20 * m.sin(m.pi * t) if n == 'head' else 0, 0, 0))])


@model
def shield_projector():
    astart('shield_projector')
    bones({'base': ((0, 0, 0), (0, 0, .65), None), 'core': ((0, 0, .79), (0, 0, 1), 'base')})
    b = 'base'
    frustum(0, 0, 0, .34, .34, .1, .3, .3, blk, 10, b, bevel=.012)
    rivets(0, 0, .1, .3, 10, lgt, b)
    frustum(0, 0, .1, .29, .29, .18, .14, .14, brass, 10, b, painter=planks(brass, .07, 'u', .14), sl=(None, .07), bevel=.012)
    frustum(0, 0, .28, .13, .13, .43, .1, .1, brz, 10, b, painter=bands([brz, shade(brz, .8), brz, cop], 'z', .06, .28), bevel=.008)
    for i in range(4):
        a = i * m.pi / 2 + m.pi / 4
        x, y = m.cos(a), m.sin(a)
        box(.24 * x, .24 * y, .1, .07, .02, .14, blu, b)
        limb((.11 * x, .11 * y, .32), (.3 * x, .3 * y, .61), .055, .04, lgt, b, 8)
        limb((.3 * x, .3 * y, .61), (.3 * x, .3 * y, .85), .04, .02, lgt, b, 8)
        jewel(.3 * x, .3 * y, .88, .035, blu, b)
        limb((.3 * x, .3 * y, .88), (.06 * x, .06 * y, .79), .006, .006, 'd8fbff', b, 3)
    c = 'core'
    jewel(0, 0, .79, .17, blu, c)
    jewel(0, 0, .79, .11, 'd8fbff', c)
    ring(0, 0, .77, .25, .025, .03, brass, 20, c)
    for i in range(3):
        a = i * m.tau / 3
        gem(.25 * m.cos(a), .25 * m.sin(a), .74, .03, .1, blu, c)
    finish([('idle', 60, lambda n, t: (0, m.tau * t if n == 'core' else 0, 0))])


def drone(name, war=False):
    astart(name)
    hull = steel if war else cop
    bones({'body': ((0, 0, .52), (0, 0, .8), None), 'pod.L': ((.23, 0, .65), (.46, 0, .65), 'body'), 'pod.R': ((-.23, 0, .65), (-.46, 0, .65), 'body')})
    b = 'body'
    M.skin({'h': [(0, 0, .56, .15, .13), (0, 0, .62, .3, .26), (0, 0, .71, .17, .15)]}, hull,
           lambda p, n: (blk if p.z < .55 else (shade(hull, .82) if int((m.atan2(p.y, p.x) + 4) * 2.5) % 2 else hull)), 1, b)
    ring(0, 0, .62, .3, .03, .04, brass if not war else edge, 20, b)
    frustum(0, 0, .72, .1, .1, .04, .05, .05, brass, 8, b)
    # eye lens
    limb((0, -.22, .66), (0, -.3, .66), .1, .1, blk, b, 12)
    limb((0, -.3, .66), (0, -.32, .66), .075, .075, cyan if war else blu, b, 12)
    limb((0, -.32, .66), (0, -.33, .66), .035, .035, 'd8fbff', b, 8)
    rivets(0, 0, .62, .3, 0, lgt, b)
    for s in (-1, 1):
        bn = 'pod.' + ('L' if s > 0 else 'R')
        limb((s * .2, 0, .65), (s * .46, 0, .65), .06, .085, edge if war else brass, bn, 8)
        frustum(s * .43, 0, .51, .15, .14, .23, .15, .14, steel if war else brz, 10, bn, painter=bands([steel if war else brz, blk], 'z', .05, .51), bevel=.012)
        frustum(s * .43, 0, .47, .12, .12, .04, .14, .14, cyan if war else blu, 10, bn)
        frustum(s * .43, 0, .46, .07, .07, .01, .12, .12, 'd8fbff', 8, bn)
        for k in range(3):
            box(s * .43, -.13, .6 - k * .05, .1, .02, .02, blk, bn)
        if war:
            for dz in (-.04, .04):
                limb((s * .43, -.1, .64 + dz), (s * .43, -.36, .64 + dz), .04, .03, blk, bn, 8)
                limb((s * .43, -.36, .64 + dz), (s * .43, -.38, .64 + dz), .04, .04, cyan, bn, 8)
            coil((s * .43, -.12, .64), (s * .43, -.3, .64), .07, 3, edge, bn)
        else:
            limb((s * .19, -.07, .51), (s * .22, -.27, .37), .027, .023, brass, b, 6)
            limb((s * .22, -.27, .37), (s * .09, -.36, .32), .026, .022, brass, b, 6)
            jewel(s * .22, -.27, .37, .03, edge, b)
            if s > 0:  # spanner
                limb((.09, -.36, .32), (.05, -.42, .34), .02, .02, edge, b, 4)
                box(.04, -.44, .32, .06, .02, .04, edge, b)
            else:  # arc-welder
                spike((-.09, -.36, .32), (-.03, -.45, .34), .025, blu, b, 5)
                jewel(-.03, -.46, .345, .02, 'd8fbff', b)
    finish([('idle', 54, lambda n, t: (.07 * m.sin(m.tau * t), 0, 0)), ('run', 24, lambda n, t: (.20 if n == 'body' else -.15, 0, 0)),
            ('attack' if war else 'repair', 24, lambda n, t: (-.22 * m.sin(m.pi * t) if n == 'body' else .20 * m.sin(m.pi * t), 0, 0))])


@model
def repair_drone():
    drone('repair_drone')


@model
def arcbolt_drone():
    drone('arcbolt_drone', True)
