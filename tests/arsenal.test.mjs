import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { ARSENAL_WEAPONS, ARSENAL_ARMOR, ARSENAL_COMMIT, CANON_ARMS, EXALTED_ARMS, SHIELD_LADDER, ELEMENTAL_CHANCE, ARMOR_FAMILIES, canonWeapon, arsenalForGear, arsenalEntry, arsenalLength, FAMILY_LABEL } from '../shared/arsenal.js';
import { PROCEDURAL_WEAPONS, PROCEDURAL_KINDS, WEAPON_KINDS, OFFHAND_KINDS, ELEMENTS, elementalKey } from '../shared/arsenal-procedural.js';
import { WEAPON_CLASSES, KIND_CLASS, weaponClassId, weaponClassOf } from '../shared/weapon-classes.js';
import { ELEMENT_STATUS } from '../shared/sim/data.js';
import { makeRng } from '../shared/sim/util.js';
import { OATHS } from '../shared/oaths.js';
import { makeGear, LOOT_SLOTS } from '../shared/sim/items.js';
import { GEAR_SLOTS, RARITIES } from '../shared/sim/data.js';

const asset = (rel) => new URL(`../game/public/assets/arsenal/${rel}`, import.meta.url);
const rng = Object.assign(() => 0.5, { pick: (list) => list[0] });

test('all 75 forged weapons ship LOD 1 and 2 as real binary glTF, with a preview still', () => {
  assert.match(ARSENAL_COMMIT, /^[a-f0-9]{40}$/);
  assert.equal(Object.keys(ARSENAL_WEAPONS).length, 75);
  for (const [id, weapon] of Object.entries(ARSENAL_WEAPONS)) {
    assert.ok(FAMILY_LABEL[weapon.family], id);
    assert.ok(weapon.sockets.includes('grip.primary'), `${id} needs a grip socket to be carried`);
    for (const level of [1, 2]) {
      const bytes = readFileSync(asset(weapon.lods[level].path));
      assert.equal(bytes.toString('latin1', 0, 4), 'glTF', id);
      assert.equal(bytes.length, weapon.lods[level].bytes, id);
    }
    assert.ok(weapon.lods[2].triangles < weapon.lods[1].triangles, id);
    assert.ok(statSync(asset(weapon.preview)).size > 500, id);
  }
});

test('every Oath discipline maps to forged weapons that exist; armor covers each gear slot at five tiers', () => {
  for (const oath of OATHS) for (const cls of ['ninja', 'sorcerer']) {
    const list = CANON_ARMS[oath.id][cls];
    assert.ok(list.length >= 2, `${oath.id} ${cls} needs a kindred piece for rare drops`);
    for (const key of list) assert.ok(ARSENAL_WEAPONS[`arsenal:${key}`], key);
    assert.equal(canonWeapon(oath.id, cls), `arsenal:${list[0]}`);
  }
  assert.equal(Object.keys(ARSENAL_ARMOR).length, 60);
  for (const families of Object.values(ARMOR_FAMILIES)) for (const family of families) for (let tier = 1; tier <= 5; tier++) {
    const entry = ARSENAL_ARMOR[`arsenal:armor/${family}/0${tier}`];
    assert.ok(entry && existsSync(asset(entry.preview)), `${family} ${tier}`);
  }
});

test('generated gear always resolves to an arsenal piece; the look is stable and follows the item seed alone', () => {
  for (const oath of OATHS) for (const cls of ['ninja', 'sorcerer']) for (const slot of LOOT_SLOTS) for (const rarity of RARITIES) {
    const item = makeGear(rng, { oath: oath.id, cls, lvl: 5, slot, rarity: rarity.id });
    assert.ok(arsenalEntry(item.arsenal), `${item.name} -> ${item.arsenal}`);
    assert.equal(arsenalForGear({ slot, oath: oath.id, cls, rarity: rarity.id, seed: item.id, name: item.name }), item.arsenal);
    if (slot === 'weapon' && rarity.id === 'common') assert.equal(item.arsenal, canonWeapon(oath.id, cls));
    if (slot === 'weapon' && rarity.id === 'epic') assert.notEqual(item.arsenal, canonWeapon(oath.id, cls));
    assert.equal(item.element, PROCEDURAL_WEAPONS[item.arsenal]?.build.element, 'only a code-built piece carries an element');
  }
  assert.deepEqual(LOOT_SLOTS, [...GEAR_SLOTS, 'offhand']);
});

