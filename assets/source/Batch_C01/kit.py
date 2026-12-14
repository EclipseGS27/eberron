"""Low-poly asset kit, compatible with the Batch A02-A04 style, with no Blender required.

Same primitives (frustum, box, limb, gem, jewel), the same Z-up / front = -Y authoring convention,
the same per-part height-graded vertex colour (0.69 -> 1.0) and a single 'paint' material.
Writes standalone GLB files directly: flat-shaded, Y-up, +Z front, origin at ground centre,
optional rigid-skinned skeleton with named looping clips sampled at 9 keys (as A03 does).
"""
import json
import math as m
import os
import struct

import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')


class Asset:
    def __init__(self, name):
        self.name = name
        self.parts = []  # (verts[np], faces[list], colour_hex, bone)
        self.spec = None

    # ---- primitives (signatures match the A-batch scripts) -------------------------------------
    def mesh(self, verts, faces, c, bone=None):
        self.parts.append((np.array(verts, dtype=float), [tuple(f) for f in faces], c, bone))
        return self.parts[-1]

    def frustum(self, x, y, z, rx, ry, h, tx, ty, c, n=8, bone=None, angle=0):
        vs = []
        for zz, u, v in [(z, rx, ry), (z + h, tx, ty)]:
            for i in range(n):
                a = 2 * m.pi * i / n + angle
                vs.append((x + u * m.cos(a), y + v * m.sin(a), zz))
        fs = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        return self.mesh(vs, fs, c, bone)

    def box(self, x, y, z, w, d, h, c, bone=None):
        return self.frustum(x, y, z, w * .707, d * .707, h, w * .707, d * .707, c, 4, bone, m.pi / 4)

    def limb(self, a, z, r1, r2, c, bone=None, n=8):
        a, z = np.array(a, float), np.array(z, float)
        d = z - a
        ln = float(np.linalg.norm(d))
        p = self.frustum(0, 0, 0, r1, r1, ln, r2, r2, c, n, bone)
        R = _track_z(d / max(ln, 1e-9))
        p[0][:] = p[0] @ R.T + a
        return p

    def gem(self, x, y, z, w, h, c, bone=None):
        self.frustum(x, y, z, w * .5, w * .5, h * .35, w, w, c, 6, bone)
        self.frustum(x, y, z + h * .35, w, w, h * .65, .002, .002, c, 6, bone)

    def jewel(self, x, y, z, r, c, bone=None):
        self.frustum(x, y, z - r, r * .15, r * .15, r, r, r, c, 6, bone)
        self.frustum(x, y, z, r, r, r, .001, .001, c, 6, bone)

    def spike(self, base, tip, r, c, bone=None, n=5):
        return self.limb(base, tip, r, .004, c, bone, n)

    def ring(self, x, y, z, r, thick, h, c, n=16, bone=None, angle=0, arc=1.0):
        """A segmented band of n boxes around (x, y) — rims, hoops, worm segments."""
        segs = max(1, int(round(n * arc)))
        for i in range(segs):
            a0 = 2 * m.pi * i / n + angle
            a1 = 2 * m.pi * (i + 1) / n + angle
            pts = []
            for zz in (z, z + h):
                for rr in (r - thick / 2, r + thick / 2):
                    for a in (a0, a1):
                        pts.append((x + rr * m.cos(a), y + rr * m.sin(a), zz))
            # 0 in-a0 1 in-a1 2 out-a0 3 out-a1 (bottom), +4 top
            fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
            self.mesh(pts, fs, c, bone)

    def bones(self, spec):
        self.spec = spec

    # ---- export ------------------------------------------------------------------------------
    def finish(self, clips=None, fps=30):
        pos, nrm, col, jnt = [], [], [], []
        names = list(self.spec.keys()) if self.spec else []
        index = {n: i for i, n in enumerate(names)}
        for verts, faces, c, bone in self.parts:
            lin = np.array([(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)])
            lo, hi = verts[:, 2].min(), verts[:, 2].max()
            shade = .69 + .31 * (verts[:, 2] - lo) / max(.001, hi - lo)
            j = index.get(bone, 0)
            for f in faces:
                for k in range(1, len(f) - 1):
                    tri = (f[0], f[k], f[k + 1])
                    p = verts[list(tri)]
                    n = np.cross(p[1] - p[0], p[2] - p[0])
                    ln = np.linalg.norm(n)
                    if ln < 1e-12:
                        continue
                    n /= ln
                    for vi in tri:
                        pos.append(verts[vi])
                        nrm.append(n)
                        col.append(lin * shade[vi])
                        jnt.append(j)
        P = _to_gltf(np.array(pos))
        N = _to_gltf(np.array(nrm))
        C = np.array(col)
        tris = len(P) // 3
        g = _Gltf()
        attrs = {
            'POSITION': g.acc(P.astype(np.float32), 'VEC3', minmax=True),
            'NORMAL': g.acc(N.astype(np.float32), 'VEC3'),
            'COLOR_0': g.acc(C.astype(np.float32), 'VEC3'),
        }
        nodes = []
        if self.spec:
            J = np.zeros((len(P), 4), np.uint8)
            J[:, 0] = jnt
            W = np.zeros((len(P), 4), np.float32)
            W[:, 0] = 1
            attrs['JOINTS_0'] = g.acc(J, 'VEC4', ctype=5121)
            attrs['WEIGHTS_0'] = g.acc(W, 'VEC4')
            heads = {n: _to_gltf(np.array([self.spec[n][0]], float))[0] for n in names}
            for n in names:
                parent = self.spec[n][2]
                t = heads[n] - (heads[parent] if parent else 0)
                nodes.append({'name': n, 'translation': [float(v) for v in t]})
            for n in names:
                kids = [index[k] for k in names if self.spec[k][2] == n]
                if kids:
                    nodes[index[n]]['children'] = kids
            ibm = np.zeros((len(names), 4, 4), np.float32)
            for n in names:
                mtx = np.eye(4)
                mtx[:3, 3] = -heads[n]
                ibm[index[n]] = mtx.T  # column-major
            skin = {'joints': list(range(len(names))), 'inverseBindMatrices': g.acc(ibm.reshape(-1, 16), 'MAT4'),
                    'skeleton': index[names[0]]}
            mesh_node = len(nodes)
            nodes.append({'name': self.name, 'mesh': 0, 'skin': 0})
            roots = [index[n] for n in names if not self.spec[n][2]]
            nodes.append({'name': 'rig', 'children': roots + [mesh_node]})
            scene_root = len(nodes) - 1
            g.j['skins'] = [skin]
            anims = []
            for cname, dur, fn in clips or []:
                times = np.array([i / 8 * dur / fps for i in range(9)], np.float32)
                tacc = g.acc(times.reshape(-1, 1), 'SCALAR', minmax=True)
                samplers, channels = [], []
                for n in names:
                    q = np.array([_quat(fn(n, i / 8)) for i in range(9)], np.float32)
                    samplers.append({'input': tacc, 'output': g.acc(q, 'VEC4'), 'interpolation': 'LINEAR'})
                    channels.append({'sampler': len(samplers) - 1, 'target': {'node': index[n], 'path': 'rotation'}})
                anims.append({'name': cname, 'samplers': samplers, 'channels': channels})
            if anims:
                g.j['animations'] = anims
        else:
            nodes.append({'name': self.name, 'mesh': 0})
            scene_root = 0
        g.j['nodes'] = nodes
        g.j['scenes'] = [{'nodes': [scene_root]}]
        g.j['meshes'] = [{'name': self.name, 'primitives': [{'attributes': attrs, 'material': 0}]}]
        g.j['materials'] = [{'name': 'paint', 'doubleSided': True,
                             'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .85}}]
        path = os.path.join(OUT, self.name + '.glb')
        size = g.write(path)
        return {'file': self.name + '.glb', 'triangles': tris,
                'animations': [c[0] for c in clips or []], 'materials': 1, 'bytes': size}


def _track_z(d):
    """Rotation taking +Z to direction d, Y kept as 'up' where possible (Blender to_track_quat('Z','Y'))."""
    z = d / np.linalg.norm(d)
    up = np.array([0, 1.0, 0]) if abs(z[1]) < .999 else np.array([1.0, 0, 0])
    x = np.cross(up, z)
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    return np.stack([x, y, z], axis=1)


def _to_gltf(v):
    """Blender Z-up (front -Y) -> glTF Y-up (front +Z)."""
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], axis=1)


