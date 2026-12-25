"""Shared brushes for the painted interface art: noise, relief lighting, smears and the painterly finish."""
import numpy as np
from scipy import ndimage as nd

S = 512
Y, X = np.mgrid[0:S, 0:S].astype(np.float32) / S
_noise = {}

def rng(seed): return np.random.default_rng(abs(int(seed)) % (2**32))

def fbm(seed, freq=4, octaves=4, gain=.5, sx=1., sy=1.):
    """Tileless value noise, about -1..1. Cached by a few base seeds and rolled, so hundreds of icons stay quick."""
    base = (seed % 7, freq, octaves, gain, sx, sy)
    if base not in _noise:
        r, out, amp, total = rng(977 + base[0] * 31 + int(freq * 10)), np.zeros((S, S), np.float32), 1., 0.
        for o in range(octaves):
            f = freq * 2 ** o; gx, gy = max(2, int(f * sx)), max(2, int(f * sy))
            grid = np.pad(r.random((gy, gx), dtype=np.float32) * 2 - 1, 3, mode='wrap')
            yy = np.linspace(3, 3 + gy, S, endpoint=False); xx = np.linspace(3, 3 + gx, S, endpoint=False)
            out += amp * nd.map_coordinates(grid, np.meshgrid(yy, xx, indexing='ij'), order=3, mode='wrap', prefilter=False).astype(np.float32)
            total += amp * .55; amp *= gain
        _noise[base] = np.clip(out / total, -1.6, 1.6)
    k = (seed * 97) % S
    return np.roll(_noise[base], (k, (seed * 61) % S), (0, 1))

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32) ** 2.2

def ramp(t, stops):
    """Colour along a ramp of (position, '#hex')."""
    t = np.clip(t, 0, 1); xs = [p for p, _ in stops]; cs = np.array([hexrgb(c) for _, c in stops])
    return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def blur(a, r):
    if a.ndim == 3: return np.stack([nd.gaussian_filter(a[..., i], r) for i in range(a.shape[2])], -1)
    return nd.gaussian_filter(a, r)

def cells(seed, count, jitter=1.):
    """Voronoi: (distance to nearest edge-ish, cell id, per-cell random vector)."""
    r = rng(seed); p = r.random((count, 2)).astype(np.float32) * 1.2 - .1
    d = np.full((S, S), 9., np.float32); d2 = d.copy(); who = np.zeros((S, S), np.int32)
    for i, (px, py) in enumerate(p):
        e = np.hypot(X - px, Y - py); near = e < d; d2 = np.where(near, d, np.minimum(d2, e)); who = np.where(near, i, who); d = np.where(near, e, d)
    v = (r.random((count, 3)).astype(np.float32) * 2 - 1)
    return (d2 - d), who, v[who]

def relief(mask, width=.028, fill=.62):
    """A lit body out of a line mark: strokes stand proud, the shapes they close carry a lower dome."""
    solid = mask > .5; inside = nd.binary_fill_holes(solid) & ~solid
    d = nd.distance_transform_edt(solid).astype(np.float32) / S
    line = np.sqrt(np.clip(1 - (1 - np.clip(d / width, 0, 1)) ** 2, 0, 1))
    di = nd.distance_transform_edt(inside).astype(np.float32) / S
    dome = fill * (.45 + .55 * (1 - np.exp(-di / .07))) * (di > 0)
    out = nd.distance_transform_edt(~(solid | inside)).astype(np.float32) / S
    return line, dome, inside, out

def normals(h, depth=.05, soft=1.6):
    h = nd.gaussian_filter(h, soft); gy, gx = np.gradient(h * depth * S)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)

L = np.array([-.52, -.66, .54], np.float32); L /= np.linalg.norm(L)
R = np.array([.7, .5, .3], np.float32); R /= np.linalg.norm(R)
def light(n, gloss=24, spec=.5):
    """(key diffuse, highlight, cool bounce from below right)."""
    half = L + np.array([0, 0, 1], np.float32); half /= np.linalg.norm(half)
    return np.clip(n @ L, 0, 1), spec * np.clip(n @ half, 0, 1) ** gloss, np.clip(n @ R, 0, 1) ** 2

