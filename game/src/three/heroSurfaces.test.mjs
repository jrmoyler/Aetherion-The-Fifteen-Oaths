import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshStandardMaterial, ShaderLib, SkinnedMesh, Texture, BufferGeometry } from 'three';
import { fitHeroSurfaces } from './character/heroSurfaces.js';
import { FLAT, detailPixels } from './character/heroRelief.js';
import { variantsFor } from './character/primitive-geometry.js';
import { sash } from './estateRegalia.js';
import { CREATURES, NPC_ROLES } from '../../../shared/creatures.js';
import { surfaceFor, withCreatureSkin } from './creatureSkin.js';
import { OATHS } from '../../../shared/oaths.js';

const path = './assets/characters/oath-01-ninja.glb';
function rig() {
  const m = new MeshStandardMaterial({ name: 'oath-01-ninja', map: new Texture(), roughness: .82 });
  return { meshes: [new SkinnedMesh(undefined, m)], m };
}
function compile(m) {
  const shader = { ...ShaderLib.standard, uniforms: {} };
  m.onBeforeCompile(shader);
  return shader;
}

test('every shipped hero has its own compact mask aligned to the painted material', () => {
  const assets = new URL('../../public/assets/characters/', import.meta.url);
  const masks = new Set(), reliefs = new Set();
  for (const oath of OATHS) for (const cls of ['ninja', 'sorcerer']) {
    const key = oath.id + '-' + cls;
    const file = readFileSync(new URL(key + '.glb', assets));
    const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
    const prim = gltf.meshes[0].primitives[0];
    assert.equal(gltf.materials[prim.material].name, key);
    assert.ok(prim.attributes.TEXCOORD_0 != null);
    const mask = readFileSync(new URL('surfaces/' + key + '.webp', assets));
    assert.equal(mask.toString('ascii', 8, 16), 'WEBPVP8 ');
    for (const offset of [26,28]) assert.equal(mask.readUInt16LE(offset) & 16383, 512);
    assert.ok(mask.byteLength < 140 * 1024);
    masks.add(mask.toString('base64'));
    const relief = readFileSync(new URL('surfaces/' + key + '-normal.webp', assets));
    assert.equal(relief.toString('ascii', 8, 16), 'WEBPVP8 ');
    for (const offset of [26,28]) assert.equal(relief.readUInt16LE(offset) & 16383, 1024);
    assert.ok(relief.byteLength < 240 * 1024, key);
    reliefs.add(relief.toString('base64'));
  }
  assert.equal(masks.size, 30);
  assert.equal(reliefs.size, 30);
});

test('local and nearby desktop players share a mask and a relief map until the last material is released', async () => {
  const a = rig(), b = rig(), wet = { value: .4 }, mask = new Texture(), relief = new Texture();
  const loads = [];
  let releases = 0, flattened = 0;
  mask.addEventListener('dispose', () => releases++);
  relief.addEventListener('dispose', () => flattened++);
  const load = url => {
    loads.push(url);
    return url.endsWith('-normal.webp') ? relief : mask;
  };
  fitHeroSurfaces(b, path, wet, false, false, load);
  assert.equal(b.surfaceReady, undefined);
  // Bound before it arrives, so that its arrival compiles nothing.
  assert.equal(b.m.normalMap, FLAT);
  const before = b.m.version;
  fitHeroSurfaces(a, path, wet, true, true, load);
  b.loadSurface();
  assert.ok(await b.surfaceReady);
  assert.deepEqual(loads, ['', '-normal'].map(s => `./assets/characters/surfaces/oath-01-ninja${s}.webp`));
  assert.equal(mask.flipY, false);
  assert.equal(relief.flipY, false);
  assert.equal(b.m.normalMap, relief);
  assert.equal(b.m.version, before);
  assert.equal(a.m.normalMap, null, 'a phone fetches no relief');
  for (const { m } of [a,b]) {
    assert.equal(m.aoMap, mask);
    assert.equal(m.roughnessMap, mask);
    assert.equal(m.metalnessMap, mask);
    assert.equal(compile(m).uniforms.costumeRain, wet);
  }
  assert.match(compile(b.m).fragmentShader, /heroDetail/);
  assert.doesNotMatch(compile(a.m).fragmentShader, /heroDetail/);
  a.m.dispose();
  assert.equal(releases, 0);
  assert.equal(b.m.aoMap, mask);
  b.m.dispose();
  assert.equal(releases, 1);
  assert.equal(flattened, 1);
});

test('the thread and grain tile repeats without a seam and leans no way on average', () => {
  const size = 64, px = detailPixels(size);
  for (let c = 0; c < 4; c++) {
    let sum = 0, inside = 0, seam = 0, spread = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = px[(y * size + x) * 4 + c], step = Math.abs(v - px[(y * size + (x + 1) % size) * 4 + c]);
      sum += v; spread = Math.max(spread, Math.abs(v - 128));
      if (x === size - 1) seam = Math.max(seam, step); else inside = Math.max(inside, step);
    }
    assert.ok(Math.abs(sum / size / size - 128) < 1.5, `channel ${c}`);
    assert.ok(spread > 20);
    assert.ok(seam <= inside);
  }
});

