"""Wisp: floating elemental core — a white-hot heart inside a caged corona, two counter-rotating
rings of fractured crystal shards on their own bones, and trailing energy tendrils."""
import math
import numpy as np
from mathutils import Vector, Matrix
from lib import core, kit, mats, hover
from lib.build import Spec

V = Vector
CORE = (0, 0.0, 1.0)


def shard(name, c, d, L, r, seed):
    """elongated faceted crystal (bi-pyramid) pointing along d."""
    rng = np.random.default_rng(seed)
    ob = core.ico(name, 1.0, (0, 0, 0), sub=0)
    for v in ob.data.vertices:
        v.co.z *= L / 2
        v.co.x *= r * rng.uniform(0.8, 1.2)
        v.co.y *= r * rng.uniform(0.8, 1.2)
    q = V((0, 0, 1)).rotation_difference(V(d).normalized())
    ob.matrix_world = Matrix.Translation(V(c)) @ q.to_matrix().to_4x4()
    core.apply_transform(ob)
    core.shade(ob, False)
    return ob


def build(oath=None):
    S = Spec("wisp", oath)
    S.height = 1.6
    S.clay = None
    S.extra["core"] = CORE
    crystal = mats.surface("crystal", "hi_crystal")
    stone = mats.surface("stone", "hi_stone", cells=6.0)
    glow = mats.surface("glow", "hi_glow")
    S.tint = {"body": "#3a3e4a", "secondary": "#5a6070", "accent": "#a8acb8", "glow": "#c8b8ff"}
    c = V(CORE)
    shards = []
    for i in range(10):
        ring = "orbit_a" if i < 6 else "orbit_b"
        n = 6 if i < 6 else 4
        k = i if i < 6 else i - 6
        a = 2 * math.pi * k / n + (0.3 if ring == "orbit_b" else 0)
        rr = 0.42 if ring == "orbit_a" else 0.30
        z = (0.06 * math.sin(a * 2)) if ring == "orbit_a" else (0.30 if k % 2 == 0 else -0.30)
        pos = c + V((math.cos(a) * rr, math.sin(a) * rr, z))
        shards.append((f"shard{i + 1}", tuple(pos), ring))
        d = (pos - c).normalized() + V((0, 0, 0.6 if ring == "orbit_b" and z > 0 else -0.6 if ring == "orbit_b" else 0.25))
        S.part(shard(f"sh{i}", pos, d, 0.30 if ring == "orbit_a" else 0.24, 0.06, i), f"shard{i + 1}",
               "accent" if i % 3 else "body", crystal if i % 3 else stone)
    # core: a small white-hot heart inside a lattice of light, wrapped by an orange-peel shell of
    # dark plates whose gaps glow, inside two tilted orbit bands
    S.part(core.ico("heart", 0.11, c, sub=3), "core", "glow", glow)
    for j in range(6):                      # light lattice: meridian arcs + equator
        a = math.pi * j / 6
        S.part(core.torus(f"mer{j}", 0.165, 0.008, c, rot=(math.pi / 2, 0, a), major=28, minor=4), "core", "glow", glow)
    S.part(core.torus("equ", 0.165, 0.009, c, major=28, minor=4), "core", "glow", glow)

    def peel(name, a0, a1, lat0, lat1, r, tilt, thick=0.012, nu=6, nv=7):
        rows = []
        for i in range(nv):
            la = math.radians(lat0 + (lat1 - lat0) * i / (nv - 1))
            row = []
            for k in range(nu):
                lo = math.radians(a0 + (a1 - a0) * k / (nu - 1))
                p = V((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))) * r
                row.append(p)
            rows.append(row)
        ob = core.grid_strip(name, rows, thick)
        ob.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(tilt, 4, "X")
        core.apply_transform(ob)
        return ob
    for k in range(5):                      # five crystal shell plates with wide glowing gaps
        a0 = 72 * k + 14
        S.part(peel(f"peel{k}", a0, a0 + 44, -58, 58, 0.215, 0.35, nu=5), "core", "body", stone)
        S.part(peel(f"peelc{k}", a0 + 52, a0 + 64, -30, 30, 0.205, 0.35, nu=3, nv=4), "core", "accent", crystal)
    for j, (R, rr, rx, ry) in enumerate(((0.30, 0.012, 60, 35), (0.34, 0.010, -40, 70))):
        S.part(core.torus(f"band{j}", R, rr, c, rot=(math.radians(rx), math.radians(ry), 0), major=40, minor=5), "core",
               "secondary", stone)
    # crown of flame tongues licking upward off the shell
    for k in range(5):
        a = 2 * math.pi * k / 5 + 0.3
        base = c + V((math.cos(a) * 0.07, math.sin(a) * 0.07, 0.17))
        pts = core.bezier_pts(base, base + V((math.cos(a) * 0.06, math.sin(a) * 0.06, 0.10)),
                              base + V((-math.sin(a) * 0.05, math.cos(a) * 0.05, 0.22 + 0.04 * (k % 2))), None, 6)
        S.part(core.horn(f"flame{k}", pts, [0.035, 0.03, 0.024, 0.016, 0.008, 0.001], segs=5, flat=0.35, twist=0.5), "core",
               "glow", glow)
    # trailing wisps: each tendril chain carries a broad twisting ribbon and a thin strand that
    # curl apart toward the tips
    tendrils = []
    for i in range(5):
        a = 2 * math.pi * i / 5
        base = c + V((math.cos(a) * 0.10, math.sin(a) * 0.10, -0.14))
        pts = [base + V((math.cos(a) * 0.07 * k, math.sin(a) * 0.07 * k - 0.07 * k * k * 0.5, -0.15 * k)) for k in range(4)]
        tendrils.append((f"tend{i}", pts))
        names = [f"tend{i}_{k + 1}" for k in range(3)]
        zs = [p.z for p in pts]

        def wfn(co, zs=zs, names=names):
            for k in range(3):
                if co.z >= zs[k + 1] - 1e-4:
                    f = (zs[k] - co.z) / (zs[k] - zs[k + 1] + 1e-9)
                    f = min(max(f, 0), 1)
                    nb = names[min(k + 1, 2)]
                    return {names[k]: 1 - 0.5 * f, nb: 0.5 * f} if nb != names[k] else {names[k]: 1.0}
            return {names[2]: 1.0}
        side = V((-math.sin(a), math.cos(a), 0))
        for m_, (off, wid, ln, tw) in enumerate(((0.0, 0.06, 1.0, 1.6), (0.045, 0.022, 1.12, -2.2))):
            p0, p1, p2, p3 = [p + side * off * (1 + k) * (1 if m_ else 0) for k, p in enumerate(pts)]
            p3 = p2 + (p3 - p2) * ln
            curl = 1 if i % 2 else -1
            dense = core.bezier_pts(p0, p1 + side * 0.10 * curl, p2 - side * 0.14 * curl, p3 + side * 0.06 * curl, 10)
            rad = [wid * (1.2 - u / 9) ** 1.2 + 0.002 for u in range(10)]
            ob = core.horn(f"tendm{i}{m_}", dense, rad, segs=6, flat=0.28 if m_ == 0 else 0.8, twist=tw / 10)
            S.part(ob, wfn, "glow", glow)
    S.bones = hover.wisp_skeleton(CORE, shards, tendrils)
    S.legs = []
    S.loc_bones = ["hips"] + [n for n, *_ in shards]
    S.glow_strength = 5.0
    S.clip_fn = lambda ctx: hover.clips_wisp(ctx, {}, shards, tendrils)
    return S
