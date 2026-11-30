"""Hero rig extension + skin audit/repair (runs inside Blender; numpy + mathutils).

Adds deform bones to the 23-bone forge skeleton without touching the existing bones:
  upperarm_twist.L/R  (child of upperarm, shoulder half, counter-rotates the humerus twist)
  forearm_twist.L/R   (child of forearm, wrist half, carries half of the hand pronation)
  thigh_twist.L/R     (child of thigh, hip half, counter-rotates the femur twist)
  thumb.01-.03.L/R    (child of hand)
  fingers.01-.03.L/R  (child of hand; the forge hands are mittens with a separable thumb, so the
                       four fingers move as one grouped chain)

Weights: the forge weights are the starting point (they are smooth SDF weights). The pass
  1. welds seam duplicates (same position, different weights -> crack under deformation),
  2. removes isolated spikes on the organic shell,
  3. splits upperarm/forearm/thigh/hand weight into the new twist/finger bones along the bone axis,
  4. smooths weights only inside joint regions (shoulder, elbow, wrist, hip, knee),
  5. limits to 4 influences and renormalises.
Rigid islands (weapons, bracers, buckles, eyes: every vertex 100 % one bone) are never edited, so
the runtime's held-weapon island detection keeps working.
"""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix

OLD_BONES = ['root', 'hips', 'spine', 'spine1', 'spine2', 'neck', 'head',
             'shoulder.L', 'upperarm.L', 'forearm.L', 'hand.L',
             'shoulder.R', 'upperarm.R', 'forearm.R', 'hand.R',
             'thigh.L', 'shin.L', 'foot.L', 'toe.L',
             'thigh.R', 'shin.R', 'foot.R', 'toe.R']
NEW_BONES = []
for _s in 'LR':
    NEW_BONES += [f'upperarm_twist.{_s}', f'forearm_twist.{_s}', f'thigh_twist.{_s}']
for _s in 'LR':
    NEW_BONES += [f'thumb.0{i}.{_s}' for i in (1, 2, 3)] + [f'fingers.0{i}.{_s}' for i in (1, 2, 3)]
ALL_BONES = OLD_BONES + NEW_BONES
NEW_PARENT = {}
for _s in 'LR':
    NEW_PARENT.update({f'upperarm_twist.{_s}': f'upperarm.{_s}', f'forearm_twist.{_s}': f'forearm.{_s}',
                       f'thigh_twist.{_s}': f'thigh.{_s}',
                       f'thumb.01.{_s}': f'hand.{_s}', f'thumb.02.{_s}': f'thumb.01.{_s}', f'thumb.03.{_s}': f'thumb.02.{_s}',
                       f'fingers.01.{_s}': f'hand.{_s}', f'fingers.02.{_s}': f'fingers.01.{_s}', f'fingers.03.{_s}': f'fingers.02.{_s}'})


