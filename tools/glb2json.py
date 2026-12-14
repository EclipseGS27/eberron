"""Make a built game servable by hosts that refuse binary .glb files (but serve .json).

  python3 tools/glb2json.py dist

Converts every dist/assets/*.glb to glTF JSON with its binary chunk embedded as a base64 data URI, saved as
<name>.gltf.json, rewrites references in the built JS/CSS/HTML, and deletes the .glb files. The client picks the
glTF loader from the extension (modelExt in src/client/render/assets.ts).
"""
import base64
import json
import os
import struct
import sys

root = sys.argv[1] if len(sys.argv) > 1 else 'dist'
adir = os.path.join(root, 'assets')
renames = {}
for f in sorted(os.listdir(adir)):
    if not f.endswith('.glb'):
        continue
    data = open(os.path.join(adir, f), 'rb').read()
    magic, version, length = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67 and version == 2, f
    off, gltf, binary = 12, None, b''
    while off < length:
        clen, ctype = struct.unpack_from('<II', data, off)
        chunk = data[off + 8:off + 8 + clen]
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode('utf-8').rstrip(' \0'))
        elif ctype == 0x004E4942:
            binary = chunk
        off += 8 + clen
    if gltf.get('buffers'):
        gltf['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binary).decode('ascii')
    out = f[:-4] + '.gltf.json'
    json.dump(gltf, open(os.path.join(adir, out), 'w'), separators=(',', ':'))
    os.remove(os.path.join(adir, f))
    renames[f] = out

for dirpath, _, files in os.walk(root):
    for f in files:
        if not f.endswith(('.js', '.css', '.html')):
            continue
        p = os.path.join(dirpath, f)
        s = open(p, encoding='utf-8').read()
        n = s
        for a, b in renames.items():
            n = n.replace(a, b)
        if n != s:
            open(p, 'w', encoding='utf-8').write(n)
print(f'converted {len(renames)} models')
