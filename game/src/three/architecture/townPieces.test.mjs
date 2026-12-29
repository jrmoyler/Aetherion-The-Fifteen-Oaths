import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, nextResolve) { return nextResolve(specifier.startsWith('@shared/') ? new URL(`../../../../shared/${specifier.slice(8)}`, import.meta.url).href : specifier, context); } });
const { readPieces } = await import('./plazaKit.js');
const { createTownPieces, piecesFor } = await import('./townPieces.js');

const raw = gunzipSync(readFileSync(new URL('../../../public/assets/sanctuary/town.bin', import.meta.url)));
const pieces = await readPieces(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const materials = Object.fromEntries(['stone', 'metal', 'wood'].map((k) => [k, new THREE.MeshStandardMaterial({ name: k })]));
const make = (low) => createTownPieces(pieces, materials, { low, key: (id) => id, colour: () => '#808080' });
const at = (...spots) => new Float32Array(spots.flatMap(([x, z]) => new THREE.Matrix4().makeTranslation(x, 0, z).toArray()));
const parts = [{ mat: 'stone.a' }, { mat: 'metal.b' }];

test('every plain shape of a town plan has its modelled piece, and nothing else is taken over', () => {
  for (const proto of ['statue:1', 'urn:1', 'planter:1', 'crate:1', 'crates:1', 'barrel:1', 'bench:1', 'brazier:1', 'lanternPost:x:3.4', 'lanternPost:x:3.6']) {
    const names = piecesFor(proto); assert.ok(names, proto);
    for (const low of [false, true]) {
      const { meshes } = make(low)(proto, at(...names.map((_, i) => [i * 5 + 3, 4])), parts, 'oath-01'); assert.ok(meshes.length, proto);
      for (const mesh of meshes) { mesh.geometry.computeBoundingBox(); assert.ok(Math.abs(mesh.geometry.boundingBox.min.y) < 2.5 && mesh.boundingSphere.radius > .1, mesh.name); }
    }
  }
  assert.equal(piecesFor('house:1'), null); assert.equal(make(false)('house:1', at([0, 0]), parts, 'oath-01'), null);
});

test('flames and leaves stay the plan\'s own, and figures look into the town', () => {
  const flame = { mat: 'emissive.f' }, made = make(false)('brazier:1', at([4, 4]), [...parts, flame], 'oath-01');
  assert.deepEqual(made.rest, [flame]);
  const m = new THREE.Matrix4();
  for (const mesh of make(false)('statue:1', at([0, 20], [0, -20], [3, 25], [9, -31]), parts, 'oath-01').meshes) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m); const e = m.elements; assert.ok(-(e[8] * e[12] + e[10] * e[14]) <= 0, mesh.name);
  }
});
