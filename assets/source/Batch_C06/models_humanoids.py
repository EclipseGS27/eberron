# Droaam humanoids on the C04 soldier rig: Goblin Raider (T1), Ogre Bruiser (T2), Hag Adept (T2).


def warpaint(base, stripe, z0, z1):
    return lambda p, n: stripe if z0 < p.z < z1 and n.y < -.3 and int((p.x + 1) * 30) % 3 == 0 else base


@model
def goblin_raider():  # Droaam T1: light, fast goblin skirmisher with a hooked blade and a round buckler
    astart('goblin_raider')
    soldier_rig()

    def bodyp(p, n):
        if p.z < .2:
            return gobdark
        if p.z < .7:
            return leather  # breeches
        if abs(p.x) > .3:
            return gob  # bare arms
        return rag
    soldier_body(bodyp, .82)
    # ragged jerkin with a plum sash, leather straps and copper buckles
    frustum(0, 0, .84, .17, .12, .3, .24, .15, rag, 10, 'chest', painter=planks(rag, .05, 'z', .25), sl=(.05,), bevel=.008)
    curve([(-.2, -.13, 1.12), (0, -.16, .98), (.19, -.12, .84)], .025, .025, leather, 'chest', 5)
    jewel(0, -.16, .98, .028, copper, 'chest')
    frustum(0, 0, .82, .19, .14, .07, .19, .14, plum, 10, 'root')
    M.flag(.08, -.15, .82, .1, .22, plum, None, plum, .015, 3, 'root')
    frustum(0, 0, .58, .19, .14, .24, .2, .15, leather, 10, 'root', painter=planks(leather, .05, 'u', .25), sl=(None, .05))
    hb = 'head'
    # oversized head: flat skull, heavy brow, wide mouth, long drooping ears
    M.skin({'h': [(0, 0, 1.25, .08), (0, -.02, 1.36, .17, .15), (0, -.03, 1.47, .14, .12)]}, gob,
           lambda p, n: gobdark if p.z > 1.47 or (n.y > .3) else gob, 1, hb)
    box(0, -.14, 1.395, .2, .04, .035, gobdark, hb, bevel=.01)  # brow ridge
    for sx in (-1, 1):
        box(sx * .055, -.155, 1.36, .05, .015, .035, eye, hb)
        box(sx * .055, -.162, 1.36, .018, .01, .03, '1c1410', hb)
        # ears: long, swept back and down, with a notch of copper rings
        M.skin({'e': [(sx * .13, -.01, 1.39, .055, .035), (sx * .28, .03, 1.44, .05, .022), (sx * .44, .07, 1.47, .025, .012), (sx * .54, .1, 1.45, .008)]}, gob,
               lambda p, n: '9a6a5a' if n.y < -.3 else gob, 1, hb)
        ring(sx * .24, .02, 1.425, .036, .008, .02, copper, 8, hb, angle=m.pi / 2)
        spike((sx * .05, -.15, 1.29), (sx * .05, -.16, 1.255), .012, ivory, hb, 4)  # tusklets
    box(0, -.155, 1.29, .12, .015, .025, '3a1a1a', hb)  # mouth
    spike((0, -.15, 1.34), (0, -.21, 1.32), .03, gob, hb, 4)  # nose
    # leather cap with a feather
    frustum(0, .01, 1.45, .155, .135, .06, .1, .09, leather, 10, hb, bevel=.01)
    feather(-.08, .04, 1.5, -.04, .14, .14, plumlight, .03, hb, tip=copper)
    for s, sd in ((1, 'L'), (-1, 'R')):
        a, f, t, l = 'arm.' + sd, 'fore.' + sd, 'leg.' + sd, 'shin.' + sd
        frustum(s * .3, 0, 1.08, .11, .11, .09, .07, .07, leather, 8, a, bevel=.01)  # leather spaulder
        spike((s * .3, 0, 1.15), (s * .34, .01, 1.22), .02, copper, a, 4)
        limb((s * .39, -.01, .86), (s * .41, -.03, .76), .062, .058, leather, f, 8)  # bracer
        box(s * .19, -.06, .02, .16, .26, .1, leather, l, bevel=.025)  # wrapped feet
        limb((s * .185, 0, .16), (s * .185, 0, .32), .066, .062, rag, l, 8, bands([rag, leather], 'z', .03))
        if s > 0:  # hooked blade (kopesh-style)
            limb((.42, -.07, .58), (.42, -.07, .78), .022, .024, leather, f, 6)
            box(.42, -.07, .78, .14, .04, .03, copper, f, bevel=.008)
            curve([(.42, -.07, .8), (.44, -.1, 1.02), (.5, -.14, 1.24), (.44, -.2, 1.38), (.34, -.19, 1.34), (.31, -.16, 1.26)], .065, .014, edge, f, 6,
                  painter=lambda p, n: shade(edge, 1.25) if n.z > .2 else edge)
        else:  # round wooden buckler with a copper rim and painted eye
            limb((-.46, -.12, .78), (-.46, -.16, .78), .17, .17, darkwood, f, 14,
                 lambda p, n: copper if m.hypot(p.x + .46, p.z - .78) > .145 else (dro_emblem((p.x + .46) / .34 + .5, (p.z - .78) / .34 + .55) or darkwood))
            jewel(-.46, -.17, .78, .035, copper, f)
    finish(SOLDIER_CLIPS)