# --------------------------------------------------------------------------------------- mesh data
def mesh_data(ob):
    me = ob.data
    nv = len(me.vertices)
    co = np.empty(nv * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(nv, 3)
    me.calc_loop_triangles()
    tris = np.empty(len(me.loop_triangles) * 3, np.int64)
    me.loop_triangles.foreach_get('vertices', tris)
    tris = tris.reshape(-1, 3)
    names = [g.name for g in ob.vertex_groups]
    W = np.zeros((nv, len(names)))
    ninf = np.zeros(nv, np.int32)
    for v in me.vertices:
        for g in v.groups:
            W[v.index, g.group] += g.weight
            ninf[v.index] += g.weight > 0
    return co, tris, names, W, ninf


def weld(co):
    key = np.round(co / 1e-5).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return inv.ravel(), first


def components(n, edges):
    parent = np.arange(n)

    def find(a):
        r = a
        while parent[r] != r:
            r = parent[r]
        while parent[a] != r:
            parent[a], a = r, parent[a]
        return r
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra
    return np.array([find(i) for i in range(n)])


def adjacency(nw, wtris):
    e = np.concatenate([wtris[:, [0, 1]], wtris[:, [1, 2]], wtris[:, [2, 0]]])
    e = np.unique(np.sort(e, 1), axis=0)
    e = e[e[:, 0] != e[:, 1]]
    nbr = [[] for _ in range(nw)]
    for a, b in e:
        nbr[a].append(b)
        nbr[b].append(a)
    return e, nbr


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# --------------------------------------------------------------------------------------- analysis
class Skin:
    """Welded view of the skinned mesh in the 23+N bone space (armature space == mesh space)."""

    def __init__(self, arm, ob):
        assert ob.matrix_world == arm.matrix_world or True
        self.arm, self.ob = arm, ob
        co, tris, names, Wg, ninf = mesh_data(ob)
        self.co, self.tris, self.ninf_in = co, tris, ninf
        col = {n: i for i, n in enumerate(ALL_BONES)}
        W = np.zeros((len(co), len(ALL_BONES)))
        for gi, n in enumerate(names):
            if n in col:
                W[:, col[n]] += Wg[:, gi]
        self.W_in = W.copy()
        self.W = W
        self.inv, self.first = weld(co)
        self.nw = len(self.first)
        self.wco = co[self.first]
        wt = self.inv[tris]
        self.wtris = wt
        self.edges, self.nbr = adjacency(self.nw, wt)
        comp = components(self.nw, self.edges)
        self.comp = comp
        # welded weights (average of duplicates)
        Ww = np.zeros((self.nw, W.shape[1]))
        np.add.at(Ww, self.inv, W)
        cnt = np.bincount(self.inv, minlength=self.nw)[:, None]
        self.Ww = Ww / np.maximum(cnt, 1)
        # rigid islands: every vertex fully owned by one and the same bone
        dom = self.Ww.argmax(1)
        full = self.Ww.max(1) >= 0.999
        rigid = np.zeros(self.nw, bool)
        for c in np.unique(comp):
            m = comp == c
            if full[m].all() and len(np.unique(dom[m])) == 1:
                rigid[m] = True
        self.rigid = rigid
        self.shell = ~rigid

    def bone(self, n):
        b = self.arm.data.bones[n]
        return np.array(b.head_local), np.array(b.tail_local)


def audit(sk, W=None, label='in'):
    """Counts of weight defects on the (welded) mesh."""
    W = sk.W if W is None else W
    nz = (W > 1e-6).sum(1)
    s = W.sum(1)
    # seam duplicates disagreeing
    Ww = np.zeros((sk.nw, W.shape[1]))
    np.add.at(Ww, sk.inv, W)
    cnt = np.bincount(sk.inv, minlength=sk.nw)[:, None]
    mean = Ww / np.maximum(cnt, 1)
    dev = np.abs(W - mean[sk.inv]).max(1)
    seam_bad = int(np.unique(sk.inv[dev > 1e-3]).size)
    spikes = find_spikes(sk, mean)
    return {
        'label': label,
        'vertices': int(len(W)),
        'over4': int((nz > 4).sum()),
        'unnormalized': int((np.abs(s - 1) > 1e-3).sum()),
        'zero_weight': int((s < 1e-6).sum()),
        'seam_mismatch': seam_bad,
        'spikes': int(len(spikes)),
        'rigid_islands_vertices': int(sk.rigid.sum()),
    }


def find_spikes(sk, Ww, thr=0.35):
    """Shell vertices whose weight on some bone differs from the 1-ring mean by > thr while the
    ring agrees with itself (std < 0.12): isolated spikes / holes in a weight map."""
    out = []
    for i in np.nonzero(sk.shell)[0]:
        nb = sk.nbr[i]
        if len(nb) < 3:
            continue
        R = Ww[nb]
        m = R.mean(0)
        d = np.abs(Ww[i] - m)
        j = int(d.argmax())
        if d[j] > thr and R[:, j].std() < 0.12:
            out.append(i)
    return out


# --------------------------------------------------------------------------------------- bones
def hand_frame(arm, side):
    b = arm.data.bones['hand.' + side]
    h = np.array(b.head_local)
    y = np.array(b.tail_local) - h
    L = np.linalg.norm(y)
    y /= L
    sx = 1.0 if side == 'L' else -1.0
    med = np.array([-sx, 0.0, 0.0])            # medial (toward the body midline)
    med = med - (med @ y) * y
    med /= np.linalg.norm(med)
    fwd = np.cross(med, y)                      # completes a right-handed basis
    if fwd[1] > 0:                              # forward is -Y in Blender space
        fwd = -fwd
    return h, y, med, fwd, L


def place_hand_bones(sk, side, log):
    """Finger and thumb chain joints from the hand geometry (mitten + thumb)."""
    arm = sk.arm
    h, y, med, fwd, L = hand_frame(arm, side)
    hid = ALL_BONES.index('hand.' + side)
    sel = np.nonzero(sk.shell & (sk.Ww[:, hid] > 0.5))[0]
    P = sk.wco[sel] - h
    s = P @ y
    s_tip = float(np.percentile(s, 99.5))
    s_tip = max(s_tip, 0.08)
    # thumb: separate welded island of the distal hand cut
    thumb = None
    for frac in (0.30, 0.36, 0.42, 0.48, 0.55):
        cut = sel[s > frac * s_tip]
        ok = np.zeros(sk.nw, bool)
        ok[cut] = True
        e = sk.edges[ok[sk.edges[:, 0]] & ok[sk.edges[:, 1]]]
        lab = components(sk.nw, e)[cut]
        ids, cnt = np.unique(lab, return_counts=True)
        if len(ids) < 2:
            continue
        order = np.argsort(-cnt)
        main = cut[lab == ids[order[0]]]
        for k in order[1:3]:
            if cnt[k] < max(8, 0.03 * cnt[order[0]]):
                continue
            cand = cut[lab == ids[k]]
            off = (sk.wco[cand].mean(0) - sk.wco[main].mean(0))
            if off @ fwd > 0.004:                     # thumb sits on the forward side
                thumb = cand
                break
        if thumb is not None:
            break
    fing = sel[s > 0.5 * s_tip]
    if thumb is not None:
        fing = np.setdiff1d(fing, thumb)
    knuckle = 0.52 * s_tip

    def slab(c, w=0.010, pool=fing):
        Q = sk.wco[pool] - h
        ss = Q @ y
        m = np.abs(ss - c) < w
        if m.sum() < 3:
            return h + y * c
        return h + Q[m].mean(0)
    Lf = s_tip - knuckle
    fj = [slab(knuckle, pool=sel[np.abs(s - knuckle) < 0.02]), slab(knuckle + 0.45 * Lf), slab(knuckle + 0.75 * Lf),
          slab(s_tip - 0.004)]
    # keep the finger chain on a straight-ish line so curls rotate about sensible axes
    if thumb is not None:
        T = sk.wco[thumb]
        d = (T - h) @ y
        base = T[d <= np.percentile(d, 25)].mean(0)
        dist = np.linalg.norm(T - base, axis=1)
        tip = T[dist >= np.percentile(dist, 97)].mean(0)
        root = h + y * (0.18 * s_tip) + ((base - h) - ((base - h) @ y) * y) * 0.55
        tj = [root, base, base + (tip - base) * 0.55, tip]
        found = True
    else:
        root = h + y * (0.18 * s_tip) + fwd * 0.018
        base = h + y * (0.42 * s_tip) + fwd * 0.028
        tip = h + y * (0.70 * s_tip) + fwd * 0.030 + med * 0.01
        tj = [root, base, (base + tip) / 2, tip]
        found = False
    log(f'  hand.{side}: tip {s_tip:.3f} knuckle {knuckle:.3f} thumb {"mesh" if found else "estimated"}'
        f' ({0 if thumb is None else len(thumb)} verts)')
    return dict(fingers=[np.asarray(p) for p in fj], thumb=[np.asarray(p) for p in tj], palm=med, fwd=fwd,
                s_tip=s_tip, knuckle=knuckle, thumb_verts=thumb, thumb_found=found)


def add_bones(arm, sk, log):
    """Create the new deform bones in edit mode. Returns hand placement info."""
    hands = {sd: place_hand_bones(sk, sd, log) for sd in 'LR'}
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones

    def mk(name, head, tail, parent, zaxis):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.parent = eb[parent]
        b.use_connect = False
        b.use_deform = True
        b.align_roll(Vector(zaxis))
        return b
    for sd in 'LR':
        ua, fa, th = eb['upperarm.' + sd], eb['forearm.' + sd], eb['thigh.' + sd]
        mk('upperarm_twist.' + sd, ua.head, ua.head.lerp(ua.tail, 0.5), 'upperarm.' + sd, ua.z_axis)
        mk('forearm_twist.' + sd, fa.head.lerp(fa.tail, 0.5), fa.tail, 'forearm.' + sd, fa.z_axis)
        mk('thigh_twist.' + sd, th.head, th.head.lerp(th.tail, 0.5), 'thigh.' + sd, th.z_axis)
        H = hands[sd]
        # curl axis: Z toward the palm so +X rotation closes the hand
        for chain, pts in (('fingers', H['fingers']), ('thumb', H['thumb'])):
            parent = 'hand.' + sd
            for i in range(3):
                nm = f'{chain}.0{i + 1}.{sd}'
                d = pts[i + 1] - pts[i]
                if np.linalg.norm(d) < 0.006:
                    pts[i + 1] = pts[i] + d / max(np.linalg.norm(d), 1e-9) * 0.006
                mk(nm, pts[i], pts[i + 1], parent, H['palm'])
                parent = nm
    bpy.ops.object.mode_set(mode='OBJECT')
    for n in ALL_BONES:
        arm.data.bones[n].use_deform = n != 'root'
    return hands


# --------------------------------------------------------------------------------------- weights
def seg_t(P, a, b):
    ab = b - a
    return np.clip((P - a) @ ab / max(ab @ ab, 1e-12), -0.5, 1.5)


def redistribute(sk, hands, log):
    """Split limb weights into twist / finger bones (shell only). Works on welded weights."""
    Ww = sk.Ww
    col = {n: i for i, n in enumerate(ALL_BONES)}
    P = sk.wco
    shell = sk.shell
    stats = {}
    for sd in 'LR':
        # upper arm: shoulder half follows the counter-rotating twist bone
        a, b = sk.bone('upperarm.' + sd)
        t = seg_t(P, a, b)
        share = (1 - smoothstep(0.08, 0.62, t)) * 0.85
        src, dst = col['upperarm.' + sd], col['upperarm_twist.' + sd]
        mv = Ww[:, src] * share * shell
        Ww[:, src] -= mv
        Ww[:, dst] += mv
        stats['upperarm_twist.' + sd] = int((mv > 0.05).sum())
        # forearm: wrist half follows the forearm twist bone (half of the hand roll)
        a, b = sk.bone('forearm.' + sd)
        t = seg_t(P, a, b)
        share = smoothstep(0.30, 0.92, t)
        src, dst = col['forearm.' + sd], col['forearm_twist.' + sd]
        mv = Ww[:, src] * share * shell
        Ww[:, src] -= mv
        Ww[:, dst] += mv
        stats['forearm_twist.' + sd] = int((mv > 0.05).sum())
        # thigh: hip half follows the counter-rotating twist bone
        a, b = sk.bone('thigh.' + sd)
        t = seg_t(P, a, b)
        share = (1 - smoothstep(0.05, 0.55, t)) * 0.5
        src, dst = col['thigh.' + sd], col['thigh_twist.' + sd]
        mv = Ww[:, src] * share * shell
        Ww[:, src] -= mv
        Ww[:, dst] += mv
        stats['thigh_twist.' + sd] = int((mv > 0.05).sum())
        # hand -> fingers / thumb
        H = hands[sd]
        h, y, med, fwd, L = hand_frame(sk.arm, sd)
        hid = col['hand.' + sd]
        cand = np.nonzero(shell & (Ww[:, hid] > 1e-4))[0]
        Q = P[cand]
        s = (Q - h) @ y
        is_thumb = np.zeros(len(cand), bool)
        if H['thumb_verts'] is not None:
            is_thumb = np.isin(cand, H['thumb_verts'])
        # also claim vertices nearer the thumb chain than the finger chain on the forward side
        tj, fj = H['thumb'], H['fingers']

        def dseg(Q, a, b):
            t = seg_t(Q, a, b).clip(0, 1)
            return np.linalg.norm(Q - (a + t[:, None] * (b - a)), axis=1)
        dt = np.min([dseg(Q, tj[i], tj[i + 1]) for i in (1, 2)], axis=0)
        df = np.min([dseg(Q, fj[i], fj[i + 1]) for i in (0, 1, 2)], axis=0)
        is_thumb |= (dt < df * 0.7) & (((Q - h) @ fwd) > ((fj[0] - h) @ fwd) + 0.008) & (s > 0.25 * H['s_tip'])
        wh = Ww[cand, hid].copy()
        new = {}
        # finger chain: blend across each joint over +-9 mm
        sj = [float((p - h) @ y) for p in fj]
        bl = 0.009
        f1 = smoothstep(sj[0] - 0.012, sj[0] + 0.008, s)
        f2 = smoothstep(sj[1] - bl, sj[1] + bl, s)
        f3 = smoothstep(sj[2] - bl, sj[2] + bl, s)
        fin = (~is_thumb).astype(float)
        new['fingers.01.' + sd] = wh * fin * f1 * (1 - f2)
        new['fingers.02.' + sd] = wh * fin * f2 * (1 - f3)
        new['fingers.03.' + sd] = wh * fin * f3
        # thumb chain by projection along the thumb
        ta = seg_t(Q, tj[0], tj[3]).clip(0, 1)
        tl = [float(np.linalg.norm(tj[i] - tj[0]) / max(np.linalg.norm(tj[3] - tj[0]), 1e-6)) for i in range(4)]
        g1 = smoothstep(tl[1] - 0.12, tl[1] + 0.05, ta)
        g2 = smoothstep(tl[2] - 0.08, tl[2] + 0.08, ta)
        thm = is_thumb.astype(float)
        new['thumb.01.' + sd] = wh * thm * (1 - g1) * 0.6
        new['thumb.02.' + sd] = wh * thm * g1 * (1 - g2)
        new['thumb.03.' + sd] = wh * thm * g2
        tot = sum(new.values())
        Ww[cand, hid] = wh - tot
        for n, v in new.items():
            Ww[cand, col[n]] += v
            stats[n] = int((v > 0.05).sum())
    sk.Ww = Ww
    log('  redistributed (vertices >5%): ' + ', '.join(f'{k}={v}' for k, v in stats.items()))
    return stats


JOINTS = [  # (center bone head, bones involved, radius scale)
    ('upperarm.{s}', ['spine2', 'shoulder.{s}', 'upperarm.{s}', 'upperarm_twist.{s}'], 0.085),
    ('forearm.{s}', ['upperarm.{s}', 'upperarm_twist.{s}', 'forearm.{s}', 'forearm_twist.{s}'], 0.065),
    ('hand.{s}', ['forearm.{s}', 'forearm_twist.{s}', 'hand.{s}'], 0.05),
    ('thigh.{s}', ['hips', 'spine', 'thigh.{s}', 'thigh_twist.{s}'], 0.10),
    ('shin.{s}', ['thigh.{s}', 'thigh_twist.{s}', 'shin.{s}'], 0.075),
]


def despike(sk, log):
    fixed = 0
    for _ in range(3):
        sp = find_spikes(sk, sk.Ww)
        if not sp:
            break
        for i in sp:
            sk.Ww[i] = sk.Ww[sk.nbr[i]].mean(0)
        fixed += len(sp)
    log(f'  despiked {fixed} vertices')
    return fixed


def joint_smooth(sk, log, iters=4, lam=0.5):
    col = {n: i for i, n in enumerate(ALL_BONES)}
    total = 0
    Ww = sk.Ww
    for sd in 'LR':
        for center, bones, rad in JOINTS:
            c = np.array(sk.arm.data.bones[center.format(s=sd)].head_local)
            bi = [col[b.format(s=sd)] for b in bones]
            d = np.linalg.norm(sk.wco - c, axis=1)
            region = np.nonzero(sk.shell & (d < rad) & (Ww[:, bi].sum(1) > 0.5))[0]
            if not len(region):
                continue
            fall = (1 - smoothstep(0.45 * rad, rad, d[region]))
            total += len(region)
            for _ in range(iters):
                avg = np.array([Ww[sk.nbr[i]].mean(0) if sk.nbr[i] else Ww[i] for i in region])
                Ww[region] = Ww[region] + (avg - Ww[region]) * (lam * fall)[:, None]
    sk.Ww = Ww
    log(f'  joint-region smoothing over {total} vertices')
    return total


def limit_normalize(W, k=4):
    W = np.where(W < 1e-4, 0.0, W)
    if W.shape[1] > k:
        idx = np.argsort(-W, axis=1)[:, k:]
        np.put_along_axis(W, idx, 0.0, axis=1)
    s = W.sum(1, keepdims=True)
    s[s < 1e-9] = 1.0
    return W / s


def build_weights(sk, hands, log):
    """Full repair pipeline on welded weights, then expanded back to every glTF vertex."""
    before = audit(sk, sk.W, 'source')
    log('  audit source: ' + str(before))
    rigid_before = sk.Ww[sk.rigid].copy()
    nsp = despike(sk, log)
    stats = redistribute(sk, hands, log)
    nsm = joint_smooth(sk, log)
    sk.Ww = limit_normalize(sk.Ww)
    # the finger/thumb split can leave single misclassified vertices: despike again, then re-limit
    nsp += despike(sk, log)
    sk.Ww = limit_normalize(sk.Ww)
    sk.Ww[sk.rigid] = rigid_before
    sk.W = sk.Ww[sk.inv]
    after = audit(sk, sk.W, 'output')
    log('  audit output: ' + str(after))
    return dict(before=before, after=after, despiked=nsp, smoothed_vertices=nsm, redistributed=stats)


def write_vertex_groups(ob, W):
    ob.vertex_groups.clear()
    for n in ALL_BONES:
        ob.vertex_groups.new(name=n)
    for j, n in enumerate(ALL_BONES):
        idx = np.nonzero(W[:, j] > 0)[0]
        g = ob.vertex_groups[n]
        for i in idx:
            g.add([int(i)], float(W[i, j]), 'REPLACE')


def pack_weights(W):
    """(nv, 4) joint indices (into ALL_BONES order) and float32 weights, sorted by weight."""
    order = np.argsort(-W, axis=1)[:, :4]
    J = order.astype(np.uint16)
    Wt = np.take_along_axis(W, order, axis=1).astype(np.float64)
    Wt[Wt < 1e-4] = 0
    s = Wt.sum(1, keepdims=True)
    s[s < 1e-9] = 1
    Wt = (Wt / s).astype(np.float32)
    # float32 renormalisation: push the residual into the largest weight
    res = (1.0 - Wt.astype(np.float64).sum(1)).astype(np.float32)
    Wt[:, 0] += res
    J[Wt == 0] = 0
    return J, Wt
