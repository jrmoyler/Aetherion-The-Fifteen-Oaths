// Dense only around the swimmer. The outside row stretches to the horizon,
// where the displacement has faded and Biome Triad's normal map takes over.
import * as THREE from 'three';
import { MARSH_RADIUS } from '@shared/terrain.js';
import { OATH_BY_ID } from '@shared/oaths.js';

const marsh = new THREE.Vector2(...OATH_BY_ID['oath-08'].center);
export function installSwell(mesh, pool, low, clock, sky = {value:1}) {
  const n = low ? 40 : 64, half = n / 2;
  const geometry = new THREE.PlaneGeometry(n, n, n, n);
  const p = geometry.attributes.position, uv = geometry.attributes.uv;
  const extent = pool ? MARSH_RADIUS * 2 : 6000;
  const stretch = coord => Math.abs(coord) === half ? Math.sign(coord) * extent : coord;
  for (let i = 0; i < p.count; i++) {
    const x = stretch(p.getX(i)), y = stretch(p.getY(i));
    p.setXY(i, x, y);
    uv.setXY(i, x / 40, y / 40);
  }
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  const material = mesh.material;
  if (material.normalMap) material.normalMap.repeat.set(1, 1);
  material.transparent = true;
  material.depthWrite = false;
  material.opacity = .48;
  if (material.uniforms) material.uniforms.alpha.value = .48;
  material.customProgramCacheKey = () => 'shore-swell-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.waveTime = clock;
    shader.uniforms.skyLight = sky;
    shader.uniforms.pool = { value: pool };
    shader.uniforms.marshCentre = { value: marsh };
    const declarations = 'varying vec2 seaXZ; uniform bool pool;\n';
    const begin = `void main() {
      seaXZ = (modelMatrix * vec4(position,1.)).xz;
      vec2 phase = vec2(dot(seaXZ,vec2(.41,.18)),dot(seaXZ,vec2(.23,-.76))) - waveTime*vec2(2.1,2.79);
      float swell = dot(sin(phase),vec2(.085,.045)) * (pool ? .18 : 1.);
      vec3 wavePosition = position;
      wavePosition.z += swell * (1. - smoothstep(12.,19.,length(position.xy)));
    `;
    // Standard material and the reflective Water addon have different vertex paths.
    shader.vertexShader = declarations + 'uniform float waveTime;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', 'vec3 transformed = wavePosition;')
      .replaceAll('vec4( position, 1.0 )', 'vec4( wavePosition, 1.0 )')
      .replace(/void main\s*\(\s*\)\s*\{/, begin);
    // The source marsh pigment is almost black. Add sky in-scatter and
    // broken crest glints even on the non-reflective tier. Attenuate at night.
    const radiance = `
      vec3 scatterTint = pool ? vec3(.064,.205,.158) : vec3(.014,.095,.158);
      float glint = 0.;
      if (haze < 1.) {
        vec2 drift = seaXZ + vec2(.19,-.12) * waveTime;
        float ripple = sin(dot(drift,vec2(.86,4.12)) + sin(drift.x*3.1 + waveTime))
                     + cos(dot(drift,vec2(2.13,7.35)) - waveTime*1.5);
        glint = smoothstep(1.49,2.,ripple) * (1.-haze);
        scatterTint *= 1. + .13 * ripple * (1.-haze);
      }
      outgoingLight += skyLight * (scatterTint + vec3(.33,.39,.32)*glint);
    `;
    shader.fragmentShader = declarations + 'uniform vec2 marshCentre; uniform float waveTime, skyLight;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', radiance + '\n#include <opaque_fragment>')
      .replace('vec3 outgoingLight = albedo;', 'vec3 outgoingLight = albedo;' + radiance)
      .replace('#include <opaque_fragment>', 'diffuseColor.a = mix(diffuseColor.a, .91, haze);\n#include <opaque_fragment>')
      .replace('vec4( outgoingLight, alpha )', 'vec4( outgoingLight, mix(alpha, .91, haze) )')
      .replace(/void main\s*\(\s*\)\s*\{/, `void main() {
        float haze = smoothstep(9., 36., distance(seaXZ, cameraPosition.xz));
        if ((distance(seaXZ,marshCentre) < ${MARSH_RADIUS.toFixed(1)}) != pool) discard;
      `);
  };
}

export function positionSwell(mesh, x, z, time) {
  // Snap by integer cells. Cancel the motion in texture space for a stable shoreline.
  mesh.position.x = Math.round(x);
  mesh.position.z = Math.round(z);
  mesh.material.normalMap?.offset.set(mesh.position.x / 40 + time * .004, -mesh.position.z / 40 + time * .0025);
}
