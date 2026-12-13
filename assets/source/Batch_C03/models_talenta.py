# Talenta buildings (exec'd by build.py)


def thunderbird(x, y, z, s=1.0, facing=-1):
    """A perched storm-raptor with half-spread wings: skin-chain body, feather fans."""
    f = facing
    P = lambda dx, dy, dz: (x + dx * s, y + f * dy * s, z + dz * s)
    body = M.skin({'b': [P(0, -.16, .12) + (.07 * s,), P(0, -.02, .16) + (.1 * s, .09 * s), P(0, .1, .26) + (.075 * s,),
                         P(0, .14, .36) + (.05 * s,), P(0, .2, .4) + (.065 * s,)]},
                  '3e5d78', lambda p, n: 'b8d6e4' if n.z < -.1 or (n.y * f > .3 and p.z < z + .34 * s) else '3e5d78', 1, None)
    spike(P(0, .25, .41), P(0, .36, .37), .035 * s, gold, None, 5)  # beak
    for sx in (-1, 1):
        box(*P(sx * .045, .24, .43), .02 * s, .02 * s, .02 * s, storm)
        # wing: three feather rows fanning up and out
        for k in range(5):
            a = .25 + k * .26
            L = (.42 - k * .04) * s
            feather(*P(sx * .07, 0, .22), sx * m.cos(a) * L, -f * .06 * s, m.sin(a) * L, ('3e5d78', '4f7896', 'd5e7f0', '4f7896', '3e5d78')[k], .06 * s,
                    tip='1f3040')
        limb(P(sx * .04, -.02, .1), P(sx * .05, 0, -.02), .02 * s, .015 * s, gold, None, 4)  # legs
        for t in (-1, 0, 1):
            spike(P(sx * .05, 0, -.02), P(sx * .05 + t * .04, .07, -.04), .01 * s, '2a2629', None, 3)
    for k in range(3):  # tail
        feather(*P(0, -.15, .12), (k - 1) * .08 * s, -f * .3 * s, -.05 * s, ('3e5d78', 'b5453a', '3e5d78')[k], .045 * s)
    for k in range(3):  # crest
        feather(*P(0, .18, .45), 0, -f * (.06 + k * .03) * s, (.14 - k * .03) * s, (feather_red, teal, cloth)[k], .025 * s)
    return body


