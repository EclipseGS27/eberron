# Karrnath buildings (exec'd by build.py)


@model
def siege_laboratory():  # T3: produces Obsidian Artillery
    start('siege_laboratory')
    karr_ground(1.18, .98, 1, scorch=[(-.42, -1.0, .35), (.55, .6, .2)])
    foundation(w=1.18, d=.98)
    box(0, .22, .21, 1.34, 1.0, .74, stone, painter=MAS, sl=(.11, .2, .2), bevel=.02)
    for sx in (-1, 1):  # corner quoins
        for sy in (-1, 1):
            box(sx * .67, .22 + sy * .5, .21, .13, .13, .74, trim, painter=masonry(trim, .13, .148, .1), sl=(.148,), bevel=.012)
    box(0, .22, .9, 1.4, 1.06, .07, trim, bevel=.015)
    frustum(0, .22, .95, .8, .62, .3, .5, .38, roof, 4, angle=m.pi / 4, painter=ROOF, sl=(.07,))
    crenellations(0, .22, .97, 1.3, .96, trim, .1, .2)
    # windows: narrow slits with cyan glow
    for x in (-.4, .4):
        box(x, -.29, .46, .09, .03, .22, dark); box(x, -.3, .5, .05, .02, .14, cyan)
    # observatory dome, rear-right
    frustum(.36, .38, .95, .36, .36, .14, .36, .36, trim, 12, painter=TRIMP, bevel=.01)
    dome = [(.36, .3), (.33, .26), (.25, .2), (.12, .12), (.02, .04)]
    zz = 1.09
    for (r0, dz), (r1, _) in zip(dome, dome[1:] + [(.005, 0)]):
        frustum(.36, .38, zz, r0, r0, dz * .55, r1, r1, steel, 12, painter=planks(steel, .09, 'u', .12))
        zz += dz * .55
    for z in (1.12, 1.25):
        frustum(.36, .38, z, .36 - (z - 1.09) * .4, .36 - (z - 1.09) * .4, .025, .355 - (z - 1.09) * .4, .355 - (z - 1.09) * .4, brass, 12)
    box(.36, .05, 1.12, .07, .06, .26, dark)
    limb((.36, .38, 1.24), (.18, -.02, 1.52), .05, .038, obsidian, None, 10)
    limb((.18, -.02, 1.52), (.15, -.08, 1.56), .06, .06, cyan, None, 10)
    limb((.25, .14, 1.38), (.23, .1, 1.41), .062, .062, brass, None, 10)
    # brick smokestack, rear-left, with soot plume
    limb((-.48, .55, .9), (-.48, .55, 1.72), .13, .11, '5a3a34', None, 10, masonry('5a3a34', .09, .07, .15))
    M.slice(M.parts[-1][0], .07)
    for z in (1.1, 1.38, 1.62):
        limb((-.48, .55, z), (-.48, .55, z + .05), .14, .135, trim, None, 10)
    limb((-.48, .55, 1.72), (-.48, .55, 1.8), .11, .135, soot, None, 10)
    smoke(-.48, .55, 1.84)
    # proving rack with the test cannon, front-left
    box(-.42, -.62, .21, .5, .42, .14, dark, bevel=.015)
    for sx in (-1, 1):
        box(-.42 + sx * .2, -.6, .35, .06, .3, .2, edge, bevel=.01)
    limb((-.42, -.48, .5), (-.42, -1.08, .78), .13, .1, obsidian, None, 12)
    for t in (.2, .55):
        a = (-.42, -.48 - .6 * t, .5 + .28 * t)
        limb(a, (a[0], a[1] - .06, a[2] + .028), .145, .145, cyan, None, 12)
    limb((-.42, -1.06, .77), (-.42, -1.14, .81), .14, .155, edge, None, 12)
    limb((-.42, -1.13, .805), (-.42, -1.145, .812), .1, .1, '0c0b10', None, 12)
    jewel(-.42, -.42, .62, .08, cyan)
    for k in range(3):  # spent shell casings in the scorch
        limb((-.15 + k * .07, -.95 - k * .05, .07), (-.1 + k * .07, -1.02 - k * .05, .08), .028, .028, brass, None, 6)
    # shell rack, front-right
    box(.34, -.66, .21, .5, .2, .05, darkwood, painter=DWOOD)
    for i, x in enumerate((.18, .34, .5)):
        frustum(x, -.66, .26, .07, .07, .2, .07, .07, obsidian, 8)
        frustum(x, -.66, .46, .07, .07, .1, .005, .005, cyan if i == 1 else brass, 8)
        frustum(x, -.66, .38, .072, .072, .025, .072, .072, cyan, 8)
    # crane arm with chain and a hanging crystal shell
    limb((.6, -.1, .95), (.6, -.1, 1.45), .05, .045, edge)
    limb((.6, -.1, 1.42), (.1, -.62, 1.45), .04, .035, edge)
    limb((.6, -.1, 1.15), (.35, -.36, 1.44), .02, .02, edge, None, 5)
    chain((.1, -.62, 1.44), (.1, -.62, 1.12), 6, .012, dark)
    gem(.1, -.62, .93, .1, .17, ice)
    frustum(.1, -.62, 1.08, .06, .06, .04, .03, .03, brass, 6)
    # door, banners, sigil
    box(0, -.27, .21, .46, .06, .58, trim, painter=TRIMP, bevel=.01)
    door(0, -.3, .23, .36, .5)
    box(0, -.32, .72, .5, .12, .09, trim, bevel=.012)
    banner(-.33, -.33, .44); banner(.33, -.33, .44)
    jewel(0, -.33, .9, .09, ice)
    finish()


