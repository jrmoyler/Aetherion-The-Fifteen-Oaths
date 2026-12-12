"""Blender 5.3.1: paint a hero's turnaround art onto its rigged base mesh.

blender -b --factory-startup -noaudio --python-exit-code 1 -P paint_base.py -- base.glb mask_dir height out_dir [tex]

The base mesh is posed like the art (arms lowered to the sheet's angle) only to look the art up; the
texture is baked into fresh, non-overlapping UVs and the mesh ships with its original skin.
Writes out_dir/paint.npz (per-corner uv, source vertex, triangles) and out_dir/albedo.png.
"""
import sys
from pathlib import Path
import numpy as np
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from gltf_rig import Glb
from art_pose import art_pose
import art_hull as AH
from export_art_glb import weapon_indices

args = sys.argv[sys.argv.index('--') + 1:]
base, masks, H, out = args[0], Path(args[1]), float(args[2]), Path(args[3])
tex = int(args[4]) if len(args) > 4 else 2048
out.mkdir(parents=True, exist_ok=True)

g, D = art_pose(base)
prim = g.doc['meshes'][0]['primitives'][0]
P = g.accessor(prim['attributes']['POSITION']).astype(np.float64)
Jt = g.accessor(prim['attributes']['JOINTS_0']).astype(np.int64)
Wt = g.accessor(prim['attributes']['WEIGHTS_0']).astype(np.float64)
idx = g.accessor(prim['indices']).ravel().astype(np.int64).reshape(-1, 3)
weapon = set(map(tuple, weapon_indices(g).reshape(-1, 3).tolist()))
body = np.array([tuple(t) not in weapon for t in idx.tolist()])
tri = idx[body]
# Linear-blend skin into the art pose.
M = np.stack([D[n] @ g.ibm[i] for i, n in enumerate(g.names)])
Ph = np.c_[P, np.ones(len(P))]
PA = np.zeros((len(P), 3))
for k in range(4):
    PA += Wt[:, k:k+1] * np.einsum('nij,nj->ni', M[Jt[:, k]], Ph)[:, :3]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def make(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', np.asarray(verts, np.float32).ravel())
    me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel().astype(np.int32))
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, faces.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(faces), 3))
    me.update(); me.validate()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    return ob

