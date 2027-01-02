// The war grounds stand up from the realm's own snapshots, come down again without leaving anything behind, and no piece is broken.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GROUNDS, GROUND_BY_ID, WALLS } from '../../../shared/wars.js';
import { initWarGround } from './warGround.js';

function field(low = false) {
  const placed = new Map(), models = new Map(), solids = new Set(), on = new Map(), ups = [], ents = new Map();
  const pool = { place(id, name, build, m) { assert.ok(m.elements.every(Number.isFinite), id); if (!models.has(name)) models.set(name, build()); placed.set(id, name); }, remove: (id) => placed.delete(id) };
  const add = (kind) => (...a) => { const s = { kind, a }; solids.add(s); return s; };
  const ctx = { quality: { name: low ? 'low' : 'high' }, world: { heightAt: (x, z) => 4 + Math.sin(x * .05) + Math.cos(z * .04) }, collision: { addBox: add('box'), addCircle: add('circle'), remove: (s) => solids.delete(s) }, actors: { player: { position: new THREE.Vector3() }, get: () => null }, net: { entities: new Map(), you: { wars: { match: null } } }, camera: { position: new THREE.Vector3() },
    bus: { on: (t, f) => { on.set(t, f); return () => on.delete(t); } }, addUpdate: (f) => { ups.push(f); return () => ups.splice(ups.indexOf(f), 1); }, openworld: { pool, get: (id) => ents.get(id), forEach: (f) => ents.forEach(f) } };
  return { ctx, placed, models, solids, on, ups, ents, tick: (dt = .3) => ups.forEach((f) => f(dt)) };
}
const E = (f, key, sub, more) => ({ id: `war-${f}-${key}`, k: 'o', obj: 'war', f, sub, x: GROUND_BY_ID[f].x + 3, z: GROUND_BY_ID[f].z + 30, ry: 0, hp: 100, n: 4, side: 0, ...more });

test('every ground, every stage, both ends of the quality scale: sound geometry, and nothing left afterwards', () => {
  for (const low of [false, true]) {
    const w = field(low), g = initWarGround(w.ctx); let tris = 0;
    for (const q of GROUNDS) {
      w.ctx.actors.player.position.set(q.x, 0, q.z); w.ents.clear();
      if (q.id === 'keep') for (const stage of ['open', 'intact', 'damaged', 'breached', 'repaired']) { for (const s of ['gate', 'wall']) w.ents.set(`war-keep-${s}`, E('keep', s, s, { stage })); w.ents.set('war-keep-engine', E('keep', 'engine', 'engine', { stage: ['idle', 'loading', 'broken'][w.models.size % 3] })); w.tick(); }
      for (const [k, s, m] of [['board', 'board'], ['banner', 'banner', { colours: 'oath-09' }], ['store0', 'store'], ['store1', 'store', { side: 1, n: 9 }], ['depot0', 'depot', { n: 12 }], ['high', 'node', { side: 1, who: 2, hp: 40 }], ['heart', 'heart', { hp: 50 }]]) w.ents.set(`war-${q.id}-${k}`, E(q.id, k, s, m));
      w.tick(); assert.deepEqual(g.stats().built, [q.id]);
      if (q.id === 'keep') { let seen = [...w.placed.values()].reduce((n, name) => n + w.models.get(name).reduce((t, p) => t + (p.geometry.index?.count ?? p.geometry.attributes.position.count) / 3, 0), 0); tris = seen; }
    }
    for (const [name, parts] of w.models) for (const { geometry } of parts) for (const a of ['position', 'normal']) assert.ok([...geometry.attributes[a].array].every(Number.isFinite), `${name} ${a}`);
    console.log(low ? 'low' : 'high', Math.round(tris / 1000), 'k triangles in the keep,', w.models.size, 'models');
    g.dispose(); assert.equal(w.placed.size, 0); assert.equal(w.solids.size, 0); assert.equal(w.ups.length, 0);
  }
});
test('a gate bars only those who are in the match, and only while it stands', () => {
  const w = field(), g = initWarGround(w.ctx), q = GROUND_BY_ID.keep, doors = () => [...w.solids].filter((s) => s.kind === 'box').length - WALLS.keep.filter((s) => s.kind === 'stone').length;
  w.ctx.actors.player.position.set(q.x, 0, q.z); for (const s of ['gate', 'wall']) w.ents.set(`war-keep-${s}`, E('keep', s, s, { stage: 'intact' }));
  w.tick(); assert.equal(doors(), 0, 'a passer-by walks in');
  w.ctx.net.you.wars.match = { f: 'keep', side: 0 }; w.tick(); assert.equal(doors(), 3, 'besiegers: gate, wall and the warden door');
  w.ctx.net.you.wars.match = { f: 'keep', side: 1 }; w.tick(); assert.equal(doors(), 2, 'wardens use their own door');
  w.ents.get('war-keep-gate').stage = 'breached'; w.tick(); assert.equal(doors(), 1); w.ctx.net.you.wars.match = null; w.tick(); assert.equal(doors(), 0); g.dispose();
});
