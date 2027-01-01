import test from 'node:test';
import assert from 'node:assert/strict';
import { DepthTexture, DirectionalLight, FogExp2, Scene, PerspectiveCamera, SRGBColorSpace } from 'three';
import { createPostprocessing, gloom, glowFor } from './postprocessing.js';
import { TIERS } from '../core/quality.js';

test('real Three pass constructors resize and release at every quality tier', () => {
 for (const [name,tier] of Object.entries(TIERS)) {
  const renderer={extensions:{has:()=>true},capabilities:{maxSamples:4},getPixelRatio:()=>1};
  const p=createPostprocessing(renderer,new Scene(),new PerspectiveCamera(),{...tier,name});
  assert.equal(p.features.ambientOcclusion,name==='high'||name==='ultra');
  assert.equal(p.features.bloom,name!=='low');
  assert.equal(p.features.lightShafts,name==='high'||name==='ultra');
  assert.equal(p.features.motionBlur,name==='high'||name==='ultra');
  assert.equal(p.features.depthOfField,name==='high'||name==='ultra');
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

test('1440p HDR resolves one depth buffer and validates both colour buffers before a draw', () => {
  const seen = [];
  let current = null, draws = 0;
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1,
    getContext: () => ({
      FRAMEBUFFER_COMPLETE: 1, isContextLost: () => false,
      checkFramebufferStatus() { seen.push(current); return seen.length < 3 ? 1 : 0; },
    }),
    getRenderTarget: () => current, setRenderTarget: t => { current = t; },
    render() { assert.equal(current, null); draws++; },
  };
  const p = createPostprocessing(renderer, new Scene(), new PerspectiveCamera(), TIERS.ultra);
  p.resize(2560, 1440, 1);
  const { sceneTarget, ao, bloom } = p.passes;
  assert.equal(sceneTarget.samples, 4);
  assert.equal(sceneTarget.depthTexture, p.mist.uniforms.sceneDepth.value);
  assert.equal(ao.gtaoMaterial.uniforms.tDepth.value, sceneTarget.depthTexture);
  assert.equal(ao.pdMaterial.uniforms.tDepth.value, sceneTarget.depthTexture);
  assert.equal(ao._renderGBuffer, false);
  assert.equal(ao.gtaoRenderTarget.depthBuffer, false);
  assert.equal(ao.pdRenderTarget.depthBuffer, false);
  assert.equal(bloom.renderTargetBright.depthBuffer, false);
  assert.equal(bloom.renderTargetBright.width, 960);
  assert.equal(bloom.renderTargetBright.height, 540);
  let drops = 0;
  sceneTarget.addEventListener('dispose', () => drops++);
  p.render(.016);
  assert.equal(draws, 1);
  assert.equal(new Set(seen).size, 3);
  assert.equal(seen[0], sceneTarget);
  for (const buffer of seen.slice(1)) {
    assert.equal(buffer.samples, 0);
    assert.equal(buffer.depthBuffer, false);
  }
  assert.ok(Object.values(p.features).every(v => !v));
  p.disable();
  assert.equal(drops, 1);
  p.dispose();
});

test('a failed framebuffer allocation restores the default target before direct rendering', () => {
  let current = null, draws = 0;
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1,
    getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => current,
    setRenderTarget(t) { current = t; if (t) throw new Error('failed allocation'); },
    render() { assert.equal(current, null); draws++; },
  };
  const p = createPostprocessing(renderer, new Scene(), new PerspectiveCamera(), TIERS.high);
  p.resize(1280, 720, .85, 1);
  p.render(.016);
  assert.equal(draws, 1);
  assert.equal(p.enabled, false);
  p.dispose();
});

test('the High pass sequence never samples the active attachment and recovers its clear state', () => {
  const world = new Scene(), camera = new PerspectiveCamera();
  let current = null, draws = 0, displays = 0, fail = false;
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1,
    outputColorSpace: SRGBColorSpace, autoClear: true, clear() {}, setClearColor() {}, setClearAlpha() {},
    getClearColor: color => color.setScalar(0), getClearAlpha: () => 1,
    getRenderTarget: () => current, setRenderTarget: t => { current = t; },
    render(obj) {
      if (obj === world) {
        if (fail) throw new Error('lost scene target');
        assert.equal(current, p.passes.sceneTarget);
        draws++;
      } else if (!current) displays++;
      else for (const [name, uniform] of Object.entries(obj.material.uniforms)) {
        if (uniform.value?.isTexture) assert.notEqual(uniform.value.renderTarget, current, name);
      }
    },
  };
  const p = createPostprocessing(renderer, world, camera, TIERS.high);
  p.resize(1920, 1080, .8, 1);
  for (const ao of [true, false]) for (const mist of [true, false]) {
    p.passes.ao.enabled = ao;
    p.mist.enabled = mist;
    p.render(1 / 60);
    assert.equal(current, null);
  }
  assert.equal(draws, 4);
  assert.equal(displays, 4);
  // The same with sunlit air and a moving camera: both passes join the chain and neither reads what it writes.
  const key = () => { const l = new DirectionalLight('#fff', 3); l.shadow.map = { depthTexture: new DepthTexture(4, 4) }; return l; };
  world.fog = new FogExp2('#fff', .002); world.userData.keyLights = { sun: key(), distant: key() }; camera.userData.shutter = 1;
  p.passes.focus.aperture = .01;
  camera.position.x += .1; p.render(1 / 60);
  assert.ok(p.passes.focus.enabled && p.passes.blur.enabled && p.passes.shafts.enabled);
  // A card that cannot keep up is spared both, moving camera or not.
  p.lean = true; camera.position.x += .1; p.render(1 / 60);
  assert.ok(!p.passes.focus.enabled && !p.passes.blur.enabled && !p.passes.shafts.enabled);
  p.lean = false; camera.userData.shutter = 0; p.render(1 / 60);
  assert.equal(p.passes.blur.enabled, false);
  assert.ok(p.passes.shafts.enabled);
  assert.equal(displays, 7);
  fail = true;
  assert.throws(() => p.render(1 / 60), /lost scene target/);
  assert.equal(renderer.autoClear, true);
  p.dispose();
});

test('glow widens with the dark and by day is what it was', () => {
  const profile = { bloomStrength: .26, bloomRadius: .12, bloomThreshold: 1.9 }, day = glowFor(gloom({ r: .6, g: .6, b: .55 }), profile), night = glowFor(gloom({ r: .01, g: .015, b: .03 }), profile);
  assert.deepEqual(day, { strength: .26, radius: .12, heat: 0, threshold: 1.9, width: .01, limit: 1e4 }); assert.equal(night.heat, 1);
  assert.ok(night.strength > .3 && night.radius > .4 && night.limit < .4 && night.threshold > 1.2); assert.equal(gloom(null), 0);
});
test('the bloom shaders took their patches: heat, the softer limit and the cap', () => {
  const p = createPostprocessing({ extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1 }, new Scene(), new PerspectiveCamera(), TIERS.medium), { bloom } = p.passes;
  for (const word of ['heat;', 'peak * 1.25', 'bloomCeiling /', 'pow( texel.rgb']) assert.ok(bloom.materialHighPassFilter.fragmentShader.includes(word), word);
  for (const word of ['bloomRadius, bloomLimit;', '/ bloomLimit;']) assert.ok(bloom.compositeMaterial.fragmentShader.includes(word), word);
  p.dispose();
});
