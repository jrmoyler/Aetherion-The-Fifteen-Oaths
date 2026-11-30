"""Aetherion hero animation forge: pose-to-pose clips on the extended hero rig (mathutils only).

Authoring model (what an animator would do in a DCC, written as data):
  * hips lead: hips offset/rotation keys drive the body, spine/neck/head/arms follow with a
    per-channel lag (successive breaking of joints, overlapping action, follow-through);
  * legs are IK: every key gives foot targets, so planted feet never slide, and the hips drop
    automatically if a target would over-extend a leg;
  * locomotion is generated from phase with stance feet moving at exactly the gameplay speed
    (game/src/three/character/locomotion.js GAIT_SPEED), foot roll about heel and ball;
  * arms are FK (arcs), hands/fingers/twist bones are derived per frame.

Character-space conventions (independent of Blender axes):
  vector (x, y, z) = (left, up, forward);  rotation (pitch fwd+, yaw left+, roll right+), degrees.
Pose channels (right side mirrors automatically):
  hip (x,y,z) m offset   hipr (p,y,r)   sp sp1 sp2 neck head (p,y,r)   clavL (raise, fwd)
  armL (fwd, abd, twist) upper-arm direction relative to the chest (0,0 = hanging), twist about it
  foreL flex   handL (flex, dev, twist)   gripL 0..1 finger curl   thumbL 0..1
  footL (dx, dy, dz, pitch toes-up+, yaw toe-out+) relative to the rest foot; toeL bend   kneeL out deg
"""
import math
from mathutils import Matrix, Vector, Quaternion

FPS = 60          # bake rate; anim-forge.mjs keeps 60 fps for locomotion/strikes and 30 fps elsewhere
TAU = math.tau
GAIT_SPEED = {'walk': 2.2, 'run': 6.0, 'sprint': 8.5, 'backpedal': 3.6, 'strafe_l': 4.0, 'strafe_r': 4.0}

AX_L = Vector((1, 0, 0))
AX_UP = Vector((0, 0, 1))
AX_FWD = Vector((0, -1, 0))


def c2b(v, mirror=False):
    x, y, z = v
    return Vector((-x if mirror else x, -z, y))


def qax(axis, deg):
    return Quaternion(axis, math.radians(deg))


def qchar(p=0.0, y=0.0, r=0.0, mirror=False):
    if mirror:
        y, r = -y, -r
    return qax(AX_UP, y) @ qax(AX_L, p) @ qax(AX_FWD, r)


def frame(y, zhint):
    y = y.normalized()
    z = zhint - y * zhint.dot(y)
    if z.length < 1e-8:
        z = y.orthogonal()
    z.normalize()
    x = y.cross(z)
    return Matrix((x, y, z)).transposed()


def swing_twist_y(q):
    """twist angle (rad) of q about local +Y, in (-pi, pi]."""
    w, y = (q.w, q.y) if q.w >= 0 else (-q.w, -q.y)
    return 2.0 * math.atan2(y, w)


def clamp_twist(a, lim=math.radians(80)):
    return max(-lim, min(lim, a))


def lerp(a, b, t):
    return a + (b - a) * t


def sstep(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0) if b != a else float(x >= a)
    return t * t * (3 - 2 * t)


def gauss(q, c, w):
    d = (q - c + 0.5) % 1.0 - 0.5
    return math.exp(-(d * d) / (2 * w * w))


