"""Spider: armoured eight-legged skitterer — high-kneed segmented legs with bristles, a plated
cephalothorax with an eye cluster, curved chelicerae fangs and a heavy banded abdomen."""
import math
import numpy as np
from mathutils import Vector
from lib import core, kit, mats, multi
from lib.sdf import Clay, rot_to
from lib.build import Spec

V = Vector
BODY = dict(ceph0=(0, -0.08, 0.56), ceph1=(0, 0.36, 0.58), abd0=(0, -0.12, 0.60), abd1=(0, -0.95, 0.66),
            fang0=(0.05, 0.40, 0.52), fang1=(0.06, 0.48, 0.34), palp0=(0.09, 0.36, 0.52), palp1=(0.14, 0.58, 0.36))


def leg_spec():
    out = []
    for i, (ang, reach, kz) in enumerate(((32, 1.05, 1.02), (68, 0.98, 0.98), (108, 0.95, 0.96), (148, 1.05, 1.0)), start=1):
        a = math.radians(ang)
        d = V((math.sin(a), math.cos(a), 0))
        cox = V((0, 0.14, 0.54)) + d * 0.17
        knee = cox + d * 0.42 * reach + V((0, 0, kz - 0.54))
        ank = cox + d * 0.82 * reach + V((0, 0, 0.42 - 0.54))
        tip = cox + d * 1.10 * reach + V((0, 0, 0.015 - 0.54))
        out.append((i, tuple(cox), tuple(knee), tuple(ank), tuple(tip)))
    return out


LEGS = leg_spec()


def clay():
    """Armoured spider: a domed cephalothorax with a raised eye mound and a narrow waist, a big
    egg-shaped abdomen, and chunky segmented legs -- each article a spindle that swells and
    tapers, hard-joined to the next so the joints read as crisp rings, not knobs on wires."""
    from lib import quad
    c = Clay()
    M = quad.muscle
    c.ell((0, 0.13, 0.56), (0.215, 0.265, 0.12), k=0.06)                      # cephalothorax
    c.ell((0, 0.27, 0.625), (0.135, 0.12, 0.085), k=0.07)                     # eye mound / head
    c.ell((0, 0.06, 0.48), (0.17, 0.20, 0.07), k=0.06)                        # sternum
    c.add("sphere", k=0.03, op="sub", c=(0, 0.06, 0.725), r=0.05)             # fovea (thoracic groove)
    c.cone((0, -0.06, 0.58), (0, -0.16, 0.60), 0.075, 0.075, k=0.04)           # pedicel
    c.ell((0, -0.56, 0.68), (0.32, 0.46, 0.30), R=rot_to((0, -1, 0.25)), k=0.06)  # abdomen
    c.ell((0, -0.95, 0.60), (0.09, 0.08, 0.08), k=0.05)                       # spinneret mound
    # segment grooves around the abdomen (reads as armoured bands without bolted-on boxes)
    ax = np.array((0, -1, 0.25)); ax /= np.linalg.norm(ax)
    ex = np.array((1.0, 0, 0)); ey = np.cross(ax, ex)
    Rm = np.stack([ex, ey, ax], axis=1)
    for d in (-0.12, 0.04, 0.19, 0.32):
        rr = 0.31 * math.sqrt(max(0.0, 1 - (d / 0.46) ** 2))
        c.add("torus", k=0.012, op="sub", c=tuple(np.array((0, -0.56, 0.68)) + ax * d), R0=rr, r=0.014, Rm=Rm)
    # carapace rim: a shallow shelf around the cephalothorax
    c.add("torus", k=0.03, c=(0, 0.12, 0.585), R0=0.19, r=0.03, Rm=np.diag([1.0, 1.25, 1.0]))
    for i, cox, knee, ank, tip in LEGS:
        cx = np.array(cox); kn = np.array(knee); an = np.array(ank); tp = np.array(tip)
        c.ell(cox, (0.065, 0.065, 0.055), k=0.04, mirror=True)                # coxa
        M(c, cox, knee, 0.064, 0.07, 0.04, 1.0, k=0.03)                       # femur (swollen)
        c.cone(cox, knee, 0.056, 0.05, k=0.02, mirror=True)
        c.add("sphere", k=0.004, mirror=True, c=knee, r=0.047)                # patella ring
        M(c, knee, ank, 0.047, 0.05, 0.05, 0.95, k=0.004)                     # tibia
        c.cone(knee, ank, 0.040, 0.030, k=0.004, mirror=True)
        c.add("sphere", k=0.004, mirror=True, c=ank, r=0.031)
        mt = tuple(an + (tp - an) * 0.62)
        c.cone(ank, mt, 0.029, 0.021, k=0.004, mirror=True)                   # metatarsus
        c.cone(mt, tip, 0.020, 0.012, k=0.004, mirror=True)                   # tarsus
    c.cone(BODY["palp0"], BODY["palp1"], 0.032, 0.02, k=0.02, mirror=True)
    c.cone((0.05, 0.38, 0.53), (0.055, 0.44, 0.44), 0.05, 0.038, k=0.025, mirror=True)  # chelicerae base
    return c


