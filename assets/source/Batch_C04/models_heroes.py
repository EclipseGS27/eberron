# A02 heroes. ChatGPT's hand-tuned profiles (sweeps in cm, his face shaping, his clips) are kept exactly; the C04 pass
# re-meshes them flat-shaded with per-face tone, gives limbs smooth weights so elbows, knees and hips bend instead of
# hinging, and adds kit.

HERO_PARENT = {'root': None, 'spine': 'root', 'head': 'spine'}


def hero_build(name, pal, rue):
    astart(name)
    M.bone_roll = lambda h, t: Vector((0, -1, 0))
    D, K, Lc, T, G, F, A, R, E, skinc, hair, hairs = pal['D'], pal['K'], pal['L'], pal['T'], pal['G'], pal['F'], pal['A'], pal['R'], pal['E'], pal['skin'], pal['hair'], pal['hairs']
    st = {'B': 'root'}

    def mode():
        b = st['B']
        if b == 'head':
            return 'head'
        par = HERO_PARENT.get(b)
        return [b, par] if par else b

    def sweep(c, rows, n=8, s=1, axis=0):
        vs, fs = [], []
        for i, (x, y, z, w, h) in enumerate(rows):
            for j in range(n):
                a = m.tau * j / n; dx = w * m.sin(a); dz = h * m.cos(a)
                p = Vector((s * x + dx, -z - dz, y)) if not axis else Vector((s * x + dx, -z, y - dz))
                if st['B'] == 'head' and 164 <= p.z <= 172 and p.y <= -19.49 and abs(p.x) < 13 and c not in hairs:
                    p.y = -19.8 + (p.x * p.x) / 35 + (168 - p.z) * .13 + (p.y + 19.5) * .28
                vs.append(tuple(p * .01))
            if i:
                for j in range(n):
                    q = (i - 1) * n + j; t = (i - 1) * n + (j + 1) % n; fs.append((q, t, t + n, q + n))
        fs += [tuple(reversed(range(n))), tuple(range(len(vs) - n, len(vs)))]
        ob = M.mesh(vs, fs, c, mode())
        return ob

    def disc(c, x, y, z, w, h, s=1, n=8):
        sweep(c, [(x, y, z, w, h), (x, y, z + .45, w * .86, h * .86), (x, y, z + .65, w * .55, h * .55)], n, s, 1)

    def ringp(c, y, Y, w, W, h, H, x=0, z=0, n=10):
        sweep(c, [(x, y, z, w, h), (x, Y, z, W, H)], n)

    bones_ = {'root': ((0, 88), (0, 104), None), 'spine': ((0, 104), (0, 151), 'root'), 'head': ((0, 151), (0, 181), 'spine')}
    st['B'] = 'root'
    ringp(D, 79, 100, 19, 19, 13, 14); ringp(Lc, 90, 103, 23, 21, 16, 15)
    disc(G, 0, 97, 16, 9, 7); disc(K, 0, 97, 18, 6, 4); disc(A, 0, 97, 20, 3, 3, 1, 4)
    st['B'] = 'spine'
    sweep(R, [(0, 98, 0, 22, 15), (0, 107, 0, 19, 14), (0, 134, 0, 30, 19), (0, 143, 0, 31, 16), (0, 151, 0, 12, 11)], 12)
    ringp(G, 102, 104, 22, 21, 15, 15)
    ringp(D, 143, 160, 11, 16, 11, 14)
    for y in (110, 117, 124):
        disc(G, 0, y, 16 + (y - 110) * .19, 1.65, 1.65, 1, 6)
    for s in (-1, 1):
        sweep(G, [(0, 125, 18, 1, 2), (12, 138, 16, 6, 3), (26, 144, 7, 9, 8), (19, 151, 4, 5, 5)], 8, s)
        sweep(pal['lapel'], [(3, 130, 19, 1, 2), (15, 140, 17, 6, 3), (25, 145, 8, 7, 8), (19, 151, 5, 4, 6)], 8, s)
        sweep(R, [(14, 99, -7, 7, 7), (22, 85, -8, 8, 7), (26, 62, -11, 3, 5)][::-1], 8, s)
    sweep(G, [(0, 127, 20, 1, 2), (0, 139, 20, 8, 5), (0, 147, 15, 5, 4), (0, 151, 13, 8, 5)])
    disc(F, 0, 137, 25, 4, 6, 1, 4); disc(A, 0, 137, 27, 3, 4, 1, 4)
    if not rue:  # Aaren's rear generator, on B01's pack bone (it spins in cast_r)
        st['B'] = 'pack'; bones_['pack'] = ((0, 126, -18), (0, 145, -18), 'spine')
        ringp(Lc, 106, 143, 20, 20, 10, 10, 0, -18, 8)
        for y in (109, 135):
            ringp(G, y, y + 4, 22, 22, 11, 11, 0, -18)
        for s in (-1, 1):
            sweep(D, [(17, 112, -21, 6, 6), (21, 151, -21, 6, 6)], 8, s)
            for y, c in ((125, G), (132, A), (141, G), (150, G)):
                sweep(c, [(20, y, -21, 7, 7), (21, y + 4, -21, 7, 7)], 8, s)
    else:  # Rue's mantle and split coat
        ringp('24684e', 91, 104, 24, 22, 17, 16)
        sweep('24684e', [(17, 55, -4, 7, 7), (14, 84, 3, 10, 9), (14, 99, 13, 10, 4)], 8)
        sweep('303739', [(13, 104, 16, 8, 4), (15, 132, 17, 15, 5), (18, 145, 10, 14, 8)], 8)
        for t in (-1, 1):
            sweep(R, [(21, 46, -8, 12, 6), (19, 65, -7, 13, 8), (15, 91, -6, 11, 8), (13, 101, -4, 6, 6)], 8, t)
    st['B'] = 'head'
    sweep(skinc, [(0, 150, 6, 7, 8), (0, 155, 5, 13, 13), (0, 165, 3, 18, 17), (0, 177, 2, 19, 18), (0, 187, 1, 16, 15), (0, 191, 1, 9, 9)], 16)
    for s in (-1, 1):
        sweep(skinc, [(16, 160, 2, 2, 2), (19, 166, 1, 4, 4), (32, 176, -1, .5, .5) if rue else (21, 171, 1, 2, 2)], 8, s)
        disc(K, 7.4, 168.6, 19.5, 5.3, 3.4, s)
        disc('fff0ce', 7.4, 168, 20, 4.8, 2.9, s)
        disc(pal['iris'], 6.6, 168, 21, 2.9, 3.3, s)
        disc(K, 6.6, 168.4, 22, 2, 2.6, s)
        disc('ffffff', 6.1, 169.5, 23, .8, .9, s, 5)
        sweep(pal['brow'], [(2, 172, 20, 1, .6), (7, 174, 20, 5, 1.2), (11, 175.4, 18, 3, .7)], 5, s)
    sweep('f3985b', [(0, 162, 20, 2.4, 2), (0, 164, 21, 1.7, 2.6), (0, 168, 19, 1, 1)], 6)
    sweep('833728', [(0, 158, 18.5, 3, .7), (0, 158.8, 18.7, 5, .8), (3, 159.7, 18, 2, .6)], 6)
    sweep(pal['scalp'], [(0, 156, -7, 14, 11), (0, 174, -5, 22, 20), (0, 186, -2, 22, 21), (0, 195, 0, 14, 14), (0, 197, 0, 6, 7)], 12)
    for i in range(15):
        a = i * m.tau / 15; X = m.sin(a); Z = m.cos(a); h = 157 + 20 * max(Z, 0) + 3 * m.sin(i * 13)
        sweep(hairs[i % 4], [(X * 26 + 4, h, Z * 24, .25, .25), (X * 20 + 3, h + 5, Z * 21, 5, 5), (X * 18, 182 + 2 * m.sin(i), Z * 17, 8, 8), (X * 10 - 4, 193, Z * 10, 8, 7), (-4, 197, 1, 3, 3)], 6)
    for s in (-1, 1):
        sweep(pal['fringe'], [(16, 170 + 3 * s, 17, .2, .2), (12, 181, 20, 5, 4), (6, 190, 16, 8, 7), (-3, 196, 6, 4, 4)], 7, s)
    sweep(pal['tuft'], [(-7, 191, 4, 6, 5), (-10, 199, 7, 5, 3), (-4, 204, 7, 3, 2), (6, 205, 7, .2, .2)], 6)
    for s in (-1, 1):
        sd = 'L' if s > 0 else 'R'; a = 'arm.' + sd; f = 'forearm.' + sd; t = 'thigh.' + sd; u = 'shin.' + sd
        bones_[a] = ((s * 30, 137), (s * 40, 109), 'spine'); bones_[f] = ((s * 40, 109), (s * 45, 86), a)
        bones_[t] = ((s * 11, 89), (s * 17, 52), 'root'); bones_[u] = ((s * 17, 52), (s * 20, 14), t)
        HERO_PARENT.update({a: 'spine', f: a, t: 'root', u: t})
        st['B'] = t; sweep(D, [(17, 47, 3, 8, 9), (17, 55, 3, 11, 12), (14, 72, 0, 13, 14), (11, 91, 0, 11, 13)], 8, s)
        st['B'] = u; sweep(Lc, [(21, 9, 1, 10, 11), (20, 26, 0, 9, 10), (18, 45, 2, 13, 14), (17, 55, 3, 9, 10)], 8, s)
        sweep(K, [(22, 0, 7, 14, 21), (22, 5, 7, 14, 21)], 8, s)
        sweep(pal['boot'], [(22, 4, 7, 14, 21), (22, 9, 8, 14, 20), (20, 16, 3, 10, 12), (20, 21, 0, 10, 11)], 8, s)
        for y, c, w in ((17, D, 11), (21, G, 11), (37, G, 14), (39, pal['knee'], 15), (48, G, 15)):
            sweep(c, [(19, y, 1, w, w + 1), (19, y + (9 if y == 39 else 2), 1, w + .5, w + 1)], 8, s)
        disc(G, 20, 41, 16, 5, 7, s, 4); disc(T, 20, 41, 18, 3, 4, s, 4)
        st['B'] = a; sweep(D, [(40, 104, 0, 7, 8), (39, 113, 0, 10, 11), (33, 135, 0, 13, 13), (29, 142, 0, 9, 9)], 8, s)
        sweep(G, [(34, 126, 0, 15, 16), (34, 130, 0, 16, 17)], 8, s)
        sweep((R if s < 0 else Lc) if rue else R, [(34, 130, 0, 16, 17), (32, 142, 0, 14, 15), (29, 148, 0, 8, 9)], 8, s)
        sweep((E if s < 0 else T) if rue else E, [(32, 142, 0, 14, 15), (29, 148, 0, 9, 10), (28, 149, 0, 6, 7)], 8, s)
        disc(G, 34, 136, 16, 4, 4, s, 4)
        st['B'] = f; w = 15 if s == 1 else 10
        sweep(Lc, [(46, 84, 11, 8, 9), (43, 97, 6, w, w), (40, 111, 0, w - 2, w - 2)], 8, s)
        for y, z, c in ((85, 11, G), (91, 9, T), (102, 4, G), (106, 2, D)):
            sweep(c, [(44, y, z, w, w), (43, y + 4, z - 1, w + 1, w + 1)], 8, s)
        if s == 1 and not rue:  # Aaren's arc gauntlet
            disc(K, 44, 97, 21, 10, 11); disc(G, 44, 97, 23, 9, 10); disc('048bac', 44, 97, 25, 7, 8); disc(A, 44, 98, 27, 5, 6, 1, 6)
        st['B'] = 'hand.' + sd; HERO_PARENT['hand.' + sd] = f  # B01 wrist bone
        bones_['hand.' + sd] = ((s * 45, 86, 12), (s * 46, 75, 16), f)
        sweep(pal['glove'], [(46, 69, 16, 6, 7), (47, 75, 16, 10, 10), (46, 86, 12, 9, 9)], 8, s)
        for i in range(3):
            sweep(Lc, [(41 + i * 5, 70, 21, 2, 3), (41 + i * 5, 78, 22, 3, 4), (41 + i * 5, 81, 22, 2, 3)], 5, s)
        sweep(T, [(37, 75, 19, 2, 3), (39, 82, 20, 4, 5), (41, 85, 16, 3, 4)], 6, s)
        if rue and s < 0:  # Rue's spear, rigid on B01's weapon.R bone in the right hand
            st['B'] = 'weapon.R'; bones_['weapon.R'] = ((-46, 77, 20), (-46, 180, 20), 'hand.R')
            sweep('312b3a', [(s * 46, 8, 20, 2.5, 2.5), (s * 46, 84, 20, 2.5, 2.5), (s * 46, 180, 20, 2.5, 2.5)], 8)
            sweep(G, [(s * 46, 179, 20, 3, 3), (s * 46, 187, 20, 4, 4)], 8)
            sweep('719b9e', [(s * 46, 185, 20, 2, 1), (s * 46, 191, 20, 9, 2), (s * 46, 211, 20, 5, 2), (s * 46, 228, 20, .2, .15)], 4)
        st['B'] = 'root'
        if not rue:
            sweep(Lc, [(21, 78, 9, 8, 6), (21, 81, 9, 10, 8), (20, 98, 9, 9, 7)], 8, s)
            sweep(T, [(21, 88, 13, 8, 6), (20, 98, 12, 10, 7)], 8, s)
            disc(G, 21, 90, 19, 2.5, 2.5, s, 6)
    def pt(a):  # (x, y) or (x, y, z) in A's cm profile space -> Blender metres
        return (a[0] * .01, -(a[2] if len(a) > 2 else 0) * .01, a[1] * .01)
    for n, (a, z, p) in bones_.items():
        M.bone(n, pt(a), pt(z), p, 1 if n.endswith('.L') else -1 if n.endswith('.R') else 0)
    return st, sweep, disc