# =============================================================================== rig
class Rig:
    def __init__(self, arm):
        bones = arm.data.bones
        self.names = []

        def walk(b):
            self.names.append(b.name)
            for c in b.children:
                walk(c)
        for b in bones:
            if b.parent is None:
                walk(b)
        self.rest = {b.name: b.matrix_local.copy() for b in bones}
        self.Rq = {n: m.to_quaternion() for n, m in self.rest.items()}
        self.par = {b.name: (b.parent.name if b.parent else None) for b in bones}
        self.rel = {n: (self.rest[p].inverted() @ self.rest[n]) if p else self.rest[n].copy() for n, p in self.par.items()}
        self.relq = {n: m.to_quaternion() for n, m in self.rel.items()}
        self.head = {n: m.translation.copy() for n, m in self.rest.items()}
        self.tail = {b.name: b.tail_local.copy() for b in bones}
        # leg / foot geometry
        self.L = {}
        for s in 'LR':
            a = (self.head['shin.' + s] - self.head['thigh.' + s]).length
            b = (self.head['foot.' + s] - self.head['shin.' + s]).length
            self.L[s] = (a, b)
        self.leg = sum(self.L['L'])
        self.sc = self.leg / 0.795
        self.ground = 0.0
        self.heel, self.ball = {}, {}
        for s in 'LR':
            ank = self.head['foot.' + s]
            ball = self.head['toe.' + s]
            fl = (ball - ank)
            self.heel[s] = Vector((ank.x, ank.y + 0.33 * abs(fl.y) + 0.01, self.ground))
            self.ball[s] = Vector((ball.x, ball.y, self.ground))
        self.hip_h = self.head['hips'].z

    # --------------------------------------------------------------------- per-frame solve
    def solve(self, P, cls):
        """P: pose dict (character-space channels). Returns ({bone: basis quaternion}, hips basis loc, info)."""
        B = {n: Quaternion() for n in self.names}
        M = {}
        Q = {}          # world 'delta from rest' rotation of each posed bone

        def g(k, n=3, d=0.0):
            v = P.get(k)
            if v is None:
                return [d] * n if n > 1 else d
            if n == 1:
                return float(v if not isinstance(v, (tuple, list)) else v[0])
            v = list(v) + [0.0] * (n - len(v))
            return [float(x) for x in v[:n]]

        def pose_char(n, q):
            B[n] = self.Rq[n].inverted() @ q @ self.Rq[n]

        def fk(n):
            p = self.par[n]
            base = (M[p] if p else Matrix.Identity(4)) @ self.rel[n]
            m = base @ B[n].to_matrix().to_4x4()
            if n == 'hips':
                m = (M[p] if p else Matrix.Identity(4)) @ self.rel[n] @ Matrix.Translation(self.hloc) @ B[n].to_matrix().to_4x4()
            M[n] = m
            Q[n] = m.to_quaternion() @ self.Rq[n].inverted()
            return m

        def set_world(n, Rw):
            """basis so that the bone's world rotation is Rw (3x3 or quat)."""
            p = self.par[n]
            pr = (M[p].to_quaternion() if p else Quaternion()) @ self.relq[n]
            Rw = Rw.to_quaternion() if hasattr(Rw, 'to_quaternion') and not isinstance(Rw, Quaternion) else Rw
            B[n] = pr.inverted() @ Rw

        # hips -----------------------------------------------------------------
        self.hloc = Vector()
        # whole-body spin about a vertical axis through 'spinc' (char x, z): used for spinning attacks
        spin = g('spin', 1)
        cx, cz = g('spinc', 2)
        qs = qax(AX_UP, spin)
        ctr = c2b((cx, 0.0, cz))

        def spun(pw):
            return ctr + qs @ (pw - ctr)
        hip_rest = self.head['hips']
        off = spun(hip_rest + c2b(g('hip'))) - hip_rest
        pose_char('hips', qs @ qchar(*g('hipr')))
        M['root'] = self.rel['root'].copy()
        Q['root'] = Quaternion()

        def place_hips(off):
            self.hloc = self.Rq['hips'].inverted() @ off
            fk('hips')
        place_hips(off)
        # feet targets ---------------------------------------------------------
        tgt = {}
        for s in 'LR':
            mir = s == 'R'
            dx, dy, dz, pitch, yaw = g('foot' + s, 5)
            qf = qchar(0.0, yaw, 0.0, mirror=mir) @ qax(AX_L, -pitch)
            d = c2b((dx, dy, dz), mirror=mir)
            ank_r = self.head['foot.' + s]
            piv = self.heel[s] if pitch > 0 else self.ball[s]
            ank = piv + d + qf @ (ank_r - piv)
            tgt[s] = (spun(ank), qs @ qf)
        # automatic hip drop if a leg would over-extend
        drop = 0.0
        for s in 'LR':
            hp = (M['hips'] @ self.rel['thigh.' + s]).translation
            r = hp - tgt[s][0]
            Lm = 0.997 * sum(self.L[s])
            rxy2 = r.x * r.x + r.y * r.y
            if r.length > Lm and rxy2 < Lm * Lm:
                drop = max(drop, r.z - math.sqrt(Lm * Lm - rxy2))
        if drop > 0:
            off = off - Vector((0, 0, drop))
            place_hips(off)
        # spine ----------------------------------------------------------------
        for n in ('spine', 'spine1', 'spine2', 'neck', 'head'):
            pose_char(n, qchar(*g({'spine': 'sp', 'spine1': 'sp1', 'spine2': 'sp2'}.get(n, n))))
            fk(n)
        # arms -----------------------------------------------------------------
        for s in 'LR':
            mir = s == 'R'
            ra, rf = g('clav' + s, 2)
            pose_char('shoulder.' + s, qchar(rf * 0.5, rf * 0.6, -ra, mirror=mir))
            fk('shoulder.' + s)
            fwd, abd, tw = g('arm' + s, 3)
            f, a = math.radians(fwd), math.radians(abd)
            dl = Vector((math.sin(a), -math.sin(f) * math.cos(a), -math.cos(f) * math.cos(a)))
            if mir:
                dl.x = -dl.x
            rest_dir = (self.Rq['upperarm.' + s] @ Vector((0, 1, 0))).normalized()
            qs = rest_dir.rotation_difference(dl.normalized())
            q = qax(dl.normalized(), tw * (-1 if mir else 1)) @ qs
            pose_char('upperarm.' + s, q)
            fk('upperarm.' + s)
            B['forearm.' + s] = qax(Vector((1, 0, 0)), max(0.0, g('fore' + s, 1)))
            fk('forearm.' + s)
            ik = P.get('ik' + s)
            w = 0.0 if ik is None else (float(ik[6]) if len(ik) > 6 else 1.0)
            if w > 1e-3:
                ua, fa = 'upperarm.' + s, 'forearm.' + s
                bu, bf = B[ua].copy(), B[fa].copy()
                self._arm_ik(s, mir, [float(x) for x in ik[:6]], M, Q, B, fk, set_world)
                if w < 0.999:
                    B[ua] = bu.slerp(B[ua], w)
                    fk(ua)
                    B[fa] = bf.slerp(B[fa], w)
                    fk(fa)
            hp, hy, hr = g('hand' + s, 3)
            sg = -1 if mir else 1
            B['hand.' + s] = qax(Vector((1, 0, 0)), hp) @ qax(Vector((0, 0, 1)), hy * sg) @ qax(Vector((0, 1, 0)), hr * sg)
            fk('hand.' + s)
            self._fingers(s, g, B)
        # legs (IK) ------------------------------------------------------------
        for s in 'LR':
            mir = s == 'R'
            hip_w = (M['hips'] @ self.rel['thigh.' + s]).translation
            ank, qf = tgt[s]
            a, b = self.L[s]
            dvec = ank - hip_w
            dist = min(dvec.length, (a + b) * 0.9995)
            n = dvec.normalized()
            # knee points along the body's forward, opened by the hips yaw and kneeL
            ko = g('knee' + s, 1)
            # knee follows the foot's heading (not the hips) so twisted stances keep the knee over the toes
            fh = qf @ qchar(0, ko * 0.5, 0, mirror=mir) @ AX_FWD
            fh.z = 0.0
            hh = Q['hips'] @ (qchar(0, ko, 0, mirror=mir) @ AX_FWD)
            pole = fh.normalized() * 0.6 + hh * 0.4 if fh.length > 1e-6 else hh
            pole = pole - n * pole.dot(n)
            if pole.length < 1e-6:
                pole = AX_FWD.copy()
            pole.normalize()
            x = (a * a - b * b + dist * dist) / (2 * dist)
            hgt = math.sqrt(max(a * a - x * x, 0.0))
            knee = hip_w + n * x + pole * hgt
            th = 'thigh.' + s
            v1 = self.rel['shin.' + s].translation
            Fl = frame(v1, Vector((0, 0, 1)))
            Fw = frame(knee - hip_w, pole)
            set_world(th, (Fw @ Fl.transposed()).to_quaternion())
            fk(th)
            knee_a = (M[th] @ self.rel['shin.' + s]).translation
            v2 = self.rel['foot.' + s].translation
            Fl = frame(v2, Vector((0, 0, 1)))
            Fw = frame(ank - knee_a, pole)
            set_world('shin.' + s, (Fw @ Fl.transposed()).to_quaternion())
            fk('shin.' + s)
            set_world('foot.' + s, qf @ self.Rq['foot.' + s])
            fk('foot.' + s)
            B['toe.' + s] = qax(Vector((1, 0, 0)), g('toe' + s, 1))
        # twist distribution ----------------------------------------------------
        for s in 'LR':
            tw_h = swing_twist_y(B['hand.' + s])
            B['forearm_twist.' + s] = Quaternion(Vector((0, 1, 0)), 0.5 * clamp_twist(tw_h))
            tw_u = swing_twist_y(B['upperarm.' + s])
            B['upperarm_twist.' + s] = Quaternion(Vector((0, 1, 0)), -0.5 * clamp_twist(tw_u))
            tw_t = swing_twist_y(B['thigh.' + s])
            B['thigh_twist.' + s] = Quaternion(Vector((0, 1, 0)), -0.35 * clamp_twist(tw_t))
        return B, self.hloc.copy(), {'drop': drop}

    @staticmethod
    def _fingers(s, g, B):
        grip = g('grip' + s, 1)
        th = g('thumb' + s, 1, grip * 0.8)
        for i, k in ((1, 0.95), (2, 1.05), (3, 0.75)):
            B[f'fingers.0{i}.{s}'] = qax(Vector((1, 0, 0)), grip * 80.0 * k)
        for i, k in ((1, 0.35), (2, 0.8), (3, 0.7)):
            B[f'thumb.0{i}.{s}'] = qax(Vector((1, 0, 0)), th * 55.0 * k)

    def _arm_ik(self, s, mir, ik, M, Q, B, fk, set_world):
        """wrist target (x,y,z) in chest space (relative to the shoulder joint, rotated with spine2) and
        elbow direction (ex,ey,ez) in chest space."""
        x, y, z, ex, ey, ez = ik
        qc = Q['spine2']
        sh = (M['shoulder.' + s] @ self.rel['upperarm.' + s]).translation
        tgt = sh + qc @ c2b((x, y, z), mirror=mir)
        pole = qc @ c2b((ex, ey, ez), mirror=mir)
        ua, fa = 'upperarm.' + s, 'forearm.' + s
        a = self.rel[fa].translation.length
        b = self.rel['hand.' + s].translation.length
        dvec = tgt - sh
        dist = max(min(dvec.length, (a + b) * 0.999), abs(a - b) + 1e-3)
        n = dvec.normalized()
        pole = pole - n * pole.dot(n)
        if pole.length < 1e-6:
            pole = n.orthogonal()
        pole.normalize()
        xx = (a * a - b * b + dist * dist) / (2 * dist)
        h = math.sqrt(max(a * a - xx * xx, 0.0))
        elbow = sh + n * xx + pole * h
        Fl = frame(self.rel[fa].translation, Vector((0, 0, 1)))
        Fw = frame(elbow - sh, -pole)
        set_world(ua, (Fw @ Fl.transposed()).to_quaternion())
        fk(ua)
        el = (M[ua] @ self.rel[fa]).translation
        Fl = frame(self.rel['hand.' + s].translation, Vector((0, 0, 1)))
        Fw = frame(sh + n * dist - el, -pole)
        set_world(fa, (Fw @ Fl.transposed()).to_quaternion())
        fk(fa)

    # --------------------------------------------------------------------- forward kinematics for checks
    def posed(self, B, hloc):
        M = {}
        for n in self.names:
            p = self.par[n]
            base = (M[p] if p else Matrix.Identity(4)) @ self.rel[n]
            if n == 'hips':
                base = base @ Matrix.Translation(hloc)
            M[n] = base @ B[n].to_matrix().to_4x4()
        return M


