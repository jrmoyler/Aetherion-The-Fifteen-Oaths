"""Hang a sculpted body on the skeleton of its creature family and carry the family's clips over to it."""
import numpy as np
from scipy import ndimage, sparse
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

import quat as Q

CLIPS = ['idle', 'walk', 'run', 'attack', 'hit', 'death', 'roar']
UNSKINNED = ('root', 'sternum', 'belly', 'tongue')


class Family:
    """Skeleton and clips of a creature GLB, in world space."""

    def __init__(self, glb):
        doc = glb.json
        nodes = doc['nodes']
        parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
        joints = doc['skins'][0]['joints']
        depth = lambda i: 0 if i not in parent else 1 + depth(parent[i])
        order = sorted(joints, key=depth)
        self.names = [nodes[i]['name'] for i in order]
        self.parent = [order.index(parent[i]) if parent.get(i) in joints else -1 for i in order]
        self.rest_q = np.array([nodes[i].get('rotation', [0, 0, 0, 1]) for i in order], float)
        self.rest_t = np.array([nodes[i].get('translation', [0, 0, 0]) for i in order], float)
        self.world_q, self.world_p = self.pose(self.rest_q[None], self.rest_t[None])
        self.world_q, self.world_p = self.world_q[0], self.world_p[0]
        self.clips = {}
        for anim in doc['animations']:
            tracks = [(order.index(c['target']['node']), c['target']['path'], anim['samplers'][c['sampler']]) for c in anim['channels'] if c['target']['node'] in order]
            end = max(glb.accessor(s['input'])[-1, 0] for _, _, s in tracks)
            times = np.linspace(0, end, max(2, round(end * 30) + 1))
            q, t = np.repeat(self.rest_q[None], len(times), 0), np.repeat(self.rest_t[None], len(times), 0)
            for j, path, s in tracks:
                if path == 'scale':
                    continue
                at, value = glb.accessor(s['input'])[:, 0].astype(float), glb.accessor(s['output']).astype(float)
                if path == 'rotation':
                    value = value.copy()
                    for k in range(1, len(value)):
                        if value[k] @ value[k - 1] < 0:
                            value[k] *= -1
                out = np.stack([np.interp(times, at, value[:, c]) for c in range(value.shape[1])], -1)
                if path == 'rotation':
                    q[:, j] = Q.unit(out)
                else:
                    t[:, j] = out
            self.clips[anim['name']] = (times, *self.pose(q, t))

    def pose(self, q, t):
        wq, wp = np.zeros_like(q), np.zeros_like(t)
        for j, p in enumerate(self.parent):
            if p < 0:
                wq[:, j], wp[:, j] = q[:, j], t[:, j]
            else:
                wq[:, j], wp[:, j] = Q.mul(wq[:, p], q[:, j]), wp[:, p] + Q.rotate(wq[:, p], t[:, j])
        return wq, wp


def place(family, spec, to_bind):
    """Where every joint of the family stands inside the sculpt (bind space), and the end of every tip."""
    named, at, tips = {}, {}, {}
    for table, out in ((spec['joints'], at), (spec.get('tips', {}), tips)):
        for name, p in table.items():
            sides = ('_L', '_R') if name.endswith('*') else ('',)
            for side in sides:
                key = name.rstrip('*') + side
                if side == '_R' and key in table:
                    continue
                out[key] = to_bind(np.array(p, float) * ([-1, 1, 1] if side == '_R' else [1, 1, 1]))
    named = {n: i for i, n in enumerate(family.names)}
    pos = np.zeros((len(family.names), 3))
    for j, name in enumerate(family.names):
        p = family.parent[j]
        twin = name.replace('half_', '')
        if name in at:
            pos[j] = at[name]
        elif twin in at:
            pos[j] = at[twin]
        elif p >= 0:
            pos[j] = pos[p]
        else:
            pos[j] = 0
    return pos, tips, named


def fit(family, pos):
    """Rest orientation of every joint: the family's own, turned with the bone."""
    rest = family.world_q.copy()
    for j, name in enumerate(family.names):
        kids = [k for k, p in enumerate(family.parent) if p == j and not family.names[k].startswith(('half_', 'cloth', 'clav', 'scap', 'thigh', 'wing1', 'fang', 'palp', 'femur', 'hood', 'sternum', 'belly', 'pinion'))]
        old, new = (family.world_p[kids].mean(0) - family.world_p[j], pos[kids].mean(0) - pos[j]) if kids else (None, None)
        if kids and np.linalg.norm(old) > 1e-3 and np.linalg.norm(new) > 1e-3:
            rest[j] = Q.mul(Q.between(old, new), family.world_q[j])
        elif family.parent[j] >= 0:
            p = family.parent[j]
            rest[j] = Q.mul(Q.mul(rest[p], Q.inv(family.world_q[p])), family.world_q[j])
    return rest


