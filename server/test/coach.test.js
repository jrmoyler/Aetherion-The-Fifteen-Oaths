// The public cars of eight covenant roads: where the record names one, on a clock everybody shares, and a ride that can be
// left at any moment and never strands, robs or hurries anybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { COACH, LINES, coachAt } from '../../shared/coaches.js';
import { OATH_BY_ID } from '../../shared/oaths.js';
import { GATE } from '../../shared/trade.js';
import { heightAt, isWater } from '../../shared/terrain.js';
import { interact } from '../../shared/sim/coach.js';

const make = () => { const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, now: () => 1.79e12 }), S = sim._S; S.addPlayer('r', { name: 'Rider', oath: 'oath-14', cls: 'ninja' }); const p = S.players.get('r'); p.lvl = 20; return { sim, S, p, run: (s) => { for (let i = 0; i < s * 20; i++) sim.tick(.05); } }; };
/** Beside the car of a line, just after it came in. */
const wait = (w, line) => { for (let i = 0; i < 4000; i++) { const c = coachAt(line, w.S.serverTime(), []); if (c.wait > 38000) { w.S.place(w.p, c.x + 2, c.z, 'test'); w.p.gold = 10; w.p.combatUntil = 0; return c; } w.S.t += 1000; } throw new Error('no car'); };

test('eight cars, on the roads the record names, from gate to gate and back at no more than a gallop', () => {
  assert.deepEqual(LINES.map((l) => l.key), ['oath-02:oath-03', 'oath-03:oath-05', 'oath-03:oath-06', 'oath-03:oath-09', 'oath-11:oath-14', 'oath-12:oath-14', 'oath-13:oath-14', 'oath-14:oath-15']);
  for (const l of LINES) {
    let was = null, ends = new Set();
    for (let t = l.shift; t <= l.shift + l.half * 2; t += 100) {
      const c = coachAt(l, t, [], {}); assert.ok(c.m >= -1e-6 && c.m <= l.run + 1e-6); assert.ok(!isWater?.(c.x, c.z), `${l.key} is dry`);
      if (was) assert.ok(Math.hypot(c.x - was.x, c.z - was.z) <= COACH.pace * .1 + .01, 'it never jumps'); if (!c.moving) ends.add(Math.round(c.m)); was = c;
    }
    assert.deepEqual([...ends].sort((a, b) => a - b), [0, Math.round(l.run)]); const A = OATH_BY_ID[l.a].center; assert.ok(Math.abs(Math.hypot(l.x - A[0], l.z - A[1]) - GATE) < .01);
  }
});
test('a hero pays, is carried to the far gate, and is set down beside the road', () => {
  const w = make(), l = LINES[7], from = wait(w, l), far = coachAt(l, w.S.serverTime() + l.half, []); const { p, S } = w;
  interact(S, p, `coach-${l.n}`); assert.equal(p.coach.on.line, l.n); assert.equal(p.gold, 10 - COACH.fare);
  w.sim.handle('r', { t: 'move', x: p.x + 1, y: p.y, z: p.z, seq: 9 }); w.run(5); assert.ok(Math.hypot(p.x - from.x, p.z - from.z) < .1, 'the rail holds');
  let quick = 0, x = p.x, z = p.z; for (let i = 0; i < l.half / 50 && p.coach.on; i++) { w.sim.tick(.05); if (p.coach.on) { quick = Math.max(quick, Math.hypot(p.x - x, p.z - z) / .05); assert.ok(Math.abs(p.y - heightAt(p.x, p.z) - COACH.floor) < .01); } x = p.x; z = p.z; }
  assert.ok(quick > 12 && quick <= COACH.pace + .2, `${quick}`); assert.equal(p.coach.on, null); assert.ok(Math.hypot(p.x - far.x, p.z - far.z) < 5, 'at the far gate'); assert.equal(p.alive, true);
});
test('an empty purse rides free, a broken road holds the car, and anybody may step off, cast off or be taken off', () => {
  const w = make(), l = LINES[4], { S, p } = w, id = `coach-${l.n}`; wait(w, l); p.gold = 2; interact(S, p, id); assert.ok(p.coach.on); assert.equal(p.gold, 2);
  interact(S, p, id); assert.equal(p.coach.on, null); const c = coachAt(l, S.serverTime(), []); assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 5);
  w.run(2); wait(w, l); interact(S, p, id); assert.ok(p.coach.on); S.place(p, p.x + 60, p.z, 'warp'); const x = p.x; w.run(.2); assert.equal(p.coach.on, null); assert.equal(p.x, x, 'a gate is stronger than a ticket');
  w.run(2); wait(w, l); p.combatUntil = S.t + 5000; interact(S, p, id); assert.equal(p.coach.on, null); p.combatUntil = 0;
  S.closeRoad([l.a, l.b], S.t + 3e5); interact(S, p, id); assert.equal(p.coach.on, null); const shut = coachAt(l, S.serverTime() + 60000, S.trade.closed); assert.ok(shut.shut && !shut.moving && shut.m === 0);
  assert.equal(interact(S, p, 'coach-9'), false); assert.equal(interact(S, p, 'coach-__proto__'), false);
});
