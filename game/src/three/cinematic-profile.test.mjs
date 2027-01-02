import test from 'node:test';
import assert from 'node:assert/strict';
import { cinematicProfile } from './cinematic-profile.js';
import { createPracticalLights } from './practical-lights.js';
import { TIERS } from '../core/quality.js';

test('costly contact AO is restricted to high tiers and authored lighting stays bounded', () => {
 for (const [name,tier] of Object.entries(TIERS)) {
  const p=cinematicProfile({...tier,name});
  assert.equal(p.ao,name==='high'||name==='ultra');
  assert.ok(p.practicalLights>=2&&p.practicalLights<=6);
  assert.ok(p.aoScale<=.75);assert.ok(p.aoSamples<=16);
 }
});
const source=(x)=>({x,y:2,z:0,color:0xffaa44,range:14,intensity:2});
test('practical lights use authored positions and fade out before reassignment', () => {
 const a=source(0),b=source(100),p=createPracticalLights({name:'low'},[a,b]);
 for(let i=0;i<60;i++)p.update(1/60,{x:0,y:0,z:0},0);
 const slot=p.slots.find(s=>s.source===a);assert.ok(slot.light.intensity>3);
 assert.equal(slot.light.castShadow,false);assert.equal(p.group.children.filter(o=>o.isPointLight).length,2);
 p.update(1/60,{x:100,y:0,z:0},0);
 assert.equal(slot.source,a); // still fading at old fixture, no moving light streak
 for(let i=0;i<120;i++)p.update(1/60,{x:100,y:0,z:0},0);
 assert.ok(p.slots.some(s=>s.source===b&&s.light.intensity>3));
 assert.ok(!p.slots.some(s=>s.source===a));
 assert.equal(p.group.children.filter(o=>o.isPointLight).length,2);
});
test('lighting dims in daylight and excludes distant fixtures', () => {
 const p=createPracticalLights({name:'high'},[source(0),source(1000)]);
 for(let i=0;i<120;i++)p.update(1/60,{x:0,y:0,z:0},12);
 assert.ok(p.slots[0].light.intensity<.61);
 assert.equal(p.slots.filter(s=>s.source).length,1);
});
import { REALM_MOOD, realmMood, hexRGB, CinematicGrade } from './cinematic-profile.js';
import { OATHS } from '../../../shared/oaths.js';
test('every Oath realm has a distinct, bounded mood', () => {
 const horizons=new Set();
 for (const oath of OATHS) {
  const m=REALM_MOOD[oath.biome];assert.ok(m,oath.biome);horizons.add(m.horizon);
  assert.ok(m.alt>.3&&m.alt<1.1,'sun never stands overhead');
  assert.ok(m.contrast>=0&&m.contrast<=.6&&m.vignette<=.45&&m.sat>.8&&m.sat<1.2&&m.exposure>.85&&m.exposure<1.1);
  for (const key of ['horizon','glow','sun','sky','ground','shadow','light'])assert.ok(hexRGB(m[key]).every(v=>v>=0&&v<=1));
 }
 assert.equal(horizons.size,OATHS.length);
 assert.equal(realmMood('nowhere'),REALM_MOOD.meadow);
 assert.ok(CinematicGrade.uniforms.shadowTint&&CinematicGrade.fragmentShader.includes('vignette'));
});
import { lavaLights } from './practical-lights.js';
import { lavaAt, heightAt } from '../../../shared/terrain.js';
test('molten channels light their banks, and only they', () => {
 const at=OATHS.find(o=>o.biome==='volcanic').center,lit=lavaLights(lavaAt,heightAt,at);
 assert.ok(lit.length>12&&lit.length<260,String(lit.length));
 for(const l of lit){assert.ok(lavaAt(l.x,l.z)>.9);assert.ok(l.y>heightAt(l.x,l.z)&&l.range<=20);}
 assert.equal(lavaLights(lavaAt,heightAt,OATHS.find(o=>o.biome==='meadow').center).length,0);
});
test('every realm is two opposed colours: one leads, the other holds the shade', () => {
 const hue=(hex)=>{const[r,g,b]=hexRGB(hex),M=Math.max(r,g,b),d=M-Math.min(r,g,b);return d?((M===r?(g-b)/d+6:M===g?(b-r)/d+2:(r-g)/d+4)%6)*60:0;};
 const sat=(hex)=>{const c=hexRGB(hex);return 1-Math.min(...c)/Math.max(...c);},off=(a,b)=>Math.abs((a-b+540)%360-180);
 const pairs=new Set();
 for(const [name,m] of Object.entries(REALM_MOOD)){
  const [lead,second]=m.pair;pairs.add(`${lead>>4}|${second>>4}`);
  assert.ok(off(lead,second)>=130,`${name}: the pair stands ${off(lead,second)} degrees apart`);
  let warm=0,cool=0;
  for(const key of ['horizon','haze','sky','shadow','ground','glow','sun','light']){
   const h=hue(m[key]),d=Math.min(off(h,lead),off(h,second));
   assert.ok(d<=24,`${name}.${key} (${h|0}) belongs to neither ${lead} nor ${second}`);
   if(off(h,lead)<off(h,second))warm++;else cool++;
  }
  assert.ok(warm>=2&&cool>=2,`${name}: both are there (${warm}/${cool})`);
  assert.ok(off(hue(m.haze),hue(m.glow))>=100,`${name}: near air against the sun's side`);
  assert.ok(off(hue(m.shadow),hue(m.light))>=90,`${name}: shade against light`);
  assert.ok(sat(m.shadow)>.3,`${name}: shade has a colour`);
 }
 assert.ok(pairs.size>=10,'the realms do not share one pair');
});
