// The public cars of eight covenant roads: where the record names one, on a clock everybody shares, and a ride that can be
// left at any moment and never strands, robs or hurries anybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { COACH, LANDINGS, LINES, coachAt, endName, wayAt } from '../../shared/coaches.js';
import { OATH_BY_ID } from '../../shared/oaths.js';
import { GATE } from '../../shared/trade.js';
import { heightAt, isWater, waterLevelAt } from '../../shared/terrain.js';
import { interact } from '../../shared/sim/coach.js';

const make = () => { const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, now: () => 1.79e12 }), S = sim._S; S.addPlayer('r', { name: 'Rider', oath: 'oath-14', cls: 'ninja' }); const p = S.players.get('r'); p.lvl = 20; return { sim, S, p, run: (s) => { for (let i = 0; i < s * 20; i++) sim.tick(.05); } }; };
/** Beside the car of a line, just after it came in. */
const wait = (w, line) => { for (let i = 0; i < 4000; i++) { const c = coachAt(line, w.S.serverTime(), []); if (c.wait > 38000) { w.S.place(w.p, c.x + 2, c.z, 'test'); w.p.gold = 10; w.p.combatUntil = 0; return c; } w.S.t += 1000; } throw new Error('no car'); };

test('eight cars, on the roads the record names, from gate to gate and back at no more than a gallop', () => {
  assert.deepEqual(LINES.filter((l) => !l.ends).map((l) => l.key), ['oath-02:oath-03', 'oath-03:oath-05', 'oath-03:oath-06', 'oath-03:oath-09', 'oath-11:oath-14', 'oath-12:oath-14', 'oath-13:oath-14', 'oath-14:oath-15']);
  for (const l of LINES.slice(0, 8)) {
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
  assert.equal(interact(S, p, 'coach-14'), false); assert.equal(interact(S, p, 'coach-__proto__'), false);
});

test('three boats keep to deep water, two cabins and a platform clear the ground, and all of them land where a person can stand', () => {
  const more = LINES.filter((l) => l.ends); assert.deepEqual(more.map((l) => l.kind), ['sea', 'inlet', 'punt', 'lift', 'lift', 'ballast']);
  for (const l of more) {
    let was = null; for (let t = l.shift; t <= l.shift + l.half * 2; t += 100) { const c = coachAt(l, t, [], {}); if (was) { assert.ok(Math.hypot(c.x - was.x, c.z - was.z) <= l.pace * .1 + .02, `${l.key} never jumps`); assert.ok(Math.abs(c.y - was.y) < .5); assert.ok(Math.cos(c.yaw - was.yaw) > .99, 'nor spins'); } was = c; }
    for (let m = 0; m <= l.run; m += 2) { const w = wayAt(l, m), deep = waterLevelAt(w.x, w.z) - heightAt(w.x, w.z), near = Math.min(m, l.run - m); if (l.boat) assert.ok(deep > (near < 12 ? .2 : .45), `${l.key} ${m} ${deep}`); else assert.ok(w.y - heightAt(w.x, w.z) > (near < 24 ? .2 : l.kind === 'lift' ? 5 : 1.2), `${l.key} ${m} ${w.y - heightAt(w.x, w.z)}`); }
    for (const [i, [x, z]] of l.land.entries()) { assert.ok(heightAt(x, z) > waterLevelAt(x, z) + .1, `${l.key} ${i} is dry`); const e = wayAt(l, i ? l.run : 0); assert.ok(Math.hypot(e.x - x, e.z - z) < l.reach - .5, 'within reach of a hand');
      for (let k = 0; k < 8; k++) assert.ok(Math.abs(heightAt(x + 2 * Math.sin(k), z + 2 * Math.cos(k)) - heightAt(x, z)) < 1.2, `${l.key} ${i}: nobody slides off it`); }
  }
  const beasts = [...make().S.mobs.values()].filter((m) => m.home); for (const d of LANDINGS) for (const m of beasts) assert.ok(Math.hypot(m.home.x - d.x, m.home.z - d.z) > 45, `${d.line.key}.${d.end}: ${m.name} lives beside it`);
  assert.equal(LANDINGS.length, 10); const [down, up] = more.filter((l) => l.kind === 'lift'); assert.equal(coachAt(down, 9e8, [], {}).back, !coachAt(up, 9e8, [], {}).back, 'one cabin goes up as the other comes down');
});
test('a boat and a cabin carry a hero over, and set them down dry and whole at the far side or halfway', () => {
  for (const n of [8, 10, 11, 13]) {
    const w = make(), l = LINES[n], { S, p } = w; wait2(w, l); const c0 = coachAt(l, S.serverTime(), []); interact(S, p, `coach-${n}`); assert.equal(p.coach.on?.line, n, l.key); assert.equal(p.gold, 10 - l.fare);
    for (let i = 0; i < l.half / 50 + 40 && p.coach.on; i++) { w.sim.tick(.05); if (p.coach.on) assert.ok(Math.abs(p.y - wayAt(l, coachAt(l, S.serverTime(), []).m).y) < .6); }
    const end = l.land[c0.back ? 0 : 1]; assert.ok(Math.hypot(p.x - end[0], p.z - end[1]) < .5, `${l.key} ${endName(l, c0.back)}`); assert.equal(p.hp, p.mhp); w.run(3); assert.equal(p.hp, p.mhp);
    wait2(w, l); interact(S, p, `coach-${n}`); w.run(l.stand / 1000 + 14); assert.ok(p.coach.on && coachAt(l, S.serverTime(), []).moving); interact(S, p, `coach-${n}`); assert.equal(p.coach.on, null); w.run(3); assert.ok(p.alive && p.hp === p.mhp, `${l.key}: nobody falls`);
    assert.ok(p.y < Math.max(p.h, waterLevelAt(p.x, p.z)) + .5, 'down, not hanging in the air');
  }
});
/** At a landing with the vessel just in. */
function wait2(w, line) { for (let i = 0; i < 4000; i++) { const c = coachAt(line, w.S.serverTime(), []); if (c.wait > 26000) { const [x, z] = line.land[c.back ? 1 : 0]; w.S.place(w.p, x, z, 'test'); w.p.gold = 10; w.p.combatUntil = 0; return; } w.S.t += 500; } throw new Error('no vessel'); }
