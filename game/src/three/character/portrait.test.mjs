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

test('brow and jaw follow the attack and release independently on the live material', async () => {
  const id = 'oath-09-sorcerer', gltf = await rig(id);
  const body = new BodyFactory().createGltf(gltf, {kind:'player', oath:'oath-09', cls:'sorcerer'}, new Group());
  fitHeroSurfaces(body, '/characters/'+id+'.glb', undefined, false, false);
  const graph = installAnimGraph(body,gltf,{kind:'player',identity:id,quality:'high'});
  const { portraitTension: { value } } = compile(body.meshes.find(m => m.material.name === id).material).uniforms;
  graph.poseFace(.12, { action:'cast_release' });
  assert.ok(value.x > value.y && value.y > .2);
  for (let n = 0; n < 80; n++) graph.poseFace(.025, { state: 'loco' });
  assert.ok(value.length() < .001);
  body.dispose();
});

test('local silhouette locks follow the head, fit under gear, and retire with the rig', async () => {
  const { dressCharacter } = await import('./dress.js');
  const { HAIR_ROSTER } = await import('./silhouetteHair.js');
  assert.ok(HAIR_ROSTER.length >= 5);
  for (const id of HAIR_ROSTER) {
    const gltf = await rig(id);
    for (const [local, compact] of [[true,false], [true,true], [false,false]]) {
      const body = new BodyFactory().createGltf(gltf, { kind:'player', oath:id.slice(0,7), cls:id.slice(8) }, new Group());
      const count = body.meshes.length;
      dressCharacter(body, './assets/characters/'+id+'.glb', { local, compact });
      const hair = body.silhouetteHair;
      if (!local) {
        assert.equal(hair, undefined);
        body.dispose();
        continue;
      }
      await body.surfaceReady;
      const graph = installAnimGraph(body, gltf, {kind:'player', identity:id, quality:'high'});
      assert.equal(body.meshes.length, count + 1);
      assert.equal(hair.parent, body.sockets.head);
      // A lock that stands off the painted head reads as wire.
      const painted = gltf.scene.getObjectByProperty('isSkinnedMesh', true), i = painted.skeleton.bones.findIndex(b => b.name === body.sockets.head.name);
      const toHead = painted.skeleton.boneInverses[i].clone().multiply(painted.bindMatrix), skin = painted.geometry.attributes.position, near = [];
      for (let v = 0; v < skin.count; v++) { const q = new Vector3().fromBufferAttribute(skin, v).applyMatrix4(toHead); if (q.length() < .4) near.push(q); }
      let stray = 0; const at = new Vector3(), locks = hair.geometry.attributes.position;
      for (let v = 0; v < locks.count; v += 7) { at.fromBufferAttribute(locks, v); let d = 1; for (const q of near) d = Math.min(d, q.distanceTo(at)); stray = Math.max(stray, d); }
      if (process.env.STRAY) console.log('STRAY', id, compact, stray.toFixed(3));
      assert.ok(stray < .04, `${id}: a lock stands ${(stray * 1000).toFixed(0)} mm off the head`);
      assert.ok(hair.userData.noShadow);
      assert.ok(hair.geometry.index.count / 3 <= (compact ? 1500 : 5800), `${id} compact=${compact} tris=${hair.geometry.index.count / 3}`);
      assert.ok(hair.geometry.attributes.aStrand && hair.geometry.attributes.uv, `${id} missing strand/uv attributes`);
      const hairShader = compile(hair.material);
      assert.match(hairShader.vertexShader, /attribute vec4 aStrand/);
      assert.match(hairShader.vertexShader, /uHairTime/);
      assert.match(hairShader.fragmentShader, /spec1/);
      assert.match(hairShader.fragmentShader, /transRim/);
      body.garments.update(.04, { x: 4, z: -2 }, false);
      assert.ok(hairShader.uniforms.uHairTime.value > 0 && hairShader.uniforms.uMotion.value === 1);
      body.garments.update(.04, { x: 4, z: -2 }, true);
      assert.equal(hairShader.uniforms.uMotion.value, 0);
      const shader = compile(body.meshes[0].material);
      assert.equal(shader.fragmentShader.includes('float twill'), !compact);
      assert.equal(shader.fragmentShader.includes('foldValley'), !compact);
      assert.equal(shader.fragmentShader.includes('uniform sampler2D gdFoldH'), !compact);
      if (portraits[id]) {
        assert.equal(shader.uniforms.portraitCrop.value > -.1, ['oath-01-ninja', 'oath-05-ninja', 'oath-08-ninja'].includes(id));
        assert.match(shader.fragmentShader, /upperLidShade/);
        assert.match(shader.fragmentShader, /glint2/);
        assert.match(shader.fragmentShader, /causticArc/);
        assert.match(shader.fragmentShader, /terminator/);
      }
      const lock = new Vector3(), skull = new Vector3();
      graph.playAnim('cast_release');
      for (let i = 0; i < 10; i++) {
        graph.update(.04);
        body.root.updateMatrixWorld(true);
        hair.parent.getWorldPosition(skull);
        const positions = hair.geometry.attributes.position;
        for (let j = 0; j < positions.count; j += 19) {
          hair.localToWorld(lock.fromBufferAttribute(positions, j));
          assert.ok(lock.distanceTo(skull) < .34, id+' detached from head');
        }
      }
      const helmet = body.coverHair(), mask = body.coverHair();
      helmet(); helmet();
      assert.equal(hair.visible, false);
      mask();
      assert.equal(hair.visible, true);
      body.setFade(.46);
      assert.equal(hair.material.opacity, .46);
      let releases = 0;
      hair.geometry.addEventListener('dispose', () => releases++);
      body.dispose();
      assert.equal(releases, 1);
    }
  }
});
