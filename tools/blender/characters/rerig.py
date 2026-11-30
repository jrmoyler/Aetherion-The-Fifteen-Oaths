"""Re-rig, re-skin and re-animate the 30 forge heroes (Blender 5.2, headless).

  blender -b --factory-startup --python tools/blender/characters/rerig.py -- oath-04-ninja [...|all] [--out DIR] [--review]

For each hero it imports the shipped GLB (game/public/assets/characters/<id>.glb), adds the twist /
finger bones (skin_rig.py), repairs and redistributes the skin weights, bakes every clip of
anim_clips.py on the extended rig, runs the deformation gate (deform_gate_heroes.py) and writes
into --out (default: tools/blender/characters/build/):
  <id>.rig.glb       armature + baked animations exported by Blender's glTF exporter
  <id>.weights.bin   uint16 joints[nv*4] + float32 weights[nv*4] + float32 positions[nv*3] (glTF axes)
  <id>.rig.json      bone list, new-bone parents, clip table (duration, contact), skin audit, gate
The shipped GLB is then rebuilt by tools/characters/anim-forge.mjs, which transplants bones,
weights and clips into the original file so mesh, UVs, materials and textures stay byte-identical.
Deterministic: no randomness, fixed sampling (60 fps bake), sorted outputs.
"""
import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SRC = os.path.join(ROOT, 'game', 'public', 'assets', 'characters')

import bpy
import numpy as np
from bpy_extras import anim_utils

import skin_rig
import anim_forge
import anim_clips
import deform_gate_heroes as gate

FPS = anim_forge.FPS
# The hero GLBs as they stood before the re-rig (forge.py + refine_glb.py + the Blender costume
# reconstruction of oath-01/03/14 sorcerers, commit 7e574a9). Every rebuild starts from these bytes, so
# re-running never stacks bones or clips on an already re-rigged file.
SOURCE_REV = '6e5a2587dc2a9e891fbb8a2b9497fd1e20ba3cb8'


def source_glb(hid, out_dir):
    import subprocess
    path = os.path.join(out_dir, 'src', f'{hid}.glb')
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        data = subprocess.check_output(['git', '-C', ROOT, 'show', f'{SOURCE_REV}:game/public/assets/characters/{hid}.glb'])
        with open(path, 'wb') as f:
            f.write(data)
    return path


def log(*a):
    print('[rerig]', *a, flush=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.render.fps_base = 1.0


def import_hero(path):
    bpy.ops.import_scene.gltf(filepath=path, merge_vertices=False, bone_heuristic='BLENDER')
    arm = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE'][0]
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.parent == arm]
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o.parent is None:
            bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    return arm, meshes[0]


def bake(arm, rig, cls, only=None):
    C = anim_clips.clips(cls, rig.sc)
    if arm.animation_data is None:
        arm.animation_data_create()
    table = {}
    samples = {}
    for name in anim_clips.CLIP_ORDER:
        if only and name not in only:
            continue
        c = C[name]
        dur = c['duration']
        n = max(2, int(round(dur * FPS)))
        frames = []
        drops = 0.0
        for f in range(n + 1):
            t = min(f / FPS, dur) if not c['loop'] else (f / n) * dur
            pose = c['fn'](t)
            B, hloc, info = rig.solve(pose, cls)
            drops = max(drops, info['drop'])
            frames.append((B, hloc))
        samples[name] = frames
        # continuity: quaternion hemisphere per bone
        prev = {}
        for B, _ in frames:
            for k, q in B.items():
                if k in prev and prev[k].dot(q) < 0:
                    B[k] = -q
                prev[k] = B[k]
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        arm.animation_data.action = act
        slot = act.slots.new('OBJECT', arm.name)
        arm.animation_data.action_slot = slot
        cb = anim_utils.action_ensure_channelbag_for_slot(act, slot)
        xs = np.arange(n + 1, dtype=np.float64)
        for bn in rig.names:
            pth = f'pose.bones["{bn}"].rotation_quaternion'
            vals = np.array([[fr[0][bn].w, fr[0][bn].x, fr[0][bn].y, fr[0][bn].z] for fr in frames])
            for i in range(4):
                fc = cb.fcurves.new(pth, index=i, group_name=bn)
                fc.keyframe_points.add(n + 1)
                fc.keyframe_points.foreach_set('co', np.stack([xs, vals[:, i]], 1).ravel())
                fc.keyframe_points.foreach_set('interpolation', [1] * (n + 1))   # LINEAR
                fc.update()
        locs = np.array([[fr[1].x, fr[1].y, fr[1].z] for fr in frames])
        for i in range(3):
            fc = cb.fcurves.new('pose.bones["hips"].location', index=i, group_name='hips')
            fc.keyframe_points.add(n + 1)
            fc.keyframe_points.foreach_set('co', np.stack([xs, locs[:, i]], 1).ravel())
            fc.keyframe_points.foreach_set('interpolation', [1] * (n + 1))
            fc.update()
        table[name] = dict(duration=round(n / FPS, 6), frames=n + 1, loop=bool(c['loop']),
                           contact=None if c['contact'] is None else round(c['contact'], 4),
                           max_hip_drop=round(drops, 4))
    arm.animation_data.action = None
    return table, samples


def export_rig(arm, path):
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                              export_optimize_animation_size=False, export_anim_slide_to_zero=True,
                              export_def_bones=False, export_skins=False, export_yup=True, export_extras=False,
                              export_cameras=False, export_lights=False, export_materials='NONE')