@model
def thunder_roost():  # T3: produces Storm Riders
    start('thunder_roost')
    tal_ground(1.0, .88, .14, 11, dirt=[(0, .1, .45), (0, -.5, .3)])
    # carved roost pole: banded, with stacked carved faces
    limb((0, .1, .12), (0, .1, 1.55), .17, .13, wood, None, 10, planks(wood, .05, 'u', .14))
    for k, c in enumerate((feather_red, teal, cloth, feather_red)):
        z = .45 + k * .26
        limb((0, .1, z), (0, .1, z + .07), .178 - k * .01, .173 - k * .01, c, None, 10)
    for z, c in ((.62, ivory), (1.02, cloth)):
        box(0, -.05, z, .17, .07, .17, c, bevel=.012)
        for sx in (-1, 1):
            box(sx * .045, -.09, z + .1, .04, .02, .03, dark)
        box(0, -.09, z + .03, .08, .02, .025, feather_red)
        for sx in (-1, 1):
            feather(sx * .09, -.05, z + .14, sx * .1, 0, .08, teal, .025)
    for i in range(3):  # braces
        a = i * m.tau / 3 + .4
        limb((.6 * m.cos(a), .1 + .6 * m.sin(a), .12), (.12 * m.cos(a), .1 + .12 * m.sin(a), 1.25), .045, .04, darkwood, None, 6)
    # woven nest platform
    frustum(0, .1, 1.5, .4, .4, .1, .62, .62, darkwood, 12, painter=planks(darkwood, .05, 'z', .2), sl=(.025,))
    frustum(0, .1, 1.6, .62, .62, .06, .58, .58, sand, 12, painter=lambda p, n: mix(sand, sanddark, L.noise2(p.x * 14, p.y * 14, 1)), sl=(None, .1, .1))
    for i in range(20):
        a = i * m.tau / 20
        limb((.58 * m.cos(a), .1 + .58 * m.sin(a), 1.6), (.67 * m.cos(a + .5), .1 + .67 * m.sin(a + .5), 1.72 + .04 * (i % 2)), .028, .018,
             (wood, darkwood, sanddark)[i % 3], None, 4)
    for x, y, c in ((-.2, .3, ivory), (-.05, .36, 'd9e6e8'), (-.12, .2, ivory)):
        M.skin({'e': [(x, y, 1.7, .06), (x, y, 1.76, .07), (x, y, 1.82, .045)]}, c, lambda p, n: c if L.h3(p.x * 9, p.y * 9, p.z * 9) > .2 else '8aa0b0', 1, None)
    thunderbird(.08, -.02, 1.68, 1.15)
    # storm-catcher spikes with lightning crystals
    for i in range(4):
        a = i * m.tau / 4 + .8
        x, y = .5 * m.cos(a), .1 + .5 * m.sin(a)
        tusk((x, y, 1.66), (x * 1.3, y * 1.2, 1.9), (x * 1.5, y * 1.4 + .02, 2.08), .04)
        gem(x * 1.5, y * 1.4 + .02, 2.06, .05, .14, storm)
    # ladder
    for sx in (-1, 1):
        limb((sx * .1, -.38, .14), (sx * .1, -.2, 1.55), .02, .02, wood, None, 4)
    for k in range(7):
        t = (k + .5) / 7
        limb((-.1, -.38 + .18 * t, .14 + 1.41 * t), (.1, -.38 + .18 * t, .14 + 1.41 * t), .015, .015, cloth, None, 4)
    # ground: hide shelter, feed trough with fish, saddle rack
    tent(.55, -.35, .22, .2, .48, hide, z=.14)
    box(-.6, -.35, .14, .36, .16, .1, darkwood, painter=DWOOD, bevel=.008)
    frustum(-.6, -.35, .24, .14, .06, .015, .14, .06, '6aa0b8', 4, angle=m.pi / 4)
    for k in range(2):
        limb((-.7 + k * .12, -.35, .27), (-.6 + k * .12, -.33, .28), .025, .01, '9ab0b8', None, 5)
    for sx in (-1, 1):
        limb((-.62 + sx * .14, .45, .14), (-.62 + sx * .14, .45, .42), .025, .025, wood, None, 4)
    limb((-.78, .45, .4), (-.46, .45, .4), .03, .03, darkwood, None, 5)
    box(-.62, .45, .34, .2, .16, .08, hide, bevel=.02)
    box(-.62, .45, .3, .23, .18, .02, feather_red)
    finish()


