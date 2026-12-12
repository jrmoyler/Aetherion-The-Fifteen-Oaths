import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, OrthographicCamera } from 'three';
import { createCoverCells, detailRanges, updateTreeDetail } from './world-detail.js';
import { createTrunkGrid } from './trunk-grid.js';

test('near tree detail stays stable across tile edges and responds to camera FOV', () => {
  const { trees } = detailRanges('low', new PerspectiveCamera(60));
  const tile = { near: new Group(), far: new Group(), bounds: [-160, 0, 0, 160] };
  tile.near.visible = false;
  updateTreeDetail(tile, trees + 1, 80, trees);
  assert.equal(tile.far.visible, true);
  updateTreeDetail(tile, trees - 1, 80, trees);
  assert.equal(tile.near.visible, true);
  updateTreeDetail(tile, trees + 1, 80, trees);
  assert.equal(tile.near.visible, true, 'the exit radius prevents flicker');
  updateTreeDetail(tile, trees + 19, 80, trees);
  assert.equal(tile.far.visible, true);
  assert.ok(detailRanges('low', new PerspectiveCamera(40)).trees > trees);
  assert.ok(detailRanges('low', new PerspectiveCamera(80)).trees < trees);
  assert.equal(detailRanges('low', new OrthographicCamera()).trees, trees);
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
