"""Write an authored hero GLB: the art mesh (bound in the art pose) + the base rig, clips and held weapon.

python export_art_glb.py base.glb bake_dir out.glb
The scene is tagged aetherion.presentation = 'authored-v1', so the game uses it as a complete hero
(no code-built costume or groom on top).
"""
import sys, json, struct, io
from pathlib import Path
import numpy as np
from PIL import Image
from gltf_rig import Glb
from art_pose import art_pose

ARM = ('shoulder', 'upperarm', 'forearm', 'hand', 'thumb', 'fingers')


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def skirt(pos, W, names, heat=True):
    """Long robe: below the waist, follow the hips and both legs together instead of splitting."""
    col = {n: i for i, n in enumerate(names)}
    x, y = pos[:, 0], pos[:, 1]
    arm = W[:, [i for i, n in enumerate(names) if n.split('.')[0].split('_')[0] in ARM]].sum(1)
    t = np.clip((1.12 - y) / 1.0, 0, 1)
    leg = .2 + .5 * t
    left = smooth(-.08, .08, x)
    shin = smooth(.72, .42, y)
    R = np.zeros_like(W)
    R[:, col['hips']] = 1 - leg
    for side, share in (('L', left), ('R', 1 - left)):
        R[:, col[f'thigh.{side}']] = leg * share * (1 - shin)
        R[:, col[f'shin.{side}']] = leg * share * shin
    a = smooth(1.16, 1.0, y) * (1 - smooth(.15, .6, arm)) * ((1 - smooth(.16, .1, y)) if heat else 1)
    return W * (1 - a[:, None]) + R * a[:, None]


def seg_t(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return t, np.linalg.norm(p - (a + t[:, None] * ab), axis=1)


def rig_weights(pos, D, names, tri):
    """Explicit skin for a long-robed figure in the art pose (no automatic heat weights)."""
    col = {n: i for i, n in enumerate(names)}
    J = {n: D[n][:3, 3] for n in names}
    W = np.zeros((len(pos), len(names)), np.float32)
    x, y, z = pos.T
    # Torso: interpolate the spine chain by height.
    chain = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head']
    hs = np.array([J[n][1] for n in chain]); hs[-1] = J['head'][1] + .02
    yy = np.clip(y, hs[0], hs[-1])
    k = np.clip(np.searchsorted(hs, yy) - 1, 0, len(chain) - 2)
    f = (yy - hs[k]) / (hs[k + 1] - hs[k])
    T = np.zeros_like(W)
    T[np.arange(len(pos)), [col[chain[i]] for i in k]] = 1 - f
    T[np.arange(len(pos)), [col[chain[i + 1]] for i in k]] += f
    T = skirt(pos, T, names, heat=False)
    # Arms: a capsule round shoulder -> elbow -> wrist -> fingertips.
    A = np.zeros_like(W); arm_share = np.zeros(len(pos))
    for side in 'LR':
        sh, ua, fa, hd = (J[f'{b}.{side}'] for b in ('shoulder', 'upperarm', 'forearm', 'hand'))
        tip = hd + (hd - fa) / np.linalg.norm(hd - fa) * .2
        t1, d1 = seg_t(pos, ua, fa); t2, d2 = seg_t(pos, fa, hd); t3, d3 = seg_t(pos, hd, tip)
        d = np.minimum(np.minimum(d1, d2), d3)
        radius = .115 + .035 * np.clip((t2 - .2) / .6, 0, 1) * (d2 <= d1)   # loose sleeves; fins and bracers stand off
        share = 1 - smooth(radius * .75, radius * 1.15, d)
        # Never reach in from the arm onto the robe front/back or the hip folio.
        share *= smooth(.06, .12, np.abs(x))             # never the chest or back centre
        folio = (side == 'R') & (x > -.375) & (x < -.18) & (y > .8) & (y < 1.13)
        share *= ~folio
        share *= (np.sign(x) == (1 if side == 'L' else -1))
        bu = smooth(.85, 1.0, t1) * (d1 <= d2) + (d2 < d1)
        bh = smooth(.8, 1.0, t2) * (d2 <= d3) + (d3 < d2) * (d3 < d2 + 1)
        up_w = (1 - bu); fo_w = bu * (1 - bh); hd_w = bu * bh
        sh_w = (1 - smooth(0, .25, t1)) * (d1 <= d2) * .35
        A[:, col[f'upperarm.{side}']] += share * up_w * (1 - sh_w)
        A[:, col[f'shoulder.{side}']] += share * up_w * sh_w
        A[:, col[f'forearm.{side}']] += share * fo_w
        A[:, col[f'hand.{side}']] += share * hd_w
        arm_share += share
    arm_share = np.clip(arm_share, 0, 1)
    W = T * (1 - arm_share[:, None]) + A
    # Shoes below the hem follow the feet.
    for side, sx in (('L', 1), ('R', -1)):
        near = (np.sign(x) == sx) & (np.abs(x - J[f'foot.{side}'][0]) < .1)
        fw = (1 - smooth(.075, .12, y)) * near
        toe = smooth(.04, .11, z)
        W *= (1 - fw[:, None])
        W[:, col[f'foot.{side}']] += fw * (1 - toe); W[:, col[f'toe.{side}']] += fw * toe
    # Smooth across the surface so seams between regions bend softly.
    from scipy import sparse
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    n = len(pos)
    M = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    M.data[:] = 1; M = M + sparse.identity(n) * 2
    deg = np.asarray(M.sum(1)).ravel()
    for _ in range(4):
        W = (M @ W) / deg[:, None]
    return W / np.maximum(W.sum(1, keepdims=True), 1e-8)


def top4(W):
    idx = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w /= np.maximum(w.sum(1, keepdims=True), 1e-8)
    return idx.astype(np.uint16), w.astype(np.float32)


def weapon_indices(g):
    """Same rule as the game's heldWeaponIndices: welded islands owned only by the hands."""
    prim = g.doc['meshes'][0]['primitives'][0]
    pos = g.accessor(prim['attributes']['POSITION'])
    J = g.accessor(prim['attributes']['JOINTS_0']); Wt = g.accessor(prim['attributes']['WEIGHTS_0'])
    idx = g.accessor(prim['indices']).ravel().astype(np.int64)
    if Wt.dtype != np.float32:
        Wt = Wt.astype(np.float32)
    owner = np.array(g.names)[J[np.arange(len(J)), Wt.argmax(1)]]
    key = np.round(pos * 1e5).astype(np.int64)
    _, weld = np.unique(key, axis=0, return_inverse=True)
    weld = weld.ravel()
    parent = np.arange(weld.max() + 1)
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]; i = parent[i]
        return i
    t = weld[idx].reshape(-1, 3)
    for a, b, c in t:
        ra = find(a); parent[find(b)] = ra; parent[find(c)] = ra
    roots = np.array([find(i) for i in range(len(parent))])
    bad = np.zeros(len(parent), bool)
    reject = ~np.isin(owner, ['hand.R', 'hand.L'])
    bad[roots[weld[reject]]] = True
    keep = ~bad[roots[weld[idx]]].reshape(-1, 3).any(1)
    return idx.reshape(-1, 3)[keep].ravel()


