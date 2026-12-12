import { patchOnBeforeCompile } from '../../../utils/shaderPatch.js';

// Each scale is in the sculpture's authored coordinates. Patterning follows
// the animated part rather than the screen or the floor.
const profiles = {
  overtone: ['turned', 6.5],
  penumbra: ['lamella', 3.5],
  photonwell: ['optical', 5],
  plumbswing: ['turned', 9],
  presslance: ['machined', 4.5],
  prismfault: ['optical', 4.5],
  quarkspire: ['filament', 4],
  raster: ['machined', 8],
  reliclash: ['hammered', 8],
  rotor: ['machined', 5.5],
  scarp: ['strata', 3.5],
  shardchoir: ['optical', 6.5],
  shearforce: ['machined', 6],
  shearorbit: ['hammered', 5],
  shearstep: ['lamella', 6.5],
  sigilvolley: ['filament', 7],
  sinter: ['strata', 5.5],
  slingwell: ['hammered', 4],
  subtone: ['turned', 4.5],
  surgewell: ['lamella', 4],
  tensor: ['machined', 3.5],
  tickcage: ['turned', 7.5],
  tidebar: ['strata', 3],
  vectorlance: ['machined', 7.5],
  vowcage: ['hammered', 7],
  whisperwell: ['turned', 5],
  zodiac: ['filament', 5]
};

// Derivative-filtered marks retain broad planes at a distance. The finish
// changes reflected light as well as pigment, keeping the sun and cast shadows.
const marks = {
  turned: 'finishPos.y * finishRate + 0.15 * sin(finishPos.x * finishRate)',
  lamella: 'dot(finishPos, vec3(0.35, 0.8, -0.22)) * finishRate + 0.2 * sin(finishPos.z * 5.0)',
  optical: 'dot(finishPos, vec3(0.39, 0.69, 0.61)) * finishRate + 0.38 * abs(sin(finishPos.x * 6.0))',
  machined: 'max(abs(finishPos.x), abs(finishPos.z)) * finishRate + 0.5 * floor(finishPos.y * 2.0)',
  filament: 'dot(finishPos, vec3(-0.47, 1.2, 0.36)) * finishRate + 0.68 * sin(finishPos.z * 5.0 + finishPos.x * 4.0)',
  hammered: 'dot(finishPos, vec3(0.54, 0.8, 0.39)) * finishRate + 0.42 * sin(finishPos.x * finishRate) * cos(finishPos.y * finishRate + finishPos.z * 3.0)',
  strata: 'finishPos.y * finishRate + 0.46 * sin(finishPos.x * 1.7 + finishPos.z * 2.3) + 0.14 * sin(finishPos.x * 6.3)'
};

export function installSurfaceFinish(material, id) {
  const profile = profiles[id];
  if (!profile) return;
  const [finish, frequency] = profile;
  const mineral = finish === 'strata';
  const rough = mineral ? 0.86 : finish === 'optical' ? 0.22 : 0.37;
  patchOnBeforeCompile(material, (shader) => {
    shader.vertexShader = 'varying vec3 finishPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nfinishPosition = position;'
    );
    shader.fragmentShader = 'varying vec3 finishPosition;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 finishPos = finishPosition;
        float finishRate = ${frequency.toFixed(2)};
        float finishCut = ${marks[finish]};
        float finishFilter = max(fwidth(finishCut), 0.012);
        float finishDistance = abs(fract(finishCut) - 0.5);
        float finishEngraving = (1.0 - smoothstep(0.025, 0.025 + finishFilter, finishDistance)) * (1.0 - smoothstep(0.18, 0.42, finishFilter));
        float finishPatina = 0.5 + 0.5 * sin(finishCut * 2.12 + finishPos.y * 1.7);
        diffuseColor.rgb *= 0.87 + 0.2 * finishPatina - ${mineral ? '0.23' : '0.28'} * finishEngraving;
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(roughnessFactor, ${rough.toFixed(2)}, 0.47) + 0.24 * finishEngraving - 0.07 * finishPatina, 0.13, 0.97);
      `);
  }, 'surface-' + finish + '-' + frequency);
}
