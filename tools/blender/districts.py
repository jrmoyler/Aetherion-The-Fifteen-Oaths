"""Aetherion | All Roads. Build the 32 trailheads from the World Kit.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/districts.py
Optional arguments after -- select individual plate numbers, e.g. -- 9 10.
Metres, Z up in Blender. Visitors arrive from -Y (local +Z in glTF).
The central lane uses the real terrain. For each entrance the sculptures
and small buildings sit on deep piles, with the skyline above head height.
"""

from contextlib import contextmanager, nullcontext

import bpy
import math
import random
import sys
from math import sin, cos, pi, tau
from pathlib import Path
from mathutils import Vector as V

DEST = Path(__file__).resolve().parents[2] / "game/public/districts"
DEST.mkdir(exist_ok=True, parents=True)

# Each finish is batched once per object. Colours are sRGB, converted by Blender.
stone, lime, dark, wood, oak, ivory = "907961", "dac6a4", "30323e", "643928", "aa683d", "ffebca"
red, blue, moss, wine, rose, cyan, ice, jade = (
    "bd3926",
    "25577d",
    "52754c",
    "7c1830",
    "ef8a87",
    "3ba7a6",
    "a4dbde",
    "116561",
)
gold, brass, steel, iron, copper = "#eab45f", "#b7793d", "#7f949f", "#3b3741", "#cb7147"
lamp, fire, plasma, glacial = "!ffd68a", "!ff6131", "!72e6ff", "!c6fff6"
U = V((0, 0, 1))
Y = V((0, 1, 0))
X = V((1, 0, 0))
sides = (-1, 1)


def reset():
    global verts, polys, colors, finishes, smooth
    verts, polys, colors, finishes, smooth = [], [], [], [], []


def shape(v, f, col, soft=False):
    start = len(verts)
    verts.extend(v)
    finish = {"#": 1, "!": 2}.get(col[0], 0)
    value = bytes.fromhex(col[-6:])
    # Colour variation between individual planks and masonry blocks.
    gain = rng.uniform(0.89, 1.04) if not finish else 1
    colors.extend([(*[min(255, round(i * gain)) for i in value], 255)] * len(v))
    polys.extend([tuple(start + i for i in face) for face in f])
    finishes.extend([finish] * len(f))
    smooth.extend([soft] * len(f))


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    mesh.update()
    assert not mesh.validate(), name
    attr = mesh.color_attributes.new("Pigment", "BYTE_COLOR", "POINT")
    attr.data.foreach_set("color_srgb", [v / 255 for c in colors for v in c])
    for material in materials:
        mesh.materials.append(material)
    mesh.polygons.foreach_set("material_index", finishes)
    mesh.polygons.foreach_set("use_smooth", smooth)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    reset()


@contextmanager
def mechanism(name):
    """Export one rigid component in site coordinates so the game can drive its pivot."""
    global verts, polys, colors, finishes, smooth
    fixed = verts, polys, colors, finishes, smooth
    reset()
    yield
    finish(name)
    verts, polys, colors, finishes, smooth = fixed


def close_loft(rows, col, caps=True, soft=False):
    n = len(rows[0])
    end = n * (len(rows) - 1)
    f = [(j + i, j + (i + 1) % n, j + n + (i + 1) % n, j + n + i) for j in range(0, end, n) for i in range(n)]
    if caps:
        f.extend([tuple(reversed(range(n))), tuple(range(end, end + n))])
    shape([v for row in rows for v in row], f, col, soft)


def tube(points, r, col, n=6, soft=False, closed=False):
    pts = list(map(V, points))
    radii = [r] * len(pts) if isinstance(r, (int, float)) else r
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
        rows.append([p + radii[i] * (cos(tau * k / n) * u + sin(tau * k / n) * v) for k in range(n)])
    close_loft(rows + [rows[0]] if closed else rows, col, not closed, soft)


def rod(p, q, r, col, n=7):
    tube([p, q], r, col, n)


def post(x, y, a, b, r, col, n=10):
    rod((x, y, a), (x, y, b), r, col, n)


