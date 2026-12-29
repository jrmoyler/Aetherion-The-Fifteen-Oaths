"""Build the fifteen Oath bosses, or with --kin the ordinary creatures (kin.py).

    python3 tools/creatures/bosses/build.py [--kin] [id part ...]      (numpy, scipy, Pillow; sources are fetched once, checked by hash)

A sculpt from the CC0 library is hung on the skeleton of the boss's creature family, given that family's seven clips
(retargeted bone by bone), repainted for its Oath, and written to game/public/assets/creatures/bosses/<id>.glb.
"""
import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

os.environ.setdefault('OMP_NUM_THREADS', '1')
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from PIL import Image

import paint
import quat as Q
import rig
from rest import settle
from cast import CAST, MINT
from glb import Glb, Writer
from kin import KIN

HERE = Path(__file__).parent
CREATURES = HERE.parents[2] / 'game/public/assets/creatures'
RIGS = HERE.parent / 'rigs'                            # the skeleton and the seven takes of each family
CACHE = Path(os.environ.get('BOSS_CACHE', Path(tempfile.gettempdir()) / 'aetherion-boss-sources'))
SOURCES = json.loads((HERE / 'sources.json').read_text())
PAINT = 1024 if os.environ.get('DRAFT') else 2048
SMALL = 1024


def source(name):
    file = CACHE / f'{name}.glb'
    if not file.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run(['curl', '-sf', '-m', '120', '-o', str(file), MINT + SOURCES[name]['artifact']], check=True)
    if hashlib.sha256(file.read_bytes()).hexdigest() != SOURCES[name]['sha256']:
        raise SystemExit(f'{name}: source changed')
    return Glb(file)