def _quat(euler):
    """Blender-space XYZ Euler -> glTF-space quaternion [x, y, z, w]."""
    ex, ey, ez = euler
    def q(axis, ang):
        s = m.sin(ang / 2)
        return np.array([axis[0] * s, axis[1] * s, axis[2] * s, m.cos(ang / 2)])
    def mul(a, b):
        x1, y1, z1, w1 = a
        x2, y2, z2, w2 = b
        return np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
                         w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])
    # Blender axes in glTF space: X -> X, Y -> -Z, Z -> Y.   R = Rz * Ry * Rx
    return mul(q((0, 1, 0), ez), mul(q((0, 0, -1), ey), q((1, 0, 0), ex)))


class _Gltf:
    def __init__(self):
        self.bin = bytearray()
        self.j = {'asset': {'version': '2.0', 'generator': 'eberron kit (Batch C01)'}, 'bufferViews': [], 'accessors': []}

    def acc(self, arr, typ, ctype=5126, minmax=False):
        arr = np.ascontiguousarray(arr)
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += arr.tobytes()
        self.j['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes})
        a = {'bufferView': len(self.j['bufferViews']) - 1, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
        if minmax:
            flat = arr.reshape(arr.shape[0], -1)
            a['min'] = [float(v) for v in flat.min(0)]
            a['max'] = [float(v) for v in flat.max(0)]
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def write(self, path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        js = json.dumps(self.j, separators=(',', ':')).encode()
        js += b' ' * ((4 - len(js) % 4) % 4)
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin))
        return total