def box(x, y, z, w, d, h, col, angle=0):
    a = V((cos(angle), sin(angle), 0)) * w / 2
    b = U.cross(a).normalized() * d / 2
    p = V((x, y, z))
    close_loft(
        [[p + i * a + j * b + k * h / 2 * U for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]] for k in sides],
        col,
    )


def oval(x, y, z, w, d, h, col, n=10, bands=6):
    rows = []
    for j in range(bands + 1):
        b = pi * (j / bands - 0.5) * 0.98
        rows.append(
            [
                (x + w * cos(b) * cos(tau * i / n), y + d * cos(b) * sin(tau * i / n), z + h * sin(b))
                for i in range(n)
            ]
        )
    close_loft(rows, col, True, True)


def arc(x, y, z, r, s, col, a=0, b=tau, v=U, n=24, axis=X):
    closed = abs(b - a - tau) < 0.0001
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
    )


def panel(points, col):
    shape(points, [tuple(range(len(points)))], col)


def column(x, y, h, col=wood, r=0.18, start=-3):
    post(x, y, start, h, r, col)
    for z in (1.2, h - 0.24):
        post(x, y, z - 0.13, z + 0.13, r * 1.45, brass)
        post(x, y, z + 0.13, z + 0.18, r * 1.62, gold)
    post(x, y, h, h + 0.2, r * 1.64, col)
    oval(x, y, h + 0.26, r, r, r * 1.6, gold)


def beacon(x, y, z, r=0.2, color=lamp):
    oval(x, y, z, r, r, r * 1.58, color)
    for k in sides:
        post(x, y, z + k * r * 1.4, z + k * r * 1.4 + 0.09, r * 0.86, brass)
        for j in sides:
            post(x + j * r * 0.8, y + k * r * 0.6, z - r * 1.3, z + r * 1.3, 0.024, iron, 4)
    post(x, y, z + r * 1.6, z + r * 2.5, 0.032, gold)


def clock(x, y, z, r):
    rod((x, y, z), (x, y + 0.23, z), r, ivory, 28)
    arc(x, y, z, r, 0.11, gold)
    arc(x, y - 0.025, z, r * 0.68, 0.026, brass)
    for i in range(12):
        d = V((sin(tau * i / 12), 0, cos(tau * i / 12)))
        p = V((x, y - 0.02, z))
        rod(p + d * r * 0.72, p + d * r * 0.9, 0.026, iron, 4)
    rod((x, y - 0.06, z), (x + 0.32 * r, y - 0.06, z + 0.72 * r), 0.045, dark)
    rod((x, y - 0.06, z), (x - 0.45 * r, y - 0.06, z + 0.23 * r), 0.055, dark)
    oval(x, y - 0.09, z, 0.12, 0.08, 0.12, copper)


def festoon(x, y, z, end, sag, col):
    a, b = V((x, y, z)), V(end)
    pts = [a.lerp(b, i / 12) - U * sag * sin(pi * i / 12) for i in range(13)]
    tube(pts, 0.025, brass, 4)
    for i in range(1, 12):
        p = pts[i]
        if i % 2:
            panel([p - X * 0.24, p - U * 0.58 + Y * 0.12, p + X * 0.24], col)
        else:
            oval(*p, 0.095, 0.095, 0.14, lamp, 6, 3)


def dome(x, y, z, r, h, col, frame=brass):
    oval(x, y, z, r, r, h, col, 16, 10)
    for i in range(7):
        a = pi * i / 7
        arc(x, y, z, r, 0.058, frame, 0, pi, U * h / r, 12, V((cos(a), sin(a), 0)))
    for ratio in (0, 0.55, 0.86):
        arc(x, y, z + h * ratio, r * math.sqrt(1 - ratio**2), 0.08, gold, v=Y)
    post(x, y, z + h, z + h + 0.52, 0.06, brass)
    oval(x, y, z + h + 0.42, 0.14, 0.14, 0.18, lamp)


