import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AnimationMixer, ShaderLib, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { shapeCreature } from './creatureForm.js';
import { fitCoat, fitEyes } from './wildlife.js';

// The bare animal rigs the sculpted cast is fitted to (tools/creatures/bosses/kin.py): what wears this coat.
// Keep the original rig, skinning, index order and bind transforms. Only skip
// image decoding, so these tests run without a DOM or a WebGL context.
async function loadRig(name) {
  const data = readFileSync(new URL('../../../tools/creatures/rigs/' + name + '.glb',import.meta.url));
  const size = data.readUInt32LE(12);
  const glb = JSON.parse(data.subarray(20,20+size));
  delete glb.images;
  delete glb.textures;
  glb.materials = glb.materials.map(({name}) => ({name}));
  const json = Buffer.from(JSON.stringify(glb));
  const output = Buffer.from(data);
  output.fill(32,20,20+size);
  output.set(json,20);
  const rig = await new GLTFLoader().parseAsync(output.buffer.slice(output.byteOffset,output.byteOffset+output.length),'');
  return () => {
    const body = { root: clone(rig.scene), meshes: [], clips: rig.animations };
    body.root.traverse(m => {
      if (!m.isSkinnedMesh) return;
      m.material = m.material.clone();
      body.meshes.push(m);
    });
    return body;
  };
}

function approach(body) {
  for (let frame=0;frame<12;frame++) body.updateCoat(1,true);
}

test('real fur and feather roots follow the skin, including inward-wound bodies', async () => {
  for (const archetype of ['hound','stag','boar','spider','raptor']) {
    const spawn = await loadRig(archetype);
    const creature = { archetype };
    const body = spawn();
    shapeCreature(body,creature);
    const hide = body.meshes.find(m => m.material.name === 'body');
    const before = hide.geometry.attributes.position.array.slice();
    fitCoat(body,creature,{value:1},false);
    const coat = body.meshes.at(-1);
    assert.equal(coat.skeleton,hide.skeleton);
    assert.equal(coat.parent,hide);
    assert.equal(coat.visible,false);
    body.updateCoat(30,true);
    assert.equal(coat.geometry.attributes.position.count,0,'distant animals skip allocation');
    body.updateCoat(2,true);
    assert.equal(coat.visible,false,'first-use generation spans updates');
    approach(body);
    assert.ok(coat.visible);
    assert.ok(coat.material.roughness < .5);
    const { position, normal, skinIndex, skinWeight } = coat.geometry.attributes;
    assert.ok(position.count > 500 && position.count < 20000,archetype);
    assert.deepEqual(hide.geometry.attributes.position.array,before);
    const tip = new Vector3(), root = new Vector3(), n = new Vector3();
    for (let i=0; i<position.count; i+=5) {
      root.fromBufferAttribute(position,i);
      tip.fromBufferAttribute(position,i+4);
      n.fromBufferAttribute(normal,i+4);
      assert.ok(tip.sub(root).dot(n) > 0,'taper projects above root');
      let total = 0;
      for (let j=0;j<4;j++) {
        const k = skinIndex.getComponent(i,j);
        assert.ok(k < coat.skeleton.bones.length);
        total += skinWeight.getComponent(i,j);
        assert.equal(skinWeight.getComponent(i,j),skinWeight.getComponent(i+4,j));
      }
      assert.ok(Math.abs(1-total)<1e-5);
    }
    const compact = spawn();
    shapeCreature(compact,creature);
    fitCoat(compact,creature,null,true);
    approach(compact);
    assert.ok(compact.meshes.at(-1).visible);
    assert.ok(compact.meshes.at(-1).geometry.attributes.position.count < position.count/2);
    body.updateCoat(1,false);
    assert.equal(coat.visible,false);
  }
});

test('skeletal instances share only immutable geometry and evict it with the source', async () => {
  const spawn = await loadRig('hound');
  function make() {
    const body = spawn();
    fitCoat(body,{archetype:'hound'});
    approach(body);
    return body.meshes.at(-1);
  }
  const a = make(), b = make();
  assert.equal(a.geometry,b.geometry);
  assert.notEqual(a.material,b.material);
  assert.notEqual(a.skeleton,b.skeleton);
  let retired = 0;
  a.geometry.addEventListener('dispose',()=>retired++);
  a.material.dispose();
  assert.equal(retired,0);
  b.parent.geometry.dispose();
  assert.equal(retired,1);
  const c = make();
  assert.notEqual(a.geometry,c.geometry);
  assert.deepEqual(a.geometry.attributes.position.array,c.geometry.attributes.position.array);
  assert.deepEqual(a.geometry.attributes.skinWeight.array,c.geometry.attributes.skinWeight.array);
});

