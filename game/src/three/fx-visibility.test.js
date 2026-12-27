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

test('all 607 techniques have a bounded local stroke or a physical projectile at both detail tiers', () => {
  for (const name of ['low', 'high']) {
    const scene = new Scene(), camera = new PerspectiveCamera(53, 16/9, .3, 4000);
    const caster = { cls: 'sorcerer', kind: 'player', position: new Vector3(-1337, 43, 1460) };
    const target = new Vector3(-1337, 43, 1468);
    camera.position.copy(caster.position).add(new Vector3(0, 4, -7));
    camera.lookAt(target); camera.updateMatrixWorld();
    const fx = createFxLayer({ scene, camera, quality: { name }, world: { heightAt: () => 43 } });
    const catalog = Object.values(ABILITY_BY_ID);
    assert.equal(catalog.length, 607);
    for (const ab of catalog) {
      const opts = { local: true, caster, target, dir: { x: 0, z: 1 }, castTime: .25 };
      if (ab.shape === 'projectile') {
        fx.projectile(ab.school, { ...opts, speed: ab.speed });
        fx.update(.05);
      } else {
        fx.cast(ab, opts);
        for (let i = 0; i < 7; i++) fx.update(.05);
      }
      const trail = fx.root.children.find(m => m.visible && m.name === (ab.shape === 'projectile' ? 'FxProjectileRibbon' : 'CastTrace'));
      assert.ok(trail && trail.geometry.drawRange.count > 0, ab.id);
      const positions = trail.geometry.attributes.position;
      let inView = false;
      for (let i = 0; i < trail.geometry.drawRange.count / 3 + 2; i++) {
        const p = new Vector3().fromBufferAttribute(positions, i);
        assert.ok(Number.isFinite(p.lengthSq()) && p.y >= 43, ab.id);
        p.project(camera);
        if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1) inView = true;
      }
      assert.ok(inView, ab.id);
      fx.stopAll();
    }
    assert.equal(fx.root.children.filter(m => m.name === 'CastTrace').length, 1);
    assert.equal(fx.root.children.some(m => m.visible), false);
    fx.dispose();
  }
});

test('the attack sweep follows the performed finisher and a cancelled windup leaves no sculpture', () => {
  const scene = new Scene(), caster = { cls:'ninja', position:new Vector3(), lastMove:'attack_4' };
  const fx = createFxLayer({scene});
  const opts = { local:true, caster, target:new Vector3(0, 0, 10), dir:{x:0, z:1} };
  fx.melee('fire', opts);
  fx.update(.1);
  const trail = scene.getObjectByName('CastTrace');
  assert.equal(trail.visible, false);
  for(let i=0;i<4;i++) fx.update(.1);
  assert.ok(trail.visible && trail.geometry.drawRange.count > 0);
  fx.stopAll();
  const h = { stop() {} };
  fx.cast(ABILITY_BY_ID['linear/ice'], { ...opts, castTime:.9 }, h);
  fx.update(.1);
  assert.ok(scene.getObjectByName('CastFocus:frost'));
  h.stop();
  assert.equal(scene.getObjectByName('CastFocus:frost'), undefined);
  assert.equal(trail.visible, false);
  fx.dispose();
});

test('a running line leaves the release position and uses internal field resolution for soft particles', async () => {
  const { frame } = await import('./source-packs/linear.js');
  const scene = new Scene(), caster = { position:new Vector3(9,11,18) };
  let tick;
  const vfx = await initVFX({scene, postprocessing:{field:{x:410,y:208}}, addUpdate(fn){tick=fn;}});
  const h = vfx.castEffect(ABILITY_BY_ID['linear/ice'], {caster, local:true, castTime:.25, target: new Vector3(9,11,30)});
  tick(.1);
  caster.position.x += 1.5;
  tick(.1);
  tick(.1);
  assert.equal(h.instance.origin.x, caster.position.x);
  assert.equal(scene.getObjectByName('LineWindup').position.x, caster.position.x);
  assert.deepEqual(frame.uResolution.value.toArray(), [410,208]);
  vfx.dispose();
});

test('mobile summon loads deduplicate the equipped kit, throttle parsing and retry a failed model', async t => {
  const { summonLoader } = await import('./summon-loader.js');
  const queue = summonLoader(1);
  const order = [];
  let running = 0, peak = 0, fail = true;
  t.mock.method(console, 'warn', () => {});
  for (const id of ['dragon', 'wolf', 'shark']) queue.register(id, async () => {
    order.push(id);
    peak = Math.max(peak, ++running);
    await Promise.resolve();
    running--;
    if (id === 'dragon' && fail) { fail = false; throw new Error('interrupted transfer'); }
  });
  await Promise.all(['dragon', 'wolf', 'wolf', 'dragon'].map(queue.prepare));
  assert.deepEqual(order, ['dragon','wolf']);
  assert.equal(peak, 1);
  assert.ok(queue.ready('wolf') && !queue.ready('dragon') && !queue.ready('shark'));
  await queue.prepare('dragon');
  assert.ok(queue.ready('dragon'));
  queue.dispose();
});

test('small devices reclaim idle floor pools before a longer active windup', async () => {
  const scene = new Scene(), caster = {position:new Vector3()};
  let tick;
  const vfx = await initVFX({scene, quality:{name:'low'}, addUpdate(fn){tick=fn;}});
  const cast = (y, castTime) => vfx.castEffect(ABILITY_BY_ID['linear/glacier'], {caster, castTime, target:new Vector3(0,y,6)});
  const sustained = cast(3,.9);
  for (let i=4; i<=12; i++) {
    cast(i,.8).stop();
    tick(.05);
    assert.ok(!sustained.done);
    assert.ok(vfx.sourceStats.sessions <= 3);
  }
  for(let i=0; i<10; i++) tick(.05);
  assert.ok(sustained.instance?.isActive);
  sustained.stop();
  for(let i=0; i<42; i++) tick(.1);
  assert.equal(vfx.sourceStats.sessions, 0);
  vfx.dispose();
});

test('live line and zone warnings release old GPU bindings without restarting a cast', async () => {
  const { Bus } = await import('../core/bus.js');
  const scene = new Scene(), bus = new Bus(), caster = { position: new Vector3() };
  const fx = createFxLayer({ scene, bus });
  for (const shape of ['line', 'zone']) {
    fx.cast({ ...ABILITY_BY_ID['linear/ice'], shape, speed: 24, range: 12 },
      { caster, local: true, castTime: .5, target: new Vector3(0, 0, 9) });
    const name = shape === 'line' ? 'LineWindup' : 'ZoneWindup';
    const mesh = scene.getObjectByName(name);
    const releases = [];
    function bind(generation) {
      mesh.geometry.addEventListener('dispose', function release() {
        mesh.geometry.removeEventListener('dispose', release);
        releases.push(generation);
      });
    }
    bind(1);
    fx.update(.125);
    bus.emit('render:lost');
    assert.deepEqual(releases, [1]);
    assert.equal(scene.getObjectByName(name), mesh);
    assert.equal(mesh.material.uniforms.progress.value, .25);
    bind(2);
    fx.update(.125);
    assert.equal(mesh.material.uniforms.progress.value, .5);
    fx.update(1);
    assert.equal(mesh.parent, null);
    assert.deepEqual(releases, [1, 2]);
  }
  fx.dispose();
  assert.equal(bus.map.get('render:lost').size, 0);
});
