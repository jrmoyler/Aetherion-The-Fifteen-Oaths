"""A long beard of strand cards, shaped from a hero's concept art.

Each card is a tapered ribbon from a root on the chin, lip or under the nose down to its tip; the
beard's width row by row and its tip come from the art (heroes.json "beard"), its hang from the chest
surface of the mesh. The texture is drawn here: pale strands on a transparent card (alpha mask).
"""
import io
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree


def strand_texture(colour, w=512, h=1024, n=2200, seed=7, opaque=False):
    """Fine strands, many per card: the card reads as a lock of hair, not a ribbon. Tones vary across u so
    neighbouring locks differ; the under-tone (alpha 0) is what the opaque core shows between them."""
    rng = np.random.default_rng(seed)
    S = 2
    base = np.array(colour)
    im = Image.new('RGBA', (w * S, h * S), tuple(int(c * 255 * .78) for c in colour) + (0,))
    d = ImageDraw.Draw(im)
    warm = np.array([1.05, 1.0, .9])
    for k in range(n):
        x0 = rng.uniform(0, w * S); amp = rng.uniform(.5, 3) * S; ph = rng.uniform(0, 6.3); fr = rng.uniform(.8, 2.5)
        L = rng.uniform(.55, 1.) * h * S; y0 = rng.uniform(0, .015) * h * S; th = rng.uniform(.7, 1.8) * S
        dark = k < n * .3
        f = rng.uniform(.45, .7) if dark else rng.uniform(.8, 1.12)
        band = .9 + .2 * np.sin(x0 / (w * S) * 6.28 * 3 + 1.3)
        tone = np.clip(base * f * band * (warm if dark else 1) + rng.uniform(-.02, .02, 3), 0, 1)
        ts = np.linspace(y0, y0 + L, 50)
        pts = [(x0 + amp * np.sin(ph + fr * t / (h * S) * 6.28), t) for t in ts]
        for q in range(len(pts) - 1):
            r = (pts[q][1] - y0) / L
            a = int(240 * min(1, r / .05) * (1 if r < .8 else (1 - r) / .2))
            d.line([pts[q], pts[q + 1]], fill=tuple(int(c * 255) for c in tone) + (a,), width=max(1, int(th)))
    if opaque:                                             # the core: strands over a solid under-tone
        bg = Image.new('RGBA', im.size, tuple(int(c * 255 * .72) for c in colour) + (255,))
        im = Image.alpha_composite(bg, im)
    im = im.resize((w, h), Image.LANCZOS)
    if not opaque:                                         # resizing blackens fully clear texels: give them the hair's tone
        a = np.asarray(im).copy(); a[..., :3] = np.where(a[..., 3:] < 8, (np.array(colour) * 200).astype(np.uint8), a[..., :3])
        im = Image.fromarray(a)
    buf = io.BytesIO(); im.save(buf, 'PNG')
    return buf.getvalue()