def retarget(family, pos, rest, spec, ratio):
    """Every clip as local rotations of the new skeleton plus the path of the hips."""
    names, parent = family.names, family.parent
    gain = np.ones(len(names))
    for prefix, k in spec.get('gain', {}).items():
        for j, n in enumerate(names):
            if n.startswith(prefix):
                gain[j] = k
    offset = np.array([pos[j] - (pos[p] if p >= 0 else 0) for j, p in enumerate(parent)])
    out = {}
    for clip in CLIPS:
        times, wq, wp = family.clips[clip]
        turn = Q.mul(wq, Q.inv(family.world_q))
        made, world, at = np.zeros_like(turn), np.zeros_like(turn), np.zeros_like(wp)
        for j, p in enumerate(parent):
            local = turn[:, j] if p < 0 else Q.mul(Q.inv(turn[:, p]), turn[:, j])
            if gain[j] != 1:
                local = Q.part(local, gain[j])
            made[:, j] = local if p < 0 else Q.mul(made[:, p], local)
            world[:, j] = Q.mul(made[:, j], rest[j])
            if p < 0:
                at[:, j] = pos[j]
            else:
                at[:, j] = at[:, p] + Q.rotate(made[:, p], offset[j])
            if names[j] == 'hips':
                at[:, j] = pos[j] + (wp[:, j] - family.world_p[j]) * ratio * spec.get('sway', 1)
        for name, make in spec.get('extra', {}).items():
            j = names.index(name)
            made[:, j] = Q.mul(made[:, parent[j]], make(clip, times / times[-1]))
            world[:, j] = Q.mul(made[:, j], rest[j])
            at[:, j] = at[:, parent[j]] + Q.rotate(made[:, parent[j]], offset[j])
        for upper, fore, hand, lead in spec.get('grip', []):
            follow(names, pos, rest, made, world, at, upper, fore, hand, lead)
        out[clip] = (times, world, at)
    return out


def follow(names, pos, rest, made, world, at, upper, fore, hand, lead):
    """A second hand on the same shaft: solve the arm so that the hand keeps its place in the leading one."""
    u, f, h, l = (names.index(n) for n in (upper, fore, hand, lead))
    goal = at[:, l] + Q.rotate(made[:, l], pos[h] - pos[l])
    a, b = np.linalg.norm(pos[f] - pos[u]), np.linalg.norm(pos[h] - pos[f])
    to = goal - at[:, u]
    d = np.clip(np.linalg.norm(to, axis=-1), abs(a - b) + 1e-3, (a + b) * .999)
    way = Q.unit(to)
    pole = Q.rotate(made[:, u], pos[f] - pos[u])
    pole = Q.unit(pole - (pole * way).sum(-1, keepdims=True) * way)
    c = (a * a + d * d - b * b) / (2 * a * d)
    elbow = at[:, u] + way * (a * c)[:, None] + pole * (a * np.sqrt(np.maximum(0, 1 - c * c)))[:, None]
    wrist = at[:, u] + way * d[:, None]
    made[:, u] = Q.mul(Q.between(Q.rotate(made[:, u], pos[f] - pos[u]), elbow - at[:, u]), made[:, u])
    made[:, f] = Q.mul(Q.between(Q.rotate(made[:, f], pos[h] - pos[f]), wrist - elbow), made[:, f])
    made[:, h] = made[:, l]
    at[:, f], at[:, h] = elbow, wrist
    for j in (u, f, h):
        world[:, j] = Q.mul(made[:, j], rest[j])