def ogre_clip(n, t, mode):
    """The soldier clip, heavier: a slower lumbering run and a two-handed overhead club smash."""
    a = 2 * m.pi * t; s = 1 if n.endswith('L') else -1; part = n.split('.')[0]; p = m.sin(a); h = (1 - m.cos(a)) / 2
    if mode == 'attack':
        # wind up over the head (first 60%), then slam down past the start
        w = m.sin(min(1, t / .6) * m.pi / 2) if t < .6 else 1 - 1.6 * (t - .6) / .4
        return ({'arm': (1.9 if s > 0 else .9) * w, 'fore': .6 * max(0, w), 'chest': .25 * w - .1 * h, 'head': -.1 * w}.get(part, 0), .2 * w if part == 'chest' else 0, 0)
    if mode == 'run':
        return ({'leg': .5 * s * p, 'shin': -.6 * max(0, m.cos(a) * s), 'arm': -.3 * s * p, 'fore': .3, 'chest': .14}.get(part, 0), .08 * p if part == 'chest' else 0, 0)
    return (.06 * p if part in ('chest',) else .03 * p if part == 'head' else 0, 0, 0)


@model
def ogre_bruiser():  # Droaam T2: vanguard ogre with a stone-studded club; every third blow slows
    astart('ogre_bruiser')
    soldier_rig()

    def bodyp(p, n):
        if .55 < p.z < .74 and abs(p.x) < .3:
            return leather
        return ogre if n.z > -.5 else ogredark
    soldier_body(bodyp, 1.45)
    # pot belly and slab shoulders (smooth, on the torso)
    M.skin({'belly': [(0, -.02, .72, .2, .16), (0, -.1, .86, .27, .22), (0, -.06, 1.02, .26, .2), (0, 0, 1.16, .3, .2)]}, ogre,
           lambda p, n: shade(ogre, 1.08) if n.y < -.6 and p.z < .95 else ogre, 1, ['root', 'chest'])
    # hide loincloth, rope belt with trophies
    frustum(0, 0, .5, .3, .24, .24, .3, .23, '6e4a2e', 12, 'root', painter=planks('6e4a2e', .06, 'u', .3), sl=(None, .06))
    ring(0, 0, .72, .3, .035, .05, '8a7448', 16, 'root')
    for k, x in enumerate((-.16, .02, .18)):
        skull(x, -.29, .62, .38, bone, -1, 'root')
    M.flag(0, -.3, .7, .22, .3, plum, dro_emblem, plum, .015, 4, 'root')
    # copper pauldron on one shoulder, chained across the chest
    frustum(-.4, 0, 1.12, .2, .2, .12, .13, .13, copper, 10, 'arm.R', bevel=.012, painter=lambda p, n: verdigris if h3(p.x, p.y, p.z, 3) > .8 else copper)
    for k in range(3):
        spike((-.36 - .05 * k, 0, 1.22), (-.4 - .07 * k, .02, 1.36), .035, dstone, 'arm.R', 5)
    chain((-.32, -.18, 1.16), (.2, -.24, .9), 7, .02, '7a6e5a', 'chest')
    hb = 'head'
    # small head sunk between the shoulders: heavy jaw, underbite tusks, one squint
    M.skin({'h': [(0, -.04, 1.22, .13), (0, -.08, 1.32, .17, .15), (0, -.06, 1.42, .12, .1)]}, ogre,
           lambda p, n: ogredark if p.z > 1.42 or n.y > .5 else ogre, 1, hb)
    box(0, -.2, 1.36, .22, .05, .045, ogredark, hb, bevel=.012)
    for sx in (-1, 1):
        box(sx * .06, -.215, 1.33, .045, .015, .03 if sx > 0 else .015, eye, hb)
        tusk((sx * .06, -.2, 1.24), (sx * .07, -.24, 1.3), (sx * .06, -.22, 1.36), .025, ivory, hb)
        spike((sx * .15, -.04, 1.34), (sx * .21, -.04, 1.33), .03, ogre, hb, 4)  # ears
    spike((0, -.21, 1.32), (0, -.27, 1.3), .04, ogre, hb, 5)
    for k in range(4):  # topknot
        curve([(0, .02, 1.44), (0, .08 + .02 * k, 1.52), (0, .16 + .03 * k, 1.5 - .04 * k)], .03, .01, '2c2420', hb, 5)
    for s, sd in ((1, 'L'), (-1, 'R')):
        a, f, t, l = 'arm.' + sd, 'fore.' + sd, 'leg.' + sd, 'shin.' + sd
        M.skin({'arm': [(s * .3, 0, 1.15, .17), (s * .41, 0, .94, .15), (s * .43, -.03, .76, .15), (s * .44, -.05, .6, .16)]}, ogre, None, 1, ['chest', a, f])
        M.skin({'fist': [(s * .45, -.06, .52, .13, .12), (s * .45, -.07, .46, .11)]}, ogredark, None, 1, f)
        limb((s * .42, -.03, .82), (s * .43, -.04, .7), .16, .16, leather, f, 10, bands([leather, '8a7448'], 'z', .03))
        M.skin({'leg': [(s * .15, 0, .7, .17), (s * .19, 0, .43, .14), (s * .2, 0, .13, .12)]}, ogre, None, 1, ['root', t, l])
        box(s * .2, -.07, .02, .26, .36, .12, ogredark, l, bevel=.04)
        for j in (-1, 0, 1):
            box(s * .2 + j * .07, -.25, .02, .05, .04, .05, '3a2e24', l, bevel=.01)
        if s > 0:  # tree-trunk club studded with stones and a copper band, hanging from the fist and dragging
            limb((.44, -.06, .8), (.45, -.08, .56), .05, .055, darkwood, f, 8)
            M.tube([(.45, -.08, .6), (.47, -.12, .4), (.5, -.17, .2), (.52, -.2, .08)], [.06, .1, .15, .13], '6a4a30', f, 10, 3,
                   planks('6a4a30', .05, 'z', .3))
            ring(.46, -.1, .5, .1, .02, .05, copper, 12, f)
            for k in range(7):
                aa = k * 2.4
                M.rock(.5 + .14 * m.cos(aa), -.17 + .14 * m.sin(aa), .14 + .04 * k, .07, dstone, seed=k, bone=f)
    finish([(nm, d, lambda b, t, nm=nm: ogre_clip(b, t, nm)) for nm, d in [('idle', 70), ('run', 30), ('attack', 36)]])


