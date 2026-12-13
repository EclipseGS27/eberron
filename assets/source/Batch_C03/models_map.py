# Map structures (exec'd by build.py)


@model
def nexus_karrnath():
    start('nexus_karrnath')
    bones({'base': ((0, 0, 0), (0, 0, 1.8), None), 'core': ((0, 0, 2.2), (0, 0, 2.6), 'base')})
    karr_ground(1.25, 1.25, 31)
    foundation(w=1.25, d=1.25)
    frustum(0, 0, .21, 1.0, 1.0, .16, .92, .92, stone, 8, angle=m.pi / 8, painter=masonry(stone, .2, .16), sl=(None, .2, .2), bevel=.015)
    frustum(0, 0, .37, .82, .82, .62, .74, .74, stone, 8, angle=m.pi / 8, painter=masonry(stone, .24, .14), sl=(.14, .24, .24), bevel=.02)
    frustum(0, 0, .99, .76, .76, .07, .76, .76, trim, 8, angle=m.pi / 8, bevel=.012)
    for i in range(16):
        a = i * m.tau / 16
        box(.74 * m.cos(a), .74 * m.sin(a), 1.06, .12, .12, .12, trim, bevel=.012)
    frustum(0, 0, 1.06, .52, .52, .55, .44, .44, steel, 8, angle=m.pi / 8, painter=planks(steel, .11, 'u', .12), sl=(None, .11, .11), bevel=.015)
    for z in (1.2, 1.45):
        frustum(0, 0, z, .52 - (z - 1.06) * .15, .52 - (z - 1.06) * .15, .03, .515 - (z - 1.06) * .15, .515 - (z - 1.06) * .15, brass, 8, angle=m.pi / 8)
    frustum(0, 0, 1.61, .48, .48, .07, .48, .48, edge, 8, angle=m.pi / 8, bevel=.01)
    frustum(0, 0, 1.68, .36, .36, .22, .2, .2, roof, 8, angle=m.pi / 8, painter=ROOF, sl=(.06,))
    for i in range(8):  # soul-glow windows on the keep
        a = i * m.tau / 8
        box(.47 * m.cos(a), .47 * m.sin(a), 1.25, .05, .05, .16, cyan)
    for i in range(4):  # corner towers, slate spires, banners
        a = i * m.tau / 4 + m.pi / 4
        x, y = .9 * m.cos(a), .9 * m.sin(a)
        frustum(x, y, .21, .24, .24, 1.15, .2, .2, stone, 8, angle=m.pi / 8, painter=masonry(stone, .12, .15), sl=(.15,), bevel=.012)
        frustum(x, y, 1.36, .26, .26, .07, .26, .26, trim, 8, angle=m.pi / 8, bevel=.01)
        frustum(x, y, 1.43, .25, .25, .5, .01, .01, roof, 8, angle=m.pi / 8, painter=ROOF, sl=(.07,))
        spike((x, y, 1.9), (x, y, 2.05), .015, gold, None, 4)
        box(x * .78, y * .78, .9, .05, .05, .14, cyan)
        if y < 0:
            banner(x, y - .27, .76, red, .2, .4)
    # gatehouse with portcullis and skull keystone
    box(0, -.84, .21, .52, .26, .68, stone, painter=masonry(stone, .13, .11), sl=(.11, .13), bevel=.015)
    box(0, -.98, .21, .3, .04, .48, dark)
    for k in range(4):
        box(-.105 + k * .07, -1.0, .23, .018, .02, .44, edge)
    for k in range(3):
        box(0, -1.0, .3 + k * .13, .3, .018, .018, edge)
    box(0, -.86, .89, .6, .3, .08, trim, bevel=.012)
    for sx in (-1, 1):
        box(sx * .22, -.86, .97, .1, .3, .1, trim, bevel=.01)
    skull(0, -1.01, .75, 1.1)
    # the soul crystal cradled in bone ribs (spins on 'core')
    for i in range(6):
        a = i * m.tau / 6
        tusk((.26 * m.cos(a), .26 * m.sin(a), 1.86), (.4 * m.cos(a), .4 * m.sin(a), 2.15), (.14 * m.cos(a), .14 * m.sin(a), 2.52), .05, bone, 'core')
    jewel(0, 0, 2.3, .3, ice, 'core')
    jewel(0, 0, 2.3, .2, 'c8f6ff', 'core')
    for i in range(3):
        a = i * m.tau / 3
        gem(.5 * m.cos(a), .5 * m.sin(a), 2.18, .045, .14, cyan, 'core')
    for sx in (-1, 1):
        banner(sx * .42, -.82, .55, red, .22, .4)
    for sx in (-1, 1):  # braziers
        limb((sx * .62, -1.0, .2), (sx * .62, -1.0, .42), .03, .04, edge, None, 6)
        frustum(sx * .62, -1.0, .42, .05, .05, .06, .09, .09, dark, 8)
        fire(sx * .62, -1.0, .47, .8)
    finish([('idle', 120, lambda n, t: (0, m.tau * t if n == 'core' else 0, 0))])


