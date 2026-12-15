import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { waveHeightAt } from '../../../shared/environment.js';
import * as terrain from '../../../shared/terrain.js';
import { initAquatic } from './aquatic.js';

const pool = {
  waterLevelAt: () => 0,
  sampleTerrain: (x,z,out) => Object.assign(out, {h:-2, lava:0}),
};

function fixture(name, world = pool, clock) {
  let tick;
  const scene = new Scene(), bus = new Bus(), position = new Vector3();
  const system = initAquatic({
    scene, bus, clock, quality:{name}, actors: {player:{position}}, world,
    addUpdate(fn, order) {
      assert.ok(order > 40 && order < 60);
      tick = fn;
      return () => { tick = undefined; };
    },
  });
  function fish() {
    const result = [], matrix = new Matrix4();
    for (const mesh of scene.children.slice(0,2)) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i,matrix);
        result.push(new Vector3().setFromMatrixPosition(matrix));
      }
    }
    return result;
  }
  return { system, bus, scene, position, fish, tick: (dt = 1/30) => tick(dt), active: () => Boolean(tick) };
}

test('three instanced batches bound fill and release all GPU resources on disposal', () => {
  for (const [tier, schools, tetras, discus] of [['low',1,7,2], ['medium',2,18,6], ['high',3,36,12]]) {
    const {scene,bus,tick,system,active} = fixture(tier);
    tick();
    assert.deepEqual(system.stats(), { schools, tetras, discus, gardens: schools });
    assert.equal(scene.children.length,3);
    let released = 0;
    for (const batch of scene.children) {
      assert.ok(batch.isInstancedMesh && batch.visible && batch.boundingSphere.radius > 0);
      for (const item of [batch, batch.geometry, batch.material]) item.addEventListener('dispose', () => released++);
    }
    system.dispose();
    assert.equal(released,9);
    assert.equal(scene.children.length,0);
    assert.equal(active(),false);
    assert.equal(bus.map.get('player:splash').size,0);
  }
});

test('an entering swimmer scatters both species, pause holds the school still', () => {
  const quiet = fixture('low'), splash = fixture('low');
  for (const f of [quiet, splash]) f.tick();
  const initial = quiet.fish();
  quiet.tick(0);
  assert.deepEqual(quiet.fish(),initial);
  splash.bus.emit('player:splash', {x:0,z:0});
  for (let i = 0; i < 25; i++) { quiet.tick(); splash.tick(); }
  const radius = points => points.reduce((s,p) => s + Math.hypot(p.x,p.z),0);
  assert.ok(radius(splash.fish()) > radius(quiet.fish()) + 2);
  assert.ok(radius(splash.fish().slice(7)) > radius(quiet.fish().slice(7)));
});

test('real marsh and sea schools remain submerged and clear of the floor, then unload inland', () => {
  const { position, fish, tick, system, scene } = fixture('high',terrain);
  for (const [x,level,z] of [[-547,3.4,-421],[-1426,0,-1779]]) {
    position.set(x,level,z);
    for (let i = 0; i < 180; i++) {
      tick();
      for (const p of fish()) {
        assert.equal(terrain.waterLevelAt(p.x,p.z),level);
        assert.ok(p.y < level-.39 && p.y > terrain.heightAt(p.x,p.z)+.32);
        assert.ok(terrain.lavaAt(p.x,p.z)<.05);
      }
    }
    assert.ok(system.stats().tetras > 0 && system.stats().discus > 0);
    assert.equal(system.stats().gardens > 0, level > 0);
  }
  position.set(0,terrain.heightAt(0,0),0);
  tick();
  assert.equal(system.stats().schools,0);
  assert.ok(scene.children.every(mesh => !mesh.visible));
});

test('reject lava and dry land without continuously probing stationary players', () => {
  let probes = 0;
  const { tick, system } = fixture('medium', {
    waterLevelAt: () => 0,
    sampleTerrain(x,z,out) {
      probes++;
      return Object.assign(out, x < 0 ? {h:-2, lava:.9} : {h:.3, lava:0});
    },
  });
  for (let i=0; i<300; i++) tick();
  assert.ok(probes > 0 && probes <= 25);
  assert.equal(system.stats().schools,0);
});

test('body flex advances per fish and the wave follows world time after an inland pause', () => {
  const clock = { time: 60 };
  const { tick, position, scene, fish } = fixture('low',pool,clock);
  position.set(10,30,10);
  tick();
  assert.equal(fish().length,0);
  position.set(0,0,0);
  clock.time = 130;
  tick();
  const p = fish()[0];
  const expectedY = -.71 + .08*Math.sin(2/30) + .65*waveHeightAt(p.x,p.z,clock.time);
  assert.ok(Math.abs(p.y-expectedY)<1e-6);
  const attributes = scene.children.slice(0,2).map(mesh => mesh.geometry.attributes.swim);
  const cycles = attributes.map(a => a.getX(0));
  clock.time += 1/30;
  tick();
  for (const [i,a] of attributes.entries()) {
    assert.notEqual(a.getX(0),cycles[i]);
    assert.ok(a.getY(0) > 0 && a.getY(0) <= 1);
  }
});
