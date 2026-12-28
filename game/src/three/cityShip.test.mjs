import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

// A town that comes from the worker is the town that used to be built in the game, down to the last vertex.
test('the worker ships the same city the game would have built', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('../../', import.meta.url)), cacheDir: process.env.VITE_CACHE_DIR, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { buildSanctuaries } = await server.ssrLoadModule('/src/three/worldArchitecture.js'), { shipCity } = await server.ssrLoadModule('/src/three/architecture/cityShip.js');
    const { CollisionWorld } = await server.ssrLoadModule('/src/core/collision.js');
    const visit = async (yard) => {
      const at = new THREE.Vector3(), ctx = { scene: new THREE.Scene(), collision: new CollisionWorld(), quality: { name: 'high' }, camera: new THREE.PerspectiveCamera(), actors: { orbit: {}, player: { position: at } } };
      const group = buildSanctuaries(ctx, { stream: true, yard }), print = {};
      for (const id of ['oath-04', 'oath-09']) {
        const { center } = group.sanctuaries.find((s) => s.oathId === id), city = group.children.find((c) => c.userData.oathId === id); at.set(center[0], 0, center[1]);
        for (let n = 0; n < 4000 && !city.userData.meshes; n++) { group.update(1 / 60); await new Promise((r) => setImmediate(r)); }
        assert.ok(city.userData.meshes > 20, `${id} is built`); group.update(1 / 60); assert.equal(city.visible, true);
        const rows = []; city.traverse((o) => { if (!o.isMesh || /plaza/i.test(o.name)) return; let h = 0; const g = o.geometry; for (const a of [g.attributes.position, g.attributes.normal, g.attributes.uv, g.attributes.aEdge, g.index, o.instanceMatrix]) if (a) for (const v of a.array) h = (h * 31 + Math.round(v * 1000)) | 0; rows.push(`${o.name} ${g.attributes.position.count} ${h}`); });
        print[id] = rows;
      }
      return print;
    };
    const here = await visit(null), shipped = await visit({ order: async (id, o) => structuredClone(shipCity(id, o)) });
    assert.deepEqual(shipped, here);
    // A worker that dies in the middle leaves the work to the game.
    const alone = await visit({ order: () => Promise.reject(new Error('gone')) }); assert.deepEqual(alone, here);
  } finally { await server.close(); }
});
