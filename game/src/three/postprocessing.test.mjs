import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera } from 'three';
import { createPostprocessing } from './postprocessing.js';
import { TIERS } from '../core/quality.js';

test('real Three pass constructors resize and release at every quality tier', () => {
 for (const [name,tier] of Object.entries(TIERS)) {
  const renderer={extensions:{has:()=>true},capabilities:{maxSamples:4},getPixelRatio:()=>1};
  const p=createPostprocessing(renderer,new Scene(),new PerspectiveCamera(),{...tier,name});
  assert.equal(p.features.ambientOcclusion,name==='high'||name==='ultra');
  assert.equal(p.features.bloom,name!=='low');
  p.resize(1280,720,1);p.resize(390,844,.6);
  assert.equal(p.depthTexture.image.width,117);assert.equal(p.depthTexture.image.height,253);
  p.dispose();
 }
});
test('unsupported float render targets fall back to the direct renderer', () => {
 let rendered=0;
 const renderer={extensions:{has:()=>false},render:()=>rendered++};
 const p=createPostprocessing(renderer,new Scene(),new PerspectiveCamera(),{...TIERS.high,name:'high'});
 assert.equal(p.enabled,false);assert.equal(p.features.ambientOcclusion,false);
 p.resize(1,1,1);p.render(.016);assert.equal(rendered,1);p.dispose();
});

test('running can downscale the field without ever clearing or shrinking the visible canvas', () => {
  const changes = [];
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1,
    setDrawingBufferSize(...args) { changes.push(args); },
  };
  const p = createPostprocessing(renderer, new Scene(), new PerspectiveCamera(), TIERS.low);
  for (const ratio of [1, .84, .68, .52, .5, .54, .9, 1]) {
    p.resize(390, 844, ratio, 1);
    assert.deepEqual(p.field.toArray(), [Math.floor(390 * ratio), Math.floor(844 * ratio)]);
    assert.equal(p.passes.upscale.enabled, ratio < 1);
  }
  p.resize(390, 0, .6, 1);
  assert.deepEqual(p.field.toArray(), [390, 844]);
  p.resize(844, 390, .65, 1);
  assert.deepEqual(changes, [[390, 844, 1], [844, 390, 1]]);
  p.dispose();
});

test('an incomplete floating point attachment draws the world directly on the same frame', () => {
  let target = null, draws = 0;
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1,
    getContext: () => ({ FRAMEBUFFER_COMPLETE: 1, checkFramebufferStatus: () => 0, isContextLost: () => false }),
    getRenderTarget: () => target, setRenderTarget: t => { target = t; },
    render() { assert.equal(target, null); draws++; },
  };
  const p = createPostprocessing(renderer, new Scene(), new PerspectiveCamera(), TIERS.medium);
  p.resize(640, 360, .6, 1);
  p.render(.016);
  assert.equal(p.enabled, false);
  assert.equal(p.features.hdr, false);
  assert.deepEqual(p.field.toArray(), [640, 360]);
  p.render(.016);
  assert.equal(draws, 2);
  p.dispose();
});

test('context loss releases the composer attachments before a resize or restoration', () => {
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1,
  };
  for (const tier of [TIERS.low, TIERS.high]) {
    const p = createPostprocessing(renderer, new Scene(), new PerspectiveCamera(), tier);
    p.resize(844, 390, .8, 1);
    const drops = [];
    const targets = [p.depthTexture.renderTarget, p.passes.distortion.uniforms.tDistortion.value.renderTarget];
    if (p.passes.bloom) targets.push(p.passes.bloom.renderTargetBright);
    for (const target of targets) target.addEventListener('dispose', () => drops.push(target));
    p.contextLost();
    assert.deepEqual(drops, targets);
    p.resize(390, 844, .6, 1);
    assert.equal(p.depthTexture.image.height, 253);
    p.dispose();
  }
});
