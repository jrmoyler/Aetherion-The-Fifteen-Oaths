import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, OrthographicCamera, Scene } from 'three';
import { createCoverCells, detailRanges, rockShadows } from './world-detail.js';
import { createForest } from './flora/forest.js';
import { createTrunkGrid } from './trunk-grid.js';

test('cover range follows the camera FOV and ignores cameras without one', () => {
  const { cover } = detailRanges('low', new PerspectiveCamera(60));
  assert.ok(detailRanges('low', new PerspectiveCamera(40)).cover > cover);
  assert.ok(detailRanges('low', new PerspectiveCamera(80)).cover < cover);
  assert.equal(detailRanges('low', new OrthographicCamera()).cover, cover);
});

test('a tree is always drawn at some distance, overlaps only while cross-fading, and leaves with its tile', () => {
  const motion = { sway: material => material }, scene = new Scene();
  const forest = createForest({ scene, quality: { name: 'high' } }, motion);
  const stand = forest.plant([{ key: 'forestOak', x: 0, y: 0, z: 0, height: 17, turn: 0 }]);
  assert.equal(stand.trunks.length, 1);
  for (let d = 0; d < 400; d += 4) {
    forest.view({ x: d, y: 2, z: 0 });
    const { near, mid, far } = forest.stats(), shown = near + mid + far;
    assert.ok(shown === 1 || shown === 2, `${shown} versions at ${d} m`);
    if (d < 20) assert.equal(near, 1);
    if (d > 160) assert.deepEqual([near, mid, far], [0, 0, 1]);
  }
  stand.remove(); forest.view({ x: 0, y: 2, z: 0 });
  assert.deepEqual(forest.stats(), { near: 0, mid: 0, far: 0 });
  forest.dispose(); assert.equal(scene.children.length, 0);
});

test('ground cover only builds nearby cells and reuses batches on reentry', () => {
  const root = new Group(), builds = [];
  const update = createCoverCells(root, [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 185, z: 0 }], items => {
    builds.push(items.map(item => item.x));
    return new Group();
  });
  assert.equal(update(-1, 0, 20), 2, 'both sides of the origin boundary are present');
  assert.deepEqual(builds, [[-1], [1]]);
  assert.equal(update(22, 0, 20), 2, 'existing cells get hysteresis');
  assert.equal(update(190, 0, 20), 1);
  assert.deepEqual(root.children.map(group => group.visible), [false, false, true]);
  assert.equal(update(-1, 0, 20), 2);
  assert.deepEqual(builds, [[-1], [1], [185]]);
});

test('trunk cells handle negative coordinates, long segments, and tile eviction', () => {
  const grid = createTrunkGrid();
  const remove = grid.add([[-24.2, 1, .5], [240, 1, 1]]);
  const removeNeighbor = grid.add([[25, 3, .5]]);
  const body = { x: -23.8, z: 1 };
  assert.equal(grid.resolve(body, .3), true);
  assert.ok(body.x > -23.4);
  assert.equal(grid.resolve(body, .3), false);
  assert.ok(Math.abs(grid.hit(-500, 1, 500, 1) - .47505) < 1e-9);
  assert.equal(grid.hit(-24.2, 1, -20, 1), 1, 'a ray starting inside ignores that trunk');
  remove();
  assert.equal(grid.hit(-500, 1, 500, 1), 1);
  assert.ok(grid.hit(0, 3, 30, 3) < 1);
  removeNeighbor();
  assert.equal(grid.hit(0, 3, 30, 3), 1);
});

test('distant cover skips terrain samples and builds only once on approach', async () => {
  const { createDeferredCover } = await import('./world-detail.js');
  let samples = 0;
  const root = new Group();
  const update = createDeferredCover(-160, 0, 160, root, () => {
    samples++;
    return [{ x: -20, z: 10 }];
  }, () => new Group());
  assert.equal(update(300, 0, 120), 0);
  assert.equal(samples, 0);
  assert.equal(update(100, 0, 120), 1);
  assert.equal(update(300, 0, 120), 0);
  assert.equal(update(30, 0, 120), 1);
  assert.equal(samples, 1);
});

test('rock shadows retain nearby tile edges without toggling on the boundary', () => {
  const bounds = [-160, 0, 0, 160];
  assert.ok(rockShadows(-159, 1, bounds, false));
  assert.ok(rockShadows(111, 140, bounds, false));
  assert.ok(!rockShadows(116, 140, bounds, false));
  assert.ok(rockShadows(116, 140, bounds, true));
  assert.ok(!rockShadows(101, -100, bounds, true));
});
