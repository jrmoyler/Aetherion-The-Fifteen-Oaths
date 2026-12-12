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
    inv = inv.ravel(); wv = vid[first]
    prim = g.doc['meshes'][0]['primitives'][0]
    A = {k: g.accessor(v) for k, v in prim['attributes'].items()}
    weld = z['src'] if 'src' in z else np.arange(len(A['POSITION']))
    src = weld[wv]
    T = uv[first].copy(); T[:, 1] = 1 - T[:, 1]
    # Smooth normals of the welded surface at rest: one normal per welded vertex, shared across UV seams.
    Pw = A['POSITION'][weld].astype(np.float64)
    fn = np.cross(Pw[tri[:, 1]] - Pw[tri[:, 0]], Pw[tri[:, 2]] - Pw[tri[:, 0]])
    Nw = np.zeros_like(Pw)
    for c in range(3):
        np.add.at(Nw, tri[:, c], fn)
    Nw /= np.maximum(np.linalg.norm(Nw, axis=1, keepdims=True), 1e-12)

    w = Writer(g); d = w.doc
    def texture(name, q):
        if not (paint / f'{name}.png').exists():
            return None
        buf = io.BytesIO(); Image.open(paint / f'{name}.png').convert('RGB').save(buf, 'JPEG', quality=q)
        d['images'].append({'name': 'art_' + name, 'mimeType': 'image/jpeg', 'bufferView': w.view(buf.getvalue())})
        d['textures'].append({'source': len(d['images']) - 1})
        return {'index': len(d['textures']) - 1}
    mat = {'name': 'art', 'pbrMetallicRoughness': {'baseColorTexture': texture('albedo', 90), 'metallicFactor': 0.0, 'roughnessFactor': .8}}
    nrm, mr = texture('normal', 92), texture('mr', 88)
    if nrm:
        mat['normalTexture'] = nrm
    if mr:                                       # R occlusion, G roughness, B metal (glTF packing)
        mat['pbrMetallicRoughness'].update(metallicRoughnessTexture=mr, metallicFactor=1.0, roughnessFactor=1.0)
        mat['occlusionTexture'] = dict(mr)
    d['materials'].append(mat)
    attrs = {'POSITION': w.acc(A['POSITION'][src].astype(np.float32), 'VEC3', minmax=True),
             'NORMAL': w.acc(Nw[wv].astype(np.float32), 'VEC3'),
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
    extra = [p for p in d['meshes'][0]['primitives'] if p.get('extras', {}).get('role') in ('human', 'beard', 'beard_core', 'prop')]
    if not hero.get('eyes_in_head', False):
        eyes = []          # a head built from the art carries its eyes in its own relief and paint
    d['meshes'][0]['primitives'] = [art] + ([weap] if len(keep) else []) + eyes + extra
    d['scenes'][d.get('scene', 0)].setdefault('extras', {})['aetherion'] = {'presentation': 'authored-v1', 'source': 'turnaround-art'}
    w.save(out)
    print('WROTE', out, 'verts', len(src), 'tris', len(inv) // 3)


if __name__ == '__main__':
    main()