// Every look a drop of one discipline and rarity can take, found by rolling, not by reading the tables.
function rolled(slot, rarity, count = 400) {
  const seen = new Map();
  const roll = makeRng(75);
  for (const oath of OATHS) for (const cls of ['ninja', 'sorcerer']) for (let i = 0; i < count; i++) {
    const item = makeGear(roll, { oath: oath.id, cls, lvl: 10, slot, rarity });
    if (!seen.has(item.arsenal)) seen.set(item.arsenal, `${oath.id} ${cls}`);
  }
  return seen;
}

test('all 75 forged weapons can be rolled, and the rarity ladder keeps the exalted pieces for epic and legendary', () => {
  const byRarity = Object.fromEntries(RARITIES.map((r) => [r.id, rolled('weapon', r.id)]));
  const shields = new Map(RARITIES.flatMap((r) => [...rolled('offhand', r.id, 60)]));
  const forged = (map) => new Set([...map.keys()].filter((key) => ARSENAL_WEAPONS[key]));
  const reachable = new Set([...Object.values(byRarity).flatMap((map) => [...forged(map)]), ...forged(shields)]);
  assert.deepEqual(Object.keys(ARSENAL_WEAPONS).filter((key) => !reachable.has(key)), [], 'forged weapons no roll produces');
  assert.equal(reachable.size, 75);

  const low = new Set([...forged(byRarity.common), ...forged(byRarity.uncommon), ...forged(byRarity.rare)]);
  const epic = forged(byRarity.epic), legendary = forged(byRarity.legendary);
  for (const key of epic) assert.ok(!low.has(key), `${key} is epic and must not drop at rare or below`);
  for (const key of legendary) assert.ok(!low.has(key) && !epic.has(key), `${key} is legendary only`);
  assert.ok(epic.size >= 12 && legendary.size >= 8);
  // Common and uncommon are always the discipline's canon piece; no elemental piece comes below rare.
  for (const rarity of ['common', 'uncommon']) for (const key of byRarity[rarity].keys()) assert.ok(ARSENAL_WEAPONS[key], key);
  for (const oath of OATHS) for (const cls of ['ninja', 'sorcerer']) {
    const x = EXALTED_ARMS[oath.id][cls];
    assert.ok(x.epic.length && x.legendary.length, `${oath.id} ${cls}`);
    for (const key of [...x.epic, ...x.legendary]) assert.ok(ARSENAL_WEAPONS[`arsenal:${key}`], key);
  }
  // Off hand: one forged shield per rarity, plain to ornate.
  RARITIES.forEach((r, i) => {
    const looks = [...rolled('offhand', r.id, 40).keys()].filter((key) => ARSENAL_WEAPONS[key]);
    assert.deepEqual(looks, [`arsenal:${SHIELD_LADDER[i]}`]);
  });
});

test('a share of rare and better weapons are elemental pieces of the Oath they come from', () => {
  for (const [i, r] of RARITIES.entries()) {
    const roll = makeRng(9);
    let elemental = 0;
    const n = 3000;
    for (let k = 0; k < n; k++) {
      const item = makeGear(roll, { oath: 'oath-03', cls: 'ninja', lvl: 10, slot: 'weapon', rarity: r.id });
      if (item.element) { elemental++; assert.equal(item.element, 'storm'); }
    }
    assert.ok(Math.abs(elemental / n * 100 - ELEMENTAL_CHANCE[i]) < 4, `${r.id}: ${elemental / n}`);
  }
  const seen = new Set();
  const roll = makeRng(3);
  for (const oath of OATHS) for (let k = 0; k < 600; k++) for (const slot of ['weapon', 'offhand']) {
    const item = makeGear(roll, { oath: oath.id, cls: k % 2 ? 'ninja' : 'sorcerer', lvl: 10, slot, rarity: 'legendary' });
    if (item.element) seen.add(item.arsenal);
  }
  assert.equal(seen.size, 150, 'every elemental piece drops in its own realm');
  const forced = makeGear(roll, { oath: 'oath-01', cls: 'ninja', lvl: 4, slot: 'weapon', rarity: 'rare', forge: { kind: 'whip', element: 'frost' } });
  assert.equal(forced.arsenal, 'arsenal:elemental/frost-whip');
  assert.equal(forced.element, 'frost');
});

