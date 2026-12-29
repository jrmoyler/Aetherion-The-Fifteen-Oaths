import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { OATH_BY_ID, ROUTES } from '../../../shared/oaths.js';
import * as world from '../../../shared/terrain.js';
import { buildSanctuaries, buildStoryEncounters } from '../../../shared/sim/world.js';
import { stageCampaignWitnesses } from '../../../shared/sim/campaign.js';
registerHooks({resolve(id,ctx,next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/'+id.slice(8),import.meta.url).href : id,ctx);
}});
const { initCitizens } = await import('./citizens.js');

const storySites = buildStoryEncounters();

/** The bodies need a renderer; what citizens.js asks of them does not. */
function bodies() {
  const log = {shown:[],disposed:0};
  return {log,show(list) { log.shown = list.map(p=>({...p})); },dispose() { log.disposed++; }};
}

function setup(name, collision, terrain=world) {
  const scene = new Scene(), bus = new Bus(), townsfolk = bodies();
  const player = {position:new Vector3()}, camera = {position:new Vector3(0,10000,0)};
  const actors = {player,orbit:{reducedMotion:false}};
  let tick;
  const system = initCitizens({
    scene,bus,camera,townsfolk,quality:{name},world:terrain,actors,collision,
    addUpdate(fn) { tick=fn; return ()=>{ tick=null; }; },
  });
  const cities = buildSanctuaries();
  stageCampaignWitnesses(cities);
  bus.emit('net:welcome',{world:{sanctuaries:cities,storySites}});
  const move = (pos,dt=.05)=>{player.position.copy(pos); tick(dt); return system.stats();};
  return {scene,townsfolk,bus,camera,actors,system,cities,move,tick:()=>tick};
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
    const {townsfolk,system,cities,move,tick} = setup('high',collision);
    for (const city of cities) {
      const {spawn, oathId} = city;
      const {active,residents,capacity} = move(spawn);
      assert.ok(active>=12 && active<=capacity, oathId + ': ' + active);
      assert.ok(new Set(residents.map(p=>p.job)).size>=6);
      assert.equal(townsfolk.log.shown.length,active);
      for (const p of townsfolk.log.shown) assert.ok([p.x,p.y,p.z,p.yaw,p.pace,p.look,p.scale].every(Number.isFinite));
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
    }
    for (const site of storySites) {
      const cast = move(site);
      for (const p of cast.residents) assert.ok(Math.hypot(site.x-p.x,site.z-p.z)>=9);
    }
    assert.equal(count,collision.count);
    system.dispose(); system.dispose();
    assert.equal(townsfolk.log.disposed,1);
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
  for (let i=0;i<260;i++) move(player);
  const current = system.stats().residents.find(p=>p.seed===target.seed);
  assert.ok(!current.alarmed);
  assert.ok(Math.hypot(target.x-current.x,target.z-current.z)>.35);
  actors.orbit.reducedMotion = true;
  for (let i=0;i<40;i++) move(player);
  const still = system.stats().residents.find(p=>p.seed===target.seed);
  assert.deepEqual([still.x,still.y,still.z,still.yaw,still.pace],[current.x,current.y,current.z,current.yaw,0]);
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
  const {system,townsfolk,camera,actors,cities,move} = setup('low');
  actors.orbit.reducedMotion = true;
  const spawn = cities[0].spawn;
  const first = move(spawn).residents[0];
  const seen = () => townsfolk.log.shown.filter(p=>!p.hidden).length;
  const initial = seen();
  camera.position.set(2*first.x-spawn.x,first.y+1,2*first.z-spawn.z);
  move(spawn);
  assert.ok(seen()<initial);
  camera.position.set(spawn.x,spawn.y+8,spawn.z);
  for (let i=0;i<20;i++) move(spawn); // not at once: a figure on the edge of the view must not blink
  assert.equal(seen(),initial);
  system.dispose();
});

test('A giant in the street: people run from it, none stands inside it or appears there, and the street cries out once',()=>{
  const {system,townsfolk,actors,bus,cities,move} = setup('high');
  const spawn = cities[0].spawn, first = move(spawn).residents.filter(p=>!p.onRoad);
  const near = first.reduce((a,b)=>Math.hypot(a.x-spawn.x-6,a.z-spawn.z)<Math.hypot(b.x-spawn.x-6,b.z-spawn.z)?a:b);
  const giant = {id:'boss',kind:'mob',role:'boss',alive:true,position:{x:near.x+.6,y:near.y,z:near.z},body:{radius:1.2},root:{scale:{x:1.6}}};
  actors.forEach = fn=>fn(giant); actors.get = id=>id==='boss' ? giant : null;
  const skin = 1.2*1.6, gap = p=>Math.hypot(p.x-giant.position.x,p.z-giant.position.z);
  const before = gap(near); let still = 0, last = null;
  for (let i=0;i<120;i++) {
    if (i%20===0) bus.emit('net:ev',{type:'hit',src:'boss',dst:'me',aim:{...giant.position}});
    const now = move(spawn).residents.find(p=>p.seed===near.seed); if (!now) break;
    if (last && gap(now)<skin && Math.hypot(now.x-last.x,now.z-last.z)<.001) still++; last = now;
    for (const p of townsfolk.log.shown) if (gap(p)<skin*.8) assert.ok(p.hidden,'nobody is drawn standing in its legs');
  }
  assert.ok(!last || gap(last)>before+1.5,'it was left behind'); assert.ok(still<8,'nobody froze there: '+still);
  system.dispose();
});
