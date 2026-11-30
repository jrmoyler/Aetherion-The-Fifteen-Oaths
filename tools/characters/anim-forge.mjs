#!/usr/bin/env node
// Aetherion hero anim-forge: transplant the Blender re-rig (tools/blender/characters/rerig.py) into the
// shipped hero GLBs without touching mesh, UVs, materials or textures.
//
//   blender -b --factory-startup --python tools/blender/characters/rerig.py -- all      # build/<id>.rig.*
//   node tools/characters/anim-forge.mjs all [--build DIR] [--check]
//
// For each hero it starts from the pinned forge source (rig.json.source_rev, read with `git show`), then
//   * appends the new deform bones (twist / thumb / fingers) as nodes + skin joints (existing joint
//     indices, inverse binds and node rest transforms are kept byte-for-byte: bind pose unchanged),
//   * rewrites JOINTS_0 / WEIGHTS_0 in place from <id>.weights.bin (same accessors, same sizes),
//   * replaces every animation with the Blender bake: rotations as normalized int16 quaternions
//     (core glTF 2.0), hips translation as float, constant channels dropped,
//   * compacts the BIN chunk, validates the result and updates manifest.json.
// --check only validates the shipped files. No dependencies beyond Node 22 (three is used by the tests).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '..', '..');
export const CHAR_DIR = join(ROOT, 'game', 'public', 'assets', 'characters');
export const BUILD_DIR = join(ROOT, 'tools', 'blender', 'characters', 'build');
export const ANIM_FORGE_VERSION = 2;
export const OLD_CLIPS = ['attack_1', 'attack_2', 'attack_3', 'backpedal', 'cast_aoe', 'cast_channel', 'cast_release', 'death', 'dodge',
  'emote_bow', 'hit', 'idle', 'idle_combat', 'interact', 'jump_loop', 'jump_start', 'land', 'run', 'sit', 'sprint', 'strafe_l', 'strafe_r', 'walk'];
export const NEW_CLIPS = ['attack_4', 'heavy_slam', 'cast_projectile', 'cast_buff', 'dash_strike', 'hit_heavy', 'stagger', 'victory'];
// Clips whose planted feet or blade move fast enough that 30 fps linear keys visibly wobble: kept at the
// 60 fps bake rate. Everything else is decimated to 30 fps.
export const FULL_RATE = new Set(['walk', 'run', 'sprint', 'backpedal', 'strafe_l', 'strafe_r', 'attack_1', 'attack_2', 'attack_3', 'attack_4', 'dash_strike', 'dodge']);

// ------------------------------------------------------------------------------------------- GLB io
export function readGLB(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error('first chunk is not JSON');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  let bin = Buffer.alloc(0);
  const o = 20 + jsonLen;
  if (o < buf.length) {
    const binLen = buf.readUInt32LE(o);
    if (buf.readUInt32LE(o + 4) !== 0x004e4942) throw new Error('second chunk is not BIN');
    bin = buf.subarray(o + 8, o + 8 + binLen);
  }
  return { json, bin };
}

export function writeGLB(json, bin) {
  let js = Buffer.from(JSON.stringify(json), 'utf8');
  const jp = (4 - (js.length % 4)) % 4;
  js = Buffer.concat([js, Buffer.alloc(jp, 0x20)]);
  const bp = (4 - (bin.length % 4)) % 4;
  const b = Buffer.concat([bin, Buffer.alloc(bp)]);
  const out = Buffer.alloc(12 + 8 + js.length + 8 + b.length);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4e4f534a, 16); js.copy(out, 20);
  const o = 20 + js.length;
  out.writeUInt32LE(b.length, o); out.writeUInt32LE(0x004e4942, o + 4); b.copy(out, o + 8);
  return out;
}

const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Typed copy of an accessor (normalized integers stay raw). */
export function readAccessor({ json, bin }, index) {
  const a = json.accessors[index];
  const [T, size] = COMP[a.componentType];
  const n = NCOMP[a.type];
  const out = new T(a.count * n);
  if (a.bufferView === undefined) return out;
  const bv = json.bufferViews[a.bufferView];
  const stride = bv.byteStride || size * n;
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = dv[get](base + i * stride + k * size, true);
  return out;
}

export function accessorFloats(glb, index) {
  const a = glb.json.accessors[index];
  const raw = readAccessor(glb, index);
  if (!a.normalized) return Float32Array.from(raw);
  const div = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType];
  return Float32Array.from(raw, (v) => Math.max(v / div, -1));
}

