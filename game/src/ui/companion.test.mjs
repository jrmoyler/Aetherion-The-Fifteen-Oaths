import test from 'node:test';
import assert from 'node:assert/strict';
import { HELLO, LINES } from './companion-lines.js';
import { CALL, MEMORY, callLines, memoryLines } from './companion-memory.js';
import { CHOICES, QUEST_BY_ID } from '../../../shared/saga/index.js';
import { createPicker, createWatch, EVENTS, LATE, placeLine, readingTime, REPEAT } from './companion-picker.js';

/** A small seeded generator (mulberry32). */
const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const all = { ...LINES, hello: HELLO }, his = [...Object.values(CALL).flat(), ...Object.values(MEMORY).flatMap((o) => Object.values(o).flat())];

test('ten lines for each of at least ten events, none twice, none too long for two lines on a phone', () => {
  const kinds = Object.keys(LINES); assert.ok(kinds.length >= 10);
  for (const k of kinds) { assert.equal(LINES[k].length, 10, k); assert.ok(EVENTS[k], `${k} has its pacing`); }
  const lines = [...Object.values(all).flat(), ...his]; assert.equal(new Set(lines).size, lines.length);
  for (const l of lines) { assert.ok(l.length <= 84, `${l.length}: ${l}`); assert.match(l, /[.!?]$/); assert.doesNotMatch(l, /\u2014/); }
});

test('no line says how to play', () => {
  for (const l of [...Object.values(all).flat(), ...his]) assert.doesNotMatch(l, /\b(press|click|button|key|tap|dodge|parry|block|cooldown|ability|level up|hit points|stamina|quest|sprint|menu)\b/i, l);
});

test('a long and busy hour: one line at a time, nothing twice in five minutes, never late', () => {
  for (const seed of [1, 7, 42, 2026]) {
    const rng = seeded(seed), p = createPicker({ lines: all, rng }), kinds = Object.keys(LINES), said = new Map(), heardAt = new Map(); let until = -1, count = 0;
    for (let t = 0; t < 3600; t += .1) {
      if (rng() < .05) { const k = kinds[Math.floor(rng() * kinds.length)]; if (p.hear(k, t)) heardAt.set(k, t); }
      const s = p.tick(t, rng() < .2); if (!s) continue;
      assert.ok(t >= until, 'two at once'); assert.ok(t - heardAt.get(s.kind) <= LATE + 1e-9 && LATE < .5, 'late');
      if (said.has(s.text)) assert.ok(t - said.get(s.text) >= REPEAT, `again after ${t - said.get(s.text)}: ${s.text}`);
      said.set(s.text, t); until = t + s.ms / 1000; count++;
    }
    assert.ok(count > 30 && count < 300, `${count} lines in an hour`);
  }
});

test('the same kind over and over runs through its ten lines before any returns', () => {
  const p = createPicker({ lines: all, rng: seeded(3) }), got = [];
  for (let t = 0; got.length < 10; t += 40) { p.hear('boss', t); const s = p.tick(t); if (s) got.push(s.text); }
  assert.equal(new Set(got).size, 10);
});

test('the weightier of two moments is the one remarked on, and it may speak sooner after another', () => {
  const p = createPicker({ lines: all, rng: () => 0 });
  assert.ok(p.hear('guard', 0)); assert.ok(p.hear('boss', .1)); assert.ok(!p.hear('fall', .2)); assert.equal(p.tick(.2).kind, 'boss');
  assert.ok(p.hear('fall', 12)); assert.equal(p.tick(12), null, 'a fall waits out the silence'); assert.ok(p.hear('victory', 12.2)); assert.equal(p.tick(12.2).kind, 'victory');
});

test('a quiet moment drops the remark and does not save it for later', () => {
  const p = createPicker({ lines: all, rng: () => 0 }); p.hear('fall', 0);
  assert.equal(p.tick(.1, true), null); assert.equal(p.tick(.6, false), null); assert.ok(p.hear('fall', 1)); assert.ok(p.tick(1.3));
});

test('rare speaks far less often than on, off not at all', () => {
  const count = (mode) => { const rng = seeded(9), p = createPicker({ lines: all, rng, mode: () => mode }), kinds = Object.keys(LINES); let n = 0; for (let t = 0; t < 7200; t += .2) { if (rng() < .05) p.hear(kinds[Math.floor(rng() * kinds.length)], t); if (p.tick(t)) n++; } return n; };
  const on = count('on'), rare = count('rare'); assert.equal(count('off'), 0); assert.ok(rare > 0 && rare < on * .6, `${rare} of ${on}`);
});

