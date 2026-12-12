"""Carve a hero's volume from the turnaround silhouettes and colour it from the art.

Run with Blender's bundled Python after art_masks.py:
  python art_hull.py <mask_dir> <height_m> <out.npz>
Views are treated as orthographic cameras: front looks along -Z, back along +Z, side from -X
(the character's right, where the sheets put the hip kit) and three-quarter halfway between
front and side. Image right is up x view, so a view's u coordinate is p . (Y x c).
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure

SKULL_Z = .075   # skull centre, just forward of the rig's head joint
VIEWS = {'front': 0., 'three_quarter': 45., 'side': 90., 'back': 180.}  # camera azimuth toward -X


def axes(deg):
    t = np.radians(deg)
    c = np.array([-np.sin(t), 0., np.cos(t)])          # from figure toward camera
    r = np.cross([0., 1., 0.], c)                        # image right
    return c, r


def load(d, face=False):
    info = json.loads((d / 'views.json').read_text())
    out = {}
    for v in list(VIEWS) + (['face'] if face and 'face' in info else []):
        out[v] = dict(info[v], rgb=np.asarray(Image.open(d / f'{v}_rgb.png').convert('RGB')).astype(np.float32) / 255,
                      mask=np.asarray(Image.open(d / f'{v}_mask.png')) > 0)
    return out


def cutouts(views, boxes):
    """Mark the art's props (boxes in view pixels) so the body is neither fitted to nor painted from them."""
    for name, v in views.items():
        cut = np.zeros(v['mask'].shape, bool)
        for x0, y0, x1, y1 in (boxes or {}).get(name, []):
            cut[y0:y1, x0:x1] = True
        v['cut'] = cut


def calibrate(views, H, eyes=None):
    """Scale from the figure height; horizontal offset from the head (front/back) or feet (side, 3/4)."""
    for name, v in views.items():
        if name == 'face':
            continue
        m = v['mask']
        v['s'] = (v['bottom'] - v['top']) / H
        c, r = axes(VIEWS[name])
        v['c'], v['r'] = c, r
        # Every view is registered on the skull: its centre is x = 0, z = SKULL_Z in the rig.
        cols = np.where(m[v['top'] + 6:v['top'] + 30].any(0))[0]
        v['cu'] = (cols[0] + cols[-1]) / 2 - v['s'] * (np.array([0, 0, SKULL_Z]) @ r)
    if 'face' in views and eyes is not None:
        # The portrait, registered on the eyes: art pupils (px) onto the rig's eye centres (m).
        (pl, pr), (ml, mr) = eyes
        p = views['face']
        pl, pr, ml, mr = map(np.asarray, (pl, pr, ml, mr))
        p['s'] = np.linalg.norm(pr - pl) / abs(mr[0] - ml[0])
        p['c'], p['r'] = axes(0.)
        mid_px, mid_m = (pl + pr) / 2, (ml + mr) / 2
        p['cu'] = mid_px[0] - p['s'] * mid_m[0]
        p['bottom'] = mid_px[1] + p['s'] * mid_m[1]
    elif 'face' in views:
        # The portrait: same front camera, larger scale. Register on skull top and skull width.
        f, p = views['front'], views['face']
        def skull(v, span):
            m = v['mask']; widths = [np.ptp(np.where(m[r])[0]) if m[r].any() else 0 for r in range(v['top'] + 2, v['top'] + span)]
            return max(widths)
        sw = skull(f, 22) / f['s']                        # skull width in metres
        p['s'] = skull(p, 90) / sw
        cols = np.where(p['mask'][p['top'] + 10:p['top'] + 60].any(0))[0]
        p['cu'] = (cols[0] + cols[-1]) / 2
        p['bottom'] = p['top'] + p['s'] * H              # so that w = bottom - s*y puts the crown on top
        p['c'], p['r'] = axes(0.)


def project(v, p):
    u = v['cu'] + v['s'] * (p @ v['r'])
    w = v['bottom'] - v['s'] * p[:, 1]
    return u, w


def sample(img, u, w):
    h, wd = img.shape[:2]
    ui = np.clip(np.round(u).astype(int), 0, wd - 1)
    wi = np.clip(np.round(w).astype(int), 0, h - 1)
    inside = (u >= 0) & (u < wd) & (w >= 0) & (w < h)
    return img[wi, ui], inside


