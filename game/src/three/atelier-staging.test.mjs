import test from 'node:test';
import assert from 'node:assert/strict';
import { stageAtelier } from './atelier-staging.js';

const mesh = (u) => ({ scale: { v: 1, multiplyScalar(k) { this.v *= k; } }, material: { uniforms: u } });
const instance = (zone) => {
  const cues = [];
  return { cues, groundField: { isZone: zone, mesh: mesh({ uAlpha: { value: 0 } }), update() { this.mesh.material.uniforms.uAlpha.value = 1; }, strike() { this.mesh.scale.v = 1; } },
    relief: { footprintScale: 1 }, contactLight: { footprint: 1, contactScale: 1 }, atelierFx: { cue: (p, r) => cues.push(r) } };
};

test('shared layers step back once, however often a pooled cast is reused', () => {
  const line = instance(false); stageAtelier('longhound', line); stageAtelier('longhound', line);
  line.groundField.update(); line.groundField.strike(); line.atelierFx.cue(null, 2);
  assert.equal(line.groundField.mesh.material.uniforms.uAlpha.value, .42);
  assert.equal(line.groundField.mesh.scale.v, .72);
  assert.equal(line.contactLight.footprint, .55);
  assert.deepEqual(line.cues, []);
  const zone = instance(true); stageAtelier('masscalipers', zone); zone.atelierFx.cue(null, 2);
  assert.deepEqual(zone.cues, [1.1]);
});

test('three voids stand on their own sculpture instead of one black hole', () => {
  const cast = instance(true), masses = [{ group: { visible: true } }], rig = { o: { keepOriginal: false }, masses };
  cast.voidRig = rig; stageAtelier('blank-monument', cast);
  assert.equal(rig.o.keepOriginal, true); assert.equal(rig.masses.length, 0); assert.equal(masses[0].group.visible, false);
});

test('the diving bell is glass over its own shader, patched once', () => {
  const cast = instance(true), ran = [], material = { userData: {}, onBeforeCompile: () => ran.push(1), customProgramCacheKey: () => 'own' };
  cast.art = { art: { art: { canopy: { children: [{ material }] } } } }; stageAtelier('ruby-diving-bell', cast); stageAtelier('ruby-diving-bell', cast);
  const shader = { fragmentShader: '#include <opaque_fragment>' }; material.onBeforeCompile(shader);
  assert.equal(ran.length, 1); assert.equal(material.transparent, true); assert.equal(material.customProgramCacheKey(), 'own|thin');
  assert.equal(shader.fragmentShader.match(/float edge/g).length, 1);
});
