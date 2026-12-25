import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier.startsWith('@shared/')) return nextResolve(new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href, context); return nextResolve(specifier, context); } });
const { ABILITIES_BY_OATH } = await import('../../../shared/abilities.js');
const { WORLD_CELLS, WORLD_ROWS } = await import('./world-cells.js');
const { ABILITY_SHEETS } = await import('./ability-cells.js');
const { ABILITY_TILES, abilityIcon, equipmentTile, worldTileHTML } = await import('./painted-icons.js');
const position = (html) => html.match(/background-position:([^"]+)/)[1];
const webpSize = (url) => { // VP8X, VP8L or VP8: enough of the header to read the canvas size
  const b = readFileSync(url), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};
test('all 607 techniques have a painted cell of their own at 256 px', () => {
  let count = 0;
  for (const [oath, abilities] of Object.entries(ABILITIES_BY_OATH)) {
    const seen = new Set();
    for (const a of abilities) {
      const html = abilityIcon(a), tile = ABILITY_TILES[a.id];
      assert.ok(!html.includes('<svg'), 'no inline svg in the HUD');
      assert.equal(tile?.oath, oath, `${a.id} is painted`);
      assert.ok(html.includes(`assets/icons/${oath}.webp`), a.id);
      assert.ok(!seen.has(position(html)), a.id); seen.add(position(html)); count++;
    }
    const [w, h] = webpSize(new URL(`../../public/assets/icons/${oath}.webp`, import.meta.url));
    assert.deepEqual([w, h], [8 * 264, Math.ceil(ABILITY_SHEETS[oath].length / 8) * 264]);
  }
  assert.equal(count, 607);
});
test('every interface sheet has the grid its tiles are cut from', () => {
  const sheet = (name) => webpSize(new URL(`../../public/ui/${name}.webp`, import.meta.url));
  assert.deepEqual(sheet('equipment-atlas'), [5 * 200, 8 * 200]);
  assert.deepEqual(sheet('covenant-seals'), [5 * 264, 3 * 264]);
  assert.deepEqual(sheet('hero-portraits'), [5 * 264, 6 * 264]);
  assert.deepEqual(sheet('field-controls'), [9 * 144, 144]);
  assert.deepEqual(sheet('world-tiles'), [10 * 200, WORLD_ROWS * 200]);
  assert.ok(existsSync(new URL('../../public/ui/covenant-standards.webp', import.meta.url)));
});
test('world tiles resolve ids, synonyms and unknowns', () => {
  const at = (...a) => position(worldTileHTML(...a));
  for (const [kind, cells] of Object.entries(WORLD_CELLS)) assert.equal(new Set(Object.keys(cells).map((id) => at(kind, id))).size, Object.keys(cells).length);
  assert.equal(at('material', 'wood'), at('material', 'timber'));
  assert.equal(at('structure', 'campfire'), at('station', 'fire'));
  assert.notEqual(at('material', 'raw-3'), at('material', 'res-3'));
  assert.equal(at('material', 'no-such-thing'), at('material', 'parcel'));
  assert.equal(at('rank', 'toString'), at('rank', 'initiate'));
  assert.match(worldTileHTML('verb', 'hunt', 40), /width:40px;height:40px/);
  assert.ok(!worldTileHTML('material', '"><b>').includes('<b>'));
});
test('equipment art distinguishes consumables and common armor/weapon categories', () => {
  assert.notEqual(equipmentTile('Health potion'),equipmentTile('Mana potion'));
  assert.equal(equipmentTile('Restorative Draught', 'consumable'), equipmentTile('Health potion'));
  assert.notEqual(equipmentTile('Iron boots'),equipmentTile('Iron helm'));
  assert.notEqual(equipmentTile('Staff'),equipmentTile('Sword'));
  assert.ok(!abilityIcon({id:'basic/ninja',name:'Strike'}).includes('<svg'));
});

test('the two disciplines of each oath have separate portraits and a shared map seal', async () => {
  const { artHTML } = await import('./art.js');
  const { emblemRect } = await import('./emblems.js');
  const portraits = new Set(), seals = new Set();
  for (const oath of Object.keys(ABILITIES_BY_OATH)) {
    seals.add(emblemRect(oath, { naturalWidth: 960, naturalHeight: 576 }).join(','));
    for (const cls of ['ninja', 'sorcerer']) {
      const html = artHTML(oath, cls);
      assert.match(html, /hero-portraits\.webp/);
      portraits.add(html.match(/background-position:([^"]+)/)[1]);
    }
  }
  assert.equal(portraits.size, 30);
  assert.equal(seals.size, 15);
});
