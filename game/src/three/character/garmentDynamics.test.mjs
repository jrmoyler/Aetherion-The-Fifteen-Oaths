import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AnimationMixer, Quaternion, ShaderLib, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { wearSheet } from './sheets/wear.js';
import { garmentDynamics } from './garmentDynamics.js';

async function load(key) {
  globalThis.self ??= globalThis;
  globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
  const bytes = await readFile(new URL('../../../public/assets/characters/' + key + '.glb', import.meta.url));
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

function actor(gltf) {
  const root = clone(gltf.scene), meshes = [];
  root.traverse(m => {
    if (!m.isSkinnedMesh) return;
    m.material = m.material.clone();
    meshes.push(m);
  });
  return { root, meshes, animator: {}, dispose() {} };
}

function compile(mesh, depth = false) {
  const shader = { ...(depth ? ShaderLib.depth : ShaderLib.standard), uniforms: {} };
  (depth ? mesh.customDepthMaterial : mesh.material).onBeforeCompile(shader);
  return shader;
}

test('all thirty oath rigs move both sleeves, trunk and lower cloth while preserving hands, faces, boots and skinning', async () => {
  for (let i = 1; i <= 15; i++) for (const cls of ['ninja', 'sorcerer']) {
    const name = 'oath-' + String(i).padStart(2, '0') + '-' + cls;
    const body = actor(await load(name)), mesh = body.meshes.find(m => m.material.name === name);
    const g = mesh.geometry, source = g.attributes.position.array.slice();
    const cloth = garmentDynamics(body), counts = cloth.stats.panels;
    assert.ok(counts[0] && counts[1] && counts[2] && ((counts[3] && counts[4]) || counts[5]), name + ' ' + counts);
    const names = mesh.skeleton.bones.map(b => b.name);
    if (names.some(n => /^(robe|panel)_/.test(n))) assert.ok(counts[5] > 0, name + ' missing hem');
    const { position, skinIndex, skinWeight, gdOut, gdUv } = g.attributes;
    let cuffs = 0;
    const hard = mesh.skeleton.bones.map(b => /^(head|neck|hand|thumb|finger|foot|toe|beard|hair)/.test(b.name));
    for (let j = 0; j < position.count; j++) {
      let rigid = 0;
      for (let k = 0; k < 4; k++) if (hard[skinIndex.getComponent(j,k)]) rigid += skinWeight.getComponent(j,k);
      if (/^cuff/.test(names[skinIndex.getX(j)]) && (gdOut.getX(j) || gdOut.getY(j) || gdOut.getZ(j))) cuffs++;
      if (rigid > .4) assert.equal(Math.abs(gdOut.getX(j)) + Math.abs(gdOut.getY(j)) + Math.abs(gdOut.getZ(j)), 0);
      assert.ok(gdUv.getX(j) >= 0 && gdUv.getX(j) < 4 && gdUv.getY(j) >= 0 && gdUv.getY(j) < 29);
    }
    if (names.some(n => /^cuff/.test(n))) assert.ok(cuffs > 0, name + ' missing cuffs');
    cloth.update(1/60);
    cloth.update(1/60, { x: 6, z: 2 });
    const { gdCage } = compile(mesh).uniforms;
    counts.forEach((n, panel) => {
      if (n) assert.ok(gdCage.value.subarray(panel*60, panel*60+60).some(Boolean), name + ' panel ' + panel);
    });
    assert.deepEqual(position.array, source);
    cloth.dispose();
  }
});

test('run, roll, cast and turn without changing shared geometry or a second actor’s physical state', async () => {
  const gltf = await load('oath-13-sorcerer');
  const body = actor(gltf), mesh = body.meshes[0], other = actor(gltf);
  const before = mesh.material.onBeforeCompile, cloth = garmentDynamics(body), copy = garmentDynamics(other, { compact: true });
  assert.equal(mesh.geometry, other.meshes[0].geometry);
  const colour = compile(mesh), depth = compile(mesh, true), second = compile(other.meshes[0]);
  assert.equal(colour.uniforms.gdCage, depth.uniforms.gdCage);
  assert.notEqual(colour.uniforms.gdCage, second.uniforms.gdCage);
  assert.match(colour.fragmentShader, /uniform sampler2D gdFold/);
  assert.doesNotMatch(second.fragmentShader, /uniform sampler2D gdFold/);
  assert.doesNotMatch(depth.fragmentShader, /gdFold/);
  for (const pass of [colour, depth]) {
    assert.match(pass.vertexShader, /transformed \+= gdOffset;[\s\S]*#include <skinning_vertex>/);
  }
  const mixer = new AnimationMixer(body.root), cage = colour.uniforms.gdCage.value;
  let peak = 0;
  for (const action of ['run', 'dodge', 'cast_release']) {
    mixer.stopAllAction();
    mixer.clipAction(gltf.animations.find(c => c.name === action)).play();
    for (let i = 0; i < 60; i++) {
      mixer.update(1/60);
      body.root.rotation.y += .02;
      cloth.update(1/60);
      for (let n = 0; n < cage.length; n += 3) {
        const travel = Math.hypot(cage[n], cage[n+1], cage[n+2]);
        assert.ok(travel <= .08501);
        if (n % 60 < 12) assert.equal(travel, 0, 'anchored neck, shoulders and belt');
        peak = Math.max(peak, travel);
      }
    }
  }
  assert.ok(peak > .003);
  assert.ok(!second.uniforms.gdCage.value.some(Boolean));
  body.root.position.x += 30;
  cloth.update(1/60);
  assert.ok(!cage.some(Boolean), 'reset across a teleport');
  cloth.update(1/60, { x: 10 });
  assert.ok(cage.some(Boolean));
  cloth.update(0, undefined, true, Infinity);
  assert.ok(!cage.some(Boolean));
  cloth.update(1/60, { x: Infinity, z: NaN });
  cloth.update(1/60, { x: 10 });
  assert.ok(cage.some(Boolean));
  cloth.update(.75);
  assert.ok(!cage.some(Boolean));
  cloth.dispose(); copy.dispose();
  assert.equal(mesh.material.onBeforeCompile, before);
  assert.equal(mesh.customDepthMaterial, undefined);
});

test('residents preserve cloth layering, depth pass and existing rigid skin and hair', async () => {
  const gltf = await load('residents/oath-13-ninja');
  for (const role of ['warden', 'trainer', 'artisan', 'quartermaster', 'chronicler', 'oathkeeper']) {
    const body = actor(gltf);
    const { mesh } = wearSheet(body, { kind: 'npc', oath: 'oath-13', cls: 'ninja', role }, 'low');
    const old = mesh.customDepthMaterial;
    const cloth = garmentDynamics(body, { resident: true });
    assert.ok(cloth.stats.panels.length === 6 && cloth.stats.panels.every(Boolean), role + ' ' + cloth.stats.panels);
    const { gdOut, sm } = mesh.geometry.attributes, dir = new Vector3();
    for (let i = 0; i < sm.count; i++) {
      if (sm.getZ(i) >= 3.5 && sm.getZ(i) < 5.5) assert.equal(dir.fromBufferAttribute(gdOut, i).length(), 0);
    }
    for (const pass of [compile(mesh), compile(mesh, true)]) {
      assert.match(pass.vertexShader, /gdOffset;[\s\S]*#include <skinning_vertex>[\s\S]*csHang/);
    }
    cloth.dispose();
    assert.equal(mesh.customDepthMaterial, old);
    body.dispose();
  }
});

test('fixed-step gust response agrees at 30, 60 and 120 Hz, settles and switches off outside the phone budget', async () => {
  const gltf = await load('oath-09-sorcerer'), wind = { x: 3, z: -2 };
  function sample(rate, compact) {
    const body = actor(gltf), cloth = garmentDynamics(body, { compact });
    const { gdCage, gdActive } = compile(body.meshes[0]).uniforms;
    cloth.update(1/30);
    for (let i = 0; i < rate; i++) cloth.update(1/rate, wind);
    const result = gdCage.value.slice();
    assert.ok(result.some(x => Math.abs(x) > .003));
    for (let i = 0; i < 3*rate; i++) cloth.update(1/rate);
    assert.ok(gdCage.value.every(x => Math.abs(x) < .0001), 'no residual drift');
    cloth.update(1/30, wind, false, compact ? 8 : 16);
    assert.ok(gdActive.value > 0 && gdActive.value < 1);
    const steps = cloth.stats.steps;
    cloth.update(1/30, wind, false, compact ? 10 : 20);
    assert.equal(gdActive.value, 0);
    assert.equal(steps, cloth.stats.steps);
    assert.ok(gdCage.value.every(x => x === 0));
    cloth.dispose();
    return result;
  }
  const reference = sample(60, false);
  assert.deepEqual(sample(30, true), reference);
  assert.deepEqual(sample(120, false), reference);
});

test('unrecognised or incomplete rigs keep their own material and can unload safely', () => {
  for (const meshes of [[], [{ isSkinnedMesh: true, material: { name: 'oath-01-ninja' } }]]) {
    const cloth = garmentDynamics({ meshes });
    cloth.update(1/30, { x: 5 });
    assert.equal(cloth.stats.steps, 0);
    cloth.dispose();
  }
});

test('a passing knee and wrist transfer pressure to the robe while the hips stay still', async () => {
  const gltf = await load('oath-09-sorcerer');
  for (const compact of [false, true]) {
    const body = actor(gltf), cloth = garmentDynamics(body, { compact });
    const cage = compile(body.meshes[0]).uniforms.gdCage.value;
    const sleeve = cage.subarray(60, 120), belt = cage.subarray(300, 312), hem = cage.subarray(312);
    const advance = seconds => {
      for (let i = 0; i < 60*seconds; i++) {
        cloth.update(1/60);
        assert.ok(belt.every(v => v === 0));
        for (let j = 0; j < hem.length; j += 3) {
          const limit = .025 + .015*(1 + Math.floor(j/12));
          assert.ok(Math.hypot(hem[j], hem[j+1], hem[j+2]) <= limit + 1e-6);
        }
      }
    };
    // Rotate one joint only, leaving the hips and hence every robe anchor
    // motionless. With no wind, only inter-panel contact can move the hem.
    function rotate(name, angle) {
      const joint = body.root.getObjectByName(name), rest = joint.quaternion.clone();
      const q = joint.parent.getWorldQuaternion(new Quaternion());
      const axis = new Vector3(0, 0, 1).applyQuaternion(q.invert());
      joint.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis, angle));
      return () => joint.quaternion.copy(rest);
    }
    advance(.5);
    assert.ok(cage.every(x => x === 0), 'stationary bind pose');
    const lowerKnee = rotate('thighL', .2);
    advance(.2);
    assert.ok(cage[327] > .005, 'the left knee carries the adjacent panel outward');
    assert.ok(sleeve.every(x => x === 0), 'an unrelated sleeve is still');
    lowerKnee();
    advance(2);
    assert.ok(cage.every(x => Math.abs(x) < .0001), 'contact released');
    const liftArm = rotate('upperarmL', -.675);
    advance(2);
    assert.ok(sleeve.some(x => Math.abs(x) > .003), 'the sleeve rests against the flank');
    assert.ok(hem.subarray(0,12).some(x => Math.abs(x) > .003), 'the wrist brushes the skirt below the belt');
    cloth.update(0, undefined, true, Infinity);
    advance(.5);
    assert.ok(cage.every(x => x === 0), 'reopening in a close pose respects the initial fit');
    liftArm();
    advance(2);
    assert.ok(cage.every(x => Math.abs(x) < .0001));
    cloth.dispose();
  }
});
