import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { OATH_BY_ID, ROUTES } from '../../../shared/oaths.js';
import * as world from '../../../shared/terrain.js';
import { buildSanctuaries, buildStoryEncounters } from '../../../shared/sim/world.js';
import { stageCampaignWitnesses } from '../../../shared/sim/campaign.js';
import { initCitizens } from './citizens.js';

const storySites = buildStoryEncounters();

function setup(name, collision, terrain=world) {
  const scene = new Scene(), bus = new Bus();
  const player = {position:new Vector3()}, camera = {position:new Vector3(0,10000,0)};
  const actors = {player,orbit:{reducedMotion:false}};
  let tick;
  const system = initCitizens({
    scene,bus,camera,quality:{name},world:terrain,actors,collision,
    addUpdate(fn) { tick=fn; return ()=>{ tick=null; }; },
  });
  const cities = buildSanctuaries();
  stageCampaignWitnesses(cities);
  bus.emit('net:welcome',{world:{sanctuaries:cities,storySites}});
  const move = (pos,dt=.05)=>{player.position.copy(pos); tick(dt); return system.stats();};
  return {scene,bus,camera,actors,system,cities,move,tick:()=>tick};
}

test('Residents use walkable city surfaces, preserve quest approaches and cover all fifteen oaths',async()=>{
  const root = fileURLToPath(new URL('../../',import.meta.url));
  const server = await createServer({root,server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]}});
  try {
    const {buildSanctuaries:buildCities} = await server.ssrLoadModule('/src/three/worldArchitecture.js');
    const {CollisionWorld} = await server.ssrLoadModule('/src/core/collision.js');
    const collision = new CollisionWorld();
    buildCities({collision,scene:new Scene(),quality:{name:'low'}},{stream:true});
    const count = collision.count;
    const {scene,system,cities,move,tick} = setup('high',collision);
    const batches = scene.children[0].children;
    // One draw per shared form, however many people stand in the square.
    assert.ok(batches.length<=17, `${batches.length} draws`);
    for (const city of cities) {
      const {spawn, oathId} = city;
      const {active,residents,capacity} = move(spawn);
      assert.ok(active>=12 && active<=capacity, oathId + ': ' + active);
      assert.equal(new Set(residents.map(p=>p.job)).size,6);
      const ahead = residents.filter(p => {
        const forward = (p.x-spawn.x)*Math.sin(spawn.ry)+(p.z-spawn.z)*Math.cos(spawn.ry);
        return forward>2 && forward<9;
      });
      assert.ok(ahead.length>=3, oathId+': residents in view at spawn');
      for (const p of residents) {
        assert.equal(p.oathId,oathId);
        assert.ok(Math.abs(p.y-collision.groundAt(p.x,p.z,p.y,.01)) < .01);
        assert.ok(p.y>world.waterLevelAt(p.x,p.z));
        assert.ok(world.lavaAt(p.x,p.z)<=.06);
        for (const npc of city.npcs) assert.ok(Math.hypot(p.x-npc.x,p.z-npc.z)>2.5);
        const resolved = collision.resolve({...p},.43,2,.33);
        assert.equal(p.x,resolved.x);
        assert.equal(p.z,resolved.z);
      }
      for (const mesh of batches) {
        assert.ok(mesh.isInstancedMesh && mesh.visible);
        assert.ok(mesh.count<=mesh.instanceMatrix.count, mesh.name);
        for (const attr of [mesh.instanceMatrix,mesh.instanceColor]) {
          assert.ok(mesh.count<=attr.count);
          assert.ok(attr.array.subarray(0,mesh.count*attr.itemSize).every(Number.isFinite));
        }
      }
    }
    for (const site of storySites) {
      const cast = move(site);
      for (const p of cast.residents) assert.ok(Math.hypot(site.x-p.x,site.z-p.z)>=9);
    }
    assert.equal(count,collision.count);
    system.dispose(); system.dispose();
    assert.equal(scene.children.length,0);
    assert.equal(tick(),null);
  } finally { await server.close(); }
});

test('Trade routes stream travelers and cap population on low quality',()=>{
  const {system,move,actors,bus} = setup('low');
  for (const [a,b] of ROUTES) {
    const [x,z] = OATH_BY_ID[a].center, [bx,bz] = OATH_BY_ID[b].center;
    const pos = {x:(x+bx)/2,z:(z+bz)/2,y:0};
    const {active,residents} = move(pos);
    assert.ok(active<=10);
    assert.ok(residents.some(p=>p.onRoad), a+' to '+b);
  }
  const target = system.stats().residents[0];
  bus.emit('net:ev',{e:{type:'cast',aim:target}});
  assert.ok(system.stats().residents[0].alarmed);
  const player = actors.player.position;
  for (let i=0;i<60;i++) move(player);
  const current = system.stats().residents.find(p=>p.seed===target.seed);
  assert.ok(!current.alarmed);
  assert.ok(Math.hypot(target.x-current.x,target.z-current.z)>.35);
  actors.orbit.reducedMotion = true;
  for (let i=0;i<40;i++) move(player);
  assert.deepEqual(system.stats().residents.find(p=>p.seed===target.seed),current);
  system.dispose();
  assert.equal(bus.map.get('net:ev').size,0);
  assert.equal(bus.map.get('net:welcome').size,0);
});

test('No citizens populate dangerous or blocked terrain',()=>{
  const terrain = {...world};
  const {move,cities,system} = setup('low',null,terrain);
  terrain.waterLevelAt = () => 9000;
  assert.equal(move(cities[0].spawn).active,0);
  terrain.waterLevelAt = world.waterLevelAt;
  terrain.lavaAt = () => 1;
  assert.equal(move(cities[1].spawn).active,0);
  terrain.lavaAt = world.lavaAt;
  terrain.resolveTrunks = () => true;
  assert.equal(move(cities[2].spawn).active,0);
  system.dispose();
});

test('A foreground resident yields the camera sightline, then returns',()=>{
  const {system,scene,camera,actors,cities,move} = setup('low');
  actors.orbit.reducedMotion = true;
  const spawn = cities[0].spawn;
  const first = move(spawn).residents[0];
  const shadows = scene.children[0].getObjectByName('Foot shadows');
  const initial = shadows.count;
  camera.position.set(2*first.x-spawn.x,first.y+1,2*first.z-spawn.z);
  move(spawn);
  assert.ok(shadows.count<initial);
  camera.position.set(spawn.x,spawn.y+8,spawn.z);
  move(spawn);
  assert.equal(shadows.count,initial);
  system.dispose();
});
