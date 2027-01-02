// The cart and its wheel build soundly for every realm within budget, and the sky's next turn is told the same way it comes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../../shared/oaths.js';
import { cartModel, wheelModel } from './caravans/cart.js';
import { realmWeather, skyAhead } from './realmWeather.js';

test('carts and wheels: finite, within budget, lighter with half a load', () => {
  const size = (parts) => parts.reduce((n, { geometry: g }) => { const p = g.attributes.position; assert.ok(p.array.every(Number.isFinite)); g.computeBoundingBox(); assert.ok(g.boundingBox.min.y > -.7); const t = p.count / 3; g.dispose(); return n + t; }, 0);
  for (const o of OATHS) { const full = size(cartModel(o.id, 0, 1)), half = size(cartModel(o.id, 1, 1)); assert.ok(full > half && full < 14000, `${o.id} ${full}`); assert.ok(size(wheelModel(o.id, 1)) < 3500); }
});
test('the forecast names the next sky that really comes', () => {
  for (const o of OATHS) for (const h of [0, 7.3, 15, 22.9]) { const a = skyAhead(o.biome, h); assert.equal(a.now, realmWeather(o.biome, h)[0]); if (a.hours != null) assert.equal(realmWeather(o.biome, h + a.hours)[0], a.next); }
});
