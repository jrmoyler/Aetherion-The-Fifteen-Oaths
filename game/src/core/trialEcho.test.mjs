import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { trialFor } from '../../../shared/ward-trials.js';
import { createCourse } from '../three/trialCourse.js';
import { echoKey, addSample, readEcho, sampleEcho } from './trialEcho.js';

test('local echo is bounded, identified by course and hero, and interpolates deck height', () => {
  const hero = { cls:'ninja', oath:'oath-02', name:'Pilot' };
  const key = echoKey(hero,16);
  assert.notEqual(key,echoKey(hero,15));
  assert.notEqual(key,echoKey({...hero,name:'Helm'},16));
  const samples = [];
  for (let ms=-50;ms<250000;ms+=25) addSample(samples,ms,{x:1,y:ms/125,z:-2});
  assert.equal(samples.length,1200);
  const store = { getItem: k => k === key && JSON.stringify({samples,best:150000}) };
  const trace = readEcho(store,key,150000);
  assert.deepEqual(sampleEcho(trace,312.5),{x:1,y:2.5,z:-2});
  assert.equal(sampleEcho(trace,-1),null);
  assert.equal(sampleEcho(trace,151000),null);
  assert.equal(readEcho(store,key,149900),null);
});

test('damaged and inaccessible recordings cannot interrupt a new attempt', () => {
  assert.equal(readEcho({getItem:()=>{throw new Error('private');}},'a',125),null);
  for (const samples of [[],[[0,0,0,0],[0,0,0,0]],[[0,0,0,0],[125,0,null,0]],[[1],[2]]])
    assert.equal(readEcho({getItem:()=>JSON.stringify({samples,best:125})},'a',125),null);
});

test('live course reuses the dial, hides echoes in reduced motion, releases meshes on exit', () => {
  const scene = new Scene(), course = createCourse(scene), spec = trialFor(15);
  const trial = {n:15, startedAt:1000,index:0};
  const samples = [[0,1,2,3],[500,3,4,5]];
  const pos = {x:0,y:0,z:0};
  course.update(trial,spec,1250,pos,0,false,samples);
  const [dial, echo] = scene.children[0].children;
  assert.equal(echo.visible,true);
  assert.equal(echo.position.x,2);
  trial.index++;
  course.update(trial,spec,1300,pos,0,true,samples);
  assert.equal(echo.visible,false);
  assert.equal(dial.position.x,spec.points[1].x);
  const resources = new Set();
  scene.traverse(m=>{if(m.isMesh){resources.add(m.geometry);resources.add(m.material);}});
  for(const r of resources) r.addEventListener('dispose',()=>resources.delete(r));
  course.dispose();
  assert.equal(resources.size,0);
  assert.equal(scene.children.length,0);
});