# =============================================================================== keyed clips
def cr(p0, p1, p2, p3, t):
    t2, t3 = t * t, t * t * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)


def _vec(v):
    if isinstance(v, (int, float)):
        return [float(v)]
    return [float(x) for x in v]


SMOOTH_CHANNELS_LINEARISH = ('footL', 'footR', 'toeL', 'toeR')
LAG = {'sp': 0.012, 'sp1': 0.025, 'sp2': 0.038, 'neck': 0.055, 'head': 0.07, 'clavL': 0.03, 'clavR': 0.03,
       'armL': 0.03, 'armR': 0.03, 'foreL': 0.05, 'foreR': 0.05, 'handL': 0.07, 'handR': 0.07,
       'gripL': 0.05, 'gripR': 0.05, 'thumbL': 0.05, 'thumbR': 0.05}


class Keys:
    """Pose-to-pose clip: keys [(time_s, pose dict)], per-channel Catmull-Rom (feet: eased linear),
    per-channel lag for overlap. All keys inherit the channels of the first key."""

    def __init__(self, keys, duration, loop=False, lag=1.0, lag_over=None, hold=None):
        base = dict(keys[0][1])
        full = []
        last = dict(base)
        for t, p in keys:
            k = dict(last)
            k.update(p)
            full.append((float(t), k))
            last = k
        self.keys = full
        self.duration = float(duration)
        self.loop = loop
        self.lag = dict(LAG)
        if lag_over:
            self.lag.update(lag_over)
        self.lagk = lag
        self.chans = sorted(set().union(*[set(k.keys()) for _, k in full]))

    def sample_channel(self, c, t):
        ks = self.keys
        n = len(ks)
        D = self.duration
        if self.loop:
            t = t % D
            ext = [(ks[-2 % n][0] - D, ks[-2 % n][1]), (ks[-1][0] - D, ks[-1][1])] + ks + \
                  [(ks[0][0] + D, ks[0][1]), (ks[1 % n][0] + D, ks[1 % n][1])]
            if abs(ks[-1][0] - D) < 1e-6:   # last key duplicates the first
                ext = [(ks[-3 % n][0] - D, ks[-3 % n][1]), (ks[-2 % n][0] - D, ks[-2 % n][1])] + ks + \
                      [(ks[1 % n][0] + D, ks[1 % n][1]), (ks[2 % n][0] + D, ks[2 % n][1])]
        else:
            t = min(max(t, ks[0][0]), ks[-1][0])
            ext = [ks[0]] + ks + [ks[-1]]
        i = 1
        for i in range(1, len(ext) - 2):
            if ext[i][0] <= t <= ext[i + 1][0]:
                break
        f0, f1 = ext[i][0], ext[i + 1][0]
        u = 0.0 if f1 == f0 else (t - f0) / (f1 - f0)
        vals = [_vec(ext[j][1].get(c, 0.0)) for j in (i - 1, i, i + 1, i + 2)]
        m = max(len(v) for v in vals)
        vals = [v + [0.0] * (m - len(v)) for v in vals]
        if c in SMOOTH_CHANNELS_LINEARISH:
            e = u * u * (3 - 2 * u)
            return [lerp(vals[1][k], vals[2][k], e) for k in range(m)]
        # holds: identical neighbouring keys stay perfectly still (no Catmull-Rom drift)
        if vals[1] == vals[2]:
            return list(vals[1])
        return [cr(vals[0][k], vals[1][k], vals[2][k], vals[3][k], u) for k in range(m)]

    def __call__(self, t):
        out = {}
        for c in self.chans:
            tt = t - self.lag.get(c, 0.0) * self.lagk
            out[c] = self.sample_channel(c, tt)
        return out