@model
def great_beast_reserve():  # T3: houses the Tyrant Beast
    start('great_beast_reserve')
    tal_ground(1.1, .94, .14, 12, n_tufts=10, dirt=[(0, -.4, .5), (0, .2, .5)])
    # heavy log palisade, open at the front for the skull gate
    for x1, y1, x2, y2, n in ((-.9, -.55, -.9, .72, 7), (.9, -.55, .9, .72, 7), (-.9, .72, .9, .72, 9)):
        for i in range(n):
            t = i / (n - 1)
            stake(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, .6 + .06 * L.h3(i, x1, y1), .085, wood if i % 2 else darkwood, ivory, .1, .02)
        limb((x1, y1, .45), (x2, y2, .45), .04, .04, darkwood, None, 5)
        limb((x1, y1, .25), (x2, y2, .25), .035, .035, darkwood, None, 5)
    for sx in (-1, 1):
        for i in range(3):
            stake(sx * (.9 - i * .16), -.62, .62, .085, wood if i % 2 else darkwood, ivory, .1)
    # claw gouges on the palisade
    for k in range(3):
        box(-.86, -.1 + k * .05, .3 + k * .03, .01, .015, .2, '2a1a12')
    # hide-roofed beast house at the back, a great tail curling out of it
    tent(0, .32, .62, .34, .98, hide, z=.14)
    box(0, .0, .14, .36, .05, .46, '2a1a12')
    tail = M.skin({'t': [(.38, .02, .22, .1), (.52, -.18, .2, .085), (.6, -.38, .19, .065), (.55, -.55, .18, .045), (.42, -.6, .18, .03)]},
                  hide, lambda p, n: shade(hide, .7) if (int((p.y + 1) * 14) % 3 == 0) else (cloth if n.z < -.2 else hide), 1, None)
    for k in range(4):
        spike((.42 + k * .05, -.1 - k * .13, .29 - k * .02), (.44 + k * .05, -.12 - k * .13, .37 - k * .03), .025, teal, None, 4)
    # the giant skull gate: organic cranium, horns, teeth
    for sx in (-1, 1):
        limb((sx * .4, -.66, .12), (sx * .34, -.66, 1.0), .1, .08, darkwood, None, 7, planks(darkwood, .05, 'u'))
        for z in (.4, .75):
            limb((sx * .4, -.66, z), (sx * .4, -.66, z + .06), .11, .11, 'c8b48a', None, 7)
    limb((-.42, -.66, .98), (.42, -.66, .98), .06, .06, darkwood, None, 6)
    M.bone_skull(0, -.72, 1.02, 1.05, ivory, -1, None, horns=ivory)
    for k in range(5):  # bead strings hanging from the jaw
        x = -.2 + k * .1
        for j in range(3):
            jewel(x, -.85, .74 - j * .06, .022, (teal, feather_red, ivory)[(k + j) % 3])
    # meat rack and water trough inside
    for x in (.5, .72):
        limb((x, -.2, .14), (x, -.2, .62), .025, .025, wood, None, 4)
    limb((.48, -.2, .6), (.74, -.2, .6), .02, .02, wood, None, 4)
    for k in range(2):
        M.skin({'h': [(.56 + k * .1, -.2, .6, .02), (.56 + k * .1, -.2, .52, .06, .045), (.56 + k * .1, -.2, .42, .04)]}, clay,
               lambda p, n: 'e8d0b8' if p.z > .56 else clay, 1, None)
    box(-.55, -.25, .14, .32, .14, .1, darkwood, painter=DWOOD, bevel=.008); box(-.55, -.25, .23, .26, .09, .015, '6aa0b8')
    # great rib arch over the house
    for k in range(3):
        y = .12 + k * .22
        for sx in (-1, 1):
            tusk((sx * .7, y, .14), (sx * .62, y, .82), (sx * .1, y, 1.22), .05)
    # three-toed tracks in the dirt
    for k in range(3):
        x0, y0 = -.12 + (k % 2) * .2, -.55 + k * .18
        for t in (-1, 0, 1):
            box(x0 + t * .035, y0 - .04 + abs(t) * .02, .135, .022, .08, .008, '5e4a30')
    finish()