def foot_metrics(rig, samples, table):
    """Stance foot ground speed per gait (m/s, model space) for the report and the Node test."""
    out = {}
    for name, v in anim_forge.GAIT_SPEED.items():
        if name not in samples:
            continue
        fr = samples[name]
        speeds = []
        for s in 'LR':
            P = []
            for B, h in fr:
                M = rig.posed(B, h)
                P.append(np.array((M['toe.' + s].translation + M['foot.' + s].translation) * 0.5))
            P = np.array(P)
            for i in range(len(P) - 1):
                if P[i][2] < 0.09 and P[i + 1][2] < 0.09 and abs(P[i + 1][2] - P[i][2]) < 0.004:
                    speeds.append(np.linalg.norm(P[i + 1][:2] - P[i][:2]) * FPS)
        out[name] = dict(target=v, stance_speed_median=round(float(np.median(speeds)), 3) if speeds else None,
                         samples=len(speeds))
    return out


def trace_blade(rig, sk, samples, table):
    """debug: weapon tip / right wrist in character space (x left, y up, z fwd) through combat clips."""
    hid = skin_rig.ALL_BONES.index('hand.R')
    sel = np.nonzero(sk.rigid & (sk.Ww.argmax(1) == hid))[0]
    h = np.array(rig.head['hand.R'])
    if len(sel):
        d = np.linalg.norm(sk.wco[sel] - h, axis=1)
        tip = sk.wco[sel][d.argmax()]
        log('weapon extent', round(float(d.max()), 3))
    else:
        tip = np.array(rig.tail['hand.R'])
    tl = rig.rest['hand.R'].inverted() @ anim_forge.Vector(tip)
    for name in os.environ['RERIG_TRACE'].split(','):
        fr = samples[name]
        n = len(fr) - 1
        rows = []
        for f in range(0, n + 1, max(1, n // 8)):
            B, hl = fr[f]
            M = rig.posed(B, hl)
            t = M['hand.R'] @ tl
            w = M['hand.R'].translation
            rows.append(f'f{f}: tip({t.x:+.2f},{t.z:+.2f},{-t.y:+.2f}) wr({w.x:+.2f},{w.z:+.2f},{-w.y:+.2f})')
        log(name, 'contact', table[name]['contact'], ' | '.join(rows))


def run(hid, out_dir, review=False):
    t0 = time.time()
    reset()
    src = source_glb(hid, out_dir)
    arm, ob = import_hero(src)
    cls = hid.split('-')[-1]
    log(hid, 'imported', len(ob.data.vertices), 'verts')
    sk = skin_rig.Skin(arm, ob)
    W_old = sk.W.copy()
    hands = skin_rig.add_bones(arm, sk, log)
    skin_report = skin_rig.build_weights(sk, hands, log)
    W_new = sk.W
    skin_rig.write_vertex_groups(ob, W_new)
    rig = anim_forge.Rig(arm)
    table, samples = bake(arm, rig, cls)
    log(hid, 'baked', len(table), 'clips')
    gate_report = gate.run_gate(rig, sk, W_old, W_new, samples, cls, log)
    feet = foot_metrics(rig, samples, table)
    if os.environ.get('RERIG_TRACE'):
        trace_blade(rig, sk, samples, table)
    log(hid, 'feet', json.dumps(feet))
    os.makedirs(out_dir, exist_ok=True)
    export_rig(arm, os.path.join(out_dir, f'{hid}.rig.glb'))
    J, Wt = skin_rig.pack_weights(W_new)
    with open(os.path.join(out_dir, f'{hid}.weights.bin'), 'wb') as f:
        f.write(J.astype('<u2').tobytes())
        f.write(Wt.astype('<f4').tobytes())
        # Blender vertex positions in glTF axes: the importer may merge duplicate vertices of some
        # primitives, so anim-forge.mjs maps weights back to glTF vertices by position
        f.write(np.stack([sk.co[:, 0], sk.co[:, 2], -sk.co[:, 1]], 1).astype('<f4').tobytes())
    bones = {n: dict(parent=arm.data.bones[n].parent.name if arm.data.bones[n].parent else None,
                     head=[round(x, 5) for x in arm.data.bones[n].head_local],
                     tail=[round(x, 5) for x in arm.data.bones[n].tail_local]) for n in skin_rig.NEW_BONES}
    co = sk.co
    probes = [0, len(co) // 3, len(co) // 2, len(co) - 1]
    rep = dict(id=hid, cls=cls, source_rev=SOURCE_REV,
               probe_positions={str(i): [round(float(co[i][0]), 5), round(float(co[i][2]), 5), round(float(-co[i][1]), 5)] for i in probes}, vertices=int(len(W_new)), joints=skin_rig.ALL_BONES, new_bones=skin_rig.NEW_BONES,
               new_bone_rest=bones, clips=table, clip_order=anim_clips.CLIP_ORDER, skin=skin_report, gate=gate_report,
               feet=feet, thumb_from_mesh={s: bool(hands[s]['thumb_found']) for s in 'LR'}, leg_scale=round(rig.sc, 4),
               seconds=round(time.time() - t0, 1))
    with open(os.path.join(out_dir, f'{hid}.rig.json'), 'w') as f:
        json.dump(rep, f, indent=1, sort_keys=True, default=float)
    if review:
        import review_anim
        review_anim.render(arm, ob, rig, samples, cls, os.path.join(out_dir, 'review', hid))
    log(hid, f'done in {time.time() - t0:.1f}s')
    return rep


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = os.path.join(HERE, 'build')
    ids, review = [], False
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--out':
            out = argv[i + 1]
            i += 2
            continue
        if a == '--review':
            review = True
        elif a == 'all':
            ids += sorted(f[:-4] for f in os.listdir(SRC) if f.startswith('oath-') and f.endswith('.glb'))
        else:
            ids.append(a)
        i += 1
    for hid in ids:
        run(hid, out, review)


if __name__ == '__main__':
    main()
