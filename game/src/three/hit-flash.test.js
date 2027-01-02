import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, ShaderLib } from 'three';
import { BETWEEN, CLEAN, FULL_EVERY, HERO_BLUSH, PEAK, HitFlashes, WARDED, bindFlash, flashAt, flashOfHit } from './hit-flash.js';
import { cloneSurface } from './forge/clone.js';

const dressed = (kind, role, material = new MeshStandardMaterial()) => {
  const mesh = new Mesh(new BoxGeometry(), material), actor = { kind, role, root: new Group().add(mesh) };
  bindFlash(actor); return { actor, mesh, material };
};
const compiled = (m) => { const s = { uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }; m.onBeforeCompile(s, null); return s; };

test('full for two frames, gone by a tenth of a second', () => {
  assert.equal(flashAt(0), 1); assert.equal(flashAt(.033), 1); assert.ok(flashAt(.06) < .6 && flashAt(.06) > .4); assert.equal(flashAt(.09), 0); assert.equal(flashAt(-1), 0); assert.equal(flashAt(NaN), 0);
});

test('the uniform is in the program from the start, just before tone mapping, and keeps what was patched before it', () => {
  const m = new MeshStandardMaterial(); let prior = 0; m.onBeforeCompile = (s) => { prior++; s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n/* rim */'); }; m.customProgramCacheKey = () => 'rim';
  const { actor } = dressed('mob', 'common', m), s = compiled(m), f = s.fragmentShader;
  assert.equal(prior, 1); assert.match(f, /rim/); assert.equal(s.uniforms.uHitFlash, actor.hitFlash);
  assert.ok(f.indexOf('mix(gl_FragColor.rgb, uHitFlash.rgb, uHitFlash.a)') < f.indexOf('#include <tonemapping_fragment>') && f.indexOf('mix(gl_FragColor.rgb') > f.indexOf('#include <opaque_fragment>'));
  assert.equal(m.customProgramCacheKey(), 'rim|hit');
  const version = m.version; bindFlash(actor); bindFlash(actor); assert.equal(m.version, version, 'binding again costs nothing');
});

test('a hit swaps no material, builds no program and lights nobody else', () => {
  const coat = new MeshStandardMaterial(), a = dressed('mob', 'common', coat), b = dressed('mob', 'common', cloneSurface(coat)), flashes = new HitFlashes();
  const before = [a.mesh.material, a.material.version, a.material.customProgramCacheKey()];
  flashes.flash(a.actor); flashes.update(.016);
  assert.deepEqual([a.mesh.material, a.material.version, a.material.customProgramCacheKey()], before);
  assert.equal(compiled(a.material).uniforms.uHitFlash.value.w, PEAK); assert.equal(compiled(b.mesh.material).uniforms.uHitFlash.value.w, 0);
  assert.equal(a.material.customProgramCacheKey(), b.mesh.material.customProgramCacheKey(), 'and two bodies of one kind share a program');
  flashes.update(.05); flashes.update(.05); assert.equal(a.actor.hitFlash.value.w, 0); assert.equal(flashes.live.size, 0);
});

test('the body keeps its shading under the flash: what was lit stays brighter than what was not', () => {
  const { material } = dressed('mob'); assert.match(compiled(material).fragmentShader, /uHitFlash\.rgb \* \(\.1 \+ \.95 \* hitLit/); assert.ok(PEAK <= .85);
});

test('a bare clone is bound anew, and added light is left alone', () => {
  const a = dressed('mob'), twin = a.material.clone(); a.mesh.material = twin; bindFlash(a.actor); assert.equal(compiled(twin).uniforms.uHitFlash, a.actor.hitFlash);
  const veil = new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), key = veil.customProgramCacheKey(); dressed('mob', 'common', veil); assert.equal(veil.customProgramCacheKey(), key);
});

test('a hero only blushes, a boss less than a foe, and a slow frame still shows the flash', () => {
  const peak = (kind, role) => { const { actor } = dressed(kind, role), flashes = new HitFlashes(); flashes.flash(actor); flashes.update(.3); const w = actor.hitFlash.value.w; flashes.update(.3); assert.equal(actor.hitFlash.value.w, 0); return w; };
  assert.equal(peak('mob', 'common'), PEAK); assert.ok(peak('mob', 'boss') < PEAK && peak('mob', 'boss') > .4); assert.ok(peak('player') > .1 && peak('player') <= HERO_BLUSH + 1e-9);
});

test('no body is flashed at full strength three times in a second, whatever hits it', () => {
  const { actor } = dressed('mob'), flashes = new HitFlashes(); let full = 0, weak = 0, was = 0;
  for (let t = 0; t < 1; t += .01) { if (Math.round(t * 100) % 10 === 0) flashes.flash(actor); flashes.update(.01); const w = actor.hitFlash.value.w; if (w > was) w > PEAK * .9 ? full++ : weak++; was = w; }
  assert.ok(full >= 2 && full <= 3 && weak >= 4, `${full} full, ${weak} weak`); assert.ok(1 / FULL_EVERY < 3 && BETWEEN < .5);
});

test('reduced motion and the flash setting both quieten it', () => {
  const at = (o) => { const { actor } = dressed('mob'); return new HitFlashes(o).flash(actor); };
  assert.ok(at({ calm: () => true }) < .4); assert.equal(at({ gain: () => .5 }), PEAK / 2); assert.equal(at({ gain: () => 0 }), 0);
});

test('steel that got through is white, steel that was stopped is cyan, a burn is neither', () => {
  assert.equal(flashOfHit({ amount: 10 }, {}), CLEAN);
  for (const [e, d] of [[{ amount: 3, block: true }, {}], [{ amount: 0, absorbed: 9 }, {}], [{ amount: 4, ward: true }, {}], [{ amount: 4 }, { shielded: true }]]) assert.equal(flashOfHit(e, d), WARDED);
  assert.equal(flashOfHit({ amount: 5, dot: true }, {}), null); assert.equal(flashOfHit({ amount: 0 }, {}), null);
  assert.ok(Math.max(...CLEAN, ...WARDED) < 1.9, 'under the bloom threshold'); assert.ok(WARDED[2] > WARDED[0] * 3);
  const { actor } = dressed('mob'); new HitFlashes({ dark: () => 1 }).flash(actor); assert.ok(actor.hitFlash.value.x < 1.25, 'and under the one the dark brings down to 1.3');
});

test('a creature dressed while it is still fading in answers a blow like any other', () => {
  const coat = new MeshStandardMaterial({ transparent: true, depthWrite: false, opacity: 0 }), { actor } = dressed('mob', 'common', coat);
  assert.equal(compiled(coat).uniforms.uHitFlash, actor.hitFlash); assert.match(coat.customProgramCacheKey(), /\|hit$/);
});
