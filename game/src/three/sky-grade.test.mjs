import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { gradeSkyShader, skyGradeUniforms } from './sky-grade.js';

test('the realm grade applies to the installed three.js Sky shader', () => {
  const sky = new Sky();
  const { shader, applied } = gradeSkyShader(sky.material.fragmentShader);
  assert.equal(applied, true, 'Sky.js changed: update sky-grade.js or the dome blooms into a white veil');
  assert.match(shader, /uniform float skyGain, uHaze;/);
  assert.match(shader, /min\( skyC, vec3\( \.97 \) \)/);
  assert.match(shader, /gl_FragColor = vec4\( skyC, 1\.0 \);/);
  for (const name of Object.keys(skyGradeUniforms(Color))) assert.ok(shader.includes(name), name);
  sky.geometry.dispose(); sky.material.dispose();
});

test('the legacy Sky shader form is still graded', () => {
  const legacy = 'uniform vec3 up;\nvoid main(){ float sundisk = 0.0; vec3 retColor = vec3(1.0); float cosTheta = 1.0; vec3 direction = vec3(0.0,1.0,0.0);\ngl_FragColor = vec4( retColor, 1.0 );\n}';
  const { shader, applied } = gradeSkyShader(legacy);
  assert.equal(applied, true);
  assert.match(shader, /retColor \* skyGain/);
  assert.match(shader, /1\.0 - sundisk/);
});

test('an unknown Sky shader is reported, not silently mangled', () => {
  const unknown = 'uniform vec3 up;\nvoid main(){ gl_FragColor = vec4( 1.0 ); }';
  assert.deepEqual(gradeSkyShader(unknown), { shader: unknown, applied: false });
});
