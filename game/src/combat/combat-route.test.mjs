import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { createStrikeWarnings, inDanger } from './strike-warning.js';
import { lockReach } from './targeting.js';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, context);
} });
const { init } = await import('./index.js');

async function battle(cls = 'ninja') {
  const bus = new Bus(), events = [], animations = [], actors = new Map(), keys = new Set();
  const player = { id: 'p', kind: 'player', alive: true, position: new Vector3(), playAnim: clip => animations.push(clip) };
  let tick, time = 0;
  const ctx = {
    bus, scene: new Scene(), character: { oath: 'oath-09', cls },
    actors: { player, get: id => actors.get(id), forEach: fn => actors.forEach(fn) },
    collision: { blocked: (x, z, tx) => tx > 3 },
    net: { selfId: player.id, send: e => events.push(e), entities: new Map() },
    input: { state: {}, gameplayEnabled: true, consume: key => keys.delete(key), isDown: () => false },
    addUpdate: fn => { tick = fn; },
    gameplayNow: () => time,
  };
  const combat = await init(ctx);
  function add(id, x, z, props = {}) {
    const a = { id, kind: 'mob', alive: true, position: new Vector3(x, 0, z), ...props };
    actors.set(id, a);
    return a;
  }
  return { add, animations, events, ctx, combat, keys, step: ms => { time += ms; tick(.016); } };
}

test('cycle and nearest agree on visibility, allegiance, vertical separation, walls and facing', async () => {
  const { add, combat, ctx } = await battle();
  add('behind', 0, -3); add('front', 0, 4);
  add('ally', 0, 1, { kind: 'player' });
  add('pet', 0, 1); ctx.net.entities.set('pet', { own: 'p' });
  add('behind-wall', 4, 0); add('hidden', 0, 1, { visible: false });
  add('above', 0, 1).position.y = 12;
  assert.equal(combat.nearestEnemy().id, 'front');
  combat.cycleTarget(); assert.equal(combat.target, 'front');
  combat.cycleTarget(); assert.equal(combat.target, 'behind');
  combat.cycleTarget(); assert.equal(combat.target, 'front');
  ctx.bus.emit('net:ev', { type: 'death', id: 'front' });
  assert.equal(combat.target, null);
  combat.dispose();
});

test('distant lock cannot spend cooldown, held melee picks a reachable enemy and stops on death', async () => {
  const { combat, ctx, add, step, events } = await battle();
  add('far', 0, 18); combat.setTarget('far');
  assert.equal(combat.cast(0), false);
  assert.equal(combat.remaining(0), 0);
  const close = add('close', 0, 4.2);
  ctx.input.isDown = key => key === 'slot0';
  step(16);
  assert.equal(events.at(-1).target, 'close');
  close.alive = false;
  step(1000);
  assert.equal(events.filter(e => e.t === 'cast').length, 1);
  combat.dispose();
});

test('ground spells clamp both the network aim and the local effect to the spell range', async () => {
  const { combat, ctx, add, events } = await battle();
  const ab = { id: 'test', shape: 'zone', range: 12, radius: 4, mana: 0, cooldown: 3 };
  combat.hotbar[2] = ab;
  const enemy = add('far', 0, 18); combat.setTarget(enemy.id);
  assert.equal(combat.cast(2), false);
  enemy.position.z = 15;
  let effect;
  ctx.vfx = { castEffect: (_, opts) => { effect = opts.target; } };
  assert.ok(combat.cast(2));
  assert.equal(effect.z, 12);
  assert.equal(events.at(-1).aim.z, 12);
  assert.equal(lockReach({ shape: 'projectile', range: 10 }, enemy), 16);
  combat.dispose();
});

test('release survives pauses, is not duplicated by server echoes and cancels on interrupt', async () => {
  const { combat, ctx, animations, step } = await battle();
  combat.hotbar[2] = { id: 'test', shape: 'line', range: 12, castTime: .6 };
  assert.ok(combat.cast(2));
  ctx.bus.emit('game:paused', { paused: true });
  step(0);
  assert.deepEqual(animations, ['cast_channel']);
  ctx.bus.emit('game:paused', { paused: false });
  step(610);
  ctx.bus.emit('net:ev', { type: 'cast', src: 'p', slot: 2, release: true });
  assert.deepEqual(animations, ['cast_channel', 'cast_release']);
  assert.ok(combat.cast(2));
  ctx.bus.emit('net:ev', { type: 'interrupt', id: 'p', slot: 2 });
  step(650);
  assert.deepEqual(animations, ['cast_channel', 'cast_release', 'cast_channel']);
  combat.dispose();
});

