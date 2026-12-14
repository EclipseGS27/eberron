# A02/A03 creatures: smooth tube bodies on ChatGPT's bones, his clip functions unchanged.


@model
def raptor_scout():
    astart('raptor_scout')
    green, light, olive, claw, orange = '486c46', '8f9a59', '4b5731', 'e4cb98', 'c07845'
    spec = {'root': ((0, 0, .85), (0, 0, 1), None), 'neck': ((0, -.19, .96), (0, -.55, 1.25), 'root'), 'head': ((0, -.55, 1.25), (0, -.86, 1.22), 'neck'),
            'jaw': ((0, -.57, 1.19), (0, -.90, 1.15), 'head'), 'tail1': ((0, .25, .90), (0, .62, .97), 'root'), 'tail2': ((0, .62, .97), (0, 1.06, 1.13), 'tail1')}
    for s, sd in ((1, 'L'), (-1, 'R')):
        spec['thigh.' + sd] = ((s * .19, .12, .91), (s * .24, -.05, .51), 'root'); spec['shin.' + sd] = ((s * .24, -.05, .51), (s * .24, .16, .22), 'thigh.' + sd)
        spec['foot.' + sd] = ((s * .24, .16, .22), (s * .24, -.07, .09), 'shin.' + sd)
    for n, (a, b, p) in spec.items():
        M.bone(n, a, b, p, 1 if n.endswith('.L') else -1 if n.endswith('.R') else 0)

    def hidep(p, n):
        if n.z < -.35:
            return light
        if n.z > .25 and int((p.y + 2) * 11) % 3 == 0:
            return '33502f'
        return green if abs(n.x) < .8 else shade(green, 1.08)
    M.tube([(0, 1.14, 1.16), (0, .82, 1.02), (0, .5, .92), (0, .2, .88), (0, -.12, .9), (0, -.35, 1.02), (0, -.5, 1.22)],
           [.01, .07, .13, .2, (.2, .22), .15, .12], green, ['root', 'neck', 'tail1', 'tail2'], 12, 4, hidep)
    hb = 'head'
    M.skin({'h': [(0, -.5, 1.28, .12, .13), (0, -.64, 1.29, .11, .1), (0, -.8, 1.25, .075, .06), (0, -.9, 1.22, .04, .035)]}, green,
           lambda p, n: light if n.z < -.3 else ('33502f' if n.z > .5 and p.y > -.75 else green), 1, hb)
    M.skin({'j': [(0, -.56, 1.17, .08, .05), (0, -.74, 1.15, .055, .035), (0, -.88, 1.14, .025)]}, light, None, 1, 'jaw')
    for s in (-1, 1):
        box(s * .1, -.62, 1.32, .06, .07, .05, orange, hb)
        box(s * .128, -.64, 1.325, .015, .03, .035, '171d1b', hb)
        for i in range(5):
            spike((s * .055, -.66 - i * .05, 1.21), (s * .055, -.66 - i * .05, 1.165), .014, claw, hb, 4)
        for k in range(3):
            feather(s * .04, -.5, 1.38, s * .05, .18 + .04 * k, .08 - .03 * k, (orange, feather_red, orange)[k], .035, hb)
        # legs: smooth thigh and shin, rigid feet and sickle claw
        sd = 'L' if s > 0 else 'R'
        M.skin({'l': [(s * .17, .1, .94, .15), (s * .24, -.05, .51, .085), (s * .24, .16, .22, .05)]}, green, hidep, 1,
               ['root', 'thigh.' + sd, 'shin.' + sd])
        limb((s * .24, .16, .22), (s * .24, -.08, .09), .052, .05, light, 'foot.' + sd, 8)
        for i in (-1, 0, 1):
            curve([(s * .24 + i * .04, -.06, .08), (s * .24 + i * .055, -.17, .07), (s * .24 + i * .06, -.24, .03)], .028, .005, claw, 'foot.' + sd, 5)
        curve([(s * .27, -.02, .12), (s * .29, -.05, .2), (s * .28, -.13, .22)], .03, .004, claw, 'foot.' + sd, 5)  # sickle claw
        limb((s * .12, -.3, .9), (s * .22, -.4, .7), .05, .035, olive, 'neck', 6)
        limb((s * .22, -.4, .7), (s * .24, -.54, .72), .032, .018, green, 'neck', 6)
        for k in range(3):
            feather(s * .14, -.35 + .03 * k, .85, s * .1, .1, -.08 - .03 * k, orange, .03, 'neck')
    for i in range(7):  # dorsal quills
        z = .98 + i * .045; y = .45 - i * .13
        feather(0, y, z + .02, 0, .1, .15 + .02 * (3 - abs(i - 3)), (orange, feather_red)[i % 2], .035, 'root' if i < 4 else 'neck', tip='e0a060')
    for k in range(3):
        feather(0, 1.0 + k * .03, 1.12, (k - 1) * .06, .2, .04, (orange, '33502f', orange)[k], .03, 'tail2')

    def raptor(n, t, mode):  # ChatGPT's clip, unchanged
        p = m.sin(m.tau * t); q = (1 - m.cos(m.tau * t)) / 2; s = 1 if n.endswith('L') else -1; k = n.split('.')[0]
        if mode == 'run': return ({'thigh': .85 * p * s, 'shin': -.95 * max(0, s * p), 'foot': .3 * s * p, 'neck': .10 * p, 'head': -.09 * p}.get(k, 0), 0, .10 * p if n.startswith('tail') else 0)
        if mode == 'attack': return ({'neck': -.45 * q, 'head': .27 * q, 'jaw': .5 * q}.get(k, 0), 0, 0)
        return (.04 * p if k == 'neck' else 0, 0, .12 * p if n.startswith('tail') else 0)
    finish([(nm, d, lambda b, t, nm=nm: raptor(b, t, nm)) for nm, d in [('idle', 60), ('run', 22), ('attack', 26)]])


