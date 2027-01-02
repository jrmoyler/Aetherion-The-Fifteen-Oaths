// The public cars as they are drawn: both kinds build, the floor is where the simulation puts a rider, and the controller sits
// still on it and is free again the moment the ride ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const { coachModel, initCoaches } = await import('./coach.js'), { COACH, LINES, coachAt } = await import('../../../../shared/coaches.js'), { PlayerController } = await import('../../actors/controller.js');

test('a car of each kind is a whole car, the same at both ends, and no wider than its lane', () => {
  for (const [kind, oath] of [['relay', 'oath-03'], ['spring', 'oath-14']]) {
    let x = 0, a = 0, b = 0, low = 9, n = 0; for (const part of coachModel(kind, oath, 1)) { const g = part.geometry; g.computeBoundingBox(); x = Math.max(x, g.boundingBox.max.x, -g.boundingBox.min.x); a = Math.max(a, g.boundingBox.max.z); b = Math.max(b, -g.boundingBox.min.z); low = Math.min(low, g.boundingBox.min.y); n += g.attributes.position.count; assert.ok(!g.attributes.position.array.some(Number.isNaN)); }
    assert.ok(x < 1.3 && Math.abs(a - b) < .1 && low > -.05 && low < .5 && n / 3 < 30000, `${kind} ${x} ${a} ${b} ${low} ${n}`);
  }
});
test('the rider stands on the floor the clock gives, and steps down free', () => {
  let t = LINES[7].shift + LINES[7].half * 4 + COACH.stand + 20000, ride = 7; const pool = { entries: new Map(), models: new Map(), place() {}, remove() {} }, pos = { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } };
  const ctx = { world: { heightAt: (x) => x * .01, waterLevelAt: () => -9 }, openworld: { pool }, input: { state: { moveY: 1, moveX: 0 } }, net: { you: { get coach() { return { line: ride }; } }, serverTime: () => t }, addUpdate: () => () => {} };
  const coaches = initCoaches(ctx, { closed: () => [], now: () => t }); ctx.caravans = { coaches }; const pc = new PlayerController(ctx, { root: { position: pos, rotation: { y: 0 } }, cls: 'ninja', alive: true }, () => 0);
  const c = coachAt(LINES[7], t, []); assert.ok(c.moving); pc.update(.05); assert.ok(Math.hypot(pos.x - c.x, pos.z - c.z) < .01); assert.ok(Math.abs(pos.y - c.x * .01 - COACH.floor) < .02);
  t += 1000; pc.update(.05); assert.ok(Math.abs(Math.hypot(pos.x - c.x, pos.z - c.z) - COACH.pace) < .1); assert.match(coaches.action(pos).label, /^Step off \(\d+ s to /);
  ride = null; const z = pos.z; for (let i = 0; i < 20; i++) pc.update(.05); assert.ok(Math.abs(pos.z - z) > 1, 'walks again');
  assert.match(coaches.lineOf('oath-14'), /wound car/); assert.equal(coaches.lineOf('oath-01'), '');
});
