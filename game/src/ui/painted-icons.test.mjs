import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier.startsWith('@shared/')) return nextResolve(new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href, context); return nextResolve(specifier, context); } });
const { ABILITIES_BY_OATH } = await import('../../../shared/abilities.js');
const { TECHNIQUE_CELLS } = await import('./technique-tiles.js');
const { ABILITY_TILES, abilityIcon, equipmentTile } = await import('./painted-icons.js');
test('all 607 techniques have distinct atlas cells', () => {
  const sigils = new Set(); const added = new Set(); const cells = new Set(); const techniques = new Set();
  for (const [oath, abilities] of Object.entries(ABILITIES_BY_OATH)) {
    for (const a of abilities) {
      const tile = ABILITY_TILES[a.id], html = abilityIcon(a);
      assert.ok(!html.includes('<svg'), 'no inline svg in the HUD');
      if (html.includes('matrix-sigils.webp')) {
        assert.ok(a.sigil >= 0 && a.sigil < 184 && !sigils.has(a.sigil), a.id);
        sigils.add(a.sigil);
        continue;
      }
      if (/shot-atlas|elemental-atelier/.test(html)) {
        const key=html.match(/background-image:.*?background-position:[^;]+/)[0];
        assert.ok(!added.has(key),a.id);
        added.add(key);
        continue;
      }
      if (!tile) { const n = TECHNIQUE_CELLS[a.id];
        assert.ok(Number.isInteger(n) && n >= 0 && n < 132 && !techniques.has(n), a.id);
        assert.ok(html.includes('technique-atlas.webp'), a.id); techniques.add(n); continue; }
      assert.equal(tile.row, Number(oath.slice(-2)) - 1);
      assert.ok(tile.col >= 0 && tile.col < 10);
      const key = `${tile.row}:${tile.col}`; assert.ok(!cells.has(key)); cells.add(key);
      assert.ok(html.includes('ability-atlas.webp'));
    }
  }
  assert.equal(sigils.size, 184); assert.equal(added.size,144); assert.equal(cells.size,150); assert.equal(techniques.size,129);
  for (const filename of ['matrix-sigils.webp','shot-atlas.webp','../assets/ability-source/elemental-atelier.webp','ability-atlas.webp','equipment-atlas.webp','technique-atlas.webp','covenant-seals.webp','covenant-standards.webp','realm-vistas.webp']) assert.ok(existsSync(new URL(`../../public/ui/${filename}`, import.meta.url)));
});
test('equipment art distinguishes consumables and common armor/weapon categories', () => {
  assert.notEqual(equipmentTile('Health potion'),equipmentTile('Mana potion'));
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