def weigh(family, pos, tips, spec, verts, faces, cell):
    """Skin weights by distance through the inside of the body, so an arm that hangs by a coat does not own the coat."""
    names, parent = family.names, family.parent
    lo = verts.min(0) - 3 * cell
    shape = np.ceil((verts.max(0) - lo) / cell).astype(int) + 4
    solid = np.zeros(shape, bool)
    tri = verts[faces]
    steps = int(np.ceil(np.percentile(np.linalg.norm(tri - np.roll(tri, 1, 1), axis=-1).max(1), 99.5) / cell * 1.6)) + 1
    for i in range(steps + 1):
        for k in range(steps + 1 - i):
            a, b = i / steps, k / steps
            c = ((tri[:, 0] * a + tri[:, 1] * b + tri[:, 2] * (1 - a - b) - lo) / cell).astype(int)
            solid[c[:, 0], c[:, 1], c[:, 2]] = True
    solid = ndimage.binary_fill_holes(ndimage.binary_closing(solid, iterations=1))
    index = -np.ones(shape, int)
    cells = np.argwhere(solid)
    index[solid] = np.arange(len(cells))
    rows, cols, cost = [], [], []
    for step in [(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) > (0, 0, 0)]:
        there = cells + step
        ok = ((there >= 0) & (there < shape)).all(1)
        other = np.where(ok, index[tuple(np.clip(there, 0, shape - 1).T)], -1)
        hit = other >= 0
        rows.append(np.flatnonzero(hit)), cols.append(other[hit]), cost.append(np.full(hit.sum(), np.linalg.norm(step) * cell))
    n = len(cells)
    graph = sparse.csr_matrix((np.concatenate(cost), (np.concatenate(rows), np.concatenate(cols))), (n, n))
    centres = cells * cell + lo + cell / 2
    tree = cKDTree(centres)
    near = tree.query(verts)[1]
    skip = spec.get('unskinned', ()) + UNSKINNED
    use, far = [], []
    for j, name in enumerate(names):
        if name in skip or name.startswith('half_'):
            continue
        kids = [k for k, p in enumerate(parent) if p == j and not names[k].startswith('half_') and names[k] not in skip]
        ends = [pos[k] for k in kids if np.linalg.norm(pos[k] - pos[j]) > 1e-4]
        if name in ('hips', 'chest', 'spine1', 'spine2'):   # the trunk ends at the next joint of the back, not at a shoulder
            back = [pos[k] for k in kids if names[k].startswith(('spine', 'chest', 'neck'))]
            ends = [e for e in back if np.linalg.norm(e - pos[j]) > 1e-4] or ends[:0]
        if name in tips:
            ends = ends + [tips[name]] if name in spec.get('also', ()) else [tips[name]]
        if not ends:
            ends = [pos[j]]
        points = [np.linspace(pos[j], e, max(2, int(np.linalg.norm(e - pos[j]) / cell * 1.5)))[: None] for e in ends]
        for a, b in spec.get('more', {}).get(name, []):
            points.append(np.linspace(a, b, max(2, int(np.linalg.norm(np.subtract(b, a)) / cell * 1.5))))
        points = np.concatenate(points)
        away, seeds = tree.query(points)
        seeds = np.unique(seeds)
        reach = dijkstra(graph, directed=False, indices=seeds, min_only=True)
        use.append(j), far.append(reach[near])
    far = np.array(far).T
    lost = ~np.isfinite(far).any(1)
    if lost.any():                                      # a loose shell the grid did not join: nearest joint through the air
        line = np.stack([np.linalg.norm(verts[lost] - pos[j], axis=1) for j in use], 1)
        far[lost] = line
    far = np.where(np.isfinite(far), far, 1e3)
    soft = spec.get('soft', .05)
    w = np.exp(-((far - far.min(1, keepdims=True)) / soft) ** 2)
    w /= w.sum(1, keepdims=True)
    # Smooth over the surface, seams welded.
    key = np.unique(np.round(verts / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    m = key.max() + 1
    e = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    e = key[e]
    adj = sparse.csr_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m))
    adj.data[:] = 1
    adj = sparse.diags(1 / np.maximum(1, np.asarray(adj.sum(1)).ravel())) @ adj
    welded = np.zeros((m, len(use)))
    welded[key] = w
    for _ in range(spec.get('smooth', 6)):
        welded = .5 * welded + .5 * (adj @ welded)
    full = np.zeros((len(verts), len(names)))
    full[:, use] = welded[key]
    return full


def grip_rigid(full, names, verts, rules):
    """Things held or bolted on move with one joint: capsules (from, to, radius) in bind space."""
    for joint, a, b, r in rules:
        a, b = np.asarray(a, float), np.asarray(b, float)
        t = np.clip(((verts - a) @ (b - a)) / max(1e-9, (b - a) @ (b - a)), 0, 1)
        inside = np.linalg.norm(verts - (a + t[:, None] * (b - a)), axis=1) < r
        full[inside] = 0
        full[inside, names.index(joint)] = 1


def four(full):
    joints = np.argsort(-full, axis=1)[:, :4]
    weights = np.take_along_axis(full, joints, 1)
    weights /= weights.sum(1, keepdims=True)
    whole = np.round(weights * 255).astype(int)
    whole[:, 0] += 255 - whole.sum(1)
    return joints, whole


def skin(verts, joints, weights, pos, rest, world, at):
    """Vertices of one frame."""
    r = Q.matrix(Q.mul(world, Q.inv(rest)))
    local = verts[:, None] - pos[joints]
    moved = np.einsum('vkab,vkb->vka', r[joints], local) + at[joints]
    return (moved * (weights / 255)[..., None]).sum(1)
