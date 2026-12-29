"""Aetherion | All Roads. Build the 32 trailheads from the World Kit.

    DISTRICT_CACHE=/some/dir python tools/blender/districts.py [plate ...]

Runs in Blender's Python (pip install bpy==5.3.1 numpy), or as
    blender -b --factory-startup --python-exit-code 1 -P tools/blender/districts.py -- 9 10
Then: python3 tools/webp-glb.py game/public/districts/NN.glb && node tools/pack-glb.mjs game/public/districts/NN.glb
Metres, Z up in Blender. Visitors arrive from -Y (local +Z in glTF).
The central lane uses the real terrain. For each entrance the sculptures
and small buildings sit on deep piles, with the skyline above head height.

Every part is made OF something ("stuff"): one material per stuff, whose grain the game draws from the UVs, which are in
metres with V along the grain (src/three/districtFinish.js). Edges are eased, round things are round, cloth hangs, leaves
are leaves, and the light that does not reach into corners is baked into the pigment. Animals, boats and the tram are
CC0 sculpts named in districts.sources.json, fetched once into DISTRICT_CACHE and checked by sha256.
"""

from contextlib import contextmanager, nullcontext
import hashlib
import json
import math
import os
import random
import sys
import urllib.request
from math import sin, cos, pi, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector as V, noise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

DEST = Path(os.environ.get("DISTRICT_OUT", Path(__file__).resolve().parents[2] / "game/public/districts"))
SOURCES = json.loads(Path(__file__).with_suffix(".sources.json").read_text())
CACHE = Path(os.environ.get("DISTRICT_CACHE", "/tmp/aetherion-districts"))

# Colours are sRGB, converted by Blender. '#' is metal, '!' gives light.
stone, lime, dark, wood, oak, ivory = "907961", "cdbb9e", "3a3b42", "5a3b2a", "94643f", "e6d8bd"
red, blue, moss, wine, rose, cyan, ice, jade = (
    "9c3a2a",
    "2c4d69",
    "5b6d43",
    "6a2430",
    "d98d88",
    "4d9793",
    "a9cfd2",
    "2f6a60",
)
gold, brass, steel, iron, copper = "#d9ac5c", "#a87843", "#7f8f99", "#38363c", "#b06a45"
lamp, fire, plasma, glacial = "!ffd68a", "!ff6131", "!72e6ff", "!c6fff6"
U = V((0, 0, 1))
Y = V((0, 1, 0))
X = V((1, 0, 0))
sides = (-1, 1)
# What a colour is made of unless a builder says otherwise with `of`.
STUFF = {stone: "stone", lime: "stone", dark: "stone", wood: "wood", oak: "wood", ivory: "bone", ice: "glass"}
STUFF.update({gold: "metal", brass: "metal", copper: "metal", steel: "iron", iron: "iron"})
LOOKS = {  # metalness, roughness: what the file says, before the game adds the grain
    "stone": (0, 0.86), "wood": (0, 0.74), "paint": (0, 0.58), "bone": (0, 0.55), "glass": (0, 0.16), "metal": (0.9, 0.36),
    "iron": (0.75, 0.52), "cloth": (0, 0.9), "bark": (0, 0.95), "leaves": (0, 0.7), "brick": (0, 0.92), "tile": (0, 0.8),
    "water": (0, 0.08), "paper": (0, 0.85), "Candlelight": (0, 0.43), "skin": (0, 0.6), "velvet": (0, 0.95), "pearl": (0, 0.28), "mirror": (0.8, 0.16),
}
over = {}


def reset():
    global verts, polys, colors, finishes, smooth, uvs
    verts, polys, colors, finishes, smooth, uvs = [], [], [], [], [], []


@contextmanager
def of(stuff):
    """Everything painted in here (metal and lights aside) is made of this."""
    old = over.get("stuff")
    over["stuff"] = stuff
    yield
    over["stuff"] = old


def finish_of(col):
    if col[0] == "!":
        return "Candlelight"
    if col[0] == "#":
        return STUFF[col]
    return over.get("stuff") or STUFF.get(col, "paint")


def slot(name):
    if name not in slots:
        metal, rough = LOOKS[name]
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        tree = mat.node_tree
        shader = tree.nodes.get("Principled BSDF")
        vertex = tree.nodes.new("ShaderNodeVertexColor")
        vertex.layer_name = "Pigment"
        tree.links.new(vertex.outputs["Color"], shader.inputs["Base Color"])
        shader.inputs["Metallic"].default_value = metal
        shader.inputs["Roughness"].default_value = rough
        if name == "Candlelight":
            shader.inputs["Emission Color"].default_value = (0.38, 0.25, 0.12, 1)
            shader.inputs["Emission Strength"].default_value = 0.84
        slots[name] = len(materials)
        materials.append(mat)
    return slots[name]


def shape(v, f, col, soft=False, uv=None, stuff=None):
    """Faces over points. `uv`: one pair per corner of every face; left out, each face is laid flat."""
    start = len(verts)
    v = [V(p) for p in v]
    verts.extend(v)
    name = stuff or finish_of(col)
    value = bytes.fromhex(col[-6:])
    # Colour variation between individual planks and masonry blocks.
    gain = rng.uniform(0.86, 1.05) if col[0] not in "#!" else 1
    colors.extend([tuple(min(255, i * gain) for i in value)] * len(v))
    shift = (rng.uniform(0, 40), rng.uniform(0, 40)) if name != "leaves" else (0, 0)
    if uv is None:
        uv = []
        for face in f:
            p = [v[i] for i in face]
            n = sum((a.cross(b) for a, b in zip(p, p[1:] + p[:1])), V((0, 0, 0)))
            n = n.normalized() if n.length else U
            b = Y if abs(n.z) > 0.7 else U
            b = (b - n * b.dot(n)).normalized()
            a = b.cross(n)
            uv.extend([(q.dot(a), q.dot(b)) for q in p])
    uvs.extend([(a + shift[0], b + shift[1]) for a, b in uv])
    polys.extend([tuple(start + i for i in face) for face in f])
    finishes.extend([slot(name) if isinstance(name, str) else name] * len(f))
    smooth.extend([soft] * len(f))


