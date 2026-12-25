import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box3, Vector3 } from 'three';
import { createSagaSealModel } from './sagaSeal.js';

test('the saga seal loads as a self-contained relief with seven selectable parts', async () => {
  const file = await readFile(new URL('../../public/assets/saga-seal.glb', import.meta.url));
  assert.ok(file.length < 150 * 1024);
  const gltf = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
  const seal = createSagaSealModel(gltf.scene);
  const { parts, pick, explode } = seal.userData.sculptRuntime;
  assert.equal(new Set(parts).size, 7);
  const bounds = new Box3().setFromObject(seal).getSize(new Vector3());
  assert.ok(Math.abs(bounds.x - 1) < .01 && Math.abs(bounds.y - 1) < .01 && bounds.z > .05);
  const assembled = parts.map(p => p.position.clone());
  explode(1);
  assert.ok(parts.at(-1).position.z > assembled.at(-1).z + .3);
  explode(0);
  for (const [i, mesh] of parts.entries()) {
    assert.ok(mesh.position.equals(assembled[i]));
    assert.equal(pick({ object: mesh }), mesh);
    assert.ok(mesh.geometry.index.count > 0);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});