def texel_map(uv, faces, values, size):
    """Interpolate per-vertex values over the texture, and grow them past the seams."""
    out, seen = np.zeros((size, size, values.shape[1]), np.float32), np.zeros((size, size), bool)
    px = uv * size - .5
    for f in faces:
        t = px[f]
        x0, y0 = np.maximum(0, np.floor(t.min(0)).astype(int))
        x1, y1 = np.minimum(size - 1, np.ceil(t.max(0)).astype(int))
        if x1 < x0 or y1 < y0:
            continue
        det = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
        if abs(det) < 1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        b = ((gx - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (gy - t[0, 1])) / det
        c = ((t[1, 0] - t[0, 0]) * (gy - t[0, 1]) - (gx - t[0, 0]) * (t[1, 1] - t[0, 1])) / det
        a = 1 - b - c
        hit = (a >= -.02) & (b >= -.02) & (c >= -.02)
        out[gy[hit], gx[hit]] = a[hit, None] * values[f[0]] + b[hit, None] * values[f[1]] + c[hit, None] * values[f[2]]
        seen[gy[hit], gx[hit]] = True
    from scipy import ndimage
    near = ndimage.distance_transform_edt(~seen, return_distances=False, return_indices=True)
    return out[near[0], near[1]]


def webp(array, size, quality):
    image = Image.fromarray(np.uint8(np.clip(array, 0, 1) * 255 + .5), 'RGB')
    if image.width != size:
        image = image.resize((size, size), Image.LANCZOS)
    data = io.BytesIO()
    image.save(data, 'WEBP', quality=quality, method=5)
    return data.getvalue()


def cloth_joints(family, pos, verts, span, to_bind):
    """The skirt chains of a robed family, spread over this sculpt's own hem."""
    top, foot = (to_bind(np.array([0., y, 0]))[1] for y in span)
    axis = pos[family.names.index('hips')]
    for j, name in enumerate(family.names):
        if not name.startswith('cloth'):
            continue
        step = int(name[-1])
        root = family.world_p[family.names.index(name[:-1] + '1')] - family.world_p[family.names.index('spine1')]
        way = np.array([root[0], root[2]]) / np.hypot(root[0], root[2])
        y = top + (foot - top) * (step - 1) / 3
        ring = verts[np.abs(verts[:, 1] - y) < .12]
        flat = ring[:, [0, 2]] - axis[[0, 2]]
        reach = np.linalg.norm(flat, axis=1)
        along = (flat @ way) > .86 * reach
        r = np.percentile(reach[along], 60) if along.sum() > 4 else np.percentile(reach, 60)
        pos[j] = [axis[0] + way[0] * r * .92, y, axis[2] + way[1] * r * .92]


def ground(clips, verts, joints, weights, pos, rest, hips, deep=.04):
    """Nothing sinks: lift the hips where a frame would push the body through the floor (in all but the fall, gently)."""
    pick = np.argsort(verts[:, 1])[:1200] if len(verts) > 1200 else np.arange(len(verts))
    some = np.unique(np.concatenate([pick, np.arange(0, len(verts), 9)]))
    level = verts[:, 1].min()
    for clip, (times, world, at) in clips.items():
        low = np.array([rig.skin(verts[some], joints[some], weights[some], pos, rest, world[k], at[k])[:, 1].min() for k in range(len(times))])
        lift = np.maximum(0, level - low) if clip != 'death' else np.maximum(0, -deep - low)
        if clip in ('walk', 'run'):                       # planted on its lowest foot, as far as the gait lets it
            lift = level - low
            lift = np.clip(lift, -.12, None)
        if len(lift) > 4:
            wide = np.concatenate([lift[-3:-1], lift, lift[1:3]]) if clip in ('idle', 'walk', 'run') else np.pad(lift, 2, 'edge')
            lift = np.maximum(np.convolve(wide, [.1, .2, .4, .2, .1], 'valid'), lift - .02)
        at[:, :, 1] += lift[:, None]


def build(boss):
    kin = boss in KIN
    spec = KIN[boss] if kin else CAST[boss]
    glb, family = source(spec['source']), rig.Family(Glb(RIGS / f"{spec['family']}.glb"))
    prim = glb.json['meshes'][0]['primitives'][0]
    raw = glb.accessor(prim['attributes']['POSITION']).astype(float)
    normal, uv = glb.accessor(prim['attributes']['NORMAL']).astype(float), glb.accessor(prim['attributes']['TEXCOORD_0']).astype(float)
    faces = glb.accessor(prim['indices']).astype(int).reshape(-1, 3)
    if 'floor' in spec:                                   # off the plinth
        faces = faces[~(raw[faces][:, :, 1] < spec['floor'] + .004).any(1)]
        used = np.unique(faces)
        remap = np.full(len(raw), -1)
        remap[used] = np.arange(len(used))
        raw, normal, uv, faces = raw[used], normal[used], uv[used], remap[faces]
    base = raw[:, 1].min()
    k = spec['height'] / (raw[:, 1].max() - base)
    wide = np.array(spec.get('widen', (1, 1, 1))) * k
    origin = np.array([spec['joints']['hips'][0], base, spec.get('centre', spec['joints']['hips'][2])])       # a beast stands with its middle over the spot, not its hips
    lift = np.array([0, spec.get('lift', 0), 0])          # what floats is not measured from its lowest thread
    to_bind = lambda p: (np.asarray(p, float) - origin) * wide + lift
    verts = to_bind(raw)
    normal = Q.unit(normal / wide)

    for name in spec.get('extra', {}):                    # joints the family does not have
        parent = 'chest' if '1_' in name else name.replace('2_', '1_')
        p = family.names.index(parent)
        family.names.append(name), family.parent.append(p)
        family.world_q = np.concatenate([family.world_q, family.world_q[p:p + 1]])
        family.world_p = np.concatenate([family.world_p, family.world_p[p:p + 1] + [0, .1, 0]])
        family.clips = {c: (t, np.concatenate([q, q[:, p:p + 1]], 1), np.concatenate([x, x[:, p:p + 1]], 1)) for c, (t, q, x) in family.clips.items()}
    pos, tips, _ = rig.place(family, spec, to_bind)
    if 'cloth' in spec:
        cloth_joints(family, pos, verts, spec['cloth'], to_bind)
    rest = rig.fit(family, pos)
    bound = {**spec, 'more': {j: [(to_bind(a), to_bind(b)) for a, b in rows] for j, rows in spec.get('more', {}).items()}, 'soft': spec['soft'] * k}
    full = rig.weigh(family, pos, tips, bound, verts, faces, spec['height'] / 110)
    rules = [(j, to_bind(a), to_bind(b), r * k) for j, a, b, r in spec.get('held', []) + spec.get('bolted', [])]
    rig.grip_rigid(full, family.names, verts, rules)
    for joint in {r[0] for r in spec.get('held', [])}:     # where the sculpt fused a staff to a hem or a sleeve, part them
        own = full[:, family.names.index(joint)] + full[:, family.names.index(joint.replace('hand', 'forearm'))]
        faces = faces[~((own[faces].max(1) > .99) & (own[faces].min(1) < .35))]
    if 'twin' in spec:                                    # a fourth pair of legs, grown from the third
        t = spec['twin']
        for side, s in (('_L', 1), ('_R', -1)):
            mine = [family.names.index(f"{b}{t['frm']}{side}") for b in ('femur', 'tibia', 'tarsus')]
            theirs = [family.names.index(f"{b}{t['to']}{side}") for b in ('femur', 'tibia', 'tarsus')]
            part = full[:, mine].sum(1) > .5
            pick = faces[part[faces].all(1)]
            used = np.unique(pick)
            remap = np.full(len(verts), -1)
            remap[used] = np.arange(len(used)) + len(verts)
            turn = Q.about([0., 1, 0], s * t['turn'])
            pivot, shift = to_bind(np.array(t['about']) * [s, 1, 1]), np.array(t['shift']) * k
            copy = full[used].copy()
            copy[:, theirs] = copy[:, mine]
            copy[:, mine] = 0
            for a, b in zip(mine, theirs):
                pos[b] = pivot + Q.rotate(turn, pos[a] - pivot) + shift
            verts = np.concatenate([verts, pivot + Q.rotate(turn, verts[used] - pivot) + shift])
            normal, uv = np.concatenate([normal, Q.rotate(turn, normal[used])]), np.concatenate([uv, uv[used]])
            full, faces = np.concatenate([full, copy]), np.concatenate([faces, remap[pick]])
        rest = rig.fit(family, pos)
    if spec.get('facet'):                                 # folded sheets, not skin: lean every corner to its face
        corner = faces.ravel()
        flat = np.cross(verts[faces[:, 1]] - verts[faces[:, 0]], verts[faces[:, 2]] - verts[faces[:, 0]])
        flat = flat / np.maximum(1e-12, np.linalg.norm(flat, axis=1, keepdims=True))
        verts, uv, full = verts[corner], uv[corner], full[corner]
        normal = Q.unit(normal[corner] * (1 - spec['facet']) + np.repeat(flat, 3, 0) * spec['facet'])
        faces = np.arange(len(corner)).reshape(-1, 3)
    joints, weights = rig.four(full)
    ratio = pos[family.names.index('hips')][1] / family.world_p[family.names.index('hips')][1]
    clips = rig.retarget(family, pos, rest, spec, ratio)
    if kin:
        clips['death'] = settle(family, clips['death'], verts, joints, weights, pos, rest, .02 * spec['height'], spec.get('fall'))
    ground(clips, verts, joints, weights, pos, rest, family.names.index('hips'), .5 if spec.get('fall') else .04)

    # Surface.
    maps = prim['material'], glb.json['materials'][prim['material']]
    material = maps[1]
    pick = lambda info: np.asarray(glb.image(info['index']).resize((PAINT, PAINT)), np.float32) / 255
    where = texel_map(uv[: len(uv)], faces, verts.astype(np.float32), PAINT).astype(float)
    s = paint.Surface(pick(material['pbrMetallicRoughness']['baseColorTexture']).astype(float), pick(material['pbrMetallicRoughness']['metallicRoughnessTexture']).astype(float), where)
    spec['paint'](s, *([(where - lift) / wide + origin] if kin else []))
    bumps = pick(material['normalTexture']).astype(float)
    if s.bump is not None:
        bumps = paint.relief(bumps, s.bump)
    out = Writer()
    images = [webp(s.c, PAINT, 82), webp(np.stack([s.ao, s.rough, s.metal], -1), SMALL, 80), webp(bumps, PAINT if spec['height'] > 2 else SMALL, 78), webp(s.glow, SMALL, 88 if kin else 80)]
    images = [{'bufferView': out.view(i), 'mimeType': 'image/webp'} for i in images]

    # Skeleton: the family's names under one root, in the order parents first.
    names, parent = family.names, family.parent
    local_q = lambda world: np.stack([world[:, j] if p < 0 else Q.mul(Q.inv(world[:, p]), world[:, j]) for j, p in enumerate(parent)], 1)
    local_t = lambda world, at: np.stack([at[:, j] if p < 0 else Q.rotate(Q.inv(world[:, p]), at[:, j] - at[:, p]) for j, p in enumerate(parent)], 1)
    rq, rt = local_q(rest[None])[0], local_t(rest[None], pos[None])[0]
    nodes = [{'name': n, 'rotation': np.round(Q.unit(rq[j]), 6).tolist(), 'translation': np.round(rt[j], 6).tolist()} for j, n in enumerate(names)]
    for j, p in enumerate(parent):
        if p >= 0:
            nodes[p].setdefault('children', []).append(j)
    n = len(names)
    nodes += [{'name': boss, 'mesh': 0, 'skin': 0}, {'name': 'Armature', 'children': [j for j, p in enumerate(parent) if p < 0] + [n]}]
    inverse = np.zeros((n, 4, 4))
    turn = Q.matrix(Q.inv(rest))
    inverse[:, :3, :3], inverse[:, 3, 3] = turn, 1
    inverse[:, :3, 3] = -np.einsum('jab,jb->ja', turn, pos)
    skin = {'joints': list(range(n)), 'inverseBindMatrices': out.add(inverse.transpose(0, 2, 1).reshape(-1, 16), '<f4', 'MAT4')}
    pack = lambda a, kind, top: np.round(np.clip(a, -1 if kind[-2] == 'i' else 0, 1) * top)
    primitive = {'attributes': {
        'POSITION': out.add(verts, '<f4', 'VEC3', 34962, bounds=True),
        'NORMAL': out.add(np.c_[np.round(np.clip(Q.unit(normal), -1, 1) * 127), np.zeros(len(normal))], 'i1', 'VEC4', 34962, True),
        'TEXCOORD_0': out.add(np.round(np.clip(uv, 0, 1) * 65535), '<u2', 'VEC2', 34962, True),
        'JOINTS_0': out.add(joints, 'u1', 'VEC4', 34962), 'WEIGHTS_0': out.add(weights, 'u1', 'VEC4', 34962, True)},
        'indices': out.add(faces.ravel(), '<u4' if len(verts) > 65535 else '<u2', 'SCALAR', 34963), 'material': 0}
    out.accessors[primitive['attributes']['NORMAL']]['type'] = 'VEC3'
    out.accessors[primitive['attributes']['NORMAL']]['count'] = len(normal)
    out.views[out.accessors[primitive['attributes']['NORMAL']]['bufferView']]['byteStride'] = 4
    animations = []
    for clip, (times, world, at) in clips.items():
        lq, lt = local_q(world), local_t(world, at)
        time = out.add(times, '<f4', 'SCALAR', bounds=True)
        samplers, channels = [], []
        for j, name in enumerate(names):
            q = lq[:, j].copy()
            for i in range(1, len(q)):
                if q[i] @ q[i - 1] < 0:
                    q[i] *= -1
            still = np.abs(q @ Q.unit(rq[j])).min() > .999999
            if not still:
                samplers.append({'input': time, 'output': out.add(np.round(Q.unit(q) * 32767), '<i2', 'VEC4', normalized=True)})
                channels.append({'sampler': len(samplers) - 1, 'target': {'node': j, 'path': 'rotation'}})
            if np.abs(lt[:, j] - rt[j]).max() > 1e-4:
                samplers.append({'input': time, 'output': out.add(lt[:, j], '<f4', 'VEC3')})
                channels.append({'sampler': len(samplers) - 1, 'target': {'node': j, 'path': 'translation'}})
        animations.append({'name': clip, 'samplers': samplers, 'channels': channels})
    tex = lambda i: {'index': i}
    path = CREATURES / ('' if kin else 'bosses') / f'{boss}.glb'
    path.parent.mkdir(exist_ok=True)
    out.save(path, {
        'scene': 0, 'scenes': [{'nodes': [n + 1]}], 'nodes': nodes, 'skins': [skin], 'meshes': [{'name': boss, 'primitives': [primitive]}],
        'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization'],
        'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
        'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(4)],
        'materials': [{'name': 'kin' if kin else 'sculpt', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': tex(0), 'metallicRoughnessTexture': tex(1)}, 'occlusionTexture': tex(1), 'normalTexture': tex(2), 'emissiveTexture': tex(3), 'emissiveFactor': [1, 1, 1]}],
        'animations': animations})
    return {'id': boss, 'archetype': spec['family'], **({'of': spec['of']} if 'of' in spec else {}), 'file': f"/assets/creatures/{'' if kin else 'bosses/'}{boss}.glb", 'bytes': path.stat().st_size, 'tris': len(faces), 'height': spec['height'], 'clips': rig.CLIPS}


if __name__ == '__main__':
    asked = [a for a in sys.argv[1:] if a != '--kin']
    table, folder = (KIN, CREATURES) if '--kin' in sys.argv else (CAST, CREATURES / 'bosses')
    chosen = [b for b in table if not asked or any(a in b for a in asked)]
    listing = folder / 'manifest.json'
    for boss in chosen:
        entry = build(boss)
        print(boss, entry['bytes'], entry['tris'], flush=True)
        (folder / f'.{boss}.json').write_text(json.dumps(entry))
    known = {e['id']: e for e in json.loads(listing.read_text())} if listing.exists() else {}
    for part in folder.glob('.*.json'):
        entry = json.loads(part.read_text())
        known[entry['id']] = entry
    listing.write_text(json.dumps([known[b] for b in table if b in known], indent=1) + '\n')
    if not asked:
        for part in folder.glob('.*.json'):
            part.unlink()
