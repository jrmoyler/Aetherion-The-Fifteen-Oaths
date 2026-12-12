"""Construct: 2.4 m war automaton designed as a hierarchy of machined parts.
Primary masses: a keel-shaped cuirass around a ringed reactor, domed pauldrons on exposed ball
joints, flared gauntlet forearms and armoured greaves. Secondary: a dark structural frame that
shows through the gaps between armour panels (the panel lines), hinge axles with end caps at
elbows and knees, pistons, a vertebral column of discs, cooling fins and exhaust stacks.
Tertiary: trim strips on plate edges, vent slats, bolts and a slotted visor.
Variants: oath-14 brass clockwork (exposed gears, swinging pendulum), oath-13 folded lacquer
panels (origami facets + porcelain mask)."""
import math
import numpy as np
from mathutils import Vector, Matrix
from lib import core, kit, mats, biped
from lib.rig import Bone
from lib.build import Spec
from lib.anim import env

V = Vector
J = dict(hips=(0, 0.0, 1.12), spine1=(0, 0.0, 1.32), spine2=(0, 0.02, 1.55), neck=(0, 0.08, 1.95), head=(0, 0.10, 2.02),
         head_top=(0, 0.12, 2.26), clav=(0.12, 0.04, 1.82), shoulder=(0.50, 0.02, 1.84), elbow=(0.58, 0.06, 1.38),
         wrist=(0.58, 0.16, 0.98), hand=(0.58, 0.22, 0.74),
         hip=(0.22, 0.0, 1.05), knee=(0.26, 0.14, 0.60), ankle=(0.26, -0.02, 0.16), ball=(0.26, 0.22, 0.05), toe=(0.26, 0.40, 0.02))
R90 = math.radians(90)


def X(p, g):
    return V((p[0] * g, p[1], p[2]))


