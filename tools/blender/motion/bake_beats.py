"""Bake the in-between body beats (a hard landing, a hard stop, a stumble) into their own lazy bank.

    python3 tools/blender/motion/bake_beats.py AJIAN/Motions/BVH game/src/three/motion-beats.generated.js

AJIAN is a checkout of ajian-motion (MIT, Copyright (c) 2026 Ajian Motion contributors). Only its generated motion
tracks are read; the Ajian character and its files are under another licence and are never touched. No Blender needed.

The bank has the format of bake_moves.py: every joint is the body-space turn from the performer's rest to the pose,
so motion-moves.js lays it on any hero. Space is glTF's: +Y up, +Z forward, +X the character's left. The source keeps
left on -X, so everything is mirrored in X on the way in.
"""
import base64, json, os, sys
import numpy as np

SRC, OUT = sys.argv[1:3]
FPS = 30
JOINTS = [  # source joint(s), hero joint, source child that gives the limb its direction
    (('hips',), 'hips', None), (('spine',), 'spine', None), (('spine', 'chest'), 'spine1', None), (('chest',), 'spine2', None),
    (('neck',), 'neck', None), (('head',), 'head', None),
    *[((f'{s}{a}',), f'{b}.{s[0].upper()}', f'{s}{c}' if c else None) for s in ('left', 'right') for a, b, c in (
        ('Shoulder', 'shoulder', 'UpperArm'), ('UpperArm', 'upperarm', 'LowerArm'), ('LowerArm', 'forearm', 'Hand'), ('Hand', 'hand', None),
        ('UpperLeg', 'thigh', 'LowerLeg'), ('LowerLeg', 'shin', 'Foot'), ('Foot', 'foot', 'Toes'), ('Toes', 'toe', None))],
]
# name: take, start, contact, end (s), share of the performer's own travel that stays in the pose
BEATS = {
    'land_hard': ('jump/Spring', 1.50, 1.64, 2.10, 1),              # both feet, deep in the knees, up again
    'run_stop': ('move/HardBrake', 2.33, 2.43, 3.02, .4),           # front foot planted, the body rides up over it
    'stumble_f': ('regain/CatchFromRush14', 2.60, 2.84, 3.60, .12), # shoved from behind: two long catching steps
    'stumble_b': ('balance/SaveHeels', 1.05, 1.30, 2.45, .25),      # shoved from the front: back on the heels
}
SOLES = ('leftFoot', 'leftToes', 'rightFoot', 'rightToes')
FLIP = np.diag([-1., 1., 1.])


def about(axis, degrees):
    a = np.radians(degrees); c, s = np.cos(a), np.sin(a); o = np.ones_like(a); z = o * 0
    return np.stack({'x': [o, z, z, z, c, -s, z, s, c], 'y': [c, z, s, z, o, z, -s, z, c], 'z': [c, -s, z, s, c, z, z, z, o]}[axis], -1).reshape(-1, 3, 3)


def load(take):
    """World turns and places of every joint, in metres and glTF axes. The rest pose has no turns, only offsets."""
    lines = open(os.path.join(SRC, take + '.bvh')).read().split('\n'); names, parent, offset, stack, end, i = [], [], [], [], False, 0
    while not lines[i].startswith('MOTION'):
        w = lines[i].split(); i += 1
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); parent.append(stack[-1] if stack else -1); offset.append(np.zeros(3)); end = False
        elif w[0] == 'End': end = True
        elif w[0] == '{': stack.append(None if end else len(names) - 1)
        elif w[0] == '}': stack.pop(); end = False
        elif w[0] == 'OFFSET' and not end: offset[-1] = np.array([float(v) for v in w[1:]])
    count, step = int(lines[i + 1].split()[1]), float(lines[i + 2].split()[2])
    m = np.array([[float(v) for v in line.split()] for line in lines[i + 3:i + 3 + count]])
    turn, at, rest = {}, {}, {}
    for j, name in enumerate(names):
        c = m[:, 3 + 3 * j:6 + 3 * j]; local = about('z', c[:, 0]) @ about('x', c[:, 1]) @ about('y', c[:, 2])
        if parent[j] < 0: turn[name], at[name], rest[name] = local, m[:, :3], m[0, :3] * 0
        else:
            p = names[parent[j]]; turn[name] = turn[p] @ local; at[name] = at[p] + turn[p] @ offset[j]; rest[name] = rest[p] + offset[j]
    return step, {k: FLIP @ v @ FLIP for k, v in turn.items()}, {k: v @ FLIP / 100 for k, v in at.items()}, {k: FLIP @ v / 100 for k, v in rest.items()}


