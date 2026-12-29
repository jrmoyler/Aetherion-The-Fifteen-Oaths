import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimGraph } from './anim-graph.js';
import { creatureClips } from './creature-motion.js';
import { CREATURES, NPC_ROLES } from '../../../shared/creatures.js';

globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
const assets = new URL('../../public/assets/', import.meta.url);
async function load(path) {
  const data = await readFile(new URL(path + '.glb', assets));
  return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
}

function peakAngle(track) {
  const a = new Quaternion(), b = new Quaternion();
  let peak = 0;
  for (let i = 1; i < track.times.length; i++) {
    a.fromArray(track.values, (i - 1) * 4);
    b.fromArray(track.values, i * 4);
    peak = Math.max(peak, a.angleTo(b));
  }
  return peak;
}

test('the stag gallop loses the knee pop without changing attack contacts or source keys', async () => {
  const { animations } = await load('creatures/stag');
  const shin = clips => clips.find(c => c.name === 'run').tracks.find(t => t.name === 'shin_R.quaternion');
  const original = shin(animations).values.slice();
  const filtered = creatureClips(animations);
  assert.equal(filtered, creatureClips(animations));
  assert.deepEqual(original, shin(animations).values);
  assert.equal(filtered.find(c => c.name === 'attack'), animations.find(c => c.name === 'attack'));
  assert.ok(peakAngle(shin(filtered)) < .7 * peakAngle(shin(animations)));
  const keys = shin(filtered).values;
  assert.deepEqual(keys.slice(0, 4), keys.slice(-4));
});

test('every creature GLB binds its family rig, runs, strikes, settles and dies on a slope', async () => {
  const manifest = JSON.parse(await readFile(new URL('creatures/manifest.json', assets), 'utf8'));
  for (const { id, archetype, oath } of manifest) {
    const gltf = await load('creatures/' + id);
    const creature = CREATURES.find(c => c.archetype === archetype && (!oath || c.oath === oath));
    const graph = new AnimGraph(gltf.scene, gltf, { kind: 'mob', creature, ground: x => x * .12 });
    graph.baseY = 0;
    const motion = graph.denizen;
    assert.equal(motion.family, archetype);
    assert.ok(motion.gait.run > motion.gait.walk);
    const feet = { spider: 8, hound: 4, drake: 4, stag: 4, boar: 4, raptor: 2 };
    assert.equal(motion.legs.length, feet[archetype] ?? 0, id);
    const tick = n => {
      for (let i = 0; i < n; i++) {
        graph.update(1 / 30);
        for (const b of graph.rig.bones.values()) {
          assert.ok(Math.abs(b.quaternion.lengthSq() - 1) < .0001 && Number.isFinite(b.position.lengthSq()), id);
        }
      }
    };
    tick(8);
    if (motion.legs.length) assert.ok(motion.legs.some(l => Math.abs(l.offset) > .002), id);
    graph.speed = motion.gait.run;
    tick(12);
    assert.ok(graph.locoW.run > .95, id);
    graph.playAnim('attack');
    const { contact, dur } = graph.strikeLunge('attack');
    assert.ok(contact > .35 * dur && contact < .5 * dur);
    tick(Math.round(contact * 30));
    assert.equal(graph.action, 'attack', id);
    graph.speed = 0;
    tick(Math.ceil(dur * 30));
    assert.equal(graph.slots.length, 0);
    graph.setState('dead');
    tick(6);
    assert.equal(graph.baseKey, 'dead');
    graph.dispose();
  }
});

test('all six NPC greetings have distinct support-arm poses, aim and return to idle', async () => {
  const lifts = new Set();
  for (const role of NPC_ROLES) {
    const cls = ['oathkeeper', 'chronicler', 'artisan'].includes(role) ? 'sorcerer' : 'ninja';
    const gltf = await load('characters/oath-01-' + cls);
    const graph = new AnimGraph(gltf.scene, gltf, { kind: 'npc', role });
    graph.lookAt = new Vector3(.7, 1.7, 1.5);
    const move = graph.playAnim('interact');
    for (let i = 0; i < 15; i++) graph.update(move.dur / 30);
    const forearm = graph.rig.get('forearmL');
    const base = graph.proc.rest.find(r => r.b === forearm);
    lifts.add(base.q.angleTo(forearm.quaternion).toFixed(2));
    assert.ok(graph.proc.look.w > .1);
    for (let i = 0; i < 40; i++) graph.update(move.dur / 30);
    assert.equal(graph.slots.length, 0);
    assert.ok(base.q.angleTo(forearm.quaternion) < .13);
    graph.dispose();
  }
  assert.equal(lifts.size, NPC_ROLES.length);
});

test('each boss has a bound secondary beat on its actual archetype without moving the actor root', async () => {
  const manifest = JSON.parse(await readFile(new URL('creatures/manifest.json', assets), 'utf8'));
  const bosses = CREATURES.filter(c => c.role === 'boss');
  assert.equal(bosses.length, 15);
  for (const [creature, sculpt] of bosses.flatMap(b => [[b, false], [b, true]])) {
    const exact = creature.archetype + '-' + creature.oath;
    const gltf = await load('creatures/' + (sculpt ? 'bosses/' + creature.id : manifest.some(m => m.id === exact) ? exact : creature.archetype));
    const graph = new AnimGraph(gltf.scene, gltf, { kind: 'mob', creature, quality: 'low' });
    const { accents } = graph.denizen;
    const material = { emissiveIntensity: .64 };
    graph.strikeLights = [{ material, idle: .64 }];
    assert.ok(accents.length >= 2, creature.id);
    const root = gltf.scene.position.clone();
    graph.playAnim('attack');
    graph.update(graph.strikeLunge('attack').contact);
    for (const { bone } of accents) {
      const base = graph.proc.rest.find(r => r.b === bone);
      assert.ok(base.q.angleTo(bone.quaternion) > .02, creature.id + ' ' + bone.name);
    }
    assert.deepEqual(gltf.scene.position, root);
    assert.ok(material.emissiveIntensity > 1.5);
    graph.update(graph.clips.get('attack').duration);
    assert.equal(material.emissiveIntensity, .64);
    graph.dispose();
  }
});

