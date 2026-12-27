"""Change the standing height of a finished hero GLB without touching anything else.

    python3 tools/blender/heroes/rescale.py game/public/assets/characters/oath-10-ninja.glb 2.0

Scales vertex positions, joint offsets, inverse bind translations and translation keys by one factor, in place in the
binary chunk. Joint names, weights, rotations, clip timing, textures and file size stay as they were. Running it again
with the same height does nothing. Needs numpy only.
"""
import json, struct, sys
import numpy as np

path, height = sys.argv[1], float(sys.argv[2])
raw = bytearray(open(path, 'rb').read())
size = struct.unpack_from('<I', raw, 12)[0]
doc, start = json.loads(raw[20:20 + size]), 28 + size


def view(index, width):
    a = doc['accessors'][index]; v = doc['bufferViews'][a['bufferView']]
    assert a['componentType'] == 5126, 'float data only'
    step = v.get('byteStride', width * 4)
    return a, np.ndarray((a['count'], width), '<f4', raw, start + v.get('byteOffset', 0) + a.get('byteOffset', 0), (step, 4))


positions = sorted({p['attributes']['POSITION'] for m in doc['meshes'] for p in m['primitives']})
tall = max(doc['accessors'][i]['max'][1] for i in positions)
k = height / tall
if abs(k - 1) < 1e-3:
    sys.exit(f'{path}: already {tall:.3f} m')
for i in positions:
    a, d = view(i, 3); d *= k
    a['min'], a['max'] = [float(x) for x in d.min(0)], [float(x) for x in d.max(0)]
for skin in doc['skins']:
    _, d = view(skin['inverseBindMatrices'], 16); d[:, 12:15] *= k
for n in doc['nodes']:
    if 'translation' in n: n['translation'] = [x * k for x in n['translation']]
moved = {a['samplers'][c['sampler']]['output'] for a in doc['animations'] for c in a['channels'] if c['target']['path'] == 'translation'}
for i in sorted(moved):
    a, d = view(i, 3); d *= k
    for key, of in (('min', np.min), ('max', np.max)):
        if key in a: a[key] = [float(x) for x in of(d, 0)]
text = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
text += b' ' * (-len(text) % 4)
body = raw[20 + size:]
out = struct.pack('<4sII', b'glTF', 2, 20 + len(text) + len(body)) + struct.pack('<I4s', len(text), b'JSON') + text + bytes(body)
open(path, 'wb').write(out)
print(f'{path}: {tall:.3f} -> {height:.3f} m, {len(raw)} -> {len(out)} bytes')