@model
def nexus_talenta():
    start('nexus_talenta')
    bones({'base': ((0, 0, 0), (0, 0, 1.5), None), 'core': ((0, .12, 1.85), (0, .12, 2.1), 'base')})
    tal_ground(1.24, 1.24, .3, 32, n_rocks=8, n_tufts=16, dirt=[(0, -.6, .45), (0, .12, .8)])
    for i in range(22):  # palisade ring with a front opening
        a = i * m.tau / 22
        x, y = 1.06 * m.cos(a), 1.06 * m.sin(a)
        if y < -.85 and abs(x) < .35:
            continue
        stake(x, y, .42 + .05 * L.h3(i, 1, 2), .07, wood if i % 2 else darkwood, ivory, .12)
    for i in range(21):
        a0, a1 = i * m.tau / 22, (i + 1) * m.tau / 22
        p0, p1 = (1.06 * m.cos(a0), 1.06 * m.sin(a0)), (1.06 * m.cos(a1), 1.06 * m.sin(a1))
        if (p0[1] < -.85 and abs(p0[0]) < .35) or (p1[1] < -.85 and abs(p1[0]) < .35):
            continue
        limb((p0[0], p0[1], .38), (p1[0], p1[1], .38), .025, .025, darkwood, None, 4)
    # great longhouse
    round_tent(0, .12, .66, 1.25, cloth, hide, .3, 12)
    for i in range(7):
        a = i * m.tau / 7 + .3
        feather(.5 * m.cos(a), .12 + .5 * m.sin(a), 1.0, .12 * m.cos(a), .12 * m.sin(a), -.25, (teal, feather_red, cloth)[i % 3], .05)
    for k, c in enumerate((feather_red, teal)):  # painted band
        frustum(0, .12, .62 + k * .08, .66 * .93 - .02 * k, .66 * .93 - .02 * k, .04, .62 - .02 * k, .62 - .02 * k, c, 12)
    # huge horned dinosaur skull over the door
    box(0, -.58, .3, .3, .06, .3, darkwood, painter=DWOOD)
    M.bone_skull(0, -.62, .7, .7, ivory, -1, None, horns=ivory)
    spike((0, -.98, .74), (0, -1.12, .9), .045, 'f2ead2')
    # tusks cradling the clan crystal (spins on 'core')
    for i in range(4):
        a = i * m.tau / 4 + m.pi / 4
        tusk((.1 * m.cos(a), .12 + .1 * m.sin(a), 1.5), (.32 * m.cos(a), .12 + .32 * m.sin(a), 1.75), (.12 * m.cos(a), .12 + .12 * m.sin(a), 2.08), .045, ivory, 'core')
    jewel(0, .12, 1.88, .26, jade, 'core')
    jewel(0, .12, 1.88, .17, '7be3a8', 'core')
    for i in range(4):
        a = i * m.tau / 4
        feather(.2 * m.cos(a), .12 + .2 * m.sin(a), 1.62, .15 * m.cos(a), .15 * m.sin(a), -.1, (teal, feather_red)[i % 2], .04, 'core')
    # side tents, drums, totems with carved faces
    for sx in (-1, 1):
        tent(sx * .78, .38, .2, .18, .52, hide, z=.28)
        limb((sx * .55, -.75, .28), (sx * .55, -.75, 1.15), .06, .05, wood, None, 8, planks(wood, .04, 'u'))
        for k, c in enumerate((feather_red, teal, cloth)):
            limb((sx * .55, -.75, .55 + k * .18), (sx * .55, -.75, .6 + k * .18), .07, .065, c, None, 8)
        box(sx * .55, -.81, .95, .1, .03, .1, ivory)
        for s2 in (-1, 1):
            box(sx * .55 + s2 * .025, -.83, .98, .02, .01, .02, dark)
        gem(sx * .55, -.75, 1.15, .08, .2, jade)
        tusk((sx * .55, -.75, 1.1), (sx * .7, -.78, 1.2), (sx * .72, -.7, 1.34), .03)
    for x, y in ((.62, -.35), (-.68, -.3)):
        frustum(x, y, .3, .1, .1, .16, .1, .1, clay, 10, painter=bands([clay, shade(clay, .7)], 'z', .04, .3))
        frustum(x, y, .46, .1, .1, .02, .1, .1, cloth, 10)
    fire(0, -.75, .3, 1.0)
    for i in range(6):
        a = i * m.tau / 6
        M.rock(.12 * m.cos(a), -.75 + .12 * m.sin(a), .3, .035, '8a8478', i + 300)
    finish([('idle', 120, lambda n, t: (0, m.tau * t if n == 'core' else 0, 0))])


