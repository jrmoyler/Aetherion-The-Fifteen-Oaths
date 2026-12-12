"""Put an MPFB human head on a hero's rigged base mesh: skin, eyes, eyebrows and lashes, plus the beard.

python human_from_mpfb.py base.glb human.npz out.glb

human.npz and human.json come from mpfb_head.py. The MPFB head is scaled and placed by heroes.json
"human.fit" (scale; eyes on the base's eye shells), cut off at the neck inside the collar, and skinned to
the head and neck joints. The old head (everything the head joint owns) and the old neck inside the new
one are removed. The parts are separate primitives (extras role 'human') with their own CC0 textures:
the skin texture has the scalp stubble painted out to bald skin, the eyebrows and lashes are tinted
white. The beard (beard_cards) is grown on the new face.
"""
import sys, json, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from gltf_rig import Glb
from export_art_glb import Writer


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def welded_normals(P, T, V):
    """Smooth normals shared across UV seams (V is the original MPFB vertex of each split vertex)."""
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    _, w = np.unique(V, return_inverse=True); w = w.ravel()
    N = np.zeros((w.max() + 1, 3))
    for k in range(3):
        np.add.at(N, w[T[:, k]], f)
    N = N[w]
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def raster(UV, T, val, size):
    """Per-vertex value drawn into texture space (flat per triangle; blur afterwards)."""
    im = Image.new('F', (size, size), 0.)
    dr = ImageDraw.Draw(im)
    px = np.c_[UV[:, 0] * size, (1 - UV[:, 1]) * size]
    tv = val[T].mean(1)
    for t, v in zip(T, tv):
        if v > 0:
            dr.polygon([tuple(px[i]) for i in t], fill=float(v))
    return np.array(im)


def bald_skin(tex, UV, T, D):
    """Paint the scalp stubble out: hair texels (darker than the forehead) on the cranium become clean skin
    with the forehead's tone and its fine grain."""
    a = np.asarray(tex, np.float32) / 255
    n = a.shape[0]
    # Where hair may be on the head: above the brow, or behind the face; never the ears or the face.
    dy, dz, dx = D[:, 1], D[:, 2], D[:, 0]
    may = np.maximum(smooth(.02, .05, dy), smooth(-.02, -.07, dz) * smooth(-.30, -.25, dy))
    ear = (np.abs(dx) > .095) & (dy > -.065) & (dy < .045) & (dz > -.145) & (dz < -.08)
    R = ndi.gaussian_filter(ndi.grey_dilation(raster(UV, T, may, n), 9), 3)   # reach the island's padding too
    R *= 1 - ndi.gaussian_filter(ndi.grey_dilation(raster(UV, T, ear.astype(float), n), 3), 1.5)
    fore = (dy > .03) & (dy < .055) & (dz > -.005) & (np.abs(dx) < .03)
    F = ndi.gaussian_filter(raster(UV, T, fore.astype(float), n), 1) > .5
    cover = ndi.gaussian_filter(raster(UV, T, np.ones(len(D)), n), 2)
    L = a @ np.float32([.3, .59, .11])
    Lb = ndi.gaussian_filter(L, 5)
    tone = np.median(a[F], 0); Lf = np.median(L[F])
    hair = smooth(Lf * .97, Lf * .72, Lb) * R
    hair = np.clip(ndi.gaussian_filter(np.maximum(hair, ndi.grey_dilation(hair, 5) * .8), 4), 0, 1)
    # The texture's island edges carry a dark rim of stubble: on the scalp, always replace the edge band.
    edge = ndi.distance_transform_edt(raster(UV, T, np.ones(len(D)), n) > .5) < 7
    hair = np.maximum(hair, np.clip(R * 1.5, 0, 1) * ndi.gaussian_filter(edge.astype(np.float32), 1.5))
    # Clean skin: the forehead's tone, a fine random grain (no tiling), soft mottling and a few age spots.
    rng = np.random.default_rng(3)
    grain = ndi.gaussian_filter(rng.standard_normal((n, n)), .8) * .5 + ndi.gaussian_filter(rng.standard_normal((n, n)), 2.5) * 1.2
    grain /= grain.std()
    # Mottling from the 3D position, so both sides of a UV seam match.
    ph = rng.uniform(0, 6.3, (6, 4)); fq = rng.uniform(25, 60, (6, 3)) * rng.choice([-1, 1], (6, 3))
    m3 = sum(np.sin(D @ fq[i] + ph[i, 0]) for i in range(6))
    mot = ndi.gaussian_filter(raster(UV, T, m3 + 10, n), 2) - 10 * cover
    mot = np.where(cover > .5, mot, 0); mot /= mot[cover > .5].std()
    spots = ndi.gaussian_filter((rng.random((n, n)) > .99965).astype(np.float32), 2.5); spots /= spots.max()
    bald = tone * np.float32([1.02, .99, .98]) * (1 + .02 * mot[..., None] + .018 * grain[..., None]) \
        * (1 - .22 * np.clip(spots, 0, 1)[..., None] * np.float32([.55, .85, 1.1]))
    out = a * (1 - hair[..., None]) + bald * hair[..., None]
    # Pad every island outward with its own edge colour (mipmaps and filtering then never pull in stubble).
    inside = raster(UV, T, np.ones(len(D)), n) > .5
    inside = ndi.binary_erosion(inside, iterations=1)
    _, (iy, ix) = ndi.distance_transform_edt(~inside, return_indices=True)
    out = out[iy, ix]
    print('SCALP hair texels %.1f%%' % (100 * (hair > .5).mean()), 'forehead tone', np.round(tone, 3))
    return Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)), hair


