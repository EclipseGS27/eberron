from animlib import sin, beat, ramp

# Pivot, then a selector for complete procedural mesh parts (centroids).
parts = {
    "ossuary_forge": ((0, 0.1, 2.04), lambda x, y, z: z > 2 and abs(x) < 0.5),
    "hunter_camp": ((0, -1.25, 2), lambda x, y, z: y < -1.2 and x > 0.1),
    "rail_workshop": (
        (0, -0.42, 0.96),
        lambda x, y, z: abs(x) < 0.02 and -0.46 < y < -0.41 and 0.6 < z < 0.94,
    ),
    "bone_bastion": (
        (0, -0.5, 1.10),
        lambda x, y, z: abs(x) < 0.02 and -0.51 < y < -0.49 and z > 1,
    ),
    "ledger_annex": ((0, 0.1, 1.53), lambda x, y, z: z > 1.36),
    "raptor_pen": (
        (-0.85, -0.62, 0.1),
        lambda x, y, z: abs(y + 0.62) < 0.02 and x < -0.31,
    ),
    "beast_enclosure": (
        (-0.7, -0.65, 0.1),
        lambda x, y, z: y < -0.63 and -0.8 < x < -0.1,
    ),
    "spirit_lodge": ((0, 0, 1.18), lambda x, y, z: z > 1.3),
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
    "ossuary_forge": (
        (0.82, 0.61, 1.2),
        lambda x, y, z: abs(abs(x) - 0.82) < 0.02 and y > 0.59 and z > 1.25,
    ),
    "bone_bastion": (
        (0.36, -0.52, 0.28),
        lambda x, y, z: abs(y + 0.52) < 0.01 and 0.08 < abs(x) < 0.34,
    ),
    "rail_workshop": (
        (0.22, 0.17, 0.45),
        lambda x, y, z: abs(abs(x) - 0.22) < 0.01 and abs(z - 0.45) < 0.01 and y < 0,
    ),
}
