"""Blender (bpy 5.x) toolkit for Batch C02 creatures and constructs.

Techniques adapted from the blender-image-to-3d skill (majidmanzarpour/blender-game-skills, MIT):
skin-chain organic bodies with subdivision, joint pivots placed first, smooth weights on flesh and
rigid weights on armour, named looping actions on NLA tracks, GLB export and a round-trip check.
Output follows the A-batch contract: Z up, front -Y, one 'paint' material driven by vertex colour,
flat shading, origin at ground centre.
"""
import math as m
import os

import bpy  # noqa: E402  (bpy must be imported before bmesh)
import bmesh
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')


def lin(hexc):
    return tuple((int(hexc[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


class Model:
    def __init__(self, name):
        self.name = name
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.parts = []  # (object, weight_mode)  weight_mode: bone name | 'smooth' | dict
        self.bones = {}  # name -> (pivot, span_end, parent, side)

    # ---------------------------------------------------------------- geometry from raw verts/faces
    def mesh(self, verts, faces, color, bone=None, painter=None, grade=True):
        me = bpy.data.meshes.new('part')
        me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
        me.update()
        ob = bpy.data.objects.new('part', me)
        bpy.context.collection.objects.link(ob)
        self._paint(ob, color, painter, grade)
        self.parts.append((ob, bone))
        return ob

    def frustum(self, x, y, z, rx, ry, h, tx, ty, c, n=8, bone=None, angle=0, painter=None):
        vs = []
        for zz, u, v in [(z, rx, ry), (z + h, tx, ty)]:
            for i in range(n):
                a = 2 * m.pi * i / n + angle
                vs.append((x + u * m.cos(a), y + v * m.sin(a), zz))
        fs = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        return self.mesh(vs, fs, c, bone, painter)

    def box(self, x, y, z, w, d, h, c, bone=None, bevel=0.0):
        ob = self.frustum(x, y, z, w * .707, d * .707, h, w * .707, d * .707, c, 4, bone, m.pi / 4)
        if bevel:
            self.bevel(ob, bevel)
        return ob

    def limb(self, a, z, r1, r2, c, bone=None, n=8, painter=None):
        a, z = Vector(a), Vector(z)
        q = (z - a).to_track_quat('Z', 'Y')
        ob = self.frustum(0, 0, 0, r1, r1, (z - a).length, r2, r2, c, n, bone, painter=painter)
        for v in ob.data.vertices:
            v.co = q @ v.co + a
        return ob

    def spike(self, a, z, r, c, bone=None, n=5):
        return self.limb(a, z, r, .003, c, bone, n)

    def gem(self, x, y, z, w, h, c, bone=None):
        self.frustum(x, y, z, w * .5, w * .5, h * .35, w, w, c, 6, bone)
        self.frustum(x, y, z + h * .35, w, w, h * .65, .002, .002, c, 6, bone)

    def jewel(self, x, y, z, r, c, bone=None):
        self.frustum(x, y, z - r, r * .15, r * .15, r, r, r, c, 6, bone)
        self.frustum(x, y, z, r, r, r, .001, .001, c, 6, bone)

    def curve(self, pts, r0, r1, c, bone=None, n=6, painter=None):
        """Tapered tube along a polyline (horns, tusks, tails, cables)."""
        out = []
        for i in range(len(pts) - 1):
            t0, t1 = i / (len(pts) - 1), (i + 1) / (len(pts) - 1)
            out.append(self.limb(pts[i], pts[i + 1], r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1, c, bone, n, painter))
        return out

    def bevel(self, ob, width, segments=1):
        mod = ob.modifiers.new('bevel', 'BEVEL')
        mod.width = width
        mod.segments = segments
        mod.limit_method = 'ANGLE'
        self._apply(ob)
        self._repaint(ob)

    # ---------------------------------------------------------------- organic: skin chain
    def skin(self, chains, color, painter=None, subdiv=1, bone='smooth', root=None):
        """chains: {name: [(x, y, z, rx, ry), ...]} sharing joints by position. Skin + Subdivision, applied."""
        me = bpy.data.meshes.new('skin')
        bm = bmesh.new()
        by_pos, radii = {}, {}
        for pts in chains.values():
            prev = None
            for p in pts:
                x, y, z, rx = p[:4]
                ry = p[4] if len(p) > 4 else rx
                key = (round(x, 4), round(y, 4), round(z, 4))
                v = by_pos.get(key)
                if v is None:
                    v = bm.verts.new((x, y, z))
                    by_pos[key] = v
                    radii[v] = (rx, ry)
                if prev is not None and prev is not v and not bm.edges.get((prev, v)):
                    bm.edges.new((prev, v))
                prev = v
        bm.verts.index_update()
        order = list(by_pos.values())
        cos = [Vector(v.co) for v in order]
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new('skin', me)
        bpy.context.collection.objects.link(ob)
        sk = ob.modifiers.new('skin', 'SKIN')
        sk.use_smooth_shade = False
        sv = me.skin_vertices[0].data
        for i, v in enumerate(order):
            sv[i].radius = radii[v]
        root_i = 0 if root is None else min(range(len(order)), key=lambda i: (cos[i] - Vector(root)).length)
        for i in range(len(order)):
            sv[i].use_root = i == root_i
        if subdiv:
            sd = ob.modifiers.new('sub', 'SUBSURF')
            sd.levels = subdiv
            sd.render_levels = subdiv
        self._apply(ob)
        self._paint(ob, color, painter, grade=False)
        self.parts.append((ob, bone))
        return ob

    def push(self, ob, center, radius, strength, direction=None):
        """Code sculpting (from the skill): move verts near center along normal or direction."""
        c = Vector(center)
        d = None if direction is None else Vector(direction).normalized()
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.normal_update()
        for v in bm.verts:
            t = (v.co - c).length / radius
            if t < 1:
                w = (1 - t * t) ** 2
                v.co += (d if d is not None else v.normal) * strength * w
        bm.to_mesh(ob.data)
        bm.free()
        self._repaint(ob)

    def scale_region(self, ob, fn):
        """Arbitrary per-vertex deformation fn(Vector) -> Vector."""
        for v in ob.data.vertices:
            v.co = fn(v.co.copy())
        self._repaint(ob)

    # ---------------------------------------------------------------- paint (per-face, low-poly look)
    def _paint(self, ob, color, painter, grade=True):
        ob['paint_color'] = color
        ob['paint_grade'] = grade
        self._painters = getattr(self, '_painters', {})
        self._painters[ob.name] = painter
        self._repaint(ob)

    def _repaint(self, ob):
        me = ob.data
        color = ob['paint_color']
        painter = self._painters.get(ob.name)
        grade = ob['paint_grade']
        attr = me.color_attributes.get('paint') or me.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER')
        zs = [v.co.z for v in me.vertices]
        lo, hi = min(zs), max(zs)
        base = lin(color)
        for poly in me.polygons:
            cen = poly.center
            col = lin(painter(cen, poly.normal)) if painter else base
            f = .69 + .31 * (cen.z - lo) / max(.001, hi - lo) if grade else 1.0
            for li in poly.loop_indices:
                attr.data[li].color = (col[0] * f, col[1] * f, col[2] * f, 1)

    def _apply(self, ob):
        dg = bpy.context.evaluated_depsgraph_get()
        eo = ob.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(eo)
        old = ob.data
        ob.modifiers.clear()
        ob.data = me
        if old.users == 0:
            bpy.data.meshes.remove(old)

    # ---------------------------------------------------------------- rig
    def bone(self, name, pivot, span_end, parent=None, side=0):
        """A joint at `pivot`; `span_end` is the far end of the body segment it drives (for weights).
        side = -1/+1 restricts smooth weights to that half of the body (legs, arms)."""
        self.bones[name] = (Vector(pivot), Vector(span_end), parent, side)

    def _smooth_weights(self, ob, allowed=None):
        names = [n for n in self.bones if allowed is None or n in allowed]
        res = {}
        for v in ob.data.vertices:
            p = v.co
            ds = []
            for n in names:
                a, b, _, side = self.bones[n]
                if side and p.x * side < -0.02:
                    continue
                ab = b - a
                t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
                d = (a + ab * t - p).length
                ds.append((d, n))
            ds.sort()
            ds = ds[:3]
            w = [(1.0 / max(d, .015) ** 6, n) for d, n in ds]
            s = sum(x for x, _ in w)
            res[v.index] = [(x / s, n) for x, n in w if x / s > .02]
        return res

    def finish(self, clips=(), fps=30):
        """clips: [(name, frames, fn(bone, t) -> (rx, ry, rz) or ((rx,ry,rz),(lx,ly,lz)))]"""
        rig = None
        if self.bones:
            arm = bpy.data.armatures.new('skeleton')
            rig = bpy.data.objects.new('rig', arm)
            bpy.context.collection.objects.link(rig)
            bpy.context.view_layer.objects.active = rig
            rig.select_set(True)
            bpy.ops.object.mode_set(mode='EDIT')
            for n, (piv, _, par, _) in self.bones.items():
                eb = arm.edit_bones.new(n)
                eb.head = piv
                roll_fn = getattr(self, 'bone_roll', None)
                if roll_fn:  # A-batch convention: bone runs pivot -> span_end, roll from roll_fn(head, tail)
                    eb.tail = self.bones[n][1]
                    eb.align_roll(roll_fn(Vector(piv), Vector(self.bones[n][1])))
                else:
                    eb.tail = piv + Vector((0, 0, .12))
                    eb.roll = 0
            for n, (_, _, par, _) in self.bones.items():
                if par:
                    arm.edit_bones[n].parent = arm.edit_bones[par]
            bpy.ops.object.mode_set(mode='OBJECT')
            for ob, mode in self.parts:
                if isinstance(mode, str) and mode in self.bones:
                    vg = ob.vertex_groups.new(name=mode)
                    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
                else:
                    allowed = mode if isinstance(mode, (list, tuple, set)) else None
                    for vi, ws in self._smooth_weights(ob, allowed).items():
                        for w, n in ws:
                            vg = ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n)
                            vg.add([vi], w, 'REPLACE')
        bpy.ops.object.select_all(action='DESELECT')
        for ob, _ in self.parts:
            ob.select_set(True)
            for p in ob.data.polygons:
                p.use_smooth = False
        bpy.context.view_layer.objects.active = self.parts[0][0]
        bpy.ops.object.join()
        body = bpy.context.view_layer.objects.active
        body.name = self.name
        mat = bpy.data.materials.new('paint')
        try:
            mat.use_nodes = True
        except Exception:
            pass
        nt = mat.node_tree
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'paint'
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        nt.links.new(vc.outputs[0], bsdf.inputs[0])
        bsdf.inputs['Roughness'].default_value = .85
        body.data.materials.clear()
        body.data.materials.append(mat)
        tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
        if rig:
            body.parent = rig
            body.modifiers.new('skin', 'ARMATURE').object = rig
            rig.animation_data_create()
            for cname, frames, fn in clips:
                act = bpy.data.actions.new(cname)
                act.use_fake_user = True
                rig.animation_data.action = act
                keys = 13
                for i in range(keys):
                    t = i / (keys - 1)
                    fr = 1 + t * frames
                    for pb in rig.pose.bones:
                        pb.rotation_mode = 'XYZ'
                        r = fn(pb.name, t)
                        loc = (0, 0, 0)
                        if r and isinstance(r[0], (tuple, list)):
                            r, loc = r
                        pb.rotation_euler = r or (0, 0, 0)
                        pb.location = loc
                        pb.keyframe_insert('rotation_euler', frame=fr)
                        if pb.name == next(iter(self.bones)):
                            pb.keyframe_insert('location', frame=fr)
                slot = rig.animation_data.action_slot if hasattr(rig.animation_data, 'action_slot') else None
                rig.animation_data.action = None
                tr = rig.animation_data.nla_tracks.new()
                tr.name = cname
                st = tr.strips.new(cname, 1, act)
                if slot is not None and hasattr(st, 'action_slot'):
                    st.action_slot = slot
            for pb in rig.pose.bones:
                pb.rotation_euler = (0, 0, 0)
                pb.location = (0, 0, 0)
        bpy.context.scene.render.fps = fps
        bpy.ops.object.select_all(action='SELECT')
        path = os.path.abspath(os.path.join(OUT, self.name + '.glb'))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(os.path.dirname(__file__), self.name + '.blend')))
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animation_mode='NLA_TRACKS',
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False)
        return {'file': self.name + '.glb', 'triangles': tris, 'animations': [c[0] for c in clips], 'materials': 1,
                'bytes': os.path.getsize(path)}