def vessel(x, y, z, r, h, col):
    # Staved hull with raised prow.
    for j in range(4):
        q = (j + 1) / 4
        pts = [(x + i * r, y, z + h * (q * 0.68 + i * i * 0.42)) for i in (-1, -0.72, 0, 0.72, 1)]
        for k in sides:
            tube(
                [(a, b + k * (1 - ((a - x) / r) ** 2) * q * r * 0.29, c) for a, b, c in pts],
                0.09,
                gold if j == 3 else col,
            )
    oval(x, y, z + 0.34 * h, r * 0.87, r * 0.21, h * 0.31, wood)
    for i in range(5):
        box(x + (i - 2) * r * 0.26, y, z + 0.67 * h, 0.14, r * 0.45, 0.07, oak)


def archway(y, z, r, col, frame=gold):
    for s in sides:
        column(s * r, y, z, col, 0.23)
        rod((s * r, y, z - 0.75), (s * r * 0.65, y, z + r * 0.59), 0.09, frame)
    arc(0, y, z, r, 0.23, col, 0, pi)
    arc(0, y - 0.14, z, r + 0.17, 0.07, frame, 0, pi)
    for j in range(1, 12):
        t = pi * j / 12
        a = V((cos(t), 0, sin(t)))
        p = V((0, y, z))
        rod(p + (r - 0.27) * a, p + (r + 0.3) * a, 0.08, frame, 5)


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
    post(x, y, 10.42, 14, [1.94, 0.04], jade, 8)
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
        post(4, y, 2, h, [1.33, 0.8], red)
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
                gold if i else red,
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
        post(x, y, z, z + 0.04, 2.44, cyan, 24)
        arc(x, y, z, 2.48, 0.136, ivory, v=Y)
        if n == 4:
            dome(x, y, z + 1.4, 1.86, 1.6, jade)
            for s in sides:
                post(x + s * 2, y, z, z + 1.52, 0.09, brass)
            for j in range(5):
                t = 0.65 * j
                oval(x + 2.08 * cos(t), y - 2.08 * sin(t), z + 0.4, 0.2, 0.2, 0.46, moss)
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
                    5,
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
        box(x, 0, 1.38, 1.03, 12, 0.032, wine)
        for i in range(-2, 3):
            y = i * 2.3
            post(x, y, -3, 1.28, 0.16, wood)
            post(x - s * 0.52, y, 1.4, 1.46, 0.3, ivory)
            post(x - s * 0.52, y, 1.46, 1.48, 0.23, red)
            beacon(x, y + 0.6, 1.72, 0.13)
            box(x - s * 1.36, y, 0.83, 0.72, 0.8, 0.14, wood)
            for k in sides:
                for j in sides:
                    post(x - s * 1.36 + 0.28 * k, y + 0.32 * j, -3, 0.89, 0.05, brass)
            box(x - s * 1.69, y, 1.36, 0.08, 0.76, 1, wine)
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
            for j in range(3):
                arc(x, y, 3.74, 1, 0.05, gold, v=U * cos(j * 0.93) + Y * sin(j * 0.93))
            rod((x - 0.93, y, 3.26), (x + 1.56, y, 4.54), [0.12, 0.32], brass)
            beacon(x, y, 3.74, 0.15, glacial)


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
            x = s * rng.uniform(3, 6)
            y = rng.uniform(-6, -2)
            h = rng.uniform(1, 2.7)
            tube([(x, y, -2), (x, y, h - 0.4), (x + 0.31, y, h)], [0.058, 0.03, 0.02], moss)
            oval(x + 0.31, y, h, 0.064, 0.064, 0.21, gold, 5, 3)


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
        post(0, 0, 4.7, 10.6, [0.04, 2.2], dark, 8)
        post(0, 0, 10.6, 15.4, [2.2, 0.04], iron, 8)
        for i in range(8):
            a = tau * i / 8
            tube([(0, 0, 4.75), (2.23 * cos(a), 2.23 * sin(a), 10.6), (0, 0, 15.42)], 0.034, plasma)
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
    oval(-4, 2, 3.56, 2.26, 3.85, 1.45, stone)
    post(-4, 2, -3, 3.5, [2.34, 1.88], dark, 9)
    for i in range(5):
        y = i * 1.6 - 1.2
        l = [3.44, 9.6, 8.64, 7.64, 6.35][i]
        a = V((-3, y, 4.23))
        for j in range(3):
            b = a + V((l / 3, 0.15 * (i - 2), [1.14, 1.12, 0.34][j]))
            r = 0.77 - j * 0.12
            rod(a, b, [r, r - 0.1], stone)
            oval(*a, r, r, r, stone, 7, 4)
            rod(a.lerp(b, 0.62), a.lerp(b, 0.79), r + 0.03, brass)
            a = b
    for i in range(3):
        x, y = 4.35, -4 + i * 3
        column(x, y, 4.2, wood)
        rod((x, y, 4), (x + 1.64, y, 4.55), 0.16, oak)
        post(x + 1.56, y, 2.1, 4.5, 0.041, iron)
        post(x + 1.56, y, 1.35, 2.14, [0.42, 0.64], wood)


