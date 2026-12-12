"""Blender 5.3.1: paint a hero's turnaround art onto its rigged base mesh.

blender -b --factory-startup -noaudio --python-exit-code 1 -P paint_base.py -- base.glb mask_dir height out_dir [tex]

The base mesh is posed like the art (arms lowered to the sheet's angle) only to look the art up; the
texture is baked into fresh, non-overlapping UVs and the mesh ships with its original skin.
Writes out_dir/paint.npz (per-corner uv, welded vertex, triangles, welded-to-source map) and the
albedo, tangent normal and occlusion/roughness/metal maps (albedo.png, normal.png, mr.png).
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
tri0 = idx[body]
# Weld the triangle soup: every corner that shares a position becomes one vertex, so the surface shades,
# subdivides and bakes as one connected skin instead of loose facets. src maps a welded vertex to one of
# the original vertices it stands for (they share position, and their skin is the same).
_, src, inv = np.unique(np.round(P / 2e-5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
inv = inv.ravel()
tri = inv[tri0]
tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 2] != tri[:, 0])]
print('WELD', len(P), '->', len(src), 'verts,', len(tri), 'tris')
P, Jt, Wt = P[src], Jt[src], Wt[src]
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
# Body part (0 body, 1 left arm, 2 right arm), glove (forearm and hand) and region (0 body, 1 head, 2 ears)
# of every vertex ride along as attributes, so the dense copy below inherits them exactly: looked up by
# nearest vertex instead, the collar's inside would take the region of the neck it stands round.
def arm(side):
    return [i for i, nm in enumerate(g.names) if nm.endswith('.' + side) and nm.split('.')[0] in
            ('upperarm', 'forearm', 'hand', 'upperarm_twist', 'forearm_twist', 'thumb', 'fingers')]
dom = Jt[np.arange(len(Jt)), Wt.argmax(1)]
part_low = np.where(np.isin(dom, arm('L')), 1, np.where(np.isin(dom, arm('R')), 2, 0))
glove_low = np.isin(dom, [i for i, nm in enumerate(g.names) if nm.split('.')[0] in ('forearm', 'forearm_twist', 'hand', 'thumb', 'fingers')])
# Fingerless gloves (heroes.json dress.fingerless): the middle and end joints of fingers and thumb are bare.
_fj = [i for i, nm in enumerate(g.names) if nm.split('.')[0] in ('fingers', 'thumb') and nm.split('.')[1] in ('02', '03')]
finger_low = (Wt * np.isin(Jt, _fj)).sum(1)
region_low = g.accessor(prim['attributes']['_REGION']).ravel()[src].astype(np.float64) if '_REGION' in prim['attributes'] else None
for nm_, val in (('k_part', part_low), ('k_glove', glove_low), ('k_region', region_low), ('k_finger', finger_low)):
    if val is not None:
        at = high.data.attributes.new(nm_, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.asarray(val, np.float32))
bpy.context.view_layer.objects.active = high
# The colour is looked up per vertex of this copy, so it must be dense everywhere: split every edge longer
# than 1.2 cm (the skirt's panels are a few large triangles; piping is 8 mm wide), then subdivide once more.
import bmesh
bm = bmesh.new(); bm.from_mesh(high.data)
for _ in range(4):
    long_ = [e for e in bm.edges if e.calc_length() > .012]
    if not long_:
        break
    bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.to_mesh(high.data); bm.free()
m = high.modifiers.new('sub', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.levels = 1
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
from scipy.spatial import cKDTree
def hattr(nm_):
    v_ = np.zeros(len(hm.vertices), np.float32); hm.attributes[nm_].data.foreach_get('value', v_); return v_
part = np.rint(hattr('k_part')).astype(int)
glove = hattr('k_glove') > .5
finger = hattr('k_finger')
region = np.rint(hattr('k_region')).astype(np.float64) if region_low is not None else None
if region is not None:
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
    # The blend runs far round toward the face, so there is no seam where the portrait ends.
    headr = (region > .5) & (region < 1.5)
    k = (np.clip((.7 - hn[:, 2]) / .45, 0, 1) ** 1.2)[:, None] * headr[:, None]
    # Plain skin from the normal alone (the views' light bands across the skull would read as stripes),
    # a touch warmer and lighter on top, with a faint mottle; the baked AO adds the rest of the shade.
    rng_ = np.random.default_rng(3)
    deg_ = np.maximum(np.asarray(Adj.sum(1)).ravel(), 1); mott = (Adj @ rng_.normal(0, 1, len(hv))) / deg_
    for _ in range(8):
        mott = (Adj @ mott) / deg_
    mott = mott / (np.abs(mott).max() + 1e-9)
    lit = skin_tone * np.array([1.03, 1., .96]) * (.95 + .05 * hn[:, 1:2] + .03 * mott[:, None])
    # The face keeps the portrait's detail (wrinkles, brows, lips, eyes) but not its light or its tone: the
    # detail rides on the same normal-shaded skin as the scalp, so face and skull are one skin.
    detail = np.clip(col / np.maximum(soft, 1e-3), .5, 1.4)
    region_tone = np.clip(soft / np.maximum(skin_tone, 1e-3), .82, 1.15) ** .5
    # Where the art's beard hangs (jaw and chin beside and below the mouth) the portrait shows hair and its
    # dark outline, not skin: plain skin there, which the modelled beard covers.
    bc_ = hero.get('beard')
    if bc_:
        mx = np.clip((np.abs(hv[:, 0]) - .016) / .01, 0, 1) * np.clip((bc_['root_y'][0] + .006 - hv[:, 1]) / .01, 0, 1)
        mx = np.maximum(mx, np.clip((bc_['root_y'][1] - .006 - hv[:, 1]) / .008, 0, 1))
        detail = detail * (1 - mx[:, None]) + mx[:, None]
        region_tone = region_tone * (1 - mx[:, None]) + mx[:, None]
    face_c = lit * region_tone * detail
    col = face_c * (1 - k) + lit * k
    # The neck shows above the collar only in a narrow band, where the views see the collar: plain skin.
    neck = headr & (hv[:, 1] < 1.79) & (hn[:, 2] < .6)
    col[neck] = skin_tone * .9
    print('SCALP cleaned', int(scalp.sum()), 'tone', skin_tone.round(3))
# Ears: no view shows them cleanly (the side view's ear is hair and shadow), so they take the face's own
# skin tone, a little darker where they turn from the light and in toward the head.
if region is not None and (region > 1.5).any():
    ear = region > 1.5
    skin = (region > .5) & (region < 1.5) & (hn[:, 2] > .6) & (hv[:, 1] > 1.8) & (hv[:, 1] < 1.9)
    tone = np.median(col[skin], 0)
    shade = .9 + .1 * np.clip(np.abs(hn[:, 0]), 0, 1)
    col[ear] = tone * shade[ear, None] * np.array([1.0, .95, .93])
    print('EARS tone', tone.round(3))
# The sheet's boots sit in the floor shadow the masks drop: paint them from the darkest leather tone.
dark = np.array([.075, .07, .072])
boots = np.zeros(len(hv), bool)
for side in 'LR':
    a, b = D[f'foot.{side}'][:3, 3], D[f'toe.{side}'][:3, 3]
    b = b + (b - a) * .6
    ab = b - a; tt = np.clip(((hv - a) @ ab) / (ab @ ab), 0, 1)
    dist = np.linalg.norm(hv - (a + tt[:, None] * ab), axis=1)
    boot = (dist < .085) & (hv[:, 1] < a[1] + .03)
    shade = .85 + .3 * np.clip(hn[:, 1], 0, 1)
    col[boot] = dark * shade[boot, None]
    boots |= boot
# The collar's lining faces the neck, so no turnaround view sees it; the face panel shows its colour.
if 'collar_lining_srgb' in hero:
    a, b = D['neck'][:3, 3], D['head'][:3, 3]
    ax = (b - a) / np.linalg.norm(b - a)
    rel = hv - a; along = rel @ ax
    radial = rel - along[:, None] * ax
    rad = np.linalg.norm(radial, axis=1)
    inward = -(hn * radial).sum(1) / np.maximum(rad, 1e-6)
    lining = (along > -.16) & (along < .2) & (rad > .075) & (rad < .2) & (inward > .2) & (part == 0)
    # One clean surface, not a speckle where the normal hovers about the threshold.
    from scipy.sparse import coo_matrix as _c2
    _e2 = np.r_[ft[:, [0, 1]], ft[:, [1, 2]], ft[:, [2, 0]]]
    _A2 = _c2((np.ones(len(_e2) * 2), (np.r_[_e2[:, 0], _e2[:, 1]], np.r_[_e2[:, 1], _e2[:, 0]])), shape=(len(hv), len(hv))).tocsr()
    _d2 = np.maximum(np.asarray(_A2.sum(1)).ravel(), 1)
    lf = lining.astype(np.float64)
    for _ in range(12):
        lf = (_A2 @ lf) / _d2
    lining = (lf > .5) & (along > -.16) & (along < .2) & (rad > .07) & (part == 0)
    tone = np.clip(.75 + .5 * (hn[:, 1] + 1) / 2, .7, 1.2)
    col[lining] = np.asarray(hero['collar_lining_srgb']) * tone[lining, None]
    print('LINING', int(lining.sum()))
else:
    lining = np.zeros(len(hv), bool)
# ---- Materials. The art is a few pixels per centimetre, so its pixels are not pasted onto the body:
# it decides which material lies where (heroes.json "dress"), and each material is drawn here at full
# texture resolution with its own weave, quilting, grain, relief and roughness. The head alone keeps
# the portrait's own colour, where the art is sharp.
from scipy.sparse import coo_matrix as _coo
_e = np.r_[ft[:, [0, 1]], ft[:, [1, 2]], ft[:, [2, 0]]]
Adj = _coo((np.ones(len(_e) * 2), (np.r_[_e[:, 0], _e[:, 1]], np.r_[_e[:, 1], _e[:, 0]])), shape=(len(hv), len(hv))).tocsr()
Adj.data[:] = 1
deg = np.maximum(np.asarray(Adj.sum(1)).ravel(), 1)[:, None]
dress = hero.get('dress')
names = dress['names'] if dress else ['head']
K = len(names); I = {n: i for i, n in enumerate(names)}
Wm = np.zeros((len(hv), 9), np.float32)
if dress:
    nr = len(dress['rules'])
    from scipy import ndimage as ndi_
    for name, v in views.items():
        m = AH.materials(v['rgb'], dress['rules'])
        if name != 'face':
            # The skirt hangs in straight panels with piping down their seams: below the belt, average each
            # material along the columns so a stripe stays a stripe and a stray fleck is outvoted.
            row = int(v['bottom'] - v['s'] * dress['belt_y'][0])
            m[row:] = ndi_.uniform_filter1d(m[row:], 25, axis=0, mode='nearest')
            m[:row] = ndi_.gaussian_filter(m[:row], (1.2, 1.2, 0))
        v['mat'] = m
    # The beard hangs over the chest in the art: its strands are not cloth, so the views take no vote there
    # and the chest under it fills in from round about.
    bc = hero.get('beard')
    saved = {k: v['cut'].copy() for k, v in views.items()}
    if bc:
        yy = np.linspace(bc['tip_y'] - .02, bc['root_y'][0] + .01, 60)
        hwb = np.interp(yy, bc['width_y'][::-1], bc['half_width'][::-1]) + .012
        bp = np.concatenate([np.c_[np.linspace(-1, 1, 15)[:, None] * h_, np.full(15, y_), np.linspace(.05, bc['hang_z'] + .03, 15)]
                             for y_, h_ in zip(yy, hwb)])
        for name, v in views.items():
            if name == 'back':
                continue
            u_, w_ = AH.project(v, bp)
            mk = np.zeros(v['mask'].shape, bool)
            ok = (u_ >= 0) & (u_ < mk.shape[1]) & (w_ >= 0) & (w_ < mk.shape[0])
            mk[w_[ok].astype(int), u_[ok].astype(int)] = True
            v['cut'] = v['cut'] | ndi_.binary_closing(ndi_.binary_dilation(mk, iterations=2), iterations=3)
    lab, _, lw = AH.colour(views, hv, hn, .006, part=part, sharp=12, edge_px=8, region=region, key='mat')
    for k, v in views.items():
        v['cut'] = saved[k]
    lab = AH.fill(lab, lw, ft, len(hv), part)
    # The costume is symmetric: each side takes the mean of itself and its mirror, so a smear in one view
    # cannot survive on one flank only.
    mirror = cKDTree(hv).query(hv * np.array([-1, 1, 1]))[1]
    lab = .5 * (lab + lab[mirror])
    keep = lab.copy()
    for _ in range(5):
        lab = .5 * lab + .5 * np.asarray(Adj @ lab) / deg
    if 'trim' in I:                              # piping is a few pixels wide in the art: never smooth it away
        lab[:, I['trim']] = 3 * np.maximum(keep[:, I['trim']], lab[:, I['trim']])
    Wm[:, :nr] = lab
    y = hv[:, 1]
    arms = (part == 1) | (part == 2)
    # Dark on the forearm and hand is glove and bracer leather; dark in the belt's band is the belt.
    belt = (part == 0) & (y > dress['belt_y'][0]) & (y < dress['belt_y'][1])
    for m in (glove, belt):
        Wm[m, I['leather']] += Wm[m, I['robe']]; Wm[m, I['robe']] = 0
    # The glove's wraps run from the hand up the forearm to just under the bracer's top; above that the
    # sleeve shows, with a clean edge between them.
    tf = np.full(len(hv), 9.)
    for side, pid in (('L', 1), ('R', 2)):
        a_, b_ = D[f'forearm.{side}'][:3, 3], D[f'hand.{side}'][:3, 3]
        tf = np.where(part == pid, ((hv - a_) @ (b_ - a_)) / ((b_ - a_) @ (b_ - a_)), tf)
    wrap = glove & (tf > .3)
    cuffless = glove & ~wrap
    Wm[wrap, I['leather']] += Wm[wrap, I['linen']]; Wm[wrap, I['linen']] = 0
    Wm[cuffless] = 0; Wm[cuffless, I['linen']] = 1
    # Below the coat's shoulder the upper arm is all sleeve (heroes.json dress.sleeve: from how far down
    # the upper arm, and of what).
    sl = dress.get('sleeve')
    if sl:
        tt = np.zeros(len(hv))
        for side, pid in (('L', 1), ('R', 2)):
            a_, b_ = D[f'upperarm.{side}'][:3, 3], D[f'forearm.{side}'][:3, 3]
            tt = np.where(part == pid, ((hv - a_) @ (b_ - a_)) / ((b_ - a_) @ (b_ - a_)), tt)
        sleeve = arms & ~glove & (tt > sl['from_t'])
        ramp = np.clip((tt - sl['from_t']) / .015, 0, 1)   # the coat's shoulder ends in a clean edge
        Wm[sleeve, I[sl['material']]] += Wm[sleeve, I['robe']] * ramp[sleeve]
        Wm[sleeve, I['robe']] *= 1 - ramp[sleeve]
        # Above the sleeve the coat's shoulder covers the arm: the art's white there is the sleeve showing
        # under it at the armhole, not cloth on the shoulder.
        cap = arms & ~glove & (tt < sl['from_t'])
        Wm[cap, I['robe']] += Wm[cap, I[sl['material']]]; Wm[cap, I[sl['material']]] = 0
    # Zones (heroes.json dress.zones): where a material can be at all, and what it is read as elsewhere.
    env = {'X': hv[:, 0], 'Y': hv[:, 1], 'Z': hv[:, 2], 'part': part, 'np': np}
    for nm, where, other in dress.get('zones', []):
        out_ = ~eval(where, {}, env)
        Wm[out_, I[other]] += Wm[out_, I[nm]]; Wm[out_, I[nm]] = 0
    Wm[lining] = 0; Wm[lining, I['trim']] = 1
    Wm[boots] = 0; Wm[boots, I['boot']] = 1
    if dress.get('fingerless') and 'skin' in I:
        # Past the knuckles: along the hand from its joint, beyond the finger roots.
        fk = np.clip((finger - .35) / .3, 0, 1)
        for side, pid in (('L', 1), ('R', 2)):
            h0, f1 = D[f'hand.{side}'][:3, 3], D[f'fingers.01.{side}'][:3, 3]
            ax_ = f1 - h0; tk = ((hv - h0) @ ax_) / (ax_ @ ax_)
            fk = np.where(part == pid, np.maximum(fk, np.clip((tk - 1.05) / .12, 0, 1)), fk)
        Wm *= (1 - fk)[:, None]; Wm[:, I['skin']] += fk
    # The collar: coat outside, ice-blue lining inside, nothing else (the art's highlights there are not trim).
    if 'collar_lining_srgb' in hero:
        outer = (along > -.12) & (along < .2) & (rad > .07) & (rad < .2) & (part == 0) & ~lining & (hv[:, 1] > 1.62)
        Wm[outer, I['robe']] += Wm[outer, I['trim']] + Wm[outer, I['linen']]; Wm[outer, I['trim']] = 0; Wm[outer, I['linen']] = 0
    # Piping runs in lines; a lone fleck of it on the coat is a highlight in the art. Keep trim only where
    # enough of it lies round about.
    if 'trim' in I:
        share = Wm[:, I['trim']] / np.maximum(Wm.sum(1), 1e-6)
        ts = share.astype(np.float64)
        for _ in range(6):
            ts = (Adj @ ts) / deg.ravel()
        lone = np.clip(ts / .22, 0, 1)
        moved = Wm[:, I['trim']] * (1 - lone)
        Wm[:, I['trim']] -= moved; Wm[:, I['robe']] += moved
    Wm = Wm ** 3
if region is not None:
    Wm[region > 0] = 0; Wm[region > 0, I['head']] = 1
Wm /= np.maximum(Wm.sum(1, keepdims=True), 1e-6)
print('MATERIALS', {n: round(float((Wm.argmax(1) == i).mean()), 3) for i, n in enumerate(names)})


def attr(name, data):
    a = hm.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.c_[data, np.ones((len(data), 4 - data.shape[1]))].astype(np.float32).ravel())


attr('art', col)                                                  # raw sRGB numbers, read back raw
attr('mA', Wm[:, :3]); attr('mB', Wm[:, 3:6]); attr('mC', Wm[:, 6:])     # an emission bake carries three channels
attr('pos', (hv + np.array([1, 0, 1])) / np.array([2, 2.2, 2]))
attr('aux', np.c_[part == 0, (part == 1) | (part == 2), region if region is not None else np.zeros(len(hv))])
print('PAINT', len(hv), 'seen', float((wsum > 1e-4).mean()))

bpy.context.view_layer.objects.active = low
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003, area_weight=.6)
bpy.ops.object.mode_set(mode='OBJECT')
for p_ in low.data.polygons: p_.use_smooth = True
me = low.data
n = len(me.loops)
uv = np.zeros(n * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv)
lv = np.zeros(n, np.int32); me.loops.foreach_get('vertex_index', lv)
# Metres per texel, from the mesh's surface area over the UV area it was given.
Pq, Uq = PA[lv].reshape(-1, 3, 3), uv.reshape(-1, 3, 2)
a3 = .5 * np.linalg.norm(np.cross(Pq[:, 1] - Pq[:, 0], Pq[:, 2] - Pq[:, 0]), axis=1).sum()
d1, d2 = Uq[:, 1] - Uq[:, 0], Uq[:, 2] - Uq[:, 0]
a2 = .5 * np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum()
mpx = np.sqrt(a3 / a2) / tex
print('TEXEL %.2f mm' % (mpx * 1000))

target = bpy.data.materials.new('low'); nt = target.node_tree; nt.nodes.clear()
tnode = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tnode
nt.nodes.new('ShaderNodeOutputMaterial')
low.data.materials.append(target)
hmat = bpy.data.materials.new('high'); nt = hmat.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
anode = nt.nodes.new('ShaderNodeAttribute'); nt.links.new(anode.outputs['Color'], e.inputs['Color'])
high.data.materials.append(hmat)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .004; b.max_ray_distance = .01; b.margin = 8
from scipy import ndimage as ndi
from PIL import Image


def bake_attr(name):
    img = bpy.data.images.new(name, tex, tex, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    tnode.image = img; anode.attribute_name = name
    bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type='EMIT')
    return np.array(img.pixels[:], np.float32).reshape(tex, tex, 4)[..., :3]


ART, MA, MB, MC, POS, AUX = (bake_attr(k) for k in ('art', 'mA', 'mB', 'mC', 'pos', 'aux'))
W = np.clip(np.concatenate([MA, MB, MC], -1)[..., :K], 0, None)
inside = W.sum(-1) > .05
W = np.where(inside[..., None], W / np.maximum(W.sum(-1, keepdims=True), 1e-6), 0)
print('W range', float(np.concatenate([MA, MB, MC], -1).min()), float(np.concatenate([MA, MB, MC], -1).max()))
pos = POS * np.array([2, 2.2, 2]) - np.array([1, 0, 1])
X, Y, Z = pos[..., 0], pos[..., 1], pos[..., 2]
bodyp = AUX[..., 0] > .5
iy, ix = np.mgrid[0:tex, 0:tex].astype(np.float32)
_lat = {}


def vnoise(f, seed, aniso=(1, 1, 1)):
    """Value noise in the art pose's space (metres), so it runs on across UV seams."""
    G = _lat.setdefault(seed, np.random.default_rng(seed).random((64, 64, 64)).astype(np.float32))
    q = pos * np.array(aniso) * f
    i0 = np.floor(q).astype(np.int64); t = (q - i0).astype(np.float32); t = t * t * (3 - 2 * t)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w_ = (t[..., 0] if dx else 1 - t[..., 0]) * (t[..., 1] if dy else 1 - t[..., 1]) * (t[..., 2] if dz else 1 - t[..., 2])
                out = out + w_ * G[(i0[..., 0] + dx) % 64, (i0[..., 1] + dy) % 64, (i0[..., 2] + dz) % 64]
    return out - .5