def add(p, **kw):
    """pose + additive channel offsets."""
    o = dict(p)
    for k, v in kw.items():
        if k in o:
            a, b = _vec(o[k]), _vec(v)
            m = max(len(a), len(b))
            a, b = a + [0.0] * (m - len(a)), b + [0.0] * (m - len(b))
            o[k] = [x + y for x, y in zip(a, b)]
        else:
            o[k] = v
    return o


def P(base, **kw):
    o = dict(base)
    o.update(kw)
    return o


# =============================================================================== stances
def relaxed(cls, sc):
    nin = cls == 'ninja'
    return {
        'hip': (0, -0.006 * sc, 0), 'hipr': (2, 0, 0), 'sp': (0, 0, 0), 'sp1': (1, 0, 0), 'sp2': (1, 0, 0),
        'neck': (-1, 0, 0), 'head': (1, 0, 0), 'clavL': (0, 0), 'clavR': (0, 0),
        'armL': (4, 10, 0), 'armR': (6 if nin else 10, 12 if nin else 13, 0),
        'foreL': 14, 'foreR': 20 if nin else 30, 'handL': (6, 0, 0), 'handR': (-8 if nin else 4, 0, 0),
        'gripL': 0.3, 'gripR': 0.0 if nin else 0.25,
        'footL': (0.02 * sc, 0, 0.01 * sc, 0, 8), 'footR': (0.025 * sc, 0, -0.03 * sc, 0, 12), 'toeL': 0, 'toeR': 0, 'kneeL': 8, 'kneeR': 10,
    }


