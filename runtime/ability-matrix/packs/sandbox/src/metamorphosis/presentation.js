/**
 * Metamorphosis presentation: draws the *runtime phenotype* of every live
 * instance and moves continuously between phenotypes. It only reads engine
 * state and presentation events; nothing it does feeds back into gameplay.
 *
 * Three layers, so a mutation reads as cause → transformation → payoff:
 *
 *  1. Body. One shader body per instance, built from a shared sphere whose
 *     vertex stage blends four topology shapes (point / disc / line / lattice).
 *     A mutation changes the target weights, scale, colours and surface
 *     parameters; the body eases toward them.
 *  2. Dress. A per-element silhouette that rides on every body (fire tongues,
 *     frost spikes, storm crackle, orbiting rock, halo, rune ring, clock ring,
 *     wireframe, …) so elemental identity reads at arena scale before colour.
 *  3. Motif. Each of the 19 graph motifs has a *stage* (the transient: what
 *     caused it and the change happening, keyed to simulation ticks) and a
 *     *payoff* (the persistent form while the mutated phenotype holds): flame
 *     tongues along a front, six dendrite branches extruding from an impact,
 *     lightning leaders peeling off a fork, two parent paths converging into a
 *     braided fusion, a contact flash and colour bleeding off a converted cast,
 *     a sightline and reticle, a standing wave, an orbit, a rewinding clock.
 *     Parents and children stay linked by filaments while both are drawn.
 *
 * Everything except the bodies is drawn through six shared instanced pools
 * (glow, smoke, segment, blade, shard, ring): one draw call each, whatever
 * the number of instances.
 *
 * Reduced motion (`reducedMotion()` true): no wobble, flicker, crackle
 * re-seeding, flow, ripple or expanding rings; transients show their final
 * arrangement for their duration and colour/shape changes cross-fade at once.
 */
import {
  AdditiveBlending, CustomBlending, OneMinusDstColorFactor, OneFactor, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, OctahedronGeometry, PlaneGeometry, PointLight,
  ShaderMaterial, Vector3
} from 'three';
import { MICRO } from './schema.js';
import { MUTATION_GRAPH } from './graph.js';

/** Two-tone element palette: body tone and core/rim tone. */
export const PALETTE = Object.freeze({
  fire: [0xd8420f, 0xffd38a], frost: [0xb7e4ff, 0xf7fbff], storm: [0x6a46b8, 0xe8e6ff], water: [0x07556e, 0x2ee0b0],
  earth: [0x8a5d43, 0xffcf8a], crystal: [0x9a62c2, 0xffdcf6], wind: [0x2f9690, 0xcdfff4], sound: [0x7b52b5, 0xffd0f6],
  nature: [0x3a7a4f, 0xdaf79c], poison: [0x56782f, 0xdefa73], light: [0xd49a2a, 0xfff8cf], holy: [0xbe8d59, 0xffffe8],
  cosmic: [0x634c9b, 0xaeddff], gravity: [0x6e4a6d, 0xffcb9d], shadow: [0x553d82, 0xb8a5ff], void: [0x44327c, 0xdba2ff],
  blood: [0xa01a42, 0xffab95], arcane: [0x6457ac, 0xd9bcff], illusion: [0x287094, 0xffabf3], time: [0xa56628, 0xffe69d],
  motion: [0xbb4e37, 0xffd889], tech: [0x188b9d, 0xcaffff], force: [0x855e42, 0xffdbb9]
});
// Surface relief follows the live dominant parent, including conversions.
export const FIELD_SURFACE = Object.freeze({
  fire: 0, blood: 0, nature: 0, poison: 0,
  frost: 1, crystal: 1, earth: 1, force: 1,
  storm: 2, tech: 2, time: 2, arcane: 2,
  sound: 3, water: 3, wind: 3, motion: 3,
  cosmic: 4, gravity: 4, shadow: 4, void: 4,
  light: 5, holy: 5, illusion: 5
});
/** Push a second parent off a near-palette neighbour so a fusion braid stays two colours. */
export function ensureBraidContrast(colors) {
  if (!colors || colors.length < 2) return colors;
  const a = colors[0];
  const b = colors[1];
  const ah = { h: 0, s: 0, l: 0 };
  const bh = { h: 0, s: 0, l: 0 };
  a.getHSL(ah);
  b.getHSL(bh);
  const hueDelta = Math.min(Math.abs(ah.h - bh.h), 1 - Math.abs(ah.h - bh.h));
  const lightDelta = Math.abs(ah.l - bh.l);
  if (hueDelta > 0.08 || lightDelta > 0.22) return colors;
  const shifted = b.clone();
  shifted.offsetHSL(ah.h > 0.5 ? -0.12 : 0.14, 0.18, ah.l > 0.62 ? -0.2 : 0.14);
  return [a, shifted, ...colors.slice(2)];
}

const TEAM = { player: 0x6fc8ff, opponents: 0xff7a5c };

const SHAPE_OF = { point: [1, 0, 0, 0], ring: [0, 1, 0, 0], disc: [0, 1, 0, 0], front: [0, 1, 0, 0], line: [0, 0, 1, 0], network: [0, 0, 1, 0], lattice: [0, 0, 0, 1] };
const HEIGHT = { projectile: 1.05, beam: 1.0, tether: 1.0, pulse: 0.35, field: 0.04, construct: 0.6, summon: 0.9, aura: 0.06 };
const UP = new Vector3(0, 1, 0);