def fbm(f, seed, aniso=(1, 1, 1)):
    return vnoise(f, seed, aniso) + .5 * vnoise(f * 2.1, seed + 1, aniso) + .25 * vnoise(f * 4.3, seed + 2, aniso)


look = dress['look'] if dress else {'head': {}}
alb = np.zeros((tex, tex, 3), np.float32); hgt = np.zeros((tex, tex), np.float32); rgh = np.zeros((tex, tex), np.float32)
lum = lambda c: c
for k, nm in enumerate(names):
    w_ = W[..., k]
    if not (w_ > .01).any():
        continue
    L = look.get(nm, {})
    a = np.broadcast_to(np.asarray(L.get('srgb', [.5, .5, .5]), np.float32), (tex, tex, 3)).copy()
    h = np.zeros((tex, tex), np.float32)
    if nm == 'robe':
        a *= (1 + .14 * fbm(9, 1))[..., None]
        tp = max(3., .0026 / mpx)                                  # twill: fine diagonal ribs
        tw = np.sin(2 * np.pi * (ix + iy) / tp)
        a *= (1 + .035 * tw)[..., None]; h += .00012 * tw
        lo, hi = dress['belt_y']
        skirt = np.clip((lo - Y) / .05, 0, 1)
        st = vnoise(1, 5, (55, 2.2, 55))                           # long hanging folds down the skirt
        a *= (1 + .16 * st * skirt)[..., None]; h += .0016 * st * skirt
        q = dress.get('quilt')
        if q:
            th = np.arctan2(X, Z) * q['radius']
            pa, pb = (th + (Y - hi)) / q['pitch'], (th - (Y - hi)) / q['pitch']
            fa, fb = pa - np.floor(pa), pb - np.floor(pb)
            pil = np.sin(np.pi * fa) * np.sin(np.pi * fb)
            gw = .0011 / q['pitch']
            gro = np.clip(np.exp(-(np.minimum(fa, 1 - fa) / gw) ** 2) + np.exp(-(np.minimum(fb, 1 - fb) / gw) ** 2), 0, 1)
            qs = np.where(Z < 0, 1., q['front']) * np.clip((Y - hi) / .03, 0, 1) * bodyp * (np.abs(X) < .3)
            a *= (1 + qs * (.07 * (pil - .5) - .3 * gro))[..., None]
            h += qs * (.0022 * np.sqrt(np.clip(pil, 0, 1)) - .0012 * gro)
    elif nm == 'linen':
        wp = max(2.5, .0016 / mpx)
        wv = np.sin(2 * np.pi * ix / wp) * np.sin(2 * np.pi * iy / wp)
        a *= (1 + .025 * wv)[..., None]; h += .00006 * wv
        wr = fbm(22, 11)
        a *= (1 + .08 * wr)[..., None]; h += .0011 * wr
        front = bodyp * (Z > 0) * np.clip((.13 - np.abs(X)) / .03, 0, 1)
        pl = np.sin(2 * np.pi * X / .02)                           # pressed pleats down the tunic front
        a *= (1 + .08 * pl * front)[..., None]; h += .0013 * pl * front
    elif nm == 'trim':
        a *= (1 + .06 * fbm(30, 21))[..., None]
    elif nm in ('leather', 'boot'):
        gr = vnoise(420, 31) + .5 * vnoise(900, 32)
        cr = fbm(14, 33)
        a *= (1 + .16 * gr + .12 * cr)[..., None]; h += .00018 * gr
    elif nm == 'skin':
        tone = np.median(ART[(W[..., I['head']] > .9) & (Y > 1.8) & (Y < 1.9) & (Z > .05)], 0) if 'head' in I else a[0, 0]
        a = np.broadcast_to(.5 * a[0, 0] + .5 * tone, (tex, tex, 3)).copy()
        a *= (1 + .08 * fbm(70, 41))[..., None]; h += .00006 * vnoise(800, 42)
    elif nm == 'head':
        a = ART.copy(); h += .00005 * vnoise(900, 51)
    print('  %-8s h %.4f..%.4f' % (nm, float((h * w_).min()), float((h * w_).max())))
    alb += a * w_[..., None]; hgt += h * w_; rgh += L.get('rough', .7) * w_