test('the code-built elemental arsenal is complete, well formed and collides with nothing', () => {
  assert.equal(ELEMENTS.length, 15);
  assert.deepEqual(ELEMENTS, OATHS.map((o) => o.element));
  const kinds = Object.keys(PROCEDURAL_KINDS);
  assert.equal(kinds.length, 10);
  assert.deepEqual([...WEAPON_KINDS, ...OFFHAND_KINDS].sort(), [...kinds].sort());
  assert.equal(Object.keys(PROCEDURAL_WEAPONS).length, 150);
  const names = new Set();
  for (const element of ELEMENTS) {
    assert.ok(ELEMENT_STATUS[element], `${element} has a status to apply`);
    for (const kind of kinds) {
      const key = elementalKey(element, kind), w = PROCEDURAL_WEAPONS[key], k = PROCEDURAL_KINDS[kind];
      assert.ok(w, key);
      assert.ok(!ARSENAL_WEAPONS[key] && !ARSENAL_ARMOR[key], `${key} collides with a forged id`);
      assert.equal(arsenalEntry(key), w);
      assert.deepEqual(w.build, { kind, element, school: w.build.school, oath: OATHS.find((o) => o.element === element).id });
      assert.ok(typeof w.build.school === 'string' && w.build.school.length > 2);
      assert.equal(w.preview, null);
      assert.equal(w.lods, undefined);
      assert.ok(FAMILY_LABEL[w.family] && w.family === k.family && w.hit === k.hit);
      assert.ok(w.dims.length === 3 && w.dims.every((d) => d > 0.02 && d < 2.5), key);
      assert.equal(arsenalLength(key), Math.max(...w.dims));
      assert.ok(w.sockets.includes('grip.primary') && w.sockets.includes('edge.tip'));
      assert.ok(k.grip >= 0 && k.grip < w.dims[1] && k.edge[0] < k.edge[1] && k.edge[1] <= w.dims[1], kind);
      assert.equal(!!k.muzzle, w.sockets.includes('vfx.muzzle'));
      assert.ok(!names.has(w.name), w.name); names.add(w.name);
      // The class a piece fights as comes from its key alone, and agrees with the kind table.
      assert.equal(weaponClassId(key), KIND_CLASS[kind]);
      assert.ok(WEAPON_CLASSES[KIND_CLASS[kind]]);
    }
  }
  assert.deepEqual(Object.keys(KIND_CLASS).sort(), [...kinds].sort());
});

test('every forged weapon and every family has a weapon class', () => {
  for (const [key, weapon] of Object.entries(ARSENAL_WEAPONS)) {
    const wc = weaponClassOf({ arsenal: key });
    assert.ok(wc && WEAPON_CLASSES[wc.id] === wc, key);
    assert.ok(WEAPON_CLASSES[weapon.family], `${weapon.family} needs a class under its own name`);
  }
  assert.equal(weaponClassOf({ arsenal: 'arsenal:swords/greatsword' }).id, 'great');
  assert.equal(weaponClassOf({ arsenal: 'arsenal:archery/crossbow' }).aim, 'z');
  assert.equal(weaponClassOf({ arsenal: 'arsenal:armor/chest/01' }, 'sorcerer').id, 'default-sorcerer');
  assert.equal(weaponClassOf(null).id, 'default-ninja');
});