test('eye shader targets only the anatomical joint, preserving separate glow and boss pulses', async () => {
  for (const name of ['hound','stag','boar','spider','raptor','drake','serpent']) {
    const arch = name;
    const body = (await loadRig(name))();
    const glow = body.meshes.find(m => m.material.name === 'glow');
    const m = glow.material;
    m.emissiveIntensity = 1.6;
    fitEyes(glow,arch);
    const shader = {...ShaderLib.standard,uniforms:{}};
    m.onBeforeCompile(shader);
    const eye = shader.uniforms.eyeJoint.value;
    assert.equal(glow.skeleton.bones[eye].name,arch === 'spider' ? 'hips' : 'head');
    assert.match(shader.vertexShader,/skinIndex.x-eyeJoint/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \*= mix/);
    assert.equal(m.emissiveIntensity,1.6);
    if (['drake','raptor','serpent'].includes(arch)) assert.ok(shader.uniforms.eyeSeat.value > 0);
  }
});

test('visor eye shader covers golem, construct, treant, and wraith on head joint only with < 1.9 bloom clamp', async () => {
  for (const [arch, mode] of [['golem', 0], ['construct', 1], ['treant', 2], ['wraith', 3]]) {
    const body = (await loadRig(arch))();
    const glow = body.meshes.find(m => m.material.name === 'glow');
    assert.ok(glow, `${arch} has glow mesh`);
    const m = glow.material;
    m.emissiveIntensity = 1.5;
    fitEyes(glow, arch);
    const shader = { ...ShaderLib.standard, uniforms: {} };
    m.onBeforeCompile(shader);
    const eye = shader.uniforms.eyeJoint.value;
    assert.equal(glow.skeleton.bones[eye].name, 'head', `${arch} targets head bone`);
    assert.equal(shader.uniforms.eyeMode.value, mode, `${arch} selects mode ${mode}`);
    assert.match(shader.vertexShader, /skinIndex\.x - eyeJoint/);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance \*= mix/);
    assert.match(shader.fragmentShader, /min\(totalEmissiveRadiance, vec3\(1\.82\)\)/);
    assert.equal(m.emissiveIntensity, 1.5);
    assert.match(m.customProgramCacheKey(), /\|visor1$/);
  }
});

test('wolf whiskers stay attached to the muzzle throughout the authored attack', async () => {
  const body = (await loadRig('hound'))();
  fitCoat(body, { archetype:'hound' });
  approach(body);
  const coat = body.meshes.at(-1), hide = coat.parent;
  const { position, skinWeight, skinIndex } = coat.geometry.attributes;
  const head = hide.skeleton.bones.findIndex(b => b.name === 'head');
  let whisker = -1, dorsal = 0;
  for (let i=0; i<position.count; i+=5) {
    if (position.getZ(i) > .713 && skinIndex.getX(i) === head && skinWeight.getX(i) > .99999) whisker = i;
    if (Math.abs(position.getZ(i)) < .17 && position.getY(i) > .8 &&
        position.getY(i+4) > position.getY(i)) dorsal++;
  }
  assert.ok(dorsal > 15, 'hair emerges from the back despite reversed winding');
  assert.ok(whisker >= 0);
  // A rigid head vertex and whisker root have a constant world-space offset
  // length even as the head turns, the jaw opens and the whole animal lunges.
  const skull = hide.geometry.attributes;
  let anchor = -1;
  for (let i=0; i<skull.position.count; i++) {
    if (skull.skinIndex.getX(i) === head && skull.skinWeight.getX(i) === 1) { anchor = i; break; }
  }
  assert.ok(anchor >= 0);
  const world = (mesh,i) => mesh.localToWorld(mesh.getVertexPosition(i,new Vector3()));
  const clip = body.clips.find(c => c.name === 'attack');
  const mixer = new AnimationMixer(body.root);
  mixer.clipAction(clip).play();
  let origin, distance, travelled = 0;
  for (let i=0;i<=12;i++) {
    mixer.setTime(clip.duration*i/12);
    body.root.updateMatrixWorld(true);
    const p = world(coat,whisker), delta = p.distanceTo(world(hide,anchor));
    origin ??= p;
    distance ??= delta;
    travelled = Math.max(travelled, p.distanceTo(origin));
    assert.ok(Math.abs(delta-distance)<.0001);
  }
  assert.ok(travelled > .03);
});
