import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import * as THREE from 'three';
import { fileURLToPath } from 'node:url';

// The rocks that frame a city's skyline are as wide as its streets are long. None may stand in a road.
test('no city closes the road that leads to it', async () => {
  const root = fileURLToPath(new URL('../../', import.meta.url)), server = await createServer({ root, server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { buildSanctuaries } = await server.ssrLoadModule('/src/three/worldArchitecture.js'), { CollisionWorld } = await server.ssrLoadModule('/src/core/collision.js');
    const { ROUTES, OATH_BY_ID } = await server.ssrLoadModule('@shared/oaths.js'), { heightAt } = await server.ssrLoadModule('@shared/terrain.js');
    const collision = new CollisionWorld(); buildSanctuaries({ scene: new THREE.Scene(), collision, quality: { name: 'low' }, camera: new THREE.PerspectiveCamera(), actors: { orbit: {} } });
    const shut = [];
    for (const [from, to] of ROUTES) {
      const a = OATH_BY_ID[from].center, b = OATH_BY_ID[to].center, length = Math.hypot(b[0] - a[0], b[1] - a[1]); let last = -99;
      for (let t = 175; t < length - 175; t += 1) {
        const x = a[0] + (b[0] - a[0]) * t / length, z = a[1] + (b[1] - a[1]) * t / length, pos = { x, y: heightAt(x, z), z }; collision.resolve(pos);
        if (Math.hypot(pos.x - x, pos.z - z) > .2) { if (t - last > 20) shut.push(`${from} to ${to} at ${t} m of ${Math.round(length)}`); last = t; }
      }
    }
    assert.deepEqual(shut, []);
  } finally { await server.close(); }
});
