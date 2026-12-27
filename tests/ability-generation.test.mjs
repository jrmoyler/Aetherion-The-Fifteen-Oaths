import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateAbilities, renderAbilities } from '../tools/generate-mmo-abilities.mjs';

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url)));
const registry = read('../CASTABLE_REGISTRY.json');
const supplement = read('../shared/ability-supplement.json');

test('shipped catalog is reproducible from both pinned sources', () => {
  assert.equal(renderAbilities(registry, supplement), fs.readFileSync(new URL('../shared/abilities.generated.js', import.meta.url), 'utf8'));
  const all = Object.values(generateAbilities(registry, supplement).abilities).flat();
  assert.equal(all.filter(a => a.sourceCommit === registry.sourceCommit).length, 100);
  assert.equal(all.filter(a => a.sourceCommit === supplement.sourceCommit).length, 323);
});

test('a preset cannot silently change identity or inject nonfinite combat geometry', () => {
  for (const mutate of [
    s => { s.castables[0].sourcePreset.uid = 'other/ability'; },
    s => { s.castables[0].sourceCatalog.range = Infinity; },
    s => { s.castables[0].sourcePreset.settings.radius = -1; },
    s => { s.castables[0].sourceCatalog.element = 'unknown'; },
    s => { s.sourceCommit = 'main'; },
    s => { s.castables.push(s.castables[0]); },
  ]) {
    const bad = structuredClone(supplement); mutate(bad);
    assert.throws(() => generateAbilities(registry, bad));
  }
});

// The thirty bars used to be derived from the catalogue's order, so the test compared a catalogue without the supplement. They
// are now chosen by hand (BARS in the generator), so what a source refresh must not do is change a name on a bar or lose one.
test('a source refresh neither moves nor silently drops a technique on a starting bar', () => {
  const { kits, abilities } = generateAbilities(registry, supplement);
  const shuffled = generateAbilities(registry, { ...supplement, castables: [...supplement.castables].reverse() }).kits;
  for (const [oath, classes] of Object.entries(kits)) for (const [cls, kit] of Object.entries(classes)) {
    assert.deepEqual(shuffled[oath][cls], kit);
    assert.equal(kit.length, 5);
    assert.equal(new Set(kit.map(a => a.id)).size, 5);
    assert.ok(kit.every(a => abilities[oath].some(b => b.id === a.id)));
  }
  assert.throws(() => generateAbilities(registry, { ...supplement, castables: [] }), /no technique/);
});
