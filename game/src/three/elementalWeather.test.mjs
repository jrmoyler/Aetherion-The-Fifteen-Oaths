import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { Bus } from '../core/bus.js';
import { realmWeather } from './realmWeather.js';
registerHooks({ resolve(id, ctx, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, ctx);
} });
const { initElementalWeather, findVents } = await import('./elementalWeather.js');
const { installSwell, positionSwell } = await import('./swell.js');
const { heightAt, waterLevelAt, lavaAt } = await import('@shared/terrain.js');

test('weather fronts repeat at midnight, respect climate and include a break in the rain', () => {
  const day = Array.from({length:144}, (_,i) => realmWeather('coast',i/6)[0]);
  for (const condition of ['storm','rain','clear']) assert.ok(day.includes(condition));
  for (const [biome,kind] of [['volcanic','ash'],['marsh','mist'],['badlands','clear'],['glacial','snow']]) {
    for (let h=0;h<24;h++) assert.equal(realmWeather(biome,h)[0],kind);
    assert.ok(Math.abs(realmWeather(biome,0)[1] - realmWeather(biome,24)[1]) < 1e-6);
  }
});

test('wake pool starts dry, follows splashes, expires, and never generates invalid vertices', () => {
  const scene = new THREE.Scene(), position = new THREE.Vector3(0,30,0);
  const ctx = { scene, actors:{player:{position}}, clock:{time:1}, quality:{name:'low'},
    bus:new Bus(), render:{weather:{kind:'clear'}}, addUpdate(f){ this.tick=f; return () => { this.tick=null; }; } };
  const fx = initElementalWeather(ctx);
  ctx.tick(.05);
  assert.deepEqual(fx.stats(), {vents:0,sparks:0,ripples:0});
  position.set(-720,2.5,-760);
  ctx.bus.emit('player:splash',{...position,impactSpeed:3});
  ctx.tick(.05);
  assert.ok(fx.stats().ripples > 0);
  for (let i=0;i<40;i++) ctx.tick(.05);
  assert.equal(fx.stats().ripples,0);
  position.set(-1860,15,350);
  ctx.tick(.05);
  assert.ok(fx.stats().sparks > 0);
  for (const v of findVents(-1860,350,12)) {
    assert.ok(lavaAt(v.x,v.z) >= .55);
    assert.ok(heightAt(v.x,v.z) >= waterLevelAt(v.x,v.z));
  }
  for (const mesh of scene.children) for (const att of Object.values(mesh.geometry.attributes)) {
    assert.ok(att.array.every(Number.isFinite));
  }
  fx.dispose(); assert.equal(ctx.tick,null); assert.equal(scene.children.length,0);
});

test('the water grid stays registered to the world as the camera crosses a cell', () => {
  const texture = new THREE.Texture();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshStandardMaterial({normalMap:texture}));
  installSwell(mesh,false,true,{ value:1 });
  const shader = {...THREE.ShaderLib.standard, uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/transformed = wavePosition/);
  assert.match(shader.fragmentShader,/diffuseColor.a = mix/);
  positionSwell(mesh,0,0,1);
  const base = texture.offset.clone();
  positionSwell(mesh,4,1,1);
  assert.ok(texture.offset.sub(base).distanceTo(new THREE.Vector2(.1,-.025)) < 1e-8);
  mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose();
});