def hero_clip(name, t, clip):  # ChatGPT's hero clips, unchanged (phase = i*pi/4 over 9 keys == 2*pi*t)
    phase = m.tau * t; wave = m.sin(phase); pulse = (1 - m.cos(phase)) / 2
    x = y = z = 0; s = 1 if name.endswith('L') else -1; k = name.split('.')[0]
    if clip == 'idle':
        x = {'spine': .025, 'head': -.04, 'arm': .05 * s}.get(k, 0) * wave
        if k == 'forearm': x = .24 + .16 * s + .07 * wave
        if k == 'arm': x += .10 * s
        if k == 'head': y = .12 * wave
    if clip == 'run': x = {'thigh': .61 * s * wave, 'shin': -.88 * max(0, s * m.cos(phase)), 'arm': -.58 * s * wave, 'forearm': .62, 'spine': .12}.get(k, 0)
    if clip in ('cast', 'attack'):
        x = {'spine': .13, 'arm': 1.39 if s > 0 else -.42, 'forearm': .3 if s > 0 else .7, 'head': -.17}.get(k, 0) * pulse
        if k == 'spine': y = -.28 * pulse
        if clip == 'attack' and k == 'arm' and s < 0: x = 1.3 * pulse
        if k == 'forearm' and s > 0: x += .58 * m.sin(phase) * pulse
    return (x, y, z)