const NOISE = /* glsl */ `
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

/* ------------------------------------------------------------------ body */

const bodyVertex = /* glsl */ `
  uniform vec4 uShape;
  uniform float uTime, uStability, uMorph, uEthereal, uGrounded, uStill, uRing, uSeed;
  varying vec3 vNormalW, vViewW, vLocal, vSurface;
  varying float vFacet;
  ${NOISE}
  void main(){
    vec3 n = normalize(position);
    // point: a teardrop leading along +z
    vec3 point = n * vec3(.7, .7, 1.2);
    point.xy *= mix(1., .45, smoothstep(-.1, 1., n.z));
    // disc: thin lens, optional ring hole, slow standing ripple
    float rr = length(n.xz);
    vec3 disc = vec3(n.x, n.y * .11, n.z);
    disc.xz *= mix(1., .55 + .45 * smoothstep(.05, .6, rr), uRing);
    disc.y += (1. - uStill) * .04 * sin(rr * 11. - uTime * 3.2);
    // line: capsule along z
    vec3 line = n * vec3(.24, .24, 1.);
    // lattice: crystalline facets with grown spines
    vec3 q = normalize(floor(n * 2.2 + .5));
    float spine = pow(max(0., dot(n, normalize(vec3(.6, .7, .2)))), 14.) + pow(max(0., dot(n, normalize(vec3(-.7, .4, -.5)))), 14.)
      + pow(max(0., dot(n, normalize(vec3(.1, .5, -.9)))), 14.);
    vec3 lattice = q * (.82 + .55 * spine);
    vec3 p = point * uShape.x + disc * uShape.y + line * uShape.z + lattice * uShape.w;
    vFacet = uShape.w;
    float unstable = (1. - uStability) * (1. - uStill);
    float wave = uMorph * (1. - uStill);
    float nz = vnoise(n * 3.1 + vec3(uSeed, uTime * .7, 0.));
    p += n * (unstable * .22 * (nz - .5) + wave * .16 * sin(dot(n, vec3(0, 0, 1)) * 9. - uMorph * 12.));
    p.y = mix(p.y, p.y * .25 - .1, uGrounded);
    // Keep the lens above the floor when the transformation wave runs
    // through it. The lower surface otherwise z-fights with world decals.
    p.y = mix(p.y, max(.012, .075 + .54 * p.y), uShape.y);
    vLocal = p;
    vec4 world = modelMatrix * vec4(p, 1.);
    vSurface = world.xyz;
    vNormalW = normalize((vec4(normalMatrix * n, 0.) * viewMatrix).xyz);
    vViewW = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const bodyFragment = /* glsl */ `
  uniform vec3 uColorA, uColorB, uColorC;
  uniform float uRing, uSurface;
  uniform float uTime, uMix, uEnergy, uStability, uMorph, uEthereal, uDissolve, uStill, uSeed, uOpacity, uGrey, uWide;
  varying vec3 vNormalW, vViewW, vLocal, vSurface;
  varying float vFacet;
  ${NOISE}
  void main(){
    vec3 v = normalize(vViewW);
    vec3 nrm = normalize(vNormalW);
    vec3 flatN = normalize(cross(dFdx(vSurface), dFdy(vSurface)));
    nrm = normalize(mix(nrm, flatN * sign(dot(flatN, v)), vFacet * .85));
    float fres = pow(max(0., 1. - abs(dot(nrm, v))), 2.2);
    // Preserve a shaded flank beneath the rim so overlapping bodies read
    // as separate volumes. Keep the light fixed in world space.
    vec3 key = normalize(vec3(-.48,.81,.39));
    float relief = smoothstep(-.45,.87,dot(nrm,key));
    float flow = (1. - uStill) * uTime * 1.6;
    float n1 = vnoise(vLocal * 4.2 + vec3(0., 0., -flow) + uSeed);
    float n2 = vnoise(vLocal * 9.5 + vec3(flow * .6, 0., 0.) + uSeed * 1.7);
    // composition: the second element shows as veins proportional to its share
    // Give each parent a continuous sector and keep a jagged seam.
    float vein = smoothstep(.48-uMix,.53-uMix,vLocal.x*.58+n1*.32+n2*.11-.21);
    vec3 body = mix(uColorA, uColorC, vein * step(.001, uMix));
    vec3 core = mix(uColorB, vec3(1.), .15);
    float inner = pow(abs(dot(nrm, v)), 3.);
    // wide ground fields keep their element body colour; only the rim burns hot
    vec3 col = mix(body, core, inner * (.22 + .32 * uEnergy) * (1. - .75 * uWide));
    col += core * fres * (.45 + .36 * uEnergy);
    // Preserve a thin luminous boundary between parents as the seam migrates.
    float joinLight = 4.*vein*(1.-vein)*smoothstep(0.,.12,uMix);
    float fault = n2*3. + n1*1.7;
    float pixel = max(.012,fwidth(fault));
    float fissure = abs(fract(fault)-.5);
    float crack = (1.-smoothstep(.01,.01+pixel,fissure))*(1.-smoothstep(.06,.36,pixel));
    col *= (.82 + .24*n1) * mix(.54, 1.04, relief);
    col += core*(crack*(1.-uStability)*.93 + joinLight*.48);
    float sweep = (1.-smoothstep(0.,.1,abs(fract(vLocal.z*.5+.5-uMorph)-.5)))*uMorph;
    col = mix(col, core * 1.3, sweep * .8);
    // decay: colour drains to grey ash
    col = mix(col, vec3(dot(col, vec3(.3, .55, .15))) * .7, uGrey);
    float alpha = clamp(.55 + fres * .45, 0., 1.) * clamp(.45 + uEnergy, 0., 1.);
    alpha *= mix(1., fres * .9 + .08 * step(.5, fract(vLocal.y * 14. + flow)), uEthereal);
    // Wide discs stay saturated and below clipping. Ridges read as structure, not a white flood.
    float field=length(vLocal.xz)+.07*(n1-.5);
    float ridges=pow(.5+.5*cos(field*21.+flow+n2*2.),6.);
    float wideLift = ridges * (1. - .62 * uWide);
    alpha=mix(alpha, .26+.16*wideLift+.07*n2,uWide*(1.-uEthereal));
    col=mix(col, body*(.2+.5*n1+.4*wideLift)+core*.06*smoothstep(.92,1.,field),uWide);
    // Carve the edge of broad fields without filling the playable centre.
    // A paired dark lip preserves the contour over bright ground.
    if (uWide > 0.) {
      vec2 p = vLocal.xz;
      float az = atan(p.y, p.x + .00001);
      float path;
      if (uSurface < .5) path = n1 + n2*.36; // vascular channels
      else if (uSurface < 1.5) path = field + .16*abs(sin(3.*az)); // crystal planes
      else if (uSurface < 2.5) path = field + .11*step(.3,cos(16.*az)); // commutator
      else if (uSurface < 3.5) path = field + .13*sin(4.*az-flow); // interference
      else if (uSurface < 4.5) path = .7 + .2*cos(2.*az + 11.*field + flow); // inward spiral
      else path = field + .15*cos(8.*az); // petalled aperture
      float width = max(.015, fwidth(path));
      float cut = abs(path-.79);
      float bevel = 1.-smoothstep(.03,.1+width,cut);
      float line = 1.-smoothstep(.005,.022+width,cut);
      float weight = uWide * smoothstep(.46,.72,field) * (1.-smoothstep(.055,.24,width));
      col = col*(1.-.55*weight*bevel) + core*(.38*weight*line);
      alpha += .13*weight*bevel*(1.-uEthereal);
    }
    // An annular mutation must leave its centre open even at maximum size.
    float innerEdge = smoothstep(.54, .67, field);
    alpha *= mix(1., innerEdge, uRing);
    col += uRing * core * .32 * (1.-smoothstep(.01,.065,abs(field-.66)));
    float peak = max(col.r, max(col.g, col.b));
    col = mix(col, col * (0.82 / max(peak, 0.82)), uWide * step(0.82, peak));
    float d = n1 * .6 + n2 * .4;
    if (d < uDissolve) discard;
    col += core * (1. - smoothstep(uDissolve, uDissolve + .06, d)) * step(.001, uDissolve) * 1.5;
    gl_FragColor = vec4(col, alpha * uOpacity);
    #include <colorspace_fragment>
  }`;

/* ------------------------------------------------------------------ pools */

const glowVertex = /* glsl */ `
  attribute vec3 aPos; attribute float aSize; attribute vec4 aCol;
  varying vec2 vUv; varying vec4 vCol;
  void main(){
    vUv = position.xy; vCol = aCol;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 p = aPos + (right * position.x + up * position.y) * aSize;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const glowFragment = /* glsl */ `
  varying vec2 vUv; varying vec4 vCol;
  void main(){
    float r = length(vUv);
    float a = exp(-r * r * 5.) * (1. - smoothstep(.75, 1., r));
    float core = exp(-r * r * 40.);
    gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), core * .35), a * vCol.a * .46);
    #include <colorspace_fragment>
  }`;
const smokeFragment = /* glsl */ `
  varying vec2 vUv; varying vec4 vCol;
  void main(){
    float r = length(vUv);
    float a = (1. - smoothstep(.2, 1., r));
    gl_FragColor = vec4(vCol.rgb, a * a * vCol.a * .76);
    #include <colorspace_fragment>
  }`;

const segVertex = /* glsl */ `
  attribute vec3 aA, aB; attribute vec4 aCol; attribute vec2 aW;
  varying float vS; varying vec4 vCol;
  void main(){
    vec3 p = mix(aA, aB, position.x);
    vec3 d = aB - aA;
    vec3 view = normalize(cameraPosition - p);
    vec3 side = cross(d, view);
    float L = length(side);
    side = L > 1e-6 ? side / L : vec3(1., 0., 0.);
    p += side * position.y * mix(aW.x, aW.y, position.x);
    vS = position.y; vCol = aCol;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const segFragment = /* glsl */ `
  varying float vS; varying vec4 vCol;
  void main(){
    float a = 1. - vS * vS;
    float core = (1. - smoothstep(0., .5, abs(vS)));
    gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), core * .17), a * a * vCol.a * .76);
    #include <colorspace_fragment>
  }`;

const bladeVertex = /* glsl */ `
  attribute vec3 aPos, aDir, aSide; attribute vec4 aColA; attribute vec4 aColB;
  uniform float uTime, uStill;
  varying vec2 vUv; varying vec4 vA; varying vec3 vB;
  void main(){
    float y = position.y;
    float seed = aColB.w;
    float rigid = step(1.5, seed);
    float live = (1. - uStill) * (1. - rigid);
    vec3 dirN = normalize(aDir);
    vec3 side2 = normalize(cross(dirN, aSide) + vec3(1e-5)) * length(aSide);
    vec3 sv = position.z < .5 ? aSide : side2;
    float stretch = 1. + live * .22 * sin(uTime * 11. + seed * 37.);
    float sway = live * sin(uTime * 6.5 + seed * 23. + y * 3.) * .22 * y * y * length(aDir);
    vec3 p = aPos + aDir * y * stretch + sv * position.x * pow(max(0., 1. - y), .8) + normalize(aSide) * sway;
    vUv = vec2(position.x, y); vA = aColA; vB = aColB.rgb;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const bladeFragment = /* glsl */ `
  varying vec2 vUv; varying vec4 vA; varying vec3 vB;
  void main(){
    float edge = 1. - abs(vUv.x);
    float a = smoothstep(0., .55, edge) * (1. - smoothstep(.7, 1., vUv.y)) * smoothstep(0., .08, vUv.y);
    vec3 col = mix(vA.rgb, vB, smoothstep(.1, .9, vUv.y));
    col = mix(col, vec3(1.), smoothstep(.75, 1., edge) * .15);
    gl_FragColor = vec4(col, a * vA.a * .72);
    #include <colorspace_fragment>
  }`;

const shardVertex = /* glsl */ `
  attribute vec3 aPos, aScale, aRot; attribute vec4 aCol;
  varying vec3 vWorld; varying vec4 vCol;
  mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  mat3 ry(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 rz(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
  void main(){
    vec3 p = aPos + ry(aRot.x) * rx(aRot.y) * rz(aRot.z) * (position * aScale);
    vWorld = p; vCol = aCol;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const shardFragment = /* glsl */ `
  varying vec3 vWorld; varying vec4 vCol;
  void main(){
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 v = normalize(cameraPosition - vWorld);
    if (dot(n, v) < 0.) n = -n;
    float lit = .35 + .65 * max(0., dot(n, normalize(vec3(.35, .9, -.25))));
    float rim = pow(1. - max(0., dot(n, v)), 2.);
    vec3 col = vCol.rgb * lit + vCol.rgb * vCol.a + mix(vCol.rgb, vec3(1.), .6) * rim * .6;
    // High-finish shards refract a procedural set of internal planes.
    // This deliberately avoids reading from the live render target.
    if (vCol.a >= .42) {
      vec3 ray = refract(-v,n,.68);
      float stria = dot(vWorld+ray*.48,vec3(11.,7.,-9.));
      vec3 split = .5+.5*cos(stria+vec3(-.74,0.,.82));
      float sky = smoothstep(-.42,.36,reflect(-v,n).y);
      col = vCol.rgb*(.18+.59*sky+.57*split)+rim*.57+pow(split,vec3(8.))*.43;
    }
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;

const ringVertex = /* glsl */ `
  attribute vec3 aPos, aN; attribute vec2 aR; attribute vec4 aCol; attribute vec3 aDash;
  varying vec2 vUv; varying vec4 vCol; varying vec3 vDash; varying float vThick;
  void main(){
    vec3 n = normalize(aN);
    vec3 t = normalize(cross(n, abs(n.y) < .95 ? vec3(0., 1., 0.) : vec3(1., 0., 0.)));
    vec3 b = cross(n, t);
    vec3 p = aPos + (t * position.x + b * position.y) * aR.x;
    vUv = position.xy; vCol = aCol; vDash = aDash; vThick = aR.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const ringFragment = /* glsl */ `
  varying vec2 vUv; varying vec4 vCol; varying vec3 vDash; varying float vThick;
  void main(){
    float r = length(vUv);
    float pixel = max(.001,fwidth(r));
    if (r > 1.) discard;
    float a;
    if (vThick >= 1.) a = (.12 + .49 * r * r) * (1. - smoothstep(.9, 1., r));
    else {
      float w = max(vThick, .02);
      // Thin inner cutting edge and a softer trailing band. Keep the
      // outside radius fixed so the marked reach stays truthful.
      float d = 1.-r;
      float edge = 1.-smoothstep(.002,.008+pixel,abs(d-.014));
      float trail = 1.-smoothstep(.0,w+.02,abs(d-w*.62));
      a = (.68*edge + .32*trail)*smoothstep(0.,pixel,d);
    }
    if (vDash.x > 0.) {
      float ang = atan(vUv.y, vUv.x) / 6.2831853 + .5;
      float f = fract(ang * vDash.x + vDash.y);
      a *= (1. - smoothstep(vDash.z - .05, vDash.z, f));
    }
    gl_FragColor = vec4(vCol.rgb, a * vCol.a);
    #include <colorspace_fragment>
  }`;

function segBase() {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  return g;
}
function bladeBase() {
  const pos = [], index = [];
  const rows = 5;
  for (let plane = 0; plane < 2; plane++) {
    const base = pos.length / 3;
    for (let r = 0; r <= rows; r++) pos.push(-1, r / rows, plane, 1, r / rows, plane);
    for (let r = 0; r < rows; r++) { const a = base + r * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}

class Pool {
  constructor(root, layer, { base, capacity, attrs, vertexShader, fragmentShader, blending = AdditiveBlending, transparent = true, depthWrite = false, depthTest = true, renderOrder = 3, uniforms = {} }) {
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a);
    this.arrays = {};
    for (const [k, size] of Object.entries(attrs)) {
      const array = new Float32Array(capacity * size);
      const attr = new InstancedBufferAttribute(array, size);
      attr.setUsage(DynamicDrawUsage);
      g.setAttribute(k, attr);
      this.arrays[k] = array;
    }
    g.instanceCount = 0;
    this.base = base;
    this.geometry = g;
    // Screen the luminous pools in the target colour space. Overlapping
    // strands retain hue and detail rather than saturating at a sum of one.
    const luminous = blending === AdditiveBlending;
    this.material = new ShaderMaterial({
      uniforms, vertexShader, transparent, depthWrite, depthTest, side: DoubleSide,
      fragmentShader: luminous ? fragmentShader.replace('#include <colorspace_fragment>',
        '#include <colorspace_fragment>\n gl_FragColor.rgb *= clamp(gl_FragColor.a, 0., 1.);') : fragmentShader,
      ...(luminous ? { blending: CustomBlending, blendSrc: OneMinusDstColorFactor, blendDst: OneFactor } : { blending })
    });
    this.mesh = new Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.layers.set(layer);
    this.mesh.visible = false;
    root.add(this.mesh);
    this.capacity = capacity;
    this.n = 0;
  }
  next() { return this.n < this.capacity ? this.n++ : -1; }
  flush() {
    this.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const k of Object.keys(this.arrays)) {
      const a = this.geometry.attributes[k];
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(1, this.n) * a.itemSize);
      a.needsUpdate = true;
    }
  }
  dispose() { this.geometry.dispose(); this.base.dispose(); this.material.dispose(); }
}

/* --------------------------------------------------------------- helpers */

const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };

function compositionColors(composition) {
  const sorted = Object.entries(composition).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const [first, second] = sorted;
  const mix = second ? second[1] / (first[1] + second[1]) : 0;
  return { first: first?.[0] ?? 'force', second: second?.[0] ?? null, mix };
}

/**
 * Drawing surface over the pools. Every call appends one instance; all
 * positions are world space. Colours are three.js Colors (linear).
 */
class Painter {
  constructor(root, layer) {
    const quad = () => new PlaneGeometry(2, 2);
    this.time = { uTime: { value: 0 }, uStill: { value: 0 } };
    this.glows = new Pool(root, layer, { base: quad(), capacity: 900, attrs: { aPos: 3, aSize: 1, aCol: 4 }, vertexShader: glowVertex, fragmentShader: glowFragment, depthTest: false, renderOrder: 5 });
    this.smokes = new Pool(root, layer, { base: quad(), capacity: 300, attrs: { aPos: 3, aSize: 1, aCol: 4 }, vertexShader: glowVertex, fragmentShader: smokeFragment, blending: NormalBlending, depthTest: false, renderOrder: 2 });
    this.segs = new Pool(root, layer, { base: segBase(), capacity: 3000, attrs: { aA: 3, aB: 3, aCol: 4, aW: 2 }, vertexShader: segVertex, fragmentShader: segFragment, renderOrder: 4 });
    this.blades = new Pool(root, layer, { base: bladeBase(), capacity: 700, attrs: { aPos: 3, aDir: 3, aSide: 3, aColA: 4, aColB: 4 }, vertexShader: bladeVertex, fragmentShader: bladeFragment, uniforms: this.time, renderOrder: 4 });
    this.shards = new Pool(root, layer, { base: new OctahedronGeometry(1, 0), capacity: 400, attrs: { aPos: 3, aScale: 3, aRot: 3, aCol: 4 }, vertexShader: shardVertex, fragmentShader: shardFragment, blending: NormalBlending, transparent: false, depthWrite: true, renderOrder: 1 });
    this.rings = new Pool(root, layer, { base: quad(), capacity: 500, attrs: { aPos: 3, aN: 3, aR: 2, aCol: 4, aDash: 3 }, vertexShader: ringVertex, fragmentShader: ringFragment, renderOrder: 3 });
    this.pools = [this.glows, this.smokes, this.segs, this.blades, this.shards, this.rings];
    this._a = new Vector3(); this._b = new Vector3(); this._c = new Vector3(); this._d = new Vector3();
  }
  // Cull before reserving a slot. An unfilled slot draws last frame’s geometry.
  begin() { for (const p of this.pools) p.n = 0; }
  flush() { for (const p of this.pools) p.flush(); }
  counts() { return Object.fromEntries(['glows', 'smokes', 'segs', 'blades', 'shards', 'rings'].map(k => [k, this[k].n])); }

  glow(p, size, color, alpha = 1) {
    if (alpha <= 0.003) return;
    const i = this.glows.next(); if (i < 0) return;
    const A = this.glows.arrays;
    A.aPos.set([p.x, p.y, p.z], i * 3); // Field glows must not scale into screen-sized additive washes.
    A.aSize[i] = Math.min(1.65, size);
    A.aCol.set([color.r, color.g, color.b, alpha * .50], i * 4);
  }
  smoke(p, size, color, alpha = 1) {
    if (alpha <= 0.003) return;
    const i = this.smokes.next(); if (i < 0) return;
    const A = this.smokes.arrays;
    A.aPos.set([p.x, p.y, p.z], i * 3); A.aSize[i] = size; A.aCol.set([color.r, color.g, color.b, alpha], i * 4);
  }
  seg(a, b, color, alpha = 1, w0 = 0.05, w1 = w0) {
    if (alpha <= 0.003) return;
    const i = this.segs.next(); if (i < 0) return;
    const A = this.segs.arrays;
    A.aA.set([a.x, a.y, a.z], i * 3); A.aB.set([b.x, b.y, b.z], i * 3); A.aCol.set([color.r, color.g, color.b, alpha], i * 4); A.aW.set([w0, w1], i * 2);
  }
  /** Open polyline through points (Vector3[]), width tapering w0 → w1, alpha a0 → a1. */
  line(points, color, a0 = 1, w0 = 0.05, w1 = w0, a1 = a0) {
    const n = points.length - 1;
    for (let i = 0; i < n; i++) {
      const s = i / Math.max(1, n), t = (i + 1) / Math.max(1, n);
      this.seg(points[i], points[i + 1], color, a0 + (a1 - a0) * (s + t) / 2, w0 + (w1 - w0) * s, w0 + (w1 - w0) * t);
    }
  }
  /** Jagged lightning between a and b: midpoint displacement, deterministic for a seed. */
  bolt(a, b, color, alpha, width, seed, { steps = 8, amp = 0.16, branches = 0, core = true } = {}) {
    const d = this._a.subVectors(b, a);
    const len = d.length() || 1;
    const side = this._b.crossVectors(d, UP).normalize();
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    const up = this._c.crossVectors(side, d).normalize();
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const env = Math.sin(s * Math.PI);
      const o1 = (hash(seed * 31.7 + i * 7.13) - 0.5) * 2 * amp * len * env;
      const o2 = (hash(seed * 17.3 + i * 3.71) - 0.5) * 2 * amp * len * env * 0.6;
      pts.push(new Vector3().copy(a).addScaledVector(d, s).addScaledVector(side, o1).addScaledVector(up, o2));
    }
    this.line(pts, color, alpha * 0.45, width * 2.6);
    if (core) this.line(pts, color, alpha, width * 0.7);
    for (let k = 0; k < branches; k++) {
      const at = 2 + Math.floor(hash(seed * 5.1 + k) * (steps - 3));
      const from = pts[at];
      const dir = new Vector3().subVectors(pts[at + 1], from).normalize().applyAxisAngle(UP, (hash(seed + k * 9.3) - 0.5) * 2.2);
      const to = from.clone().addScaledVector(dir, len * (0.18 + 0.2 * hash(seed * 2.3 + k)));
      this.bolt(from, to, color, alpha * 0.7, width * 0.6, seed * 3.1 + k, { steps: 4, amp: 0.22, branches: 0 });
    }
    return pts;
  }
  /** A tapered tongue/spike from base along dir (length = |dir|), half width = |side|. rigid: no flicker. */
  blade(base, dir, side, colA, colB, alpha = 1, seed = 0.5, rigid = false) {
    if (alpha <= 0.003) return;
    const i = this.blades.next(); if (i < 0) return;
    const A = this.blades.arrays;
    A.aPos.set([base.x, base.y, base.z], i * 3); A.aDir.set([dir.x, dir.y, dir.z], i * 3); A.aSide.set([side.x, side.y, side.z], i * 3);
    A.aColA.set([colA.r, colA.g, colA.b, alpha], i * 4); A.aColB.set([colB.r, colB.g, colB.b, rigid ? 2 + seed : seed % 1], i * 4);
  }
  shard(p, sx, sy, sz, yaw, pitch, roll, color, emissive = 0.2) {
    const i = this.shards.next(); if (i < 0) return;
    const A = this.shards.arrays;
    A.aPos.set([p.x, p.y, p.z], i * 3); A.aScale.set([sx, sy, sz], i * 3); A.aRot.set([yaw, pitch, roll], i * 3); A.aCol.set([color.r, color.g, color.b, emissive], i * 4);
  }
  /** Ring in the plane with normal n. thick ≥ 1 fills a disc. dashes: count, phase, duty. */
  ring(p, n, radius, thick, color, alpha = 1, dashes = 0, phase = 0, duty = 0.5) {
    if (alpha <= 0.003 || radius <= 0) return;
    const i = this.rings.next(); if (i < 0) return;
    const A = this.rings.arrays;
    A.aPos.set([p.x, p.y, p.z], i * 3); A.aN.set([n.x, n.y, n.z], i * 3); A.aR.set([radius, thick], i * 2);
    A.aCol.set([color.r, color.g, color.b, alpha], i * 4); A.aDash.set([dashes, phase, duty], i * 3);
  }
  dispose() { for (const p of this.pools) p.dispose(); }
}

/* ------------------------------------------------------------ the layer */

const STAGE_TICKS = { mutate: 30, reaction: 40, fuse: 50, block: 20, fizzle: 16, split: 34, suppress: 18, transfer: 14, revert: 20 };
const WHITE = new Color(1, 1, 1);

export class MetamorphosisPresentation {
  /**
   * @param {import('three').Object3D} scene
   * @param {object} [o]
   * @param {number} [o.capacity] maximum bodies drawn (oldest retire first)
   * @param {() => boolean} [o.reducedMotion]
   * @param {number} [o.layer] render layer for every object (arena: LAYER.VFX)
   * @param {number} [o.lights] point lights in the pool
   * @param {number} [o.minRadius] smallest drawn body radius, metres (readability floor)
   */
  constructor(scene, { capacity = 64, reducedMotion = () => false, layer = 0, lights = 3, minRadius = 0.3 } = {}) {
    this.scene = scene;
    this.capacity = capacity;
    this.reducedMotion = reducedMotion;
    this.layer = layer;
    this.minRadius = minRadius;
    this.root = new Group();
    this.root.name = 'Metamorphosis';
    this.root.layers.set(layer);
    scene.add(this.root);
    this.geometry = new IcosahedronGeometry(1, 4);
    this.paint = new Painter(this.root, layer);
    this.records = new Map();
    this.stagings = [];
    this.residues = [];
    this.time = 0;
    this.clock = 0;
    this.lastTick = -1;
    this.sub = 0;
    this.lights = Array.from({ length: lights }, () => { const l = new PointLight(0xffffff, 0, 7, 2); l.layers.set(layer); this.root.add(l); return l; });
    this._v = new Vector3();
    this._parentOf = new Map();
    this._childMorph = new Map();
    this._pal = new Map();
    this._tmp = Array.from({ length: 8 }, () => new Vector3());
  }

  /** Cached body/core colours of an element. */
  pal(element) {
    let p = this._pal.get(element);
    if (!p) { const [a, b] = PALETTE[element] ?? PALETTE.force; p = { a: new Color(a), b: new Color(b) }; this._pal.set(element, p); }
    return p;
  }

  _body(inst) {
    const uniforms = {
      uShape: { value: new Float32Array(4) }, uTime: { value: 0 }, uStability: { value: 1 }, uMorph: { value: 0 }, uEthereal: { value: 0 },
      uGrounded: { value: 0 }, uStill: { value: 0 }, uRing: { value: 0 }, uSeed: { value: (inst.rng ?? 1) % 997 / 97 },
      uColorA: { value: new Color() }, uColorB: { value: new Color() }, uColorC: { value: new Color() }, uMix: { value: 0 },
      uEnergy: { value: 1 }, uDissolve: { value: 0 }, uOpacity: { value: 1 }, uGrey: { value: 0 }, uWide: { value: 0 }, uSurface: { value: 0 }
    };
    const material = new ShaderMaterial({ uniforms, vertexShader: bodyVertex, fragmentShader: bodyFragment, transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending });
    const mesh = new Mesh(this.geometry, material);
    mesh.layers.set(this.layer);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.root.add(mesh);
    const { first } = compositionColors(inst.phenotype.elemental.composition);
    const p = this.pal(first);
    uniforms.uColorA.value.copy(p.a); uniforms.uColorB.value.copy(p.b); uniforms.uColorC.value.copy(p.b);
    return {
      id: inst.id, mesh, history: [], shape: new Float32Array(4), scale: new Vector3(0.001, 0.001, 0.001), pos: null, yaw: 0, retiring: null,
      born: this.clock, morph: 0, dir: new Vector3(0, 0, 1), r: 0.3, len: 0, el: first, el2: null, team: inst.control?.teamId ?? 'player',
      seed: ((inst.rng ?? 7) % 1000) / 1000 + hash(inst.id.length), parents: [], children: new Set(), oldCol: null, oldEl: null
    };
  }

  /**
   * Presentation events from the engine outbox (spawn, mutate, terminate, …).
   * @param {object[]} events
   * @param {{ reactions?: object[] }} [extra] committed Catalyst records this tick (Lab only) — drawn as the cause of reaction-driven mutations
   */
  accept(events = [], { reactions = [] } = {}) {
    for (const r of reactions) {
      if (!r?.position || r.resolution?.consequence?.activated === false) continue;
      const products = (r.resolution?.products ?? []).map(p => p.element).filter(e => PALETTE[e]);
      const element = r.resolution?.definition?.element ?? products[0] ?? 'force';
      const inputs = (r.elements ?? r.inputs ?? []).filter?.(e => PALETTE[e]) ?? [];
      this.stagings.push({ kind: 'reaction', start: r.tick ?? this.lastTick, dur: STAGE_TICKS.reaction, at: new Vector3(r.position[0], 0.05, r.position[2]), element, products, inputs });
    }
    for (const e of events) {
      const rec = this.records.get(e.id);
      // a body that takes over a vendored cast mid-flight appears at full size, not scaled in from zero
      if (e.kind === 'transfer') (this._snap ??= new Set()).add(e.id);
      if (e.kind === 'spawn' && e.detail?.parents?.length) {
        this._parentOf.set(e.id, e.detail.parents);
        if (e.detail.parents.length > 1) {
          // fusion: keep the parents' approach paths on screen after they dissolve
          const paths = e.detail.parents.map(pid => this.records.get(pid)).filter(Boolean).map(p => ({ points: [p.pos?.clone() ?? new Vector3(), ...p.history.map(h => h.clone())], color: p.mesh.material.uniforms.uColorB.value.clone(), body: p.mesh.material.uniforms.uColorA.value.clone(), r: p.r }));
          this.stagings.push({ kind: 'fuse', start: e.tick, dur: STAGE_TICKS.fuse, childId: e.id, parentIds: e.detail.parents, paths, at: null });
          this._childMorph.set(e.id, { motif: 'fuse', tick: e.tick, parentIds: e.detail.parents, parentColors: paths.length > 1 ? paths.map(p => p.color) : null });
        }
      }
      if (e.kind === 'mutate' || e.kind === 'revert') {
        const def = e.detail?.mutationId ? MUTATION_GRAPH.lookup(e.detail.mutationId) : null;
        if (rec) {
          rec.morph = 1;
          rec.oldCol = rec.mesh.material.uniforms.uColorA.value.clone();
          rec.oldEl = rec.el;
          rec.dirAt = rec.dir.clone();
          rec.mutateAt = rec.pos?.clone() ?? null;
        }
        if (e.kind === 'mutate') {
          for (const child of e.detail.children ?? []) this._childMorph.set(child, { ...(this._childMorph.get(child) ?? {}), motif: e.detail.motif, mutationId: e.detail.mutationId, tick: e.tick, parent: e.id, def });
          this.stagings.push({ kind: e.detail.children?.length ? 'split' : 'mutate', start: e.tick, dur: e.detail.children?.length ? STAGE_TICKS.split : STAGE_TICKS.mutate, subjectId: e.id, def, motif: e.detail.motif, children: e.detail.children ?? [], at: rec?.pos?.clone() ?? null });
        } else this.stagings.push({ kind: 'revert', start: e.tick, dur: STAGE_TICKS.revert, subjectId: e.id, at: rec?.pos?.clone() ?? null });
      }
      if (e.kind === 'charge') this.stagings.push({ kind: 'charge', start: e.tick, dur: Math.max(4, e.detail?.ticks ?? 12), subjectId: e.id, def: MUTATION_GRAPH.lookup(e.detail?.mutationId ?? ''), at: rec?.pos?.clone() ?? null });
      if (e.kind === 'fizzle' || e.kind === 'block' || e.kind === 'suppress') this.stagings.push({ kind: e.kind, start: e.tick, dur: STAGE_TICKS[e.kind], subjectId: e.id, otherId: e.detail?.other ?? null, at: rec?.pos?.clone() ?? null });
      if (e.kind === 'terminate' && rec && !rec.retiring) rec.retiring = { reason: e.detail?.reason, start: this.time, into: null };
    }
    if (this.stagings.length > 160) this.stagings.splice(0, this.stagings.length - 160);
  }

  /**
   * Draw the engine's current phenotypes.
   * @param {import('./engine.js').MutationEngine} engine read only (Lab playback passes a frozen view with the same fields)
   * @param {number} dt real seconds since the last frame
   */
  sync(engine, dt) {
    const still = this.reducedMotion() ? 1 : 0;
    this.still = still;
    this.time += dt;
    const tick = engine.tick ?? 0;
    if (tick !== this.lastTick) { this.lastTick = tick; this.sub = 0; } else this.sub = Math.min(0.95, this.sub + dt * 30);
    this.clock = tick + (still ? 0 : this.sub);
    this.engine = engine;
    const ease = still ? 1 : 1 - Math.exp(-dt * 11);
    const live = [...engine.instances.values()].filter(i => i.state !== 'terminated');
    live.sort((a, b) => b.bornTick - a.bornTick || (a.id < b.id ? -1 : 1));
    const drawn = new Set(live.slice(0, this.capacity).map(i => i.id));
    for (const inst of live) {
      if (!drawn.has(inst.id)) continue;
      let rec = this.records.get(inst.id);
      if (!rec) {
        rec = this._body(inst);
        this.records.set(inst.id, rec);
        const parents = (this._parentOf.get(inst.id) ?? []).map(id => this.records.get(id)).filter(Boolean);
        if (parents.length) {
          // born where its parents are drawn, so the split or fusion reads as one motion
          rec.pos = parents.reduce((v, p) => v.add(p.pos), new Vector3()).multiplyScalar(1 / parents.length);
          rec.birthAt = rec.pos.clone();
          rec.parents = parents.map(p => p.id);
          for (const p of parents) { p.children.add(inst.id); if (parents.length > 1 && p.retiring) p.retiring.into = rec; }
          rec.mesh.material.uniforms.uColorB.value.copy(parents[0].mesh.material.uniforms.uColorB.value);
        }
        rec.childMorph = this._childMorph.get(inst.id) ?? null;
        this._childMorph.delete(inst.id);
      }
      rec.inst = inst;
      this._update(rec, inst, ease, still, dt);
    }
    for (const [id, rec] of this.records) {
      const inst = engine.instances.get(id);
      if (!rec.retiring && (!inst || inst.state === 'terminated')) rec.retiring = { reason: inst?.termination ?? 'gone', start: this.time, into: null };
      if (!rec.retiring && !drawn.has(id)) { rec.mesh.visible = false; rec.hidden = true; continue; }
      rec.mesh.visible = true; rec.hidden = false;
      if (rec.retiring) this._retire(id, rec, still);
    }
    // parents may have been accepted after their children were created
    for (const rec of this.records.values()) for (const pid of rec.parents) this.records.get(pid)?.children.add(rec.id);
    this._paint(still);
    this._light(live);
  }

  _update(rec, inst, ease, still, dt) {
    const ph = inst.phenotype;
    const u = rec.mesh.material.uniforms;
    const height = HEIGHT[ph.delivery] ?? 0.8;
    const [dx, dz] = ph.kinetic.dir;
    rec.dir.set(dx, 0, dz);
    if (rec.dir.lengthSq() < 1e-6) rec.dir.set(0, 0, 1);
    rec.dir.normalize();
    // Rest grounded projectiles on the terrain as their hull flattens.
    const grounded = inst.control.phase === 'grounded' || inst.presentation?.morph?.mutationId === 'earth/mudslide';
    const rooted = inst.presentation?.morph?.mutationId === 'nature/rootbound-anchor';
    const target = this._v.set(inst.position[0], grounded ? .21 : rooted ? .17 : height, inst.position[2]);
    let len = 0;
    const topo = ph.spatial.topology;
    if ((topo === 'line' || topo === 'network') && ph.spatial.length > 0) {
      len = ph.spatial.length;
      target.set(inst.origin[0] + dx * len / 2, height, inst.origin[2] + dz * len / 2);
    }
    rec.len = topo === 'front' ? Math.max(2, ph.spatial.length || 2) : len;
    // Initializing both the topology and scale from zero made the projected
    // size quadratic in frame time, hiding short casts at high refresh rates.
    const born = rec.topo == null;
    rec.topo = topo;
    rec.delivery = ph.delivery;
    rec.flat = ['disc', 'ring', 'front'].includes(topo) || ['field', 'aura'].includes(ph.delivery);
    if (!rec.pos) rec.pos = target.clone();
    rec.pos.lerp(target, ease);
    // A conductive split can retire its parent before the first draw.
    // Recover the shared launch point from each child's actual spawn.
    if (!rec.birthAt && rec.childMorph?.motif === 'split' && inst.origin) {
      rec.birthAt = new Vector3(inst.origin[0], height, inst.origin[2]);
    }
    const goal = SHAPE_OF[topo] ?? SHAPE_OF.point;
    for (let i = 0; i < 4; i++) rec.shape[i] += (goal[i] - rec.shape[i]) * (still || born ? 1 : 1 - Math.exp(-dt * 5));
    u.uShape.value.set(rec.shape);
    u.uRing.value += ((topo === 'ring' ? 1 : 0) - u.uRing.value) * ease;
    const energy = Math.min(1.6, ph.energetic.energy / MICRO);
    rec.energy = energy;
    const r = Math.max(this.minRadius, ph.spatial.radius);
    rec.r = r;
    const authoredSize = r * (0.6 + 0.4 * Math.sqrt(Math.min(1, energy)));
    // Keep authored field footprints. Moving cores get a legibility floor.
    const body = rec.flat || len ? authoredSize : Math.max(authoredSize, 0.45);
    rec.body = body;
    // lattice bodies stay a compact faceted core; their reach is drawn by the motif (dendrite branches, nodes)
    const core = topo === 'lattice' ? Math.min(body, 0.5) : body;
    const sx = topo === 'front' ? rec.len / 2 : core;
    const sz = len ? len / 2 : core;
    const snap = this._snap?.delete(rec.id) ?? false;
    rec.scale.lerp(this._v.set(sx, rec.flat ? 1 : core, sz), still || snap ? 1 : 1 - (born ? .42 : 1) * Math.exp(-dt * 6));
    const yaw = Math.atan2(dx, dz);
    if (born) rec.yaw = yaw;
    rec.yaw += (((yaw - rec.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * ease;
    rec.mesh.position.copy(rec.pos);
    rec.mesh.rotation.set(0, rec.yaw, 0);
    rec.mesh.scale.copy(rec.scale);
    const { first, second, mix } = compositionColors(ph.elemental.composition);
    u.uSurface.value = FIELD_SURFACE[first] ?? 0;
    rec.el = first; rec.el2 = second; rec.mix = mix;
    rec.team = inst.control.teamId;
    const pa = this.pal(first);
    // colour moves slower than shape so a conversion is watched, not cut
    const cease = still ? 1 : 1 - Math.exp(-dt * 3.2);
    u.uColorA.value.lerp(pa.a, cease);
    u.uColorB.value.lerp(pa.b, cease);
    u.uColorC.value.lerp(second ? this.pal(second).a : pa.b, cease);
    u.uMix.value += (mix - u.uMix.value) * cease;
    u.uEnergy.value += (Math.min(1, energy) - u.uEnergy.value) * ease;
    u.uStability.value += (Math.min(1, ph.energetic.stability / 1000) - u.uStability.value) * ease;
    u.uEthereal.value += ((inst.control.phase === 'ethereal' ? 1 : 0) - u.uEthereal.value) * ease;
    u.uGrounded.value += ((inst.control.phase === 'grounded' ? 1 : 0) - u.uGrounded.value) * ease;
    const morph = inst.presentation?.morph ?? null;
    rec.morphInfo = morph?.motif ? morph : rec.childMorph;
    // Keep overlapping transparent fronts, paired shells and the caster legible.
    // At contact, retain the authored footprint but open the core over the
    // owner or receiver. Read ECS positions only, never change targeting.
    rec.clearance = 1;
    if (rec.morphInfo && (!rec.flat || rec.morphInfo.motif === 'fuse')) {
      const owner = this.positionOf(inst.control.ownerId);
      const receiver = this.positionOf(rec.morphInfo.detail?.targetId ?? ph.targeting?.targetId);
      const distance = Math.min(owner?.distanceTo(rec.pos) ?? Infinity, receiver?.distanceTo(rec.pos) ?? Infinity);
      rec.clearance = .34 + .66 * smooth((distance - .65) / (1.15 + core));
      // Contact mutations can affect an untracked projectile. Preserve
      // empty space inside it as it crosses the actor on the way out.
      if (['void/hollow-conversion', 'void/entropic-sink', 'blood/hemophage'].includes(rec.morphInfo.mutationId)) {
        rec.clearance *= rec.morphInfo.mutationId === 'blood/hemophage' ? .32 : .65;
      }
    }
    // A rewind can pass directly through its owner. Preserve the dial
    // and hand while letting the silhouette show through the centre.
    if (rec.morphInfo?.motif === 'renew' && rec.el === 'time') {
      rec.clearance *= rec.clearance;
    }
    u.uOpacity.value = rec.flat ? .76 : rec.morphInfo ? .68 * rec.clearance : .86;
    const decaying = rec.morphInfo?.motif === 'decay' ? 0.65 : 0;
    u.uGrey.value += (decaying - u.uGrey.value) * cease;
    u.uWide.value = rec.flat ? Math.min(1, Math.max(0, (rec.body - 1.2) / 2.5)) : 0;
    rec.morph = Math.max(0, rec.morph - dt * (still ? 6 : 1.25));
    u.uMorph.value = still ? 0 : rec.morph;
    u.uStill.value = still;
    u.uTime.value = this.time;
    rec.colA = u.uColorA.value;
    rec.colB = u.uColorB.value;
    // the path: recorded whenever the drawn body moves, in both motion modes
    const last = rec.history[0];
    if (ph.kinetic.speed > 0.05 && (!last || last.distanceToSquared(rec.pos) > 0.04)) rec.history.unshift(rec.pos.clone());
    if (rec.history.length > 24) rec.history.length = 24;
  }

  _retire(id, rec, still) {
    const u = rec.mesh.material.uniforms;
    const t = (this.time - rec.retiring.start) / (still ? 0.18 : 0.55);
    if (rec.retiring.into?.pos) rec.mesh.position.lerp(rec.retiring.into.pos, Math.min(1, t * 0.6));
    if (rec.retiring.reason === 'fused') rec.mesh.scale.multiplyScalar(0.92);
    u.uDissolve.value = Math.min(1, t);
    if (!rec.residueLeft && !['fused', 'split', 'consumed'].includes(rec.retiring.reason)) {
      rec.residueLeft = true;
      this.residues.push({ at: rec.mesh.position.clone().setY(0.03), color: u.uColorA.value.clone(), core: u.uColorB.value.clone(), size: Math.max(0.7, rec.r * 1.6), start: this.time });
      if (this.residues.length > 24) this.residues.shift();
    }
    if (t >= 1) {
      this.root.remove(rec.mesh);
      rec.mesh.material.dispose();
      this.records.delete(id);
      this._parentOf.delete(id);
    }
  }

  /* ------------------------------------------------------------ painting */

  _paint(still) {
    const P = this.paint;
    P.time.uTime.value = this.time;
    P.time.uStill.value = still;
    P.begin();
    const anim = still ? 0 : this.time;
    for (const rec of this.records.values()) {
      if (rec.hidden || !rec.pos) continue;
      const fade = rec.retiring ? Math.max(0, 1 - (this.time - rec.retiring.start) / (still ? 0.18 : 0.55)) : 1;
      if (fade <= 0) continue;
      const ctx = { rec, inst: rec.inst, fade, anim, still, P, self: this };
      this._ground(ctx);
      this._trail(ctx);
      DRESS[rec.el]?.(rec.clearance < 1 ? { ...ctx, fade: fade * rec.clearance } : ctx);
      const m = rec.morphInfo;
      if (m?.motif && PAYOFF[m.motif] && !rec.retiring) PAYOFF[m.motif](ctx, m, Math.max(0, this.clock - m.tick));
      this._links(ctx);
    }
    this.stagings = this.stagings.filter(s => this.clock - s.start <= s.dur + 1);
    for (const s of this.stagings) {
      const p = clamp01((this.clock - s.start) / s.dur);
      STAGE[s.kind]?.(this, s, p, still);
    }
    for (const r of this.residues) {
      const life = clamp01(1 - (this.time - r.start) / 2.6);
      P.ring(r.at, UP, r.size, 1, r.color, 0.4 * life);
      P.ring(r.at, UP, r.size * 0.8, 0.12, r.core, 0.5 * life);
    }
    this.residues = this.residues.filter(r => this.time - r.start < 2.6);
    P.flush();
  }

  /** Ground contact: a lit footprint under every body so height and position read at arena scale. */
  _ground({ rec, fade, P }) {
    const at = this._tmp[0].set(rec.pos.x, 0.025, rec.pos.z);
    if (rec.topo === 'front') {
      // an ember bed along the front line, not a disc
      const side = across(rec.dir), n = Math.max(3, Math.round(rec.len / 0.9));
      for (let i = 0; i < n; i++) P.ring(this._tmp[1].copy(at).addScaledVector(side, (i / (n - 1) - 0.5) * rec.len * 0.92), UP, 0.75, 1, rec.colA, 0.3 * fade);
    } else if (rec.flat) {
      const R = rec.body;
      P.ring(at, UP, R * 1.05, 0.06, rec.colA, 0.68 * fade);
      P.ring(at, UP, R, rec.topo === 'ring' ? .35 : 1, rec.colA, 0.32 * fade);
    } else {
      P.ring(at, UP, rec.body * 1.7, 1, rec.colA, 0.28 * fade);
      P.glow(rec.pos, rec.body * 2.6, rec.colA, 0.38 * fade * rec.clearance);
      P.glow(rec.pos, rec.body * 1.3, rec.colB, 0.4 * fade * rec.clearance);
    }
  }

  _trail({ rec, fade, P }) {
    const h = rec.history;
    if (h.length < 2) return;
    const w = Math.max(0.06, rec.body * 0.55);
    for (let i = 0; i < h.length - 1; i++) {
      const s = 1 - i / (h.length - 1);
      P.seg(h[i], h[i + 1], rec.colA, 0.5 * s * s * fade, w * s, w * Math.max(0, s - 1 / h.length));
    }
  }

  /** Parent → child lineage filaments while both are drawn: light runs toward the child. */
  _links({ rec, fade, P, still }) {
    for (const pid of rec.parents) {
      const parent = this.records.get(pid);
      if (!parent?.pos || parent.retiring) continue;
      const age = this.clock - (rec.childMorph?.tick ?? 0);
      const a = parent.pos, b = rec.pos;
      const pts = [];
      for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push(new Vector3().lerpVectors(a, b, s).setY(a.y + (b.y - a.y) * s + Math.sin(s * Math.PI) * 0.45)); }
      const strong = Math.max(0.28, 1 - age / 40);
      P.line(pts, rec.colB, 0.55 * strong * fade, 0.035);
      if (!still) { const k = (this.time * 1.4 + rec.seed) % 1; P.glow(pts[Math.round(k * 10)], 0.32, rec.colB, 0.9 * fade); }
      else P.glow(pts[5], 0.28, rec.colB, 0.7 * fade);
    }
  }

  _light(live) {
    const ranked = live.slice().sort((a, b) => b.phenotype.energetic.energy - a.phenotype.energetic.energy || (a.id < b.id ? -1 : 1));
    this.lights.forEach((light, i) => {
      const inst = ranked[i];
      const rec = inst && this.records.get(inst.id);
      if (!rec) { light.intensity *= 0.8; return; }
      light.position.copy(rec.mesh.position).setY(rec.mesh.position.y + 0.5);
      light.color.copy(rec.colB);
      light.intensity += (Math.min(1.4, inst.phenotype.energetic.energy / MICRO) * (rec.flat ? .68 : 1.45) - light.intensity) * 0.2;
    });
  }

  /** Bounding region of what is drawn (bodies, live stagings) for camera framing. */
  focus() {
    const pts = [];
    for (const rec of this.records.values()) {
      if (!rec.pos || rec.hidden) continue;
      const m = rec.morphInfo;
      // Long beams need endpoint bounds. Treating length as a circular
      // radius loses the aperture and over-zooms the view on narrow screens.
      if (rec.len && !rec.flat) {
        for (const end of [0, rec.len]) {
          pts.push([rec.inst.origin[0] + rec.dir.x * end, rec.inst.origin[2] + rec.dir.z * end, 1]);
        }
        continue;
      }
      const radius = Math.max(1, rec.r * 1.14, rec.len / 2, m?.motif === 'fuse' ? 2.1 : 0);
      pts.push([rec.pos.x, rec.pos.z, radius]);
      if (m?.detail?.curve === 'orbit') {
        const anchor = this.positionOf(rec.inst.control.ownerId);
        if (anchor) pts.push([anchor.x, anchor.z, 3]);
      }
      if (m?.motif === 'lock') {
        const target = this.positionOf(m.detail?.targetId ?? rec.inst?.phenotype?.targeting?.targetId);
        if (target) pts.push([target.x, target.z, 1.5]);
      }
    }
    for (const s of this.stagings) if (s.at) pts.push([s.at.x, s.at.z, 1]);
    return pts;
  }

  info() {
    return { bodies: this.records.size, stagings: this.stagings.length, residues: this.residues.length, ...this.paint.counts() };
  }

  reset() {
    this._snap?.clear();
    for (const rec of this.records.values()) { this.root.remove(rec.mesh); rec.mesh.material.dispose(); }
    this.records.clear(); this.stagings = []; this.residues = []; this._parentOf.clear(); this._childMorph.clear();
    this.lastTick = -1;
    this.paint.begin(); this.paint.flush();
    for (const l of this.lights) l.intensity = 0;
  }

  dispose() {
    this.reset();
    this.geometry.dispose();
    this.paint.dispose();
    this.scene.remove(this.root);
  }

  /** Position of a UCSM entity, if the engine's combat port can tell (read only). */
  positionOf(id) {
    const p = id && this.engine?.ports?.combat?.positionOf?.(id);
    return p ? new Vector3(p[0], 0.9, p[2]) : null;
  }
}

/* --------------------------------------------------------------- dress */

const V = () => new Vector3();
const across = dir => new Vector3(dir.z, 0, -dir.x);

/** Per-element silhouette riding on every body: identity before colour. */
const DRESS = {
  fire({ rec, P, fade }) {
    const n = rec.flat ? 14 : 7;
    for (let i = 0; i < n; i++) {
      const a = rec.seed * 6.28 + i * Math.PI * 2 / n;
      const spread = rec.body * (rec.flat ? .78 : .4);
      const base = V().copy(rec.pos).add(V().set(Math.cos(a)*spread, rec.flat ? 0 : -rec.body*.2, Math.sin(a)*spread));
      const height = rec.flat ? Math.min(.78, rec.body*.27) : rec.body;
      const dir = V().set(-rec.dir.x * 0.6, 1, -rec.dir.z * 0.6).normalize().multiplyScalar(height * (1.6 + 0.7 * hash(i + rec.seed)));
      P.blade(base, dir, across(rec.dir).multiplyScalar(height * .51), rec.colA, rec.colB, .67 * fade, hash(i * 3 + rec.seed));
    }
  },
  frost({ rec, P, fade }) {
    const n = rec.flat ? 12 : 8;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rec.seed;
      const out = V().set(Math.cos(a), rec.flat ? 0.05 : (i % 2 ? 0.45 : -0.2), Math.sin(a)).normalize();
      const base = V().copy(rec.pos).addScaledVector(out, rec.body * (rec.flat ? 0.9 : 0.5));
      const size = Math.min(1,rec.body) * fade;
      if (i%2===0) P.shard(base,.18*size,.66*size,.19*size,a,.38,.2,rec.colA,.47);
      P.blade(base, out.clone().multiplyScalar(size * (rec.flat ? .53 : 1.1)), V().crossVectors(out, UP).normalize().multiplyScalar(size * .19), rec.colA, rec.colB, .82 * fade, hash(i), true);
    }
  },
  storm({ rec, P, fade, anim, still }) {
    const seed = still ? 1 : Math.floor(anim * 16);
    for (let i = 0; i < 3; i++) {
      const a = hash(seed * 1.3 + i * 4.1 + rec.seed) * 6.28;
      const from = V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 0.5, 0, Math.sin(a) * rec.body * 0.5));
      const to = V().copy(rec.pos).add(V().set(Math.cos(a + 1.2) * rec.body * 1.9, (hash(seed + i) - 0.5) * rec.body * 2, Math.sin(a + 1.2) * rec.body * 1.9));
      if (rec.flat) to.y = 0.05;
      P.bolt(from, to, rec.colB, 0.8 * fade, 0.022, seed + i * 7 + rec.seed, { steps: 5, amp: 0.25 });
    }
  },
  water({ rec, P, fade, anim }) {
    const at = V().set(rec.pos.x, 0.04, rec.pos.z);
    for (let k = 0; k < 2; k++) { const f = (anim * 0.7 + k * 0.5 + rec.seed) % 1; P.ring(at, UP, rec.body * (1.2 + f * 1.6), 0.08, rec.colB, 0.5 * (1 - f) * fade); }
    for (let i = 1; i < 4; i++) { const h = rec.history[i * 2]; if (h) P.glow(V().copy(h).setY(h.y - 0.1 * i), rec.body * 0.5, rec.colB, 0.5 * fade); }
  },
  earth({ rec, P, fade, anim }) {
    for (let i = 0; i < 3; i++) {
      const a = anim * 1.6 + i * 2.09 + rec.seed * 6;
      const p = V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 1.25, Math.sin(a * 0.7) * rec.body * 0.3, Math.sin(a) * rec.body * 1.25));
      if (rec.flat) p.y = 0.12;
      P.shard(p, rec.body * 0.32, rec.body * 0.26, rec.body * 0.3, a, a * 1.3, i, rec.colA, 0.15);
    }
  },
  crystal({ rec, P, fade, anim }) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = anim * 0.6 + i / n * 6.283 + rec.seed;
      const p = V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 1.15, (i % 2 ? 0.2 : -0.15) * rec.body, Math.sin(a) * rec.body * 1.15));
      if (rec.flat) p.y = 0.25;
      const size = Math.min(1.6,rec.body)*fade;
      P.shard(p, size*.23, size*.79, size*.23, a, .3, .4, rec.colA, .45);
    }
  },
  wind({ rec, P, fade, anim }) {
    for (let s = 0; s < 2; s++) {
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const k = i / 28;
        const a = k * 9 + s * Math.PI - anim * 9;
        const c = V().copy(rec.pos).addScaledVector(rec.dir, -k * Math.min(1, rec.body) * 4);
        pts.push(c.addScaledVector(across(rec.dir), Math.cos(a) * Math.min(1, rec.body) * (0.9 + k * 0.4)).add(V().set(0, Math.sin(a) * Math.min(.86, rec.body) * (0.9 + k * 0.4), 0)));
      }
      const taper = rec.morphInfo?.mutationId === 'wind/carrier-current' ? .46 : 1;
      P.line(pts, rec.colB, .87 * taper * fade, .086 * taper, .028, .34 * taper * fade);
    }
  },
  sound({ rec, P, fade, anim }) {
    for (let k = 0; k < 3; k++) {
      const f = (anim * 0.9 + k / 3) % 1;
      const at = V().copy(rec.pos).addScaledVector(rec.dir, rec.body * (0.3 + f * 2.2));
      if (rec.flat) { at.copy(rec.pos).setY(0.06); P.ring(at, UP, rec.body * (1 + f * 1.3), 0.06, rec.colB, 0.6 * (1 - f) * fade); }
      else P.ring(at, rec.dir, rec.body * (0.8 + f * 0.9), 0.1, rec.colB, 0.75 * (1 - f) * fade);
    }
  },
  nature({ rec, P, fade }) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + rec.seed * 3;
      const base = V().copy(rec.pos).setY(rec.flat ? 0.05 : rec.pos.y - rec.body * 0.3);
      const dir = V().set(Math.cos(a) * 0.7, 0.8, Math.sin(a) * 0.7).normalize().multiplyScalar(rec.body * (rec.flat ? 1.2 : 1.3));
      P.blade(base, dir, V().set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(rec.body * 0.32), rec.colA, rec.colB, 0.85 * fade, hash(i + rec.seed), true);
    }
  },
  poison({ rec, P, fade, anim }) {
    for (let i = 0; i < 6; i++) {
      const f = (anim * 0.5 + hash(i + rec.seed)) % 1;
      const a = i * 1.05 + rec.seed * 5;
      const p = V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 0.9, f * Math.min(2, rec.body * 2.2), Math.sin(a) * rec.body * 0.9));
      P.ring(p, UP, Math.min(2, rec.body) * 0.16 * (1 - f * 0.5), 0.3, rec.colB, 0.8 * (1 - f) * fade);
      P.glow(p, rec.body * 0.35, rec.colA, 0.5 * (1 - f) * fade);
    }
    P.smoke(V().copy(rec.pos).setY(rec.pos.y + 0.1), Math.min(2.2, rec.body * 1.6), rec.colA, 0.14 * fade);
  },
  light({ rec, P, fade }) {
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283 + rec.seed;
      const out = V().set(Math.cos(a), rec.flat ? 0.15 : Math.sin(a * 2) * 0.4, Math.sin(a)).normalize();
      P.blade(V().copy(rec.pos).addScaledVector(out, rec.body * 0.5), out.multiplyScalar(rec.body * (i % 2 ? 1.4 : 2.1)), V().crossVectors(out, UP).normalize().multiplyScalar(rec.body * 0.07), rec.colB, WHITE, 0.7 * fade, 2.5, true);
    }
    P.glow(rec.pos, rec.body * 4, rec.colB, 0.35 * fade);
  },
  holy({ rec, P, fade, anim }) {
    const at = V().copy(rec.pos).setY(rec.flat ? 1.4 : rec.pos.y + rec.body * 1.5);
    P.ring(at, UP, rec.body * (rec.flat ? 0.9 : 0.75), 0.18, rec.colB, 0.9 * fade);
    P.glow(at, rec.body * 1.4, rec.colB, 0.4 * fade);
    if (rec.flat) P.seg(V().copy(rec.pos).setY(0.05), at, rec.colB, 0.35 * fade, rec.body * 0.5, rec.body * 0.1);
  },
  cosmic({ rec, P, fade, anim }) {
    const tilt = V().set(0.35, 1, 0.2).normalize();
    P.ring(rec.flat ? V().copy(rec.pos).setY(0.4) : rec.pos, tilt, rec.body * 1.6, 0.04, rec.colB, 0.45 * fade);
    for (let i = 0; i < 4; i++) {
      const a = anim * 2.2 + i * 1.57;
      const p = V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rec.body * 1.6);
      p.y = -p.x * 0.35 - p.z * 0.2;
      P.glow(p.add(rec.flat ? V().copy(rec.pos).setY(0.4) : rec.pos), rec.body * 0.45, rec.colB, 0.9 * fade);
    }
  },
  gravity({ rec, P, fade, anim }) {
    const at = rec.flat ? V().copy(rec.pos).setY(0.08) : rec.pos;
    P.ring(at, rec.flat ? UP : V().set(0.15, 1, 0.1), rec.body * (rec.flat ? 1.19 : 1.9), 0.16, rec.colB, 0.55 * fade, 14, -anim * 0.4, 0.7);
    for (let i = 0; i < 6; i++) {
      const f = (anim * 0.6 + i / 6) % 1;
      const a = i * 1.05 + f * 3;
      P.glow(V().copy(at).add(V().set(Math.cos(a), 0.02, Math.sin(a)).multiplyScalar(rec.body * (rec.flat ? 1.18 : 2.4) * (1 - f))), rec.body * 0.3, rec.colB, 0.8 * f * fade);
    }
    P.smoke(at, rec.body * 1.3, new Color(0.02, 0.01, 0.03), 0.6 * fade);
  },
  shadow({ rec, P, fade, anim }) {
    const dark = new Color(0.03, 0.02, 0.06);
    for (let i = 0; i < 5; i++) {
      const h = rec.history[i * 2] ?? rec.pos;
      const w = V().copy(h).add(V().set(Math.sin(anim * 2 + i) * 0.15, 0.1 * i, Math.cos(anim * 1.7 + i) * 0.15));
      P.smoke(w, rec.body * (2.2 - i * 0.3), dark, 0.45 * fade);
    }
    P.ring(rec.flat ? V().copy(rec.pos).setY(0.06) : rec.pos, rec.flat ? UP : V().set(0, 0.3, 1).normalize(), rec.body * 1.3, 0.12, rec.colB, 0.6 * fade);
  },
  void({ rec, P, fade, anim }) {
    const dark = new Color(0.01, 0.0, 0.02);
    const at = rec.flat ? V().copy(rec.pos).setY(0.1) : rec.pos;
    if (!rec.flat) P.smoke(at, rec.body * 1.5, dark, 0.75 * fade);
    P.ring(at, rec.flat ? UP : V().set(0.2, 0.5, 1).normalize(), rec.body * (rec.flat ? 0.7 : 1.25), 0.06, rec.colB, 0.8 * fade, rec.flat ? 5 : 0, anim * 0.15, 0.6);
    for (let i = 0; i < 6; i++) {
      const f = (anim * 0.8 + i / 6) % 1;
      const a = i * 1.047 + f;
      P.seg(V().copy(at).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rec.body * (2.6 - f * 1.4))), V().copy(at).add(V().set(Math.cos(a + 0.4), 0, Math.sin(a + 0.4)).multiplyScalar(rec.body * (2.1 - f * 1.4))), rec.colB, 0.6 * f * fade, 0.03);
    }
  },
  blood({ rec, P, fade, anim }) {
    for (let i = 0; i < 4; i++) {
      const a = anim * 2.6 + i * 1.57 + rec.seed;
      const p = V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 1.2, Math.sin(a * 2) * rec.body * 0.3, Math.sin(a) * rec.body * 1.2));
      if (rec.flat) p.y = 0.15;
      P.shard(p, rec.body * 0.13, rec.body * 0.22, rec.body * 0.13, 0, 0, 0, rec.colA, 0.5);
    }
  },
  arcane({ rec, P, fade, anim }) {
    const at = V().copy(rec.pos).setY(rec.flat ? 0.08 : rec.pos.y - rec.body * 0.9);
    P.ring(at, UP, rec.body * 1.5, 0.16, rec.colB, 0.85 * fade, 8, anim * 0.25, 0.6);
    P.ring(at, UP, rec.body * 1.15, 0.05, rec.colB, 0.6 * fade, 3, -anim * 0.4, 0.8);
  },
  illusion({ rec, P, fade, anim, still }) {
    const side = across(rec.dir);
    for (const s of [-1, 1]) {
      const flick = still ? 0.5 : 0.35 + 0.35 * Math.abs(Math.sin(anim * 5 + s));
      const p = V().copy(rec.pos).addScaledVector(side, s * rec.body * 1.5).addScaledVector(rec.dir, -rec.body * 0.5);
      P.glow(p, rec.body * 1.6, rec.colB, flick * fade);
      P.ring(p, rec.flat ? UP : rec.dir, rec.body * 0.8, 0.12, rec.colA, flick * fade);
    }
  },
  time({ rec, P, fade, anim }) {
    const at = rec.flat ? V().copy(rec.pos).setY(0.08) : V().copy(rec.pos).setY(rec.pos.y - rec.body * 0.8);
    P.ring(at, UP, rec.body * 1.6, 0.12, rec.colB, 0.85 * fade, 12, 0, 0.18);
    P.ring(at, UP, rec.body * 1.35, 0.04, rec.colB, 0.6 * fade);
    const a = anim * 1.2;
    P.seg(at, V().copy(at).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rec.body * 1.2)), rec.colB, 0.9 * fade, 0.04, 0.02);
  },
  motion({ rec, P, fade }) {
    const side = across(rec.dir);
    for (let i = 0; i < 5; i++) {
      const o = (i - 2) * rec.body * 0.45;
      const a = V().copy(rec.pos).addScaledVector(side, o).add(V().set(0, (hash(i) - 0.5) * rec.body, 0)).addScaledVector(rec.dir, -rec.body * 0.8);
      P.seg(a, V().copy(a).addScaledVector(rec.dir, -rec.body * (2 + hash(i + 3) * 2)), rec.colB, 0.7 * fade, 0.03, 0.005);
    }
  },
  tech({ rec, P, fade, anim }) {
    const s = rec.body * (rec.childMorph?.motif === 'echo' ? .76 : 1.1);
    const c = rec.flat ? V().copy(rec.pos).setY(s) : rec.pos;
    const a = anim * 0.8;
    const corners = [];
    for (let i = 0; i < 8; i++) {
      const x = (i & 1 ? 1 : -1) * s, y = (i & 2 ? 1 : -1) * s, z = (i & 4 ? 1 : -1) * s;
      corners.push(V().set(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)).add(c));
    }
    // Armoured corners make the rotating cage readable edge-on.
    for (const corner of corners) P.shard(corner, s * .13 * fade, s * .2 * fade, s * .13 * fade, a, .5, 0, rec.colA, .21);
    for (const [i, j] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) P.seg(corners[i], corners[j], rec.colB, .94 * fade, .058);
  },
  force({ rec, P, fade, anim }) {
    for (let k = 0; k < 2; k++) {
      const f = (anim * 1.2 + k * 0.5) % 1;
      const at = V().copy(rec.pos).addScaledVector(rec.dir, rec.body * (0.6 + f * 1.4));
      if (rec.flat) P.ring(V().copy(rec.pos).setY(0.06), UP, rec.body * (1 + f), 0.12, rec.colB, 0.7 * (1 - f) * fade);
      else P.ring(at, rec.dir, rec.body * (0.9 + f * 0.6), 0.2, rec.colB, 0.8 * (1 - f) * fade);
    }
  }
};

