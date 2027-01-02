// The plan of a walking animal: trunk, neck, head, tail and any number of legs, each with its own proportions, and the
// ways it stands, walks, runs, feeds, listens and lies up. bodies.mjs says what makes each kind itself.
import { FINISH as F, add, ball, clamp, field, leaf, mix, mul, readied, smooth, sub, tone, tube, turn, unit } from './forge.mjs';

/** Where a ray from `from` (outside) toward `to` meets the flesh. */
export function onSkin(flesh, from, to) { const f = field(readied(flesh)), d = unit(sub(to, from)); let p = [...from]; for (let i = 0; i < 60; i++) { const e = f(p); if (e < .0005) break; p = add(p, mul(d, Math.max(e * .8, .0008))); } return f(p) < .02 ? p : [...to]; }

/** Joints of a leg as [x, y, z] parts of leg height, from hip to toe, by kind of foot and end of the body. */
const PLAN = {
  hoof: { fore: [[0, .76, 0], [.02, .52, -.07], [0, .27, .015], [0, 0, .03]], hind: [[0, .8, 0], [.03, .53, .12], [0, .3, -.1], [0, 0, -.03]] },
  paw: { fore: [[0, .74, 0], [.02, .46, -.1], [0, .12, .005], [0, 0, .07]], hind: [[0, .8, 0], [.04, .46, .15], [0, .2, -.13], [0, 0, 0]] },
  sole: { fore: [[0, .74, 0], [.05, .42, -.1], [.03, .08, 0], [.03, 0, .12]], hind: [[0, .8, 0], [.07, .42, .17], [.03, .09, -.07], [.03, 0, .1]] },
  sprawl: { fore: [[0, .8, 0], [.62, 1.02, .05], [1.02, .34, .1], [1.1, 0, .12]], hind: [[0, .8, 0], [.62, 1.02, -.05], [1.02, .34, -.1], [1.1, 0, -.12]] },
};
const GAITS = {
  walk4: { fore: [.25, .75], hind: [0, .5] }, trot4: { fore: [0, .5], hind: [.5, 0] }, gallop4: { fore: [.5, .62], hind: [0, .1] }, bound4: { fore: [.5, .52], hind: [0, .04] },
};

