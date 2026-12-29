"""Modelling kit for the sanctuary plaza props (Blender 5.3, headless).

Everything is modelled in game space: metres, Y up, origin on the floor at the middle of the piece, front towards -Z
(props face the open plaza). Colours are sRGB hex. Each primitive names a surface: stone, metal, wood, cloth or glow;
the game gives those five their grain. The colour attribute carries albedo x baked ambient occlusion x edge wear, and
its alpha a roughness factor (on cloth: how firmly the weave is held, 1 = tied).

`Kit.export` writes one GLB per realm: a node per piece and level (`hero`, `hero.far`), a primitive per surface,
KHR_mesh_quantization throughout, gzip-wrapped like the district models.
"""
import bpy, bmesh, math, json, struct, gzip, random, os
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau
SURFACES = ('stone', 'metal', 'wood', 'cloth', 'glow')


def lin(hexa):
    out = []
    for i in (1, 3, 5):
        c = int(hexa[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return out


def ring(n, r=0., start=0.):
    """n points round the axis: (x, z, yaw)."""
    return [(math.sin(start + k * TAU / n) * r, math.cos(start + k * TAU / n) * r, start + k * TAU / n) for k in range(n)]


class Piece:
    def __init__(self, name, far):
        self.name, self.far = name, far
        self.bm = bmesh.new()
        self.tag = self.bm.faces.layers.int.new('surface')
        self.ink = self.bm.faces.layers.float_vector.new('ink')
        self.gloss = self.bm.faces.layers.float.new('gloss')
        self.edge = self.bm.faces.layers.int.new('edge')
        self.soft = self.bm.faces.layers.float.new('soft')
        self.stack = [Matrix.Identity(4)]

    # -------------------------------------------------------------- frames
    def push(self, x=0, y=0, z=0, ry=0., rx=0., rz=0., s=1.):
        m = Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), 'YXZ').to_matrix().to_4x4() @ Matrix.Diagonal((s, s, s, 1) if not isinstance(s, tuple) else (*s, 1))
        self.stack.append(self.stack[-1] @ m)
        return self

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.stack.pop()

    def seg(self, n, least=5):
        return max(least, round(n * (.5 if self.far else 1)))

    def _commit(self, verts, surface, ink, gloss=1., bevel=0., angle=50, wear=1.25, soft=None):
        faces = {f for v in verts for f in v.link_faces}
        col = Vector(lin(ink))
        for f in faces:
            f[self.tag], f[self.ink], f[self.gloss] = SURFACES.index(surface), col, gloss
        if soft:
            for f in faces:
                f[self.soft] = 1.
        if bevel and not self.far:
            edges = {e for f in faces for e in f.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)}
            if edges:
                made = bmesh.ops.bevel(self.bm, geom=list(edges), offset=bevel, offset_type='OFFSET', segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
                for f in made['faces']:
                    f[self.tag], f[self.ink], f[self.gloss], f[self.edge] = SURFACES.index(surface), col * wear, gloss, 1
                verts = {v for f in made['faces'] for v in f.verts} | {v for v in verts if v.is_valid}
        m = self.stack[-1]
        for v in verts:
            v.co = m @ v.co
        if m.to_3x3().determinant() < 0:
            bmesh.ops.reverse_faces(self.bm, faces=[f for f in {f for v in verts for f in v.link_faces}])

    def _mesh(self, pts, faces, *a, **k):
        vs = [self.bm.verts.new(p) for p in pts]
        for f in faces:
            try:
                self.bm.faces.new([vs[i] for i in f])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(self.bm, faces=list({f for v in vs for f in v.link_faces}))
        self._commit(vs, *a, **k)

    # -------------------------------------------------------------- solids
    def box(self, surface, ink, x, y, z, w, h, d, bevel=.03, ry=0., rx=0., rz=0., taper=1., top=None, **k):
        """Base centre at (x, y, z). taper scales the top; top=(sx, sz) scales it unevenly."""
        tx, tz = top or (taper, taper)
        with self.push(x, y, z, ry, rx, rz):
            p = [(-w / 2, 0, -d / 2), (w / 2, 0, -d / 2), (w / 2, 0, d / 2), (-w / 2, 0, d / 2)]
            p += [(a * tx, h, b * tz) for a, _, b in p]
            self._mesh(p, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], surface, ink, bevel=min(bevel, w * .3, h * .3, d * .3), **k)

    def lathe(self, surface, ink, x, y, z, profile, seg=16, ry=0., arc=TAU, rx=0., rz=0., flat=False, **k):
        """profile: [(radius, height)] from the bottom up; closed where the radius is 0."""
        n = self.seg(seg) if not flat else seg
        with self.push(x, y, z, ry, rx, rz):
            pts, faces, rows = [], [], []
            full = arc >= TAU - 1e-4
            count = n if full else n + 1
            for r, h in profile:
                if r <= 1e-5:
                    rows.append([len(pts)]); pts.append((0, h, 0))
                else:
                    rows.append(list(range(len(pts), len(pts) + count)))
                    pts += [(math.sin(j / n * arc) * r, h, math.cos(j / n * arc) * r) for j in range(count)]
            for a, b in zip(rows, rows[1:]):
                for j in range(n):
                    q = (j + 1) % count
                    if len(a) == 1 and len(b) == 1: continue
                    if len(a) == 1: faces.append((a[0], b[j], b[q]))
                    elif len(b) == 1: faces.append((a[j], a[q], b[0]))
                    else: faces.append((a[j], a[q], b[q], b[j]))
            if full:
                if len(rows[0]) > 1: faces.append(tuple(reversed(rows[0])))
                if len(rows[-1]) > 1: faces.append(tuple(rows[-1]))
            self._mesh(pts, faces, surface, ink, **k)

    def cyl(self, surface, ink, x, y, z, r0, r1, h, seg=14, bevel=0., **k):
        """Drum with a turned lip when bevelled."""
        if bevel and not self.far:
            b = min(bevel, r0 * .4, r1 * .4 if r1 > .01 else 9, h * .3)
            prof = [(r0 - b, 0), (r0, b), (r1, h - b), (max(r1 - b, 0), h)] if r1 > .01 else [(r0 - b, 0), (r0, b), (0, h)]
        else:
            prof = [(r0, 0), (r1, h)]
        self.lathe(surface, ink, x, y, z, prof, seg, **k)

    def ball(self, surface, ink, x, y, z, r, seg=14, sy=1., rows=7, **k):
        rows = self.seg(rows, 3)
        prof = [(math.sin(j / rows * math.pi) * r if 0 < j < rows else 0, -math.cos(j / rows * math.pi) * r * sy) for j in range(rows + 1)]
        self.lathe(surface, ink, x, y, z, prof, seg, **k)

    def ring(self, surface, ink, x, y, z, R, r, seg=28, tube=6, rx=0., ry=0., rz=0., arc=TAU, start=0., oval=1., **k):
        """Torus lying flat; rx = pi/2 stands it up facing Z."""
        pts = [(math.sin(start + j / self.seg(seg) * arc) * R, 0, math.cos(start + j / self.seg(seg) * arc) * R * oval) for j in range(self.seg(seg) + 1)]
        with self.push(x, y, z, ry, rx, rz):
            self.tube(surface, ink, pts, r, tube, closed=arc >= TAU - 1e-4, raw=True, **k)

    def tube(self, surface, ink, pts, r, sides=6, closed=False, flat=1., raw=False, smooth=0, twist=0., **k):
        """Rod swept along pts; r is a radius or f(t). flat squashes it (a strap); smooth inserts curve points."""
        P = [Vector(p) for p in pts]
        if smooth and len(P) > 2:
            smooth = max(1, smooth // 2) if self.far else smooth
            Q = []
            ends = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
            for i in range(1, len(ends) - 2):
                a, b, c, d = ends[i - 1:i + 3]
                for j in range(smooth):
                    t = j / smooth
                    Q.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            P = Q + [P[-1]]
        if closed: P = P[:-1]
        n, s = len(P), max(3, sides - (2 if self.far and sides > 5 else 0))
        rad = r if callable(r) else (lambda t: r)
        V, F = [], []
        up = None
        for i, p in enumerate(P):
            t = (P[(i + 1) % n] - P[i - 1]) if closed or 0 < i < n - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2])
            t = t.normalized()
            if up is None: up = Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))
            side = up.cross(t).normalized(); up = t.cross(side).normalized()
            rr = max(rad(i / max(1, n - 1)), .002)
            for j in range(s):
                a = j / s * TAU + twist * i
                V.append(tuple(p + side * math.cos(a) * rr + up * math.sin(a) * rr * flat))
        for i in range(n if closed else n - 1):
            for j in range(s):
                q = (j + 1) % s; b = ((i + 1) % n) * s
                F.append((i * s + j, i * s + q, b + q, b + j))
        if not closed: F += [tuple(range(s)), tuple(range((n - 1) * s, n * s))]
        self._mesh(V, F, surface, ink, **k)

    def beam(self, surface, ink, a, b, w, h=None, bevel=.02, **k):
        a, b = Vector(a), Vector(b); d = b - a
        self.stack.append(self.stack[-1] @ Matrix.Translation(a) @ d.to_track_quat('Y', 'Z').to_matrix().to_4x4())
        self.box(surface, ink, 0, 0, 0, w, d.length, h or w, bevel=bevel, **k); self.stack.pop()

    def plate(self, surface, ink, poly, x, y, z, th, bevel=.02, ry=0., rx=0., rz=0., standing=True, **k):
        """Polygon [(x, y)] cut from a sheet th thick, standing in XY (or lying in XZ)."""
        with self.push(x, y, z, ry, rx, rz):
            n = len(poly)
            pt = (lambda a, b, c: (a, b, c)) if standing else (lambda a, b, c: (a, c, b))
            V = [pt(a, b, -th / 2) for a, b in poly] + [pt(a, b, th / 2) for a, b in poly]
            self._mesh(V, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], surface, ink, bevel=min(bevel, th * .35), **k)

    def petal(self, surface, ink, x, y, z, length, width, curl=.5, lean=.6, ry=0., th=.05, rows=7, cup=.25, tip=0., **k):
        """A leaf, blade or shell flake growing up from its foot, leaning out along +Z and curling."""
        rows = self.seg(rows, 3)
        with self.push(x, y, z, ry):
            V, F = [], []
            cy = cz = 0.; a = lean
            for i in range(rows + 1):
                t = i / rows
                w = width * math.sin(math.pi * min(.98, (.16 + t * .84) ** .8)) / 2 + tip * t
                for u, lift in ((-1, 1), (0, 0), (1, 1)):
                    V.append((u * w, cy + math.sin(a) * cup * w * lift * -1 * -.6, cz - math.cos(a) * cup * w * lift))
                cy += math.cos(a) * length / rows; cz += math.sin(a) * length / rows; a += curl / rows
            m = len(V)
            if surface == 'cloth' and th <= .02:            # leaves are drawn from both sides already: one skin will do
                F = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(rows) for j in range(2)]
                self._mesh(V, F, surface, ink, **k); return
            V += [(p[0] * .96, p[1] + th * .2, p[2] - th) for p in V]
            for i in range(rows):
                for j in range(2):
                    q = i * 3 + j
                    F += [(q, q + 1, q + 4, q + 3), (m + q, m + q + 3, m + q + 4, m + q + 1)]
                F += [(i * 3, i * 3 + 3, m + i * 3 + 3, m + i * 3), (i * 3 + 2, m + i * 3 + 2, m + i * 3 + 5, i * 3 + 5)]
            e = rows * 3
            F += [(0, m, m + 1, 1), (1, m + 1, m + 2, 2), (e, e + 1, m + e + 1, m + e), (e + 1, e + 2, m + e + 2, m + e + 1)]
            self._mesh(V, F, surface, ink, **k)

    def crystal(self, surface, ink, x, y, z, r, h, sides=6, lean=0., ry=0., seed=0, **k):
        """Prism with a cut point, sunk a little into its base."""
        rnd = random.Random(seed * 71 + round(h * 100))
        with self.push(x, y, z, ry, lean):
            low = [(math.sin(j / sides * TAU) * r * .82, -.12 * h, math.cos(j / sides * TAU) * r * .82) for j in range(sides)]
            top = [(math.sin(j / sides * TAU) * r, h * (.66 + rnd.random() * .14), math.cos(j / sides * TAU) * r) for j in range(sides)]
            V = low + top + [(r * .2 * (rnd.random() - .5), h, r * .2 * (rnd.random() - .5))]
            self._mesh(V, [(j, (j + 1) % sides, sides + (j + 1) % sides, sides + j) for j in range(sides)] + [(sides + j, sides + (j + 1) % sides, 2 * sides) for j in range(sides)] + [tuple(range(sides))], surface, ink, bevel=k.pop('bevel', r * .07), angle=20, **k)

    def rock(self, surface, ink, x, y, z, w, h, d, seed=0, rough=.22, detail=2, ry=0., rx=0., rz=0., flat_top=False, **k):
        """Broken stone: a subdivided lump pulled about by noise and cut by a few planes."""
        rnd = random.Random(seed)
        with self.push(x, y, z, ry, rx, rz):
            made = bmesh.ops.create_icosphere(self.bm, subdivisions=1 if self.far else detail, radius=1.)
            planes = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-.5, 1), rnd.uniform(-1, 1))).normalized(), rnd.uniform(.5, .8)) for _ in range(8)]
            if flat_top: planes.append((Vector((0, 1, 0)), .62))
            for v in made['verts']:
                p = v.co.copy()
                p *= 1 + rough * noise.noise(p * 1.7 + Vector((seed * 3.1, 0, 0)))
                for n, lim in planes:
                    over = p.dot(n) - lim
                    if over > 0: p -= n * over
                v.co = Vector((p.x * w / 1.5, max(p.y, -.55) * h / 1.35 + h * .4, p.z * d / 1.5))
            self._commit(made['verts'], surface, ink, **k)

    def sheet(self, surface, ink, grid, th=.02, soft=None, **k):
        """Cloth or skin from a grid of points [row][col]. soft(row, col) in 0..1 frees it to the wind."""
        R, C = len(grid), len(grid[0])
        P = [Vector(p) for row in grid for p in row]
        N = []
        for i in range(R):
            for j in range(C):
                a = P[min(i + 1, R - 1) * C + j] - P[max(i - 1, 0) * C + j]; b = P[i * C + min(j + 1, C - 1)] - P[i * C + max(j - 1, 0)]
                N.append(a.cross(b).normalized())
        V = [tuple(p + n * th / 2) for p, n in zip(P, N)] + [tuple(p - n * th / 2) for p, n in zip(P, N)]
        m, F = R * C, []
        for i in range(R - 1):
            for j in range(C - 1):
                q = i * C + j
                F += [(q, q + 1, q + C + 1, q + C), (m + q, m + q + C, m + q + C + 1, m + q + 1)]
        rim = [j for j in range(C)] + [i * C + C - 1 for i in range(1, R)] + [(R - 1) * C + j for j in range(C - 2, -1, -1)] + [i * C for i in range(R - 2, 0, -1)]
        for a, b in zip(rim, rim[1:] + rim[:1]): F.append((a, b, m + b, m + a))
        self._mesh(V, F, surface, ink, soft=soft, **k)

    def drape(self, ink, x, ytop, z, w, h, ry=0., folds=3, point=.0, trim=None, belly=.05, **k):
        """A standard hanging from its top edge, with a hem band in `trim` and an optional pointed foot."""
        with self.push(x, ytop, z, ry):
            R, C = self.seg(8, 4), self.seg(8, 5)
            row = lambda t: [((j / C - .5) * w, -h * t - point * (1 - abs(j / C - .5) * 2) * t, belly * t * math.sin(j / C * folds * TAU + t * 2.2)) for j in range(C + 1)]
            self.sheet('cloth', ink, [row(i / R * (.9 if trim else 1)) for i in range(R + 1)], soft=True, **k)
            if trim: self.sheet('cloth', trim, [row(.9), row(1.)], th=.026, soft=True, **k)

    def chain(self, surface, ink, a, b, sag, r=.03, n=10, **k):
        a, b = Vector(a), Vector(b)
        n = self.seg(n)
        self.tube(surface, ink, [tuple(a.lerp(b, i / n) - Vector((0, sag * 4 * (i / n) * (1 - i / n), 0))) for i in range(n + 1)], r, 5, **k)

    def flame(self, ink, x, y, z, r, h, seed=0, core='#ffe2a0'):
        """A still fire for the kit's lamps: three licks round a hot heart."""
        for i in range(3):
            a = i * TAU / 3 + seed
            self.lathe('glow', ink, x + math.sin(a) * r * .28, y, z + math.cos(a) * r * .28, [(r * .3, 0), (r * .5, h * .22), (r * .3, h * .5), (0, h * (.78 + .2 * math.sin(seed * 5 + i * 2)))], 6, rx=.12 * math.cos(a), rz=-.12 * math.sin(a))
        self.lathe('glow', core, x, y, z, [(r * .3, 0), (r * .36, h * .15), (0, h * .55)], 6)

    # -------------------------------------------------------------- finish
    def finish(self, occlude=True):
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method='BEAUTY', ngon_method='BEAUTY')
        bm.normal_update(); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
        drop = [f for f in bm.faces if f.calc_area() < 1e-8]
        if drop: bmesh.ops.delete(bm, geom=drop, context='FACES_ONLY'); bm.faces.ensure_lookup_table()
        tree = BVHTree.FromBMesh(bm)
        rnd = random.Random(7)
        rays = []
        for i in range(28):
            u, a = (i + .5) / 28, i * 2.399963
            rays.append(Vector((math.cos(a) * math.sqrt(u), math.sin(a) * math.sqrt(u), math.sqrt(1 - u))))
        crease = math.cos(math.radians(42))
        out = {}
        cache = {}
        size = max((max(abs(c) for c in v.co) for v in bm.verts), default=1)
        reach = min(3., max(.5, size * .6))
        for f in bm.faces:
            s = out.setdefault(SURFACES[f[self.tag]], ([], [], [], {}, []))
            tri = []
            for v in f.verts:
                n = Vector((0, 0, 0))
                for g in v.link_faces:
                    if g[self.tag] == f[self.tag] and g.normal.dot(f.normal) > crease: n += g.normal * g.calc_area()
                n = n.normalized() if n.length > 0 else f.normal.copy()
                ink, gloss = f[self.ink], f[self.gloss]
                if f[self.tag] == 3: gloss = 1.
                key = (v.index, round(n.x, 2), round(n.y, 2), round(n.z, 2), round(ink.x, 3), round(ink.y, 3), round(ink.z, 3))
                at = s[3].get(key)
                if at is None:
                    shade = 1.
                    if occlude and f[self.tag] != 4:
                        k = (v.index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
                        shade = cache.get(k)
                        if shade is None:
                            q = n.to_track_quat('Z', 'Y'); hit = 0.
                            o = v.co + n * .012
                            for r in rays:
                                d = q @ r
                                got = tree.ray_cast(o, d, reach)[3]
                                if d.y < -.02 and o.y > 0:
                                    floor = -o.y / d.y
                                    if floor < reach and (got is None or floor < got): got = floor
                                if got is not None: hit += 1 - (got / reach) ** 1.5 * .8
                            shade = cache[k] = max(.2, 1 - hit / len(rays) * .92)
                    at = len(s[0])
                    s[3][key] = at
                    s[0].append(v.co.copy()); s[1].append(n)
                    if f[self.tag] == 3 and f[self.soft]:
                        gloss = v.co.y   # resolved to a hold factor below
                    s[2].append((ink.x * shade, ink.y * shade, ink.z * shade, gloss))
                tri.append(at)
            s[4].append(tuple(tri))
        if 'cloth' in out:
            c = out['cloth']; top = max(p.y for p in c[0]); low = min(p.y for p in c[0])
            c[2][:] = [(r, g, b, 1. if a == 1. else 1 - .9 * (top - p.y) / max(top - low, .1)) for (r, g, b, a), p in zip(c[2], c[0])]
        self.out = {k: (v[0], v[1], v[2], v[4]) for k, v in out.items()}
        self.tris = sum(len(v[3]) for v in self.out.values())
        return self


class Kit:
    def __init__(self, realm):
        self.realm, self.builders = realm, []

    def piece(self, solid=None):
        """Decorator: fn(p) models one piece. solid: ('round', r, h) or ('box', w, h, d) is what a body bumps into."""
        def take(fn):
            self.builders.append((fn.__name__, fn, solid)); return fn
        return take

    def build(self, only=None):
        self.pieces = []
        for name, fn, solid in self.builders:
            if only and name not in only: continue
            for far in (False, True):
                p = Piece(name, far); fn(p); p.finish(); p.solid = solid; self.pieces.append(p)
        return self

    def export(self, folder):
        blob, views, accessors, meshes, nodes = bytearray(), [], [], [], []

        def accessor(data, comp, kind, count, target, norm=False, lo=None, hi=None, stride=None):
            while len(blob) % 4: blob.append(0)
            v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target}
            if stride: v['byteStride'] = stride
            views.append(v); blob.extend(data)
            a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': count, 'type': kind}
            if norm: a['normalized'] = True
            if lo: a['min'], a['max'] = lo, hi
            accessors.append(a); return len(accessors) - 1

        report = {}
        for p in self.pieces:
            pts = [v for part in p.out.values() for v in part[0]]
            span = max(max(abs(c) for c in v) for v in pts) or 1
            prims = []
            for s in SURFACES:
                if s not in p.out: continue
                P, N, C, T = p.out[s]
                q = [[max(-32767, min(32767, round(c / span * 32767))) for c in v] for v in P]
                pos = accessor(b''.join(struct.pack('<4h', *v, 0) for v in q), 5122, 'VEC3', len(P), 34962, True, [min(v[i] for v in q) for i in range(3)], [max(v[i] for v in q) for i in range(3)], 8)
                nor = accessor(b''.join(struct.pack('<4b', *[max(-127, min(127, round(c * 127))) for c in n], 0) for n in N), 5120, 'VEC3', len(N), 34962, True, stride=4)
                enc = lambda c: max(0, min(255, round(255 * min(1, c) ** .5)))   # square-root encoded: 8 bits hold the darks
                col = accessor(b''.join(struct.pack('<4B', enc(c[0]), enc(c[1]), enc(c[2]), max(0, min(255, round(c[3] * 255)))) for c in C), 5121, 'VEC4', len(C), 34962, True, stride=4)
                wide = len(P) > 65535
                idx = accessor(b''.join(struct.pack('<3I' if wide else '<3H', *t) for t in T), 5125 if wide else 5123, 'SCALAR', len(T) * 3, 34963)
                prims.append({'attributes': {'POSITION': pos, 'NORMAL': nor, 'COLOR_0': col}, 'indices': idx, 'extras': {'surface': s}})
            meshes.append({'name': p.name + ('.far' if p.far else ''), 'primitives': prims})
            nodes.append({'name': meshes[-1]['name'], 'mesh': len(meshes) - 1, 'scale': [span] * 3})
            r = report.setdefault(p.name, {})
            r['far' if p.far else 'tris'] = p.tris
            r['span'] = [round(max(v[0] for v in pts) - min(v[0] for v in pts), 2), round(max(v[1] for v in pts), 2), round(max(v[2] for v in pts) - min(v[2] for v in pts), 2)]
            r['solid'] = p.solid
        doc = {'asset': {'version': '2.0', 'generator': 'Aetherion tools/blender/sanctuary'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
               'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
        head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        while len(blob) % 4: blob.append(0)
        glb = struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(blob)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, self.realm + '.bin')
        with open(path, 'wb') as f: f.write(gzip.compress(glb, 9, mtime=0))
        return os.path.getsize(path), report


def preview(kits, path, columns=7, cell=4.2, size=(1680, 1000), samples=24):
    """Contact sheet of every near piece (Cycles, CPU) for judging the work without starting the game."""
    scene = bpy.context.scene
    for o in list(scene.objects): bpy.data.objects.remove(o)
    mats = {}
    for s in SURFACES:
        m = bpy.data.materials.new(s); m.use_nodes = True
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'ink'
        nt.links.new(c.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = {'metal': .38, 'glow': .5}.get(s, .85); b.inputs['Metallic'].default_value = .85 if s == 'metal' else 0
        if s == 'glow': nt.links.new(c.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.6
        mats[s] = m
    row = 0
    for kit in kits:
        col = 0
        for p in kit.pieces:
            if p.far: continue
            pts = [v for part in p.out.values() for v in part[0]]
            big = max(max(abs(v.x) for v in pts), max(v.y for v in pts) * .55, .8); k = 1.75 / big
            for s, (P, N, C, T) in p.out.items():
                me = bpy.data.meshes.new(p.name); me.from_pydata([(v.x * k + col * cell, -v.z * k * -1 + row * cell * 1.25, v.y * k) for v in P], [], [(t[0], t[2], t[1]) for t in T])
                a = me.color_attributes.new('ink', 'FLOAT_COLOR', 'POINT')
                for i, c in enumerate(C): a.data[i].color = (*c[:3], 1)
                me.materials.append(mats[s]); scene.collection.objects.link(bpy.data.objects.new(p.name, me))
            col += 1
        row += 1
    bpy.ops.mesh.primitive_plane_add(size=300); g = bpy.context.object; gm = bpy.data.materials.new('floor'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.2, .2, .2, 1); g.data.materials.append(gm)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = .05; sun.rotation_euler = (.75, .35, .5); scene.collection.objects.link(sun)
    w = scene.world or bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .62, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(columns * cell, len(kits) * cell * 1.05 * size[0] / size[1]); cx, cy = (columns - 1) * cell / 2, (len(kits) - 1) * cell * 1.25 / 2
    cam.location = (cx, cy - 60, 34 + 1); cam.rotation_euler = (math.radians(61), 0, 0)
    scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = samples; scene.cycles.use_denoising = False; scene.cycles.max_bounces = 3
    scene.render.resolution_x, scene.render.resolution_y = size; scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = path; scene.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)


def carve(p, path, tall, faces, y=0., cut=0., surface='stone', ink='#e9e5dc', turn=0., stretch=(1, 1, 1)):
    """A figure carved in stone: `tall` metres high standing on y, facing -Z. `cut` leaves off that share of the foot (its display disc);
    `turn` is a further yaw, `stretch` an uneven scale."""
    for x in list(bpy.data.objects): bpy.data.objects.remove(x)
    bpy.ops.import_scene.gltf(filepath=path)
    parts = [x for x in bpy.data.objects if x.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for x in parts: x.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1: bpy.ops.object.join()
    body = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0008)
    low = min(v.co.z for v in body.data.vertices); high = max(v.co.z for v in body.data.vertices); floor = low + (high - low) * cut
    if cut:
        bpy.ops.mesh.bisect(plane_co=(0, 0, floor), plane_no=(0, 0, 1), clear_inner=True, use_fill=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    m = body.modifiers.new('thin', 'DECIMATE'); m.ratio = min(1, (faces * (.28 if p.far else 1)) / len(body.data.polygons)); bpy.ops.object.modifier_apply(modifier='thin')
    V = [v.co for v in body.data.vertices]; k = tall / (high - floor)
    cx, cy = (min(v.x for v in V) + max(v.x for v in V)) / 2, (min(v.y for v in V) + max(v.y for v in V)) / 2
    c, s = math.cos(turn), math.sin(turn)
    at = [(-(v.x - cx) * k, y + (v.z - floor) * k * stretch[1], (v.y - cy) * k) for v in V]
    at = [((x * c + z * s) * stretch[0], h, (z * c - x * s) * stretch[2]) for x, h, z in at]
    p._mesh(at, [tuple(f.vertices) for f in body.data.polygons], surface, ink)
