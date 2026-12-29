"""Lay a fallen body down: the trunk on the ground, then every limb, neck and tail on it from the body out."""
import numpy as np

import quat as Q
import rig

TRUNK = ('root', 'hips', 'spine', 'chest', 'belly', 'sternum', 'abdomen', 'core', 'cephal', 'thorax', 'clav', 'scap')


def settle(family, clip, verts, joints, weights, pos, rest, give, fall=None, start=.28, end=.62):
    """Solve the last pose of the fall and lead the rest of the clip into it. `give`: how far the trunk's own weight presses in.
    `fall` = {turn: (pitch, roll) in degrees, trunk: joints, limbs: bool}: for a body shaped unlike its family, which falls from
    how it stands instead of into the family's last pose."""
    times, world, at = clip
    names, parent = family.names, family.parent
    some = np.arange(0, len(verts), max(1, len(verts) // 5000))
    owner = joints[some][np.arange(len(some)), weights[some].argmax(1)]
    inside = np.array([n.startswith(TRUNK) or (p >= 0 and n.startswith('half_') and names[p].startswith(('hips',))) for n, p in zip(names, parent)])
    q, p = world[-1].copy(), at[-1].copy()
    if fall:
        pitch, roll = np.radians(fall['turn'])
        over = Q.mul(Q.about(np.array([0., 0, 1]), roll), Q.about(np.array([1., 0, 0]), pitch))
        hips = pos[names.index('hips')]
        q, p = Q.mul(over, rest), hips + Q.rotate(over, pos - hips)
        if 'trunk' in fall:
            inside = np.array([n.startswith(tuple(fall['trunk'])) for n in names])
    shape = lambda pick: rig.skin(verts[some[pick]], joints[some[pick]], weights[some[pick]], pos, rest, q, p)
    trunk = inside[owner]
    if trunk.any():
        p[:, 1] -= np.percentile(shape(trunk)[:, 1], 12 if fall and not fall.get('limbs', True) else 1) + give
    children = [[k for k, a in enumerate(parent) if a == j] for j in range(len(names))]

    def below(j):
        out = [j]
        for k in children[j]:
            out += below(k)
        return out

    for j, name in enumerate(names):                      # parents come first
        if inside[j] or (fall and not fall.get('limbs', True)):
            continue
        sub = below(j)
        pick = np.flatnonzero(np.isin(owner, sub))
        if len(pick) < 6:
            continue
        cloud = shape(pick) - p[j]
        height = p[j, 1]
        low = cloud[:, 1].min() + height
        if -.03 <= low <= .03:
            continue
        lean = cloud.mean(0) * [1, 0, 1]
        if np.linalg.norm(lean) < .04:                    # hangs or stands straight: falls away from the body
            lean = (p[j] - p[names.index('hips')]) * [1, 0, 1]
        lean = lean / max(1e-6, np.linalg.norm(lean))
        side = np.array([lean[2], 0, -lean[0]])           # about this, a positive turn lowers the far end
        best = None
        ways = [side] if low > 0 else [np.array([np.cos(a), 0, np.sin(a)]) for a in np.arange(0, 2 * np.pi, np.pi / 6)] + [side, -side]
        for way in ways:
            for angle in np.radians(np.arange(3, 100, 3)):
                turned = Q.rotate(Q.about(way, angle), cloud)[:, 1].min() + height
                if (turned <= .01) if low > 0 else (turned >= -.02):
                    if best is None or angle < best[1]:
                        best = (way, angle)
                    break
        if best is None:
            continue
        turn = Q.about(*best)
        for k in sub:
            q[k] = Q.mul(turn, q[k])
            p[k] = p[j] + Q.rotate(turn, p[k] - p[j])
    # Lead the clip into that pose joint by joint, so no bone changes length on the way.
    offset = np.array([pos[j] - (pos[a] if a >= 0 else 0) for j, a in enumerate(parent)])
    t = np.clip((times / times[-1] - start) / (end - start), 0, 1)
    w = t * t * (3 - 2 * t)
    turn, last = Q.mul(world, Q.inv(rest)), Q.mul(q, Q.inv(rest))
    made, out_q, out_p = np.zeros_like(turn), np.zeros_like(world), np.zeros_like(at)
    for j, a in enumerate(parent):
        local = turn[:, j] if a < 0 else Q.mul(Q.inv(turn[:, a]), turn[:, j])
        goal = last[j] if a < 0 else Q.mul(Q.inv(last[a]), last[j])
        goal = np.where((local @ goal)[:, None] < 0, -goal, goal)
        local = Q.unit(local * (1 - w[:, None]) + goal * w[:, None])
        made[:, j] = local if a < 0 else Q.mul(made[:, a], local)
        out_q[:, j] = Q.mul(made[:, j], rest[j])
        out_p[:, j] = at[:, j] * (1 - w[:, None]) + p[j] * w[:, None] if a < 0 or names[j] == 'hips' else out_p[:, a] + Q.rotate(made[:, a], offset[j])
    return times, out_q, out_p