@model
def horncrest_charger():
    astart('horncrest_charger')
    hidec, darkhide, horn, ridge = '768853', '405d43', 'e3cba4', 'a77846'
    spec = {'root': ((0, 0, .78), (0, 0, .99), None), 'neck': ((0, -.34, .92), (0, -.65, .91), 'root'), 'head': ((0, -.65, .91), (0, -.97, .76), 'neck'),
            'tail': ((0, .52, .78), (0, 1.15, .85), 'root')}
    for s, sd in ((1, 'L'), (-1, 'R')):
        for tag, y in (('front', -.30), ('hind', .39)):
            spec[tag + '.' + sd] = ((s * .28, y, .78), (s * .34, y, .43), 'root'); spec[tag + 'lower.' + sd] = ((s * .34, y, .43), (s * .33, y - .05, .15), tag + '.' + sd)
    for n, (a, b, p) in spec.items():
        M.bone(n, a, b, p, 1 if n.endswith('.L') else -1 if n.endswith('.R') else 0)

    def hidep(p, n):
        if n.z < -.4:
            return '9aa878'
        if n.z > .3 and (int((p.y + 2) * 7) + int((p.x + 2) * 7)) % 4 == 0:
            return darkhide
        return hidec
    M.tube([(0, 1.22, .86), (0, .9, .84), (0, .55, .82), (0, .15, .86), (0, -.25, .9), (0, -.55, .93)],
           [.02, .14, (.36, .38), (.44, .47), (.4, .42), .27], hidec, ['root', 'neck', 'tail'], 14, 4, hidep)
    for i in range(6):  # osteoderm ridge
        y = .55 - i * .2
        spike((0, y, 1.24 - abs(y) * .1), (0, y + .05, 1.36 - abs(y) * .1), .055, ridge, 'root', 5)
    hb = 'head'
    M.skin({'h': [(0, -.58, .95, .26, .26), (0, -.76, .88, .21, .19), (0, -.92, .8, .13, .11), (0, -1.02, .74, .06, .05)]}, hidec,
           lambda p, n: '9aa878' if n.z < -.3 else hidec, 1, hb)
    curve([(0, -.96, .84), (0, -1.06, .8), (0, -1.1, .7), (0, -1.06, .64)], .06, .01, '3a3a30', hb, 6)  # beak
    # frill: scalloped shield with painted rings, spikes round the rim
    def frillp(p, n):
        r = m.hypot(p.x, p.z - 1.0)
        return ridge if r > .4 else (feather_red if r > .3 else (ridge if r > .2 else '8a5a30'))
    limb((0, -.55, .96), (0, -.62, 1.04), .5, .4, ridge, hb, 16, frillp)
    for s in (-1, 1):
        curve([(s * .2, -.7, 1.04), (s * .26, -.88, 1.14), (s * .3, -1.06, 1.18), (s * .3, -1.16, 1.28)], .08, .008, horn, hb, 7)
        for i in range(4):
            a = (i + .4) * m.pi / 8
            spike((s * .42 * m.sin(a), -.6, 1.0 + .4 * m.cos(a)), (s * .58 * m.sin(a), -.58, 1.04 + .56 * m.cos(a)), .05, horn, hb, 5)
        box(s * .19, -.84, .94, .05, .07, .05, 'e9b844', hb)
        box(s * .215, -.85, .94, .014, .022, .045, '222323', hb)
    spike((0, -.62, 1.4), (0, -.6, 1.56), .05, horn, hb, 5)
    curve([(0, -.95, .88), (0, -1.02, 1.0), (0, -1.0, 1.14)], .06, .006, horn, hb, 6)  # nose horn
    for s, sd in ((1, 'L'), (-1, 'R')):
        for tag, y in (('front', -.30), ('hind', .39)):
            a, l = tag + '.' + sd, tag + 'lower.' + sd
            M.skin({'leg': [(s * .26, y, .86, .2), (s * .34, y, .43, .14), (s * .33, y - .05, .12, .12)]}, hidec, hidep, 1, ['root', a, l])
            box(s * .33, y - .07, .02, .26, .3, .12, darkhide, l, bevel=.03)
            for j in (-1, 0, 1):
                spike((s * .33 + j * .07, y - .2, .06), (s * .33 + j * .075, y - .27, .03), .035, horn, l, 5)
    curve([(0, .52, .82), (0, .9, .84), (0, 1.2, .86)], .04, .01, ridge, 'tail', 5)
    # tribal harness, painted blanket, saddlebags, totem pole on the back
    blanket = box(0, .06, 1.2, .7, .56, .06, '95532f', 'root', bevel=.02, painter=bands(['95532f', 'd4a358', '95532f', '7a3a22'], 'y', .07, -.22))
    for s in (-1, 1):
        box(s * .4, .07, .78, .08, .46, .4, '95532f', 'root', bevel=.02, painter=bands(['95532f', 'd4a358', '95532f', teal], 'z', .05, .78))
        box(s * .46, .1, .85, .1, .2, .18, '6a3a22', 'root', bevel=.03)
        for k in range(4):
            spike((s * .4, -.15 + k * .15, .78), (s * .4, -.15 + k * .15, .72), .012, 'c8b48a', 'root', 3)
    def charger(n, t, mode):  # ChatGPT's clip, unchanged
        p = m.sin(m.tau * t); q = (1 - m.cos(m.tau * t)) / 2; s = 1 if n.endswith('L') else -1; k = n.split('.')[0]
        return ((.53 * s * p * (-1 if k.startswith('hind') else 1) if k.startswith(('front', 'hind')) else .1 * p if k == 'neck' else 0) if mode == 'run' else -.32 * q if mode == 'attack' and k in ('neck', 'head') else .05 * p if k == 'neck' else 0, 0, .12 * p if k == 'tail' else 0)
    finish([(nm, d, lambda b, t, nm=nm: charger(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('attack', 31)]])


@model
def griffon():  # Rue's griffon
    astart('griffon')
    brown, tan, ivoryc, darkbrown, yellow = '9a6339', 'd0a66b', 'e5d8b0', '5b402f', 'e4a142'
    spec = {'root': ((0, 0, .85), (0, 0, 1.08), None), 'neck': ((0, -.35, 1.08), (0, -.65, 1.44), 'root'), 'head': ((0, -.65, 1.44), (0, -.9, 1.43), 'neck'),
            'tail': ((0, .5, .83), (0, 1.03, 1.07), 'root')}
    for s, sd in ((1, 'L'), (-1, 'R')):
        spec['wing.' + sd] = ((s * .25, -.26, 1.12), (s * .89, -.13, 1.25), 'root'); spec['wingtip.' + sd] = ((s * .89, -.13, 1.25), (s * 1.57, .19, 1.23), 'wing.' + sd)
        for tag, y in (('front', -.33), ('hind', .34)):
            spec[tag + '.' + sd] = ((s * .22, y, .84), (s * .26, y + .06, .44), 'root'); spec[tag + 'lower.' + sd] = ((s * .26, y + .06, .44), (s * .25, y - .03, .12), tag + '.' + sd)
    for n, (a, b, p) in spec.items():
        M.bone(n, a, b, p, 1 if n.endswith('.L') else -1 if n.endswith('.R') else 0)

    def coat(p, n):
        if p.y < -.15:  # eagle half: scalloped feathers
            return ivoryc if (int(p.z * 22) + int(p.x * 14)) % 3 else shade(ivoryc, .88)
        if n.z < -.4:
            return tan
        return brown if (int(p.y * 9) % 4) else shade(brown, .9)
    M.tube([(0, .58, .84), (0, .3, .86), (0, -.05, .92), (0, -.36, 1.04), (0, -.56, 1.28), (0, -.66, 1.46)],
           [(.26, .27), (.3, .31), (.32, .33), (.28, .29), .2, .16], brown, ['root', 'neck', 'tail'], 14, 4, coat)
    hb = 'head'
    M.skin({'h': [(0, -.6, 1.46, .17), (0, -.72, 1.48, .15, .14), (0, -.8, 1.47, .1)]}, ivoryc,
           lambda p, n: ivoryc if p.z < 1.55 or n.y < 0 else shade(ivoryc, .9), 1, hb)
    curve([(0, -.76, 1.48), (0, -.92, 1.47), (0, -1.02, 1.42), (0, -1.04, 1.33)], .07, .006, yellow, hb, 8)  # hooked beak
    limb((0, -.78, 1.43), (0, -.92, 1.4), .045, .02, 'c88a30', hb, 6)
    for s in (-1, 1):
        box(s * .11, -.78, 1.52, .05, .06, .04, 'e6bd3a', hb)
        box(s * .135, -.785, 1.52, .013, .02, .04, '2b2425', hb)
        box(s * .1, -.8, 1.56, .07, .03, .015, darkbrown, hb)  # brow
        for k in range(2):
            feather(s * .1, -.6, 1.58, s * .08, .14 + .05 * k, .14 - .05 * k, (ivoryc, tan)[k], .03, hb)  # ear tufts
    for k in range(4):  # neck ruff
        a = -m.pi / 2 + (k - 1.5) * .5
        feather(.2 * m.cos(a), -.45 + .1 * m.sin(a), 1.18, .06 * m.cos(a), .06, -.2, ivoryc, .05, 'neck')
    for s, sd in ((1, 'L'), (-1, 'R')):
        w, tip = 'wing.' + sd, 'wingtip.' + sd
        M.skin({'w': [(s * .2, -.27, 1.12, .14, .1), (s * .9, -.14, 1.27, .08, .06), (s * 1.56, .16, 1.23, .03)]}, tan, None, 1, ['root', w, tip])
        # three feather layers: coverts, secondaries, primaries
        for j in range(12):
            x = .27 + j * .11; y = -.21 + .027 * j; z = 1.16 + .07 * m.sin(j * .25)
            bn = w if x < .89 else tip
            ln = .62 + .25 * m.sin(j * .22) + (.12 if x > .89 else 0)
            feather(s * x, y, z, s * ln * .25, ln, -.13, ivoryc if x < .89 else tan, .07, bn, tip=brown if x > .89 else tan)
            feather(s * x, y - .02, z + .03, s * .1, ln * .55, -.06, tan, .06, bn, tip=brown)
        for j in range(6):
            x = .3 + j * .17
            feather(s * x, -.2, 1.27, s * .1, .28, -.06, brown if j % 2 else tan, .06, w if x < .89 else tip, tip=tan)
        for tag, y in (('front', -.33), ('hind', .34)):
            a, l = tag + '.' + sd, tag + 'lower.' + sd
            col = brown if tag == 'hind' else ivoryc
            M.skin({'leg': [(s * .2, y, .9, .15), (s * .26, y + .06, .44, .08), (s * .25, y - .03, .14, .06)]}, col, None, 1, ['root', a, l])
            if tag == 'front':
                limb((s * .26, y + .04, .38), (s * .25, y - .02, .14), .06, .05, yellow, l, 8, bands([yellow, shade(yellow, .85)], 'z', .03))
                for i in (-1, 0, 1):
                    curve([(s * .25 + i * .05, y - .04, .12), (s * .25 + i * .065, y - .17, .09), (s * .25 + i * .07, y - .23, .03)], .028, .004, '2a2629', l, 5)
            else:
                M.skin({'paw': [(s * .25, y - .02, .1, .08, .07), (s * .25, y - .12, .07, .07, .05)]}, tan, None, 1, l)
    M.tube([(0, .5, .86), (0, .78, .98), (.05, 1.02, 1.1), (.12, 1.22, 1.14)], [.07, .05, .04, .03], brown, ['root', 'tail'], 8, 3)
    M.skin({'tuft': [(.12, 1.22, 1.14, .05), (.17, 1.34, 1.17, .09, .07), (.2, 1.44, 1.18, .02)]}, darkbrown, None, 1, 'tail')

    def griff(n, t, mode):  # ChatGPT's clip, unchanged
        k = n.split('.')[0]; s = 1 if n.endswith('L') else -1; p = m.sin(m.tau * t); q = (1 - m.cos(m.tau * t)) / 2
        if mode == 'fly':
            return (.12 * p if k == 'neck' else -.42 * q if k.startswith(('front', 'hind')) else 0, s * .65 * p if k == 'wing' else s * .36 * p if k == 'wingtip' else 0, 0)
        if mode == 'dive': return (-.4 * q if k in ('neck', 'head') else -.55 * q if k.startswith(('front', 'hind')) else 0, s * .65 * q if k.startswith('wing') else 0, 0)
        if mode == 'run': return (.55 * p * s * (-1 if k.startswith('hind') else 1) if k.startswith(('front', 'hind')) else .08 * p if k == 'neck' else 0, 0, 0)
        return (.04 * p if k in ('neck', 'tail', 'head') else 0, .09 * s * p if k.startswith('wing') else 0, 0)
    finish([(nm, d, lambda b, t, nm=nm: griff(b, t, nm)) for nm, d in [('idle', 60), ('run', 24), ('fly', 24), ('dive', 36)]])
