import test from 'node:test';
import assert from 'node:assert/strict';
import { DirectionalLight, ShaderLib, Scene, Matrix4 } from 'three';
import { registerHooks } from 'node:module';
import { OATHS, regionAt } from '../../../shared/oaths.js';
import { BIOMES, sampleTerrain, waterLevelAt } from '../../../shared/terrain.js';
import { windAt } from '../../../shared/environment.js';
import { REALM_COVER, createRealmFlora } from './realmFlora.js';
import { UNDERSTORY, leaderOffset, plantGeometry } from './realmVegetation.js';
import { LEADERS, PLANTS } from './vegetation.generated.js';
import { bendUniforms } from './ground/bend.js';

const field = () => ({ time: { value: .8 }, coverRange: { value: 66 } });
const herb = biome => ({ biome, x: 1, y: 2, z: 3, scale: 1, turn: .7, index: 'herb' });
function compile(material) {
  const shader = { ...ShaderLib[material.isMeshDepthMaterial ? 'depth' : 'standard'], uniforms: {} };
  material.onBeforeCompile(shader);
  return shader;
}

test('all realm stands reach real WeedsJS meshes with in-bounds indices and compact geometry', () => {
  assert.deepEqual(Object.keys(UNDERSTORY).sort(), Object.keys(BIOMES).sort());
  assert.deepEqual([...new Set(Object.values(UNDERSTORY))].sort(), Object.keys(PLANTS).sort());
  for (const name of Object.keys(PLANTS)) {
    const geometry = plantGeometry(name);
    const { position, normal, color } = geometry.attributes;
    assert.ok(position.count > 0 && position.count <= 256, name);
    assert.equal(position.count, normal.count);
    assert.equal(position.count, color.count);
    assert.ok(geometry.index.count % 3 === 0 && geometry.index.count <= 300 * 3);
    assert.ok(geometry.index.array.every(i => i < position.count));
    assert.ok(color.array.every(c => c >= 0 && c <= 1));
    geometry.computeBoundingBox();
    assert.ok(geometry.boundingBox.min.y <= .02 && geometry.boundingBox.max.y > .4, name);
    geometry.dispose();
  }
});

test('a stand batches into one draw, reuses geometry across cells and disposes it once', () => {
  const flora = createRealmFlora({ quality: { name: 'low' } }, field());
  let disposed = 0;
  for (const [biome, name] of Object.entries(UNDERSTORY)) {
    assert.equal(flora.chooseCover(biome, 0, .1), 'herb');
    // Everything else at a spot is either a plant with a shape of its own or left to the grass (ground/grass.js).
    for (let pick = .25; pick < 1; pick += .05) {
      const index = flora.chooseCover(biome, 0, pick);
      if (index !== null) assert.notEqual(REALM_COVER[biome].kinds[index][0], 'blade', biome);
    }
    const batch = flora.cover([herb(biome), herb(biome)]);
    assert.equal(batch.children.length, 1);
    const mesh = batch.children[0];
    assert.equal(mesh.geometry.name, 'WeedsJS ' + name);
    assert.equal(mesh.count, 2);
    assert.ok(mesh.geometry.index.count / 3 * flora.standSize(biome, .99) <= 300, name);
    assert.equal(mesh.castShadow, false);
    const next = flora.cover([herb(biome)]).children[0];
    assert.equal(mesh.geometry, next.geometry);
    if (biome === 'forest') mesh.geometry.addEventListener('dispose', () => disposed++);
    mesh.dispose(); next.dispose();
  }
  flora.dispose();
  assert.equal(disposed, 1);
});

test('Living Trees gusts interpolate, settle and wrap without a jump', () => {
  for (const key of ['oak', 'birch', 'maple', 'willow']) {
    const rest = leaderOffset(key, 0), peak = leaderOffset(key, .8);
    assert.ok(peak > rest * 8 && peak < .03, key);
    assert.equal(leaderOffset(key, 3), rest);
    assert.equal(leaderOffset(key, 2.95), rest);
    assert.ok(Math.abs(leaderOffset(key, .85) - (LEADERS[key][8] + LEADERS[key][9]) * .5e-6) < 1e-9);
  }
});

