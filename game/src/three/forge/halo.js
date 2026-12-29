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

/** Element archetype mode for hMode: 0 metallic edge-glints, 1 jagged arcs, 2 faceted crystal, 3 rising wisps, 4 flowing currents. */
export const HALO_MODE = Object.freeze({
  light: 0, time: 0, tech: 0, holy: 0,
  storm: 1,
  frost: 2, arcane: 2, cosmic: 2, crystal: 2, illusion: 2, gravity: 2,
  fire: 3, blood: 3, shadow: 3, poison: 3, void: 3,
  water: 4, wind: 4, nature: 4, earth: 4, motion: 4, sound: 4, force: 4,
});
export const haloMode = (element) => HALO_MODE[element] ?? 2;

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
uniform vec3 hInner, hOuter; uniform vec4 hSize; uniform vec3 hLook; uniform float hTime, hFade, hMode; varying vec2 vAt; varying float vLong;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
void main() {
  float up = clamp(vAt.y / max(vLong, .01), 0., 1.), over = vAt.y - clamp(vAt.y, 0., vLong);
  // Narrow at the hilt, fullest two thirds up, drawn to a point beyond the tip.
  float body = mix(.45, 1., smoothstep(0., .6, up)) * mix(1., .4, smoothstep(.72, 1., up)), d = length(vec2(vAt.x / body, over));
  float glow = pow(max(0., 1. - d), 2.2), flow = hLook.y, accent = 0.;
  if (hMode < .5) {
    // 0: crisp metallic edge-glints (light / time / tech)
    float edgeBand = 1. - smoothstep(.04, .28, abs(abs(vAt.x / body) - .42));
    float sheen = pow(.5 + .5 * sin(vAt.y * 4.5 - hTime * (2.6 + 2.2 * flow)), 6.);
    float glint = (1. - smoothstep(.0, .14, abs(fract(up * 2.5 - hTime * .55 * max(.35, flow)) - .5))) * edgeBand;
    glow *= mix(1., .68 + .75 * sheen + .95 * glint, .45 + .5 * flow);
    accent = glint * pow(max(0., 1. - d), 1.4) * (.35 + .45 * flow);
  } else if (hMode < 1.5) {
    // 1: jagged arcs (storm)
    float stepT = floor(hTime * (11. + 7. * flow));
    float segY = floor(vAt.y * 4.2);
    float zig = (hash(vec2(segY, stepT)) - .5) * .95 * body;
    float zigNext = (hash(vec2(segY + 1., stepT)) - .5) * .95 * body;
    float arcX = mix(zig, zigNext, fract(vAt.y * 4.2));
    float bolt = (1. - smoothstep(.0, .16, abs(vAt.x - arcX))) * step(.32, hash(vec2(stepT, 3.7)));
    float flick = .6 + .4 * step(.45, hash(vec2(stepT, 9.1)));
    glow *= mix(1., .55 + 1.35 * bolt * flick, .4 + .55 * flow);
    accent = bolt * flick * pow(max(0., 1. - d), 1.2) * (.55 + .4 * flow);
  } else if (hMode < 2.5) {
    // 2: faceted crystal shimmer (frost / arcane / cosmic)
    vec2 fp = vec2(vAt.x * 3.4, vAt.y * 2.2);
    float facet = abs(fract(fp.x + fp.y * .55) - .5) + abs(fract(fp.x - fp.y * .55) - .5);
    float prism = 1. - smoothstep(.18, .48, facet);
    vec2 fid = floor(vec2(vAt.x * 5., vAt.y * 3. - hTime * .7 * flow));
    float twink = step(.72, hash(fid + 11.3)) * (.5 + .5 * sin(hTime * 5. + hash(fid) * 40.));
    glow *= mix(1., .62 + .85 * prism + .75 * twink, .4 + .55 * flow);
    accent = (prism * .28 + twink * .65) * pow(max(0., 1. - d), 1.5) * (.35 + .45 * flow);
  } else if (hMode < 3.5) {
    // 3: rising wisps (fire / blood / shadow / poison)
    float lick = noise(vec2(vAt.x * 2.6, vAt.y * 1.6 - hTime * 3.4 * flow)) * noise(vec2(vAt.x * 5. + 3., vAt.y * 3.1 - hTime * 5.6 * flow));
    float curl = noise(vec2(vAt.x * 4. + sin(vAt.y * 3. - hTime * 2.5) * .6, vAt.y * 2.4 - hTime * 4.2 * flow));
    glow *= mix(1., .42 + 1.9 * lick + .45 * curl, flow * .78);
    accent = smoothstep(.55, .92, lick * 1.6 + curl * .4) * pow(max(0., 1. - d), 1.6) * .45 * flow;
  } else {
    // 4: flowing currents (water / wind / nature / earth)
    float wave = sin(vAt.y * 3.2 - hTime * (2.2 + 2.6 * flow) + noise(vec2(vAt.x * 2., vAt.y * 1.2 - hTime * flow)) * 3.2);
    float stream = 1. - smoothstep(.08, .55, abs(vAt.x / body - wave * .38));
    float ribbon = .5 + .5 * sin(vAt.y * 5.5 - hTime * (3. + 2. * flow) + vAt.x * 2.5);
    glow *= mix(1., .58 + .95 * stream * (.55 + .45 * ribbon), .35 + .55 * flow);
    accent = stream * ribbon * pow(max(0., 1. - d), 1.6) * .35 * flow;
  }
  float climb = fract(hTime * .42) * 1.6 - .3, flare = hLook.x * exp(-pow(abs(up - climb) * 9., 2.)) * pow(max(0., 1. - d), 1.4);
  vec2 cell = vec2(vAt.x * 3., vAt.y * 1.5 - hTime * 2.1), id = floor(cell); vec2 spot = fract(cell) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .6;
  float spark = hLook.x * step(.7, hash(id + 3.)) * (1. - smoothstep(.0, .17, length(spot * vec2(1., 1.6)))) * (1. - smoothstep(.5, 1., d)) * smoothstep(.15, .5, up);
  vec3 lit = (mix(hOuter, hInner, clamp(glow * 1.5, 0., 1.)) * glow + hInner * (accent + flare * .8 + spark)) * hSize.y * hFade;
  gl_FragColor = vec4(min(lit, vec3(1.5)), min(.88, (glow + accent * .6 + flare + spark) * hSize.y * hFade * 1.05));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A halo from `from` to `to` (in the model's frame), or null below rare. The caller owns its material. */
export function rarityHalo(from, to, tier, element = 'arcane') {
  const look = HALO[tier]; if (!look) return null;
  const pal = fxPalette(element), gold = hdr('#ff9c1c', 1.1), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), fade = { value: 1 };
  const mode = haloMode(element);
  const material = new ShaderMaterial({
    name: `rarity-halo-${tier}`, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    uniforms: { hFrom: { value: new Vector3(...from) }, hTo: { value: new Vector3(...to) }, hSize: { value: new Vector4(look.wide, look.strength, look.past, 0) }, hLook: { value: new Vector3(tier >= 4 ? 1 : 0, look.flow, 0) },
      hInner: { value: new Vector3(...mix(hdr(pal.mid, 1.05), gold, look.gold)) }, hOuter: { value: new Vector3(...mix(hdr(pal.mid, .8), hdr(pal.rim, 1.3), .6)) }, hTime: FORGE_CLOCK, hFade: fade, hMode: { value: mode } },
  });
  const mesh = new Mesh(shape(), material); mesh.name = 'forge.halo'; mesh.renderOrder = 2; mesh.castShadow = false; mesh.frustumCulled = false; mesh.userData.noShadow = true;
  mesh.onBeforeRender = () => { fade.value = material.opacity; material.uniformsNeedUpdate = true; };
  return mesh;
}
