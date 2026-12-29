"""All Roads | what stands in the court at the end of each street, after its plate in the district atlas.

    DISTRICT_CACHE=/some/dir python3 tools/blender/courts.py [plate ...]      (Blender 5.3.1 as a module)
    python3 tools/webp-glb.py --max 512 game/public/districts/courts/NN.glb && node tools/pack-glb.mjs game/public/districts/courts/NN.glb

One file a court, fetched on the way there. Each object is one piece: a name here is a name in wardMonuments.js. Pieces the
game moves (or shows in only one of the plate's two States) stand about their own origin; the rest are in court metres.
Z is up and the street arrives from -Y, so a court's local +Z in the game is -Y here. Sculpts are CC0 (districts.sources.json).
"""
import math
import random
import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bpy
from mathutils import noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
import districts as d  # noqa: E402
from districts import (  # noqa: E402
    U, V, X, Y, arc, archway, beacon, blue, box, brass, clock, close_loft, column, copper, dark, dome, fern, festoon, fire, glacial, gold, grow, iron,
    ivory, jade, lamp, lime, moss, oak, of, oval, panel, plasma, post, red, rock, rod, roots, sculpt, sculpture, shape, sides, steel, stone, tube,
    turned, wine, wood,
)

OUT = d.DEST / "courts"
rng = random.Random(1)
d.LOOKS.update(ghost=(0, 0.2), clear=(0, 0.1), mirror=(0.35, 0.18))
white, sand, char = "ece6d8", "c9ab7c", "2b2422"


def fit(name, long, at=(0, 0, 0), yaw=0, axis=1, **more):
    """A sculpt brought to `long` metres along its own axis (0: across, 1: nose to tail, 2: height), facing -Y at yaw 0."""
    size = sculpture(name, more.get("most", 9000))[4]
    return sculpt(name, at, long / size[axis], yaw, **more)


def end(name):
    d.finish(name)


def pitched(x0, x1, y, half, z, rise, col):
    """A tiled roof with its ridge along X."""
    with of("tile"):
        for s in sides:
            n = 6
            rows = [[V((x, y + s * half * (1 - j / n), z + rise * j / n + 0.05 * (k % 2))) for x in (x0 + (x1 - x0) * i / 12 for i in range(13))] for j in range(n + 1) for k in (0,)]
            pts = [p for r in rows for p in r]
            shape(pts, [(j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i) for j in range(n) for i in range(12)], col)
        for x in (x0 + 0.1, x1 - 0.1):
            shape([V((x, y - half * 0.9, z)), V((x, y + half * 0.9, z)), V((x, y, z + rise * 0.94))], [(0, 1, 2)], col)
    rod((x0, y, z + rise), (x1, y, z + rise), 0.12, col, stuff="tile")


def courses(x, y, z, w, dp, h, col, step=0.5, skip=None):
    """Laid stone: blocks in courses with broken joints."""
    n = max(1, round(h / step))
    for j in range(n):
        for face, (long, off, turn) in enumerate([(w, -dp / 2, 0), (w, dp / 2, 0), (dp, -w / 2, 1), (dp, w / 2, 1)]):
            k = max(2, round(long / 1.05))
            for i in range(k):
                u = (i + 0.5) / k * long - long / 2 + (0.12 if j % 2 else -0.12) * (0 < i < k - 1)
                p = (x + off, y + u) if turn else (x + u, y + off)
                q = z + (j + 0.5) * h / n
                if skip and skip(p[0], p[1], q):
                    continue
                box(p[0], p[1], q, 0.36 if turn else long / k * 0.985, long / k * 0.985 if turn else 0.36, h / n * 0.97, col)


def hull(length, beam, depth, col, trim=brass, glassy=False):
    """A clinker boat along X: planks, ribs, thwarts."""
    planks = 6
    for j in range(planks):
        q0, q1 = j / planks, (j + 1) / planks
        for s in sides:
            rows = []
            for i in range(17):
                t = i / 8 - 1
                w = beam / 2 * (1 - abs(t) ** 2.6)
                sheer = 0.32 * depth * t * t
                a = V((t * length / 2 * (0.9 + 0.1 * q0), s * w * math.sin(q0 * pi / 2) ** 0.7, depth * q0 ** 1.5 + sheer * (0.4 + q0)))
                b = V((t * length / 2 * (0.9 + 0.1 * q1), s * w * math.sin(q1 * pi / 2) ** 0.7, depth * q1 ** 1.5 + sheer * (0.4 + q1)))
                o = V((0, s * 0.03, 0.01))
                rows.append([a + o, b + o * 2, b, a])
            with of("clear" if glassy and j < 2 else "wood"):
                close_loft(rows, "bfe9ea" if glassy and j < 2 else col, True, True)
    for s in sides:
        tube([(t * length / 2, s * beam / 2 * (1 - abs(t) ** 2.6), depth + 0.32 * depth * t * t * 1.4) for t in (i / 10 - 1 for i in range(21))], 0.045, trim, 8, True, curve=False)
    for i in range(3):
        x = (i - 1) * length * 0.24
        box(x, 0, depth * 0.72, 0.26, beam * 0.86, 0.06, oak)


def leaves_on(tips, cols, n=90, reach=0.8, size=0.26):
    for p, e in tips:
        d.spray(p, e, reach, n, size, cols)


