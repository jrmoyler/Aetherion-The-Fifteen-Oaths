// Builds the people of the cities: townsfolk and quest givers. None of them shares a body, face or costume with a hero.
//
//   node tools/characters/folk/build.mjs [--cache=dir] [id ...]
//
// cast.json lists public-domain (CC0) figures and the joints measured on each. The figures are single still meshes, so this
//   1. fetches the source (checked by sha256) and cuts off any display base,
//   2. fits a skeleton to the pose the figure already stands in and binds the surface to it; tools stay in their hands,
//   3. carries the walk, the idle and the bow over from a hero skeleton as changes to that pose, keeps the feet on the ground,
//      and makes the hand gestures for each body (gestures.mjs), no further than its sleeves allow,
//   4. writes characters/folk/<id>.glb (quest givers, 1024 px) and <id>-far.glb (a third of the triangles, 512 px).
//      Heads have their own strip under the picture at close to the source's size (faces.mjs).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Quaternion, Vector3 } from '../../../game/node_modules/three/build/three.module.js';
import { COMPOSE, liftHead, placeUV } from './faces.mjs';
import { armTo, bendOf, gestures, limits } from './gestures.mjs';
import { MeshoptSimplifier } from '../../../game/node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..'), characters = join(root, 'game/public/assets/characters'), out = join(characters, 'folk');
const args = process.argv.slice(2), cache = args.find((a) => a.startsWith('--cache='))?.slice(8) ?? join(tmpdir(), 'aetherion-folk'), CAST = JSON.parse(readFileSync(join(here, 'cast.json')));
const CLIPS = { idle: 1, walk: 1, run: 1, emote_bow: .62, hit: 1 }, FPS = 20, FAR = 6400;
const BONES = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'upperarm.L', 'forearm.L', 'hand.L', 'upperarm.R', 'forearm.R', 'hand.R', 'thigh.L', 'shin.L', 'foot.L', 'toe.L', 'thigh.R', 'shin.R', 'foot.R', 'toe.R'];
const PARENT = { spine: 'hips', spine1: 'spine', spine2: 'spine1', neck: 'spine2', head: 'neck', 'upperarm.L': 'spine2', 'forearm.L': 'upperarm.L', 'hand.L': 'forearm.L', 'upperarm.R': 'spine2', 'forearm.R': 'upperarm.R', 'hand.R': 'forearm.R', 'thigh.L': 'hips', 'shin.L': 'thigh.L', 'foot.L': 'shin.L', 'toe.L': 'foot.L', 'thigh.R': 'hips', 'shin.R': 'thigh.R', 'foot.R': 'shin.R', 'toe.R': 'foot.R' };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, ARRAY = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function open(b) {
  const n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const view = (i) => { const v = json.bufferViews[i]; return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); };
  const read = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], w = WIDE[a.type], s = SIZE[a.componentType], stride = v.byteStride ?? w * s, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), data = new ARRAY[a.componentType](a.count * w), raw = Buffer.from(data.buffer); for (let k = 0; k < a.count; k++) bin.copy(raw, k * w * s, from + k * stride, from + k * stride + w * s); return data; };
  return { json, view, read };
}

// ------------------------------------------------------------------ motion: world rotations of a hero skeleton per frame
function motionOf(id) {
  const { json, read } = open(readFileSync(join(characters, `${id}.glb`))), N = json.nodes, parent = []; N.forEach((n, i) => n.children?.forEach((c) => { parent[c] = i; }));
  const at = Object.fromEntries(N.map((n, i) => [n.name, i])), rest = N.map((n) => new Quaternion(...(n.rotation ?? [0, 0, 0, 1])));
  const world = (local) => { const memo = []; const go = (i) => memo[i] ??= parent[i] == null ? local(i).clone() : go(parent[i]).clone().multiply(local(i)); return Object.fromEntries(BONES.map((b) => [b, go(at[b])])); };
  const clips = {};
  for (const name of Object.keys(CLIPS)) {
    const a = json.animations.find((x) => x.name === name), tracks = new Map(); let end = 0;
    for (const c of a.channels) if (c.target.path === 'rotation') { const s = a.samplers[c.sampler], T = read(s.input); tracks.set(c.target.node, [T, read(s.output)]); end = Math.max(end, T[T.length - 1]); }
    const frames = []; const count = Math.max(2, Math.round(end * FPS) + 1);
    for (let f = 0; f < count; f++) { const t = end * f / (count - 1); frames.push(world((i) => { const tr = tracks.get(i); if (!tr) return rest[i]; const [T, V] = tr; let k = 0; while (k < T.length - 2 && T[k + 1] < t) k++; if (T.length === 1) return new Quaternion().fromArray(V, 0); return new Quaternion().fromArray(V, k * 4).slerp(new Quaternion().fromArray(V, k * 4 + 4), clamp((t - T[k]) / (T[k + 1] - T[k] || 1))); })); }
    clips[name] = { end, frames };
  }
  return { clips, rest: world((i) => rest[i]), idle: clips.idle.frames[0] };
}