@model
def prototype_vault():  # T3: produces Rhodar Colossus
    start('prototype_vault')
    karr_ground(1.2, 1.0, 2, scorch=[(.0, -.85, .3)])
    foundation(w=1.2, d=1.0)
    frustum(0, .12, .21, .82, .72, .95, .72, .62, stone, 4, angle=m.pi / 4, painter=masonry(stone, .2, .12), sl=(.12, .2, .2), bevel=.02)
    frustum(0, .12, 1.16, .74, .64, .1, .74, .64, trim, 4, angle=m.pi / 4, bevel=.015)
    crenellations(0, .12, 1.26, 1.0, .86, trim, .11, .2)
    for sx in (-1, 1):  # sloped buttresses with iron caps
        for sy in (-1, 1):
            x, y = sx * .58, .12 + sy * .5
            frustum(x, y, .21, .2, .2, .72, .1, .1, roof, 4, angle=m.pi / 4, painter=masonry(roof, .1, .12), sl=(.12,), bevel=.012)
            frustum(x, y, .93, .1, .1, .35, .015, .015, edge, 4, angle=m.pi / 4)
            for k in range(2):
                box(x, y, .4 + k * .25, .23 - k * .03, .23 - k * .03, .03, steel)
    # the great sealed vault door: riveted panels, glowing seam, Cannith gear lock
    box(0, -.32, .21, .72, .06, .9, trim, painter=TRIMP, bevel=.012)
    box(0, -.35, .23, .62, .08, .82, dark, painter=planks(steel, .155), sl=(None, .155), bevel=.01)
    for sx in (-1, 1):
        for k in range(6):
            jewel(sx * .27, -.4, .3 + k * .13, .014, edge)
    box(0, -.4, .23, .03, .02, .78, cyan)
    limb((0, -.38, .66), (0, -.45, .66), .25, .25, brass, None, 16)
    limb((0, -.44, .66), (0, -.48, .66), .15, .15, steel, None, 16)
    for i in range(10):
        a = i * m.tau / 10
        box(.29 * m.cos(a), -.41, .64 + .29 * m.sin(a), .07, .06, .07, brass, bevel=.008)
    for i in range(3):
        a = i * m.tau / 3 + .3
        limb((0, -.49, .66), (.13 * m.cos(a), -.49, .66 + .13 * m.sin(a)), .02, .02, dark, None, 4)
    jewel(0, -.5, .66, .07, cyan)
    for sx in (-1, 1):  # chains crossing the door, padlock
        chain((sx * .3, -.46, .98), (sx * -.3, -.46, .36), 7, .024, edge)
    box(0, -.5, .58, .1, .05, .1, steel, bevel=.01); limb((-.035, -.5, .68), (.035, -.5, .68), .015, .015, edge, None, 4)
    # warning stripes on the threshold, ember vents along the sides
    box(0, -.45, .21, .78, .14, .025, dark, painter=lambda p, n: '1c1c22' if (m.floor((p.x + p.y) / .07) % 2) else gold, sl=(None, .035))
    for sx in (-1, 1):
        for k in range(3):
            box(sx * .63, .02 + k * .2, .55, .05, .13, .06, roof, bevel=.008)
            box(sx * .655, .02 + k * .2, .565, .02, .1, .03, ember)
    # roof: tesla coils arcing into the core crystal
    for sx in (-1, 1):
        limb((sx * .3, .12, 1.26), (sx * .3, .12, 1.58), .07, .07, brass, None, 8)
        for k in range(4):
            limb((sx * .3, .12, 1.3 + k * .07), (sx * .3, .12, 1.33 + k * .07), .1, .1, edge, None, 8)
        jewel(sx * .3, .12, 1.62, .05, cyan)
        pts = [(sx * .3, .12, 1.62), (sx * .22, .16, 1.7), (sx * .17, .08, 1.68), (sx * .08, .14, 1.74)]
        for a, b in zip(pts, pts[1:]):
            limb(a, b, .012, .012, 'bff8ff', None, 3)
    frustum(0, .12, 1.26, .22, .22, .12, .16, .16, roof, 8, bevel=.01)
    for i in range(4):
        a = i * m.tau / 4 + m.pi / 4
        spike((.12 * m.cos(a), .12 + .12 * m.sin(a), 1.36), (.2 * m.cos(a), .12 + .2 * m.sin(a), 1.62), .03, bone, None, 5)
    jewel(0, .12, 1.68, .22, ice)
    banner(-.47, -.37, .6); banner(.47, -.37, .6)
    # crated spare parts: a construct's head and arm waiting by the door
    box(.78, -.62, .04, .22, .2, .16, wood, painter=WOOD, bevel=.008)
    frustum(.78, -.62, .2, .08, .07, .1, .07, .06, steel, 8)
    box(.78, -.69, .24, .07, .02, .025, cyan)
    limb((-.76, -.55, .08), (-.62, -.78, .08), .05, .045, steel, None, 8)
    limb((-.62, -.78, .08), (-.55, -.85, .06), .065, .065, edge, None, 8)
    finish()


