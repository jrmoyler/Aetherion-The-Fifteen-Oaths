// The animals nobody fights, the realms' mounts and borrowed shapes (shared/beasts.js, shared/sim/beasts.js, sim/motion.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, OATH_BY_ID } from '../../shared/oaths.js';
import { HABITAT_MS, BEASTS, MOUNTS, SHAPES, SHAPE_REST_MS, STAG, ALL_NOTES, rideOf, bestPace, footing, freshHabitat, habitatMinute, bandSize, mend, fares, mountsOf, shapesOf, WEAR_EVERY } from '../../shared/beasts.js';
import { planAt, planNow, rough, WATCH_MS, landsOf } from '../../shared/sim/beasts.js';
import { realmWeather } from '../../shared/realm-weather.js';
import { areaDamage, dealDamage } from '../../shared/sim/combat.js';
import { sampleTerrain, waterLevelAt } from '../../shared/terrain.js';
import { MOLTEN_THRESHOLD } from '../../shared/environment.js';
import { MOUNT, modeSpeed, stepMount } from '../../shared/sim/motion.js';
import { SAFE_RADIUS } from '../../shared/sim/world.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20, HEX = 'cd'.repeat(16);
// The sky follows the server's clock, so the clock is set: the start of a dry spell over oath-09, where most of these tests go.
const make = (opts = {}) => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, now: () => 1790000550000, ...opts });
const run = (sim, s) => { const out = []; for (let i = 0; i < Math.round(s / DT); i++) out.push(...sim.tick(DT)); return out; };
function join(sim, oath = 'oath-09', saved = null, id = 'p1') { sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls: 'ninja', token: HEX }, saved); const p = sim._S.players.get(id); p.invuln = true; p.invulnUntil = Infinity; return p; }
const send = (sim, p, m) => { const v = validate(m); assert.ok(v, `validator rejects ${JSON.stringify(m)}`); sim.handle(p.id, v); };
const evs = (out, type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Stand some way from the first band of a realm and let it wake. */
function visit(sim, p, oath, off = 9) { const S = sim._S, b = S.beasts.realms[oath].bands[0], at = planNow(S, b), s = b.sites[at.site]; S.place(p, s.x + off, s.z, 'test'); p.anim = 'idle'; run(sim, .6); return b; }

test('every realm has its own animal, mount and shape, with a model, and no two ride alike', () => {
  for (const list of [BEASTS, MOUNTS.slice(1), SHAPES]) { assert.deepEqual(list.map((x) => x.oath), OATHS.map((o) => o.id)); for (const x of list) assert.ok(existsSync(new URL(`../../game/public/assets/creatures/beasts/${x.id}.glb`, import.meta.url)), x.id); }
  const traits = (m) => JSON.stringify(Object.keys(STAG).map((k) => m[k])); assert.equal(new Set([...MOUNTS, ...SHAPES].map(traits)).size, 31);
  for (const m of MOUNTS) assert.ok(bestPace(m) <= MOUNT.gallop * 1.2, `${m.id} outruns the map`);
  for (const s of SHAPES) assert.ok(s.seconds <= 15 && bestPace(s) <= MOUNT.gallop * 1.1, s.id);
});

test('bands stand on open, dry, level ground outside the towns, clear of camps and lairs', () => {
  const S = make()._S;
  for (const o of OATHS) {
    const r = S.beasts.realms[o.id]; assert.ok(r.bands.length >= 2, o.id); assert.ok(r.care, o.id);
    for (const b of r.bands) for (const s of b.sites) { const t = sampleTerrain(s.x, s.z); assert.ok(Math.hypot(s.x - o.center[0], s.z - o.center[1]) > SAFE_RADIUS); assert.ok(waterLevelAt(s.x, s.z) < t.h && t.lava < MOLTEN_THRESHOLD); assert.ok(S.camps.every((c) => d(c, s) > 30)); assert.ok(S.lairs.every((c) => d(c, s) > 45)); }
  }
});

test('the hour and the weather say where a band is: it feeds, shelters, and moves after rain', () => {
  for (const o of OATHS) { const acts = new Set(); let wet = 0; for (let h = 0; h < 24; h += .1) { const p = planAt(o.biome, h); acts.add(p.act); if (h > 5 && h < 21.5 && rough(realmWeather(o.biome, h))) { wet++; assert.equal(p.act, 'shelter'); } } assert.deepEqual([...acts].sort(), ['feed', 'shelter'], o.id); void wet; }
  let moved = 0; for (let h = 5; h < 21; h += .1) if (rough(realmWeather('coast', h)) && !rough(realmWeather('coast', h + .5)) && h + .5 < 22) { const p = planAt('coast', h + .5); assert.equal(p.site, 1); assert.equal(p.act, 'feed'); moved++; } assert.ok(moved, 'it rains on the coast by day');
});

test('they are not prey: no one can aim at them, strike them, or be fought by them', () => {
  const sim = make(), S = sim._S, p = join(sim), b = visit(sim, p, 'oath-09'); assert.ok(b.ents.length);
  for (const e of b.ents) { assert.equal(e.k, 'o'); assert.ok(!S.mobs.includes(e)); }
  S.place(p, b.ents[0].x + 1.2, b.ents[0].z, 'test'); areaDamage(S, p, { amount: 500, element: 'light', ability: null }, p.x, p.z, 8); run(sim, 2); assert.ok(b.ents.every((e) => S.ents.has(e.id)));
});

test('running scares them off together, and they come back; walking softly does not', () => {
  const sim = make(), S = sim._S, p = join(sim), b = visit(sim, p, 'oath-09', 14), e = b.ents[0];
  p.anim = 'walk'; run(sim, 2); assert.ok(b.ents.every((x) => x.anim !== 'run'));
  S.place(p, e.x + 9, e.z, 'test'); p.anim = 'run'; run(sim, 2.4); assert.ok(b.ents.filter((x) => x.anim === 'run').length >= 2); assert.ok(d(e, p) > 15);
  const was = d(e, b.sites[b.site]); p.anim = 'idle'; S.place(p, e.x + 60, e.z, 'test'); run(sim, 30); assert.ok(d(e, b.sites[b.site]) < Math.max(13, was)); assert.ok(b.ents.every((x) => x.anim !== 'run' || b.kind.flies));
});

test('standing still and watching writes a note, once', () => {
  const sim = make(), p = join(sim), b = visit(sim, p, 'oath-09', 8); let out = [];
  for (let i = 0; i < 12 && !evs(out, 'beast-note').length; i++) { const e = b.ents[0]; sim._S.place(p, e.x + 8, e.z, 'test'); p.anim = 'idle'; out.push(...run(sim, WATCH_MS / 1000 + 1)); }
  const [n] = evs(out, 'beast-note'); assert.ok(n?.text); assert.equal(n.sub, 'prism-courser'); assert.ok(p.beasts.notes['oath-09'] & 1);
  const again = run(sim, 12); assert.ok(!evs(again, 'beast-note').some((x) => x.act === n.act));
});

test('worn ground is mended by work, or by itself if no one comes', () => {
  let h = { ...freshHabitat(0), wear: 60 }; for (let i = 0; i < 24; i++) h = habitatMinute(h, 20); assert.equal(h.wear, 0);
  for (let i = 0; i < 60 * 48; i++) { h = habitatMinute(h, i % 50 < 10 ? 90 : 20); for (const v of Object.values(h)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100); } assert.ok(bandSize(3, h) >= 1);
  const good = mend({ ...h, wear: 60 }); assert.equal(good.wear, 0); let q = good; for (let i = 0; i < WEAR_EVERY; i++) q = habitatMinute(q, 20); assert.equal(q.wear, 0, 'it stays mended for a while'); assert.ok(['steady', 'thriving'].includes(fares(q)));
  const sim = make(), S = sim._S, p = join(sim), r = Object.values(S.beasts.realms).find((x) => x.h.wear > 0), e = r.care;
  assert.equal(e.pub.stage, 'worn'); send(sim, p, { t: 'beasts', op: 'tend', id: e.id }); assert.equal(r.h.wear > 0, true, 'not from across the world');
  S.place(p, e.x + 2, e.z, 'test'); run(sim, 1); send(sim, p, { t: 'beasts', op: 'tend', id: e.id }); assert.equal(r.h.wear, 0); assert.equal(e.pub.stage, 'well'); assert.equal(p.beasts.tended[r.oath], 1);
});

test('the stag answers until another is chosen; a realm lends its mount at three things known and its shape at four', () => {
  assert.deepEqual(mountsOf({ notes: {}, tended: {} }, 'oath-09'), ['stag', 'road-courser']); assert.deepEqual(mountsOf({ notes: { 'oath-04': 3 }, tended: { 'oath-04': 1 } }, 'oath-09'), ['stag', 'tidal-skimmer', 'road-courser']); assert.deepEqual(shapesOf({ notes: { 'oath-04': 7 }, tended: {} }, 'oath-09'), ['beacon-form']);
  const sim = make(), S = sim._S, p = join(sim); assert.equal(p.beasts.mount, 'stag');
  send(sim, p, { t: 'beasts', op: 'mount', kind: 'tidal-skimmer' }); assert.equal(p.beasts.mount, 'stag'); run(sim, 1); send(sim, p, { t: 'beasts', op: 'mount', kind: 'road-courser' }); assert.equal(p.beasts.mount, 'road-courser');
  p.lvl = 20; visit(sim, p, 'oath-09', 30); run(sim, 1); send(sim, p, { t: 'mount', on: true }); assert.equal(p.mount, 'road-courser'); assert.equal(modeSpeed(p), bestPace(rideOf('road-courser')) + 1.5); send(sim, p, { t: 'mount', on: false }); assert.equal(p.mount, null);
});

test('a shape ends by itself, rests, and is broken by a real blow; then the mount answers', () => {
  const sim = make(), S = sim._S, p = join(sim); p.lvl = 20; visit(sim, p, 'oath-09', 30);
  send(sim, p, { t: 'beasts', op: 'shape', kind: 'beacon-form' }); assert.equal(p.beasts.shape, 'beacon-form'); run(sim, 1.2); send(sim, p, { t: 'mount', on: true }); assert.equal(p.mount, 'beacon-form');
  run(sim, rideOf('beacon-form').seconds + .2); assert.equal(p.mount, null); assert.ok(p.beasts.restAt > S.t + SHAPE_REST_MS - 2000);
  run(sim, 1.2); send(sim, p, { t: 'mount', on: true }); assert.equal(p.mount, 'stag'); send(sim, p, { t: 'mount', on: false });
  p.beasts.restAt = 0; run(sim, 1.2); send(sim, p, { t: 'mount', on: true }); assert.equal(p.mount, 'beacon-form'); p.invuln = false; p.invulnUntil = 0; const m = S.mobs.find((x) => x.alive); dealDamage(S, m, p, p.mhp * .2, null, 'test'); assert.equal(p.mount, null);
  const low = make(), q = join(low); send(low, q, { t: 'beasts', op: 'shape', kind: 'beacon-form' }); assert.equal(q.beasts.shape, null, 'not before its level');
});

test('each ride has its own ground', () => {
  const on = (id, g) => rideOf(id).gallop * footing(rideOf(id), g);
  assert.ok(on('archive-sled', { snow: true }) > on('stag', { snow: true })); assert.ok(on('archive-sled', {}) < on('stag', {})); assert.ok(on('road-courser', { road: true }) > on('stag', { road: true }));
  assert.ok(MOUNTS.every((m) => m.id === 'stag' || ['trot', 'accel', 'turnFast', 'hit', 'jump'].some((k) => m[k] < STAG[k]) || ['road', 'snow', 'water', 'x'].some((g) => on(m.id, { [g]: true }) < on('stag', { [g]: true }))), 'nothing beats the stag at everything');
  let a = { speed: 0, yaw: 0 }, b = { speed: 0, yaw: 0 }; for (let i = 0; i < 40; i++) { a = { ...a, ...stepMount(a, 0, 1, true, .05, 1, rideOf('flywheel-mount')) }; b = { ...b, ...stepMount(b, 0, 1, true, .05, 1, rideOf('stag')) }; } assert.ok(a.speed < b.speed, 'the flywheel winds up slowly');
});

test('what was learned is kept; an old or spoiled save loads as it always did', () => {
  const sim = make(), p = join(sim, 'oath-09', { oath: 'oath-09', cls: 'ninja', beasts: { notes: { 'oath-04': 7, 'oath-05': 99, toString: 3, nope: 7 }, tended: { 'oath-04': 1 }, mount: 'tidal-skimmer', shape: 'stream-form' } });
  assert.equal(p.beasts.mount, 'tidal-skimmer'); assert.equal(p.beasts.shape, 'stream-form'); assert.deepEqual(p.beasts.notes, { 'oath-04': 7, 'oath-05': 3 });
  for (const [i, bad] of [undefined, null, 4, [], { notes: 'x', tended: 3, mount: {}, shape: 'vine-strider' }].entries()) { const q = join(sim, 'oath-09', { oath: 'oath-09', cls: 'ninja', beasts: bad }, `q${i}`); assert.equal(q.beasts.mount, 'stag'); assert.equal(q.beasts.shape, null); }
  for (const m of [{ op: 'mount' }, { op: 'mount', kind: null }, { op: 'ride', kind: 'stag' }, { op: 'tend', id: 4 }, { op: 'shape', kind: {} }]) assert.equal(validate({ t: 'beasts', ...m }), null);
});

test('the realm accepts a hull on deep water, a long slow fall and a while on the crust, and nothing beyond them', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-04'); p.lvl = 20; p.beasts.notes = Object.fromEntries(OATHS.map((o) => [o.id, 7])); p.beasts.tended = Object.fromEntries(OATHS.map((o) => [o.id, 1]));
  let seq = 0; const step = (x, y, z) => { const out = [...sim.tick(DT), ...sim.tick(DT)]; sim.handle(p.id, validate({ t: 'move', x, y, z, ry: 0, anim: 'ride', seq: ++seq })); return out; };
  const call = (kind) => { if (p.mount) send(sim, p, { t: 'mount', on: false }); run(sim, 1.2); send(sim, p, { t: 'beasts', op: 'mount', kind }); send(sim, p, { t: 'mount', on: true }); assert.equal(p.mount, kind); };
  const sent = (out) => evs(out, 'teleport').filter((e) => e.id === p.id).map((e) => e.reason);
  const row = (c, need) => { for (let r = 140; r < 700; r += 20) for (let a = 0; a < 6.28; a += .1) { const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if ([0, 8, 16, 24, 32, 40].every((k) => need(x + k, z))) return [x, z]; } return null; };
  const deep = (x, z) => waterLevelAt(x, z) - sampleTerrain(x, z).h > 2.5, [x, z] = row(OATH_BY_ID['oath-04'].center, deep);
  S.place(p, 103, 281, 'test'); call('tidal-skimmer'); S.place(p, x, z, 'test'); let out = [];
  for (let i = 0; i < 30; i++) out.push(...step(x + i * 1.2, waterLevelAt(x + i * 1.2, z) - .12, z)); assert.deepEqual(sent(out).filter((r) => r !== 'test'), []); assert.ok(p.x > x + 30);
  // a swimmer can call it alongside and step up; the stag still will not come
  send(sim, p, { t: 'mount', on: false }); run(sim, 1.2); send(sim, p, { t: 'beasts', op: 'mount', kind: 'stag' }); send(sim, p, { t: 'mount', on: true }); assert.ok(!p.mount);
  const at = [p.x, p.z]; out = [...step(at[0], waterLevelAt(...at) - 1.3, at[1])]; send(sim, p, { t: 'beasts', op: 'mount', kind: 'tidal-skimmer' }); send(sim, p, { t: 'mount', on: true }); assert.equal(p.mount, 'tidal-skimmer');
  out.push(...step(at[0], waterLevelAt(...at) - .12, at[1]), ...step(at[0] + 1, waterLevelAt(...at) - .12, at[1])); assert.deepEqual(sent(out).filter((r) => r !== 'test'), []); assert.ok(p.y > waterLevelAt(...at) - .3);
  for (let i = 0; i < 20; i++) out.push(...step(p.x + 6, p.y, z)); assert.ok(sent(out).includes('speed'), 'no faster than it is');
  S.place(p, 103, 281, 'test'); call('reedwing-glider'); run(sim, 1); let y = p.y, v = 10.4, px = p.x; out = [];
  for (let i = 0; i < 60; i++) { v = Math.max(v < 0 ? -3.2 : -42, v - (v < 0 ? 9.6 : 24) * .1); y = Math.max(sampleTerrain(px, p.z).h, y + v * .1); px += .8; out.push(...step(px, y, p.z)); } assert.deepEqual(sent(out).filter((r) => r !== 'test'), []);
  let hot = null; for (let r = 30; r < 500 && !hot; r += 5) for (let a = 0; a < 6.28 && !hot; a += .05) { const c = OATH_BY_ID['oath-01'].center, hx = c[0] + Math.cos(a) * r, hz = c[1] + Math.sin(a) * r, t = sampleTerrain(hx, hz); if (t.lava > .9 && waterLevelAt(hx, hz) < t.h) hot = [hx, hz]; }
  const burnt = (kind, s) => { S.place(p, 103, 281, 'test'); call(kind); S.place(p, hot[0], hot[1], 'test'); p.invuln = false; p.invulnUntil = 0; p.hp = p.mhp; for (let i = 0; i < s * 10; i++) step(hot[0], p.y, hot[1]); const hurt = p.hp < p.mhp; p.invuln = true; p.invulnUntil = Infinity; p.combatUntil = 0; p.hp = p.mhp; return hurt; };
  assert.ok(hot); assert.equal(burnt('stag', 3), true); assert.equal(burnt('kiln-strider', 4), false); assert.equal(burnt('kiln-strider', 9), true);
});

