# A02/A04 buildings (exec'd by build.py)


@model
def ossuary_forge():  # Karrnath T1: raises the Undying Legion
    start('ossuary_forge')
    karr_ground(1.7, 1.35, 41, scorch=[(0, -1.05, .4)])
    frustum(0, 0, 0, 1.62, 1.26, .2, 1.55, 1.2, stone, 8, angle=m.pi / 8, painter=masonry(stone, .26, .1), sl=(.1, .26, .26), bevel=.02)
    frustum(0, 0, .2, 1.52, 1.18, .12, 1.46, 1.13, trim, 8, angle=m.pi / 8, painter=masonry(trim, .3, .3, .07), sl=(None, .3, .3), bevel=.015)
    box(0, .18, .32, 2.1, 1.7, .94, steel, painter=masonry('3a4250', .26, .16), sl=(.16, .26, .26), bevel=.03)
    box(0, .18, 1.2, 2.18, 1.78, .08, trim, bevel=.02)
    crenellations(0, .18, 1.28, 2.06, 1.66, trim, .14, .3)
    # the forge mouth: soul-fire behind a grate, skull niches above
    box(0, -.72, .32, 1.1, .3, .7, '1b252f', bevel=.02)
    box(0, -.86, .36, .84, .04, .5, cyan)
    box(0, -.88, .4, .6, .03, .36, 'bff8ff')
    for k in range(7):
        box(-.36 + k * .12, -.9, .34, .03, .03, .54, dark)
    for k in range(3):
        box(0, -.9, .45 + k * .14, .86, .03, .03, dark)
    for k in range(5):
        x = -.6 + k * .3
        box(x, -.88, .96, .2, .06, .2, '141a22')
        skull(x, -.86, .95, .75)
    frustum(0, -.88, 1.12, .7, .06, .08, .62, .04, trim, 4, angle=m.pi / 4, bevel=.01)
    # flanking soul-pylons
    for s in (-1, 1):
        box(s * 1.02, -.62, .32, .42, .5, .98, stone, painter=masonry(stone, .14, .14), sl=(.14, .14, .14), bevel=.02)
        box(s * 1.02, -.62, 1.3, .48, .56, .06, trim, bevel=.012)
        frustum(s * 1.0, -.62, 1.36, .29, .29, .58, .08, .08, steel, 4, None, m.pi / 4, painter=planks(steel, .1, 'z', .14), sl=(.1,))
        gem(s * 1.02, -.62, 1.9, .14, .36, cyan)
        for k in range(3):
            tusk((s * (1.02 + .18 * m.cos(k * 2.1)), -.62 + .18 * m.sin(k * 2.1), 1.72), (s * (1.02 + .3 * m.cos(k * 2.1)), -.62 + .3 * m.sin(k * 2.1), 1.95),
                 (s * (1.02 + .1 * m.cos(k * 2.1)), -.62 + .1 * m.sin(k * 2.1), 2.18), .035, bone)
        box(s * .52, -.9, .4, .12, .1, .62, cyan)
        # banded machinery stacks at the back
        frustum(s * .82, .61, 1.28, .33, .33, .73, .29, .29, stone, 10, painter=masonry(stone, .14, .12), sl=(.12,), bevel=.012)
        frustum(s * .82, .61, 2.0, .38, .38, .13, .38, .38, edge, 10, bevel=.012)
        for j in range(3):
            frustum(s * .82, .61, 1.4 + j * .18, .345, .345, .06, .345, .345, brass if j == 1 else edge, 10)
        smoke(s * .82, .61, 2.18, .9, '4f5a66')
        banner(s * .7, -.78, .62, red, .3, .46)
        for z in (.6, .92):
            box(s * 1.07, .1, z, .14, 1.23, .08, edge, bevel=.01)
    # roof: ribbed pyramid with the great soul crystal in a cage of bone
    frustum(0, .04, 1.28, 1.5, 1.04, .36, .85, .6, roof, 4, None, m.pi / 4, painter=ROOF, sl=(.07,))
    frustum(0, .1, 1.64, .61, .58, .4, .42, .42, steel, 8, painter=planks(steel, .1, 'u', .12), sl=(None, .1, .1), bevel=.015)
    jewel(0, .1, 2.38, .38, ice)
    jewel(0, .1, 2.38, .25, 'c8f6ff')
    for i in range(6):
        a = i * m.tau / 6
        tusk((.4 * m.cos(a), .1 + .4 * m.sin(a), 2.02), (.58 * m.cos(a), .1 + .58 * m.sin(a), 2.35), (.18 * m.cos(a), .1 + .18 * m.sin(a), 2.85), .06, bone)
    # bone carts at the door: the raw material
    box(-.95, -1.12, .06, .42, .26, .14, darkwood, painter=DWOOD, bevel=.01)
    for k in range(6):
        a = k * 1.1
        limb((-1.1 + .05 * k, -1.1 + .04 * m.sin(a), .22), (-.95 + .05 * k, -1.18 + .04 * m.cos(a), .3), .03, .025, bone, None, 5)
    skull(-.82, -1.1, .3, .8)
    wheel_x(-.72, -1.12, .12, .1, darkwood, wood, edge, None, 8, .04)
    wheel_x(-1.18, -1.12, .12, .1, darkwood, wood, edge, None, 8, .04)
    finish()