def hag_clip(n, t, mode):
    a = 2 * m.pi * t; s = 1 if n.endswith('L') else -1; part = n.split('.')[0]; p = m.sin(a); h = (1 - m.cos(a)) / 2
    if mode == 'cast':  # free hand flung up, staff lifted and kept upright, head back
        if part in ('arm', 'fore'):
            return ({'arm': .7 * h, 'fore': -.7 * h}[part] if s > 0 else {'arm': 2.0 * h, 'fore': .5 * h}[part], 0, 0)
        return ({'chest': -.2 * h, 'head': -.25 * h}.get(part, 0), 0, 0)
    if mode == 'attack':  # jab the staff forward
        return ({'arm': (1.1 if s > 0 else .2) * h, 'fore': -.3 * h if s > 0 else 0, 'chest': .25 * h}.get(part, 0), .2 * h if part == 'chest' else 0, 0)
    if mode == 'run':
        return ({'leg': .45 * s * p, 'shin': -.5 * max(0, m.cos(a) * s), 'arm': -.2 * s * p, 'chest': .1}.get(part, 0), 0, 0)
    return (.04 * p if part == 'chest' else .06 * p if part == 'head' else 0, .05 * p if part == 'head' else 0, 0)


@model
def hag_adept():  # Droaam T2: hag caster; hexes a target to take more damage
    astart('hag_adept')
    soldier_rig()

    def bodyp(p, n):
        return hag if abs(p.x) > .3 or p.z < .15 else plumdark
    soldier_body(bodyp, .9)
    # hunched layered robe: plum over moss, frayed hem, copper clasp, a shawl
    frustum(0, 0, .05, .36, .32, .62, .2, .15, plum, 14, ['root', 'leg.L', 'leg.R'],
            painter=lambda p, n: plumdark if p.z < .12 or int(m.atan2(p.y, p.x) * 6) % 3 == 0 else plum, sl=(.08, .2, .35))
    frustum(0, 0, .6, .24, .18, .3, .2, .13, mossdark, 12, 'chest', painter=planks(mossdark, .05, 'z', .3), sl=(.05,))
    for k in range(9):  # frayed hem
        aa = k * m.tau / 9
        spike((.33 * m.cos(aa), .3 * m.sin(aa), .1), (.37 * m.cos(aa), .34 * m.sin(aa), .0), .04, plumdark, 'root', 3)
    M.flag(0, .14, 1.16, .44, .4, moss, None, mossdark, .03, 5, 'chest')  # shawl down the back
    jewel(0, -.17, 1.1, .035, copper, 'chest')
    for k in range(5):  # charm necklace: bones, teeth and a glowing hex stone
        aa = -m.pi / 2 + (k - 2) * .35
        jewel(.17 * m.cos(aa), .14 * m.sin(aa) - .02, 1.12 - .03 * (2 - abs(k - 2)), .022, (ivory, bone, hex, bone, ivory)[k], 'chest')
    hb = 'head'
    # long face, hooked nose, wart, wild grey hair under a hood
    M.skin({'h': [(0, -.02, 1.25, .09), (0, -.05, 1.36, .13, .12), (0, -.06, 1.44, .11, .1), (0, -.08, 1.3, .07)]}, hag,
           lambda p, n: hagdark if n.y > .3 else hag, 1, hb)
    curve([(0, -.16, 1.39), (0, -.24, 1.36), (0, -.26, 1.31), (0, -.22, 1.28)], .035, .008, hag, hb, 6)
    jewel(.05, -.2, 1.34, .014, hagdark, hb)
    for sx in (-1, 1):
        box(sx * .05, -.165, 1.395, .04, .012, .022, hexglow, hb)
        jewel(sx * .05, -.172, 1.395, .012, hex, hb)
    box(0, -.17, 1.28, .07, .012, .015, '2a1a20', hb)
    frustum(0, .02, 1.3, .19, .19, .24, .06, .08, plum, 12, hb, painter=lambda p, n: plumdark if n.y < -.6 else plum)  # hood
    curve([(0, .06, 1.52), (0, .16, 1.55), (0, .24, 1.48)], .045, .01, plum, hb, 6)  # hood tip
    for k in range(7):
        aa = -m.pi / 2 + (k - 3) * .42
        curve([(.12 * m.cos(aa), -.03 + .1 * m.sin(aa), 1.36), (.18 * m.cos(aa), .02 + .12 * m.sin(aa), 1.22), (.17 * m.cos(aa), .08 + .1 * m.sin(aa), 1.06)],
              .025, .008, 'b8b4a8', hb, 4)
    for s, sd in ((1, 'L'), (-1, 'R')):
        a, f, t, l = 'arm.' + sd, 'fore.' + sd, 'leg.' + sd, 'shin.' + sd
        frustum(s * .37, -.01, .78, .1, .1, .22, .14, .14, plum, 10, f)  # wide sleeves
        for k in range(4):  # long fingers / claws
            curve([(s * (.4 + .02 * (k - 1.5)), -.04, .72), (s * (.41 + .025 * (k - 1.5)), -.07, .64), (s * (.42 + .03 * (k - 1.5)), -.05, .58)], .014, .004, hagdark, f, 4)
        box(s * .19, -.07, .02, .14, .26, .09, '3a2e24', l, bevel=.025)
        if s > 0:  # gnarled staff with a caged hex orb
            curve([(.42, -.08, .04), (.43, -.08, .6), (.41, -.07, 1.1), (.43, -.08, 1.5), (.42, -.08, 1.68)], .03, .022, darkwood, f, 6,
                  planks(darkwood, .04, 'z', .3))
            for k in range(4):
                aa = k * m.tau / 4
                curve([(.42, -.08, 1.66), (.42 + .1 * m.cos(aa), -.08 + .1 * m.sin(aa), 1.78), (.42 + .02 * m.cos(aa), -.08 + .02 * m.sin(aa), 1.92)], .016, .008, darkwood, f, 4)
            jewel(.42, -.08, 1.8, .075, hex, f)
            jewel(.42, -.08, 1.8, .045, hexglow, f)
            for k in range(3):
                feather(.42, -.08, 1.64, .06 * (k - 1), -.02, -.16, (plumlight, moss, copper)[k], .03, f)
    finish([(nm, d, lambda b, t, nm=nm: hag_clip(b, t, nm)) for nm, d in [('idle', 72), ('run', 28), ('attack', 30), ('cast', 36)]])
