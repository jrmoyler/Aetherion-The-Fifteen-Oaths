// Bakes the figures that ultimates raise (doubles, echoes, the crystal choir) out of the game's own heroes: a hero is
// posed by one of its clips, skinned once, welded and simplified, and written as a small module the kit can build
// without waiting for a download.
//   npm i meshoptimizer --prefix DIR ; node tools/ultimates/figures.mjs DIR   (writes game/src/three/ultimates/figures.generated.js)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const root = new URL('../../', import.meta.url), need = createRequire(new URL('game/package.json', root));
const THREE = await import(pathToFileURL(need.resolve('three')).href.replace('three.cjs', 'three.module.js'));
const { GLTFLoader } = await import(new URL('game/node_modules/three/examples/jsm/loaders/GLTFLoader.js', root));
const { MeshoptSimplifier } = await import(pathToFileURL(createRequire(`${process.argv[2]}/x.js`).resolve('meshoptimizer')).href);
await MeshoptSimplifier.ready;
const FIGURES = [ // name, hero, clip, moment (0..1), triangles
  ['duelist', 'oath-13-ninja', 'attack_1', .4, 1500], ['figure', 'oath-05-sorcerer', 'cast_buff', .45, 1300],
];
const only = process.argv[3]?.split(','); globalThis.self ??= globalThis;
function bare(file) { // the hero without its pictures: only shape, skeleton and clips are wanted
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); delete j.textures; delete j.images; delete j.materials; delete j.samplers; delete j.extensionsUsed; delete j.extensionsRequired;
  for (const m of j.meshes) for (const p of m.primitives) delete p.material;
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]); const rest = b.subarray(20 + n), head = Buffer.alloc(20); b.copy(head, 0, 0, 20); head.writeUInt32LE(20 + t.length + rest.length, 8); head.writeUInt32LE(t.length, 12);
  const all = Buffer.concat([head, t, rest]); return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}
const out = [];
for (const [name, hero, clip, moment, tris] of FIGURES) {
  const g = await new Promise((ok, no) => new GLTFLoader().parse(bare(new URL(`game/public/assets/characters/${hero}.glb`, root)), '', ok, no));
  const mixer = new THREE.AnimationMixer(g.scene), a = g.animations.find((c) => c.name === clip); mixer.clipAction(a).play(); mixer.setTime(a.duration * moment); g.scene.updateMatrixWorld(true);
  const pos = [], idx = [], v = new THREE.Vector3(), seen = new Map(); let hand = null;
  g.scene.traverse((o) => { if (o.name === 'sockethandR') hand = o; if (!o.isSkinnedMesh) return; o.skeleton.update(); const at = [], P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const key = `${Math.round(v.x * 2500)},${Math.round(v.y * 2500)},${Math.round(v.z * 2500)}`; if (!seen.has(key)) { seen.set(key, pos.length / 3); pos.push(v.x, v.y, v.z); } at.push(seen.get(key)); }
    const I = o.geometry.index; for (let i = 0; i < I.count; i += 3) { const t = [at[I.getX(i)], at[I.getX(i + 1)], at[I.getX(i + 2)]]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) idx.push(...t); } });
  const P = new Float32Array(pos), [I, err] = MeshoptSimplifier.simplifySloppy ? MeshoptSimplifier.simplify(new Uint32Array(idx), P, 3, tris * 3, 1, ['Prune', 'Permissive']) : [];
  const used = new Map(), p2 = []; const i2 = [...I].map((i) => { if (!used.has(i)) { used.set(i, p2.length / 3); p2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return used.get(i); });
  const low = Math.min(...p2.filter((_, i) => i % 3 === 1)); const q = new Int16Array(p2.map((x, i) => Math.round((x - (i % 3 === 1 ? low : 0)) * 8000)));
  const m = hand ? hand.matrixWorld.clone().premultiply(new THREE.Matrix4().makeTranslation(0, -low, 0)) : null;
  console.log(name, 'tris', i2.length / 3, 'verts', q.length / 3, 'error', err.toFixed(4), 'hand', hand?.name, m && [...m.elements].map((x) => +x.toFixed(2)).join(' '), 'height', Math.max(...q) / 8000);
  const b64 = (t) => Buffer.from(t.buffer, t.byteOffset, t.byteLength).toString('base64'); out.push(`  ${name}: { p: '${b64(q)}', i: '${b64(new Uint16Array(i2))}'${m ? `, hand: [${[...m.elements].map((x) => +x.toFixed(4))}]` : ''} },`);
}
writeFileSync(new URL('game/src/three/ultimates/figures.generated.js', root), `// Written by tools/ultimates/figures.mjs from the game's own heroes. Positions are 1/8000 m, little-endian.\nexport default {\n${out.join('\n')}\n};\n`);