export function animal(o) {
  const H = o.H, R = o.R ?? H, L = o.L, size = o.size ?? Math.max(H, L), col = Object.fromEntries(Object.entries(o.coat).map(([k, v]) => [k, tone(v)]));
  const [cx, cy] = o.chest, [bx, by] = o.belly, [rx, ry] = o.rump, zc = L / 2, zh = -L / 2, k = (o.melt ?? .07) * size, top = H - cy, low = R - ry;
  const bones = { root: [null, 0, 0, 0], hips: ['root', 0, low + ry * .25, zh], spine1: ['hips', 0, mix([low], [top], .45)[0] + by * .2, zh * .15], chest: ['spine1', 0, top + cy * .25, zc * .62] };
  const flesh = [], parts = [], legs = {}, put = (bone, a, ra, b, rb, more = {}) => { const f = { bone, a, ra, b: b ?? a, rb: rb ?? ra, k, col: col.coat, fin: F.hide, ...more }; flesh.push(f); return f; };
  const part = (bone, color, fin, shape, more = {}) => parts.push({ bone, col: typeof color === 'string' ? col[color] ?? tone(color) : color, fin, shape, ...more });
  // ---- trunk: rump, loin, belly, ribs, and the shoulder above them
  const arch = o.arch ?? 0;
  put('hips', [0, low, zh], ry, [0, low + ry * .1, zh * .55], ry * .96, { s: [rx / ry, 1, 1] });
  put('spine1', [0, mix([low], [top], .35)[0] + arch * .7 - by * .06, zh * .5], by * .98, [0, mix([low], [top], .7)[0] + arch - by * .1, zc * .35], by, { s: [bx / by, 1, 1] });
  put('chest', [0, top + arch * .4, zc * .3], cy * .98, [0, top, zc], cy * .9, { s: [cx / cy, 1, 1] });
  if (o.hump) put('chest', [0, H + o.hump * .2, zc * .55], o.hump, [0, H - cy * .2, zc * .9], o.hump * .9, { s: [.62, 1, 1.15], k: k * 2.2, fin: o.humpFin ?? F.hide, col: col.mane ?? col.coat });
  // ---- neck and head
  const N = o.neck, a0 = N.ang, base = [0, top + cy * (N.rise ?? .35), zc + cy * (N.out ?? .45)], dirAt = (a) => [0, Math.sin(a), Math.cos(a)], n1 = add(base, mul(dirAt(a0 + (N.bow ?? .25)), N.len * .5)), h0 = add(n1, mul(dirAt(a0 - (N.bow ?? .25)), N.len * .5));
  bones.neck1 = ['chest', ...base]; bones.neck2 = ['neck1', ...n1]; bones.head = ['neck2', ...h0];
  put('chest', add(base, [0, -cy * .25, -cy * .5]), N.r0 * 1.12, base, N.r0, { s: [.82, 1, 1] });
  put('neck1', base, N.r0, n1, mix([N.r0], [N.r1], .5)[0], { s: [.78, 1, 1], k: k * .8 }); put('neck2', n1, mix([N.r0], [N.r1], .5)[0], h0, N.r1, { s: [.8, 1, 1], k: k * .6 });
  const D = o.head, hd = [0, -Math.sin(D.drop), Math.cos(D.drop)], up = [0, Math.cos(D.drop), Math.sin(D.drop)], onHead = (along, rise = 0, side = 0) => add(add(add(h0, mul(hd, D.len * along)), mul(up, D.r * rise)), [D.r * side, 0, 0]), hk = D.r * .5;
  put('head', onHead(.12, .12), D.r, onHead(.3, .1), D.r * .9, { s: [D.wide ?? .82, 1, 1], k: hk, col: col.face ?? col.coat });
  put('head', onHead(.3, -.05), D.r * .74, onHead(.94, -.22 + (D.lift ?? 0)), D.muz, { s: [D.flat ?? .9, 1, 1], k: hk, col: col.face ?? col.coat });
  put('head', onHead(.28, -.3, .42), D.r * .42, onHead(.5, -.3, .3), D.muz * .6, { k: hk, col: col.face ?? col.coat }); put('head', onHead(.28, -.3, -.42), D.r * .42, onHead(.5, -.3, -.3), D.muz * .6, { k: hk, col: col.face ?? col.coat });
  bones.jaw = ['head', ...onHead(.22, -.45)]; put('jaw', onHead(.25, -.55), D.r * .36, onHead(.84, -.55 + (D.lift ?? 0) * .6), D.muz * .58, { k: hk * .35, col: col.chin ?? col.belly });
  if (D.brow) for (const s of [1, -1]) put('head', onHead(.32, .5, s * .5), D.r * .22, onHead(.5, .32, s * .42), D.r * .14, { k: hk * .5, col: col.face ?? col.coat });
  // ---- tail
  const T = o.tail; if (T) { let p = [0, low + ry * (T.rise ?? .45), zh - ry * .7], a = T.ang, parent = 'hips'; for (let i = 0; i < T.n; i++) { const q = add(p, mul([0, Math.sin(a), -Math.cos(a)], T.len / T.n)), r = (t) => T.r0 + (T.r1 - T.r0) * t + Math.sin(t * Math.PI) * (T.brush ?? 0), name = `tail${i + 1}`; bones[name] = [parent, ...p]; put(name, p, r(i / T.n), q, r((i + 1) / T.n), { k: i ? k * .3 : k * .6, col: T.tip && i >= T.n - T.tip ? col.tip ?? col.mane : T.col ? col[T.col] : col.coat, fin: T.brush ? F.mane : F.hide }); p = q; parent = name; a += T.curl ?? 0; } }
  // ---- legs
  const ranks = o.legs ?? [{ at: 'fore', z: zc * .82 }, { at: 'hind', z: zh * .86 }], order = [];
  ranks.forEach((g, n) => {
    const fore = g.at === 'fore', plan = PLAN[g.plan ?? o.foot.plan][fore ? 'fore' : 'hind'], tall = g.tall ?? (g.at === 'hind' ? R : H), w = g.w ?? (fore ? cx * .62 : rx * .6), r = g.r ?? o.limb, bone = g.on ?? (fore ? 'chest' : g.at === 'mid' ? 'spine1' : 'hips');
    for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
      const id = `leg${n}${side}`, J = plan.map(([x, y, z]) => [s * (w + x * tall * (g.spread ?? 1)), y * tall, g.z + z * tall]), names = ['a', 'b', 'c'].map((c) => id + c); J[3][1] = o.foot.r * .5;
      bones[names[0]] = [bone, ...J[0]]; bones[names[1]] = [names[0], ...J[1]]; bones[names[2]] = [names[1], ...J[2]]; legs[id] = { bones: names, foot: J[3], rank: n, side, tall }; order.push(id);
      const c = { col: col.leg ?? col.coat }, big = g.haunch ?? o.haunch ?? 1;
      if (o.foot.plan !== 'sprawl') put(names[0], add(J[0], [-s * w * .25, -tall * .02, 0]), r[0] * 1.25 * big, mix(J[0], J[1], .6), r[0] * .85 * big, { s: [.62, 1, fore ? 1 : 1.18], k: k * .7 });
      put(names[0], J[0], r[0] * .8, J[1], r[1], { k: k * .5 }); put(names[1], J[1], r[1], mix(J[1], J[2], .45), r[1] * .82, { k: k * .25, ...c }); put(names[1], mix(J[1], J[2], .45), r[1] * .8, J[2], r[2], { k: k * .2, ...c });
      put(names[2], J[2], r[2] * 1.02, mix(J[2], J[3], .78), r[3], { k: k * .15, ...c });
      foot({ ...o.foot, ...g.foot }, names[2], J[2], J[3], s, c);
    }
  });
  function foot(f, bone, ankle, toe, s, c) {
    const r = f.r, out = o.foot.plan === 'sprawl' ? unit([s, 0, .15]) : [0, 0, 1], side = [out[2], 0, -out[0]];
    if (f.kind === 'hoof') { const split = f.split ?? .5; for (const q of [1, -1]) part(bone, f.col ?? 'hoof', F.horn, (d) => turn(add(toe, [q * r * split, -r * .5, r * .1]), [0, 1, 0], [[0, 0], [r * .62, 0], [r * .5, r * .9], [r * .34, r * 1.1], [0, r * 1.15]], { seg: d > .6 ? 8 : 5 })); put(bone, add(toe, [0, r * .75, -r * .1]), r * .62, mix(toe, ankle, .25), r * .5, { k: r * .3, ...c }); } else {
      const n = f.toes ?? 4, splay = f.splay ?? .9; put(bone, add(toe, [0, r * .1, -r * .2]), r * .78, null, null, { s: [1, .7, 1.15], k: r * .7, ...c });
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) / Math.max(1, n - 1) * 2 * splay, d = unit(add(mul(out, Math.cos(a)), mul(side, Math.sin(a) * s))), tip = add(toe, mul(d, r * (f.reach ?? 1.05))); tip[1] = r * .3; put(bone, add(toe, mul(d, r * .4)), r * .36, tip, r * (f.toe ?? .3), { k: r * .22, ...c }); if (f.claw) part(bone, f.col ?? 'hoof', F.horn, () => tube([add(tip, mul(d, r * .1)), add(add(tip, mul(d, r * (.35 + f.claw * .5))), [0, r * .12, 0]), add(add(tip, mul(d, r * (.45 + f.claw))), [0, -r * .24, 0])], [r * .2, r * .15, .002], { seg: 5 }), { fine: f.claw < .6 }); if (f.web && i) { const a2 = (i - 1 - (n - 1) / 2) / (n - 1) * 2 * splay, e = unit(add(mul(out, Math.cos(a2)), mul(side, Math.sin(a2) * s))); put(bone, add(toe, mul(unit(add(d, e)), r * .75)), r * .24, null, null, { s: [1, .4, 1], k: r * .2, col: col.web ?? c.col }); } }
    }
  }
  // ---- eyes, ears, nose: set on the finished flesh
  const skinAt = (p, far = 1) => onSkin(flesh, add(h0, mul(sub(p, h0), 1 + far)), p), E = { r: .15, along: .42, rise: .3, side: 1, ...o.eye };
  if (!o.blind) for (const s of [1, -1]) {
    const hit = onSkin(flesh, onHead(E.along, E.rise * 1.1, s * 2.2), onHead(E.along, E.rise, 0)), r = D.r * E.r, n = unit([s * .9, .2, .3]), at = add(hit, mul(n, -r * .25));
    part('head', E.lid ?? 'lid', F.hide, () => ball(add(at, mul(n, -r * .2)), r * 1.34, { s: [.8, 1, 1.25], seg: 8, rows: 6 }), { fine: false });
    part('head', E.col ?? 'eye', F.eye, () => ball(add(at, mul(n, r * .28)), r * 1.05, { seg: 8, rows: 6 }));
  }
  if (!o.noseless) { const tip = onHead(.94, -.22 + (D.lift ?? 0)); put('head', add(tip, add(mul(hd, D.muz * .62), mul(up, D.muz * .3))), D.muz * .46, null, null, { s: [1.2, .8, .8], k: D.muz * .3, col: col.nose ?? tone('#1a1512') }); }
  if (o.ear) for (const [s, side] of [[1, 'L'], [-1, 'R']]) { const A = o.ear, root = onSkin(flesh, onHead(A.along ?? .08, 3, s * 1.9), onHead(A.along ?? .08, .1, 0)), name = `ear${side}`, dir = unit(add(add(mul(up, A.up ?? .9), [s * (A.out ?? .7), 0, 0]), mul(hd, A.fwd ?? -.2))); bones[name] = ['head', ...root]; part(name, A.col ?? 'coat', A.fin ?? F.hide, (d) => leaf(add(root, mul(dir, -A.len * .06)), dir, add([0, 0, .8], [s * .6, .1, 0]), A.len, A.wide, { cup: A.cup ?? .55, bend: A.bend ?? .15, seg: d > .6 ? 5 : 3, across: 2, tip: .12, belly: .4, thick: .2 })); }
  const spec = { id: o.id, size, bones, flesh, parts, legs, moving: ['hips'], extras: { seat: o.seat ?? null } };
  const back = (z) => { const p = onSkin(flesh, [0, H * 3, z], [0, top * .9, z]); return p; }, flank = (x, z, y = H * 3) => onSkin(flesh, [x, y, z], [x * .5, top * .8, z]);
  const marks = o.marks;
  spec.paint = (p, n, c, f) => {
    let q = c; const coat = f.fin === F.hide || f.fin === F.mane; if (!coat || !col.belly) return null;
    if (!/^(head|jaw|ear)/.test(f.bone)) { const under = smooth(-.15, .75, -n[1]) * smooth(H * .22, H * .45, p[1]); q = mix(q, col.belly, under * .8); if (col.back) q = mix(q, col.back, smooth(.35, .95, n[1]) * smooth(H * .5, H * .8, p[1]) * .75); }
    if (col.sock) q = mix(q, col.sock, (1 - smooth(H * .12, H * .34, p[1])) * .85);
    return marks?.(p, n, q, f) ?? { c: q };
  };
  const api = { spec, col, part, put, flesh, parts, bones, legs, order, onHead, hd, up, h0, back, flank, H, R, L, zc, zh, top, low, k, skinAt };
  api.ringAt = (from, to) => onSkin(flesh, from, to); o.extra?.(api);
  spec.clips = moves(o, api); return spec;
}

