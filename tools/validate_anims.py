"""Run with Python 3.10+ from any directory."""

import json, sys, math
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "assets"
src = root / "source/anim"
sys.path.insert(0, str(src))
from glb import read, values
from animlib import frame


def load(p):
    return json.loads(p.read_text())


spec = load(src / "spec.json")
baseline = load(src / "baseline.json")
data = load(root / "animation/clips.json")
man = {}
# The game ships Batch C04's rebuilds of the A02-A04 models, animated with B01 by Batch_C04/build.py.
for path in root.glob("source/Batch_C04/manifest.json"):
    r = load(path)
    man.update(r if isinstance(r, dict) else {Path(v["file"]).stem: v for v in r})


def check(a):
    path = root / "models" / f"{a}.glb"
    doc, buf = read(path)
    names = [x["name"] for x in doc["nodes"]]
    joints = {names[j] for j in doc["skins"][0]["joints"]}
    size, old = baseline[a]
    extra = {
        "aaren": ["hand.L", "hand.R", "pack"],
        "ruehnar": ["hand.L", "hand.R", "weapon.R"],
    }
    for structure in ("ossuary_forge", "bone_bastion", "rail_workshop"):
        extra[structure] = ["base", "detail", "lever.L", "lever.R"]
    assert joints == set(old + extra.get(a, [] if old else ["base", "detail"])), joints
    assert len(joints) <= (
        20 if a in ("aaren", "ruehnar", "griffon") else 16 if len(old) > 5 else 5
    )
    row = man[a]
    # The C04 rebuilds are several times A's size by design (Batch_C04/README.md), so only the hard cap applies.
    assert row["bytes"] == path.stat().st_size <= 1200000, "size"
    prim = doc["meshes"][0]["primitives"][0]
    assert doc["accessors"][prim["indices"]]["count"] == row["triangles"] * 3, (
        "triangles"
    )
    assert "WEIGHTS_1" not in prim["attributes"]
    clips = data["assets"][a]["clips"]
    assert (
        sorted(c["name"] for c in doc["animations"])
        == sorted(row["animations"])
        == sorted(clips)
        == sorted(spec[a])
    ), "clip list"
    poses = {}
    for anim in doc["animations"]:
        n = anim["name"]
        c = clips[n]
        assert {k: v for k, v in c.items() if k != "strideLength"} == spec[a][n], n
        if n in ("run", "sprint", "charge", "fly", "spear_run"):
            assert c["strideLength"] > 0, n
        for e in c.get("events", {}).values():
            assert 0 <= frame(e) < c["frames"] and (
                not isinstance(e, dict) or e["bone"] in joints
            ), n
        if n in ("attack", "attack_b", "spear_attack", "spear_attack_b"):
            interval = {
                "augmented_death_knight": 42,
                "horncrest_charger": 42,
                "raptor_scout": 27,
                "arcbolt_drone": 27,
            }.get(a, 30)
            ev = c["events"]
            assert (
                c["frames"] <= interval
                and frame(ev.get("impact", ev.get("release"))) <= 0.45 * interval
            ), n
        poses[n] = {}
        for ch in anim["channels"]:
            tr = ch["target"]
            i = tr["node"]
            k = tr["path"]
            b = names[i]
            sm = anim["samplers"][ch["sampler"]]
            times = values(doc, buf, sm["input"])
            v = values(doc, buf, sm["output"])
            assert (
                len(times) == len(v)
                and abs((times[-1][0] - times[0][0]) * 30 - c["frames"]) < 0.01
            ), (n, b, times[-1])
            assert (
                b in joints
                and b != "aim"
                and all(math.isfinite(x) for vec in v for x in vec)
            )
            if k == "translation":
                assert (
                    b in ("root", "body")
                    and max(abs(u[j] - v[0][j]) for u in v for j in (0, 2)) < 0.005
                ), (n, b, k)
            elif k == "scale":
                assert b in ("base", "body") and n in ("deploy", "expire", "spawn"), (
                    n,
                    b,
                    k,
                )
            else:
                assert k == "rotation"
                poses[n][i] = (v[0], v[-1])
            if c["loop"]:
                assert (
                    dot(v[0], v[-1]) >= 0.9999
                    if k == "rotation"
                    else max(abs(x - y) for x, y in zip(v[0], v[-1])) < 0.001
                ), (n, b, "seam")
    for n, c in clips.items():
        if c["loop"]:
            continue
        for end in (0, 1):
            if (not end and n in ("spawn", "deploy")) or (
                end and n in ("death", "expire", "despawn")
            ):
                continue
            ref = "spear_idle" if n.startswith("spear_") else "idle"
            if end:
                ref = {
                    "takeoff": "fly",
                    "spear_end": "idle",
                    "cast_r": "spear_idle" if a == "ruehnar" else "idle",
                }.get(n, ref)
            for i in poses[n].keys() | poses[ref].keys():
                default = [doc["nodes"][i].get("rotation", [0, 0, 0, 1])] * 2
                assert dot(
                    poses[n].get(i, default)[end], poses[ref].get(i, default)[0]
                ) >= math.cos(math.radians(5)), (n, end, names[i], ref)


def dot(x, y):
    return abs(sum(a * b for a, b in zip(x, y)))


if __name__ == "__main__":
    assert (
        set(spec) == set(data["assets"]) == set(baseline) and data["meta"]["fps"] == 30
    )
    failures = 0
    print("Model                     Clips  Result")
    for a in sorted(spec):
        try:
            check(a)
            result = "OK"
        except Exception as e:
            result = f"FAIL {e!r}"
            failures += 1
        print(f"{a:26} {len(spec[a]):3}  {result}")
    sys.exit(bool(failures))
