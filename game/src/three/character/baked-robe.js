// A long robe that came fused with its wearer.
//
// Heroes built from turnaround art are one welded surface: the hem grows straight into the shoes and shares their
// weights, so every step stretched it along the floor and a raised heel took it along. Once per model the shoes are
// cut free, the robe is hung from the hips like the code-built skirts, and boot shafts fill the gap that opens under
// the hem in a stride. The cloth then gives way to the legs in the same vertex pass as every other costume.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, MeshStandardMaterial, SkinnedMesh, Vector3 } from 'three';
import { withRim } from '../char-material-rim.js';
import { clearanceOf, hangSkin, kept, LEG, MOTION_PARS, MOTION_VERTEX, motionUniforms } from './sheets/clearance.js';
import { costumeDepthMaterial } from './sheets/material.js';
import { smooth } from './sheets/kernel.js';
import { rigOf } from './sheets/wear.js';

const FOOT = /^(foot|toe)/, BODY = /^(hips|spine|thigh|shin|foot|toe)/, RADII = [.082, .062, .062];
const GIVE = [.3, 1.16]; // a robe to the floor closes over the whole calf, see csGive in clearance.js
const freed = new WeakMap();

/**
 * The decimated robe has a vertex every ten centimetres, too few to round a knee. Edges longer than `most` below the
 * hips are halved; the choice depends on the edge alone, so both sides of a texture seam split alike and stay shut.
 */
