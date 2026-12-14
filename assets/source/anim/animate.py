from pathlib import Path
import json, runpy, sys, argparse
import bpy
from mathutils import Vector, Euler
from math import radians

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from animlib import sample
from glb import compact
from clips_karrnath import parts, mechanisms

assets = here.parents[1]
spec = json.loads((here / "spec.json").read_text())


def structure(a, objects, bones):
    pivot, select = parts[a]
    count = 0
    extra = {}
    for i, (o, _) in enumerate(objects):
        center = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        moving = select(*center)
        if a in mechanisms:
            (x, y, z), selected = mechanisms[a]
            if selected(*center):
                side = 1 if center.x > 0 else -1
                name = "lever.L" if side > 0 else "lever.R"
                extra[name] = ((x * side, y, z), (x * side, y, z + 0.15), "base")
                objects[i] = (o, name)
                continue
        count += moving
        objects[i] = (o, "detail" if moving else "base")
    assert count, a
    bones(
        {
            "base": ((0, 0, 0), (0, 0, 0.1), None),
            **extra,
            "detail": (pivot, Vector(pivot) + Vector((0, 0, 0.2)), "base"),
        }
    )


def smooth(obj, rig, weights):
    for i, name in enumerate(weights):
        if name.split(".")[0] not in ("forearm", "arm", "thigh", "shin"):
            continue
        bone = rig.data.bones[name]
        dist = (obj.data.vertices[i].co - bone.head_local).length
        if dist < 0.14:
            w = min(0.48, (0.14 - dist) * 6)
            obj.vertex_groups[name].add([i], 1 - w, "REPLACE")
            obj.vertex_groups[bone.parent.name].add([i], w, "REPLACE")


def bake(a, rig):
    if args.asset and args.asset != a:
        return
    print("BAKING", a, flush=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start = 0
    bones = rig.pose.bones
    root = next(b for b in bones if not b.parent)
    basis = {b.name: b.bone.matrix_local.to_quaternion() for b in bones}
    for name, c in spec[a].items():
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        d = c["frames"]
        poses = [sample(a, name, c, f) for f in range(d + 1)]
        if c["loop"]:
            poses[-1] = poses[0]
        keys = set().union(*poses)
        for f, pose in enumerate(poses):
            for k in sorted(keys):
                if k in bones:
                    b = bones[k]
                    b.rotation_mode = "QUATERNION"
                    r = Euler(
                        tuple(map(radians, pose.get(k, (0, 0, 0))))
                    ).to_quaternion()
                    b.rotation_quaternion = basis[k].inverted() @ r @ basis[k]
                    b.keyframe_insert("rotation_quaternion", frame=f)
            if "height" in keys:
                root.location = basis[root.name].inverted() @ Vector(
                    (0, 0, pose["height"][0])
                )
                root.keyframe_insert("location", frame=f)
            if "size" in keys:
                root.scale = (pose["size"][0],) * 3
                root.keyframe_insert("scale", frame=f)
        for curve in act.fcurves:
            for pt in curve.keyframe_points:
                pt.handle_left_type = pt.handle_right_type = "AUTO_CLAMPED"
        if name in ("run", "charge", "sprint", "spear_run", "fly"):
            foot = next(
                (
                    bones.get(k + ".L")
                    for k in ("foot", "shin", "frontlower")
                    if k + ".L" in bones
                ),
                None,
            )
            if foot and name != "fly":
                scene.frame_set(0)
                front = foot.tail.y
                scene.frame_set(d // 2)
                c["strideLength"] = round(2 * abs(front - foot.tail.y), 4)
            else:
                c["strideLength"] = round(d / 30 * (4.4 if name == "fly" else 3.4), 4)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, act)
        track.mute = True
        for b in bones:
            b.location = (0, 0, 0)
            b.rotation_quaternion = (1, 0, 0, 0)
            b.scale = (1, 1, 1)
    for tr in rig.animation_data.nla_tracks:
        tr.mute = False
    scene.frame_set(0)
    path = assets / "models" / f"{a}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_animation_mode="NLA_TRACKS",
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
    )
    compact(path)
    data["assets"][a] = {"clips": spec[a]}


if __name__ == "__main__":
    sys.modules["animate"] = sys.modules[__name__]
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--all", action="store_true")
    group.add_argument("--asset", choices=spec)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    file = assets / "animation/clips.json"
    data = (
        json.loads(file.read_text())
        if args.asset and file.exists()
        else dict(
            meta=dict(
                fps=30,
                worldScaleAssumed=1,
                generator="assets/source/anim/animate.py",
                version="B01",
            ),
            assets={},
        )
    )
    for folder in sorted(here.parent.glob("Batch_A0[234]")):
        manifest = folder / "manifest.json"
        rows = json.loads(manifest.read_text())
        entries = (
            {Path(r["file"]).stem: r for r in rows} if isinstance(rows, list) else rows
        )
        if args.asset and args.asset not in entries:
            continue
        for script in sorted(folder.glob("build*.py")):
            runpy.run_path(str(script))
        for a, row in entries.items():
            if args.asset and args.asset != a:
                continue
            row["animations"] = list(spec[a])
            row["bytes"] = (assets / "models" / row["file"]).stat().st_size
        manifest.write_text(json.dumps(rows, indent=2) + "\n")
    file.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")
