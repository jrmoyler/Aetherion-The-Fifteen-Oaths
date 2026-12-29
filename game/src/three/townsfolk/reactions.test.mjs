import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Scene, Vector3 } from 'three';
import { Bus } from '../../core/bus.js';
import { buildSanctuaries } from '../../../../shared/sim/world.js';
import { SAY, makeWords } from './cast.js';
import { findCover } from './cover.js';
import { EARSHOT, depth, makeDanger, wayOut } from './danger.js';
import { lull, temperOf, wary } from './temper.js';
registerHooks({ resolve(id, ctx, next) { return next(id.startsWith('@shared/') ? new URL('../../../../shared/' + id.slice(8), import.meta.url).href : id, ctx); } });
const { initCitizens } = await import('../citizens.js');
const { CollisionWorld } = await import('../../core/collision.js');

class Yard extends CollisionWorld { groundAt() { return 0; } }
const flat = { heightAt: () => 0, waterLevelAt: () => -9, lavaAt: () => 0 }, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** A flat city with a hero in the square, and walls where a test puts them. */
function town({ build, you, name = 'high' } = {}) {
  const bus = new Bus(), cities = buildSanctuaries(), city = cities[0], collision = new Yard(), ents = new Map(); let tick, shown = [];
  for (const c of cities) { c.shrine.y = 0; c.spawn.y = 0; }
  const { spawn } = city, hero = { id: 'me', kind: 'player', position: new Vector3(spawn.x, 0, spawn.z) }; ents.set('me', hero);
  const ahead = (f, s = 0) => ({ x: spawn.x + Math.sin(spawn.ry) * f + Math.cos(spawn.ry) * s, z: spawn.z + Math.cos(spawn.ry) * f - Math.sin(spawn.ry) * s });
  build?.(collision, ahead, spawn);
  const system = initCitizens({
    scene: new Scene(), bus, collision, world: flat, camera: { position: new Vector3(0, 1e4, 0) }, quality: { name }, net: { selfId: 'me', you },
    townsfolk: { show(list) { shown = list; }, dispose() {} },
    actors: { player: hero, orbit: { reducedMotion: false }, get: (id) => ents.get(id), forEach: (fn) => ents.forEach(fn) }, addUpdate(fn) { tick = fn; return () => {}; },
  });
  bus.emit('net:welcome', { world: { sanctuaries: cities } });
  const run = (sec, each) => { for (let i = 0, n = Math.round(sec * 40); i < n; i++) { tick(.025); each?.(i); } return system.stats().residents; };
  const ev = (e) => bus.emit('net:ev', e), dir = { x: Math.sin(spawn.ry), z: Math.cos(spawn.ry) };
  const cast = (slot, extra = {}) => ev({ type: 'cast', src: 'me', slot, ability: slot ? 'x/move' : 'basic/x', shape: 'self', dir, aim: hero.position, castTime: 0, ...extra });
  const beast = (f, extra = {}) => { const at = ahead(f), b = { id: 'b', kind: 'mob', role: 'boss', alive: true, position: new Vector3(at.x, 0, at.z), body: { radius: 1.2 }, root: { scale: { x: 1.6 } }, ...extra }; ents.set('b', b); return b; };
  return { system, bus, run, ev, cast, hero, beast, ents, ahead, dir, people: () => shown, each: () => system.stats().residents };
}

test('temperament comes from the seed: the same person is the same every time, and a crowd is not', () => {
  const list = Array.from({ length: 200 }, (_, i) => temperOf(1000 + i, 'pilgrim'));
  assert.deepEqual(list, Array.from({ length: 200 }, (_, i) => temperOf(1000 + i, 'pilgrim')));
  const spread = (k) => { const v = list.map((t) => t[k]); return Math.max(...v) - Math.min(...v); };
  assert.ok(spread('nerve') > .5 && spread('quick') > .4 && spread('curious') > .6); assert.equal(new Set(list.map((t) => t.side)).size, 2);
  const mean = (job) => list.reduce((n, _, i) => n + temperOf(1000 + i, job).nerve, 0) / 200; assert.ok(mean('guard') > mean('pilgrim') + .2);
  assert.ok(wary({ nerve: .1 }) > wary({ nerve: .9 })); assert.ok(wary({ nerve: .5 }, -.8) > wary({ nerve: .5 }) && wary({ nerve: .5 }, .8) < wary({ nerve: .5 }));
  assert.ok(lull({ nerve: .5, way: .5 }, 2, 19) > lull({ nerve: .5, way: .5 }, 18, 19) + 4, 'whoever was nearest comes back last');
});

