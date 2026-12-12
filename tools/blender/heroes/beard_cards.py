"""A long beard of strand cards, shaped from a hero's concept art.

Each card is a tapered ribbon from a root on the chin, lip or under the nose down to its tip; the
beard's width row by row and its tip come from the art (heroes.json "beard"), its hang from the chest
surface of the mesh. The texture is drawn here: pale strands on a transparent card (alpha mask).
"""
import io
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree


def strand_texture(colour, w=256, h=1024, n=420, seed=7):
    rng = np.random.default_rng(seed)
    S = 2
    im = Image.new('RGBA', (w * S, h * S), tuple(int(c * 255 * .6) for c in colour) + (0,))   # under-tone where no strand: the core shows it
    d = ImageDraw.Draw(im)
    warm = np.array([1.06, 1.0, .9])                      # shadowed strands go warm grey, not blue
    band = np.array([.86, 1.04, .94, 1.08])               # four tonal bands across u: each card samples one
    for k in range(n):
        x0 = rng.uniform(0, w * S); amp = rng.uniform(1, 5) * S; ph = rng.uniform(0, 6.3); fr = rng.uniform(1.5, 4)
        L = rng.uniform(.6, 1.) * h * S; th = rng.uniform(1.4, 3.4) * S
        # a darker under-layer first, then paler strands on top
        dark = k < n * .35
        b = band[min(int(x0 / (w * S) * 4), 3)]
        f = rng.uniform(.42, .65) if dark else rng.uniform(.82, 1.1)
        tone = np.clip(np.array(colour) * b * f * (warm if dark else 1) + rng.uniform(-.015, .015, 3), 0, 1)
        pts = [(x0 + amp * np.sin(ph + fr * t / (h * S) * 6.28) + t * rng.uniform(-.004, .004), t) for t in np.linspace(0, L, 60)]
        for i in range(len(pts) - 1):
            a = 235 if pts[i][1] < L * .78 else int(235 * (1 - (pts[i][1] - L * .78) / (L * .22)))
            d.line([pts[i], pts[i + 1]], fill=tuple(int(c * 255) for c in tone) + (a,), width=int(th))
    im = im.resize((w, h), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'PNG')
    return buf.getvalue()


