"""Batch C05: terrain mesh and water for the Fractured Crossing.

  <venv>/bin/python terrain.py   (after layout.py)  ->  assets/env/terrain.glb

Reads the heightfield from layout.py and builds, in Blender:
  terrain_core   the play area and its surroundings (textured with terrain_core.webp)
  terrain_outer  everything beyond (terrain_outer.webp)
  water_river, water_pool, waterfall   surfaces the client animates
Flat ground is merged into large faces with a limited dissolve, so the play area costs few triangles.
Axes: Blender x = sim x, Blender y = sim y - 64, z = height; the client loads the GLB with an identity root,
so Babylon (x, y, z) = (sim x, height, 64 - sim y), the same as toWorld().
UVs are computed in the client from positions.
"""
import json
import math as m
import os

import bpy  # noqa: E402  (bpy first: it provides bmesh)
import bmesh
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'env'))
H = np.load(os.path.join(HERE, '_height.npy'))
info = json.load(open(os.path.join(HERE, '_lines.json')))
x0, y0, x1, y1 = info['ext']
res = info['hres']
cx0, cy0, cx1, cy1 = info['core']
MAP_H = 64

bpy.ops.wm.read_factory_settings(use_empty=True)


def interp(line, x):
    xs = [p[0] for p in line]
    ys = [p[1] for p in line]
    return float(np.interp(x, xs, ys))


def grid_mesh(name, i0, i1, j0, j1, step=1, skirt=0.0):
    """Rows i (sim y), columns j (sim x), inclusive bounds, every `step` samples. skirt: hang a curtain under the
    border (hides cracks against a coarser neighbour)."""
    bm = bmesh.new()
    ri = list(range(i0, i1 + 1, step)); ri[-1:] = [i1] if ri[-1] != i1 else ri[-1:]
    rj = list(range(j0, j1 + 1, step)); rj[-1:] = [j1] if rj[-1] != j1 else rj[-1:]
    if ri[-1] != i1: ri.append(i1)
    if rj[-1] != j1: rj.append(j1)
    rows, cols = len(ri), len(rj)
    verts = []
    for i in ri:
        y = y0 + i * res
        for j in rj:
            x = x0 + j * res
            verts.append(bm.verts.new((x, y - MAP_H, float(H[i, j]))))
    for i in range(rows - 1):
        for j in range(cols - 1):
            a = i * cols + j
            # winding chosen so normals face +z
            bm.faces.new((verts[a], verts[a + 1], verts[a + cols + 1], verts[a + cols]))
    bm.normal_update()
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    before = len(bm.faces) * 2
    if skirt:
        edges = [e for e in bm.edges if e.is_boundary]
        ret = bmesh.ops.extrude_edge_only(bm, edges=edges)
        for v in ret['geom']:
            if isinstance(v, bmesh.types.BMVert):
                v.co.z -= skirt
    bmesh.ops.dissolve_limit(bm, angle_limit=m.radians(.6), use_dissolve_boundaries=False, verts=bm.verts, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    print(f'{name}: {before} -> {len(me.polygons)} tris')
    return ob


ny, nx = H.shape
ci0, ci1 = int(round((cy0 - y0) / res)), int(round((cy1 - y0) / res))
cj0, cj1 = int(round((cx0 - x0) / res)), int(round((cx1 - x0) / res))
grid_mesh('terrain_core', ci0, ci1, cj0, cj1, 1, 2.0)
# outer: four bands around the core (share the core's boundary vertices)
grid_mesh('terrain_outer_n', 0, ci0, 0, nx - 1, 3)
grid_mesh('terrain_outer_s', ci1, ny - 1, 0, nx - 1, 3)
grid_mesh('terrain_outer_w', ci0, ci1, 0, cj0, 3)
grid_mesh('terrain_outer_e', ci0, ci1, cj1, nx - 1, 3)
bpy.ops.object.select_all(action='DESELECT')
for n in ('terrain_outer_n', 'terrain_outer_s', 'terrain_outer_w', 'terrain_outer_e'):
    bpy.data.objects[n].select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects['terrain_outer_n']
bpy.ops.object.join()
bpy.context.view_layer.objects.active.name = 'terrain_outer'


def poly_mesh(name, verts, faces, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


# river: one strip covering the ravine floor; the banks rise through it
rz = info['river_z']
vs, fs = [], []
xs = np.arange(x0, x1 + .1, 4.0)
for k, x in enumerate(xs):
    vs.append((float(x), interp(info['yS'], x) + .4 - MAP_H, rz))
    vs.append((float(x), interp(info['yB'], x) + 1.0 - MAP_H, rz))
    if k:
        a = 2 * (k - 1)
        fs.append((a, a + 2, a + 3, a + 1))
poly_mesh('water_river', vs, fs)

# spring pool + stream to the lip
px, py, pr = info['pool']
vs = [(px, py - MAP_H, -.12)]
n = 24
for i in range(n):
    a = i * m.tau / n
    vs.append((px + (pr + .25) * m.cos(a), py + (pr + .25) * m.sin(a) - MAP_H, -.12))
fs = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
lip = interp(info['yS'], px)
base = len(vs)
vs += [(px - 1.0, py - MAP_H, -.12), (px + 1.0, py - MAP_H, -.12), (px + 1.0, lip - MAP_H + .1, -.12), (px - 1.0, lip - MAP_H + .1, -.12)]
fs.append((base, base + 1, base + 2, base + 3))
poly_mesh('water_pool', vs, fs)

# waterfall: a curved sheet from the lip down to the river, bulging outward
rows = 10
vs, fs = [], []
for r in range(rows + 1):
    t = r / rows
    z = -.12 + (rz + .05 + .12) * t ** 1.15
    y = lip + .1 + 1.5 * m.sin(t * m.pi * .5) ** .7
    w = 1.0 + .5 * t
    for sx in (-1, -.33, .33, 1):
        vs.append((px + sx * w, y - MAP_H, z))
    if r:
        a = (r - 1) * 4
        for c in range(3):
            fs.append((a + c, a + c + 1, a + c + 5, a + c + 4))
poly_mesh('waterfall', vs, fs, True)

bpy.ops.object.select_all(action='SELECT')
path = os.path.join(OUT, 'terrain.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=False, export_texcoords=False,
                          export_normals=True, export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '_terrain.blend'))  # editable copy, not committed
print('terrain.glb', os.path.getsize(path) // 1024, 'KB')
