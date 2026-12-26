// The element taxonomy: fifteen Oath forces, twenty-three schools, and a combat identity for every force.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OATHS } from '../shared/oaths.js';
import {
  ELEMENTS, SCHOOLS, SCHOOL_IDS, SCHOOL_ELEMENT, ELEMENT_SCHOOLS, ELEMENT_LABEL,
  elementOf, schoolOf, categoryOf, categoryProblems, filterByCategory, categoryCounts, schoolFits,
} from '../shared/ability-elements.js';
import { ELEMENT_STATUS, STATUSES, REACTIONS, ELEMENT_MOD } from '../shared/sim/data.js';
import { ULTIMATES } from '../shared/ultimates.js';

test('fifteen elements in Oath order, twenty-three schools, each school in exactly one family', () => {
  assert.deepEqual(ELEMENTS, OATHS.map((o) => o.element));
  assert.equal(SCHOOL_IDS.length, 23);
  for (const el of ELEMENTS) {
    assert.equal(ELEMENT_SCHOOLS[el][0], el, 'the primary school leads its family');
    assert.ok(ELEMENT_LABEL[el]);
  }
  assert.equal(Object.values(ELEMENT_SCHOOLS).flat().length, 23);
  for (const id of SCHOOL_IDS) {
    const s = SCHOOLS[id];
    assert.ok(ELEMENTS.includes(s.element));
    assert.match(s.color, /^#[0-9a-f]{6}$/);
    assert.ok(s.label && s.verb && s.glyph.startsWith('M'));
  }
  assert.equal(new Set(SCHOOL_IDS.map((id) => SCHOOLS[id].label)).size, 23);
});

test('the schools are the Ability Matrix elements, by the same keys', () => {
  // The vendored Matrix catalogue names its elements with these keys; upstream's Eteru catalogue uses the same 23.
  const src = fs.readFileSync(new URL('../shared/abilities.generated.js', import.meta.url), 'utf8');
  const used = new Set([...src.matchAll(/school: '([a-z]+)'/g)].map((m) => m[1]));
  for (const k of used) assert.ok(SCHOOL_IDS.includes(k), `catalogue school ${k} is in the taxonomy`);
});

test('every school colour is the mid tone of its effects palette', async () => {
  const { FX_PALETTE } = await import('../game/src/three/fx-palette.js');
  for (const id of SCHOOL_IDS) {
    assert.ok(FX_PALETTE[id], `${id} has an effects palette`);
    const mid = FX_PALETTE[id].mid;
    const hex = typeof mid === 'number' ? '#' + mid.toString(16).padStart(6, '0') : String(mid).toLowerCase();
    assert.equal(SCHOOLS[id].color, hex, `${id} badge colour follows FX_PALETTE.mid`);
  }
});

test('every element has a combat identity: an on-hit status, a reaction it triggers, and directed modifiers', () => {
  for (const el of ELEMENTS) {
    const st = ELEMENT_STATUS[el];
    assert.ok(st && STATUSES[st[0]], `${el} has a status`);
    assert.ok(REACTIONS.some((r) => r.el === el), `${el} triggers a reaction`);
    assert.ok(ELEMENT_MOD[el], `${el} has modifiers`);
  }
  for (const r of REACTIONS) {
    assert.ok(STATUSES[r.on], `${r.name} reads a real status`);
    assert.ok(r.mul > 1 && r.mul <= 1.5, `${r.name} is bounded`);
    if (r.then) assert.ok(STATUSES[r.then[0]]);
  }
  assert.equal(new Set(REACTIONS.map((r) => r.name)).size, REACTIONS.length);
});

test('elementOf and schoolOf answer for catalogue entries, basics, statuses and ultimates', () => {
  assert.equal(elementOf({ element: 'earth', school: 'crystal' }), 'earth');
  assert.equal(schoolOf({ element: 'earth', school: 'crystal' }), 'crystal');
  assert.equal(elementOf({ school: 'gravity' }), 'cosmic');
  assert.equal(elementOf({ element: 'holy' }), 'light', 'a school written into element resolves to its force');
  assert.equal(elementOf({ id: 'basic', element: null }, { element: 'storm' }), 'storm');
  assert.equal(schoolOf({ id: 'basic', element: null }, { element: 'storm' }), 'storm');
  assert.equal(elementOf('status/burn'), 'fire');
  assert.equal(elementOf('lava'), 'fire');
  assert.equal(elementOf({ id: 'x' }), null);
  assert.equal(elementOf(null, null), null);
  assert.ok(schoolFits('wind', 'sound') && !schoolFits('wind', 'crystal'));
  assert.deepEqual(categoryProblems({ element: 'fire', school: 'frost' }), ['school frost is outside the fire family']);
  assert.deepEqual(categoryProblems({ element: 'fire' }), ['no school']);
  const c = categoryOf({ element: 'light', school: 'holy' });
  assert.deepEqual([c.label, c.elementLabel, c.primary], ['Holy', 'Light', false]);
  assert.equal(filterByCategory(ULTIMATES, { element: 'cosmic' }).length, 2);
  assert.equal(filterByCategory(ULTIMATES, { school: 'gravity' }).length, 1);
  const n = categoryCounts(ULTIMATES);
  assert.equal(Object.values(n.elements).reduce((a, b) => a + b, 0), 30);
  for (const el of ELEMENTS) assert.equal(n.elements[el], 2);
});