class Writer:
    def __init__(self, g):
        self.doc = json.loads(json.dumps(g.doc)); self.bin = bytearray(g.bin)
        while len(self.bin) % 4: self.bin.append(0)

    def view(self, data, target=None):
        off = len(self.bin); self.bin += data
        while len(self.bin) % 4: self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        self.doc['bufferViews'].append(v); return len(self.doc['bufferViews']) - 1

    def acc(self, arr, kind, target=34962, minmax=False):
        ct = {np.float32: 5126, np.uint16: 5123, np.uint32: 5125}[arr.dtype.type]
        a = {'bufferView': self.view(np.ascontiguousarray(arr).tobytes(), target), 'componentType': ct,
             'count': int(arr.shape[0]), 'type': kind}
        if minmax:
            a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        self.doc['accessors'].append(a); return len(self.doc['accessors']) - 1

    def compact(self):
        """Drop accessors and buffer views nothing refers to any more (replaced attributes, old heads)."""
        d = self.doc
        used = set()
        for m in d.get('meshes', []):
            for p in m['primitives']:
                used |= set(p['attributes'].values())
                if 'indices' in p: used.add(p['indices'])
                for t in p.get('targets', []): used |= set(t.values())
        for sk in d.get('skins', []):
            if 'inverseBindMatrices' in sk: used.add(sk['inverseBindMatrices'])
        for an in d.get('animations', []):
            for sm in an['samplers']: used |= {sm['input'], sm['output']}
        amap = {o: n for n, o in enumerate(sorted(used))}
        d['accessors'] = [d['accessors'][o] for o in sorted(used)]
        for m in d.get('meshes', []):
            for p in m['primitives']:
                p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
                if 'indices' in p: p['indices'] = amap[p['indices']]
                p['targets'] = [{k: amap[v] for k, v in t.items()} for t in p.get('targets', [])] or p.pop('targets', None) or []
                if not p['targets']: p.pop('targets')
        for sk in d.get('skins', []):
            if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = amap[sk['inverseBindMatrices']]
        for an in d.get('animations', []):
            for sm in an['samplers']: sm['input'], sm['output'] = amap[sm['input']], amap[sm['output']]
        imgs = [i for i, im in enumerate(d.get('images', []))]
        texused = set()
        for mt in d.get('materials', []):
            for k, v in mt.get('pbrMetallicRoughness', {}).items():
                if isinstance(v, dict) and 'index' in v: texused.add(v['index'])
            for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
                if k in mt: texused.add(mt[k]['index'])
        views = {a['bufferView'] for a in d['accessors'] if 'bufferView' in a}
        views |= {d['images'][d['textures'][t]['source']]['bufferView'] for t in texused if 'bufferView' in d['images'][d['textures'][t]['source']]}
        views |= {im['bufferView'] for im in d.get('images', []) if 'bufferView' in im}
        vmap, nb, nviews = {}, bytearray(), []
        for o in sorted(views):
            v = dict(d['bufferViews'][o]); off = v.get('byteOffset', 0)
            data = self.bin[off:off + v['byteLength']]
            v['byteOffset'] = len(nb); nb += data
            while len(nb) % 4: nb.append(0)
            vmap[o] = len(nviews); nviews.append(v)
        for a in d['accessors']:
            if 'bufferView' in a: a['bufferView'] = vmap[a['bufferView']]
        for im in d.get('images', []):
            if 'bufferView' in im: im['bufferView'] = vmap[im['bufferView']]
        d['bufferViews'] = nviews; self.bin = nb

    def save(self, path):
        self.compact()
        self.doc['buffers'] = [{'byteLength': len(self.bin)}]
        js = json.dumps(self.doc, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin))
        out += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin)
        Path(path).write_bytes(out)


