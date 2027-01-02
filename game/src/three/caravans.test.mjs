// The cart and its wheel build soundly for every realm within budget, and the sky's next turn is told the same way it comes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../../shared/oaths.js';
import { cartModel, wheelModel } from './caravans/cart.js';

test('carts and wheels: finite, within budget, lighter with half a load', () => {
  const size = (parts) => parts.reduce((n, { geometry: g }) => { const p = g.attributes.position; assert.ok(p.array.every(Number.isFinite)); g.computeBoundingBox(); assert.ok(g.boundingBox.min.y > -.7); const t = p.count / 3; g.dispose(); return n + t; }, 0);
  for (const o of OATHS) { const full = size(cartModel(o.id, 0, 1)), half = size(cartModel(o.id, 1, 1)); assert.ok(full > half && full < 14000, `${o.id} ${full}`); assert.ok(size(wheelModel(o.id, 1)) < 3500); }
});
test('every sky the forecast can name has words in the road book', async () => {
  const { forecast, realms } = await import('../../../shared/weather.js'), { readFileSync } = await import('node:fs');
  const words = readFileSync(new URL('./caravans.js', import.meta.url), 'utf8').match(/const SKY = \{([^}]+)\}/)[1];
  for (const o of realms) for (let t = 1.79e12; t < 1.79e12 + 24e5; t += 3e4) { const f = forecast(15015, o, t); for (const k of [f.now, f.next]) if (k) assert.ok(words.includes(k.includes(' ') ? `'${k}':` : `${k}:`), k); }
});