test('danger: louder moves carry farther, and the way out of a line or a swing is sideways', () => {
  const field = makeDanger(), at = { x: 0, z: 0 }, cast = (e) => ({ ...field.cast(1, { type: 'cast', src: 'p', dir: { x: 0, z: 1 }, ...e }, at, false, false) });
  const reach = [cast({ slot: 0, ability: 'basic/x' }), cast({ slot: 2 }), cast({ slot: 5 }), { ...field.cast(1, { type: 'ult', op: 'start', src: 'p', id: 'none' }, at, false, false) }].map((n) => n.reach);
  assert.deepEqual(reach, EARSHOT.slice(1)); for (let i = 1; i < 4; i++) assert.ok(reach[i] > reach[i - 1]);
  assert.equal(field.cast(1, { type: 'cast', src: 'p', ability: 'item/draught' }, at, false, false), null, 'a drink is not a spell');
  const line = { shape: 'line', x: 0, z: 0, dx: 0, dz: 1, r: 14, w: 2 }, out = {};
  assert.ok(depth(line, .4, 6) > 0 && depth(line, 3, 6) < 0 && depth(line, 0, -3) < 0);
  wayOut(line, .4, 6, 1, 1, out); assert.ok(Math.abs(out.z) < 1e-9 && Math.abs(out.d - 1.6) < 1e-9 && Math.sign(out.x) === 1);
  const swing = { shape: 'cone', x: 0, z: 0, dx: 0, dz: 1, r: 4, half: 1 }; assert.ok(depth(swing, 0, 3) > 0 && depth(swing, 0, -2) < 0); wayOut(swing, .5, 3, 1, 1, out); assert.ok(Math.abs(out.z) < 1e-9 && out.d > 1);
});

test('cover is behind something solid, reached on foot, never through a wall and never toward the danger', () => {
  const yard = new Yard(), from = { x: 0, z: 0, r: 16 };
  yard.addBox(0, 11, 4, .4, 0, 0, 3); // a wall across the way out, open at both ends
  yard.addBox(-9, 6, .4, 5, 0, 0, 3);
  const probe = { ground(x, z) { const p = { x, z, y: 0 }; yard.resolve(p, .43, 2, .33); return p.x === x && p.z === z ? 0 : null; }, hidden: (f, x, z) => yard.blocked(f.x, f.z, x, z, .75), free: () => true };
  for (const bias of [.1, .4, .6, .9]) for (const at of [{ x: 1, z: 5, y: 0 }, { x: -3, z: 6, y: 0 }, { x: 3, z: 4, y: 0 }]) {
    const spot = findCover(at, from, probe, bias); assert.ok(spot?.covered, 'found'); assert.ok(probe.hidden(from, spot.x, spot.z)); assert.ok(gap(spot, from) > gap(at, from) - .5);
    let a = at; for (const b of [spot.via, spot].filter(Boolean)) { const n = Math.ceil(gap(a, b) / .2); for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; assert.equal(probe.ground(x, z), 0, 'the way there is open'); assert.ok(Math.hypot(x, z) > gap(at, from) - .9, 'never past it'); } a = b; }
  }
  const bare = findCover({ x: 1, z: 5, y: 0 }, from, { ground: () => 0, hidden: () => false, free: () => true }); assert.ok(!bare.covered && gap(bare, from) > 14, 'nothing to hide behind: as far as they can');
  assert.equal(findCover({ x: 1, z: 5, y: 0 }, from, { ...probe, ground: () => null }), null);
});

