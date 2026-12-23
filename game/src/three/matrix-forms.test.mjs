import test from 'node:test';
import assert from 'node:assert/strict';
import { FX_KEYS } from './fx-palette.js';
import { SCHOOL_FORMS, boltBodies, fieldGeometry } from './matrix-forms.js';
import { SHOT_CIRCLES, ownCircles } from './shot-circles.js';

const FAMILIES = ['weave', 'worldshape', 'convergence', 'stance', 'counter', 'tactical', 'systemic', 'signature', 'bolt'];

test('every school has pieces of its own, sound in every family and light enough for a crowd', () => {
  assert.deepEqual(Object.keys(SCHOOL_FORMS).sort(), [...FX_KEYS].sort());
  for (const family of FAMILIES) {
    const seen = new Set();
    for (const school of FX_KEYS) {
      const g = fieldGeometry({ school, family, radius: 3.6, sigil: 12 }), { position, foot, facet } = g.attributes;
      for (const a of [position, foot, facet]) assert.ok(a.array.every(Number.isFinite), `${school}/${family}`);
      assert.ok(Math.max(...g.index.array) < position.count);
      assert.ok(g.index.count / 3 < 14000, `${school}/${family} ${g.index.count / 3}`);
      const box = Array.from({ length: 3 }, (_, k) => { let m = 0; for (let i = k; i < position.array.length; i += 3) m += Math.abs(position.array[i] + foot.array[i]); return m.toFixed(1); }).join();
      assert.ok(!seen.has(box), `${school}/${family} repeats another school`); seen.add(box);
    }
  }
});

test('the drawn edge stays on the radius the server hits', () => {
  for (const school of FX_KEYS) for (let i = 0; i < 96; i++) assert.ok(Math.abs(SCHOOL_FORMS[school].rim(i / 96 * Math.PI * 2) - 1) <= .13, school);
});

test('low quality drops the small filler pieces', () => {
  const at = detail => fieldGeometry({ school: 'frost', family: 'worldshape', radius: 5, sigil: 3, detail }).index.count;
  assert.ok(at(.3) < at(1));
});

test('bolts of one school share their buffers and release them', () => {
  const bodies = boltBodies(), a = bodies.take('fire'), b = bodies.take('fire'), c = bodies.take('frost');
  assert.equal(a.geometry, b.geometry); assert.equal(a.material, b.material); assert.notEqual(a.geometry, c.geometry);
  let gone = 0; a.geometry.addEventListener('dispose', () => gone++); bodies.dispose(); assert.equal(gone, 1);
});

test('a shot lights a circle of its own shape and colour, whatever gold the pack asks for', () => {
  const calls = []; const context = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { calls.push(k); }, set: (o, k, v) => (o[k] = v, true) });
  const canvas = { width: 2048, height: 2048, getContext: () => context };
  const colour = { hex: '', set(h) { this.hex = h; } }, glow = [];
  const runes = { extent: 5.9, _baseColor: colour, texture: { image: canvas }, glowTexture: { image: canvas }, reset() { this._baseColor.set('#d4b77a'); }, setGlow(c) { glow.push(c); }, setTint() {} };
  const mark = ownCircles('vfx-shots', runes);
  mark('cryo'); assert.equal(colour.hex, SHOT_CIRCLES['vfx-shots'].cryo.color); assert.ok(runes.texture.needsUpdate); assert.ok(calls.length > 40);
  runes.reset(); assert.equal(colour.hex, SHOT_CIRCLES['vfx-shots'].cryo.color);
  runes.setGlow('#ffae42', 1); assert.equal(glow.at(-1), SHOT_CIRCLES['vfx-shots'].cryo.color);
  const drawn = calls.length; mark('cryo'); assert.equal(calls.length, drawn); // the same spell again costs no redraw
  mark('solar'); assert.ok(calls.length > drawn);
  const all = Object.values(SHOT_CIRCLES).flatMap(p => Object.values(p).map(m => m.color)); assert.equal(all.length, 20); assert.equal(new Set(all).size, 20);
});
