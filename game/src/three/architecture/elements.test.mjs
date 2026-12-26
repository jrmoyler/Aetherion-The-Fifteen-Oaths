import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWaterfallMaterial, createPoolWaterMaterial, createLavaMaterial, createFlameMaterial } from './elements.js';

function dummyTex() {
  return new THREE.DataTexture(new Uint8Array(16), 2, 2);
}

test('sanctuary element shaders compile cleanly against Three.js stock chunks', () => {
  const time = { value: 0 };
  const wind = { value: new THREE.Vector3(1, 0, 0) };
  const fm = { fall: dummyTex(), ripple: dummyTex() };
  const lm = { map: dummyTex(), normalMap: dummyTex(), emissiveMap: dummyTex() };

  const wf = createWaterfallMaterial('#bcd8e0', fm, { time, low: false });
  const pool = createPoolWaterMaterial('#2a5a6a', fm, { time, isReagent: false, low: false });
  const reag = createPoolWaterMaterial('#a0c040', fm, { time, isReagent: true, low: false });
  const lava = createLavaMaterial(lm, { emissive: '#ff5a14', emissiveIntensity: 2.2 }, { time, low: false });
  const flame = createFlameMaterial('#ff8a3a', { wind, time });

  for (const [label, mat, baseLib] of [
    ['waterfall', wf, THREE.ShaderLib.standard],
    ['pool', pool, THREE.ShaderLib.standard],
    ['reagent', reag, THREE.ShaderLib.standard],
    ['lava', lava, THREE.ShaderLib.standard],
    ['flame', flame, THREE.ShaderLib.basic],
  ]) {
    const shader = { vertexShader: baseLib.vertexShader, fragmentShader: baseLib.fragmentShader, uniforms: {} };
    mat.onBeforeCompile(shader);
    assert.ok(shader.uniforms.uElTime === time, `${label}: shares uElTime uniform`);
    assert.match(shader.fragmentShader, /uElTime/, `${label}: fragment shader references uElTime`);
    assert.ok(mat.customProgramCacheKey().length > 0, `${label}: has stable program cache key`);
  }

  assert.equal(wf.side, THREE.DoubleSide);
  assert.equal(wf.depthWrite, false);
  assert.equal(flame.side, THREE.DoubleSide);
  assert.equal(flame.depthWrite, false);
  assert.notEqual(pool.customProgramCacheKey(), reag.customProgramCacheKey());
});
