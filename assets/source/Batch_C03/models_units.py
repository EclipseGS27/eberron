# Units (exec'd by build.py)


@model
def obsidian_artillery():  # Karrnath T3 siege: obsidian mortar on a bone-spoked carriage, skeletal loader
    start('obsidian_artillery')
    bones({'root': ((0, 0, .45), (0, 0, .7), None),
           'barrel': ((0, -.05, .78), (0, -.6, 1.05), 'root'),
           'wheel.L': ((.56, .05, .38), (.7, .05, .38), 'root'), 'wheel.R': ((-.56, .05, .38), (-.7, .05, .38), 'root'),
           'crew': ((-.62, .6, .05), (-.62, .6, .9), 'root'), 'crewarm': ((-.62, .5, .8), (-.4, .2, .8), 'crew')})
    r = 'root'
    box(0, .1, .3, .7, .95, .18, steel, r, bevel=.015, painter=planks(steel, .1, 'u', .12), sl=(None, None, .1))
    box(0, .1, .48, .56, .7, .08, dark, r, bevel=.01)
    for sx in (-1, 1):
        for k in range(4):
            jewel(sx * .355, -.25 + k * .22, .4, .018, brass, r)
    limb((0, .55, .35), (0, 1.05, .06), .07, .05, roof, r, 8)
    box(0, 1.05, .02, .22, .16, .08, edge, r, bevel=.01)
    spike((0, 1.12, .02), (0, 1.12, -.08), .04, edge, r, 4)
    for sx in (-1, 1):
        box(sx * .25, -.1, .56, .08, .4, .26, edge, r, bevel=.012)
        limb((sx * .42, .05, .38), (sx * .55, .05, .38), .04, .04, dark, r, 6)
    skull(0, -.5, .36, 1.0, bone, -1, r)
    for sx in (-1, 1):
        spike((sx * .2, -.4, .3), (sx * .26, -.62, .26), .03, bone, r, 5)  # tusk ram
    M.flag(.3, .5, 1.1, .2, .32, red, karr_emblem, dark, .02, 6, r)
    limb((.3, .52, .5), (.3, .52, 1.14), .015, .015, dark, r, 4)
    # barrel: squat obsidian mortar, rune bands, flared muzzle, glowing breech
    bb = 'barrel'
    limb((0, .15, .72), (0, -.5, 1.24), .22, .17, obsidian, bb, 14)
    for t in (.15, .5, .82):
        a = (0, .15 - .65 * t, .72 + .52 * t)
        limb(a, (0, a[1] - .04, a[2] + .032), .228 - .045 * t, .228 - .045 * t, cyan if t == .5 else edge, bb, 14)
    limb((0, -.49, 1.23), (0, -.59, 1.31), .2, .24, edge, bb, 14)
    limb((0, -.58, 1.305), (0, -.6, 1.322), .16, .16, '0c0b10', bb, 14)
    jewel(0, .26, .84, .12, cyan, bb)
    for sx in (-1, 1):
        curve([(sx * .18, -.05, .95), (sx * .3, .05, 1.08), (sx * .34, .16, 1.24)], .035, .004, bone, bb, 5)
    for k in range(4):  # rune glyphs along the barrel
        t = .25 + k * .15
        box(0, .15 - .65 * t - .02, .72 + .52 * t + .19 - .045 * t, .05, .03, .015, cyan, bb)
    for sx, nm in ((1, 'wheel.L'), (-1, 'wheel.R')):
        wheel_x(sx * .56, .05, .38, .34, roof, bone, edge, nm, 12, .07)
        for i in range(12):
            a = i * m.tau / 12
            jewel(sx * .6, .05 + .34 * m.cos(a), .38 + .34 * m.sin(a), .018, edge, nm)
    # skeletal loader with a rammer: skin-chain bones, rib cage, tattered tabard
    c = 'crew'
    for sx in (-1, 1):
        limb((-.62 + sx * .06, .62, .05), (-.62 + sx * .05, .6, .24), .03, .022, bone, c, 6)
        limb((-.62 + sx * .05, .6, .24), (-.62 + sx * .04, .6, .42), .026, .022, bone, c, 6)
        box(-.62 + sx * .06, .58, .02, .07, .12, .04, dark, c)
    limb((-.62, .62, .42), (-.62, .62, .74), .025, .02, bone, c, 6)
    for k in range(4):
        z = .5 + k * .06
        curve([(-.7, .6, z), (-.69, .55, z + .01), (-.62, .53, z + .015), (-.55, .55, z + .01), (-.54, .6, z)], .012, .012, bone, c, 4)
    frustum(-.62, .6, .4, .13, .09, .16, .14, .1, dark, 8, c)
    M.flag(-.62, .52, .56, .16, .2, red, None, dark, .015, 4, c)
    skull(-.62, .6, .8, 1.0, bone, -1, c)
    frustum(-.62, .6, .92, .12, .12, .06, .09, .09, steel, 8, c)
    spike((-.62, .6, .98), (-.62, .63, 1.06), .02, red, c, 4)
    box(-.6, .535, .86, .13, .015, .02, cyan, c)
    limb((-.62, .55, .74), (-.5, .4, .76), .025, .02, bone, 'crewarm', 5)
    limb((-.5, .4, .76), (-.42, .25, .78), .022, .018, bone, 'crewarm', 5)
    limb((-.42, .25, .78), (-.42, -.25, .9), .025, .025, darkwood, 'crewarm', 5)
    limb((-.42, -.25, .9), (-.42, -.32, .92), .055, .055, edge, 'crewarm', 8)
    limb((-.7, .58, .74), (-.66, .44, .6), .022, .018, bone, c, 5)


    def artillery(n, t, mode):
        p = m.sin(m.tau * t); h = m.sin(m.pi * t)
        if mode == 'run':
            if n.startswith('wheel'):
                return (m.tau * t, 0, 0)
            if n == 'crew':
                return (.12 * p, 0, 0)
            return (.025 * p if n == 'root' else 0, 0, 0)
        if mode == 'attack':
            k = max(0.0, 1 - t * 2.2)
            return {'barrel': (-.28 * k - .05 * h, 0, 0), 'root': (.06 * k, 0, 0), 'crewarm': (-.5 * h, .3 * h, 0),
                    'crew': (.1 * h, 0, 0)}.get(n, (0, 0, 0))
        return {'barrel': (.03 * p, 0, 0), 'crew': (.04 * p, .06 * p, 0)}.get(n, (0, 0, 0))
    finish([(nm, d, lambda b, t, nm=nm: artillery(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 30)]])


