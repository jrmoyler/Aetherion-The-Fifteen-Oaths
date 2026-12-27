import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
test('the Oath look is kept unless it is switched off, in the world and in the character window alike', () => {
  for (const file of ['./actors.js', './equipBody.js']) assert.match(read(file), /prefs\.get\('oathLook'\) !== false/, file);
  assert.match(read('./actors.js'), /key === 'oathLook'/, 'the world redresses at once when the switch moves');
  assert.match(read('./arsenal-armor.js'), /TRIM = new Set\(\['chest', 'robe', 'belt', 'accessory'\]\)/);
});