/* -------------------------------------------------------------- payoff */

/** Persistent form of each motif while the mutated phenotype holds. `age` in ticks since the mutation. */
const PAYOFF = {
  front({ rec, P, fade }, m, age) {
    // a walking wall of flame tongues; it spreads from the bolt's core outward over 8 ticks
    const L = rec.len, grow = smooth(age / 8), side = across(rec.dir);
    const n = Math.max(7, Math.round(L * 3.2));
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1) - 0.5;
      if (Math.abs(s) * 2 > grow + 0.05) continue;
      const base = V().copy(rec.pos).setY(0.03).addScaledVector(side, s * L).addScaledVector(rec.dir, (hash(i * 1.7) - 0.5) * 0.35);
      const h = (0.9 + 0.8 * hash(i * 3.3 + 1)) * (1 - 0.45 * (2 * s) ** 2) * 1.5;
      const dir = V().copy(rec.dir).multiplyScalar(-0.35).add(UP).normalize().multiplyScalar(h);
      P.blade(base, dir, V().copy(side).multiplyScalar(0.22 + 0.1 * hash(i)), rec.colA, rec.colB, 0.55 * fade, hash(i * 7.1));
      if (i % 3 === 1) P.glow(V().copy(base).setY(0.3), 0.9, rec.colA, 0.45 * fade);
    }
    // the leading edge and the heat bed behind it
    P.seg(V().copy(rec.pos).setY(0.05).addScaledVector(side, -L / 2 * grow), V().copy(rec.pos).setY(0.05).addScaledVector(side, L / 2 * grow), rec.colB, 0.9 * fade, 0.12);
  },
  absorb({ rec, P, fade, anim, self }, m) {
    const src = m.detail?.from && PALETTE[m.detail.from] ? self.pal(m.detail.from).b : (rec.el2 ? self.pal(rec.el2).b : rec.colB);
    for (let s = 0; s < 3; s++) {
      const draining = m.mutationId === 'blood/hemophage';
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const k = i / 14;
        const a = s * 2.094 + k * (draining ? 2.5 : 4.5) + anim * 2.5;
        const siphon = m.mutationId === 'shadow/umbral-siphon';
        const rad = Math.min(1, rec.body) * (0.6 + 2.4 * (1 - k)) + (siphon ? 1.08 * (1 - k) : 0);
        const y = draining ? -.86 + .34 * k : (1 - k) * Math.min(1.54, rec.body * .8);
        pts.push(V().set(Math.cos(a) * rad, y, Math.sin(a) * rad).add(rec.pos));
      }
      if (m.mutationId === 'shadow/umbral-siphon') {
        // Three luminous packets feeding a dark centre, distinct from slip's wake.
        const tip = pts[Math.floor((anim * 22 + 3 * s) % 13)];
        P.line(pts, src, .54 * fade, .034, .089, .83 * fade);
        P.ring(tip, UP, .19, .42, WHITE, fade);
      } else if (draining) {
        const drop = pts[Math.floor((anim * 12 + s * 4) % 14)];
        P.shard(drop, .086 * fade, .145 * fade, .086 * fade, rec.yaw, .52, s, rec.colA, .27);
        P.line(pts, rec.colB, .36 * fade, .024, .059, .72 * fade);
      } else P.line(pts, src, .24 * fade, .02, .07, .85 * fade);
    }
    P.glow(rec.pos, rec.body * 2.6, src, .35 * rec.clearance * fade);
  },
  'crystal-growth'({ rec, P, fade, self }, m, age) {
    // six dendrite branches extrude from the impact point over 12 ticks, with side branches
    const grow = smooth(age / 12);
    const L = Math.max(1.7, rec.r * 1.35) * grow;
    const c = V().copy(rec.pos).setY(0.22);
    const white = self.pal('frost').b;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + rec.seed;
      const out = V().set(Math.cos(a), 0, Math.sin(a));
      const nrm = V().crossVectors(out, UP).normalize();
      P.blade(c, V().copy(out).multiplyScalar(L), V().copy(nrm).multiplyScalar(0.16), rec.colA, white, 0.95 * fade, i, true);
      P.blade(c, V().copy(out).multiplyScalar(L * 0.9), V().set(0, 0.12, 0), rec.colA, white, 0.6 * fade, i + 0.5, true);
      for (const f of [0.35, 0.6, 0.82]) {
        if (grow < f) continue;
        const at = V().copy(c).addScaledVector(out, L * f);
        const sub = L * 0.42 * (1 - f * 0.7);
        for (const sgn of [-1, 1]) {
          const d = V().copy(out).applyAxisAngle(UP, sgn * 1.0).multiplyScalar(sub);
          P.blade(at, d, V().crossVectors(d, UP).normalize().multiplyScalar(0.07), rec.colA, white, 0.85 * fade, f + sgn, true);
        }
      }
      P.shard(V().copy(c).addScaledVector(out, L * 1.02), 0.1, 0.22, 0.1, a, 0, 1.2, white, 0.6);
    }
    P.ring(V().copy(rec.pos).setY(0.03), UP, L * 1.08, 1, white, 0.22 * fade);
    P.ring(V().copy(rec.pos).setY(0.03), UP, L * 1.08, 0.05, white, 0.6 * fade, 30, 0, 0.5);
    for (let i = 0; i < 4; i++) P.shard(V().copy(c).add(V().set(Math.cos(i * 1.6) * 0.18, 0.15, Math.sin(i * 1.6) * 0.18)), 0.11, 0.28, 0.12, i * 1.6, 0.35, 0.2, white, 0.5);
  },
  bloom({ rec, P, fade, anim, self }, m, age) {
    const def = MUTATION_GRAPH.lookup(m.mutationId);
    const R = rec.body;
    const at = V().copy(rec.pos).setY(0.04);
    if (def?.element === 'nature') {
      // roots thread into the cell, then the canopy fills
      const grow = .42 + .58 * smooth(age / 10);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.283 + rec.seed;
        const to = V().copy(at).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R * (1.3 + hash(i) * 0.9) * grow));
        P.bolt(at, to, self.pal('earth').b, .94 * fade, .118, i + 11, { steps: 6, amp: 0.12, branches: 1, core: false });
      }
      const canopy = .23 + .77 * smooth((age - 1) / 8);
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * 6.283 + rec.seed * 2;
        const d = V().set(Math.cos(a), .54, Math.sin(a)).normalize().multiplyScalar(R * 1.35 * canopy);
        P.blade(V().copy(at).addScaledVector(d, .36), d, V().set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(R * .29 * canopy), rec.colA, rec.colB, 0.9 * fade, i, true);
      }
      return;
    }
    // rime fronds creeping outward from the rim, a dashed frost front ahead of them
    // An inner growth front remains visible even when the field exceeds the viewport.
    const reach = Math.min(R * .85, 2.9) * (.22 + .78 * smooth(age / 10));
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * 6.283 + rec.seed;
      const out = V().set(Math.cos(a), 0.03, Math.sin(a));
      const base = V().copy(at).addScaledVector(out, reach * .67);
      P.blade(base, V().copy(out).multiplyScalar(reach * (.28 + .18 * hash(i))), V().crossVectors(out, UP).normalize().multiplyScalar(0.09), rec.colA, rec.colB, 0.85 * fade, i, true);
    }
    P.ring(at, UP, reach * 1.12, 0.05, rec.colB, 0.6 * fade, 36, 0, 0.45);
  },
  echo({ rec, P, fade, anim, still, self }, m, age) {
    if (!rec.childMorph) return;
    const def = m.def ?? MUTATION_GRAPH.lookup(m.mutationId);
    const el = def?.element;
    const at = V().copy(rec.pos);
    if (el === 'storm') {
      const seed = still ? 3 : Math.floor(anim * 12);
      for (let i = 0; i < 3; i++) {
        const a = hash(seed + i * 2.3) * 6.283;
        P.bolt(at, V().copy(at).add(V().set(Math.cos(a) * 0.9, -at.y + 0.03, Math.sin(a) * 0.9)), rec.colB, 0.8 * fade, 0.025, seed * 3 + i, { steps: 5, amp: 0.25 });
      }
      P.ring(V().copy(at).setY(0.04), UP, rec.r, 0.08, rec.colB, 0.6 * fade, 10, anim * 0.5, 0.4);
    } else if (el === 'tech') {
      // a wireframe turret assembles edge by edge
      const s = 0.45, c = V().copy(at).setY(0.5);
      const corners = [];
      for (let i = 0; i < 8; i++) corners.push(V().set((i & 1 ? 1 : -1) * s, (i & 2 ? 1 : -1) * s * 0.8, (i & 4 ? 1 : -1) * s).add(c));
      const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      const built = Math.floor(clamp01(age / 12) * edges.length);
      edges.slice(0, Math.max(1, built)).forEach(([i, j]) => P.seg(corners[i], corners[j], rec.colB, .96 * fade, .068));
      if (built >= edges.length) P.seg(V().copy(c).setY(c.y + s * 0.8), V().copy(c).setY(c.y + s * 0.8).addScaledVector(rec.dir, 0.9), rec.colB, fade, 0.06, 0.04);
    } else {
      // rings peel off and re-emit after a beat
      for (let k = 0; k < 3; k++) {
        const f = still ? k / 3 + 0.2 : (self.clock / 14 + k / 3) % 1;
        P.ring(V().copy(at).setY(0.06 + k * 0.02), UP, rec.r * (0.6 + f * 1.6), 0.08, rec.colB, 0.8 * (1 - f) * fade);
      }
      P.ring(at, V().set(0, 0.2, 1).normalize(), rec.r * 0.7, 0.1, rec.colB, 0.7 * fade);
    }
  },
  split({ rec, P, fade, anim, still, self }, m, age) {
    if (!rec.childMorph || !rec.birthAt) return;
    const def = m.def ?? MUTATION_GRAPH.lookup(m.mutationId);
    const el = def?.element;
    const life = Math.max(0.25, 1 - age / 45);
    if (el === 'crystal') {
      // shards: long faceted crystals along their flight line
      const yaw = Math.atan2(rec.dir.x, rec.dir.z);
      P.shard(rec.pos, Math.max(0.2, rec.body * 0.6), Math.max(0.2, rec.body * 0.6), Math.max(0.7, rec.body * 2), yaw, 0, 0.785, rec.colB, 0.35);
      P.seg(rec.birthAt, rec.pos, rec.colB, 0.4 * life * fade, 0.02);
    } else if (el === 'illusion') {
      // mirrored copies: a mirror line back to the original and a dashed outline
      P.seg(rec.birthAt, rec.pos, rec.colB, .54 * life * fade, .043, .012);
      // Keep a crisp mirrored edge around each soft decoy even edge-on.
      const right = across(rec.dir);
      for (const sign of [-1, 1]) {
        const hip = V().copy(rec.pos).addScaledVector(right, sign * rec.body * 1.42);
        const ridge = V().copy(rec.pos).addScaledVector(UP, rec.body * 1.53);
        const toe = V().copy(rec.pos).addScaledVector(UP, -rec.body * 1.53);
        P.line([ridge, hip, toe], self.pal('illusion').b, .96 * fade, .091, .042, .72 * fade);
      }
      P.ring(rec.pos, rec.dir, rec.body * 1.48, 0.17, rec.colB, 0.9 * fade, 10, anim * 0.3, 0.55);
    } else {
      // lightning leaders: the parent's tip to each child, crackling
      const seed = still ? 5 : Math.floor(anim * 14);
      // A cool shadow behind the fork separates it from wet highlights.
      const bed = V().lerpVectors(rec.birthAt, rec.pos, .64).setY(.08);
      P.smoke(bed, Math.min(1.45, .68 + rec.pos.distanceTo(rec.birthAt) * .34), new Color(.005, .009, .042), .73 * fade);
      P.ring(V().copy(rec.pos).setY(.07), UP, .47, .18, rec.colB, .88 * fade, 3, rec.seed, .62);
      // Separate three leaders at their shared root. A broad halo on each
      // branch collapses the fork into one overexposed stroke.
      P.bolt(rec.birthAt, rec.pos, rec.colB, (.37 + .4 * life) * fade, .044 * life + .022, seed + rec.seed * 50, { steps: 9, amp: .086, branches: 1 });
      P.glow(rec.birthAt, .55 * life, rec.colB, .27 * life * fade);
    }
  },
  reverse({ rec, P, fade, anim, self }, m) {
    const mode = m.detail?.mode;
    if (m.mutationId === 'water/undertow-recall' && rec.mutateAt) {
      // The crest and its counter-current join the return to the turn.
      const side = across(rec.dir);
      const length = rec.pos.distanceTo(rec.mutateAt);
      const span = Math.min(1, length * .6);
      for (const sign of [-1, 1]) {
        const stream = [];
        for (let j = 0; j <= 12; j++) {
          const t = j / 12;
          stream.push(V().lerpVectors(rec.mutateAt, rec.pos, t)
            .addScaledVector(side, sign * Math.sin(t * Math.PI) * .45 * span)
            .addScaledVector(UP, span * Math.sin(t * Math.PI * 2 + sign) * .15));
        }
        P.line(stream, rec.colB, .25 * fade, .023, .076, .87 * fade);
      }
    }
    if (mode === 'ownership') {
      // allegiance turned: the new team's colour rings the cast
      const team = new Color(TEAM[rec.team] ?? 0xffffff);
      const owner = self.positionOf(rec.inst.control.ownerId);
      if (owner) {
        P.seg(owner, rec.pos, team, .9 * fade, .08, .035);
        const phase = (anim * 1.7) % 1;
        const handoff = V().lerpVectors(rec.pos, owner, phase);
        P.ring(handoff, UP, .24, .34, team, .95 * fade);
        P.glow(handoff, .56, team, .8 * fade);
        P.ring(owner.setY(.06), UP, .83, .18, team, .96 * fade);
      }
      P.ring(V().copy(rec.pos).setY(0.04), UP, rec.body * 2.2, 0.15, team, 0.9 * fade, 6, anim * 0.2, 0.7);
      P.ring(rec.pos, UP, rec.body * 1.4, 0.2, self.pal('holy').b, 0.8 * fade);
    }
    // chevrons pointing along the new heading
    const side = across(rec.dir);
    for (let k = 0; k < 3; k++) {
      const f = (anim * 1.5 + k / 3) % 1;
      const tip = V().copy(rec.pos).addScaledVector(rec.dir, rec.body * (1.2 + f * 1.8));
      const back = V().copy(tip).addScaledVector(rec.dir, -rec.body * 0.6);
      P.seg(V().copy(back).addScaledVector(side, rec.body * 0.6), tip, rec.colB, 0.9 * (1 - f) * fade, 0.05);
      P.seg(V().copy(back).addScaledVector(side, -rec.body * 0.6), tip, rec.colB, 0.9 * (1 - f) * fade, 0.05);
    }
    if (rec.mutateAt) P.ring(V().copy(rec.mutateAt).setY(0.04), UP, 0.6, 0.15, rec.colB, 0.5 * fade, 8, 0, 0.5);
  },
  fuse({ rec, P, fade, anim, self }, m) {
    // two parent colours braided through one body
    const cols = ensureBraidContrast(m.parentColors?.length > 1 ? m.parentColors : (rec.el2 ? [rec.colB, self.pal(rec.el2).b] : [rec.colB, rec.colA]));
    const at = V().copy(rec.pos).setY(rec.flat ? 0.08 : rec.pos.y);
    const R = Math.min(1.75, Math.max(1.05, rec.body));
    const gravity = rec.el === 'gravity' || rec.el2 === 'gravity';
    for (let s = 0; s < cols.length; s++) {
      if (gravity) {
        const orbit = V().copy(rec.pos).setY(.12 + .23 * s);
        P.ring(orbit, UP, R * (1.16 + s * .42), .16, cols[s], .86 * fade, 2, anim * .63 + s / 2, .79);
        const angle = anim * 1.87 + s * Math.PI;
        const fragment = V().copy(orbit).addScaledVector(V().set(Math.cos(angle), 0, Math.sin(angle)), R * (1.16 + s * .42));
        P.shard(fragment, .19 * fade, .135 * fade, .22 * fade, angle, .47, s * .8, cols[s], .26);
        continue;
      }
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const k = i / 18;
        const a = s * Math.PI + k * 5 + anim * 1.4;
        pts.push(rec.flat ? V().set(Math.cos(a) * R * k * 1.05, 0.05, Math.sin(a) * R * k * 1.05).add(at)
          : V().set(Math.cos(a) * R * 1.1, (k - 0.5) * R * 2.2, Math.sin(a) * R * 1.1).add(at));
      }
      P.line(pts, cols[s], .95 * fade, rec.flat ? .14 : .11, rec.flat ? .08 : .11);
    }
    P.ring(at, UP, R * 0.35, 1, cols[0], 0.4 * fade);
  },
  phase({ rec, P, fade, anim, self }, m) {
    if (m.detail?.to === 'ethereal') {
      const slip = 1 + .8 * smooth((self.clock - m.tick) / 8);
      for (const sign of [-1, 1]) {
        const ghost = V().copy(rec.pos).addScaledVector(across(rec.dir), sign * slip * .86);
        const crest = V().copy(ghost).addScaledVector(UP, .53);
        const base = V().copy(ghost).addScaledVector(UP, -.53);
        P.line([crest, V().copy(ghost).addScaledVector(across(rec.dir), sign * .32), base],
          self.pal('shadow').b, .87 * fade, .065, .028, .45 * fade);
        P.ring(ghost, rec.dir, .43, .17, rec.colB, .72 * fade);
      }
      // Offset crescent lips define the otherwise nearly invisible phase core.
      P.ring(rec.pos, V().set(.24, .58, .82).normalize(), rec.body * .91, .22, self.pal('shadow').b, .88 * fade, 2, anim * .18, .72);
      // afterimages along the path; the body is only a rim
      for (let i = 1; i < 6; i++) {
        const h = rec.history[i * 2];
        if (!h) break;
        P.glow(h, rec.body * 1.8, rec.colB, 0.4 * (1 - i / 6) * fade);
        P.ring(h, rec.dir, rec.body * 0.9, 0.12, rec.colB, 0.5 * (1 - i / 6) * fade);
      }
      P.ring(rec.pos, rec.dir, rec.body * 1.3, 0.08, rec.colB, 0.9 * fade, 12, anim * 0.4, 0.5);
      return;
    }
    // grounded: rolls along the floor, ploughing dust
    const dust = self.pal('earth').a;
    for (let i = 0; i < 6; i++) {
      const h = rec.history[i * 2 + 1];
      if (!h) break;
      P.smoke(V().copy(h).setY(0.2 + i * 0.08), rec.body * (1 + i * 0.35), dust, 0.38 * (1 - i / 6) * fade);
    }
    // Two ruts and clods follow the travelled curve, even after a turn.
    const side = across(rec.dir);
    for (let i = 1; i < rec.history.length; i += 2) {
      const life = fade * (1 - i / rec.history.length);
      for (const sign of [-1, 1]) {
        const at = V().copy(rec.history[i]).setY(.07).addScaledVector(side, sign * rec.body * .63);
        P.shard(at, .18 * life, .19 * life, .24 * life, rec.yaw, i, sign, dust, .05);
        P.seg(at, V().copy(rec.history[i - 1]).setY(.04).addScaledVector(side, sign * rec.body * .52), dust, .65 * life, .09, .025);
      }
    }
  },
  retime({ rec, P, fade, anim, self, inst }, m) {
    const def = MUTATION_GRAPH.lookup(m.mutationId);
    if (m.detail?.curve === 'orbit' || def?.element === 'cosmic') {
      // the trail bends into an orbit around its anchor
      const anchor = self.positionOf(inst?.control?.ownerId) ?? V().set(inst?.origin?.[0] ?? 0, 0.9, inst?.origin?.[2] ?? 0);
      // The drawn core eases back from maximum range. Its temporary
      // distance from the owner cannot define the gameplay orbit.
      const R = Math.min(2.6, Math.hypot(inst.position[0] - anchor.x, inst.position[2] - anchor.z));
      const orbit = V().set(anchor.x, rec.pos.y, anchor.z);
      P.ring(orbit, UP, R, .045, rec.colB, .78 * fade, 32, -anim * .3, .6);
      // Mark the actual simulated bearing. The drawn body can still be
      // returning from a distant target when the orbit has already begun.
      const bearing = Math.atan2(inst.position[2] - anchor.z, inst.position[0] - anchor.x);
      const arc = [];
      for (let i = -6; i <= 6; i++) {
        const a = bearing + i * .059;
        arc.push(V().copy(orbit).addScaledVector(V().set(Math.cos(a), 0, Math.sin(a)), R));
      }
      P.line(arc, rec.colB, .28 * fade, .03, .1, .92 * fade);
      P.glow(arc[6], .52, rec.colB, .8 * fade);
      P.glow(V().set(anchor.x, rec.pos.y, anchor.z), 0.6, rec.colB, 0.5 * fade);
      return;
    }
    if (def?.element === 'earth' || def?.element === 'water') {
      // A broad, bifurcated water wake contrasts with Ballast Roll's parallel ruts.
      for (const sign of [-1, 1]) {
        const wake = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const ripple = Math.sin(11 * t + 2 * sign - 4 * anim) * Math.sin(t * Math.PI);
          const point = V().copy(rec.pos).setY(.1 + .19 * Math.sin(t * Math.PI) + .12 * ripple)
            .addScaledVector(rec.dir, .46 - t * 2.35).addScaledVector(across(rec.dir), sign * (.2 + 1.16 * Math.sqrt(t) + ripple * .23));
          wake.push(point);
          if (i === 3 || i === 7) P.shard(point, .08 * fade, (.12 + .07 * ripple) * fade, .12 * fade, rec.yaw, .58, sign * .76, self.pal('earth').a, .08);
        }
        P.line(wake, self.pal('water').b, .84 * fade, .15, .027, .28 * fade);
      }
      // slumped, leaving a mud trail
      const mud = self.pal('earth').a;
      for (let i = 0; i < rec.history.length; i += 2) {
        const r = rec.body * (1 - i / rec.history.length) * (.8 + hash(i) * .4);
        const at = V().copy(rec.history[i]).setY(.045);
        P.smoke(at, r * 1.4, mud, .8 * fade);
        P.ring(at, UP, r, .13, self.pal('water').a, .58 * fade, 3, hash(i), .39);
      }
      P.smoke(V().copy(rec.pos).setY(0.3), rec.body * 2, mud, 0.45 * fade);
      return;
    }
    // streamlines twist into a helix around the core
    for (let s = 0; s < 3; s++) {
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const k = i / 36;
        const a = k * 12 + s * 2.094 - anim * 10;
        const rad = rec.body * (0.7 + k * 0.9);
        pts.push(V().copy(rec.pos).addScaledVector(rec.dir, -k * 3).addScaledVector(across(rec.dir), Math.cos(a) * rad).add(V().set(0, Math.sin(a) * rad, 0)));
      }
      P.line(pts, rec.colB, .96 * fade, .095, .04, .4 * fade);
      P.glow(pts[5 + s * 3], .26, rec.colA, .65 * fade);
    }
  },
  resonate({ rec, P, fade, anim, self }, m) {
    const def = MUTATION_GRAPH.lookup(m.mutationId);
    const stacks = Math.max(1, Math.min(6, m.detail?.stacks ?? 1));
    if (def?.element === 'holy') {
      const at = V().copy(rec.pos).setY(rec.pos.y + rec.body * 1.6);
      P.ring(at, UP, rec.body * 1.0, 0.22, self.pal('holy').b, fade);
      P.seg(V().copy(rec.pos).setY(0.05), V().copy(rec.pos).setY(rec.pos.y + 2.2), self.pal('holy').b, 0.35 * fade, rec.body * 0.7, 0.02);
      return;
    }
    if (def?.element === 'arcane') {
      // Six forked runes around the carrier, with open space inside the glyphs.
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + anim * .4;
        const out = V().set(Math.cos(a), 0, Math.sin(a));
        const base = V().copy(rec.pos).setY(.12).addScaledVector(out, 1.18);
        const joint = V().copy(base).addScaledVector(UP, .42);
        P.seg(base, joint, self.pal('arcane').b, fade, .075);
        for (const sign of [-1, 1]) P.seg(joint, V().copy(joint).addScaledVector(UP, .3)
          .addScaledVector(across(out), sign * .24), self.pal('arcane').b, fade, .079);
      }
      P.ring(rec.pos, rec.dir, rec.body * 1.4, 0.18, self.pal('arcane').b, fade, 6, anim * 0.4, 0.6);
      P.ring(rec.pos, rec.dir, rec.body * 1.05, 0.06, self.pal('arcane').b, 0.8 * fade, 3, -anim * 0.6, 0.8);
      return;
    }
    if (def?.element === 'crystal') {
      for (const sign of [-1, 1]) {
        const edge = V().copy(rec.pos).addScaledVector(across(rec.dir), sign * 1.22);
        P.seg(edge, V().copy(rec.pos).addScaledVector(UP, .85), rec.colB, fade, .11);
        P.shard(edge, .14, .44, .14, rec.yaw, 0, .21 * sign, rec.colA, .42);
      }
    }
    // facets light in sequence with each stack
    for (let k = 0; k < stacks; k++) {
      const lit = 0.45 + 0.55 * Math.max(0, Math.sin(anim * 4 - k * 0.9));
      P.ring(V().copy(rec.pos).setY(rec.flat ? 0.06 + k * 0.12 : rec.pos.y - rec.body + k * 0.25), UP, rec.body * (1.3 + k * 0.28), 0.1, rec.colB, lit * fade, 6, k * 0.08, 0.75);
    }
  },
  transmute({ rec, P, fade, anim, self }, m, age) {
    if (m.mutationId === 'poison/miasma') {
      // A low windward crescent reveals the poison front underneath the
      // airborne Catalyst ribbons without adding a second full field.
      const radius = Math.min(2.4, .67 * rec.body);
      const edge = [];
      for (let j = 0; j <= 16; j++) {
        const a = -.95 + j * 1.9 / 16;
        edge.push(V().copy(rec.pos).setY(.11 + .04 * Math.cos(6 * a - anim))
          .addScaledVector(rec.dir, -radius * Math.cos(a)).addScaledVector(across(rec.dir), radius * Math.sin(a)));
      }
      P.line(edge, self.pal('poison').b, .26 * fade, .036, .093, .89 * fade);
      for (const j of [4, 9, 13]) P.ring(edge[j], UP, .18, .24, self.pal('poison').b, .73 * fade);
    }
    if (m.mutationId === 'wind/carrier-current') {
      for (const sign of [-1, 1]) {
        const base = V().copy(rec.pos).addScaledVector(across(rec.dir), sign * .54);
        P.blade(base, V().copy(rec.dir).multiplyScalar(-1.7), V().set(0, .32, 0),
          self.pal('fire').a, self.pal('fire').b, fade, rec.seed + sign);
      }
    }
    // the new element orbits; the old one bleeds off behind for a while
    const to = m.detail?.to && PALETTE[m.detail.to] ? self.pal(m.detail.to) : self.pal(rec.el);
    for (let i = 0; i < 5; i++) {
      const a = anim * 2 + i * 1.257;
      P.glow(V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 1.4, Math.sin(a * 1.5) * rec.body * 0.4, Math.sin(a) * rec.body * 1.4)), rec.body * 0.6, to.b, 0.9 * fade);
    }
    P.ring(rec.pos, UP, rec.body * 1.45, 0.08, to.b, 0.8 * fade, 9, anim * 0.2, 0.6);
    if (rec.oldCol && age < 36) {
      const k = 1 - age / 36;
      for (let i = 0; i < 6; i++) {
        const f = ((anim * 0.9 + i / 6) % 1);
        const p = V().copy(rec.pos).addScaledVector(rec.dir, -f * 2).add(V().set((hash(i) - 0.5) * rec.body * 2, -f * rec.pos.y * 0.8, (hash(i + 4) - 0.5) * rec.body * 2));
        P.glow(p, rec.body * 0.9 * (1 - f * 0.5), rec.oldCol, 0.85 * k * (1 - f) * fade);
      }
      P.ring(rec.pos, rec.dir, rec.body * (1.6 + (1 - k)), 0.16, rec.oldCol, 0.6 * k * fade);
    }
  },
  redeliver({ rec, P, fade, anim, self }, m) {
    const def = MUTATION_GRAPH.lookup(m.mutationId);
    if (def?.element === 'force' || rec.topo === 'front') {
      // a pressure wall: palisade of planes across the travel line
      const side = across(rec.dir), L = rec.len || 4;
      const n = Math.max(3, Math.round(L * 1.65));
      for (let i = 0; i <= n; i++) {
        const s = i / n - 0.5;
        const base = V().copy(rec.pos).setY(0.03).addScaledVector(side, s * L);
        const rise = 1.25 + .41 * Math.cos(s * Math.PI) + .14 * Math.cos(s * Math.PI * 4 - anim * 3);
        if (i % 3 === 0) P.ring(base, UP, .28, .25, rec.colB, .74 * fade, 3, 0, .63);
        P.blade(base, V().set(0, rise, 0), V().copy(side).multiplyScalar(L / n * .41), rec.colA, rec.colB, .61 * fade, i, true);
      }
      for (const sign of [-1, 1]) {
        const centre = V().copy(rec.pos).setY(.41);
        const hinge = V().copy(centre).addScaledVector(side, sign * L * .26).setY(1.27);
        const foot = V().copy(centre).addScaledVector(side, sign * L * .5).setY(.05);
        P.line([centre, hinge, foot], rec.colB, .96 * fade, .097, .06, .55 * fade);
      }
      for (const y of [0.05, 1.22]) P.seg(V().copy(rec.pos).setY(y).addScaledVector(side, -L / 2), V().copy(rec.pos).setY(y).addScaledVector(side, L / 2), rec.colB, 0.8 * fade, 0.04);
      return;
    }
    // wavefronts stop travelling and stack into a standing wave with nodes
    const dir = rec.dirAt ?? rec.dir;
    const R = rec.body;
    for (let k = -3; k <= 3; k++) {
      const env = Math.abs(Math.cos(k * 0.9 + anim * 3));
      const at = V().copy(rec.pos).setY(0.9).addScaledVector(dir, k * R * 0.45);
      P.ring(at, dir, R * (0.35 + 0.65 * env), 0.12, rec.colB, (0.45 + 0.5 * env) * fade);
      if (k % 2 === 0) P.glow(at, 0.35, rec.colB, 0.9 * fade);
    }
  },
  decay({ rec, P, fade, anim, self, inst }, m) {
    if (m.mutationId === 'time/temporal-decay') {
      // Missing teeth are elapsed lifetime, including the time lost on contact.
      const { lifeTicks, ageTicks } = inst.phenotype.temporal;
      const left = Math.ceil(24 * clamp01(1 - ageTicks / Math.max(1, lifeTicks)));
      const gold = self.pal('time').b;
      const dial = V().copy(rec.pos).setY(.09);
      P.ring(dial, UP, 1.28, .06, gold, .6 * fade);
      for (let i = 0; i < left; i++) {
        const a = Math.PI * i / 12;
        const out = V().set(Math.cos(a), 0, Math.sin(a));
        P.seg(V().copy(dial).addScaledVector(out, .96), V().copy(dial).addScaledVector(out, 1.38), gold, fade, .095);
      }
    } else if (m.mutationId === 'poison/corrosive-decay') {
      // Cavities open inside the pool so erosion reads even with the rim off screen.
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const r = Math.min(rec.body * .72, 2.65) * (.4 + .6 * hash(i));
        const pit = V().copy(rec.pos).setY(.11).add(V().set(Math.cos(a) * r, 0, Math.sin(a) * r));
        const t = (anim * 1.14 + hash(i)) % 1;
        P.smoke(pit, .84, self.pal('void').a, .8 * fade);
        P.ring(pit, UP, .12 + t * .38, .24, rec.colB, fade * (1 - t * .7), 5, a, .72);
        P.ring(pit.setY(.14 + .88 * t), rec.dir, .16 * (1 - .45 * t), .36, rec.colB, fade);
      }
    }
    // drips fall from the body and its edges fray into loose strands
    for (let i = 0; i < 6; i++) {
      const f = (anim * 0.8 + hash(i + rec.seed)) % 1;
      const a = i * 1.047 + rec.seed;
      const p = V().copy(rec.pos).add(V().set(Math.cos(a) * rec.body * 0.8, 0, Math.sin(a) * rec.body * 0.8));
      p.y = Math.max(0.04, p.y * (1 - f));
      P.glow(p, rec.body * 0.35, rec.colA, 0.8 * (1 - f * 0.6) * fade);
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + rec.seed * 4 + anim * 0.3;
      const from = V().copy(rec.pos).add(V().set(Math.cos(a), 0.2 * Math.sin(a * 3), Math.sin(a)).multiplyScalar(rec.body));
      const to = V().copy(from).add(V().set(Math.cos(a + 0.7), -0.4, Math.sin(a + 0.7)).multiplyScalar(rec.body * (0.8 + hash(i) * 0.8)));
      if (rec.flat) {
        from.y = .12;
        to.y = .06;
        to.lerp(from, .68);
        P.smoke(to, .55, rec.colA, .45 * fade);
      }
      P.seg(from, to, rec.colB, .62 * fade, .075, .005);
    }
  },
  lock({ rec, P, fade, still, self, inst }, m, age) {
    const target = self.positionOf(m.detail?.targetId ?? inst?.phenotype?.targeting?.targetId);
    if (!target) return;
    // sightline then reticle brackets closing on the target
    // Smart Seeker hands off a packet train. Sightline Lock keeps one
    // continuous optical path with two apertures framing the focal plane.
    const seeker = m.mutationId === 'tech/smart-seeker';
    const distance = rec.pos.distanceTo(target);
    if (distance > .12) {
      const bearing = V().subVectors(target, rec.pos).normalize();
      if (seeker) {
        const count = Math.min(12, Math.max(3, Math.ceil(distance / .52)));
        const phase = still ? .65 : (age / 18) % 1;
        for (let i = 0; i < count; i++) {
          const f = i / count;
          const weight = Math.max(0, 1 - Math.abs(phase - f) * 4);
          P.seg(V().lerpVectors(rec.pos, target, f), V().lerpVectors(rec.pos, target, f + .67 / count),
            rec.colB, (.58 + .42 * weight) * fade, .052 + .046 * weight, .035);
        }
      } else {
        P.seg(rec.pos, target, rec.colB, .76 * fade, .075, .024);
        for (const f of [.33, .68]) P.ring(V().lerpVectors(rec.pos, target, f), bearing, .34 * (1 - f), .25, rec.colB, .86 * fade);
      }
    }
    // Keep the target visible between the four brackets.
    P.ring(V().copy(target).setY(.06), UP, .82, .12, rec.colA, .85 * fade, 4, 0, .68);
    // Crown the actual receiver above the head as well as marking its feet.
    const crown = V().copy(target).setY(2.36);
    P.ring(crown, UP, .49, .27, rec.colB, fade, seeker ? 4 : 0, 0, .75);
    for (const sign of [-1, 1]) P.seg(V().copy(crown).addScaledVector(across(rec.dir), sign * .36),
      V().copy(crown).setY(1.94), rec.colB, fade, .12, .055);
    const acquired = still ? 1 : smooth(age / 10);
    const close = 1.62 - 0.72 * acquired;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4 + (1 - acquired) * 0.8;
      const c = V().copy(target).add(V().set(Math.cos(a) * close, 0, Math.sin(a) * close));
      const t1 = V().set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.42);
      // Fold both arms inward to make a right angle in the target plane.
      const elbow = V().copy(c).lerp(target, 0.42 / close);
      P.seg(V().copy(elbow).add(t1), c, rec.colB, fade, .14);
      P.seg(V().copy(elbow).sub(t1), c, rec.colB, fade, .14);
      if (seeker) {
        P.seg(c, V().copy(c).setY(c.y + .48), rec.colA, fade, .11, .035);
        P.glow(c, .42, rec.colA, .86 * fade);
      }
    }
  },
  reshape({ rec, P, fade, anim, self }, m) {
    const def = MUTATION_GRAPH.lookup(m.mutationId);
    if (def?.element === 'gravity' || rec.topo === 'ring') {
      // space folds inward at the centre and piles up at the rim
      const R = rec.body, at = V().copy(rec.pos).setY(0.06);
      P.ring(at, UP, R * 1.1, 0.22, rec.colB, 0.95 * fade);
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * 6.283 + anim * 0.15;
        const f = (anim * 0.5 + hash(i)) % 1;
        const from = V().copy(at).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R * (1.05 - f * 0.6)));
        const to = V().copy(at).add(V().set(Math.cos(a + 0.25), 0, Math.sin(a + 0.25)).multiplyScalar(R * (0.75 - f * 0.6)));
        const bend = V().lerpVectors(from, to, .5).addScaledVector(V().set(-Math.sin(a), 0, Math.cos(a)), R * .069);
        P.line([from, bend, to], rec.colB, .9 * fade, .087, .024, .48 * (1 - f * .5) * fade);
      }
      P.ring(at, UP, R * .26, .056, rec.colB, .58 * fade, 5, -anim * .24, .7);
      P.smoke(V().copy(at).setY(0.2), R * 0.8, new Color(0.01, 0, 0.02), 0.8 * fade);
      return;
    }
    // the beam pinches through a lens: a ring across it and a hot focused core
    const inst = rec.inst;
    const L = rec.len || 4;
    const a = V().set(inst.origin[0], rec.pos.y, inst.origin[2]);
    const b = V().copy(a).addScaledVector(rec.dir, L);
    const lens = V().lerpVectors(a, b, 0.35);
    P.ring(lens, rec.dir, .86, .22, rec.colB, .94 * fade);
    P.ring(lens, rec.dir, 1.16, .14, rec.colA, .8 * fade, 6, 0, .66);
    P.glow(lens, 1.2, rec.colA, .65 * fade);
    P.seg(lens, b, WHITE, 0.9 * fade, 0.08, 0.03);
    for (let i = 0; i < 6; i++) {
      const q = i / 6 * 6.283;
      P.seg(V().copy(lens).addScaledVector(across(rec.dir), Math.cos(q) * 0.7).add(V().set(0, Math.sin(q) * 0.7, 0)), V().lerpVectors(a, b, 0.6), rec.colB, .72 * fade, .06, .008);
    }
  },
  ascend({ rec, P, fade, anim, self }, m, age) {
    const def = MUTATION_GRAPH.lookup(m.mutationId);
    if (def?.element === 'motion') {
      // a shock cone at the nose, peeling back
      const nose = V().copy(rec.pos).addScaledVector(rec.dir, rec.body * 1.2);
      for (let i = 0; i < 8; i++) {
        const q = i / 8 * 6.283;
        const out = V().copy(across(rec.dir)).multiplyScalar(Math.cos(q)).add(V().set(0, Math.sin(q), 0));
        const d = V().copy(rec.dir).multiplyScalar(-1.6).addScaledVector(out, 0.9);
        P.blade(nose, d, V().copy(out).cross(rec.dir).normalize().multiplyScalar(0.12), rec.colB, WHITE, 0.55 * fade, i, true);
      }
      for (let k = 0; k < 3; k++) {
        const rim = V().copy(rec.pos).addScaledVector(rec.dir, -.42 - .51 * k);
        P.ring(rim, rec.dir, rec.body * (1.79 + .46 * k), .105, rec.colB, (.8 - .2 * k) * fade);
      }
      return;
    }
    if (def?.element === 'force') {
      // The far rim can leave the screen. Show the expanding compression
      // in the body's interior as well, within the real effect radius.
      const progress = smooth(age / 12);
      const radius = Math.min(rec.body * .63, 4) * (.21 + .79 * progress);
      const centre = V().copy(rec.pos).setY(.16);
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const d = V().set(Math.cos(a), 0, Math.sin(a));
        const tip = V().copy(centre).addScaledVector(d, radius);
        const tail = V().copy(centre).addScaledVector(d, radius * .66);
        P.seg(tail, tip, rec.colB, .69 * (1 - progress) * fade, .015, .081);
      }
      P.ring(centre, UP, radius, .21, rec.colB, .95 * (1 - progress) * fade, 12, 0, .76);
    }
    // ascended: a corona and rays; the release ring runs out once
    const f = clamp01(age / 14);
    P.ring(V().copy(rec.pos).setY(Math.max(0.06, rec.pos.y)), UP, rec.body + f * Math.min(1.7, rec.body * 3.5), 0.12, rec.colB, 0.9 * (1 - f) * fade);
    for (let i = 0; i < 10; i++) {
      const q = i / 10 * 6.283 + anim * 0.2;
      const out = V().set(Math.cos(q), rec.flat ? 0.25 : 0.1 * Math.sin(q * 3), Math.sin(q)).normalize();
      P.blade(V().copy(rec.pos).setY(Math.max(0.1, rec.pos.y)).addScaledVector(out, rec.body * 0.7), V().copy(out).multiplyScalar(Math.min(1.6, rec.body) * (i % 2 ? .9 : 1.5)), V().crossVectors(out, UP).normalize().multiplyScalar(0.1), rec.colA, rec.colB, 0.8 * fade, i);
    }
    P.glow(rec.pos, Math.min(1.15, rec.body * 2), rec.colB, .33 * fade);
    if (def?.element === 'blood') {
      for (let i = 0; i < 7; i++) {
        const a = i * .898 + rec.seed;
        const at = V().copy(rec.pos).add(V().set(Math.cos(a), .04, Math.sin(a)).multiplyScalar(rec.body * .78));
        P.bolt(at, rec.pos, rec.colA, .8 * fade, .092, i + 121, { steps: 7, amp: .15, branches: 1, core: false });
      }
    } else if (def?.element === 'cosmic') {
      const at = V().copy(rec.pos).setY(.66);
      for (let i = 0; i < 3; i++) {
        const angle = anim * .65 + i * 2.094;
        P.ring(at, V().set(Math.cos(angle), .92, Math.sin(angle)), 1.28, .09, rec.colB, .85 * fade);
      }
      P.glow(at, 1.05, WHITE, .51 * fade);
    }
  },
  misdirect({ rec, P, fade, anim, still }, m, age) {
    // the old target line flickers out and swings away
    const old = rec.dirAt ?? rec.dir;
    const decoyColor = new Color(.84, .54, .88);
    const k = clamp01(1 - age / 30);
    const flick = still ? 0.7 : 0.4 + 0.6 * (Math.sin(anim * 31) > 0 ? 1 : 0.2);
    const swing = V().copy(old).applyAxisAngle(UP, (1 - k) * 1.1);
    for (let i = 0; i < 10; i += 2) P.seg(V().copy(rec.pos).addScaledVector(swing, i * 0.4), V().copy(rec.pos).addScaledVector(swing, (i + 1) * 0.4), decoyColor, (.44 + .46 * flick) * (.5 + .5 * k) * fade, .081, .054);
    for (let q = 0; q < 4; q++) {
      const a = q * Math.PI / 2 + age * 0.08;
      const c = V().copy(rec.pos).addScaledVector(swing, 4).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.5 + (1 - k)));
      P.seg(c, V().copy(c).add(V().set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.3)), WHITE, flick * k * fade, .11);
    }
  },
  renew({ rec, P, fade, anim, inst }) {
    // a clock that runs backwards and light flowing back along the path to the start
    const at = V().copy(rec.pos).setY(rec.flat ? 0.08 : rec.pos.y);
    P.ring(at, UP, rec.body * 2, 0.1, rec.colB, 0.9 * fade, 12, 0, 0.2);
    const a = -anim * 3;
    P.seg(at, V().copy(at).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rec.body * 1.8)), rec.colB, fade, .086, .035);
    const origin = inst?.origin ? V().set(inst.origin[0], rec.pos.y, inst.origin[2]) : null;
    if (origin) {
      for (let k = 0; k < 5; k++) {
        const f = (anim * 0.6 + k / 5) % 1;
        P.glow(V().lerpVectors(rec.pos, origin, f), 0.45, rec.colB, 0.8 * (1 - f * 0.5) * fade);
      }
      P.seg(rec.pos, origin, rec.colB, 0.25 * fade, 0.03);
      P.ring(V().copy(origin).setY(0.05), UP, 0.7, 0.12, rec.colB, 0.7 * fade, 12, 0, 0.2);
    }
  }
};

