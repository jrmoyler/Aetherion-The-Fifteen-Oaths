"""Model a hero's props from heroes.json and the art: a caged folio at the hip and plated bracers.

python props_from_art.py head.glb out.glb

Props are separate skinned primitives (extras role 'prop') with their own small painted atlas, so the
projected art never has to colour them. A prop may name a box of the base mesh it replaces: every texture
island of the base that lies (90%) inside that box is dropped, which takes the base model's own crude
version off without touching the robe around it.
"""
import io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from gltf_rig import Glb
from export_art_glb import Writer

# Atlas cells (u0, v0, u1, v1), three across and two down, v down.
def _cell(i, j):
    return (i / 3, j / 2, (i + 1) / 3, (j + 1) / 2)
PAGES, LEAF, IRON, PLATE, WRAP, STRAP = _cell(0, 0), _cell(1, 0), _cell(2, 0), _cell(0, 1), _cell(1, 1), _cell(2, 1)


def atlas(cfg, n=1152):
    """Painted atlas and its PBR maps: page edges, the pale mottled outer leaves, blackened iron, the
    brushed steel bracer plate with its ice-blue trim, the dark leather wrap under it and strap leather.
    Returns three JPEGs: base colour, occlusion/roughness/metal (glTF packing) and a tangent normal map."""
    rng = np.random.default_rng(7)
    cw, ch = n // 3, n // 2
    img = np.zeros((n, n, 3)); hgt = np.zeros((n, n)); mr = np.zeros((n, n, 3)); mr[..., 0] = 1
    yy, xx = np.mgrid[0:ch, 0:cw] / np.array([ch, cw])[:, None, None]
    def noise(scale, amp, aniso=(1, 1)):
        a = ndi.gaussian_filter(rng.standard_normal((ch, cw)), (scale * aniso[0], scale * aniso[1]), mode='wrap')
        return 1 + amp * a / (a.std() + 1e-9)
    def put(i, j, a, h, rough, metal):
        sl = np.s_[j * ch:(j + 1) * ch, i * cw:(i + 1) * cw]
        img[sl] = a; hgt[sl] = h; mr[sl + (1,)] = rough; mr[sl + (2,)] = metal
    pale = np.array(cfg.get('pages', [.80, .88, .93]))
    # Page edges: hundreds of thin leaves, a dark hairline between them, wavy and uneven.
    wob = .35 * ndi.gaussian_filter(rng.standard_normal((ch, cw)), (2, 14), mode='wrap')
    leaf = np.abs(np.sin(np.pi * (yy * 140 + wob))) ** .35
    put(0, 0, pale * (.62 + .38 * leaf[..., None]) * noise(3, .05, (.3, 3))[..., None], leaf * .6, .82, 0)
    # Outer leaves: pale ice-blue with long blue-grey streaks (the art's mottled pages), softly cockled.
    streak = noise(6, .6, (.15, 4))
    blue = np.array(cfg.get('streak', [.50, .62, .72]))
    k = np.clip((streak - 1) * 1.4, 0, 1)[..., None]
    cock = noise(16, 1, (1, 1)) - 1
    rim = np.clip(np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)) / .12, 0, 1) ** .5     # grimed toward the cage
    fine = np.abs(np.sin(np.pi * (xx * 90 + .3 * ndi.gaussian_filter(rng.standard_normal((ch, cw)), (12, 2), mode='wrap')))) ** .4
    put(1, 0, (pale * (1 - k) + blue * k) * (.72 + .28 * rim)[..., None] * (.85 + .15 * fine)[..., None] * (1 + .06 * cock)[..., None],
        .5 * cock + .3 * fine, .8, 0)
    # Iron: blackened and hammered, lighter where hands have worn it.
    ham = noise(3, 1) - 1
    put(2, 0, np.array(cfg.get('iron', [.24, .25, .27])) * (1 + .18 * ham)[..., None] * noise(1, .05)[..., None], .5 * ham,
        np.clip(.5 + .12 * ham, .3, .7), .85)
    # Bracer plate: brushed steel, an ice-blue enamelled band round all four edges and a rolled rim.
    b = cfg.get('bracer', {})
    brush = noise(.6, 1, (40, .02)) - 1
    plate = np.array(b.get('colour', [.36, .39, .43])) * (1 + .07 * brush)[..., None] * noise(9, .05)[..., None]
    trim = np.array(b.get('trim', [.55, .78, .86]))
    edge = np.minimum(np.minimum(yy, 1 - yy) * 4, np.minimum(xx, 1 - xx))     # v spans a long plate
    band = (edge > .016) & (edge < .05)
    plate[band] = trim * noise(2, .06)[band][:, None]
    plate[edge <= .016] *= .75
    h = .004 * brush + .9 * np.clip(1 - edge / .016, 0, 1) ** 2 + .35 * band
    put(0, 1, plate, h, np.where(band, .42, .34), np.where(band, .1, .9))
    # Wrap: dark brown leather in overlapping diagonal turns.
    ph = (yy * 14 + xx * 1.0) % 1
    turns = np.clip(np.sin(np.pi * ph), 0, 1) ** .6
    grain = noise(1, 1) - 1
    wrap = np.array(b.get('wrap', [.13, .10, .09])) * (.6 + .5 * turns[..., None]) * (1 + .1 * grain)[..., None]
    put(1, 1, wrap, turns + .1 * grain, .6, 0)
    grain = noise(1.2, 1) - 1
    put(2, 1, np.array(cfg.get('strap', [.17, .12, .09])) * (1 + .12 * grain)[..., None] * noise(3, .1)[..., None], .2 * grain, .58, 0)
    # Height to a tangent normal map (glTF: +x along u, +y toward the image top).
    hs = ndi.gaussian_filter(hgt, .8)
    du = np.gradient(hs, axis=1); dv = np.gradient(hs, axis=0)
    nrm = np.dstack([-du * 6, dv * 6, np.ones_like(hs)]); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    out = []
    for a in (np.clip(img, 0, 1), mr, nrm * .5 + .5):
        buf = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(buf, 'JPEG', quality=90)
        out.append(buf.getvalue())
    return out


