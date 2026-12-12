"""Build a hero's human from MPFB (MakeHuman for Blender, CC0 assets): body shape from macros, face from
targets, real skin, eyes, eyebrows and lashes. Per-hero settings live in heroes.json under "human".

    blender -b --factory-startup -noaudio --python-exit-code 1 -P mpfb_head.py -- <hero-id> <out.blend> [preview.png]

MPFB must be installed as a Blender extension, with the makehuman system assets and skins packs in its
user data folder (see README).
"""
import sys
import json
import os
from pathlib import Path
import bpy
import addon_utils

HERE = Path(__file__).resolve().parent
argv = sys.argv[sys.argv.index('--') + 1:]
hero_id, out = argv[0], argv[1]
preview = argv[2] if len(argv) > 2 else None
cfg = json.loads((HERE / 'heroes.json').read_text())[hero_id]['human']
if os.environ.get('MPFB_SKIN'):
    cfg['skin'] = os.environ['MPFB_SKIN']

addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)

macro = TargetService.get_default_macro_info_dict()
macro.update({k: v for k, v in cfg['macro'].items() if k != 'race'})
macro['race'].update(cfg['macro'].get('race', {}))
human = HumanService.create_human(macro_detail_dict=macro, feet_on_ground=True, scale=0.1)
for name, w in cfg.get('targets', {}).items():
    path = TargetService.target_full_path(name)
    if path is None:
        print('MISSING target', name)
        continue
    TargetService.load_target(human, path, weight=w, name=name)

data = Path(LocationService.get_user_data())
HumanService.set_character_skin(str(data / 'skins' / cfg['skin'] / (cfg['skin'] + '.mhmat')), human, skin_type='ENHANCED_SSS')
for kind, asset in (('Eyes', cfg['eyes']), ('Eyebrows', cfg['eyebrows']), ('Eyelashes', cfg['eyelashes'])):
    folder = data / kind.lower() / asset
    HumanService.add_mhclo_asset(str(folder / (asset + '.mhclo')), human, asset_type=kind, subdiv_levels=0,
                                 set_up_rigging=False, interpolate_weights=False, import_subrig=False, import_weights=False)
eye_mat = data / 'eyes' / 'materials' / (cfg['eye_colour'] + '.mhmat')
print('HUMAN', human.name, [o.name for o in bpy.data.objects])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))


def dump(ob):
    """Triangles with one vertex per (vertex, uv) pair, in glTF axes (x, z, -y)."""
    import numpy as np
    dg = bpy.context.evaluated_depsgraph_get()
    me = ob.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    nl = len(me.loops)
    lv = np.zeros(nl, np.int64); me.loops.foreach_get('vertex_index', lv)
    uv = np.zeros(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    lt = np.zeros(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('loops', lt)
    key = np.c_[lv, np.round(uv * 8192).astype(np.int64)]
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    P = co[lv[first]] @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32)
    return dict(P=P, UV=uv[first], T=inv[lt].reshape(-1, 3), V=lv[first])


import numpy as np
parts = {}
for ob in bpy.data.objects:
    if ob.type != 'MESH':
        continue
    kind = 'skin' if ob is human else ob.name.split('.')[-1]
    parts[kind] = dump(ob)
    print('PART', kind, len(parts[kind]['P']), len(parts[kind]['T']))
tex = {'skin': str(data / 'skins' / cfg['skin'] / next(l.split()[1] for l in open(data / 'skins' / cfg['skin'] / (cfg['skin'] + '.mhmat')) if l.startswith('diffuseTexture'))),
       cfg['eyes']: str(data / 'eyes' / 'materials' / (cfg['eye_colour'] + '_eye.png')),
       cfg['eyebrows']: str(data / 'eyebrows' / cfg['eyebrows'] / (cfg['eyebrows'] + '.png')),
       cfg['eyelashes']: str(data / 'eyelashes' / cfg['eyelashes'] / (cfg['eyelashes'] + '.png'))}
npz = os.path.splitext(os.path.abspath(out))[0] + '.npz'
np.savez_compressed(npz, **{f'{k}_{a}': v for k, d_ in parts.items() for a, v in d_.items()})
Path(npz).with_suffix('.json').write_text(json.dumps({'parts': list(parts), 'textures': tex}, indent=1))
print('DUMPED', npz)

if preview:
    import numpy as np
    sc = bpy.context.scene
    sm = human.modifiers.new('subd', 'SUBSURF'); sm.levels = sm.render_levels = 1
    dg = bpy.context.evaluated_depsgraph_get()
    me = human.evaluated_get(dg).to_mesh()
    P = np.array([v.co for v in me.vertices])
    top = P[:, 2].max()
    cx, cy, cz = 0., P[P[:, 2] > top - .25][:, 1].min(), top - .12
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    cam.data.lens = 85
    import mathutils
    def look(ob, eye, at):
        ob.location = eye
        ob.rotation_euler = (mathutils.Vector(at) - mathutils.Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    for nm, loc, e, size in (('key', (.6, -.9, top + .3), 90, .6), ('fill', (-.9, -.6, top), 25, 1.), ('rim', (0, .9, top + .3), 60, .5)):
        L = bpy.data.objects.new(nm, bpy.data.lights.new(nm, 'AREA')); sc.collection.objects.link(L)
        L.data.energy = e; L.data.size = size; look(L, loc, (0, 0, cz))
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.35, .37, .42, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .4
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 640, 800
    shots = []
    for i, ang in enumerate((0.35, -1.45)):
        d = .95
        look(cam, (cx + d * np.sin(ang), cy - d * np.cos(ang), cz + .03), (cx, cy + .09, cz))
        sc.render.filepath = preview.replace('.png', f'-{i}.png')
        bpy.ops.render.render(write_still=True)
        shots.append(sc.render.filepath)
    print('PREVIEW', shots)