// ---------------------------------------------------------------------------------------------- how it moves
const TAU = Math.PI * 2, ease = (t) => t * t * (3 - 2 * t);
/** One foot at a moment of its stride: on the ground going back, or in the air coming forward. */
function tread(p, id, t, duty, reach, lift, curl = .6) { t = (t % 1 + 1) % 1; if (t < duty) { const s = t / duty; p.foot(id, 0, 0, reach * (.5 - s), s > .8 ? (s - .8) * 1.4 : 0); } else { const s = (t - duty) / (1 - duty); p.foot(id, 0, Math.sin(Math.PI * s) * lift, reach * (-.5 + ease(s)), .28 * (1 - s) + Math.sin(Math.PI * Math.min(1, s * 1.25)) * curl * (s < .8 ? 1 : 0)); } }
export function moves(o, api) {
  const { legs, order, H, L } = api, ranks = Math.max(...order.map((i) => legs[i].rank)) + 1, M = { stride: 1, lift: 1, bounce: 1, run: 'gallop4', ...o.move }, tall = Math.min(...order.map((i) => legs[i].tall)), sprawl = o.foot.plan === 'sprawl';
  const four = ranks === 2, phase = (id, gait) => { const l = legs[id], s = l.side === 'L' ? 0 : 1; if (four) return GAITS[gait][l.rank ? 'hind' : 'fore'][s]; return ((l.rank % 2) * .5 + s * .5 + (gait === 'walk4' ? (ranks - l.rank) * .1 : 0)) % 1; };
  const reachW = tall * .5 * M.stride * (sprawl ? .9 : 1), dutyW = four ? .64 : .6, secW = M.walk ?? .95 * Math.sqrt(tall) + .15, reachR = tall * (sprawl ? .6 : .74) * M.stride, dutyR = four ? M.duty ?? .34 : .5, secR = M.sec ?? .42 * Math.sqrt(tall) + .12;
  const tail = (p, t, w, k = 1) => { for (let i = 1; i <= (o.tail?.n ?? 0); i++) p.rot(`tail${i}`, .05 * Math.sin(TAU * (t * 2 - i * .12)) * k, w * Math.sin(TAU * (t - i * .13)) * k); };
  const mouth = onSkinless(o, api), down = o.feed ?? reachDown(api, mouth, .05 * H + .02);
  const plant = (p) => { for (const id of order) p.foot(id, 0, 0, 0); };
  const spine = { gallop4: 1, bound4: 1.7, trot4: .25 }[M.run] ?? .25;
  const clips = {
    idle: { seconds: 4, keys: 16, pose(p, t) { plant(p); const b = Math.sin(TAU * t); p.move('hips', .012 * H * Math.sin(TAU * t), .006 * H * b - .006 * H); p.rot('chest', .012 * b); p.rot('neck1', -.02 * b, .06 * Math.sin(TAU * t + 1)); p.rot('neck2', -.02 * b, .1 * Math.sin(TAU * t + .6)); p.rot('head', .05 * Math.sin(TAU * t * 2), .14 * Math.sin(TAU * t + .4)); tail(p, t, .12); const f = Math.max(0, Math.sin(TAU * t * 2 - .6)) ** 6; p.rot('earL', 0, .5 * f); p.rot('earR', 0, -.35 * Math.max(0, Math.sin(TAU * t * 2 + 2)) ** 6); } },
    walk: { seconds: secW, keys: 16, speed: reachW / (dutyW * secW), pose(p, t) { for (const id of order) tread(p, id, t + phase(id, 'walk4'), dutyW, reachW, tall * .11 * M.lift); p.move('hips', .012 * H * Math.sin(TAU * t), -.02 * H + .012 * H * Math.cos(TAU * 2 * t) * M.bounce); p.rot('hips', 0, .035 * Math.sin(TAU * t), .025 * Math.sin(TAU * t)); p.rot('spine1', 0, -.05 * Math.sin(TAU * t)); p.rot('chest', 0, .03 * Math.sin(TAU * t), -.025 * Math.sin(TAU * t)); p.rot('neck1', .05 * Math.cos(TAU * 2 * t) + .04); p.rot('head', -.06 * Math.cos(TAU * 2 * t) - .03); tail(p, t, .14); } },
    run: { seconds: secR, keys: 16, speed: reachR / (dutyR * secR), pose(p, t) { for (const id of order) tread(p, id, t + phase(id, M.run), dutyR, reachR, tall * .24 * M.lift, .9); const c = Math.cos(TAU * (t + .12)), s = Math.sin(TAU * (t + .12)); if (four && spine > .5) { p.move('hips', 0, -.03 * H + .045 * H * Math.sin(TAU * (t + .6)) * M.bounce); p.rot('hips', .07 * c * spine); p.rot('spine1', .09 * s * spine); p.rot('chest', -.11 * s * spine - .03 * c); p.rot('neck1', .16 + .1 * c); p.rot('neck2', .05); p.rot('head', -.17 - .06 * c); } else { p.move('hips', 0, -.04 * H + .025 * H * Math.cos(TAU * 2 * t) * M.bounce); p.rot('chest', 0, .03 * Math.sin(TAU * t)); p.rot('neck1', .12 + .03 * Math.cos(TAU * 2 * t)); p.rot('head', -.12); } for (let i = 1; i <= (o.tail?.n ?? 0); i++) p.rot(`tail${i}`, (i === 1 ? M.tailUp ?? .3 : .04) + .07 * Math.sin(TAU * (t - i * .16)), .05 * Math.sin(TAU * (t - i * .1))); p.rot('earL', -.5, .2); p.rot('earR', -.5, -.2); } },
    feed: { seconds: 4.8, keys: 20, pose(p, t) { plant(p); const chew = Math.sin(TAU * t * 7), look = .5 + .5 * Math.sin(TAU * t); p.move('hips', 0, -.01 * H); p.rot('chest', down.chest); p.rot('neck1', down.neck + .02 * Math.sin(TAU * t * 2), .16 * Math.sin(TAU * t)); p.rot('neck2', down.neck2); p.rot('head', down.head + .035 * chew, .1 * Math.sin(TAU * t + .5)); p.rot('jaw', .1 + .1 * chew); tail(p, t, .2); p.rot('earL', 0, .3 * look); p.rot('earR', 0, -.3 * (1 - look)); } },
    shelter: { seconds: 5, keys: 12, pose(p, t) { const b = Math.sin(TAU * t), drop = M.lie ?? .42; for (const id of order) { const fore = legs[id].rank === 0; p.foot(id, 0, 0, sprawl ? 0 : fore ? tall * .16 : tall * .1); } p.move('hips', 0, -(drop - .006 * b) * H, 0); p.rot('chest', .01 * b + .03); p.rot('neck1', down.neck * .45, .25); p.rot('neck2', down.neck2 * .5, .25); p.rot('head', .25 + .02 * b, .2); for (let i = 1; i <= (o.tail?.n ?? 0); i++) p.rot(`tail${i}`, i === 1 ? -.25 : .04, .22); p.rot('earL', -.35); p.rot('earR', -.35); } },
    alert: { seconds: 2.4, keys: 10, pose(p, t) { plant(p); const b = Math.sin(TAU * t); p.rot('chest', -.05); p.rot('neck1', -.22 * (M.proud ?? 1)); p.rot('neck2', -.06); p.rot('head', .2 * (M.proud ?? 1), .22 * Math.sin(TAU * t)); tail(p, t, .04); p.rot('earL', .2, -.25 + .05 * b); p.rot('earR', .2, .25 - .05 * b); } },
  };
  void L; return { ...clips, ...o.clips?.(api, clips, { tread, tail, plant }) };
}
const onSkinless = (o, api) => api.onHead(1, -.5);
/** How far chest, neck and head must turn for the mouth to touch the ground. */
function reachDown({ bones }, mouth, y) {
  const P = (b) => bones[b].slice(2), turnBy = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)], d = (a, b) => [b[0] - a[0], b[1] - a[1]], tip = mouth.slice(1), ch = P('chest'), n1 = P('neck1'), n2 = P('neck2'), h = P('head');
  let best = null; for (let c = 0; c <= .5; c += .05) for (let k = 0; k < 2; k += .04) { const a = [c, k * .8, k * .55, -k * .35], run = []; let p = [...ch], s = 0; for (const [i, v] of [d(ch, n1), d(n1, n2), d(n2, h), d(h, tip)].entries()) { s += a[i]; const q = turnBy(v, s); p = [p[0] + q[0], p[1] + q[1]]; run.push(p); } const e = Math.abs(p[0] - y) + c * .25; if (!best || e < best.e) best = { e, chest: c, neck: a[1], neck2: a[2], head: a[3] }; }
  return best;
}
