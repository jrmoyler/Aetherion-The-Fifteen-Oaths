import test from 'node:test';
import assert from 'node:assert/strict';
import { createModelQueue, fitMaps, textureLimit } from '../src/three/mobileModels.js';
import { appleTouch, TIERS } from '../src/core/quality.js';
import { canvasPixelRatio, fieldPixelRatio } from '../src/core/fieldStats.js';

test('iPad desktop mode still uses handheld budgets, a Mac without touch stays unchanged', () => {
  assert.equal(appleTouch({ platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(appleTouch({ platform: 'MacIntel', maxTouchPoints: 0 }), false);
  assert.equal(appleTouch({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)' }), true);
  for (const tier of Object.values(TIERS)) {
    const quality = { ...tier, handheld: true };
    for (const [w, h] of [[390,844], [1024,1366], [1366,1024]]) {
      const canvas = canvasPixelRatio(quality, w, h, 3);
      const field = fieldPixelRatio(quality, w, h, 3, tier.renderScale);
      assert.ok(field <= canvas && w*h*field*field <= 1152001 && w*h*canvas*canvas <= 1440001);
      assert.equal(canvasPixelRatio(quality, h, w, 3), canvas);
    }
  }
});

test('mobile texture copies keep aspect ratio and release each shared bitmap once', async () => {
  let closed = 0;
  const image = { width: 2048, height: 1024, close() { closed++; } };
  const maps = [{image}, {image}, {image:{width:64,height:64}}];
  await fitMaps(maps, textureLimit('/assets/characters/residents/oath-02-sorcerer.glb'), async (_, width, height) => ({width, height}));
  assert.deepEqual(maps[0].image, {width:512, height:256});
  assert.equal(maps[1].image, maps[0].image);
  assert.equal(closed, 1);
  assert.equal(maps[2].needsUpdate, undefined);
  assert.equal(textureLimit('/assets/characters/oath-02-sorcerer.glb'), 1024);
});

test('shared requests decode once, evict least recent, and recover from errors', async () => {
  const events = [];
  const acquire = createModelQueue(2);
  const get = id => acquire(id, async () => {
    events.push('start '+id);
    await Promise.resolve();
    if (id === 'bad') throw Error('missing rig');
    events.push('end '+id);
    const mesh = {geometry: {dispose() { events.push('drop '+id); }}};
    return {scene: {traverse(fn) { fn(mesh); fn(mesh); }}};
  });
  const [a, b] = await Promise.all([get('a'),get('a'),get('b')]);
  assert.equal(a, b);
  assert.equal(await get('a'), a);
  await assert.rejects(get('bad'), /missing rig/);
  await get('c');
  assert.deepEqual(events, ['start a','end a','start b','end b','start bad','start c','end c','drop b']);
});

test('two visible actors keep one mobile model alive through idle cache turnover', async () => {
  const drops = [];
  const acquire = createModelQueue(1);
  const get = key => acquire(key, async () => ({
    scene: { traverse(fn) { fn({geometry:{dispose() { drops.push(key); }}}); } },
  }));
  const model = await get('hero');
  const release = model.retainBody(), releaseOther = model.retainBody();
  await get('wolf');
  release(); release();
  await get('bear');
  assert.equal(await get('hero'), model);
  assert.deepEqual(drops, ['wolf']);
  releaseOther();
  await get('fox');
  assert.deepEqual(drops, ['wolf', 'bear', 'hero']);
});
