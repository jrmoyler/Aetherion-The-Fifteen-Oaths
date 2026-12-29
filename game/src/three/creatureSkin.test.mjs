import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { CREATURES } from '../../../shared/creatures.js';
import { SURFACES, surfaceFor, withCreatureSkin } from './creatureSkin.js';
import { withRim } from './char-material-rim.js';

test('every creature archetype gives its slots a family surface and leaves small glows alone', () => {
  for (const { archetype } of CREATURES) {
    for (const slot of ['body', 'secondary', 'accent']) assert.ok(SURFACES.includes(surfaceFor(archetype, slot)), archetype + ' ' + slot);
    assert.equal(surfaceFor(archetype, 'glow'), archetype === 'wisp' ? 'energy' : null);
  }
  assert.equal(surfaceFor('hound', 'body'), 'fur');
  assert.equal(surfaceFor('serpent', 'body'), 'scale');
  assert.equal(surfaceFor('spider', 'body'), 'chitin');
  assert.equal(surfaceFor('golem', 'accent'), 'crystal');
  assert.equal(surfaceFor('treant', 'body'), 'bark');
  assert.equal(surfaceFor('construct', 'body'), 'paint');
  assert.equal(surfaceFor('wraith', 'secondary'), 'cloth');
  assert.equal(surfaceFor('golem', 'body', 'rock'), 'stone');
  assert.equal(surfaceFor('hound', 'ornament', 'inlay'), null);
});

test('the surface pass patches every hook of the standard program and chains the rim pass', () => {
  for (const surface of SURFACES) {
    const m = withRim(new MeshStandardMaterial());
    withCreatureSkin(m, surface, { grain: 1.2, box: [0, 2] });
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(shader);
    for (const marker of ['crFlowAt(position', 'vCrP = position']) assert.ok(shader.vertexShader.includes(marker), surface + ' ' + marker);
    for (const marker of ['crBump(-vViewPosition', 'float crH', 'cmRimColor', `#define CR_SURF ${SURFACES.indexOf(surface)}`]) {
      assert.ok(shader.fragmentShader.includes(marker), surface + ' ' + marker);
    }
    assert.equal(shader.uniforms.crGrain.value, 1.2);
    assert.match(m.customProgramCacheKey(), new RegExp(`rim\\d+\\|cr2-${surface}$`));
    // Idempotent: a second install neither re-patches nor changes the program key.
    const key = m.customProgramCacheKey();
    withCreatureSkin(m, surface);
    assert.equal(m.customProgramCacheKey(), key);
  }
});

test('oath weathering accent activates from creature Oath palette and stays off for non-Oath bodies', () => {
  const oathMat = new MeshStandardMaterial();
  withCreatureSkin(oathMat, 'scale', { creature: { id: 'kiln-drake', archetype: 'drake', oath: 'oath-01' } });
  const sh1 = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  oathMat.onBeforeCompile(sh1);
  assert.ok(sh1.fragmentShader.includes('crOath'), 'shader wires crOath weathering');
  assert.ok(sh1.uniforms.crOath.value.w > .2, 'Oath creature activates weathering accent');
  const plainMat = new MeshStandardMaterial();
  withCreatureSkin(plainMat, 'fur', { grain: 1 });
  const sh2 = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  plainMat.onBeforeCompile(sh2);
  assert.equal(sh2.uniforms.crOath.value.w, 0, 'non-Oath body keeps weathering accent off');
});
