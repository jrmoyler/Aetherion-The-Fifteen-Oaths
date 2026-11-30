"""Deformation gate for the re-rigged heroes (numpy linear-blend skinning == glTF / three.js).

Compares the source (forge) weights with the repaired weights on the same poses:
  * extreme test poses: arms overhead, arm twist +-70, elbow 140, wrist pronation +-90,
    wrist flex +-70, high knee, deep squat, leg twist;
  * every 3rd frame of every baked clip.
Measures, on the organic shell only (rigid weapons / bracers excluded):
  * region volume ratio (cone volume between each joint region's skin and its bone axis, invariant
    to rigid motion; LBS collapse and candy-wrapping shrink it),
  * twist-ring radius ratio at the wrist, mid forearm, upper arm and thigh (candy-wrapper),
  * inverted triangles (deformed normal opposing the carried rest normal).
"""
import numpy as np
from mathutils import Vector

import anim_forge
import skin_rig

GROUPS = {
    'shoulder': ('shoulder', 'upperarm', 'upperarm_twist'),
    'elbow': ('forearm',),
    'wrist': ('forearm_twist', 'hand'),
    'hip': ('thigh', 'thigh_twist'),
    'knee': ('shin',),
}


def group_of(bone):
    if '.' not in bone:
        return 'chest' if bone in ('spine1', 'spine2') else None
    base, side = bone.rsplit('.', 1)
    for g, names in GROUPS.items():
        if base in names:
            return f'{g}.{side}'
    return None


def test_poses(cls, sc):
    R = anim_forge.relaxed(cls, sc)
    P = anim_forge.P
    poses = {
        'arms_overhead': P(R, armL=(175, 15, 0), armR=(175, 15, 0), foreL=10, foreR=10),
        'arm_twist_out': P(R, armL=(90, 10, 70), armR=(90, 10, 70), foreL=60, foreR=60),
        'arm_twist_in': P(R, armL=(90, 10, -70), armR=(90, 10, -70), foreL=60, foreR=60),
        'elbow_140': P(R, armL=(40, 10, 0), armR=(40, 10, 0), foreL=140, foreR=140),
        'pronate': P(R, armL=(60, 20, 0), armR=(60, 20, 0), foreL=60, foreR=60, handL=(0, 0, 90), handR=(0, 0, 90)),
        'supinate': P(R, armL=(60, 20, 0), armR=(60, 20, 0), foreL=60, foreR=60, handL=(0, 0, -90), handR=(0, 0, -90)),
        'wrist_flex': P(R, handL=(70, 0, 0), handR=(-70, 0, 0)),
        'high_knee': P(R, footL=(0.0, 0.42 * sc, 0.30 * sc, -20, 0), hip=(0, -0.02 * sc, 0)),
        'deep_squat': P(R, hip=(0, -0.42 * sc, -0.10 * sc), hipr=(25, 0, 0), sp=(10, 0, 0), sp1=(8, 0, 0),
                        footL=(0.04 * sc, 0, 0.0, 0, 20), footR=(0.04 * sc, 0, 0.0, 0, 20), kneeL=20, kneeR=20),
        'leg_twist': P(R, footL=(0.0, 0, 0.05, 0, 50), footR=(0.0, 0, 0.05, 0, -30), kneeL=40, kneeR=-20),
    }
    return poses