def guard(cls, sc):
    if cls == 'ninja':
        # low, coiled, weight on the balls of the feet; blade back-hand low, off hand forward
        return {
            'hip': (0.0, -0.095 * sc, -0.02 * sc), 'hipr': (8, -22, 0), 'sp': (5, 8, 0), 'sp1': (6, 7, 0), 'sp2': (4, 6, -2),
            'neck': (-6, 2, 0), 'head': (-7, 4, 2), 'clavL': (4, 6), 'clavR': (3, 4),
            'armL': (58, 18, 25), 'foreL': 92, 'handL': (12, -10, -20), 'gripL': 0.15, 'thumbL': 0.2,
            'armR': (34, 26, -10), 'foreR': 78, 'handR': (-30, 0, 10), 'gripR': 0.0,
            'footL': (0.10 * sc, 0, 0.18 * sc, 0, 24), 'footR': (0.12 * sc, 0, -0.20 * sc, 0, 42),
            'toeL': 0, 'toeR': 8, 'kneeL': 22, 'kneeR': 28,
        }
    # sorcerer: grounded wide stance, staff hand forward, focus hand cocked at the hip
    return {
        'hip': (0.0, -0.05 * sc, -0.01 * sc), 'hipr': (4, -14, 0), 'sp': (2, 5, 0), 'sp1': (2, 4, 0), 'sp2': (1, 4, 0),
        'neck': (-3, 2, 0), 'head': (-3, 3, 0), 'clavL': (3, 3), 'clavR': (2, 2),
        'armL': (40, 24, 20), 'foreL': 78, 'handL': (-28, 10, -40), 'gripL': 0.35, 'thumbL': 0.2,
        'armR': (30, 16, -6), 'foreR': 60, 'handR': (-12, 0, 0), 'gripR': 0.35,
        'footL': (0.06 * sc, 0, 0.13 * sc, 0, 16), 'footR': (0.07 * sc, 0, -0.15 * sc, 0, 30),
        'toeL': 0, 'toeR': 4, 'kneeL': 16, 'kneeR': 20,
    }


