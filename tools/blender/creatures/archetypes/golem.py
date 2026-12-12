"""Golem: hunched 3.2 m humanoid built as an armour of hewn stone plates over a molten core.
Every bone carries a glowing core volume wrapped by two to four overlapping, chamfered stone
plates with deep gaps between them, so the furnace light reads through the seams at any
distance. Readable masses: a sunken anvil head under a heavy brow, tiered shoulder plates, a
split cuirass around a cracked heart, gorilla forearms ending in fingered fists, short columnar
legs on three-toed feet, and a jagged ridge along the back.
Variants: oath-02 glacial ice + icicles, oath-05 amethyst crystal growths, oath-10 orbiting
gravity spheres, oath-15 riveted iron plate (Bulwark)."""
import math
import bpy
import numpy as np
from mathutils import Vector, Matrix
from lib import core, kit, mats, biped
from lib.rig import Bone
from lib.build import Spec
from lib.anim import env

J = dict(
    hips=(0, 0.0, 1.35), spine1=(0, 0.02, 1.62), spine2=(0, 0.08, 2.00), neck=(0, 0.30, 2.42),
    head=(0, 0.40, 2.50), head_top=(0, 0.46, 2.80),
    clav=(0.16, 0.14, 2.30), shoulder=(0.64, 0.12, 2.36), elbow=(0.82, 0.16, 1.66), wrist=(0.84, 0.30, 0.98),
    hand=(0.84, 0.36, 0.60),
    hip=(0.32, 0.0, 1.25), knee=(0.40, 0.14, 0.72), ankle=(0.40, -0.02, 0.20), ball=(0.40, 0.30, 0.07),
    toe=(0.40, 0.46, 0.02),
)
V = Vector
HEWN_CUTS = 1  # one grid cut: enough vertices for the chamfer planes to bite, half the tris of two


def _mid(a, b, t=0.5):
    return V(a).lerp(V(b), t)


def along(a, b):
    d = (V(b) - V(a)).normalized()
    return V((0, 0, 1)).rotation_difference(d).to_euler()


def hewn(name, size, loc=(0, 0, 0), rot=(0, 0, 0), seed=0, chips=7, depth=(0.14, 0.36), taper=(0.86, 0.9), bevel=0.07):
    """Dressed stone plate: tapered, subdivided box with broad planar chamfers on random corners
    and edges (a few big facets, never rubble), small bevel to catch a highlight."""
    import bmesh
    rng = np.random.default_rng(int(seed) & 0xFFFF)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=HEWN_CUTS, use_grid_fill=True)
    sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
    for v in bm.verts:
        t = (v.co.z + 1) / 2
        v.co = V((v.co.x * sx * (1 + (taper[0] - 1) * t), v.co.y * sy * (1 + (taper[1] - 1) * t), v.co.z * sz))
    for _ in range(chips):
        n = V((rng.choice([-1, 1]) * rng.uniform(0.3, 1), rng.choice([-1, 1]) * rng.uniform(0.3, 1),
               rng.choice([-1, 1]) * rng.uniform(0.3, 1))).normalized()
        ext = abs(n.x) * sx + abs(n.y) * sy + abs(n.z) * sz
        d = ext * (1 - rng.uniform(*depth))
        for v in bm.verts:
            h = v.co.dot(n)
            if h > d:
                v.co -= n * (h - d)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=min(size) * 0.01)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = core.link(bpy.data.objects.new(name, me))
    m = ob.modifiers.new("bev", "BEVEL"); m.width = min(size) * bevel; m.segments = 1
    m.limit_method = "ANGLE"; m.angle_limit = math.radians(25)
    core.apply_modifiers(ob)
    m = ob.modifiers.new("dec", "DECIMATE"); m.decimate_type = "DISSOLVE"; m.angle_limit = math.radians(2)
    core.apply_modifiers(ob)
    ob.modifiers.new("tri", "TRIANGULATE")
    core.apply_modifiers(ob)
    core.shade(ob, True, 30)
    return core.place(ob, loc, rot)