@model
def aaren():  # Aaren, Karrnath's artificer-champion
    pal = dict(D='29213a', K='170f21', L='71332a', T='a84a28', G='ffb336', F='ffdf82', A='44ffff', R='bf1822', E='ff4426', skin='ffac71',
               hair='713022', hairs=('713022', '923b1b', '60211b', 'a04620'), lapel='8b101e', iris='86351d', brow='482020', scalp='54201a',
               fringe='9b421c', tuft='ae501e', boot='824032', knee='55252a', glove='44202a')
    st, sweep, disc = hero_build('aaren', pal, False)
    # C04 kit: arc coils on the generator, the power cable to the gauntlet, tool belt
    for s in (-1, 1):
        for k in range(3):
            limb((s * .2, .21, 1.14 + k * .07), (s * .2, .21, 1.16 + k * .07), .075, .075, 'ffb336', 'pack', 10)
        jewel(s * .21, .21, 1.56, .035, '44ffff', 'pack')
        limb((s * .21, .21, 1.56), (s * .1, .25, 1.66), .006, .006, 'd8ffff', 'pack', 3)
    limb((-.1, .25, 1.66), (.1, .25, 1.66), .006, .006, 'd8ffff', 'pack', 3)
    M.tube([(.2, .12, 1.3), (.32, .04, 1.32), (.4, -.06, 1.12), (.44, -.16, .98)], [.018, .018, .018, .018], '29213a',
           ['spine', 'arm.L', 'forearm.L'], 6, 3, lambda p, n: '44ffff' if int(p.z * 30) % 3 == 0 else '29213a')
    for k, (x, c) in enumerate(((-.12, '71332a'), (.0, 'a84a28'), (.13, '71332a'))):
        box(x, -.19, .84, .08, .05, .08, c, 'root', bevel=.012)
        box(x, -.215, .87, .085, .012, .03, 'ffb336', 'root')
    limb((-.22, -.08, .9), (-.22, -.16, .72), .012, .012, '82919e', 'root', 4)  # spanner
    box(-.22, -.17, .7, .05, .02, .04, '82919e', 'root')
    finish([(c, d, lambda b, t, c=c: hero_clip(b, t, c)) for c, d in [('idle', 60), ('run', 24), ('cast', 36)]])