low = make('low', PA, tri)
high = make('high', PA, tri)
bpy.context.view_layer.objects.active = high
m = high.modifiers.new('sub', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.levels = 2
bpy.ops.object.modifier_apply(modifier='sub')
hm = high.data
hv = np.zeros(len(hm.vertices) * 3, np.float32); hm.vertices.foreach_get('co', hv); hv = hv.reshape(-1, 3)
hn = np.zeros(len(hm.vertices) * 3, np.float32); hm.vertices.foreach_get('normal', hn); hn = hn.reshape(-1, 3)

import json
hero = json.loads((HERE / 'heroes.json').read_text()).get(Path(base).stem.split('.')[0], {})
eyes = None
if 'face_eyes_px' in hero and len(g.doc['meshes'][0]['primitives']) > 1:
    ip = g.doc['meshes'][0]['primitives'][1]
    E = g.accessor(ip['attributes']['POSITION']).astype(np.float64)
    Ej = g.accessor(ip['attributes']['JOINTS_0'])[:, 0]
    E = np.einsum('nij,nj->ni', M[Ej], np.c_[E, np.ones(len(E))])[:, :3]
    # Image right is the character's left (+X): the pupil on the image's left is the character's right eye.
    eyes = (hero['face_eyes_px'], (E[E[:, 0] < 0].mean(0)[[0, 1]], E[E[:, 0] > 0].mean(0)[[0, 1]]))
views = AH.load(masks, face=True); AH.calibrate(views, H, eyes); AH.cutouts(views, hero.get('art_cutouts'))
print('FACE', {k: round(views['face'][k], 2) for k in ('s', 'cu', 'top', 'bottom')})
bpy.context.view_layer.objects.active = high
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
ft = np.zeros(len(hm.polygons) * 3, np.int32); hm.polygons.foreach_get('vertices', ft); ft = ft.reshape(-1, 3)
# Body part of every vertex (0 body, 1 left arm, 2 right arm), carried to the subdivided mesh.
from scipy.spatial import cKDTree
def arm(side):
    return [i for i, nm in enumerate(g.names) if nm.endswith('.' + side) and nm.split('.')[0] in
            ('upperarm', 'forearm', 'hand', 'upperarm_twist', 'forearm_twist', 'thumb', 'fingers')]
dom = Jt[np.arange(len(Jt)), Wt.argmax(1)]
part_low = np.where(np.isin(dom, arm('L')), 1, np.where(np.isin(dom, arm('R')), 2, 0))
used = np.unique(tri)                       # dropped parts (an old head) leave unreferenced vertices behind
near = used[cKDTree(PA[used]).query(hv)[1]]
part = part_low[near]
region = None
if '_REGION' in prim['attributes']:
    region = g.accessor(prim['attributes']['_REGION']).ravel()[tri].astype(np.float64)
    rv = np.zeros(len(P)); rv[tri.ravel()] = region.ravel()
    region = rv[near]
    part = np.where(region > 0, 4, part)                # head and ears are one part of their own
col, missing, wsum = AH.colour(views, hv, hn, .006, part=part, sharp=12, edge_px=8, region=region)
col = AH.fill(col, wsum, ft, len(hv), part)
# The sides and back of a bald head are plain skin; there grazing views can still sample the art's dark
# outline, leaving specks. Replace any vertex much darker than its neighbourhood with the neighbourhood.
if region is not None and hero.get('bald'):
    from scipy.sparse import coo_matrix
    e = np.r_[ft[:, [0, 1]], ft[:, [1, 2]], ft[:, [2, 0]]]
    Adj = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(hv), len(hv))).tocsr()
    Adj.data[:] = 1
    scalp = (region > .5) & (region < 1.5) & (hn[:, 2] < .35)
    for _ in range(6):
        nb = Adj @ col / np.maximum(Adj.sum(1), 1)
        nb = np.asarray(nb)
        lum, nl = col.mean(1), nb.mean(1)
        bad = scalp & (lum < .8 * nl)
        col[bad] = nb[bad]
    # The art shows clean skin there: hold it near the face's skin tone, never darker than shade allows,
    # keeping only the soft light and shade of the views, blended in toward the face.
    skin_tone = np.median(col[(region > .5) & (region < 1.5) & (hn[:, 2] > .6) & (hv[:, 1] > 1.8) & (hv[:, 1] < 1.9)], 0)
    soft = col.copy()
    for _ in range(25):
        soft = np.asarray(Adj @ soft / np.maximum(Adj.sum(1), 1))
    k = np.clip((.35 - hn[:, 2]) / .25, 0, 1)[:, None] * scalp[:, None]
    lum = soft.mean(1, keepdims=True); st = skin_tone.mean()
    lit = skin_tone * np.clip(lum / st, .82, 1.12)
    col = col * (1 - k) + lit * k
    print('SCALP cleaned', int(scalp.sum()), 'tone', skin_tone.round(3))
# Ears: no view shows them cleanly (the side view's ear is hair and shadow), so they take the face's own
# skin tone, a little darker where they turn from the light and in toward the head.
if region is not None and (region > 1.5).any():
    ear = region > 1.5
    skin = (region > .5) & (region < 1.5) & (hn[:, 2] > .6) & (hv[:, 1] > 1.8) & (hv[:, 1] < 1.9)
    tone = np.median(col[skin], 0)
    shade = .78 + .22 * np.clip(np.abs(hn[:, 0]), 0, 1)
    col[ear] = tone * shade[ear, None] * np.array([1.0, .96, .94])
    print('EARS tone', tone.round(3))