def tint(path, rgb, floor):
    """Hair strands recoloured (white brows and lashes); strand shading kept from the original."""
    im = np.asarray(Image.open(path).convert('RGBA'), np.float32) / 255
    L = im[..., :3].mean(2, keepdims=True)
    c = np.float32(rgb) * (floor + (1 - floor) * (1 - L))
    return Image.fromarray((np.clip(np.dstack([c, im[..., 3:]]), 0, 1) * 255 + .5).astype(np.uint8))


def png(im, fmt='PNG', **kw):
    b = io.BytesIO(); im.save(b, fmt, **kw); return b.getvalue()


def collar(c):
    """A stand-up collar round the neck: closed low at the throat, opening into a V towards the chin, high at
    the back, flaring a little as it rises and leaning back with the neck. Outer and inner (lining) surfaces
    with a rim between them; vertex colours carry outer / lining tone."""
    n, m = 96, 14
    u = np.linspace(-1, 1, n)
    h = np.linspace(0, 1, m)
    U, H = np.meshgrid(u, h, indexing='ij')
    ob, ot = c.get('open', [.08, .75])
    th0 = ob + (ot - ob) * H ** c.get('open_pow', .8)          # half-angle of the front opening, by height
    TH = np.pi + U * (np.pi - th0)                              # 0 = front, pi = back
    back = (1 - np.cos(TH)) / 2
    y0f, y0b, yf, yb = c.get('y', [1.60, 1.68, 1.80, 1.885])
    Y0 = y0f + (y0b - y0f) * back
    Y = Y0 + ((yf + (yb - yf) * back) - Y0) * H
    flare = 1 + c.get('flare', .25) * H ** 1.6 + c.get('base_flare', 0.) * (1 - H) ** 3 * back ** .7   # skirt over the shoulders
    ax, bz = c.get('radius', [.07, .074])
    z70, lean = c.get('centre', [.075, .3])
    X = np.sin(TH) * ax * flare
    Z = z70 + lean * (Y - 1.70) + np.cos(TH) * bz * flare
    O = np.stack([X, Y, Z], -1)
    def nrm(G):
        du = np.gradient(G, axis=0); dv = np.gradient(G, axis=1)
        N_ = np.cross(dv, du); N_ /= np.linalg.norm(N_, axis=-1, keepdims=True) + 1e-12
        out = np.stack([np.sin(TH), np.zeros_like(TH), np.cos(TH)], -1)
        return N_ * np.sign((N_ * out).sum(-1, keepdims=True))
    No = nrm(O)
    t = c.get('thick', .006)
    I = O - No * t
    V, N, C, T = [], [], [], []
    def grid(G, Nn, col, flip):
        b = sum(len(v) for v in V); a, bb = G.shape[:2]
        V.append(G.reshape(-1, 3)); N.append(Nn.reshape(-1, 3)); C.append(np.tile(col, (a * bb, 1)))
        for i in range(a - 1):
            for j in range(bb - 1):
                q = (b + i * bb + j, b + (i + 1) * bb + j, b + (i + 1) * bb + j + 1, b + i * bb + j + 1)
                T.extend([(q[0], q[1], q[2]), (q[0], q[2], q[3])] if not flip else [(q[0], q[2], q[1]), (q[0], q[3], q[2])])
    outer, lining = np.float32(c.get('outer', [.035, .035, .04])), np.float32(c.get('lining', [.22, .36, .4]))
    grid(O, No, outer, False)
    grid(I, -No, lining, True)
    up = np.zeros_like(O[:, -1:]); up[..., 1] = 1
    grid(np.concatenate([O[:, -1:], I[:, -1:]], 1), np.concatenate([up, up], 1), (outer + lining) / 2, False)
    for k in (0, -1):                                   # front edges
        e = np.stack([O[k], I[k]], 0)
        en = np.tile(np.cross(np.gradient(O[k], axis=0), No[k]), (2, 1, 1)) * (1 if k == 0 else -1)
        en /= np.linalg.norm(en, axis=-1, keepdims=True) + 1e-12
        grid(e, en, outer, k != 0)
    V, N, C, T = np.concatenate(V), np.concatenate(N), np.concatenate(C), np.array(T)
    return V, N, C, T, np.concatenate([np.repeat(h[None], n, 0).ravel()] * 2 + [np.ones(2 * n)] + [np.r_[h, h]] * 2)