@model
def ruehnar():  # Rue, Talenta's griffon-rider
    pal = dict(D='26322f', K='151e23', L='37434a', T='687570', G='ba914f', F='ecdfa7', A='6cceae', R='e1c5a0', E='fce5b4', skin='dd9965',
               hair='22252c', hairs=('22252c', '383a42', '1e252a', '45474d'), lapel='303532', iris='496e53', brow='23292d', scalp='24262d',
               fringe='34363e', tuft='444651', boot='344347', knee='283037', glove='293a37')
    st, sweep, disc = hero_build('ruehnar', pal, True)
    # C04 kit: griffon feather in the hair, spear lashings and pennant feathers, talon bracer, hide pouch
    feather(.18, .05, 1.9, .1, .12, .22, 'e5d8b0', .045, 'head', tip='9a6339')
    feather(.2, .06, 1.88, .12, .16, .14, 'd0a66b', .04, 'head', tip='5b402f')
    for k in range(3):
        limb((-.46, -.2, 1.74 + k * .03), (-.46, -.2, 1.755 + k * .03), .032, .032, 'c8b48a', 'weapon.R', 6)
    for k in range(2):
        feather(-.46, -.21, 1.78, (k - .5) * .08, -.03, -.24, ('e5d8b0', 'b5453a')[k], .035, 'weapon.R', tip='5b402f')  # on the spear
    for k in range(3):
        curve([(.42 + .03 * k, -.1, .98), (.44 + .03 * k, -.16, .95), (.43 + .03 * k, -.19, .9)], .014, .003, 'e5d8b0', 'forearm.L', 4)
    M.skin({'p': [(.2, -.18, .86, .055, .04), (.2, -.19, .8, .07, .05), (.2, -.18, .74, .03)]}, 'b36c35', None, 1, 'root')
    jewel(.2, -.24, .82, .018, '6cceae', 'root')
    finish([(c, d, lambda b, t, c=c: hero_clip(b, t, c)) for c, d in [('idle', 60), ('run', 24), ('cast', 36), ('attack', 24)]])