@model
def gate_karrnath():  # spans X in [-2, 2] (the lane)
    start('gate_karrnath')
    for sx in (-1, 1):  # flanking towers
        x = sx * 1.72
        frustum(x, 0, 0, .38, .38, 1.5, .32, .32, stone, 8, angle=m.pi / 8, painter=masonry(stone, .16, .12), sl=(.12, .16, .16), bevel=.015)
        frustum(x, 0, 1.5, .39, .39, .08, .39, .39, trim, 8, angle=m.pi / 8, bevel=.012)
        for i in range(8):
            a = i * m.tau / 8 + m.pi / 8
            box(x + .36 * m.cos(a), .36 * m.sin(a), 1.58, .1, .1, .1, trim, bevel=.01)
        frustum(x, 0, 1.58, .3, .3, .6, .01, .01, roof, 8, angle=m.pi / 8, painter=ROOF, sl=(.07,))
        box(x, -.35, .95, .06, .04, .2, cyan)
        banner(x, -.38, .42, red, .28, .46)
    for sx in (-1, 1):  # wall sections with walkway crenellations
        box(sx * .87, 0, 0, 1.0, .5, 1.12, stone, painter=masonry(stone, .2, .14), sl=(.14, .2), bevel=.02)
        box(sx * .87, 0, 1.12, 1.04, .56, .06, trim, bevel=.012)
        for k in range(4):
            box(sx * (.5 + k * .25), -.22, 1.18, .12, .1, .14, trim, bevel=.01)
            box(sx * (.5 + k * .25), .22, 1.18, .12, .1, .14, trim, bevel=.01)
        for k in range(2):  # buttresses
            frustum(sx * (.6 + k * .5), -.28, 0, .1, .12, .7, .06, .04, stone, 4, angle=m.pi / 4, painter=MAS, bevel=.01)
        for k in range(3):  # spikes on the wall face
            spike((sx * (.55 + k * .3), -.26, .55), (sx * (.55 + k * .3), -.48, .5), .03, edge, None, 4)
    # gatehouse with portcullis, murder holes and skull keystone
    box(0, 0, 0, .8, .64, 1.4, stone, painter=masonry(stone, .16, .14), sl=(.14, .16, .16), bevel=.02)
    box(0, -.31, 0, .54, .04, .94, dark)
    for k in range(5):
        box(-.2 + k * .1, -.34, .02, .025, .025, .88, edge)
        spike((-.2 + k * .1, -.34, .04), (-.2 + k * .1, -.34, -.04), .02, edge, None, 4)
    for k in range(4):
        box(0, -.34, .15 + k * .22, .5, .025, .025, edge)
    for k in range(7):  # voussoir arch
        a = k * m.pi / 6
        box(.3 * m.cos(a), -.33, .9 + .14 * m.sin(a), .09, .05, .08, trim, bevel=.008)
    box(0, 0, 1.4, .88, .72, .08, trim, bevel=.012)
    crenellations(0, 0, 1.48, .8, .64, trim, .11, .2)
    skull(0, -.35, 1.12, 1.25)
    jewel(0, 0, 1.72, .14, ice)
    for sx in (-1, 1):
        chain((sx * .27, -.34, 1.0), (sx * .22, -.34, .7), 4, .018, edge)
    finish()


