"""Carry the painted dress of one export of a hero onto another whose atlas was repacked.

    python3 -I transfer_albedo.py OLD.glb NEW.glb OUT.glb [MATERIAL=r,g,b ...]

Both files hold the same garment triangles with different UVs. Every triangle of NEW is found in OLD by the
positions of its corners, and OLD's base colour is resampled through it into NEW's atlas. The islands are then
grown outwards, so mipmaps never pull the empty background over a seam. Nothing but that one image changes, apart from the base
colour factor of any material named on the command line (white cut-out brows and lashes want a tint).
"""
import io, json, struct, sys
import numpy as np
from PIL import Image

KINDS = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def load(path):
    data = open(path, 'rb').read()
    size = struct.unpack('<I', data[12:16])[0]
    return json.loads(data[20:20 + size]), data[20 + size + 8:]

def view(gltf, blob, index):
    v = gltf['bufferViews'][index]; start = v.get('byteOffset', 0)
    return blob[start:start + v['byteLength']]

def accessor(gltf, blob, index):
    a = gltf['accessors'][index]; v = gltf['bufferViews'][a['bufferView']]
    kind, width = np.dtype(KINDS[a['componentType']]), WIDTH[a['type']]
    start, step = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride') or kind.itemsize * width
    raw = np.frombuffer(blob, 'u1', step * (a['count'] - 1) + kind.itemsize * width, start)
    rows = np.lib.stride_tricks.as_strided(raw, (a['count'], kind.itemsize * width), (step, 1))
    return np.ascontiguousarray(rows).view(kind).reshape(-1, width)

def garment(gltf, blob, name):
    """Corner positions and UVs of every triangle wearing the material, and its base colour image index."""
    corners, uvs, image = [], [], None
    for mesh in gltf['meshes']:
        for prim in mesh['primitives']:
            mat = gltf['materials'][prim['material']]
            if mat['name'] != name: continue
            index = accessor(gltf, blob, prim['indices']).reshape(-1, 3)
            corners.append(accessor(gltf, blob, prim['attributes']['POSITION'])[index])
            uvs.append(accessor(gltf, blob, prim['attributes']['TEXCOORD_0'])[index])
            image = gltf['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    return np.concatenate(corners), np.concatenate(uvs), image

def sample(img, uv):
    h, w = img.shape[:2]; x, y = uv[:, 0] * w - .5, uv[:, 1] * h - .5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    at = lambda i, j: img[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)]
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy

def main(old_path, new_path, out_path, tints=(), name='art'):
    old, old_blob = load(old_path); new, new_blob = load(new_path)
    old_pos, old_uv, old_img = garment(old, old_blob, name); new_pos, new_uv, new_img = garment(new, new_blob, name)
    read = lambda g, b, i: np.asarray(Image.open(io.BytesIO(view(g, b, g['images'][i]['bufferView']))).convert('RGB'), 'f4')
    source, size = read(old, old_blob, old_img), read(new, new_blob, new_img).shape[0]
    key = lambda p: tuple(np.round(p * 5000).astype(int))
    known = {tuple(sorted(key(p) for p in tri)): i for i, tri in enumerate(old_pos)}
    centres = old_pos.mean(1)
    out, filled, missed = np.zeros((size, size, 3), 'f4'), np.zeros((size, size), bool), 0
    for tri, uv in zip(new_pos, new_uv):
        hit = known.get(tuple(sorted(key(p) for p in tri)))
        if hit is None:
            missed += 1; hit = int(((centres - tri.mean(0)) ** 2).sum(1).argmin())
        order = [int(((old_pos[hit] - p) ** 2).sum(1).argmin()) for p in tri]
        there, here = old_uv[hit][order], uv * size - .5
        lo, hi = np.floor(here.min(0)).astype(int) - 1, np.ceil(here.max(0)).astype(int) + 1
        lo, hi = np.maximum(lo, 0), np.minimum(hi, size - 1)
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        a, b, c = here; det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9: continue
        s = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / det
        t = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / det
        slack = .6 / max(1, abs(det) ** .5)
        inside = (s >= -slack) & (t >= -slack) & (s + t <= 1 + slack)
        if not inside.any(): continue
        w = np.clip(np.stack([1 - s[inside] - t[inside], s[inside], t[inside]], 1), 0, 1); w /= w.sum(1, keepdims=True)
        out[gy[inside], gx[inside]] = sample(source, w @ there); filled[gy[inside], gx[inside]] = True
    for _ in range(16):   # grow the islands
        total, count = np.zeros_like(out), np.zeros((size, size), 'f4')
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            near = np.roll(filled, (dy, dx), (0, 1)); total += np.roll(out, (dy, dx), (0, 1)) * near[..., None]; count += near
        edge = ~filled & (count > 0); out[edge] = total[edge] / count[edge][:, None]; filled |= edge
    out[~filled] = out[filled].mean(0)
    jpeg = io.BytesIO(); Image.fromarray(np.clip(out + .5, 0, 255).astype('u1')).save(jpeg, 'JPEG', quality=92, subsampling=0)
    for tint in tints:
        wanted, rgb = tint.split('=')
        for mat in new['materials']:
            if mat['name'] == wanted: mat['pbrMetallicRoughness']['baseColorFactor'] = [float(v) for v in rgb.split(',')] + [1]
    slot = new['images'][new_img]['bufferView']
    body = bytearray()
    for i, v in enumerate(new['bufferViews']):
        part = jpeg.getvalue() if i == slot else view(new, new_blob, i)
        body += b'\0' * (-len(body) % 4); v['byteOffset'] = len(body); v['byteLength'] = len(part); body += part
    body += b'\0' * (-len(body) % 4); new['buffers'][0]['byteLength'] = len(body)
    head = json.dumps(new, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    with open(out_path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(body)))
        f.write(struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(body), b'BIN\0') + body)
    print(f'{len(new_pos)} triangles, {missed} matched by nearest neighbour, {jpeg.tell()} byte texture')

if __name__ == '__main__':
    main(*sys.argv[1:4], tints=sys.argv[4:])
