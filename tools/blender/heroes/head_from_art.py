"""Build a hero's head from its concept art and swap it into the rigged base mesh.

python head_from_art.py base.glb mask_dir height out.glb

The head is lofted from the art itself: its width row by row from the face portrait, its profile and the
back of the skull from the side view, the nose from the side profile, fine relief (brow, sockets, cheeks,
wrinkles) from the portrait's shading, and the ears from the portrait's outline. It is skinned to the head
and neck joints. The old head (everything the head joint owns: skull, slab beard, eye shells) is removed;
the new neck runs down inside the collar, so no seam shows.
Per-hero landmarks come from heroes.json: face_eyes_px, ear_rows, nose_mouth_rows, side_nose_y.
"""
import sys, json
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import interp1d

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from gltf_rig import Glb
import art_hull as AH
from export_art_glb import Writer


def rows_profile(ys, ry, rv, sigma):
    """Resample a row profile onto ys and smooth it (sigma in metres)."""
    f = interp1d(ry, rv, bounds_error=False, fill_value=(rv[np.argmin(ry)], rv[np.argmax(ry)]))
    v = f(ys)
    step = abs(ys[1] - ys[0])
    return ndi.gaussian_filter1d(v, sigma / step, mode='nearest')


def build(views, hero, eye_y):
    F, S = views['face'], views['side']
    fy = lambda w: (F['bottom'] - w) / F['s']
    fs = ndi.binary_opening(AH.classes(F['rgb']) & F['mask'], iterations=1)
    # --- width per row from the portrait (symmetrised), ears cut out and kept apart
    ear0, ear1 = hero['ear_rows']
    top_w = np.argmax(fs.any(1))
    jaw_w = hero['jaw_row']
    W_, A_ = [], []
    for w in range(top_w, jaw_w):
        c = np.where(fs[w])[0]
        if len(c):
            W_.append(fy(w)); A_.append(((c[-1] - F['cu']) - (c[0] - F['cu'])) / 2 / F['s'])
    W_, A_ = np.array(W_), np.array(A_)
    y_top = W_.max() + .5 / F['s']
    ear = (W_ <= fy(ear0)) & (W_ >= fy(ear1))
    skull = A_.copy()
    lo, hi = W_[ear].min(), W_[ear].max()
    a_lo, a_hi = np.interp(lo - .004, W_[::-1], A_[::-1]), np.interp(hi + .004, W_[::-1], A_[::-1])
    skull[ear] = a_lo + (W_[ear] - lo) / (hi - lo) * (a_hi - a_lo)
    ear_out = np.where(ear, A_, skull)
    below = W_ < lo                                     # under the ears the jaw only narrows (rows run down)
    skull[below] = np.minimum.accumulate(skull[below])
    # --- side profile, mapped onto the portrait's vertical (nose tip to nose tip, top to top)
    ss = S['mask']; sk = AH.classes(S['rgb']) & ss
    sy, zf_r, zb_r = [], [], []
    for w in range(S['top'], S['top'] + int(.3 * S['s'])):
        c = np.where(ss[w])[0]; k = np.where(sk[w])[0]
        if len(c) and len(k):
            sy.append((S['bottom'] - w) / S['s']); zf_r.append((c[-1] - S['cu']) / S['s']); zb_r.append((k[0] - S['cu']) / S['s'])
    sy, zf_r, zb_r = map(np.array, (sy, zf_r, zb_r))
    n_face, n_side = fy(hero['nose_mouth_rows'][0]), hero['side_nose_y']
    k = (y_top - n_face) / (sy.max() - n_side)
    sy = n_face + (sy - n_side) * k
    mouth_y = fy(hero['nose_mouth_rows'][1])
    chin_y = mouth_y - .045
    # Profiles: the beard hides the chin and the collar hides the nape, so below those the head closes on
    # a plain chin, throat and neck.
    ys = np.linspace(1.70, y_top, 150)
    keepf = sy > mouth_y - .005
    fz_y = np.r_[sy[keepf], chin_y + .008, chin_y - .012, chin_y - .03, 1.70]
    fz_v = np.r_[zf_r[keepf], zf_r[keepf][np.argmin(sy[keepf])] - .006, .118, .088, .082]
    zf = rows_profile(ys, fz_y, fz_v, .003)
    keepb = sy > hero.get('nape_y', 1.885)
    bz_y = np.r_[sy[keepb], 1.84, 1.70]
    bz_v = np.r_[zb_r[keepb], -.004, -.004]
    zb = rows_profile(ys, bz_y, bz_v, .012)          # the side view is coarse (~3.6 mm a pixel): smooth the skull's back
    nose0, nose1 = mouth_y + .006, eye_y - .012
    band = (ys > nose0) & (ys < nose1)
    zf_base = zf.copy()
    zf_base[band] = np.interp(ys[band], [nose0, nose1], [np.interp(nose0, ys, zf), np.interp(nose1, ys, zf)])
    nose = np.clip(zf - zf_base, 0, None)
    a_y = np.r_[W_, chin_y + .01, chin_y - .015, 1.70]
    a_v = np.r_[skull, skull[np.argmin(W_)] * .85, .049, .05]
    a = rows_profile(ys, a_y, a_v, .005)
    # Above the brow the outline is one coarse pixel a row: smooth the cranium hard, or each step shades
    # as a ridge round the skull.
    step = ys[1] - ys[0]
    wc = np.clip((ys - eye_y - .005) / .03, 0, 1)
    a = a * (1 - wc) + ndi.gaussian_filter1d(a, .018 / step, mode='nearest') * wc
    zf_base = zf_base * (1 - wc) + ndi.gaussian_filter1d(zf_base, .012 / step, mode='nearest') * wc
    zb = zb * (1 - wc) + ndi.gaussian_filter1d(zb, .02 / step, mode='nearest') * wc
    return dict(ys=ys, a=a, zf=zf_base, zb=zb, nose=nose, y_top=y_top, W=W_, skull=skull, ear_out=ear_out,
                mouth_y=mouth_y, chin_y=chin_y, top_zf=zf, fs=fs)