# ----------------------------------------------------------------------------------------------------------------------
def court_01():
    """Lower Eddy: the drowned steeple with its cock, wet to three bands, and the pear orchard."""
    band = lambda z: "4d5a48" if z < 0.7 else "76785f" if z < 1.7 else lime
    for j in range(3):
        courses(0, 0, -0.2 + j * 0.85, 4.4, 4.4, 0.85, band(j * 0.85), 0.42)
    door = lambda x, y, z: y < -1.9 and abs(x) < 0.75 and z < 4.1
    courses(0, 0, 2.35, 4.3, 4.3, 5.1, lime, 0.5, door)
    for z in (2.3, 7.5):
        box(0, 0, z, 4.8, 4.8, 0.26, stone)
    clock(0, -2.36, 5.7, 1.25)
    arc(0, -2.2, 3.2, 0.95, 0.2, lime, 0, pi)
    for s in sides:
        for k in sides:
            box(s * 1.85, k * 1.85, 9.2, 0.7, 0.7, 3.4, lime)
        arc(0, s * 1.85, 9.6, 1.45, 0.26, lime, 0, pi)
        arc(s * 1.85, 0, 9.6, 1.45, 0.26, lime, 0, pi, axis=Y)
    box(0, 0, 11.2, 4.6, 4.6, 0.34, stone)
    turned(0, 0, 8.6, [(0.78, 0), (0.7, 0.14), (0.52, 0.6), (0.36, 0.95), (0.1, 1.08)], brass)
    with of("tile"):
        close_loft([[(2.5 * a * r, 2.5 * b * r, 11.3 + h) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, h in ((1, 0), (0.8, 0.8), (0.42, 2.7), (0.04, 5))], "8a5a40")
    post(0, 0, 16.2, 18.2, 0.05, gold)
    for a in (0, pi / 2):
        rod((-0.7 * cos(a), -0.7 * sin(a), 17.2), (0.7 * cos(a), 0.7 * sin(a), 17.2), 0.03, gold)
    # The nave, half under water, runs back from the tower.
    nave = lambda x, y, z: y < 0 and (abs(x - 4.7) < 0.55 or abs(x - 7.3) < 0.55) and z < 3
    courses(5.6, 0.7, -0.2, 6.6, 3.6, 4, lime, 0.5, nave)
    pitched(2, 9.1, 0.7, 2.2, 3.85, 2.3, "8a5a40")
    for i in range(120):
        a, z = rng.uniform(0, tau), rng.uniform(2.4, 7.6)
        s = rng.choice(sides)
        d.leaf(V((s * 2.35, rng.uniform(-2.2, 2.2), z)), V((s, 0, -0.4)), rng.uniform(0.16, 0.3), rng.choice([moss, "45643a", "6f8d4a"]))
    end("Belfry")
    with of("metal"):
        fit("rooster", 1.5, axis=2, stuff="metal", tint="d9ac5c", most=5000, yaw=pi / 2)
    end("Weathercock")
    for k in range(2):
        tips = []
        tube([(0, 0, -0.6), (0.1, 0, 0.5), (0.25, 0.1, 1.7)], [0.26, 0.2, 0.15], "3d342c", 12, True, stuff="bark", knots=0.2)
        for i in range(4):
            a = tau * i / 4 + k
            grow(V((0.2, 0.08, 1.5)), V((cos(a) * 0.8, sin(a) * 0.8, 0.7)).normalized(), 0.95, 0.1, 2, "3d342c", [moss], 0, 0.1, tips=tips, reach=0.3)
        if k:
            leaves_on(tips, ["6f8d4a", "87a052", "587a42"], 26, 0.45, 0.17)
            for p, e in tips[::3]:
                oval(p.x, p.y, p.z - 0.14, 0.07, 0.07, 0.11, "c9b04a", 8, 6)
        end("Pear Bare" if not k else "Pear")
    hull(4.6, 1.5, 0.62, oak, glassy=True)
    rod((-0.6, -1.4, 0.86), (0.5, 0.5, 0.62), 0.035, wood)
    end("Skiff")


def court_02():
    """The Thaw Kilns: red battered stacks with iron bands, a bank of ice drawers, the dry stair."""
    for i in range(12):
        z, w = i * 0.75, 3.5 - i * 0.16
        with of("brick"):
            close_loft([[(a * q / 2, b * q / 2, z + h) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, h in ((w, 0), (w - 0.16, 0.76))], "9a4534")
        if i % 4 == 1:
            box(0, 0, z + 0.2, w + 0.16, w + 0.16, 0.26, iron)
    box(0, 0, 9.05, 2.1, 2.1, 0.34, iron)
    for x in (-0.62, 0, 0.62):
        box(x, -1.62, 1.9, 0.42, 0.24, 1.25, fire)
        box(x, -1.7, 1.9, 0.05, 0.24, 1.3, iron)
        box(x, -1.0, 7.7, 0.24, 0.5, 0.9, fire)
    arc(0, -1.72, 2.4, 1.05, 0.12, iron, 0, pi)
    end("Kiln")
    # Ice that has crept over a wall of numbered drawers.
    n, m = 40, 22
    at = lambda i, j: V((i / n * 9 - 4.5, 0.9 - 0.75 * (1 - j / m) - 0.55 * noise.noise(V((i * 0.17, j * 0.21, 3))) - 0.5 * max(0, sin(i * 0.95)) * (1 - j / m) ** 2, j / m * 8.6 + 0.5 * noise.noise(V((i * 0.2, 9, 0))) * j / m))
    for r, c in [(r, c) for r in range(3) for c in range(4)]:
        x, z = -3.3 + c * 2.2, 1.25 + r * 2.35
        box(x, 0.15, z, 1.6, 0.6, 1.5, "34506b")
        for k in range(6):
            with of("wood"):
                box(x - 0.5 + (k % 3) * 0.5, -0.2, z - 0.35 + (k // 3) * 0.7, 0.45, 0.14, 0.62, "6f7f8a")
            oval(x - 0.5 + (k % 3) * 0.5, -0.3, z - 0.35 + (k // 3) * 0.7, 0.05, 0.05, 0.05, brass)
        arc(x, -0.25, z + 0.55, 0.92, 0.13, "bfe3ee", 0, pi)
    inside = lambda p: any(abs(p.x - (-3.3 + c * 2.2)) < 0.82 and abs(p.z - (1.25 + r * 2.35)) < 0.85 for r in range(3) for c in range(4))
    pts = [at(i, j) for j in range(m + 1) for i in range(n + 1)]
    faces = [(a, a + 1, a + n + 2, a + n + 1) for j in range(m) for a in range(j * (n + 1), j * (n + 1) + n)]
    shape(pts, [f for f in faces if not inside(sum((pts[i] for i in f), V((0, 0, 0))) / 4)], "a9d3e6", True, None, "glass")
    for i in range(34):
        x = rng.uniform(-4.3, 4.3)
        l = rng.uniform(0.3, 1.3)
        z = rng.choice([2.5, 4.9, 7.2, 8.4])
        with of("glass"):
            rod((x, -0.45, z), (x, -0.45, z - l), [0.09, 0.005], "c8ecff", 7)
    end("Ice Drawers")
    for i in range(9):
        box(0, i * 0.42, 0.18 + i * 0.3, 2.9, 0.44, 0.1, oak)
    for s in sides:
        rod((s * 1.45, -0.1, 0.1), (s * 1.45, 3.6, 2.7), 0.1, iron)
        rod((s * 1.45, -0.1, 1.2), (s * 1.45, 3.6, 3.8), 0.05, brass)
        for i in range(5):
            rod((s * 1.45, i * 0.85, 0.2 + i * 0.61), (s * 1.45, i * 0.85, 1.28 + i * 0.61), 0.035, iron)
    end("Dry Stair")


def court_03():
    """Shared Saddle: oxide-red A-frames with stacked porcelain, and a rib shelter with a sail to it."""
    for s in sides:
        for k in sides:
            rod((s * 1.5, k * 1.5, -1), (s * 0.3, k * 0.25, 13), [0.34, 0.22], "8a4630", 12, stuff="paint")
        for z in (3.2, 6.6, 10):
            q = 1.5 - 1.2 * (z + 1) / 14
            rod((-q, s * q, z), (q, s * q, z), 0.13, "8a4630", stuff="paint")
            rod((s * q, -q, z), (s * q, q, z), 0.13, "8a4630", stuff="paint")
    box(0, 0, 13.1, 1.5, 1.4, 0.5, copper)
    for i in range(7):
        turned(0, -0.95, 5.2 + i * 0.62, [(0.14, 0), (0.5, 0.06), (0.52, 0.16), (0.2, 0.34), (0.14, 0.5)], ivory, 24)
    rod((0, -0.95, 4.6), (0, -0.95, 10.4), 0.09, brass)
    end("Saddle Frame")
    tube([(0, 0, 0), (0.1, -0.2, 2.4), (0.9, -0.3, 4.6), (2.7, -0.3, 6), (4.6, -0.2, 6.2)], [0.24, 0.22, 0.19, 0.14, 0.05], ivory, 12, True)
    end("Rib")
    panel([(0, 0, 0), (3, -0.4, 0.5), (3.4, 2.8, -0.5), (0.2, 3, 0.4)], "d59f3c", 0.13, 0.3)
    end("Saddle Sail")


def court_04():
    """The Glass Weirs: four beds stepped 1.2 m, notched lips, birdcage glasshouses, waders."""
    for k in sides:
        with of("stone"):
            pts = [(k * 0.42, 0), (k * 2.7, 0), (k * 2.7, 1), (k * 0.95, 1)]
        rows = [[V((x, y, z)) for x, z in pts] for y in (-0.22, 0.22)]
        close_loft(rows if k < 0 else [list(reversed(r)) for r in rows], "b7a98d", True, False, "stone")
    end("Weir Lip")
    dome(0, 0, 3, 3.1, 3.4, "a9cfb9", copper)
    for i in range(16):
        a = tau * i / 16
        rod((3.1 * cos(a), 3.1 * sin(a), 0), (3.1 * cos(a), 3.1 * sin(a), 3.05), 0.06, copper)
    for z in (0.12, 1.5, 3):
        arc(0, 0, z, 3.1, 0.07, copper, v=Y)
    for i in range(7):
        a = i * 0.9
        fern(1.2 * cos(a), 1.2 * sin(a), 1.4 + 0.25 * (i % 3))
    tips = []
    tube([(0, 0, 0), (0.1, 0, 2), (0, 0.1, 3.6)], [0.14, 0.11, 0.08], wood, 9, True, stuff="bark")
    for i in range(9):
        a = tau * i / 9
        e = V((cos(a), sin(a), 0.5))
        tube([(0, 0.1, 3.6), V((0, 0.1, 3.9)) + e * 0.7, V((0, 0.1, 3.4)) + e * 1.7], [0.05, 0.04, 0.01], moss, 6, stuff="leaves")
        for j in range(9):
            p = V((0, 0.1, 3.95)).lerp(V((0, 0.1, 3.5)) + e * 1.6, j / 9)
            for s in sides:
                d.leaf(p, V((-e.y * s, e.x * s, -0.3)), 0.5, rng.choice([moss, "6f8d4a"]))
    end("Glasshouse")
    fit("grey-heron", 1.35, axis=2, tint="ffffff", most=3500)
    end("Heron")
    for i in range(46):
        d.reed(rng.uniform(-1.9, 1.9), rng.uniform(-0.55, 0.55), rng.uniform(1, 2.1), rng.choice([moss, "8a8a4a", "5b7a40"]))
    end("Reeds")


def court_05():
    """The Spare Chair: pierced stone screens, red glass piers, the rain basin."""
    for s in sides:
        box(s * 1.5, 0, 2.3, 0.4, 0.5, 4.6, white)
    arc(0, 0, 4.55, 1.45, 0.24, white, 0, pi)
    for i in range(-3, 4):
        for j in range(12):
            x, z = i * 0.42 + 0.21 * (j % 2), 0.4 + j * 0.44
            if abs(x) < 1.32 and (z < 4.6 or math.hypot(x, z - 4.55) < 1.25):
                arc(x, 0, z, 0.21, 0.035, white, n=12)
    box(0, 0, 0.12, 3.4, 0.6, 0.24, white)
    end("Fretwork")
    for x in (-0.4, 0.4):
        box(x, 0, 3, 0.12, 0.8, 6, iron)
    for j in range(7):
        with of("glass"):
            box(0, 0, 0.55 + j * 0.84, 0.66, 0.5, 0.74, ["!d23a30", "!a8202c"][j % 2])
        box(0, 0, 0.13 + j * 0.84, 0.9, 0.84, 0.1, iron)
    end("Red Pier")
    turned(0, 0, 0, [(0.7, 0), (0.75, 0.15), (0.35, 0.35), (0.28, 0.8), (0.6, 1), (1.6, 1.3), (1.75, 1.5), (1.65, 1.52), (1.5, 1.4), (0.05, 1.36)], white, 40)
    end("Rain Basin")


def court_06():
    """The Parallax Fair: broken steel arcs, the hung globe, five hinged mirrors, the puppet booth."""
    for r, a0, a1, tilt, w in ((9.4, 0.16, 2.5, 0.0, 0.75), (7.4, 0.3, 2.95, 0.5, 0.5), (5.6, 0.1, 2.2, -0.45, 0.4)):
        rows = []
        for i in range(61):
            a = a0 + (a1 - a0) * i / 60
            e = V((cos(a), sin(tilt) * sin(a), cos(tilt) * sin(a)))
            side = V((0, cos(tilt), -sin(tilt)))
            p = e * r
            rows.append([p + e * w * 0.5 + side * w, p + e * w * 0.5 - side * w, p - e * w * 0.5 - side * w * 0.8, p - e * w * 0.5 + side * w * 0.8])
        close_loft(rows, "4a4448", True, False, "iron")
        for i in range(0, 60, 4):
            p, q = rows[i], rows[i + 2]
            rod(p[1] + (p[2] - p[1]) * 0.1, q[1] + (q[2] - q[1]) * 0.9, 0.045, copper)
        for i in range(2, 60, 3):
            oval(*rows[i][1].lerp(rows[i][2], 0.5), 0.06, 0.06, 0.06, brass, 6, 4)
    end("Broken Arcs")
    oval(0, 0, -1.2, 1.15, 1.15, 1.2, "!ffe9bd", 30, 18)
    for i in range(8):
        a = pi * i / 8
        arc(0, 0, -1.2, 1.17, 0.025, copper, 0, tau, U * 1.03, axis=V((cos(a), sin(a), 0)))
    arc(0, 0, -1.2, 1.2, 0.06, copper, v=Y)
    turned(0, 0, -0.05, [(0.24, 0), (0.2, 0.12), (0.05, 0.3)], brass)
    rod((0, 0, 0), (0, 0, 4), 0.03, iron)
    end("Globe")
    with of("mirror"):
        box(0, 0, 2.6, 1.5, 0.05, 3.9, "c9d3da")
    for s in sides:
        box(s * 0.8, 0, 2.5, 0.12, 0.16, 5, brass)
    for z in (0.5, 4.75):
        box(0, 0, z, 1.7, 0.16, 0.16, brass)
    arc(0, 0, 4.8, 0.8, 0.07, brass, 0, pi)
    end("Mirror Leaf")
    box(0, 0, 0.6, 4, 2.2, 1.2, "5a2a3a")
    for s in sides:
        column(s * 1.9, -1, 4.2, wine, 0.14, 0)
        box(s * 1.95, 0, 2.7, 0.12, 2.2, 3.1, "5a2a3a")
        rows = [[(s * (0.75 + 1.1 * i / 20 * (1 - 0.4 * (j == 4))), -0.8 + 0.07 * sin(i * 2.1) + 0.03 * k, 4.1 - j * 0.6) for k in (0, 1) for i in (range(21) if not k else range(20, -1, -1))] for j in range(6)]
        close_loft(rows, "8a2c35", False, True, "velvet")
    box(0, 1, 2.7, 3.9, 0.1, 3.1, "3a2436")
    for i in range(9):
        a = pi * i / 8
        rod((0, -1.1, 4.3), (2.1 * cos(a), -1.1, 4.3 + 1.7 * sin(a)), 0.03, gold)
    panel([(2.1 * cos(pi * i / 12), -1.06, 4.3 + 1.7 * sin(pi * i / 12)) for i in range(13)], "8a2c35", 0.02, 0.4)
    beacon(0, -0.7, 3.4, 0.2)
    end("Puppet Booth")
    fit("brass-refracting-telescope", 2.6, axis=2, most=6000, yaw=0.6)
    end("Telescope")


def court_07():
    """The Unlisted Port: the yellow crane, plain skiffs, privacy screens and the fallen green of the roof."""
    courses(0, 0, 0, 4.4, 4.4, 5, "8d8574", 0.55)
    box(0, 0, 5.2, 5, 5, 0.4, iron)
    box(0, 0.6, 6.7, 3.2, 3, 2.8, "c08a2c")
    for x in (-0.8, 0.8):
        box(x, -0.95, 6.9, 0.9, 0.1, 1.1, lamp)
    pitched(-1.8, 1.8, 0.6, 1.9, 8.1, 1.1, "4b4d52")
    tip = V((-13, -1.4, 10.4))
    for k in sides:
        for z in (0, 1):
            rod((-1.4, -0.6 + k * 0.6, 7.2 + z * 1.6), tip + V((0, k * 0.2, z * 0.5)), [0.17, 0.1], "c08a2c", 8, stuff="paint")
        for i in range(12):
            a, b = i / 12, (i + 1) / 12
            lo = lambda t: V((-1.4, -0.6 + k * 0.6, 7.2)).lerp(tip + V((0, k * 0.2, 0)), t)
            hi = lambda t: V((-1.4, -0.6 + k * 0.6, 8.8)).lerp(tip + V((0, k * 0.2, 0.5)), t)
            rod(lo(a), hi(b), 0.05, "a87424", 6, stuff="paint")
            rod(hi(a), lo(a), 0.05, "a87424", 6, stuff="paint")
    rod((0.2, 0, 8.4), (0.2, 0, 12.6), 0.17, "c08a2c", 8, stuff="paint")
    rod((0.2, 0, 12.5), tip + U * 0.6, 0.04, iron)
    rod((0.2, 0, 12.5), (2.6, 0.6, 6), 0.05, iron)
    for s in sides:
        arc(s * 2.55, 0.6, 5.9, 0.75, 0.12, iron, axis=Y)
    end("Port Crane")
    for s in sides:
        for k in sides:
            rod((s * 0.95, k * 0.95, -4), (0, 0, -1.6), 0.03, iron)
            rod((s * 0.95, k * 0.95, -5.6), (s * 0.95, k * 0.95, -4), 0.06, iron)
        for z in (-5.6, -4.8, -4):
            rod((-0.95, s * 0.95, z), (0.95, s * 0.95, z), 0.05, iron)
            rod((s * 0.95, -0.95, z), (s * 0.95, 0.95, z), 0.05, iron)
    rod((0, 0, -1.6), (0, 0, 0), 0.04, iron)
    for i in range(7):
        box(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), -5.3 + 0.34 * (i // 2), 0.8, 0.6, 0.34, ["8a6a4a", "9c8a6a", "5b6a5a"][i % 3], i * 0.6)
    end("Cage")
    hull(5.2, 1.5, 0.7, "5b4a3a", iron)
    end("Port Skiff")
    for s in sides:
        rod((s * 1.9, 0, -0.2), (s * 1.9, 0, 3.8), 0.08, wood)
    rod((-2, 0, 3.7), (2, 0, 3.7), 0.05, wood)
    panel([(-1.85, 0, 3.65), (1.85, 0, 3.65), (1.8, 0.05, 0.7), (-1.8, -0.05, 0.6)], "4a4a4e", 0.06, 0.24)
    panel([(0.5, -0.12, 2.2), (1.1, -0.12, 2.25), (1.05, -0.12, 1.6), (0.52, -0.12, 1.6)], "a8763c", 0, 0.3)
    end("Privacy Screen")
    for j in range(26):
        x, l = rng.uniform(-2.6, 2.6), rng.uniform(1.4, 4.6)
        line = [V((x + 0.12 * sin(i + j), 0.14 * cos(i * 1.3 + j), -l * i / 7)) for i in range(8)]
        tube(line, 0.02, "4c4a2c", 5, stuff="bark", curve=False)
        for i in range(int(l * 9)):
            d.leaf(line[0].lerp(line[-1], rng.random()), V((rng.uniform(-1, 1), rng.uniform(-1, 1), -0.8)), rng.uniform(0.16, 0.3), rng.choice([moss, "45643a", "7a8c48"]))
    end("Hanging Green")


def court_08():
    """The Borrowed Hour: a toothed arch of brass over the freight line, its pendulum and the semaphore."""
    rows, r = [], 5.4
    for i in range(97):
        a = -0.32 + (pi + 0.64) * i / 96
        e = V((cos(a), 0, sin(a)))
        tooth = 0.36 if i % 4 < 2 else 0
        rows.append([e * (r + 0.62) + Y * 0.5, e * (r + 0.62) - Y * 0.5, e * (r - 0.45 - tooth) - Y * 0.42, e * (r - 0.45 - tooth) + Y * 0.42])
    close_loft([[p + U * 6 for p in q] for q in rows], brass)
    for k in sides:
        arc(0, k * 0.56, 6, r + 0.45, 0.08, gold, -0.32, pi + 0.32)
        arc(0, k * 0.56, 6, r - 0.2, 0.05, iron, -0.32, pi + 0.32)
        courses(k * 5.35, 0, -0.2, 2, 1.8, 4.6, "8a8478", 0.5)
        box(k * 5.35, 0, 4.55, 2.4, 2.2, 0.3, iron)
    box(0, 0, 11.8, 1.5, 1.5, 1.7, iron)
    rod((0.6, 0, 11.9), (6.4, 0, 12.8), 0.22, iron)
    for k in range(2):
        rod((4.4 + k * 1.7, -0.7, 12.4 + k * 0.25), (4.4 + k * 1.7, 0.7, 12.4 + k * 0.25), 0.95 - k * 0.12, brass, 28)
    end("Hour Arch")
    rod((0, 0, 0), (0, 0, -4.6), 0.07, brass)
    turned(0, 0, -5.7, [(0.05, 0), (0.42, 0.18), (0.62, 0.55), (0.55, 0.85), (0.2, 1.1), (0.07, 1.3)], brass, 32)
    turned(0, 0, -0.3, [(0.3, 0), (0.34, 0.2), (0.2, 0.42)], iron)
    end("Pendulum")
    # Trestle and rail on it, over the road.
    for s in sides:
        box(0, s * 0.72, 5.05, 44, 0.14, 0.2, steel)
        box(0, s * 1.05, 4.62, 44, 0.3, 0.5, wood)
        for i in range(12):
            x = -22 + i * 4
            if abs(x) > 1:
                rod((x, s * 1.6, -0.3), (x, s * 0.9, 4.5), 0.17, wood)
                rod((x, s * 1.45, 1), (x + (4 if i < 11 else 0), s * 1.05, 4.3), 0.08, iron)
    for i in range(56):
        box(-22 + i * 0.8, 0, 4.92, 0.3, 2.6, 0.14, oak)
    end("Trestle")
    rod((0, 0, 0), (0, 0, 6.6), [0.13, 0.09], iron)
    for i in range(9):
        rod((-0.18, 0.14, 0.6 + i * 0.6), (0.18, 0.14, 0.6 + i * 0.6), 0.02, iron)
    turned(0, 0, 6.6, [(0.1, 0), (0.16, 0.1), (0.02, 0.6)], red)
    beacon(-0.4, 0, 5.8, 0.2, fire)
    end("Semaphore")
    for i in range(6):
        with of("paint"):
            box(0.35 + i * 0.36, 0, 0, 0.36, 0.05, 0.42 + i * 0.03, "c23a2c" if i % 2 == 0 else white)
    end("Signal Arm")


def court_10():
    """The Cathedral of Want: the white chair, the horned shadow behind it, the kneeling candles."""
    fit("medieval-wooden-throne", 4.6, axis=2, most=9000, stuff="bone", tint="e9e2d2")
    end("White Chair")
    fit("bull-skull-with-horns", 6.4, (0, -0.4, 2.2), axis=0, most=12000, stuff="bone", tint="d8cdb8")
    for k in sides:  # sleeves and drape gathered out of the dark
        for j in range(9):
            q = j / 8
            line = [V((k * 0.3 * j * 0.6, 0.7 + 0.05 * j, 2.9)), V((k * (0.7 + 0.5 * j), 0.6, 1.8 - 0.05 * j)), V((k * (1 + 0.62 * j), 0.35 + 0.2 * sin(j), -1.6 - 0.3 * j)), V((k * (0.7 + 0.72 * j), 0.3 * sin(j * 2), -5.4 - 0.4 * sin(j * 3)))]
            tube(line, [0.3, 0.42, 0.36, 0.05], ["17131a", "2a1219"][j % 2], 9, True, stuff="cloth")
    for k in sides:
        for f in range(5):
            a = (f - 2) * 0.24
            p = V((k * 3.6, -1.1, -1.3))
            tube([p, p + V((k * 0.6 * sin(a) + k * 0.3, -0.7, -0.5)), p + V((k * 1.1 * sin(a) + k * 0.2, -1.1, -1.5))], [0.14, 0.1, 0.02], "d8cdb8", 8, True, stuff="bone")
    end("Claimant")
    fit("man-kneeling-pose", 1.75, axis=2, most=5000, stuff="stone", tint="6b655f")
    turned(0, 0, -0.62, [(0.95, 0), (1, 0.12), (0.86, 0.2), (0.86, 0.52), (0.98, 0.62)], dark, 28)
    end("Witness")
    turned(0, 0, 0, [(0.13, 0), (0.12, 0.42), (0.1, 0.45)], ivory, 14)
    oval(0, 0, 0.55, 0.045, 0.045, 0.12, "!ffb65a", 8, 6)
    end("Candle")
    for j in range(15):
        x = (j - 7) * 0.24
        l = 1.2 + 1.6 * (1 - abs(x) / 1.8) + rng.uniform(-0.3, 0.3)
        with of("bone"):
            rod((x, 0.1 * sin(j), 0), (x, 0.1 * sin(j), -l), [0.12, 0.02], "b9ad9a", 8)
    end("Drip")


def court_11():
    """The Walking Quarry: a giant's hand on its back. Closed at shift change, then opened across the ravine as a bridge."""
    basalt = "b8a184"
    long = 15.5
    size = sculpture("open-palm-hand", 16000)[4]
    k = long / size[2]
    for name, curl in (("Hand Open", 0.16), ("Hand Closed", 2.05)):

        def lie(p):
            # p: x across the palm, y through it, z from wrist to fingertip. Laid along -X with the palm to the sky.
            t = p.z / long
            thick = -p.y
            if t < 0.5:
                a, run, up = 0.0, p.z, 0.0
                base = V((run, 0, 0.5 * sin(t * pi) * 0.8))
            else:  # past the knuckles the fingers follow an arc
                q = (t - 0.5) / 0.5
                a = curl * q
                r = 0.5 * long / curl
                base = V((0.5 * long + r * sin(a), 0, 0.4 + r * (1 - cos(a))))
            n = V((-sin(a), 0, cos(a)))
            w = base + n * (thick * 0.95) + V((0, p.x, 0))
            w += noise.noise_vector(w * 0.55) * 0.16 + noise.noise_vector(w * 1.7) * 0.05
            return V((7.4 - w.x, w.y, 1.75 + w.z))

        pts = sculpt("open-palm-hand", (0, 0, 0), k, 0, basalt, 16000, "stone", pose=lie, soft=False)
        start = len(d.verts) - len(pts)
        for i, p in enumerate(pts):  # basalt bands and a paler skin
            f = noise.noise(p * 0.5) + 0.5 * sin(p.x * 1.7 + 2 * noise.noise(p * 0.4))
            c = (0.62 if f > 0.42 else 1 + 0.12 * f)
            d.colors[start + i] = tuple(min(255, v * c) for v in d.colors[start + i])
        for _ in range(9):  # crystal in the cracks
            p = rng.choice([q for q in pts if q.y < -1 and q.z > 0.6])
            for _ in range(6):
                e = V((rng.gauss(0, 0.5), -1, rng.gauss(0.5, 0.4))).normalized()
                with of("glass"):
                    rod(p, p + e * rng.uniform(0.35, 0.8), [0.13, 0.01], rng.choice(["8a5bb0", "b79ad6"]), 6)
        top = [max((q.z for q in pts if abs(q.x - x) < 0.6 and abs(q.y) < 1), default=2) for x in (6.6 - i * 1.15 for i in range(13))]
        if name == "Hand Open":  # rope rail for those who cross
            line = [V((6.6 - i * 1.15, -1.1, z)) for i, z in enumerate(top)]
            for p in line:
                rod(p - U * 0.3, p + U * 1.1, 0.045, wood)
            tube([p + U * 1.05 for p in line], 0.035, "c9ab7c", 6, True, stuff="cloth")
        for i in range(4):  # workings let into the heel
            x = 6 - i * 1.5
            box(x, -3.1, 1, 1, 1, 1.4, wood)
            box(x, -3.62, 1, 0.74, 0.12, 1.1, lamp)
        for s in sides:
            rock(4 + 2 * s, -2.4, 0.2, 1.4, basalt)
            rock(1.5 + 3 * s, 2.6, 0.3, 1.6, basalt)
        rock(6.8, 0, 0.6, 2.2, basalt)
        end(name)
    for s in sides:
        rod((s * 0.9, 0, 0), (0, 0, 5.2), 0.14, wood)
    rod((-2.4, 0, 5), (2.4, 0, 5.4), 0.13, oak)
    for s, z in ((-1, 2.4), (1, 3.2)):
        rod((s * 2.3, 0, 5.2), (s * 2.3, 0, z), 0.03, iron)
        turned(s * 2.3, 0, z - 0.7, [(0.35, 0), (0.55, 0.6), (0.6, 0.7), (0.5, 0.62), (0.05, 0.3)], "9c7a4a")
        rock(s * 2.3, 0, z - 0.1, 0.35, "8a5bb0")
    end("Balance")


def court_12():
    """The Cinder Orchard: burnt giants with a green room inside, the mother bird on her branch, cones to flowers."""
    k, rows = 34, []
    for j in range(20):
        z = -0.5 + j * 0.95
        r = 1.75 + 1.3 * math.exp(-max(z, 0) * 0.55) - z * 0.035
        rows.append([])
        for i in range(k):
            a = tau * i / k
            f = 1 + 0.1 * sin(a * 9 + z * 0.25) + 0.13 * noise.noise(V((cos(a) * 2, sin(a) * 2, z * 0.2)))
            rows[-1].append(V((r * f * cos(a), r * f * sin(a), z)))
    close_loft(rows, char, True, True, "bark")
    roots(0, 0, 0, 1.6, char, 9, 4.2)
    box(0, -2.35, 1.35, 1.8, 0.5, 2.6, wood)  # a lit doorway in the hollow
    box(0, -2.55, 1.3, 1.25, 0.3, 2.1, "!ffb45e")
    arc(0, -2.6, 2.35, 0.75, 0.12, "5b4335", 0, pi)
    for i in range(30):  # embers under the bark
        a, z = rng.uniform(0, tau), rng.uniform(1.5, 12)
        r = 1.72 + 1.3 * math.exp(-z * 0.55) - z * 0.035
        p = V((r * cos(a), r * sin(a), z))
        tube([p, p + U * rng.uniform(0.4, 1.4) + V((0.05, 0, 0))], [0.09, 0.02], fire, 6)
    for i in range(5):
        a = i * 1.3
        p = V((1.4 * cos(a), 1.4 * sin(a), 9 + i * 1.5))
        grow(p, V((cos(a), sin(a), 0.35)).normalized(), 2, 0.3, 2, char, ["3f5a34", "587a42"], 34, 0.26, reach=0.7)
    for i in range(6):
        fern(2.9 * cos(i), 2.9 * sin(i) - 0.4, 1.3)
    end("Sequoia")
    tube([(9, 1, 5.2), (5.6, 0.2, 6.2), (2, 0, 6.5), (-1.5, 0, 6), (-4.2, -0.2, 6.6)], [0.85, 0.68, 0.55, 0.38, 0.1], char, 18, True, stuff="bark", knots=0.2)
    for i in range(90):  # nest
        a = rng.uniform(0, tau)
        q, z = rng.uniform(1.05, 1.5), 6.95 + rng.uniform(0, 0.6)
        b = a + rng.uniform(0.5, 1)
        tube([(0.2 + q * cos(a), q * sin(a), z), (0.2 + q * cos((a + b) / 2) * 1.05, q * sin((a + b) / 2) * 1.05, z + 0.1), (0.2 + q * cos(b), q * sin(b), z + rng.uniform(-0.1, 0.1))], 0.035, rng.choice(["5b4335", "7a5a3a"]), 5, stuff="bark")
    for i in range(3):
        oval(0.2 + 0.4 * cos(i * 2), 0.4 * sin(i * 2), 7.2, 0.26, 0.26, 0.34, "!ff9a4a", 14, 10)
    end("Nest Bough")
    fit("fire-phoenix-bird", 5.2, axis=0, most=12000)
    end("Emberbird")
    fit("fire-phoenix-bird", 0.9, axis=0, most=2500, tint="ffe2b0")
    end("Chick")
    for i in range(16):
        x, y = rng.uniform(-1.6, 1.6), rng.uniform(-1, 1)
        turned(x, y, 0, [(0.03, 0), (0.12, 0.05), (0.14, 0.14), (0.08, 0.26), (0.01, 0.34)], ["5b3a2a", fire][i % 4 == 0], 10)
    end("Cones")
    for i in range(70):
        x, y = rng.uniform(-1.7, 1.7), rng.uniform(-1.1, 1.1)
        h = rng.uniform(0.2, 0.5)
        tube([(x, y, 0), (x, y, h)], 0.012, moss, 5, stuff="leaves")
        for q in range(5):
            a = tau * q / 5
            d.leaf(V((x, y, h)), V((cos(a), sin(a), 0.5)), 0.13, rng.choice(["f0c23a", "e8b02c"]))
    end("Yellow Bloom")
    for i in range(5):  # sorting trough
        box(-4 + i * 2, 0, 1, 1.96, 1, 0.14, oak)
        for s in sides:
            box(-4 + i * 2, s * 0.5, 1.2, 1.96, 0.1, 0.4, wood)
            rod((-4.6 + i * 2, s * 0.45, 0), (-4.6 + i * 2, s * 0.4, 1), 0.07, wood)
        for q in range(7):
            oval(-4.6 + i * 2 + q * 0.2, rng.uniform(-0.3, 0.3), 1.16, 0.12, 0.1, 0.13, fire if q % 3 == 0 else "7a4a2f", 8, 6)
    end("Trough")


def court_13():
    """The Aurora Fleet: ice craft with blue sails, copper horns that drink the lights, the mail sled."""
    hull(5, 1.1, 0.7, "7a4f34", copper)
    rod((0.4, 0, 0.6), (0.1, 0, 7), [0.09, 0.05], oak)
    n = 14
    pts = [V((0.35 - 0.3 * j / n - (3.3 * (1 - j / n)) * i / n, 0.55 * sin(pi * i / n) * sin(pi * (j + 1) / (n + 2)), 1.3 + 5.4 * j / n + 0.5 * (1 - j / n) * i / n)) for j in range(n + 1) for i in range(n + 1)]
    shape(pts, [(a, a + 1, a + n + 2, a + n + 1) for j in range(n) for a in range(j * (n + 1), j * (n + 1) + n)], "7fc4e8", True, None, "clear")
    for j in range(0, n + 1, 3):
        tube(pts[j * (n + 1) : (j + 1) * (n + 1)], 0.03, copper, 6, True, curve=False)
    tube([(0.4, 0, 1.3), (-3, 0, 1.8)], 0.05, oak)
    for s in sides:
        tube([(1, 0, 0.8), (0.6, s * 1.1, 0.75), (0.5, s * 1.75, 0.35)], 0.05, oak)
        tube([(-1, 0, 0.8), (-0.9, s * 1.1, 0.75), (-0.8, s * 1.75, 0.35)], 0.05, oak)
    end("Ice Skiff")
    for s in sides:
        tube([(2.2, s * 1.75, 0.5), (1.7, s * 1.75, 0.12), (0, s * 1.75, 0.08), (-1.9, s * 1.75, 0.12)], [0.03, 0.06, 0.06, 0.04], steel, 8, True)
    end("Runners")
    for s in sides:
        tube([(2.3, s * 1.75, 0.45), (1.8, s * 1.75, 0.25), (0, s * 1.75, 0.2), (-2, s * 1.75, 0.3)], [0.05, 0.26, 0.3, 0.08], "c98f3f", 14, True, stuff="wood")
    end("Floats")
    tube([(0, 0, -0.4), (0, 0, 5), (0, 0, 11)], [0.6, 0.34, 0.12], copper, 18, True)
    for i in range(6):
        a = tau * i / 6
        e = V((cos(a), sin(a), 0))
        o = U * (4.2 + (i % 2) * 1.6)
        tube([o, o + e * 1.1 - U * 0.2, o + e * 1.9 + U * 0.8, o + e * 1.9 + U * 2.3], [0.17, 0.14, 0.11, 0.06], copper, 12, True)
        oval(*(o + e * 1.9 + U * 2.5), 0.14, 0.14, 0.24, "!8dffd2", 12, 8)
    for i in range(9):
        arc(0, 0, 0.5 + i * 0.4, 0.62 - i * 0.025, 0.05, brass, v=Y)
    end("Aurora Horn")
    for s in sides:
        tube([(1.6, s * 0.5, 0.7), (1.35, s * 0.5, 0.1), (-1.4, s * 0.5, 0.08)], 0.05, oak, 8, True)
    for i in range(6):
        box(-1.1 + i * 0.42, 0, 0.36, 0.36, 1.1, 0.06, oak)
    for i, (x, y, z, w) in enumerate([(-0.7, 0, 0.7, 0.9), (0.4, 0.1, 0.7, 0.95), (-0.2, 0, 1.25, 1.1)]):
        with of("cloth"):
            box(x, y, z, w, 0.9, 0.6, ["8a7a62", "7a5a42", "5b6a72"][i], ease=0.12)
        rod((x, -0.5, z), (x, 0.5, z + 0.02), 0.32, "3a2f2a", 5, stuff="cloth")
    end("Mail Sled")
    for i in range(5):
        a = tau * i / 5
        r = 1.5
        with of("glass"):
            pts = [(r * cos(tau * j / 9) * rng.uniform(0.75, 1.1), r * sin(tau * j / 9) * rng.uniform(0.75, 1.1)) for j in range(9)]
        if i == 0:
            close_loft([[(x, y, 0) for x, y in pts], [(x * 0.97, y * 0.97, 0.22) for x, y in pts]], "d5eff8", True, False, "glass")
    end("Floe")


def court_14():
    """The Bone Library: the old animal in its wall of ice, a stone portal, the core on its gantry."""
    fit("woolly-mammoth-skeleton", 11, (0, 0, 0), pi / 2, most=20000, tint="fff4de")
    end("Mammoth")
    n, m = 44, 26
    pts = [V((i / n * 21 - 10.5, -0.9 * noise.noise(V((i * 0.13, j * 0.16, 2))) - 0.5 * noise.noise(V((i * 0.4, j * 0.3, 8))), j / m * 12 * (1 - 0.1 * noise.noise(V((i * 0.2, 0, 0)))))) for j in range(m + 1) for i in range(n + 1)]
    shape(pts, [(a, a + 1, a + n + 2, a + n + 1) for j in range(m) for a in range(j * (n + 1), j * (n + 1) + n)], "9fdbe8", True, None, "clear")
    end("Ice Face")
    rows = []
    for i in range(29):  # the cave the face closes
        a = pi * i / 28
        rows.append([V((cos(a) * r * 1.05, y, 0.0 + sin(a) * (r + 1.6) * (1 + 0.08 * noise.noise(V((i * 0.4, y, r)))))) for y, r in ((-0.6, 10.4), (-0.6, 12), (5.5, 12), (5.5, 9.4))])
    close_loft(rows, "b99a72", True, False, "stone")
    box(0, 5.2, 6, 21, 0.5, 12, "2f7f95")
    end("Ice Cave")
    for s in sides:
        courses(s * 2.6, 0, 0, 1.3, 1.3, 6.4, "b99a72", 0.7)
    for i in range(3):
        box(0, 0, 6.8 + i * 0.6, 7.2 - i * 0.3, 1.6, 0.58, ["b99a72", "a4835e", "c9ab7c"][i])
    rod((-1.9, -0.3, 5.9), (1.9, -0.3, 5.9), 0.17, wood)
    for x in (-0.7, 0.7):
        rod((x, -0.3, 5.8), (x, -0.3, 3), 0.03, iron)
    with of("glass"):
        rod((-1.3, -0.3, 2.7), (1.3, -0.3, 2.7), 0.42, "9fdbe8", 22)
    for x in (-1.25, 0, 1.25):
        arc(x, -0.3, 2.7, 0.44, 0.05, brass, axis=Y)
    end("Core Gantry")


def court_15():
    """Fulgur Race: striped gate towers, the trident conductors, glass where the lightning went in."""
    for s in sides:
        for i in range(9):
            with of("stone"):
                box(s * 3.9, 0, 0.45 + i * 0.86, 1.9 - i * 0.05, 1.9 - i * 0.05, 0.84, ["a5663f", "d2a878", "8a4a30"][i % 3])
        turned(s * 3.9, 0, 7.8, [(0.7, 0), (0.5, 0.3), (0.2, 0.6), (0.16, 1.6)], copper)
    box(0, 0, 7.4, 7.4, 1.1, 0.7, "a5663f")
    for i in range(7):
        panel([(-2.7 + i * 0.8, -0.6, 7), (-2 + i * 0.8, -0.6, 7), (-2.35 + i * 0.8, -0.6, 5.7)], ["2c4d69", "d9912c"][i % 2], 0.08, 0.3)
    end("Race Gate")
    turned(0, 0, 0, [(0.6, 0), (0.66, 0.3), (0.3, 0.7), (0.2, 1), (0.17, 7), (0.32, 7.2), (0.2, 7.5)], copper)
    for x in (-0.75, 0, 0.75):
        tube([(0, 0, 7.4), (x, 0, 7.7), (x, 0, 9 + 0.6 * (x == 0))], [0.12, 0.1, 0.02], brass, 10, True)
    for i in range(6):
        arc(0, 0, 1.6 + i * 0.3, 0.27, 0.06, brass, v=Y)
    end("Trident")

    def fork(p, e, l, r, k):
        q = p + e * l
        with of("glass"):
            tube([p, p.lerp(q, 0.5) + V((rng.gauss(0, 0.1), rng.gauss(0, 0.1), 0)), q], [r, r * 0.8, r * 0.55], ["e9f2f6", "bfe4ff"][k % 2], 7, True)
        if k:
            for _ in range(2 + (k > 2)):
                fork(q, (e + V((rng.gauss(0, 0.6), rng.gauss(0, 0.6), rng.gauss(0.15, 0.35)))).normalized(), l * 0.72, r * 0.6, k - 1)

    for i in range(3):
        fork(V((i * 0.5 - 0.5, 0, -0.1)), V((0.4 * (i - 1), 0.1, 1)).normalized(), 0.75, 0.13, 3)
    end("Fulgurite")


def court_16():
    """Cloud Mercy: a white ribbed envelope with the red cross, a hospital facade, linen and lift basket."""
    rows, n = [], 48
    for j in range(41):
        t = pi * (j / 40 - 0.5) * 0.985
        rows.append([(16 * sin(t), 6.5 * cos(t) ** 0.85 * cos(tau * i / n) * (1 - 0.015 * sin(6 * tau * i / n) ** 2), 5.7 * cos(t) ** 0.85 * sin(tau * i / n) * (1 - 0.015 * sin(6 * tau * i / n) ** 2)) for i in range(n)])
    close_loft(rows, "f1e8d6", True, True, "cloth")
    for j in range(-6, 7):
        t = math.asin(j * 2.3 / 16)
        r = cos(t) ** 0.85
        arc(j * 2.3, 0, 0, 1, 0.012, gold, axis=Y * 6.55 * r, v=U * 5.75 * r, n=60)
        tube([(j * 2.3, 6.55 * r * cos(tau * i / 60), 5.75 * r * sin(tau * i / 60)) for i in range(60)], 0.1, brass, 8, True, True, False)
    for s in sides:
        for a, b in ((1.7, 0.55), (0.55, 1.7)):
            with of("cloth"):
                box(0, s * 6.42, 0.6, a * 2, 0.35, b * 2, "b3262c")
        arc(0, s * 6.5, 0.6, 2.7, 0.12, gold)
        for k in sides:
            panel([(k * 14, 0, s * 0.5), (k * 17.5, 0, s * 4.4), (k * 17.8, 0, s * 1), (k * 15.4, 0, s * 0.2)] if k > 0 else [(-15.4, 0, s * 0.2), (-15.9, 0, s * 0.6), (-15.6, 0, s * 0.1)], "d9763a", 0.04, 0.6)
    end("Envelope")
    for x in (-2.7, 0, 2.7):
        for k in sides:
            column(x + k * 1.15, 0, 5.4, white, 0.17, 0)
        arc(x, 0, 5.5, 1.15, 0.16, white, 0, pi)
        with of("glass"):
            box(x, 0.2, 3.2, 2, 0.08, 4.6, "!ffdf9a")
        for i in range(-2, 3):
            box(x + i * 0.4, 0.1, 3.2, 0.05, 0.1, 4.6, brass)
        turned(x, 0, 6.7, [(0.24, 0), (0.12, 0.4), (0.02, 1.6)], gold)
    box(0, 0.2, 7, 8.3, 0.9, 0.4, white)
    end("Clinic")


def court_17():
    """The Pearl Below: the shell that is a town, glass domes, red coral, the great spotted fish."""
    turn = lambda k: V((0.5 * math.exp(k * 0.0445) * cos(k * 0.21), 0, 0.5 * math.exp(k * 0.0445) * sin(k * 0.21)))
    n = 61
    tube([turn(k) for k in range(n)], [0.17 + 0.2 * math.exp(k * 0.0445) for k in range(n)], "e6dccb", 30, True, curve=False, stuff="pearl")
    for k in range(24, n - 1, 2):  # chamber ribs, and windows between them
        p, r = turn(k), 0.17 + 0.2 * math.exp(k * 0.0445)
        e = p.normalized()
        arc(*p, r * 1.02, 0.05 + 0.01 * r, "c98f6a", axis=e, v=Y, n=26)
        q = p.lerp(turn(k + 1), 0.9)
        for h in (-0.35, 0.2):
            o = q - Y * r * 0.98 * math.sqrt(1 - h * h) + e * r * h
            oval(o.x, o.y, o.z, 0.13 * r + 0.05, 0.1, 0.16 * r + 0.05, "!ffd68a", 12, 8)
    end("Shell City")
    dome(0, 0, 0.6, 2.3, 2, "8fd6c8", brass)
    turned(0, 0, -0.3, [(2.6, 0), (2.7, 0.3), (2.45, 0.5), (2.4, 0.95)], white, 44)
    for i in range(10):
        a = tau * i / 10
        oval(2.52 * cos(a), 2.52 * sin(a), 0.45, 0.12, 0.12, 0.2, lamp)
    end("Sea Dome")
    fit("elkhorn-coral", 2.6, axis=0, most=7000, tint="f08a86")
    end("Red Coral")
    fit("sea-fan-coral", 2.4, axis=2, most=7000, tint="ffb0b8")
    end("Sea Fan")
    fit("whale-shark", 10, most=12000, yaw=pi / 2)
    end("Whale Shark")


def court_18():
    """The Elder Track: the long-necked herd, its calf, the lookout, prints a yard across."""
    fit("apatosaurus", 11, most=14000, yaw=pi / 2, tint="e6e2c0")
    end("Elder")
    fit("apatosaurus", 3.6, most=6000, yaw=pi / 2, tint="f4eccc")
    end("Calf")
    for i in range(9):
        fern(1.3 * cos(i * 2.3) * (i % 3) * 0.6, 1.0 * sin(i * 2.3), 1.2 + 0.25 * (i % 3))
    end("Ferns")
    for s in sides:
        for k in sides:
            rod((s * 1.7, k * 1.4, -0.4), (s * 1.3, k * 1.1, 5), [0.2, 0.15], wood, stuff="bark")
    for i in range(9):
        box(-1.8 + i * 0.45, 0, 5, 0.43, 3.6, 0.12, oak)
    for s in sides:
        rod((s * 1.95, -1.7, 5), (s * 1.8, -1.6, 8), 0.09, wood)
        rod((s * 1.95, 1.7, 5), (s * 1.8, 1.6, 7.6), 0.09, wood)
        for i in range(8):
            tube([(s * 2, -1.7 + i * 0.48, 5), (s * 2.16, -1.65 + i * 0.48, 5.6), (s * 2, -1.6 + i * 0.48, 6.1)], 0.045, "9c8a5a", 6, stuff="bark")
            tube([(-1.9 + i * 0.54, -1.8, 5), (-1.86 + i * 0.54, -1.96, 5.6), (-1.8 + i * 0.54, -1.8, 6.1)], 0.045, "9c8a5a", 6, stuff="bark")
    for i in range(40):
        s = sides[i % 2]
        with of("leaves"):
            x = -2.2 + (i // 2) * 0.23
            panel([(x, 0, 8.6), (x + 0.3, 0, 8.6), (x + 0.36, s * 2.4, 7.4), (x - 0.04, s * 2.4, 7.4)], rng.choice(["a48a52", "8f7a48", "b89a5e"]), 0.02, 9)
    end("Lookout")
    k = 30
    for ring, (r, z) in enumerate(((1.05, 0.02), (0.88, 0.2), (0.7, 0.13))):
        pass
    prof = [(1.1, 0.0), (0.98, 0.17), (0.82, 0.15), (0.66, 0.03), (0.05, 0.02)]
    close_loft([[(r * cos(tau * i / k) * (1 + 0.14 * max(0, cos(3 * tau * i / k)) * (sin(tau * i / k) < 0.3)), r * sin(tau * i / k), z) for i in range(k)] for r, z in prof], "4a3f33", True, True, "stone")
    end("Footprint")


def court_19():
    """The Sunken Sun: terraces that go down to the water, a bronze mirror on its wheel, the lotus."""
    steps = 7
    for j in range(steps):  # a bowl cut away toward the street
        r, z = 4.6 + j * 0.72, 0.1 + j * 0.86
        a0, a1 = -0.12 + j * 0.03, pi + 0.12 - j * 0.03
        n = 40
        rows = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            e = V((cos(a), sin(a), 0))
            rows.append([e * r + U * -0.3, e * r + U * (z + 0.5), e * (r + 0.95) + U * (z + 0.5), e * (r + 0.95) + U * -0.3])
        close_loft(rows, ["cdb48a", "bfa478"][j % 2], True, False, "stone")
        for i in range(2, n - 1, 3 if j % 2 else 5):
            a = a0 + (a1 - a0) * i / n
            e = V((cos(a), sin(a), 0))
            p = e * (r - 0.03) + U * (z + 0.12)
            oval(p.x, p.y, p.z, 0.07, 0.07, 0.11, lamp, 8, 6)
    r, z = 9.9, 0.1 + steps * 0.86 - 0.4
    for i in range(17):  # the colonnade round the rim
        a = 0.12 + (pi - 0.24) * i / 16
        e = V((cos(a), sin(a), 0))
        post(e.x * r, e.y * r, 0, z + 2.6, 0.22, "cdb48a", 14, stuff="stone")
        if i < 16:
            b = 0.12 + (pi - 0.24) * (i + 1) / 16
            f = V((cos(b), sin(b), 0))
            tube([e * r + U * (z + 2.6), (e + f).normalized() * r + U * (z + 3.4), f * r + U * (z + 2.6)], 0.2, "cdb48a", 10, True, stuff="stone")
    for a in (pi / 2, pi / 2 - 0.9, pi / 2 + 0.9):  # stairs down
        e = V((cos(a), sin(a), 0))
        for j in range(12):
            q = 4.3 + j * 0.42
            box(e.x * q, e.y * q, 0.2 + j * 0.5, 1.3, 0.46, 0.5, "d9c49c", a - pi / 2)
    end("Sun Well")
    with of("mirror"):
        close_loft([[(r * cos(tau * i / 40), y, r * sin(tau * i / 40)) for i in range(40)] for r, y in ((1.5, -0.1), (1.0, 0.03), (0.5, 0.1), (0.02, 0.12))], "e2c37a", True, True)
    arc(0, -0.08, 0, 1.56, 0.12, brass)
    for i in range(16):
        a = tau * i / 16
        rod((1.6 * cos(a), -0.05, 1.6 * sin(a)), (1.85 * cos(a), -0.05, 1.85 * sin(a)), [0.07, 0.02], gold)
    end("Sun Mirror")
    turned(0, 0, 0, [(0.95, 0), (1, 0.14), (0.8, 0.24), (0.74, 1.1), (0.92, 1.24), (0.9, 1.36)], "cdb48a", 28)
    with of("paint"):
        for i in range(12):
            a = tau * i / 12
            box(0.78 * cos(a), 0.78 * sin(a), 0.66, 0.05, 0.3, 0.6, "2f5a8a", a)
    for s in sides:
        rod((s * 1.75, 0, 1.2), (s * 1.75, 0, 3.2), 0.1, brass)
        rod((s * 1.75, 0, 1.35), (s * 0.5, 0, 1.35), 0.09, brass)
    arc(0.98, 0, 0.9, 0.36, 0.05, wood, axis=Y)
    end("Mirror Stand")
    fit("white-lotus-flower", 3.4, axis=0, most=9000)
    oval(0, 0, 0.7, 0.4, 0.4, 0.3, "!ffe6a0", 14, 8)
    end("Sun Lotus")


def court_20():
    """The Kite Parliament: swallows of silk and cane, the bamboo hall, the great spool."""
    for name, cols in (("Swallow Red", ("a8322c", "e8d6b0")), ("Swallow Cream", ("eadcb8", "b5452e"))):
        span = [(0, 0.25), (0.8, 0.5), (1.7, 0.62), (2.7, 0.35), (3.6, -0.25)]
        for s in sides:
            lead = [V((s * x, -0.12 * x, 0.22 * x + 0.02 * x * x)) + Y * -(-0.9 + 0.32 * x) * 0 + V((0, -z * 0.9, 0)) for x, z in span]
            trail = [p + V((0, w, -0.06)) for p, w in zip(lead, (1.9, 1.35, 1.2, 0.95, 0.12))]
            for i in range(4):
                panel([lead[i], lead[i + 1], trail[i + 1], trail[i]], cols[0], 0.05 * s, 0.24, "cloth")
                a, b = trail[i].lerp(lead[i], 0.34), trail[i + 1].lerp(lead[i + 1], 0.34)
                panel([a + U * 0.03, b + U * 0.03, trail[i + 1] + U * 0.03, trail[i] + U * 0.03], cols[1], 0.05 * s, 0.24, "cloth")
                for q in range(4):  # feathers
                    p, e = trail[i].lerp(trail[i + 1], q / 4), trail[i].lerp(trail[i + 1], (q + 0.8) / 4)
                    panel([p, e, p.lerp(e, 0.5) + V((0, 0.34, -0.03))], cols[q % 2], 0.02, 0.4, "cloth")
            tube(lead, 0.03, oak, 7, True, stuff="wood")
            for p, q in zip(lead[1:], trail[1:]):
                rod(p, q, 0.018, oak, 6, stuff="wood")
            tube([(s * 0.12, 1.5, 0.05), (s * 0.5, 2.8, 0), (s * 1.1, 4.4, -0.25)], [0.12, 0.14, 0.02], cols[0], 8, True, stuff="cloth")
            for q in range(3):
                line = [V((s * (0.3 + q * 0.3) + 0.3 * sin(t * 1.4 + q), 2.4 + t * (0.8 + 0.12 * q), -0.2 - 0.12 * t - 0.16 * sin(t * 1.9 + q))) for t in (i * 0.35 for i in range(14))]
                for a, b in zip(line, line[1:]):
                    shape([a - X * 0.07, a + X * 0.07, b + X * 0.07, b - X * 0.07], [(0, 1, 2, 3)], cols[q % 2], True, stuff="cloth")
        tube([(0, -1.15, 0.12), (0, -0.7, 0.16), (0, 0.4, 0.12), (0, 1.7, 0)], [0.05, 0.22, 0.27, 0.1], cols[0], 14, True, stuff="cloth")
        for s in sides:
            oval(s * 0.13, -0.85, 0.24, 0.05, 0.05, 0.05, "1d1b20", 8, 6)
        end(name)
    for i in range(7):
        y = i * 1.1
        for k in (-0.06, 0.06):
            arc(0, y + k, 1.2, 4.4, 0.08, "c49a55", 0.02, pi - 0.02, U * 0.95)
        for s in sides:
            rod((s * 4.4, y, -0.2), (s * 4.4, y, 1.3), 0.11, "c49a55", stuff="wood")
    for j in range(13):
        a = 0.2 + (pi - 0.4) * j / 12
        rod((4.4 * cos(a), -0.4, 1.2 + 4.2 * sin(a)), (4.4 * cos(a), 7, 1.2 + 4.2 * sin(a)), 0.05, "a87f42", stuff="wood")
        if j < 12:
            b = 0.2 + (pi - 0.4) * (j + 1) / 12
            p, q = V((4.5 * cos(a), 0, 1.2 + 4.3 * sin(a))), V((4.5 * cos(b), 0, 1.2 + 4.3 * sin(b)))
            panel([p, q, q + Y * 6.6, p + Y * 6.6], ["e2cf9c", "d6bf86"][j % 2], 0.02, 0.8, "cloth")
    box(0, 3.3, 0.25, 9, 7, 0.5, oak)
    for i in range(3):
        for k in range(4):
            box(-2.7 + k * 1.8, 2 + i * 1.5, 0.95 + i * 0.25, 1.5, 0.42, 0.1, wood)
            box(-2.7 + k * 1.8, 2 + i * 1.5, 0.7 + i * 0.12, 1.2, 0.3, 0.42 + i * 0.25, oak)
    for i in range(4):
        beacon(-3 + i * 2, 0.4, 4.2 - 0.25 * abs(i - 1.5), 0.2)
    end("Parliament")
    with of("wood"):
        rod((0, -0.42, 0), (0, 0.42, 0), 0.42, "d8c79a", 26)
    for k in sides:
        rod((0, k * 0.42, 0), (0, k * 0.52, 0), 0.92, oak, 32)
        arc(0, k * 0.53, 0, 0.86, 0.04, brass)
    for i in range(9):
        arc(0, -0.34 + i * 0.085, 0, 0.5, 0.045, "eadfc0")
    rod((0.62, -0.52, 0), (0.62, -0.92, 0), 0.05, brass)
    end("Reel")


def court_21():
    """The Sky Nursery: the star-backed mother and calf, the cradle on its davit, resonator pipes."""
    for name, size, most in (("Sky Mother", 13, 12000), ("Sky Calf", 4.4, 7000)):
        body = fit("giant-manta-ray", size, axis=0, most=most, yaw=pi / 2, tint="9a92d8")
        lo = min(p.x for p in body)
        hi = max(p.x for p in body)
        for _ in range(70 if size > 9 else 36):
            p = rng.choice(body)
            if p.z > 0.25 * max(q.z for q in body):
                w = size * rng.uniform(0.003, 0.009)
                oval(p.x, p.y, p.z + w * 0.4, w, w, w, "!b9d8ff", 6, 4)
        for k in range(9):  # the trailing veils
            y = (k - 4) * size * 0.075
            line = [V((lo + size * 0.12 - size * 0.075 * i, y * (1 + 0.05 * i) + 0.05 * size * sin(i * 0.8 + k), size * (0.06 + 0.012 * sin(i * 1.1 + k)) - 0.004 * size * i)) for i in range(9)]
            for i, (a, b) in enumerate(zip(line, line[1:])):
                w = size * 0.02 * (1 - i / 9)
                shape([a - Y * w, a + Y * w, b + Y * w * 0.88, b - Y * w * 0.88], [(0, 1, 2, 3)], ["8a80c8", "b0a4e8"][k % 2], True, stuff="cloth")
        end(name)
    rod((0, 0, -0.4), (0, 0, 8.4), [0.26, 0.17], wood)
    tube([(0, 0, 6.8), (-1.2, -0.6, 8.6), (-3.4, -1.4, 9.2)], [0.18, 0.16, 0.1], wood, 12, True)
    rod((0, 0, 5), (-1.8, -0.9, 8.6), 0.08, brass)
    end("Davit")
    for s in sides:
        for k in sides:
            rod((s * 1.1, k * 0.7, -3.6), (0, 0, 0), 0.03, "9c8a5a", stuff="cloth")
    for i in range(7):
        q = 0.75 + 0.35 * sin(pi * 0.5 * i / 6)
        tube([(1.3 * q * cos(tau * j / 30), 0.95 * q * sin(tau * j / 30), -4.7 + i * 0.18) for j in range(30)], 0.09, ["b08a4e", "9c7640"][i % 2], 7, True, True, False, stuff="bark")
    oval(0, 0, -4.7, 1, 0.72, 0.12, "9c7640", 20, 8)
    with of("cloth"):
        oval(0, 0, -4.45, 0.9, 0.62, 0.24, "8a3a48", 20, 8)
    turned(0, 0, -6, [(0.05, 0), (0.45, 0.2), (0.56, 0.6), (0.4, 1), (0.1, 1.2)], "9aa6b0", 24)
    end("Cradle")
    for i in range(7):
        h = 2.4 + i * 0.42
        x = (i - 3) * 0.46
        turned(x, 0, 0.5, [(0.17, 0), (0.17, h), (0.2, h + 0.05), (0.13, h + 0.06), (0.12, h * 0.8)], brass, 18)
        box(x, -0.17, 1.1, 0.16, 0.06, 0.2, "1d1b20")
    for z in (0.5, 2):
        box(0, 0, z, 3.7, 0.5, 0.2, wood)
    for s in sides:
        rod((s * 1.75, 0, -0.2), (s * 1.75, 0, 2.6), 0.11, wood)
    end("Resonators")


def court_22():
    """The Silk Mirage: house-wagons in wine cloth, camels at rest, angled mirrors, the tall teapot."""
    fit("covered-pioneer-wagon", 5.6, most=11000, yaw=pi / 2, tint="b0525c")
    for s in sides:
        for i in range(5):
            panel([(-2.2 + i * 0.86, s * 1.72, 2.9), (-1.34 + i * 0.86, s * 1.72, 2.9), (-1.77 + i * 0.86, s * 1.76, 2.3)], [gold, "2f3f78", "8a2c35"][i % 3], 0.04, 0.4, "cloth")
        beacon(2.4, s * 1.2, 3.4, 0.17)
    end("House Wagon")
    fit("camel", 3.4, most=9000, yaw=pi / 2)
    with of("cloth"):
        for s in sides:
            panel([(-0.75, s * 0.12, 2.92), (0.5, s * 0.12, 2.86), (0.55, s * 0.62, 1.7), (-0.8, s * 0.62, 1.7)], "8a2c35", 0.03 * s, 0.25)
            for i in range(7):
                rod((-0.75 + i * 0.2, s * 0.63, 1.7), (-0.75 + i * 0.2, s * 0.64, 1.5), [0.02, 0.04], gold, 6)
            turned(-0.1, s * 0.86, 1.55, [(0.05, 0), (0.3, 0.1), (0.36, 0.5), (0.26, 0.72), (0.1, 0.78)], "a87f42", 16)
    end("Camel")
    for i, a in enumerate((-0.6, 0, 0.6)):
        x, y = (i - 1) * 1.32, -0.3 * abs(i - 1)
        with of("mirror"):
            box(x, y, 2.1, 1.12, 0.05, 3.3, "d3dbe0", a)
        for s in sides:
            box(x + s * 0.62 * cos(a), y + s * 0.62 * sin(a), 2.05, 0.1, 0.14, 4.1, copper, a)
        for z in (0.35, 3.85):
            box(x, y, z, 1.3, 0.14, 0.14, copper, a)
        turned(x, y, 3.9, [(0.3, 0), (0.24, 0.2), (0.05, 0.5)], copper)
    end("Folding Mirror")
    for i in range(2):
        s = sides[i]
        panel([(0, 0, 0), (0, 6.4, 0.5), (s * 3.2, 6.6, -1.2), (s * 3.3, 0.2, -1.5)], "7a2436" if s < 0 else "2f3f78", 0.1, 0.3, "cloth")
        for j in range(9):
            y = 0.4 + j * 0.72
            rod((s * 3.27, y, -1.45), (s * 3.3, y, -1.85), [0.02, 0.05], gold, 6, stuff="cloth")
    rod((0, -0.1, 0), (0, 6.5, 0.5), 0.07, wood)
    end("Awning")
    turned(0, 0, 0, [(0.5, 0), (0.55, 0.06), (0.3, 0.2), (0.62, 0.55), (0.75, 0.95), (0.5, 1.4), (0.24, 1.75), (0.3, 1.95), (0.32, 2), (0.2, 2.2), (0.06, 2.4), (0.09, 2.5), (0.02, 2.6)], "#c9b27a" if False else brass, 34)
    tube([(0.6, 0, 0.8), (1, 0, 1), (1.05, 0, 1.6), (1.35, 0, 1.95)], [0.14, 0.1, 0.07, 0.05], brass, 12, True)
    tube([(-0.3, 0, 1.8), (-0.95, 0, 1.75), (-1, 0, 1), (-0.62, 0, 0.7)], 0.07, brass, 10, True)
    end("Teapot")


def court_23():
    """The Lantern Mycelium: amber caps beside the teal, the walker itself, a house on a stem, a rope crossing."""
    d.mushroom(0, 0, 6, "!ffb347", "a8652c", 1)
    end("Amber Cap")
    fit("spotted-salamander", 3.6, most=8000, yaw=pi / 2, tint="ffb27a")
    for s in sides:
        for i in range(3):
            tube([(1.05, s * 0.28, 0.72), (0.9 - i * 0.15, s * 0.62, 0.9 + i * 0.2), (0.62 - i * 0.2, s * 0.9, 0.95 + i * 0.3)], [0.06, 0.05, 0.01], "!ff7a4a", 7, True)
    end("Walker")
    n = 24
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        z = 0.9 * t * t
        box(t * 6, 0, z, 0.42, 1.5, 0.08, oak)
        for s in sides:
            if i % 3 == 0:
                rod((t * 6, s * 0.75, z), (t * 6, s * 0.8, z + 1.1), 0.03, wood)
    for s in sides:
        tube([(t * 6, s * 0.8, 0.9 * t * t + 1.1) for t in (i / 12 - 1 for i in range(25))], 0.035, "9c8a5a", 6, True, curve=False, stuff="cloth")
    end("Rope Crossing")
    for i in range(16):
        a = i * 2.4
        l = 2 + (i % 5)
        line = [V((cos(a + 0.2 * sin(k)) * l * k / 5, sin(a + 0.25 * sin(k * 1.4)) * l * k / 5, 0.03)) for k in range(6)]
        tube(line, [0.07, 0.06, 0.05, 0.035, 0.02, 0.01], "!bfe9b8", 5, True)
    end("Network")


def court_24():
    """The White Baths: pools that spill from lip to lip, the white pavilion, the brass tap."""

    def pool(x, y, z, r, water):
        k = 40
        w = lambda a: 1 + 0.09 * sin(3 * a + x) + 0.05 * sin(5 * a + y * 2)
        prof = [(1.0, -z - 0.1), (1.03, -0.5), (1.08, -0.1), (1.05, 0.06), (0.95, 0.08), (0.9, -0.05), (0.88, -0.5)]
        rows = [[(x + r * q * w(tau * i / k) * cos(tau * i / k), y + 0.8 * r * q * w(tau * i / k) * sin(tau * i / k), z + h + (0.05 * noise.noise(V((i * 0.5, h * 3, x)))) * (h > -1)) for i in range(k)] for q, h in prof]
        close_loft(rows, "f0ebe0", False, True, "stone")
        for i in range(k):  # flowstone
            a = tau * i / k
            if sin(a) < 0.25 and i % 1 == 0:
                p = V((x + r * 1.06 * w(a) * cos(a), y + 0.8 * r * 1.06 * w(a) * sin(a), z))
                l = min(z, rng.uniform(0.5, 1.5))
                tube([p, p - U * l * 0.6, p - U * l], [0.17, 0.12, 0.02], rng.choice(["f4efe4", "e2d9c6"]), 6, True, stuff="stone")
        d.water_at.append((x, y, z - 0.06, r))
        with of("water"):
            close_loft([[(x + r * q * w(tau * i / k) * cos(tau * i / k), y + 0.8 * r * q * w(tau * i / k) * sin(tau * i / k), z - 0.08 + 0.001 * j) for i in range(k)] for j, q in enumerate((0.9, 0.5, 0.02))], "6fc3cb", False, True, "water")

    d.water_at = []
    for x, y, z, r in ((0, 3.4, 4.6, 2.7), (-3.4, 2.6, 3.7, 2.4), (3.5, 2.4, 3.4, 2.5), (-0.4, 0.4, 2.8, 2.5), (-5, 0, 2, 2.4), (4.6, -0.2, 1.9, 2.5), (0.4, -2.4, 1.2, 2.8), (-3.8, -2.7, 0.8, 2), (4.5, -2.9, 0.7, 2)):
        pool(x, y, z, r, None)
    end("Travertine")
    for i in range(8):
        a = tau * i / 8
        column(2.1 * cos(a), 2.1 * sin(a), 3.6, white, 0.13, 0)
        b = a + tau / 8
        p, q = V((2.1 * cos(a), 2.1 * sin(a), 3.7)), V((2.1 * cos(b), 2.1 * sin(b), 3.7))
        tube([p, p.lerp(q, 0.5) + U * 0.75, q], 0.09, white, 10, True, stuff="stone")
    turned(0, 0, 4.4, [(2.3, 0), (2.35, 0.2), (2.1, 0.34)], white, 40)
    dome(0, 0, 4.7, 2.05, 1.5, "cfe0dc", white)
    end("Bath Pavilion")
    for s in sides:
        tube([(s * 1.5, 0, 0), (s * 1.5, 0, 3), (s * 1.1, 0, 4.4), (0, 0, 5.4)], [0.3, 0.26, 0.24, 0.18], white, 16, True, stuff="stone")
        for i in range(5):
            a = 0.2 + i * 0.33
            p = V((s * 1.7 * cos(a), 0, 3.3 + 2 * sin(a)))
            e = V((s * cos(a), 0, sin(a)))
            panel([p - e.cross(Y) * 0.34, p + e * 0.95, p + e.cross(Y) * 0.34], white, 0.06, 0.3, "stone")
    end("Lotus Arch")
    tube([(0, 0.6, 0), (0, 0.6, 1.5), (0, 0.2, 2), (0, -0.5, 1.9), (0, -0.7, 1.45)], [0.17, 0.15, 0.15, 0.13, 0.16], brass, 16, True)
    rod((-0.45, 0.35, 2.3), (0.45, 0.35, 2.3), 0.06, brass)
    rod((0, 0.35, 1.9), (0, 0.35, 2.35), 0.07, brass)
    end("Tap")


def court_25():
    """The Crimson Hospice: one heart of red glass between iron wings on stilts, thorn arch, lily boat."""
    n, m = 64, 30
    # A heart from the front, pointed at the crown like a lancet, round in plan.
    def skin(i, j, g=1):
        a, t = tau * i / n, j / m
        r = 5.6 * (1 - t ** 2.3) ** 0.62 * (1 + 0.1 * sin(t * pi))
        two = 1 + 0.12 * abs(cos(a)) * sin(t * pi)
        return V((r * two * cos(a) * g, r * 0.72 * sin(a) * g, 1.4 + 11 * t))
    with of("glass"):
        pts = [skin(i, j) for j in range(m) for i in range(n)]
        shape(pts, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)], "b01824", True, None, "clear")
    for i in range(0, n, 4):
        tube([skin(i, j, 1.01) for j in range(m)], 0.09, iron, 7, True, curve=False)
        for lo, hi in ((3, 13), (13, 22)):  # lancet tracery
            for s in sides:
                tube([skin(i, lo, 1.012), skin(i + s * 1.6, lo + 4, 1.012), skin(i + s * 2, hi - 2, 1.012), skin(i + s * 2, hi, 1.012)], 0.045, iron, 6, True)
    for j in (0, 8, 13, 22):
        tube([skin(i, j, 1.012) for i in range(n)], 0.1, iron, 7, True, True, False)
    turned(0, 0, 12.2, [(0.5, 0), (0.3, 0.4), (0.12, 0.8), (0.03, 2.6)], iron)
    for i in range(16):
        a = tau * i / 16
        rod((5.5 * cos(a), 4 * sin(a), -1), (5.6 * cos(a), 4.05 * sin(a), 1.4), 0.13, iron)
    with of("wood"):
        close_loft([[(5.7 * cos(tau * i / 40), 4.1 * sin(tau * i / 40), z) for i in range(40)] for z in (1.2, 1.45)], wood)
    end("Glass Heart")
    for j in range(9):  # what burns inside: separate so it can be dark
        a = tau * j / 9
        oval(3 * cos(a), 1.6 * sin(a), 3 + (j % 3) * 1.6, 0.4, 0.4, 0.6, "!ff8a4a", 12, 8)
    oval(0, 0, 3.4, 1.5, 1.2, 2.2, "!e8482f", 20, 14)
    end("Ward Light")
    for i in range(4):
        x = i * 2.3
        courses(x + 1.15, 0, 1.4, 2.3, 2.6, 3.9, "6b4a4a", 0.65)
        box(x + 1.15, -1.52, 3.1, 1.05, 0.14, 2.3, wood)
        arc(x + 1.15, -1.55, 4.1, 0.55, 0.09, iron, 0, pi)
        for s in sides:
            rod((x + 1.15 + s * 0.9, -1.1, -1), (x + 1.15 + s * 0.9, -1.1, 1.4), 0.12, iron)
        turned(x + 2.3, -1.3, 5.2, [(0.3, 0), (0.34, 0.5), (0.05, 2.2)], iron)
    pitched(-0.1, 9.3, 0, 1.6, 5.25, 2.1, "3a2f36")
    box(4.6, 0, 1.25, 9.4, 3.4, 0.24, wood)
    end("Hospice Wing")
    for i in range(4):
        box(i * 2.3 + 1.15, -1.62, 3.1, 0.86, 0.12, 2, "!ffc27a")
    end("Wing Light")
    for s in sides:
        tube([(s * 1.9, 0, -0.3), (s * 1.95, 0, 2.4), (s * 1.2, 0, 4), (0, 0, 4.7)], 0.09, iron, 8, True)
        for i in range(5):
            line = [V((s * (1.9 + 0.13 * sin(t * 9 + i * 1.3)) * cos(t * pi / 2 * 0.999) ** 0.4, 0.14 * cos(t * 9 + i * 1.3), 4.75 * sin(t * pi / 2))) for t in (k / 18 for k in range(19))]
            tube(line, 0.035, "4a2a26", 6, True, stuff="bark", curve=False)
            for p in line[2::2]:
                rod(p, p + V((rng.gauss(0, 0.12), rng.gauss(0, 0.12), 0.05)), [0.025, 0.002], "4a2a26", 5, stuff="bark")
                d.leaf(p, V((rng.gauss(0, 1), rng.gauss(0, 1), 0.2)), 0.26, rng.choice(["a8202c", "7d1a22", "c23a2c"]))
    end("Thorn Arch")
    hull(5.4, 1.7, 0.75, "4a3530", brass)
    for i in range(5):
        arc(-0.2 + i * 0.42, 0, 0.9, 0.82, 0.03, wood, 0, pi, axis=Y)
    n = 16
    pts = [V((-0.2 + 1.7 * i / 6, 0.84 * cos(pi * j / n), 0.92 + 0.84 * sin(pi * j / n))) for i in range(7) for j in range(n + 1)]
    shape(pts, [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(6) for j in range(n)], "d9c7a4", True, None, "cloth")
    for i in range(7):
        sculpt("white-lotus-flower", (-1.9 + (i % 4) * 0.4, -0.3 + 0.6 * (i // 4), 0.72 + 0.08 * (i % 2)), 0.3, i, "ffffff", 1200)
    rod((2.35, 0, 0.8), (2.35, 0, 2), 0.03, iron)
    beacon(2.35, 0, 1.8, 0.16)
    end("Lily Boat")


def court_26():
    """The Paper Sun: flowering capitals, the ribbon mask, the fox cut from shadow."""
    turned(0, 0, -0.3, [(1, 0), (1.05, 0.5), (0.7, 0.8), (0.62, 1.2), (0.55, 6.6), (0.62, 6.9), (0.5, 7.1)], white, 30)
    for ring, (k, out, up) in enumerate(((10, 1.5, 1.2), (10, 1.05, 1.7))):
        for i in range(k):
            a = tau * (i + 0.5 * ring) / k
            e, w = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0)) * 0.42
            p = U * 6.75 + e * 0.45
            shape([p - w * 0.6, p + w * 0.6, p + e * out * 0.55 + w + U * up * 0.7, p + e * out + U * up, p + e * out * 0.55 - w + U * up * 0.7], [(0, 1, 2, 4), (4, 2, 3)], white, True, None, "stone")
    for i in range(6):
        with of("paint"):
            arc(0, 0, 1.6 + i * 0.8, 0.62, 0.045, gold, v=Y)
    oval(0, 0, 8.2, 0.36, 0.36, 0.4, lamp)
    end("Lotus Column")


def court_27():
    """The Starless Inlet: the listening dish on its ruin, the stair, an upturned ferry."""
    courses(0, 0, 0, 5.4, 4.6, 4.4, "5a5c66", 0.62, lambda x, y, z: y < -2 and abs(x) < 0.9 and z < 3)
    box(0, 0, 4.55, 6, 5.2, 0.35, "4a4c56")
    for i in range(5):
        x = -2.4 + i * 1.2
        post(x, -2.2, 4.6, 6.6 - 0.5 * (i % 2), 0.2, "5a5c66", 12, stuff="stone")
        if i < 4 and i != 2:
            arc(x + 0.6, -2.2, 6.5, 0.6, 0.16, "5a5c66", 0, pi)
    box(0, -2.35, 1.4, 1.4, 0.2, 2.6, "!ffc27a")
    turned(0.4, 0.3, 4.7, [(1.2, 0), (1.25, 0.3), (0.5, 0.5), (0.4, 1.6)], brass)
    c = V((0.4, 0.3, 6.9))
    e = V((0.55, -0.45, 0.7)).normalized()
    s = e.orthogonal().normalized()
    t = e.cross(s)
    rows = [[c + s * r * cos(tau * i / 36) + t * r * sin(tau * i / 36) + e * h for i in range(36)] for r, h in ((0.1, 0), (0.9, 0.12), (1.7, 0.5), (2.2, 0.95), (2.25, 1), (2.15, 0.94))]
    close_loft(rows, "9a8048", True, True, "metal")
    for i in range(3):
        a = tau * i / 3
        rod(c + (s * cos(a) + t * sin(a)) * 2.1 + e * 0.95, c + e * 2.8, 0.05, brass)
    oval(*(c + e * 2.8), 0.2, 0.2, 0.2, plasma)
    for i in range(12):  # the stair with its three marks
        a = 0.3 + i * 0.13
        box(3.4 + 1.6 * sin(a), -1.6 - i * 0.36 + 1.6, 4.2 - i * 0.36, 1.7, 0.6, 0.34, "6a6c76", -a * 0.5)
        box(3.4 + 1.6 * sin(a), -i * 0.36, (4 - i * 0.36) / 2, 1.5, 0.56, max(0.1, 4 - i * 0.36), "4a4c56", -a * 0.5)
    end("Listening House")
    hull(5.6, 1.9, 0.9, "4a4038", iron)
    d.verts[:] = [V((p.x, p.y * 0.94 + p.z * 0.35, 1.25 - p.z + p.y * 0.2)) for p in d.verts]
    end("Lost Ferry")


def court_28():
    """The Inverted Ward: the lit balcony that hangs from the other street, and the two carved doors."""
    for z, r in ((0, 1.7), (1.1, 1.75), (3.6, 1.6)):
        arc(0, 0, z, r, 0.09, brass, v=Y)
    turned(0, 0, -0.3, [(0.2, 0), (1.2, 0.12), (1.72, 0.26), (1.7, 0.34)], wood, 36)
    for i in range(24):
        a = tau * i / 24
        rod((1.7 * cos(a), 1.7 * sin(a), 0), (1.75 * cos(a), 1.75 * sin(a), 1.1), 0.03, brass)
        if i % 4 == 0:
            tube([(1.75 * cos(a), 1.75 * sin(a), 1.1), (1.7 * cos(a), 1.7 * sin(a), 3.6), (0.7 * cos(a), 0.7 * sin(a), 4.7), (0, 0, 5.2)], 0.06, brass, 8, True)
            beacon(1.95 * cos(a), 1.95 * sin(a), 0.5, 0.15)
    end("Hung Balcony")
    box(0, 0, 4, 2.6, 0.8, 8, "27303f")
    for k in sides:
        box(k * 1.2, -0.35, 4, 0.26, 0.5, 8, "3a4760")
    for i in range(3):
        z = 1.5 + i * 2.4
        box(0, -0.44, z, 1.7, 0.12, 2, "31508a")
        arc(0, -0.52, z, 0.6, 0.05, gold)
        for j in range(8):
            a = tau * j / 8
            tube([(0.6 * cos(a), -0.52, z + 0.6 * sin(a)), (0.85 * cos(a + 0.3), -0.52, z + 0.85 * sin(a + 0.3)), (0.75 * cos(a + 0.7), -0.52, z + 0.75 * sin(a + 0.7))], 0.03, gold, 6, True)
    box(0, -0.1, 8.2, 3, 1.2, 0.5, "3a4760")
    end("Carved Door")


def court_29():
    """The Last Platform: glass carriages with people in them, the iron canopy, a suitcase, stopped rain."""
    for name in ("Ghost Car",):
        k = 26
        prof = lambda x: [V((x, 1.45 * cos(a) * (1 - 0.12 * max(0, -sin(a))), 1.9 + 1.55 * max(-0.92, sin(a)))) for a in (tau * i / k for i in range(k))]
        close_loft([prof(-4.6 + i * 0.92) for i in range(11)], "7fa8e8", True, True, "ghost")
        for s in sides:
            for i in range(7):
                x = -3.9 + i * 1.3
                box(x, s * 1.42, 2.35, 0.92, 0.05, 0.85, "!ffdf9a")
                if (i + (s > 0)) % 2:  # someone sits there
                    with of("iron"):
                        oval(x + 0.1, s * 1.46, 2.42, 0.13, 0.02, 0.16, "171b2a", 12, 8)
                        oval(x + 0.1, s * 1.46, 2.08, 0.25, 0.02, 0.2, "171b2a", 12, 8)
            for z in (1.7, 2.95):
                rod((-4.6, s * 1.47, z), (4.6, s * 1.47, z), 0.03, "!9fc4ff")
            for i in range(6):
                rod((-3.8 + i * 1.5, s * 0.9, 0.5), (-3.8 + i * 1.5, s * 1.05, 0.5), 0.45, "8fb4f0", 20, stuff="ghost")
        end(name)
    for i in range(8):
        x = -17.5 + i * 5
        tube([(x, 0, -0.2), (x, 0, 5), (x, -1.2, 7), (x, -4.4, 8.1)], [0.2, 0.15, 0.13, 0.08], iron, 12, True)
        arc(x, -1.4, 5.6, 0.62, 0.05, brass, axis=Y)
        arc(x, -2.6, 6.6, 0.42, 0.04, brass, axis=Y)
        beacon(x, -4.2, 7.3, 0.22)
    n = 10
    pts = [V((-18 + 36 * i / 30, 0.5 - 5.4 * j / n, 7 + 1.35 * sin(j / n * pi * 0.62))) for j in range(n + 1) for i in range(31)]
    shape(pts, [(j * 31 + i, j * 31 + i + 1, (j + 1) * 31 + i + 1, (j + 1) * 31 + i) for j in range(n) for i in range(30)], "8fb0c0", True, None, "clear")
    for j in (0, 4, 7, n):
        rod(pts[j * 31], pts[j * 31 + 30], 0.06, iron)
    end("Platform Canopy")
    clock(0, 0, 0, 0.95)
    for s in sides:
        tube([(s * 0.95, 0.1, 0), (s * 1.5, 0.1, 0.5), (s * 1.2, 0.1, 1.2), (0, 0.1, 1.5)], [0.07, 0.06, 0.05, 0.05], brass, 8, True)
    end("Station Clock")
    with of("skin"):
        box(0, 0, 0.34, 1.05, 0.34, 0.68, "5b3a28", ease=0.06)
    for x in (-0.3, 0.3):
        box(x, 0, 0.34, 0.09, 0.37, 0.71, "8a5a34")
    for s in sides:
        for z in (0.04, 0.64):
            for y in sides:
                oval(s * 0.5, y * 0.15, z, 0.05, 0.05, 0.05, brass, 8, 6)
    tube([(-0.15, 0, 0.7), (-0.12, 0, 0.82), (0.12, 0, 0.82), (0.15, 0, 0.7)], 0.03, wood, 8, True)
    end("Suitcase")
    for i in range(90):
        x, y, z = rng.uniform(-3.4, 3.4), rng.uniform(-1.2, 1.2), rng.uniform(1.2, 5.4)
        turned(x, y, z, [(0.004, 0.12), (0.022, 0.04), (0.03, 0), (0.02, -0.025), (0.003, -0.032)][::-1], "!cfe8ff", 6)
    end("Stopped Rain")


def court_30():
    """The Velvet Menagerie: the crimson stag in both its poses, gilt joints and glass antlers, the gilt stage."""
    size = 7.6
    for name, down in (("Stag Up", 0), ("Stag Down", 1)):
        body = []
        start = len(d.verts)
        dims = sculpture("elk-bull", 15000)[4]
        tall = size / dims[1] * dims[2]

        def pose(p):
            if not down:
                return p
            z = p.z / tall
            q = V(p)
            leg = 0.42
            if z < leg:  # folded: the legs go under and forward
                q.x += (leg - z) * 2.3 * (1 if p.x > 0 else 0.7)
                q.y *= 1 + (leg - z) * 0.9
                q.z = 0.25 + z * tall * 0.34
            else:
                q.z = p.z - tall * leg * 0.66 + 0.25
            if p.x > size * 0.22:  # the head comes down
                t = min(1, (p.x - size * 0.22) / (size * 0.3))
                q.z -= t * t * 1.5
                q.x += t * 0.7
            return q

        body = sculpt("elk-bull", (0, 0, 0), size / dims[1], pi / 2, "a8182c", 15000, "velvet", pose=pose)
        raw = [d.Matrix.Rotation(pi / 2, 3, "Z") @ (p * (size / dims[1])) for p in sculpture("elk-bull", 15000)[0]]
        for i, p in enumerate(raw):
            if p.z > tall * 0.76 and p.x > size * 0.05:
                d.colors[start + i] = tuple(bytes.fromhex("f4e4c4"))
            elif p.z < tall * 0.06 or abs(p.z - tall * 0.23) < tall * 0.012 or abs(p.x - size * 0.2) < size * 0.008:
                d.colors[start + i] = tuple(bytes.fromhex("d9ac5c"))
        tops = [body[i] for i, p in enumerate(raw) if p.z > tall * 0.8 and p.x > size * 0.05]
        for p in rng.sample(tops, min(60, len(tops))):  # crystal on the antlers
            for _ in range(2):
                e = V((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.4, 0.8))).normalized()
                with of("glass"):
                    rod(p, p + e * rng.uniform(0.12, 0.34), [0.05, 0.004], "!ffeccc", 5)
        end(name)
    for s in sides:
        rows = []
        for j in range(16):
            z = 12.6 - j * 0.82
            pull = 0.5 * math.exp(-(((z - 4) / 1.9) ** 2))
            rows.append([(s * (6.6 + 5 * (t * (1 - pull) + pull * 0.9)), 0.24 * (1 - pull * 0.6) * sin(t * 40) + 0.06 * f, z) for f in (0, 1) for t in ((i / 48) if not f else (1 - i / 48) for i in range(49))])
        close_loft(rows, "8a1626", False, True, "velvet")
        arc(s * 10.4, -0.1, 4, 1.1, 0.09, gold, v=Y * 0.4)
        for z in (3.4, 7.4):  # boxes
            rows = [[(s * 13 + 1.9 * q * cos(tau * i / 28), -1.6 + 1.5 * q * sin(tau * i / 28), z + h) for i in range(28)] for q, h in ((0.3, -1), (0.85, -0.4), (1, 0), (1.05, 0.9), (0.97, 0.95))]
            close_loft(rows, "7a1c28", True, True, "paint")
            tube([(s * 13 + 2 * cos(tau * i / 40), -1.6 + 1.58 * sin(tau * i / 40), z + 0.95) for i in range(40)], 0.09, gold, 8, True, True, False)
            for i in range(5):
                a = -pi / 2 + (i - 2) * 0.5
                beacon(s * 13 + 2.05 * cos(a), -1.6 + 1.62 * sin(a), z + 0.3, 0.14)
        column(s * 11.8, 0, 13, wine, 0.42, 0)
    for i in range(21):
        t = i / 10 - 1
        panel([(t * 11.6, 0, 13.4), (t * 11.6 + 1.2, 0, 13.4), (t * 11.6 + 0.6, -0.1, 11.6 - 0.7 * abs(t))], ["8a1626", "a02a30"][i % 2], 0.08, 0.4, "velvet")
    tube([(-12, 0, 13.4), (-6, 0, 14.4), (0, 0, 15.4), (6, 0, 14.4), (12, 0, 13.4)], 0.3, gold, 12, True)
    end("Proscenium")


def court_31():
    """The House That Roams: the ox that carries a household, the bell, the camp at rest, the milestone."""
    fit("highland-cow", 8.4, most=15000, yaw=pi / 2, tint="8c7a66")
    # A platform on a saddle pivot, and the round house on it.
    for s in sides:
        panel([(-2.7, s * 1.1, 4.95), (1.3, s * 1.1, 4.95), (1.4, s * 1.75, 2.9), (-2.8, s * 1.75, 2.9)], "8a2c2a", 0.03 * s, 0.4, "cloth")
        for i in range(5):
            with of("wood"):
                box(-2.4 + i * 0.9, s * 1.8, 2.6, 0.6, 0.35, 0.5, ["7a5a3a", "8a6a42"][i % 2])
        for i in range(17):
            rod((-2.7 + i * 0.25, s * 1.78, 2.95), (-2.7 + i * 0.25, s * 1.8, 2.55), [0.02, 0.045], gold, 6, stuff="cloth")
    box(-0.6, 0, 5.1, 4.9, 3.6, 0.2, oak)
    with of("cloth"):
        turned(-0.6, 0, 5.2, [(1.75, 0), (1.8, 0.2), (1.8, 1.5), (1.95, 1.62), (1.2, 2.3), (0.45, 2.7), (0.4, 2.85), (0.05, 2.9)], "9c2c28", 40)
    for z, r in ((5.45, 1.83), (6.1, 1.83), (6.7, 1.85)):
        arc(-0.6, 0, z, r, 0.06, gold, v=Y)
    for i in range(16):
        a = tau * i / 16
        rod((-0.6 + 1.95 * cos(a), 1.95 * sin(a), 6.83), (-0.6 + 0.45 * cos(a), 0.45 * sin(a), 7.92), 0.035, wood)
    for a in (-pi / 2, -pi / 2 + 1, -pi / 2 - 1, pi / 2):
        box(-0.6 + 1.82 * cos(a), 1.82 * sin(a), 6, 0.1, 0.62, 0.75, lamp, a)
    turned(-0.4, 0.2, 7.9, [(0.13, 0), (0.12, 0.9), (0.2, 0.95), (0.18, 1.05)], iron)
    end("Travelling Ox")
    turned(0, 0, -1.1, [(0.5, 0), (0.46, 0.1), (0.3, 0.5), (0.22, 0.86), (0.06, 0.95)], brass, 26)
    rod((0, 0, -0.15), (0, 0, 0.3), 0.03, iron)
    end("Harness Bell")
    fit("nomad-yurt-tent", 5.4, axis=0, most=9000, tint="e08a7a")
    end("Roundhouse")
    for i in range(130):
        x, y = rng.gauss(0, 1.1), rng.gauss(0, 0.8)
        h = rng.uniform(0.5, 1.15)
        e = V((rng.uniform(0.1, 0.5), rng.uniform(-0.2, 0.2), 1))
        p, q = V((x, y, -0.05)), V((x, y, 0)) + e * h
        w = X * 0.025
        shape([p - w, p + w, p.lerp(q, 0.6) + w * 0.8, q, p.lerp(q, 0.6) - w * 0.8], [(0, 1, 2, 4), (4, 2, 3)], rng.choice(["b89a52", "a48a48", "cdb468", "8f8046"]), True, None, "leaves")
    end("Steppe Grass")
    for i in range(6):
        box(0, 0, 0.4 + i * 0.75, 1.3 - i * 0.07, 1.1 - i * 0.05, 0.73, ["8a8070", "9a8f7c"][i % 2])
    clock(0, -0.5, 3.7, 0.36)
    box(0, 0, 4.9, 1.2, 1.1, 0.2, stone)
    end("Milestone")
    fit("highland-cow", 2.6, most=4500, yaw=pi / 2, tint="a08a72")
    for s in sides:
        rod((-0.8, s * 0.4, 1.55), (0.3, s * 0.4, 1.55), 0.05, wood)
        for x in (-0.7, 0.2):
            rod((x, s * 0.4, 1.4), (x, s * 0.4, 2), 0.04, wood)
    end("Practice Ox")


def court_32():
    """The Fourfold Mile: one hoop each for the seasons, with its folding fans, bare and then in leaf."""
    for k in (-0.35, 0.35):
        arc(0, k, 5.3, 4, 0.11, brass, -0.1, pi + 0.1)
    for i in range(17):
        a = pi * i / 16
        rod((4 * cos(a), -0.35, 5.3 + 4 * sin(a)), (4 * cos(a), 0.35, 5.3 + 4 * sin(a)), 0.05, gold)
    for s in sides:
        turned(s * 4, 0, 5.1, [(0.34, 0), (0.4, 0.1), (0.2, 0.3)], gold)
        for i in range(8):  # pleated fan
            a, b = 0.15 + i * 0.12, 0.27 + i * 0.12
            o = V((s * 4.3, 0.1, 5))
            p = o + V((s * 2.7 * cos(a), 0.12 * (i % 2), 2.7 * sin(a) * 1.35))
            q = o + V((s * 2.7 * cos(b), 0.12 * ((i + 1) % 2), 2.7 * sin(b) * 1.35))
            panel([o, p, q], "8a1f2a", 0, 0.6, "paper")
            rod(o, p, 0.025, gold, 5)
    end("Season Hoop")
    for name, cols, count in (("Spring", ["f2b6cc", "f7d0dc", "e88fb0", "fbe4ea"], 62), ("Summer", ["5b8a42", "7aa552", "93b862", "44703a"], 58), ("Autumn", ["d9772c", "c2492a", "e6a53c", "a83a28"], 54), ("Winter", ["eef4fa", "d5e4f0", "ffffff"], 20)):
        for s in sides:
            tips = []
            tube([(s * 5.4, 0.5, -0.4), (s * 5.2, 0.6, 2.6), (s * 4.6, 0.6, 5.4), (s * 3.2, 0.6, 8), (s * 1, 0.6, 9.3)], [0.4, 0.3, 0.25, 0.17, 0.05], "4a372e", 14, True, stuff="bark", knots=0.2)
            keep = lambda p, r: p.z - r > 4.7 or abs(p.x) - r > 3.2
            for p, e in (((s * 4.7, 0.6, 5.2), (s * 0.7, -0.3, 0.7)), ((s * 4, 0.6, 6.7), (-s * 0.1, -0.6, 0.8)), ((s * 3.2, 0.6, 8), (s * 0.2, 0.4, 0.9)), ((s * 2.2, 0.6, 8.8), (-s * 0.4, -0.4, 0.6)), ((s * 1.2, 0.6, 9.2), (-s * 0.6, 0.3, 0.5))):
                grow(V(p), V(e).normalized(), 1.25, 0.12, 1, "4a372e", cols, count, 0.24, spread=0.8, reach=0.85, keep=keep)
        end(name)
    for i in range(6):  # the cam under the bridge
        rod((-7 + i * 2.4, 0, 1.3), (-6 + i * 2.4, 0, 1.3), 0.9 - 0.12 * (i % 3), brass, 34)
        arc(-6.5 + i * 2.4, 0, 1.3, 0.94 - 0.12 * (i % 3), 0.06, iron, axis=Y)
    rod((-8, 0, 1.3), (7.4, 0, 1.3), 0.2, iron)
    for x in (-7.9, 0, 7.3):
        box(x, 0, 0.5, 0.5, 1.4, 1.6, wood)
    end("Season Cam")


courts = {int(k[6:]): f for k, f in list(globals().items()) if k.startswith("court_")}
if __name__ == "__main__":
    args = [int(a) for a in sys.argv[1:] if a.isdigit()] or sorted(courts)
    OUT.mkdir(parents=True, exist_ok=True)
    for n in args:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        rng.seed(900 + n)
        noise.seed_set(900 + n)
        d.rng, d.materials, d.slots, d.sculpts = rng, [], {}, {}
        d.over.clear()
        d.reset()
        courts[n]()
        bpy.ops.export_scene.gltf(
            filepath=str(OUT / f"{n:02d}.glb"), export_format="GLB", export_vertex_color="ACTIVE", export_all_vertex_colors=False,
            export_animations=False, export_texcoords=True, export_image_format="AUTO", export_yup=True,
        )
        print(n, "ok", flush=True)