def main():
    base, bake, out = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    g, D = art_pose(base)
    z = np.load(bake / 'low.npz')
    lv, tri, uv, nrm, pos = z['loop_vert'], z['tri'], z['uv'], z['normal'], z['pos']
    Wv = rig_weights(pos, D, g.names, lv[tri])
    # One glTF vertex per distinct (vertex, uv, normal).
    key = np.concatenate([lv[:, None].astype(np.float64), np.round(uv * 8192), np.round(nrm * 512)], 1)
    uniq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    vid = lv[first]
    P = pos[vid].astype(np.float32); N = nrm[first]; N = (N / np.linalg.norm(N, axis=1, keepdims=True)).astype(np.float32)
    T = uv[first].copy(); T[:, 1] = 1 - T[:, 1]
    J, Wt = top4(Wv[vid])
    I = inv[tri].astype(np.uint32).ravel()

    w = Writer(g); d = w.doc
    img = Image.open(bake / 'albedo.png').convert('RGB'); buf = io.BytesIO(); img.save(buf, 'JPEG', quality=90)
    d['images'].append({'name': 'art_albedo', 'mimeType': 'image/jpeg', 'bufferView': w.view(buf.getvalue())})
    d['textures'].append({'source': len(d['images']) - 1, **({'sampler': 0} if d.get('samplers') else {})})
    d['materials'].append({'name': 'art', 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(d['textures']) - 1},
                           'metallicFactor': 0.0, 'roughnessFactor': .82}})
    prim = {'attributes': {'POSITION': w.acc(P, 'VEC3', minmax=True), 'NORMAL': w.acc(N, 'VEC3'), 'TEXCOORD_0': w.acc(T.astype(np.float32), 'VEC2'),
                           'JOINTS_0': w.acc(J, 'VEC4'), 'WEIGHTS_0': w.acc(Wt, 'VEC4')},
            'indices': w.acc(I, 'SCALAR', 34963), 'material': len(d['materials']) - 1}
    d['meshes'].append({'name': 'art', 'primitives': [prim]})
    # Its own skin: same joints, inverse binds of the art pose.
    ibm = np.stack([np.linalg.inv(D[n]).T for n in g.names]).astype(np.float32).reshape(-1, 16)
    d['skins'].append({'name': 'art', 'joints': list(g.joints), 'inverseBindMatrices': w.acc(ibm, 'MAT4', None)})
    # The base mesh keeps only the held weapon.
    keep = weapon_indices(g).astype(np.uint32)
    bp = dict(d['meshes'][0]['primitives'][0]); bp['indices'] = w.acc(keep, 'SCALAR', 34963)
    d['meshes'][0]['primitives'] = [bp] if len(keep) else []
    skinned = [i for i, n in enumerate(d['nodes']) if n.get('skin') is not None][0]
    parent = [i for i, n in enumerate(d['nodes']) if skinned in n.get('children', [])][0]
    d['nodes'].append({'name': 'art', 'mesh': len(d['meshes']) - 1, 'skin': len(d['skins']) - 1})
    d['nodes'][parent]['children'].append(len(d['nodes']) - 1)
    if not len(keep):
        del d['nodes'][skinned]['mesh']; del d['nodes'][skinned]['skin']
    d['scenes'][d.get('scene', 0)].setdefault('extras', {})['aetherion'] = {'presentation': 'authored-v1', 'source': 'turnaround-art'}
    w.save(out)
    print('WROTE', out, 'verts', len(P), 'tris', len(I) // 3, 'weapon tris', len(keep) // 3)


if __name__ == '__main__':
    main()
