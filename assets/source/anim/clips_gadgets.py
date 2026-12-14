from animlib import sin, cos, beat, ramp


def machine(a, n, f, d, t, h, K):
    q = beat(f, 0, h, d)
    if n in ("deploy", "expire", "spawn") and a != "arcbolt_drone":
        K(
            "size",
            1 - 0.999 * ramp(f, 1, d)
            if n == "expire"
            else 0.2 + 0.8 * ramp(f, 0, d * 0.65) + 0.08 * beat(f, d * 0.4, d * 0.7, d),
        )
    if a == "arcbolt_turret":
        K(
            "head",
            5 * sin(t)
            if n == "idle"
            else -23 * beat(f, 0, 3, 12)
            if n == "attack"
            else 46 * q,
        )
    elif a == "shield_projector":
        K(
            "core",
            12 * q if n != "idle" else 4 * sin(t),
            0,
            360 * (f / d if n == "idle" else ramp(f, 0, d)),
        )
    else:
        move = n in ("idle", "run", "repair")
        fall = ramp(f, 1, 18) if n == "death" else 0
        K(
            "height",
            0.055 * sin(t)
            if move
            else -0.42 * fall
            + (0.36 if a == "arcbolt_drone" else -0.26) * (1 - ramp(f, 0, d))
            if n == "spawn"
            else -0.42 * fall,
        )
        K(
            "body",
            (15 if n == "run" else 21 if n == "repair" else 0) + 4 * sin(t),
            6 * sin(2 * t),
            180 * fall,
        )
        for side, i in [("L", 1), ("R", -1)]:
            K(
                "pod." + side,
                -36 * beat(f, 6 - i, 8 - i, 15 - i)
                if n == "attack"
                else -12
                if n == "run"
                else 0,
                i * (18 * sin(t) if n == "repair" else 8 * sin(t * i)),
            )