// ------------------------------------------------------------------------------------------- math
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function compose(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  const m = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, t[0], t[1], t[2], 1];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] *= s[c];
  return m;
}
function mmul(a, b) { // column-major 4x4
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function minv(m) {
  const inv = new Array(16);
  inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
  inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
  inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
  inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
  inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
  inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
  inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
  inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
  inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
  inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
  inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
  inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
  inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
  inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
  inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
  inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
  const det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
  return inv.map((v) => v / det);
}
const nodeLocal = (n) => (n.matrix ? n.matrix.slice() : compose(n.translation, n.rotation, n.scale));
export function worldMatrices(json) {
  const parent = new Map();
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const W = new Map();
  const get = (i) => {
    if (W.has(i)) return W.get(i);
    const m = parent.has(i) ? mmul(get(parent.get(i)), nodeLocal(json.nodes[i])) : nodeLocal(json.nodes[i]);
    W.set(i, m);
    return m;
  };
  json.nodes.forEach((_, i) => get(i));
  return { W, parent };
}
const maxDiff = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

// ------------------------------------------------------------------------------------------- buffer builder
class BinBuilder {
  constructor() { this.parts = []; this.length = 0; this.views = []; }
  add(bytes, target) {
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) { this.parts.push(Buffer.alloc(pad)); this.length += pad; }
    const view = { buffer: 0, byteOffset: this.length, byteLength: bytes.length };
    if (target) view.target = target;
    this.parts.push(Buffer.from(bytes.buffer ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) : bytes));
    this.length += bytes.length;
    this.views.push(view);
    return this.views.length - 1;
  }
  bin() { return Buffer.concat(this.parts); }
}

// ------------------------------------------------------------------------------------------- transplant
export function sourceGLB(id, rev) {
  return execFileSync('git', ['-C', ROOT, 'show', `${rev}:game/public/assets/characters/${id}.glb`], { maxBuffer: 1 << 28 });
}

function quantizeQuats(f32) {
  const out = new Int16Array(f32.length);
  let prev = null;
  for (let i = 0; i < f32.length; i += 4) {
    let q = [f32[i], f32[i + 1], f32[i + 2], f32[i + 3]];
    const l = Math.hypot(...q) || 1;
    q = q.map((v) => v / l);
    if (prev && prev[0] * q[0] + prev[1] * q[1] + prev[2] * q[2] + prev[3] * q[3] < 0) q = q.map((v) => -v);
    prev = q;
    for (let k = 0; k < 4; k++) out[i + k] = Math.round(Math.max(-1, Math.min(1, q[k])) * 32767);
  }
  return out;
}

