#!/usr/bin/env python3
"""Mends faults of the finished heroes' meshes, in place. Run it once per hero, on the file as committed.

    python3 tools/characters/tuck_under.py oath-09-sorcerer oath-14-ninja      what lies under cloth stays under it
    python3 tools/characters/tuck_under.py --scraps oath-12-sorcerer           loose flakes under the soles are dropped
    python3 tools/characters/tuck_under.py --sleeves oath-09-sorcerer          (after the first) a sleeve and its lining swing as one

A robe, its lining and the limbs beneath follow different bones. Where they lie a finger apart on the resting body, one swings
through the other. Covered cloth is therefore bound to the bones of the cloth that covers it, point for point, and a covered
limb moves inward until CLEAR metres lie between the two.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
sys.dont_write_bytecode = True
from bake_surfaces import CAST, accessor, glb

CLEAR, REACH, LINING = .055, .11, .009
LIES_ON = {'oath-14-ninja': ('panel_', 'thigh.R', .5)}  # a hanging panel that goes half the way with the leg it lies on
SCRAPS = {'oath-12-sorcerer': (.075, .016)}  # loose flakes between the soles: |x|, y
# Behind a closed apron nothing is ever seen: |x|, y, and the tassel's own strip in front of it that must keep its backing.
UNSEEN = {'oath-09-sorcerer': (.137, .70, 1.0, (.04, .86))}
ZONE = {'oath-09-sorcerer': (.35, 1.45), 'oath-14-ninja': (.45, 1.08)}


DARN = {'oath-09-sorcerer': (.096, .132, .758, .902)}  # a crumple in the robe's face with holes in it: x, y


def darn(j, b, prim, box):
    """Lays a smooth patch over torn cloth. It is made of the crumpled triangles themselves, so the file keeps its shape."""
    x0, x1, y0, y1 = box; at = prim['attributes']; get = lambda i: accessor(j, bytes(b), i)
    pos, nor, tris = get(at['POSITION']).astype('f8'), get(at['NORMAL']).astype('f8'), get(prim['indices']).reshape(-1, 3).astype(int); mid = pos[tris].mean(1)
    face = np.cross(pos[tris[:, 1]] - pos[tris[:, 0]], pos[tris[:, 2]] - pos[tris[:, 0]]); size = np.linalg.norm(face, axis=1) / 2; ahead = mid[:, 2] > pos[:, 2].max() * .3
    within = (mid[:, 0] > x0) & (mid[:, 0] < x1) & (mid[:, 1] > y0) & (mid[:, 1] < y1) & ahead
    # The sound cloth around it gives the curve, the bones and the paint.
    round_ = (np.abs(pos[:, 0] - (x0 + x1) / 2) < .05) & (pos[:, 1] > y0 - .06) & (pos[:, 1] < y1 + .06) & (nor[:, 2] > .85); front = np.flatnonzero(round_); front = front[pos[front, 2] > pos[front, 2].max() - .03]
    term = lambda x, y: np.stack([np.ones_like(x), x, y, x * y, x * x, y * y], -1); fit = np.linalg.lstsq(term(pos[front, 0], pos[front, 1]), pos[front, 2], rcond=None)[0]
    small = np.flatnonzero(within & (size < 1.2e-4)); held = set(np.delete(tris, small, 0).ravel()); free = [v for v in dict.fromkeys(tris[small].ravel()) if v not in held]
    cols = 3; rows = min(len(free) // cols, len(small) // (2 * (cols - 1)) + 1, 9); assert rows >= 4, (len(free), len(small))
    gx, gy = np.meshgrid(np.linspace(x0, x1, cols), np.linspace(y0, y1, rows)); p = np.stack([gx.ravel(), gy.ravel()], 1); z = term(p[:, 0], p[:, 1]) @ fit
    # Never behind what it covers.
    lift = max(0, max((pos[v, 2] - term(pos[v, 0], pos[v, 1]) @ fit for v in np.unique(tris[within])), default=0)); new = np.c_[p, z + min(lift, .006) + .0008]
    data = {k: get(i).copy() for k, i in at.items()}
    whole = np.flatnonzero(~within & ahead & (np.abs(mid[:, 0] - x0) < .05) & (mid[:, 1] > y0 - .05) & (mid[:, 1] < y1 + .05) & (face[:, 2] / np.maximum(size * 2, 1e-12) > .85) & (np.abs(mid[:, 2] - term(mid[:, 0], mid[:, 1]) @ fit) < .004)); whole = whole[size[whole].argmax()]
    uv = data['TEXCOORD_0'][tris[whole]]
    for k, q in enumerate(new):
        v = free[k]; n = front[np.linalg.norm(pos[front] - q, axis=1).argmin()]; g = np.array([(q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)]) * .3 + .15
        for key in data: data[key][v] = data[key][n]
        data['POSITION'][v] = q; slope = [fit[1] + fit[3] * q[1] + 2 * fit[4] * q[0], fit[2] + fit[3] * q[0] + 2 * fit[5] * q[1]]; m = np.array([-slope[0], -slope[1], 1]); data['NORMAL'][v] = m / np.linalg.norm(m)
        data['TEXCOORD_0'][v] = uv[0] + (uv[1] - uv[0]) * g[0] + (uv[2] - uv[0]) * g[1]
    made = [t for a in range(rows - 1) for c in range(cols - 1) for q in [a * cols + c] for t in ((q, q + 1, q + cols + 1), (q, q + cols + 1, q + cols))]
    for n, t in enumerate(small): tris[t] = [free[i] for i in made[n]] if n < len(made) else [free[0]] * 3
    for key, i in [*at.items(), (None, prim['indices'])]:
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); kind = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        d = tris if key is None else data[key]; d = np.round(d * np.iinfo(kind).max) if a.get('normalized') else d; out = d.astype(kind).tobytes(); b[o:o + len(out)] = out
    print('  darned with', len(made), 'triangles, in place of', len(small))


def write(path, j, b):
    text = json.dumps(j, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(b)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(b), b'BIN\0') + bytes(b))


def cover(p, d, tris, pos):
    """Along each outward line: the distance to the first surface that faces outward too, and where it meets the last one."""
    a = pos[tris[:, 0]]; e, f = pos[tris[:, 1]] - a, pos[tris[:, 2]] - a; face = np.cross(e, f); gap = np.full(len(p), np.inf); over = [None] * len(p)
    for i, (o, w) in enumerate(zip(p, d)):
        near = np.flatnonzero((np.abs(a - o) < REACH + .05).all(1) & (face @ w > 0))
        if not len(near): continue
        A, E, F = a[near], e[near], f[near]; h = np.cross(w, F); det = (E * h).sum(1); det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        s = o - A; u = (s * h).sum(1) / det; q = np.cross(s, E); v = (q @ w) / det; t = (F * q).sum(1) / det
        ok = np.flatnonzero((u >= 0) & (v >= 0) & (u + v <= 1) & (t > .00005) & (t < REACH))
        if len(ok): k = ok[t[ok].argmax()]; gap[i] = t[ok].min(); over[i] = (tris[near[k]], (1 - u[k] - v[k], u[k], v[k]))
    return gap, over


def drop(j, b, prim, keep):
    i = j['accessors'][prim['indices']]; v = j['bufferViews'][i['bufferView']]; o = v.get('byteOffset', 0) + i.get('byteOffset', 0)
    raw = keep.astype({5123: '<u2', 5125: '<u4'}[i['componentType']]).tobytes(); b[o:o + len(raw)] = raw; i['count'] = keep.size


def sleeves(j, b, prim, wide=.03):
    """A wide sleeve and its lining were bound layer by layer. Every point of the cloth takes the mean binding of all cloth near it."""
    at = prim['attributes']; get = lambda i: accessor(j, bytes(b), i); pos, tris = get(at['POSITION']).astype('f8'), get(prim['indices']).reshape(-1, 3).astype(int)
    joints, weights = get(at['JOINTS_0']).astype(int), get(at['WEIGHTS_0']).astype('f8'); names = [j['nodes'][i].get('name', '') for i in j['skins'][0]['joints']]
    full = np.zeros((len(pos), len(names))); np.add.at(full, (np.arange(len(pos))[:, None], joints), weights)
    pick = lambda *keys: np.array([n.startswith(keys) for n in names]); hand = full[:, pick('hand', 'thumb', 'fingers')].sum(1)
    home = np.linalg.inv(get(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype('f8'))[:, :3, 3]
    done = 0
    for side in 'LR':
        # The arm itself, near the line from elbow to wrist, is no cloth.
        a, c = (home[names.index(n + '.' + side)] for n in ('forearm', 'hand')); t = np.clip((pos - a) @ (c - a) / ((c - a) @ (c - a)), 0, 1.3); off = np.linalg.norm(pos - a - t[:, None] * (c - a), axis=1)
        mine = np.array([n.endswith('.' + side) and n.startswith(('upperarm', 'forearm')) or n.startswith('cuff' + side) for n in names]); cloth = np.flatnonzero((full[:, mine].sum(1) > .6) & (hand < .05) & (off > .045))
        out = np.zeros((len(cloth), len(names)))
        for n in range(0, len(cloth), 256):
            near = np.exp(-((pos[cloth[n:n + 256], None] - pos[None, cloth]) ** 2).sum(2) / (2 * wide * wide)); near[near < .01] = 0; out[n:n + 256] = near @ full[cloth] / near.sum(1, keepdims=True)
        # Where the cloth ends it stays sewn to what it hangs on.
        rim = np.ones(len(pos), bool); rim[cloth] = False; edge = pos[np.unique(tris[(rim[tris].any(1)) & (~rim[tris]).any(1)])]
        far = np.array([np.linalg.norm(edge - q, axis=1).min() for q in pos[cloth]]) if len(edge) else np.full(len(cloth), 1.); k = np.clip(far / .04, 0, 1)[:, None]; full[cloth] = full[cloth] * (1 - k) + out * k; done += len(cloth)
        for q in cloth: top = np.argsort(-full[q])[:4]; joints[q] = top; weights[q] = full[q, top] / full[q, top].sum()
    for key, data in (('JOINTS_0', joints), ('WEIGHTS_0', weights)):
        a = j['accessors'][at[key]]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); raw = data.astype({5121: 'u1', 5123: '<u2', 5126: '<f4'}[a['componentType']]).tobytes(); b[o:o + len(raw)] = raw
    print('  sleeve points bound together:', done)


def main(args):
    scraps = '--scraps' in args
    for hero in [a for a in args if not a.startswith('--')]:
        path = CAST / f'{hero}.glb'; j, b = glb(path); b = bytearray(b); prim = j['meshes'][0]['primitives'][0]; at = prim['attributes']
        if '--sleeves' in args: sleeves(j, b, prim); write(path, j, b); continue
        if hero in DARN: darn(j, b, prim, DARN[hero])
        pos, nor = accessor(j, bytes(b), at['POSITION']).astype('f8'), accessor(j, bytes(b), at['NORMAL']).astype('f8'); tris = accessor(j, bytes(b), prim['indices']).reshape(-1, 3).astype(int)
        spots, same = np.unique(np.round(pos, 5), axis=0, return_inverse=True); same = same.ravel()
        if scraps:
            x, y = SCRAPS[hero]; flake = ((np.abs(pos[:, 0]) < x) & (pos[:, 1] < y))[tris].all(1)
            drop(j, b, prim, tris[~flake])
            print(hero, 'flakes dropped:', int(flake.sum()), 'triangles')
        else:
            if hero in UNSEEN:
                x, low, high, (strip, above) = UNSEEN[hero]; mid = pos[tris].mean(1)
                try_ = np.flatnonzero((np.abs(mid[:, 0]) < x) & (mid[:, 1] > low) & (mid[:, 1] < high) & (mid[:, 2] > .02) & ~((np.abs(mid[:, 0]) < strip) & (mid[:, 1] > above)))
                behind = cover(mid[try_], np.tile([0., 0., 1.], (len(try_), 1)), tris, pos)[0]; way = np.cross(pos[tris[try_, 1]] - pos[tris[try_, 0]], pos[tris[try_, 2]] - pos[tris[try_, 0]])[:, 2]
                # The apron's own face, where a wrinkle lies on it, is a hair behind and looks forward.
                gone = try_[np.isfinite(behind) & ((way <= 0) | (behind > .012))]; tris = np.delete(tris, gone, 0); drop(j, b, prim, tris); print('  unseen triangles dropped:', len(gone))
            y0, y1 = ZONE[hero]; normal = np.zeros_like(spots); np.add.at(normal, same, nor); normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
            pick = np.flatnonzero((spots[:, 1] > y0) & (spots[:, 1] < y1)); out = spots[pick] * [1, 0, 1] - [0, 0, np.median(pos[:, 2])]; way = normal[pick] * np.where((normal[pick] * out).sum(1) < 0, -1, 1)[:, None]; gap, over = cover(spots[pick], way, tris, pos)
            # A fold may face along the body: look straight out from the middle as well.
            out[:, 1] = 0; miss = np.flatnonzero(~np.isfinite(gap)); far, last = cover(spots[pick][miss], out[miss] / np.maximum(np.linalg.norm(out[miss], axis=1, keepdims=True), 1e-9), tris, pos)
            gap[miss] = far; over = dict(enumerate(over)) | dict(zip(miss.tolist(), last)); over = [over[i] for i in range(len(pick))]
            names = [j['nodes'][i].get('name', '') for i in j['skins'][0]['joints']]; joints, weights = accessor(j, bytes(b), at['JOINTS_0']).astype(int), accessor(j, bytes(b), at['WEIGHTS_0']).astype('f8')
            share = lambda *keys: (np.array([n.startswith(keys) for n in names])[joints] * weights).sum(1); limb, hand = share('thigh', 'shin'), share('upperarm', 'forearm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'little', 'finger'); first = np.full(len(spots), -1); first[same[::-1]] = np.arange(len(pos))[::-1]
            leg = limb[first[pick]] > .5; gap[hand[first[pick]] > .02] = np.inf; over = [None if hand[first[s]] > .02 else o for s, o in zip(pick, over)]; pull = np.zeros(len(spots)); pull[pick] = np.where(np.isfinite(gap) & leg, np.clip(CLEAR - gap, 0, CLEAR), np.where(np.isfinite(gap), np.clip(LINING - gap, 0, LINING), 0))
            bound, new_j, new_w = 0, joints.copy(), weights.copy()
            for s, hit, own in zip(pick, over, leg):
                if hit is None or own: continue
                mix = np.zeros(len(names))
                for corner, part in zip(*hit): np.add.at(mix, joints[corner], weights[corner] * part)
                top = np.argsort(-mix)[:4]; here = same == s; new_j[here] = top; new_w[here] = mix[top] / mix[top].sum(); bound += 1
            if hero in LIES_ON:
                part, leg_bone, much = LIES_ON[hero]; bone = names.index(leg_bone); hang = np.array([n.startswith(part) for n in names])[new_j] * new_w
                for q in np.flatnonzero((hang.sum(1) > .5) & (pos[:, 2] > np.median(pos[:, 2])) & (pos[:, 0] < .02)):
                    mix = np.zeros(len(names)); np.add.at(mix, new_j[q], new_w[q] * (1 - much)); mix[bone] += much; top = np.argsort(-mix)[:4]; new_j[q] = top; new_w[q] = mix[top] / mix[top].sum()
            for key, data, kind in (('JOINTS_0', new_j, {5121: 'u1', 5123: '<u2'}[j['accessors'][at['JOINTS_0']]['componentType']]), ('WEIGHTS_0', new_w, '<f4')):
                a = j['accessors'][at[key]]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); raw = data.astype(kind).tobytes(); assert v.get('byteStride', len(raw) // len(pos)) == len(raw) // len(pos); b[o:o + len(raw)] = raw
            # Ease the pull over neighbouring points; a covered point never loses what it needs by more than a fifth.
            edge = np.unique(np.sort(np.r_[same[tris][:, [0, 1]], same[tris][:, [1, 2]], same[tris][:, [2, 0]]], 1), axis=0); need = pull.copy(); count = np.zeros(len(spots)); np.add.at(count, edge.ravel(), 1)
            for _ in range(6):
                total = np.zeros(len(spots)); np.add.at(total, edge[:, 0], pull[edge[:, 1]]); np.add.at(total, edge[:, 1], pull[edge[:, 0]])
                pull = np.where(need > 0, np.maximum(need * .8, (pull + total / np.maximum(count, 1)) / 2), 0)
            moved = (pos - normal[same] * pull[same][:, None]).astype('<f4'); a = j['accessors'][at['POSITION']]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
            assert 'byteStride' not in v or v['byteStride'] == 12
            b[o:o + moved.nbytes] = moved.tobytes(); a['min'], a['max'] = moved.min(0).tolist(), moved.max(0).tolist()
            print(hero, 'cloth points bound to their cover:', bound, 'limb points drawn in:', int((pull > .001).sum()), 'of', len(pick), 'most', round(float(pull.max()) * 1000), 'mm')
        write(path, j, b)
        sheet = CAST / 'manifest.json'; rows = json.loads(sheet.read_text())
        for row in rows:
            if row['id'] == hero: row['bytes'] = path.stat().st_size; row['tris'] = j['accessors'][prim['indices']]['count'] // 3
        sheet.write_text(json.dumps(rows, indent=1) + ('\n' if sheet.read_text().endswith('\n') else ''))


main(sys.argv[1:])