# =============================================================================== locomotion
GAIT = {
    #          stance  cycle travel   bob    lean  arm   fore  lift  kick  yaw  wide
    'walk':     dict(st=0.58, trav=0.86, bob=0.024, lean=4, arm=24, fore=18, lift=0.10, kick=0.20, yaw=7, wide=0.0),
    'run':      dict(st=0.33, trav=1.02, bob=0.050, lean=11, arm=42, fore=82, lift=0.17, kick=0.50, yaw=11, wide=0.0),
    'sprint':   dict(st=0.27, trav=1.06, bob=0.055, lean=19, arm=58, fore=95, lift=0.20, kick=0.62, yaw=13, wide=0.0),
    'backpedal': dict(st=0.44, trav=0.84, bob=0.030, lean=-5, arm=16, fore=55, lift=0.10, kick=0.18, yaw=6, wide=0.0),
}


def cycle_seconds(kind, sc):
    g = GAIT[kind]
    return g['trav'] * sc / (GAIT_SPEED[kind] * g['st'])


def gait_clip(kind, cls, sc):
    """Phase-driven gait. Stance foot moves backward (forward for backpedal) at exactly v."""
    g = GAIT[kind]
    v = GAIT_SPEED[kind]
    T = cycle_seconds(kind, sc)
    st = g['st']
    trav = g['trav'] * sc
    back = kind == 'backpedal'
    nin = cls == 'ninja'
    run = kind in ('run', 'sprint')
    gd = guard(cls, sc)

    def foot(q):
        """q: foot phase (0 = contact). returns (dz fwd, dy up, pitch, toe)."""
        if q < st:
            u = q / st
            z = trav * (0.5 - u)                        # contact ahead -> push-off behind
            if run:
                pitch = 6 * (1 - sstep(0.0, 0.25, u)) - 28 * sstep(0.55, 1.0, u)
            else:
                pitch = 14 * (1 - sstep(0.0, 0.22, u)) - 22 * sstep(0.62, 1.0, u)
            toe = -pitch * 0.9 if pitch < 0 else 0.0
            y = 0.0
        else:
            u = (q - st) / (1 - st)
            # swing: smooth return with a reach-then-settle at the front (ground speed matching)
            e = sstep(0.0, 1.0, u)
            z = trav * (-0.5 + e * 1.06 - 0.06 * sstep(0.8, 1.0, u))
            if run:
                # heel recovers high behind, knee drives forward
                y = g['lift'] * sc * math.sin(math.pi * min(1.0, u * 1.15)) + g['kick'] * sc * 0.5 * math.sin(math.pi * min(1, u * 1.6)) * (u < 0.62)
                pitch = -30 * (1 - sstep(0.0, 0.35, u)) + 10 * sstep(0.7, 1.0, u)
            else:
                y = g['lift'] * sc * (math.sin(math.pi * u) ** 1.3) + 0.03 * sc * gauss(u, 0.18, 0.1)
                pitch = -28 * (1 - sstep(0.0, 0.3, u)) + 14 * sstep(0.6, 1.0, u)
            toe = 12 * (1 - sstep(0.0, 0.25, u))
        if back:
            z, pitch = -z, (pitch if pitch < 0 else pitch * 0.4)
        return z, y, pitch, toe

    def fn(t):
        ph = (t / T) % 1.0
        p = {}
        for s, off in (('L', 0.0), ('R', 0.5)):
            q = (ph + off) % 1.0
            z, y, pitch, toe = foot(q)
            x = (0.012 if run else 0.0) * sc
            p['foot' + s] = (-x, y, z, pitch, 4 if not run else 2)
            p['toe' + s] = toe
            p['knee' + s] = 3
            # contralateral arm swing, arcs across the body a little when running
            sw = math.cos(TAU * q)                     # +1: same-side leg forward -> arm back
            arm = g['arm']
            if back:
                sw = -sw * 0.6
            p['arm' + s] = (6 - arm * sw + g['lean'] * 0.6, 9 + (5 if run else 0) + 4 * max(0.0, -sw), (12 if run else 0) * sw)
            p['fore' + s] = g['fore'] + (14 if run else 10) * max(0.0, -sw) + (6 if run else 4) * math.sin(TAU * q)
            p['hand' + s] = (6 + (10 if run else 0), 0, 0)
            p['grip' + s] = 0.55 if run else 0.3
        # hips: double-bump bob (lowest just after contact), side sway over the stance foot
        bob = g['bob'] * sc
        p['hip'] = (0.016 * sc * math.sin(TAU * (ph - 0.05)) * (0.4 if run else 1.0),
                    -0.03 * sc - bob * (0.5 + 0.5 * math.cos(2 * TAU * (ph - (0.12 if not run else 0.18)))) - (0.03 * sc if run else 0),
                    0.0)
        yaw = g['yaw']
        p['hipr'] = (g['lean'] * 0.55 + 1.5 * math.cos(2 * TAU * (ph - 0.1)), -yaw * math.cos(TAU * ph), 4 * math.sin(TAU * ph) * (0.6 if run else 1))
        p['sp'] = (g['lean'] * 0.15, yaw * 0.45 * math.cos(TAU * (ph - 0.02)), -2 * math.sin(TAU * ph))
        p['sp1'] = (g['lean'] * 0.15 + 1.0 * math.cos(2 * TAU * (ph - 0.15)), yaw * 0.45 * math.cos(TAU * (ph - 0.04)), -1.5 * math.sin(TAU * ph))
        p['sp2'] = (g['lean'] * 0.1 + 1.2 * math.cos(2 * TAU * (ph - 0.2)), yaw * 0.4 * math.cos(TAU * (ph - 0.06)), 0)
        p['neck'] = (-g['lean'] * 0.35, -yaw * 0.25 * math.cos(TAU * ph), 0)
        p['head'] = (-g['lean'] * 0.35 + 2 - 1.2 * math.cos(2 * TAU * (ph - 0.25)), -yaw * 0.2 * math.cos(TAU * (ph - 0.1)), -1.2 * math.sin(TAU * ph))
        p['clavL'] = (1.5 * max(0, math.cos(TAU * ph)), 2 * math.cos(TAU * ph))
        p['clavR'] = (1.5 * max(0, -math.cos(TAU * ph)), -2 * math.cos(TAU * ph))
        if nin and run:
            # blade carried low and back, edge trailing; off hand blades flat
            p['armR'] = (p['armR'][0] * 0.55 - 8, 16, -6)
            p['foreR'] = 55 + 10 * math.sin(TAU * ph)
            p['handR'] = (-35, 0, 0)
            p['handL'] = (8, 0, 0)
            p['gripL'] = 0.1
        if not nin:
            p['foreR'] = p['foreR'] + 14
            p['gripR'] = 0.45
            if kind in ('walk', 'backpedal'):
                p['armR'] = (p['armR'][0] * 0.5 + 6, p['armR'][1] + 2, 0)
            else:
                # staff carried upright in front of the body, small counter swing only
                sw = math.cos(TAU * ph)
                p['armR'] = (24 + 8 * sw, 14, 0)
                p['foreR'] = 68 + 6 * sw
                p['handR'] = (-14, 0, 0)
        if back:
            p['hipr'] = (g['lean'] * 0.4, -yaw * math.cos(TAU * ph), 3 * math.sin(TAU * ph))
            for k in ('clavL', 'clavR', 'armL', 'foreL', 'handL', 'gripL', 'armR', 'foreR', 'handR', 'gripR', 'thumbL'):
                if k in gd:
                    v = gd[k]
                    p[k] = add({k: v}, **{k: (math.cos(TAU * ph) * 3, 0, 0) if k.startswith('arm') else 0})[k] if k.startswith('arm') else v
            p['sp1'] = add({'x': p['sp1']}, x=(2, 4, 0))['x']
        return p
    return T, fn


