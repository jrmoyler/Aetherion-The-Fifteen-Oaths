// The sculpted bodies of the fifteen Oath bosses (tools/creatures/bosses). Run: node --test src/three/creature/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { CREATURES } from '../../../../shared/creatures.js';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { MATS, measureRig } from './kit.js';
import { BUDGET } from './dress.js';
import { buildBoss } from './bosses.js';
import { patchSculpt, skinBoss } from './bossSkin.js';
import { lifeUniforms } from './surface.js';
import { clipContact, ATTACK_CONTACT } from './strike.js';

globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
const dir = new URL('../../../public/assets/creatures/', import.meta.url), bosses = CREATURES.filter((c) => c.role === 'boss');
const parse = async (name) => { const d = await readFile(new URL(name + '.glb', dir)); return new GLTFLoader().parseAsync(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), ''); };
const bodies = new Map(), body = (id) => { if (!bodies.has(id)) bodies.set(id, parse('bosses/' + id)); return bodies.get(id); };
const skinned = (gltf) => { let mesh = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((n) => { if (n.isSkinnedMesh) mesh = n; }); return mesh; };

test('every Oath boss ships a body of its own: one draw, a full set of maps, a known source', () => {
  const manifest = JSON.parse(readFileSync(new URL('bosses/manifest.json', dir))), sources = JSON.parse(readFileSync(new URL('../../../../tools/creatures/bosses/sources.json', import.meta.url)));
  assert.deepEqual(manifest.map((e) => e.id).sort(), bosses.map((c) => c.id).sort());
  assert.equal(Object.keys(sources).length, 15); for (const s of Object.values(sources)) assert.ok(s.license === 'CC0-1.0' && s.page && /^[0-9a-f]{64}$/.test(s.sha256));
  for (const { id, archetype, bytes, tris, clips } of manifest) {
    const glb = readFileSync(new URL(`bosses/${id}.glb`, dir)), doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    assert.equal(archetype, bosses.find((c) => c.id === id).archetype); assert.equal(glb.length, bytes, id); assert.ok(bytes < 2_600_000, `${id} is ${bytes} bytes`);
    assert.ok(tris > 14_000 && tris < 25_000 && doc.meshes.length === 1 && doc.meshes[0].primitives.length === 1, id);
    const [m] = doc.materials; assert.equal(m.name, 'sculpt'); assert.ok(m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture && m.occlusionTexture && m.emissiveTexture, id);
    assert.deepEqual(doc.animations.map((a) => a.name).sort(), [...clips].sort()); assert.equal(clips.length, 7);
  }
});

test('a boss body answers to every joint of its family, and strikes when the family does', async () => {
  for (const c of bosses) {
    const own = await body(c.id), kin = await parse(c.archetype), names = new Set(skinned(own).skeleton.bones.map((b) => b.name));
    for (const b of skinned(kin).skeleton.bones) assert.ok(names.has(b.name), `${c.id} lacks ${b.name}`);
    for (const clip of kin.animations) { const mine = own.animations.find((a) => a.name.toLowerCase() === clip.name.toLowerCase()); assert.ok(mine && Math.abs(mine.duration - clip.duration) < .04, `${c.id} ${clip.name}`); }
    const attack = own.animations.find((a) => a.name === 'attack'), at = clipContact(attack); assert.ok(at === null || (at > 0 && at <= attack.duration)); assert.ok(ATTACK_CONTACT[c.archetype]);
  }
});

test('a boss holds together: weights add up, nothing sinks, nothing tears away through any take', async () => {
  const v = new Vector3();
  for (const c of bosses) {
    const gltf = await body(c.id), mesh = skinned(gltf), g = mesh.geometry, w = g.attributes.skinWeight, n = g.attributes.position.count, step = Math.max(1, Math.floor(n / 900));
    for (let i = 0; i < n; i += 7) { let sum = 0; for (let k = 0; k < 4; k++) sum += w.getComponent(i, k); assert.ok(Math.abs(sum - 1) < .01, c.id); }
    const height = g.boundingBox?.max.y ?? (g.computeBoundingBox(), g.boundingBox.max.y), mixer = new AnimationMixer(gltf.scene);
    for (const clip of gltf.animations) {
      mixer.stopAllAction(); mixer.clipAction(clip).reset().play();
      for (const t of [.2, .5, .8]) {
        mixer.setTime(clip.duration * t); gltf.scene.updateMatrixWorld(true);
        for (let i = 0; i < n; i += step) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); assert.ok(v.y > -.09 * height && v.length() < 2.4 * height, `${c.id} ${clip.name} ${t}: ${v.toArray().map((x) => x.toFixed(2))}`); }
      }
    }
    mixer.stopAllAction(); mesh.skeleton.pose(); mixer.uncacheRoot(gltf.scene);
  }
});

test('what a boss grows and sheds is fitted to its own body, inside the budget', async () => {
  for (const c of bosses) {
    const gltf = await parse('bosses/' + c.id), rig = measureRig([skinned(gltf)]); assert.ok(rig?.has('hips') && rig.unit > .5, c.id);
    for (const low of [false, true]) {
      const built = buildBoss(rig, c.id, OATH_BY_ID[c.oath].element, c.tint, low), groups = new Set();
      assert.ok(built.tris > 400 && built.tris <= (low ? BUDGET.boss.low : BUDGET.boss.tris), `${c.id} ${built.tris}`);
      for (const k of MATS) { const a = built[k]?.attributes.aFx; if (a) for (let i = 0; i < a.count; i++) groups.add(a.getX(i)); if (built[k]) { const b = built[k].boundingBox; assert.ok(b.min.length() < 9 && b.max.length() < 9, `${c.id} ${k}`); built[k].dispose(); } }
      assert.ok(groups.has(1) && groups.has(2) && groups.has(3) && built.shed.length > 0, `${c.id} changes with every phase`);
    }
  }
});

test('a sculpted surface keeps its own colours: the fight only drives what glows', () => {
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <skinning_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <clipping_planes_fragment>\n#include <normal_fragment_begin>\n#include <lights_physical_fragment>' };
  patchSculpt(shader, lifeUniforms()); assert.ok(shader.fragmentShader.includes('totalEmissiveRadiance *=') && !/diffuseColor\.rgb\s*=/.test(shader.fragmentShader));
  const once = shader.fragmentShader; patchSculpt(shader, lifeUniforms()); assert.equal(shader.fragmentShader, once);
  const make = (id) => { const m = new Mesh(undefined, new MeshStandardMaterial({ name: 'sculpt' })); skinBoss([m], id, lifeUniforms()); return m.material.customProgramCacheKey(); };
  assert.equal(make('gravemass'), make('geode-titan'), 'one program serves all fifteen');
});
