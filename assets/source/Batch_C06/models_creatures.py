# Droaam creatures and engines: Screech Harpy (T1), Colosseum Engine (T3), Chimera (T3).


def sided(n):
    return 1 if n.endswith('.L') else -1 if n.endswith('.R') else 0


def rig(spec):
    for n, (a, b, p) in spec.items():
        M.bone(n, a, b, p, sided(n))


@model
def screech_harpy():  # Droaam T1 skirmisher: a hovering harpy whose screech reveals its target
    astart('screech_harpy')
    skinc, skind, plumage, plumage2, scale, talon, hair = 'a7a2a8', '7e7884', plum, plumlight, 'b89a52', '2a2226', '2c1a2a'
    spec = {'root': ((0, 0, .92), (0, 0, 1.1), None), 'chest': ((0, 0, 1.1), (0, 0, 1.36), 'root'), 'head': ((0, 0, 1.36), (0, -.02, 1.62), 'chest'),
            'tail': ((0, .1, .92), (0, .5, .78), 'root')}
    for s, sd in ((1, 'L'), (-1, 'R')):
        spec['wing.' + sd] = ((s * .17, 0, 1.3), (s * .72, .04, 1.4), 'chest')
        spec['wingtip.' + sd] = ((s * .72, .04, 1.4), (s * 1.3, .18, 1.32), 'wing.' + sd)
        spec['leg.' + sd] = ((s * .1, 0, .9), (s * .14, -.08, .6), 'root')
        spec['shin.' + sd] = ((s * .14, -.08, .6), (s * .14, .04, .3), 'leg.' + sd)
    rig(spec)

    def bodyp(p, n):
        if p.z < 1.0:
            return plumage if (int(p.z * 30) + int((p.x + 1) * 12)) % 3 else plumage2  # feathered hips
        return skinc if n.z > -.6 else skind
    M.skin({'spine': [(0, 0, .86, .17, .14), (0, 0, 1.0, .16, .13), (0, -.02, 1.16, .21, .15), (0, 0, 1.29, .2, .14), (0, 0, 1.38, .07)]},
           skinc, bodyp, 1, ['root', 'chest'])
    # plum feather mantle over the shoulders and a feather skirt
    for k in range(9):
        aa = -m.pi / 2 + (k - 4) * .38
        feather(.2 * m.cos(aa), .14 * m.sin(aa), 1.35, .07 * m.cos(aa), .06 * m.sin(aa) + .02, -.2, (plumage, plumage2)[k % 2], .05, 'chest', tip=copper)
    for k in range(11):
        aa = k * m.tau / 11
        feather(.17 * m.cos(aa), .14 * m.sin(aa), .95, .1 * m.cos(aa), .09 * m.sin(aa), -.24, (plumage, plumage2, mossdark)[k % 3], .05, 'root')
    ring(0, 0, 1.0, .17, .02, .035, copper, 14, 'root')
    hb = 'head'
    M.skin({'h': [(0, -.01, 1.4, .06), (0, -.03, 1.49, .1, .095), (0, -.03, 1.57, .08)]}, skinc, None, 1, hb)
    for sx in (-1, 1):
        box(sx * .04, -.12, 1.51, .035, .012, .018, eye, hb)
        box(sx * .04, -.126, 1.51, .012, .01, .016, '1a1014', hb)
        box(sx * .045, -.12, 1.535, .05, .015, .012, skind, hb)  # angry brow
    box(0, -.12, 1.455, .045, .012, .035, '3a0e1a', hb)  # open screaming mouth
    spike((0, -.11, 1.49), (0, -.15, 1.47), .018, skind, hb, 4)
    for k in range(9):  # wild hair streaming back
        aa = (k - 4) * .32
        curve([(.06 * m.sin(aa), -.02, 1.58), (.11 * m.sin(aa), .1, 1.6), (.15 * m.sin(aa), .22, 1.5 + .02 * (k % 3)), (.16 * m.sin(aa), .3, 1.36)],
              .03, .006, hair, hb, 4)
    for sx in (-1, 1):
        feather(sx * .08, 0, 1.56, sx * .1, .08, .1, plumage2, .025, hb)
    for s, sd in ((1, 'L'), (-1, 'R')):
        w, tip, lg, sh = 'wing.' + sd, 'wingtip.' + sd, 'leg.' + sd, 'shin.' + sd
        # arm-wings: skin arm with a clawed hand at the wrist, then three layers of feathers
        M.skin({'w': [(s * .14, 0, 1.3, .09), (s * .45, .02, 1.36, .05), (s * .72, .04, 1.4, .035), (s * 1.28, .17, 1.32, .02)]}, skinc,
               lambda p, n: plumage if abs(p.x) > .5 else skinc, 1, ['chest', w, tip])
        for k in range(3):
            curve([(s * .72, .03, 1.4), (s * (.76 + .02 * k), -.04, 1.38 - .03 * k), (s * (.78 + .02 * k), -.08, 1.33 - .04 * k)], .012, .003, talon, w, 4)
        for j in range(11):  # flight feathers sweep back along the span, coverts on top
            x = .22 + j * .1; y = .02 + .015 * j; z = 1.34 + .05 * m.sin(j * .3)
            bn = w if x < .72 else tip
            ln = .38 + .2 * m.sin(j * .28) + (.12 if x > .72 else 0)
            feather(s * x, y, z, s * ln * .28, ln, -.12, plumage if x < .72 else plumage2, .085, bn, tip=mossdark if x > .9 else copper)
            feather(s * x, y - .02, z + .025, s * .08, ln * .55, -.05, plumage2, .07, bn, tip=plumage)
        # bird legs: feathered thigh, scaly shin, hooked talons
        M.skin({'l': [(s * .1, 0, .95, .09), (s * .14, -.08, .6, .06), (s * .14, .04, .3, .035)]}, scale,
               lambda p, n: plumage if p.z > .66 else scale, 1, ['root', lg, sh])
        for j in (-1, 0, 1):
            curve([(s * .14, .04, .3), (s * (.14 + .04 * j), -.06, .25), (s * (.14 + .05 * j), -.12, .17), (s * (.14 + .05 * j), -.1, .12)], .022, .004, talon, sh, 4)
        curve([(s * .14, .05, .3), (s * .14, .12, .24), (s * .14, .12, .17)], .02, .004, talon, sh, 4)
    grow(['head'], (0, -.01, 1.38), 1.6)  # a big screaming head reads at game zoom
    # trim the span to 85% outside the shoulders so the body, not the wings, carries the silhouette
    reshape(['chest', 'wing.L', 'wing.R', 'wingtip.L', 'wingtip.R'],
            lambda v: Vector((m.copysign(.2 + (abs(v.x) - .2) * .85, v.x), v.y, v.z)) if abs(v.x) > .2 else v)
    for k in range(5):  # tail fan
        feather((k - 2) * .04, .3, .86, (k - 2) * .06, .3, -.12, (plumage, plumage2)[k % 2], .05, 'tail', tip=copper)

    def harpy(n, t, mode):
        p = m.sin(m.tau * t); q = (1 - m.cos(m.tau * t)) / 2; s = sided(n); k = n.split('.')[0]
        rate = {'idle': 1, 'run': 1, 'attack': 1}[mode]
        flap = {'wing': .5, 'wingtip': .3}.get(k, 0) * p * rate
        bob = .05 * m.sin(m.tau * t + .6)
        if mode == 'attack':  # lunge, legs rake forward, head thrust out to screech
            if k == 'root':
                return ((-.35 * q, 0, 0), (0, 0, .04 * q))
            return ({'leg': -.9 * q, 'shin': .5 * q, 'head': .3 * q, 'chest': .2 * q}.get(k, 0), 0, -s * .5 * q if k == 'wing' else 0)
        if k == 'root':
            return ((-.25 if mode == 'run' else 0, 0, 0), (0, 0, bob))
        if k in ('wing', 'wingtip'):
            return (0, 0, -s * flap)
        if mode == 'run':
            return ({'leg': -.4, 'shin': .6, 'head': .15}.get(k, 0), 0, 0)
        return ({'leg': .1 * p, 'shin': -.15 * p, 'head': -.05 * p}.get(k, 0), 0, 0)
    finish([(nm, d, lambda b, t, nm=nm: harpy(b, t, nm)) for nm, d in [('idle', 30), ('run', 16), ('attack', 24)]])