@model
def tribal_mender():  # Talenta T2 support: halfling shaman, raptor-skull mask, spirit staff
    start('tribal_mender')
    B = M.bone
    B('root', (0, 0, .5), (0, 0, .64)); B('chest', (0, 0, .64), (0, 0, .88), 'root'); B('head', (0, 0, .9), (0, 0, 1.2), 'chest')
    for s, sd in ((1, 'L'), (-1, 'R')):
        B('arm.' + sd, (s * .17, 0, .84), (s * .28, 0, .68), 'chest', s)
        B('fore.' + sd, (s * .28, 0, .68), (s * .31, -.05, .52), 'arm.' + sd, s)
        B('leg.' + sd, (s * .08, 0, .5), (s * .11, 0, .28), 'root', s)
        B('shin.' + sd, (s * .11, 0, .28), (s * .12, 0, .07), 'leg.' + sd, s)

    def bodyp(p, n):
        ax = abs(p.x)
        if ax > .2:  # arms
            return jade if .55 < p.z < .62 else skin
        if p.z < .42:
            return skin
        if p.z < .62:
            return hide if int((p.x + 1) * 18) % 4 else shade(hide, .75)
        if p.z > .86:
            return skin
        return cloth if abs(p.x) > .05 or p.y > 0 else shade(cloth, .85)
    chains = {'spine': [(0, 0, .46, .14, .11), (0, 0, .58, .16, .12), (0, 0, .72, .15, .11), (0, 0, .84, .12, .09), (0, 0, .92, .05)]}
    for s, sd in ((1, 'L'), (-1, 'R')):
        chains['arm' + sd] = [(0, 0, .84, .12, .09), (s * .17, 0, .84, .055), (s * .28, 0, .68, .045), (s * .31, -.05, .52, .038)]
        chains['leg' + sd] = [(0, 0, .46, .14, .11), (s * .08, 0, .45, .07), (s * .11, 0, .28, .05), (s * .12, 0, .09, .04)]
    body = M.skin(chains, skin, bodyp, 1, ['root', 'chest', 'head', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'shin.L', 'shin.R'],
                  root=(0, 0, .58))
    # kilt flaps and belt
    frustum(0, 0, .44, .18, .13, .16, .19, .14, hide, 10, 'root', painter=planks(hide, .05, 'u', .2), sl=(None, .05, .05))
    frustum(0, 0, .58, .17, .125, .04, .17, .125, darkwood, 10, 'root')
    for k in range(6):
        a = -m.pi / 2 + (k - 2.5) * .35
        feather(.19 * m.cos(a), .14 * m.sin(a), .46, .02 * m.cos(a), .02 * m.sin(a), -.16, cloth if k % 2 else teal, .04, 'root')
    # feather mantle
    frustum(0, 0, .84, .2, .15, .06, .16, .12, teal, 10, 'chest')
    for k in range(9):
        a = m.pi / 2 + (k - 4) * .32
        feather(.17 * m.cos(a), .13 * m.sin(a), .9, .05 * m.cos(a), .12 * m.sin(a) + .05, -.4, (teal, feather_red, cloth)[k % 3], .06, 'chest')
    for k in range(7):  # bead necklace
        a = -m.pi / 2 + (k - 3) * .3
        jewel(.15 * m.cos(a), .12 * m.sin(a) - .02, .8 - .02 * abs(k - 3) / 3, .022, jade if k == 3 else ivory, 'chest')
    box(.12, -.1, .54, .1, .06, .1, darkwood, 'root', bevel=.01); box(-.12, -.06, .52, .08, .06, .09, hide, 'root', bevel=.01)
    # head: round halfling face, hair, raptor-skull mask, feather crest
    hb = 'head'
    M.skin({'h': [(0, 0, .94, .1), (0, -.005, 1.03, .135, .125), (0, 0, 1.12, .1)]}, skin,
           lambda p, n: '4a3028' if (n.y > -.2 and p.z > 1.0) or p.z > 1.11 else skin, 1, hb)
    for sx in (-1, 1):
        spike((sx * .12, 0, 1.04), (sx * .17, .02, 1.09), .025, skin, hb, 4)  # pointed ears
    M.skin({'m': [(0, -.06, 1.07, .12, .08), (0, -.16, 1.03, .07, .06), (0, -.27, .99, .04, .035)]}, ivory,
           lambda p, n: '1f6f58' if abs(abs(p.x) - .06) < .03 and p.y < -.1 and 1.04 < p.z < 1.1 else ivory, 1, hb)
    for sx in (-1, 1):
        box(sx * .06, -.15, 1.07, .045, .02, .035, '7be3a8', hb)
        tusk((sx * .08, -.06, 1.13), (sx * .14, 0, 1.22), (sx * .12, .08, 1.3), .025, ivory, hb)
    for k in range(4):
        spike((-.04 + k * .025, -.24, .98), (-.04 + k * .025, -.245, .94), .01, 'f2ead2', hb, 3)
    for k in range(5):
        a = (k - 2) * .32
        feather(.03 * m.sin(a), .1, 1.14, .25 * m.sin(a), .1, .32 * m.cos(a), (feather_red, teal, cloth)[k % 3], .05, hb)
    for s, sd in ((1, 'L'), (-1, 'R')):
        f = 'fore.' + sd; l = 'shin.' + sd
        box(s * .24, 0, .8, .13, .12, .08, hide, 'arm.' + sd, bevel=.015)  # shoulder pads
        box(s * .12, -.05, 0, .13, .22, .08, skin, l, bevel=.02)  # big halfling feet
        box(s * .12, .02, .06, .13, .12, .07, '4a3028', l, bevel=.02)
        if s > 0:
            limb((.33, -.1, .05), (.33, -.1, 1.25), .022, .02, darkwood, f, 6)
            for k in range(4):
                limb((.33, -.1, .5 + k * .02), (.33, -.1, .51 + k * .02), .026, .026, 'c8b48a', f, 6)
            for k in range(3):
                ang = k * m.tau / 3
                tusk((.33 + .03 * m.cos(ang), -.1 + .03 * m.sin(ang), 1.2), (.33 + .1 * m.cos(ang), -.1 + .1 * m.sin(ang), 1.3),
                     (.33 + .03 * m.cos(ang), -.1 + .03 * m.sin(ang), 1.44), .02, ivory, f)
            jewel(.33, -.1, 1.33, .075, '7be3a8', f)
            jewel(.33, -.1, 1.33, .045, 'd8ffe8', f)
            for k in (-1, 1):
                limb((.33, -.1, 1.18), (.33 + k * .06, -.12, 1.06), .006, .006, cloth, f, 3)
                feather(.33 + k * .06, -.12, 1.06, 0, 0, -.14, teal if k > 0 else feather_red, .03, f)
        else:
            frustum(-.32, -.08, .44, .05, .05, .08, .075, .075, clay, 8, f, painter=bands([clay, ivory], 'z', .03, .44))
            gem(-.32, -.08, .5, .045, .1, '9cf08c', f)

    def mender(n, t, mode):
        a = m.tau * t; s = 1 if n.endswith('L') else -1; part = n.split('.')[0]; p = m.sin(a); h = (1 - m.cos(a)) / 2
        if mode == 'run':
            r = {'leg': .7 * s * p, 'shin': -.85 * max(0, m.cos(a) * s), 'arm': -.45 * s * p, 'fore': .3 * 0, 'chest': .12}.get(part, 0)
            return ((-r if part in ('leg', 'arm') else r), 0, 0) if part != 'root' else ((0, 0, 0), (0, .03 * abs(p), 0))
        if mode == 'attack':
            return ({'arm': (-1.25 if s > 0 else -.9) * h, 'fore': (-.6 if s > 0 else -.5) * h, 'chest': .1 * h, 'head': .12 * h}.get(part, 0), 0, 0)
        return (.05 * p if part in ('chest', 'head') else 0, .04 * p if part == 'head' else 0, 0)
    finish([(nm, d, lambda b, t, nm=nm: mender(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 30)]])