@model
def trade_encampment():  # income: Talenta caravan market
    start('trade_encampment')
    tal_ground(1.04, .87, .12, 13, n_tufts=9, dirt=[(-.2, -.3, .6), (.3, .1, .4)])
    round_tent(-.5, .32, .36, .85, cloth, hide, .12)
    tent(.42, .42, .3, .26, .62, hide, z=.12)
    # covered wagon: plank bed, canvas hoops, goods inside
    box(.2, -.32, .26, .72, .38, .14, wood, painter=WOOD, sl=(None, .072), bevel=.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            wheel_x(.2 + sx * .25, -.32 + sy * .21, .17, .16, darkwood, wood, ivory, None, 10, .06, 'y')
    for k in range(4):
        x = -.1 + k * .2
        pts = [(x, -.32 + .19 * m.cos(a), .4 + .3 * m.sin(a)) for a in [i * m.pi / 6 for i in range(7)]]
        for i in range(6):
            limb(pts[i], pts[i + 1], .016, .016, darkwood, None, 4)
    can = lambda p, n: shade('efe0bc', 1 - .08 * (int((p.x + 1) * 10) % 2))
    vs = []
    fs = []
    for k in range(7):
        a = k * m.pi / 6
        vs += [(-.16, -.32 + .2 * m.cos(a), .4 + .31 * m.sin(a)), (.56, -.32 + .2 * m.cos(a), .4 + .31 * m.sin(a))]
    for k in range(6):
        fs.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
    M.slice(mesh(vs, fs, 'efe0bc', None, can), None, .1)
    limb((-.16, -.32, .32), (-.56, -.32, .24), .025, .025, darkwood, None, 4)  # tongue
    for k, c in enumerate((teal, clay, molten)):
        box(.66, -.42 + k * .1, .4, .08, .08, .08, c, bevel=.01)
    # market awning with striped cloth and hanging goods
    for x, y in ((-.82, -.3), (-.82, -.72), (-.32, -.3), (-.32, -.72)):
        limb((x, y, .1), (x, y, .62), .025, .025, wood, None, 4)
    for k in range(4):
        x0 = -.86 + k * .14
        mesh([(x0, -.26, .66), (x0 + .14, -.26, .66), (x0 + .14, -.76, .56), (x0, -.76, .56)], [(0, 1, 2, 3)], feather_red if k % 2 else cloth)
        mesh([(x0, -.76, .56), (x0 + .14, -.76, .56), (x0 + .07, -.78, .5)], [(0, 1, 2)], feather_red if k % 2 else cloth)
    for k in range(3):
        x = -.75 + k * .17
        limb((x, -.7, .56), (x, -.7, .46), .004, .004, 'cdb48a', None, 3)
        M.skin({'g': [(x, -.7, .46, .02), (x, -.7, .41, .035), (x, -.7, .36, .02)]}, (clay, jade, sanddark)[k], None, 1, None)
    box(-.57, -.5, .12, .42, .24, .22, darkwood, painter=DWOOD, bevel=.01)
    for k, c in enumerate((teal, molten, clay)):
        frustum(-.7 + k * .13, -.5, .34, .05, .05, .07, .045, .045, c, 8)
        frustum(-.7 + k * .13, -.5, .41, .045, .045, .02, .025, .025, c, 8)
    box(-.48, -.62, .34, .2, .1, .02, feather_red)  # rug on the counter
    # crates, sacks, coin pile
    for x, y, s in ((.72, -.05, .2), (.82, -.28, .16), (.72, -.24, .14)):
        box(x, y, .12, s, s, s, wood, painter=WOOD, bevel=.008)
        box(x, y - s / 2 - .005, .12 + s * .45, s * .9, .01, .02, darkwood)
    box(.74, -.1, .32, .14, .14, .14, wood, painter=WOOD, bevel=.008)
    for x, y in ((.6, .05), (.48, .1), (.54, -.02)):
        M.skin({'s': [(x, y, .14, .07), (x, y, .22, .085), (x, y, .3, .03)]}, cloth, lambda p, n: cloth if p.z < .3 else 'a07848', 1, None)
    frustum(.1, -.7, .12, .1, .1, .05, .02, .02, molten, 8)
    # campfire with spit roast
    for i in range(6):
        a = i * m.tau / 6
        M.rock(.02 + .12 * m.cos(a), .15 + .12 * m.sin(a), .13, .04, '8a8478', i + 70)
    for i in range(3):
        a = i * m.tau / 3
        limb((.02 + .08 * m.cos(a), .15 + .08 * m.sin(a), .13), (.02 - .02 * m.cos(a), .15 - .02 * m.sin(a), .2), .02, .02, darkwood, None, 4)
    fire(.02, .15, .14, 1.1)
    for sx in (-1, 1):
        limb((.02 + sx * .16, .15, .12), (.02 + sx * .16, .15, .36), .015, .015, darkwood, None, 4)
    limb((-.18, .15, .34), (.22, .15, .34), .012, .012, edge, None, 4)
    M.skin({'r': [(-.06, .15, .34, .03), (.02, .15, .34, .055), (.1, .15, .34, .03)]}, '8a4a28', None, 1, None)
    finish()


@model
def worm_shrine():  # Keystone: Sandworm Emergence
    start('worm_shrine')

    def sandp(p, n):
        t = L.noise2(p.x * 3, p.y * 3, 7)
        r = m.hypot(p.x, p.y)
        c = mix(sand, sanddark, t * .7)
        return mix('5e4430', c, min(1, max(0, (r - .45) / .25))) if p.z > .15 else c
    M.mound(0, 0, 1.04, 1.04, .22, sand, sandp, 6, 26, 21, .1, 0, .7)
    frustum(0, 0, .2, .62, .62, .04, .5, .5, sanddark, 14, painter=masonry(sanddark, .14, .1))
    frustum(0, 0, .2, .5, .5, .02, .5, .5, '2a1c14', 14)
    for i in range(10):  # cracked earth plates heaved up around the pit
        a = i * m.tau / 10 + .2
        M.rock(.58 * m.cos(a), .58 * m.sin(a), .22, .08 + .03 * (i % 2), mix(sanddark, sand, (i % 3) / 2), i + 90, .45)
    # ring of standing stones with jade glyphs
    for i in range(7):
        a = i * m.tau / 7 + .2
        x, y = .86 * m.cos(a), .86 * m.sin(a)
        if y < -.6 and abs(x) < .4:
            continue
        ob = frustum(x, y, .1, .1, .08, .5, .07, .055, sanddark, 6, angle=a, painter=masonry(sanddark, .1, .08, .1), sl=(.08,), bevel=.01)
        box(x * 1.0, y * 1.0, .36, .065, .065, .1, jade, bevel=.008)
        gem(x, y, .6, .035, .08, jade)
    # the worm bursting from the pit: one smooth skin-chain body, banded, sculpted mouth
    pts = []
    for k in range(9):
        t = k / 8
        pts.append((.2 * m.sin(t * 2.2), .25 - .62 * t, .1 + 1.6 * m.sin(t * m.pi * .66)))
    chain_pts = [p + (.36 - .012 * k, .34 - .012 * k) for k, p in enumerate(pts)]
    segc = ('b98a5a', 'a07448')

    def wormp(p, n):
        best, bt = 1e9, 0
        for k in range(len(pts) - 1):
            a, b = L.Vector(pts[k]), L.Vector(pts[k + 1])
            ab = b - a
            t = max(0, min(1, (p - a).dot(ab) / ab.length_squared))
            d = (a + ab * t - p).length
            if d < best:
                best, bt = d, k + t
        u = bt * 2.2
        if u % 1 < .16:
            return '6f4d32'
        c = segc[int(u) % 2]
        return mix(c, 'e0c098', .55) if n.y > .35 else c
    worm, _ = M.tube(pts, [(.36 - .012 * k, .34 - .012 * k) for k in range(len(pts))], segc[0], None, 16, 5, wormp)
    hx, hy, hz = pts[-1]
    # mouth: flared lip, dark gullet, three rings of teeth
    limb((hx, hy, hz), (hx, hy - .2, hz - .16), .3, .46, 'c9946a', None, 16)
    limb((hx, hy - .16, hz - .13), (hx, hy - .22, hz - .175), .4, .4, 'a85f45', None, 16)
    limb((hx, hy - .1, hz - .08), (hx, hy - .17, hz - .13), .26, .26, '2a1a16', None, 16)
    for ring_i, (rr, n_t, ln) in enumerate(((.38, 14, 1.0), (.28, 11, .8), (.18, 8, .6))):
        for i in range(n_t):
            a = i * m.tau / n_t + ring_i * .2
            bx, bz = rr * m.cos(a), rr * m.sin(a)
            base = (hx + bx, hy - .2 + ring_i * .05, hz - .16 + bz * .8 + ring_i * .04)
            spike(base, (hx + bx * .3, hy - .2 - .16 * ln + ring_i * .05, hz - .28 + bz * .25), .04 - ring_i * .008, 'f2ead2', None, 4)
    # sand spilling off the body
    for k in range(5):
        a = k * 1.3
        M.rock(.33 * m.cos(a), .2 + .33 * m.sin(a), .22, .07, sand, k + 120, .5)
    # offerings and totems at the front
    for sx in (-1, 1):
        limb((sx * .55, -.65, .14), (sx * .55, -.65, .95), .05, .045, wood, None, 6)
        for k, c in enumerate((feather_red, teal)):
            limb((sx * .55, -.65, .45 + k * .2), (sx * .55, -.65, .5 + k * .2), .058, .055, c, None, 6)
        tusk((sx * .55, -.65, .95), (sx * .7, -.7, 1.05), (sx * .78, -.62, 1.22), .035)
        tusk((sx * .55, -.65, .95), (sx * .4, -.7, 1.05), (sx * .33, -.62, 1.22), .035)
        gem(sx * .55, -.65, 1.0, .07, .18, jade)
        feather(sx * .55, -.66, .82, sx * .12, -.05, -.25, teal, .04)
    for k, (x, c) in enumerate(((-.15, clay), (.15, clay))):
        frustum(x, -.82, .1, .05, .05, .08, .07, .07, c, 8)
        gem(x, -.82, .18, .03, .07, molten if k else jade)
    finish()
