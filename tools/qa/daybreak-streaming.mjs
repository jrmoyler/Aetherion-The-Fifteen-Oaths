// Run from the repo root on Node 24. This measures world CPU work, without GPU or frame pacing.
// To compare against the previous tree, use a checkout of that revision with this harness.
import { fileURLToPath } from 'node:url';
const game = fileURLToPath(new URL('../../game', import.meta.url));
import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@shared/')) return nextResolve(game + '/../shared/' + specifier.slice(8), context);
    return nextResolve(specifier, context);
  },
});
const THREE = await import(game + '/node_modules/three/build/three.module.js');
const { initWorld } = await import(game + '/src/three/world.js');
const name = process.argv[2] ?? 'high',
  scene = new THREE.Scene(),
  player = { root: { position: { x: 255.5, y: 26.16, z: 357.86 } }, position: { x: 255.5, y: 26.16, z: 357.86 } };
const t0 = performance.now();
const world = await initWorld({ scene, quality: { name }, player, actors: { player } });
const t1 = performance.now();
await world.ready(255.5, 357.86);
await world.architecture.prepare?.(player.position);
world.update(0);
const t2 = performance.now();
let times = [];
while (world.stats().pending) {
  if (times.length > 10000) throw Error('terrain queue did not drain');
  const time = performance.now();
  world.update(0.016);
  times.push(performance.now() - time);
}
const t3 = performance.now();
const hash = createHash('sha256');
let count = 0;
for (const child of scene.children) {
  if (!child.name.startsWith('Terrain ') && child.name !== 'Continuous distant continent') continue;
  let g = child.geometry || child.children[0].geometry;
  for (const a of Object.values(g.attributes)) hash.update(a.array);
  hash.update(g.index.array);
  count++;
}
function scan(n) {
  let t = performance.now();
  for (let i = 0; i < n; i++) scene.updateMatrixWorld();
  return (performance.now() - t) / n;
}
scan(15);
console.log({
  name,
  cities: world.architecture.children.filter((c) => c.userData.vertices).length,
  totalReady: t2 - t0,
  init: t1 - t0,
  ready: t2 - t1,
  stream: t3 - t2,
  updates: times.length,
  peak: Math.max(...times),
  p95: times.sort((a, b) => b - a)[Math.floor(times.length / 20)],
  count,
  hash: hash.digest('hex'),
  matrices: scan(300),
  ...world.stats(),
});
world.dispose();