def carve(views, H, vox):
    xs = np.arange(-.65, .65, vox); ys = np.arange(0, H + .02, vox); zs = np.arange(-.45, .5, vox)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    P = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    occ = np.ones(len(P), bool)
    for name, v in views.items():
        if name == 'face':
            continue
        m = v['mask']
        if name == 'three_quarter':
            m = ndi.binary_dilation(m, iterations=4)        # the painted 3/4 is the least exact view
        else:
            m = ndi.binary_dilation(m, iterations=1)
        val, inside = sample(m, *project(v, P))
        occ &= val & inside
    occ = occ.reshape(X.shape)
    occ &= ~open_collar(views, P, H, vox).reshape(X.shape)
    # Mirror the three-quarter chamfer onto the other diagonal (the sheets show one side only).
    occ &= occ[::-1, :, :] | (np.abs(X) < .02) | mirror_keep(views, P, X.shape)
    return occ, (xs, ys, zs)


def classes(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    sat = rgb.max(-1) - rgb.min(-1)
    skin = (r - b > .07) & (r > g) & (g > b) & (r > .35)
    hair = (rgb.mean(-1) > .66) & (sat < .07)
    return skin | hair


def open_collar(views, P, H, vox):
    """The collar stands open down the front: where the front view sees face or beard, nothing may sit
    in front of the face and beard as the side view draws them."""
    f, sd = views['front'], views['side']
    fs = classes(f['rgb']) & f['mask']
    ss = classes(sd['rgb']) & sd['mask']
    # Per side-view row, the most forward face/beard pixel -> z limit.
    zmax = np.full(ss.shape[0], -np.inf)
    rows, cols = np.nonzero(ss)
    zc = (cols - sd['cu']) / sd['s']                   # side view: u = z (r = +Z)
    np.maximum.at(zmax, rows, zc)
    y = P[:, 1]
    band = y > H - .62                                  # head to mid chest
    val, inside = sample(fs, *project(f, P))
    _, w = project(sd, P)
    wi = np.clip(np.round(w).astype(int), 0, len(zmax) - 1)
    lim = zmax[wi]
    return band & val & inside & np.isfinite(lim) & (P[:, 2] > lim + 1.5 * vox)


def mirror_keep(views, P, shape):
    v = views['three_quarter']
    m = ndi.binary_dilation(v['mask'], iterations=4)
    Q = P * np.array([-1, 1, 1])
    val, inside = sample(m, *project(v, Q))
    return (val & inside).reshape(shape)


def surface(occ, grid, vox):
    f = ndi.gaussian_filter(occ.astype(np.float32), 1.2)
    verts, faces, normals, _ = measure.marching_cubes(f, .5, spacing=(vox, vox, vox), step_size=1)
    verts += np.array([grid[0][0], grid[1][0], grid[2][0]])
    return verts.astype(np.float32), faces.astype(np.int32), normals.astype(np.float32)


def colour(views, verts, normals, vox, edge_px=4, part=None, sharp=6, mirror_w=.5, region=None, key='rgb'):
    """Blend each view where the surface faces it and is not hidden from it (splat depth test).
    key names the per-view image to blend: 'rgb', or any (h, w, k) array such as material weights."""
    k = next(iter(views.values()))[key].shape[-1]
    acc = np.zeros((len(verts), k)); wsum = np.zeros(len(verts))
    flip = np.array([-1., 1., 1.])
    passes = [(n, v, 1.) for n, v in views.items()]
    inner = {n: ndi.binary_erosion(v['mask'], iterations=3 if n != 'face' else 8) for n, v in views.items()}
    # The sheets paint one flank only: lend it, mirrored, to the other flank at lower weight.
    passes += [('side', views['side'], -1.), ('three_quarter', views['three_quarter'], -1.)]
    for name, v, sgn in passes:
        P = verts if sgn > 0 else verts * flip
        N = normals if sgn > 0 else normals * flip
        u, w = project(v, P)
        depth = P @ v['c']                               # larger = nearer the camera
        h, wd = v['mask'].shape
        ui = np.clip(np.round(u).astype(int), 0, wd - 1); wi = np.clip(np.round(w).astype(int), 0, h - 1)
        zbuf = np.full((h, wd), -np.inf)
        np.maximum.at(zbuf, (wi, ui), depth)
        zbuf = ndi.maximum_filter(zbuf, 3)
        visible = depth > zbuf[wi, ui] - 2.5 * vox
        # Where one body part overlaps another in this view (a sleeve over the vest) the art's edge and
        # the mesh's edge never line up exactly: take nothing from this view near those borders.
        edge = np.zeros((h, wd), bool)
        if part is not None and name != 'face':
            order = np.argsort(depth)
            pm = np.full((h, wd), -1); pm[wi[order], ui[order]] = part[order]
            pm = ndi.grey_dilation(pm, 2)
            b = np.zeros((h, wd), bool)
            for dy, dx in ((0, 1), (1, 0)):
                q = np.roll(pm, (dy, dx), (0, 1))
                b |= (pm >= 0) & (q >= 0) & (pm != q)
            edge = ndi.binary_dilation(b, iterations=edge_px)
        facing = np.clip(N @ v['c'], 0, 1)
        weight = facing ** sharp * visible * ~edge[wi, ui] * {'three_quarter': .6, 'side': 1., 'front': 1.6, 'back': 1.6, 'face': 6.}[name] * (1. if sgn > 0 else mirror_w)
        if name == 'face':
            weight *= (P[:, 1] > 1.6) & (facing > (.55 if region is None else np.where(region > 0, .2, .55)))
        if region is not None:
            # A head built from the art is coloured by the portrait in front, the side view on its flanks
            # and the back view behind; ears by the portrait and the back view only.
            if name in ('front', 'three_quarter'):
                weight *= region == 0
            if name == 'side':
                weight *= region != 2
            if name in ('side', 'back'):
                # behind and beside the head these views also show the tall collar: skin only
                # (and lit skin only: an ear's dark outline also passes the skin hue test)
                skin = v.setdefault('skin', ndi.binary_erosion(classes(v['rgb']) & v['mask'] & (v['rgb'].mean(-1) > .45), iterations=1))
                weight *= (region == 0) | skin[wi, ui]
        rgb, inside = sample(v['rgb'], u, w)
        col = rgb if key == 'rgb' else sample(v[key], u, w)[0]
        msk, _ = sample(inner[name], u, w)
        weight = weight * inside * msk
        if 'cut' in v:
            weight = weight * ~v['cut'][wi, ui]
        # The masks keep the floor shadow round the feet: down there only dark cloth and leather count.
        weight = weight * ~((P[:, 1] < .12) & (rgb.mean(1) > .45))
        acc += col * weight[:, None]; wsum += weight
    missing = wsum < 1e-4
    col = acc / np.maximum(wsum, 1e-6)[:, None]
    return col.astype(np.float32), missing, wsum


def materials(rgb, rules):
    """Soft per-pixel material weights from the art's colours (heroes.json dress.rules), in rule order."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    env = {'L': rgb.mean(-1), 'warm': r - b, 'cool': b - r, 'sat': rgb.max(-1) - rgb.min(-1), 'np': np}
    k = np.zeros(rgb.shape[:2], int)
    for i, rule in enumerate(rules):
        if i:
            k[eval(rule, {}, env)] = i
    out = np.eye(len(rules), dtype=np.float32)[k]
    return ndi.gaussian_filter(out, (.7, .7, 0))


def fill(col, wsum, faces, n, part=None):
    """Diffuse colour into weakly seen vertices (crown, armpits, under the hem) from their neighbours."""
    from scipy import sparse
    e = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    if part is not None:                                 # never bleed a sleeve onto the vest
        e = e[part[e[:, 0]] == part[e[:, 1]]]
    A = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    A.data[:] = 1
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    conf = np.clip(wsum / .05, 0, 1)[:, None]
    c = col * conf; w = conf.copy()
    for _ in range(80):
        c2 = A @ c / deg[:, None]; w2 = A @ w / deg[:, None]
        keep = conf > .999
        c = np.where(keep, col * conf, np.maximum(c, c2) * 0 + c2 * (1 - conf) + col * conf)
        w = np.where(keep, conf, w2 * (1 - conf) + conf)
    out = c / np.maximum(w, 1e-6)
    if part is not None:
        # Whatever no view reached and the diffusion did not get to takes its part's typical colour.
        seen = conf[:, 0] > .5
        for pid in np.unique(part):
            m = part == pid
            if (m & seen).any():
                lost = m & (w[:, 0] < .05)
                out[lost] = np.median(col[m & seen], 0)
    return out.astype(np.float32)


def main():
    d, H, out = Path(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
    vox = float(sys.argv[4]) if len(sys.argv) > 4 else .005
    views = load(d); calibrate(views, H)
    occ, grid = carve(views, H, vox)
    verts, faces, normals = surface(occ, grid, vox)
    col, missing, wsum = colour(views, verts, normals, vox)
    col = fill(col, wsum, faces, len(verts))
    np.savez_compressed(out, verts=verts, faces=faces, normals=normals, colors=col, missing=missing)
    print(f'verts {len(verts)} faces {len(faces)} missing {missing.mean():.3f}',
          {k: (round(v['s'], 2), round(v['cu'], 1)) for k, v in views.items()})


if __name__ == '__main__':
    main()

