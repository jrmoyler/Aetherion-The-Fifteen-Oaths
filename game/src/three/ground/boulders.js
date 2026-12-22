// Boulders wear the same rock as the cliffs they fell from, projected from three sides in world space, with moss or
// dust settled where they face the sky and a dark foot where they meet the soil.
import * as THREE from 'three';
import { groundLayers, SPAN, LAYERS } from './ground-layers.js';

const COVER = { moss: 'vec3(.1, .13, .035) * t.rgb * 2.2', snow: 'vec3(.84, .89, .95)', none: 'diffuseColor.rgb * 1.12' };
/** cover: what has settled on top ('moss', 'snow' or 'none'). */
export function boulderMaterial(low, cover = 'moss') {
  const m = new THREE.MeshStandardMaterial({ name: 'flora-boulder', roughness: .94, metalness: 0 }); m.envMapIntensity = .6;
  if (typeof document === 'undefined') return m;
  const layers = groundLayers(low ? 256 : 512);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uSoilColour: { value: layers.colour }, uSoilRelief: { value: layers.relief } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut; varying float vFoot, vCap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vCap = normalize(position).y; mat3 turn = mat3(instanceMatrix); vAt = (instanceMatrix * vec4(position, 1.)).xyz; vOut = normalize(turn * (objectNormal / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2])))); vFoot = position.y; }');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray uSoilColour, uSoilRelief; varying vec3 vAt, vOut; varying float vFoot, vCap; vec3 stoneLift; float stoneShade;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vOut), w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; vec3 p = vAt / ${(SPAN[LAYERS.rock] * .55).toFixed(2)}; float l = ${LAYERS.rock}.;
        vec4 c = texture(uSoilColour, vec3(p.zy, l)) * w.x + texture(uSoilColour, vec3(p.xz, l)) * w.y + texture(uSoilColour, vec3(p.xy, l)) * w.z;
        vec4 x = texture(uSoilRelief, vec3(p.zy, l)), y = texture(uSoilRelief, vec3(p.xz, l)), z = texture(uSoilRelief, vec3(p.xy, l));
        stoneLift = vec3(0., x.y * 2. - 1., x.x * 2. - 1.) * w.x + vec3(y.x * 2. - 1., 0., y.y * 2. - 1.) * w.y + vec3(z.xy * 2. - 1., 0.) * w.z; stoneShade = x.z * w.x + y.z * w.y + z.z * w.z;
        diffuseColor.rgb *= clamp(c.rgb * 2., .25, 1.9) * mix(1., stoneShade, .6);
        vec4 t = texture(uSoilColour, vec3(vAt.xz / 1.3, ${LAYERS.turf}.)); float moss = smoothstep(${cover === 'snow' ? '.28, .55' : '.6, 1.05'}, mix(vCap, n.y, .3) + (t.a - .4) * .5 + (c.a - .5) * .5) * .75;
        diffuseColor.rgb = mix(diffuseColor.rgb, ${COVER[cover]}, moss); diffuseColor.rgb *= mix(.45, 1., smoothstep(-.45, .1, vFoot)); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * stoneLift * .7);');
  };
  m.customProgramCacheKey = () => `boulder-2-${cover}`; return m;
}