@model
def rail_workshop():  # Karrnath: lightning-rail workshop
    start('rail_workshop')
    karr_ground(1.06, .82, 42, scorch=[(0, -.7, .3)])
    foundation(w=1.1, d=.85)
    box(0, .15, .21, 1.25, 1.1, .62, stone, painter=MAS, sl=(.11, .2, .2), bevel=.02)
    box(0, .15, .83, 1.3, 1.15, .05, trim, bevel=.012)
    frustum(0, .15, .88, .76, .68, .36, .45, .45, roof, 4, angle=m.pi / 4, painter=ROOF, sl=(.07,))
    # big arched engine-shed door
    box(0, -.41, .21, .62, .04, .5, '161c24')
    for k in range(7):
        a = k * m.pi / 6
        box(.32 * m.cos(a), -.42, .62 + .12 * m.sin(a), .1, .05, .08, trim, bevel=.008)
    for x in (-.57, .57):  # pillars with coil-stacks
        pillar(x, -.35, .5)
        limb((x, -.25, .82), (x, -.25, 1.32), .11, .11, '5a3a34', None, 10, masonry('5a3a34', .08, .07))
        for k in range(3):
            limb((x, -.25, .95 + k * .12), (x, -.25, .99 + k * .12), .13, .13, brass, None, 10)
        limb((x, -.25, 1.32), (x, -.25, 1.41), .145, .145, trim, None, 10)
        gem(x, -.25, 1.41, .07, .14, cyan)
    for p, q in (((-.57, -.25, 1.5), (-.2, -.2, 1.42)), ((.57, -.25, 1.5), (.2, -.2, 1.42))):
        limb(p, q, .01, .01, 'bff8ff', None, 3)
    # the rails: sleepers, iron rails, conductor stones
    for k in range(7):
        box(0, -.25 - k * .12, .2, .7, .07, .03, darkwood, painter=DWOOD)
    for x in (-.22, .22):
        box(x, -.6, .23, .04, .8, .035, edge)
        limb((x, -.98, .48), (x, -1.03, .48), .11, .11, ice, None, 10)
        limb((x, -.92, .2), (x, -.98, .48), .05, .05, trim, None, 6)
    # half-built rail carriage on the tracks
    box(0, -.56, .3, .5, .42, .18, steel, bevel=.015, painter=planks(steel, .08), sl=(None, .08))
    box(0, -.56, .48, .4, .32, .05, dark, bevel=.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            limb((sx * .25, -.56 + sy * .13, .3), (sx * .29, -.56 + sy * .13, .3), .07, .07, dark, None, 10)
    jewel(0, -.56, .6, .07, cyan)
    # workbench and parts
    box(.82, .1, .2, .2, .5, .25, darkwood, painter=DWOOD, bevel=.008)
    for k in range(3):
        limb((.78, -.05 + k * .14, .47), (.86, -.05 + k * .14, .5), .03, .03, (brass, edge, cyan)[k], None, 6)
    banner(0, -.43, .72, red, .26, .2)
    jewel(0, .13, 1.27, .14, ice)
    finish()


@model
def bone_bastion():  # Karrnath defensive keep
    start('bone_bastion')
    karr_ground(1.15, .93, 43)
    foundation(w=1.15, d=.93)
    box(0, .15, .21, 1.16, 1.12, .99, stone, painter=MAS, sl=(.11, .2, .2), bevel=.02)
    box(0, .15, 1.2, 1.22, 1.18, .06, trim, bevel=.012)
    crenellations(0, .15, 1.26, 1.1, 1.06, trim, .11, .22)
    frustum(0, .15, 1.26, .62, .62, .6, .015, .015, roof, 4, angle=m.pi / 4, painter=ROOF, sl=(.07,))
    spike((0, .15, 1.86), (0, .15, 2.0), .02, gold, None, 4)
    for x in (-.72, .72):  # corner towers
        for y in (-.43, .65):
            box(x, y, .2, .3, .3, .92, stone, painter=masonry(stone, .1, .12), sl=(.12,), bevel=.015)
            box(x, y, 1.12, .37, .37, .09, trim, bevel=.012)
            frustum(x, y, 1.21, .24, .24, .5, .015, .015, roof, 4, angle=m.pi / 4, painter=ROOF, sl=(.06,))
            box(x, y - .16, .75, .05, .03, .14, cyan)
    # gate: bone-ribbed arch, portcullis, skull keystone
    box(0, -.45, .21, .56, .1, .66, '161c24')
    for k in range(4):
        box(-.18 + k * .12, -.51, .22, .025, .025, .6, edge)
    for x in (-.36, .36):
        tusk((x, -.53, .22), (x * .95, -.58, .9), (0, -.55, 1.08), .07, bone)
        banner(x * 1.55, -.65, .51, red)
    for k in range(5):
        spike((-.2 + k * .1, -.5, 1.02), (-.2 + k * .1, -.62, 1.06), .03, bone, None, 4)
    skull(0, -.58, .98, .9)
    jewel(0, -.56, 1.18, .09, ice)
    for k in range(3):  # spike rows on the walls
        spike((-.4 + k * .4, -.43, .55), (-.4 + k * .4, -.6, .5), .03, edge, None, 4) if k != 1 else None
    finish()


@model
def ledger_annex():  # Karrnath income: the war-treasury
    start('ledger_annex')
    karr_ground(.94, .86, 44)
    foundation(w=.94, d=.86)
    box(0, .1, .21, 1.04, 1.05, .67, stone, painter=MAS, sl=(.11, .2, .2), bevel=.02)
    box(0, .1, .88, 1.1, 1.1, .05, trim, bevel=.012)
    frustum(0, .1, .93, .69, .69, .3, .48, .48, roof, 4, angle=m.pi / 4, painter=ROOF, sl=(.07,))
    for x in (-.51, .51):
        pillar(x, -.35, .57)
    # columned portico and vault door
    box(0, -.47, .21, .58, .12, .06, trim, bevel=.01)
    for x in (-.24, -.08, .08, .24):
        limb((x, -.5, .27), (x, -.5, .65), .035, .03, trim, None, 8)
    box(0, -.52, .65, .62, .18, .07, trim, bevel=.01)
    frustum(0, -.52, .72, .31, .09, .1, .02, .09, trim, 4, angle=m.pi / 4)
    door(0, -.42, .23, .26, .4, steel)
    jewel(0, -.46, .44, .04, gold)
    for x in (-.37, .37):
        banner(x, -.48, .42, red, .16, .3)
    # the dome and crystal
    frustum(0, .1, 1.23, .29, .29, .13, .15, .15, trim, 10, bevel=.01)
    for k, (r0, r1, h) in enumerate(((.3, .27, .08), (.27, .2, .08), (.2, .08, .07))):
        frustum(0, .1, 1.08 + k * .08, r0, r0, h, r1, r1, brass, 12, painter=planks(brass, .06, 'u', .12))
    jewel(0, .1, 1.53, .24, ice)
    # coin sacks, strongbox and a ledger lectern
    for x, y in ((.62, -.58), (.72, -.44)):
        M.skin({'s': [(x, y, .2, .06), (x, y, .27, .075), (x, y, .34, .025)]}, cloth, lambda p, n: cloth if p.z < .33 else '8a6a3a', 1, None)
    box(-.65, -.55, .21, .2, .14, .12, darkwood, painter=DWOOD, bevel=.01)
    box(-.65, -.55, .33, .22, .16, .03, gold, bevel=.005)
    for k in range(4):
        frustum(.45 + k * .04, -.72 + .02 * (k % 2), .21, .028, .028, .015, .028, .028, molten, 6)
    finish()


@model
def hunter_camp():  # Talenta T1: hunters' lodge (A02 scale)
    start('hunter_camp')
    tal_ground(1.66, 1.22, .12, 45, n_rocks=8, n_tufts=16, dirt=[(0, -.6, .9), (.6, -.9, .4)])
    for s in (-1, 1):  # log frame and walls
        for y in (-.7, .7):
            limb((s * 1.03, y, .1), (s * 1.08, y, 1.14), .1, .08, wood, None, 8, planks(wood, .05, 'u'))
            for z in (.8, 1.02):
                limb((s * 1.05, y, z), (s * 1.05, y, z + .055), .125, .125, 'c8b48a', None, 8)
        for k in range(5):
            limb((s * 1.01, -.62, .2 + k * .15), (s * 1.01, .62, .2 + k * .15), .075, .075, wood if k % 2 else darkwood, None, 7)
        for i in range(4):
            stake(s * (.48 + i * .35), .66, .58, .06, wood if i % 2 else darkwood, None, .1)
    # stitched hide roof with ridge pole and ochre lashings
    def roofp(p, n):
        k = int((p.x + 2) * 3.2) + int((p.y + 2) * 2.3)
        c = (hide, shade(hide, .9), 'b88a4c', shade(hide, 1.08))[k % 4]
        return shade(c, .7) if abs((p.x * 3.2) % 1) < .06 else c
    ob = mesh([(-1.18, -.91, 1.0), (1.18, -.91, 1.0), (1.1, 0, 1.86), (-1.1, 0, 1.86), (-1.18, .91, 1.0), (1.18, .91, 1.0)], [(0, 1, 2, 3), (3, 2, 5, 4)], hide, None, roofp)
    M.slice(ob, None, .15, .15)
    for s in (-1, 1):
        limb((s * 1.22, -.94, 1), (s * 1.12, 0, 1.9), .065, .06, wood, None, 7)
        limb((s * 1.22, .94, 1), (s * 1.12, 0, 1.9), .065, .06, wood, None, 7)
        for x in (.45, .84):
            limb((s * x, -.92, 1.04), (s * x, 0, 1.89), .035, .035, wood, None, 5)
            limb((s * x, -.925, 1.02), (s * x, -.92, 1.06), .05, .05, clay, None, 5)
    limb((-1.22, 0, 1.9), (1.22, 0, 1.9), .065, .065, wood, None, 7)
    for s in (-1, 1):
        tusk((s * 1.24, 0, 1.9), (s * 1.45, -.05, 2.0), (s * 1.5, -.2, 2.2), .05)
    # clan banner pole
    limb((0, -1.25, .1), (0, -1.25, 2.2), .075, .065, wood, None, 8, planks(wood, .04, 'u'))
    M.flag(.4, -1.25, 2.08, .72, .48, '527451', tal_emblem, darkwood, .04)
    for k in range(3):
        feather(0, -1.27, 1.95 - k * .1, -.06, -.02, -.22, (feather_red, teal, cloth)[k], .04)
    # fire pit with spit, drying racks with hides and fish, trophy skull, spear rack
    for i in range(8):
        a = i * m.pi / 4
        M.rock(.58 + .2 * m.cos(a), -.92 + .2 * m.sin(a), .12, .06, '8a8478', i + 400)
    fire(.58, -.92, .13, 1.3)
    for sx in (-1, 1):
        limb((.58 + sx * .26, -.92, .1), (.58 + sx * .26, -.92, .5), .02, .02, darkwood, None, 4)
    limb((.28, -.92, .48), (.88, -.92, .48), .015, .015, edge, None, 4)
    M.skin({'r': [(.48, -.92, .48, .04), (.58, -.92, .48, .07), (.68, -.92, .48, .04)]}, '8a4a28', None, 1, None)
    for x in (-.9, -.4):
        limb((x, -.55, .1), (x, -.55, .9), .025, .025, wood, None, 4)
    limb((-.92, -.55, .86), (-.38, -.55, .86), .02, .02, wood, None, 4)
    mesh([(-.86, -.56, .84), (-.62, -.56, .84), (-.6, -.57, .4), (-.88, -.57, .44)], [(0, 1, 2, 3)], cloth, None, HIDEP(cloth))
    for k in range(3):
        x = -.56 + k * .06
        limb((x, -.55, .84), (x, -.55, .78), .004, .004, 'cdb48a', None, 3)
        M.skin({'f': [(x, -.55, .78, .015), (x, -.55, .7, .03, .012), (x, -.55, .6, .01)]}, '7a96a0', None, 1, None)
    for i in range(3):
        limb((-.85 + i * .22, -.75, .38), (-.88 + i * .22, -.88, .85), .06, .003, bone, None, 5)
    M.bone_skull(1.25, -.85, .3, .45, ivory, -1, None, horns=ivory)
    for k in range(4):
        limb((-1.3 + k * .05, -.2, .1), (-1.34 + k * .07, -.32, 1.0), .012, .012, wood, None, 3)
        spike((-1.34 + k * .07, -.32, 1.0), (-1.35 + k * .07, -.34, 1.1), .02, 'b3c4b6', None, 3)
    finish()


@model
def raptor_pen():  # Talenta T1: raptor riders
    start('raptor_pen')
    tal_ground(.92, .84, .08, 46, n_rocks=4, n_tufts=10, dirt=[(0, 0, .6)])
    for x in (-.85, .85):
        fence(x, -.62, x, .76)
    fence(-.85, .76, .85, .76, 7)
    fence(-.85, -.62, -.32, -.62, 3); fence(.32, -.62, .85, -.62, 3)
    tent(.42, .4, .36, .35, .69, hide, z=.08)
    for k in range(5):  # straw bedding
        M.rock(.3 + .08 * k, .1 + .04 * (k % 2), .07, .07, mix(sand, 'e0c070', k / 4), k + 500, .35)
    for x in (-.32, .32):  # bone-arched gate
        limb((x, -.62, .06), (x, -.62, .8), .09, .075, wood, None, 8, planks(wood, .04, 'u'))
        for z in (.3, .6):
            limb((x, -.62, z), (x, -.62, z + .05), .1, .1, 'c8b48a', None, 8)
    tusk((-.32, -.62, .8), (-.1, -.64, 1.05), (.32, -.62, .8), .065)
    skull(0, -.66, .9, .8, ivory)
    # water trough, feed bucket with bones
    frustum(-.43, .28, .02, .23, .22, .18, .21, .2, wood, 10, painter=planks(wood, .05, 'u'))
    frustum(-.43, .28, .2, .18, .17, .015, .18, .17, '6aa0b8', 10)
    frustum(-.55, -.2, .06, .08, .08, .12, .1, .1, darkwood, 8, painter=bands([darkwood, edge], 'z', .04, .06))
    for k in range(3):
        limb((-.57 + k * .03, -.2, .15), (-.52 + k * .03, -.24, .24), .015, .012, bone, None, 4)
    # a raptor curled up asleep in the pen
    body = M.tube([(.1, -.3, .16), (.05, -.1, .2), (-.15, -.05, .2), (-.3, -.2, .16), (-.28, -.38, .14), (-.1, -.45, .12)],
                  [.04, .1, .12, .09, .05, .02], '486c46', None, 10, 3,
                  lambda p, n: '8f9a59' if n.z < -.2 else ('405d3a' if int((p.x + 1) * 14) % 3 == 0 else '486c46'))
    M.skin({'h': [(.1, -.3, .16, .05), (.18, -.38, .14, .055, .045), (.27, -.45, .12, .035)]}, '486c46', None, 1, None)
    box(.17, -.43, .17, .02, .02, .015, '171d1b')
    for k in range(4):
        spike((.05 - k * .1, -.1 + .02 * k, .3), (.05 - k * .1, -.08 + .02 * k, .38), .03, 'c07845', None, 4)
    finish()


@model
def beast_enclosure():  # Talenta T2: horncrest chargers
    start('beast_enclosure')
    tal_ground(1.05, .9, .08, 47, n_rocks=5, n_tufts=12, dirt=[(0, 0, .7)])
    for x in (-1, 1):
        fence(x, -.64, x, .83, 6)
        for y in (-.64, .83):
            tusk((x, y, .05), (x * .78, y, .9), (x * .25, y, 1.22), .09)
    fence(-1, .83, 1, .83, 7)
    tent(0, .5, .76, .32, 1.14, cloth, z=.08)
    M.flag(0, .17, .9, .5, .3, feather_red, tal_emblem, darkwood, .015)
    for x in (-.7, .7):  # gate ribs with hide shields
        tusk((x, -.65, .03), (x * .8, -.65, .85), (x * .28, -.65, 1.15), .085)
        limb((x, -.71, .62), (x, -.75, .62), .13, .13, hide, None, 12, lambda p, n: feather_red if m.hypot(p.x - x, p.z - .62) > .1 else hide)
        limb((x, -.75, .62), (x, -.77, .62), .05, .05, jade, None, 8)
    for x in (-.46, .46):
        limb((x, -.65, .06), (x, -.65, .86), .055, .055, wood, None, 6)
    # chain post, hay bales and a giant feed bowl
    limb((.55, -.1, .06), (.55, -.1, .7), .06, .055, darkwood, None, 8)
    chain((.55, -.1, .6), (.3, -.3, .1), 6, .018, edge)
    for x, y in ((-.62, .05), (-.5, -.22)):
        box(x, y, .06, .28, .18, .16, 'd8b060', painter=planks('d8b060', .03, 'u', .2), bevel=.02)
        box(x, y - .095, .1, .29, .01, .02, darkwood)
    frustum(.15, -.3, .06, .14, .14, .08, .2, .2, clay, 10, painter=bands([clay, shade(clay, .7)], 'z', .03, .06))
    for k in range(3):
        limb((.08 + k * .07, -.3, .14), (.12 + k * .07, -.36, .2), .02, .015, bone, None, 4)
    finish()


@model
def spirit_lodge():  # Talenta T2: shamans
    start('spirit_lodge')
    tal_ground(.82, .72, .1, 48, n_rocks=3, n_tufts=10, dirt=[(0, -.5, .3)])
    frustum(0, 0, .09, .77, .68, .06, .74, .66, wood, 12, painter=planks(wood, .06, 'u'))
    # painted wall band: spirit-animal glyph pattern
    def wallp(p, n):
        a = m.atan2(p.y, p.x)
        k = int((a + m.pi) / m.tau * 24)
        if .3 < p.z < .4:
            return (teal, cloth)[k % 2]
        if .22 < p.z < .25 or .45 < p.z < .48:
            return feather_red
        return hide
    frustum(0, 0, .15, .68, .61, .43, .6, .54, hide, 24, painter=wallp, sl=(.035,))
    frustum(0, 0, .58, .8, .73, .62, .08, .08, cloth, 12, painter=HIDEP(cloth), sl=(.07,))
    for i in range(12):
        a = m.tau * i / 12; x, y = m.cos(a), m.sin(a)
        limb((.79 * x, .72 * y, .57), (.06 * x, .06 * y, 1.32), .03, .022, darkwood, None, 5)
    for i in range(6):  # feather fringe at the eaves
        a = m.tau * i / 6 + .3
        feather(.8 * m.cos(a), .73 * m.sin(a), .58, .05 * m.cos(a), .05 * m.sin(a), -.2, (teal, feather_red, cloth)[i % 3], .04)
    # entrance: tusk arch and door flap
    for x in (-.32, .32):
        tusk((x, -.62, .12), (x * .85, -.68, .62), (x * .25, -.66, .9), .07)
    box(0, -.62, .12, .32, .05, .46, darkwood, painter=DWOOD)
    mesh([(-.14, -.66, .58), (.14, -.66, .58), (.12, -.67, .18), (-.12, -.67, .18)], [(0, 1, 2, 3)], feather_red, None, bands([feather_red, cloth], 'z', .06))
    # spirit pole crowning the smoke hole: horns, jade charms, floating spirit wisps
    limb((0, 0, 1.18), (0, 0, 1.6), .05, .02, wood, None, 6)
    for s in (-1, 1):
        tusk((0, 0, 1.43), (s * .2, 0, 1.52), (s * .36, -.02, 1.62), .05)
        jewel(s * .22, -.04, 1.48, .065, '63b69b')
    smoke(0, .05, 1.42, .6, '9a9890')
    for i in range(3):
        a = i * m.tau / 3 + .4
        jewel(.95 * m.cos(a) * .55, .9 * m.sin(a) * .55, 1.0 + .12 * i, .04, '9cf0c8')
    # drum and spirit totems
    frustum(.55, -.5, .09, .1, .1, .16, .11, .11, clay, 10, painter=bands([clay, ivory], 'z', .04, .09))
    frustum(.55, -.5, .25, .11, .11, .02, .11, .11, cloth, 10)
    for x in (-.62,):
        limb((x, -.45, .08), (x, -.45, .82), .05, .045, wood, None, 8, planks(wood, .04, 'u'))
        for k, c in enumerate((feather_red, teal)):
            limb((x, -.45, .4 + k * .15), (x, -.45, .44 + k * .15), .06, .06, c, None, 8)
        M.bone_skull(x, -.47, .82, .32, ivory, -1, None)
    finish()