/* --------------------------------------------------------------- stage */

/** Transient cause → transformation. `p` 0..1 over the staging's ticks. */
const STAGE = {
  reaction(self, s, p, still) {
    const P = self.paint;
    const k = still ? 0.5 : p;
    const main = self.pal(s.element);
    P.ring(s.at, UP, 0.6 + k * 2.2, 0.15, main.b, 0.9 * (1 - p), 0, 0, 0);
    s.inputs.slice(0, 2).forEach((e, i) => P.ring(s.at, UP, 0.4 + k * 1.4 + i * 0.3, 0.12, self.pal(e).b, 0.8 * (1 - p)));
    const prods = s.products.length ? s.products : [s.element];
    for (let i = 0; i < 8; i++) {
      const c = self.pal(prods[i % prods.length]);
      const a = i * 0.785 + (still ? 0 : self.time * 0.6);
      const rad = 0.4 + 0.8 * hash(i) + k * 0.6;
      P.glow(V().copy(s.at).add(V().set(Math.cos(a) * rad, 0.3 + hash(i + 2) * 0.8, Math.sin(a) * rad)), 0.8, c.b, 0.6 * (1 - p * 0.7));
    }
    P.glow(V().copy(s.at).setY(0.5), 1.8 * (1 - p * 0.5), main.b, 0.8 * (1 - p));
  },
  mutate(self, s, p, still) {
    const P = self.paint;
    const rec = self.records.get(s.subjectId);
    if (!s.at && rec?.pos) s.at = rec.pos.clone();
    const at = rec?.pos ?? s.at;
    if (!at) return;
    const def = s.def;
    const col = self.pal(def?.element ?? rec?.el ?? 'force');
    const k = still ? 0.6 : p;
    // the change itself: a burst in the modifier's element
    const span = rec?.body ?? .4;
    P.ring(V().copy(at).setY(Math.max(.05, at.y)), UP, span + k * Math.min(1.4, span * 3), .08, col.b, .72 * (1 - p));
    P.glow(at, Math.min(.92, span * (2 - k)), col.b, 0.31 * (1 - p));
    // A short-lived victim can disappear before its persistent payoff.
    // Leave the conversion aperture or torn edges at the contact point.
    if (def?.id === 'shadow/umbral-slip') {
      // Keep the two torn silhouettes at contact when a hit retires
      // the body on the very next tick.
      const lateral = across(rec?.dir ?? V().set(0, 0, 1));
      for (const sign of [-1, 1]) {
        const edge = [];
        for (let j = 0; j <= 10; j++) {
          const q = j * Math.PI / 10;
          edge.push(V().copy(s.at).addScaledVector(UP, .82 * Math.cos(q))
            .addScaledVector(lateral, sign * (.18 + .66 * k + .52 * Math.sin(q))));
        }
        P.line(edge, col.b, .96 * (1 - p), .11, .043, .58 * (1 - p));
      }
    } else if (def?.id === 'holy/absolution' && rec?.inst.control.ownerId) {
      const owner = self.positionOf(rec.inst.control.ownerId);
      if (owner) {
        const receipt = V().copy(owner).setY(.07);
        P.ring(receipt, UP, .84 + k * .46, .19, col.b, .96 * (1 - p), 8, 0, .76);
        P.ring(V().copy(owner).setY(2.2), UP, .48, .25, col.b, .84 * (1 - p));
      }
    } else if (def?.id === 'shadow/umbral-siphon' || def?.id === 'blood/hemophage') {
      // Preserve the drain at its origin after the recipient retires.
      const blood = def.element === 'blood';
      const centre = V().copy(s.at).setY(.11);
      for (const sign of [-1, 1]) {
        const arc = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const angle = t * (blood ? 1.1 : 3.6) + sign * Math.PI / 2 + k * 1.25;
          const radius = (1.65 - .82 * k) * (1 - .83 * t);
          arc.push(V().copy(centre).add(V().set(Math.cos(angle) * radius, (blood ? .86 : .38) * t, Math.sin(angle) * radius)));
        }
        P.line(arc, col.b, .38 * (1 - p), .033, .096, .92 * (1 - p));
        if (blood) P.shard(arc[Math.floor(k * 10)], .09 * (1 - p), .18 * (1 - p), .09 * (1 - p), 0, .25, sign * .34, col.a, .35);
      }
    } else if (def?.id === 'void/hollow-conversion') {
      const aperture = 1.32 - .65 * smooth(k);
      const centre = V().copy(s.at).setY(Math.max(.55, s.at.y));
      for (const sign of [-1, 1]) {
        const normal = V().set(.62 * sign, .65, .42).normalize();
        P.ring(centre, normal, aperture, .14, col.b, .94 * (1 - p), 3, sign * k, .78);
      }
      P.smoke(centre, aperture * .88, col.a, .7 * (1 - p));
    } else if (def?.id === 'void/entropic-sink') {
      // Bridge the travelling donor and the stationary intake with inward pulses.
      const mouth = V().copy(s.at).setY(.16);
      P.seg(at, mouth, col.b, .64 * (1 - p), .05, .14);
      for (let i = 0; i < 3; i++) {
        const packet = V().lerpVectors(at, mouth, (k * 1.7 + i / 3) % 1);
        P.ring(packet, UP, .21, .4, col.b, .9 * (1 - p));
      }
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.39996;
        const radius = (.84 + .94 * hash(i)) * (1 - .77 * k);
        const tip = V().copy(s.at).setY(.08).addScaledVector(V().set(Math.cos(angle), 0, Math.sin(angle)), radius);
        const edge = V().copy(tip).add(V().set(.5 * Math.cos(angle + .85), .42 + .6 * hash(i + 2), .5 * Math.sin(angle + .85)));
        P.seg(edge, tip, col.b, .87 * (1 - p), .013, .10);
        P.glow(tip, .5, col.b, .67 * (1 - p));
      }
    }
    // the cause: another cast (contact) is linked to the subject
    const hist = rec?.inst?.mutations?.history;
    const carrierId = hist?.length ? hist[hist.length - 1].carrierId : null;
    const carrier = carrierId && carrierId !== s.subjectId ? self.records.get(carrierId) : null;
    if (carrier?.pos && p < 0.8) {
      P.bolt(carrier.pos, at, self.pal(carrier.el).b, 0.95 * (1 - p), 0.045, 17 + s.start, { steps: 7, amp: def?.element === 'storm' ? 0.18 : 0.06, core: true });
      const contact = V().lerpVectors(carrier.pos, at, 0.75);
      P.glow(contact, 1.1, self.pal(carrier.el).b, 0.8 * (1 - p));
      P.ring(contact, V().subVectors(at, carrier.pos).normalize(), 0.5 + k, 0.2, self.pal(carrier.el).b, 0.8 * (1 - p));
    }
    // reaction-driven: vapour streams in from the nearest live reaction
    if (def?.when?.trigger === 'reaction') {
      const src = self.stagings.filter(x => x.kind === 'reaction').sort((a, b) => a.at.distanceToSquared(at) - b.at.distanceToSquared(at))[0];
      if (src) {
        for (let sI = 0; sI < 3; sI++) {
          const pts = [];
          for (let i = 0; i <= 10; i++) {
            const q = i / 10;
            const a = sI * 2.1 + q * 4;
            const rad = (1 - q) * .58;
            pts.push(V().lerpVectors(src.at, at, q).add(V().set(Math.cos(a) * rad, 0.4 * Math.sin(q * Math.PI) + 0.2, Math.sin(a) * rad)));
          }
          P.line(pts, self.pal(src.products[0] ?? src.element).b, (def.id === 'poison/miasma' ? .49 : .85) * (1 - p), .055, .026);
        }
      }
    }
    // world-driven: the ground that allowed it lights under the subject
    if (def?.when?.world || def?.when?.trigger === 'environment') P.ring(V().copy(at).setY(0.04), UP, 1.6, 0.06, col.b, 0.8 * (1 - p), 16, still ? 0 : self.time * 0.2, 0.5);
    const motif = s.motif;
    if (motif === 'reverse' && rec) {
      // a U-turn drawn from where it turned
      const d0 = rec.dirAt ?? rec.dir, side = across(d0);
      const pts = [];
      for (let i = 0; i <= 12; i++) { const q = i / 12 * Math.PI; pts.push(V().copy(s.at).addScaledVector(d0, Math.sin(q) * 0.9).addScaledVector(side, (1 - Math.cos(q)) * 0.6)); }
      P.line(pts, col.b, 0.95 * (1 - p), 0.08, 0.03);
    }
    if (motif === 'crystal-growth' || motif === 'ascend' || motif === 'redeliver') P.ring(V().copy(at).setY(0.04), UP, 0.5 + k * 3.5, 0.08, col.b, 0.8 * (1 - p));
  },
  split(self, s, p, still) {
    STAGE.mutate(self, s, p, still);
    const P = self.paint;
    const at = s.at;
    if (!at) return;
    const col = self.pal(s.def?.element ?? 'storm');
    // the parent cracks / flashes along the lines its children leave on
    for (const id of s.children) {
      const c = self.records.get(id);
      if (!c?.pos) continue;
      if (s.def?.element === 'crystal') {
        for (let i = 0; i < 3; i++) P.seg(at, V().lerpVectors(at, c.pos, 0.3 + i * 0.25), col.b, 0.9 * (1 - p), 0.04, 0.01);
      }
    }
    P.glow(at, 1.5 * (1 - p * 0.6), col.b, 0.65 * (1 - p));
  },
  fuse(self, s, p, still) {
    const P = self.paint;
    const child = self.records.get(s.childId);
    if (!s.at && child?.pos) s.at = child.pos.clone();
    const at = child?.pos ?? s.at;
    if (!at) return;
    if (s.paths.length < 2 && !s.resolved) {
      // parents spawned and fused before they were ever drawn: narrate them from their elements
      s.resolved = true;
      const els = (s.parentIds ?? []).map(id => self.engine?.instances?.get(id)).filter(Boolean).map(i => compositionColors(i.phenotype.elemental.composition).first);
      if (els.length < 2 && child?.inst) els.splice(0, els.length, ...Object.keys(child.inst.phenotype.elemental.composition).sort((a, b) => child.inst.phenotype.elemental.composition[b] - child.inst.phenotype.elemental.composition[a]).slice(0, 2));
      if (els.length >= 2) s.paths = els.map(el => ({ points: [], color: self.pal(el).b.clone(), body: self.pal(el).a.clone(), r: 0.32 }));
      if (child?.childMorph && !(child.childMorph.parentColors?.length > 1)) child.childMorph.parentColors = s.paths.map(p => p.color);
    }
    // the parents' approach paths stay on screen, converging into the fusion
    for (const path of s.paths) {
      if (!path.points.length) continue;
      const pts = [at, ...path.points].slice(0, 16);
      P.line(pts, path.body, .9 * (1 - p * .7), Math.min(.64,path.r * .82), .03, .11);
      P.glow(path.points[0] ?? at, path.r * 1.8, path.body, 0.5 * (1 - p));
    }
    // the two casts are narrated spiralling into one another, then a seam ring runs out
    const n = s.paths.length;
    const join = still ? 0.52 : 0.18 + 0.82 * smooth(p * 1.7);
    const tendril = child?.el === 'nature' || child?.el2 === 'nature';
    s.paths.forEach((path, i) => {
      const a0 = i / n * Math.PI * 2;
      const spiral = [];
      for (let j = 0; j <= 12; j++) {
        const q = join * j / 12;
        const a = a0 + q * 4;
        spiral.push(V().copy(at).add(V().set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(2.15 * (1 - q))).setY(Math.max(.42, at.y) + .64 * Math.sin(q * Math.PI)));
      }
      if (join < 0.98) {
        const head = spiral[spiral.length - 1];
        P.glow(head, path.r * 2.6, path.body, 0.75 * (1 - join * 0.6));
        P.glow(head, path.r * 1.2, path.color, 0.8 - join * 0.4);
        P.ring(head, UP, path.r * 1.3, 0.25, path.color, 0.8 * (1 - join));
      }
      if (tendril) {
        // Route the paired stems around the feet, so the incoming
        // directions remain visible behind the actor standing on the join.
        const start = spiral[0];
        const stem = [];
        for (let j = 0; j <= 10; j++) {
          const t = j / 10;
          const pt = V().lerpVectors(start, at, t).setY(.12 + .19 * Math.sin(t * Math.PI));
          pt.z += Math.sin(t * Math.PI) * (i % 2 ? -.77 : .77);
          stem.push(pt);
        }
        P.line(stem, path.color, .76 * (1 - p), .065, .11, .92 * (1 - p));
        P.blade(stem[4], V().set(i % 2 ? .27 : -.27, .42, .14), V().set(.18, .05, .11), path.body, path.color, .89 * (1 - p), i, true);
      }
      P.line(spiral,path.body,.47,.08,Math.min(.52,path.r*.89),.86*(1-p*.6));
      P.line(spiral,path.color,.2,.018,.055,.68*(1-p));
    });
    const k = still ? 0.6 : clamp01((p - 0.45) / 0.55);
    if (still || p > 0.45) s.paths.forEach((path, i) => P.ring(V().copy(at).setY(0.06), UP, 0.6 + k * (2.4 + i * 0.5), 0.12, path.color, 0.9 * (1 - k)));
    P.glow(at, 1.4 * (1 - p * 0.5), s.paths[0]?.color ?? WHITE, 0.35 * (1 - p));
  },
  charge(self, s, p, still) {
    const P = self.paint;
    const rec = self.records.get(s.subjectId);
    const at = rec?.pos ?? s.at;
    if (!at) return;
    const col = self.pal(s.def?.element ?? rec?.el ?? 'force');
    // compression rings tighten toward the core; the core brightens
    for (let k = 0; k < 3; k++) {
      const f = still ? (k + 1) / 4 : ((p * 3 + k / 3) % 1);
      P.ring(V().copy(at).setY(Math.max(0.06, at.y)), UP, (rec?.body ?? 0.5) * (1 + (1 - f) * 3.5), 0.1, col.b, 0.9 * f);
      P.ring(at, V().set(0, 0.3, 1).normalize(), (rec?.body ?? 0.5) * (1 + (1 - f) * 2.5), 0.08, col.a, 0.6 * f);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      const f = still ? 0.5 : (p * 4 + i / 8) % 1;
      P.glow(V().copy(at).add(V().set(Math.cos(a), 0.3, Math.sin(a)).multiplyScalar(2.4 * (1 - f))), 0.35, col.b, 0.9 * f);
    }
    P.glow(at, 1 + p * 2.5, col.b, 0.5 + 0.5 * p);
  },
  block(self, s, p) {
    const P = self.paint;
    const wall = self.records.get(s.subjectId), shot = self.records.get(s.otherId);
    const at = shot?.pos ?? wall?.pos ?? s.at;
    if (!at) return;
    const col = self.pal(wall?.el ?? 'force');
    P.glow(at, 2.4 * (1 - p * 0.5), col.b, 1 - p);
    P.ring(at, wall?.dir ?? UP, 0.5 + p * 2, 0.2, col.b, 0.9 * (1 - p), 8, 0, 0.6);
  },
  fizzle(self, s, p) {
    const P = self.paint;
    const at = self.records.get(s.subjectId)?.pos ?? s.at;
    if (!at) return;
    P.smoke(V().copy(at).setY(at.y + p), 1.5 + p, new Color(0.25, 0.25, 0.28), 0.6 * (1 - p));
  },
  suppress(self, s, p) {
    const P = self.paint;
    const at = self.records.get(s.subjectId)?.pos ?? s.at;
    if (!at) return;
    P.ring(V().copy(at).setY(0.05), UP, 1.2, 0.18, new Color(0.6, 0.62, 0.7), 0.8 * (1 - p), 8, 0, 0.5);
  },
  revert(self, s, p) {
    const P = self.paint;
    const rec = self.records.get(s.subjectId);
    const at = rec?.pos ?? s.at;
    if (!at) return;
    P.ring(at, UP, (rec?.body ?? 0.4) * (3 - 2 * p), 0.1, rec?.colB ?? WHITE, 0.8 * (1 - p), 12, 0, 0.5);
  }
};
