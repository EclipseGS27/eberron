from math import asin, sin as sine, radians, degrees
from animlib import sin, cos, beat, ramp


def person(a, n, f, d, t, h, K):
    rue = a == "ruehnar"
    hero = rue or a == "aaren"
    heavy = a == "augmented_death_knight"
    clan = a == "clanspear"
    torso, leg, fore = (
        ("spine", "thigh", "forearm") if hero else ("chest", "leg", "fore")
    )
    guard = float(n.startswith("spear_"))
    if n == "spear_end":
        guard = 1 - ramp(f, 1, d)
    if rue and n == "cast_r":
        guard = ramp(f, 19, d)
    K("weapon.R", 82 * guard)
    K("arm.R", -10 * guard, -16 * guard)
    K("arm.L", -36 * guard, 32 * guard)
    K("forearm.L", -23 * guard)
    K("height", -0.08 * guard)
    K(torso, 10 * guard)
    for side in ("L", "R"):
        K(leg + "." + side, -24 * guard)
        K("shin." + side, 46 * guard)
    s = sin(t)
    if n in ("idle", "spear_idle"):
        K(torso, 10 * guard + (2 if heavy else 3) * s, 2 * s, 4 * s if clan else 0)
        K(
            "head",
            -3 * s,
            0,
            (14 * s if clan else 12 * beat(f, 36, 40, 49) if not hero else 6 * s),
        )
        if hero:
            q = 1 - cos(t)
            K("forearm.L", -23 * guard - (10 * sin(2 * t) if rue else 20 * q))
            if not rue:
                K("head", 10 * q, 0, 12 * q)
    elif n in ("run", "sprint", "spear_run"):
        lean = (
            22
            if guard or n == "sprint"
            else 15
            if clan
            else 12
            if hero
            else 6
            if heavy
            else 3
        )
        K(torso, lean, 0, 6 * cos(t))
        K(
            "height",
            -0.05 * guard
            - (0.045 if heavy else 0.03) * cos(2 * t)
            + (0.04 if clan else 0) * s * s,
        )
        for side, i in (("L", 1), ("R", -1)):
            swing = i * cos(t)
            angle = 42 if clan or hero else 31
            stride = (
                degrees(
                    asin(
                        sine(radians(angle))
                        * (1 - 4 * ((f / d + (0 if i == 1 else 0.5)) % 1))
                    )
                )
                if i * s >= 0 and abs(s) > 1e-7
                else angle * swing
            )
            K(leg + "." + side, -stride - 6)
            K("shin." + side, 12 + max(0, -i * s) * (65 if hero or clan else 38))
            if not (rue and i < 0 or clan and i > 0):
                K("arm." + side, (30 if hero or clan else 10) * swing - 25 * guard)
                if hero:
                    K(fore + "." + side, -24 - 10 * i)
        if rue:
            K("weapon.R", 65 if guard else 16)
        if clan:
            K("fore.L", 12)
    elif n == "death":
        fall = ramp(f, h * 0.38, h)
        kneel = ramp(f, 2, h * 0.62)
        K(
            "height",
            -(0.68 if hero else 0.52) * (0.58 * kneel + 0.42 * fall)
            + 0.04 * beat(f, h, h + 2, d),
        )
        K("root", (-83 if clan else 87) * fall, -32 * fall if hero else 0)
        K(torso, 20 * kneel - 15 * fall)
        K("head", 25 * ramp(f, h - 4, h + 2))
        for side in ("L", "R"):
            K(leg + "." + side, -50 * kneel + 46 * fall)
            K("shin." + side, 98 * kneel - 88 * fall)
            K("arm." + side, -42 * fall, 32 * fall * (1 if side == "L" else -1))
    elif n == "spawn":
        q = 1 - ramp(f, 0, d * 0.82)
        K("height", -0.22 * q + (0.17 if clan else 0.04) * beat(f, 1, d * 0.55, d))
        K(torso, 28 * q)
        K("head", 22 * (1 - ramp(f, d * 0.55, d * 0.7)))
        K("arm.L", (-90 if clan else -43) * beat(f, 0, d * 0.6, d))
        K("weapon.R", -48 * q)
        for side in ("L", "R"):
            K(leg + "." + side, -46 * q)
            K("shin." + side, 88 * q)
    elif n == "channel":
        K("arm.L", -72 + 6 * s, 16)
        K("hand.L", -12 * sin(2 * t))
    elif n == "stun":
        K(torso, 25 + 5 * s)
        K("head", 24, 18 * s)
    elif n == "hit":
        K(torso, -22 * beat(f, 0, 3, d), 9 * beat(f, 0, 3, d))
    else:
        wind = beat(f, 0, max(1, h - 4), h)
        q = beat(f, max(0, h - 5), h, d, 3)
        if n == "victory":
            K("arm.R" if rue else "arm.L", -136 * q)
            K(torso, 25 * beat(f, h, d - 8, d))
        elif n == "shield":
            K("arm.R", -43 * q, -18 * q)
            K(torso, 13 * q, 0, 24 * q)
        elif n == "spear_end":
            pass
        elif n.startswith("spear_"):
            K(torso, 10 + 18 * q, 0, 32 * wind - 34 * q)
            K("arm.R", -10 + 22 * wind - 62 * q, -16 + 16 * q)
            K(
                "weapon.R",
                82 + 44 * q - 22 * wind,
                0,
                270 * beat(f, 3, 16, d) if n == "spear_q" else 0,
            )
            if n.endswith("_b"):
                K("weapon.R", 82 + 20 * wind - 22 * q, 34 * q)
        elif n == "attack" and not hero:
            K(torso, -15 * wind + 24 * q, 0, -24 * wind + 26 * q)
            K(
                "arm.L",
                (24 if clan else -152 if heavy else -124) * wind - 56 * q,
                15 * wind,
            )
            K("fore.L", (-8 if clan else -36) * wind + (118 if clan else 112) * q)
            K("height", -0.09 * q)
        elif n == "cast_r":
            K(
                "arm.R",
                (-145 * beat(f, 0, 7, 26, 12) if rue else -145 * q) - 10 * guard,
                -36 * q - 16 * guard,
            )
            if rue:
                K("weapon.R", 82 * guard, 360 * ramp(f, 6, 24))
            else:
                K("arm.L", -145 * q, 36 * q)
                K("pack", 0, 0, 360 * ramp(f, 5, d))
                K("height", -0.18 * wind + 0.05 * q)
        elif n == "cast_e":
            K("arm.R", -68 * q - 105 * wind, -24 * wind)
            if rue:
                K("weapon.R", 158 * q)
            else:
                K("forearm.R", -97 * wind)
        elif not rue and n in ("cast_q", "cast_w"):
            low = n == "cast_w"
            K("arm.R", 42 * wind - (82 if not low else 22) * q, -25 * q)
            K(torso, (54 if low else 16) * q)
            if low:
                K("height", -0.34 * q)
                K("thigh.L", -76 * q)
                K("shin.R", 103 * q)
        else:
            sweep = rue and n == "cast_q"
            K("arm.L", -85 * q + 22 * wind, 76 * q - 42 * wind if sweep else 14 * q)
            K("forearm.L", -44 * wind + 12 * q)
            K("hand.L", 36 * q - 28 * wind if rue else -18 * q)
            K("arm.R", 27 * q if not rue else -8 * q)
            K(torso, 12 * q, 0, (-38 if sweep else -14) * q)
            K("head", -22 * q if sweep else -8 * q)
            if rue and n == "cast_w":
                K("weapon.R", 32 * q)
