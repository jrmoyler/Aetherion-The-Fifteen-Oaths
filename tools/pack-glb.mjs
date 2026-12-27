// Pack the vertex and index data of a GLB with EXT_meshopt_compression, in place:
//   node tools/pack-glb.mjs game/public/districts/*.glb
//
// Every attribute comes back from the decoder in the type and layout it had (floats stay floats, nothing is interleaved),
// so code that reads geometry arrays needs no change. Only precision is spent: positions to 1/32768 of the model's reach
// (about 1 mm for a 30 m building), normals to 1/512, colours and UVs to 1/2048. Loaders need setMeshoptDecoder().
// Clips are packed the same way (keys to 1/8192 of a second, tracks to 1/32768 of their reach); embedded pictures stay
// as they are (tools/webp-glb.py re-encodes those).
// The codec is the public v0 format of meshoptimizer (vertex, index sequence, exponential filter), written out here so
// that no package is needed to build assets. Every packed buffer is decoded again and compared before it is written.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from '../game/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';

const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** Sixteen delta bytes in 0, 2, 4 or 8 bits each; what does not fit follows whole. */
function group(d, at) {
  let most = 0; for (let i = 0; i < 16; i++) most = Math.max(most, d[at + i]); if (!most) return [0, []];
  let best = [3, Array.from(d.subarray(at, at + 16))];
  for (const [code, bits] of [[2, 4], [1, 2]]) {
    const full = (1 << bits) - 1, head = [], tail = [];
    for (let i = 0; i < 16; i += 8 / bits) { let b = 0; for (let k = 0; k < 8 / bits; k++) { const v = d[at + i + k]; b = b << bits | Math.min(v, full); if (v >= full) tail.push(v); } head.push(b); }
    if (head.length + tail.length < best[1].length) best = [code, [...head, ...tail]];
  }
  return best;
}
export function encodeVertices(bytes, count, stride) {
  const out = [0xa0], block = Math.min(256, Math.floor(8192 / stride) & ~15), last = new Uint8Array(stride), first = bytes.slice(0, stride); last.set(first);
  for (let from = 0; from < count; from += block) {
    const n = Math.min(block, count - from), padded = (n + 15) & ~15;
    for (let k = 0; k < stride; k++) {
      const d = new Uint8Array(padded); let p = last[k];
      for (let i = 0; i < n; i++) { const v = bytes[(from + i) * stride + k], s = (v - p) << 24 >> 24; d[i] = (s << 1) ^ (s >> 7); p = v; } last[k] = p;
      const groups = padded / 16, head = new Array((groups + 3) >> 2).fill(0), body = [];
      for (let g = 0; g < groups; g++) { const [code, data] = group(d, g * 16); head[g >> 2] |= code << (g & 3) * 2; body.push(...data); }
      for (const b of head) out.push(b); for (const b of body) out.push(b);
    }
  }
  for (let i = stride; i < 32; i++) out.push(0); for (const b of first) out.push(b); return Uint8Array.from(out);
}
export function encodeSequence(indices) {
  const out = [0xd1], last = [0, 0]; let way = 0;
  for (const index of indices) {
    if (Math.abs(index - last[way]) >= 30) way ^= 1;
    const d = index - last[way]; let v = ((((d << 1) ^ (d >> 31)) << 1) | way) >>> 0; last[way] = index;
    do { out.push(v & 127 | (v > 127 ? 128 : 0)); v >>>= 7; } while (v);
  }
  out.push(0, 0, 0, 0); return Uint8Array.from(out);
}
/** Floats as whole multiples of one power of two, eight bits of exponent above twenty-four of mantissa. */
function filterFloats(values, power) {
  const out = new Uint32Array(values.length); for (let i = 0; i < values.length; i++) out[i] = ((power & 255) << 24 | Math.round(values[i] / 2 ** power) & 0xffffff) >>> 0; return new Uint8Array(out.buffer);
}

