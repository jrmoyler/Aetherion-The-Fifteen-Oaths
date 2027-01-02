import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, BoxGeometry } from 'three';
import { Bus } from '../core/bus.js';
import { initVFX, ELEMENT_STYLES } from './vfx.js';
import { SOURCE_ABILITY_IDS } from './source-abilities.js';

test('cosmetic effects remain bounded and never move actors', async()=>{
  const scene=new Scene();let tick;const vfx=await initVFX({scene,addUpdate(fn){tick=fn;}});
  const position=new Vector3(3,4,5), target=new Vector3(10,4,15);
  const caster={position};for(let i=0;i<90;i++)vfx.play('burst:frost',{caster,target,element:'frost'});
  assert.equal(vfx.activeCount,64);
  for(let i=0;i<90;i++)vfx.play('basic:ninja',{caster,target,element:'frost'});
  assert.ok(vfx.fxStats.trails<=8,'weapon trails come from a fixed pool');
  tick(.08);assert.deepEqual(position.toArray(),[3,4,5]);assert.deepEqual(target.toArray(),[10,4,15]);
  vfx.stopAll();assert.equal(vfx.activeCount,0);assert.equal(vfx.fxStats.effects,0);assert.equal(vfx.fxStats.trails,0);
  for(const element of Object.keys(ELEMENT_STYLES))vfx.impact(element,position,1);
  assert.ok(vfx.fxStats.flashes>0&&vfx.fxStats.decals>0);
  for(let i=0;i<110;i++)tick(.1);
  assert.equal(vfx.fxStats.effects,0,'every impact layer, decals included, retires');
  assert.equal(vfx.fxStats.decals,0);assert.equal(vfx.fxStats.lights,0);
  vfx.dispose();assert.equal(scene.children.length,0);
});

test('source casts use original geometry and source pool eviction cannot cancel a reused instance',async()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();let tick;
  const vfx=await initVFX({scene,camera,addUpdate(fn){tick=fn;}});
  const caster={position:new Vector3(3,12,5)},target=new Vector3(3,12,17);
  const first=vfx.castEffect({id:'linear/ice'},{caster,target});
  assert.equal(first.instance.constructor.name,'IceAbility');
  assert.equal(first.sourceId,'linear/ice');
  assert.equal(first.instance.meshes.length,3);
  assert.ok(first.instance.meshes.every(m=>m.isInstancedMesh));
  assert.ok(first.instance.material.onBeforeCompile);
  const original=first.instance;
  for(let i=0;i<4;i++)vfx.castEffect({id:'linear/ice'},{caster,target});
  assert.equal(vfx.activeCount,4);
  assert.equal(first.done,true);
  first.stop(); // stale handle must not destroy the newly pooled cast
  assert.equal(original.isActive,true);
  assert.equal(camera.layers.isEnabled(1),true);
  assert.equal(camera.layers.isEnabled(4),true);
  for(let i=0;i<25;i++)tick(.04);
  assert.deepEqual(caster.position.toArray(),[3,12,5]);
  assert.deepEqual(target.toArray(),[3,12,17]);
  assert.equal(scene.getObjectByName('SourcePack:linear:12').position.y,12);
  const meteor=vfx.castEffect({id:'linear/meteor'},{caster,target});
  assert.notEqual(original.material.customProgramCacheKey(),meteor.instance.material.customProgramCacheKey(), 'different source shader patches must compile to different programs');
  assert.equal(SOURCE_ABILITY_IDS.length,423);
  assert.equal(new Set(SOURCE_ABILITY_IDS).size,423);
  vfx.dispose();assert.equal(scene.children.length,0);
});

test('cancelling cast anticipation allocates no original ability geometry',async()=>{
  const scene=new Scene();let tick;const vfx=await initVFX({scene,addUpdate(fn){tick=fn;}});
  const h=vfx.castEffect({id:'codex/hoarfrost'},{castTime:2,caster:{position:new Vector3()}});
  assert.equal(h.instance,undefined);h.stop();for(let i=0;i<30;i++)tick(.1);
  assert.equal(h.instance,undefined);assert.equal(vfx.activeCount,0);vfx.dispose();
});


test('three original boosts bind and restore body material hooks through cast cancellation',async()=>{
  const scene=new Scene();let tick;const vfx=await initVFX({scene,addUpdate(fn){tick=fn;}});
  const material=new MeshStandardMaterial(),root=new Group();root.add(new Mesh(new BoxGeometry(),material));
  const caster={root,position:new Vector3(2,5,3),height:1.9};
  for(const id of ['boost','magic','fire']) {
    const handle=vfx.castEffect({id:`linear-ext/${id}`},{caster});
    assert.notEqual(root.children[0].material,material);
    tick(.1);handle.stop();assert.equal(root.children[0].material,material);
  }
  vfx.dispose();assert.deepEqual(caster.position.toArray(),[2,5,3]);
});