function refine(geometry, yHip, most) {
  const source = Object.entries(geometry.attributes), grown = source.map(([, a]) => Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)));
  const P = grown[source.findIndex(([name]) => name === 'position')], skins = ['skinIndex', 'skinWeight'].map((k) => source.findIndex(([name]) => name === k));
  let count = P.length / 3; const middles = new Map(), faces = [], ix = geometry.index.array;
  const middle = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`; if (middles.has(key)) return middles.get(key);
    let m = -1;
    if (P[a * 3 + 1] < yHip && P[b * 3 + 1] < yHip && Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) > most) {
      m = count++;
      source.forEach(([, { itemSize }], k) => { if (!skins.includes(k)) for (let c = 0; c < itemSize; c++) grown[k].push((grown[k][a * itemSize + c] + grown[k][b * itemSize + c]) / 2); });
      const mix = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) { const bone = grown[skins[0]][v * 4 + c]; mix.set(bone, (mix.get(bone) ?? 0) + grown[skins[1]][v * 4 + c] / 2); }
      const best = [...mix].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = best.reduce((t, [, w]) => t + w, 0);
      for (let c = 0; c < 4; c++) { grown[skins[0]].push(best[c]?.[0] ?? 0); grown[skins[1]].push((best[c]?.[1] ?? 0) / sum); }
    }
    middles.set(key, m); return m;
  };
  for (let i = 0; i < ix.length; i += 3) {
    const v = [ix[i], ix[i + 1], ix[i + 2]], m = [middle(v[0], v[1]), middle(v[1], v[2]), middle(v[2], v[0])], split = m.filter((x) => x >= 0).length;
    if (!split) { faces.push(...v); continue; }
    if (split === 3) { faces.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]); continue; }
    const k = split === 1 ? m.findIndex((x) => x >= 0) : (m.indexOf(-1) + 1) % 3, [a, b, c] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], ab = m[k];
    if (split === 1) faces.push(a, ab, c, ab, b, c); else faces.push(ab, b, m[(k + 1) % 3], a, ab, m[(k + 1) % 3], a, m[(k + 1) % 3], c);
  }
  const made = new BufferGeometry(); made.setIndex(faces);
  source.forEach(([name, a], k) => made.setAttribute(name, name === 'skinIndex' ? new BufferAttribute(new Uint16Array(grown[k]), 4) : new BufferAttribute(new Float32Array(grown[k]), a.itemSize)));
  return made;
}

/** Hand a share of a hanging point to the shins, each on its own side of the middle. */
function trailing(pairs, x, share) {
  const left = smooth(-.12, .12, x);
  return [...pairs.map(([name, w]) => [name, w * (1 - share)]), ['shin.L', share * left], ['shin.R', share * (1 - left)]];
}

function hangHem(geometry, rig, names) {
  const { position, skinIndex, skinWeight } = geometry.attributes, n = position.count, { J, index } = rig, p = new Vector3(), out = new Vector3();
  const yHip = J['thigh.L'].y, zc = J.hips.z, skin = hangSkin({ trunk: { Y: { hip: yHip }, skin: () => [['hips', 1]] }, J, spineZ: () => zc });
  const joints = LEG.map((name) => J[name]), si = skinIndex.clone(), sw = skinWeight.clone(), hg = new Float32Array(n * 4), shoe = new Uint8Array(n);
  let hanging = 0;
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(position, i); if (p.y >= yHip) continue;
    const old = new Map(); let foot = 0, body = 0;
    for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k), b = skinIndex.getComponent(i, k); if (!w) continue; old.set(b, (old.get(b) ?? 0) + w); if (FOOT.test(names[b])) foot += w; if (BODY.test(names[b])) body += w; }
    if (body < .5) continue; // a hand hanging beside the hip
    let next = new Map();
    if (foot > .5) { shoe[i] = 1; for (const [b, w] of old) if (FOOT.test(names[b])) next.set(b, w); }
    else {
      out.set(p.x, 0, p.z - zc); if (out.length() < .02) out.set(0, 0, p.z >= zc ? 1 : -1); out.normalize();
      const take = smooth(yHip, yHip - .12, p.y);
      for (const [b, w] of old) if (!FOOT.test(names[b])) next.set(b, w * (1 - take));
      // Behind, a calf kicked up in a run carries the cloth that lies on it.
      const trail = .4 * smooth(0, -.8, out.z) * smooth(J['shin.L'].y + .1, J['shin.L'].y - .2, p.y);
      for (const [name, w] of trailing(skin(p), p.x, trail)) next.set(index[name], (next.get(index[name]) ?? 0) + w * take);
      hg.set([out.x * take, 0, out.z * take, kept(clearanceOf(p, out, joints, RADII))], i * 4); hanging++;
    }
    const best = [...next].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0);
    for (let k = 0; k < 4; k++) { si.setComponent(i, k, best[k]?.[0] ?? 0); sw.setComponent(i, k, (best[k]?.[1] ?? 0) / sum); }
  }
  if (!hanging) return null;
  const made = new BufferGeometry(); for (const [name, a] of Object.entries(geometry.attributes)) made.setAttribute(name, a);
  made.setAttribute('skinIndex', si); made.setAttribute('skinWeight', sw); made.setAttribute('hg', new BufferAttribute(hg, 4)); made.setAttribute('sv', new BufferAttribute(new Float32Array(n * 3), 3));
  // Faces that joined hem and shoe go.
  const source = geometry.index.array, faces = [];
  for (let i = 0; i < source.length; i += 3) { const s = shoe[source[i]] + shoe[source[i + 1]] + shoe[source[i + 2]]; if (s === 0 || s === 3) faces.push(source[i], source[i + 1], source[i + 2]); }
  made.setIndex(new BufferAttribute(new Uint32Array(faces), 1));
  return { geometry: made, motion: { joints: joints.flatMap((j) => [j.x, j.y, j.z]), bones: LEG.map((name) => index[name]), radii: RADII, give: GIVE } };
}

/** Both boot shafts, from just over the knee into the shoe, each carried by its shin. */
function shafts({ J, index }) {
  const position = [], normal = [], bones = [], weights = [], faces = [], v = new Vector3(), up = new Vector3(0, 1, 0), along = new Vector3();
  for (const side of ['L', 'R']) {
    const a = J[`shin.${side}`], b = J[`foot.${side}`], tube = new CylinderGeometry(.056, .046, 1, 14, 6, true), start = position.length / 3;
    along.subVectors(a, b); const length = along.length() + .1; along.normalize();
    for (let i = 0; i < tube.attributes.position.count; i++) {
      v.fromBufferAttribute(tube.attributes.position, i); const h = v.y + .5, calf = 1 + .16 * Math.sin(Math.PI * Math.min(1, h * 1.25)); // h: 0 ankle, 1 knee
      v.set(v.x * calf, 0, v.z * calf).addScaledVector(up, (h * length) - .06); v.x += b.x + along.x * v.y; v.z += b.z + along.z * v.y; v.y += b.y; position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(tube.attributes.normal, i); normal.push(v.x, v.y, v.z);
      bones.push(index[`shin.${side}`], index[`foot.${side}`], 0, 0); const ankle = .5 * smooth(.2, 0, h); weights.push(1 - ankle, ankle, 0, 0);
    }
    for (const i of tube.index.array) faces.push(start + i); tube.dispose();
  }
  const g = new BufferGeometry(); g.setIndex(faces);
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['skinWeight', weights, 4]]) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(bones), 4));
  return g;
}

/** Let a fused robe hang free on this body. Bodies without one are left alone. */
export function freeRobe(body) {
  const mesh = body.meshes.find((m) => m.isSkinnedMesh && m.material.name === 'art'), rig = mesh && rigOf({ meshes: [mesh] });
  if (!rig) return null;
  const source = mesh.geometry;
  if (!freed.has(source)) { let fine = source; for (const most of [.05, .04]) fine = refine(fine, rig.J['thigh.L'].y + .02, most); const names = mesh.skeleton.bones.map((b) => b.name.replace('.', '')); const hem = hangHem(fine, rig, names); freed.set(source, hem && { ...hem, boots: shafts(rig) }); }
  const made = freed.get(source); if (!made) return null;
  const seat = body.seated = { value: 0 }; // the saddle's word to the cloth, see mount/astride.js
  mesh.geometry = made.geometry; mesh.material.side = DoubleSide;
  const before = mesh.material.onBeforeCompile, key = mesh.material.customProgramCacheKey.bind(mesh.material);
  mesh.material.onBeforeCompile = (shader, renderer) => {
    before.call(mesh.material, shader, renderer); Object.assign(shader.uniforms, motionUniforms(made.motion, seat));
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${MOTION_PARS}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${MOTION_VERTEX}`);
  };
  mesh.material.customProgramCacheKey = () => `${key()}|free-robe`; mesh.material.needsUpdate = true;
  mesh.customDepthMaterial = costumeDepthMaterial(made.motion, seat);
  const boots = new SkinnedMesh(made.boots, withRim(new MeshStandardMaterial({ name: 'boot-shafts', color: '#1b1c20', roughness: .72 })));
  boots.name = 'boot-shafts'; boots.castShadow = boots.receiveShadow = true; boots.frustumCulled = false;
  boots.position.copy(mesh.position); boots.quaternion.copy(mesh.quaternion); boots.scale.copy(mesh.scale);
  mesh.parent.add(boots); boots.bind(mesh.skeleton, mesh.bindMatrix); body.meshes.push(boots);
  const dispose = body.dispose.bind(body); body.dispose = () => { boots.removeFromParent(); mesh.customDepthMaterial.dispose(); dispose(); };
  return boots;
}
