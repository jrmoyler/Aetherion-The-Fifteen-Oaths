// matrix-sync: Eteru casts in the authoritative loadout. Unlocks follow level, Oath, attunement and rifts closed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATH_BY_ID } from '../../shared/oaths.js';
import { ABILITY_BY_ID, hotbarFor } from '../../shared/abilities.js';
import { eteruRows, eteruAbility, eteruForSlot, eteruLocks, eteruRow, ETERU_TIERS, ETERU_COUNT, ETERU_PLAYABLE } from '../../shared/eteru/index.js';
import { SLOT_BUDGET } from '../../shared/technique-tuning.js';
import { validate } from '../lib/validate.js';

const FIRE = 'oath-01', START = 1_700_000_000_000;
function world({ oath = FIRE, cls = 'sorcerer', saved, lvl = 30, rifts = 5 } = {}) {
  const sim = createSim({ seed: 11, now: () => START, campsPerRegion: 2, firstEventMs: 1e9, bots: 0 }), S = sim._S;
  sim.addPlayer('p', { name: 'Tester', oath, cls }, saved);
  const p = S.players.get('p'); p.lvl = lvl; p.riftClears = rifts;
  return { sim, S, p, send: (m) => sim.handle('p', validate(m) || m), run: (s) => { for (let i = 0; i < s * 20; i++) sim.tick(0.05); } };
}
const rows = eteruRows();
const pick = (f) => rows.find((r) => r.playable && f(r));

test('the loadout message carries an Eteru id through validation', () => {
  assert.deepEqual(validate({ t: 'loadout', slot: 2, ability: 'eteru/4930', extra: 1 }), { t: 'loadout', slot: 2, ability: 'eteru/4930' });
});

test('the catalogue is whole and some of it is playable', () => {
  assert.equal(rows.length, 4930); assert.equal(ETERU_COUNT, 4930);
  assert.ok(ETERU_PLAYABLE > 0, 'no cast has passed the in-world check');
  assert.equal(rows.filter((r) => r.playable).length, ETERU_PLAYABLE);
  assert.equal(Object.keys(ABILITY_BY_ID).length, 607, 'Eteru entries stay out of the catalogue enumeration');
  assert.equal(ABILITY_BY_ID['eteru/1'].name, rows[0].label);
  assert.equal(eteruRow('eteru/0'), null); assert.equal(eteruRow('eteru/4931'), null); assert.equal(eteruRow('eteru/01'), null); assert.equal(eteruRow('codex/permafrost'), null);
});

test('a cast of your own element is slotted through the real message, tuned to the slot, and cast', () => {
  const w = world(), { p } = w, row = pick((r) => r.element === 'fire' && r.cast === 'line' && !r.ultimate);
  w.run(1); w.send({ t: 'loadout', slot: 2, ability: row.uid });
  const a = p.hotbar[2], budget = SLOT_BUDGET[1];
  assert.equal(a.id, row.uid); assert.equal(a.cooldown, budget.cooldown); assert.equal(a.mana, budget.mana); assert.equal(a.foreign, undefined);
  assert.ok(a.damage >= 40 * 0.85 - 1 && a.damage <= 40 * 1.15 + 1, 'damage stays within 15% of the slot budget');
  assert.equal(a.element, 'fire'); assert.ok(a.school);
  w.send({ t: 'cast', slot: 2, aim: { x: p.x + 5, y: p.y, z: p.z } }); w.run(1);
  assert.ok(p.cds[2] > w.S.t, 'the cast went on cooldown');
  assert.ok(w.S.youState(p).loadout.includes(row.uid));
});

test('locks: level, rifts, reference-only casts, and the ultimate slot', () => {
  const low = world({ lvl: 1, rifts: 0 }), row = pick((r) => r.element === 'fire' && r.tier === 2);
  const before = low.p.hotbar.map((a) => a.id);
  low.run(1); low.send({ t: 'loadout', slot: 1, ability: row.uid });
  assert.deepEqual(low.p.hotbar.map((a) => a.id), before);
  assert.deepEqual(eteruLocks(low.p, row), [`Reach level ${ETERU_TIERS[2].level}.`, 'Close 1 rift.']);
  const w = world(), ult = pick((r) => r.ultimate && r.element === 'fire');
  if (ult) {
    assert.equal(eteruForSlot(w.p, 1, ult.uid), null, 'an ultimate takes the ultimate slot only');
    assert.equal(eteruForSlot(w.p, 5, ult.uid).castTime, 0.9);
  }
  assert.equal(eteruForSlot(w.p, 5, row.uid), null, 'an ordinary cast cannot be the ultimate');
  const ref = rows.find((r) => !r.playable);
  if (ref) { assert.equal(eteruForSlot(w.p, 1, ref.uid), null); assert.match(eteruLocks(w.p, ref)[0], /reference/); }
});

test('a cast of another element counts as foreign and needs attunement', () => {
  const w = world(), { p } = w, row = pick((r) => r.element === 'frost' && r.tier <= 1 && r.cast === 'zone');
  w.run(1); w.send({ t: 'loadout', slot: 1, ability: row.uid });
  assert.notEqual(p.hotbar[1].id, row.uid, 'unattuned');
  assert.match(eteruLocks(p, row).join(' '), /acquainted with Rime Archive/);
  p.covenant.attune['oath-02'] = 500; w.run(1); w.send({ t: 'loadout', slot: 1, ability: row.uid });
  assert.equal(p.hotbar[1].id, row.uid); assert.equal(p.hotbar[1].foreign, 'oath-02');
  assert.equal(p.hotbar[1].element, 'frost');
});

test('saves: an old save loads as before, and a saved Eteru loadout comes back', () => {
  const w = world(), { p } = w, row = pick((r) => r.element === 'fire' && r.cast === 'zone' && !r.ultimate);
  w.run(1); w.send({ t: 'loadout', slot: 3, ability: row.uid });
  const saved = JSON.parse(JSON.stringify(w.S.serialize ? w.S.serialize(p) : w.sim.save?.('p')));
  assert.ok(saved.loadout.includes(row.uid));
  const again = world({ saved: { ...saved, lvl: 30 } });
  assert.equal(again.p.hotbar[3].id, row.uid);
  const old = world({ saved: { loadout: hotbarFor(FIRE, 'sorcerer').slice(1).map((a) => a.id) } });
  assert.deepEqual(old.p.hotbar.map((a) => a.id), hotbarFor(FIRE, 'sorcerer').map((a) => a.id));
  const junk = world({ saved: { loadout: ['eteru/999999', 'eteru/x', null, {}, 'eteru/1'] } });
  assert.deepEqual(junk.p.hotbar.map((a) => a.id), hotbarFor(FIRE, 'sorcerer').map((a) => a.id));
});

test('every action maps onto a shape the simulation resolves', () => {
  for (const r of rows) {
    const a = eteruAbility(r.uid);
    assert.ok(['line', 'zone', 'self'].includes(a.shape), r.uid);
    assert.ok(OATH_BY_ID[a.oath].element === a.element);
    if (a.shape === 'zone') assert.ok(a.radius >= 2 && a.radius <= 5 && a.range >= 8 && a.range <= 24, r.uid);
    if (a.shape === 'line') assert.ok(a.range >= 8 && a.range <= 24, r.uid);
  }
});
