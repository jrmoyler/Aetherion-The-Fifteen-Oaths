// The drawn halls stand where the simulation's halls stand: every room built, nothing solid where a foot must go, every part answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const pen = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? (s) => ({ width: s.length * 8 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
const { buildHall, buildPorch } = await import('./hall.js');
const { hallOf, fixtures, posts, puzzleOf, does, standable, ROOM_COUNT, DUNGEONS } = await import('@shared/dungeons.js');

for (let n = 1; n <= 15; n++) test(`${DUNGEONS[n - 1].name} is built as it is played`, async () => {
  const hall = await buildHall(n, { low: true }); let tris = 0;
  hall.group.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; tris += p.count / 3; for (let i = 0; i < p.array.length; i += 7) assert.ok(Number.isFinite(p.array[i]), `${o.name} has a hole in it`); });
  assert.equal(hall.rooms.length, ROOM_COUNT); assert.ok(tris < 260000, `${Math.round(tris)} triangles on the lightest setting`);
  // The middle of each room, each doorway, and a step in front of everything that is used, are free of walls and furniture.
  const hit = (x, z, pad = .5) => hall.solids.find(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw + pad && Math.abs(z - cz) < hd + pad);
  for (const d of hallOf(n).doors) assert.ok(!hit(d.x, d.z), 'a doorway is walled up');
  for (const f of fixtures(n)) { const r = hallOf(n).rooms[f.room], l = Math.hypot(r.cx - f.x, r.cz - f.z) || 1, x = f.x + (r.cx - f.x) / l * 1.6, z = f.z + (r.cz - f.z) / l * 1.6; assert.ok(standable(n, x, z, 4) && !hit(x, z, .35), `${f.k} cannot be reached`); }
  for (const r of hallOf(n).rooms) if (does(r, 'fight') || does(r, 'boss')) for (const p of posts(n, r.i)) assert.ok(!hit(p.x, p.z, 1), 'a post stands in the furniture');
  const z = puzzleOf(n), s = z.start(3); hall.puzzle(s); for (const [k, , ] of z.at) if (z.ask(s, k)) { z.act(s, k, '0', 0); hall.puzzle(s); }
  hall.show(2); assert.equal(hall.rooms[0].visible, false); assert.equal(hall.rooms[3].visible, true);
  for (const room of hall.posted.keys()) { hall.out(room, 1, true); hall.out(room, 1, false); }
  hall.dispose(); buildPorch(n, DUNGEONS[n - 1].name, { low: true }).dispose();
});
test('the hero can stand in a hall: the edge of the map does not hold them outside it', async () => {
  const { edge } = await import('../../actors/controller.js'), { originOf } = await import('../../../../shared/dungeons.js');
  for (const n of [1, 8, 15]) { const o = originOf(n, 0); assert.equal(edge(o.x, o.x, o.z), o.x); assert.equal(edge(o.z, o.x, o.z), o.z); }
  assert.equal(edge(2700, 2700, 0), 2600); assert.equal(edge(-9999, -9999, 0), -2600);
});