test('notice: a move at nothing turns heads, then shoulders; talk stops, and nobody runs', () => {
  const t = town(); t.run(3); const before = new Map(t.each().map((p) => [p.seed, p])); t.cast(2, { shape: 'line' });
  const headAt = new Map(), bodyAt = new Map(); let hushed = 0;
  t.run(2.5, (i) => { for (const p of t.people()) { const b = before.get(p.seed); if (!b || p.range) continue; if (p.hush) hushed++; const need = Math.abs(Math.atan2(Math.sin(Math.atan2(t.hero.position.x - b.x, t.hero.position.z - b.z) - b.yaw), Math.cos(Math.atan2(t.hero.position.x - b.x, t.hero.position.z - b.z) - b.yaw))); if (need < .6) continue; if (Math.abs(p.look - b.look) > .25 && !headAt.has(p.seed)) headAt.set(p.seed, i); if (Math.abs(p.yaw - b.yaw) > .25 && !bodyAt.has(p.seed)) bodyAt.set(p.seed, i); } });
  assert.ok(headAt.size >= 2, `${headAt.size} heads`); assert.ok(hushed); let after = 0; for (const [s, i] of bodyAt) if (headAt.has(s) && i > headAt.get(s)) after++; assert.ok(after >= headAt.size * .5, 'eyes lead');
  assert.ok(new Set(headAt.values()).size > 1, 'not all on one beat'); assert.ok(t.each().every((p) => p.stage !== 'flee' && p.stage !== 'hide'));
  for (const p of t.each()) if (gap(p, t.hero.position) > 30) assert.equal(p.alarmed, false, 'out of earshot');
  t.system.dispose();
});

test('give way: whoever is in the line steps out of it sideways, and a circle opens round somebody who keeps at it', () => {
  const t = town(); t.run(2); const victim = t.each().filter((p) => gap(p, t.hero.position) > 5 && gap(p, t.hero.position) < 11)[0], h = t.hero.position, l = gap(victim, h), dir = { x: (victim.x - h.x) / l, z: (victim.z - h.z) / l };
  t.cast(2, { shape: 'line', dir, radius: 1.2 }); const beside = (p) => Math.abs((p.x - h.x) * dir.z - (p.z - h.z) * dir.x); t.run(1.6);
  const now = t.each().find((p) => p.seed === victim.seed); assert.ok(beside(now) > 1.5, `out of the line: ${beside(now).toFixed(2)}`); assert.ok(Math.abs(gap(now, h) - l) < 1.6, 'sideways');
  const near = () => t.each().map((p) => gap(p, h)).sort((a, b) => a - b)[0]; t.run(8); let mid = 0;
  t.run(9, (i) => { if (i % 28 === 0) t.cast(i % 56 ? 2 : 0); if (i === 60) mid = near(); }); assert.ok(near() > 6.5, `an empty circle: ${near().toFixed(1)}`); assert.ok(near() >= mid - .4, 'it widened');
  assert.ok(t.each().every((p) => p.stage !== 'flee')); t.run(40); assert.ok(t.each().every((p) => p.stage === 'calm'), 'and closes again'); t.system.dispose();
});

