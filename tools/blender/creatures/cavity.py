"""Blender 5.3.1. Bake short-range shelter between sculpt layers in glTF bind space.
Keep original UVs, skin indices, clip data and packed PBR images byte-for-byte.
"""
from pathlib import Path
import json
import struct
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3] / 'game/public/assets/creatures'
# Approximately uniform sphere. Weight samples by the projected solid angle.
directions = [Vector(v).normalized() for v in
              [(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1)
               for k in (-1, 0, 1) if i or j or k]]


def bake(path, height):
    raw = path.read_bytes()
    end = 20 + struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:end])
    extras = doc['asset'].setdefault('extras', {})
    if 'cavityBake' in extras:
        return
    extras['cavityBake'] = bpy.app.version_string
    data = bytearray(raw[end+8:])
    views, accessors = doc['bufferViews'], doc['accessors']

    def read(index):
        a = accessors[index]
        v = views[a['bufferView']]
        assert 'byteStride' not in v
        pos = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        dtype = {5121:'u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}[a['componentType']]
        n = {'VEC3':3, 'VEC4':4, 'SCALAR':1}[a['type']]
        return np.frombuffer(data, dtype, a['count']*n, pos).reshape(-1, n).copy()

    layers, points, triangles = [], [], []
    for part in doc['meshes'][0]['primitives']:
        if doc['materials'][part['material']]['name'] == 'glow':
            continue
        attrs = part['attributes']
        xyz = read(attrs['POSITION'])
        faces = read(part['indices']).astype(int).reshape(-1, 3)
        triangles.extend((faces + len(points)).tolist())
        points.extend(xyz.tolist())
        layers.append((attrs, xyz, read(attrs['NORMAL'])))
    tree = BVHTree.FromPolygons(points, triangles, all_triangles=True)
    radius = height * .047
    for attrs, xyz, normals in layers:
        if 'COLOR_0' in attrs:
            slot = accessors[attrs['COLOR_0']]
            colors = read(attrs['COLOR_0'])
            assert colors.dtype == np.float32 or (colors.dtype == np.uint8 and slot['normalized'])
            offset = views[slot['bufferView']].get('byteOffset', 0) + slot.get('byteOffset', 0)
        else:
            colors = np.full((len(xyz), 4), 255, np.uint8)
            offset = len(data)
            assert offset % 4 == 0
            attrs['COLOR_0'] = len(accessors)
            accessors.append(dict(bufferView=len(views), componentType=5121,
                                  normalized=True, type='VEC4', count=len(xyz)))
            views.append(dict(buffer=0, byteOffset=offset, byteLength=colors.nbytes, target=34962))
        for i, (p, n) in enumerate(zip(xyz, normals)):
            normal = Vector(n).normalized()
            start = Vector(p) + normal * (.025 * radius)
            covered = total = 0.
            for d in directions:
                weight = normal.dot(d)
                if weight <= 0:
                    continue
                total += weight
                distance = tree.ray_cast(start, d, radius)[3]
                if distance is not None:
                    covered += weight * (1 - distance/radius)**2
            shade = covered / max(total, .001)
            tinted = colors[i,:3] * (1 - shade * np.array([.50,.47,.42]))
            colors[i,:3] = np.rint(tinted) if colors.dtype == np.uint8 else tinted
        data[offset:offset+colors.nbytes] = colors.tobytes()
    doc['buffers'][0]['byteLength'] = len(data)
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(data), len(meta), b'JSON')
    path.write_bytes(header + meta + struct.pack('<I4s', len(data), b'BIN\0') + data)
    print('BAKED', path.stem, flush=True)


manifest = ROOT / 'manifest.json'
entries = json.loads(manifest.read_text())
for item in entries:
    path = ROOT / Path(item['file']).name
    bake(path, item['height'])
    item['bytes'] = path.stat().st_size
manifest.write_text(json.dumps(entries, indent=1) + '\n')