def cinder_orchard_lantern_mycelium(n):
    """The Cinder Orchard / The Lantern Mycelium"""
    for s in sides:
        for i in range(4):
            x, y = s * (4.4 + i % 2 * 0.75), i * 3 - 4.5
            h = rng.uniform(4.5, 8)
            col = fire if n == 12 else [plasma, lamp, glacial, plasma][i]
            tube(
                [(x, y, -3), (x + s * 0.55, y, 2), (x, y, h)],
                [0.79, 0.44, 0.21],
                wood if n == 12 else lime,
                9,
            )
            for j in range(6):
                a = tau * j / 6
                d = V((cos(a), sin(a), 0))
                p = V((x, y, h))
                if n == 12:
                    q = p + d * 1.92 + U * rng.uniform(0.4, 1.86)
                    tube([p - U * 1.48, p + d, q], [0.28, 0.17, 0.05], wood)
                    oval(*q, 0.47, 0.5, 0.82, rng.choice([wine, red, oak]), 7, 4)
                    oval(*(q - U * 0.51), 0.22, 0.21, 0.3, col, 7, 4)
                    for k in sides:
                        t = q + V((0.29 * k, -0.28, 0.15 * k))
                        oval(*t, 0.23, 0.16, 0.46, red if k == 1 else gold, 6, 3)
                else:
                    tube([p - U * 0.94, p + d * 1.22, p + d * 2.15], [0.11, 0.09, 0.024], col)
                    tube(
                        [(x, y, 1), (x + cos(a), y + sin(a), 0.5), (x + 2 * cos(a), y + 2 * sin(a), -0.52)],
                        [0.094, 0.061, 0.02],
                        col,
                    )
            if n == 23:
                post(x, y, h, h + 0.12, 2.2, col, 16)
                oval(x, y, h + 0.11, 2.28, 2.28, 0.68, jade if i % 2 == 0 else copper, 16)
                for j in range(8):
                    a = tau * j / 8
                    oval(x + 1.78 * cos(a), y + 1.78 * sin(a), h + 0.53, 0.12, 0.12, 0.09, col, 6, 3)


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
        start = len(verts)
        x = 2.82 * s if n == 13 else 5.46 * s
        scale = 0.75 if n == 13 else 1.25
        post(x, 0, -3, 6.5 * scale, 0.097, oak)
        for j in range(10):
            y = scale * 2.1 * (1 - j / 10)
            z = scale * (1.25 + 0.46 * j)
            p = V((x, 0, z))
            v = V((s * 0.37 * scale * sin(pi * j / 10), -y, 0))
            q = p + U * 0.46 * scale
            w = V((s * 0.37 * scale * sin(pi * (j + 1) / 10), -y + 0.21 * scale, 0))
            panel(
                [p, p + v, q] if j == 9 else [p, p + v, q + w, q],
                (blue if s > 0 else red) if j % 4 != 1 else ivory,
            )
            rod(p, p + v, 0.038, oak)
            rod(p + v, q + w, 0.034, brass)
        for k in sides:
            tube(
                [(x + k * 0.46 * scale, i * scale, scale * (0.37 + 0.12 * i * i)) for i in range(-3, 4)],
                0.078,
                steel,
            )
            rod((x, 0, 6.3 * scale), (x + k * 0.46 * scale, 2.6 * scale, scale * 1.4), 0.029, wood)
            post(x + k * 0.46 * scale, 0, -3, 0.54 * scale, 0.082, oak)
        oval(x, 0, 0.87 * scale, 0.51 * scale, 2.93 * scale, 0.42 * scale, wood)
        panel([(x, 0, 6.5 * scale), (x, scale * 1.64, 6.15 * scale), (x, 0, 5.88 * scale)], red)
        # Hoist and skew the cloth to catch the wind across the trail.
        for idx in range(start, len(verts)):
            a, b, c = verts[idx]
            offset = (-0.27 if s > 0 else 0.37) if n == 13 else 0.54 * s
            verts[idx] = (a - b * s * (0.26 if n == 13 else 0.49), b, c + offset)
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
        arc(s * 1.74, -5, 7.35, 1.44, 0.12, ivory, 2.22, 6.57, axis=X * s)
        oval(s * 0.68, -5.5, 9, 0.2, 0.18, 0.24, plasma)
    rod((0, -5, 10.56), (0, 6, 10.56), 0.42, lime)
    oval(0, -5, 9, 1.13, 0.95, 1.38, lime)
    tube([(0, -5.74, 8.96), (0, -6, 7), (0, -6.7, 6), (0.6, -7, 6.51)], [0.48, 0.3, 0.24, 0.14], ivory, 10)


