import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../../../shared/oaths.js';
import { forerunner, kindsOf, realmAt } from './forerunner.js';

const settle = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
const library = () => { const asked = []; return { asked, base: 'a/', creatureUrl: async (kind, oath) => `${kind}-${oath}`, load: async url => { asked.push(url); return {}; } }; };

test('a realm\'s creatures are fetched once, before they are met', async () => {
  const assets = library(), ahead = forerunner(assets, { idle: fn => fn(), thrifty: false }), [a, b] = OATHS, at = o => ({ x: o.center[0], z: o.center[1] });
  assert.equal(realmAt(...a.center), a.id);
  ahead.follow(at(a)); ahead.follow(at(a)); await settle();
  assert.deepEqual(assets.asked, ['a/denizens.glb', ...kindsOf(a.id).map(k => `${k}-${a.id}`)]);
  ahead.follow(at(b)); await settle(); assert.equal(assets.asked.filter(u => u === 'a/denizens.glb').length, 1);
  assert.ok(assets.asked.length > kindsOf(a.id).length + 1); const n = assets.asked.length;
  ahead.stop(); ahead.follow(at(a)); await settle(); assert.equal(assets.asked.length, n);
});

test('nothing is fetched ahead on a metered line', async () => {
  const assets = library(); forerunner(assets, { idle: fn => fn(), thrifty: true }).follow({ x: 0, z: 0 }); await settle(); assert.equal(assets.asked.length, 0);
});
