from animlib import sin, beat, ramp

# Pivot, then a selector for complete procedural mesh parts (centroids), for the C04 rebuilds
# (assets/source/Batch_C04/models_buildings.py). Moving parts follow ANIMATION_DESIGN.md section 6.7.
parts = {
    # the great soul crystal and its bone cage on the roof
    "ossuary_forge": ((0, 0.1, 2.04), lambda x, y, z: z > 2 and abs(x) < 0.7),
    # the clan flag on the banner pole, hinged at the pole
    "hunter_camp": ((0, -1.25, 2.08), lambda x, y, z: y < -1.2 and x > 0.1),
    # the red banner over the engine-shed door, hung from its crossbar
    "rail_workshop": (
        (0, -0.44, 0.93),
        lambda x, y, z: abs(y + 0.44) < 0.012 and abs(x) < 0.25 and z > 0.75,
    ),
    # the ice jewel above the gate's skull keystone
    "bone_bastion": (
        (0, -0.56, 1.18),
        lambda x, y, z: abs(x) < 0.02 and abs(y + 0.56) < 0.02 and z > 1.1,
    ),
    # the vault's crystal on the dome
    "ledger_annex": ((0, 0.1, 1.53), lambda x, y, z: z > 1.36 and abs(x) < 0.3),
    # the front-left fence section, swinging from the corner post (the gate jamb stays)
    "raptor_pen": (
        (-0.85, -0.62, 0.1),
        lambda x, y, z: abs(y + 0.62) < 0.03 and x < -0.36,
    ),
    # the left gate rib with its hide shield and post
    "beast_enclosure": (
        (-0.7, -0.65, 0.1),
        lambda x, y, z: y < -0.645 and -0.8 < x < -0.1,
    ),
    # the spirit pole over the smoke hole, with its horns and jade charms
    "spirit_lodge": ((0, 0, 1.18), lambda x, y, z: z > 1.3 and (x * x + y * y) < 0.25),
}


def building(a, n, f, d, t, h, K):
    idle = n == "idle"
    q = sin(t) if idle else beat(f, 2, 18, d)
    if not idle and a in mechanisms:
        for i, side in [(1, "L"), (-1, "R")]:
            K(
                "lever." + side,
                -18 * q if a == "rail_workshop" else 0,
                i
                * q
                * (39 if a == "bone_bastion" else 10 if a == "ossuary_forge" else 0),
            )
    if a in ("ledger_annex", "ossuary_forge", "bone_bastion"):
        K("detail", 4 * q, 0, 360 * f / d if idle else 720 * ramp(f, 0, d))
    elif a in ("beast_enclosure", "raptor_pen"):
        K("detail", 0, 0, (3 if idle else 68) * q)
    else:
        K("detail", (6 if idle else 24) * q, 0, (9 if idle else 32) * q)


# Additional production mechanisms. Positive and negative sides pivot independently.
mechanisms = {
    # the banded machinery stacks at the back jolt
    "ossuary_forge": (
        (0.82, 0.61, 1.28),
        lambda x, y, z: abs(abs(x) - 0.82) < 0.05 and y > 0.55 and z > 1.25,
    ),
    # the portcullis bars flex open, each half from its side of the gate
    "bone_bastion": (
        (0.36, -0.51, 0.22),
        lambda x, y, z: abs(y + 0.51) < 0.01 and 0.03 < abs(x) < 0.3 and z < 0.9,
    ),
    # the conductor stones at the end of the rails tip forward
    "rail_workshop": (
        (0.22, -0.92, 0.2),
        lambda x, y, z: abs(abs(x) - 0.22) < 0.02 and y < -0.9,
    ),
}