class Evaluator:
    def __init__(self, rig, sk):
        self.rig = rig
        self.sk = sk
        self.names = skin_rig.ALL_BONES
        self.restinv = np.array([np.array(rig.rest[n].inverted()) for n in self.names])
        shell = sk.shell[sk.inv]
        T = sk.tris[shell[sk.tris].all(1)]
        co = sk.co
        n0 = np.cross(co[T[:, 1]] - co[T[:, 0]], co[T[:, 2]] - co[T[:, 0]])
        a0 = np.linalg.norm(n0, axis=1)
        e2 = sum(((co[T[:, i]] - co[T[:, (i + 1) % 3]]) ** 2).sum(1) for i in range(3))
        q = 4 * np.sqrt(3) * (a0 / 2) / np.maximum(e2, 1e-18)
        keep = (a0 > 0.05 * np.median(a0)) & (q > 0.15)
        self.T = T[keep]
        self.n0 = n0[keep] / a0[keep, None]
        self.co = co
        self.co4 = np.c_[co, np.ones(len(co))]

    def regions(self, W):
        dom = W.argmax(1)
        td = dom[self.T]
        maj = np.where(td[:, 1] == td[:, 2], td[:, 1], td[:, 0])
        out = {}
        for j in np.unique(maj):
            g = group_of(self.names[j])
            if g is None:
                continue
            out.setdefault(g, []).append(np.nonzero(maj == j)[0])
        reg = {}
        for g, parts in out.items():
            sel = np.concatenate(parts)
            if len(sel) < 24:
                continue
            side = g.split('.')[-1] if '.' in g else None
            gname = g.split('.')[0]
            bone = {'shoulder': 'upperarm', 'elbow': 'forearm', 'wrist': 'hand', 'hip': 'thigh', 'knee': 'shin', 'chest': 'spine2'}[gname]
            bn = f'{bone}.{side}' if side else bone
            reg[g] = (sel, bn)
        return reg

    def skin_mats(self, M):
        return np.array([np.array(M[n]) for n in self.names]) @ self.restinv

    def deform(self, W, S):
        A = np.einsum('vb,bij->vij', W, S)
        return np.einsum('vij,vj->vi', A, self.co4)[:, :3], A

    def volume(self, P, tri_sel, apex):
        T = self.T[tri_sel]
        a, b, d = P[T[:, 0]] - apex, P[T[:, 1]] - apex, P[T[:, 2]] - apex
        return abs(np.einsum('ij,ij->i', a, np.cross(b, d)).sum()) / 6.0

    def measure(self, W, M, regs):
        S = self.skin_mats(M)
        P, A = self.deform(W, S)
        res = {}
        bi = {n: i for i, n in enumerate(self.names)}
        for g, (sel, bn) in regs.items():
            h = np.array(self.rig.head[bn])
            tl = np.array(self.rig.tail[bn])
            c = self.co[self.T[sel]].mean(1).mean(0)
            ab = tl - h
            u = np.clip((c - h) @ ab / max(ab @ ab, 1e-12), 0, 1)
            apex0 = h + u * ab
            apex1 = (S[bi[bn]] @ np.r_[apex0, 1])[:3]
            v0 = self.volume(self.co, sel, apex0)
            if v0 < 2e-5:      # open sheets (robe panels, skirts) enclose no volume about the bone
                continue
            v1 = self.volume(P, sel, apex1)
            res[g] = v1 / v0
        # inverted triangles: deformed normal vs rest normal carried by the vertex-0 blend
        T = self.T
        n1 = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        carried = np.einsum('tij,tj->ti', A[T[:, 0], :3, :3], self.n0)
        flips = int((np.einsum('ij,ij->i', n1, carried) < 0).sum())
        return res, flips, P

    def ring(self, W, M, P):
        """twist-ring radius ratios (posed / rest) at wrist, mid forearm, upper arm, thigh."""
        out = {}
        S = self.skin_mats(M)
        shell = self.sk.shell[self.sk.inv]
        for s in 'LR':
            for key, bone, u in (('wrist', f'forearm.{s}', 0.92), ('forearm', f'forearm.{s}', 0.5),
                                 ('upperarm', f'upperarm.{s}', 0.3), ('thigh', f'thigh.{s}', 0.25)):
                h = np.array(self.rig.head[bone])
                tl = np.array(self.rig.tail[bone])
                ax = tl - h
                L = np.linalg.norm(ax)
                ax /= L
                c = h + ax * u * L
                d = (self.co - c) @ ax
                rad0 = np.linalg.norm((self.co - c) - d[:, None] * ax, axis=1)
                sel = shell & (np.abs(d) < 0.012) & (rad0 < 0.09)
                if sel.sum() < 6:
                    continue
                bi = self.names.index(bone)
                Mb = S[bi]
                c1 = (Mb @ np.r_[c, 1])[:3]
                ax1 = Mb[:3, :3] @ ax
                q = P[sel] - c1
                rad1 = np.linalg.norm(q - (q @ ax1)[:, None] * ax1, axis=1)
                out[f'{key}.{s}'] = float(rad1.mean() / max(rad0[sel].mean(), 1e-9))
        return out


def run_gate(rig, sk, W_old, W_new, samples, cls, log):
    ev = Evaluator(rig, sk)
    regs_old = ev.regions(W_old)
    report = {'poses': {}, 'clips': {}}
    worst = {'old': {}, 'new': {}}
    ring_worst = {'old': {}, 'new': {}}
    flips = {'old': 0, 'new': 0}
    for name, pose in test_poses(cls, rig.sc).items():
        B, h, _ = rig.solve(pose, cls)
        M = rig.posed(B, h)
        row = {}
        for tag, W in (('old', W_old), ('new', W_new)):
            # the source weights never moved the new bones: evaluate them on the old skeleton motion
            vol, fl, P = ev.measure(W, M, regs_old)
            rg = ev.ring(W, M, P)
            row[tag] = dict(min_volume=round(min(vol.values()), 3) if vol else None, flips=fl,
                            worst_region=min(vol, key=vol.get) if vol else None, ring_min=round(min(rg.values()), 3) if rg else None,
                            worst_ring=min(rg, key=rg.get) if rg else None)
            for g, v in vol.items():
                worst[tag][g] = min(worst[tag].get(g, 9), v)
            for g, v in rg.items():
                ring_worst[tag][g] = min(ring_worst[tag].get(g, 9), v)
            flips[tag] = max(flips[tag], fl)
        report['poses'][name] = row
    for cname, frames in samples.items():
        cw = 9.0
        cf = 0
        for B, h in frames[::4]:
            M = rig.posed(B, h)
            vol, fl, P = ev.measure(W_new, M, regs_old)
            cw = min(cw, min(vol.values())) if vol else cw
            cf = max(cf, fl)
        report['clips'][cname] = dict(min_volume=round(cw, 3), max_flips=cf)
    report['region_min_volume'] = {t: {g: round(v, 3) for g, v in sorted(d.items())} for t, d in worst.items()}
    report['ring_min'] = {t: {g: round(v, 3) for g, v in sorted(d.items())} for t, d in ring_worst.items()}
    report['max_flips'] = flips
    loss_old = 1 - min(worst['old'].values())
    loss_new = 1 - min(worst['new'].values())
    ring_old = min(ring_worst['old'].values())
    ring_new = min(ring_worst['new'].values())
    report['summary'] = dict(worst_volume_loss_old=round(loss_old, 3), worst_volume_loss_new=round(loss_new, 3),
                             worst_ring_old=round(ring_old, 3), worst_ring_new=round(ring_new, 3),
                             passed=bool(loss_new <= loss_old + 0.03 and ring_new >= ring_old - 0.02))
    log('  gate:', report['summary'])
    return report