def hidden_light(mesh, reach=2.6, rays=18):
    """How much of the sky's light reaches each point: the share of rays that leave without meeting anything near."""
    tree = BVHTree.FromPolygons(verts, polys)
    n = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("normal", n)
    n = n.reshape(-1, 3)
    golden = pi * (3 - math.sqrt(5))
    ball = np.array([(cos(i * golden) * math.sqrt(1 - z * z), sin(i * golden) * math.sqrt(1 - z * z), z) for i, z in ((i, 1 - (2 * i + 1) / (rays * 2)) for i in range(rays * 2))])
    out = np.ones(len(n))
    cast = tree.ray_cast
    for i, p in enumerate(verts):
        m = V(n[i])
        o = p + m * 0.012
        seen = total = 0.0
        for d in ball[ball @ n[i] > 0.12]:
            w = float(d @ n[i]) * (1 if d[2] > -0.1 else 0.45)
            total += w
            hit = cast(o, V(d), reach)
            seen += w * (1 if hit[0] is None else (hit[3] / reach) ** 0.6)
        out[i] = seen / total if total else 1
    return out


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    layer = mesh.uv_layers.new(name="Metres")
    layer.data.foreach_set("uv", np.asarray(uvs, np.float32).ravel())
    mesh.update()
    shade = np.asarray(colors, float) / 255
    light = np.asarray([materials[k].name in ("Candlelight", "leaves") for k in finishes])
    glow = np.zeros(len(verts), bool)
    for face, on in zip(polys, light):
        if on:
            glow[list(face)] = True
    ao = 0.34 + 0.66 * hidden_light(mesh)
    height = np.clip(np.asarray([p.z for p in verts]) / 1.1 + 0.35, 0, 1)
    ao *= 0.74 + 0.26 * height  # splashed and trodden foot
    ao[glow] = 1
    shade = np.where(shade <= 0.04045, shade / 12.92, ((shade + 0.055) / 1.055) ** 2.4) * ao[:, None]
    attr = mesh.color_attributes.new("Pigment", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", np.concatenate([shade, np.ones((len(shade), 1))], 1).astype(np.float32).ravel())
    for material in materials:
        mesh.materials.append(material)
    mesh.polygons.foreach_set("material_index", finishes)
    mesh.polygons.foreach_set("use_smooth", [True] * len(polys))
    mesh.set_sharp_from_angle(angle=math.radians(40))
    grown = np.zeros(len(verts), bool)
    for face, on in zip(polys, smooth):
        if on:
            grown[list(face)] = True
    edges = np.empty(len(mesh.edges) * 2, int)
    mesh.edges.foreach_get("vertices", edges)
    sharp = mesh.attributes.get("sharp_edge")
    if sharp:
        flags = np.empty(len(mesh.edges), bool)
        sharp.data.foreach_get("value", flags)
        sharp.data.foreach_set("value", flags & ~grown[edges.reshape(-1, 2)].all(1))
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    reset()


@contextmanager
def mechanism(name):
    """Export one rigid component in site coordinates so the game can drive its pivot."""
    global verts, polys, colors, finishes, smooth, uvs
    fixed = verts, polys, colors, finishes, smooth, uvs
    reset()
    yield
    finish(name)
    verts, polys, colors, finishes, smooth, uvs = fixed


def close_loft(rows, col, caps=True, soft=False, stuff=None):
    """Rings of points joined into a skin; U runs round it and V along it, both in metres."""
    rows = [[V(p) for p in row] for row in rows]
    n = len(rows[0])
    end = n * (len(rows) - 1)
    f = [(j + i, j + (i + 1) % n, j + n + (i + 1) % n, j + n + i) for j in range(0, end, n) for i in range(n)]
    girth = max(sum((row[i] - row[i - 1]).length for i in range(n)) for row in rows)
    along = [0]
    for a, b in zip(rows, rows[1:]):
        along.append(along[-1] + sum((q - p).length for p, q in zip(a, b)) / n)
    uv = []
    for j in range(len(rows) - 1):
        for i in range(n):
            a, b = girth * i / n, girth * (i + 1) / n
            uv.extend([(a, along[j]), (b, along[j]), (b, along[j + 1]), (a, along[j + 1])])
    if caps:
        f.extend([tuple(reversed(range(n))), tuple(range(end, end + n))])
        for row, order in ((rows[0], reversed(range(n))), (rows[-1], range(n))):
            mid = sum(row, V((0, 0, 0))) / n
            a = (row[0] - mid).normalized() if (row[0] - mid).length else X
            c = (row[n // 4] - mid)
            c = (c - a * c.dot(a)).normalized() if c.length else Y
            uv.extend([((row[i] - mid).dot(a), (row[i] - mid).dot(c)) for i in order])
    shape([v for row in rows for v in row], f, col, soft, uv, stuff)


def around(r, n=0):
    """Enough sides that a ring of this radius reads as round."""
    return max(n, min(40, int(7 + 9 * math.sqrt(max(r, 0.002)) * 1.6))) if r > 0.03 else max(5, min(n, 6))


def bend(pts, radii, step):
    """A smooth line through the given points, with its thickness."""
    out, thick = [], []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        n = max(1, min(10, math.ceil((c - b).length / step)))
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
            thick.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    return out + [pts[-1]], thick + [radii[-1]]


def tube(points, r, col, n=6, soft=False, closed=False, curve=True, knots=0, exact=False, stuff=None):
    pts = list(map(V, points))
    radii = [r] * len(pts) if isinstance(r, (int, float)) else list(r)
    if curve and not closed and 2 < len(pts) < 24:
        pts, radii = bend(pts, radii, max(0.1, max(radii) * 0.9))
    elif len(pts) == 2 and (pts[1] - pts[0]).length > 1.6 and max(radii) > 0.06:
        k = min(12, math.ceil((pts[1] - pts[0]).length / 1.2))  # so that shade can change along it
        pts, radii = [pts[0].lerp(pts[1], i / k) for i in range(k + 1)], [radii[0] + (radii[1] - radii[0]) * i / k for i in range(k + 1)]
    n = n if exact else around(max(radii), n)
    rows = []
    for i, p in enumerate(pts):
        a = pts[i - 1] if i or closed else p
        b = pts[(i + 1) % len(pts)] if i + 1 < len(pts) or closed else p
        t = (b - a).normalized()
        if not i:
            u = t.orthogonal().normalized()
        else:
            u = (u - t * u.dot(t)).normalized()
            if u.length < 0.01:
                u = t.orthogonal().normalized()
        v = t.cross(u)
        row = []
        for k in range(n):
            d = cos(tau * k / n) * u + sin(tau * k / n) * v
            swell = 1 + knots * (noise.noise(p * 1.3 + d * 1.7) + 0.6 * noise.noise(p * 0.8 / max(radii[i], 0.1) + d * 4.1)) if knots else 1
            row.append(p + radii[i] * swell * d)
        rows.append(row)
    close_loft(rows + [rows[0]] if closed else rows, col, not closed, soft, stuff)


def rod(p, q, r, col, n=7, **more):
    tube([p, q], r, col, n, **more)


def post(x, y, a, b, r, col, n=10, **more):
    rod((x, y, a), (x, y, b), r, col, n, **more)


def turned(x, y, z, profile, col, n=0):
    """Something turned on a lathe: (radius, height) pairs from the foot up."""
    k = around(max(r for r, _ in profile), n)
    close_loft([[(x + r * cos(tau * i / k), y + r * sin(tau * i / k), z + h) for i in range(k)] for r, h in profile], col)


def box(x, y, z, w, d, h, col, angle=0, ease=None):
    """A worked block or board: eased edges, faces cut small enough to hold shade, and not quite true."""
    size = (w, d, h)
    least = min(size)
    c = (min(0.05, 0.16 * least) if ease is None else ease) if least > 0.07 else 0
    lines = []
    for s in size:
        k = max(1, min(14, round((s - 2 * c) / 0.7)))
        inner = [-s / 2 + c + (s - 2 * c) * i / k for i in range(k + 1)]
        lines.append([-s / 2] + inner + [s / 2] if c else inner)
    top = [len(q) - 1 for q in lines]
    turn = Matrix.Rotation(angle, 3, "Z")
    at, pts, faces, uv = {}, [], [], []
    name = finish_of(col)
    rough = {"stone": 0.016, "wood": 0.007}.get(name, 0) if least > 0.24 else 0
    grain = max(range(3), key=lambda i: size[i])

    def point(key):
        if key not in at:
            p = V([lines[i][key[i]] for i in range(3)])
            if c:
                q = V([max(-size[i] / 2 + c, min(size[i] / 2 - c, p[i])) for i in range(3)])
                e = p - q
                p = q + e.normalized() * c if e.length else q
            p = turn @ p + V((x, y, z))
            if rough:
                p += noise.noise_vector(p * 1.9) * rough
            at[key] = len(pts)
            pts.append(p)
        return at[key]

    for axis in range(3):
        a, b = [(1, 2), (2, 0), (0, 1)][axis]
        for end in (0, top[axis]):
            for i in range(top[a]):
                for j in range(top[b]):
                    ring = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    if not end:
                        ring.reverse()
                    face = []
                    for p, q in ring:
                        key = [0, 0, 0]
                        key[axis], key[a], key[b] = end, p, q
                        face.append(point(tuple(key)))
                        s, t = lines[a][p], lines[b][q]
                        uv.append((t, s) if grain == a else (s, t))
                    faces.append(tuple(face))
    shape(pts, faces, col, False, uv)


def oval(x, y, z, w, d, h, col, n=10, bands=6):
    n = max(n, around(max(w, d)))
    bands = max(bands, round(n * 0.55))
    rows = []
    for j in range(bands + 1):
        b = pi * (j / bands - 0.5) * 0.985
        rows.append([(x + w * cos(b) * cos(tau * i / n), y + d * cos(b) * sin(tau * i / n), z + h * sin(b)) for i in range(n)])
    close_loft(rows, col, True, True)


def arc(x, y, z, r, s, col, a=0, b=tau, v=U, n=24, axis=X):
    closed = abs(b - a - tau) < 0.0001
    n = max(n, min(96, int(r * abs(b - a) / 0.16)))
    tube(
        [
            V((x, y, z)) + r * (cos(t) * axis + sin(t) * v)
            for t in [a + (b - a) * i / n for i in range(n + int(not closed))]
        ],
        s,
        col,
        6,
        True,
        closed,
        False,
    )


def panel(points, col, billow=0.07, fine=0.42, stuff=None):
    """A sheet stretched between its corners. Cloth is woven finely enough to belly out and to wrinkle."""
    pts = [V(p) for p in points]
    name = stuff or (finish_of(col) if over.get("stuff") or col[0] in "#!" else "cloth")
    tris = [tuple(t) for t in tessellate_polygon([pts])]
    n = sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), V((0, 0, 0))).normalized()
    rim = list(zip(pts, pts[1:] + pts[:1]))
    if name == "cloth":
        for _ in range(5):
            if max((pts[a] - pts[b]).length for t in tris for a, b in zip(t, t[1:] + t[:1])) < fine:
                break
            mid, fresh = {}, []

            def half(a, b):
                key = (min(a, b), max(a, b))
                if key not in mid:
                    mid[key] = len(pts)
                    pts.append((pts[a] + pts[b]) / 2)
                return mid[key]

            for a, b, c in tris:
                d, e, g = half(a, b), half(b, c), half(c, a)
                fresh += [(a, d, g), (d, b, e), (g, e, c), (d, e, g)]
            tris = fresh

        def inset(p):
            return min((p - (a + (b - a) * max(0, min(1, (p - a).dot(b - a) / max(1e-9, (b - a).length_squared))))).length for a, b in rim)

        depth = [inset(p) for p in pts]
        most = max(depth) or 1
        size = max((a - b).length for a, b in rim)
        pts = [p + n * (billow * size * (1 - (1 - q / most) ** 2) + 0.035 * min(1, q * 5) * noise.noise(p * 2.7)) for p, q in zip(pts, depth)]
    a = (rim[0][1] - rim[0][0]).normalized()
    b = n.cross(a)
    shape(pts, tris, col, name == "cloth", [(pts[i].dot(a), pts[i].dot(b)) for t in tris for i in t], name)


def column(x, y, h, col=wood, r=0.18, start=-3):
    post(x, y, start, h, [r * 1.06, r * 0.94], col)
    foot = max(0.0, start)
    if foot == 0:
        turned(x, y, -0.6, [(r * 1.7, 0), (r * 1.7, 0.78), (r * 1.5, 0.86), (r * 1.22, 0.92), (r * 1.1, 1.02)], stone if finish_of(col) != "stone" else col)
    for z in (1.2, h - 0.24):
        turned(x, y, z - 0.13, [(r, 0), (r * 1.34, 0.02), (r * 1.4, 0.07), (r * 1.26, 0.12), (r * 1.26, 0.18), (r * 1.46, 0.23), (r * 1.46, 0.27), (r, 0.31)], brass)
    turned(x, y, h - 0.02, [(r, 0), (r * 1.3, 0.05), (r * 1.62, 0.14), (r * 1.62, 0.22)], col)
    turned(x, y, h + 0.2, [(r * 0.5, 0), (r * 0.55, 0.04), (r * 0.95, 0.12), (r, 0.2), (r * 0.7, 0.3), (r * 0.3, 0.36), (r * 0.24, 0.42), (r * 0.04, 0.5)], gold)


def beacon(x, y, z, r=0.2, color=lamp):
    """A caged lantern: glass bellied between two turned caps."""
    turned(x, y, z, [(r * 0.55, -r * 1.3), (r * 0.86, -r * 0.8), (r * 0.94, 0), (r * 0.8, r * 0.8), (r * 0.5, r * 1.3)], color)
    turned(x, y, z, [(r * 0.2, -r * 1.75), (r * 0.8, -r * 1.55), (r * 0.98, -r * 1.42), (r * 0.98, -r * 1.24), (r * 0.6, -r * 1.2)], brass)
    turned(x, y, z, [(r * 0.6, r * 1.2), (r * 1.12, r * 1.26), (r * 1.08, r * 1.36), (r * 0.62, r * 1.72), (r * 0.24, r * 1.95), (r * 0.12, r * 2.5)], brass)
    for k in range(6):
        a = tau * k / 6
        d = V((cos(a), sin(a), 0)) * r
        p = V((x, y, z))
        tube([p + d * 0.9 - U * r * 1.3, p + d * 1.05, p + d * 0.9 + U * r * 1.3], 0.014 + r * 0.03, iron, 5)


def clock(x, y, z, r):
    rod((x, y, z), (x, y + 0.23, z), r, ivory, 48)
    arc(x, y, z, r, 0.09, gold)
    arc(x, y + 0.02, z, r + 0.1, 0.05, iron)
    arc(x, y - 0.012, z, r * 0.66, 0.016, brass)
    arc(x, y - 0.012, z, r * 0.92, 0.016, brass)
    p = V((x, y - 0.012, z))
    for i in range(60):
        d = V((sin(tau * i / 60), 0, cos(tau * i / 60)))
        if i % 5:
            rod(p + d * r * 0.87, p + d * r * 0.91, 0.01, iron, 4)
        else:
            for k in (-1, 0, 1) if i % 15 == 0 else (0,):
                e = d.cross(Y) * 0.05 * r * k
                rod(p + e + d * r * 0.7, p + e + d * r * 0.86, 0.018 * r + 0.004, iron, 4)
    for d, l, w in ((V((0.32, 0, 0.72)), 1, 0.05), (V((-0.45, 0, 0.23)), 1.15, 0.07)):
        q = p - Y * (0.05 if l == 1 else 0.035)
        e = d.normalized().cross(Y) * w * r
        with of("iron"):
            shape([q - d * r * 0.16, q + e, q + d * r * l, q - e], [(0, 1, 2, 3)], iron)
    turned_hub = [(0.07 * r, 0), (0.09 * r, 0.02), (0.07 * r, 0.06), (0.02 * r, 0.075)]
    k = 12
    close_loft([[p + V((q * cos(tau * i / k), -h - 0.02, q * sin(tau * i / k))) for i in range(k)] for q, h in turned_hub], copper)


def festoon(x, y, z, end, sag, col):
    a, b = V((x, y, z)), V(end)
    pts = [a.lerp(b, i / 24) - U * sag * sin(pi * i / 24) for i in range(25)]
    tube(pts, 0.017, wood, 5, True)
    for i in range(1, 12):
        p = pts[i * 2]
        if i % 2:
            panel([p - X * 0.24, p - U * 0.58 + Y * 0.1, p + X * 0.24], col, 0.12, 0.2)
        else:
            turned(p.x, p.y, p.z - 0.3, [(0.02, 0), (0.075, 0.04), (0.095, 0.12), (0.06, 0.2)], lamp)
            turned(p.x, p.y, p.z - 0.11, [(0.065, 0), (0.06, 0.03), (0.02, 0.06), (0.015, 0.11)], brass)


def dome(x, y, z, r, h, col, frame=brass):
    with of("glass"):
        oval(x, y, z, r, r, h, col, 36, 20)
    for i in range(9):
        a = pi * i / 9
        arc(x, y, z, r * 1.005, 0.034, frame, 0, pi, U * h / r, 30, V((cos(a), sin(a), 0)))
    for ratio in (0, 0.33, 0.62, 0.86):
        arc(x, y, z + h * ratio, r * math.sqrt(1 - ratio**2), 0.05 if ratio else 0.09, frame, v=Y)
    turned(x, y, z + h - 0.06, [(0.34, 0), (0.36, 0.06), (0.2, 0.12), (0.09, 0.2), (0.07, 0.42)], brass)
    oval(x, y, z + h + 0.46, 0.13, 0.13, 0.17, lamp)


def vessel(x, y, z, r, h, col):
    # Staved hull with raised prow.
    for j in range(7):
        q = (j + 1) / 7
        pts = [(x + i * r, y, z + h * (q * 0.68 + i * i * 0.42)) for i in (-1, -0.86, -0.72, -0.4, 0, 0.4, 0.72, 0.86, 1)]
        for k in sides:
            tube(
                [(a, b + k * (1 - ((a - x) / r) ** 2) * math.sqrt(q) * r * 0.27, c) for a, b, c in pts],
                0.085,
                brass if j == 6 else col,
                8,
            )
    oval(x, y, z + 0.34 * h, r * 0.87, r * 0.2, h * 0.31, wood)
    for i in range(5):
        box(x + (i - 2) * r * 0.26, y, z + 0.67 * h, 0.14, r * 0.45, 0.07, oak)


def archway(y, z, r, col, frame=gold):
    for s in sides:
        column(s * r, y, z, col, 0.23)
        tube([(s * r, y, z - 0.9), (s * r * 0.86, y, z - 0.1), (s * r * 0.65, y, z + r * 0.59)], [0.07, 0.05, 0.03], frame)
    arc(0, y, z, r, 0.2, col, 0, pi)
    for k in sides:
        arc(0, y + 0.1 * k, z, r + 0.17, 0.045, frame, 0, pi)
        arc(0, y + 0.1 * k, z, r - 0.17, 0.035, frame, 0, pi)
    for j in range(1, 16):
        t = pi * j / 16
        a = V((cos(t), 0, sin(t)))
        p = V((0, y, z))
        rod(p + (r - 0.24) * a, p + (r + 0.27) * a, 0.05, frame, 6)


# Growing things -------------------------------------------------------------------------------------------------------
def leaf(p, out, size, col):
    """One leaf: folded along its rib, drooping from its stalk."""
    d = (out + V((rng.gauss(0, 0.5), rng.gauss(0, 0.5), rng.gauss(-0.25, 0.45)))).normalized()
    s = d.cross(V((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)))).normalized()
    k = d.cross(s)
    pts = [p, p + d * size * 0.45 + s * size * 0.34 + k * size * 0.1, p + d * size - k * size * 0.16, p + d * size * 0.45 - s * size * 0.34 + k * size * 0.1]
    shape(pts, [(0, 1, 2), (0, 2, 3)], col, False, [(0.5, 0.01), (0.99, 0.45), (0.5, 0.99), (0.5, 0.01), (0.5, 0.99), (0.01, 0.45)], "leaves")


