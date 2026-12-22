// Bare rock on the scale of a cliff: the ground's own stone projected from three sides at two sizes, in beds of
// different tone, darkened where water runs down it, with turf or snow holding only where the face lies back.
import * as THREE from 'three';
import { groundLayers, SPAN, LAYERS } from './ground-layers.js';

const COVER = { snow: [.86, .9, .96], turf: [.075, .1, .03], none: [0, 0, 0] };
/** cover: what settles on ledges ('turf', 'snow' or 'none'). */
export function cliffMaterial(color, { low = false, cover = 'turf' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .95, metalness: 0 }); m.envMapIntensity = .7;
  if (typeof document === 'undefined') return m;
  const layers = groundLayers(low ? 256 : 512), l = `${LAYERS.rock}.`, big = (SPAN[LAYERS.rock] * 3.1).toFixed(2), fine = (SPAN[LAYERS.rock] * .7).toFixed(2);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uSoilColour: { value: layers.colour }, uSoilRelief: { value: layers.relief } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      #ifdef USE_INSTANCING
        vAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; mat3 turned = mat3(instanceMatrix); vOut = normalize(mat3(modelMatrix) * (turned * (objectNormal / vec3(dot(turned[0], turned[0]), dot(turned[1], turned[1]), dot(turned[2], turned[2])))));
      #else
        vAt = (modelMatrix * vec4(transformed, 1.)).xyz; vOut = normalize(mat3(modelMatrix) * objectNormal);
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray uSoilColour, uSoilRelief; varying vec3 vAt, vOut; vec3 stoneLift; float ledge;
      vec4 stone(vec3 p, vec3 w, float blur) { return texture(uSoilColour, vec3(p.zy, ${l}), blur) * w.x + texture(uSoilColour, vec3(p.xz, ${l}), blur) * w.y + texture(uSoilColour, vec3(p.xy, ${l}), blur) * w.z; }
      vec4 relief(vec3 p, vec3 w, float blur) { vec4 x = texture(uSoilRelief, vec3(p.zy, ${l}), blur), y = texture(uSoilRelief, vec3(p.xz, ${l}), blur), z = texture(uSoilRelief, vec3(p.xy, ${l}), blur);
        return vec4(vec3(0., x.y * 2. - 1., x.x * 2. - 1.) * w.x + vec3(y.x * 2. - 1., 0., y.y * 2. - 1.) * w.y + vec3(z.xy * 2. - 1., 0.) * w.z, x.z * w.x + y.z * w.y + z.z * w.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vOut), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 slab = vAt * vec3(1., 1.35, 1.) / ${big}, grit = vAt / ${fine} + .37;
        vec4 // The broad copy is only there for its masses: read soft, its hairline cracks do not blow up into canyons.
        a = stone(slab, w, 2.6), b = stone(grit, w, 0.), ra = relief(slab, w, 2.2), rb = relief(grit, w, 0.); float near = 1. - smoothstep(30., 140., length(vViewPosition));
        stoneLift = ra.xyz * 1.6 + rb.xyz * .7 * near;
        float sag = vAt.y + (a.a - .5) * 1.6 + 2.2 * sin(vAt.x * .031 + 1.) + 2. * sin(vAt.z * .027), bed = sin(sag * .83) * .5 + sin(sag * 1.97 + 2.) * .3 + sin(sag * .21 + 4.) * .6;
        float run = texture(uSoilColour, vec3((vAt.x + vAt.z) / 9., vAt.y / 61., ${l})).a, steep = 1. - smoothstep(.25, .6, abs(n.y));
        vec3 tone = clamp(a.rgb * 2., .3, 1.8) * mix(vec3(1.), clamp(b.rgb * 2., .35, 1.7), .3 + .45 * near);
        diffuseColor.rgb *= tone * mix(1., ra.w * rb.w, .7) * (1. + .13 * bed) * (1. - .28 * steep * smoothstep(.52, .7, run));
        ledge = smoothstep(${cover === 'snow' ? '.34, .56' : '.62, .84'}, n.y + (b.a - .5) * .35 + (a.a - .5) * .3) * ${cover === 'none' ? '0.' : cover === 'snow' ? '.95' : '.85'};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${COVER[cover].join(', ')}) * (.7 + .6 * b.a), ledge);
        // Below the tide it goes the way the sea bed does, reds first, instead of glowing up through the water.
        diffuseColor.rgb *= exp(min(0., vAt.y) * 1.5 * vec3(.42, .1, .07)); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * stoneLift * (1. - .7 * ledge));');
  };
  m.customProgramCacheKey = () => `cliff-3-${low}-${cover}`; return m;
}