def cloud_mercy(n):
    """Cloud Mercy"""
    # Moored clinic. Silken envelope, brass ribs, winged solar insignia.
    oval(0, 1, 9.42, 6.57, 2.35, 2.36, ivory, 28, 16)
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
        tube(pts, [0.15 * math.exp(0.183 * tau * 2.13 * i / 80) for i in range(81)], ice, 12, True)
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
    # Long-necked fossil spans the trail. Lookout behind the shoulder.
    oval(-4.1, 1, 4.2, 2.02, 3.54, 1.64, moss, 16, 10)
    for s in sides:
        for k in sides:
            x, y = -4.1 + s * 0.94, 1 + k * 1.9
            tube(
                [(x, y, -3), (x, y, 0.6), (x, y - 0.37, 2.3), (x, y, 4.2)],
                [0.62, 0.59, 0.48, 0.72],
                moss,
                10,
                True,
            )
            for j in (-1, 0, 1):
                oval(x + j * 0.28, y - 0.54, 0.32, 0.13, 0.21, 0.21, lime)
    spine = [
        (-4, 0, 4),
        (-3.72, -1.5, 6.8),
        (-2.14, -2.6, 9),
        (0.11, -3.27, 9.65),
        (2.5, -3.7, 8.35),
        (4.1, -3.9, 5.85),
    ]
    tube(spine, [1.5, 1.1, 0.82, 0.56, 0.5, 0.34], moss, 14, True)
    tube([(x, y - 0.59, z - 0.13) for x, y, z in spine], [0.7, 0.64, 0.44, 0.3, 0.24, 0.22], lime, 10, True)
    oval(4.4, -4, 5.74, 0.88, 0.59, 0.61, moss)
    oval(4.73, -4.37, 5.93, 0.13, 0.13, 0.13, gold)
    for s in sides:
        column(4.2, 2.3 * s, 4.75, wood)
    box(4.2, 0, 4.8, 3.25, 5, 0.42, oak)
    for j in range(9):
        post(2.6, j * 0.58 - 2.32, 4.85, 6, 0.08, wood)
    box(2.6, 0, 6, 0.19, 5, 0.13, wood)
    tube(
        [(-4.1, 3, 4.4), (-4.68, 5.26, 4), (-6.42, 6.4, 3.3), (-7.41, 6.73, 4.1)],
        [1.16, 0.79, 0.38, 0.04],
        moss,
        11,
        True,
    )
    for a, b in zip(spine, spine[1:]):
        for j in range(4):
            p = V(a).lerp(V(b), j / 4)
            p.z += 0.49 if p.z > 8 else 0.54
            rod(p, p + V((0, 0.56, 1.01)), [0.19, 0.01], stone)
    for k in sides:
        for j in range(6):
            a = tau * j / 6
            p = V((k * 3.81, -4.82, 0.95))
            d = V((cos(a), sin(a), 0))
            tube([p - U * 2, p + U * 0.37, p + d * 1.53 + U * 0.95], [0.17, 0.17, 0.041], moss)
            for i in range(4):
                q = p + d * 0.36 * i + U * (0.39 + i * 0.14)
                e = U.cross(d) * 0.46
                panel([q, q + e + d * 0.36, q + d * 0.43, q - e + d * 0.36], jade if i % 2 else moss)