def build(oath=None):
    S = Spec("spider", oath)
    S.height = 1.2
    S.clay = clay()
    S.voxel = 0.0075
    S.low_tris = 10000
    S.surface = mats.surface("chitin", "hi_chitin", rough=0.35)
    plate = mats.surface("chitin", "hi_plate", rough=0.25)
    fang_m = mats.surface("bone", "hi_fang", rough=0.3)
    hair = mats.surface("fur", "hi_hair", belly_z=5, dark=0.5, light=0.5, scale=0.6)
    glow = mats.surface("glow", "hi_glow")
    S.tint = {"body": "#2a2622", "secondary": "#14110f", "accent": "#8a7a5a", "glow": "#c4ff3a"}
    for s, g in multi.SIDES:
        X = V((g, 1, 1))
        fp = core.bezier_pts(V(BODY["fang0"]) * X + V((0, 0.02, -0.06)), V((0.07 * g, 0.50, 0.42)), V((0.04 * g, 0.50, 0.30)), V((0.0, 0.45, 0.27)), 7)
        S.part(core.horn(f"fang{s}", fp, [0.03, 0.028, 0.024, 0.018, 0.012, 0.007, 0.002], segs=7), f"fang_{s}", "accent", fang_m)
        # eye cluster: 2 big + 3 small per side
        for j, (dx, dy, dz, r) in enumerate(((0.035, 0.40, 0.655, 0.022), (0.075, 0.38, 0.64, 0.016), (0.03, 0.36, 0.69, 0.013),
                                             (0.09, 0.33, 0.66, 0.011), (0.06, 0.34, 0.70, 0.01))):
            S.part(kit.eye(f"eye{s}{j}", (dx * g, dy, dz), r), "hips", "glow", glow)
        for i, cox, knee, ank, tip in LEGS:
            # bristles along femur/tibia, combed toward the tip
            for bn, a, b in ((f"femur{i}_{s}", cox, knee), (f"tibia{i}_{s}", knee, ank)):
                A, B = V(a) * X, V(b) * X
                d = (B - A).normalized()
                for k in range(3):
                    p = A.lerp(B, 0.25 + 0.25 * k)
                    up = V((0, 0, 1)) if bn.startswith("femur") else (V((A.x, A.y, 0)).normalized() + V((0, 0, 0.3)))
                    S.part(kit.bristle_clump(f"br{i}{s}{bn[0]}{k}", p, up, d, n=4, length=0.10, r=0.011, spread=0.02, seed=i * 10 + k),
                           bn, "secondary", hair)
    # dorsal plates on the cephalothorax and banded abdomen scutes
    def ztop(y):
        d = y + 0.55
        return 0.68 + 0.31 * math.sqrt(max(0.0, 1 - (d / 0.47) ** 2)) - 0.24 * d

    for j in range(3):
        y = -0.39 - 0.18 * j
        S.part(core.ico(f"abdglow{j}", 0.035, (0, y, ztop(y) + 0.01), sub=1, scale=(2.6, 0.8, 0.5)), "abdomen", "glow", glow)
        for sgn in (-1, 1):
            S.part(kit.spike(f"aspk{j}{sgn}", (0.15 * sgn, y, ztop(y) - 0.06), (0.5 * sgn, -0.3, 1), 0.13, 0.026, bend=(0, -0.3, 0)),
                   "abdomen", "accent", fang_m)
    if oath == "oath-04":
        S.tint.update(body="#e9e1d2", accent="#1d3352", glow="#58d4ff")
    S.bones = multi.spider_skeleton(BODY, LEGS)
    S.legs = multi.spider_legs(LEGS)
    S.joint_limits = dict(S.joint_limits, femur=28)   # keep flank / armpit / coxa folds open
    S.clip_fn = lambda ctx: multi.clips_spider(ctx, dict(stride=0.30, lift=0.14), LEGS)
    return S