def quad_uv(region, s, t):
    u0, v0, u1, v1 = region
    return np.c_[u0 + (u1 - u0) * np.clip(s, 0, 1), v0 + (v1 - v0) * np.clip(t, 0, 1)]


class Mesh:
    def __init__(self):
        self.V, self.N, self.U, self.T = [], [], [], []
        self.n = 0

    def add(self, V, N, U, T):
        self.V.append(V); self.N.append(N); self.U.append(U); self.T.append(T + self.n); self.n += len(V)

    def cuboid(self, c, R, half, region):
        """Box with flat faces. R columns are its local axes; region is one atlas cell or one per face axis.
        Texture v runs along the face's higher local axis (across the thickness on a book's edges)."""
        for ax in range(3):
            for sgn in (-1, 1):
                a1, a2 = [k for k in range(3) if k != ax]
                corners = []
                for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    q = np.zeros(3); q[ax] = sgn * half[ax]; q[a1] = s1 * half[a1]; q[a2] = s2 * half[a2]
                    corners.append(c + R @ q)
                V = np.array(corners)
                nrm = R[:, ax] * sgn
                st = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)
                U = quad_uv(region[ax] if isinstance(region, dict) else region, st[:, 0], st[:, 1])
                T = np.array([[0, 1, 2], [0, 2, 3]])
                if np.dot(np.cross(V[1] - V[0], V[2] - V[0]), nrm) < 0:
                    T = T[:, ::-1]
                self.add(V, np.tile(nrm, (4, 1)), U, T)

    def arrays(self):
        return np.concatenate(self.V), np.concatenate(self.N), np.concatenate(self.U), np.concatenate(self.T)