def smear(mask, dx, dy, steps=26, decay=.93, wobble=None, amount=.0):
    """Drag a mask along a direction field (pixels per step), keeping the brightest trace. Half resolution."""
    m = mask[::2, ::2]; h = m.shape[0]; yy, xx = np.mgrid[0:h, 0:h].astype(np.float32)
    dx = (dx[::2, ::2] if np.ndim(dx) else dx) * .5; dy = (dy[::2, ::2] if np.ndim(dy) else dy) * .5
    out = m.copy(); cur = m
    for k in range(steps):
        ox, oy = dx, dy
        if wobble is not None:
            w = np.roll(wobble, 23 * k, 0)[::2, ::2]; ox = ox + w * amount
        cur = nd.map_coordinates(cur, [yy - oy, xx - ox], order=1, mode='constant') * decay
        out = np.maximum(out, cur)
    return np.clip(nd.zoom(out, 2, order=1), 0, 1.5)

def specks(seed, count, size=(.002, .008), where=None, stretch=None):
    """Soft round sparks (or short strokes) with individual brightness, optionally weighted by a density map."""
    r = rng(seed); out = np.zeros((S, S), np.float32); flat = None
    if where is not None: w = np.clip(where, 0, None).ravel() + 1e-6; flat = r.choice(S * S, count, p=w / w.sum())
    for i in range(count):
        x, y = (flat[i] % S / S, flat[i] // S / S) if flat is not None else r.random(2)
        s = r.uniform(*size) * r.uniform(.6, 1.4); b = r.uniform(.35, 1); a = (s * S * 3.2)
        x0, x1, y0, y1 = [int(np.clip(v, 0, S)) for v in (x * S - a * 3, x * S + a * 3 + 1, y * S - a * 3, y * S + a * 3 + 1)]
        if x1 <= x0 or y1 <= y0: continue
        u, v = X[y0:y1, x0:x1] - x, Y[y0:y1, x0:x1] - y
        if stretch is not None: c, si, k = np.cos(stretch[0]), np.sin(stretch[0]), stretch[1]; u, v = (u * c + v * si) / k, -u * si + v * c
        out[y0:y1, x0:x1] = np.maximum(out[y0:y1, x0:x1], b * np.exp(-(u * u + v * v) / (s * s)))
    return out

def over(base, colour, alpha):
    a = np.clip(alpha, 0, 1)[..., None]; return base * (1 - a) + colour * a

def kuwahara(img, r=4):
    """Eight-sector Kuwahara: flat strokes with firm edges, the look of a loaded brush."""
    k = 2 * r + 1; yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; ang = np.arctan2(yy, xx); rad = np.hypot(xx, yy); num = 0; den = 0
    lum = img @ np.array([.3, .6, .1], np.float32)
    for i in range(8):
        a = (ang - i * np.pi / 4 + np.pi) % (2 * np.pi) - np.pi
        w = np.exp(-(a / .5) ** 2) * (rad <= r) * np.exp(-(rad / r) ** 2 * .8); w[r, r] = 1.; w = (w / w.sum()).astype(np.float32)
        m = np.stack([nd.convolve(img[..., c], w, mode='nearest') for c in range(3)], -1); l = nd.convolve(lum, w, mode='nearest')
        var = np.clip(nd.convolve(lum * lum, w, mode='nearest') - l * l, 0, None); q = 1 / (1e-5 + var) ** 1.4
        num = num + m * q[..., None]; den = den + q
    return num / den[..., None]

def finish(rgb, crisp=None, brush=4, size=256, vignette=.55, seed=0):
    """Linear light in, 8-bit tile out: soft shoulder instead of clipping, brush pass, canvas tooth, dark edge."""
    x = np.clip(rgb, 0, None); peak = x.max(-1, keepdims=True)
    x = x * ((1 - np.exp(-peak * 1.25)) / np.maximum(peak * 1.12, 1e-5)); x = np.clip(x, 0, 1) ** (1 / 2.2)
    if brush: x = kuwahara(x.astype(np.float32), brush)
    if crisp is not None: x = np.clip(x + crisp[..., None] if crisp.ndim == 2 else x + crisp, 0, 1)
    edge = np.maximum(np.abs(X - .5), np.abs(Y - .5)) * 2; r = np.hypot(X - .5, Y - .5) * 1.42
    x = x * (1 - vignette * smooth(.5, 1.05, .5 * edge + .5 * r))[..., None]
    x = x * (1 + .035 * fbm(seed + 5, 60, 2)[..., None])
    k = S // size; small = x.reshape(size, k, size, k, 3).mean((1, 3)); small = small + .55 * (small - blur(small, 1.1))
    return (np.clip(small, 0, 1) * 255 + .5).astype(np.uint8)
