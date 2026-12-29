"""All Roads | the workshop that furnishes the thirty-two settlements: every piece a street uses many times over.

    python3 tools/blender/craft.py          (Blender 5.3.1 as a module, `pip install bpy`; or blender -b -P …)
    python3 tools/webp-glb.py game/public/districts/Craft.glb && node tools/pack-glb.mjs game/public/districts/Craft.glb

Made with the hands and stuffs of districts.py: each object is one piece about its own origin, each of its materials names
the stuff that part is made of, colours carry baked contact shade, and UVs are metres along the grain. The game draws every
piece instanced (wardKit.js), so a name here is a name there. The long axis of beasts and vessels is X, facing +X.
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
    U, V, X, Y, arc, blue, box, brass, close_loft, copper, dark, gold, grow, iron, ivory, lime, moss, mushroom, of, oval,
    panel, plasma, red, rod, roots, rose, sculpt, sculpture, shape, sides, steel, tube, turned, wine, wood, oak, jade,
)

SEED = 174
rng = random.Random(SEED)
bpy.ops.wm.read_factory_settings(use_empty=True)
noise.seed_set(SEED)
d.rng, d.materials, d.slots, d.sculpts = rng, [], {}, {}
d.over.clear()
d.reset()
glaze = [jade, blue, "a4623f", "d9c8a6", "7d8d6a"]
binding = ["7a4a2f", "2f5a58", "34506b", "7c2f2b", "8a6a3c", "39343c"]


def end(name):
    # A piece is lit by where it stands, not by how far its own origin is from the ground.
    d.finish(name)


def fit(name, long, at=(0, 0, 0), yaw=pi / 2, axis=1, **more):
    """A sculpt brought to `long` metres along its own axis (1: nose to tail, 2: height)."""
    size = sculpture(name, more.get("most", 9000))[4]
    return sculpt(name, at, long / size[axis], yaw, **more)


def vase(x, y, z, size, col):
    with of("paint"):
        turned(x, y, z, [(r * size, h * size) for r, h in [(0.2, 0), (0.24, 0.03), (0.33, 0.25), (0.39, 0.52), (0.36, 0.68), (0.2, 0.86), (0.15, 0.93), (0.2, 0.99), (0.21, 1), (0.16, 0.99), (0.13, 0.9), (0.02, 0.86)]], col, 18)


def leg(x, y, z=0.8):
    turned(x, y, 0, [(r, h * z / 0.8) for r, h in [(0.07, 0), (0.085, 0.03), (0.06, 0.08), (0.05, 0.14), (0.085, 0.2), (0.055, 0.27), (0.05, 0.5), (0.08, 0.6), (0.09, 0.66), (0.06, 0.7), (0.09, 0.74), (0.09, 0.8)]], wood, 14)


def table():
    for i in range(4):
        box(0, -0.375 + i * 0.25, 0.87, 2.6, 0.243, 0.09, oak)
    for s in sides:
        box(s * 1.24, 0, 0.8, 0.09, 0.86, 0.1, wood)
        box(0, s * 0.42, 0.8, 2.4, 0.05, 0.1, wood)
        for k in sides:
            leg(s * 1.08, k * 0.34)
        box(s * 1.08, 0, 0.22, 0.08, 0.66, 0.08, wood)
    box(0, 0, 0.22, 2.12, 0.07, 0.07, wood)


def book(x, y, z, w, dp, h, col, angle=0):
    """Lying flat: boards, spine and a block of pages set back from them."""
    turn = lambda a, b: (x + a * cos(angle) - b * sin(angle), y + a * sin(angle) + b * cos(angle))
    with of("cloth"):
        for k in sides:
            box(x, y, z + k * h * 0.45, w, dp, h * 0.1, col, angle)
        box(*turn(-w * 0.48, 0), z, w * 0.05, dp, h, col, angle)
    with of("paper"):
        box(*turn(w * 0.005, 0), z, w * 0.94, dp * 0.93, h * 0.8, "e4d6b4", angle)


def chair():
    fit("medieval-wooden-chair", 1.32, axis=2, yaw=0, tint="b89a80", most=1900)
    end("Chair")


def furniture():
    chair()
    table()
    for x in (-0.86, 0.74):
        with of("bone"):
            turned(x, -0.15, 0.915, [(0.1, 0), (0.12, 0.012), (0.19, 0.03), (0.21, 0.038), (0.18, 0.034), (0.02, 0.022)], "e9e1cd", 24)
        with of("bark"):
            oval(x, -0.15, 0.97, 0.12, 0.09, 0.055, "b47a42")
        vase(x + 0.27, 0.18, 0.915, 0.2, jade)
    turned(0, 0.2, 0.915, [(0.06, 0), (0.07, 0.02), (0.02, 0.05), (0.018, 0.1), (0.07, 0.17), (0.075, 0.25), (0.066, 0.25), (0.06, 0.18), (0.01, 0.12)], brass, 18)
    turned(0, -0.16, 0.915, [(0.12, 0), (0.13, 0.015), (0.24, 0.07), (0.26, 0.095), (0.245, 0.092), (0.02, 0.03)], copper, 26)
    for i in range(9):
        with of("skin"):
            oval(0.13 * cos(i * 2.4), -0.16 + 0.1 * sin(i * 2.4), 0.98 + i * 0.012, 0.055, 0.055, 0.052, ["9c3a2a", "8a9a45", "c98f3f"][i % 3])
    with of("cloth"):
        panel([(-1.29, -0.12, 0.925), (1.29, -0.12, 0.925), (1.29, 0.16, 0.925), (-1.29, 0.16, 0.925)], wine, 0.004, 0.5)
    end("Supper")
    table()
    for i in range(8):
        x, y, h = -1.08 + i * 0.3, 0.14 * sin(i * 3), rng.uniform(0.2, 0.46)
        if i % 3 == 1:  # phials
            with of("glass"):
                turned(x, y, 0.915, [(0.05, 0), (0.09, 0.02), (0.1, 0.1), (0.04, 0.19), (0.03, 0.27), (0.04, 0.29)], ["4d9793", "a8663c", "6a2430"][i % 3], 18)
            turned(x, y, 1.2, [(0.028, 0), (0.03, 0.05), (0.01, 0.055)], oak, 12)
        else:
            vase(x, y, 0.915, h, glaze[i % 5])
    turned(0.2, -0.32, 0.915, [(0.09, 0), (0.1, 0.03), (0.07, 0.06), (0.13, 0.16), (0.12, 0.165), (0.03, 0.08)], lime, 20)  # mortar and pestle
    rod((0.18, -0.32, 0.99), (0.31, -0.3, 1.17), [0.03, 0.018], ivory, 12)
    end("Apothecary")
    table()
    for i in range(6):
        book(0.73, 0, 0.955 + 0.078 * i, 0.44 + 0.03 * (i % 3), 0.33, 0.07, binding[i], sin(i * 2) * 0.24)
    for s in sides:
        with of("paper"):
            rod((-0.96, s * 0.3, 0.98), (-0.1, s * 0.3, 0.98), 0.055, "dcc9a0", 18)
        with of("cloth"):
            rod((-0.6, s * 0.3, 0.98), (-0.5, s * 0.3, 0.98), 0.058, red, 18)
    with of("paper"):
        for k in sides:
            panel([(-0.53, -0.22, 0.925), (-0.53 + 0.36 * k, -0.2, 0.93), (-0.53 + 0.36 * k, 0.2, 0.93), (-0.53, 0.22, 0.925)], "eadcb9", 0.02, 0.2)
    turned(0.18, -0.24, 0.915, [(0.05, 0), (0.06, 0.01), (0.05, 0.07), (0.02, 0.085)], dark, 16)
    tube([(0.18, -0.24, 0.98), (0.21, -0.22, 1.12), (0.29, -0.2, 1.27)], [0.006, 0.03, 0.004], "d9d2c2", 8, stuff="cloth")
    end("Desk")
    table()
    arc(0, 0, 1.57, 0.53, 0.035, brass)
    arc(0, 0, 1.57, 0.12, 0.03, brass)
    for i in range(12):
        t = i * tau / 12
        rod((0, 0, 1.57), (0.53 * cos(t), 0, 1.57 + 0.53 * sin(t)), 0.012, brass)
        box(0.56 * cos(t), 0, 1.57 + 0.56 * sin(t), 0.06, 0.09, 0.06, brass, 0)
    for i in range(7):
        box(-1 + i * 0.13, -0.3, 0.94, 0.05, 0.24 - i * 0.02, 0.03, steel, 0.06 * (i % 3))
        rod((-1 + i * 0.13, -0.4, 0.94), (-1 + i * 0.13, -0.24, 0.94), 0.018, wood, 10)
    for s in sides:
        rod((0, 0, 1.57), (0.7 * s, 0.1, 0.92), 0.03, iron, 12)
        vase(s * 1, 0.24, 0.915, 0.36, glaze[s])
    end("Bench")


def shelves():
    for i in range(6):
        box(0, 0, 0.14 + i * 0.51, 2.24, 0.52, 0.05, oak)
        if i == 5:
            break
        x = -1.05
        while x < 0.98:
            w, h, dp = rng.uniform(0.06, 0.13), rng.uniform(0.27, 0.41), rng.uniform(0.28, 0.36)
            col = rng.choice(binding)
            if rng.random() < 0.1:
                x += 0.1
                continue
            with of("cloth"):
                z = 0.167 + i * 0.51 + h / 2
                box(x + w / 2, -0.03, z, w - 0.006, dp, h, col, 0, 0.012)
                for k in (-0.32, 0.32):
                    box(x + w / 2, -0.03 - dp / 2, z + k * h, w, 0.012, 0.014, "c49a4e", 0, 0)
            x += w
    for s in sides:
        box(s * 1.16, 0, 1.41, 0.1, 0.6, 2.82, wood)
        box(s * 1.16, -0.3, 1.41, 0.13, 0.04, 2.7, oak)
    box(0, 0, 2.76, 2.46, 0.62, 0.1, wood)
    box(0, 0.26, 1.4, 2.3, 0.03, 2.7, wood)
    end("Archive")
    for i in range(5):
        box(0, 0, 0.12 + i * 0.57, 2.36, 0.66, 0.06, oak)
        if i < 4:
            for j in range(5):
                h, x = rng.uniform(0.24, 0.42), j * 0.46 - 0.92 + rng.uniform(-0.05, 0.05)
                if (i + j) % 4 == 2:
                    with of("cloth"):  # a sack
                        turned(x, 0, 0.15 + i * 0.57, [(0.05, 0), (0.17, 0.02), (0.2, 0.14), (0.16, 0.26), (0.06, 0.31), (0.09, 0.36), (0.01, 0.35)], "b59b73", 18)
                else:
                    vase(x, rng.uniform(-0.08, 0.08), 0.15 + i * 0.57, h, rng.choice(glaze))
    for s in sides:
        box(s * 1.18, 0, 1.25, 0.11, 0.72, 2.5, wood)
    box(0, 0.32, 1.25, 2.3, 0.03, 2.4, wood)
    end("Pantry")


def masonry():
    k = 72
    rows = []
    for r, h in [(0.52, 0), (0.53, 0.03), (0.53, 0.15), (0.5, 0.18), (0.45, 0.2), (0.47, 0.26), (0.45, 0.33), (0.4, 0.36), (0.36, 0.4), (0.33, 0.44)]:
        rows.append([(r * cos(tau * i / k), r * sin(tau * i / k), h) for i in range(k)])
    for j in range(9):  # the shaft swells a little and is cut in twelve flutes
        t = j / 8
        r = 0.315 - 0.045 * t**1.6
        cut = 0.03 * min(1, 9 * t, 9 * (1 - t))
        rows.append([((r - cut * abs(cos(6 * tau * i / k)) ** 0.6) * cos(tau * i / k), (r - cut * abs(cos(6 * tau * i / k)) ** 0.6) * sin(tau * i / k), 0.48 + 3.08 * t) for i in range(k)])
    for r, h in [(0.3, 3.59), (0.34, 3.62), (0.34, 3.67), (0.3, 3.7), (0.33, 3.78), (0.42, 3.88), (0.46, 3.9)]:
        rows.append([(r * cos(tau * i / k), r * sin(tau * i / k), h) for i in range(k)])
    close_loft(rows, "efe6d2", stuff="stone")
    with of("stone"):
        box(0, 0, 3.95, 1.04, 1.04, 0.1, "efe6d2")
        for i in range(8):  # leaves under the abacus
            a = tau * i / 8
            e = V((cos(a), sin(a), 0))
            tube([e * 0.31 + U * 3.7, e * 0.39 + U * 3.82, e * 0.5 + U * 3.88, e * 0.47 + U * 3.8], [0.07, 0.065, 0.04, 0.015], "efe6d2", 10, True)
    end("Pillar")
    for i in range(19):
        t, u = i * pi / 19 + 0.006, (i + 1) * pi / 19 - 0.006
        out = 2.46 if i != 9 else 2.64
        face = 0.26 if i != 9 else 0.31
        rows = []
        for y in (-face, -face + 0.03, face - 0.03, face):
            e = 0.02 if abs(y) == face else 0
            rows.append([(r * cos(a), y, r * sin(a)) for r, a in [(2 + e, t + e / 2), (out / 2 + 1, t + e / 2), (out - e, t + e / 2), (out - e, (t + u) / 2), (out - e, u - e / 2), (out / 2 + 1, u - e / 2), (2 + e, u - e / 2), (2 + e, (t + u) / 2)]])
        close_loft(rows, ["efe6d2", "d8c6a6", "f2ead8"][i % 3] if i != 9 else "e2c48a", stuff="stone")
    for y in (-0.27, 0.27):
        tube([(1.985 * cos(pi * i / 40), y, 1.985 * sin(pi * i / 40)) for i in range(41)], 0.03, brass, 10, True)
    end("Voussoirs")


def metalwork():
    for j in range(14):
        a = tau * j / 14
        tube([V((cos(a) * r, sin(a) * r, z)) for r, z in [(0.25, 0.16), (0.35, 0.34), (0.385, 0.54), (0.35, 0.74), (0.25, 0.9)]], 0.011, brass, 6, True, curve=False)
    turned(0, 0, 0, [(0.03, 0), (0.07, 0.02), (0.05, 0.06), (0.2, 0.1), (0.29, 0.13), (0.3, 0.16), (0.27, 0.18)], brass, 24)
    turned(0, 0, 0.88, [(0.27, 0), (0.3, 0.02), (0.29, 0.05), (0.2, 0.09), (0.08, 0.12), (0.05, 0.15), (0.02, 0.16)], brass, 24)
    arc(0, 0, 0.54, 0.39, 0.012, brass, v=Y, n=28)
    end("Lattice")
    for s in sides:
        tube([(s * (0.56 + (0.36 - i * 0.0072) * sin(i * 0.216)), 0, 0.09 + (0.36 - i * 0.0072) * cos(i * 0.216)) for i in range(44)], [0.028 - i * 0.00035 for i in range(44)], brass, 9, True)
        oval(s * 0.56, 0, 0.09, 0.05, 0.03, 0.05, brass)
        tube([(0, 0, 0.02), (0.24 * s, 0, 0.3), (0.56 * s, 0, 0.45)], [0.03, 0.022, 0.014], brass, 9, True)
        rod((0, 0, -0.07), (0.96 * s, 0, -0.07), 0.024, brass, 10)
        oval(0.96 * s, 0, -0.07, 0.045, 0.045, 0.045, brass)
        tube([(0.2 * s, 0, -0.07), (0.3 * s, 0, -0.2), (0.44 * s, 0, -0.2), (0.48 * s, 0, -0.12)], [0.016, 0.018, 0.014, 0.006], brass, 8, True)
    for i in range(12):
        t = i * tau / 12
        rod((0.13 * cos(t), 0, 0.05 + 0.13 * sin(t)), (0.3 * cos(t), 0, 0.05 + 0.3 * sin(t)), [0.028, 0.004], brass, 8)
    arc(0, 0, 0.05, 0.13, 0.024, brass, n=28)
    oval(0, 0, 0.05, 0.09, 0.03, 0.09, brass)
    end("Filigree")
    # A made wheel: turned hub, tapering spokes, ash felloes and an iron tyre.
    for i in range(12):
        t = i * tau / 12
        e = V((cos(t), 0, sin(t)))
        rod(e * 0.13, e * 0.92, [0.045, 0.03], oak, 12)
    arc(0, 0, 0, 0.96, 0.062, wood, n=64)
    rows = [[(r * cos(tau * i / 64), y, r * sin(tau * i / 64)) for i in range(64)] for y, r in [(-0.09, 1.02), (-0.09, 1.06), (-0.07, 1.075), (0.07, 1.075), (0.09, 1.06), (0.09, 1.02)]]
    close_loft(rows, iron, False)
    for y, r in [(-0.13, 0.1), (0.13, 0.1)]:
        arc(0, y, 0, r + 0.06, 0.018, iron, n=28)
    rows = [[(r * cos(tau * i / 28), y, r * sin(tau * i / 28)) for i in range(28)] for y, r in [(-0.22, 0.05), (-0.22, 0.09), (-0.17, 0.12), (-0.08, 0.17), (0.08, 0.17), (0.17, 0.12), (0.22, 0.09), (0.22, 0.05)]]
    close_loft(rows, wood)
    end("Wheel")


def trades():
    for mark, name in enumerate(["Codex", "Cog", "Broth", "Remedy"]):
        with of("paint"):
            rows = [[(r * cos(tau * i / 64), y, r * sin(tau * i / 64)) for i in range(64)] for y, r in [(-0.05, 0.02), (-0.05, 0.6), (-0.04, 0.65), (0.04, 0.65), (0.05, 0.6), (0.05, 0.02)]]
            close_loft(rows, "1f2a33")
        for s in sides:
            y = s * 0.055
            arc(0, y, 0, 0.63, 0.036, brass)
            arc(0, y, 0, 0.53, 0.01, gold)
            if mark == 0:  # an open book
                for u in sides:
                    for k, col in ((0.02, wine), (0, "eadcb9")):
                        g = 0.41 + k
                        pts = lambda t, z: (u * t * g, y + s * (0.045 * sin(t * pi * 0.9) + 0.012 - k), z * (0.25 + k) - 0.05 * sin(t * pi))
                        n = 10
                        shape([pts(i / n, z) for z in (-1, 1) for i in range(n + 1)], [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], col, True, stuff="paper")
                    for j in range(5):
                        rod((u * 0.09, y + s * 0.056, 0.15 - 0.075 * j), (u * 0.31, y + s * 0.056, 0.13 - 0.075 * j), 0.007, dark, 6, stuff="paint")
            if mark == 1:
                for j in range(10):
                    a = j * tau / 10
                    e = V((sin(a), 0, cos(a)))
                    rod(e * 0.3 + Y * y, e * 0.45 + Y * y, [0.075, 0.05], brass, 12)
                arc(0, y, 0, 0.29, 0.055, brass)
                arc(0, y, 0, 0.11, 0.04, brass)
                for j in range(5):
                    a = j * tau / 5
                    rod((0.1 * sin(a), y, 0.1 * cos(a)), (0.29 * sin(a), y, 0.29 * cos(a)), 0.026, brass, 10)
            if mark == 2:
                turned(0, y * 1.7, -0.3, [(0.1, 0), (0.12, 0.02), (0.1, 0.04), (0.24, 0.12), (0.31, 0.24), (0.32, 0.27), (0.29, 0.27), (0.02, 0.2)], copper, 36)
                for j in (-1, 0, 1):
                    tube([(0.14 * j + 0.04 * sin(1.1 * i), y * 1.8, 0.04 + 0.055 * i) for i in range(7)], [0.02, 0.022, 0.02, 0.018, 0.014, 0.01, 0.005], "e9e1cd", 9, True, stuff="paper")
            if mark == 3:
                with of("glass"):
                    turned(0, y * 1.8, -0.34, [(0.1, 0), (0.22, 0.02), (0.27, 0.12), (0.24, 0.24), (0.12, 0.36), (0.09, 0.44), (0.09, 0.58)], jade, 36)
                turned(0, y * 1.8, 0.23, [(0.12, 0), (0.13, 0.03), (0.09, 0.05), (0.07, 0.12), (0.01, 0.13)], gold, 24)
                with of("bone"):
                    box(0, y * 6.5, -0.15, 0.24, 0.02, 0.07, "efe6d2")
                    box(0, y * 6.5, -0.15, 0.07, 0.02, 0.24, "efe6d2")
        end(name)


def green():
    for name, cols in [("Orchard", ["45643a", "587a42", "6f8d4a", "87a052", "3c5733"]), ("Maple", ["9c3a2a", "c25a2f", "d9893d", "7d2a22", "b5452e"])]:
        bark = "4c382c" if name == "Orchard" else "46302a"
        top = V((0.12, 0.05, 2.5))
        tube([(0, 0, -0.5), (0, 0, 0.1), (0.14, -0.05, 1.3), top - U * 0.35, top, top + U * 0.3], [0.42, 0.37, 0.27, 0.25, 0.17, 0.03], bark, 16, True, stuff="bark", knots=0.14)
        roots(0, 0, 0, 0.4, bark, 6, 0.95)
        inside = lambda p, r: p.xy.length + r < 3.6 and 1.7 < p.z and p.z + r < 7.15
        for i in range(5):
            a = tau * i / 5 + rng.uniform(-0.3, 0.3)
            out = 0.95 if i < 4 else 0.12
            grow(top - U * 0.22 * (i % 3), V((cos(a) * out, sin(a) * out, 0.62 + 0.4 * (i == 4))).normalized(), 1.55, 0.13, 3 if i == 4 else 2, bark, cols, 58, 0.25, spread=0.66, keep=inside, reach=0.72)
        end(name)
    for i in range(20):
        a = i * 2.4
        q = 0.1 + 0.42 * (i / 20) ** 0.5
        foot = V((cos(a) * q * 0.55, sin(a) * q * 0.5, 0))
        head = V((cos(a) * q * 1.15, sin(a) * q, rng.uniform(0.3, 0.66)))
        tube([foot, foot.lerp(head, 0.5) + U * 0.05, head], [0.008, 0.007, 0.005], "4b6b38", 5, stuff="leaves", curve=False)
        for k in range(5):
            e = V((cos(a + k * 1.9), sin(a + k * 1.9), 0.7))
            d.leaf(foot.lerp(head, 0.08 + 0.15 * k), e, 0.2, rng.choice(["3f6233", "587a42", "6f8d4a"]))
        col = ["d9893d", "b5343a", "efe6d2", "e6c065", "c96a86"][i % 5]
        up = (head - foot).normalized() + V((rng.gauss(0, 0.3), rng.gauss(0, 0.3), 0))
        up.normalize()
        s = up.orthogonal().normalized()
        t = up.cross(s)
        for ring, (n, l, lift) in enumerate([(7, 0.085, 0.3), (6, 0.055, 0.9)]):
            for k in range(n):
                g = tau * (k + 0.5 * ring) / n
                e = s * cos(g) + t * sin(g)
                w = up.cross(e) * l * 0.36
                m, tip = head + e * l * 0.6 + up * l * lift * 0.7, head + e * l + up * l * lift
                shape([head, m - w, tip, m + w], [(0, 1, 2), (0, 2, 3)], col, True, [(0.5, 0.01), (0.99, 0.45), (0.5, 0.99), (0.5, 0.01), (0.5, 0.99), (0.01, 0.45)], "leaves")
        with of("bark"):
            oval(*(head + up * 0.012), 0.02, 0.02, 0.014, "c89a3c", 6, 4)
    end("Wildflowers")
    for j in range(11):
        x = (j - 5) * 0.19
        drop = rng.uniform(0.8, 2.2)
        line = [V((x + 0.08 * sin(i * 0.9 + j), -0.03 - 0.02 * sin(i * 1.7 + j), -drop * i / 9)) for i in range(10)]
        tube(line, [0.012 - 0.0009 * i for i in range(10)], "4c4a2c", 5, stuff="bark", curve=False)
        for i in range(int(drop * 17)):
            p = line[0].lerp(line[-1], rng.random()) + X * rng.uniform(-0.1, 0.1) - Y * 0.03
            d.leaf(p, V((rng.uniform(-1, 1), -0.7, -0.6)), rng.uniform(0.1, 0.19), rng.choice(["33502c", "45643a", "5b7a40", "7a8c48"]))
    end("Ivy")


def beasts():
    fit("elk-bull", 3.05, (0.15, 0, 0), most=9000)
    end("Stag")
    fit("highland-cow", 3.6, (0.1, 0, 0), tint="a8a6a4", most=9000)
    # A travelling cabin with its cloth, girths and lamps.
    for s in sides:
        panel([(-1.05, s * 0.5, 2.03), (0.85, s * 0.5, 2.03), (0.85, s * 0.78, 1.2), (-1.05, s * 0.78, 1.2)], wine, 0.02 * s, 0.3)
        for i in range(19):
            rod((-1.05 + i * 0.105, s * 0.785, 1.21), (-1.05 + i * 0.105, s * 0.79, 1.08), [0.014, 0.022], "c99a4c", 6, stuff="cloth")
    box(-0.1, 0, 2.08, 1.95, 1.2, 0.09, wood)
    for s in sides:
        for x in (-0.95, -0.38, 0.18, 0.75):
            box(x, s * 0.5, 2.48, 0.07, 0.07, 0.74, wood)
        box(-0.1, s * 0.5, 2.24, 1.7, 0.045, 0.26, oak)
        for i in range(3):
            box(-0.665 + i * 0.565, s * 0.49, 2.58, 0.46, 0.02, 0.42, "!ffd68a")
            box(-0.665 + i * 0.565, s * 0.51, 2.58, 0.02, 0.02, 0.42, wood)
    for x in (-0.95, 0.75):
        box(x, 0, 2.48, 0.05, 1, 0.74, oak)
    for s in sides:
        for i in range(5):  # shingles in courses
            y, z = s * (0.68 - i * 0.14), 2.86 + i * 0.1
            with of("wood"):
                box(-0.1, y, z, 2.05, 0.2, 0.035, ["5b4335", "664b3a"][i % 2])
    box(-0.1, 0, 3.33, 2.1, 0.14, 0.09, wood)
    end("Carrier")
    fit("whale-skeleton", 6.8, (0.9, 0, 0.95), most=15000)
    end("Fossil")
    fit("giant-manta-ray", 7.4, (-0.5, 0, -0.5), most=9000, tint="b9c4e4")
    end("Ray")
    fit("humpback-whale", 8.1, (-0.5, 0, -1.6), most=11000)
    end("Whale")
    with of("cloth"):
        fit("red-fox", 3.7, (-0.7, 0, -1.3), -pi / 2, most=7000, tint="15131a", stuff="cloth")
        for j in range(9):
            tail = [(1 + (0.67 + j * 0.36) * t + 0.14 * sin(t * 6), (j - 4) * 0.02, 0.1 + (0.94 - j * 0.25) * t + 1.09 * sin(t * pi) + 0.21 * sin(t * 9)) for t in (i / 24 for i in range(25))]
            tube(tail, [0.035 + 0.15 * sin(pi * (i / 24) ** 1.4) for i in range(25)], "15131a", 14, True)
    end("Fox")


def vessels():
    fit("arabian-dhow", 6, (0, 0, 0), most=11000)
    end("Dhow")
    fit("black-steam-locomotive", 10.2, (0, 0, 0), most=20000)
    end("Locomotive")
    n = 24
    pt = lambda i, j: (i / n - 0.5, j / n * 0.5, 0.19 * i / n - 0.13 * sin(i / n * pi) + 0.012 * cos(j / n * pi) + 0.006 * sin(i * 1.3 + j * 0.7))
    shape([pt(i, j) for j in range(n + 1) for i in range(n + 1)], [(a, a + 1, a + n + 2, a + n + 1) for j in range(n) for a in range(j * (n + 1), j * (n + 1) + n)], "efe6d2", True, None, "cloth")
    end("Sail")
    fit("medieval-wooden-barrel", 1.3, axis=2, yaw=0, most=2200)
    end("Barrel")
    fit("medieval-wooden-throne", 4.6, axis=2, yaw=0, most=9000)
    end("Throne")


def wonders():
    fit("japanese-oni-mask", 10.6, (0, 0, -4.9), 0, 2, most=16000, stuff="iron", tint="5a4a48")
    end("Votive")
    fit("open-palm-hand", 14, (0, 0, -1.5), 0, 2, most=16000, stuff="stone", tint="b8a68c")
    end("Hand")
    # A shell cut through: a coil that widens as it turns, with its chamber walls.
    turn = lambda k: V((0.29 * math.exp(k * 0.041) * cos(k * 0.22), 0, 0.29 * math.exp(k * 0.041) * sin(k * 0.22)))
    with of("bone"):
        tube([turn(k / 2) for k in range(145)], [0.05 + 0.0021 * k + 0.000035 * k * k + 0.0006 * k * abs(sin(k * 0.55)) for k in range(145)], "e2c8a4", 20, True, curve=False)
    end("Nautilus")
    # Two old trunks that grew into one another over the path.
    for s in sides:
        line = [V((s * 8.3, 0.3, -0.6)), V((s * 7.9, 0.2, 1.4)), V((s * 7.1, -0.1, 5)), V((s * 5.9, 0.1, 8)), V((s * 3.6, 0.1 * s, 9.9)), V((s * 1.2, 0.35 * s, 10.7)), V((-s * 1.4, 0.45 * s, 10.5)), V((-s * 3.4, 0.5 * s, 10.3))]
        tube(line, [1.0, 0.82, 0.62, 0.54, 0.44, 0.34, 0.24, 0.05], "4c382c", 18, True, stuff="bark", knots=0.16)
        roots(s * 8.1, 0.25, 0, 0.8, "4c382c", 7, 1.9)
        for at, out in [((s * 7.0, 0, 5.4), (s * 0.8, 0.5, 0.5)), ((s * 5.6, 0, 8.3), (s * 0.5, -0.5, 0.8)), ((s * 2.8, 0, 10.2), (0.2, 0.4, 0.9)), ((s * 4.4, 0, 9.4), (-0.1, 0.6, 0.6))]:
            grow(V(at), V(out).normalized(), 1.3, 0.15, 1, "4c382c", ["45643a", "587a42", "6f8d4a"], 60, 0.25, spread=0.7, reach=0.7)
    end("Bough")
    # A kite of oiled silk on split cane, bowed by its own line, with knots of ribbon down the tail.
    skin = lambda u, v: V((u, 0.24 * u * u + 0.05 * v * v, v))
    rim = [(0, 1.7), (1.35, 0.55), (0, -1.9), (-1.35, 0.55)]
    for i in range(4):
        (a, b), (c, e) = rim[i], rim[(i + 1) % 4]
        n = 8
        rows, faces = [], []
        for j in range(n + 1):
            for k in range(n + 1 - j):
                u, v = (a * j + c * k) / n, 0.55 * (n - j - k) / n + (b * j + e * k) / n
                rows.append(skin(u, v) + Y * 0.05 * sin(pi * min(1, (j + k) / n)))
        row = lambda j: sum(n + 1 - q for q in range(j))
        for j in range(n):
            for k in range(n - j):
                faces.append((row(j) + k, row(j) + k + 1, row(j + 1) + k))
                if k < n - j - 1:
                    faces.append((row(j) + k + 1, row(j + 1) + k + 1, row(j + 1) + k))
        shape(rows, faces, ["f4e8d2", "c9b48e"][i % 2], True, None, "cloth")
        tube([skin(a + (c - a) * q / 8, b + (e - b) * q / 8) for q in range(9)], 0.02, "f4e8d2", 6, True, stuff="cloth", curve=False)
    with of("wood"):
        tube([skin(0, 1.75 - q * 0.46) - Y * 0.03 for q in range(9)], 0.026, oak, 8, True, curve=False)
        tube([skin(-1.38 + q * 0.23, 0.55) - Y * 0.03 for q in range(13)], 0.024, oak, 8, True, curve=False)
    tail = lambda t: V((0.3 * sin(t * 1.7), 0.2 + 0.25 * sin(t * 1.1), -1.9 - t))
    tube([tail(q * 0.2) for q in range(27)], 0.016, "f4e8d2", 6, True, stuff="cloth", curve=False)
    for q in range(1, 8):
        p = tail(q * 0.7)
        for k in sides:
            panel([p, p + V((0.34 * k, 0.05, 0.13)), p + V((0.38 * k, 0.08, -0.12)), p + V((0.02 * k, 0, -0.03))], ["f4e8d2", "c9b48e"][q % 2], 0.05, 0.1, "cloth")
    end("Kite")
    for name, cap in [("Toadstool", "2f5f56"), ("Toadstool Russet", "8a5238")]:
        mushroom(0, 0, 6, plasma, cap, 1)
        end(name)


furniture()
shelves()
masonry()
metalwork()
trades()
green()
beasts()
vessels()
wonders()
bpy.ops.export_scene.gltf(
    filepath=str(d.DEST / "Craft.glb"), export_format="GLB", export_vertex_color="ACTIVE", export_all_vertex_colors=False,
    export_animations=False, export_texcoords=True, export_image_format="AUTO", export_yup=True,
)