test('late completions retire, missing offline masks keep dry defaults, and a fresh spawn can retry', async () => {
  const stale = rig(), offline = rig(), fresh = rig(), mask = new Texture();
  let releases = 0;
  mask.addEventListener('dispose', () => releases++);
  fitHeroSurfaces(stale, path, undefined, true, false, url => url.endsWith('-normal.webp') ? new Texture() : mask);
  stale.m.dispose();
  assert.equal(await stale.surfaceReady, false);
  assert.equal(releases, 1);
  fitHeroSurfaces(offline, path, undefined, true, false, () => { throw Error('offline'); });
  assert.equal(await offline.surfaceReady, false);
  assert.deepEqual([...offline.m.aoMap.image.data], [255,209,0,255]);
  fitHeroSurfaces(fresh, path, undefined, true, false, () => new Texture());
  assert.ok(await fresh.surfaceReady);
  offline.m.dispose();
  fresh.m.dispose();
});

test('compact remotes never stream a mask and existing authored channels are preserved', async () => {
  let loads = 0;
  const remote = rig(), authored = rig(), normal = new Texture();
  authored.m.normalMap = normal;
  fitHeroSurfaces(remote, path, {}, false, true, () => loads++);
  fitHeroSurfaces(authored, path, {}, true, true, () => loads++);
  await Promise.resolve();
  assert.equal(loads, 0);
  assert.equal(remote.loadSurface, undefined);
  assert.equal(remote.m.roughness, .82);
  assert.equal(authored.m.normalMap, normal);
  assert.equal(authored.m.aoMap, null);
});

test('desktop hero surfaces bind shared detail tile, multi-class PBR hooks and Oath accent cleanly', async () => {
  const { detailUsers } = await import('./char-material-detail.js');
  const before = detailUsers();
  const desk = rig(), mobile = rig();
  fitHeroSurfaces(desk, path, undefined, false, false, () => new Texture());
  fitHeroSurfaces(mobile, path, undefined, true, true, () => new Texture());
  assert.equal(detailUsers(), before + 1, 'only !compact binds cmDetailTex');
  const ds = compile(desk.m), ms = compile(mobile.m);
  assert.ok(ds.uniforms.cmDetailTex?.value, 'desktop binds cmDetailTex');
  assert.equal(ms.uniforms.cmDetailTex, undefined, 'compact omits cmDetailTex');
  assert.match(ds.fragmentShader, /damascus/);
  assert.match(ds.fragmentShader, /lacMask/);
  assert.match(ds.fragmentShader, /leatherW/);
  assert.match(ds.fragmentShader, /hsSkinMask/);
  assert.equal(ds.uniforms.hsOathAccent.value.getHexString(), OATHS[0].accent.slice(1).toLowerCase());
  desk.m.dispose();
  mobile.m.dispose();
  assert.equal(detailUsers(), before, 'shared detail texture ref count returns to baseline');
});

test('roles share woven PBR tiles and have different cloth cuts', () => {
  const meshes = NPC_ROLES.map(role => sash('#af7045', role).mesh);
  assert.equal(new Set(meshes.map(m => m.geometry.attributes.position.count)).size, NPC_ROLES.length);
  for (const { material } of meshes) {
    assert.equal(material.map, meshes[0].material.map);
    assert.ok(material.normalMap && material.roughnessMap);
    assert.equal(compile(material).uniforms.costumeRain.value, 0);
  }
});

test('species vary their marks and fur length without sharing the first coat length', () => {
  const seeds = new Set();
  for (const creature of CREATURES) {
    const surface = surfaceFor(creature.archetype, 'body');
    const long = creature.archetype === 'stag' ? .6 : .85;
    const m = withCreatureSkin(new MeshStandardMaterial(), surface, { creature, long });
    const shader = compile(m);
    assert.equal(shader.uniforms.crLong.value, long);
    assert.doesNotMatch(shader.fragmentShader, /#define CR_LONG/);
    seeds.add(Math.fround(shader.uniforms.crSeed.value));
  }
  assert.equal(seeds.size, CREATURES.length);
});

test('eviction of a mobile source retires derived geometries exactly once', () => {
  const cache = new WeakMap(), source = new BufferGeometry(), g = new BufferGeometry();
  let releases = 0;
  g.addEventListener('dispose', () => releases++);
  variantsFor(cache, source).set('groom', g);
  assert.equal(variantsFor(cache, source).get('groom'), g);
  source.dispose();
  source.dispose();
  assert.equal(releases, 1);
  assert.equal(cache.has(source), false);
});
