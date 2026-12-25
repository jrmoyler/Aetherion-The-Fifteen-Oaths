"""Bake bind-space contact and costume masks without modifying any source GLB.
Run via tools/blender/estates/bridge.py heroes. Requires Blender and ImageMagick.
"""
import json
import math
from pathlib import Path
import struct
import subprocess
import sys

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3] / 'game' / 'public' / 'assets' / 'characters'
SIZE = 512
SAMPLES = 12
# In oath order. A surface recipe is dry roughness (ninja, sorcerer),
# oxidised metal amount and whether the hardware is primarily cold silver.
# Cloth, felt, shale and bark retain a broader highlight than wet oilskin,
# diving suits, enamel or folded lacquer. These are dyes, not scan data.
RECIPES = [
    (.63, .72, .25, False), (.79, .86, .22, True), (.69, .74, .73, False),
    (.46, .64, .29, False), (.80, .82, .15, False), (.82, .85, .18, False),
    (.87, .89, .13, False), (.52, .54, .65, False), (.45, .76, .68, False),
    (.50, .72, .64, True), (.57, .76, .46, True), (.71, .81, .46, True),
    (.40, .54, .46, False), (.63, .68, .76, False), (.53, .62, .64, True),
]


def channels(path):
    data = path.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+length])
    binary = memoryview(data)[28+length:]
    assert doc['scenes'][0]['extras']['aetherion']['presentation'] == 'authored-v1'
    prim = doc['meshes'][0]['primitives'][0]

    def view(i):
        spec = doc['bufferViews'][i]
        assert 'byteStride' not in spec
        offset = spec.get('byteOffset', 0)
        return binary[offset:offset+spec['byteLength']]

    def read(i):
        a = doc['accessors'][i]
        dtype = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']), dtype=dtype, offset=a.get('byteOffset', 0)).reshape(a['count'], -1)

    pos, normals, uv, joints, weights = [read(prim['attributes'][k]) for k in
                                        ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']]
    indices = read(prim['indices']).reshape(-1, 3)
    # Keep metallic dye off skin, hair, beard and fingers even on close-ups.
    names = [doc['nodes'][n]['name'] for n in doc['skins'][0]['joints']]
    soft = np.array([n.startswith(('neck', 'head', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'beard', 'hair'))
                     for n in names])
    clothing = 1 - np.clip((soft[joints] * weights).sum(axis=1), 0, 1)
    raw = subprocess.run(['convert', 'webp:-', '-resize', f'{SIZE}x{SIZE}!', '-depth', '8', 'rgb:-'],
                         input=view(doc['images'][0]['bufferView']), check=True, stdout=subprocess.PIPE).stdout
    color = np.frombuffer(raw, dtype=np.uint8).reshape(SIZE, SIZE, 3).astype(np.float32)/255
    return pos, normals, indices, uv, clothing, color


def contact(pos, normals, faces):
    """Cosine-weighted hemispheres with a 12 cm falloff and 2 mm origin bias."""
    tree = BVHTree.FromPolygons(pos.tolist(), faces.tolist(), all_triangles=True)
    rays = []
    for i in range(SAMPLES):
        r = math.sqrt((i+.5)/SAMPLES)
        theta = 2.39996323*i
        rays.append(Vector((r*math.cos(theta), r*math.sin(theta), math.sqrt(1-r*r))))
    result = np.zeros(len(pos), dtype=np.float32)
    for i, (p, normal) in enumerate(zip(pos.tolist(), normals.tolist())):
        n = Vector(normal).normalized()
        point = Vector(p) + n*.002
        turn = n.to_track_quat('Z', 'Y')
        amount = 0
        for ray in rays:
            distance = tree.ray_cast(point, turn @ ray, .12)[3]
            if distance is not None:
                amount += (1-distance/.12)**2
        result[i] = amount/SAMPLES
    return result


def project(uv, triangles, attributes):
    """Interpolate into the original atlas. Keep a short bleed for the mip chain."""
    coords = uv[triangles]*SIZE-.5
    lo = np.maximum(0, np.ceil(coords.min(axis=1))).astype(int)
    hi = np.minimum(SIZE-1, np.floor(coords.max(axis=1))).astype(int)
    extent = np.maximum(0, hi-lo+1)
    counts = extent[:, 0]*extent[:, 1]
    face = np.repeat(np.arange(len(counts)), counts)
    offset = np.arange(len(face)) - np.repeat(np.cumsum(counts)-counts, counts)
    x = lo[face, 0] + offset % extent[face, 0]
    y = lo[face, 1] + offset // extent[face, 0]
    a, b, c = coords[face].transpose(1, 2, 0)
    u, v = b-a, c-a
    px, py = x-a[0], y-a[1]
    det = u[0]*v[1]-v[0]*u[1]
    valid = np.abs(det) > 1e-7
    det[~valid] = 1.
    beta = (px*v[1]-py*v[0])/det
    gamma = (py*u[0]-px*u[1])/det
    valid &= (beta >= 0) & (gamma >= 0) & (beta+gamma <= 1)
    occupied = np.zeros((SIZE, SIZE), dtype=bool)
    out = np.zeros((SIZE, SIZE, attributes.shape[1]), dtype=np.float32)
    target = (y[valid], x[valid])
    bary = np.stack([1-beta-gamma, beta, gamma], axis=1)[valid]
    out[target] = np.einsum('ij,ijk->ik', bary, attributes[triangles[face[valid]]])
    occupied[target] = True
    for _ in range(3):
        neighbours = sum(np.roll(occupied.astype(np.float32), s, axis=d) for s in (-1, 1) for d in (0, 1))
        bleed = ~occupied & (neighbours > 0)
        total = sum(np.roll(out, s, axis=d) for s in (-1, 1) for d in (0, 1))
        out[bleed] = total[bleed]/neighbours[bleed, None]
        occupied |= bleed
    return out.transpose(2, 0, 1)


def bake(path):
    pos, normals, faces, uv, cloth, rgb = channels(path)
    cavity, fabric = project(uv, faces, np.stack([contact(pos, normals, faces), cloth], axis=1))
    ninja, robe, metal, silver = RECIPES[int(path.stem[5:7])-1]
    light = rgb.mean(axis=2)
    contrast = np.abs(light - sum(np.roll(light, s, axis=d) for s in (-2, 2) for d in (0, 1))/4)
    sat = rgb.max(axis=2)-rgb.min(axis=2)
    warm = rgb[..., 0]-rgb[..., 2]
    trim = np.clip(1-6*sat if silver else 6*warm-.22, 0, 1)
    # Treat contrast as a likelihood of a narrow clasp, buckle or piping.
    polish = np.clip(5*contrast, 0, 1)*np.clip(2.8*light-.16, 0, 1)*trim*fabric
    base = ninja if path.stem.endswith('ninja') else robe
    roughness = .62 + (base-.62)*fabric - (.32*polish + .17*contrast) + .16*cavity
    packed = np.stack([1-.66*cavity, np.clip(roughness, .29, .95), metal*polish], axis=2)
    dest = ROOT / 'surfaces' / (path.stem+'.webp')
    dest.parent.mkdir(exist_ok=True)
    subprocess.run(['convert', '-size', f'{SIZE}x{SIZE}', '-depth', '8', 'rgb:-', '-quality', '94', str(dest)],
                   input=np.rint(np.clip(packed, 0, 1)*255).astype('u1').tobytes(), check=True)
    print(path.stem, len(pos), 'vertices', dest.stat().st_size, 'bytes', flush=True)


if __name__ == '__main__':
    files = sorted(ROOT.glob('oath-??-*.glb'))
    assert len(files) == 30
    for path in files:
        bake(path)
