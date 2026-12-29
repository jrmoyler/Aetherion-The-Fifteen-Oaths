// The courts against their atlas plates: every piece a layout asks for is in its file, both States stand, and the clue,
// the trial and the street stay open whichever State the traveller has brought about.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { Matrix4, Scene, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { craftKit } from './wardKit.js';
import { buildWard } from './wardArchitecture.js';
import { streamWards } from './wardStream.js';
import { wards } from '../../../shared/ward-plan.js';
import { trialFor } from '../../../shared/ward-trials.js';
import { clueAt, atClue } from '../../../shared/district-clues.js';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, context);
} });
const { CollisionWorld } = await import('../core/collision.js');
const pictures = () => ({ name: 'EXT_texture_webp', loadTexture: async () => new Texture() });
const at = (name) => new URL('../../public/districts/' + name + '.glb', import.meta.url);
async function read(name) {
  const b = readFileSync(at(name));
  return (await new GLTFLoader().register(pictures).setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).scene;
}
const kit = craftKit(await read('Craft'), {}, await read('Canopy')), matrix = new Matrix4();
const shapes = (work) => work.group.children.filter((m) => m.isInstancedMesh).map((m) => m.instanceMatrix.array.slice());

for (const ward of wards) test(ward.site.id + ' ' + ward.site.name + ' · court, clue and both States', async () => {
  const { n, id } = ward.site;
  assert.equal(existsSync(at('courts/' + id)), n !== 9);
  const world = new CollisionWorld(), work = buildWard(kit, ward, world, n === 9 ? null : await read('courts/' + id));
  assert.deepEqual([...work.absent], []);
  const looks = [null, { seen: true, choice: 'keep' }, { seen: true, choice: 'share' }].map((visit) => {
    work.update(3, 0, true, visit); work.update(3, 0, true, visit);   // a clock that stands still settles at once
    for (const mesh of work.group.children) if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix); assert.ok(matrix.elements.every(Number.isFinite), mesh.name);
    }
    return shapes(work);
  });
  assert.notDeepEqual(looks[0], looks[1], 'a decision is seen in the court');
  const clear = (p, label) => {
    const pos = { x: p.x, z: p.z, y: ward.site.y + .12 }; world.resolve(pos, .47, 1.96, .33);
    assert.ok(Math.hypot(pos.x - p.x, pos.z - p.z) < 1e-6, label + ' is blocked at ' + ward.local(p));
  };
  const clue = clueAt(n); clear(clue, clue.label); assert.ok(atClue(clue, n));
  const ground = trialFor(n).points.filter((p) => !p.h);
  if (n !== 9 && n !== 16) for (let i = 1; i < ground.length; i++) for (let k = 0; k <= 24; k++) {
    const a = ground[i - 1], b = ground[i], t = k / 24;
    clear({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, 'the way to ' + b.label);
  }
  work.dispose(); assert.equal(world.count, 0);
});

test('the change is eased while the clock runs, and starts settled for somebody who decided before', async () => {
  const work = buildWard(kit, wards[13], null, await read('courts/14')), keep = { seen: true, choice: 'keep' };
  work.update(1, 0, true, null); const first = shapes(work);
  work.update(1.1, 0, true, keep); work.update(1.2, 0, true, keep); const part = shapes(work);
  for (let t = 1.3; t < 5; t += .1) work.update(t, 0, true, keep);
  const last = work.group.children.length && shapes(work);
  assert.notDeepEqual(first, last); assert.notDeepEqual(part, last);
  work.dispose();
});

test('a court that arrives after the traveller has gone is let go, and a missing one leaves the street open', async () => {
  const scene = new Scene(), collision = new CollisionWorld(); let give, freed = 0;
  const court = { traverse: (f) => f({ isMesh: true, geometry: { dispose: () => { freed++; } }, material: { dispose() {} } }) };
  const ctx = { scene, collision, quality: { name: 'low' }, net: { you: {} } }, { site } = wards[0];
  const late = streamWards(ctx, async () => ({ ...kit, dispose() {} }), null, () => new Promise((r) => { give = r; }));
  late.update(.1, site); await new Promise((r) => setTimeout(r)); late.update(.1, site);
  late.update(.1, { x: site.x + 900, z: site.z }); give(court); await new Promise((r) => setTimeout(r));
  assert.equal(freed, 1); assert.equal(scene.children.length, 0); late.dispose();
  const bare = streamWards(ctx, async () => ({ ...kit, dispose() {} }), null, async () => null);
  await bare.ready(site.x, site.z); assert.equal(scene.children.length, 1); assert.ok(collision.count > 0);
  bare.dispose(); assert.equal(collision.count, 0);
});