@model
def colosseum_engine():  # Droaam T3 artillery: an arena-built rolling catapult that hurls stones
    astart('colosseum_engine')
    spec = {'root': ((0, 0, .45), (0, 0, .7), None), 'arm': ((0, .12, .98), (0, -.75, 1.8), 'root')}
    for s, sd in ((1, 'L'), (-1, 'R')):
        for tag, y in (('wheelf', -.45), ('wheelb', .5)):
            spec[tag + '.' + sd] = ((s * .5, y, .32), (s * .7, y, .32), 'root')
    rig(spec)
    # chassis: plank deck on beams, copper-plated prow with an arena gate motif, plum banners
    box(0, .02, .3, .86, 1.36, .12, darkwood, 'root', bevel=.02, painter=planks(darkwood, .08, 'u', .2))
    box(0, .02, .42, .9, 1.3, .1, '6a4a30', 'root', bevel=.02, painter=planks('6a4a30', .09, 'v', .25))
    for sy in (-.55, .58):
        limb((-.54, sy, .32), (.54, sy, .32), .05, .05, '3a2e24', 'root', 8)  # axles
    box(0, -.72, .3, .8, .1, .46, copper, 'root', bevel=.02, painter=lambda p, n: verdigris if h3(p.x, p.y, p.z, 5) > .85 else copper)
    for k in range(4):  # arena-gate bars on the prow
        box(-.27 + k * .18, -.78, .34, .05, .03, .34, dstonedark, 'root', bevel=.008)
    box(0, -.78, .66, .82, .05, .08, dstone, 'root', bevel=.01)
    for s in (-1, 1):
        spike((s * .35, -.8, .34), (s * .4, -1.0, .38), .05, copper, 'root', 5)  # ram spikes
        # A-frame uprights holding the axle of the arm
        limb((s * .34, -.2, .5), (s * .3, .12, 1.0), .05, .045, darkwood, 'root', 8)
        limb((s * .34, .44, .5), (s * .3, .12, 1.0), .05, .045, darkwood, 'root', 8)
        jewel(s * .3, .12, 1.0, .06, copper, 'root')
        M.flag(s * .44, .62, .5, .16, .5, plum, dro_emblem, darkwood, .02, 5, 'root', side=s)
        # gladiator shields hung along the sides
        for k in range(3):
            y = -.35 + k * .35
            limb((s * .46, y, .62), (s * .5, y, .62), .13, .13, (plum, copper, moss)[k], 'root', 12,
                 lambda p, n, k=k: dstonedark if abs(abs(p.x) - .5) < .02 and m.hypot(p.y - (-.35 + k * .35), p.z - .62) < .04 else (plum, copper, moss)[k])
    limb((-.32, .12, 1.0), (.32, .12, 1.0), .045, .045, '3a2e24', 'root', 8)
    # stone ammunition stacked on the deck
    for k, (x, y) in enumerate(((-.2, .4), (.0, .45), (.2, .4), (-.1, .28), (.1, .28))):
        M.rock(x, y, .55, .11, dstone, seed=k + 3, bone='root')
    # throwing arm with a sling cup and a counterweight cage of rubble
    limb((0, .45, .74), (0, -.75, 1.8), .05, .035, '6a4a30', 'arm', 8, planks('6a4a30', .05, 'z', .2))
    ring(0, -.2, 1.3, .06, .015, .04, copper, 10, 'arm', angle=m.atan2(1.05, 1.2))
    limb((0, -.75, 1.8), (0, -.85, 1.84), .14, .1, leather, 'arm', 10)  # cup
    M.rock(0, -.8, 1.9, .1, dstonedark, seed=1, bone='arm')
    box(0, .5, .58, .3, .3, .3, '3a2e24', 'arm', bevel=.02)  # counterweight cage
    for k in range(4):
        M.rock(-.08 + .16 * (k % 2), .44 + .12 * (k // 2), .7, .09, dstone, seed=k + 9, bone='arm')
    for s, sd in ((1, 'L'), (-1, 'R')):
        for tag, y in (('wheelf', -.45), ('wheelb', .5)):
            wheel_x(s * .52, y, .32, .3, copper, darkwood, copperlight, tag + '.' + sd)
    # goblin crew perched on the back of the deck
    gb = 'root'
    M.skin({'g': [(-.18, .55, .52, .09), (-.18, .55, .64, .08), (-.18, .52, .74, .09)]}, rag, None, 1, gb)
    M.skin({'gh': [(-.18, .5, .82, .09, .08)]}, gob, None, 1, gb)
    for sx in (-1, 1):
        M.skin({'e': [(-.18 + sx * .08, .5, .84, .03, .02), (-.18 + sx * .2, .54, .86, .008)]}, gob, None, 1, gb)
        box(-.18 + sx * .03, .42, .84, .025, .01, .015, eye, gb)
    limb((-.1, .5, .7), (.0, .3, .78), .025, .02, gob, gb, 6)  # hand on the release lever
    limb((.0, .3, .5), (.0, .3, .8), .02, .02, copper, gb, 6)

    def engine(n, t, mode):
        p = m.sin(m.tau * t); k = n.split('.')[0]
        if k.startswith('wheel'):
            return (0, -m.tau * t if mode == 'run' else 0, 0)
        if k == 'arm':
            if mode == 'attack':  # cocked back, released forward over the prow, then settles
                r = .55 if t < .35 else .55 - 1.6 * min(1, (t - .35) / .15) if t < .5 else -1.05 + 1.6 * (t - .5) / .5
                return (r, 0, 0)
            return (.03 * p, 0, 0)
        if k == 'root':
            return ((.02 * p if mode == 'run' else 0, 0, 0), (0, 0, .015 * abs(p) if mode == 'run' else 0))
        return (0, 0, 0)
    finish([(nm, d, lambda b, t, nm=nm: engine(b, t, nm)) for nm, d in [('idle', 60), ('run', 30), ('attack', 40)]])


@model
def chimera():  # Droaam T3 monster: lion body, goat and dragon heads, serpent tail; wind-up cleave
    astart('chimera')
    tawny, tawnyd, mane, goatc, horn, drake, drakebelly, serp = 'b98a4a', '8a6236', '6a3a22', 'cfc4a8', '4a3a30', '6a3a5a', 'c9a46b', '5d6b38'
    spec = {'root': ((0, 0, .95), (0, 0, 1.2), None), 'neck': ((0, -.45, 1.15), (0, -.8, 1.45), 'root'), 'head': ((0, -.8, 1.45), (0, -1.15, 1.4), 'neck'),
            'jaw': ((0, -.85, 1.32), (0, -1.15, 1.25), 'head'), 'goat': ((.24, -.42, 1.2), (.42, -.65, 1.62), 'root'),
            'drake': ((-.24, -.42, 1.2), (-.45, -.72, 1.58), 'root'), 'tail': ((0, .6, 1.0), (0, 1.1, 1.25), 'root'), 'tail2': ((0, 1.1, 1.25), (0, 1.3, 1.7), 'tail')}
    for s, sd in ((1, 'L'), (-1, 'R')):
        spec['wing.' + sd] = ((s * .22, -.1, 1.38), (s * .62, 0, 1.58), 'root'); spec['wingtip.' + sd] = ((s * .62, 0, 1.58), (s * 1.02, .48, 1.5), 'wing.' + sd)
        for tag, y in (('front', -.4), ('hind', .42)):
            spec[tag + '.' + sd] = ((s * .26, y, .95), (s * .3, y + .05, .5), 'root'); spec[tag + 'lower.' + sd] = ((s * .3, y + .05, .5), (s * .29, y - .04, .12), tag + '.' + sd)
    rig(spec)

    def coat(p, n):
        if n.z < -.45:
            return shade(tawny, 1.15)
        return tawny if (int(p.y * 8) % 5) else tawnyd
    M.tube([(0, .68, 1.0), (0, .35, .98), (0, 0, 1.0), (0, -.35, 1.08), (0, -.6, 1.25), (0, -.78, 1.42)],
           [(.28, .3), (.33, .35), (.35, .37), (.37, .4), .28, .2], tawny, ['root', 'neck', 'tail'], 14, 4, coat)
    # lion head with a great mane
    hb = 'head'
    M.skin({'h': [(0, -.78, 1.46, .2), (0, -.95, 1.46, .17, .16), (0, -1.1, 1.42, .11, .1), (0, -1.18, 1.39, .06)]}, tawny,
           lambda p, n: shade(tawny, 1.15) if n.z < -.3 or p.y < -1.1 else tawny, 1, hb)
    box(0, -1.2, 1.42, .08, .04, .05, '2a1a14', hb, bevel=.01)
    M.skin({'j': [(0, -.86, 1.34, .13, .08), (0, -1.02, 1.3, .1, .06), (0, -1.14, 1.29, .05)]}, shade(tawny, 1.15), None, 1, 'jaw')
    for sx in (-1, 1):
        box(sx * .09, -1.04, 1.52, .05, .05, .035, eye, hb)
        box(sx * .1, -1.065, 1.52, .015, .015, .03, '1a1010', hb)
        box(sx * .09, -1.06, 1.56, .07, .03, .02, tawnyd, hb)
        spike((sx * .05, -1.12, 1.36), (sx * .05, -1.14, 1.29), .02, ivory, hb, 4)  # fangs
        spike((sx * .04, -1.1, 1.29), (sx * .04, -1.12, 1.34), .016, ivory, 'jaw', 4)
        spike((sx * .13, -.82, 1.6), (sx * .17, -.8, 1.68), .045, tawnyd, hb, 4)  # ears
    for k in range(22):  # mane: long tufts radiating from the head and neck
        aa = k * m.tau / 22
        y0 = -.72 - .06 * (k % 2)
        curve([(.18 * m.cos(aa), y0, 1.44 + .18 * m.sin(aa)), (.32 * m.cos(aa), y0 + .12, 1.44 + .32 * m.sin(aa)), (.38 * m.cos(aa), y0 + .3, 1.4 + .34 * m.sin(aa))],
              .07, .01, (mane, shade(mane, 1.2), tawnyd)[k % 3], 'neck' if m.sin(aa) < .3 else hb, 5)
    # goat head on its own neck (left), with curling horns
    gb = 'goat'
    M.tube([(.2, -.38, 1.15), (.3, -.5, 1.35), (.4, -.62, 1.58)], [.14, .11, .09], goatc, gb, 10, 3)
    M.skin({'g': [(.4, -.62, 1.62, .1, .1), (.44, -.76, 1.6, .07, .06), (.46, -.86, 1.54, .045)]}, goatc,
           lambda p, n: shade(goatc, .8) if n.y > .4 else goatc, 1, gb)
    curve([(.45, -.8, 1.5), (.46, -.84, 1.42), (.45, -.8, 1.36)], .03, .008, '8a8070', gb, 4)  # beard
    for sx in (-1, 1):
        box(.42 + sx * .06, -.76, 1.66, .03, .03, .02, 'e0a020', gb)
        curve([(.4 + sx * .05, -.6, 1.7), (.4 + sx * .12, -.52, 1.84), (.4 + sx * .2, -.6, 1.92), (.4 + sx * .22, -.72, 1.84), (.4 + sx * .17, -.74, 1.74)], .045, .012, horn, gb, 6,
              bands([horn, shade(horn, 1.3)], 'z', .03))
    # dragon head (right): plum scales, horned brow, smouldering throat
    db = 'drake'
    M.tube([(-.2, -.38, 1.15), (-.32, -.52, 1.32), (-.44, -.68, 1.54)], [.14, .11, .09], drake, db, 10, 3,
           lambda p, n: drakebelly if n.y < -.5 or n.z < -.4 else drake)
    M.skin({'d': [(-.45, -.7, 1.58, .1, .09), (-.48, -.86, 1.56, .07, .055), (-.5, -1.0, 1.52, .04)]}, drake, None, 1, db)
    for sx in (-1, 1):
        spike((-.45 + sx * .06, -.66, 1.64), (-.45 + sx * .1, -.52, 1.78), .03, horn, db, 4)
        box(-.47 + sx * .05, -.84, 1.62, .03, .03, .02, ember, db)
    for k in range(4):
        spike((-.42, -.6 + .07 * k, 1.66 - .02 * k), (-.42, -.56 + .07 * k, 1.74 - .02 * k), .018, plumlight, db, 4)
    jewel(-.5, -1.03, 1.5, .03, ember, db)
    # leathery wings (plum membrane on copper-tipped struts)
    for s, sd in ((1, 'L'), (-1, 'R')):
        w, tip = 'wing.' + sd, 'wingtip.' + sd
        # folded back along the flanks, so they read from the side-on game camera
        limb((s * .2, -.1, 1.38), (s * .62, 0, 1.58), .05, .035, drake, w, 6)
        limb((s * .62, 0, 1.58), (s * 1.02, .48, 1.5), .035, .015, drake, tip, 6)
        for fx, fy, fz in ((1.02, .48, 1.5), (.9, .68, 1.3), (.66, .72, 1.18)):
            limb((s * .62, 0, 1.58), (s * fx, fy, fz), .02, .008, drake, tip, 4)
        spike((s * .62, 0, 1.58), (s * .64, -.1, 1.68), .025, horn, w, 4)  # wrist claw
        vs = [(s * .2, -.05, 1.38), (s * .62, 0, 1.58), (s * 1.02, .48, 1.5), (s * .9, .68, 1.3), (s * .66, .72, 1.18), (s * .32, .45, 1.28)]
        mesh(vs, [(0, 1, 5), (1, 2, 3), (1, 3, 4), (1, 4, 5)], plumdark, ['root', w, tip], lambda p, n: plum if (int(abs(p.y) * 9)) % 2 else plumdark)
        for tag, y in (('front', -.4), ('hind', .42)):
            a, l = tag + '.' + sd, tag + 'lower.' + sd
            M.skin({'leg': [(s * .24, y, 1.0, .22, .26), (s * .29, y + .04, .72, .17, .19), (s * .3, y + .05, .5, .13), (s * .29, y - .04, .16, .1)]}, tawny, coat, 1, ['root', a, l])
            M.skin({'paw': [(s * .29, y - .04, .1, .13, .12), (s * .29, y - .18, .08, .12, .08)]}, shade(tawny, 1.1), None, 1, l)
            for j in (-1, 0, 1):
                spike((s * .29 + j * .06, y - .27, .07), (s * .29 + j * .065, y - .34, .03), .025, ivory, l, 4)
    # serpent tail ending in a snake head
    M.tube([(0, .6, 1.0), (0, .9, 1.08), (.05, 1.15, 1.28), (.02, 1.28, 1.5), (-.04, 1.3, 1.68)], [.09, .075, .065, .055, .05], serp, ['root', 'tail', 'tail2'], 10, 4,
           lambda p, n: shade(serp, 1.3) if (int(p.z * 14) % 3 == 0) else serp)
    M.skin({'sn': [(-.04, 1.3, 1.7, .07, .06), (-.05, 1.2, 1.76, .06, .045), (-.05, 1.1, 1.78, .03)]}, serp, None, 1, 'tail2')
    for sx in (-1, 1):
        box(-.05 + sx * .04, 1.16, 1.8, .02, .02, .015, eye, 'tail2')
    curve([(-.05, 1.08, 1.77), (-.05, 1.02, 1.76), (-.06, .98, 1.79)], .008, .003, '9a2a3a', 'tail2', 3)  # forked tongue
    # three distinct heads: the goat and dragon rise on longer necks either side of a bigger lion head
    lift(['goat'], 1.2, 1.55, (.08, -.02, .2))
    lift(['drake'], 1.2, 1.55, (-.08, -.04, .16))
    grow(['goat', 'drake'], (0, -.4, 1.2), (1.1, 1.0, 1.0))
    grow(['head', 'jaw'], (0, -.78, 1.42), 1.15)

    def chim(n, t, mode):
        p = m.sin(m.tau * t); q = (1 - m.cos(m.tau * t)) / 2; s = sided(n); k = n.split('.')[0]
        if mode == 'cleave':  # 1s wind-up: rear onto the hind legs, wings open; then slam forward with all three heads
            up = m.sin(min(1, t / .6) * m.pi / 2) if t < .6 else max(-.4, 1 - 3.5 * (t - .6))
            if k == 'root':
                return ((-.5 * up, 0, 0), (0, .1 * up, .25 * max(0, up)))
            if k.startswith('front'):
                return (.9 * up if k == 'front' else -.8 * max(0, up), 0, 0)
            if k in ('wing', 'wingtip'):
                return (0, 0, -s * (.6 if k == 'wing' else .3) * up)
            return ({'neck': .3 * up, 'jaw': .5 * max(0, up), 'goat': .3 * up, 'drake': .3 * up, 'tail': .3 * up}.get(k, 0), 0, 0)
        if mode == 'attack':
            return ({'neck': -.4 * q, 'head': .2 * q, 'jaw': .55 * q, 'drake': -.3 * q, 'goat': -.25 * (1 - q)}.get(k, 0), 0, 0)
        if mode == 'run':
            if k.startswith(('front', 'hind')):
                return (.6 * s * p * (-1 if k.startswith('hind') else 1) + (-.4 * max(0, p * s) if k.endswith('lower') else 0), 0, 0)
            if k in ('wing', 'wingtip'):
                return (0, 0, -s * .15 * p)
            return ({'neck': .08 * p, 'tail': .1 * p, 'tail2': -.15 * p}.get(k, 0), 0, .1 * p if k.startswith('tail') else 0)
        if k in ('wing', 'wingtip'):
            return (0, 0, -s * .05 * p)
        return (.04 * p if k in ('neck', 'goat', 'drake') else 0, 0, .15 * p if k.startswith('tail') else .08 * p if k in ('goat', 'drake') else 0)
    finish([(nm, d, lambda b, t, nm=nm: chim(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 26), ('cleave', 40)]])
