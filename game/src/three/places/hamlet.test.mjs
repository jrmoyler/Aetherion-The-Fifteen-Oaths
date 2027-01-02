// Forty-five places: each built whole, the one who lives there standing free of its walls, and light enough for a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const pen = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? (s) => ({ width: s.length * 8 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
const { buildPlace } = await import('./hamlet.js'), { PLACES } = await import('@shared/places.js'), { hallMaterials } = await import('../dungeons/stage.js'), { DRESS } = await import('../dungeons/dress.js');

test('every place is built, and its people can be reached', () => {
  let most = 0;
  for (const t of PLACES) for (const low of [true, false]) {
    const made = buildPlace(t.key, { low, ground: (x, z) => Math.sin(x * .2) * .5 + z * .03, materials: hallMaterials(DRESS[t.n - 1], true) }); let tris = 0;
    made.group.traverse((o) => { if (o.isMesh) { const a = o.geometry.attributes.position.array; tris += (o.geometry.index?.count ?? a.length / 3) / 3; for (let i = 0; i < a.length; i += 5) assert.ok(Number.isFinite(a[i]), `${t.name} ${o.name}`); } });
    assert.ok(tris > 1500 && tris < (low ? 30000 : 70000), `${t.name} ${low} ${Math.round(tris)}`); most = Math.max(most, tris);
    for (const [x, z] of [[0, 5.2], [0, 7], [1.5, 6], [-1.5, 6], [0, 12]]) { // the host, and room round them and on the way in
      assert.ok(!made.drums.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + .5), `${t.name}: something round at ${x},${z}`);
      assert.ok(!made.solids.some(([a, b, hw, hd, , , ry]) => { const dx = x - a, dz = z - b, c = Math.cos(ry), s = Math.sin(ry); return Math.abs(dx * c - dz * s) < hw + .5 && Math.abs(dx * s + dz * c) < hd + .5; }), `${t.name}: a wall at ${x},${z}`);
    }
    made.dispose();
  }
});
