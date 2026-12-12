"""Write the painted hero: the base mesh, skin, clips and weapon, with the art baked into new UVs.

python export_paint_glb.py base.glb paint_dir out.glb
"""
import sys, io
from pathlib import Path
import numpy as np
from PIL import Image
from gltf_rig import Glb
from export_art_glb import Writer, weapon_indices


def main():
    base, paint, out = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    g = Glb(base); z = np.load(paint / 'paint.npz')
    tri, uv = z['tri'], z['uv']
    assert len(uv) == tri.size, 'bake mesh lost faces'
    vid = tri.ravel()
    key = np.c_[vid, np.round(uv * 16384)]
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel(); src = vid[first]
    prim = g.doc['meshes'][0]['primitives'][0]
    A = {k: g.accessor(v) for k, v in prim['attributes'].items()}
    T = uv[first].copy(); T[:, 1] = 1 - T[:, 1]

    w = Writer(g); d = w.doc
    img = Image.open(paint / 'albedo.png').convert('RGB'); buf = io.BytesIO(); img.save(buf, 'JPEG', quality=90)
    d['images'].append({'name': 'art_albedo', 'mimeType': 'image/jpeg', 'bufferView': w.view(buf.getvalue())})
    d['textures'].append({'source': len(d['images']) - 1})
    d['materials'].append({'name': 'art', 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(d['textures']) - 1},
                           'metallicFactor': 0.0, 'roughnessFactor': .8}})
    attrs = {'POSITION': w.acc(A['POSITION'][src].astype(np.float32), 'VEC3', minmax=True),
             'NORMAL': w.acc(A['NORMAL'][src].astype(np.float32), 'VEC3'),
             'TEXCOORD_0': w.acc(T.astype(np.float32), 'VEC2'),
             'JOINTS_0': w.acc(A['JOINTS_0'][src].astype(np.uint16), 'VEC4'),
             'WEIGHTS_0': w.acc(A['WEIGHTS_0'][src].astype(np.float32), 'VEC4')}
    art = {'attributes': attrs, 'indices': w.acc(inv.astype(np.uint32), 'SCALAR', 34963), 'material': len(d['materials']) - 1}
    keep = weapon_indices(g).astype(np.uint32)
    # The weapon keeps its own material but only its own vertices.
    wv, wi = np.unique(keep, return_inverse=True)
    weap = dict(prim)
    weap['attributes'] = {}
    for k, arr in A.items():
        if k.startswith('_'):
            continue
        sub = np.ascontiguousarray(arr[wv])
        if sub.dtype == np.uint8:
            sub = sub.astype(np.uint16)
        weap['attributes'][k] = w.acc(sub, {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[sub.shape[1]], minmax=(k == 'POSITION'))
    weap['indices'] = w.acc(wi.astype(np.uint32), 'SCALAR', 34963)
    # The eyes stay real geometry, the iris tinted like the art's; the painted face is registered on them.
    import json
    hero = json.loads((Path(__file__).resolve().parent / 'heroes.json').read_text()).get(Path(base).stem.split('.')[0], {})
    eyes = d['meshes'][0]['primitives'][1:3]
    if 'iris_srgb' in hero:
        lin = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in hero['iris_srgb']]
        d['materials'][eyes[0]['material']]['pbrMetallicRoughness']['baseColorFactor'] = lin + [1]
    extra = [p for p in d['meshes'][0]['primitives'] if p.get('extras', {}).get('role') in ('beard', 'prop')]
    if not hero.get('eyes_in_head', False):
        eyes = []          # a head built from the art carries its eyes in its own relief and paint
    d['meshes'][0]['primitives'] = [art] + ([weap] if len(keep) else []) + eyes + extra
    d['scenes'][d.get('scene', 0)].setdefault('extras', {})['aetherion'] = {'presentation': 'authored-v1', 'source': 'turnaround-art'}
    w.save(out)
    print('WROTE', out, 'verts', len(src), 'tris', len(inv) // 3)


if __name__ == '__main__':
    main()
