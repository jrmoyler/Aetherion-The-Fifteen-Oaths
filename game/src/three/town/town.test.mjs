// The capitals' rooms and the things in their streets, drawn where the simulation has them, and cheap enough for a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const pen = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? (s) => ({ width: s.length * 8 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
const { buildHall } = await import('../dungeons/hall.js'), { buildStreets, buildYard, buildPost, SHAPES } = await import('./build.js');
const { hallOf, fixtures, standable, ROOM_LAST } = await import('@shared/dungeons.js'), { THINGS, roomName } = await import('@shared/town.js'), { TOWN_SPOTS } = await import('@shared/town-spots.js');
const count = (g) => { let t = 0, calls = 0; g.traverse((o) => { if (!o.isMesh) return; calls++; const p = o.geometry.attributes.position; t += p.count / 3; for (let i = 0; i < p.array.length; i += 7) assert.ok(Number.isFinite(p.array[i]), `${o.name} has a hole in it`); }); return [Math.round(t), calls]; };

test('every public room is built, lit and can be walked', async () => {
  let most = 0;
  for (let N = 16; N <= ROOM_LAST; N++) {
    const hall = await buildHall(N, { low: true }), [t] = count(hall.group); most = Math.max(most, t); assert.ok(t < 90000, `${roomName(N)}: ${t}`); assert.equal(hall.rooms.length, hallOf(N).rooms.length);
    const hit = (x, z, pad) => hall.solids.find(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw + pad && Math.abs(z - cz) < hd + pad);
    for (const d of hallOf(N).doors) assert.ok(!hit(d.x, d.z, .5), `${roomName(N)}: a doorway is walled up`);
    for (const f of fixtures(N)) { const r = hallOf(N).rooms[f.room], l = Math.hypot(r.cx - f.x, r.cz - f.z) || 1, x = f.x + (r.cx - f.x) / l * 1.6, z = f.z + (r.cz - f.z) / l * 1.6; assert.ok(standable(N, x, z, 9) && !hit(x, z, .3), `${roomName(N)}: ${f.k} cannot be reached`); }
    hall.show(-1); hall.puzzle(null); hall.dispose();
  }
  assert.ok(most > 5000);
});
test('the streets, the yard and the posts of every realm', () => {
  for (const list of THINGS) for (const q of list) assert.ok(SHAPES[q.shape], q.shape);
  for (let n = 1; n <= 15; n++) {
    const S = TOWN_SPOTS[n], a = buildStreets(n, S, [S.doors[0], S.doors[1], S.doors[2]], { low: true }), [t, c] = count(a.group); assert.ok(t < 60000 && c < 24, `streets ${n}: ${t} in ${c}`); assert.equal(a.solids.length, 3); a.dispose();
    const y = buildYard(n, { low: true }), [u] = count(y.group); assert.ok(u < 45000, `yard ${n}: ${u}`); for (const d of y.drums) assert.ok(Math.hypot(d[0], d[1]) > 13, 'something stands in the ring'); y.dispose();
    for (let i = 0; i < 3; i++) { const p = buildPost(n, i, { low: true }); assert.ok(count(p.group)[0] < 20000); p.dispose(); }
  }
});