@model
def gate_talenta():
    start('gate_talenta')
    for row, y in enumerate((0, .24)):  # double palisade, staggered
        for i in range(14):
            x = -1.55 + i * .24 + row * .12
            if abs(x) < .45 or abs(x) > 1.62:
                continue
            h = 1.05 + .12 * ((i * 7 + row) % 3) - row * .12
            stake(x, y, h, .13, wood if (i + row) % 2 else darkwood, ivory, 0, .015)
    for sx in (-1, 1):
        limb((sx * 1.6, -.15, .35), (sx * .45, -.15, .35), .05, .05, darkwood, None, 6)
        limb((sx * 1.6, -.15, .8), (sx * .45, -.15, .8), .05, .05, darkwood, None, 6)
        for k in range(4):  # rope lashings
            limb((sx * (.6 + k * .28), -.17, .3), (sx * (.6 + k * .28), -.17, .85), .008, .008, 'c8b48a', None, 3)
        box(sx * 1.02, .5, .62, 1.15, .3, .05, darkwood, painter=DWOOD, sl=(None, .07))
        for k in range(3):
            limb((sx * (.6 + k * .4), .6, 0), (sx * (.6 + k * .4), .6, .62), .035, .035, wood, None, 5)
        bx = sx * 1.95  # round log bastion with a hide roof
        for i in range(12):
            a = i * m.tau / 12
            limb((bx + .4 * m.cos(a), .12 + .4 * m.sin(a), 0), (bx + .4 * m.cos(a), .12 + .4 * m.sin(a), 1.3), .085, .075,
                 wood if i % 2 else darkwood, None, 6, planks(wood if i % 2 else darkwood, .04, 'u', .12))
        frustum(bx, .12, 1.25, .46, .46, .07, .5, .5, darkwood, 12)
        frustum(bx, .12, 1.32, .54, .54, .42, .03, .03, hide, 12, painter=HIDEP(hide), sl=(.06,))
        for i in range(12):
            a = i * m.tau / 12
            limb((bx + .54 * m.cos(a), .12 + .54 * m.sin(a), 1.33), (bx, .12, 1.8), .02, .016, darkwood, None, 4)
        for k, c in enumerate((feather_red, teal)):
            limb((bx, .12, .45 + k * .3), (bx, .12, .5 + k * .3), .5, .5, c, None, 12)
        gem(bx, .12, 1.76, .06, .18, jade)
        tusk((bx + sx * .3, -.25, 1.35), (bx + sx * .5, -.42, 1.4), (bx + sx * .55, -.55, 1.6), .04)
        box(bx, -.29, .75, .14, .04, .06, '1a1410')  # arrow slit
    for sx in (-1, 1):  # gate posts crowned with horned skulls
        x = sx * .5
        limb((x, 0, 0), (x, 0, 1.75), .17, .14, darkwood, None, 10, planks(darkwood, .04, 'u'))
        for k, c in enumerate((feather_red, teal)):
            limb((x, 0, .9 + k * .3), (x, 0, .97 + k * .3), .18, .17, c, None, 10)
        M.bone_skull(x, -.02, 1.84, .42, ivory, -1, None, horns=ivory)
    for sx in (-1, 1):  # log doors with cross-bracing and hide shield
        for k in range(3):
            x = sx * (.08 + k * .12)
            limb((x, 0, 0), (x, 0, 1.15 + .04 * (k % 2)), .065, .06, wood if k % 2 else darkwood, None, 6, planks(wood, .05, 'z', .1))
            spike((x, 0, 1.15 + .04 * (k % 2)), (x, 0, 1.28 + .04 * (k % 2)), .06, ivory, None, 6)
        limb((sx * .04, -.08, .2), (sx * .36, -.08, .95), .03, .03, darkwood, None, 4)
    limb((-.4, -.09, .6), (.4, -.09, .6), .035, .035, darkwood, None, 4)
    limb((0, -.1, .72), (0, -.16, .72), .2, .2, hide, None, 14, lambda p, n: feather_red if m.hypot(p.x, p.z - .72) > .15 else hide)
    limb((0, -.16, .72), (0, -.18, .72), .08, .08, jade, None, 8)
    for k in range(5):
        a = k * m.tau / 5
        spike((.14 * m.cos(a), -.17, .72 + .14 * m.sin(a)), (.17 * m.cos(a), -.22, .72 + .17 * m.sin(a)), .015, ivory, None, 3)
    feather(-.45, -.18, 1.35, -.05, -.02, -.35, teal, .05)
    feather(.45, -.18, 1.35, .05, -.02, -.35, feather_red, .05)
    finish()


