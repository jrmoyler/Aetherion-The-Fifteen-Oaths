import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3, PerspectiveCamera } from 'three';
import { ABILITY_BY_ID } from '../../../shared/abilities.js';
import { initVFX } from './vfx.js';
import { createFxLayer } from './fx-layer.js';

test('source zones stay on target above the caster and directly underfoot', async () => {
  const scene = new Scene();
  const vfx = await initVFX({scene});
  const caster = {position:new Vector3(0,2,0)};
  for (const target of [new Vector3(0,7,9), caster.position.clone()]) {
    const h = vfx.castEffect(ABILITY_BY_ID['linear/glacier'], {caster, target});
    const center = h.instance.pointAt(1, new Vector3());
    center.y = h.instance.group.parent.position.y;
    assert.ok(center.distanceTo(target) < .001);
    h.stop();
  }
  vfx.dispose();
});

test('line casts continue past the first enemy and show their actual corridor over hills', async () => {
  const scene = new Scene(), world = {heightAt:(x,z)=>z*.4+.1*x};
  let step;
  const vfx = await initVFX({scene, world, addUpdate(fn){step=fn;}});
  const ab = {...ABILITY_BY_ID['linear/ice'], castTime:.2};
  const options = {caster:{position:new Vector3()}, target:new Vector3(0,2,5)};
  const h = vfx.castEffect(ab, options);
  const marker = scene.getObjectByName('LineWindup');
  const p = marker.geometry.attributes.position;
  assert.equal(p.getZ(p.count-1), ab.range);
  assert.ok(Math.abs(p.getX(0)+.8) < 1e-5);
  for (let i=0; i<p.count; i++) {
    assert.ok(Math.abs(p.getY(i)-world.heightAt(p.getX(i),p.getZ(i))-.085)<1e-5);
  }
  step(.1);
  assert.equal(marker.material.uniforms.progress.value,.5);
  assert.equal(h.instance,undefined);
  step(.1);
  assert.equal(h.instance.length,ab.range);
  step(.1);
  assert.ok(marker.material.uniforms.front.value > 0);
  h.stop();
  assert.equal(marker.parent,null);
  vfx.dispose();
});

test('short bolts render from the hand on the first slow frame and clear intervening terrain', () => {
  const scene = new Scene(), camera = new PerspectiveCamera();
  camera.position.set(0,4,10);
  const fx = createFxLayer({scene, camera, world:{heightAt:x=>x>1&&x<3?4:0}});
  const targetActor = {position:new Vector3(10,0,0)};
  const h = fx.projectile('fire', {pos:new Vector3(), target:targetActor.position.clone(),targetActor});
  targetActor.position.z = 4;
  fx.update(.1);
  const strip = scene.getObjectByName('FxProjectileRibbon');
  assert.ok(strip.visible && strip.geometry.drawRange.count > 0);
  const p = strip.geometry.attributes.position;
  let peak = 0;
  for (let i=0;i<strip.geometry.drawRange.count/3+2;i++) peak = Math.max(peak,p.getY(i));
  assert.ok(peak > 4);
  const head = fx.root.children.find(m=>m.visible && m.name.startsWith('FxFlash') && m.position.x>2);
  assert.ok(head.position.z > 0 && head.position.z < 1.5);
  h.stop();
  fx.projectile('storm', {pos:new Vector3(),target:new Vector3(0,0,2)});
  fx.update(.1);
  assert.ok(strip.visible);
  assert.ok(fx.stats.flashes > 0);
  fx.dispose();
});

test('eviction releases paired glows, status shells and projectile ribbons', () => {
  const scene = new Scene(), caster={position:new Vector3()};
  const fx = createFxLayer({scene,quality:{name:'high'}});
  for (let i=0;i<24;i++) {
    fx.cast({shape:'line', school:'fire'}, {caster, castTime:.2});
    fx.projectile('ice',{caster,target:new Vector3(0,0,12)});
    fx.status(caster,'shield',.5);
  }
  for (let i=0;i<30;i++) fx.update(.1);
  for (const key of ['effects','sigils','shells','flashes','ribbons']) assert.equal(fx.stats[key],0,key);
  assert.ok(fx.root.children.every(m=>!m.visible));
  fx.dispose();
});

test('all Matrix additions dispatch through the production layer, with interruptible previews', async () => {
  const scene = new Scene(), caster = {position:new Vector3()};
  let tick;
  const vfx = await initVFX({scene, addUpdate(fn){tick=fn;}});
  const additions = Object.values(ABILITY_BY_ID).filter(ab=>Number.isInteger(ab.sigil));
  assert.equal(additions.length,184);
  for (const ab of additions) {
    const h = vfx.castEffect(ab,{caster,target:new Vector3(0,0,5),castTime:.25});
    assert.equal(h.sourceId,ab.id);
    assert.equal(vfx.activeCount,1);
    tick(.1);
    if (ab.shape==='zone') assert.ok(scene.getObjectByName('ZoneWindup'));
    if (ab.shape==='line') assert.ok(scene.getObjectByName('LineWindup'));
    h.stop();
    assert.equal(scene.getObjectByName('ZoneWindup'),undefined);
    assert.equal(scene.getObjectByName('LineWindup'),undefined);
    assert.equal(vfx.activeCount,0);
  }
  vfx.dispose();
  assert.equal(scene.children.length,0);
});

test('a telegraphed claw sweeps at the strike frame and cancels when its attacker dies', () => {
  const scene = new Scene(), caster = {position:new Vector3(),kind:'mob',alive:true};
  const fx = createFxLayer({scene});
  fx.melee('shadow',{caster,dir:{x:0,z:1},strike:{reach:3},castTime:.55});
  const trail = scene.getObjectByName('FxWeaponTrail');
  for(let i=0;i<4;i++) fx.update(.1);
  assert.equal(trail.visible,false);
  fx.update(.1); fx.update(.05);
  assert.equal(trail.visible,true);
  const p = trail.geometry.attributes.position;
  assert.ok(Array.from({length:trail.geometry.drawRange.count/3+2},(_,i)=>p.getZ(i)).some(z=>z>2.7));
  caster.alive=false;
  fx.update(.02);
  assert.equal(trail.visible,false);
  fx.dispose();
});

test('Vigil of Embers raises its authored sanctuary via standalone presentation without writing actor state', async () => {
  const scene = new Scene();
  const caster = {position:new Vector3(0,0,8)};
  const target = {id:'target', kind:'mob', position:new Vector3(), hp:100};
  const actors = {entities:new Map([[target.id,target]])};
  let tick;
  const vfx = await initVFX({scene, actors, addUpdate(fn){tick=fn;}});
  const h = vfx.castEffect(ABILITY_BY_ID['matrix-expansion/vigil-of-embers'],{caster,target:target.position});
  for (let i=0;i<16;i++) tick(.05);
  assert.equal(h.instance.scope.standalone,true);
  assert.equal(h.instance.rig.visible,true);
  assert.ok(h.instance.instanceCount > 0);
  assert.equal(h.instance.failure,null);
  assert.equal(h.instance.ctx.dummies.slots.length,1);
  for (let i=0;i<90;i++) tick(.05);
  assert.equal(target.hp,100);
  assert.deepEqual(target.position.toArray(),[0,0,0]);
  vfx.dispose();
});