def sunken_sun(n):
    """The Sunken Sun"""
    for s in sides:
        x = s * 4.37
        for j in range(4):
            post(x, 0.5, j * 0.81 - 3, j * 0.81 + 1, 2.6 - j * 0.42, lime, 12)
            arc(x, 0.5, j * 0.81 + 1, 2.55 - j * 0.42, 0.11, brass, v=Y, n=12)
        post(x, 0.5, 3.43, 5.35, 0.16, brass)
        rod((x, 0.5, 6.2), (x, 0.57, 6.2), 1.19, steel, 24)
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
                rod((x - 0.42, y, 2), (x + 0.42, y, 2), 0.51, red)
                for k in sides:
                    arc(x + k * 0.42, y, 2, 0.62, 0.094, brass, axis=Y, n=12)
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
            col = (red, ivory, rose)[i % 3] if n == 20 else blue
            for s in sides:
                a = p + V((s * 2 * r, 0.32 * r, 0.44 * r))
                b = p - Y * r
                c = p + V((s * 0.68 * r, 0.68 * r, -0.37 * r))
                d = p + Y * r * 1.18
                for f, color in [([b, a, p], col), ([p, a, c], gold if n == 20 else cyan), ([c, d, p], col)]:
                    panel(f, color)
                tube([a, b, p, d], 0.029, brass)
                tube(
                    [
                        d,
                        d + V((s * 0.31, 1, -0.36)),
                        d + V((s * 0.66, 0.61, -1.33)),
                        d + V((s * 1.21, 1, -1.94)),
                    ],
                    [0.11, 0.073, 0.041, 0.017],
                    col,
                )
            if n == 20:
                rod(p, (sides[i % 2] * 3.55, 3.4 * (i % 3) - 3.4, 2.2), 0.017, wood, 4)
            else:
                oval(*p, 0.39 * r, r, 0.22 * r, blue, 14, 8)
                for s in sides:
                    oval(*(p + V((s * 0.25 * r, -r * 0.73, 0.06 * r))), 0.12, 0.14, 0.13, plasma)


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
                panel([p, q, q + U * 0.69, p + U * 0.69], red if k == 1 else wine)
        dome(x, 0, 5.48, 2.39, 3.6, wine, iron)
        for i in range(3):
            y = -3.4 - i * 1.28
            post(x, y, -3, 1.17, 0.08, moss)
            for j in range(7):
                a = tau * j / 7
                p = V((x, y, 1.17))
                d = V((cos(a), sin(a), 0))
                v = U.cross(d) * 0.18
                panel([p, p + d * 0.28 + v, p + d * 0.56 + U * 0.34, p + d * 0.28 - v], rose)
            oval(x, y, 1.37, 0.12, 0.12, 0.11, lamp)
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
        box(s * 4.56, 0, 5.32, 0.19, 7.9, 7.93, lamp)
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
        panel([(x, y, z) for y, z in fox], dark)
        oval(x - s * 0.048, -1.72, 5.45, 0.11, 0.12, 0.11, fire)
    with mechanism("PaperSun"):
        oval(0, 0, 8.27, 3.15, 3.15, 3.42, lamp, 28, 14)
        for i in range(24):
            a = tau * i / 24
            arc(0, 0, 8.27, 3.16, 0.05, copper, -1.34, 1.34, v=U * 1.085, n=14, axis=V((cos(a), sin(a), 0)))
        for s in sides:
            post(0, 0, 8.27 + 3.3 * s, 8.54 + 3.3 * s, 1.15, brass)
        for i in range(13):
            a = tau * i / 13
            post(0.76 * cos(a), 0.76 * sin(a), 5, 4.23 + 0.14 * sin(a), 0.05, red)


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
        box(4.91 + s, 0, 0.74, 0.19, 14, 0.27, steel)
    box(4.91, 0, 2.99, 3.21, 12.74, 3.12, blue)
    oval(4.91, 0, 4.44, 1.82, 6.83, 0.77, dark, 18, 8)
    for z in (1.63, 2.57, 4.09, 4.43):
        box(4.91, 0, z, 3.34, 12.84, 0.09, gold)
    for i in range(8):
        y = -5.42 + i * 1.55
        box(4.91, y, 3.36, 3.32, 1.26, 1.22, wood)
        box(4.91, y, 3.36, 3.41, 1.08, 1.03, lamp)
        box(4.91, y, 3.36, 3.44, 0.06, 1.03, iron)
        if i % 3 != 2:
            rod((3.57, y, 1.26), (6.25, y, 1.26), 0.59, iron, 12)
            arc(3.52, y, 1.26, 0.49, 0.06, brass, axis=Y, n=12)
        box(4.91, y, -1.27, 3.45, 0.31, 3.7, wood)
    for s in sides:
        beacon(4.91 + s, -6.54, 2.18, 0.28)