def smooth(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def build(cfg, head_V, body_P, seed=11):
    """Returns positions, normals, uvs, triangles and the along-strand parameter of every vertex."""
    rng = np.random.default_rng(seed)
    wy, ww = np.array(cfg['width_y']), np.array(cfg['half_width'])
    hw = lambda y: np.interp(y, wy[::-1], ww[::-1])
    tip = cfg['tip_y']
    front = head_V[head_V[:, 2] > np.percentile(head_V[:, 2], 40)]
    kd = cKDTree(front[:, :2])
    sel = (np.abs(body_P[:, 0]) < .05)
    bins = np.arange(1.2, 1.86, .02)
    chest = np.array([np.percentile(body_P[sel & (np.abs(body_P[:, 1] - y) < .02), 2], 92) if (sel & (np.abs(body_P[:, 1] - y) < .02)).sum() > 5 else .14 for y in bins])
    chest_z = lambda y: np.interp(y, bins, chest)
    face_z = lambda x, y: front[kd.query(np.c_[x, y])[1], 2]
    cards = []
    clump_x = {}
    for layer in range(4):
        n = (30, 28, 24, 20)[layer]                     # layer 3 lies against the chest: the dense body of the beard
        for k in range(n):
            f = (k + rng.uniform(-.3, .3)) / (n - 1) * 2 - 1
            f = np.clip(f, -1, 1)
            yr = cfg['root_y'][0] + (cfg['root_y'][1] - cfg['root_y'][0]) * (1 - abs(f) ** 1.5) + rng.uniform(-.004, .004)
            yt = tip + (1 - (1 - abs(f)) ** .7) * (cfg['side_tip_y'] - tip) * 1.0 + layer * .03 + rng.uniform(-.025, .02)
            ck = int((f + 1) / 2 * 7)                      # cards fall in clumps that gather toward their tips
            cl = clump_x.setdefault((layer, ck), (rng.uniform(0, 6.3), rng.uniform(.6, 1.3)))
            cards.append(dict(f=f, layer=layer, yr=yr, yt=yt, w=rng.uniform(.022, .032) * (1 - .1 * min(layer, 2)),
                              u0=rng.choice([0., .25, .5, .75]) + rng.uniform(0, .03), dz=rng.uniform(-.004, .01),
                              clump=((ck + .5) / 7 * 2 - 1, cl[0], cl[1])))
    for side in (-1, 1):                                   # moustache, drooping past the mouth into the beard
        for k in range(6):
            cards.append(dict(f=side * (.15 + .14 * k), layer=0, yr=cfg['nose_y'], yt=cfg['root_y'][0] - .03 - .01 * k,
                              w=.009, u0=rng.uniform(0, .6), mous=side, x0=side * (.004 + .004 * k)))
    V, N, UV, T, S_ = [], [], [], [], []
    seg = 22
    for c in cards:
        s = np.linspace(0, 1, seg + 1)
        y = c['yr'] + (c['yt'] - c['yr']) * s
        if 'mous' in c:
            xo = c['x0'] + c['mous'] * (.017 * smooth(s * 2.2) + .004 * s)
            x = xo
            zr = face_z(np.array([c['x0']]), np.array([c['yr']]))[0] + .004
            z = zr - .006 * smooth(s * 2)
        else:
            fc, ph, amp = c['clump']
            ff = c['f'] + (fc - c['f']) * .55 * smooth(s / .7)
            x = ff * hw(y) * .78 + .004 * amp * np.sin(s * 7 + ph) * s
            zr = face_z(x[:1], y[:1])[0] + .002
            hang = np.maximum(chest_z(y) + .006 + .006 * (3 - c['layer']), cfg['hang_z'] - .008 * c['layer']) + c['dz'] * (1 - s)
            z = zr + (hang - zr) * smooth(s / .2)
        C = np.c_[x, y, z]
        tan = np.gradient(C, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True)
        phi = c['f'] * .55 + rng.uniform(-.35, .35)
        across = np.array([np.cos(phi), 0., -np.sin(phi)])
        across = across - (tan @ across)[:, None] * tan; across /= np.linalg.norm(across, axis=1, keepdims=True)
        width = c['w'] * (1 - .75 * s ** 1.4)
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        base = sum(len(v) for v in V)
        V.append(np.r_[C - across * width[:, None] / 2, C + across * width[:, None] / 2])
        nrm = np.cross(across, tan); nrm *= np.sign(nrm[:, 2:3] + 1e-9)
        N.append(np.r_[nrm, nrm])
        v = L / .5
        UV.append(np.r_[np.c_[np.full(seg + 1, c['u0']), v], np.c_[np.full(seg + 1, c['u0'] + .22), v]])
        S_.append(np.r_[s, s])
        o = seg + 1
        for i in range(seg):
            T += [(base + i, base + o + i, base + o + i + 1), (base + i, base + o + i + 1, base + i + 1)]
    # Core: one continuous sheet just behind the cards, so no chest shows between them and the beard reads
    # as one mass of hair. It uses the same strand texture, opaque (see core_mask).
    nf, seg = 17, 26
    base_core = sum(len(v) for v in V)
    rows = []
    for j in range(nf):
        f = j / (nf - 1) * 2 - 1
        yr = cfg['root_y'][0] + (cfg['root_y'][1] - cfg['root_y'][0]) * (1 - abs(f) ** 1.5)
        yt = tip + (1 - (1 - abs(f)) ** .7) * (cfg['side_tip_y'] - tip) + .03
        s = np.linspace(0, 1, seg + 1)
        y = yr + (yt - yr) * s
        x = f * hw(y) * .8
        zr = face_z(x[:1], y[:1])[0] - .002
        hang = np.maximum(chest_z(y) + .003, cfg['hang_z'] - .03)
        z = zr + (hang - zr) * smooth(s / .2)
        rows.append(np.c_[x, y, z])
    Cg = np.array(rows)                                    # nf x (seg+1) x 3
    du = np.gradient(Cg, axis=0); dv = np.gradient(Cg, axis=1)
    ng = np.cross(dv, du); ng /= np.linalg.norm(ng, axis=2, keepdims=True) + 1e-9; ng *= np.sign(ng[..., 2:3] + 1e-9)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Cg[nf // 2], axis=0), axis=1))]
    V.append(Cg.reshape(-1, 3)); N.append(ng.reshape(-1, 3))
    UV.append(np.c_[np.repeat(np.linspace(0, 1, nf), seg + 1), np.tile(L / .5, nf)])
    S_.append(np.tile(s, nf))
    o = seg + 1
    for j in range(nf - 1):
        for i in range(seg):
            a = base_core + j * o + i; b = a + o
            T += [(a, b, b + 1), (a, b + 1, a + 1)]
    core_first_tri = len(T) - (nf - 1) * seg * 2
    return np.concatenate(V), np.concatenate(N), np.concatenate(UV), np.array(T), np.concatenate(S_), core_first_tri
