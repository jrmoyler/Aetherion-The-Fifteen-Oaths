"""Treant: 3.6 m root-and-bark behemoth — gnarled trunk torso, branch arms ending in twig talons,
root-splayed feet, a carved bark face with amber-lit hollows, a crown of dead branches and moss."""
import math
import numpy as np
from mathutils import Vector
from lib import core, kit, mats, biped
from lib.sdf import Clay, rot_to, smin, smax
import bmesh
import bpy
from lib.build import Spec

V = Vector
J = dict(hips=(0, 0.0, 1.45), spine1=(0, 0.02, 1.80), spine2=(0, 0.06, 2.25), neck=(0, 0.22, 2.70), head=(0, 0.28, 2.78),
         head_top=(0, 0.32, 3.15), clav=(0.2, 0.08, 2.55), shoulder=(0.70, 0.05, 2.60), elbow=(0.95, 0.18, 1.90),
         wrist=(0.98, 0.38, 1.22), hand=(0.98, 0.50, 0.85),
         hip=(0.35, 0.0, 1.35), knee=(0.44, 0.16, 0.80), ankle=(0.46, -0.02, 0.26), ball=(0.46, 0.30, 0.08), toe=(0.46, 0.55, 0.03))


def strands(c, a, b, n, rb, rs, twist=1.5, k=0.025, seed=0, m=7, taper=0.75, fill=0.62):
    """bundle of twisting root strands from a to b (reads as braided wood/roots)."""
    rng = np.random.default_rng(seed)
    a, b = V(a), V(b)
    ax = (b - a).normalized()
    e1 = ax.cross(V((0, 0, 1)) if abs(ax.z) < 0.9 else V((1, 0, 0))).normalized()
    e2 = ax.cross(e1)
    c.cone(tuple(a), tuple(b), rb * fill, rb * fill * taper, k=k * 2)
    for i in range(n):
        a0 = 2 * math.pi * i / n + rng.uniform(-0.3, 0.3)
        jit = rng.uniform(0.85, 1.15, m)
        pts, rad = [], []
        for j in range(m):
            u = j / (m - 1)
            R = rb * (1 - (1 - taper) * u) * jit[j]
            ang = a0 + twist * u
            p = a.lerp(b, u) + (e1 * math.cos(ang) + e2 * math.sin(ang)) * R * 0.78
            pts.append(tuple(p)); rad.append(rs * (1 - (1 - taper) * u) * rng.uniform(0.85, 1.15))
        c.chain(pts, rad, k=k)


def clay():
    c = Clay()
    # torso: braided trunk from pelvis to shoulder girdle + burls
    strands(c, (0, 0.0, 1.25), (0, 0.10, 2.60), 11, 0.46, 0.13, twist=1.2, seed=1, taper=1.15, fill=0.7)
    c.ell((0, 0.10, 2.48), (0.56, 0.32, 0.22), k=0.08)                       # shoulder girdle
    c.ell((0.24, 0.32, 2.12), (0.13, 0.08, 0.16), k=0.05, mirror=True)       # chest burls
    c.ell((0, -0.28, 2.32), (0.26, 0.16, 0.34), k=0.08)                      # back hump
    strands(c, (0, 0.12, 2.50), (0, 0.27, 2.80), 6, 0.20, 0.07, twist=0.8, seed=2)
    c.ell((0, 0.32, 2.88), (0.22, 0.21, 0.28), k=0.05)                       # head
    c.ell((0, 0.46, 2.99), (0.20, 0.08, 0.06), k=0.04)                       # brow ridge
    c.ell((0, 0.50, 2.80), (0.05, 0.06, 0.12), k=0.04)                       # nose ridge
    c.add("sphere", k=0.03, op="sub", c=(0.09, 0.50, 2.90), r=0.06, mirror=True)   # eye hollows
    c.add("ellipsoid", k=0.03, op="sub", c=(0, 0.52, 2.68), r=(0.10, 0.06, 0.05))  # mouth hollow
    for g in (1, -1):
        X = V((g, 1, 1))
        strands(c, V(J["clav"]) * X, V(J["shoulder"]) * X, 5, 0.22, 0.09, twist=0.8, seed=3 + g)
        strands(c, V(J["shoulder"]) * X, V(J["elbow"]) * X, 5, 0.19, 0.075, twist=1.4, seed=5 + g)
        c.add("sphere", k=0.05, c=tuple(V(J["elbow"]) * X), r=0.16)
        strands(c, V(J["elbow"]) * X, V(J["wrist"]) * X, 5, 0.15, 0.06, twist=-1.4, seed=7 + g)
        strands(c, V(J["wrist"]) * X, V(J["hand"]) * X, 4, 0.11, 0.045, twist=0.8, seed=9 + g)
        strands(c, V(J["hip"]) * X, V(J["knee"]) * X, 6, 0.24, 0.09, twist=1.2, seed=11 + g)
        c.add("sphere", k=0.05, c=tuple(V(J["knee"]) * X), r=0.19)
        strands(c, V(J["knee"]) * X, V(J["ankle"]) * X, 6, 0.19, 0.075, twist=-1.0, seed=13 + g)
        # root feet: splayed root toes
        for dx, dy, L in ((-0.20, 0.30, 0.42), (0.0, 0.42, 0.46), (0.22, 0.30, 0.40), (0.05, -0.32, 0.34)):
            a = V(J["ankle"]) * X + V((0, 0, -0.06))
            b = V(((J["ankle"][0] + dx) * g, J["ankle"][1] + dy, 0.03))
            mid = a.lerp(b, 0.5) + V((0, 0, 0.06))
            c.chain([tuple(a), tuple(mid), tuple(b)], [0.11, 0.08, 0.03], k=0.05)
    c.lumps(0.006, 20.0, seed=42, n=12)
    return c