def velvet_menagerie_house_that_roams(n):
    """The Velvet Menagerie / The House That Roams"""
    # Silhouette seen broadside from the road. The velvet puppet is suspended;
    # the travelling house on the shaggy, six-legged ox rests on the far verge.
    stag = n == 30
    x, z = (-0.5, 6.75) if stag else (-0.8, 4.16)
    y = 2 if stag else 4.44
    coat = wine if stag else wood
    oval(x, y, z, 3.1, 1.04 if stag else 1.66, 1.23 if stag else 1.81, coat, 16, 9)
    tube(
        [
            (x + 1.62, y, z),
            (x + 2.97, y, z + 1.22),
            (x + 3.55, y, z + 2.96) if stag else (x + 4.32, y, z + 0.64),
        ],
        [1.14, 0.81, 0.47] if stag else [1.51, 1.55, 1.07],
        coat,
        12,
        True,
    )
    head = V((x + 3.77, y, z + 3.13) if stag else (x + 4.52, y, z + 0.61))
    oval(*head, 1.03, 0.64, 0.77, coat, 14, 8)
    oval(*(head + V((0.81, 0, -0.26))), 0.66, 0.49, 0.42, oak)
    for s in sides:
        eye = head + V((0.38, s * 0.58, 0.11))
        oval(*eye, 0.14, 0.14, 0.11, lamp)
        rod(head, head + V((-0.83, 0.86 * s, 0.62)), [0.32, 0.04], coat)
        p = head + V((0, s * 0.48, 0.54))
        if stag:
            for j in range(4):
                q = p + V((-0.58, 0.49 * s, 0.84))
                rod(p, q, [0.19 - j * 0.035, 0.16 - j * 0.035], gold)
                tube([p, p + V((0.63, 0, 0.41)), p + V((0.68, 0, 1.37))], [0.145, 0.094, 0.02], lamp)
                p = q
        else:
            tube(
                [
                    p,
                    p + V((0.44, 1.14 * s, 0.19)),
                    p + V((1.18, 1.71 * s, 1.38)),
                    p + V((0.79, 1.9 * s, 2.46)),
                ],
                [0.39, 0.29, 0.16, 0.03],
                ivory,
                11,
                True,
            )
        for i in ([-1, 1] if stag else [-1, 0, 1]):
            a = V((x + 1.94 * i, y + s * (0.59 if stag else 0.86), z))
            b = a + V((0.46 * i, 0, -1.43))
            c = b + V((-0.77 if stag else 0.23, 0, -1.18 if stag else -4.81))
            tube([a, b, c], [0.56, 0.26, 0.14] if stag else [0.84, 0.58, 0.49], coat, 9)
            oval(*b, 0.32, 0.32, 0.32, gold if stag else oak)
            if stag:
                rod(c, c + X * 0.41, [0.19, 0.28], gold)
                rod(c, (c.x, c.y, 14.68), 0.026, brass)
            else:
                post(c.x, c.y, -3, 0.48, 0.55, iron, 9)
    if stag:
        for s in sides:
            column(s * 6.4, y, 14.67, red, 0.36)
            for i in range(6):
                d = s * (4.5 + i * 0.52)
                post(d, y + 1, -3, 14.68, 0.37, wine if i % 2 else red)
                beacon(d, y + 0.49, 3.64 + i, 0.18)
        box(0, y, 14.72, 14.85, 3, 0.48, gold)
        rod(head, (head.x, y, 14.7), 0.034, gold)
        for i in range(3):
            arc(x - 1.5 + i, y, z, 1.26, 0.049, gold, axis=Y)
    else:
        for j in range(32):
            a = tau * j / 32
            p = V((x + 2.88 * cos(a), y + 1.62 * sin(a), z + 0.13))
            rod(
                p,
                p + V((cos(a) * 0.46, 0.23 * sin(a), -rng.uniform(1.32, 2.54))),
                [0.41, 0.02],
                rng.choice([wood, oak, stone]),
            )
        box(x, y, 6.06, 5.47, 3.74, 0.39, oak)
        box(x, y, 7.38, 4.71, 3.26, 2.44, wood)
        for j in range(5):
            box(x + (j - 2) * 0.83, y, 7.52, 0.64, 3.36, 1.28, lamp)
            box(x + (j - 2) * 0.83, y, 7.52, 0.07, 3.42, 1.28, oak)
        for s in sides:
            panel(
                [(x + 2.34 * s, y - 1.72, 8.44), (x + 2.34 * s, y + 1.72, 8.44), (x + 2.34 * s, y, 9.68)],
                oak,
            )
            for j in range(3):
                box(x + s * 2.39, y + (j - 1) * 0.86, 7.64, 0.14, 0.62, 1.35, lamp)
            panel(
                [
                    (x - 2.83, y + 2.11 * s, 8.46),
                    (x + 2.83, y + 2.11 * s, 8.46),
                    (x + 2.26, y, 9.74),
                    (x - 2.26, y, 9.74),
                ],
                wine,
            )
            rod((x - 2.83, y + s * 2.11, 8.46), (x + 2.83, y + s * 2.11, 8.46), 0.11, gold)
        post(-2.27, y, 9.07, 10.7, 0.25, stone)
        post(-2.27, y, 10.7, 10.94, 0.39, brass)
        # Graze parallel to the road so six grounded feet stay outside the lane.
        verts[:] = [(b - y + 4.72, -a, h) for a, b, h in verts]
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
        for s in sides:
            p = V((s * 4.68, y, -3))
            tube(
                [p, p + U * 6, p + V((-s * 1.24, 0, 9)), p + V((-s * 3.22, 0, 11.35))],
                [0.64, 0.46, 0.32, 0.13],
                wood,
                9,
            )
            for i in range(7):
                a = i * tau / 7
                q = p + V((s * (cos(a) * 2 - 1.32), sin(a) * 1.16, 9.77 + rng.uniform(-1.36, 1.87)))
                rod(p + U * 6, q, [0.22, 0.06], wood)
                oval(*q, 1.11, 0.84, 0.83, col, 8, 4)
                for k in range(4):
                    t = q + V((rng.uniform(-0.77, 0.77), -0.72, rng.uniform(-0.56, 0.67)))
                    oval(*t, 0.24, 0.16, 0.26, ivory if j == 3 else col, 5, 3)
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
    global rng, materials
    rng = random.Random(150000 + n)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = []
    for name, metal, rough in [
        ("Stone and paint", 0, 0.77),
        ("Worked metal", 0.62, 0.34),
        ("Candlelight", 0, 0.43),
    ]:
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
        materials.append(mat)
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
        export_animations=False,
        export_texcoords=False,
        export_format="GLB",
        export_yup=True,
    )


if __name__ == "__main__":
    numbers = list(map(int, sys.argv[sys.argv.index("--") + 1 :])) if "--" in sys.argv else list(range(1, 33))
    for number in numbers:
        build(number)
