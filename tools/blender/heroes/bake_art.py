"""Blender 5.3.1: reduce the carved art volume to a game mesh and bake the art onto it.

blender -b --factory-startup -noaudio --python-exit-code 1 -P bake_art.py -- hull.npz out_dir [tris] [tex]
Writes out_dir/low.npz (positions, normals, uv, faces) and out_dir/albedo.png.
"""
import sys
from pathlib import Path
import numpy as np
import bpy, bmesh

sys.path.insert(0, str(Path(__file__).resolve().parent))
args = sys.argv[sys.argv.index('--') + 1:]
src, out = Path(args[0]), Path(args[1])
tris = int(args[2]) if len(args) > 2 else 26000
tex = int(args[3]) if len(args) > 3 else 2048
rig = args[4] if len(args) > 4 else None
out.mkdir(parents=True, exist_ok=True)
d = np.load(src)
V, F, C = d['verts'], d['faces'], d['colors']
# The art is sRGB; Blender colour attributes are scene-linear.
C = np.where(C <= .04045, C / 12.92, ((C + .055) / 1.055) ** 2.4).astype(np.float32)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def make(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set('loop_start', np.arange(0, faces.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(faces), 3))
    me.update(); me.validate()
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
    return ob

# glTF is Y-up; Blender is Z-up. Keep the data in glTF axes and only rotate for nothing: the bake is axis-free.
high = make('high', V, F)
col = high.data.color_attributes.new('art', 'FLOAT_COLOR', 'POINT')
col.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1), np.float32)], 1).ravel())
for p in high.data.polygons: p.use_smooth = True

low = make('low', V, F)
for p in low.data.polygons: p.use_smooth = True
bpy.context.view_layer.objects.active = low
m = low.modifiers.new('dec', 'DECIMATE'); m.ratio = tris / len(F)
bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004, area_weight=.6)
bpy.ops.object.mode_set(mode='OBJECT')

img = bpy.data.images.new('albedo', tex, tex, alpha=False, float_buffer=False)
for ob, emit in ((high, True), (low, False)):
    mat = bpy.data.materials.new(ob.name); mat.use_nodes = True
    nt = mat.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    if emit:
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'art'
        e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(a.outputs['Color'], e.inputs['Color'])
        nt.links.new(e.outputs[0], o.inputs[0])
    else:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
        e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
    ob.data.materials.append(mat)

scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 1
scene.render.bake.use_selected_to_active = True
scene.render.bake.cage_extrusion = .012; scene.render.bake.max_ray_distance = .03
scene.render.bake.margin = 6
bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True)
bpy.context.view_layer.objects.active = low
bpy.ops.object.bake(type='EMIT')
img.filepath_raw = str(out / 'albedo.png'); img.file_format = 'PNG'; img.save()

weights = None
if rig:
    from art_pose import art_pose
    g, D = art_pose(rig)
    names = g.names
    children = {}
    for j, nm in zip(g.joints, names):
        for c in g.doc['nodes'][j].get('children', []):
            if c in g.joints:
                children.setdefault(nm, []).append(names[g.joints.index(c)])
    arm = bpy.data.armatures.new('rig'); arm_ob = bpy.data.objects.new('rig', arm)
    scene.collection.objects.link(arm_ob)
    bpy.context.view_layer.objects.active = arm_ob
    bpy.ops.object.mode_set(mode='EDIT')
    head = {nm: D[nm][:3, 3] for nm in names}
    for nm in names:
        b = arm.edit_bones.new(nm); b.head = head[nm]
        kids = [k for k in children.get(nm, []) if 'twist' not in k and np.linalg.norm(head[k] - head[nm]) > .01]
        if nm in ('neck',):
            kids = ['head']
        if kids:
            tail = np.mean([head[k] for k in kids], 0)
        elif nm == 'head':
            tail = head[nm] + [0, .2, 0]
        else:
            par = [p for p, ks in children.items() if nm in ks]
            dvec = head[nm] - head[par[0]] if par else np.array([0, .1, 0])
            tail = head[nm] + dvec / max(np.linalg.norm(dvec), 1e-6) * min(.08, max(.025, np.linalg.norm(dvec) * .6))
        if nm == 'root':
            tail = head['hips']
        b.tail = tail
        b.use_deform = 'twist' not in nm and nm != 'root'
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); arm_ob.select_set(True)
    bpy.context.view_layer.objects.active = arm_ob
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    vg = {g_.index: g_.name for g_ in low.vertex_groups}
    nv = len(low.data.vertices)
    weights = np.zeros((nv, len(names)), np.float32)
    col_of = {nm: i for i, nm in enumerate(names)}
    for v in low.data.vertices:
        for ge in v.groups:
            nm = vg[ge.group]
            if nm in col_of:
                weights[v.index, col_of[nm]] = ge.weight
    print('UNWEIGHTED', int((weights.sum(1) < 1e-6).sum()))

me = low.data
me.calc_loop_triangles()
n = len(me.loops)
pos = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', pos)
uv = np.zeros(n * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv)
lv = np.zeros(n, np.int32); me.loops.foreach_get('vertex_index', lv)
nrm = np.zeros(n * 3, np.float32); me.corner_normals.foreach_get('vector', nrm)
tri = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tri)
np.savez_compressed(out / 'low.npz', loop_vert=lv, pos=pos.reshape(-1, 3), uv=uv.reshape(-1, 2),
                    normal=nrm.reshape(-1, 3), tri=tri.reshape(-1, 3),
                    **({'weights': weights} if weights is not None else {}))
print('LOW', len(me.vertices), len(me.loop_triangles))