@model
def tower_karrnath():
    start('tower_karrnath')
    bones({'base': ((0, 0, 0), (0, 0, 2.0), None), 'head': ((0, 0, 2.05), (0, 0, 2.4), 'base')})
    foundation(w=.62, d=.62)
    frustum(0, 0, .21, .42, .42, 1.6, .34, .34, stone, 8, angle=m.pi / 8, painter=masonry(stone, .13, .12), sl=(.12, .13, .13), bevel=.015)
    for z in (.7, 1.25):
        r = .42 - (z - .21) * .05
        frustum(0, 0, z, r + .01, r + .01, .05, r, r, trim, 8, angle=m.pi / 8, bevel=.008)
    box(0, -.37, .95, .06, .04, .22, cyan); door(0, -.38, .21, .2, .32)
    frustum(0, 0, 1.81, .38, .38, .12, .48, .48, trim, 8, angle=m.pi / 8, bevel=.012)
    for i in range(8):
        a = i * m.tau / 8 + m.pi / 8
        box(.44 * m.cos(a), .44 * m.sin(a), 1.93, .13, .13, .14, trim, bevel=.012)
        frustum(.38 * m.cos(a), .38 * m.sin(a), 1.65, .03, .03, .16, .06, .06, trim, 4)  # corbels
    # crystal ballista on a swivel ('head')
    frustum(0, 0, 1.93, .2, .2, .12, .18, .18, roof, 8, None, m.pi / 8)
    box(0, 0, 2.05, .26, .36, .1, dark, 'head', bevel=.01)
    limb((0, .2, 2.12), (0, -.42, 2.12), .05, .04, obsidian, 'head', 8)
    for sx in (-1, 1):
        limb((0, -.16, 2.12), (sx * .34, -.02, 2.15), .038, .02, edge, 'head', 6)
        spike((sx * .34, -.02, 2.15), (sx * .4, .02, 2.17), .02, bone, 'head', 4)
        limb((sx * .34, -.02, 2.14), (0, .14, 2.12), .006, .006, bone, 'head', 3)
        limb((sx * .12, .12, 2.1), (sx * .12, .12, 2.18), .04, .04, brass, 'head', 8)  # winch drums
    gem(0, -.5, 2.12, .045, .14, cyan, 'head')
    jewel(0, .05, 2.3, .1, ice, 'head')
    banner(0, -.4, 1.05, red, .24, .36)
    finish([('idle', 120, lambda n, t: (0, .5 * m.sin(m.tau * t) if n == 'head' else 0, 0)),
            ('attack', 18, lambda n, t: (.12 * m.sin(m.pi * t) if n == 'head' else 0, 0, 0))])