def strafe_clip(kind, cls, sc):
    """Lateral run: the hips open ~55 deg toward the travel side so the legs run in their own sagittal
    plane on two separate tracks (no scissoring), while the spine and head counter-rotate to keep the
    chest and eyes on the target."""
    d = 1 if kind == 'strafe_l' else -1        # +1 travels to the character's left (+x)
    v = GAIT_SPEED[kind]
    st = 0.34
    trav = 0.86 * sc
    T = trav / (v * st)
    gd = guard(cls, sc)
    nin = cls == 'ninja'
    yaw = 55.0 * d
    ya = math.radians(yaw)
    hw = 0.095 * sc                              # half track width
    left = (math.cos(ya), -math.sin(ya))         # hips-left axis after the yaw, (x, z)
    heading = (math.sin(ya), math.cos(ya))

    def fn(t):
        ph = (t / T) % 1.0
        p = {}
        for s, off, sx in (('L', 0.0, 1.0), ('R', 0.5, -1.0)):
            q = (ph + off) % 1.0
            if q < st:
                u = q / st
                a = trav * (0.5 - u)
                y = 0.0
                pitch = 6 * (1 - sstep(0, 0.25, u)) - 26 * sstep(0.55, 1.0, u)
                toe = -pitch * 0.85 if pitch < 0 else 0
            else:
                u = (q - st) / (1 - st)
                a = trav * (-0.5 + sstep(0, 1, u) * 1.05 - 0.05 * sstep(0.8, 1, u))
                y = 0.13 * sc * math.sin(math.pi * u) + 0.10 * sc * math.sin(math.pi * min(1, u * 1.6)) * (u < 0.62)
                pitch = -28 * (1 - sstep(0, 0.35, u)) + 8 * sstep(0.7, 1, u)
                toe = 10 * (1 - sstep(0, 0.25, u))
            # world target: own track (offset along the opened hips' left axis) + travel along +-x
            wx = sx * hw * left[0] + d * a * 1.0 + 0.0 * heading[0]
            wz = sx * hw * left[1]
            rest_x = 0.1 * sc * sx
            dx = (wx - rest_x) * sx                    # param space mirrors x for the right foot
            p['foot' + s] = (dx, y, wz, pitch, yaw * 0.85 * sx)
            p['toe' + s] = toe
            p['knee' + s] = 0
        bob = 0.045 * sc
        p['hip'] = (0, -0.06 * sc - bob * (0.5 + 0.5 * math.cos(2 * TAU * (ph - 0.15))), 0)
        p['hipr'] = (9, yaw + 5 * math.cos(TAU * ph), 3 * math.sin(TAU * ph))
        # counter-rotate the chest back toward the target (~40 deg) and the head the rest
        p['sp'] = (2, -yaw * 0.22, 0)
        p['sp1'] = (3 + math.cos(2 * TAU * (ph - 0.15)), -yaw * 0.22, 0)
        p['sp2'] = (2, -yaw * 0.2, 0)
        p['neck'] = (-5, -yaw * 0.12, 0)
        p['head'] = (-6, -yaw * 0.12, 0)
        for k in ('clavL', 'clavR', 'armL', 'foreL', 'handL', 'gripL', 'thumbL', 'armR', 'foreR', 'handR', 'gripR'):
            if k in gd:
                p[k] = gd[k]
        sw = math.cos(TAU * ph)
        p['armL'] = add({'a': gd['armL']}, a=(8 * sw, 4, 0))['a']
        p['armR'] = add({'a': gd['armR']}, a=(-8 * sw, 4, 0))['a']
        p['foreL'] = gd['foreL'] + 6 * sw
        if nin:
            p['foreR'] = gd['foreR'] - 10
        return p
    return T, fn
