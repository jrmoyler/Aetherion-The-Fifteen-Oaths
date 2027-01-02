// Fifteen institutions, three posts each, by the hour: every post opens every day, its hours read plainly, and it finds ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../../shared/oaths.js';
import { choosePosts, round } from '../../../shared/post-ground.js';
import { INSTITUTIONS, hoursOf, opensIn, shift, staffed, working } from '../../../shared/institutions.js';
import { WORK_SUBS } from './openworld/regional.js';

test('every town has its own institution and three posts, none of them named after a person', () => {
  assert.equal(INSTITUTIONS.length, 15); assert.equal(new Set(INSTITUTIONS.map((x) => x.name)).size, 15); assert.equal(new Set(INSTITUTIONS.flatMap((x) => x.posts.map((p) => p.name))).size, 45);
  for (const x of INSTITUTIONS) { assert.equal(x.posts.length, 3); for (const p of x.posts) { assert.ok(WORK_SUBS.includes(p.at), p.at); assert.ok(p.say.length < 50 && p.name.length < 26); } }
  // Only the two towns whose records name a performance give one.
  assert.deepEqual(INSTITUTIONS.filter((x) => x.posts.some((p) => p.show)).map((x) => x.oath), ['oath-06', 'oath-13']);
});
test('one shift at a time, every post staffed some hours of the day, and everybody rests', () => {
  for (const x of INSTITUTIONS) {
    let rest = 0; const open = [0, 0, 0];
    for (let h = 0; h < 24; h += .25) {
      const on = x.posts.filter((p) => staffed(p, h)); assert.ok(on.length < 2, `${x.oath} ${h}`); if (!on.length) rest++; x.posts.forEach((p, i) => { if (staffed(p, h)) open[i]++; else assert.ok(opensIn(p, h) > 0 && staffed(p, (h + opensIn(p, h)) % 24)); });
      assert.equal(shift(x.oath, h), x.posts.indexOf(on[0])); const line = working(x.oath, h); assert.ok(line.length < 150 && !/undefined|NaN|\b0 in/.test(line), line);
      for (const p of x.posts) assert.match(hoursOf(p, h), staffed(p, h) ? /Working until/ : /Opens at .+A deputy answers/);
    }
    assert.ok(rest / 4 >= 6, `${x.oath} rests ${rest / 4} hours`); assert.ok(open.every((n) => n >= 12));
  }
});
test('posts stand apart, off the way to the shrine, and the watch goes round all three', () => {
  const city = { oathId: 'oath-01', spawn: { x: 0, z: 0, ry: 0 }, shrine: { x: 0, z: -14 }, npcs: [{ x: 8, z: -8 }] };
  for (const free of [() => true, (x, z) => (Math.floor(x / 5) + Math.floor(z / 5)) % 3 !== 0]) {
    const p = choosePosts(city, free); assert.equal(p.length, 3); for (const a of p) { assert.ok(free(a.x, a.z)); for (const b of p) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 11); }
    const met = new Set(); let last = round(p, 0); for (let t = 0; t < 400; t += .5) { const at = round(p, t), d = Math.hypot(at.x - last.x, at.z - last.z); assert.ok(d < .7, `${d}`); last = at; p.forEach((q, i) => { if (Math.hypot(q.x - at.x, q.z - at.z) < .1) met.add(i); }); } assert.equal(met.size, 3);
  }
  assert.deepEqual(choosePosts(city, () => false), []);
  assert.equal(OATHS.length, 15);
});
