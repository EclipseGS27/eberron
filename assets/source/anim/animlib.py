"""Coordinates are Blender armature axes in degrees, before parent motion."""

from math import sin, cos, tau


def ramp(t, a, b):
    x = max(0, min(1, (t - a) / (b - a)))
    return x * x * (3 - 2 * x)


def beat(t, start, peak, end, hold=0):
    return ramp(t, start, peak) * (1 - ramp(t, peak + hold, end))


def frame(e):
    return e["frame"] if isinstance(e, dict) else e


def sample(asset, name, c, f):
    from clips_heroes import person
    from clips_gadgets import machine
    from clips_talenta import beast
    from clips_karrnath import building

    d = c["frames"]
    events = c.get("events", {})
    peak = next(
        (
            frame(v)
            for k, v in events.items()
            if k not in ("windup", "recover", "footstep_l", "footstep_r")
        ),
        d // 2,
    )
    phase = tau * f / d
    p = {}

    def key(b, x=0, y=0, z=0):
        p[b] = (x, y, z)

    args = (asset, name, f, d, phase, peak, key)
    if "drone" in asset or asset in ("arcbolt_turret", "shield_projector"):
        machine(*args)
    elif asset in ("griffon", "horncrest_charger", "raptor_scout"):
        beast(*args)
    elif asset in (
        "aaren",
        "ruehnar",
        "undying_legionary",
        "augmented_death_knight",
        "clanspear",
    ):
        person(*args)
    else:
        building(*args)
    return p
