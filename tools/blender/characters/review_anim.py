"""Cycles contact sheets of baked clips (review only; not part of the shipped assets)."""
import math
import os

try:
    import bpy
    from mathutils import Matrix, Vector
except ImportError:  # assembling sheets outside Blender
    bpy = None

CLIPS = ['idle_combat', 'strafe_l', 'attack_2', 'death', 'cast_projectile', 'run'] if __import__('os').environ.get('REVIEW_SHORT') else ['idle', 'idle_combat', 'walk', 'run', 'sprint', 'strafe_l', 'backpedal', 'attack_1', 'attack_2', 'attack_3', 'attack_4', 'heavy_slam', 'dash_strike', 'cast_channel', 'cast_release', 'cast_projectile', 'cast_buff', 'cast_aoe', 'hit', 'hit_heavy', 'stagger', 'death', 'victory', 'dodge', 'jump_start', 'land', 'interact', 'emote_bow']


def setup(res=(220, 300)):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 6
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.58, 0.62, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sc.collection.objects.link(sun)
    sun.rotation_euler = (0.8, 0.15, 0.6)
    sun.data.energy = 3.5
    me = bpy.data.meshes.new('floor')
    me.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)])
    fl = bpy.data.objects.new('floor', me)
    sc.collection.objects.link(fl)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.5
    return cam


def look(cam, pos, tgt):
    f = (tgt - pos).normalized()
    r = f.cross(Vector((0, 0, 1))).normalized()
    u = r.cross(f)
    cam.matrix_world = Matrix.Translation(pos) @ Matrix((r, u, -f)).transposed().to_4x4()


def render(arm, ob, rig, samples, cls, out, clips=None, per=6, yaw=35):
    import json
    os.makedirs(out, exist_ok=True)
    cam = setup()
    sc = bpy.context.scene
    tgt = Vector((0, 0, 0.9))
    a = math.radians(yaw)
    look(cam, tgt + Vector((math.sin(a) * 4, -math.cos(a) * 4, 0.35)), tgt)
    rows = []
    for name in (clips or CLIPS):
        act = bpy.data.actions.get(name)
        if act is None:
            continue
        arm.animation_data.action = act
        arm.animation_data.action_slot = act.slots[0]
        n = len(samples[name]) - 1
        frames = [round(i * n / (per - 1)) for i in range(per)]
        imgs = []
        for f in frames:
            sc.frame_set(f)
            p = os.path.join(out, f'{name}_{f:03d}.png')
            sc.render.filepath = p
            bpy.ops.render.render(write_still=True)
            imgs.append((f, p))
        rows.append((name, imgs))
    with open(out + '.json', 'w') as fh:
        json.dump(rows, fh)
    return out + '.json'


def assemble(manifest, per=6, rows_per=4):
    """run with system python (needs Pillow): python3 review_anim.py <out>.json"""
    import json
    from PIL import Image, ImageDraw
    rows = json.load(open(manifest))
    W, H = 220, 300
    out = []
    for k in range(0, len(rows), rows_per):
        chunk = rows[k:k + rows_per]
        sheet = Image.new('RGB', (W * per, (H + 16) * len(chunk)), (30, 30, 34))
        d = ImageDraw.Draw(sheet)
        for r, (name, imgs) in enumerate(chunk):
            for c, (f, p) in enumerate(imgs):
                sheet.paste(Image.open(p).convert('RGB'), (c * W, r * (H + 16) + 16))
                d.text((c * W + 4, r * (H + 16) + 2), f'{name} f{f}', fill=(230, 230, 230))
        pth = manifest[:-5] + f'_{k // rows_per}.png'
        sheet.save(pth)
        out.append(pth)
    return out


if __name__ == '__main__':
    import sys
    print(assemble(sys.argv[1]))