def build(oath=None):
    S = Spec("construct", oath)
    S.height = 2.4
    S.clay = None
    clock = oath == "oath-14"
    folded = oath == "oath-13"
    S.tint = {"body": "#3c4048", "secondary": "#25272b", "accent": "#c58a4a", "glow": "#b4a2ff"}
    if clock:
        S.tint = {"body": "#8a8478", "secondary": "#2e2a24", "accent": "#b8904a", "glow": "#ffd88a"}
        body_m = mats.surface("brass", "hi_brass", dark=0.62, light=0.9, rough=0.3)
        acc_m = mats.surface("brass", "hi_brass2", dark=0.75, light=0.98, rough=0.22)
    elif folded:
        S.tint = {"body": "#e0d8cc", "secondary": "#2a3450", "accent": "#2a3450", "glow": "#e070ff"}
        body_m = mats.surface("lacquer", "hi_lacq")
        acc_m = mats.surface("lacquer", "hi_lacq2")
    else:
        body_m = mats.surface("iron", "hi_iron", dark=0.55, light=0.85, rough=0.38)
        acc_m = mats.surface("brass", "hi_bronze", dark=0.6, light=0.9, rough=0.3)
    sec_m = mats.surface("iron", "hi_dark", dark=0.4, light=0.6, rough=0.5)
    glow = mats.surface("glow", "hi_glow")
    P = S.part
    M = {"body": body_m, "accent": acc_m, "secondary": sec_m, "glow": glow}

    def plate(name, bone, c, size, rot=(0, 0, 0), slot="body", taper=(0.85, 0.88), bevel=None, segs=None):
        """armour panel: bevelled tapered box (a creased lacquer wedge on the folded variant)"""
        if folded and slot in ("body", "accent"):
            ob = core.slab(name, size, c, rot, seed=len(name) * 7, chips=5, depth=(0.25, 0.4), cuts=1, bevel=0.0)
            core.shade(ob, False)
        else:
            segs = segs or (2 if max(size) > 0.34 else 1)
            ob = core.box(name, size, c, rot, bevel=bevel if bevel is not None else min(size) * 0.22, segs=segs, taper=taper)
        return P(ob, bone, slot, M[slot])

    def frame(name, bone, c, size, rot=(0, 0, 0), taper=None):
        """dark structural member under the armour (visible through the panel gaps)"""
        return P(core.box(name, size, c, rot, bevel=min(size) * 0.12, segs=1, taper=taper), bone, "secondary", sec_m)

    def cyl(name, bone, r, depth, c, rot=(0, 0, 0), slot="secondary", segs=10, r2=None, bevel=None):
        if bevel is None:
            bevel = r * 0.12 if r >= 0.09 else 0.0
        return P(core.cylinder(name, r, depth, c, rot=rot, segs=segs, r2=r2, bevel=bevel),
                 bone, slot, M[slot])

    def axle(name, bone, c, r, w, g):
        """hinge: dark axle through the joint with bronze end caps on both faces"""
        cyl(name, bone, r * 0.7, w + 0.04, c, rot=(0, R90, 0), segs=12)
        for k, d in enumerate((-1, 1)):
            cyl(f"{name}c{k}", bone, r, 0.03, V(c) + V((d * (w / 2 + 0.015), 0, 0)), rot=(0, R90, 0), slot="accent", segs=12, bevel=0.006)

    def bolts(name, bone, pts, r=0.014):
        P(kit.rivets(name, [V(p) for p in pts], r, squash=(1, 0.55, 1)), bone, "accent", acc_m)

    # ------------------------------------------------------------------ pelvis + spine
    frame("pelvisf", "hips", (0, 0.0, 1.10), (0.44, 0.30, 0.18))
    plate("belt", "hips", (0, 0.0, 1.17), (0.56, 0.36, 0.08), slot="accent", taper=(0.95, 0.95))
    plate("fauldf", "hips", (0, 0.17, 1.04), (0.30, 0.06, 0.20), rot=(-0.15, 0, 0), taper=(0.75, 1.0))
    plate("fauldb", "hips", (0, -0.17, 1.05), (0.34, 0.06, 0.20), rot=(0.15, 0, 0), taper=(0.8, 1.0))
    for s, g in biped.SIDES:
        plate(f"tasset{s}", "hips", X((0.26, 0.02, 1.04), g), (0.10, 0.26, 0.22), rot=(0, 0.25 * g, 0), taper=(1.0, 0.8))
    # exposed vertebral column: stacked discs around a glowing conduit
    cyl("conduit", "spine1", 0.035, 0.40, (0, 0.02, 1.36), slot="glow", segs=10, bevel=0.0)
    for k in range(4):
        cyl(f"vert{k}", "spine1", 0.16 - 0.01 * k, 0.05, (0, 0.0, 1.24 + 0.075 * k), segs=12, bevel=0.0)
    frame("lumbar", "spine1", (0, -0.10, 1.36), (0.26, 0.10, 0.30))
    # ------------------------------------------------------------------ cuirass
    frame("chestframe", "chest", (0, -0.02, 1.68), (0.52, 0.34, 0.42), taper=(1.2, 1.05))
    # faceted barrel cuirass, broad at the shoulders and drawn in at the waist
    barrel = core.cylinder("barrel", 0.30, 0.46, (0, 0, 0), segs=8, r2=0.43, bevel=0.03)
    core.shade(barrel, True, 30)
    core.place(barrel, (0, 0.0, 1.69), (0, 0, math.pi / 8), (1.0, 0.62, 1.0))
    P(barrel, "chest", "body", body_m)
    for s, g in biped.SIDES:
        # keel: two angled breastplates meeting at a central spine, each split by a panel line
        plate(f"breastU{s}", "chest", X((0.18, 0.225, 1.785), g), (0.36, 0.10, 0.24), rot=(0.12, 0.0, 0.42 * g), taper=(0.9, 1.0))
        plate(f"breastL{s}", "chest", X((0.155, 0.205, 1.55), g), (0.30, 0.10, 0.19), rot=(-0.12, 0.0, 0.42 * g), taper=(0.8, 1.0))
        # trim strips on the breastplate edges
        plate(f"trimU{s}", "chest", X((0.20, 0.27, 1.885), g), (0.30, 0.03, 0.03), rot=(0.1, 0, 0.42 * g), slot="accent",
              taper=None, bevel=0.008)
        # side armour lames following the barrel facets
        for k in range(3):
            plate(f"side{s}{k}", "chest", X((0.33 - 0.03 * k, 0.10, 1.84 - 0.115 * k), g), (0.20 - 0.02 * k, 0.05, 0.10),
                  rot=(0, 0.1 * g, math.radians(58) * g), slot="accent" if k == 0 else "body", taper=(0.9, 1.0))
    plate("keel", "chest", (0, 0.29, 1.67), (0.07, 0.06, 0.44), slot="accent", taper=(0.6, 1.0), bevel=0.012)
    plate("gorget", "chest", (0, 0.10, 1.93), (0.42, 0.30, 0.08), rot=(0.12, 0, 0), taper=(0.75, 0.8))
    # reactor: housing ring, glowing core and six radial ribs
    cyl("reactorrim", "chest", 0.105, 0.06, (0, 0.30, 1.70), rot=(math.radians(84), 0, 0), slot="accent", segs=16, bevel=0.008)
    cyl("reactor", "chest", 0.07, 0.07, (0, 0.315, 1.70), rot=(math.radians(84), 0, 0), slot="glow", segs=16, bevel=0.0)
    for i in range(6):
        a = 2 * math.pi * i / 6
        c = V((math.cos(a) * 0.085, 0.345, 1.70 + math.sin(a) * 0.085))
        P(core.box(f"rib{i}", (0.012, 0.02, 0.05), c, (0, a + R90, 0), bevel=0.003), "chest", "secondary", sec_m)
    # back: engine block with cooling fins and twin exhaust stacks
    plate("engine", "chest", (0, -0.25, 1.68), (0.48, 0.18, 0.40), taper=(0.85, 0.8))
    for k in range(5):
        frame(f"fin{k}", "chest", (0, -0.36, 1.54 + 0.07 * k), (0.40, 0.08, 0.018))
    for s, g in biped.SIDES:
        cyl(f"stack{s}", "chest", 0.05, 0.40, X((0.15, -0.34, 1.92), g), rot=(-0.25, 0, 0), segs=12)
        cyl(f"stackcap{s}", "chest", 0.062, 0.05, X((0.15, -0.39, 2.10), g), rot=(-0.25, 0, 0), slot="accent", segs=12)
        cyl(f"stackglow{s}", "chest", 0.036, 0.02, X((0.15, -0.40, 2.13), g), rot=(-0.25, 0, 0), slot="glow", segs=10, bevel=0.0)
    # ------------------------------------------------------------------ head: rounded helm, slotted visor, crest, ear discs
    frame("neckcol", "neck", (0, 0.06, 1.95), (0.18, 0.16, 0.10))
    plate("helm", "head", (0, 0.12, 2.10), (0.24, 0.26, 0.20), taper=(0.82, 0.8), bevel=0.05, segs=3)
    plate("faceplate", "head", (0, 0.24, 2.06), (0.20, 0.06, 0.14), rot=(-0.1, 0, 0), slot="accent", taper=(0.7, 1.0))
    P(core.box("visor", (0.17, 0.03, 0.028), (0, 0.268, 2.115), bevel=0.008), "head", "glow", glow)
    plate("crest", "head", (0, 0.06, 2.22), (0.035, 0.30, 0.09), rot=(-0.25, 0, 0), slot="accent", taper=(0.5, 0.6), bevel=0.01)
    for s, g in biped.SIDES:
        cyl(f"ear{s}", "head", 0.05, 0.04, X((0.13, 0.10, 2.08), g), rot=(0, R90, 0), slot="accent", segs=12, bevel=0.006)
        plate(f"cheek{s}", "head", X((0.09, 0.22, 2.00), g), (0.06, 0.12, 0.10), rot=(0, 0, -0.3 * g), taper=(0.8, 0.8))
    # ------------------------------------------------------------------ limbs
    for s, g in biped.SIDES:
        sh, el, wr = X(J["shoulder"], g), X(J["elbow"], g), X(J["wrist"], g)
        hp, kn, an = X(J["hip"], g), X(J["knee"], g), X(J["ankle"], g)
        ua, fa = kit.along(sh, el), kit.along(el, wr)
        # shoulder: exposed ball joint under a domed pauldron with two lames and a trim band
        P(core.ico(f"shball{s}", 0.10, sh, sub=2), f"upperarm_{s}", "secondary", sec_m)
        dome = core.ico(f"paul{s}", 0.25, (0, 0, 0), sub=2, scale=(1.0, 1.08, 0.78))
        for v in dome.data.vertices:
            v.co.z = max(v.co.z, -0.07)
        core.place(dome, X((0.54, 0.02, 1.93), g), (0, 0.40 * g, 0))
        P(dome, f"clav_{s}", "body", body_m)
        P(core.torus(f"paulrim{s}", 0.245, 0.02, X((0.54 - 0.03, 0.02, 1.885), g), rot=(0, 0.40 * g, 0), major=20, minor=5),
          f"clav_{s}", "accent", acc_m)
        for k in range(2):
            plate(f"lame{s}{k}", f"upperarm_{s}", X((0.62 + 0.02 * k, 0.02, 1.80 - 0.07 * k), g), (0.10, 0.34 - 0.04 * k, 0.07),
                  rot=(0, 0.75 * g, 0), taper=(0.9, 0.9))
        # upper arm: dark actuator sleeve, outer armour plate, piston
        cyl(f"uarm{s}", f"upperarm_{s}", 0.075, 0.36, sh.lerp(el, 0.5), rot=ua, segs=12)
        plate(f"uarmp{s}", f"upperarm_{s}", sh.lerp(el, 0.55) + X((0.06, 0.0, 0), g), (0.07, 0.17, 0.28), rot=ua, taper=(0.9, 0.85))
        P(kit.piston(f"upist{s}", X((0.46, 0.12, 1.74), g), X((0.55, 0.15, 1.46), g), 0.03), f"upperarm_{s}", "accent", acc_m)
        # elbow hinge
        axle(f"elax{s}", f"forearm_{s}", el, 0.065, 0.16, g)
        # gauntlet: flared armoured housing with vent slats and a trimmed cuff
        frame(f"farmf{s}", f"forearm_{s}", el.lerp(wr, 0.5), (0.15, 0.16, 0.38), rot=fa)
        plate(f"farm{s}", f"forearm_{s}", el.lerp(wr, 0.55) + X((0.02, 0.0, 0), g), (0.25, 0.27, 0.38), rot=fa, taper=(1.2, 1.14))
        plate(f"farmtop{s}", f"forearm_{s}", el.lerp(wr, 0.52) + X((0.0, -0.10, 0.0), g), (0.16, 0.08, 0.30), rot=fa,
              slot="accent", taper=(1.1, 1.0))
        for k in range(3):
            frame(f"vent{s}{k}", f"forearm_{s}", el.lerp(wr, 0.38 + 0.12 * k) + X((0.125, 0.03, 0), g), (0.02, 0.12, 0.03), rot=fa)
        plate(f"cuff{s}", f"forearm_{s}", el.lerp(wr, 0.97), (0.27, 0.29, 0.05), rot=fa, slot="accent", taper=(1.0, 1.0), bevel=0.012)
        # hand: palm block, three two-segment fingers on knuckle axles, opposed thumb
        hd = f"hand_{s}"
        plate(f"palm{s}", hd, X((0.58, 0.19, 0.87), g), (0.20, 0.20, 0.16), taper=(0.92, 0.95))
        cyl(f"knax{s}", hd, 0.03, 0.22, X((0.58, 0.27, 0.80), g), rot=(0, R90, 0), segs=10)
        for k in range(3):
            fx = (0.58 + (k - 1) * 0.068) * g
            plate(f"fa{s}{k}", hd, V((fx, 0.30, 0.75)), (0.055, 0.06, 0.11), rot=(0.35, 0, 0), taper=(0.9, 0.9), bevel=0.012)
            plate(f"fb{s}{k}", hd, V((fx, 0.33, 0.655)), (0.05, 0.055, 0.10), rot=(0.75, 0, 0), slot="accent", taper=(0.7, 0.75),
                  bevel=0.01)
        plate(f"thumb{s}", hd, X((0.47, 0.25, 0.82), g), (0.05, 0.06, 0.12), rot=(0.4, 0, 0.6 * g), slot="accent", taper=(0.7, 0.8),
              bevel=0.01)
        # leg: hip joint, thigh plate + piston, knee hinge with cap, greave, ankle ball, plated foot
        P(core.ico(f"hipb{s}", 0.085, hp, sub=2), f"thigh_{s}", "secondary", sec_m)
        th, sk = kit.along(hp, kn), kit.along(kn, an)
        cyl(f"thighc{s}", f"thigh_{s}", 0.095, 0.38, hp.lerp(kn, 0.5), rot=th, segs=12)
        plate(f"thigh{s}", f"thigh_{s}", hp.lerp(kn, 0.5) + V((0.0, 0.06, 0)), (0.25, 0.13, 0.38), rot=th, taper=(0.8, 1.0))
        plate(f"thighs{s}", f"thigh_{s}", hp.lerp(kn, 0.45) + X((0.09, -0.01, 0), g), (0.08, 0.22, 0.32), rot=th, taper=(0.85, 0.9))
        P(kit.piston(f"tpist{s}", X((0.28, -0.08, 1.0), g), X((0.29, 0.0, 0.66), g), 0.028), f"thigh_{s}", "accent", acc_m)
        axle(f"knax{s}", f"shin_{s}", kn, 0.06, 0.16, g)
        plate(f"knee{s}", f"shin_{s}", X((0.26, 0.23, 0.62), g), (0.15, 0.08, 0.15), rot=(0.25, 0, 0), slot="accent",
              taper=(0.75, 0.9))
        cyl(f"shinc{s}", f"shin_{s}", 0.08, 0.36, kn.lerp(an, 0.5), rot=sk, segs=12)
        plate(f"greave{s}", f"shin_{s}", kn.lerp(an, 0.48) + V((0.0, 0.06, 0)), (0.23, 0.13, 0.38), rot=sk, taper=(0.72, 0.9))
        plate(f"greaveb{s}", f"shin_{s}", kn.lerp(an, 0.42) + V((0.0, -0.07, 0)), (0.20, 0.10, 0.30), rot=sk, taper=(0.8, 0.9))
        plate(f"ridge{s}", f"shin_{s}", kn.lerp(an, 0.48) + V((0.0, 0.135, 0)), (0.03, 0.03, 0.32), rot=sk, slot="accent",
              taper=None, bevel=0.008)
        P(kit.piston(f"spist{s}", X((0.26, -0.13, 0.54), g), X((0.26, -0.11, 0.22), g), 0.022), f"shin_{s}", "accent", acc_m)
        P(core.ico(f"ankb{s}", 0.065, an, sub=1), f"foot_{s}", "secondary", sec_m)
        plate(f"foot{s}", f"foot_{s}", X((0.26, 0.08, 0.075), g), (0.27, 0.32, 0.14), taper=(0.85, 0.8))
        for d in (-1, 1):
            plate(f"toe{s}{d}", f"toe_{s}", X((0.26 + d * 0.065, 0.31, 0.045), g), (0.10, 0.20, 0.08), slot="accent", taper=(0.7, 0.6))
        plate(f"heel{s}", f"foot_{s}", X((0.26, -0.13, 0.05), g), (0.12, 0.12, 0.09), slot="accent", taper=(0.8, 0.8))
        # cables from the spine to the hips, from the back to the shoulders
        cp = core.bezier_pts(X((0.10, -0.06, 1.48), g), X((0.24, -0.04, 1.34), g), X((0.24, -0.02, 1.16), g), X((0.18, 0.02, 1.10), g), 8)
        P(core.horn(f"cable{s}", cp, [0.018] * 8, segs=6, cap_flat=True), "spine1", "secondary", sec_m)
        cp2 = core.bezier_pts(X((0.16, -0.30, 1.84), g), X((0.36, -0.26, 1.92), g), X((0.48, -0.10, 1.90), g), None, 7)
        P(core.horn(f"cable2{s}", cp2, [0.018] * 7, segs=6, cap_flat=True), "chest", "secondary", sec_m)
    extra = []
    xf = None
    if clock:
        brass = acc_m
        for i, (c, r, rot, bn) in enumerate((((0.20, 0.28, 1.82), 0.10, (math.radians(84), 0, 0), "chest"),
                                             ((-0.19, 0.28, 1.56), 0.09, (math.radians(84), 0, 0), "chest"),
                                             ((0.70, 0.02, 1.84), 0.09, (0, R90, 0), "upperarm_L"),
                                             ((-0.70, 0.02, 1.84), 0.09, (0, R90, 0), "upperarm_R"),
                                             ((0, -0.36, 1.68), 0.20, (R90, 0, 0), "chest"))):
            P(kit.gear(f"gear{i}", r, 12 + 2 * i, 0.03, c, rot), bn, "accent", brass)
        # pendulum hanging in an open cage below the chest
        extra.append(Bone("pendulum", (0, 0.10, 1.48), (0, 0.10, 1.12), "chest"))
        P(core.horn("pendrod", [V((0, 0.16, 1.48)), V((0, 0.16, 1.16))], [0.012, 0.012], segs=6), "pendulum", "accent", brass)
        P(core.cylinder("pendbob", 0.08, 0.025, (0, 0.17, 1.15), rot=(R90, 0, 0), segs=18, bevel=0.006), "pendulum", "glow", glow)

        def xf(clip, t, Pz):
            w = 2 * math.pi * t
            sw = {"idle": 1, "walk": 2, "run": 3}.get(clip, 2)
            Pz.r("pendulum", z=0.45 * math.sin(w * sw))
    elif folded:
        # crane-wing fins and a porcelain mask
        for s, g in biped.SIDES:
            for k in range(3):
                plate(f"wing{s}{k}", "chest", X((0.24 + 0.08 * k, -0.30, 1.90 + 0.10 * k), g), (0.05, 0.30, 0.50 - 0.1 * k),
                      rot=(-0.4 - 0.15 * k, 0.4 * g, 0.2 * g), slot="accent")
        P(core.ico("mask", 0.12, (0, 0.27, 2.08), sub=2, scale=(0.9, 0.45, 1.1)), "head", "body", mats.surface("lacquer", "hi_mask"))
        for s, g in biped.SIDES:
            P(core.box(f"maskeye{s}", (0.05, 0.02, 0.012), (0.045 * g, 0.325, 2.11), rot=(0, 0, 0.3 * g), bevel=0.004), "head", "glow", glow)
    S.bones = biped.humanoid(J, extra=extra)
    S.legs = biped.humanoid_legs()
    S.clip_fn = lambda ctx: biped.clips_heavy(ctx, dict(stride=0.8, lift=0.15, roar=True, sway=0.6, arm_weight=0.8, extra_fn=xf,
                                                        walk_frames=40, run_frames=24, attack_frames=36))
    return S