export async function pack(glb) {
  await MeshoptDecoder.ready;
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength), jsonLength = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLength)));
  if (json.extensionsUsed?.includes('EXT_meshopt_compression')) return null;
  const bin = Uint8Array.from(glb.subarray(28 + jsonLength)), kinds = new Map(), users = new Map();
  for (const mesh of json.meshes) for (const p of mesh.primitives) { for (const [name, a] of Object.entries(p.attributes)) kinds.set(a, name.replace(/_\d$/, '')); if (p.indices != null) kinds.set(p.indices, 'index'); }
  for (const clip of json.animations ?? []) for (const s of clip.samplers) { kinds.set(s.input, 'TIME'); kinds.set(s.output, 'TRACK'); }
  for (const [n, a] of json.accessors.entries()) if (a.bufferView != null) users.set(a.bufferView, [...(users.get(a.bufferView) ?? []), { ...a, kind: a.sparse ? null : kinds.get(n) }]);
  const parts = []; let at = 0, whole = 0, packed = 0;
  const store = (data) => { const from = at; parts.push(data); at += data.length; const pad = -at & 3; if (pad) { parts.push(new Uint8Array(pad)); at += pad; } return from; };
  /** One stream: { data, mode, filter? } or null where packing would not pay or would change what is there. */
  function squeeze(raw, stride, list) {
    const type = list[0]?.componentType, count = raw.length / stride, back = new Uint8Array(raw.length); if (!list.length || list.some((a) => !a.kind || a.componentType !== type)) return null;
    if (list.every((a) => a.kind === 'index')) {
      if (type === 5121) return null; const data = encodeSequence(new (type === 5123 ? Uint16Array : Uint32Array)(raw.buffer)); MeshoptDecoder.decodeGltfBuffer(back, count, stride, data, 'INDICES');
      if (Buffer.compare(back, raw)) throw new Error('indices did not survive'); return { data, mode: 'INDICES' };
    }
    if (stride & 3 || stride > 256 || !Number.isInteger(count) || list.some((a) => a.kind === 'index')) return null;
    if (type !== 5126) { const data = encodeVertices(raw, count, stride); MeshoptDecoder.decodeGltfBuffer(back, count, stride, data, 'ATTRIBUTES'); if (Buffer.compare(back, raw)) throw new Error('vertices did not survive'); return { data, mode: 'ATTRIBUTES' }; }
    const values = new Float32Array(raw.buffer), reach = values.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-6), fit = Math.ceil(Math.log2(reach / 32767));
    const power = Math.min(...list.map(({ kind }) => kind === 'NORMAL' || kind === 'TANGENT' ? -9 : kind === 'TIME' ? -13 : kind === 'WEIGHTS' ? -12 : /TEXCOORD|COLOR/.test(kind) ? Math.min(-11, fit + 3) : fit));
    if (reach / 2 ** power > 0x7fffff) return null;
    const data = encodeVertices(filterFloats(values, power), count, stride); MeshoptDecoder.decodeGltfBuffer(back, count, stride, data, 'ATTRIBUTES', 'EXPONENTIAL');
    const seen = new Float32Array(back.buffer); for (let i = 0; i < values.length; i++) if (Math.abs(seen[i] - values[i]) > 2 ** power * .51) throw new Error(`${values[i]} became ${seen[i]}`);
    return { data, mode: 'ATTRIBUTES', filter: 'EXPONENTIAL', power };
  }
  json.bufferViews = json.bufferViews.map((v, n) => {
    const list = users.get(n) ?? [], raw = bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), a = list[0], stride = v.byteStride ?? (a ? SIZE[a.componentType] * PARTS[a.type] : 0);
    const same = list.every((b) => (v.byteStride ?? SIZE[b.componentType] * PARTS[b.type]) === stride), done = stride && same ? squeeze(raw, stride, list) : null;
    if (!done || done.data.length > raw.length * .95) return { ...v, buffer: 0, byteOffset: store(raw) };
    const extension = { buffer: 0, byteOffset: store(done.data), byteLength: done.data.length, byteStride: stride, count: raw.length / stride, mode: done.mode, ...(done.filter && { filter: done.filter }) }; packed++;
    if (done.power != null) for (const b of json.accessors) if (b.bufferView === n && b.min && b.max) { b.min = b.min.map((x) => Math.floor(x / 2 ** done.power) * 2 ** done.power); b.max = b.max.map((x) => Math.ceil(x / 2 ** done.power) * 2 ** done.power); }
    const from = whole; whole += raw.length + (-raw.length & 3);
    return { ...v, buffer: 1, byteOffset: from, extensions: { EXT_meshopt_compression: extension } };
  });
  if (!packed) return null;
  json.buffers = [{ byteLength: at }, { byteLength: whole, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  json.extensionsUsed = [...(json.extensionsUsed ?? []), 'EXT_meshopt_compression']; json.extensionsRequired = [...(json.extensionsRequired ?? []), 'EXT_meshopt_compression'];
  let text = JSON.stringify(json); while (Buffer.byteLength(text) & 3) text += ' ';
  const head = Buffer.alloc(20), chunk = Buffer.alloc(8), body = Buffer.concat(parts); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + Buffer.byteLength(text) + body.length, 8); head.writeUInt32LE(Buffer.byteLength(text), 12); head.write('JSON', 16);
  chunk.writeUInt32LE(body.length, 0); chunk.write('BIN\0', 4, 'latin1'); return Buffer.concat([head, Buffer.from(text), chunk, body]);
}
if (process.argv[1]?.endsWith('pack-glb.mjs')) for (const file of process.argv.slice(2)) {
  const glb = readFileSync(file), packed = await pack(glb); if (packed) writeFileSync(file, packed); console.log(file.split('/').at(-1), glb.length, packed ? `-> ${packed.length}` : 'already packed');
}