def loft(P, n_theta=112):
    ys, a, zf, zb = P['ys'], P['a'], P['zf'], P['zb']
    th = np.linspace(-np.pi, np.pi, n_theta, endpoint=False)
    s, c = np.sin(th), np.cos(th)
    V = []
    for i, y in enumerate(ys):
        # Widest about 45% of the way from the back; the face half is flatter than the skull.
        zm = zb[i] + .45 * (zf[i] - zb[i])
        nf = 2.25 if y > P['chin_y'] else 2.05
        sx = np.sign(s) * np.abs(s) ** (2 / np.where(c > 0, nf, 2.1))
        sz = np.sign(c) * np.abs(c) ** (2 / np.where(c > 0, nf, 2.1))
        x = a[i] * sx
        z = np.where(c > 0, zm + (zf[i] - zm) * sz, zm + (zm - zb[i]) * sz)
        V.append(np.c_[x, np.full(n_theta, y), z])
    V = np.concatenate(V)
    ny = len(ys)
    T = []
    for i in range(ny - 1):
        for j in range(n_theta):
            a0 = i * n_theta + j; a1 = i * n_theta + (j + 1) % n_theta
            b0 = a0 + n_theta; b1 = a1 + n_theta
            T += [(a0, a1, b1), (a0, b1, b0)]
    zm_top = zb[-1] + .45 * (zf[-1] - zb[-1])
    cap = len(V); V = np.r_[V, [[0, P['y_top'], zm_top]]]
    last = (ny - 1) * n_theta
    T += [(last + j, last + (j + 1) % n_theta, cap) for j in range(n_theta)]
    return V, np.array(T)