// ------------------------------------------------------------------ the figure
function rig(spec) {
  const { shoulder: s, elbow, wrist } = spec, c = spec.cx, z = s[2] * .6, J = { hips: [c, spec.hip, z] }, lift = (t) => [c, spec.hip + (spec.neck - spec.hip) * t, z + (s[2] - z) * t];
  J.spine = lift(.16); J.spine1 = lift(.4); J.spine2 = lift(.66); J.neck = [c, spec.neck, s[2] * .8]; J.head = [c, spec.head, s[2] * .5 + .01];
  for (const [side, k, sx] of [['R', 0, -1], ['L', 1, 1]]) {
    J[`upperarm.${side}`] = [c + sx * s[0], s[1], s[2]]; J[`forearm.${side}`] = elbow[k]; J[`hand.${side}`] = wrist[k];
    J[`thigh.${side}`] = [c + sx * spec.hx, spec.hip - .02, z]; J[`shin.${side}`] = [c + sx * (spec.hx + .008), spec.knee, z + .008]; J[`foot.${side}`] = [c + sx * (spec.hx + .015), spec.ankle, z - .008]; J[`toe.${side}`] = [c + sx * (spec.hx + .025), spec.base + .02, z + .065];
  }
  return J;
}

function bind(P, near, spec, J) {
  const n = P.length / 3, B = BONES.length, W = new Float32Array(n * B), id = Object.fromEntries(BONES.map((b, i) => [b, i])), fixed = new Uint8Array(n);
  const tip = (side) => { const a = J[`forearm.${side}`], b = J[`hand.${side}`], d = new Vector3(...b).sub(new Vector3(...a)).setLength(.09); return [b[0] + d.x, b[1] + d.y, b[2] + d.z]; };
  const limbs = [['hips', J.hips, J.spine, .1], ['spine', J.spine, J.spine1, .095], ['spine1', J.spine1, J.spine2, .1], ['spine2', J.spine2, J.neck, .1], ['neck', J.neck, J.head, .04], ['head', J.head, [J.head[0], 1, J.head[2]], .07]];
  for (const S of ['L', 'R']) limbs.push([`upperarm.${S}`, J[`upperarm.${S}`], J[`forearm.${S}`], .042], [`forearm.${S}`, J[`forearm.${S}`], J[`hand.${S}`], .034], [`hand.${S}`, J[`hand.${S}`], tip(S), .03], [`thigh.${S}`, J[`thigh.${S}`], J[`shin.${S}`], .055], [`shin.${S}`, J[`shin.${S}`], J[`foot.${S}`], .042], [`foot.${S}`, J[`foot.${S}`], J[`toe.${S}`], .035]);
  const p = new Vector3(), a = new Vector3(), d = new Vector3();
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], row = i * B, held = spec.grab.find((g) => x >= g[1] && x <= g[2] && y >= g[3] && y <= g[4] && z >= g[5] && z <= g[6]);
    if (held) { W[row + id[held[0]]] = 1; fixed[i] = 1; continue; }
    p.set(x, y, z); let best = 9; // A hand hanging beside a skirt must not carry the skirt with it.
    const trunk = (y < spec.hip + .05 && Math.abs(x - spec.cx) < Math.min(...['L', 'R'].map((q) => Math.abs(J[`hand.${q}`][0] - spec.cx))) - .024) || spec.trunk.some((g) => x >= g[0] && x <= g[1] && y >= g[2] && y <= g[3] && z >= g[4] && z <= g[5]); const dist = limbs.map(([b, from, to, r]) => { if (trunk && /arm|hand/.test(b)) return 9; a.set(...from); d.set(...to).sub(a); const t = clamp(p.clone().sub(a).dot(d) / d.lengthSq()), e = p.distanceTo(a.addScaledVector(d, t)) - r; best = Math.min(best, e); return e; });
    // Cloth between the hip and the hem hangs from both legs; a leg only pushes the half of the skirt in front of it.
    const legs = y < spec.hip && y > spec.hem && spec.hem > 0, arm = limbs.findIndex(([b], k) => /arm|hand/.test(b) && dist[k] <= best + .001);
    if (legs && arm < 0) {
      const left = smooth(-.07, .07, x - spec.cx), down = smooth(spec.hip, spec.hip - .16, y), low = smooth(spec.knee + .1, spec.knee - .08, y), hang = spec.robe ? .42 : .3;
      W[row] = 1 - down * (1 - hang);
      for (const [S, w] of [['L', left], ['R', 1 - left]]) { W[row + id[`thigh.${S}`]] = down * (1 - hang) * w * (1 - low * (spec.robe ? .35 : .55)); W[row + id[`shin.${S}`]] = down * (1 - hang) * w * low * (spec.robe ? .35 : .55); }
      continue;
    }
    if (spec.hem > 0 && y <= spec.hem && y < spec.ankle + .02) { W[row + id[x > spec.cx ? 'foot.L' : 'foot.R']] = 1; continue; }
    let sum = 0; limbs.forEach(([b], k) => { const w = Math.exp(-Math.max(0, dist[k] - best) / .012); if (w > .02) { W[row + id[b]] += w; sum += w; } }); for (let k = 0; k < B; k++) W[row + k] /= sum;
  }
  // Smooth over the surface itself, so an arm beside a hip shares nothing with it.
  let from = W, to = new Float32Array(W.length);
  for (let pass = 0; pass < 14; pass++) { for (let i = 0; i < n; i++) { const e = near[i]; if (fixed[i] || !e.length) { to.set(from.subarray(i * B, i * B + B), i * B); continue; } for (let k = 0; k < B; k++) { let v = 0; for (const j of e) v += from[j * B + k]; to[i * B + k] = from[i * B + k] * .45 + v / e.length * .55; } } [from, to] = [to, from]; }
  return from;
}