@model
def ashen_refinery():  # income: renders the dead into ash and coin
    start('ashen_refinery')
    karr_ground(1.12, .94, 3, scorch=[(-.7, -.55, .45), (-.08, -.42, .3)])
    foundation(w=1.12, d=.94)
    frustum(-.08, .18, .21, .58, .5, .72, .44, .38, stone, 8, angle=m.pi / 8, painter=masonry(stone, .16, .12), sl=(.12, .16, .16), bevel=.015)
    frustum(-.08, .18, .93, .44, .38, .08, .44, .38, trim, 8, angle=m.pi / 8, bevel=.012)
    frustum(-.08, .18, 1.01, .38, .32, .1, .3, .25, roof, 8, angle=m.pi / 8, painter=ROOF, sl=(.05,))
    # soot streaks down the kiln
    for x in (-.32, .1):
        box(x, -.27, .55, .1, .01, .38, soot)
    # firebox mouth with grate and glowing coals
    box(-.08, -.26, .24, .44, .12, .36, roof, bevel=.015)
    box(-.08, -.3, .27, .32, .06, .24, ember)
    box(-.08, -.32, .3, .2, .04, .14, molten)
    for k in range(5):
        box(-.2 + k * .06, -.33, .27, .018, .02, .25, dark)
    limb((-.32, -.33, .58), (.16, -.33, .58), .04, .04, edge)
    frustum(-.08, -.32, .6, .25, .06, .1, .2, .04, trim, 4, angle=m.pi / 4)
    skull(-.08, -.34, .7, .9)
    # twin brick chimneys with embers and smoke
    for x, h in ((-.32, 1.75), (.16, 1.55)):
        limb((x, .32, .93), (x, .32, h), .11, .09, '5a3a34', None, 10, masonry('5a3a34', .08, .07, .15))
        M.slice(M.parts[-1][0], .07)
        limb((x, .32, h - .3), (x, .32, h - .26), .125, .12, trim, None, 10)
        limb((x, .32, h), (x, .32, h + .06), .09, .115, soot, None, 10)
        gem(x, .32, h + .02, .06, .1, ember)
    smoke(-.32, .32, 1.9, .8)
    # crucible on a frame, pouring into ingot moulds
    for sx in (-1, 1):
        limb((.62 + sx * .17, -.05, .21), (.62 + sx * .17, -.05, .74), .03, .03, edge, None, 6)
    limb((.43, -.05, .74), (.81, -.05, .74), .035, .035, edge, None, 6)
    frustum(.62, -.05, .36, .1, .1, .24, .2, .2, gold, 10, painter=bands([gold, shade(gold, .75)], 'z', .06))
    frustum(.62, -.05, .6, .17, .17, .02, .17, .17, molten, 10)
    limb((.48, -.1, .55), (.34, -.3, .42), .03, .02, gold, None, 6)
    limb((.34, -.3, .42), (.32, -.33, .26), .02, .012, molten, None, 5)
    box(.34, -.38, .21, .36, .18, .05, dark, bevel=.008)
    for k in range(3):
        box(.22 + k * .12, -.38, .26, .09, .12, .015, molten if k == 0 else gold)
    # ash heaps and bone piles, left
    for x, y, r in ((-.75, -.45, .22), (-.6, -.7, .16)):
        M.mound(x, y, r, r, r * .75, ash, lambda p, n: mix('8a8884', 'b2b0aa', L.noise2(p.x * 20, p.y * 20, 4)), 3, 10, int(x * 9), .3, .2, .2)
    for k in range(6):
        a = k * 1.05
        limb((-.72 + .1 * m.cos(a), -.45 + .1 * m.sin(a), .27), (-.72 + .25 * m.cos(a), -.45 + .22 * m.sin(a), .38 - .05 * (k % 2)), .025, .02, bone, None, 5)
    skull(-.75, -.48, .42, .8)
    skull(-.58, -.72, .33, .6, facing=-1)
    # undead stoker shovelling ash: skeleton with a long shovel
    sx0, sy0 = -.42, -.62
    limb((sx0 - .04, sy0, .2), (sx0 - .03, sy0, .44), .025, .02, bone, None, 5)
    limb((sx0 + .04, sy0, .2), (sx0 + .03, sy0 + .04, .44), .025, .02, bone, None, 5)
    frustum(sx0, sy0, .44, .08, .06, .2, .1, .07, dark, 6)
    for k in range(3):
        limb((sx0 - .07, sy0 - .02, .5 + k * .05), (sx0 + .07, sy0 - .02, .5 + k * .05), .012, .012, bone, None, 4)
    skull(sx0, sy0 - .01, .72, .75)
    limb((sx0 + .08, sy0, .6), (sx0 + .1, sy0 - .14, .5), .018, .018, bone, None, 4)
    limb((sx0 - .08, sy0, .6), (sx0 + .02, sy0 - .16, .48), .018, .018, bone, None, 4)
    limb((sx0 + .14, sy0 - .1, .66), (sx0 - .12, sy0 - .22, .25), .015, .015, darkwood, None, 4)
    box(sx0 - .14, sy0 - .24, .23, .1, .08, .02, edge)
    # coin chest overflowing at the front
    box(.3, -.62, .21, .3, .2, .16, darkwood, painter=DWOOD, bevel=.01)
    box(.3, -.62, .37, .32, .22, .04, gold, bevel=.006)
    for k in range(6):
        frustum(.2 + k * .04, -.62 + .03 * m.sin(k * 2), .41 + .015 * (k % 2), .03, .03, .015, .03, .03, molten, 6)
    for k in range(4):
        frustum(.1 + k * .05, -.78 - .02 * k, .04, .028, .028, .012, .028, .028, molten, 6)
    banner(-.45, -.2, .55)
    finish()