test('confirmed impacts expand and projectiles carry a ribbon that catches up after arrival', async () => {
  const scene = new Scene(), camera = new PerspectiveCamera(); camera.position.set(0, 5, 12); let tick;
  const vfx = await initVFX({ scene, camera, addUpdate(fn) { tick = fn; } });
  vfx.play('basic:sorcerer', { element: 'fire', pos: new Vector3(), target: new Vector3(10, 0, 0) });
  const ribbon = scene.getObjectByName('ActionFX').children.find(o => o.name === 'FxProjectileRibbon');
  assert.ok(ribbon, 'basic bolts draw a projectile ribbon');
  vfx.impact('earth', new Vector3(3, 0, 2), .65);
  const wave = scene.getObjectByName('ActionFX').children.find(o => o.name.startsWith('FxShockRing') && o.visible);
  assert.ok(wave, 'a medium hit lays a shock ring');
  tick(.05); const first = wave.material.uniforms.uFront.value;
  tick(.05); assert.ok(wave.material.uniforms.uFront.value > first);
  assert.equal(ribbon.visible, true);
  for (let i = 0; i < 8; i++) tick(.1);
  assert.equal(ribbon.visible, false, 'the ribbon tail catches up after arrival');
  vfx.dispose(); assert.equal(scene.children.length, 0);
});

test('confirmed strikes tilt to the ground, scale sparks by quality and draw melee as a weapon trail', async () => {
  const scene = new Scene();
  let tick;
  const vfx = await initVFX({scene, world: {heightAt: x => x * .4}, quality: {particles: .35}, addUpdate(fn){ tick = fn; }});
  assert.equal(vfx.fx.tier.name, 'low');
  vfx.castEffect({id:'basic/ninja', kind:'basic'}, {element:'earth', caster: {position: new Vector3()}, dir: {x: 0, z: 1}});
  tick(.1); tick(.05);
  const trail = scene.getObjectByName('ActionFX').children.find(o => o.name === 'FxWeaponTrail' && o.visible);
  assert.ok(trail, 'melee swings leave a ribbon');
  vfx.impact('fire', new Vector3(), .65);
  const wave = scene.getObjectByName('ActionFX').children.find(o => o.name.startsWith('FxShockRing') && o.visible);
  const normal = new Vector3(0, 1, 0).applyQuaternion(wave.quaternion);
  assert.ok(normal.distanceTo(new Vector3(-.4, 1, 0).normalize()) < 1e-6);
  assert.equal(vfx.fxStats.sparks, 5, 'low tier keeps a third of the sparks');
  assert.equal(vfx.fxStats.lights, 0, 'low tier never borrows point lights');
  vfx.dispose();
});

test('source zones draw their gameplay radius on the terrain until the blow lands or the cast is cancelled', async () => {
  const scene = new Scene(), world = { heightAt: x => x * .25 };
  let tick;
  const vfx = await initVFX({scene, world, addUpdate(fn){tick = fn;}});
  const ab = {id:'linear/glacier', shape:'zone', radius:4.6};
  const options = {castTime:.2, caster:{position:new Vector3()}, target:new Vector3(4,1,0)};
  const first = vfx.castEffect(ab, options);
  const marker = scene.getObjectByName('ZoneWindup');
  assert.deepEqual(marker.position.toArray(), [4,1,0]);
  const p = marker.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getY(i) - p.getX(i) * .25 - .075) < 1e-5);
  tick(.1); assert.equal(marker.material.uniforms.progress.value, .5);
  first.stop(); assert.equal(scene.getObjectByName('ZoneWindup'), undefined);
  const next = vfx.castEffect(ab, options);
  tick(.1); tick(.1);
  assert.ok(next.instance);
  // Released, but the simulation strikes a quarter of a second later: until then the ground stays marked.
  assert.ok(scene.getObjectByName('ZoneWindup')); tick(.1); assert.ok(scene.getObjectByName('ZoneWindup'));
  tick(.1); tick(.1); assert.equal(scene.getObjectByName('ZoneWindup'), undefined);
  vfx.dispose();
});

test('landing burst reads the surface and reuses a single draw across repeated contacts', async () => {
  const scene = new Scene(), bus = new Bus(), sample = {wetness:.8};
  let tick;
  const vfx = await initVFX({scene, bus, surface:{sample:()=>sample}, addUpdate(fn){tick = fn;}});
  const land = impactSpeed => bus.emit('player:land', {x:2, y:4, z:6, impactSpeed});
  land(1); assert.equal(scene.getObjectByName('LandingParticles'), undefined);
  land(6);
  const burst = scene.getObjectByName('LandingParticles');
  assert.equal(burst.material.uniforms.wet.value, 1);
  sample.snow = .7;
  land(9); assert.equal(scene.getObjectByName('LandingParticles'), burst);
  assert.equal(burst.material.uniforms.wet.value, 0);
  assert.equal(burst.material.uniforms.tint.value.getHexString(), 'd9e3e2');
  for (let i = 0; i < 6; i++) tick(.1);
  assert.equal(burst.parent, null);
  vfx.dispose(); land(6);
  assert.equal(scene.children.length, 0);
});

test('cached source geometry requests only the render passes its visible draws consume', async () => {
  const { sourceRenderPasses } = await import('./source-abilities.js');
  const root = new Group();
  const emitter = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  const refractor = emitter.clone();
  refractor.layers.set(2);
  root.add(emitter, refractor);
  emitter.material.uniforms = { uSceneDepth: { value: null } };
  refractor.material = new MeshStandardMaterial();
  assert.deepEqual(sourceRenderPasses(root), { depth: true, distortion: true });
  refractor.visible = false;
  assert.deepEqual(sourceRenderPasses(root), { depth: true, distortion: false });
  emitter.geometry.setDrawRange(0, 0);
  assert.deepEqual(sourceRenderPasses(root), { depth: false, distortion: false });
});