def spray(p, out, reach, count, size, cols):
    """A twig's worth of leaves round a point."""
    for _ in range(count):
        d = V((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.8))).normalized()
        q = p + d * reach * rng.uniform(0.25, 1) ** 0.6
        leaf(q, (d + out * 0.4), size * rng.uniform(0.7, 1.25), rng.choice(cols))


def grow(p, d, length, r, depth, col, cols, count, size, spread=0.62, rise=0.16, reach=0.55, tips=None, keep=None):
    """A limb that forks until it carries leaves. `keep`: a test every fork must pass."""
    side = V((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.5)))
    bow = (side - d * side.dot(d)).normalized() * length * 0.13
    q = p + d * length
    if keep and not keep(q, 0.2):
        return
    tube([p, p.lerp(q, 0.5) + bow, q], [r, r * 0.82, r * 0.64], col, 7, True, stuff="bark", knots=0.1 if r > 0.08 else 0)
    if depth == 0:
        if tips is not None:
            tips.append((q, d))
        if not keep or keep(q, reach + size):
            spray(q, d, reach, count, size, cols)
        return
    start = rng.uniform(0, tau)
    a = d.orthogonal().normalized()
    b = d.cross(a)
    forks = 3 if depth > 1 or rng.random() < 0.5 else 2
    for i in range(forks):
        t = start + tau * i / forks + rng.gauss(0, 0.25)
        e = (d + (a * cos(t) + b * sin(t)) * spread * rng.uniform(0.75, 1.3) + U * rise).normalized()
        l = length * rng.uniform(0.62, 0.86)
        if keep and not keep(q + e * l, 0.1):
            e = (e + V((math.copysign(1.1, q.x), 0, 0.5))).normalized()
        grow(q, e, l, r * 0.62, depth - 1, col, cols, count, size, spread, rise, reach, tips, keep)


def roots(x, y, z, r, col, count=6, reach=1.5):
    for i in range(count):
        a = tau * i / count + rng.uniform(-0.3, 0.3)
        d = V((cos(a), sin(a), 0))
        l = reach * rng.uniform(0.7, 1.2)
        p = V((x, y, z))
        tube([p + d * r * 0.35 + U * r * 1.7, p + d * r * 0.95 + U * r * 0.5, p + d * l * 0.7 + U * 0.02, p + d * l - U * 0.45], [r * 0.42, r * 0.36, r * 0.2, r * 0.07], col, 8, True, stuff="bark", knots=0.12)


def shrub(x, y, z, r, h, cols, count=150, size=0.13):
    for i in range(count):
        t, k = rng.uniform(0, tau), rng.uniform(-0.35, 1)
        d = V((cos(t) * math.sqrt(1 - k * k), sin(t) * math.sqrt(1 - k * k), k))
        leaf(V((x + d.x * r * 0.85, y + d.y * r * 0.85, z + d.z * h * 0.9)), d, size * rng.uniform(0.8, 1.2), rng.choice(cols))


def reed(x, y, h, col=moss):
    top = V((x + rng.uniform(0.1, 0.4), y + rng.uniform(-0.2, 0.2), h))
    tube([(x, y, -2), (x, y, h * 0.6), top], [0.034, 0.024, 0.012], col, 6, stuff="leaves")
    for i in range(3):
        a = rng.uniform(0, tau)
        d = V((cos(a), sin(a), 0))
        p = V((x, y, h * (0.1 + 0.17 * i)))
        q = p + d * 0.45 + U * 0.5
        s = d.cross(U) * 0.045
        shape([p - s, p + s, q + s * 0.8, q - s * 0.8, q + d * 0.35 - U * 0.12], [(0, 1, 2, 3), (3, 2, 4)], col, True, stuff="leaves")
    return top


# Sculpts --------------------------------------------------------------------------------------------------------------
def fetch(name):
    entry = SOURCES[name]
    path = CACHE / f"{name}.glb"
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        # The library's own CDN turns away the default agent.
        ask = urllib.request.Request("https://cdn.mint.gg/owned-artifacts/" + entry["artifact"], headers={"User-Agent": "curl/8"})
        path.write_bytes(urllib.request.urlopen(ask, timeout=120).read())
    assert hashlib.sha256(path.read_bytes()).hexdigest() == entry["sha256"], name
    return path


def sculpture(name, most):
    """(points in a unit box standing on z = 0, triangles, corner UVs, material) of a sculpt, thinned to `most` triangles."""
    key = (name, most)
    if key not in sculpts:
        old = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(fetch(name)))
        fresh = [o for o in bpy.data.objects if o not in old]
        points, tris, corners, base = [], [], [], 0
        mat = None
        for o in fresh:
            if o.type != "MESH":
                continue
            total = sum(len(q.data.loop_triangles) or len(q.data.polygons) for q in fresh if q.type == "MESH")
            if total > most:
                m = o.modifiers.new("thin", "DECIMATE")
                m.ratio = most / total
            me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
            me.calc_loop_triangles()
            points += [o.matrix_world @ v.co for v in me.vertices]
            uv = me.uv_layers.active.data if me.uv_layers else None
            for t in me.loop_triangles:
                tris.append(tuple(base + i for i in t.vertices))
                corners += [tuple(uv[i].uv) if uv else (0, 0) for i in t.loops]
            base = len(points)
            mat = mat or (o.data.materials[0] if o.data.materials else None)
        for o in fresh:
            bpy.data.objects.remove(o)
        lo = V([min(p[i] for p in points) for i in range(3)])
        hi = V([max(p[i] for p in points) for i in range(3)])
        mid = (lo + hi) / 2
        points = [V((p.x - mid.x, p.y - mid.y, p.z - lo.z)) for p in points]
        # Points cut apart along texture seams are one point: otherwise the seam shows in the light.
        seen, index, weld = {}, [], []
        for p in points:
            k = (round(p.x, 5), round(p.y, 5), round(p.z, 5))
            if k not in seen:
                seen[k] = len(weld)
                weld.append(p)
            index.append(seen[k])
        keep = [(t, corners[i * 3 : i * 3 + 3]) for i, t in enumerate(tuple(index[i] for i in t) for t in tris) if len(set(t)) == 3]
        if mat:
            mat.name = "Sculpt " + name
            mat.use_backface_culling = False
        sculpts[key] = weld, [t for t, _ in keep], [c for _, cs in keep for c in cs], mat, hi - lo
    return sculpts[key]


def sculpt(name, at, scale, yaw=0, tint="ffffff", most=9000, stuff=None, tilt=None, pose=None, soft=True):
    """Stand a sculpt somewhere. With `stuff` it is only the form: cut in that, in the colour `tint`."""
    points, tris, corners, mat, _ = sculpture(name, most)
    turn = Matrix.Rotation(yaw, 3, "Z")
    if tilt:
        turn = turn @ Matrix.Rotation(tilt[0], 3, tilt[1])
    s = V(scale) if not isinstance(scale, (int, float)) else V((scale,) * 3)
    pts = [turn @ V((p.x * s.x, p.y * s.y, p.z * s.z)) + V(at) for p in points]
    if pose:
        pts = [V(pose(p)) for p in pts]
    if stuff:
        shape(pts, tris, tint, soft, None, stuff)
        return pts
    if mat.name not in slots:
        slots[mat.name] = len(materials)
        materials.append(mat)
    start = len(verts)
    verts.extend(pts)
    colors.extend([tuple(bytes.fromhex(tint))] * len(pts))
    polys.extend([tuple(start + i for i in t) for t in tris])
    uvs.extend(corners)
    finishes.extend([slots[mat.name]] * len(tris))
    smooth.extend([soft] * len(tris))
    return pts


