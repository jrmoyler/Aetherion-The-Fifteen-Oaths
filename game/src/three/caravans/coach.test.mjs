// The public cars as they are drawn: both kinds build, the floor is where the simulation puts a rider, and the controller sits
// still on it and is free again the moment the ride ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const { stationModel, vesselModel } = await import('./crossings.js'), { heightAt, waterLevelAt } = await import('../../../../shared/terrain.js');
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
  assert.match(coaches.lineOf('oath-14'), /wound car/); assert.equal(coaches.lineOf('oath-07'), ''); assert.match(coaches.lineOf('oath-15'), /coast ferry goes between the north beach and the south beach, 4 gold/); assert.equal(coaches.crossings().length, 5);
});
test('boats, cabins and the platform are whole, the same at both ends, and their landings stand on the ground', () => {
  for (const l of LINES.filter((q) => q.ends)) {
    let a = 0, b = 0, low = 9, n = 0; for (const { key, geometry: g } of vesselModel(l.kind, l.a, 1)) { assert.ok(g.attributes.position.array.every(Number.isFinite), `${l.kind} ${key}`); a = Math.max(a, g.boundingBox.max.z); b = Math.max(b, -g.boundingBox.min.z); low = Math.min(low, g.boundingBox.min.y); n += g.attributes.position.count / 3; }
    assert.ok(Math.abs(a - b) < .2 && n < 40000, `${l.kind} ${a} ${b} ${low} ${n}`); if (l.boat) assert.ok(low < 0, 'it sits in the water');
  }
  for (const l of LINES.filter((q) => q.ends && q.n !== 12)) { let n = 0; for (const { geometry: g } of stationModel(l, heightAt, 1)) { assert.ok(g.attributes.position.array.every(Number.isFinite)); n += g.attributes.position.count / 3; } assert.ok(n > 500 && n < 60000, `${l.kind} ${n}`); }
});
test('a passenger stands on the boat the clock gives, clear of the ground below', () => {
  const l = LINES[8]; let t = l.shift + l.half * 4 + l.stand + 30000; const pool = { entries: new Map(), models: new Map(), place() {}, remove() {} };
  const coaches = initCoaches({ world: { heightAt }, openworld: { pool }, net: { you: { coach: { line: 8 } } }, addUpdate: () => () => {} }, { closed: () => [], now: () => t }), s = { ...coaches.seat() }, c = coachAt(l, t, []);
  assert.ok(Math.hypot(s.x - c.x, s.z - c.z) < .01 && Math.abs(s.y - waterLevelAt(s.x, s.z) - l.floor) < .1); assert.match(coaches.action({ x: 0, z: 0 }).label, /to the (north|south) beach/); t += 1000; assert.ok(Math.hypot(coaches.seat().x - s.x, coaches.seat().z - s.z) > 5);
});
test('no rock, tower or city wall stands on a landing or in the way of a boat or a lift', async () => {
  const { planAll, cityDistance, outworkDistance } = await import('../realmLandmarks.js'), { LANDINGS, wayAt } = await import('../../../../shared/coaches.js'), solids = planAll().flatMap((p) => p.solids).map((s) => [s.x, s.z, s.r ?? Math.hypot(s.hw, s.hd), s.y0, s.y1]);
  const clear = (what, x, z, y, r) => { assert.ok(cityDistance(x, z) > 150 && outworkDistance(x, z) > r, `${what}: in a city's stone`); for (const s of solids) assert.ok(Math.hypot(s[0] - x, s[1] - z) > s[2] + r || s[4] < y + .3 || s[3] > y + 3.4, `${what}: a landmark at ${s[0] | 0},${s[1] | 0}`); };
  for (const d of LANDINGS) clear(`${d.line.key}.${d.end}`, d.x, d.z, heightAt(d.x, d.z), 3); for (const l of LINES) if (l.ends) for (let m = 0; m <= l.run; m += 2) { const w = wayAt(l, m); clear(`${l.key} at ${m} m`, w.x, w.z, w.y, l.boat ? 1.8 : 1.3); }
});