test('take cover and come back: nobody is left in the fight, each has a place, and the street refills one by one', () => {
  const t = town({ build(c, ahead, spawn) { for (const [f, s] of [[14, -12], [14, 12], [-6, -13], [-6, 13], [24, 0], [22, -20], [22, 20]]) { const p = ahead(f, s); c.addBox(p.x, p.z, 3, 1.5, spawn.ry, 0, 4); } } });
  t.run(2); const b = t.beast(6), close = new Map(); let last = new Map(), slid = 0, spun = 0;
  const check = () => { for (const p of t.people()) { const l = last.get(p.seed); if (l) { const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz); if (d > .004 && p.pace > .4 && (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) < d * .97) slid++; if (Math.abs(Math.atan2(Math.sin(p.yaw - l.yaw), Math.cos(p.yaw - l.yaw))) > .26) spun++; } last.set(p.seed, { x: p.x, z: p.z, yaw: p.yaw }); } };
  t.run(11, (i) => { if (i % 40 === 0) t.ev({ type: 'hit', src: 'b', dst: 'me', amount: 4 }); if (i < 60) for (const p of t.each()) close.set(p.seed, Math.min(close.get(p.seed) ?? 99, gap(p, b.position))); check(); if (i > 150) for (const p of t.each()) if (!p.onRoad) assert.ok(gap(p, b.position) > 8.4, `${p.job} ${p.stage} at ${gap(p, b.position).toFixed(1)}`); });
  assert.equal(slid, 0, 'they go where their feet point'); assert.equal(spun, 0, 'nobody snaps round');
  const hidden = t.each().filter((p) => p.stage === 'hide'); assert.ok(hidden.length >= 6); assert.ok(hidden.filter((p) => p.covered).length >= 3); for (const p of hidden) for (const q of hidden) if (p !== q) assert.ok(gap(p, q) > .8, 'each to their own spot');
  b.alive = false; t.ev({ type: 'boss', op: 'down', id: 'b' }); t.ents.delete('b'); const left = new Map(); let most = 0;
  t.run(45, (i) => { let now = 0; for (const p of t.each()) if (p.stage === 'back' && hidden.some((h) => h.seed === p.seed) && !left.has(p.seed)) { left.set(p.seed, i); now++; } most = Math.max(most, now); check(); });
  assert.ok(left.size >= hidden.length - 1, 'they come back'); assert.ok(most <= 2, `in ones and twos, not ${most}`); assert.ok(Math.max(...left.values()) - Math.min(...left.values()) > 100);
  const order = [...left].sort((a, c) => a[1] - c[1]).map(([s]) => close.get(s)), half = order.length >> 1, mean = (l) => l.reduce((a, c) => a + c, 0) / l.length; assert.ok(mean(order.slice(0, half)) > mean(order.slice(half)), 'nearest last');
  assert.equal(slid, 0); assert.equal(spun, 0); t.system.dispose();
});

test('a name goes before you: a bad one empties the pavement, a good one draws a crowd', () => {
  const at = (tone) => { const t = town({ you: { oath: 'oath-02', renown: { towns: { 'oath-01': { name: 'Firebrand', tone } } } } }); t.run(1); const cast = (i) => { if (i % 30 === 0) t.cast(2); }; let gathered = 0; t.run(10, (i) => { cast(i); gathered = Math.max(gathered, t.each().filter((p) => p.stage === 'gather').length); }); const d = t.each().map((p) => gap(p, t.hero.position)).sort((a, b) => a - b); t.system.dispose(); return { near: d[0], gathered }; };
  const bad = at(-.8), plain = at(0), good = at(.8); assert.ok(bad.near > plain.near + .5, `${bad.near} ${plain.near}`); assert.ok(good.near < bad.near - 1); assert.ok(good.gathered >= 1 && good.gathered <= 5); assert.equal(plain.gathered + bad.gathered, 0);
  const none = town({ you: { covenant: { standing: { 'oath-01': -70 } } } }); none.run(2); none.system.dispose(); // no renown yet: standing speaks
});

test('words: ten to a situation, none twice while it is still in the air, and no name nobody has', () => {
  for (const [mood, list] of Object.entries(SAY)) { assert.ok(new Set(list).size >= 8, mood); for (const l of list) assert.ok(l.length < 52 && !/[\u2014\u2013]/.test(l), l); }
  const words = makeWords(), said = []; for (let i = 0; i < 60; i++) { const l = words('boss', 3); assert.ok(!said.slice(-5).includes(l)); said.push(l); }
  assert.equal(words('shunned', 1, { n: null }), null); assert.match(words('hailed', 1, { n: 'Firebrand' }), /Firebrand/); assert.match(words('feared', 1, { el: 'frost' }), /[Ff]rost/);
});
