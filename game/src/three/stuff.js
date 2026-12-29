// Things carved, cast or grown that are built from code rather than modelled: the grain of what they are made of, worked
// out in the shader from where on the thing a pixel lies, so nothing smooth and plastic stands in the world.
import { Vector3 } from 'three';

export const NOISE = /* glsl */`varying vec3 vPropP;
  float pHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float pNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(pHash(i), pHash(i + vec3(1, 0, 0)), f.x), mix(pHash(i + vec3(0, 1, 0)), pHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pHash(i + vec3(0, 0, 1)), pHash(i + vec3(1, 0, 1)), f.x), mix(pHash(i + vec3(0, 1, 1)), pHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float pFbm(vec3 p) { return pNoise(p) * .5 + pNoise(p * 2.3 + 7.) * .28 + pNoise(p * 5.1 + 3.) * .22; }`;
export const throughPosition = (shader) => { shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPropP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPropP = position;'); };
/** Grain of the stuff it is made of. `grain`: [features per metre, depth in metres, mottling]; `fibre` draws it out along the height.
 * `uv`: the grain lies in the UVs instead (metres, V along the grain), so that it follows a limb or a plank wherever it points. */
export function grained(m, spec) {
  const uniforms = { uGrain: { value: new Vector3(...spec.grain) }, uFibre: { value: spec.fibre ?? 1 } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms); throughPosition(shader);
    if (spec.uv) shader.vertexShader = shader.vertexShader.replace('vPropP = position;', 'vPropP = vec3(uv, 0.);');
    spec.also?.(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uGrain; uniform float uFibre; float pH;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = vPropP * uGrain.x * vec3(1., 1. / uFibre, 1.); pH = pFbm(q); float patches = pNoise(q * .22 + 5.); diffuseColor.rgb *= 1. + uGrain.z * ((pH - .5) * 1.7 + (patches - .5) * .9); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (pH - .45) * .5, .12, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), fade = 1. - smoothstep(.25, .9, fwidth(vPropP.x + vPropP.y + vPropP.z) * uGrain.x);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(pH) * r1 + dFdy(pH) * r2) * uGrain.y * fade * 2.5); }`);
  };
  m.customProgramCacheKey = () => `grained-stuff${spec.uv ? '-uv' : ''}${spec.key ?? ''}`; return m;
}
