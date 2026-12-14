from animlib import sin, cos, beat, ramp, tau


def beast(a, n, f, d, t, h, K):
    bird = a == "griffon"
    raptor = a == "raptor_scout"
    q = beat(f, 0, h, d)
    s = sin(t)
    if n == "idle":
        K(
            "head",
            -12 * beat(f, 31, 39, 50),
            0,
            22 * (beat(f, 6, 10, 27) - beat(f, 32, 36, 55)) if raptor else 16 * s,
        )
        K("tail1" if raptor else "tail", 0, 0, 18 * s)
        K("height", 0.09 * beat(f, 37, 41, 46) if raptor else 0.018 * s)
        K("front.L", -27 * beat(f, 37, 44, 51))
        for i in (-1, 1):
            K("wing." + ("L" if i > 0 else "R"), 0, i * 6 * s)
    elif n in ("run", "charge"):
        charge = n == "charge"
        K("neck", 28 if charge else 6 * sin(2 * t))
        K("height", -0.06 * cos(2 * t))
        K("tail1" if raptor else "tail", 9 * s, 0, 18 * s)
        for i, side in [(1, "L"), (-1, "R")]:
            for leg, lower, j in (
                [("thigh", "shin", 1)]
                if raptor
                else [("front", "frontlower", 1), ("hind", "hindlower", -1)]
            ):
                u = (
                    t
                    + (0 if i == 1 else 0.8 if charge else tau / 2)
                    + (0 if j == 1 else tau / 2)
                )
                K(leg + "." + side, -(45 if charge or raptor else 30) * cos(u))
                K(lower + "." + side, 42 * max(0, -sin(u)))
    elif n == "death":
        x = ramp(f, 3, h)
        K("height", -0.54 * x)
        K("root", 15 * q, 86 * x)
        K("neck", 34 * x)
        K("front.L", -70 * q)
        K("thigh.L", 46 * beat(f, h - 4, h + 2, d))
    elif n in ("attack", "strike"):
        w = beat(f, 0, h * 0.6, h)
        K("root", -19 * w + 12 * q)
        K("neck", -28 * w + 31 * q)
        K("head", -36 * q)
        K("jaw", 39 * q)
        K("front.R", -48 * q)
    elif not bird:
        K("height", -0.2 * (1 - ramp(f, 0, d)) + 0.12 * q)
        K("neck", -31 * q)
        K("front.L", -45 * q)
    else:
        air = n == "fly"
        dive = n == "dive"
        flap = (
            sin(t)
            if air
            else beat(f, 17, 22, 34) - beat(f, 0, 10, 22)
            if dive
            else sin(t) * q
        )
        K(
            "height",
            0.06 * s
            if air
            else 0.95 * (1 - ramp(f, 0, d))
            if n == "spawn"
            else 0.95 * ramp(f, 0, d)
            if n == "despawn"
            else -0.22 * q,
        )
        K("root", 38 * beat(f, 0, 16, 25) if dive else -16 * flap)
        for i, side in [(1, "L"), (-1, "R")]:
            K("wing." + side, 0, 52 * i * flap)
            K("wingtip." + side, 0, 36 * i * (sin(t - tau / 10) if air else flap))
            K("front." + side, -68 * q if dive else -28 * flap)
            K("hind." + side, 29 * flap)
            if n == "takeoff":
                K(
                    "wingtip." + side,
                    0,
                    36 * i * (flap - sin(tau / 10) * ramp(f, 13, d)),
                )