def lower_eddy(n):
    """Lower Eddy"""
    # Flooded belfry, wet masonry courses and cocked minute hand.
    x, y = -4, 1
    for i in range(21):
        z = i * 0.42 - 1.35
        box(x, y, z, 2.68, 2.68, 0.416, [dark, stone, lime][min(2, i // 4)])
        for j in range(3):
            box(x + (j - 1) * 0.89, y - 1.35, z, 0.878, 0.055, 0.397, stone if i < 8 else lime)
    for i in (0, 2, 4, 7.35, 10.3):
        box(x, y, i, 3.1, 3.1, 0.23, stone)
    for s in sides:
        for t in sides:
            column(x + 1.1 * s, y + 1.1 * t, 9.1, lime, 0.24, 7.42)
        arc(x, y + s * 1.1, 9.1, 1.1, 0.24, lime, 0, pi)
        arc(x + s * 1.1, y, 9.1, 1.1, 0.24, lime, 0, pi, axis=Y)
    beacon(x, y, 8.6, 0.56)
    clock(x, -0.44, 5.65, 1.08)
    with of("tile"):
        post(x, y, 10.42, 14, [1.94, 0.04], jade, 8, exact=True)
    post(x, y, 14, 15, 0.045, gold)
    for i in range(4):
        x, y = 3.6, 3 * i - 4.5
        column(x, y, 3, stone, 0.31)
        if i < 3:
            arc(x, y + 1.5, 3, 1.5, 0.31, lime, 0, pi, axis=Y)
        box(x, y, 4.86, 0.85, 3, 0.4, stone)
        for j in range(3):
            post(x, y, 0.63 * j - 0.5, 0.63 * j - 0.38, 0.36, jade)
    # Flood gauge, stone slips, and the empty frame of the missing door plate.
    box(-4, -0.46, 1.76, 1.46, 0.18, 2.8, wood)
    for j in range(7):
        box(-4 + (j - 3) * 0.19, -0.58, 1.76, 0.175, 0.06, 2.69, oak)
    box(-4, -0.64, 2.48, 0.61, 0.06, 0.34, dark)
    for k in sides:
        oval(-4 + k * 0.21, -0.68, 2.48, 0.045, 0.04, 0.045, brass)
        box(-4, -0.64, 1.7 + 0.46 * k, 1.36, 0.09, 0.124, iron)
    post(3.29, -4.85, -2, 3.4, 0.084, wood)
    for j in range(12):
        box(3.29, -4.95, 0.54 + j * 0.22, 0.14 + 0.12 * (j % 2), 0.08, 0.062, ivory)
    beacon(3.29, -4.85, 3.69)


def thaw_kilns(n):
    """The Thaw Kilns"""
    for i in range(4):
        y = i * 3 - 4.5
        h = 6 + i * 1.3
        post(4, y, -3, 2, 1.37, dark)
        with of("brick"):
            post(4, y, 2, h, [1.33, 0.8], red, 28)
        for j in range(5):
            z = 2 + (h - 2) * j / 4
            post(4, y, z, z + 0.2, 1.42 - j * 0.13, iron)
        post(4, y, h + 0.2, h + 0.24, 0.68, fire)
        for j in range(6):
            a = tau * j / 6
            post(4 + 1.3 * sin(a), y + 1.3 * cos(a), 1, 2.45, 0.11, iron)
        beacon(2.62, y, 1.63, 0.32, fire)
        box(-4, y, 1, 3, 2.98, 8, ice)
        for j in range(4):
            box(-2.48, y, j + 0.9, 0.12, 2.64, 0.85, steel)
            box(-2.38, y, j + 0.9, 0.16, 0.52, 0.09, brass)
            post(-2.49, y + (j - 2) * 0.51, 5.2, 4 - rng.random(), [0.18, 0.01], glacial)
    tube([(-4, 3, 4.5), (-4, 3, 6.5), (4, 3, 6.5)], 0.25, copper)
    for j in range(5):
        box(-4, -6.04, 1.16 + j * 0.79, 2.82, 0.15, 0.72, steel)
        box(-4, -6.18, 1.16 + j * 0.79, 0.72, 0.16, 0.125, brass)
        for k in sides:
            box(-4 + k * 1.16, -6.17, 1.16 + j * 0.79, 0.21, 0.12, 0.26, glacial)
    box(4, -5.88, 1.33, 1.55, 0.24, 2.14, dark)
    box(4, -6.03, 1.29, 1.27, 0.063, 1.72, fire)
    for j in range(6):
        post(3.42 + 0.23 * j, -6.11, 0.43, 2.28, 0.068, iron)


def shared_saddle(n):
    """Shared Saddle"""
    for y in (-4, 4):
        for k in sides:
            rod((k * 4.6, y, -3), (k * 0.5, y, 10.6), 0.25, wood)
            rod((k * 5.5, y, -3), (k * 0.5, y, 10.5), 0.094, brass)
            if y < 0:
                tube([(k * 2.8, t, 5 + 0.20 * t * t) for t in range(-5, 6)], 0.056, wood)
            rod((k * 0.5, y, 10.45), (k * 2.8, y * 1.25, 10), 0.066, brass)
        box(0, y, 6.4, 5, 0.42, 0.38, oak)
        for i in range(4):
            post(0, y, 6.7 + i * 0.48, 6.94 + i * 0.48, 0.62 - i * 0.08, ivory)
        for i in range(2):
            p = V((-2.8, y * 1.24, 7.3 + i * 1.44))
            q = V((2.8, y * 1.24, 7.3 + i * 1.44))
            panel(
                [p, q, q + Y * 2.1 * sides[i] + U * 2.4, p + Y * 1.1 * sides[i] + U * 0.7],
                "c99a4c" if i else red,
                0.1 * sides[i],
            )
    for s in sides:
        for i in range(-5, 6):
            post(2.66 * s, i, -3, 2.15, 0.072, oak)
            box(2.66 * s, i, 2.07, 0.24, 0.995, 0.12, wood)
            rod((2.66 * s, i, 2), (2.8 * s, i, 5 + 0.20 * i * i), 0.022, brass)


def glass_weirs_white_baths(n):
    """The Glass Weirs / The White Baths"""
    # Separate stepped filter beds and the limestone baths.
    for i in range(4):
        x = sides[i % 2] * 4.9
        y = (i // 2) * 6 - 3
        z = 1.35 + i * 1.2
        col = lime if n == 24 else stone
        post(x, y, -3, z, 2.55, col, 22)
        post(x, y, z - 0.52, z - 0.25, 2.76, col, 22)
        with of("water"):
            post(x, y, z, z + 0.04, 2.44, cyan, 40)
        arc(x, y, z, 2.48, 0.136, ivory, v=Y)
        if n == 4:
            dome(x, y, z + 1.4, 1.86, 1.6, jade)
            for s in sides:
                post(x + s * 2, y, z, z + 1.52, 0.09, brass)
            for j in range(5):
                t = 0.65 * j
                shrub(x + 2.08 * cos(t), y - 2.08 * sin(t), z + 0.45, 0.3, 0.6, [moss, "6f8a4b", "48603a"])
        else:
            for j in range(6):
                a = pi + j * 0.145
                tube(
                    [
                        (x + 2.2 * sin(a), y + 2.2 * cos(a), z + 0.1),
                        (x + 2.68 * sin(a), y + 2.68 * cos(a), z + 0.1),
                        (x + 2.92 * sin(a), y + 2.92 * cos(a), z - 2.8),
                    ],
                    0.085,
                    ice,
                    8,
                    True,
                    stuff="water",
                )
            tube([(x, y + 1, z), (x, y + 1, z + 1.4), (x, y, z + 1.4), (x, y, z + 1.1)], 0.14, brass)
            arc(x, y + 1, z + 1.82, 0.27, 0.045, gold, v=Y)
    if n == 24:
        archway(3, 5.8, 3, lime)


def spare_chair(n):
    """The Spare Chair"""
    for s in sides:
        x = s * 3.95
        box(x, 0, 1.27, 1.9, 12, 0.19, oak)
        with of("cloth"):
            box(x, 0, 1.38, 1.03, 12.3, 0.024, wine)
        for i in range(-2, 3):
            y = i * 2.3
            post(x, y, -3, 1.28, 0.16, wood)
            post(x - s * 0.52, y, 1.4, 1.46, 0.3, ivory)
            post(x - s * 0.52, y, 1.46, 1.48, 0.23, red)
            beacon(x, y + 0.6, 1.72, 0.13)
            sculpt("medieval-wooden-chair", (x - s * 1.42, y, 0), 0.98, s * pi / 2, "c79c78", 1500)
            column(x + s * 1.39, y, 5, lime, 0.22)
            if i < 2:
                arc(x + s * 1.39, y + 1.15, 4.25, 1.15, 0.2, lime, 0, pi, axis=Y)
        box(x + s * 1.4, 0, 5.5, 0.89, 12, 0.36, lime)
    for y in (-4, 0, 4):
        festoon(-5.33, y, 5.4, (5.33, y, 5.4), 1.24, wine)


def parallax_fair_borrowed_hour_starless_inlet(n):
    """The Parallax Fair / The Borrowed Hour / The Starless Inlet"""
    archway(2, 5.6, 3.85, dark if n == 27 else stone)
    z = 7.15
    if n == 6:
        with mechanism("Armillary"):
            for i in range(3):
                t = 0.58 * (i - 1)
                arc(
                    0,
                    2,
                    z,
                    5.8,
                    0.16,
                    [gold, brass, copper][i],
                    v=Y * 0.85 + U * 0.47,
                    axis=X * cos(t) + U * sin(t),
                )
            for i in range(12):
                a = tau * i / 12
                x, y = 5.8 * cos(a), 2 + 4.93 * sin(a)
                box(x, y, z + 2.72 * sin(a), 1.46, 0.13, 0.84, steel, a + pi * 0.5)
                beacon(x, y, z + 2.72 * sin(a) + 0.6, 0.14)
    if n == 8:
        arc(0, 1, 9, 4.85, 0.31, brass, n=48)
        for j in range(60):
            a = tau * j / 60
            rod((4.9 * cos(a), 1, 9 + 4.9 * sin(a)), (5.34 * cos(a), 1, 9 + 5.34 * sin(a)), 0.15, gold, 4)
        with mechanism("Pendulum"):
            rod((0, 1, 13.84), (0, 1, 5.23), 0.086, iron)
            oval(0, 1, 5, 0.62, 0.34, 0.62, gold)
        clock(0, 0.51, 10, 1.37)
        for s in sides:
            column(s * 4, -3, 5.4, wood)
            box(s * 4, -3, 4.9, 3.6, 0.25, 0.3, red, s * 0.66)
            beacon(s * 4, -3, 5.93)
    if n == 27:
        post(0, 1, 6.3, 6.46, 5.4, "11101c", 48)
        arc(0, 1, 6.42, 5.42, 0.057, glacial, v=Y, n=48)
        for i in range(3):
            x = (-4, 4, 4)[i]
            y = (-3, -3, 3)[i]
            column(x, y, 2.7, iron)
            sculpt("brass-refracting-telescope", (x, y, 2.86), 1.25, (0.5, -0.6, 2.4)[i], most=9000)
            beacon(x, y - 0.5, 1.9, 0.13, glacial)


def unlisted_port(n):
    """The Unlisted Port"""
    column(5, 1, 8.26, iron, 0.52)
    for s in sides:
        p = V((5, 1 + s * 0.41, 5.4))
        for i in range(9):
            q = p + V((-1, 0, 0.3))
            for j in (0, 1):
                rod(p + U * j, q + U * j, 0.11, brass)
            rod(p + U * (i % 2), q + U * (1 - i % 2), 0.082, gold)
            p = q
    for s in sides:
        rod((-4, 1 + s * 0.41, 8.1), (-4, 1 + s * 0.41, 4.76), 0.055, iron)
    box(-4, 1, 3.54, 2.76, 2.54, 2.44, oak)
    for j in range(6):
        box(-5.2 + j * 0.48, 1, 3.54, 0.11, 2.68, 2.56, wood)
    for h in (2.46, 4.61):
        box(-4, 1, h, 2.87, 2.72, 0.14, brass)
    for s in sides:
        for i in range(20):
            p = reed(s * rng.uniform(3, 6), rng.uniform(-6, -2), rng.uniform(1, 2.7))
            for _ in range(9):
                leaf(p + U * rng.uniform(-0.2, 0.1), U + X * rng.uniform(-0.6, 0.6), 0.16, rng.choice(["d9ac5c", "c98f3f", "e6cd8c"]))


def axis_deep(n):
    """Axis Deep"""
    # Axis Deep's surface station. The spindle floats between induction rings.
    for s in sides:
        for k in sides:
            x, y = 4.8 * s, 3 * k
            column(x, y, 14.25, steel, 0.29)
            post(x, y, 1.4, 13, 0.308, plasma)
    for i in range(9):
        z = 4.82 + i * 1.24
        r = 5.68
        arc(0, 0, z, r, 0.27, ivory, 0.07, pi - 0.07, Y)
        arc(0, 0, z, r - 0.23, 0.065, plasma, 0.07, pi - 0.07, Y)
        for j in range(9):
            a = pi * (j + 0.5) / 9
            box(r * cos(a), r * sin(a), z + 0.48, 1.36, 0.32, 0.85, steel, a + pi / 2)
            box((r - 0.17) * cos(a), (r - 0.17) * sin(a), z + 0.54, 1.04, 0.1, 0.31, lamp, a + pi / 2)
    for z in (6.8, 10.2, 13.6):
        arc(0, 0, z, 3, 0.19, brass, v=Y)
        arc(0, 0, z, 2.68, 0.048, plasma, v=Y)
    with mechanism("Spindle"):
        post(0, 0, 4.7, 10.6, [0.04, 2.2], dark, 8, exact=True)
        post(0, 0, 10.6, 15.4, [2.2, 0.04], iron, 8, exact=True)
        for i in range(8):
            a = tau * i / 8
            tube([(0, 0, 4.75), (2.23 * cos(a), 2.23 * sin(a), 10.6), (0, 0, 15.42)], 0.034, plasma, curve=False)
    for x in (-5.63, 5.63):
        column(x, 0.56, 14.91, steel, 0.24)
        for y in (-3, 3):
            rod((x, 0.56, 5.23), (0.853 * x, y, 3.61), 0.12, brass)


def cathedral_of_want(n):
    """The Cathedral of Want"""
    # Black ribs and horned split halo above the passage.
    for s in sides:
        for j in range(5):
            y = j * 2.9 - 5.8
            z = 7 + j * 1.87
            column(s * 3.4, y, z - 2, dark, 0.54)
            tube(
                [(s * 5.7, y, -3), (s * 4.8, y, z - 4), (s * 3.56, y, z - 1), (0, y, z + 1.25)],
                [0.91, 0.66, 0.41, 0.07],
                iron,
                9,
            )
            tube(
                [(s * 3.4, y, 2), (s * 3.4, y, z - 3), (s * 2.7, y, z - 1), (0, y, z + 1.25)],
                [0.35, 0.25, 0.14, 0.02],
                lime,
            )
            if j < 4:
                panel([(s * 4, y, z - 1), (s * 4, y + 2.9, z + 0.87), (s * 4, y + 1.64, 1.25)], wine)
            beacon(s * 2.85, y, 2.43, 0.24, fire)
        tube(
            [(s * 0.59, 2, 8), (s * 1.66, 2, 8.6), (s * 2.4, 2, 9.8), (s * 2.12, 2, 11.35)],
            [0.46, 0.39, 0.21, 0.02],
            ivory,
            10,
        )
        arc(0, 3, 8, 2.88, 0.11, fire, 0.1, pi - 0.1, axis=U, v=X * s)
        oval(s * 0.31, 1.51, 7.65, 0.13, 0.13, 0.19, fire)
    post(0, 2, 6.06, 8.51, [0.1, 0.88], lime, 6)
    # Split, serrated crowns over the counterfeit judge.
    for j in range(15):
        a = pi * (j + 1) / 16
        p = V((0, 3, 8))
        v = V((cos(a), 0, sin(a)))
        rod(p + v * 2.9, p + v * (3.46 + 0.54 * (j % 2)), [0.115, 0.01], gold)
    for k in sides:
        for i in range(3):
            x = k * (0.29 + i * 0.24)
            post(x, 2, 8.42, 8.95 + i * 0.24, [0.136, 0.01], gold)


def walking_quarry(n):
    """The Walking Quarry"""

    # A hand of stone comes up out of the verge and closes over the road.
    def reach(p):
        rise = p.z - 3.6
        if rise < 0:
            return p
        r, t = 6.4, rise / 6.4
        lean = p.x + 5.2
        return V((-5.2 + r - (r - lean) * cos(t), p.y, 3.6 + (r - lean) * sin(t)))

    sculpt("open-palm-hand", (-4.95, 1.6, -1.6), (6, 4, 7), pi / 2, stone, 16000, "stone", pose=reach)
    for i in range(9):
        a = tau * i / 9
        r = rng.uniform(0.3, 0.8)
        x, y = -5 + 1.9 * cos(a), 1.6 + 3 * sin(a)
        rock(x, y, 0.1, r, stone)
    for i in range(3):
        x, y = 4.35, -4 + i * 3
        column(x, y, 4.2, wood)
        rod((x, y, 4), (x + 1.64, y, 4.55), 0.16, oak)
        rod((x, y, 3), (x + 0.95, y, 4.32), 0.09, oak)
        tube([(x + 1.56, y, 2.6), (x + 1.56, y, 4.5)], 0.024, iron)
        sculpt("medieval-wooden-bucket", (x + 1.56, y, 1.2), 0.82, 0.4 * i, "b9a68e", 2600)


def cinder_orchard_lantern_mycelium(n):
    """The Cinder Orchard / The Lantern Mycelium"""
    clear = lambda p, r: abs(p.x) - r > 1.75 or p.z - r > 3.4
    inside = lambda p, r: clear(p, r) and max(abs(p.x), abs(p.y)) + r < 7.9
    for s in sides:
        for i in range(4):
            x, y = s * (4.4 + i % 2 * 0.75), i * 3 - 4.5
            h = rng.uniform(4.5, 8)
            if n == 12:
                r = 0.42
                top = V((x + s * 0.2, y, h * 0.55))
                tube([(x, y, -3), (x, y, 0), (x + s * 0.42, y + 0.1, h * 0.3), top], [0.62, 0.56, 0.38, 0.32], "453028", 12, True, stuff="bark", knots=0.16)
                roots(x, y, 0, 0.6, "453028")
                tips = []
                for k in range(4):
                    a = tau * k / 4 + rng.uniform(-0.3, 0.3)
                    d = V((cos(a) * 0.75, sin(a) * 0.75, 0.85)).normalized()
                    grow(top - U * 0.25 * k, d, h * 0.2, 0.17, 2, "453028", [wine, red, "b5502c", "cf7a35", "8a2c22"], 62, 0.25, tips=tips, keep=inside)
                # Fruit that smoulders under the leaves.
                for p, d in rng.sample(tips, min(9, len(tips))):
                    q = p - U * 0.3
                    if inside(q, 0.3):
                        tube([p, p - U * 0.16], 0.012, wood, 5, stuff="bark")
                        turned(q.x, q.y, q.z - 0.1, [(0.02, 0), (0.09, 0.03), (0.125, 0.12), (0.1, 0.21), (0.03, 0.25)], fire)
            else:
                mushroom(x, y, h, [plasma, lamp, glacial, plasma][i], "2f5f56" if i % 2 == 0 else "8a5238", s)


def rock(x, y, z, r, col):
    k, rows = 14, []
    for j in range(10):
        b = pi * (j / 9 - 0.5) * 0.98
        rows.append([])
        for i in range(k):
            d = V((cos(b) * cos(tau * i / k), cos(b) * sin(tau * i / k), sin(b)))
            f = 1 + 0.45 * noise.noise(d * 1.4 + V((x, y, r)) * 3) + 0.12 * noise.noise(d * 4 + V((y, x, r)))
            rows[-1].append((x + d.x * r * f * 1.2, y + d.y * r * f, z + d.z * r * f * 0.8))
    close_loft(rows, col, True, False, "stone")


def mushroom(x, y, h, glow, cap, s):
    """A fungus as tall as a house: a fibrous stem with a torn skirt, a rolled cap, and gills that shine."""
    pale = "cbbd9f"
    tube([(x, y, -3), (x, y, 0.2), (x + s * 0.4, y, h * 0.4), (x, y, h - 0.1)], [0.7, 0.62, 0.36, 0.3], pale, 18, True, stuff="bark", knots=0.1)
    roots(x, y, 0, 0.62, pale, 7, 1.9)
    r, k = 2.25, 44
    wave = lambda a, w: 1 + w * (0.05 * sin(3 * a + x) + 0.03 * sin(7 * a + y))
    skirt = []
    for q, z in [(0.3, h * 0.72), (0.42, h * 0.72 - 0.1), (0.62, h * 0.72 - 0.34), (0.66, h * 0.72 - 0.5)]:
        skirt.append([(x + s * 0.1 + q * cos(tau * i / k) * (1 + (q - 0.3) * 0.4 * sin(i * 2.1)), y + q * sin(tau * i / k), z - (q - 0.3) * 0.3 * abs(sin(i * 1.7))) for i in range(k)])
    close_loft(skirt, pale, False, True, "bone")
    rows = []
    for q, z in [(0.3, 0.32), (r * 0.6, 0.2), (r * 0.93, -0.02), (r * 0.985, -0.1), (r, -0.02), (r * 0.98, 0.14), (r * 0.9, 0.36), (r * 0.72, 0.62), (r * 0.48, 0.8), (r * 0.22, 0.89), (0.04, 0.91)]:
        rows.append([])
        for i in range(k):
            a = tau * i / k
            u = q * wave(a, q / r)
            rows[-1].append((x + u * cos(a), y + u * sin(a), h + z * 1.05 + 0.05 * noise.noise((u * cos(a) * 1.6, u * sin(a) * 1.6, x))))
    close_loft(rows, cap, True, True, "skin")
    for i in range(56):  # gills
        a = tau * i / 56
        d = V((cos(a), sin(a), 0))
        e = V((-sin(a), cos(a), 0)) * 0.012
        p = V((x, y, h))
        q = r * wave(a, 1) * 0.92
        pts = [p + d * 0.34 + U * 0.3, p + d * q * 0.6 + U * 0.2, p + d * q + U * 0.0, p + d * q * 0.97 - U * 0.07, p + d * q * 0.6 - U * 0.05, p + d * 0.36 + U * 0.02]
        shape([o + e for o in pts] + [o - e for o in pts], [(0, 1, 4, 5), (1, 2, 3, 4), (11, 10, 7, 6), (10, 9, 8, 7), (5, 4, 10, 11), (4, 3, 9, 10)], glow)
    for i in range(16):  # spores' lamps on the cap
        a, q = rng.uniform(0, tau), r * math.sqrt(rng.uniform(0.02, 0.75))
        t = q / r
        z = h + 1.05 * (0.91 - 0.62 * t**2.4) - 0.02
        w = rng.uniform(0.05, 0.12)
        oval(x + q * cos(a), y + q * sin(a), z, w, w, w * 0.5, glow, 8, 5)
    for i in range(9):  # threads
        a = tau * i / 9 + rng.uniform(-0.2, 0.2)
        p = V((x + q * 0 + 1.25 * cos(a), y + 1.25 * sin(a), h + 0.12))
        l = rng.uniform(0.5, 1.5)
        if h - l > 3.4:
            tube([p, p - U * l * 0.5 + X * 0.05, p - U * l], [0.012, 0.01, 0.006], glow, 5)
            oval(*(p - U * l), 0.035, 0.035, 0.06, glow, 6, 4)


def aurora_fleet_fulgur_race(n):
    """The Aurora Fleet / Fulgur Race"""
    if n == 15:
        for y in (-4, 4):
            for s in sides:
                column(s * 3.25, y, 7.2, lime, 0.32)
                for k in (-1, 0, 1):
                    x = 3.25 * s
                    tube(
                        [(x, y, 7), (x + k * 0.75, y, 7.84), (x + k * 0.75, y, 9.58 - abs(k) * 0.6)],
                        [0.19, 0.09, 0.055],
                        brass,
                    )
                    oval(x + k * 0.75, y, 9.58 - abs(k) * 0.6, 0.1, 0.1, 0.19, plasma)
            festoon(-3.25, y, 6.58, (3.25, y, 6.58), 0.51, blue)
    for s in sides:
        x = 2.85 * s if n == 13 else 5.5 * s
        size = 1.95 if n == 13 else 4.5
        keel = 1.15 if n == 13 else 1.0
        # Drawn up on trestles, heeled a little as if the wind already had them.
        sculpt("arabian-dhow", (x, 0, keel), size, 0 if s < 0 else pi, "ffd2b8" if s < 0 else "c9dcf2", 12000, tilt=(0.06 * s, "Y"))
        for k in sides:
            y = k * size * 0.42
            for j in sides:
                rod((x + j * size * 0.16, y, -3), (x + j * size * 0.05, y, keel + size * 0.2), 0.05 * size**0.5, wood)
            box(x, y, keel + size * 0.06, size * 0.36, 0.1 * size**0.5, 0.1 * size**0.5, oak)
        if n == 13:
            column(s * 2.99, 2.77, 5.94, oak, 0.11)
            for j in range(3):
                z = 4.24 + j * 0.48
                panel(
                    [(2.99 * s, 2.77, z), (1.84 * s, 2.77, z + 0.21), (2.99 * s, 2.77, z + 0.4)],
                    (jade, ivory, red)[j],
                )
    if n == 13:
        festoon(-2.99, 2.77, 6, (2.99, 2.77, 6), 0.72, blue)


def bone_library(n):
    """The Bone Library"""
    for s in sides:
        x = 4.2 * s
        box(x, 0, 1.05, 2.72, 12, 8, blue)
        for j in range(3):
            for i in range(6):
                box(x + (j - 1) * 0.87, -6.055, 0.85 + i * 0.72, 0.82, 0.12, 0.68, oak)
                box(x + (j - 1) * 0.87, -6.16, 0.85 + i * 0.72, 0.32, 0.12, 0.072, gold)
        for j in range(8):
            for i in range(5):
                y = -5.25 + j * 1.5
                box(s * 2.8, y, 1 + i * 0.8, 0.22, 1.44, 0.75, oak)
                box(s * 2.65, y, 1 + i * 0.8, 0.11, 0.43, 0.09, gold)
        for j in range(5):
            y = 2.7 * j - 5.4
            tube(
                [
                    (x, y, 4.86),
                    (s * 4.62, y, 7.31),
                    (s * 3.5, y, 9.55),
                    (s * 1.63, y, 10.25),
                    (0, y, 10.47),
                ],
                [0.31, 0.28, 0.19, 0.14, 0.12],
                ivory,
                10,
                True,
            )
            beacon(s * 2.97, y, 5.74, 0.3, glacial)
    tube([(0, y, 10.56 + 0.1 * sin(y)) for y in range(-5, 7)], 0.2, lime, 12, True, stuff="bone")
    for j in range(16):  # the spine, bone by bone
        y = -5 + j * 0.72
        turned(0, y, 10.4, [(0.1, 0), (0.36, 0.04), (0.4, 0.2), (0.3, 0.34), (0.12, 0.4)], ivory)
        tube([(0, y, 10.7), (0, y + 0.12, 11.05), (0, y + 0.2, 11.3)], [0.13, 0.1, 0.04], ivory, 8, True)
    sculpt("elephant-skull", (0, -5.3, 7.3), 2.0, 0, "f2e2c4", 14000)
    for s in sides:
        oval(s * 0.62, -5.75, 9.25, 0.13, 0.12, 0.15, plasma)


def cloud_mercy(n):
    """Cloud Mercy"""
    # Moored clinic. Silken envelope, brass ribs, winged solar insignia.
    with of("cloth"):
        oval(0, 1, 9.42, 6.57, 2.35, 2.36, ivory, 44, 30)
    for j in range(-5, 6):
        x = 1.14 * j
        r = 2.36 * math.sqrt(1 - (x / 6.57) ** 2)
        arc(x, 1, 9.42, r, 0.064, brass, axis=Y)
        if j % 2 == 0:
            for k in sides:
                rod((x, 1 + k * r, 9.42), (x * 0.63, 1 + k * 0.56, 5.35), 0.041, wood)
    for s in sides:
        rod((0, 1 + s * 2.3, 9.42), (0, 1 + s * 2.43, 9.42), 0.52, wine, 16)
        arc(0, 1 + s * 2.43, 9.42, 0.62, 0.087, gold)
        for k in sides:
            for j in range(3):
                p = V((0.79 * k, 1 + s * 2.41, 9.02 + j * 0.27))
                rod(p, p + V((k * (0.68 + j * 0.37), 0, 0.43)), [0.12, 0.04], jade)
        column(s * 4, -3, 5.1, lime, 0.35)
        rod((s * 4, -3, 5.23), (s * 4.55, 1, 8.16), 0.063, wood)
        beacon(s * 4, -3, 5.83, 0.23)
    vessel(0, 1, 4.1, 4.7, 1.45, oak)
    box(0, 1, 5.74, 5.62, 1.4, 1.07, oak)
    for j in range(-3, 4):
        box(j * 0.78, 1, 5.74, 0.65, 1.45, 0.68, lamp)
    box(0, 1, 6.38, 6.16, 1.84, 0.24, brass)
    panel([(5, 1, 9), (7.72, 1, 6.3), (7.32, 1, 9.85), (5.36, 1, 11.46)], wine)


def pearl_below(n):
    """The Pearl Below"""
    with mechanism("Shell"):
        pts = []
        for i in range(81):
            a = tau * 2.13 * i / 80
            r = 0.48 * math.exp(0.183 * a)
            p = V((r * cos(a), 1, 9.7 + r * sin(a)))
            pts.append(p)
            if i % 2 == 0:
                arc(*p, r * 0.31, 0.067, gold, axis=V((cos(a), 0, sin(a))), v=Y, n=14)
        tube(pts, [0.15 * math.exp(0.183 * tau * 2.13 * i / 80) for i in range(81)], "d8d6cc", 26, True, stuff="pearl")
    for s in sides:
        for i in range(3):
            x, y = s * 3.55, 3 * i - 3
            column(x, y, 4.79, brass, 0.19)
            post(x, y, 2.51, 3.57, [0.79, 0.43], copper, 12)
            arc(x, y, 2.51, 0.79, 0.081, gold, v=Y, n=16)
            oval(x, y, 2.36, 0.2, 0.2, 0.28, plasma)
            arch = V((s * 3.55, y, 4.78))
            tube([arch, (s * 2.74, y, 5.46), (0, 1, 6.64)], 0.17, jade)


def elder_track(n):
    """The Elder Track"""
    # One of the old walkers waits beside the road, its head level with the lookout.
    sculpt("apatosaurus", (-5.3, 0.4, -0.05), 7.1, 0, "f0f4d8", 22000)
    for s in sides:
        column(4.2, 2.3 * s, 4.75, wood)
    box(4.2, 0, 4.8, 3.25, 5, 0.42, oak)
    for j in range(9):
        post(2.6, j * 0.58 - 2.32, 4.85, 6, 0.08, wood)
    box(2.6, 0, 6, 0.19, 5, 0.13, wood)
    for k in sides:
        for m in range(3):
            fern(k * (3.2 + 0.9 * m), -5.4 + 1.1 * (m % 2), 0.95 + 0.2 * m)


def fern(x, y, r):
    for j in range(9):
        a = tau * j / 9 + rng.uniform(-0.2, 0.2)
        d = V((cos(a), sin(a), 0))
        p = V((x, y, -0.05))
        at = lambda t: p + d * r * t * 1.1 + U * r * (1.25 * t - 0.95 * t * t)
        tube([at(t / 6) for t in range(7)], [0.02 - 0.0025 * t for t in range(7)], moss, 5, stuff="leaves")
        for i in range(1, 14):
            t = i / 14
            w = r * 0.34 * sin(pi * t**0.7)
            for s in sides:
                e = (U.cross(d) * s + d * 0.45 - U * 0.15).normalized()
                f = d * 0.035 * r
                q = at(t)
                shape([q - f, q + e * w, q + f], [(0, 1, 2)], rng.choice([moss, "6c8a48", "46643a"]), stuff="leaves")


def sunken_sun(n):
    """The Sunken Sun"""
    for s in sides:
        x = s * 4.37
        for j in range(4):
            post(x, 0.5, j * 0.81 - 3, j * 0.81 + 1, 2.6 - j * 0.42, lime, 12)
            arc(x, 0.5, j * 0.81 + 1, 2.55 - j * 0.42, 0.11, brass, v=Y, n=12)
        post(x, 0.5, 3.43, 5.35, 0.16, brass)
        with of("mirror"):
            rod((x, 0.5, 6.2), (x, 0.57, 6.2), 1.19, "8fa0a8", 48)
        arc(x, 0.5, 6.2, 1.22, 0.146, gold)
    archway(4.2, 5.72, 3.3, lime)
    with mechanism("Sundial"):
        oval(0, 3.72, 6.5, 1.3, 0.26, 1.3, lamp, 20)
        for i in range(18):
            a = i * tau / 18
            p = V((0, 3.72, 6.5))
            d = V((cos(a), 0, sin(a)))
            e = Y.cross(d) * 0.29
            panel([p + d * 1.3 - e, p + d * 2.56, p + d * 1.3 + e], gold)


def kite_parliament_sky_nursery(n):
    """The Kite Parliament / The Sky Nursery"""
    for s in sides:
        for i in range(3):
            y = 3.4 * i - 3.4
            x = 3.55 * s
            column(x, y, 3.5 + i * 0.62, oak)
            if n == 20:
                sculpt("taiko-drum", (x, y - 0.55 * s * 0, 1.35), 0.86, 0.35 * s, "ffffff", 5000)
                for k in sides:
                    rod((x + k * 0.5, y - 0.35, 0), (x + k * 0.28, y + 0.35, 1.7), 0.05, wood)
                    rod((x + k * 0.5, y + 0.35, 0), (x + k * 0.28, y - 0.35, 1.7), 0.05, wood)
                box(x, y, 1.42, 0.95, 1.05, 0.09, oak)
            else:
                post(x, y, 1, 4.71 + i * 0.66, 0.36, brass)
                post(x, y, 4.33 + i * 0.66, 4.83 + i * 0.66, [0.37, 0.69], gold)
                post(x, y, 4.83 + i * 0.66, 4.87 + i * 0.66, 0.6, dark)
    with mechanism("SkyRays") if n == 21 else nullcontext():
        for i in range(9 if n == 20 else 2):
            p = (
                V((rng.uniform(-4.3, 4.3), rng.uniform(-3.45, 4), rng.uniform(6.2, 12)))
                if n == 20
                else V((0, 2 - i * 5, 10.67 - 3 * i))
            )
            r = (2 if i == 0 else 1.11) if n == 20 else 2.76 - i * 0.96
            if n == 21:
                sculpt("giant-manta-ray", (p.x, p.y, p.z - 0.4), r * 1.75, 0.15 * i, "9fb6d6", 9000)
                for s in sides:
                    for j in range(4):
                        q = p + V((s * r * (0.3 + 0.3 * j), r * (0.1 + 0.05 * j), 0.1 * r + 0.06 * j * r))
                        oval(*q, 0.045, 0.07, 0.03, plasma, 8, 5)
                continue
            col = (red, "e2d2b0", rose)[i % 3]
            for s in sides:
                a = p + V((s * 2 * r, 0.32 * r, 0.44 * r))
                b = p - Y * r
                c = p + V((s * 0.68 * r, 0.68 * r, -0.37 * r))
                d = p + Y * r * 1.18
                for f, color in [([b, a, p], col), ([p, a, c], "c99a4c"), ([c, d, p], col)]:
                    panel(f, color, 0.05 * s, 0.3)
                tube([a, b, p, d], 0.022, wood, curve=False)
                rod(p, a, 0.018, wood)
                tail = [d, d + V((s * 0.31, 1, -0.36)), d + V((s * 0.66, 0.61, -1.33)), d + V((s * 1.21, 1, -1.94))]
                line, _ = bend(tail, [0.1] * 4, 0.12)
                for g, h in zip(line, line[1:]):
                    shape([g - X * 0.07, g + X * 0.07, h + X * 0.07, h - X * 0.07], [(0, 1, 2, 3)], col, True, stuff="cloth")
            tube([p, p.lerp(V((sides[i % 2] * 3.55, 3.4 * (i % 3) - 3.4, 2.4)), 0.5) - U * 0.25, (sides[i % 2] * 3.55, 3.4 * (i % 3) - 3.4, 2.4)], 0.01, wood, 4)


def silk_mirage(n):
    """The Silk Mirage"""
    for s in sides:
        x = 4.44 * s
        for i in range(3):
            y = 4 * i - 4
            for k in sides:
                column(x + k * 1.47, y, 4.91, wood, 0.11)
                arc(x + k * 1.43, y, 1, 0.98, 0.12, brass, axis=Y)
                for j in range(8):
                    rod(
                        (x + k * 1.43, y, 1),
                        (x + k * 1.43, y + 0.94 * cos(j * pi / 4), 1 + 0.94 * sin(j * pi / 4)),
                        0.047,
                        oak,
                    )
            box(x, y, 1.46, 2.77, 3.55, 0.55, oak)
            for j in range(6):
                a = y - 1.95 + 0.65 * j
                col = [blue, red, ivory, wine][(i + j) % 4]
                for k in sides:
                    panel(
                        [
                            (x, a, 5.64),
                            (x, a + 0.65, 5.64),
                            (x + 2 * k, a + 0.65, 4.24),
                            (x + 2 * k, a, 4.24),
                        ],
                        col,
                    )
                    panel(
                        [(x + 2 * k, a, 4.24), (x + 2 * k, a + 0.65, 4.24), (x + 2 * k, a + 0.325, 3.69)],
                        col,
                    )
                oval(x - s * 0.87, a + 0.33, 2, 0.22, 0.22, 0.32, brass)
                post(x - s * 0.87, a + 0.33, 2.19, 2.34, 0.13, gold)
            beacon(x, y, 3.72, 0.25)


def crimson_hospice(n):
    """The Crimson Hospice"""
    # Curved crimson-glass wings. The two ribs meet at the arch keystone.
    for s in sides:
        x = s * 4.58
        for j in range(8):
            a = tau * j / 8
            column(x + 2.27 * cos(a), 2.27 * sin(a), 5.43, iron, 0.156)
            for k in range(3):
                p = V((x + 2.33 * cos(a), 2.33 * sin(a), 3.4 + k * 0.73))
                q = V((x + 2.33 * cos(a + pi / 4), 2.33 * sin(a + pi / 4), 3.4 + k * 0.73))
                rod(p, q, 0.072, gold)
                with of("glass"):
                    panel([p, q, q + U * 0.69, p + U * 0.69], red if k == 1 else wine)
        dome(x, 0, 5.48, 2.39, 3.6, wine, iron)
        for i in range(3):
            y = -3.4 - i * 1.28
            tube([(x, y, -1), (x + 0.05, y, 0.5), (x, y, 1.1)], [0.06, 0.045, 0.035], moss, 8, stuff="leaves")
            sculpt("white-lotus-flower", (x, y, 1.0), 0.52, i, "e88f8b", 3000)
            beacon(x + s * 0.55, y + 0.4, 0.55, 0.1)
        tube(
            [(s * 4.6, 0, 5.7), (s * 2.2, 0, 8.5), (s * 0.97, 0, 8.92), (0, 0, 8.4)],
            [0.24, 0.18, 0.13, 0.1],
            gold,
        )
    archway(0, 4, 2.49, iron)
    beacon(0, 0, 7.44, 0.45, fire)


def paper_sun(n):
    """The Paper Sun"""
    # Pleated paper sun and a pair of cut-paper shadow foxes.
    for s in sides:
        for y in (-4, 4):
            column(s * 4.56, y, 9.46, red, 0.22)
            rod((s * 4.56, y, 9.46), (0, 0, 11.88), 0.061, wood)
        with of("paper"):
            box(s * 4.56, 0, 5.32, 0.05, 7.9, 7.93, "f0dcae")
        for i in range(9):
            box(s * 4.56, i - 4, 5.32, 0.3, 0.08, 7.94, wood)
        for i in range(4):
            box(s * 4.56, 0, 1.38 + i * 2.61, 0.31, 8, 0.09, wood)
        x = s * 4.29
        fox = [
            (-3.21, 6.16),
            (-2.12, 5.83),
            (-1.67, 5.9),
            (-1.62, 6.62),
            (-1.02, 5.88),
            (-0.56, 5.38),
            (0.74, 5.41),
            (1.62, 5.12),
            (2.25, 5.66),
            (3.61, 6.57),
            (3.07, 5.42),
            (2.16, 4.92),
            (1.51, 4.77),
            (2.29, 3.83),
            (0.69, 4.65),
            (-0.45, 4.67),
            (-2.72, 4.23),
            (-1.52, 4.97),
            (-2.3, 5.05),
        ]
        with of("paper"):
            panel([(x, y, z) for y, z in fox], "1d1b20")
        oval(x - s * 0.048, -1.72, 5.45, 0.11, 0.12, 0.11, fire)
    with mechanism("PaperSun"):
        k, bands, rows = 96, 28, []  # pleated between its ribs
        for j in range(bands + 1):
            t = pi * (j / bands - 0.5) * 0.96
            rows.append([])
            for i in range(k):
                a = tau * i / k
                q = 3.15 * cos(t) * (1 - 0.035 * sin(12 * a) ** 2) * (1 - 0.012 * (j % 2))
                rows[-1].append((q * cos(a), q * sin(a), 8.27 + 3.42 * sin(t)))
        close_loft(rows, lamp, True, True)
        for i in range(24):
            a = tau * i / 24
            arc(0, 0, 8.27, 3.16, 0.05, copper, -1.34, 1.34, v=U * 1.085, n=14, axis=V((cos(a), sin(a), 0)))
        for s in sides:
            post(0, 0, 8.27 + 3.3 * s, 8.54 + 3.3 * s, 1.15, brass)
        for i in range(13):
            a = tau * i / 13
            tube([(0.76 * cos(a), 0.76 * sin(a), 5), (0.8 * cos(a), 0.8 * sin(a), 4.6), (0.78 * cos(a), 0.78 * sin(a), 4.2 + 0.14 * sin(a))], [0.02, 0.035, 0.05], red, 6, stuff="cloth")


def inverted_ward(n):
    """The Inverted Ward"""
    for s in sides:
        for j in range(3):
            x, y = s * 4.82, j * 4.45 - 4.45
            for k in sides:
                h = 5.44 + 0.28 * sin(j)
                z = 8.44 + k * (8.44 - h / 2)
                if k < 0:
                    box(x, y, -1.5, 4, 4.22, 3, dark)
                box(x, y, z, 4, 4.22, h, stone if j % 2 else lime)
                for l in sides:
                    box(x, y + 0.96 * l, z, 4.16, 1.22, 1.97, wood)
                    box(x, y + 0.96 * l, z, 4.21, 1, 1.66, lamp if (s * j * k + l) % 3 else ice)
                    box(x, y + 0.96 * l, z, 4.27, 0.066, 1.81, wood)
                box(x, y, z, 4.27, 3.64, 0.079, wood)
                box(x, y, z - k * h / 2, 4.72, 4.51, 0.38, blue if k == 1 else wine)
                box(x - s * 2.26, y, z + k * 1.17, 1.45, 3.81, 0.18, wood)
                for i in range(7):
                    post(x - s * 2.88, y - 1.8 + i * 0.6, z + k * 1.17, z + k * 0.12, 0.042, brass)
                box(x - s * 2.88, y, z + k * 0.12, 0.13, 3.81, 0.14, gold)
                # Faces toward the arrival lane need eaves and windows as well.
                if j == 0:
                    for a in sides:
                        box(x + a * 0.89, -6.63, z, 1.23, 0.16, 2.48, wood)
                        box(x + a * 0.89, -6.73, z, 1.02, 0.08, 2.15, lamp if k == 1 else cyan)
                        box(x + a * 0.89, -6.79, z, 0.075, 0.054, 2.22, wood)
                        box(x + a * 0.89, -6.79, z, 1.02, 0.054, 0.1, wood)
                    for a in sides:
                        box(x + a * 1.66, -6.74, z, 0.24, 0.21, 5.71, oak)
                    box(x, -6.74, z + 1.68 * k, 3.72, 0.45, 0.28, wood)
            rod((x, y, 5.74), (-x, y, 11.1), 0.046, brass)
            beacon(s * 1.25, y, 8.44 - 0.68 * s, 0.2)
            # Concealed suspension rising into the upper retaining structure.
            box(x, y, 8.44, 0.73, 4.3, 5.64, dark)
    for y in (-4.45, 0, 4.45):
        box(0, y, 16.83, 9.64, 1.61, 0.58, wood)


def last_platform(n):
    """The Last Platform"""
    archway(3, 5.33, 3.68, iron)
    clock(0, 2.28, 8.2, 1.56)
    for i in range(6):
        y = -5.5 + 2.2 * i
        column(-3.74, y, 5.55, iron)
        rod((-3.74, y, 3.78), (-2.13, y, 5.42), 0.109, gold)
        beacon(-3.4, y, 4.16, 0.21)
        box(-3.82, y, 5.71, 4.58, 2.18, 0.29, steel)
        for j in range(4):
            x = -(j * 0.44 + 2.47)
            oval(x, y + 0.23 * j, rng.uniform(1.8, 4.63), 0.046, 0.046, 0.106, glacial, 5, 3)
    for s in sides:
        box(5.2 + s * 1.05, 0, 0.12, 0.12, 15, 0.16, steel)
    for i in range(16):
        box(5.2, i * 0.95 - 7.1, 0, 3.3, 0.3, 0.16, wood)
    box(5.2, 0, -1.1, 3.6, 15.4, 2.1, stone)
    sculpt("green-vintage-tram", (5.2, 0, 0.2), 6.6, 0, "b9c6e2", 30000)


def velvet_menagerie_house_that_roams(n):
    """The Velvet Menagerie / The House That Roams"""
    # The velvet stag hangs on its strings across the road. The travelling house rides a longhaired ox on the far verge.
    x, y = (-0.5, 2) if n == 30 else (-0.8, 4.44)
    if n == 30:
        size = 3.6
        start = len(verts)
        body = sculpt("elk-bull", (x, y, 5.1), size, pi / 2, wine, 16000, "velvet")
        top = max(p.z for p in body)
        # Antlers and hooves are gilded.
        for i, p in enumerate(body):
            if p.z > 5.1 + 0.74 * (top - 5.1) or p.z < 5.1 + 0.05 * (top - 5.1):
                colors[start + i] = tuple(bytes.fromhex("d9ac5c"))
        for k in range(5):
            near = min(body, key=lambda p: abs(p.x - (x + (k - 2) * size * 0.36)) - p.z * 0.6)
            rod(near, (near.x, y, 14.7), 0.014, brass, 5)
        for s in sides:
            column(s * 6.4, y, 14.67, red, 0.36)
            # Heavy velvet, gathered in folds and tied back.
            rows = []
            for j in range(25):
                z = 14.68 - j * 0.62
                pull = 0.55 * math.exp(-(((z - 4.2) / 1.7) ** 2))
                rows.append([])
                for front in (0, 1):
                    for i in range(61):
                        t = i / 60 if not front else 1 - i / 60
                        d = 4.25 + 2.9 * (t * (1 - pull) + pull * 0.85)
                        fold = 0.2 * (1 - pull * 0.6) * sin(t * 44 + 0.3 * sin(z * 0.7)) + 0.05 * sin(t * 97 + z)
                        rows[-1].append((s * d, y + 1.2 + fold + 0.05 * front, max(-0.4, z)))
            rows = [r for i, r in enumerate(rows) if not i or r[0][2] < rows[i - 1][0][2]]
            close_loft(rows, red, False, True, "velvet")
            arc(s * 6.2, y + 1.2, 4.2, 0.95, 0.07, gold, v=Y * 0.45, n=24)
            for i in range(4):
                beacon(s * (4.6 + i * 0.6), y + 0.6, 5.6 + i * 1.7, 0.18)
        box(0, y, 14.72, 14.85, 3, 0.48, gold)
    else:
        sculpt("highland-cow", (5, 0.6, -0.05), 5, 0, "8c95a6", 26000)
        start = len(verts)
        for s in sides:  # the saddle cloth and its fringe
            panel([(x - 2.3, y + s * 1.3, 6.0), (x + 2.3, y + s * 1.3, 6.0), (x + 2.2, y + s * 1.95, 4.0), (x - 2.2, y + s * 1.95, 4.0)], wine, 0.03 * s)
            for i in range(23):
                rod((x - 2.2 + i * 0.2, y + s * 1.95, 4.02), (x - 2.2 + i * 0.2, y + s * 2.0, 3.72), [0.03, 0.045], "c99a4c", stuff="cloth")
        box(x, y, 6.06, 5.47, 3.74, 0.39, oak)
        box(x, y, 7.38, 4.71, 3.26, 2.44, wood)
        for j in range(5):
            box(x + (j - 2) * 0.83, y, 7.52, 0.64, 3.36, 1.28, lamp)
            box(x + (j - 2) * 0.83, y, 7.52, 0.07, 3.42, 1.28, oak)
        for s in sides:
            with of("wood"):
                panel(
                    [(x + 2.34 * s, y - 1.72, 8.44), (x + 2.34 * s, y + 1.72, 8.44), (x + 2.34 * s, y, 9.68)],
                    oak,
                )
            for j in range(3):
                box(x + s * 2.39, y + (j - 1) * 0.86, 7.64, 0.14, 0.62, 1.35, lamp)
            with of("tile"):
                panel(
                    [
                        (x - 2.83, y + 2.11 * s, 8.46),
                        (x + 2.83, y + 2.11 * s, 8.46),
                        (x + 2.26, y, 9.74),
                        (x - 2.26, y, 9.74),
                    ],
                    "7c4a3a",
                )
            rod((x - 2.83, y + s * 2.11, 8.46), (x + 2.83, y + s * 2.11, 8.46), 0.11, gold)
        post(-2.27, y, 9.07, 10.7, 0.25, stone)
        post(-2.27, y, 10.7, 10.94, 0.39, brass)
        # Graze parallel to the road so the feet stay outside the lane.
        verts[start:] = [V((b - y + 5, -a - 0.3, h - 0.55)) for a, b, h in verts[start:]]
        for y in (-3, 3):
            column(-3.12, y, 3.26, wood)
            beacon(-3.12, y, 3.92, 0.24)
            for j in range(3):
                arc(-3.12, y, 1.28 + 0.61 * j, 0.26, 0.064, gold, v=Y)


def fourfold_mile(n):
    """The Fourfold Mile"""
    for j, col in enumerate([rose, moss, red, ice]):
        y = -5.52 + j * 3.68
        archway(y, 4.27, 3.73, wood, brass)
        shades = [[rose, "e7b5ae", "c9716f", "f0d3cb"], [moss, "7d9450", "49602f", "8f9f58"], [red, "c25a2f", "d98a3d", "7d2a22"], ["cfe3e6", "e8f1f0", "9fc4cc", ice]][j]
        for s in sides:
            p = V((s * 4.75, y, -3))
            top = p + V((-s * 0.3, 0.1, 8.2))
            tube([p, p + U * 3, p + V((s * 0.25, 0.1, 5.6)), top], [0.62, 0.55, 0.36, 0.27], "4a362b", 12, True, stuff="bark", knots=0.16)
            roots(p.x, y, 0, 0.55, "4a362b", 5, 1.2)
            inside = lambda q, r: (abs(q.x) - r > 1.75 or q.z - r > 3.5) and max(abs(q.x), abs(q.y)) + r < 7.95
            for i in range(4):
                a = tau * i / 4 + 0.5
                d = V((cos(a) * 0.8 - s * 0.45, sin(a) * 0.55, 0.85)).normalized()
                grow(top - U * 0.35 * i, d, 1.55, 0.16, 2, "4a362b", shades, 85, 0.23, keep=inside, reach=0.62)
            beacon(3.14 * s, y, 2.69, 0.27)
            if j < 3:
                rod((s * 2.71, y, 1.16), (s * 2.71, y + 3.68, 1.16), 0.095, brass)


BUILDERS = {
    1: lower_eddy,
    2: thaw_kilns,
    3: shared_saddle,
    4: glass_weirs_white_baths,
    5: spare_chair,
    6: parallax_fair_borrowed_hour_starless_inlet,
    7: unlisted_port,
    8: parallax_fair_borrowed_hour_starless_inlet,
    9: axis_deep,
    10: cathedral_of_want,
    11: walking_quarry,
    12: cinder_orchard_lantern_mycelium,
    13: aurora_fleet_fulgur_race,
    14: bone_library,
    15: aurora_fleet_fulgur_race,
    16: cloud_mercy,
    17: pearl_below,
    18: elder_track,
    19: sunken_sun,
    20: kite_parliament_sky_nursery,
    21: kite_parliament_sky_nursery,
    22: silk_mirage,
    23: cinder_orchard_lantern_mycelium,
    24: glass_weirs_white_baths,
    25: crimson_hospice,
    26: paper_sun,
    27: parallax_fair_borrowed_hour_starless_inlet,
    28: inverted_ward,
    29: last_platform,
    30: velvet_menagerie_house_that_roams,
    31: velvet_menagerie_house_that_roams,
    32: fourfold_mile,
}


def build(n):
    global rng, materials, slots, sculpts
    rng = random.Random(150000 + n)
    noise.seed_set(n)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials, slots, sculpts = [], {}, {}
    over.clear()
    reset()
    BUILDERS[n](n)
    finish(f"Trailhead_{n:02}")
    # A separate layer reveals local stewardship and rising prosperity.
    w, y = (2.6, -2.97) if n == 13 else (3.54, -5.94)
    col = [red, jade, blue, wine, rose, cyan, oak][n % 7]
    for s in sides:
        column(s * w, y, 5.08, wood, 0.109)
        beacon(s * w, y, 5.71, 0.195)
        rod((s * w, y, 4.64), (s * (w + 0.93), y, 4.64), 0.056, brass)
        panel(
            [
                (s * (w + 0.09), y, 4.64),
                (s * (w + 0.85), y, 4.64),
                (s * (w + 0.85), y, 2.9),
                (s * (w + 0.47), y - 0.08, 2.58),
                (s * (w + 0.09), y, 2.9),
            ],
            col,
            0.05,
            0.3,
        )
        arc(s * (w + 0.47), y - 0.1, 3.78, 0.228, 0.038, gold, n=12)
    festoon(-w, y, 5.27, (w, y, 5.27), 0.96, col)
    finish("Festival")
    for obj in bpy.context.scene.objects:
        for v in obj.data.vertices:
            x, y, z = v.co
            limit = 4 if n == 13 else 8
            assert max(abs(x), abs(y)) <= limit, (obj.name, x, y, z)
            assert z >= 3.12 or abs(x) >= 1.6, (obj.name, x, y, z)
        # A thin cable or beam can cross the lane even when both endpoints
        # are outside it. Check every edge against both vertical boundaries.
        for edge in obj.data.edges:
            a, b = (obj.data.vertices[i].co for i in edge.vertices)
            if min(a.z, b.z) >= 3.12:
                continue
            for x in (-1.6, 1.6):
                if min(a.x, b.x) < x < max(a.x, b.x):
                    h = a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x)
                    assert h >= 3.12, (obj.name, x, h)
    bpy.ops.export_scene.gltf(
        filepath=str(DEST / f"{n:02}.glb"),
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_animations=False,
        export_texcoords=True,
        export_image_format="AUTO",
        export_format="GLB",
        export_yup=True,
    )


if __name__ == "__main__":
    numbers = list(map(int, sys.argv[sys.argv.index("--") + 1 :])) if "--" in sys.argv else list(map(int, sys.argv[1:])) if __package__ is None and sys.argv[1:] and all(a.isdigit() for a in sys.argv[1:]) else list(range(1, 33))
    for number in numbers:
        build(number)