@model
def nexus_core():  # Keystone: Overclock
    start('nexus_core')
    bones({'base': ((0, 0, 0), (0, 0, 1.4), None), 'core': ((0, 0, 1.72), (0, 0, 2.0), 'base')})
    karr_ground(1.15, 1.15, 4)
    foundation(w=1.15, d=1.15)
    frustum(0, 0, .21, .78, .78, .14, .66, .66, stone, 8, angle=m.pi / 8, painter=masonry(stone, .18, .14), sl=(None, .18, .18), bevel=.012)
    frustum(0, 0, .35, .66, .66, .1, .5, .5, trim, 8, angle=m.pi / 8, bevel=.01)
    # circuit traces on the platform
    for i in range(8):
        a = i * m.tau / 8
        box(.58 * m.cos(a), .58 * m.sin(a), .35, .04, .04, .01, cyan)
    # tapered pylon with glowing seams
    frustum(0, 0, .45, .3, .3, 1.05, .14, .14, steel, 4, angle=m.pi / 4, painter=planks(steel, .08, 'z', .14), sl=(.08,), bevel=.012)
    for k in range(4):
        z = .6 + k * .22
        frustum(0, 0, z, .28 - k * .035, .28 - k * .035, .05, .27 - k * .035, .27 - k * .035, cyan if k % 2 else edge, 4, angle=m.pi / 4)
    for i in range(4):
        a = i * m.tau / 4
        limb((.2 * m.cos(a), .2 * m.sin(a), .5), (.11 * m.cos(a), .11 * m.sin(a), 1.45), .012, .012, cyan, None, 3)
    # three conductor arms with insulator stacks and emitter tips
    for i in range(3):
        a = i * m.tau / 3 + m.pi / 2
        x, y = .58 * m.cos(a), .58 * m.sin(a)
        box(x, y, .35, .22, .22, .1, roof, bevel=.012)
        limb((x, y, .45), (x * .9, y * .9, 1.1), .065, .05, edge, None, 8)
        for k in range(3):
            t = .25 + k * .22
            p = (x * (1 - .1 * t), y * (1 - .1 * t), .45 + .65 * t)
            limb(p, (p[0], p[1], p[2] + .04), .085, .085, brass, None, 8)
        limb((x * .9, y * .9, 1.1), (x * .55, y * .55, 1.42), .05, .032, edge, None, 8)
        jewel(x * .55, y * .55, 1.47, .07, cyan)
        pts = [(x * .55, y * .55, 1.47), (x * .4, y * .4 + .03, 1.56), (x * .3, y * .3 - .03, 1.6), (x * .12, y * .12, 1.68)]
        for p, q in zip(pts, pts[1:]):
            limb(p, q, .013, .013, 'bff8ff', None, 3)
    # floating core crystal with halo ring and satellite shards (spins on the 'core' bone)
    jewel(0, 0, 1.72, .26, ice, 'core')
    jewel(0, 0, 1.72, .17, 'c8f6ff', 'core')
    ring(0, 0, 1.66, .42, .05, .05, brass, 20, 'core')
    ring(0, 0, 1.7, .42, .02, .02, cyan, 20, 'core')
    for i in range(4):
        a = i * m.tau / 4
        gem(.42 * m.cos(a), .42 * m.sin(a), 1.62, .05, .14, cyan, 'core')
    banner(0, -.56, .44, red, .3, .32)
    for k in range(8):
        a = k * m.tau / 8 + m.pi / 8
        box(1.0 * m.cos(a), 1.0 * m.sin(a), .21, .1, .1, .1, trim, bevel=.01)
        jewel(1.0 * m.cos(a), 1.0 * m.sin(a), .36, .035, cyan)
    finish([('idle', 90, lambda n, t: (0, m.tau * t if n == 'core' else 0, 0))])