def smooth(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def build(cfg, head_V, body_P, seed=11):
    """A beard volume shaped by the art (width row by row, tip), lying on the face and then the chest,
    with locks of strands laid on its surface. Every card takes the volume's own normal, so the beard is
    lit as one mass. Returns positions, normals, uvs, triangles, along-strand parameter, and the index of
    the first core triangle (the core is drawn opaque, the locks alpha-masked)."""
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
    def face_z(x, y):                                      # the front-most skin at (x, y), not just the nearest point
        _, ii = kd.query(np.c_[x, y], k=12)
        return front[ii, 2].max(1) + .002
    r0, r1 = cfg['root_y']

    def surf(f, s, d):
        """Point on the beard: f across (-1..1), s from root to tip, d depth (0 on the skin, 1 the outside)."""
        f, s, d = np.broadcast_arrays(np.asarray(f, float), np.asarray(s, float), np.asarray(d, float))
        yr = r0 + (r1 - r0) * (1 - np.abs(f) ** 1.5)
        yt = tip + np.abs(f) ** 1.6 * (cfg['side_tip_y'] - tip) * .55
        y = yr + (yt - yr) * s
        x = f * hw(y) * .92
        zr = face_z(x.ravel(), yr.ravel()).reshape(x.shape)
        hang = np.maximum(chest_z(y) + .004, cfg['hang_z'] - .02)
        zb = zr + (hang - zr) * smooth(s / .22)
        thick = (.006 + .026 * (1 - s) ** .7 * smooth(s / .12 + .3)) * np.sqrt(np.clip(1 - f ** 2, 0, 1))
        return np.stack([x, y, zb + thick * d], -1)

    def snormal(f, s, d=1.):
        e = 1e-3
        du = surf(f + e, s, d) - surf(f - e, s, d); dv = surf(f, s + e, d) - surf(f, s - e, d)
        n = np.cross(dv, du); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12
        return n * np.sign(n[..., 2:3] + 1e-9)

    V, N, UV, T, S_ = [], [], [], [], []
    seg = 24
    # Locks: thin cards on the surface, denser and longer toward the middle, gathering toward the tip.
    nl = 300
    for k in range(nl):
        f0 = np.clip(rng.normal(0, .5), -.97, .97)
        d = rng.uniform(.55, 1.04) if k > nl * .25 else rng.uniform(.3, .7)
        s1 = np.clip(1 - .35 * abs(f0) * rng.uniform(.3, 1.2) + rng.uniform(-.05, .02), .35, 1.)
        s0 = rng.uniform(0, .05)
        s = np.linspace(s0, s1, seg + 1)
        f = f0 * (1 - .35 * smooth(s)) + .03 * np.sin(s * rng.uniform(4, 9) + rng.uniform(0, 6.3)) * s
        C = surf(f, s, d)
        nrm = snormal(f, s)
        acr = surf(f + .01, s, d) - surf(f - .01, s, d)
        acr /= np.linalg.norm(acr, axis=-1, keepdims=True) + 1e-12
        width = rng.uniform(.007, .015) * (1 - .7 * s ** 1.5)
        base = sum(len(v) for v in V)
        V.append(np.r_[C - acr * width[:, None] / 2, C + acr * width[:, None] / 2])
        N.append(np.r_[nrm, nrm])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        u0 = rng.uniform(0, .86)
        UV.append(np.r_[np.c_[np.full(seg + 1, u0), L / .5], np.c_[np.full(seg + 1, u0 + .14), L / .5]])
        S_.append(np.r_[s, s])
        o = seg + 1
        for i in range(seg):
            T += [(base + i, base + o + i, base + o + i + 1), (base + i, base + o + i + 1, base + i + 1)]
    # Moustache: locks from under the nose drooping past the mouth into the beard.
    for side in (-1, 1):
        for k in range(16):
            x0 = side * (.002 + .0022 * k)
            s = np.linspace(0, 1, seg + 1)
            x = x0 + side * (.009 * smooth(s * 1.8) + .003 * s)
            y = cfg['nose_y'] - (cfg['nose_y'] - (r1 - .02 - .003 * k)) * s
            z = face_z(np.array([x0]), np.array([cfg['nose_y']]))[0] + .005 - .007 * smooth(s * 1.6)
            C = np.c_[x, y, z]
            tan = np.gradient(C, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True)
            acr = np.cross(tan, [0, 0, 1.]); acr /= np.linalg.norm(acr, axis=1, keepdims=True) + 1e-12
            nrm = np.cross(acr, tan); nrm *= np.sign(nrm[:, 2:3] + 1e-9)
            width = .0055 * (1 - .6 * s)
            base = sum(len(v) for v in V)
            V.append(np.r_[C - acr * width[:, None] / 2, C + acr * width[:, None] / 2]); N.append(np.r_[nrm, nrm])
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
            u0 = rng.uniform(0, .86)
            UV.append(np.r_[np.c_[np.full(seg + 1, u0), L / .5], np.c_[np.full(seg + 1, u0 + .14), L / .5]])
            S_.append(np.r_[s * .3, s * .3])
            o = seg + 1
            for i in range(seg):
                T += [(base + i, base + o + i, base + o + i + 1), (base + i, base + o + i + 1, base + i + 1)]
    # Core: the volume's outer surface at most of its depth, opaque, so no chest shows between locks.
    nf, seg_c = 21, 30
    fs_ = np.linspace(-1, 1, nf); ss = np.linspace(0, 1, seg_c + 1)
    Fg, Sg = np.meshgrid(fs_, ss, indexing='ij')
    Cg = surf(Fg, Sg, .62)
    ng = snormal(Fg, Sg)
    base_core = sum(len(v) for v in V)
    V.append(Cg.reshape(-1, 3)); N.append(ng.reshape(-1, 3))
    Lc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Cg[nf // 2], axis=0), axis=1))]
    UV.append(np.c_[np.repeat(np.linspace(0, 1, nf), seg_c + 1), np.tile(Lc / .5, nf)])
    S_.append(np.tile(ss, nf))
    first = len(T)
    o = seg_c + 1
    for j in range(nf - 1):
        for i in range(seg_c):
            a = base_core + j * o + i; b = a + o
            T += [(a, b, b + 1), (a, b + 1, a + 1)]
    return np.concatenate(V), np.concatenate(N), np.concatenate(UV), np.array(T), np.concatenate(S_), first