@model
def tower_talenta():
    start('tower_talenta')
    tal_ground(.6, .6, .1, 33, n_rocks=3, n_tufts=6)
    for sx in (-1, 1):  # four splayed legs, lashed cross-braces
        for sy in (-1, 1):
            limb((sx * .42, sy * .42, .06), (sx * .24, sy * .24, 1.55), .07, .055, wood, None, 7, planks(wood, .04, 'u', .12))
    for z in (.5, 1.0):
        w = .42 - (z / 1.55) * .18
        for sx in (-1, 1):
            limb((sx * w, -w, z), (sx * w, w, z + .18), .03, .03, darkwood, None, 4)
            limb((-w, sx * w, z), (w, sx * w, z + .18), .03, .03, darkwood, None, 4)
    frustum(0, 0, 1.52, .38, .38, .08, .42, .42, darkwood, 10, painter=planks(darkwood, .06, 'u', .2), sl=(None, .06))
    for i in range(10):
        a = i * m.tau / 10
        stake(.38 * m.cos(a), .38 * m.sin(a), .22, .03, wood, ivory, 1.6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            limb((sx * .28, sy * .28, 1.6), (sx * .28, sy * .28, 2.0), .025, .025, wood, None, 4)
    frustum(0, 0, 1.98, .5, .5, .08, .46, .46, hide, 10, painter=bands([feather_red, cloth], 'x', .1))
    frustum(0, 0, 2.06, .46, .46, .38, .02, .02, hide, 10, painter=HIDEP(hide), sl=(.06,))
    for i in range(8):
        a = i * m.tau / 8
        limb((.47 * m.cos(a), .47 * m.sin(a), 2.0), (0, 0, 2.48), .018, .015, darkwood, None, 4)
    # signal drum, war horn, javelin bundle, jade charm
    frustum(.12, .1, 1.6, .1, .1, .16, .1, .1, clay, 10, painter=bands([clay, shade(clay, .7)], 'z', .04, 1.6))
    frustum(.12, .1, 1.76, .1, .1, .02, .1, .1, cloth, 10)
    tusk((-.15, -.1, 1.75), (-.3, -.25, 1.82), (-.28, -.42, 1.95), .04)
    for k in range(4):
        limb((-.18 + k * .02, .16, 1.6), (-.22 + k * .03, .2, 1.98), .01, .01, wood, None, 3)
        spike((-.22 + k * .03, .2, 1.98), (-.23 + k * .03, .21, 2.05), .015, edge, None, 3)
    gem(0, 0, 2.44, .07, .2, jade)
    feather(.46, -.1, 1.98, .08, -.04, -.32, teal, .05)
    feather(-.46, .1, 1.98, -.08, .04, -.32, feather_red, .05)
    feather(.1, -.46, 1.98, .04, -.08, -.32, cloth, .05)
    finish()


@model
def manifest_anchor():
    start('manifest_anchor')
    bones({'base': ((0, 0, 0), (0, 0, 1.0), None), 'core': ((0, 0, 1.0), (0, 0, 1.6), 'base')})
    frustum(0, 0, 0, .95, .95, .12, .88, .88, slate, 6, angle=m.pi / 6, painter=masonry(slate, .2, .12), sl=(None, .2, .2), bevel=.015)
    frustum(0, 0, .12, .78, .78, .1, .64, .64, slatelight, 6, angle=m.pi / 6, painter=masonry(slatelight, .18, .1, .08), sl=(None, .18, .18), bevel=.012)
    frustum(0, 0, .22, .46, .46, .1, .38, .38, slate, 6, angle=m.pi / 6, bevel=.01)
    for i in range(6):  # rune inlays and cracked flagstones
        a = i * m.tau / 6
        box(.72 * m.cos(a), .72 * m.sin(a), .2, .16, .05, .03, violet)
        for k in range(3):
            box(.5 * m.cos(a + .5) + k * .03, .5 * m.sin(a + .5), .225, .05, .012, .01, lilac)
    # obelisk: faceted, floating fragments split from its top
    frustum(0, 0, .32, .16, .16, 1.0, .1, .1, slate, 4, angle=m.pi / 4, painter=masonry(slate, .2, .16, .1), sl=(.16,), bevel=.01)
    for z in (.55, .85):
        box(0, -.14 + z * .02, z, .05, .03, .14, lilac)
    for k in range(3):
        frustum(0, 0, 1.36 + k * .1, .09 - k * .02, .09 - k * .02, .05, .08 - k * .02, .08 - k * .02, slatelight, 4, 'core', m.pi / 4 + k * .4)
    jewel(0, 0, 1.68, .2, violet, 'core')
    jewel(0, 0, 1.68, .13, lilac, 'core')
    # fractured shards orbiting on 'core'
    for i in range(5):
        a = i * m.tau / 5
        r = .6
        gem(r * m.cos(a), r * m.sin(a), .9 + .18 * m.sin(i * 2.1), .07 + .02 * (i % 2), .26, lilac if i % 2 else violet, 'core')
        gem(r * .8 * m.cos(a + .6), r * .8 * m.sin(a + .6), 1.2 + .1 * m.sin(i), .035, .12, violet, 'core')
    for i in range(3):  # outer standing shards
        a = i * m.tau / 3 + .5
        frustum(.95 * m.cos(a), .95 * m.sin(a), .1, .12, .1, .5, .07, .06, slatelight, 5, None, a, bevel=.01)
        gem(.95 * m.cos(a), .95 * m.sin(a), .6, .06, .16, violet)
    finish([('idle', 150, lambda n, t: (0, m.tau * t if n == 'core' else 0, 0))])