def vnormals(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, T[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def relief(V, T, P, F, eyes_m):
    """Nose from the side profile; brow, sockets, cheeks and wrinkles from the portrait's shading."""
    N = vnormals(V, T)
    front = np.clip(N[:, 2], 0, 1)
    # Nose: the profile's bump, about as wide as the portrait's nose.
    nose = np.interp(V[:, 1], P['ys'], P['nose'])
    V = V + np.c_[np.zeros(len(V)), np.zeros(len(V)), nose * np.exp(-(V[:, 0] / .0125) ** 2) * front]
    # Eye sockets sit behind the brow.
    for e in eyes_m:
        d = ((V[:, 0] - e[0]) / .016) ** 2 + ((V[:, 1] - e[1]) / .011) ** 2
        V[:, 2] -= .005 * np.exp(-d) * front
    L = F['rgb'].mean(-1)
    skin = ndi.binary_erosion(P['fs'] & ~((F['rgb'].mean(-1) > .66) & (np.ptp(F['rgb'], -1) < .07)), iterations=2)
    hp = ndi.gaussian_filter(L, 1.2) - ndi.gaussian_filter(L, 9)
    lo = ndi.gaussian_filter(L, 9) - ndi.gaussian_filter(L, 30)
    R = np.clip(.03 * hp + .015 * lo, -.006, .006) * ndi.gaussian_filter(skin.astype(float), 2)
    u, w = AH.project(F, V)
    R = ndi.gaussian_filter(R, .7)
    r = ndi.map_coordinates(R, [w, u], order=1, mode='constant')
    r = r * (V[:, 1] > P['mouth_y'] - .004)
    # Over the cranium the portrait's light is light, not form: only the brow and forehead keep relief.
    up = np.clip((V[:, 1] - (eyes_m[0][1] + .05)) / .03, 0, 1)
    return V + N * (r * front ** 2 * (1 - up * (1 - front ** 4)))[:, None]


def ears(P, eyes_y):
    """Thin shells following the portrait's ear outline, set back on the skull's sides and angled back."""
    W, sk, eo = P['W'], P['skull'], P['ear_out']
    m = eo - sk > .004
    yy = W[m]; xi = sk[m] - .01; xo = eo[m]
    xo = xi + (xo - xi) * .62                            # the portrait's ear outline includes its shadow: it stands out less
    order = np.argsort(-yy); yy, xi, xo = yy[order], xi[order], xo[order]
    # The outline comes one portrait pixel per row: smooth it and loft from fewer rows, or the shading bands.
    xi, xo = ndi.gaussian_filter1d(xi, 2, mode='nearest'), ndi.gaussian_filter1d(xo, 2, mode='nearest')
    ny = 18
    yr = np.linspace(yy[0], yy[-1], ny)
    xi, xo, yy = np.interp(-yr, -yy, xi), np.interp(-yr, -yy, xo), yr
    zf_at = np.interp(yy, P['ys'], P['zf']); zb_at = np.interp(yy, P['ys'], P['zb'])
    zat = zb_at + .5 * (zf_at - zb_at)
    nt = 11
    t = np.linspace(0, 1, nt)
    V, T = [], []
    for side in (1, -1):
        base = len(V) if not V else sum(len(v) for v in V)
        sheet = []
        vrow = (yy.max() - yy) / max(yy.max() - yy.min(), 1e-6)           # 0 at the top of the ear, 1 at the lobe
        for off in (1, -1):
            for i in range(len(yy)):
                # The ear lies back along the skull: from its root it runs backward and out, so that from the
                # front it shows the portrait's width; its face looks out and a little forward.
                p_ = xo[i] - xi[i]
                # Side outline: round at the top, narrowing to the lobe.
                v = vrow[i]
                D = np.clip(p_ / np.tan(np.radians(24)), .022, .034) * (1 - (2 * v - 1) ** 2) ** .6 * (1 - .4 * v) + .004
                x = xi[i] + t * p_
                z = zat[i] - t * D
                nrm = np.array([D, 0, p_]) / np.hypot(D, p_)
                # Concha: a deep bowl just behind the root; the antihelix folds up across the middle; the helix
                # rolls forward along the rim. The root is thick and sunk into the skull, the rim thin.
                vm = np.sin(np.pi * min(vrow[i] * 1.1, 1))
                bowl = .009 * np.sin(np.pi * np.clip(t / .7, 0, 1)) ** 1.5 * vm
                anti = .004 * np.exp(-((t - .62) / .1) ** 2) * vm
                curl = .007 * np.clip((t - .72) / .28, 0, 1) ** 2 + .003 * max(0, .25 - vrow[i]) / .25 * t
                half = .0045 * (1 - t) ** 2 + .0012 + .0012 * t ** 2
                dn = -bowl + anti + curl + off * half
                sheet.append(np.c_[side * (x + dn * nrm[0]), np.full(nt, yy[i]), z + dn * nrm[2]])
        sheet = np.concatenate(sheet)
        n = len(yy)
        for s_ in range(2):
            o = base + s_ * n * nt
            for i in range(n - 1):
                for j in range(nt - 1):
                    a0 = o + i * nt + j; b0 = a0 + nt
                    q = [(a0, a0 + 1, b0 + 1), (a0, b0 + 1, b0)]
                    if (s_ == 0) != (side < 0):
                        q = [(x0, x2, x1) for x0, x1, x2 in q]
                    T += q
        # rim: outer edge and top/bottom rows join the two sheets
        f, b = base, base + n * nt
        rim = [(f + i * nt + nt - 1, f + (i + 1) * nt + nt - 1, b + (i + 1) * nt + nt - 1, b + i * nt + nt - 1) for i in range(n - 1)]
        rim += [(f + j, f + j + 1, b + j + 1, b + j) for j in range(nt - 1)]
        rim += [(f + (n - 1) * nt + j + 1, f + (n - 1) * nt + j, b + (n - 1) * nt + j, b + (n - 1) * nt + j + 1) for j in range(nt - 1)]
        for q0, q1, q2, q3 in rim:
            tri = [(q0, q1, q2), (q0, q2, q3)]
            if side < 0:
                tri = [(x0, x2, x1) for x0, x1, x2 in tri]
            T += tri
        V.append(sheet)
    return np.concatenate(V), np.array(T)


def main():
    base, masks, H, out = sys.argv[1], Path(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    g = Glb(base); d = g.doc
    hero = json.loads((HERE / 'heroes.json').read_text())[Path(base).stem.split('.')[0]]
    prim = d['meshes'][0]['primitives'][0]
    ip = d['meshes'][0]['primitives'][1]
    E = g.accessor(ip['attributes']['POSITION']).astype(np.float64)
    eyes_m = [E[E[:, 0] < 0].mean(0), E[E[:, 0] > 0].mean(0)]
    views = AH.load(masks, face=True)
    AH.calibrate(views, H, (hero['face_eyes_px'], (eyes_m[0][[0, 1]], eyes_m[1][[0, 1]])))
    P = build(views, hero, eyes_m[0][1])
    V, T = loft(P)
    V = relief(V, T, P, views['face'], eyes_m)
    EV, ET = ears(P, eyes_m[0][1])
    region = np.r_[np.ones(len(V)), np.full(len(EV), 2.)]
    T = np.r_[T, ET + len(V)]; V = np.r_[V, EV]
    N = vnormals(V, T)
    print('HEAD verts', len(V), 'tris', len(T), 'top %.3f' % P['y_top'], 'mouth %.3f chin %.3f' % (P['mouth_y'], P['chin_y']))

    # --- swap into the base mesh
    A = {k: g.accessor(v) for k, v in prim['attributes'].items()}
    idx = g.accessor(prim['indices']).ravel().astype(np.int64).reshape(-1, 3)
    J, Wt = A['JOINTS_0'], A['WEIGHTS_0'].astype(np.float64)
    hj, nj = g.names.index('head'), g.names.index('neck')
    owner = J[np.arange(len(J)), Wt.argmax(1)]
    gone = (owner == hj) & (Wt.max(1) > .5)
    # The old neck goes too where it stands inside the new head (it pokes through the nape); the collar,
    # further out, stays.
    Pb = A['POSITION'].astype(np.float64)
    zc = np.interp(Pb[:, 1], *zip(*[(y_, np.median(V[np.abs(V[:, 1] - y_) < .01, 2])) for y_ in np.arange(1.7, 1.95, .01)
                                     if (np.abs(V[:, 1] - y_) < .01).sum() > 10]))
    gone |= (owner == nj) & (Pb[:, 1] > 1.76) & (np.hypot(Pb[:, 0], Pb[:, 2] - zc) < .075)
    keep_t = ~gone[idx].any(1)
    # The collar's rim runs up in spikes beside the jaw: level it off just below the ears.
    rim = (owner == nj) & ~gone & (Pb[:, 1] > 1.855)
    A['POSITION'] = A['POSITION'].copy()
    A['POSITION'][rim, 1] = (1.855 + (Pb[rim, 1] - 1.855) * .25).astype(A['POSITION'].dtype)
    print('removed old head tris', int((~keep_t).sum()))
    n0 = len(A['POSITION'])
    wh = np.clip((V[:, 1] - 1.745) / .05, 0, 1)
    Jn = np.zeros((len(V), 4), np.uint16); Jn[:, 0] = hj; Jn[:, 1] = nj
    Wn = np.zeros((len(V), 4), np.float32); Wn[:, 0] = wh; Wn[:, 1] = 1 - wh
    new = {'POSITION': V.astype(np.float32), 'NORMAL': N.astype(np.float32), 'JOINTS_0': Jn, 'WEIGHTS_0': Wn,
           'TEXCOORD_0': np.zeros((len(V), 2), np.float32), 'TANGENT': np.tile(np.float32([1, 0, 0, 1]), (len(V), 1)),
           'COLOR_0': np.ones((len(V), 4), np.float32)}
    w = Writer(g)
    attrs = {}
    for k, arr in A.items():
        cat = np.r_[arr, new[k].astype(arr.dtype)]
        kind = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[cat.shape[1]]
        if cat.dtype == np.uint8:
            cat = cat.astype(np.float32) / 255 if k == 'COLOR_0' else cat.astype(np.uint16)
        attrs[k] = w.acc(np.ascontiguousarray(cat), kind, minmax=(k == 'POSITION'))
    # _REGION tells the painter which views may colour a vertex: 0 body, 1 head, 2 ears.
    attrs['_REGION'] = w.acc(np.r_[np.zeros(n0), region].astype(np.float32)[:, None], 'SCALAR')
    tri = np.r_[idx[keep_t], T + n0].astype(np.uint32)
    p0 = dict(prim); p0['attributes'] = attrs; p0['indices'] = w.acc(tri.ravel(), 'SCALAR', 34963)
    w.doc['meshes'][0]['primitives'][0] = p0
    if 'beard' in hero:
        import beard_cards as BC
        cfg = hero['beard']
        body_P = A['POSITION'][np.unique(idx[keep_t])].astype(np.float64)
        BV, BN, BU, BT, BS, BC0, BCol = BC.build(cfg, V[:len(V) - len(EV)], body_P)
        sj = g.names.index('spine2')
        BJ = np.zeros((len(BV), 4), np.uint16); BJ[:, 0], BJ[:, 1], BJ[:, 2] = hj, nj, sj
        BW = np.zeros((len(BV), 4), np.float32)
        BW[:, 0] = .9 - .45 * BS; BW[:, 1] = .1 + .2 * BS; BW[:, 2] = .25 * BS
        BW /= BW.sum(1, keepdims=True)
        dd = w.doc
        dd['images'].append({'name': 'beard_strands', 'mimeType': 'image/png', 'bufferView': w.view(BC.strand_texture(cfg['colour']))})
        dd['textures'].append({'source': len(dd['images']) - 1})
        dd['materials'].append({'name': 'beard', 'alphaMode': 'MASK', 'alphaCutoff': .35, 'doubleSided': True,
                                'pbrMetallicRoughness': {'baseColorTexture': {'index': len(dd['textures']) - 1},
                                                         'metallicFactor': 0., 'roughnessFactor': .75}})
        bp = {'attributes': {'POSITION': w.acc(BV.astype(np.float32), 'VEC3', minmax=True), 'NORMAL': w.acc(BN.astype(np.float32), 'VEC3'),
                             'TEXCOORD_0': w.acc(BU.astype(np.float32), 'VEC2'), 'JOINTS_0': w.acc(BJ, 'VEC4'), 'WEIGHTS_0': w.acc(BW, 'VEC4'),
                             'COLOR_0': w.acc(np.repeat(BCol[:, None], 3, 1).astype(np.float32), 'VEC3')},
              'indices': w.acc(BT.astype(np.uint32).ravel(), 'SCALAR', 34963), 'material': len(dd['materials']) - 1, 'extras': {'role': 'beard'}}
        dd['meshes'][0]['primitives'].append(bp)
        # The core sheet behind the cards is opaque: same texture, so its under-tone fills every gap.
        dd['images'].append({'name': 'beard_core', 'mimeType': 'image/png', 'bufferView': w.view(BC.strand_texture(cfg['colour'], opaque=True))})
        dd['textures'].append({'source': len(dd['images']) - 1})
        dd['materials'].append({'name': 'beard_core', 'doubleSided': True,
                                'pbrMetallicRoughness': {'baseColorTexture': {'index': len(dd['textures']) - 1},
                                                         'metallicFactor': 0., 'roughnessFactor': .8}})
        bp['indices'] = w.acc(BT[:BC0].astype(np.uint32).ravel(), 'SCALAR', 34963)
        bc = dict(bp); bc['indices'] = w.acc(BT[BC0:].astype(np.uint32).ravel(), 'SCALAR', 34963)
        bc['material'] = len(dd['materials']) - 1; bc['extras'] = {'role': 'beard_core'}
        dd['meshes'][0]['primitives'].append(bc)
        print('BEARD cards verts', len(BV), 'tris', len(BT))
    w.save(out)
    print('WROTE', out)


if __name__ == '__main__':
    main()