def vnormals(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, T[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def folio(cfg, body):
    """Stack of pale pages held in an iron cage of bars, clamped twice and hung from the belt; set against
    the robe with a small gap."""
    w, h, t = cfg['size']
    yaw = np.radians(cfg.get('yaw_deg', 0))
    # Local axes: u across the face, y up, n out of the face (yaw 0 faces the character's right, -X).
    n = np.array([-np.cos(yaw), 0, -np.sin(yaw)]); y = np.array([0, 1., 0]); u = np.cross(y, n)
    R = np.c_[u, y, n]
    c = np.array(cfg['centre'], float)
    rel = (body - c) @ R
    foot = (np.abs(rel[:, 0]) < w / 2 + .01) & (np.abs(rel[:, 1]) < h / 2)
    if foot.any():
        inner = rel[foot, 2].max() + cfg.get('clear', .01)
        c = c + n * (inner + t / 2)
        print('FOLIO moved %.3f along its face normal' % (inner + t / 2))
    m = Mesh()
    pw, ph, pt = w / 2 - .006, h / 2 - .006, t / 2 - .006
    m.cuboid(c, R, [pw, ph, pt], {0: PAGES, 1: PAGES, 2: LEAF})          # page block: leaves on the faces
    bar = .006
    for s in (-1, 1):
        f0 = c + n * s * (pt + bar)
        for k in (-.42, -.14, .14, .42):                                # vertical cage bars on both faces
            m.cuboid(f0 + u * k * w, R, [bar, ph + 2 * bar, bar], IRON)
        for j in (-1, 1):                                                # frame top and bottom of each face
            m.cuboid(f0 + y * j * (ph + bar), R, [pw + bar, bar, bar], IRON)
    for k in (-.42, -.14, .14, .42):                                    # bars cross over top and bottom
        for j in (-1, 1):
            m.cuboid(c + u * k * w + y * j * (ph + bar), R, [bar, bar, pt + 2 * bar], IRON)
    for k in (-1, 1):                                                    # corner posts
        for s in (-1, 1):
            m.cuboid(c + u * k * (pw + bar) + n * s * (pt + bar), R, [bar * 1.3, ph + 2.5 * bar, bar * 1.3], IRON)
    for sy in (-.2, .2):                                                 # two clamps with a block on the outside
        yc = c + y * sy * h
        m.cuboid(yc, R, [pw + 2.6 * bar, .011, pt + 2.6 * bar], IRON)
        m.cuboid(yc + n * (pt + 3.5 * bar), R, [.028, .02, .005], IRON)
        m.cuboid(yc - u * (pw + 3 * bar), R, [.005, .02, .022], IRON)
    top = c + y * (ph + 2 * bar)                                         # hanger: two rods and a strap to the belt
    for k in (-1, 1):
        m.cuboid(top + u * k * w * .3 + y * .022, R, [bar, .022, bar], IRON)
    m.cuboid(top + y * .046, R, [w * .3 + bar, bar, bar], IRON)
    m.cuboid(top + y * .07, R, [.012, .024, .003], STRAP)
    return m.arrays()


def shell(a, E, L, tt, TH, rad, thick, closed):
    """Plate of given outer radius over a (ring x column) grid of axis parameter tt and angle TH, with a
    thickness and rims all round (sides too unless it closes on itself). Returns V, T, (u, v) per vertex."""
    e1, e2, e3 = E
    rings, cols = tt.shape
    def pts(r):
        return (a + L * tt[..., None] * e1 + r[..., None] * (np.cos(TH)[..., None] * e2 + np.sin(TH)[..., None] * e3)).reshape(-1, 3)
    outer, inner = pts(rad), pts(rad - thick)
    no = len(outer)
    gid = lambda i, j: i * cols + j
    T = []
    for i in range(rings - 1):
        for j in range(cols - 1):
            p, q, r_, s_ = gid(i, j), gid(i, j + 1), gid(i + 1, j + 1), gid(i + 1, j)
            T += [[p, q, r_], [p, r_, s_], [no + p, no + r_, no + q], [no + p, no + s_, no + r_]]
    for i, flip in ((0, True), (rings - 1, False)):
        for j in range(cols - 1):
            p, q = gid(i, j), gid(i, j + 1)
            f = [[p, no + q, q], [p, no + p, no + q]]
            T += [x[::-1] for x in f] if flip else f
    if not closed:
        for j, flip in ((0, False), (cols - 1, True)):
            for i in range(rings - 1):
                p, q = gid(i, j), gid(i + 1, j)
                f = [[p, no + q, q], [p, no + p, no + q]]
                T += [x[::-1] for x in f] if flip else f
    T = np.array(T)
    V = np.r_[outer, inner]
    # Outer shell must face away from the axis.
    k = (rings - 1) * (cols - 1) * 4
    f = np.cross(V[T[:k:4, 1]] - V[T[:k:4, 0]], V[T[:k:4, 2]] - V[T[:k:4, 0]])
    rel = V[T[:k:4, 0]] - a
    if (f * (rel - np.outer(rel @ e1, e1))).sum() < 0:
        T = T[:, ::-1]
    s = np.repeat(np.linspace(0, 1, rings), cols)
    uu = np.tile(np.linspace(0, 1, cols), rings)
    return V, T, np.tile(np.c_[uu, s], (2, 1))


def bracer(cfg, side, rest, body, body_idx, dom_names):
    """Dark leather wrap from wrist to below the elbow, and over its outer face a plate that stands off the
    arm toward the elbow and ends in a point there, trimmed in ice blue. Both are fitted to the arm's own
    radius and skinned to the forearm."""
    a, b = rest[f'forearm.{side}'], rest[f'hand.{side}']
    L = np.linalg.norm(b - a); e1 = (b - a) / L
    lat = np.array([-1. if side == 'R' else 1., 0, -.35])               # the outer face, a little to the back
    e2 = lat - (lat @ e1) * e1; e2 /= np.linalg.norm(e2); e3 = np.cross(e1, e2)
    arm = np.array([nm.endswith('.' + side) and nm.split('.')[0] in ('forearm', 'forearm_twist', 'hand')
                    for nm in dom_names])
    P = body[arm]
    rel = P - a
    t = rel @ e1 / L
    th = np.arctan2(rel @ e3, rel @ e2)
    r = np.linalg.norm(rel - np.outer(rel @ e1, e1), axis=1)
    nt, nth = 40, 48
    keep = (t > -.05) & (t < 1.02) & (r < .12)
    ti = np.clip(((t[keep] + .05) / 1.07 * nt).astype(int), 0, nt - 1)
    hi = ((th[keep] + np.pi) / (2 * np.pi) * nth).astype(int) % nth
    prof = np.zeros((nt, nth))
    np.maximum.at(prof, (ti, hi), r[keep])
    for _ in range(60):                                                  # fill empty bins from their neighbours
        z = prof == 0
        if not z.any():
            break
        nb = np.stack([np.roll(prof, s_, ax) for ax in (0, 1) for s_ in (-1, 1)])
        cnt = (nb > 0).sum(0)
        prof = np.where(z & (cnt > 0), nb.sum(0) / np.maximum(cnt, 1), prof)
    # Over the cloth, not into every fold: drop spikes, then keep the outer envelope smooth.
    prof = ndi.median_filter(prof, size=(3, 5), mode='wrap')
    prof = ndi.gaussian_filter(ndi.maximum_filter(prof, size=(3, 3), mode='wrap'), (1.2, 2.), mode=('nearest', 'wrap'))
    def radius(tt, TH):
        x = np.clip((tt + .05) / 1.07 * nt - .5, 0, nt - 1)
        yv = (TH + np.pi) / (2 * np.pi) * nth - .5
        return ndi.map_coordinates(prof, [x.ravel(), yv.ravel() % nth], order=1, mode='grid-wrap').reshape(tt.shape)
    t1, off = cfg['to_t'], cfg['offset']
    E = (e1, e2, e3)
    # Wrap: a closed sleeve.
    rings, seg = 16, 36
    s = np.linspace(0, 1, rings)[:, None]
    TH = np.broadcast_to(np.linspace(-np.pi, np.pi, seg + 1)[None], (rings, seg + 1))
    tt = cfg['wrap_from'] + (t1 - cfg['wrap_from']) * s + 0 * TH
    rw = radius(tt, TH) + off
    V1, T1, uv1 = shell(a, E, L, tt, TH, rw, .003, True)
    U1 = quad_uv(WRAP, uv1[:, 0], uv1[:, 1])
    # Plate: the outer face only, standing off toward a pointed elbow end.
    half = np.radians(cfg.get('plate_half_deg', 80))
    TH = np.broadcast_to(np.linspace(-half, half, seg // 2 + 1)[None], (rings, seg // 2 + 1))
    pt = np.cos(TH / half * np.pi / 2) ** 2                             # 1 on the outer line, 0 at the plate's edges
    t0 = cfg['from_t']
    tend = t0 - cfg['point'] / L * pt
    tt = tend + (t1 - .015 - tend) * s
    elbow = np.clip((t0 + .4 - tt) / .4, 0, 1) ** 1.6
    rp = radius(np.clip(tt, cfg['wrap_from'], t1), TH) + off + .004 + cfg['flare'] * elbow * (.25 + .75 * pt)
    V2, T2, uv2 = shell(a, E, L, tt, TH, rp, .004, False)
    U2 = quad_uv(PLATE, uv2[:, 0], uv2[:, 1])
    V = np.r_[V1, V2]; T = np.r_[T1, T2 + len(V1)]; U = np.r_[U1, U2]
    N = vnormals(V, T)
    # Skin from the nearest forearm vertex under each point, kept off the upper arm so the plate is rigid.
    rel = V - a
    tv = np.clip(rel @ e1 / L, t0 + .05, 1.)
    radial = rel - np.outer(rel @ e1, e1)
    rn = np.linalg.norm(radial, axis=1, keepdims=True)
    spot = a + np.outer(tv * L, e1) + radial / np.maximum(rn, 1e-9) * np.minimum(rn, .05)
    near = cKDTree(P).query(spot)[1]
    return V, N, U, T, body_idx[arm][near]


def fill_holes(P, idx, keep, bulge=.06, rings=6):
    """Close the holes that dropping base triangles opened (the base model often has no cloth under a
    prop). Each new boundary loop is filled with rings shrinking to its centre, bulged slightly outward
    like cloth. Returns (src vertex for each new vertex, new positions, new triangles in old+new ids)."""
    key, inv = np.unique(np.round(P, 4), axis=0, return_inverse=True); inv = inv.ravel()
    rep = np.zeros(len(key), int); rep[inv] = np.arange(len(P))
    def boundary(tris):
        tw = inv[tris]
        de = set(map(tuple, np.r_[tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]].tolist()))
        return {e for e in de if (e[1], e[0]) not in de}
    new = boundary(idx[keep]) - boundary(idx)
    nxt = {}
    for a, b in new:                                                     # the fill runs each edge backwards
        nxt.setdefault(b, []).append(a)
    src, pos, tris = [], [], []
    base = len(P)
    while nxt:
        start = next(iter(nxt)); loop = [start]; cur = start; closed = False
        while cur in nxt:
            nb = nxt[cur].pop()
            if not nxt[cur]:
                del nxt[cur]
            if nb == start:
                closed = True; break
            loop.append(nb); cur = nb
        if not closed or len(loop) < 3:
            continue
        Lp = key[loop]; c = Lp.mean(0)
        nrm = np.zeros(3)                                                # Newell normal of the fill's orientation
        for i in range(len(Lp)):
            p_, q_ = Lp[i], Lp[(i + 1) % len(Lp)]
            nrm += np.cross(p_ - c, q_ - c)
        nrm /= max(np.linalg.norm(nrm), 1e-12)
        rad = np.linalg.norm(Lp - c, axis=1).mean()
        ids = [[rep[v] for v in loop]]
        for k in range(1, rings + 1):
            f = k / rings
            ring = Lp + (c - Lp) * f
            if k == rings:
                ring = ring[:1]
            ids.append(list(range(base + len(pos), base + len(pos) + len(ring))))
            pos += list(ring); src += [rep[v] for v in loop[:len(ring)]]
        m = len(loop)
        # Relax the inner rings toward a minimal surface between the cloth around the hole.
        ring_pos = [Lp] + [np.array([pos[i - base] for i in ids[k]]) for k in range(1, rings + 1)]
        for _ in range(200):
            for k in range(1, rings):
                prv = ring_pos[k - 1]; nx = ring_pos[k + 1] if k + 1 < rings else np.repeat(ring_pos[rings], m, 0)
                cur = ring_pos[k]
                ring_pos[k] = .5 * cur + .5 * (.25 * (np.roll(cur, 1, 0) + np.roll(cur, -1, 0)) + .25 * (prv + nx))
            ring_pos[rings] = .5 * ring_pos[rings] + .5 * ring_pos[rings - 1].mean(0, keepdims=True)
        for k in range(1, rings + 1):
            bump = nrm * bulge * rad * (1 - (1 - k / rings) ** 2)
            for q, i in enumerate(ids[k]):
                pos[i - base] = ring_pos[k][q] + bump
        for k in range(rings):
            A_, B_ = ids[k], ids[k + 1]
            for i in range(m):
                j = (i + 1) % m
                if len(B_) == 1:
                    tris.append([A_[i], A_[j], B_[0]])
                else:
                    tris += [[A_[i], A_[j], B_[j]], [A_[i], B_[j], B_[i]]]
        print('FILLED hole of', m, 'edges, radius %.3f' % rad)
    return np.array(src, int), np.array(pos).reshape(-1, 3), np.array(tris, int).reshape(-1, 3)


def main():
    src, out = sys.argv[1], sys.argv[2]
    g = Glb(src); d = g.doc
    hero = json.loads((HERE / 'heroes.json').read_text())[Path(src).stem.split('.')[0]]
    prim = d['meshes'][0]['primitives'][0]
    A = {k: g.accessor(v) for k, v in prim['attributes'].items()}
    idx = g.accessor(prim['indices']).ravel().astype(np.int64).reshape(-1, 3)
    P = A['POSITION'].astype(np.float64)
    J, Wt = A['JOINTS_0'].astype(np.int64), A['WEIGHTS_0'].astype(np.float64)
    dom = J[np.arange(len(J)), Wt.argmax(1)]
    world = g.world()
    rest = {nm: world[j][:3, 3] for nm, j in zip(g.names, g.joints)}

    keep = np.ones(len(idx), bool)
    for pc in hero.get('props', []):
        if 'replaces' in pc:
            lo, hi = np.array(pc['replaces'])
            n = len(P); e = np.r_[idx[:, [0, 1]], idx[:, [1, 2]]]
            _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
            tl = lab[idx[:, 0]]
            c = P[idx].mean(1)
            inside = ((c > lo) & (c < hi)).all(1)
            frac = np.bincount(tl, inside, minlength=n) / np.maximum(np.bincount(tl, minlength=n), 1)
            gone = frac[tl] > .9
            if 'cut_box' in pc:                                          # parts fused into the cloth: cut by box
                clo, chi = np.array(pc['cut_box'])
                gone |= ((P[idx] > clo) & (P[idx] < chi)).all((1, 2))
            keep &= ~gone
            print('REPLACED', pc['type'], int(gone.sum()), 'base tris')
    fsrc, fpos, ftri = fill_holes(P, idx, keep)
    used = np.unique(idx[keep])
    body = np.r_[P[used], fpos]

    w = Writer(g); dd = w.doc
    tex = []
    for nm, data in zip(('props', 'props_mr', 'props_normal'), atlas({**hero.get('props_style', {}), 'bracer': hero.get('bracer', {})})):
        dd['images'].append({'name': nm, 'mimeType': 'image/jpeg', 'bufferView': w.view(data)})
        dd['textures'].append({'source': len(dd['images']) - 1}); tex.append({'index': len(dd['textures']) - 1})
    dd['materials'].append({'name': 'props', 'pbrMetallicRoughness': {'baseColorTexture': tex[0], 'metallicRoughnessTexture': tex[1],
                                                                       'metallicFactor': 1.0, 'roughnessFactor': 1.0},
                            'normalTexture': tex[2]})
    mat = len(dd['materials']) - 1
    names = [g.names[k] for k in dom[used]] + ['_fill'] * len(fpos)
    for pc in hero.get('props', []):
        if pc['type'] == 'folio':
            V, N, U, T = folio(pc, body)
            jj = g.names.index(pc.get('joint', 'hips'))
            Jn = np.zeros((len(V), 4), np.uint16); Jn[:, 0] = jj
            Wn = np.zeros((len(V), 4), np.float32); Wn[:, 0] = 1
        elif pc['type'] == 'bracer':
            V, N, U, T, nv = bracer(hero['bracer'], pc['side'], rest, body, np.r_[used, fsrc], names)
            Jn, Wn = A['JOINTS_0'][nv].astype(np.uint16), A['WEIGHTS_0'][nv].astype(np.float32)
        else:
            raise ValueError(pc['type'])
        p = {'attributes': {'POSITION': w.acc(V.astype(np.float32), 'VEC3', minmax=True), 'NORMAL': w.acc(N.astype(np.float32), 'VEC3'),
                            'TEXCOORD_0': w.acc(U.astype(np.float32), 'VEC2'), 'JOINTS_0': w.acc(np.ascontiguousarray(Jn), 'VEC4'),
                            'WEIGHTS_0': w.acc(np.ascontiguousarray(Wn), 'VEC4')},
             'indices': w.acc(T.astype(np.uint32).ravel(), 'SCALAR', 34963), 'material': mat,
             'extras': {'role': 'prop', 'prop': pc['type'] + ('.' + pc['side'] if 'side' in pc else '')}}
        dd['meshes'][0]['primitives'].append(p)
        print('PROP', p['extras']['prop'], 'verts', len(V), 'tris', len(T))
    p0 = dict(prim)
    if len(fpos):
        tri = np.r_[idx[keep], ftri]
        attrs = {}
        allP = np.r_[P, fpos]
        Nn = vnormals(allP, tri)
        for k, arr in A.items():
            add = arr[fsrc].copy()
            if k == 'POSITION':
                add = fpos.astype(arr.dtype)
            elif k == 'NORMAL':
                add = Nn[len(P):].astype(arr.dtype)
            elif k == '_REGION':
                add = np.zeros_like(add)
            cat = np.r_[arr, add]
            if cat.dtype == np.uint8:
                cat = cat.astype(np.float32) / 255 if k == 'COLOR_0' else cat.astype(np.uint16)
            attrs[k] = w.acc(np.ascontiguousarray(cat), {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[cat.shape[1]], minmax=(k == 'POSITION'))
        p0['attributes'] = attrs
    else:
        tri = idx[keep]
    p0['indices'] = w.acc(tri.astype(np.uint32).ravel(), 'SCALAR', 34963)
    dd['meshes'][0]['primitives'][0] = p0
    w.save(out)
    print('WROTE', out)


if __name__ == '__main__':
    main()
