// The hero forms of Oaths 09 to 15: sound geometry, a mark that lies on the land, and nothing left on the card after the kit goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKit } from './kit.js';
import { formsB, spread } from './forms-b.js';
import { Show } from './kit.js';

const NAMES = ['dawn', 'noon', 'hour', 'noonblade', 'ray', 'star', 'moon', 'shard', 'sphere', 'dial', 'reaper', 'cut', 'knife', 'throne', 'gavel', 'block', 'column', 'beam', 'pan', 'heart', 'thorn', 'joy', 'woe', 'player', 'frame', 'pane', 'glass', 'bulb', 'clock', 'hand', 'wheel', 'hammer', 'slab', 'cannon', 'bolt', 'gate'];

test('every form is finite, finished and shared', () => {
  const kit = createKit('low'), F = formsB(kit); assert.equal(formsB(kit), F, 'one set of forms to a kit');
  for (const n of NAMES) { const l = F.form(n), g = l.mesh.geometry; for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3], ['aFin', 4]]) { const a = g.attributes[k]; assert.ok(a && a.itemSize === size, `${n} has ${k}`); assert.ok(a.array.every(Number.isFinite), `${n}: ${k} is finite`); } assert.ok(l.tris > 20 && l.tris < 5600, `${n}: ${l.tris} triangles`); assert.equal(F.form(n).mesh.geometry, g, `${n} is built once`); }
  let gone = 0; const g = F.form('dawn').mesh.geometry; g.addEventListener('dispose', () => gone++); kit.dispose(); assert.equal(gone, 1, 'disposed with the kit');
});

test('a mark lies on the terrain, and widens in place rather than starting again', () => {
  const kit = createKit('high'), F = formsB(kit), s = new Show(kit, { n: {} }), m = s.add(F.mark('time')), land = (x, z) => Math.sin(x * 0.3) + z * 0.1; s.ground = land; s.live = true;
  spread(s, m, 5, 7, 6, 0.1, 0.7, 2); const p = m.mesh.geometry.attributes.position, at = m.mesh.position;
  for (let i = 0; i < p.count; i++) { const over = at.y + p.getY(i) - land(at.x + p.getX(i), at.z + p.getZ(i)); assert.ok(over > 0.04 && over < 0.25, `vertex ${i} is ${over} over the ground`); }
  m.u.uGrow.value = 1; spread(s, m, 5, 7, 8, 0.2); assert.ok(m.u.uGrow.value > 0.7, 'no blink'); kit.dispose();
});