test('cards, crowns and shadow casters share wind while grass reacts to the player and respects reduced motion', () => {
  const wind = field();
  const scene = new Scene(), flora = createRealmFlora({ scene, quality: { name: 'high', shadows: true } }, wind);
  const stand = flora.plant([{ key: 'forestOak', x: -2, y: 0, z: 31, turn: 1, height: 12 }]);
  // The trees a shadow map draws are dealt for that map, apart from those the eye sees.
  const sun = new DirectionalLight(); sun.position.set(-30, 60, 20); sun.castShadow = true; sun.shadow.camera.right = 40;
  flora.update({ x: 0, y: 0, z: 0 }, false, { x: 0, y: 2, z: 0 }, { sun });
  const meshes = []; scene.traverse(o => { if (o.isInstancedMesh) meshes.push(o); });
  const trunk = meshes.find(m => m.material.name === 'forest-wood-forestOak'), leaves = meshes.filter(m => m.material.name === 'forest-leaf-forestOak');
  const grass = flora.cover([herb('terraces')]).children[0];
  const cover = compile(grass.material).uniforms;
  const wood = compile(trunk.material).uniforms;
  const player = { x: 30, y: 2, z: -27 };
  const flow = windAt(player.x, player.z, wind.time.value);
  flora.update(player, false);
  assert.equal(cover.uBendMap, bendUniforms.uBendMap, 'flowers read what has walked through them');
  assert.equal(cover.coverRange, wind.coverRange);
  assert.ok(cover.plantBend.value.length() > wood.plantBend.value.length());
  assert.ok(Math.abs(wood.plantBend.value.x * flow.z - wood.plantBend.value.y * flow.x) < 1e-9);
  assert.equal(leaves.length, 2, 'a near and a middle crown');
  const casters = meshes.filter(m => m.castShadow && m.customDepthMaterial);
  assert.ok(casters.length >= 2, 'a trunk and a crown cast'); assert.ok(meshes.every(m => !m.castShadow || m.count === 0), 'casters are not drawn to the eye');
  for (const material of [...leaves.map(leaf => leaf.material), ...casters.map(m => m.customDepthMaterial)]) {
    assert.equal(compile(material).uniforms.plantBend, wood.plantBend);
  }
  flora.update(player, true);
  assert.equal(wood.plantBend.value.length(), 0);
  assert.equal(cover.plantBend.value.length(), 0);
  stand.remove(); flora.dispose();
});

test('all fifteen streamed realms grow their stand on dry walkable soil even on low', async () => {
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier.startsWith('@shared/')) specifier = new URL('../../../shared/' + specifier.slice(8), import.meta.url).href;
      return next(specifier, context);
    },
  });
  const { initWorld } = await import('./world.js');
  const scene = new Scene(), matrix = new Matrix4();
  const world = await initWorld({ scene, quality: { name: 'low' } });
  try {
    for (const { biome, center } of OATHS) {
      let x, z;
      for (let j = 0; j < 128; j++) {
        const d = 210 + (j * 21) % 160;
        x = center[0] + Math.cos(j * 2.4) * d;
        z = center[1] + Math.sin(j * 2.4) * d;
        const s = sampleTerrain(x, z, {});
        if (s.h > waterLevelAt(x,z) + 3 && s.road > 18 && s.plaza < .05 && s.lava < .1 && regionAt(x,z).biome === biome) break;
      }
      await world.ready(x, z);
      let nearby = 0;
      scene.traverseVisible(mesh => {
        if (mesh.geometry?.name !== 'WeedsJS ' + UNDERSTORY[biome]) return;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          const [px, py, pz] = matrix.elements.slice(12);
          if (Math.hypot(px - x, pz - z) > 50) continue;
          const s = sampleTerrain(px, pz, {});
          assert.ok(s.h > waterLevelAt(px, pz) + .39 && s.lava < .101 && s.road > 5.99, biome);
          assert.ok(Math.abs(py - s.h + .03) < .01, biome);
          nearby++;
        }
      });
      assert.ok(nearby > 0, biome);
    }
  } finally {
    world.dispose();
    hook.deregister();
  }
});