test('telegraph danger follows the live player, handles overlapping meteors and expires across long frames', () => {
  const scene = new Scene();
  let time = 0;
  const player = { alive: true, position: { x: 5.44, z: 0 } };
  const warnings = createStrikeWarnings({ scene, gameplayNow: () => time, actors: { player } }, () => 0);
  const area = { src: null, aim: { x: 0, z: 0 }, radius: 5, shape: 'zone', castTime: 1.8, telegraph: true };
  warnings.show(area);
  warnings.show({ ...area, castTime: .75 });
  assert.equal(scene.children.length, 2);
  assert.equal(warnings.update(.05).duration, .75);
  player.position.x = 5.46;
  assert.equal(warnings.update(.05), null);
  time = 800; player.position.x = 0;
  assert.equal(warnings.update(.05).duration, 1.8);
  time = 1900; warnings.update(.05);
  assert.equal(scene.children.length, 0);
  const sector = { x: 0, z: 0, halfAngle: Math.PI / 3, heading: 0, reach: 4 };
  assert.ok(inDanger(sector, { x: 0, z: 4 }));
  assert.ok(!inDanger(sector, { x: 0, z: -2 }));
  warnings.dispose();
});

for (const encounter of ['ambush', 'breach']) {
  test('sorcerer projectile and channeled zone hit the live Daybreak ' + encounter, async () => {
    const { createSim } = await import('../../../shared/sim/index.js');
    const { TICK_HZ } = await import('../../../shared/protocol.js');
    const sim = createSim({ campaign: true, seed: 15015, campsPerRegion: 0, allowSpawnParam: true, firstEventMs: 1e9 });
    const site = sim._S.storyEncounters.find(s => s.oath === 'oath-09' && s.storyEncounter === encounter);
    const [mob] = site.mobs;
    const { combat, ctx, add, step, animations } = await battle('sorcerer');
    ctx.collision = null; // No synthetic test wall on the encounter road.
    const welcome = sim.addPlayer('p', { ...ctx.character, name: 'Pilgrim', spawn: { x: mob.x, z: mob.z - 9 } });
    const self = sim._S.players.get('p');
    ctx.actors.player.position.set(self.x, self.y, self.z);
    ctx.net.send = msg => sim.handle('p', msg);
    ctx.net.serverTime = sim.serverTime;
    const enemy = add(mob.id, mob.x, mob.z);
    enemy.position.y = mob.y;
    ctx.bus.emit('net:you', welcome.you);
    const hits = [];
    function advance(seconds) {
      for (let i = 0; i < TICK_HZ * seconds; i++) {
        const messages = sim.tick(1 / TICK_HZ);
        enemy.position.set(mob.x, mob.y, mob.z);
        for (const { msg } of messages) {
          if (msg.e?.type === 'hit' && msg.e.src === 'p' && msg.e.dst === mob.id) hits.push(msg.e.ability);
          if (msg.t === 'ev' || msg.t === 'you') ctx.bus.emit('net:' + msg.t, msg);
        }
        step(1000 / TICK_HZ);
      }
    }
    assert.ok(combat.cast(0));
    assert.equal(combat.target, mob.id);
    advance(.4);
    assert.ok(hits.includes('basic/sorcerer'));
    assert.ok(combat.cast(1));
    advance(1.3);
    assert.ok(hits.includes(combat.hotbar[1].id), JSON.stringify(hits));
    assert.deepEqual(animations, ['cast_release', 'cast_channel', 'cast_aoe']);
    combat.dispose();
  });
}

test('a queued technique wins over held attacks and an early authoritative release ends the channel', async () => {
  const { combat, ctx, step, events, add, animations } = await battle();
  combat.hotbar[1] = { id: 'test', shape: 'line', range: 10, castTime: .65, cooldown: 4 };
  add('close', 0, 2);
  ctx.input.isDown = key => key === 'slot0';
  combat.cooldowns[1] = 120;
  assert.equal(combat.cast(1), false);
  step(90);
  assert.equal(events.length, 0);
  step(40);
  assert.equal(events.at(-1).slot, 1);
  step(400);
  assert.ok(combat.castBar);
  ctx.bus.emit('net:ev', { type: 'cast', src: 'p', slot: 1, release: true });
  assert.equal(combat.castBar, null);
  assert.deepEqual(animations, ['cast_channel', 'cast_release']);
  step(30);
  assert.equal(events.at(-1).slot, 0);
  combat.dispose();
});