test('he remembers what was decided with him, and nothing that was not', () => {
  for (const id of Object.keys(CALL)) assert.ok(QUEST_BY_ID[id]);
  for (const [key, opts] of Object.entries(MEMORY)) assert.deepEqual(Object.keys(opts).sort(), Object.keys(CHOICES[key].opts).sort(), `${key}: every answer is remembered`);
  assert.deepEqual(memoryLines({ choices: { 'way-legend': 'audit' } }), MEMORY['way-legend'].audit);
  assert.deepEqual(callLines({ available: [{ id: 'kiln-1' }, { id: 'way-1' }] }), CALL['way-1']);
  for (const bad of [undefined, null, {}, { choices: 3, available: 'x' }, { choices: { 'way-legend': 'constructor', __proto__: null }, available: [null] }]) { assert.deepEqual(memoryLines(bad), []); assert.deepEqual(callLines(bad), []); }
  assert.ok(EVENTS.call && EVENTS.memory);
});

test('a line stays long enough to read', () => { for (const l of [...Object.values(all).flat(), ...his]) assert.ok(l.length / (readingTime(l) / 1000) <= 20, l); });

const still = { alive: true, hp: 1, x: 0, z: 0, level: 5, riding: false, gliding: false, foes: [], foeAlive: () => true };
const run = (w, from, to, make) => { const out = []; for (let t = from; t < to; t += .25) out.push(...w.step({ ...still, ...make(t) }, t)); return out; };

test('the watch sees a fight left behind, but not one that was won', () => {
  const away = (foeAlive) => { const w = createWatch(); w.step(still, 0); w.exchange('m1', 0, 0, 0); return run(w, .25, 10, (t) => ({ x: t * 6, foeAlive })); };
  assert.deepEqual(away(() => true), ['flee']); assert.deepEqual(away(() => false), []);
});

test('near death once until healed; a fallen hero is left in peace', () => {
  const w = createWatch(); assert.deepEqual(run(w, 0, 2, (t) => ({ hp: .1 })), ['low']); assert.deepEqual(run(w, 2, 3, () => ({ hp: .3 })), []); assert.deepEqual(run(w, 3, 4, () => ({ hp: .1 })), []);
  run(w, 4, 5, () => ({ hp: .8 })); assert.deepEqual(run(w, 5, 6, () => ({ hp: .1 })), ['low']);
  assert.deepEqual(run(createWatch(), 0, 2, () => ({ hp: 0, alive: false })), []);
});

test('idling, a gallop, a glide and a wall of stronger foes each speak once', () => {
  assert.deepEqual(run(createWatch(), 0, 120, () => ({})), ['idle']);
  assert.deepEqual(run(createWatch(), 0, 20, (t) => ({ x: t * 14, riding: true })), ['ride']); assert.deepEqual(run(createWatch(), 0, 20, (t) => ({ x: t * 9, riding: true })), [], 'a trot is not fast');
  assert.deepEqual(run(createWatch(), 0, 9, (t) => ({ x: t * 11, gliding: true })), ['glide']);
  const foes = (n, level) => Array.from({ length: n }, () => ({ level, d: 12 }));
  assert.deepEqual(run(createWatch(), 0, 5, (t) => ({ x: t, foes: foes(3, 10) })), ['outmatched']); assert.deepEqual(run(createWatch(), 0, 5, (t) => ({ x: t, foes: foes(2, 30) })), []); assert.deepEqual(run(createWatch(), 0, 5, (t) => ({ x: t, foes: foes(6, 8) })), []);
});

test('only a blow that was marked counts as one that could be seen coming', () => {
  const w = createWatch(); w.marked('b', 10, 1.5); assert.ok(!w.wasMarked('b', 10.5)); assert.ok(w.wasMarked('b', 11.6)); assert.ok(!w.wasMarked('b', 11.7), 'once'); assert.ok(!w.wasMarked('c', 11.6));
});

test('the line stands clear of everything, keeps its place, and gives way when there is none', () => {
  const columns = [{ x: 10, top: 50, bottom: 300 }, { x: 200, top: 0, bottom: 100 }], chat = { l: 0, t: 200, r: 150, b: 300 };
  const at = placeLine({ w: 100, h: 40, columns, taken: [chat] }); assert.equal(at.x, 10); assert.ok(at.y + 40 < 200);
  assert.deepEqual(placeLine({ w: 100, h: 40, columns, taken: [chat], keep: at }), at);
  assert.equal(placeLine({ w: 100, h: 40, columns, taken: [{ l: 0, t: 0, r: 180, b: 300 }] }).x, 200); assert.equal(placeLine({ w: 100, h: 40, columns, taken: [{ l: 0, t: 0, r: 400, b: 400 }] }), null);
});
