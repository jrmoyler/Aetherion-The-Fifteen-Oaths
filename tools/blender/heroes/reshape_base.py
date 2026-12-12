"""Fit a hero's rigged base mesh to its turnaround silhouettes, keeping skin and clips.

python reshape_base.py base.glb mask_dir height out.glb [iterations]

The mesh is skinned into the art pose and its outline compared, view by view, with the art masks.
Outline vertices are pushed toward the art's outline, the push is spread smoothly over the surface,
and the result is carried back to the rest pose through each vertex's blended skin matrix.
Only POSITION and NORMAL change; joints, weights, clips and the held weapon are untouched.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi, sparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
from art_pose import art_pose
import art_hull as AH
from export_art_glb import weapon_indices

STEP_CAP = .012      # metres a vertex may move per iteration
TOTAL_CAP = .09      # and in all
FLOOR = .085         # below this the masks hold floor shadow, not the figure


def skin(P, J, W, M):
    Ph = np.c_[P, np.ones(len(P))]
    B = np.zeros((len(P), 4, 4))
    for k in range(4):
        B += W[:, k, None, None] * M[J[:, k]]
    return np.einsum('nij,nj->ni', B, Ph)[:, :3], B


def weld(P, tri):
    _, rep, inv = np.unique(np.round(P * 1e4), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel(); t = inv[tri]
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    n = len(rep)
    A = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    A.data[:] = 1
    return inv, t, A


def normals(V, t, n):
    f = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])
    N = np.zeros((n, 3))
    for k in range(3):
        np.add.at(N, t[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def raster(u, w, t, shape):
    im = Image.new('L', (shape[1], shape[0]), 0); d = ImageDraw.Draw(im)
    for a, b, c in t:
        d.polygon([(u[a], w[a]), (u[b], w[b]), (u[c], w[c])], fill=255)
    return np.asarray(im) > 0


def view_push(v, V, N, t, mirror):
    """Image-plane push for outline vertices of one view, returned in metres (n, 3) with a weight."""
    X = V * mirror
    Nn = N * mirror
    u, w = AH.project(v, X)
    h, wd = v['mask'].shape
    M = raster(u, w, t, (h, wd))
    A = v['mask'].copy()
    # Mesh outline field: signed distance, gradient points outward.
    sd = ndi.distance_transform_edt(~M) - ndi.distance_transform_edt(M)
    gy, gx = np.gradient(ndi.gaussian_filter(sd, 1.5))
    # Art fields: distance and nearest pixel, inside and outside.
    dout, iout = ndi.distance_transform_edt(~A, return_indices=True)   # outside A -> nearest A pixel
    din, iin = ndi.distance_transform_edt(A, return_indices=True)      # inside A -> nearest non-A pixel
    ui = np.clip(np.round(u).astype(int), 0, wd - 1); wi = np.clip(np.round(w).astype(int), 0, h - 1)
    depth = X @ v['c']
    zbuf = np.full((h, wd), -np.inf); np.maximum.at(zbuf, (wi, ui), depth)
    zbuf = ndi.maximum_filter(zbuf, 3)
    outline = (sd[wi, ui] > -2.5) & (np.abs(Nn @ v['c']) < .55) & (depth > zbuf[wi, ui] - .05)
    g = np.stack([gx[wi, ui], gy[wi, ui]], 1)
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    inA = A[wi, ui]
    tgt_out = np.stack([iout[1][wi, ui], iout[0][wi, ui]], 1).astype(float)   # nearest art pixel
    tgt_in = np.stack([iin[1][wi, ui], iin[0][wi, ui]], 1).astype(float)      # nearest edge from inside
    here = np.stack([u, w], 1)
    vec = np.where(inA[:, None], tgt_in - here, tgt_out - here)
    dist = np.linalg.norm(vec, axis=1)
    dirn = vec / np.maximum(dist, 1e-9)[:, None]
    # Grow only outward, shrink only inward: the nearest art edge must lie along the outline normal.
    ok = np.where(inA, (dirn * g).sum(1) > .6, (dirn * -g).sum(1) > .3)
    ok &= outline & (dist > .75) & (dist < 60) & ~v['cut'][wi, ui]
    push2 = np.where(ok[:, None], g * np.where(inA, dist, -(dirn * -g).sum(1) * dist)[:, None], 0.)
    du, dw = push2[:, 0] / v['s'], push2[:, 1] / v['s']
    d = du[:, None] * v['r'][None] + (-dw)[:, None] * np.array([0., 1., 0.])[None]
    d *= mirror
    return d, ok.astype(float)


def main():
    base, masks, H, out = sys.argv[1], Path(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    iters = int(sys.argv[5]) if len(sys.argv) > 5 else 12
    g, D = art_pose(base)
    prim = g.doc['meshes'][0]['primitives'][0]
    P0 = g.accessor(prim['attributes']['POSITION']).astype(np.float64)
    J = g.accessor(prim['attributes']['JOINTS_0']).astype(np.int64)
    W = g.accessor(prim['attributes']['WEIGHTS_0']).astype(np.float64)
    idx = g.accessor(prim['indices']).ravel().astype(np.int64).reshape(-1, 3)
    wset = set(map(tuple, weapon_indices(g).reshape(-1, 3).tolist()))
    body = np.array([tuple(x) not in wset for x in idx.tolist()])
    tri = idx[body]
    weapon_v = np.setdiff1d(np.unique(idx[~body]), np.unique(tri))
    Mj = np.stack([D[n] @ g.ibm[i] for i, n in enumerate(g.names)])
    head = np.isin(J[:, 0], [g.names.index(n) for n in g.names if n.startswith(('head', 'neck', 'jaw', 'eye'))]) & (W[:, 0] > .6)
    hand = np.isin(J[:, 0], [i for i, n in enumerate(g.names) if n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'finger'))]) & (W[:, 0] > .5)

    inv, t, Adj = weld(P0, tri)
    n = Adj.shape[0]
    deg = np.maximum(np.asarray(Adj.sum(1)).ravel(), 1)
    rep = np.zeros(n, np.int64); rep[inv] = np.arange(len(inv))
    PA0, B = skin(P0, J, W, Mj)
    V0 = PA0[rep]                          # welded art-pose positions
    Bw = B[rep]
    lock = np.zeros(n, bool)
    np.logical_or.at(lock, inv, np.isin(np.arange(len(P0)), weapon_v))
    lockf = np.zeros(n); np.add.at(lockf, inv, (head | hand).astype(float)); cnt = np.bincount(inv, minlength=n)
    soft = np.where(lockf / np.maximum(cnt, 1) > .5, .25, 1.)   # head and hands move gently
    import json
    hero = json.loads((Path(__file__).resolve().parent / 'heroes.json').read_text()).get(Path(base).stem.split('.')[0], {})
    views = AH.load(masks); AH.calibrate(views, H); AH.cutouts(views, hero.get('art_cutouts'))
    passes = [('front', 1.), ('back', 1.), ('side', 1.), ('three_quarter', .6)]
    mir = np.array([-1., 1., 1.])
    disp = np.zeros((n, 3))
    for it in range(iters):
        V = V0 + disp
        N = normals(V, t, n)
        acc = np.zeros((n, 3)); wsum = np.zeros(n)
        for name, wt in passes:
            for m, mw in ((np.ones(3), 1.), (mir, .7)):
                if name in ('front', 'back') and mw < 1:
                    continue
                d, ok = view_push(views[name], V, N, t, m)
                acc += d * (wt * mw); wsum += ok * wt * mw
        raw = acc / np.maximum(wsum, 1e-9)[:, None]
        # Near the floor the masks hold the cast shadow: there the outline may only pull in.
        radial = V[:, [0, 2]] - np.array([0., .02])
        grow = (raw[:, [0, 2]] * radial).sum(1) > 0
        low = (V[:, 1] < FLOOR) & (grow | (V[:, 1] < .02))
        raw[low] = 0; raw[lock] = 0
        conf = np.clip(wsum, 0, 1) * ~low * ~lock
        # Spread the outline push over the surface; it fades with distance from where it was measured.
        c = raw * conf[:, None]; wgt = conf.copy()
        for _ in range(60):
            c = np.where(conf[:, None] > .999, raw, .5 * (Adj @ c) / deg[:, None] * .985 + .5 * c)
            wgt = np.where(conf > .999, 1., .5 * (Adj @ wgt) / deg * .985 + .5 * wgt)
        step = c / np.maximum(wgt, .35)[:, None]
        for _ in range(4):
            step = .5 * step + .5 * (Adj @ step) / deg[:, None]
        step *= .6 * soft[:, None]
        sn = np.linalg.norm(step, axis=1, keepdims=True)
        step *= np.minimum(1, STEP_CAP / np.maximum(sn, 1e-9))
        step[lock] = 0
        disp += step
        tn = np.linalg.norm(disp, axis=1, keepdims=True)
        disp *= np.minimum(1, TOTAL_CAP / np.maximum(tn, 1e-9))
        print(f'iter {it} outline {int((wsum > 0).sum())} mean push {np.linalg.norm(raw[wsum > 0], axis=1).mean() * 100:.2f} cm '
              f'max disp {tn.max() * 100:.1f} cm', flush=True)

    # Back to the rest pose through each welded vertex's blended skin matrix.
    dr = np.einsum('nij,nj->ni', np.linalg.inv(Bw[:, :3, :3]), disp)
    P1 = P0 + dr[inv]
    P1[weapon_v] = P0[weapon_v]
    Nr = normals(P1[rep], t, n)[inv]
    Nold = g.accessor(prim['attributes']['NORMAL']).astype(np.float64)
    moved = np.unique(tri)
    Nnew = Nold.copy(); Nnew[moved] = Nr[moved]
    binb = bytearray(g.bin)
    for key, arr in (('POSITION', P1), ('NORMAL', Nnew)):
        a = g.doc['accessors'][prim['attributes'][key]]
        bv = g.doc['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        data = arr.astype(np.float32).tobytes(); binb[off:off + len(data)] = data
        if key == 'POSITION':
            a['min'] = P1.min(0).tolist(); a['max'] = P1.max(0).tolist()
    write_glb(g.doc, bytes(binb), out)
    print('WROTE', out, 'max move', round(float(np.linalg.norm(dr, axis=1).max()) * 100, 1), 'cm')


def write_glb(doc, binb, out):
    import json, struct
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4); binb += b'\0' * (-len(binb) % 4)
    body = struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb
    open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + len(body)) + body)


if __name__ == '__main__':
    main()
