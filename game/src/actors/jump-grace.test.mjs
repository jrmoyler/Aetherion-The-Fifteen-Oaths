// The forgiving edges of a jump: late off a ledge, early before a landing, never twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const { PlayerController, TUNING } = await import('./controller.js');

/** A hero on `floor(x, z)`; structures are found from `y` down, as in the game. */
function hero(floor = () => 0, { y = floor(0, 0), steepest = 1 } = {}) {
  const position = { x: 0, y, z: 0, set(a, b, c) { this.x = a; this.y = b; this.z = c; } }, jumps = [], state = { moveX: 0, moveY: 0, jump: false }, actions = new Set();
  const pc = new PlayerController({
    world: { heightAt: () => -50, normalAt: () => ({ x: 0, y: steepest, z: 0 }) }, collision: { groundAt: (x, z) => floor(x, z) },
    input: { state, consume: (k) => actions.delete(k) }, bus: { emit: (type) => type === 'player:jump' && jumps.push(pc.time) },
  }, { cls: 'ninja', root: { isObject3D: true, position, rotation: { y: 0 } } }, () => 0);
  const run = (seconds, rate = 60) => { for (let i = 0; i < Math.round(seconds * rate); i++) pc.update(1 / rate); };
  const until = (ok) => { for (let i = 0; i < 600 && !ok(); i++) pc.update(1 / 60); assert.ok(ok()); };
  return { pc, position, state, actions, jumps, run, until, tap: () => actions.add('jump') };
}
const ledge = (x, z) => (z < 1 ? 10 : 0);
/** Runs off the ledge and comes back at the first step in the air. */
function offTheEdge() { const h = hero(ledge); h.state.moveY = 1; h.until(() => !h.pc.grounded); return h; }

test('a jump pressed just after the ledge still jumps, once; a late one does not', () => {
  const near = offTheEdge(); near.run(.083); near.tap(); near.run(1 / 60);
  assert.equal(near.jumps.length, 1); assert.ok(near.pc.vel.y > 6, 'a full jump, whatever it had begun to fall');
  const late = offTheEdge(); late.run(TUNING.coyote + .05); late.tap(); late.run(.1);
  assert.equal(late.jumps.length, 0);
  assert.ok(TUNING.coyote >= .08 && TUNING.coyote <= .13 && TUNING.jumpBuffer >= .1 && TUNING.jumpBuffer <= .15);
});

test('the grace is spent by the jump: no second jump in the air, off the ground or off the ledge', () => {
  for (const h of [hero(), offTheEdge()]) {
    h.run(.02); h.tap(); h.run(1 / 60); assert.equal(h.jumps.length, 1);
    for (let i = 0; i < 5; i++) { h.tap(); h.run(1 / 60); }
    assert.equal(h.jumps.length, 1);
  }
});

test('landing gives the grace back', () => {
  const h = hero(); h.tap(); h.run(1 / 60); h.until(() => h.pc.grounded); h.run(.1); h.tap(); h.run(1 / 60);
  assert.equal(h.jumps.length, 2);
});

test('a throw takes the grace with it', () => {
  const h = hero(); h.pc.knock(0, 1, 5); h.run(1 / 60); h.pc.knockT = 0; h.tap(); h.run(.05);
  assert.equal(h.jumps.length, 0);
});

test('stairs and a walked slope never count as leaving the ground', () => {
  for (const floor of [(x, z) => -Math.floor(Math.max(0, z) / .4) * .2, (x, z) => -Math.max(0, z) * .6, (x, z) => Math.floor(Math.max(0, z) / .4) * .2]) {
    const h = hero(floor); h.state.moveY = 1;
    for (let i = 0; i < 60; i++) { h.run(1 / 60); assert.ok(h.pc.grounded, `left the ground at z ${h.position.z}`); }
    h.tap(); h.run(1 / 60); assert.equal(h.jumps.length, 1, 'and it can be jumped from at any moment');
  }
});

test('an early press is kept until the feet touch, and used up', () => {
  const h = hero(); h.tap(); h.run(1 / 60); h.until(() => h.pc.vel.y < 0 && h.position.y < .55); h.tap();
  h.until(() => h.jumps.length === 2); assert.ok(h.pc.time - h.jumps[0] > .3);
  h.until(() => h.pc.grounded); h.run(.5); assert.equal(h.jumps.length, 2);
});

test('a press in the last moment of a landing stagger jumps on the first free step; an older one is forgotten', () => {
  const h = hero(); h.pc.staggerT = .1; h.tap(); h.run(.05); assert.equal(h.jumps.length, 0); h.run(.1); assert.equal(h.jumps.length, 1);
  const old = hero(); old.pc.staggerT = .4; old.tap(); old.run(.6); assert.equal(old.jumps.length, 0);
});