# Trim is piping: a raised cord with a soft edge. Every change of material is a seam: a stitched
# hairline, a little sunk and darker.
if 'trim' in I:
    hgt += .0013 * ndi.gaussian_filter(W[..., I['trim']], 1.5)
C = W.argmax(-1)
seam = np.zeros((tex, tex), bool)
for dy, dx in ((0, 1), (1, 0)):
    seam |= (C != np.roll(C, (dy, dx), (0, 1))) & inside & np.roll(inside, (dy, dx), (0, 1))
if 'head' in I:
    seam &= W[..., I['head']] < .5
seam = ndi.gaussian_filter(seam.astype(np.float32), 1.)
alb *= (1 - .3 * seam)[..., None]; hgt -= .0008 * seam
alb = np.clip(alb, 0, 1)

# Relief to a tangent-space normal map: Cycles bakes the height through a bump node on the low mesh.
hmin, hmax = float(hgt.min()), float(hgt.max())
himg = bpy.data.images.new('height', tex, tex, alpha=False, float_buffer=True); himg.colorspace_settings.name = 'Non-Color'
h01 = (hgt - hmin) / max(hmax - hmin, 1e-9)
himg.pixels[:] = np.dstack([h01, h01, h01, np.ones_like(h01)]).ravel()
nimg = bpy.data.images.new('normal', tex, tex, alpha=False); nimg.colorspace_settings.name = 'Non-Color'
nt = target.node_tree
o = [x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'][0]
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs[0], o.inputs[0])
ht = nt.nodes.new('ShaderNodeTexImage'); ht.image = himg; ht.interpolation = 'Cubic'
bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = hmax - hmin; bump.inputs['Strength'].default_value = 1.
nt.links.new(ht.outputs['Color'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
tnode.image = nimg; nt.nodes.active = tnode
b.use_selected_to_active = False; b.normal_space = 'TANGENT'
high.hide_render = True
bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.context.view_layer.objects.active = low
bpy.ops.object.bake(type='NORMAL')
NRM = np.array(nimg.pixels[:], np.float32).reshape(tex, tex, 4)[..., :3]
print('NORMAL baked, relief %.1f mm' % ((hmax - hmin) * 1000))

# Ambient occlusion with the props in place: the folds of the collar, under the belt and the folio, the
# arm against the flank. This is what joins the parts into one figure.
for pr in g.doc['meshes'][0]['primitives']:
    if pr.get('extras', {}).get('role') != 'prop':
        continue
    V = g.accessor(pr['attributes']['POSITION']).astype(np.float64)
    J = g.accessor(pr['attributes']['JOINTS_0']).astype(np.int64); Wp = g.accessor(pr['attributes']['WEIGHTS_0']).astype(np.float64)
    Vh = np.c_[V, np.ones(len(V))]; VA = np.zeros((len(V), 3))
    for k in range(4):
        VA += Wp[:, k:k+1] * np.einsum('nij,nj->ni', M[J[:, k]], Vh)[:, :3]
    make('occ_' + pr['extras']['prop'], VA, g.accessor(pr['indices']).reshape(-1, 3).astype(np.int64))
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .18
sc.cycles.samples = 48
aimg = bpy.data.images.new('ao', tex, tex, alpha=False, float_buffer=True); aimg.colorspace_settings.name = 'Non-Color'
nt.links.remove(bsdf.outputs[0].links[0]); tnode.image = aimg; nt.nodes.active = tnode
bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.context.view_layer.objects.active = low
bpy.ops.object.bake(type='AO')
AO = np.array(aimg.pixels[:], np.float32).reshape(tex, tex, 4)[..., 0]
AO = np.clip(ndi.gaussian_filter(AO, 1.2), 0, 1)
print('AO mean %.3f' % AO[inside].mean())
alb *= (1 - .5 * (1 - AO))[..., None]
MR = np.dstack([AO, np.clip(rgh, .05, 1), np.zeros_like(AO)])


def save(a, name):
    Image.fromarray((np.clip(np.flipud(a), 0, 1) * 255 + .5).astype(np.uint8)).save(out / name)


save(alb, 'albedo.png'); save(NRM, 'normal.png'); save(MR, 'mr.png')
np.savez_compressed(out / 'paint.npz', uv=uv.reshape(-1, 2), loop_vert=lv, tri=tri, src=src, pos_art=PA.astype(np.float32))
print('BAKED', len(tri))
