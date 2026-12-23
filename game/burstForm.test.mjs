import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { shapeBurst } from './burstForm.js';

const packs = fileURLToPath(new URL('../runtime/ability-matrix/packs/', import.meta.url));
const files = readdirSync(packs, { recursive: true }).map((file) => String(file).replaceAll('\\', '/'));
const reshaped = (pattern) => files.filter((file) => pattern.test(file)).filter((file) => shapeBurst(readFileSync(packs + file, 'utf8'), packs + file));

test('the build step still finds the shared effects it reshapes', () => {
  // A refreshed import that rewords these shaders would otherwise bring the old flat ball and ring back unnoticed.
  assert.ok(reshaped(/effects\/BurstSphere\.js$/).length >= 12, 'fire shells');
  assert.ok(reshaped(/effects\/GroundDecals\.js$/).length >= 10, 'shock rings');
  assert.equal(reshaped(/GlacialMaterials\.js$/).length, 2, 'ice wall');
});
test('other modules pass through untouched', () => {
  assert.equal(shapeBurst('export default 1', '/src/main.js'), null);
});
