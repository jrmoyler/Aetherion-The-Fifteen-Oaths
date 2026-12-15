import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(s.startsWith('@shared/')?new URL('../../../shared/'+s.slice(8),import.meta.url).href:s,c);}});
const {PlayerController}=await import('./controller.js');
const {heightAt,normalAt,waterLevelAt,MARSH_LEVEL}=await import('@shared/terrain.js');
const {waterLevelAt:groundWater}=await import('../three/realmGround.js');
const {waterLevelAt:landmarkWater}=await import('../three/realmLandmarks.js');
test('controller swims at the real marsh surface rather than walking below the pool',()=>{
 const x=-929.9119239734255,z=-359.7684034063742;
 const pos={x,y:heightAt(x,z),z,set(x,y,z){Object.assign(this,{x,y,z});}};
 const actor={root:{position:pos,rotation:{y:0}},cls:'ninja',alive:true};
 const pc=new PlayerController({world:{heightAt,normalAt,waterLevel:0,waterLevelAt},input:{state:{},consume:()=>false}},actor,()=>0);
 for(let i=0;i<120;i++)pc.update(1/30);
 assert.equal(pc.swimming,true);assert.ok(Math.abs(pos.y-(MARSH_LEVEL-1.8*.6))<.01);
});
test('ground colouring, landmark placement and movement use identical pool boundaries',()=>{
 assert.equal(groundWater,waterLevelAt);assert.equal(landmarkWater,waterLevelAt);
 assert.equal(waterLevelAt(-720,-540),3.4);
 assert.equal(waterLevelAt(-90.001,-540),3.4);
 assert.equal(waterLevelAt(-90,-540),0);
});

function swimmer({ floor = -6, y = -1, lava = 0, collision } = {}) {
  const pos = { x: 0, y, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } };
  const actor = { root: { position: pos, rotation: { y: 0 } }, cls: 'ninja', alive: true };
  const state = {}, events = [];
  const pc = new PlayerController({
    world: { heightAt: () => floor, waterLevel: 0, lavaAt: () => lava },
    collision, input: { state }, bus: { emit: (type, data) => events.push({ type, ...data }) },
  }, actor, () => 0);
  pc.teleport(0, y, 0);
  return { pc, pos, events, state };
}

test('a cliff fall breaks at the water surface once, with no seabed landing, even at 10 fps', () => {
  for (const fps of [10, 30, 120]) {
    const { pc, pos, events } = swimmer({ floor: -1.3, y: 50 });
    let lowest = Infinity;
    for (let i = 0; i < fps * 4; i++) { pc.update(1 / fps); lowest = Math.min(lowest, pos.y); }
    const splashes = events.filter(e => e.type === 'player:splash');
    assert.equal(splashes.length, 1);
    assert.ok(splashes[0].impactSpeed >= 40);
    assert.ok(lowest > -1.3 && pc.swimming && !pc.grounded);
    assert.ok(!events.some(e => e.type === 'player:land'));
    assert.ok(Math.abs(pos.y + 1.08) < .06);
  }
});

test('the current moves a treading player, sprint adds thrust, a frozen actor stays put', () => {
  const { pc, pos, state } = swimmer();
  for (let i = 0; i < 60; i++) pc.update(1 / 60);
  assert.ok(pos.x > .2 && pos.x < .5);
  const x = pos.x, z = pos.z;
  pc.frozen = true;
  for (let i = 0; i < 60; i++) pc.update(1 / 60);
  assert.equal(pos.x, x);
  assert.equal(pos.z, z);
  pc.frozen = false;
  state.moveY = 1;
  for (let i = 0; i < 60; i++) pc.update(1 / 60);
  const normal = pc.groundSpeed;
  state.sprint = true;
  for (let i = 0; i < 60; i++) pc.update(1 / 60);
  assert.ok(pc.groundSpeed > normal * 1.15);
});

test('a deck above deep water supports the player without drift or swimming', () => {
  const { pc, pos } = swimmer({ y: 1, collision: { groundAt: () => 1 } });
  for (let i = 0; i < 30; i++) pc.update(1 / 30);
  assert.ok(pc.grounded && !pc.swimming);
  assert.deepEqual([pos.x, pos.y, pos.z], [0, 1, 0]);
});

test('exposed falls drift with the wind and thermal lift lengthens jumps without sustaining flight', () => {
  const fall = swimmer({ floor: 1, y: 30 });
  for (let i = 0; i < 60; i++) fall.pc.update(1 / 60);
  assert.ok(fall.pos.x > .3 && fall.pos.y < 20);
  const heights = [0, 1].map(lava => {
    const { pc, pos, state } = swimmer({ floor: 1, y: 1, lava });
    state.jump = true;
    let high = 0;
    for (let i = 0; i < 120; i++) { pc.update(1 / 60); high = Math.max(high, pos.y); }
    assert.ok(pc.grounded && pos.y === 1);
    return high;
  });
  assert.ok(heights[1] > heights[0] + .35);
});

test('client swim snapshots and thermal jumps stay inside the shared simulation movement envelope', async () => {
  const { createSim } = await import('@shared/sim/index.js');
  const world = await import('@shared/terrain.js');
  for (const [x, z, water] of [[-105.9454, 1122.3418, true], [-2200, 401, false]]) {
    const sim = createSim({ allowSpawnParam: true, bots: 0, campsPerRegion: 0 });
    sim.addPlayer('p', { name: 'Ember', cls: 'ninja', oath: 'oath-01', spawn: { x, z } });
    const p = sim._S.players.get('p');
    const { pc, pos, state } = swimmer();
    pc.ctx.world = world;
    pc.ctx.net = { send: msg => sim.handle('p', msg) };
    pc.teleport(x, p.y, z);
    if (water) { state.moveY = 1; state.sprint = true; }
    else state.jump = true;
    let peak = 0;
    for (let i = 0; i < 20; i++) {
      pc.update(.05);
      sim.tick(.05);
      peak = Math.max(peak, p.y - heightAt(p.x, p.z));
    }
    assert.equal(p.violations, 0);
    assert.equal(p.hp, p.mhp);
    assert.ok(Math.hypot(p.x - pos.x, p.z - pos.z) < .5);
    if (water) {
      assert.equal(p.anim, 'swim');
      assert.ok(p.z - z > 3);
    } else assert.ok(peak > 1.4);
  }
});
