// The light a rare weapon stands in, made to be read from the play camera, where the metal itself is a few pixels wide.
// One quad turned to the lens and stretched from hilt to past the point: two triangles, no texture.
//   rare       a close even glow in the element
//   epic       wider, with the element running up it toward the point
//   legendary  wider again, a gold heart, a flare that climbs the blade and sparks shed from the tip
// It covers what is behind it by as much as it is bright, so it shows on white paving as well as at night.
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4, ZeroFactor } from 'three';
import { fxPalette, hdr } from '../fx-palette.js';
import { FORGE_CLOCK } from './clock.js';

/** width (m each side), strength, how far past the point (share of the length), gold, flow */
export const HALO = [null, null, { wide: .07, strength: .62, past: .06, gold: 0, flow: .25 }, { wide: .12, strength: .85, past: .14, gold: .12, flow: .7 }, { wide: .18, strength: 1.05, past: .26, gold: .85, flow: 1 }];

let quad = null;
const shape = () => {
  if (quad) return quad;
  quad = new BufferGeometry(); quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 2, 1, 3]);
  return quad;
};

const VERTEX = /* glsl */`
uniform vec3 hFrom, hTo; uniform vec4 hSize; varying vec2 vAt; varying float vLong;
void main() {
  vec4 a = modelViewMatrix * vec4(hFrom, 1.), b = modelViewMatrix * vec4(hTo, 1.);
  float k = length((modelViewMatrix * vec4(normalize(hTo - hFrom), 0.)).xyz), wide = hSize.x * k;
  vec2 along = b.xy - a.xy; float seen = length(along); along = seen > 1e-4 ? along / seen : vec2(0., 1.);
  vec3 end = b.xyz + (b.xyz - a.xyz) * hSize.z;
  vec3 at = mix(a.xyz, end, position.y); at.xy += along * wide * mix(-1., 1., position.y) + vec2(-along.y, along.x) * wide * position.x;
  vLong = seen * (1. + hSize.z) / wide; vAt = vec2(position.x, mix(-1., vLong + 1., position.y));
  at.z -= .7 * wide; // behind the metal, which stands dark against its own light
  gl_Position = projectionMatrix * vec4(at, 1.);
}`;
const FRAGMENT = /* glsl */`
uniform vec3 hInner, hOuter; uniform vec4 hSize; uniform vec3 hLook; uniform float hTime, hFade; varying vec2 vAt; varying float vLong;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
void main() {
  float up = clamp(vAt.y / max(vLong, .01), 0., 1.), over = vAt.y - clamp(vAt.y, 0., vLong);
  // Narrow at the hilt, fullest two thirds up, drawn to a point beyond the tip.
  float body = mix(.45, 1., smoothstep(0., .6, up)) * mix(1., .4, smoothstep(.72, 1., up)), d = length(vec2(vAt.x / body, over));
  float glow = pow(max(0., 1. - d), 2.2), lick = noise(vec2(vAt.x * 2.6, vAt.y * 1.6 - hTime * 3.4 * hLook.y)) * noise(vec2(vAt.x * 5. + 3., vAt.y * 3.1 - hTime * 5.6 * hLook.y));
  glow *= mix(1., .45 + 2.1 * lick, hLook.y * .75);
  float climb = fract(hTime * .42) * 1.6 - .3, flare = hLook.x * exp(-pow(abs(up - climb) * 9., 2.)) * pow(max(0., 1. - d), 1.4);
  vec2 cell = vec2(vAt.x * 3., vAt.y * 1.5 - hTime * 2.1), id = floor(cell); vec2 spot = fract(cell) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .6;
  float spark = hLook.x * step(.7, hash(id + 3.)) * (1. - smoothstep(.0, .17, length(spot * vec2(1., 1.6)))) * (1. - smoothstep(.5, 1., d)) * smoothstep(.15, .5, up);
  vec3 lit = (mix(hOuter, hInner, clamp(glow * 1.5, 0., 1.)) * glow + hInner * (flare * .8 + spark)) * hSize.y * hFade;
  gl_FragColor = vec4(min(lit, vec3(1.5)), min(.88, (glow + flare + spark) * hSize.y * hFade * 1.05));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A halo from `from` to `to` (in the model's frame), or null below rare. The caller owns its material. */
export function rarityHalo(from, to, tier, element = 'arcane') {
  const look = HALO[tier]; if (!look) return null;
  const pal = fxPalette(element), gold = hdr('#ff9c1c', 1.1), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), fade = { value: 1 };
  const material = new ShaderMaterial({
    name: `rarity-halo-${tier}`, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    uniforms: { hFrom: { value: new Vector3(...from) }, hTo: { value: new Vector3(...to) }, hSize: { value: new Vector4(look.wide, look.strength, look.past, 0) }, hLook: { value: new Vector3(tier >= 4 ? 1 : 0, look.flow, 0) },
      hInner: { value: new Vector3(...mix(hdr(pal.mid, 1.05), gold, look.gold)) }, hOuter: { value: new Vector3(...mix(hdr(pal.mid, .8), hdr(pal.rim, 1.3), .6)) }, hTime: FORGE_CLOCK, hFade: fade },
  });
  const mesh = new Mesh(shape(), material); mesh.name = 'forge.halo'; mesh.renderOrder = 2; mesh.castShadow = false; mesh.frustumCulled = false; mesh.userData.noShadow = true;
  mesh.onBeforeRender = () => { fade.value = material.opacity; material.uniformsNeedUpdate = true; };
  return mesh;
}
