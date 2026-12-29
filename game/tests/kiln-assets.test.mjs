import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { KILN_CELLS } from '../src/ui/kiln-cells.js';
import { ABILITY_TILES, abilityIcon, contactIcons, kilnIcon, tileHTML } from '../src/ui/painted-icons.js';
import { MOVE_IDS } from '../src/three/creature/strike.js';
import { ABILITY_BY_ID } from '../../shared/abilities.js';
import { CREATURES, FIGHT } from '../../shared/creatures.js';
import { eteruAbility, eteruForSlot, eteruRows } from '../../shared/eteru/index.js';
import { CATALYSTS, MUTATIONS } from '../../shared/matrix.js';
import { BOSS_SCRIPTS, heraldScript, wardenScript } from '../../shared/sim/bosses.js';
import { STATUSES, REACTIONS } from '../../shared/sim/data.js';
import { ULTIMATES } from '../../shared/ultimates.js';
import { WEAPON_CLASSES } from '../../shared/weapon-classes.js';

// The preview uses alphabetical technique sheets. The live client uses the supplied
// game/cells.json ordering for techniques and manifest.json for the other pictures.
test('all 6,264 Kiln IDs retain the supplied sheet and cell on 120 complete WebPs', () => {
  const sheets = new Map(), slots = new Set(), records = [];
  function check(id, html, sheet, index, columns, rows, view = 128) {
    const file = (view === 256 ? 'assets/icons/' : 'ui/kiln/') + sheet + '.webp';
    const pitch = view + 8; // Four pixels of bleed per edge.
    if (!sheets.has(file)) {
      const bytes = readFileSync(new URL('../public/' + file, import.meta.url));
      assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X', file);
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, file);
      sheets.set(file, [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]);
    }
    assert.deepEqual(sheets.get(file), [columns * pitch, rows * pitch], id);
    assert.ok(Number.isInteger(index) && index >= 0 && index < rows * columns, id);
    const expected = tileHTML(index, '', '/' + file, columns, rows, view).split('background-image:')[1];
    assert.ok(html.includes(expected), id);
    const slot = sheet + ' ' + index;
    assert.ok(!slots.has(slot), id + ' duplicates ' + slot);
    slots.add(slot);
    records.push(id + ' ' + slot);
  }
  const aliases = new Set(['hud/gear', 'hud/inventory', 'hud/walkToggle', 'hud/targetNearest', 'hud/journal', 'hud/questMarker']);
  for (const [id, [sheet, index, columns, rows]] of KILN_CELLS) {
    if (!aliases.has(id)) check(id, kilnIcon(id), sheet, index, columns, rows);
  }
  for (const ability of Object.values(ABILITY_BY_ID)) {
    const { oath, cell, columns, rows } = ABILITY_TILES[ability.id];
    check(ability.id, abilityIcon(ability), oath, cell, columns, rows, 256);
  }
  for (const row of eteruRows()) {
    const n = Number(row.uid.slice(6)) - 1, page = Math.floor(n / 64);
    const slot = eteruForSlot({ oath: eteruAbility(row.uid).oath, lvl: 99, riftClears: 20 }, row.ultimate ? 5 : 1, row.uid);
    check(row.uid, abilityIcon(slot), 'eteru-' + page, n % 64, 8, page === 77 ? 1 : 8);
  }
  assert.equal(sheets.size, 120);
  // Pin the supplied art too. Shuffling pixels inside a valid grid would pass the ID test.
  const artwork = createHash("sha256");
  for (const file of [...sheets.keys()].sort()) artwork.update(readFileSync(new URL("../public/" + file, import.meta.url)));
  assert.equal(artwork.digest("hex"), "2a15f3009f10b0a90a7ffc01e8985759582fca132a753c017ac91396b5c012cb");
  assert.equal(records.length, 6264);
  // SHA-256 of sorted "id sheet zero-based-index" lines from the two package files above.
  assert.equal(createHash('sha256').update(records.sort().join('\n')).digest('hex'),
    '95aa3adbf01ac64311752d6486aca96013b7658e5a21ba22c94ef204812a70cd');
});

test('combat events and equipment use the corresponding Kiln identities', () => {
  const scripts = [...Object.values(BOSS_SCRIPTS), wardenScript(CREATURES[0], 8), heraldScript(CREATURES[0]), ...Object.values(FIGHT)];
  const moves = new Set(['intro', ...MOVE_IDS]);
  for (const script of scripts) {
    moves.add(script.basic.id);
    for (const move of Object.values(script.moves)) moves.add(move.id);
  }
  assert.equal(moves.size, 144);
  for (const move of moves) assert.ok(kilnIcon('enemy/' + move), move);
  for (const status of Object.keys(STATUSES)) assert.ok(kilnIcon('status/' + status), status);
  for (const u of ULTIMATES) assert.equal(abilityIcon(u), kilnIcon(u.id, u.name), u.id);
  for (const wclass of Object.keys(WEAPON_CLASSES)) {
    assert.equal(abilityIcon({ kind: 'basic', wclass }), kilnIcon('weapon/' + wclass), wclass);
  }
  for (const [key] of CATALYSTS) assert.equal(contactIcons({ type: 'hit', catalyst: key }), kilnIcon('catalyst/' + key), key);
  for (const [key] of MUTATIONS) assert.equal(contactIcons({ type: 'hit', mutation: key }), kilnIcon('mutation/' + key), key);
  for (const { name, el, on } of REACTIONS) assert.equal(contactIcons({ type: 'hit', rx: 'Tag · ' + name }), kilnIcon('combo/' + el + '/' + on), name);
  for (const id of ['eteru/0', 'eteru/01', 'eteru/4931', 'eteru/1x', '__proto__', 'constructor']) assert.equal(kilnIcon(id), '');
});
