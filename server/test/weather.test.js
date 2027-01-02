// The weather of the realms: one answer for everyone from the seed and the clock, a forecast that comes true, and ground that
// slows a walker a little where the records say so and nowhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS } from '../../shared/oaths.js';
import { REGIONAL, REGIONAL_EVENTS } from '../../shared/regional.js';
import { GROUND, forecast, paceOn, skyOver, soaked, underfoot, weatherAt } from '../../shared/weather.js';
import { startEvent } from '../../shared/sim/events.js';
import { artAt, linked } from '../../shared/sim/regional.js';

const T0 = 1.79e12, DAY = 864e5, MIN = 60000;
test('the same seed and moment give the same sky, and another seed another', () => {
  let differs = 0;
  for (const o of OATHS) for (let t = T0; t < T0 + 36e5; t += 5 * MIN) { assert.deepEqual(weatherAt(15015, o.id, t), weatherAt(15015, o.id, t)); if (weatherAt(3, o.id, t)[1] !== weatherAt(15015, o.id, t)[1]) differs++; }
  assert.ok(differs > 60);
});
test('the sky never jumps, and every realm keeps the weather of its country', () => {
  const kinds = { volcanic: ['ash'], glacial: ['snow'], alpine: ['snow'], marsh: ['mist'], badlands: ['clear', 'mist'] };
  for (const o of OATHS) {
    const seen = new Set(); let last = weatherAt(15015, o.id, T0)[1];
    for (let t = T0; t < T0 + DAY; t += 5000) { const [kind, k] = weatherAt(15015, o.id, t); seen.add(kind); assert.ok(k >= 0 && k <= 1); assert.ok(Math.abs(k - last) < .15, `${o.id} ${last} to ${k}`); last = k; }
    for (const kind of seen) assert.ok((kinds[o.biome] ?? ['clear', 'rain', 'storm']).includes(kind), `${kind} over ${o.biome}`);
    if (o.biome !== 'volcanic' && o.biome !== 'glacial' && o.biome !== 'alpine' && o.biome !== 'marsh') assert.ok(seen.size > 1, `${o.id} has weather`);
  }
});
test('what the forecast says is what comes', () => {
  for (const o of OATHS) for (let t = T0; t < T0 + 6 * 36e5; t += 17 * MIN) {
    const f = forecast(15015, o.id, t); assert.equal(f.now, skyOver(15015, o.id, t)); if (!f.next) continue;
    assert.equal(skyOver(15015, o.id, t + f.in), f.next); assert.equal(skyOver(15015, o.id, t + f.in - 10000), f.now);
  }
});
test('soft ground takes a few hundredths of a walker\'s pace, only in the realms whose records say so, and it dries', () => {
  for (const o of OATHS) {
    let least = 1, firm = 0, n = 0; for (let t = T0; t < T0 + DAY; t += 2 * MIN) { const p = paceOn(15015, o.id, t); least = Math.min(least, p); if (p === 1) firm++; n++; assert.equal(!!underfoot(15015, o.id, t), p < .99); }
    if (!GROUND[o.id]) assert.equal(least, 1); else { assert.ok(least < .99 && least >= .95, `${o.id} ${least}`); assert.ok(firm / n > .15, `${o.id} firm ${firm / n}`); }
  }
  let t = T0; while (weatherAt(15015, 'oath-04', t)[0] !== 'clear' || soaked(15015, 'oath-04', t) < .2) t += 10000;
  assert.ok(soaked(15015, 'oath-04', t) > 0, 'still wet after the rain');
});
test('the crew is slower under the sky its record blames, and the notice says why', () => {
  for (const e of REGIONAL_EVENTS) {
    let wet = null, dry = null; for (let t = T0; (!wet || !dry) && t < T0 + 3 * DAY; t += MIN) { if (e.when.includes(skyOver(15015, e.oath, t))) wet ??= t; else dry ??= t; }
    assert.ok(wet && dry, e.name);
    for (const [at, on] of [[wet, true], [dry, false]]) { const S = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, now: () => at })._S; S.tick(.05); assert.equal(linked(S, e.oath), on, e.name); }
  }
  assert.ok(REGIONAL.foul > 1 && REGIONAL.foul <= 1.5);
});
test('a technique of the realm\'s element does one job in a yard, once for each hero, and never the carrying or the choosing', () => {
  for (const e of REGIONAL_EVENTS) {
    const S = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, now: () => T0 })._S; S.addPlayer('a', { name: 'Wren', oath: e.oath, cls: 'sorcerer' });
    const p = S.players.get('a'), ev = startEvent(S, 'surge', e.oath), el = OATHS.find((o) => o.id === e.oath).element;
    for (let i = 0; i < 2; i++) { ev.until = S.t; for (let k = 0; k < 4; k++) S.tick(.05); } ev.waveAt = Infinity; assert.equal(ev.phase, 'response');
    const j = ev.jobs.find((x) => x.act === 'fix') ?? ev.jobs.find((x) => x.act === 'carry'); p.x = j.e.x; p.z = j.e.z; p.y = j.e.y; S.grid.move(p); S.pgrid.move(p);
    assert.equal(artAt(S, p, el === 'fire' ? 'frost' : 'fire', null, null), false, 'the wrong element'); p.combatUntil = S.t + 1e4; assert.equal(artAt(S, p, el, null, null), false, 'not in a fight'); p.combatUntil = 0;
    assert.equal(artAt(S, p, el, null, null), true, e.name); assert.equal(ev.tally.reduce((a, b) => a + b), 1); assert.equal([...ev.helpers.values()][0].job, 1);
    assert.equal(artAt(S, p, el, null, null), false, 'once');
  }
});