# The sheet's boots sit in the floor shadow the masks drop: paint them from the darkest leather tone.
dark = np.array([.075, .07, .072])
for side in 'LR':
    a, b = D[f'foot.{side}'][:3, 3], D[f'toe.{side}'][:3, 3]
    b = b + (b - a) * .6
    ab = b - a; tt = np.clip(((hv - a) @ ab) / (ab @ ab), 0, 1)
    dist = np.linalg.norm(hv - (a + tt[:, None] * ab), axis=1)
    boot = (dist < .085) & (hv[:, 1] < a[1] + .03)
    shade = .85 + .3 * np.clip(hn[:, 1], 0, 1)
    col[boot] = dark * shade[boot, None]
# The collar's lining faces the neck, so no turnaround view sees it; the face panel shows its colour.
if 'collar_lining_srgb' in hero:
    a, b = D['neck'][:3, 3], D['head'][:3, 3]
    ax = (b - a) / np.linalg.norm(b - a)
    rel = hv - a; along = rel @ ax
    radial = rel - along[:, None] * ax
    rad = np.linalg.norm(radial, axis=1)
    inward = -(hn * radial).sum(1) / np.maximum(rad, 1e-6)
    lining = (along > -.16) & (along < .2) & (rad > .075) & (rad < .2) & (inward > .35) & (part == 0)
    tone = np.clip(.75 + .5 * (hn[:, 1] + 1) / 2, .7, 1.2)
    col[lining] = np.asarray(hero['collar_lining_srgb']) * tone[lining, None]
    print('LINING', int(lining.sum()))
lin = np.where(col <= .04045, col / 12.92, ((col + .055) / 1.055) ** 2.4).astype(np.float32)
ca = hm.color_attributes.new('art', 'FLOAT_COLOR', 'POINT')
ca.data.foreach_set('color', np.c_[lin, np.ones(len(lin), np.float32)].ravel())
print('PAINT', len(hv), 'seen', float((wsum > 1e-4).mean()))

bpy.context.view_layer.objects.active = low
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003, area_weight=.6)
bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('albedo', tex, tex, alpha=False)
for ob, emit in ((high, True), (low, False)):
    mat = bpy.data.materials.new(ob.name); nt = mat.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
    if emit:
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'art'; nt.links.new(a.outputs['Color'], e.inputs['Color'])
    else:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
    ob.data.materials.append(mat)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .004; b.max_ray_distance = .01; b.margin = 6
bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
bpy.ops.object.bake(type='EMIT')
me = low.data
n = len(me.loops)
uv = np.zeros(n * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv)
# A bake ray that slips through a hairline crack of the subdivided mesh hits nothing and leaves the
# image's black: inside the UV islands, give those texels the nearest baked colour.
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
px = np.array(img.pixels[:], np.float32).reshape(tex, tex, 4)
isl = Image.new('L', (tex, tex), 0); dr = ImageDraw.Draw(isl)
for q in (uv.reshape(-1, 3, 2) * tex):
    dr.polygon([tuple(v) for v in q], fill=255)
isl = ndi.binary_erosion(np.asarray(isl) > 0, iterations=1)       # rows here run bottom-up, like Blender's pixels
miss = isl & (px[..., :3].max(-1) < 1e-4)
if miss.any():
    idx_ = ndi.distance_transform_edt(miss, return_distances=False, return_indices=True)
    px[miss] = px[idx_[0][miss], idx_[1][miss]]
    img.pixels[:] = px.ravel()
print('BAKE MISSES filled', int(miss.sum()))
img.filepath_raw = str(out / 'albedo.png'); img.file_format = 'PNG'; img.save()
lv = np.zeros(n, np.int32); me.loops.foreach_get('vertex_index', lv)
np.savez_compressed(out / 'paint.npz', uv=uv.reshape(-1, 2), loop_vert=lv, tri=tri, pos_art=PA.astype(np.float32))
print('BAKED', len(tri))
