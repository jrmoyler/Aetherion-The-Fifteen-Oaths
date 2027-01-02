// One coat for every beast: a single program, whatever the animal. The bake stores the square root of the colour in the
// vertex and, in its alpha, what the surface is made of; this reads both and gives each its own grain and shine.
import { Color, MeshStandardMaterial } from 'three';

//                hide  mane  horn  stone metal cloth lamp  web   eye   bark
const ROUGH =    [.78,  .86,  .52,  .9,   .42,  .92,  .55,  .58,  .12,  .88];
const BUMP =     [.34,  .5,   .3,   .85,  .1,   .4,   0,    .22,  0,    .6];
const GLOW = 1.5; // a lamp stays under the bloom line
const list = (a) => `float[10](${a.map((v) => v.toFixed(3)).join(',')})`;

const made = new Map();
/** The shared material: `low` leaves out the grain. */
export function beastSkin(low = false) {
  let m = made.get(low); if (m) return m;
  m = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .8, metalness: 0 });
  m.name = low ? 'beast-low' : 'beast'; m.userData.shared = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest;
      float bsFin, bsGrain;
      float bsH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float bsN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(bsH(i), bsH(i + vec3(1,0,0)), f.x), mix(bsH(i + vec3(0,1,0)), bsH(i + vec3(1,1,0)), f.x), f.y), mix(mix(bsH(i + vec3(0,0,1)), bsH(i + vec3(1,0,1)), f.x), mix(bsH(i + vec3(0,1,1)), bsH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `
      vec3 bsC = vColor.rgb * vColor.rgb; bsFin = floor(vColor.a * 255. + .5); int bsI = int(clamp(bsFin, 0., 9.)); bsGrain = .5;
      ${low ? '' : `float bsPx = length(fwidth(vRest)), bsFine = 1. - smoothstep(.004, .016, bsPx), bsWide = 1. - smoothstep(.02, .09, bsPx);
      if (bsI < 2) { float a = bsN(vRest * vec3(210., 62., 46.)), b = bsN(vRest * 17.); bsGrain = mix(.5, a, bsFine); bsC *= 1. + (b - .5) * .34 * bsWide + (a - .5) * .42 * bsFine; }
      else if (bsI == 3) { float b = bsN(vRest * 24.), c = bsN(vRest * 88.); bsGrain = mix(.5, b * .6 + c * .4, bsFine); bsC *= 1. + (b - .5) * .5 * bsWide + (c - .5) * .3 * bsFine; }
      else if (bsI == 2 || bsI == 9) { float a = bsN(vRest * vec3(70., 16., 70.)); bsGrain = mix(.5, a, bsFine); bsC *= 1. + (a - .5) * .4 * bsWide; }
      else if (bsI == 5) { float a = sin(vRest.x * 620.) * sin((vRest.y + vRest.z) * 620.) * .5 + .5; bsGrain = mix(.5, a, bsFine); bsC *= 1. + (a - .5) * .3 * bsFine; }
      else if (bsI == 4 || bsI == 7) { float a = bsN(vRest * vec3(34., 34., 90.)); bsGrain = mix(.5, a, bsFine); bsC *= 1. + (a - .5) * .22 * bsWide; }`}
      diffuseColor.rgb *= bsC;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${list(ROUGH)}[bsI] + (bsGrain - .5) * .16;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bsI == 4 ? .82 : 0.;')
      .replace('#include <normal_fragment_maps>', low ? '' : `
      { float k = ${list(BUMP)}[bsI] * .006; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(bsGrain) * k, hy = dFdy(bsGrain) * k;
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1) * faceDirection; vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g); }`)
      .replace('#include <emissivemap_fragment>', `if (bsI == 6) totalEmissiveRadiance += bsC * ${GLOW.toFixed(1)}; else if (bsI == 8) totalEmissiveRadiance += bsC * .12; else if (bsI < 2 || bsI == 7) { float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.); totalEmissiveRadiance += bsC * rim * .1; }`);
  };
  m.customProgramCacheKey = () => m.name;
  made.set(low, m); return m;
}
export const disposeBeastSkins = () => { for (const m of made.values()) m.dispose(); made.clear(); };
void Color;