def main():
    base, npz, out = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    g = Glb(base); d = g.doc
    hero_id = Path(base).stem.split('.')[0]
    hero = json.loads((HERE / 'heroes.json').read_text())[hero_id]
    fit = hero['human']['fit']
    z = np.load(npz); info = json.loads(npz.with_suffix('.json').read_text())
    parts = {k: {a: z[f'{k}_{a}'] for a in ('P', 'UV', 'T', 'V')} for k in info['parts']}
    eyes_k = hero['human']['eyes']
    E = parts[eyes_k]['P'].astype(np.float64)
    em = np.r_[0., E[:, 1].mean(), E[:, 2].mean()]
    ip = d['meshes'][0]['primitives'][1]
    BE = g.accessor(ip['attributes']['POSITION']).astype(np.float64)
    be = np.r_[0., BE[:, 1].mean(), BE[:, 2].mean()]
    s = fit['scale']
    place = lambda P: (P.astype(np.float64) - em) * s + be + np.r_[0, 0, fit.get('dz', 0.)]

    # --- the MPFB skin, cut low on the chest; below the jaw it is kept just inside the robe (see tuck)
    sk = parts['skin']
    P = place(sk['P'])
    keep_t = (P[:, 1] > fit['cut_y'])[sk['T']].all(1)
    used = np.unique(sk['T'][keep_t])
    remap = -np.ones(len(P), np.int64); remap[used] = np.arange(len(used))
    HT = remap[sk['T'][keep_t]]
    HV, HUV, HVid = P[used], sk['UV'][used], sk['V'][used]
    # Below the jaw the shoulders and chest close in to a plain neck column that runs straight down
    # inside the collar and robe, so no cut edge or skin ever reaches the clothes' surface.
    top = fit.get('column_top', 1.80)
    row = HV[(np.abs(HV[:, 1] - top) < .006) & (np.abs(HV[:, 0]) < .03)]
    zc = (row[:, 2].min() + row[:, 2].max()) / 2
    ax, bz = fit.get('column_r', [.058, .062])
    zc = zc - fit.get('column_lean', .5) * np.clip(top - HV[:, 1], 0, None)   # the column leans back into the robe
    e = np.hypot(HV[:, 0] / ax, (HV[:, 2] - zc) / bz)
    wcol = smooth(top, top - .04, HV[:, 1])
    k = np.where(e > 1, (1 / np.maximum(e, 1e-9)) ** wcol, 1.)
    HV[:, 0] *= k; HV[:, 2] = zc + (HV[:, 2] - zc) * k
    HV[:, 1] = np.where(HV[:, 1] < top - .04, top - .04 - (top - .04 - HV[:, 1]) * 1.6, HV[:, 1])   # shoulders drop away below
    print('neck column centre z %.3f' % zc.max())

    # --- remove the old head, and the old neck where it stands inside the new one
    prim = d['meshes'][0]['primitives'][0]
    A = {k: g.accessor(v) for k, v in prim['attributes'].items() if not k.startswith('_')}
    idx = g.accessor(prim['indices']).ravel().astype(np.int64).reshape(-1, 3)
    J, Wt = A['JOINTS_0'], A['WEIGHTS_0'].astype(np.float64)
    hj, nj = g.names.index('head'), g.names.index('neck')
    owner = J[np.arange(len(J)), Wt.argmax(1)]
    Pb = A['POSITION'].astype(np.float64)
    gone = (owner == hj) & (Wt.max(1) > .5)
    # The old neck goes wherever it stands inside the new skin or close outside it (it would poke through);
    # the collar, further out, stays.
    from scipy.spatial import cKDTree
    HN0 = welded_normals(HV, HT, HVid)
    dist, ii = cKDTree(HV).query(Pb, k=4)
    sd = ((Pb - HV[ii].mean(1)) * HN0[ii].mean(1)).sum(1)
    gone |= ((owner == nj) | (owner == hj)) & (Pb[:, 1] > fit.get('old_neck_y', 1.70)) & (sd < fit.get('old_neck_gap', .025)) \
        & (dist[:, 0] < fit.get('old_neck_near', .03))
    if 'collar' in hero['human']:
        arm = np.isin(owner, [g.names.index(n_) for n_ in g.names if n_.split('.')[0].split('_')[0] in ('shoulder', 'upperarm', 'forearm', 'hand')])
        gone |= (Pb[:, 1] > hero['human']['collar'].get('remove_above', 1.735)) & (np.abs(Pb[:, 0]) < .17) & ~arm
    keep_b = ~gone[idx].any(1)
    if 'collar' in hero['human']:
        fy = hero['human']['collar'].get('flatten_above', 1.715)
        wall = ~gone & (Pb[:, 1] > fy) & (np.abs(Pb[:, 0]) < .17) & ~arm
        Pb = Pb.copy(); Pb[wall, 1] = fy + (Pb[wall, 1] - fy) * .15
        A['POSITION'] = A['POSITION'].copy(); A['POSITION'][wall, 1] = Pb[wall, 1]
    # Drop the small islands the cut leaves behind (shards of the old collar and neck).
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    kt = idx[keep_b]
    e = np.r_[kt[:, [0, 1]], kt[:, [1, 2]], kt[:, [2, 0]]]
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(Pb), len(Pb))), directed=False)
    size = np.bincount(lab[kt[:, 0]], minlength=lab.max() + 1)
    near = (Pb[idx].mean(1)[:, 1] > 1.72) & (np.abs(Pb[idx].mean(1)[:, 0]) < .16)
    small = (size[lab[idx[:, 0]]] < fit.get('min_island', 12)) & near
    print('dropped island tris', int((keep_b & small).sum()))
    keep_b &= ~small
    rim = ((owner == nj) | (owner == hj)) & ~gone & (Pb[:, 1] > 1.855)
    A['POSITION'] = A['POSITION'].copy()
    A['POSITION'][rim, 1] = (1.855 + (Pb[rim, 1] - 1.855) * fit.get('rim_keep', 0.)).astype(A['POSITION'].dtype)
    print('removed old head/neck tris', int((~keep_b).sum()))

    HN = welded_normals(HV, HT, HVid)
    print('HUMAN skin verts', len(HV), 'tris', len(HT), 'top %.3f' % HV[:, 1].max(), 'neck cut %.3f' % HV[:, 1].min())

    w = Writer(g); dd = w.doc
    attrs = {}
    for k, arr in A.items():
        a_ = arr
        if a_.dtype == np.uint8:
            a_ = a_.astype(np.float32) / 255 if k == 'COLOR_0' else a_.astype(np.uint16)
        attrs[k] = w.acc(np.ascontiguousarray(a_), {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[a_.shape[1]], minmax=(k == 'POSITION'))
    p0 = dict(prim); p0['attributes'] = attrs
    p0['indices'] = w.acc(idx[keep_b].astype(np.uint32).ravel(), 'SCALAR', 34963)
    dd['meshes'][0]['primitives'][0] = p0

    def material(name, image_bytes, mime, alpha=None, rough=.6, double=False):
        dd['images'].append({'name': name, 'mimeType': mime, 'bufferView': w.view(image_bytes)})
        dd['textures'].append({'source': len(dd['images']) - 1})
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(dd['textures']) - 1},
                                                      'metallicFactor': 0., 'roughnessFactor': rough}}
        if alpha:
            m['alphaMode'] = 'MASK'; m['alphaCutoff'] = alpha
        if double:
            m['doubleSided'] = True
        dd['materials'].append(m)
        return len(dd['materials']) - 1

    def add(part, V, N, UV, T, wh, mat):
        Jn = np.zeros((len(V), 4), np.uint16); Jn[:, 0] = hj; Jn[:, 1] = nj
        Wn = np.zeros((len(V), 4), np.float32); Wn[:, 0] = wh; Wn[:, 1] = 1 - wh
        p = {'attributes': {'POSITION': w.acc(V.astype(np.float32), 'VEC3', minmax=True), 'NORMAL': w.acc(N.astype(np.float32), 'VEC3'),
                            'TEXCOORD_0': w.acc(np.c_[UV[:, 0], 1 - UV[:, 1]].astype(np.float32), 'VEC2'),
                            'JOINTS_0': w.acc(Jn, 'VEC4'), 'WEIGHTS_0': w.acc(Wn, 'VEC4')},
             'indices': w.acc(T.astype(np.uint32).ravel(), 'SCALAR', 34963), 'material': mat,
             'extras': {'role': 'human', 'part': part}}
        dd['meshes'][0]['primitives'].append(p)
        print('PART', part, 'verts', len(V), 'tris', len(T))

    tex = info['textures']
    skin_im, hair = bald_skin(Image.open(tex['skin']).convert('RGB'), HUV, HT, (HV - be) / s)
    Path(out).with_suffix('.skin.jpg').write_bytes(png(skin_im, 'JPEG', quality=92))
    m_skin = material('human_skin', png(skin_im, 'JPEG', quality=90), 'image/jpeg', rough=.55)
    wh = smooth(1.745, 1.80, HV[:, 1])
    add('skin', HV, HN, HUV, HT, wh, m_skin)
    m_eye = material('human_eyes', png(Image.open(tex[eyes_k]).convert('RGBA')), 'image/png', alpha=.5, rough=.15)
    m_brow = material('human_brows', png(tint(tex[hero['human']['eyebrows']], hero['human'].get('brow_rgb', [.93, .92, .9]), .82)),
                      'image/png', alpha=.3, rough=.8, double=True)
    m_lash = material('human_lashes', png(tint(tex[hero['human']['eyelashes']], hero['human'].get('lash_rgb', [.8, .78, .76]), .7)),
                      'image/png', alpha=.3, rough=.8, double=True)
    for k, mat in ((eyes_k, m_eye), (hero['human']['eyebrows'], m_brow), (hero['human']['eyelashes'], m_lash)):
        pt = parts[k]
        V = place(pt['P'])
        add(k, V, welded_normals(V, pt['T'], pt['V']), pt['UV'], pt['T'], np.ones(len(V)), mat)

    if 'collar' in hero['human']:
        CV, CN, CC, CT, CH = collar(hero['human']['collar'])
        sj = g.names.index('spine2')
        CJ = np.zeros((len(CV), 4), np.uint16); CJ[:, 0], CJ[:, 1] = nj, sj
        CW = np.zeros((len(CV), 4), np.float32); CW[:, 0] = .25 + .45 * CH; CW[:, 1] = 1 - CW[:, 0]
        dd['materials'].append({'name': 'collar', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0., 'roughnessFactor': .72}})
        cp = {'attributes': {'POSITION': w.acc(CV.astype(np.float32), 'VEC3', minmax=True), 'NORMAL': w.acc(CN.astype(np.float32), 'VEC3'),
                             'COLOR_0': w.acc(CC.astype(np.float32), 'VEC3'), 'JOINTS_0': w.acc(CJ, 'VEC4'), 'WEIGHTS_0': w.acc(CW, 'VEC4')},
              'indices': w.acc(CT.astype(np.uint32).ravel(), 'SCALAR', 34963), 'material': len(dd['materials']) - 1,
              'extras': {'role': 'human', 'part': 'collar'}}
        dd['meshes'][0]['primitives'].append(cp)
        print('COLLAR verts', len(CV), 'tris', len(CT))
    if 'beard' in hero:
        import beard_cards as BC
        cfg = hero['beard']
        body_P = A['POSITION'][np.unique(idx[keep_b])].astype(np.float64)
        BV, BN, BU, BT, BS, BC0, BCol = BC.build(cfg, HV, body_P)
        sj = g.names.index('spine2')
        BJ = np.zeros((len(BV), 4), np.uint16); BJ[:, 0], BJ[:, 1], BJ[:, 2] = hj, nj, sj
        BW = np.zeros((len(BV), 4), np.float32)
        BW[:, 0] = .9 - .45 * BS; BW[:, 1] = .1 + .2 * BS; BW[:, 2] = .25 * BS
        BW /= BW.sum(1, keepdims=True)
        dd['images'].append({'name': 'beard_strands', 'mimeType': 'image/png', 'bufferView': w.view(BC.strand_texture(cfg['colour']))})
        dd['textures'].append({'source': len(dd['images']) - 1})
        dd['materials'].append({'name': 'beard', 'alphaMode': 'MASK', 'alphaCutoff': .35, 'doubleSided': True,
                                'pbrMetallicRoughness': {'baseColorTexture': {'index': len(dd['textures']) - 1},
                                                         'metallicFactor': 0., 'roughnessFactor': .75}})
        bp = {'attributes': {'POSITION': w.acc(BV.astype(np.float32), 'VEC3', minmax=True), 'NORMAL': w.acc(BN.astype(np.float32), 'VEC3'),
                             'TEXCOORD_0': w.acc(BU.astype(np.float32), 'VEC2'), 'JOINTS_0': w.acc(BJ, 'VEC4'), 'WEIGHTS_0': w.acc(BW, 'VEC4'),
                             'COLOR_0': w.acc(np.repeat(BCol[:, None], 3, 1).astype(np.float32), 'VEC3')},
              'indices': w.acc(BT[:BC0].astype(np.uint32).ravel(), 'SCALAR', 34963), 'material': len(dd['materials']) - 1,
              'extras': {'role': 'beard'}}
        dd['meshes'][0]['primitives'].append(bp)
        dd['images'].append({'name': 'beard_core', 'mimeType': 'image/png', 'bufferView': w.view(BC.strand_texture(cfg['colour'], opaque=True))})
        dd['textures'].append({'source': len(dd['images']) - 1})
        dd['materials'].append({'name': 'beard_core', 'doubleSided': True,
                                'pbrMetallicRoughness': {'baseColorTexture': {'index': len(dd['textures']) - 1},
                                                         'metallicFactor': 0., 'roughnessFactor': .8}})
        bc = dict(bp); bc['indices'] = w.acc(BT[BC0:].astype(np.uint32).ravel(), 'SCALAR', 34963)
        bc['material'] = len(dd['materials']) - 1; bc['extras'] = {'role': 'beard_core'}
        dd['meshes'][0]['primitives'].append(bc)
        print('BEARD cards verts', len(BV), 'tris', len(BT))
    w.save(out)
    print('WROTE', out)


if __name__ == '__main__':
    main()
