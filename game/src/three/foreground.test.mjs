import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, PerspectiveCamera, ShaderLib, Vector3 } from 'three';
import { createForegroundCutaway } from './foreground.js';

test('only selected decorations cut away at the live hero, preserving the previous shader', () => {
  const cutaway = createForegroundCutaway();
  const camera = new PerspectiveCamera();
  camera.position.set(1304, 25, 731);
  const player = { position: new Vector3(1300, 23, 734), body: { height: 2 } };
  const target = player.position.clone().add(new Vector3(0, 1.44, 0));
  camera.lookAt(target);
  cutaway.update(camera, player);
  for (const key of ['banner:oath-04', 'wood.weathered', 'bark.living', 'metal.gold']) {
    const m = new MeshStandardMaterial();
    m.customProgramCacheKey = () => 'weathered';
    m.onBeforeCompile = shader => { shader.uniforms.untouched = true; };
    cutaway.bind(m, key);
    const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    m.onBeforeCompile(shader);
    assert.ok(shader.uniforms.untouched);
    assert.match(shader.fragmentShader, /uniform vec3 uHeroView;/);
    assert.match(shader.fragmentShader, /vViewPosition.z < uHeroView.z/);
    assert.equal(m.customProgramCacheKey(), 'weathered:foreground-1');
    const view = shader.uniforms.uHeroView.value;
    assert.ok(view.distanceTo(new Vector3(0, 0, target.distanceTo(camera.position))) < 1e-5);
    cutaway.update(camera, null);
    assert.equal(view.length(), 0);
    cutaway.update(camera, player);
    m.dispose();
  }
  for (const key of ['stone.basalt', 'glass.tinted', 'paving.hex', 'emissive.glow']) {
    const m = new MeshStandardMaterial();
    const before = m.onBeforeCompile;
    cutaway.bind(m, key);
    assert.equal(m.onBeforeCompile, before);
    m.dispose();
  }
});

test('a giant between the lens and the hero is opened wider, cleared at the lens, and bound once', () => {
  const cutaway = createForegroundCutaway(), m = new MeshStandardMaterial();
  cutaway.bindGiant(m); const once = m.onBeforeCompile; cutaway.bindGiant(m);
  assert.equal(m.onBeforeCompile, once);
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  m.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /smoothstep\(0\.520, 2\.600, d2\)/);
  assert.match(shader.fragmentShader, /smoothstep\(2\.70, 4\.50, vViewPosition\.z\)/);
  assert.ok(m.customProgramCacheKey().endsWith(':foreground-giant-1'));
  const veil = { isMeshBasicMaterial: true, userData: {} }; cutaway.bindGiant(veil); assert.deepEqual(veil.userData, {});
});