test('the country a world was left with is the country it wakes to, and a spoilt record harms nothing', () => {
  const wake = (lands) => createSim({ seed: 7, bots: 0, campsPerRegion: 0, firstEventMs: 1e9, ...(lands !== undefined && { lands }) }); let S = wake()._S; const r = S.beasts.realms['oath-03'];
  r.h = { moisture: 88, forage: 31, wear: 60, rest: 0, age: 1 }; const kept = JSON.parse(JSON.stringify(landsOf(S)));
  assert.deepEqual(wake({ of: kept, away: 0 })._S.beasts.realms['oath-03'].h, r.h);
  const later = wake({ of: kept, away: 15 * HABITAT_MS })._S.beasts.realms['oath-03'].h; assert.ok(later.wear < 60 && later.forage > 31, 'the minutes nobody was here mend it too');
  wake({ of: kept, away: 1e18 }); // a year away costs no more than a day
  const fresh = JSON.stringify(landsOf(S = wake()._S)); for (const bad of [null, 7, 'x', {}, { of: null }, { of: { 'oath-03': [1, 2] } }, { of: { 'oath-03': [50, 60, 900, 0, 0] }, away: NaN }, { of: { 'oath-03': ['50', 60, 0, 0, 0] } }, { of: { 'oath-03': [50, 60, 0, 0, 99] } }]) assert.equal(JSON.stringify(landsOf(wake(bad)._S)), fresh);
});