def field(c, P):
    """signed distance of the clay (without surface lumps) at points P (n, 3)"""
    F = np.full(len(P), 0.25)
    for pr in c.prims:
        d = pr.dist(P)
        if pr.op == "add":
            F = smin(F, d, pr.k)
        elif pr.op == "sub":
            F = smax(F, -d, pr.k)
        else:
            F = smax(F, d, pr.k)
    return F


def project(c, axis_pt, d, rmax=0.9, n=180):
    """surface exit point marching outward from axis_pt along d (the limb's own surface, never a
    neighbouring limb further out)"""
    d = np.asarray(d, float)
    d = d / np.linalg.norm(d)
    ts = np.linspace(0.0, rmax, n)
    P = np.asarray(axis_pt, float)[None, :] + ts[:, None] * d[None, :]
    F = field(c, P)
    out = np.nonzero(F > 0)[0]
    t = ts[out[0]] if len(out) else 0.0
    return V(tuple(np.asarray(axis_pt) + d * t))


def ridge(name, pts, outs, w, h):
    """bark ridge: lofted diamond section along pts, apex pushed out along outs, tapering ends"""
    bm = bmesh.new()
    rings = []
    n = len(pts)
    for i, (p, o) in enumerate(zip(pts, outs)):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        o = (o - t * o.dot(t)).normalized()
        b = t.cross(o).normalized()
        k = math.sin(math.pi * (i + 0.5) / n) ** 0.6
        ring = [p - b * w * k - o * 0.02, p + o * h * k, p + b * w * k - o * 0.02, p - o * h * 0.6]
        rings.append([bm.verts.new(q) for q in ring])
    for i in range(n - 1):
        for j in range(4):
            a, b_ = rings[i][j], rings[i][(j + 1) % 4]
            bm.faces.new((a, b_, rings[i + 1][(j + 1) % 4], rings[i + 1][j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = core.link(bpy.data.objects.new(name, me))
    core.shade(ob, True, 40)
    return ob


def bark(S, c, mat, prefix, bone, a_pt, b_pt, n, seed, angles=None, twist=0.0, w=0.045, h=0.05, u0=0.06, u1=0.94,
         skip=None):
    """n vertical bark ridges spread around the limb/trunk segment a_pt -> b_pt, projected onto
    the clay surface and staggered in length so they read as split, furrowed bark"""
    rng = np.random.default_rng(seed)
    a_pt, b_pt = V(a_pt), V(b_pt)
    ax = (b_pt - a_pt).normalized()
    e1 = ax.cross(V((0, 0, 1)) if abs(ax.z) < 0.9 else V((1, 0, 0))).normalized()
    e2 = ax.cross(e1)
    for i in range(n):
        th = (angles[i] if angles else 2 * math.pi * i / n) + rng.uniform(-0.12, 0.12)
        if skip and skip(th):
            continue
        lo = u0 + rng.uniform(0, 0.18)
        hi = u1 - rng.uniform(0, 0.18)
        pts, outs = [], []
        for k in range(4):
            u = lo + (hi - lo) * k / 3
            ang = th + twist * u
            o = e1 * math.cos(ang) + e2 * math.sin(ang)
            base = a_pt.lerp(b_pt, u)
            sp = project(c, tuple(base), tuple(o))
            pts.append(sp)
            outs.append(o)
        S.part(ridge(f"{prefix}{i}", pts, outs, w * rng.uniform(0.8, 1.2), h * rng.uniform(0.8, 1.3)), bone, "body", mat)


def build(oath=None):
    S = Spec("treant", oath)
    S.height = 3.6
    S.clay = clay()
    S.voxel = 0.014
    S.low_tris = 7000
    S.surface = mats.surface("bark", "hi_bark", scale=0.5)
    branch_m = mats.surface("bark", "hi_branch", scale=1.2)
    moss_m = mats.surface("moss", "hi_moss")
    glow = mats.surface("glow", "hi_glow")
    S.tint = {"body": "#4a3a28", "secondary": "#4a5a2a", "accent": "#5a4632", "glow": "#ffc04a"}
    for s, g in biped.SIDES:
        Xs = V((g, 1, 1))
        # twig talons
        for k in range(4):
            a = (k - 1.5) * 0.35
            base = V((0.98 * g + math.sin(a) * 0.06 * g, 0.52, 0.86))
            S.part(kit.branch(f"tal{s}{k}", base, (math.sin(a) * 0.4 * g, 0.5, -1.0), 0.45, 0.045, depth=1, seed=k + 5 * (g > 0), kids=1, spread=0.4),
                   f"hand_{s}", "body", branch_m)
        S.part(kit.eye(f"eye{s}", (0.09 * g, 0.50, 2.90), 0.035), "head", "glow", glow)
        # shoulder branches
        S.part(kit.branch(f"shb{s}", V((0.62 * g, -0.05, 2.78)), (0.5 * g, -0.4, 1.0), 0.9, 0.08, depth=2, seed=11 + (g > 0), kids=2),
               f"clav_{s}", "body", branch_m)
        # moss on shoulders and forearms
        for j, (p, bn) in enumerate(((V((0.55 * g, 0.05, 2.78)), f"clav_{s}"), (V((0.98 * g, 0.20, 1.60)), f"forearm_{s}"),
                                     (V((0.42 * g, 0.22, 0.95)), f"shin_{s}"))):
            S.part(core.ico(f"moss{s}{j}", 0.17, p, sub=2, scale=(1.3, 1.0, 0.55), jitter=0.3, seed=j + 3), bn, "secondary", moss_m)
    # crown of dead branches on the head
    for k in range(5):
        a = math.radians(-70 + 35 * k)
        S.part(kit.branch(f"crown{k}", V((math.sin(a) * 0.14, 0.24 - 0.05 * abs(math.sin(a)), 3.08)), (math.sin(a) * 0.8, -0.3, 1.0),
                          0.75 - 0.1 * abs(k - 2), 0.06, depth=2, seed=20 + k, kids=2), "head", "body", branch_m)
    S.part(core.ico("mossback", 0.32, (0, -0.32, 2.62), sub=2, scale=(1.4, 0.8, 0.5), jitter=0.3, seed=9), "chest", "secondary", moss_m)
    # amber sap seams in the chest bark
    for j, (x, z) in enumerate(((0.12, 2.10), (-0.18, 1.95), (0.02, 2.35))):
        pts = core.bezier_pts((x, 0.40, z + 0.22), (x + 0.04, 0.45, z), (x - 0.03, 0.42, z - 0.22), None, 6)
        S.part(core.horn(f"sap{j}", pts, [0.012, 0.022, 0.026, 0.022, 0.014, 0.004], segs=5, flat=0.5), "chest", "glow", glow)
    S.part(core.ico("heart", 0.07, (0, 0.40, 2.12), sub=2), "chest", "glow", glow)
    C = S.clay
    ridge_m = mats.surface("bark", "hi_ridge", scale=0.8)
    # furrowed bark: vertical ridges banded per bone so they split cleanly at each bend; the front
    # of the chest keeps the carved face, sap seams and sculpted bark arches
    front = lambda th: abs(math.atan2(math.sin(th), math.cos(th)) - math.pi / 2) < 0.75
    bark(S, C, ridge_m, "bkh", "hips", (0, 0.0, 1.22), (0, 0.04, 1.76), 11, 1, twist=0.5)
    bark(S, C, ridge_m, "bks", "spine1", (0, 0.04, 1.84), (0, 0.08, 2.22), 11, 2, twist=0.5, skip=front)
    bark(S, C, ridge_m, "bkc", "chest", (0, 0.06, 2.28), (0, 0.10, 2.62), 10, 3, twist=0.4, skip=front)
    for s, g in biped.SIDES:
        Xs = V((g, 1, 1))
        sh, el, wr = V(J["shoulder"]) * Xs, V(J["elbow"]) * Xs, V(J["wrist"]) * Xs
        hp, kn, an = V(J["hip"]) * Xs, V(J["knee"]) * Xs, V(J["ankle"]) * Xs
        bark(S, C, ridge_m, f"bku{s}", f"upperarm_{s}", sh, el, 5, 10 + (g > 0), twist=1.0 * g, w=0.035, h=0.04)
        bark(S, C, ridge_m, f"bkf{s}", f"forearm_{s}", el, wr, 5, 12 + (g > 0), twist=-1.0 * g, w=0.032, h=0.04)
        bark(S, C, ridge_m, f"bkt{s}", f"thigh_{s}", hp, kn, 6, 14 + (g > 0), twist=0.9 * g, w=0.04, h=0.045)
        bark(S, C, ridge_m, f"bkn{s}", f"shin_{s}", kn, an, 6, 16 + (g > 0), twist=-0.8 * g, w=0.038, h=0.045)
        # gnarled knots at the elbow, knee and shoulder
        for j, (p, bn, r) in enumerate(((el + V((0.06 * g, -0.10, 0.0)), f"forearm_{s}", 0.14), (kn + V((0.0, 0.14, 0.0)), f"shin_{s}", 0.15))):
            S.part(core.ico(f"knot{s}{j}", r, p, sub=1, scale=(1.0, 0.85, 0.8), jitter=0.25, seed=40 + j + 3 * (g > 0), flat=True), bn,
                   "body", ridge_m)
        # splayed surface roots gripping the ground around each foot
        for k, (dx, dy, L) in enumerate(((-0.28, 0.32, 0.50), (0.12, 0.50, 0.55), (0.32, 0.02, 0.40), (-0.10, -0.36, 0.42))):
            a = an + V((0, 0, -0.10))
            b = V(((J["ankle"][0] + dx) * g, J["ankle"][1] + dy, 0.02))
            mid = a.lerp(b, 0.45) + V((0, 0, 0.10))
            pts = core.bezier_pts(a, mid, b + V((0, 0, 0.02)), None, 6)
            bn = f"toe_{s}" if dy > 0.35 else f"foot_{s}"
            S.part(core.horn(f"root{s}{k}", pts, [0.075, 0.07, 0.06, 0.045, 0.03, 0.012], segs=5, flat=0.7), bn, "body", branch_m)
        # leaf clusters on the shoulder branches
        for j in range(3):
            p = V((0.95 * g + 0.12 * (j - 1) * g, -0.40 + 0.12 * j, 3.30 + 0.12 * (j % 2)))
            for q in range(1 + (j == 1)):
                S.part(core.ico(f"leafs{s}{j}{q}", 0.15, p + V((0.08 * q * g, 0.05 * q, -0.08 * q)), sub=1, scale=(1.2, 1.0, 0.85),
                                jitter=0.4, seed=60 + j + 3 * (g > 0) + 7 * q), f"clav_{s}", "accent", moss_m)
    # foliage heads on the crown branches
    for k in range(5):
        a = math.radians(-70 + 35 * k)
        p = V((math.sin(a) * 0.55, 0.0 - 0.10 * abs(math.sin(a)), 3.62 + 0.10 * (1 - abs(k - 2) / 2)))
        for q in range(2):
            S.part(core.ico(f"leafc{k}{q}", 0.17, p + V((0.10 * (q - 0.5) * math.cos(a), 0.06 * q, -0.07 * q)), sub=1,
                            scale=(1.2, 1.0, 0.85), jitter=0.4, seed=70 + k + 9 * q), "head", "accent", moss_m)
    S.bones = biped.humanoid(J)
    S.legs = biped.humanoid_legs()
    S.clip_fn = lambda ctx: biped.clips_heavy(ctx, dict(stride=0.6, lift=0.12, roar=True, sway=1.2, arm_weight=1.2,
                                                        walk_frames=56, run_frames=32, attack_frames=48))
    return S