export function transplant({ source, rigGlb, weights, rig }) {
  const src = readGLB(source);
  const rg = readGLB(rigGlb);
  const json = structuredClone(src.json);
  const report = { checks: {} };
  if (json.skins?.length !== 1) throw new Error('expected one skin');
  const skin = json.skins[0];
  const nameToNode = new Map(json.nodes.map((n, i) => [n.name, i]));
  const rigName = new Map(rg.json.nodes.map((n, i) => [n.name, i]));
  // 1. bind pose of the existing bones must agree between the Blender rig and the source
  let restDiff = 0;
  for (const j of skin.joints) {
    const n = json.nodes[j];
    const r = rg.json.nodes[rigName.get(n.name)];
    if (!r) throw new Error(`rig export lacks bone ${n.name}`);
    restDiff = Math.max(restDiff, maxDiff(nodeLocal(n), nodeLocal(r)));
  }
  report.checks.restPoseMaxDiff = restDiff;
  if (restDiff > 2e-4) throw new Error(`rest pose mismatch ${restDiff}`);
  // 2. new bone nodes (local rest from the rig export, parented to the source bones)
  const added = [];
  for (const name of rig.new_bones) {
    const r = rg.json.nodes[rigName.get(name)];
    if (!r) throw new Error(`rig export lacks new bone ${name}`);
    const node = { name };
    if (r.rotation) node.rotation = r.rotation;
    if (r.translation) node.translation = r.translation;
    const idx = json.nodes.length;
    json.nodes.push(node);
    nameToNode.set(name, idx);
    added.push(idx);
  }
  for (const name of rig.new_bones) {
    const parent = rig.new_bone_rest[name].parent;
    const p = json.nodes[nameToNode.get(parent)];
    (p.children ||= []).push(nameToNode.get(name));
  }
  // 3. skin: old joints keep their order and inverse binds; new joints appended
  const { W } = worldMatrices(json);
  const meshNode = json.nodes.findIndex((n) => n.mesh !== undefined && n.skin === 0);
  const meshWorld = W.get(meshNode);
  const oldIBM = readAccessor(src, skin.inverseBindMatrices);
  let ibmDiff = 0;
  skin.joints.forEach((j, k) => {
    const ibm = mmul(minv(W.get(j)), meshWorld);
    ibmDiff = Math.max(ibmDiff, maxDiff(ibm, Array.from(oldIBM.subarray(k * 16, k * 16 + 16))));
  });
  report.checks.inverseBindRecomputeMaxDiff = ibmDiff;
  if (ibmDiff > 2e-4) throw new Error(`inverse bind reconstruction mismatch ${ibmDiff}`);
  const ibm = new Float32Array((skin.joints.length + added.length) * 16);
  ibm.set(oldIBM);
  added.forEach((j, k) => ibm.set(mmul(minv(W.get(j)), meshWorld), (skin.joints.length + k) * 16));
  const jointNames = [...skin.joints.map((j) => json.nodes[j].name), ...rig.new_bones];
  skin.joints = [...skin.joints, ...added];
  // 4. weights (vertex order: primitives concatenated, as Blender imported them)
  const prims = json.meshes[json.nodes[meshNode].mesh].primitives;
  const nv = rig.vertices;
  const wj = new Uint16Array(weights.buffer.slice(weights.byteOffset, weights.byteOffset + nv * 8));
  const ww = new Float32Array(weights.buffer.slice(weights.byteOffset + nv * 8, weights.byteOffset + nv * 24));
  const wp = new Float32Array(weights.buffer.slice(weights.byteOffset + nv * 24, weights.byteOffset + nv * 36));
  const remap = rig.joints.map((n) => jointNames.indexOf(n));
  if (remap.some((i) => i < 0)) throw new Error('weight joint missing from skin');
  // Blender may merge duplicate vertices on import: map every glTF vertex to the Blender vertex at the
  // same position (weights are welded per position anyway)
  const key = (x, y, z) => `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
  const byPos = new Map();
  for (let i = 0; i < nv; i++) { const k = key(wp[i * 3], wp[i * 3 + 1], wp[i * 3 + 2]); if (!byPos.has(k)) byPos.set(k, i); }
  const vmap = [];
  let unmatched = 0, unreferenced = 0;
  for (const p of prims) {
    const P = accessorFloats(src, p.attributes.POSITION);
    const used = new Uint8Array(P.length / 3);
    if (p.indices !== undefined) for (const i of readAccessor(src, p.indices)) used[i] = 1; else used.fill(1);
    for (let v = 0; v < P.length / 3; v++) {
      if (!used[v]) { vmap.push(-1); unreferenced++; continue; }   // no triangle: Blender drops it, keep source weights
      let i = byPos.get(key(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
      if (i === undefined) {
        // tolerate float rounding across the 1e-5 grid
        let best = -1, bd = 1e9;
        for (let j = 0; j < nv; j++) { const d = Math.abs(wp[j * 3] - P[v * 3]) + Math.abs(wp[j * 3 + 1] - P[v * 3 + 1]) + Math.abs(wp[j * 3 + 2] - P[v * 3 + 2]); if (d < bd) { bd = d; best = j; } }
        if (bd > 1e-4) unmatched++;
        i = best;
      }
      vmap.push(i);
    }
  }
  report.checks.unmatchedVertices = unmatched;
  report.checks.unreferencedVertices = unreferenced;
  if (unmatched) throw new Error(`${unmatched} glTF vertices have no Blender vertex`);
  // 5. rebuild buffers: keep every non-animation bufferView, rewrite skin attributes
  const animAcc = new Set();
  for (const a of json.animations || []) for (const s of a.samplers) { animAcc.add(s.input); animAcc.add(s.output); }
  const keepAcc = json.accessors.map((_, i) => !animAcc.has(i) && i !== src.json.skins[0].inverseBindMatrices);
  const skinAttr = new Set();
  for (const m of json.meshes) for (const p of m.primitives) { skinAttr.add(p.attributes.JOINTS_0); skinAttr.add(p.attributes.WEIGHTS_0); }
  const bb = new BinBuilder();
  const viewMap = new Map();
  const newAcc = [];
  const accMap = new Map();
  json.accessors.forEach((a, i) => {
    if (!keepAcc[i]) return;
    const na = { ...a };
    if (a.bufferView !== undefined && !skinAttr.has(i)) {
      if (!viewMap.has(a.bufferView)) {
        const bv = src.json.bufferViews[a.bufferView];
        const bytes = src.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
        const v = bb.add(Buffer.from(bytes), bv.target);
        if (bv.byteStride) bb.views[v].byteStride = bv.byteStride;
        viewMap.set(a.bufferView, v);
      }
      na.bufferView = viewMap.get(a.bufferView);
    }
    accMap.set(i, newAcc.length);
    newAcc.push(na);
  });
  // images keep their bytes
  for (const img of json.images || []) {
    if (img.bufferView === undefined) continue;
    const bv = src.json.bufferViews[img.bufferView];
    img.bufferView = bb.add(Buffer.from(src.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)));
  }
  const remapAcc = (i) => { if (!accMap.has(i)) throw new Error(`dropped accessor ${i} still referenced`); return accMap.get(i); };
  for (const m of json.meshes) for (const p of m.primitives) {
    for (const k of Object.keys(p.attributes)) p.attributes[k] = remapAcc(p.attributes[k]);
    if (p.indices !== undefined) p.indices = remapAcc(p.indices);
    for (const t of p.targets || []) for (const k of Object.keys(t)) t[k] = remapAcc(t[k]);
  }
  json.accessors = newAcc;
  const srcPrims = src.json.meshes[src.json.nodes[meshNode].mesh].primitives;
  // weights in place (fresh views so nothing aliases)
  let off = 0;
  let maxJoint = 0;
  for (const p of prims) {
    const n = json.accessors[p.attributes.POSITION].count;
    const ja = json.accessors[p.attributes.JOINTS_0], wa = json.accessors[p.attributes.WEIGHTS_0];
    if (wa.componentType !== 5126) throw new Error('expected float weights');
    const J = ja.componentType === 5121 ? new Uint8Array(n * 4) : new Uint16Array(n * 4);
    const Wt = new Float32Array(n * 4);
    const J0 = readAccessor(src, srcPrims[prims.indexOf(p)].attributes.JOINTS_0), W0 = accessorFloats(src, srcPrims[prims.indexOf(p)].attributes.WEIGHTS_0);
    for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) {
      const bv = vmap[off + v];
      if (bv < 0) { J[v * 4 + k] = J0[v * 4 + k]; Wt[v * 4 + k] = W0[v * 4 + k]; continue; }
      const w = ww[bv * 4 + k];
      const j = w > 0 ? remap[wj[bv * 4 + k]] : 0;
      if (ja.componentType === 5121 && j > 255) throw new Error('joint index overflows u8');
      J[v * 4 + k] = j; Wt[v * 4 + k] = w;
      maxJoint = Math.max(maxJoint, j);
    }
    ja.bufferView = bb.add(Buffer.from(J.buffer), 34962); delete ja.byteOffset;
    wa.bufferView = bb.add(Buffer.from(Wt.buffer), 34962); delete wa.byteOffset;
    off += n;
  }
  report.maxJoint = maxJoint;
  // inverse binds
  json.accessors.push({ bufferView: bb.add(Buffer.from(ibm.buffer)), componentType: 5126, count: ibm.length / 16, type: 'MAT4' });
  skin.inverseBindMatrices = json.accessors.length - 1;
  // 6. animations from the rig export
  const nodeRest = new Map(json.nodes.map((n, i) => [i, n]));
  const animations = [];
  const order = rig.clip_order;
  const inputCache = new Map();
  const dropped = { translation: 0, scale: 0 };
  for (const name of order) {
    const a = rg.json.animations.find((x) => x.name === name);
    if (!a) throw new Error(`rig export lacks clip ${name}`);
    const out = { name, channels: [], samplers: [] };
    const sampOf = new Map();
    for (const ch of a.channels) {
      const nodeName = rg.json.nodes[ch.target.node].name;
      const target = nameToNode.get(nodeName);
      if (target === undefined) throw new Error(`clip ${name} targets unknown node ${nodeName}`);
      const s = a.samplers[ch.sampler];
      let times = accessorFloats(rg, s.input);
      let vals = accessorFloats(rg, s.output);
      if (!FULL_RATE.has(name) && times.length > 3) {
        // keep every other key (and always the last one)
        const keep = [];
        for (let i = 0; i < times.length; i += 2) keep.push(i);
        if (keep[keep.length - 1] !== times.length - 1) keep.push(times.length - 1);
        const w = vals.length / times.length;
        times = Float32Array.from(keep, (i) => times[i]);
        vals = Float32Array.from(keep.flatMap((i) => Array.from(vals.subarray(i * w, i * w + w))));
      }
      const path = ch.target.path;
      if (path === 'scale') {
        let d = 0; for (const v of vals) d = Math.max(d, Math.abs(v - 1));
        if (d > 1e-4) throw new Error(`${name}: animated scale on ${nodeName}`);
        dropped.scale++; continue;
      }
      if (path === 'translation' && nodeName !== 'hips') {
        const rest = nodeRest.get(target).translation || [0, 0, 0];
        let d = 0; for (let i = 0; i < vals.length; i++) d = Math.max(d, Math.abs(vals[i] - rest[i % 3]));
        if (d > 1e-4) throw new Error(`${name}: translation on ${nodeName} differs from rest by ${d}`);
        dropped.translation++; continue;
      }
      // shared, zero-based input
      const t0 = times[0];
      const t = Float32Array.from(times, (v) => Math.round((v - t0) * 1e5) / 1e5);
      const key = t.join(',');
      let input = inputCache.get(key);
      if (input === undefined) {
        json.accessors.push({ bufferView: bb.add(Buffer.from(t.buffer)), componentType: 5126, count: t.length, type: 'SCALAR', min: [t[0]], max: [t[t.length - 1]] });
        input = json.accessors.length - 1;
        inputCache.set(key, input);
      }
      let output;
      if (path === 'rotation') {
        const q = quantizeQuats(vals);
        json.accessors.push({ bufferView: bb.add(Buffer.from(q.buffer)), componentType: 5122, normalized: true, count: q.length / 4, type: 'VEC4' });
      } else {
        json.accessors.push({ bufferView: bb.add(Buffer.from(vals.buffer)), componentType: 5126, count: vals.length / 3, type: 'VEC3' });
      }
      output = json.accessors.length - 1;
      out.samplers.push({ input, output, interpolation: s.interpolation || 'LINEAR' });
      out.channels.push({ sampler: out.samplers.length - 1, target: { node: target, path } });
      sampOf.set(`${target}:${path}`, true);
    }
    animations.push(out);
  }
  json.animations = animations;
  report.droppedConstantChannels = dropped;
  json.bufferViews = bb.views;
  json.buffers = [{ byteLength: 0 }];
  const bin = bb.bin();
  json.buffers[0].byteLength = bin.length;
  json.asset = { ...json.asset, extras: { ...(json.asset.extras || {}), animForge: { version: ANIM_FORGE_VERSION, sourceRev: rig.source_rev, bones: jointNames.length } } };
  const out = writeGLB(json, bin);
  report.bytes = out.length;
  report.sourceBytes = source.length;
  return { glb: out, report, jointNames };
}

// ------------------------------------------------------------------------------------------- validation
export function validate(buf, { source } = {}) {
  const glb = readGLB(buf);
  const { json, bin } = glb;
  const errors = [];
  const nAcc = json.accessors.length;
  json.bufferViews.forEach((bv, i) => {
    if ((bv.byteOffset || 0) + bv.byteLength > bin.length) errors.push(`bufferView ${i} out of range`);
  });
  json.accessors.forEach((a, i) => {
    if (a.bufferView === undefined) return;
    const bv = json.bufferViews[a.bufferView];
    if (!bv) { errors.push(`accessor ${i} bad view`); return; }
    const size = COMP[a.componentType][1] * NCOMP[a.type];
    const need = (a.byteOffset || 0) + (a.count - 1) * (bv.byteStride || size) + size;
    if (need > bv.byteLength) errors.push(`accessor ${i} exceeds its view`);
    if (((bv.byteOffset || 0) + (a.byteOffset || 0)) % COMP[a.componentType][1]) errors.push(`accessor ${i} misaligned`);
  });
  const skin = json.skins[0];
  const nj = skin.joints.length;
  const names = skin.joints.map((j) => json.nodes[j].name);
  let maxInf = 0, badSum = 0, nan = 0, badJoint = 0;
  const meshNode = json.nodes.findIndex((n) => n.mesh !== undefined && n.skin === 0);
  for (const p of json.meshes[json.nodes[meshNode].mesh].primitives) {
    for (const k of Object.keys(p.attributes)) if (p.attributes[k] >= nAcc) errors.push('attribute accessor out of range');
    if (p.attributes.JOINTS_1 !== undefined) maxInf = 8;
    const J = readAccessor(glb, p.attributes.JOINTS_0), W = accessorFloats(glb, p.attributes.WEIGHTS_0);
    for (let v = 0; v < W.length / 4; v++) {
      let s = 0, c = 0;
      for (let k = 0; k < 4; k++) {
        const w = W[v * 4 + k];
        if (!Number.isFinite(w)) nan++;
        s += w; if (w > 0) c++;
        if (w > 0 && J[v * 4 + k] >= nj) badJoint++;
      }
      maxInf = Math.max(maxInf, c);
      if (Math.abs(s - 1) > 1e-4) badSum++;
    }
  }
  const clips = {};
  for (const a of json.animations) {
    let dur = 0;
    for (const s of a.samplers) {
      const t = accessorFloats(glb, s.input), v = accessorFloats(glb, s.output);
      for (let i = 1; i < t.length; i++) if (!(t[i] > t[i - 1])) errors.push(`${a.name}: non-increasing times`);
      for (const x of v) if (!Number.isFinite(x)) nan++;
      dur = Math.max(dur, t[t.length - 1]);
    }
    for (const c of a.channels) if (c.target.node >= json.nodes.length) errors.push(`${a.name}: bad target`);
    clips[a.name] = { duration: dur, channels: a.channels.length };
  }
  if (nan) errors.push(`${nan} non-finite values`);
  if (badSum) errors.push(`${badSum} vertices with unnormalized weights`);
  if (badJoint) errors.push(`${badJoint} weights reference missing joints`);
  if (maxInf > 4) errors.push('more than 4 influences');
  const res = { ok: errors.length === 0, errors, joints: names, clips, maxInfluences: maxInf, bytes: buf.length };
  if (source) {
    // mesh / material / texture payloads byte-identical; old inverse binds identical
    const s = readGLB(source);
    const same = (ja, jb) => JSON.stringify(ja) === JSON.stringify(jb);
    const bytesOf = (g, acc) => { const a = g.json.accessors[acc]; const bv = g.json.bufferViews[a.bufferView]; return g.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); };
    const sp = s.json.meshes[0].primitives, np = json.meshes[0].primitives;
    for (let i = 0; i < sp.length; i++) for (const k of Object.keys(sp[i].attributes)) {
      if (k.startsWith('JOINTS') || k.startsWith('WEIGHTS')) continue;
      if (!bytesOf(s, sp[i].attributes[k]).equals(bytesOf(glb, np[i].attributes[k]))) errors.push(`prim ${i} ${k} changed`);
    }
    for (let i = 0; i < sp.length; i++) if (!bytesOf(s, sp[i].indices).equals(bytesOf(glb, np[i].indices))) errors.push(`prim ${i} indices changed`);
    if (!same(s.json.materials, json.materials) || !same(s.json.textures, json.textures) || !same(s.json.samplers, json.samplers)) errors.push('materials/textures changed');
    (s.json.images || []).forEach((img, i) => {
      const a = s.json.bufferViews[img.bufferView], b = json.bufferViews[json.images[i].bufferView];
      if (!s.bin.subarray(a.byteOffset, a.byteOffset + a.byteLength).equals(bin.subarray(b.byteOffset, b.byteOffset + b.byteLength))) errors.push(`image ${i} changed`);
    });
    const oi = readAccessor(s, s.json.skins[0].inverseBindMatrices), ni = readAccessor(glb, skin.inverseBindMatrices);
    for (let i = 0; i < oi.length; i++) if (oi[i] !== ni[i]) { errors.push('existing inverse bind matrices changed'); break; }
    s.json.skins[0].joints.forEach((j, k) => {
      const a = s.json.nodes[j], b = json.nodes[skin.joints[k]];
      if (a.name !== b.name || !same(a.rotation, b.rotation) || !same(a.translation, b.translation) || !same(a.scale, b.scale)) errors.push(`bone ${a.name} rest changed`);
    });
    res.ok = errors.length === 0;
  }
  return res;
}

// ------------------------------------------------------------------------------------------- manifest
export function updateManifest(entries) {
  const path = join(CHAR_DIR, 'manifest.json');
  const data = JSON.parse(readFileSync(path, 'utf8'));
  for (const d of data) {
    const e = entries.get(d.id);
    if (!e) continue;
    d.bytes = e.bytes;
    d.clips = e.clips;
    d.bones = e.bones;
    d.animForgeVersion = ANIM_FORGE_VERSION;
  }
  writeFileSync(path, JSON.stringify(data, null, 1));
}

export const REPORT = join(HERE, 'anim-forge-report.json');
/** Committed summary: sizes, skin audit, deformation gate, foot speeds, clip table (contacts). */
export function writeReport(entries) {
  let data = {};
  try { data = JSON.parse(readFileSync(REPORT, 'utf8')); } catch { data = {}; }
  data.version = ANIM_FORGE_VERSION;
  data.heroes ||= {};
  for (const [id, e] of entries) {
    const r = e.rig;
    data.heroes[id] = {
      sourceRev: r.source_rev, sourceBytes: e.sourceBytes, bytes: e.bytes, growth: +(e.bytes / e.sourceBytes - 1).toFixed(4),
      bones: e.bones, newBones: r.new_bones, thumbFromMesh: r.thumb_from_mesh,
      skin: { before: r.skin.before, after: r.skin.after, despiked: r.skin.despiked, smoothedVertices: r.skin.smoothed_vertices },
      gate: { ...r.gate.summary, ringMin: r.gate.ring_min, regionMinVolume: r.gate.region_min_volume },
      feet: r.feet,
      clips: Object.fromEntries(Object.entries(r.clips).map(([k, c]) => [k, { duration: c.duration, loop: c.loop, contact: c.contact }])),
      checks: e.report.checks,
    };
  }
  data.heroes = Object.fromEntries(Object.entries(data.heroes).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(REPORT, JSON.stringify(data, null, 1) + '\n');
}

// ------------------------------------------------------------------------------------------- cli
function heroIds(args) {
  const all = readdirSync(CHAR_DIR).filter((f) => /^oath-\d\d-(ninja|sorcerer)\.glb$/.test(f)).map((f) => f.slice(0, -4)).sort();
  const ids = args.filter((a) => !a.startsWith('--'));
  return ids.includes('all') || !ids.length ? all : ids;
}

async function main() {
  const args = process.argv.slice(2);
  const bi = args.indexOf('--build');
  const build = bi >= 0 ? resolve(args.splice(bi, 2)[1]) : BUILD_DIR;
  const check = args.includes('--check');
  const entries = new Map();
  let failed = 0;
  for (const id of heroIds(args)) {
    const shipped = join(CHAR_DIR, `${id}.glb`);
    if (check) {
      const v = validate(readFileSync(shipped));
      console.log(id, v.ok ? 'ok' : 'FAIL', v.errors.join('; '), `${v.joints.length} joints, ${Object.keys(v.clips).length} clips, ${v.bytes} bytes`);
      if (!v.ok) failed++;
      continue;
    }
    const rig = JSON.parse(readFileSync(join(build, `${id}.rig.json`), 'utf8'));
    const source = sourceGLB(id, rig.source_rev);
    let out;
    try {
      out = transplant({ source, rigGlb: readFileSync(join(build, `${id}.rig.glb`)), weights: readFileSync(join(build, `${id}.weights.bin`)), rig });
    } catch (error) { console.error(id, 'FAILED', error.message); failed++; continue; }
    const { glb, report, jointNames } = out;
    const v = validate(glb, { source });
    const growth = glb.length / source.length - 1;
    if (!v.ok || growth > 0.25) { console.error(id, 'FAILED', v.errors, `growth ${(growth * 100).toFixed(1)}%`); failed++; continue; }
    writeFileSync(shipped, glb);
    entries.set(id, { bytes: glb.length, clips: rig.clip_order, bones: jointNames.length, sourceBytes: source.length, rig, report });
    console.log(id, `ok ${source.length} -> ${glb.length} bytes (${growth >= 0 ? '+' : ''}${(growth * 100).toFixed(1)}%)`,
      `joints ${jointNames.length}, clips ${Object.keys(v.clips).length}, rest diff ${report.checks.restPoseMaxDiff.toExponential(1)}`);
  }
  if (entries.size) {
    updateManifest(entries);
    writeReport(entries);
  }
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
