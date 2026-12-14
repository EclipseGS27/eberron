import json, struct


def read(path):
    b = path.read_bytes()
    assert b[:4] == b"glTF" and len(b) == struct.unpack_from("<I", b, 8)[0]
    n = struct.unpack_from("<I", b, 12)[0]
    return json.loads(b[20 : 20 + n]), b[28 + n :]


def values(doc, buf, index):
    a = doc["accessors"][index]
    v = doc["bufferViews"][a["bufferView"]]
    start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    fmt = "<" + {"SCALAR": "f", "VEC3": "3f", "VEC4": "4f"}[a["type"]]
    return list(
        struct.iter_unpack(fmt, buf[start : start + a["count"] * struct.calcsize(fmt)])
    )


def compact(path):
    doc, buf = read(path)
    for anim in doc["animations"]:
        tracks = []
        for c in anim["channels"]:
            target = c["target"]
            node = doc["nodes"][target["node"]]
            data = values(doc, buf, anim["samplers"][c["sampler"]]["output"])
            if target["path"] == "translation" and (
                node["name"] not in ("root", "body")
                or all(max(abs(i - j) for i, j in zip(data[0], v)) < 1e-6 for v in data)
                and all(
                    abs(i - j) < 1e-5
                    for i, j in zip(data[0], node.get("translation", [0] * 3))
                )
            ):
                continue
            if target["path"] == "scale" and all(
                abs(x - r) < 1e-5 for v in data for x, r in zip(v, node.get("scale", [1] * 3))
            ):
                continue  # scale held at rest carries nothing (the exporter keeps it for every bone)
            tracks.append(c)
        anim["channels"] = tracks
        anim["samplers"] = [anim["samplers"][c["sampler"]] for c in tracks]
        for i, c in enumerate(tracks):
            c["sampler"] = i
    # UNORM8 stores rigid weights exactly. Preserve floating point blends (the heroes and C04's smooth-weighted
    # bodies), where rounding to 1/255 would stop the four weights summing to one.
    wi = doc["meshes"][0]["primitives"][0]["attributes"]["WEIGHTS_0"]
    w = doc["accessors"][wi]
    if all(x in (0.0, 1.0) for v in values(doc, buf, wi) for x in v):
        w.update(componentType=5121, normalized=True)
        out = bytearray()
        for i, v in enumerate(doc["bufferViews"]):
            pos = v.get("byteOffset", 0)
            block = buf[pos : pos + v["byteLength"]]
            if i == w["bufferView"]:
                block = bytes(
                    round(x * 255) for (x,) in struct.iter_unpack("<f", block)
                )
            v.update(byteOffset=len(out), byteLength=len(block))
            out.extend(block)
            out.extend(bytes(-len(out) % 4))
        buf = out
        doc["buffers"][0]["byteLength"] = len(buf)
    j = json.dumps(doc, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    path.write_bytes(
        struct.pack("<4sIII4s", b"glTF", 2, len(j) + len(buf) + 28, len(j), b"JSON")
        + j
        + struct.pack("<I4s", len(buf), b"BIN\0")
        + buf
    )
