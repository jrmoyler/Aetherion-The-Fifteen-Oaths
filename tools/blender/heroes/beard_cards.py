"""A long beard of strand cards, shaped from a hero's concept art.

Each card is a tapered ribbon from a root on the chin, lip or under the nose down to its tip; the
beard's width row by row and its tip come from the art (heroes.json "beard"), its hang from the chest
surface of the mesh. The texture is drawn here: pale strands on a transparent card (alpha mask).
"""
import io
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree


def strand_texture(colour, w=512, h=1024, n=420, seed=7, opaque=False):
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
        L = rng.uniform(.55, 1.) * h * S; y0 = rng.uniform(0, .015) * h * S; th = rng.uniform(1.2, 2.6) * S
        dark = k < n * .15
        f = rng.uniform(.62, .8) if dark else rng.uniform(.86, 1.1)
        band = .96 + .08 * np.sin(x0 / (w * S) * 6.28 * 3 + 1.3)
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
        # Above the jawline the locks lie on the face (cheeks, jaw, chin); below it they hang forward.
        jy = cfg.get('jaw_y', 1.808) + cfg.get('jaw_rise', 9.) * x ** 2
        wf = smooth((y - jy) / .025)
        zf = face_z(x.ravel(), y.ravel()).reshape(x.shape)
        zb = wf * zf + (1 - wf) * zb
        thick = (.006 + .026 * np.clip(1 - s, 0, 1) ** .7 * smooth(s / .12 + .3)) * np.sqrt(np.clip(1 - f ** 2, 0, 1))
        thick = thick * (1 - .65 * wf * np.clip(np.abs(f) * 1.6, 0, 1))      # close-cropped on the cheeks
        return np.stack([x, y, zb + thick * d], -1)

    def snormal(f, s, d=1.):
        e = 1e-3
        du = surf(f + e, s, d) - surf(f - e, s, d); dv = surf(f, s + e, d) - surf(f, s - e, d)
        n = np.cross(dv, du); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12
        return n * np.sign(n[..., 2:3] + 1e-9)

    V, N, UV, T, S_, C_ = [], [], [], [], [], []
    seg = cfg.get("segments", 10)

    def ribbon(Cp, nrm, width, s, shade):
        """A narrow card along the path Cp, lying in the beard's surface (across = tangent x normal)."""
        tan = np.gradient(Cp, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-12
        acr = np.cross(tan, nrm); acr /= np.linalg.norm(acr, axis=1, keepdims=True) + 1e-12
        base = sum(len(v) for v in V); o = len(Cp)
        V.append(np.r_[Cp - acr * width[:, None] / 2, Cp + acr * width[:, None] / 2]); N.append(np.r_[nrm, nrm])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Cp, axis=0), axis=1))]
        u0 = rng.uniform(0, .75)
        UV.append(np.r_[np.c_[np.full(o, u0), L / .45], np.c_[np.full(o, u0 + .25), L / .45]])
        S_.append(np.r_[s, s]); C_.append(np.r_[shade, shade])
        for i in range(o - 1):
            T.extend([(base + i, base + o + i, base + o + i + 1), (base + i, base + o + i + 1, base + i + 1)])

    # Strand clumps through the whole volume: inner ones short and in shadow, outer ones long and lit;
    # they gather toward the point like the art's, with a slight wave each.
    nl = cfg.get('clumps', 2000)
    for k in range(nl):
        d0 = rng.uniform(.15, 1.08) ** .7
        f0 = np.clip(rng.normal(0, .45), -.98, .98)
        s1 = np.clip(1 - .45 * abs(f0) ** 1.3 * rng.uniform(.4, 1.2) - (1 - d0) * rng.uniform(0, .35), .25, 1.)
        s = np.linspace(rng.uniform(0, .03), s1, seg + 1)
        wav = rng.uniform(.01, .035)
        f = f0 * (1 - .45 * smooth(s)) + wav * np.sin(s * rng.uniform(5, 11) + rng.uniform(0, 6.3)) * (.3 + s)
        dd_ = np.clip(d0 + .08 * np.sin(s * rng.uniform(3, 7) + rng.uniform(0, 6.3)), 0, 1.1)
        Cp = surf(f, s, dd_)
        width = rng.uniform(.004, .009) * (1 - .7 * (s / max(s1, 1e-3)) ** 2)
        shade = (.38 + .62 * np.clip(dd_, 0, 1)) * (.7 + .3 * smooth(s / .15)) * rng.uniform(.85, 1.06)
        # Light the beard as a rounded mass: the surface normal bent outward toward the sides, with a little
        # per-lock jitter so neighbouring locks catch the light differently.
        nb = snormal(f, s) + np.c_[np.sign(f) * np.abs(f) ** 1.2 * .9, np.zeros_like(f), np.zeros_like(f)] + rng.normal(0, .18, 3)
        nb /= np.linalg.norm(nb, axis=1, keepdims=True)
        ribbon(Cp, nb, width, s, shade)
    # Moustache: from under the nose over the lip, drooping past the mouth corners into the beard.
    for side in (-1, 1):
        for k in range(cfg.get('moustache', 110)):
            x0 = side * rng.uniform(.002, .024)
            s = np.linspace(0, 1, seg + 1)
            reach = rng.uniform(.7, 1.)
            x = x0 + side * (.012 * smooth(s * 1.6) + .004 * s) * (1 - .4 * abs(x0) / .024)
            y = cfg['nose_y'] - .002 * rng.random() - (cfg['nose_y'] - (r1 - .03 * reach)) * s ** .9
            z0 = face_z(np.array([x0]), np.array([cfg['nose_y'] - .004]))[0]
            zr = face_z(x, y)
            z = np.maximum(zr, z0 - .004 - .03 * smooth(s * 2.2)) + rng.uniform(.001, .004)
            Cp = np.c_[x, y, z]
            nrm = np.tile([0, 0, 1.], (len(s), 1)); nrm[:, 0] = side * .3 * s; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
            width = rng.uniform(.003, .006) * (1 - .8 * s ** 1.5)
            shade = (.72 + .28 * smooth(s / .2)) * rng.uniform(.88, 1.05)
            ribbon(Cp, nrm, width, s * .3, shade)
    # Core: the volume's outer surface at most of its depth, opaque, so no chest shows between locks.
    nf, seg_c = 21, 30
    fs_ = np.linspace(-1, 1, nf); ss = np.linspace(.06, 1, seg_c + 1)
    Fg, Sg = np.meshgrid(fs_, ss, indexing='ij')
    Cg = surf(Fg, Sg, .62)
    ng = snormal(Fg, Sg)
    base_core = sum(len(v) for v in V)
    V.append(Cg.reshape(-1, 3)); N.append(ng.reshape(-1, 3))
    Lc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Cg[nf // 2], axis=0), axis=1))]
    UV.append(np.c_[np.repeat(np.linspace(0, 1, nf), seg_c + 1), np.tile(Lc / .5, nf)])
    S_.append(np.tile(ss, nf)); C_.append(np.full(Cg.size // 3, .64))
    first = len(T)
    o = seg_c + 1
    for j in range(nf - 1):
        for i in range(seg_c):
            a = base_core + j * o + i; b = a + o
            T += [(a, b, b + 1), (a, b + 1, a + 1)]
    return np.concatenate(V), np.concatenate(N), np.concatenate(UV), np.array(T), np.concatenate(S_), first, np.concatenate(C_)