def build(oath=None):
    S = Spec("golem", oath)
    S.height = 3.2
    S.clay = None
    S.low_tris = 0
    S.tint = {"body": "#5a5650", "secondary": "#2e2a27", "accent": "#7a6a58", "glow": "#ff8a3a"}
    iron = oath == "oath-15"
    ice = oath == "oath-02"
    if iron:
        S.tint.update(body="#3a3c40", accent="#f07a20", glow="#ffb050")
        mat_body = mats.surface("iron", "hi_iron", dark=0.55, light=0.85, rough=0.35)
        mat_acc = mats.surface("iron", "hi_iron2", dark=0.7, light=0.95, rough=0.3)
    elif ice:
        S.tint.update(body="#9fb8c8", accent="#4a5058", glow="#bfe8ff")
        mat_body = mats.surface("ice", "hi_ice")
        mat_acc = mats.surface("stone", "hi_stone", cells=3.0)
    else:
        mat_body = mats.surface("stone", "hi_stone", cells=3.0)
        mat_acc = mats.surface("stone", "hi_stone2", cells=5.0)
    mat_core = mats.surface("stone", "hi_core", cells=8.0)
    glow = mats.surface("glow", "hi_glow")
    det = (2, 0.025, 0.14)
    mat_of = {"body": mat_body, "accent": mat_acc, "secondary": mat_core}

    def plate(name, bone, c, size, rot=(0, 0, 0), seed=0, slot="body", chips=5, taper=(0.86, 0.9)):
        """Chamfered stone plate (few, broad facets so it reads as dressed stone, not rubble);
        riveted bevelled iron on the Bulwark."""
        if iron:
            ob = core.box(name, size, c, rot, bevel=min(size) * 0.14, segs=2, taper=taper)
            S.part(ob, bone, slot, mat_of[slot])
        else:
            ob = hewn(name, size, c, rot, seed=seed, chips=chips + 5, depth=(0.12, 0.40), taper=taper)
            S.part(ob, bone, slot, mat_of[slot], detail=det)
        return ob

    def core_glow(name, bone, c, r, scale=(1, 1, 1), rot=(0, 0, 0)):
        """molten core volume that shows through the seams between plates"""
        S.part(core.ico(name, r, V(c), sub=1, scale=scale, rot=rot, jitter=0.12, seed=len(name), flat=True), bone, "glow", glow)

    def crack(name, bone, pts, w=0.022):
        """glowing fissure inlaid proud of a plate face (polyline, flattened ribbon)"""
        pts = [V(p) for p in pts]
        dense = []
        for i in range(len(pts) - 1):
            for k in range(3):
                dense.append(pts[i].lerp(pts[i + 1], k / 3))
        dense.append(pts[-1])
        rad = [w * (0.35 + 0.65 * math.sin(math.pi * (i + 0.5) / len(dense))) for i in range(len(dense))]
        S.part(core.horn(name, dense, rad, segs=4, flat=0.35, cap_flat=True), bone, "glow", glow)

    def spike(name, bone, base, d, ln, r, slot="accent"):
        sp = kit.spike(name, V(base), V(d), ln, r, segs=5, flat=0.65)
        core.shade(sp, False)
        S.part(sp, bone, slot, mat_of[slot])

    # ------------------------------------------------------------------ torso
    # molten cores, well inside the plate shell so only the seams light up
    core_glow("cchest", "chest", (0, 0.10, 2.14), 0.36, scale=(1.3, 0.8, 0.8))
    core_glow("cabd", "spine1", (0, 0.06, 1.72), 0.25, scale=(1.2, 0.85, 0.9))
    core_glow("cpelv", "hips", (0, 0.0, 1.38), 0.25, scale=(1.35, 0.9, 0.7))
    core_glow("cneck", "neck", (0, 0.30, 2.42), 0.13)
    # pelvis girdle: front + back plate
    plate("pelvf", "hips", (0, 0.18, 1.33), (0.80, 0.26, 0.36), rot=(-0.1, 0, 0), seed=1, taper=(0.9, 0.8))
    plate("pelvb", "hips", (0, -0.16, 1.37), (0.88, 0.30, 0.42), rot=(0.12, 0, 0), seed=2)
    # abdomen: three overlapping courses, each wider, closed at the flanks
    for k in range(3):
        z = 1.55 + 0.135 * k
        plate(f"abd{k}", "spine1", (0, 0.20 + 0.03 * k, z), (0.60 + 0.09 * k, 0.26, 0.16), rot=(0.14, 0, 0), seed=3 + k, chips=4)
    plate("lumbar", "spine1", (0, -0.14, 1.74), (0.74, 0.32, 0.44), rot=(0.1, 0, 0), seed=7)
    for s, g in biped.SIDES:
        plate(f"flank{s}", "spine1", (0.33 * g, 0.04, 1.72), (0.18, 0.46, 0.40), rot=(0, 0.15 * g, 0), seed=8 + g, chips=4)
    # cuirass: split pectoral plates with a narrow gap for the heart, collar course, broad back
    for s, g in biped.SIDES:
        plate(f"pec{s}", "chest", (0.26 * g, 0.40, 2.12), (0.46, 0.26, 0.52), rot=(0.18, 0.06 * g, 0.20 * g), seed=9 + g, chips=5,
              taper=(0.92, 0.7))
        plate(f"rib{s}", "chest", (0.46 * g, 0.12, 1.98), (0.24, 0.58, 0.44), rot=(0, 0.2 * g, 0), seed=11 + g)
        plate(f"collar{s}", "chest", (0.24 * g, 0.34, 2.42), (0.40, 0.30, 0.16), rot=(0.35, 0, 0.18 * g), seed=13 + g, chips=4)
    plate("back", "chest", (0, -0.20, 2.24), (1.10, 0.38, 0.68), rot=(-0.2, 0, 0), seed=15, taper=(0.8, 0.7))
    plate("hump", "chest", (0, -0.12, 2.52), (0.90, 0.50, 0.30), rot=(-0.4, 0, 0), seed=16, slot="accent", taper=(0.6, 0.6))
    # cracked heart: glowing core gem between the pectorals, veins running into the plates
    S.part(core.ico("heart", 0.12, (0, 0.50, 2.10), sub=1, scale=(0.8, 0.6, 1.25), flat=True), "chest", "glow", glow)
    for s, g in biped.SIDES:
        # jagged fissures spreading from the heart across each pectoral
        crack(f"crk1{s}", "chest", [(0.06 * g, 0.545, 2.18), (0.12 * g, 0.54, 2.27), (0.19 * g, 0.535, 2.25), (0.25 * g, 0.525, 2.34),
                                     (0.33 * g, 0.505, 2.36)])
        crack(f"crk2{s}", "chest", [(0.07 * g, 0.545, 2.04), (0.15 * g, 0.535, 2.07), (0.21 * g, 0.53, 1.98), (0.30 * g, 0.515, 1.95)],
              w=0.017)
        crack(f"crk3{s}", "chest", [(0.19 * g, 0.535, 2.25), (0.23 * g, 0.53, 2.15), (0.31 * g, 0.52, 2.12)], w=0.012)
    # jagged back ridge (silhouette from the side and three-quarter views)
    for k, (y, z, L) in enumerate(((-0.42, 2.58, 0.30), (-0.50, 2.38, 0.36), (-0.52, 2.16, 0.32), (-0.46, 1.92, 0.24))):
        d = V((0, -0.8, 0.6 - 0.15 * k)).normalized()
        for s, g in ((0, 0),) + tuple(biped.SIDES):
            xo = 0.0 if not g else 0.22 * g
            ln = L * (1.0 if not g else 0.7)
            spike(f"ridge{k}{s}", "chest" if k < 3 else "spine1", (xo, y + (0.06 if g else 0), z), d + V((0.25 * g, 0, 0)), ln,
                  0.09 * ln / 0.3 + 0.03, slot="accent" if not iron else "body")
    # ------------------------------------------------------------------ head: anvil skull sunk between the shoulders
    plate("skull", "head", (0, 0.44, 2.58), (0.40, 0.42, 0.32), rot=(0.1, 0, 0), seed=21, chips=4, taper=(0.8, 0.85))
    plate("brow", "head", (0, 0.60, 2.69), (0.58, 0.24, 0.15), rot=(0.3, 0, 0), seed=22, slot="accent", chips=4)
    plate("jaw", "head", (0, 0.58, 2.43), (0.38, 0.28, 0.17), rot=(-0.12, 0, 0), seed=23, chips=4, taper=(1.1, 1.0))
    for s, g in biped.SIDES:
        plate(f"cheek{s}", "head", (0.19 * g, 0.52, 2.54), (0.12, 0.26, 0.22), rot=(0, 0, 0.25 * g), seed=24 + g, chips=3)
        # deep-set eye: glowing slit under the brow
        S.part(core.box(f"eye{s}", (0.10, 0.04, 0.035), (0.09 * g, 0.66, 2.60), (0.1, 0, -0.22 * g), bevel=0.008), "head", "glow", glow)
        # stubby horn stones on the brow corners
        spike(f"hrn{s}", "head", (0.25 * g, 0.56, 2.74), (0.7 * g, -0.3, 0.6), 0.16, 0.06)
    S.part(core.box("mouth", (0.20, 0.04, 0.03), (0, 0.70, 2.47), (0.05, 0, 0), bevel=0.006), "head", "glow", glow)
    # ------------------------------------------------------------------ limbs
    for s, g in biped.SIDES:
        X = V((g, 1, 1))
        sh, el, wr = V(J["shoulder"]) * X, V(J["elbow"]) * X, V(J["wrist"]) * X
        hp, kn, an = V(J["hip"]) * X, V(J["knee"]) * X, V(J["ankle"]) * X
        cl = f"clav_{s}"
        # tiered shoulder: a boulder dome rising above the head, two lames below, crowned by spikes
        core_glow(f"csh{s}", cl, sh + V((0.04 * g, 0, 0.02)), 0.13)
        plate(f"paul0{s}", cl, sh + V((0.12 * g, -0.04, 0.22)), (0.80, 0.86, 0.42), rot=(0.1, 0.52 * g, 0), seed=31 + g, slot="accent",
              chips=7, taper=(0.5, 0.6))
        plate(f"paul1{s}", cl, sh + V((0.22 * g, 0.0, 0.02)), (0.60, 0.70, 0.24), rot=(0, 0.72 * g, 0), seed=33 + g, taper=(0.75, 0.8))
        plate(f"paul2{s}", f"upperarm_{s}", sh + V((0.28 * g, 0.02, -0.16)), (0.44, 0.54, 0.18), rot=(0, 0.95 * g, 0), seed=35 + g,
              chips=4, taper=(0.8, 0.85))
        spike(f"shsp0{s}", cl, sh + V((0.10 * g, -0.12, 0.38)), (0.35 * g, -0.5, 1.0), 0.26, 0.09)
        spike(f"shsp1{s}", cl, sh + V((0.30 * g, 0.02, 0.32)), (0.8 * g, -0.25, 0.7), 0.22, 0.08)
        spike(f"shsp2{s}", cl, sh + V((-0.10 * g, -0.22, 0.30)), (0.0, -0.8, 0.7), 0.18, 0.07)
        # upper arm: core + plate
        core_glow(f"cua{s}", f"upperarm_{s}", _mid(sh, el, 0.55), 0.15, scale=(1, 1, 1.6), rot=along(sh, el))
        plate(f"uarm{s}", f"upperarm_{s}", _mid(sh, el, 0.55) + V((0.05 * g, 0.04, 0)), (0.38, 0.38, 0.52), rot=along(sh, el),
              seed=37 + g)
        # elbow boulder
        core_glow(f"cel{s}", f"forearm_{s}", el, 0.12)
        plate(f"elb{s}", f"forearm_{s}", el + V((0.06 * g, -0.10, 0.02)), (0.26, 0.24, 0.26), seed=39 + g, chips=4)
        # gorilla forearm flaring toward the wrist: outer vambrace, inner plate, cuff, spines
        fa = along(el, wr)
        core_glow(f"cfa{s}", f"forearm_{s}", _mid(el, wr), 0.17, scale=(1, 1, 1.6), rot=fa)
        plate(f"farmo{s}", f"forearm_{s}", _mid(el, wr, 0.48) + V((0.08 * g, -0.03, 0)), (0.32, 0.46, 0.66), rot=fa, seed=41 + g,
              taper=(1.25, 1.2))
        plate(f"farmi{s}", f"forearm_{s}", _mid(el, wr, 0.55) + V((-0.10 * g, 0.06, 0)), (0.24, 0.40, 0.52), rot=fa, seed=43 + g,
              taper=(1.2, 1.15))
        plate(f"cuff{s}", f"forearm_{s}", _mid(el, wr, 0.92), (0.54, 0.56, 0.15), rot=fa, seed=45 + g, chips=4, slot="accent")
        for i, t in enumerate((0.3, 0.55, 0.8)):
            spike(f"fasp{s}{i}", f"forearm_{s}", _mid(el, wr, t) + V((0.22 * g, -0.10, 0)), (0.7 * g, -0.6, 0.25 + 0.15 * i),
                  0.16 + 0.05 * i, 0.06)
        # fist: palm block, knuckle course, four fingers curled under, thumb
        hd = f"hand_{s}"
        core_glow(f"cwr{s}", hd, wr, 0.11)
        plate(f"palm{s}", hd, V((0.84 * g, 0.32, 0.80)), (0.48, 0.44, 0.34), seed=47 + g, chips=4)
        plate(f"knuck{s}", hd, V((0.84 * g, 0.53, 0.72)), (0.52, 0.18, 0.22), rot=(0.3, 0, 0), seed=49 + g, chips=3, slot="accent")
        for i in range(4):
            fx = (0.84 + (i - 1.5) * 0.125) * g
            plate(f"fing{s}{i}", hd, V((fx, 0.52, 0.57)), (0.115, 0.20, 0.19), rot=(0.5, 0, 0), seed=51 + i + 4 * (g > 0),
                  chips=3, taper=(0.8, 0.7))
        plate(f"thumb{s}", hd, V((0.61 * g, 0.46, 0.70)), (0.11, 0.18, 0.16), rot=(0.3, 0, 0.5 * g), seed=60 + g, chips=3)
        # legs: hip lame, thigh column, knee boulder, greave, three-toed foot
        core_glow(f"cth{s}", f"thigh_{s}", _mid(hp, kn), 0.17, scale=(1, 1, 1.5), rot=along(hp, kn))
        plate(f"tasset{s}", "hips", hp + V((0.08 * g, 0.10, 0.02)), (0.36, 0.42, 0.32), rot=(0.25, 0.25 * g, 0), seed=63 + g,
              chips=4)
        plate(f"thigh{s}", f"thigh_{s}", _mid(hp, kn) + V((0.02 * g, 0.02, 0)), (0.44, 0.46, 0.48), rot=along(hp, kn), seed=65 + g)
        core_glow(f"ckn{s}", f"shin_{s}", kn, 0.12)
        plate(f"kcap{s}", f"shin_{s}", kn + V((0, 0.16, 0.02)), (0.32, 0.20, 0.30), rot=(0.2, 0, 0), seed=67 + g, slot="accent", chips=4)
        core_glow(f"csh{s}2", f"shin_{s}", _mid(kn, an), 0.15, scale=(1, 1, 1.5), rot=along(kn, an))
        plate(f"shin{s}", f"shin_{s}", _mid(kn, an, 0.5) + V((0, -0.04, 0)), (0.42, 0.40, 0.50), rot=along(kn, an), seed=69 + g,
              taper=(1.12, 1.1))
        plate(f"greave{s}", f"shin_{s}", _mid(kn, an, 0.45) + V((0, 0.17, 0)), (0.32, 0.12, 0.44), rot=along(kn, an), seed=71 + g,
              chips=3)
        plate(f"foot{s}", f"foot_{s}", V((0.40 * g, 0.12, 0.12)), (0.48, 0.58, 0.22), seed=73 + g, taper=(0.9, 0.85))
        plate(f"heel{s}", f"foot_{s}", V((0.40 * g, -0.12, 0.10)), (0.30, 0.20, 0.18), seed=75 + g, chips=3)
        for i in range(3):
            plate(f"toe{s}{i}", f"toe_{s}", V(((0.40 + (i - 1) * 0.15) * g, 0.44 - 0.03 * abs(i - 1), 0.07)), (0.14, 0.24, 0.13),
                  rot=(0, 0, (i - 1) * -0.15 * g), seed=77 + i + 3 * (g > 0), chips=3, taper=(0.8, 0.7), slot="accent")

    extra = []
    xf = None
    if oath == "oath-05":   # amethyst geode growths erupting from back, shoulders, forearms
        S.tint.update(body="#6e5a44", accent="#9a5cd6", glow="#b07cff")
        cry = mats.surface("crystal", "hi_crystal")
        rng = np.random.default_rng(5)
        sites = [((0, -0.36, 2.50), (0, -0.6, 0.8), "chest", 0.42), ((0.28, -0.30, 2.40), (0.5, -0.6, 0.8), "chest", 0.36),
                 ((-0.28, -0.30, 2.40), (-0.5, -0.6, 0.8), "chest", 0.36), ((0.70, 0.0, 2.70), (0.4, -0.2, 1), "clav_L", 0.30),
                 ((-0.70, 0.0, 2.70), (-0.4, -0.2, 1), "clav_R", 0.30), ((1.02, 0.08, 1.35), (1, -0.3, 0.3), "forearm_L", 0.26),
                 ((-1.02, 0.08, 1.35), (-1, -0.3, 0.3), "forearm_R", 0.26), ((0, -0.30, 1.70), (0, -1, 0.4), "spine1", 0.28)]
        for i, (p, d, bn, L) in enumerate(sites):
            for j in range(4):
                dd = V(d).normalized() + V(rng.normal(size=3)) * 0.35
                ln = L * rng.uniform(0.5, 1.0)
                base = V(p) + V(rng.normal(size=3)) * 0.06
                ob = core.cylinder(f"cry{i}_{j}", 0.07 * ln / 0.4 + 0.03, ln, (0, 0, 0), segs=6, r2=0.0, bevel=0.0)
                q = V((0, 0, 1)).rotation_difference(dd.normalized())
                ob.matrix_world = Matrix.Translation(base + dd.normalized() * ln * 0.45) @ q.to_matrix().to_4x4()
                core.apply_transform(ob)
                core.shade(ob, False)
                S.part(ob, bn, "accent", cry)
    elif ice:  # icicles hanging from the shoulder lames, forearms and the brow
        icem = mats.surface("ice", "hi_ice2")
        rng = np.random.default_rng(2)
        for s, g in biped.SIDES:
            for j in range(4):
                p = V((0.70 * g + rng.uniform(-0.2, 0.2), 0.12 + rng.uniform(-0.2, 0.2), 2.30))
                S.part(kit.spike(f"icl{s}{j}", p, (0, 0, -1), rng.uniform(0.18, 0.35), 0.05, segs=6), f"clav_{s}", "accent", icem)
            for j in range(3):
                p = V((0.95 * g + rng.uniform(-0.08, 0.08), 0.14 + rng.uniform(-0.1, 0.1), 1.30))
                S.part(kit.spike(f"ica{s}{j}", p, (0, 0, -1), rng.uniform(0.15, 0.28), 0.04, segs=6), f"forearm_{s}", "accent", icem)
            S.part(kit.spike(f"ich{s}", V((0.12 * g, 0.66, 2.64)), (0, 0.1, -1), 0.14, 0.03, segs=6), "head", "accent", icem)
        S.glow_strength = 2.0
    elif oath == "oath-10":  # gravity: three spheres orbiting the torso on their own bones
        S.tint.update(body="#4a4c58", accent="#8a5ad8", glow="#9a7aff")
        orbm = mats.surface("stone", "hi_orb", cells=2.0)
        extra.append(Bone("orbit", (0, 0.1, 2.05), (0, 0.1, 2.40), "chest"))
        for i in range(3):
            a = 2 * math.pi * i / 3
            c = V((math.cos(a) * 1.25, math.sin(a) * 1.25 + 0.1, 2.05 + 0.25 * math.sin(a * 2)))
            extra.append(Bone(f"orb{i + 1}", c, c + V((0, 0, 0.25)), "orbit"))
            S.part(core.ico(f"orb{i}", 0.20 - 0.03 * i, c, sub=3), f"orb{i + 1}", "accent", orbm)
            S.part(core.cylinder(f"orbr{i}", 0.27 - 0.035 * i, 0.03, c, rot=(0.5, 0.3 * i, 0), segs=16, bevel=0.005),
                   f"orb{i + 1}", "glow", glow)

        def xf(clip, t, P):
            loop = clip in ("idle", "walk", "run")
            P.r("orbit", y=2 * math.pi * t * (1 if loop else 0.35))
            for i in range(3):
                ph = 2 * math.pi * (t + i / 3)
                P.move(f"orb{i + 1}", z=0.10 * math.sin(ph * (2 if loop else 1)))
                if clip == "death":
                    P.move(f"orb{i + 1}", z=-2.2 * env(t, [(0.3, 0), (0.6, 1)]))
    elif iron:  # rivet rows along the plate edges, chimney vents
        acc = mats.surface("iron", "hi_rivet", dark=0.8, light=0.95, rough=0.25)
        for bn, c, w in (("chest", (0, 0.54, 2.30), 0.70), ("chest", (0, 0.55, 1.92), 0.70), ("spine1", (0, 0.36, 1.84), 0.70),
                         ("hips", (0, 0.32, 1.40), 0.70)):
            pts = [V((x, c[1], c[2])) for x in np.linspace(-w / 2, w / 2, 7) if abs(x) > 0.08]
            S.part(kit.rivets(f"riv{bn}{c[2]}", pts, 0.03), bn, "accent", acc)
        for s, g in biped.SIDES:
            S.part(core.cylinder(f"vent{s}", 0.09, 0.45, (0.30 * g, -0.40, 2.60), rot=(-0.35, 0.2 * g, 0), segs=10, bevel=0.01),
                   "chest", "accent", mat_acc)
    if oath == "oath-01":
        S.tint.update(body="#3a3634", accent="#6b3a24", glow="#ff6a1a")
    S.bones = biped.humanoid(J, jaw=False, extra=extra)
    S.legs = biped.humanoid_legs()
    S.loc_bones = ["hips"] + [b.name for b in extra]
    S.clip_fn = lambda ctx: biped.clips_heavy(ctx, dict(stride=0.7, lift=0.14, roar=True, sway=1.0, extra_fn=xf,
                                                        walk_frames=48, run_frames=28, attack_frames=44))
    return S