test('serpent keeps its animated tail near the floor instead of sagging under spring gravity', async () => {
  const gltf = await load('creatures/serpent');
  const graph = new AnimGraph(gltf.scene, gltf, { kind: 'mob', creature: { archetype: 'serpent' } });
  const v = new Vector3();
  for (let i = 0; i < 60; i++) {
    graph.update(1 / 30);
    assert.ok(graph.rig.get('tail7').getWorldPosition(v).y > 0);
  }
  graph.dispose();
});

test('heavy overhead attacks keep the wrists apart through windup and impact', async () => {
  for (const archetype of ['golem','treant','construct']) {
    const gltf = await load('creatures/' + archetype);
    gltf.scene.rotation.y = .86;
    gltf.scene.scale.setScalar(2.4);
    const graph = new AnimGraph(gltf.scene, gltf, { kind:'mob', creature:{ archetype } });
    const span = name => graph.rig.get(name+'L').getWorldPosition(new Vector3())
      .distanceTo(graph.rig.get(name+'R').getWorldPosition(new Vector3()));
    const action = graph.playAnim('attack');
    for (let i=0;i<48;i++) {
      graph.update(action.dur / 48);
      assert.ok(span('hand') > .56 * span('upperarm'), archetype + ' sample ' + i);
    }
    graph.dispose();
  }
});

/** Heights of the visible skin: the lowest and middle vertex, the top, and the share sunk more than a tenth of a metre. */
function lie(scene, k = 1) {
  const y = [], v = new Vector3(); scene.updateMatrixWorld(true);
  scene.traverse((mesh) => { if (mesh.isSkinnedMesh) for (let i = 0; i < mesh.geometry.attributes.position.count; i += 7) y.push(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y / k); });
  y.sort((p, q) => p - q); return { low: y[0], middle: y[y.length >> 1], top: y.at(-1), sunk: y.filter((h) => h < -.1).length / y.length };
}

test('a dead serpent lies along the floor, turned and scaled', async () => {
  const gltf = await load('creatures/serpent');
  gltf.scene.rotation.y = 1.1; gltf.scene.scale.setScalar(2);
  const graph = new AnimGraph(gltf.scene, gltf, { kind: 'mob', creature: { archetype: 'serpent' }, ground: () => 0 });
  graph.baseY = 0; graph.update(1 / 30); const standing = lie(gltf.scene, 2), y = () => graph.rig.get('head').getWorldPosition(new Vector3()).y;
  graph.setState('dead'); let last = y(), step = 0;
  for (let i = 0; i < 70; i++) { graph.update(1 / 30); step = Math.max(step, Math.abs(y() - last)); last = y(); }
  assert.ok(step < .5, 'no one-frame drop');
  const dead = lie(gltf.scene, 2); assert.ok(dead.middle < .55 * standing.middle && dead.top < .75 * standing.top && dead.low > -.1, JSON.stringify([standing, dead]));
  graph.dispose();
});

test('a hunting pack plants its paws: the legs reach farther than the clip at chase speed', async () => {
  const sweep = async speed => {
    const gltf = await load('creatures/hound');
    const graph = new AnimGraph(gltf.scene, gltf, { kind: 'mob', creature: { archetype: 'hound' }, ground: () => 0 });
    graph.baseY = 0; graph.speed = speed;
    let low = 9, high = -9; const v = new Vector3();
    for (let i = 0; i < 90; i++) { graph.update(1 / 60); if (i < 40) continue; graph.rig.get('htoeL').getWorldPosition(v); low = Math.min(low, v.z); high = Math.max(high, v.z); }
    graph.dispose();
    return high - low;
  };
  assert.ok(await sweep(6.15) > 1.15 * await sweep(2.4));
});

test('fallen giants and drakes come to rest on the ground without a snap', async () => {
  for (const [archetype, joints] of [['golem', ['forearmL', 'handL', 'handR']], ['treant', ['handL', 'handR']], ['construct', ['handL', 'handR']], ['drake', ['wing2L', 'wing2R', 'fing2L', 'fing2R']]]) {
    const gltf = await load('creatures/' + archetype);
    const graph = new AnimGraph(gltf.scene, gltf, { kind: 'mob', creature: { archetype }, ground: () => 0 });
    graph.baseY = 0; graph.update(1 / 30); const standing = lie(gltf.scene); graph.setState('dead');
    const at = name => graph.rig.get(name).getWorldPosition(new Vector3());
    const last = joints.map(at);
    for (let i = 0; i < 70; i++) {
      graph.update(1 / 30);
      joints.forEach((name, k) => { const now = at(name); assert.ok(now.distanceTo(last[k]) < .6, archetype + ' ' + name + ' ' + now.distanceTo(last[k])); last[k] = now; });
    }
    // The body itself, not its joints, which lie as deep inside it as it is thick.
    const dead = lie(gltf.scene); assert.ok(dead.middle < .56 * standing.middle && dead.top < .6 * standing.top && dead.sunk < .06, archetype + JSON.stringify([standing, dead]));
    graph.dispose();
  }
});
