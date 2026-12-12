"""The hero rig posed like its turnaround art. The art mesh is bound in this pose."""
import numpy as np
from gltf_rig import Glb

ARM_DROP_DEG = 21.4   # sheet arms hang ~71 deg below horizontal; the rig rests at ~50


def rot_z(deg, pivot):
    t = np.radians(deg); c, s = np.cos(t), np.sin(t)
    R = np.eye(4); R[:2, :2] = [[c, -s], [s, c]]
    T = np.eye(4); T[:3, 3] = pivot; Ti = np.eye(4); Ti[:3, 3] = -np.asarray(pivot)
    return T @ R @ Ti


def descendants(g, node):
    out, stack = [], [node]
    while stack:
        n = stack.pop(); out.append(n)
        stack += g.doc['nodes'][n].get('children', [])
    return out


def art_pose(path, drop=ARM_DROP_DEG):
    """World matrices of every skin joint in the art pose, keyed by joint name."""
    g = Glb(path)
    W = g.world()
    D = {n: W[n].copy() for n in W}
    for side, sign in (('L', -1), ('R', 1)):
        up = g.joints[g.names.index(f'upperarm.{side}')]
        pivot = W[up][:3, 3]
        R = rot_z(sign * drop, pivot)
        moved = set(descendants(g, up))
        tw = f'upperarm_twist.{side}'
        if tw in g.names:
            moved |= set(descendants(g, g.joints[g.names.index(tw)]))
        for n in moved:
            D[n] = R @ W[n]
    return g, {name: D[j] for j, name in zip(g.joints, g.names)}


if __name__ == '__main__':
    import sys
    g, D = art_pose(sys.argv[1])
    for k in ('upperarm.L', 'forearm.L', 'hand.L', 'hand.R', 'forearm_twist.L'):
        print(k, np.round(D[k][:3, 3], 3))