def quat(m):
    """Unit quaternions (x y z w) of a stack of turns, from the largest eigenvector: no branch, no singular case."""
    K = np.zeros((len(m), 4, 4)); a = m
    K[:, 0, 0] = a[:, 0, 0] - a[:, 1, 1] - a[:, 2, 2]; K[:, 1, 1] = a[:, 1, 1] - a[:, 0, 0] - a[:, 2, 2]
    K[:, 2, 2] = a[:, 2, 2] - a[:, 0, 0] - a[:, 1, 1]; K[:, 3, 3] = a[:, 0, 0] + a[:, 1, 1] + a[:, 2, 2]
    for r, c, v in ((1, 0, a[:, 0, 1] + a[:, 1, 0]), (2, 0, a[:, 0, 2] + a[:, 2, 0]), (2, 1, a[:, 1, 2] + a[:, 2, 1]),
                    (3, 0, a[:, 2, 1] - a[:, 1, 2]), (3, 1, a[:, 0, 2] - a[:, 2, 0]), (3, 2, a[:, 1, 0] - a[:, 0, 1])): K[:, r, c] = v
    return np.linalg.eigh(K)[1][:, :, -1]


def knees(at):
    """Degrees each knee and elbow is bent, and that no knee ever goes the wrong way (after neko-animator's limits)."""
    worst = {}
    for side in ('left', 'right'):
        for part, a, b, c, top in (('knee', 'UpperLeg', 'LowerLeg', 'Foot', 150), ('elbow', 'UpperArm', 'LowerArm', 'Hand', 150)):
            u, v = at[side + b] - at[side + a], at[side + c] - at[side + b]
            bend = np.degrees(np.arccos(np.clip((u * v).sum(1) / np.linalg.norm(u, axis=1) / np.linalg.norm(v, axis=1), -1, 1)))
            worst[part] = max(worst.get(part, 0), bend.max()); assert bend.max() < top, (side, part, bend.max())
    return worst


clips, rest = {}, None
for name, (take, start, contact, end, keep) in BEATS.items():
    step, turn, at, base = load(take); height = base['hips'][1] - min(base[s][1] for s in ('leftFoot', 'rightFoot')) + .077
    if rest is None: rest = [[round(float(v), 4) for v in (base[c] - base[s[0]]) / np.linalg.norm(base[c] - base[s[0]])] if c else 0 for s, _, c in JOINTS]
    count = round((end - start) * FPS) + 1; frame = np.clip(np.round(np.linspace(start, end, count) / step).astype(int), 0, len(at['hips']) - 1)
    turn = {k: v[frame] for k, v in turn.items()}; at = {k: v[frame] for k, v in at.items()}; bend = knees(at)
    # Everything is turned so that the body faces the way it finally stands: heading belongs to the game.
    face = turn['hips'][-1] @ [0, 0, 1]; yaw = np.degrees(np.arctan2(face[0], face[2])); home = about('y', np.array([-yaw]))[0]
    q = np.zeros((count, len(JOINTS), 4))
    for b, (src, _, _) in enumerate(JOINTS):
        pair = [quat(home @ turn[s]) for s in src]
        if len(pair) == 2: pair[1] *= np.sign((pair[0] * pair[1]).sum(1, keepdims=True)); pair = [pair[0] + pair[1]]
        q[:, b] = pair[0]
    for f in range(1, count): q[f] *= np.where((q[f] * q[f - 1]).sum(1, keepdims=True) < 0, -1, 1)
    q /= np.linalg.norm(q, axis=2, keepdims=True)
    hips = (at['hips'] - at['hips'][-1]) @ home.T / height * keep
    soles = np.min([at[s][:, 1] - (.077 if s.endswith('Foot') else .026) for s in SOLES], 0) / height
    hips[:, 1] = np.maximum(0, soles - .01)
    data = np.concatenate([np.round(q * 32767).astype('<i2').ravel(), np.round(hips * 16383).clip(-32767, 32767).astype('<i2').ravel()])
    clips[name] = {'rest': 'Ajian', 'frames': count, 'duration': round(end - start, 3), 'contact': round((contact - start) / (end - start), 4), 'data': base64.b64encode(data.tobytes()).decode()}
    print('BAKED', name, count, 'frames, bend', {k: round(float(v)) for k, v in bend.items()}, 'drift', hips[0].round(3), 'yaw', round(float(yaw), 1))
with open(OUT, 'w') as f:
    f.write('// Generated by tools/blender/motion/bake_beats.py from ajian-motion 6.5 motion tracks (joint motion only, never its character).\n// MIT License, Copyright (c) 2026 Ajian Motion contributors. Full text: public/licenses/character-tools.txt. Do not edit.\n')
    f.write('export const MOTION_BEATS = ' + json.dumps({'joints': [h for _, h, _ in JOINTS], 'rest': {'Ajian': rest}, 'clips': clips}, separators=(',', ':')) + ';\n')
print('WROTE', os.path.getsize(OUT))
