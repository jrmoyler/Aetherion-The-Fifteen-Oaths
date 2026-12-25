import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { BufferGeometry, Float32BufferAttribute, Group, Raycaster, ShaderLib, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fitHeroSurfaces } from './heroSurfaces.js';
import { portraits } from './portrait.js';
import { smoothPortrait } from './portraitNormals.js';
import { recipeFor } from './sheets/recipes/index.js';

registerHooks({ resolve(id, ctx, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../../shared/' + id.slice(8), import.meta.url).href : id, ctx);
} });
const { BodyFactory } = await import('../models.js');
const { installAnimGraph } = await import('../anim-graph.js');

async function rig(key) {
  globalThis.self ??= globalThis;
  globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
  const bytes = await readFile(new URL('../../../public/assets/characters/' + key + '.glb', import.meta.url));
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

function compile(material) {
  const shader = { ...(material.isMeshPhysicalMaterial ? ShaderLib.physical : ShaderLib.standard), uniforms: {} };
  material.onBeforeCompile(shader);
  return shader;
}

test('both eye landmarks meet each registered rig and each actor selects its own atlas tile', async () => {
  assert.equal(Object.keys(portraits).length, 20);
  for (const [key, [sheet, x, y, z, span]] of Object.entries(portraits)) {
    assert.equal(recipeFor(key).sheet, 'reference-' + String(sheet).padStart(3,'0'));
    const { scene } = await rig(key);
    scene.updateMatrixWorld(true);
    const mesh = scene.getObjectByName(key), body = { meshes: [mesh] };
    for (const side of [-.5,.5]) {
      const origin = new Vector3((x + side * span) / 1000, y / 1000, 1);
      const hit = new Raycaster(origin, new Vector3(0,0,-1)).intersectObject(mesh)[0];
      assert.ok(hit && Math.abs(hit.point.z * 1000 - z) < 24, key);
    }
    const { map } = mesh.material;
    fitHeroSurfaces(body, '/characters/' + key + '.glb', undefined, false, false, () => Promise.reject());
    const program = mesh.material.customProgramCacheKey();
    const { uniforms } = compile(mesh.material);
    assert.equal(uniforms.portraitReady.value, 0);
    assert.deepEqual(uniforms.portraitChart.value.toArray().slice(2), [(sheet - 62) % 6, 4 - Math.floor((sheet - 62) / 6)]);
    body.loadSurface();
    assert.equal(await body.surfaceReady, false);
    assert.equal(mesh.material.map, map);
    assert.equal(mesh.material.customProgramCacheKey(), program);
    mesh.material.dispose();
  }
});

test('a seam shares lighting without welding UVs, sharp edges or the GLB buffers', () => {
  const source = new BufferGeometry().setIndex([0,1,2]);
  source.setAttribute('position', new Float32BufferAttribute(new Float32Array(9), 3));
  source.setAttribute('normal', new Float32BufferAttribute([0,0,1, 0,.6,.8, 1,0,0], 3));
  source.setAttribute('uv', new Float32BufferAttribute([0,0, .4,.6, 1,0], 2));
  const fixed = smoothPortrait(source);
  assert.equal(fixed, smoothPortrait(source));
  assert.equal(fixed.attributes.uv, source.attributes.uv);
  assert.equal(source.attributes.normal.getY(0), 0);
  assert.ok(fixed.attributes.normal.getY(0) > .3);
  assert.equal(fixed.attributes.normal.getY(0), fixed.attributes.normal.getY(1));
  assert.equal(fixed.attributes.normal.getX(2), 1);
  let retired = 0;
  fixed.addEventListener('dispose', () => retired++);
  source.dispose();
  assert.equal(retired, 1);
});

test('resident eye motion survives graph installation and stays local to each resident', async () => {
  const gltf = await rig('residents/oath-12-sorcerer');
  const factory = new BodyFactory({ quality: { name: 'low' } });
  const spawn = identity => factory.createGltf(gltf, { kind:'npc', oath:'oath-12', cls:'sorcerer', role:'artisan', noWeapon:true, identity }, new Group());
  const a = spawn('a'), b = spawn('b');
  const eyes = body => body.groom.meshes.filter(m => m.material.name === 'eye');
  const [left,right] = eyes(a);
  const gaze = mesh => compile(mesh.material).uniforms.csGaze.value;
  assert.equal(gaze(left), gaze(right));
  assert.notEqual(gaze(left), gaze(eyes(b)[0]));
  a.animator.update(1/60);
  assert.ok(gaze(left).length() > 0);
  const graph = installAnimGraph(a, gltf, { kind: 'npc', role: 'artisan', quality: 'low' });
  let shut = 0, open = 0;
  for (let i = 0; i < 540; i++) {
    graph.update(1/60);
    assert.equal(left.scale.y, right.scale.y);
    if (left.scale.y < .04) shut++;
    if (left.scale.y === 1) open++;
  }
  assert.ok(shut >= 2 && open > 450);
  assert.equal(gaze(eyes(b)[0]).length(), 0);
  a.dispose();
  b.dispose();
});

test('registered heroes blink on their own clock and settle their gaze through the graph', async () => {
  const id = 'oath-03-sorcerer', gltf = await rig(id);
  const body = new BodyFactory().createGltf(gltf,{kind:'player',oath:'oath-03',cls:'sorcerer'},new Group());
  fitHeroSurfaces(body,'/characters/'+id+'.glb',undefined,false,false);
  const graph = installAnimGraph(body,gltf,{kind:'player',identity:id,quality:'high'});
  const material = body.meshes.find(m=>m.material.name===id).material;
  const {portraitBlink,portraitGaze} = compile(material).uniforms;
  let shut = 0, open = 0;
  for (let i=0;i<540;i++) {
    graph.update(1/60);
    if (portraitBlink.value > .92) shut++;
    if (!portraitBlink.value) open++;
  }
  assert.ok(shut>=2 && open>450);
  assert.ok(portraitGaze.value.length()>0);
  graph.setState('dead'); graph.update(1/60);
  assert.equal(portraitBlink.value,1);
  assert.equal(portraitGaze.value.length(),0);
  body.dispose();
});