/** Bone rotations for every clip as changes to the sculpted pose; hips placed so the lower foot always stands. */
function animate(spec, J, motion, limit) {
  const V = Object.fromEntries(BONES.map((b) => [b, new Vector3(...J[b])])), off = Object.fromEntries(BONES.map((b) => [b, PARENT[b] ? V[b].clone().sub(V[PARENT[b]]) : V[b].clone()])), clips = {}, I = new Quaternion();
  const stand = Math.min(V['toe.L'].y, V['toe.R'].y);
  for (const [name, { end, frames }] of Object.entries(motion.clips)) {
    const amount = CLIPS[name], gait = name === 'walk' || name === 'run', legs = gait ? (spec.robe ? (name === 'walk' ? .62 : .5) : .92) : .12, busy = name === 'emote_bow' && spec.grab.length ? .45 : 1, rot = Object.fromEntries(BONES.map((b) => [b, []])), hips = [];
    for (const F of frames) {
      const world = {}, delta = (b, ref) => F[b].clone().multiply(ref[b].clone().invert());
      for (const b of BONES) {
        if (/thigh|shin|foot|toe/.test(b)) world[b] = I.clone().slerp(delta(b, gait ? motion.rest : motion.idle), legs);
        else if (/arm|hand/.test(b)) { const k = b.endsWith('R') ? 0 : 1, chest = delta('spine2', motion.idle), own = chest.invert().multiply(delta(b, motion.idle)); world[b] = world.spine2.clone().multiply(I.clone().slerp(own, spec.arms[k] * (gait ? .75 : amount))); }
        else world[b] = I.clone().slerp(delta(b, motion.idle), (gait ? .55 : amount) * busy * (b === 'hips' && !gait ? .4 : 1));
      }
      const pos = { hips: new Vector3() }; let low = 9;
      for (const b of BONES) if (PARENT[b]) { pos[b] = off[b].clone().applyQuaternion(world[PARENT[b]]).add(pos[PARENT[b]]); if (/toe|foot/.test(b)) low = Math.min(low, pos[b].y - (b.startsWith('foot') ? spec.ankle - spec.base - .02 : 0)); }
      hips.push(V.hips.x, stand - low, V.hips.z);
      for (const b of BONES) { const q = PARENT[b] ? world[PARENT[b]].clone().invert().multiply(world[b]) : world[b].clone(), list = rot[b], l = list.length; if (l && q.x * list[l - 4] + q.y * list[l - 3] + q.z * list[l - 2] + q.w * list[l - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w); list.push(q.x, q.y, q.z, q.w); }
    }
    clips[name] = { end, count: frames.length, rot, hips };
  }
  for (const [name, { end, at }] of Object.entries(gestures(limit))) {
    const count = Math.round(end * FPS) + 1, rot = Object.fromEntries(BONES.map((b) => [b, []])), hips = [];
    for (let f = 0; f < count; f++) {
      const pose = at(f / (count - 1)), bend = bendOf(pose), world = {}, pos = {};
      for (const b of BONES) { world[b] = bend[b] ? bend[b].clone() : PARENT[b] && !/thigh|shin|foot|toe/.test(b) ? world[PARENT[b]].clone() : I.clone(); if (PARENT[b]) pos[b] = off[b].clone().applyQuaternion(world[PARENT[b]]).add(pos[PARENT[b]]); else pos[b] = V[b].clone(); if (b === 'head') for (const [side, [spot, w, roll]] of Object.entries(pose.arms)) world[side] = armTo(side, J, world.spine2, pos.spine2, spot, w, roll);
        const own = /arm|hand/.test(b) && world[b.slice(-1)]?.[b]; if (own) world[b] = own; }
      hips.push(...J.hips);
      for (const b of BONES) { const q = PARENT[b] ? world[PARENT[b]].clone().invert().multiply(world[b]) : world[b].clone(), list = rot[b], l = list.length; if (l && q.x * list[l - 4] + q.y * list[l - 3] + q.z * list[l - 2] + q.w * list[l - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w); list.push(q.x, q.y, q.z, q.w); }
    }
    clips[name] = { end, count, rot, hips };
  }
  return { clips, stride: spec.robe ? .62 : .92 };
}

function thin(count, values, w, tolerance) {
  const keep = [0]; let last = 0;
  for (let i = 1; i < count - 1; i++) { let ok = true; for (let m = last + 1; m <= i && ok; m++) { const f = (m - last) / (i + 1 - last); for (let c = 0; c < w; c++) if (Math.abs(values[last * w + c] * (1 - f) + values[(i + 1) * w + c] * f - values[m * w + c]) > tolerance) { ok = false; break; } } if (!ok) { keep.push(i); last = i; } }
  keep.push(count - 1); if (keep.length === 2) { let still = true; for (let c = 0; c < w; c++) still &&= Math.abs(values[c] - values[(count - 1) * w + c]) < tolerance; if (still) keep.pop(); } return keep;
}

async function source(id, spec) {
  const file = join(cache, `${id}.glb`); let data = existsSync(file) ? readFileSync(file) : null;
  if (!data) { const r = await fetch(spec.url); if (!r.ok) throw new Error(`${id}: ${r.status}`); data = Buffer.from(await r.arrayBuffer()); mkdirSync(cache, { recursive: true }); writeFileSync(file, data); }
  if (createHash('sha256').update(data).digest('hex') !== spec.sha256) throw new Error(`${id}: source changed`);
  return open(data);
}

async function build(id, tmp, motions) {
  const spec = CAST[id], { json, view, read } = await source(id, spec), prim = json.meshes[0].primitives[0], A = prim.attributes, src = read(A.POSITION); let N = read(A.NORMAL), UV = read(A.TEXCOORD_0), n = src.length / 3; const all = read(prim.indices);
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < src.length; i++) { lo[i % 3] = Math.min(lo[i % 3], src[i]); hi[i % 3] = Math.max(hi[i % 3], src[i]); }
  const h = hi[1] - lo[1], mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; let P = new Float32Array(src.length); for (let i = 0; i < src.length; i++) P[i] = (src[i] - mid[i % 3]) / h;
  const whole = []; for (let t = 0; t < all.length; t += 3) { const f = [all[t], all[t + 1], all[t + 2]]; if (!spec.base || Math.max(...f.map((v) => P[v * 3 + 1])) > spec.base + .004) whole.push(...f); }
  // Two pictures, one layout each: the strip is wider against the body in the small one.
  const sheet = { near: { wide: 1024, body: 1024, strip: 512 }, far: { wide: 512, body: 512, strip: 512 } }; let index;
  for (const s of Object.values(sheet)) { s.lifted = liftHead({ P, N, UV, index: whole, spec, wide: s.wide, tall: s.strip }); s.share = s.body / (s.body + s.strip); s.placed = placeUV({ UV, index: whole, lifted: s.lifted, body: s.share, count: n }); index = s.placed.index; }
  { const from = sheet.near.placed.from, more = (A, w) => { const o = new Float32Array(A.length + from.length * w); o.set(A); from.forEach((v, i) => { for (let c = 0; c < w; c++) o[A.length + i * w + c] = A[v * w + c]; }); return o; };
    for (const s of Object.values(sheet)) { s.uv = new Float32Array((n + from.length) * 2); for (let i = 0; i < n; i++) { s.uv[i * 2] = clamp(UV[i * 2]); s.uv[i * 2 + 1] = clamp(UV[i * 2 + 1]) * s.share; } s.uv.set(s.placed.uv, n * 2); }
    P = more(P, 3); N = more(N, 3); n += from.length; }
  // One id per place, so seams in the texture are not seams in the cloth.
  const place = new Map(), weld = new Uint32Array(n), wp = []; for (let i = 0; i < n; i++) { const key = `${Math.round(P[i * 3] * 4e3)},${Math.round(P[i * 3 + 1] * 4e3)},${Math.round(P[i * 3 + 2] * 4e3)}`; if (!place.has(key)) { place.set(key, wp.length / 3); wp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } weld[i] = place.get(key); }
  const near = Array.from({ length: wp.length / 3 }, () => new Set()); for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = weld[index[t + k]], b = weld[index[t + (k + 1) % 3]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  const J = rig(spec), ring = near.map((s) => [...s]), W = bind(wp, ring, spec, J), limit = limits({ P: wp, W, near: ring, J, spec, bones: BONES, parent: PARENT }), motion = animate(spec, J, spec.robe ? motions.robe : motions.plain, limit), B = BONES.length, U = spec.tall;
  const material = json.materials[prim.material], tex = { base: material.pbrMetallicRoughness.baseColorTexture, mr: material.pbrMetallicRoughness.metallicRoughnessTexture, normal: material.normalTexture }, sizes = [];
  const image = (key, s, px, q) => { const t = json.textures[tex[key].index], a = join(tmp, `${id}-${key}`), b = `${a}-${px}.webp`, boxes = join(tmp, 'boxes.json'); writeFileSync(a, view(json.images[t.source].bufferView)); writeFileSync(boxes, JSON.stringify(s.lifted.boxes)); execFileSync('python3', ['-I', '-c', COMPOSE, a, b, px, Math.round(px * (s.body + s.strip) / s.wide), s.share, q, boxes, key === 'base' && spec.mend ? 1 : 0, JSON.stringify(key === 'base' ? spec.lens ?? [] : [])].map(String)); return readFileSync(b); };
  for (const far of [false, true]) {
    const S = sheet[far ? 'far' : 'near'], UV = S.uv; let faces = index;
    if (far) { const attrs = new Float32Array(n * 5), lock = new Uint8Array(n); for (let i = 0; i < n; i++) { attrs.set(N.subarray(i * 3, i * 3 + 3), i * 5); attrs.set(UV.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
      const headed = [[], []]; for (let t = 0; t < index.length; t += 3) headed[Math.min(P[index[t] * 3 + 1], P[index[t + 1] * 3 + 1], P[index[t + 2] * 3 + 1]) > spec.neck - .02 && Math.abs(P[index[t] * 3] - spec.cx) < .13 ? 1 : 0].push(index[t], index[t + 1], index[t + 2]);
      const seam = [new Set(headed[0].map((v) => weld[v])), new Set(headed[1].map((v) => weld[v]))]; for (let v = 0; v < n; v++) if (seam[0].has(weld[v]) && seam[1].has(weld[v])) lock[v] = 1; const face = Math.min(headed[1].length, 2000 * 3), cut = (f, want) => f.length ? [...MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(f), P, 3, attrs, 5, [.3, .3, .3, 1, 1], lock, want, .05, ['Prune', 'Permissive'])[0]] : [];
      faces = [...cut(headed[0], FAR * 3 - face), ...cut(headed[1], face)]; }
    const map = new Map(), order = [], ix = Uint16Array.from(faces, (v) => { if (!map.has(v)) { map.set(v, order.length); order.push(v); } return map.get(v); }), m = order.length; if (m > 65535) throw new Error(`${id}: ${m} vertices`);
    const chunks = [], views = [], accessors = []; let size = 0;
    const push = (data, extra = {}) => { const raw = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = -size & 3; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } views.push({ buffer: 0, byteOffset: size, byteLength: raw.length, ...extra }); chunks.push(raw); size += raw.length; return views.length - 1; };
    const accessor = (data, componentType, type, count, more = {}, v = {}) => { accessors.push({ bufferView: push(data, v), componentType, type, count, ...more }); return accessors.length - 1; };
    const pos = new Float32Array(m * 3), nor = new Int8Array(m * 4), uv = new Uint16Array(m * 2), jo = new Uint8Array(m * 4), we = new Uint8Array(m * 4), min = [9, 9, 9], max = [-9, -9, -9];
    order.forEach((v, i) => {
      for (let c = 0; c < 3; c++) { const q = (P[v * 3 + c] - (c === 1 ? spec.base : c === 0 ? spec.cx : 0)) * U; pos[i * 3 + c] = q; min[c] = Math.min(min[c], pos[i * 3 + c]); max[c] = Math.max(max[c], pos[i * 3 + c]); nor[i * 4 + c] = Math.round(clamp(N[v * 3 + c], -1, 1) * 127); }
      for (let c = 0; c < 2; c++) uv[i * 2 + c] = Math.round(clamp(UV[v * 2 + c]) * 65535);
      const w = [...W.subarray(weld[v] * B, weld[v] * B + B)].map((x, k) => [x, k]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = w.reduce((t, x) => t + x[0], 0); let left = 255; w.forEach(([x, k], c) => { const q = Math.round(x / sum * 255); jo[i * 4 + c] = k; we[i * 4 + c] = q; left -= q; }); we[i * 4] += left;
    });
    const T = { target: 34962 }, attributes = { POSITION: accessor(pos, 5126, 'VEC3', m, { min, max }, T), NORMAL: accessor(nor, 5120, 'VEC3', m, { normalized: true }, { ...T, byteStride: 4 }), TEXCOORD_0: accessor(uv, 5123, 'VEC2', m, { normalized: true }, T), JOINTS_0: accessor(jo, 5121, 'VEC4', m, {}, T), WEIGHTS_0: accessor(we, 5121, 'VEC4', m, { normalized: true }, T) }, indices = accessor(ix, 5123, 'SCALAR', ix.length, {}, { target: 34963 });
    const put = (b) => [(J[b][0] - spec.cx) * U, (J[b][1] - spec.base) * U, J[b][2] * U], nodes = BONES.map((b) => { const p = put(b), q = PARENT[b] ? put(PARENT[b]) : [0, 0, 0], kids = BONES.flatMap((c, i) => PARENT[c] === b ? [i] : []); return { name: b, translation: p.map((v, i) => v - q[i]), ...(kids.length ? { children: kids } : {}) }; });
    nodes.push({ name: id, mesh: 0, skin: 0 }, { name: 'root', children: [0, B] });
    const inverse = new Float32Array(B * 16); BONES.forEach((b, i) => { const p = put(b); inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], i * 16); });
    const times = new Map(), stamp = (t) => { const key = t.join(); if (!times.has(key)) times.set(key, accessor(t, 5126, 'SCALAR', t.length, { min: [t[0]], max: [t[t.length - 1]] })); return times.get(key); };
    const animations = Object.entries(motion.clips).map(([name, c]) => { const samplers = [], channels = [], add = (node, path, keep, data, type, extra) => { samplers.push({ input: stamp(Float32Array.from(keep, (k) => c.end * k / (c.count - 1))), output: accessor(data, extra ? 5122 : 5126, type, keep.length, extra ?? {}), interpolation: 'LINEAR' }); channels.push({ sampler: samplers.length - 1, target: { node, path } }); };
      BONES.forEach((b, i) => { const keep = thin(c.count, c.rot[b], 4, .004); add(i, 'rotation', keep, Int16Array.from(keep.flatMap((k) => c.rot[b].slice(k * 4, k * 4 + 4)), (v) => Math.round(v * 32767)), 'VEC4', { normalized: true }); });
      const keep = thin(c.count, c.hips, 3, .0015); add(0, 'translation', keep, Float32Array.from(keep.flatMap((k) => [(c.hips[k * 3] - spec.cx) * U, (c.hips[k * 3 + 1] - spec.base) * U, c.hips[k * 3 + 2] * U])), 'VEC3'); return { name, samplers, channels }; });
    const px = far ? 512 : 1024, pics = [image('base', S, px, far ? 80 : 81), image('mr', S, px / 2, 70), image('normal', S, far ? 256 : 1024, far ? 72 : 76)], bind0 = accessor(inverse, 5126, 'MAT4', B);
    const doc = { asset: { version: '2.0', generator: 'tools/characters/folk/build.mjs', copyright: `${spec.name}, CC0 1.0, ${spec.page}` }, extensionsUsed: ['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ name: 'Scene', nodes: [B + 1], extras: { aetherion: { presentation: 'folk-v1', stride: motion.stride * (J.hips[1] - spec.base) * U / .95, hem: spec.hem && (spec.hem - spec.base) * U, reach: limit, held: spec.grab.some((g) => g[0].startsWith('hand')) || Math.min(...spec.arms) < .25 } } }], nodes,
      meshes: [{ name: id, primitives: [{ attributes, indices, material: 0 }] }], skins: [{ joints: BONES.map((_, i) => i), skeleton: 0, inverseBindMatrices: bind0 }], materials: [{ name: `folk-${id}`, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 }, metallicFactor: 1, roughnessFactor: 1 }, normalTexture: { index: 2 } }],
      samplers: [{ magFilter: 9729, minFilter: 9987 }], textures: pics.map((_, i) => ({ sampler: 0, extensions: { EXT_texture_webp: { source: i } } })), images: pics.map((p) => ({ mimeType: 'image/webp', bufferView: push(p) })), animations, accessors, bufferViews: views };
    if (size & 3) { chunks.push(Buffer.alloc(-size & 3)); size += -size & 3; } doc.buffers = [{ byteLength: size }];
    let text = Buffer.from(JSON.stringify(doc)); if (text.length & 3) text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]);
    const head = Buffer.alloc(20), sep = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + size, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); sep.writeUInt32LE(size); sep.write('BIN\0', 4);
    writeFileSync(join(out, `${id}${far ? '-far' : ''}.glb`), Buffer.concat([head, text, sep, ...chunks])); sizes.push(`${ix.length / 3} tris ${(28 + text.length + size) >> 10} KB`);
  }
  console.log(id.padEnd(12), sizes.join(' | '), `face ${sheet.near.lifted.scale.toFixed(2)}/${sheet.far.lifted.scale.toFixed(2)}`, ['R', 'L'].map((k) => Object.values(limit[k]).join(' ')).join(' / '));
}

await MeshoptSimplifier.ready; mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'folk-')), ids = args.filter((a) => !a.startsWith('--')), motions = { plain: motionOf('oath-03-ninja'), robe: motionOf('oath-06-sorcerer') };
try { for (const id of ids.length ? ids : Object.keys(CAST)) await build(id, tmp, motions); } finally { rmSync(tmp, { recursive: true }); }
