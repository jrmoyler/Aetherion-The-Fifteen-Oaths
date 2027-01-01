import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatTracker, createMusicDirector, createVoiceLimiter, createThrottle, createDucker, bestRarity, jitter, LAYER_MIX, LAYERS } from './adaptive.js';

test('combat tracker enters on a player-involved hit and exits only after calm + dwell', () => {
  const c = createCombatTracker({ enter: 1, exitHeat: 0.3, calm: 6, minDwell: 6, halfLife: 2.5 });
  assert.equal(c.add(0.5, 0), null, 'a weak event alone does not start combat');
  assert.equal(c.inCombat, false);
  assert.equal(c.add(0.6, 0.5), 'enter');
  assert.equal(c.inCombat, true);
  assert.equal(c.add(1, 1), null, 'already in combat');
  for (let t = 1; t < 7; t += 0.25) assert.equal(c.update(t), null, `still in combat at ${t}`);
  // keep fighting: combat persists
  c.add(1.2, 8);
  assert.equal(c.update(13), null, 'calm window restarts after every event');
  let exitAt = null;
  for (let t = 13; t < 40 && exitAt == null; t += 0.25) if (c.update(t) === 'exit') exitAt = t;
  assert.ok(exitAt >= 14 && exitAt < 25, `exits after calm period (got ${exitAt})`);
  assert.equal(c.inCombat, false);
});

test('combat tracker hysteresis: no flicker from sparse hits, minimum dwell honoured', () => {
  const c = createCombatTracker({ enter: 1, calm: 3, minDwell: 8, halfLife: 1 });
  c.add(1.2, 0);
  assert.equal(c.inCombat, true);
  assert.equal(c.update(5), null, 'minDwell keeps combat on even after calm');
  assert.equal(c.update(8.1), 'exit');
  // a hit every 4s with a short half-life never accumulates enough heat to re-enter at 0.5 weight
  let entered = false;
  for (let t = 10; t < 60; t += 4) if (c.add(0.5, t) === 'enter') entered = true;
  assert.equal(entered, false);
  assert.equal(c.reset(70), null);
  c.add(5, 71); assert.equal(c.reset(72), 'exit');
});

test('music director state machine: title → explore → combat → rift → back', () => {
  const d = createMusicDirector({ riftGrace: 10 });
  assert.equal(d.state, 'title');
  d.setScene('game'); d.update(0);
  assert.equal(d.state, 'explore');
  d.setCombat(true); assert.equal(d.state, 'combat');
  d.riftStart('r1', 1, { waves: 4, timeLimit: 60 });
  assert.equal(d.state, 'rift');
  const l0 = d.levels().rift;
  d.riftWave('r1', 2, 4, 5); assert.equal(d.riftProgress, 0.5);
  assert.ok(d.levels().rift > l0, 'rift layer intensifies with waves');
  assert.equal(d.riftWave('other', 4, 4, 6), 'rift', 'events for another rift are ignored');
  assert.equal(d.riftProgress, 0.5);
  assert.equal(d.riftEnd('other'), false);
  assert.equal(d.riftEnd('r1'), true);
  assert.equal(d.state, 'combat');
  d.setCombat(false); assert.equal(d.state, 'explore');
  d.setScene('title'); assert.equal(d.state, 'title');
});

test('music director drops a rift that never reports its end and goes silent after death', () => {
  const d = createMusicDirector({ riftGrace: 10 });
  d.setScene('game');
  d.riftStart('r', 0, { waves: 3, timeLimit: 30 });
  assert.equal(d.update(39), 'rift');
  assert.equal(d.update(41), 'explore');
  d.died(50); d.update(50);
  assert.equal(d.state, 'silent');
  assert.equal(d.update(55), 'explore');
});

test('layer mixes: combat brings in drums/bass, exploration keeps them out', () => {
  for (const s of Object.keys(LAYER_MIX)) for (const k of LAYERS) assert.ok(LAYER_MIX[s][k] >= 0 && LAYER_MIX[s][k] <= 1, `${s}.${k}`);
  assert.equal(LAYER_MIX.explore.perc, 0); assert.equal(LAYER_MIX.explore.bass, 0);
  assert.equal(LAYER_MIX.combat.perc, 1); assert.equal(LAYER_MIX.combat.rift, 0);
  assert.ok(LAYER_MIX.rift.rift > 0);
});

test('voice limiter: global budget steals oldest, category caps and priorities', () => {
  const v = createVoiceLimiter({ max: 4, caps: { foot: 1 } });
  const a = v.acquire('impact', 1), b = v.acquire('impact', 1);
  assert.deepEqual(a.evict, []); assert.equal(v.size, 2);
  const f1 = v.acquire('foot', 0); const f2 = v.acquire('foot', 0);
  assert.deepEqual(f2.evict, [f1.id], 'category cap steals within the category');
  assert.equal(v.count('foot'), 1);
  v.acquire('stinger', 5);
  assert.equal(v.size, 4);
  const big = v.acquire('hurt', 4);
  assert.deepEqual(big.evict, [f2.id], 'lowest priority goes first');
  const c = v.acquire('impact', 1);
  assert.deepEqual(c.evict, [a.id], 'then the oldest of equal priority');
  assert.equal(v.size, 4);
  // a low-priority voice cannot steal from a full set of higher-priority voices
  const w = createVoiceLimiter({ max: 2 });
  w.acquire('stinger', 5); w.acquire('stinger', 5);
  assert.equal(w.acquire('foot', 0), null);
  assert.equal(w.size, 2);
  assert.ok(v.release(b.id)); assert.equal(v.size, 3);
});

test('helpers: rarity ranking, jitter range, throttle', () => {
  assert.equal(bestRarity([{ rarity: 'rare' }, { rarity: 'legendary' }, { rarity: 'common' }]), 'legendary');
  assert.equal(bestRarity([]), null);
  for (let i = 0; i < 200; i++) { const j = jitter(40); assert.ok(j > 0.976 && j < 1.024); }
  const th = createThrottle();
  assert.equal(th.allow('k', 0, 1), true); assert.equal(th.allow('k', 0.5, 1), false); assert.equal(th.allow('k', 1.2, 1), true);
});

test('a heavy blow takes the music to half in 40 ms and gives it back in 250', () => {
  const d = createDucker(); assert.equal(d.at(5), 1); assert.ok(d.hit(5));
  assert.ok(Math.abs(d.at(5.04) - .5) < 1e-9); assert.ok(d.at(5.02) > .7); assert.ok(Math.abs(d.at(5.1 + .125) - .75) < 1e-9); assert.equal(d.at(5.36), 1);
});
test('rapid blows neither stack nor pump, and a deeper duck keeps the music', () => {
  const d = createDucker(); let low = 1, rises = 0, before = .5;
  for (let t = 0; t < 4; t += .01) {
    if (Math.round(t * 100) % 30 === 0) d.hit(t);
    const v = d.at(t + .005); low = Math.min(low, v); if (t > .6) { if (v > before + 1e-6) rises++; before = v; }
  }
  assert.ok(low >= .5 - 1e-9, 'never below -6 dB'); assert.equal(rises, 0, 'held down through the flurry');
  assert.equal(d.at(10), 1);
  const s = createDucker(); s.push(0, .35, 1.6, 1.4); s.hit(.5); assert.ok(Math.abs(s.at(1) - .35) < 1e-9, 'a stinger is not cut short'); assert.ok(s.at(2.5) < 1);
});
