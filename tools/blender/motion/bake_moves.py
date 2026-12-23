"""Bake performed body motion into the hero motion bank.

    blender --background --python tools/blender/motion/bake_moves.py -- SOURCE_DIR OUT.js

SOURCE_DIR holds the performer GLBs exported from Motion Lab (Ninja.glb, Vigil.glb). Only joint motion is read: no
mesh, texture or other artwork from that project enters this repository.

Every joint is stored as the rotation, in body space, that takes the performer's bind direction to its posed
orientation, so the game can lay the same performance on any hero whatever their proportions or rest pose. Space is
glTF's: +Y up, +Z forward, +X the character's left.
"""
import base64, json, os, sys
import bpy
import numpy as np
from mathutils import Matrix

FPS = 30
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
BONES = [  # source joint, hero joint, source child that gives the limb direction
    ('Hips', 'hips', None), ('Spine', 'spine', None), ('Spine1', 'spine1', None), ('Spine2', 'spine2', None),
    ('Neck', 'neck', None), ('Head', 'head', None),
    *[(f'{s}{a}', f'{b}.{s[0]}', f'{s}{c}' if c else None) for s in ('Left', 'Right') for a, b, c in (
        ('Shoulder', 'shoulder', 'Arm'), ('Arm', 'upperarm', 'ForeArm'), ('ForeArm', 'forearm', 'Hand'), ('Hand', 'hand', None),
        ('UpLeg', 'thigh', 'Leg'), ('Leg', 'shin', 'Foot'), ('Foot', 'foot', 'ToeBase'), ('ToeBase', 'toe', None))],
]
# name: performer, take, start, contact, end (s). The game fits start-contact-end to its own combat timing.
MOVES = {
    'ninja/attack_1': ('Vigil', 'Eclipse', 1.42, 1.92, 2.34),     # overhead cut, stepping through
    'ninja/attack_2': ('Ninja', 'Combo', 1.72, 2.00, 2.62),       # straight thrust from the back hand
    'ninja/attack_3': ('Ninja', 'Spin', 2.82, 3.46, 4.10),        # turning heel kick
    'ninja/attack_4': ('Vigil', 'Eclipse', 2.50, 3.70, 4.15),     # gathered second cut
    'ninja/heavy_slam': ('Vigil', 'Toll', 0.86, 1.98, 2.90),      # leap, hang, bury the blade
    'ninja/dash_strike': ('Vigil', 'Requiem', 2.40, 2.84, 3.70),  # coiled lunge
    'cast_buff': ('Ninja', 'Seal', 0.55, 2.07, 3.00),             # gather, lift, seal at the chest
    'cast_projectile': ('Ninja', 'Seal', 2.90, 3.46, 4.10),       # wind up and send it down the arm
}
LIFT = {'ninja/heavy_slam': .5}  # the performed leap clears a man's height; a skirmish leap does not
SOLES = ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')
FIX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender (Z up, -Y forward) to glTF


def quat(m):
    q = m.to_quaternion().normalized()
    return [q.x, q.y, q.z, q.w]


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name + '.glb'))
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    rig.animation_data_create()
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    return rig


def use(rig, take):
    action = next(a for a in bpy.data.actions if a.name == take or a.name.startswith(take + '_'))
    rig.animation_data.action = action
    if hasattr(action, 'slots') and action.slots:
        rig.animation_data.action_slot = next((s for s in action.slots if s.target_id_type == 'OBJECT'), action.slots[0])


def pose_at(rig, seconds):
    frame = seconds * bpy.context.scene.render.fps + bpy.context.scene.frame_start * 0
    bpy.context.scene.frame_set(int(frame), subframe=frame - int(frame))
    return {s: (FIX @ (rig.matrix_world @ rig.pose.bones[s].matrix).to_3x3().normalized(), FIX @ (rig.matrix_world @ rig.pose.bones[s].matrix).translation) for s, _, _ in BONES}


clips, rest = {}, {}
for performer in sorted({m[0] for m in MOVES.values()}):
    rig = load(performer)
    bind = {s: FIX @ (rig.matrix_world @ rig.data.bones[s].matrix_local).to_3x3().normalized() for s, _, _ in BONES}
    at = {s: FIX @ (rig.matrix_world @ rig.data.bones[s].matrix_local).translation for s, _, _ in BONES}
    rest[performer] = [[round(v, 4) for v in (at[c] - at[s]).normalized()] if c else 0 for s, _, c in BONES]
    height = at['Hips'].y
    for name, (who, take, start, contact, end) in MOVES.items():
        if who != performer:
            continue
        use(rig, take)
        count = round((end - start) * FPS) + 1
        times = np.linspace(start, end, count)
        q, hips, soles = np.zeros((count, len(BONES), 4)), np.zeros((count, 3)), np.zeros(count)
        for f, t in enumerate(times):
            pose = pose_at(rig, t)
            hips[f] = np.array(pose['Hips'][1]) / height
            soles[f] = min(pose[j][1].y - at[j].y for j in SOLES) / height
            for b, (s, _, _) in enumerate(BONES):
                q[f, b] = quat(pose[s][0] @ bind[s].inverted())
        for f in range(1, count):
            flip = (q[f] * q[f - 1]).sum(1) < 0
            q[f, flip] *= -1
        # Video-derived takes carry a frame of jitter: a light binomial pass, twice, ends held.
        for _ in range(2):
            q[1:-1] = .25 * q[:-2] + .5 * q[1:-1] + .25 * q[2:]
            hips[1:-1] = .25 * hips[:-2] + .5 * hips[1:-1] + .25 * hips[2:]
        q /= np.linalg.norm(q, axis=2, keepdims=True)
        # Height is stored as the clearance under the lower foot, so a hero with other proportions still stands on
        # the ground: the game drops or raises the hips until its own lower foot has this clearance.
        hips[:, 1] = np.convolve(np.pad(np.maximum(0, soles - np.minimum(soles.min(), .02) - .015), 2, 'edge'), [.1, .2, .4, .2, .1], 'valid')
        # Travel belongs to the game; keep only the sway about a slow average of the path.
        reach = np.arange(-2 * FPS, 2 * FPS + 1); slow = np.exp(-.5 * (reach / (.3 * FPS)) ** 2); slow /= slow.sum()
        for axis in (0, 2):
            path = hips[:, axis]
            hips[:, axis] = .8 * (path - np.convolve(np.pad(path, 2 * FPS, 'edge'), slow, 'valid'))
        hips[:, 1] *= LIFT.get(name, 1)
        data = np.concatenate([np.round(q * 32767).astype('<i2').ravel(), np.round(hips * 16383).clip(-32767, 32767).astype('<i2').ravel()])
        clips[name] = {'rest': performer, 'frames': count, 'duration': round(end - start, 3), 'contact': round((contact - start) / (end - start), 4), 'data': base64.b64encode(data.tobytes()).decode()}
        print('BAKED', name, count, 'lift', hips[:, 1].min().round(3), hips[:, 1].max().round(3))
with open(OUT, 'w') as f:
    f.write('// Generated by tools/blender/motion/bake_moves.py from Motion Lab performances (joint motion only). Do not edit.\n')
    f.write('export const MOTION_BANK = ' + json.dumps({'joints': [h for _, h, _ in BONES], 'rest': rest, 'clips': clips}, separators=(',', ':')) + ';\n')
print('WROTE', os.path.getsize(OUT))
