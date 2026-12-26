// One procedural material for a whole costume. Each vertex carries its colour and a material triple
// (roughness, metalness, kind); the fragment program adds woven, fired, tanned or forged surface detail in the
// mesh's rest space, so it stays glued to the cloth while the rig moves. No textures, no canvas: it also
// constructs in Node.
import { Color, DoubleSide, MeshDepthMaterial, MeshPhysicalMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three';
import { NOISE } from '../surface.js';
import { kindTable, tierOf } from '../../char-material-model.js';
import { DETAIL_GLSL, bindDetail } from '../../char-material-detail.js';
import { withRim } from '../../char-material-rim.js';
import { ensureOcclusion } from '../../char-material-ao.js';
import { LAYER_VERTEX, MOTION_PARS, MOTION_VERTEX, motionUniforms } from './clearance.js';
import { foldUniforms, FOLD_FRAGMENT, FOLD_FRAGMENT_PARS, FOLD_NORMAL, FOLD_VERTEX, FOLD_VERTEX_PARS } from './folds.js';

const DETAIL = /* glsl */`
  float kind = vSm.z; roughnessFactor = vSm.x; metalnessFactor = vSm.y;
  float lod = csLod(vCsP, .006);
  float macro = csFbm(vCsP * 4.6 + 1.7) * .5 + .5;      // hand-sized patches: soot, kiln flashing, handling
  float mid = csFbm(vCsP * 27.);                         // finger-sized mottling
  float fine = csNoise(vCsP * 150.);
  if (kind < .5) {            // woven cloth: twill you can read up close, heathered and faded at arm's length
    // Dominant-axis loom coordinates, so the weave lies flat on the front, the side and the top of a sleeve.
    vec3 w = abs(normalize(vCmN)); vec2 loom = w.x > w.z ? vCsP.zy : vCsP.xy; if (w.y > max(w.x, w.z)) loom = vCsP.xz;
    float near = csLod(vCsP, .0014), mill = csLod(vCsP, .004);
    vec2 yarnP = loom * vec2(2300., 2300.);
    float warp = sin(yarnP.x + .5 * sin(yarnP.y * .5)), weft = sin(yarnP.y), over = step(0., sin(yarnP.x * .5 + yarnP.y * .5));
    float yarn = mix(warp, weft, over) * near;
    float twill = sin((loom.x + loom.y) * 760. + mid * 1.2) * mill * .5;
    float slub = csNoise(vec3(loom.x * 34., loom.y * 420., 3.)) * .5 + csNoise(vec3(loom.x * 420., loom.y * 34., 8.)) * .5;
    float fade = smoothstep(.42, .85, macro + mid * .18), soot = smoothstep(.5, .1, macro + mid * .12);
    csH = yarn * .14 + twill * .13 + slub * .08 * lod + mid * .09;
    diffuseColor.rgb *= 1. + yarn * .2 + twill * .13 + slub * .16 * lod + mid * .1;
    if (abs(vSm.x - .88) < .004) {   // straw and burlap: a plait coarse enough to count, each strand rounding over the next
      vec2 q = loom / .0085, f_ = fract(q) - .5; float over_ = mod(floor(q.x) + floor(q.y), 2.), plaited = csLod(vCsP, .005);
      vec2 t_ = over_ > .5 ? f_.yx : f_.xy;                       // x across the strand on top, y along it
      float strand = sqrt(max(0., 1. - t_.x * t_.x * 4.)) * (1. - t_.y * t_.y * 1.9);
      csH += strand * 1.1 * plaited;
      diffuseColor.rgb *= mix(1., .42 + strand * .78 + csNoise(vec3(floor(q), 4.)) * .1, plaited);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + .006, fade * .55);   // worn soft where it is handled
    diffuseColor.rgb *= 1. - soot * .3;
    // No dye is a hole: black cloth still returns a little cool light, so its folds and seams stay readable.
    diffuseColor.rgb += vec3(.0045, .005, .0065) * (1. - smoothstep(0., .05, dot(diffuseColor.rgb, vec3(.33))));
    roughnessFactor = clamp(roughnessFactor + .04 - fade * .05, .72, 1.);
  } else if (kind < 1.5) {    // fired ceramic: pitted, chipped pale at the rims, flashed dark by the kiln
    float pits = smoothstep(.45, .8, csNoise(vCsP * 95.)) * csLod(vCsP, .02), pores = smoothstep(.5, .9, csNoise(vCsP * 300.)) * lod;
    float chip = smoothstep(.5, .62, csFbm(vCsP * 34. + 9.));
    float flash = smoothstep(.3, .8, macro + mid * .35);
    csH = -pits * 1.1 - pores * .25 - chip * .9 + mid * .5;
    diffuseColor.rgb *= (.62 + flash * .62 + mid * .2) * (1. - pits * .45) * (1. - pores * .25);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.2, 1.05) + vec3(.02, .012, .008), chip * .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42, .36, .34), smoothstep(.55, .9, csFbm(vCsP * 8. + 3.1) * .5 + .5) * .7);
    roughnessFactor = clamp(roughnessFactor - flash * .12 + pits * .1, .5, 1.);
  } else if (kind < 2.5) {    // leather: grain, creases, pale scuffs
    float grainLod = csLod(vCsP, .002);
    float grain = csNoise(vCsP * vec3(530., 730., 530.)) * grainLod;
    float crease = pow(1. - abs(csNoise(vCsP * 32.)), 7.) * csLod(vCsP, .012);
    float scuff = smoothstep(.48, .78, mid + macro * .36);
    csH = grain * .13 - crease * .18;
    diffuseColor.rgb *= .95 + macro * .08 + grain * .05 - crease * .04;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12, scuff * .45);
    roughnessFactor = clamp(roughnessFactor + grain * .06 - scuff * .095, .38, .9);
  } else if (kind < 3.5) {    // oxidized iron: pitted, rust in the low spots, bright where it rubs
    float pits = smoothstep(.55, .9, csNoise(vCsP * 240.)) * lod, rust = smoothstep(.25, .8, macro * .6 + mid * .5 + .1);
    csH = -pits * 1. + mid * .4;
    diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + mid * .4), diffuseColor.rgb * vec3(1.7, .85, .5), rust * .5) * (1. - pits * .35);
    metalnessFactor *= 1. - rust * .55; roughnessFactor = clamp(roughnessFactor + rust * .3 + pits * .2 - (1. - rust) * .12, .28, .95);
  } else if (kind < 4.5) {    // skin
    float pores = smoothstep(.4, .9, csNoise(vCsP * 1100.)) * csLod(vCsP, .0018);
    // Seen at arm's length skin is a net of fine creases with pores at the crossings, never a smooth coat.
    float net = 1. - abs(csNoise(vCsP * vec3(420., 300., 420.))), hide = csNoise(vCsP * 210.) * csLod(vCsP, .005);
    net = pow(net, 5.) * csLod(vCsP, .0028);
    float flush = smoothstep(-.1, .55, csFbm(vCsP * 13. + 6.)), sallow = smoothstep(0., .6, csFbm(vCsP * 9. - 3.)), mole = smoothstep(.8, .86, csNoise(vCsP * 88.)) * csLod(vCsP, .006);
    csH = -pores * .1 - net * .13 + hide * .1 + mid * .06;
    diffuseColor.rgb *= (.94 + macro * .1 + mid * .04) * .58;      // same level as the head's skin (head.js SHEET_SKIN_LEVEL)
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, .88, .84), smoothstep(.3, .8, mid * .5 + .5) * .3);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.07, .84, .78), flush * .5);        // blood near the surface
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.95, .93, .78), sallow * .4);
    diffuseColor.rgb *= (1. - net * .1) * (1. - pores * .12) * (1. + hide * .07) * (1. - mole * .4);
    roughnessFactor = clamp(roughnessFactor - .1 + net * .08 + pores * .08 + macro * .08, .42, .8);       // a little oil, broken by the grain
  } else if (kind < 5.5) {    // hair: strands along the lock
    metalnessFactor = 0.;
    float strand = csNoise(vCsP * vec3(700., 160., 700.)) * lod, band_ = csNoise(vCsP * vec3(120., 30., 120.));
    if (vSm.y > 1.5) {
      // A lock (sheets/hair.js lockCoords) is a bunch of strands. Each strand has its own length and tapers to a
      // point, longer in the middle of the bunch than at its edges, so a lock frays into hair instead of ending in
      // a cut ribbon. The method (sub-clumps, fibre grooves, alpha-cut taper) follows Mesh2Hair's strand shader
      // (MIT, see public/licenses/character-tools.txt), rewritten for locks that carry no texture.
      float packed_ = vSm.y - 2., own = floor(packed_ / 4. + .01), across = packed_ - own * 4., along = clamp((kind - 5.) / .8 + .5, 0., 1.);
      float edge = abs(across - .5) * 2., wide = mod(own, 4.), bunch = wide < .5 ? 2. : wide < 1.5 ? 4. : wide < 2.5 ? 7. : 11.;
      // strands wander across the lock instead of running like ruled lines
      float s_ = across * bunch + csNoise(vec3(own * 7.31, across * 2.2, along * 2.4)) * min(1.3, bunch * .16) * smoothstep(0., .3, along), id = floor(s_), f_ = fract(s_) - .5, aa = fwidth(s_);
      float rnd = fract(sin(dot(vec2(id, own), vec2(12.9898, 78.233))) * 43758.5453), seen = 1. - smoothstep(.3, .75, aa);
      float reach = 1. - .4 * rnd * (.35 + .65 * edge) - .1 * edge;
      // roots are staggered too, so a hairline is made of hairs and not of the square ends of locks
      float halfW = .56 * sqrt(clamp((reach - along) / .4, 0., 1.)) * sqrt(clamp((along - .1 * fract(rnd * 7.3)) / .05 + .1, 0., 1.));
      #ifdef CM_STRANDS
        // Soft to a pixel's width: with multisampling the end of a lock is a tone, not a staircase.
        float cover = clamp(mix(halfW * 2. - .55, halfW - abs(f_), seen) / (mix(fwidth(along) * 5., aa, seen) + .01) + .5, 0., 1.);
        if (cover < .06) discard; diffuseColor.a *= cover;
      #endif
      float groove = smoothstep(.18, .5, abs(f_)) * seen * smoothstep(0., .12, along);
      float fine_ = csNoise(vec3(across * bunch * 2.6, own * 3.7, along * 1.6)) * (1. - smoothstep(.12, .45, fwidth(across) * bunch * 2.6));
      cmHairLock = 1.; cmHairGloss = (1. - groove * .6) * (.5 + rnd * .45 + fine_ * .3);
      csH = -groove * .1;   // the costume bump is ~10x the head's: a deep groove here turns into sparkle
      diffuseColor.rgb *= (1. - .34 * edge * edge) * (1. - groove * .16) * (.7 + rnd * .52 * seen + .26 * (1. - seen) + fine_ * .2) * (.9 + macro * .2);
      roughnessFactor = clamp(roughnessFactor + groove * .15 + fine_ * .05, .42, .9);
    } else {
      #ifdef CM_STRANDS
        // Where hair ends on skin it thins out hair by hair (sheets/hair.js thinOut).
        float left_ = vSm.y > .02 ? clamp((csNoise(vCsP * vec3(900., 190., 900.)) * lod * .5 + .5 - vSm.y) * 6. + .5, 0., 1.) : 1.;
        if (left_ < .06) discard; diffuseColor.a *= left_;
      #endif
      csH = band_ * .35; diffuseColor.rgb *= .75 + strand * .2 + band_ * .3 + macro * .2;
      roughnessFactor = clamp(roughnessFactor + .12 + strand * .1 - band_ * .08, .45, .85);
    }
  } else if (kind < 6.5) {    // hollow: the dark inside of a vent or buckle
    diffuseColor.rgb *= .25;
  } else if (kind < 7.5) {    // ember: lit from within (see the emissive pass)
  } else if (kind < 8.5) {    // polished metal: brass, gold, bronze, steel, silver, copper
    float brush = csNoise(vCsP * vec3(60., 900., 60.)) * lod, tarnish = smoothstep(.35, .85, macro * .55 + mid * .5);
    csH = brush * .03 + mid * .05;
    diffuseColor.rgb *= (.9 + brush * .12) * (1. - tarnish * .42);
    roughnessFactor = clamp(roughnessFactor + tarnish * .3 + brush * .05, .12, .8);
    if (vSm.x > .42) {        // gunmetal: smoky oxide in broad patches, brown where it gathers, pale hairline scratches
      float smoke = smoothstep(-.35, .6, csFbm(vCsP * 11. + 4.)), scratch = 0.;
      vec3 q = vCsP * vec3(60., 190., 60.) + csNoise(vCsP * 14.) * 9.;
      scratch = pow(1. - abs(csNoise(q)), 30.) * smoothstep(.3, .65, csNoise(vCsP * 21. + 2.)) * csLod(vCsP, .004);
      diffuseColor.rgb *= .78 + smoke * .4 + mid * .12;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, .82, .62), tarnish * .55);
      diffuseColor.rgb += scratch * .1;
      csH += mid * .16 - scratch * .2 + csNoise(vCsP * 60.) * .05;
      roughnessFactor = clamp(vSm.x + (1. - smoke) * .14 - scratch * .12 + tarnish * .06, .38, .7);
    }
  } else if (kind < 9.5 && vSm.x > .85) {   // bark: long fissures running up the trunk, plates between them broken across
    vec3 g = vCsP + vec3(.012, 0., .012) * csFbm(vCsP * vec3(9., 7., 9.));
    float deepN = csNoise(g * vec3(46., 5.5, 46.)), fineN = csNoise(g * vec3(130., 13., 130.) + 7.), near = csLod(vCsP, .004);
float wide_ = length(fwidth(vCsP)) * 22.;   // edges never sharper than a pixel, or the bump breaks up into specks
    float split = smoothstep(.24 + wide_, .0, abs(deepN)), crack = smoothstep(.34, .0, abs(fineN)) * csLod(vCsP, .009);
float across_ = smoothstep(.12 + wide_, .0, abs(csNoise(vCsP * vec3(16., 52., 16.) + 3.))) * smoothstep(.15, .5, csNoise(vCsP * 24.)) * csLod(vCsP, .012);
    float fibre = csNoise(vCsP * vec3(620., 46., 620.)) * near;
csH = -split * 1.5 - crack * .4 - across_ * .5 + fibre * .15 + deepN * .5;
    diffuseColor.rgb *= (.92 + deepN * .3 + fineN * .1 + fibre * .12 + macro * .14) * (1. - split * .62) * (1. - crack * .3) * (1. - across_ * .35);
    roughnessFactor = .95;
  } else if (kind < 9.5) {    // wood: long grain with rings and the odd knot
    vec3 g = vCsP * vec3(70., 7., 70.); float ringv = fract(length(g.xz + csFbm(vCsP * 9.) * 1.8) * 1.3);
    float grain = csNoise(vCsP * vec3(700., 30., 700.)) * lod, line = smoothstep(.0, .12, ringv) * (1. - smoothstep(.2, .55, ringv));
    csH = line * .7 + grain * .35;
    diffuseColor.rgb *= .62 + line * .42 + grain * .1 + macro * .12;
    roughnessFactor = clamp(roughnessFactor + line * .12, .4, .95);
  } else if (kind < 10.5) {   // bamboo: smooth culm, a node ring every hand's breadth, fine fibres
    float node = pow(abs(sin(vCsP.y * 26.)), 40.), fibre = csNoise(vCsP * vec3(800., 20., 800.)) * lod;
    csH = node * 1.6 + fibre * .15;
    diffuseColor.rgb *= (.85 + fibre * .1 + macro * .18) * (1. - node * .45);
    roughnessFactor = clamp(roughnessFactor + node * .3, .3, .9);
  } else if (kind < 11.5) {   // enamel, porcelain, lacquer: a deep even coat, pooled darker in the hollows
    float pool = smoothstep(.3, .8, mid * .5 + macro * .5), speck = smoothstep(.82, .95, csNoise(vCsP * 300.)) * lod;
    csH = mid * .08; diffuseColor.rgb *= (.9 + pool * .16) * (1. - speck * .25);
    roughnessFactor = clamp(roughnessFactor + speck * .3, .08, .6);
  } else if (kind < 12.5) {   // glass: dark and clear face-on, bright at the rim (finished in the emissive pass)
    diffuseColor.rgb *= .22 + mid * .05;
  } else if (kind < 13.5) {   // ice, crystal: milky veils inside a clear body (facets and glow in the emissive pass)
    float veil = smoothstep(.1, .8, csFbm(vCsP * 40.) * .5 + .5), crack = pow(1. - abs(csNoise(vCsP * 55.)), 14.);
    diffuseColor.rgb = diffuseColor.rgb * (.5 + veil * .5) + vec3(crack * .25);
    csH = crack * 1.2; roughnessFactor = clamp(roughnessFactor + veil * .2, .05, .5);
  } else {                    // nacre: mother-of-pearl, colour turns with the viewing angle (emissive pass)
    // Pearl-white albedo clips to flat white in sun; hold it lower and let growth bands and the turning colour
    // (emissive pass) carry it, so shell reads as shell.
    float growth = sin(dot(vCsP, vec3(70., 110., 55.)) + csFbm(vCsP * 18.) * 3.) * .5 + .5;
    csH = csNoise(vCsP * 120.) * .15 + growth * .25; diffuseColor.rgb *= (.6 + macro * .14) * (.88 + growth * .16);
  }
`;

// Shared physical-class pass (char-material-model.js): rest-space detail tile, worn convex edges.
const CLASS_DETAIL = /* glsl */`
  {
    int ki = int(clamp(vSm.z + .5, 0., 14.));
    vec4 kA = cmKindA[ki], kB = cmKindB[ki];
    // Class contrast that survives gameplay distance: body-sized albedo/roughness breakup, polished metal held
    // smooth enough to catch the sun, dark satin leather, soft matte cloth (the coats glint via the clear coat).
    float big = csFbm(vCsP * 1.35 + 5.3);
    diffuseColor.rgb *= clamp(1. + big * .36, .78, 1.22);   // +-22 % value breakup over body-sized patches
    roughnessFactor = clamp(roughnessFactor + big * .14, .04, 1.);
    // large-scale form shading: undersides and the lower body sit in their own shade, so layers read by day
    diffuseColor.rgb *= mix(.8, 1., smoothstep(-.7, .35, normalize(vCmN).y)) * (.9 + .1 * smoothstep(.25, 1.15, vCsP.y));
    if (ki == 8 && vSm.x < .42) roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .15), .85);   // trim sparkles in sun
    else if (ki == 3) roughnessFactor = min(roughnessFactor, .5);
    else if (ki == 2) { diffuseColor.rgb *= .7; roughnessFactor = clamp(roughnessFactor, .4, .56); }
    else if (ki == 0) roughnessFactor = max(roughnessFactor, .8);
    else if (ki == 1) { cmCoat = 0.; roughnessFactor = max(roughnessFactor, .78); }   // fired clay is dry: only glazes (11) are coated
    // baked layer occlusion (char-material-ao.js): under belts, plates, collars and in deep folds
    diffuseColor.rgb *= 1. - vCmAo * (ki == 0 || ki == 2 ? .92 : .78);
    if (kA.w > -.5) {
      float h = cmPick(cmDetail(vCsP, vCmN, kB.x), kA.w) * kB.y;
      float worn_ = ki == 8 && vSm.x > .42 ? .3 : 1.; h *= worn_;    // a brushed grain reads as weave on dull plate
      csH += h * (kA.w > 2.5 ? .3 : .12);
      // brushed streaks and peen facets break the specular up; weave and grain only a little
      roughnessFactor = clamp(roughnessFactor + h * (kA.w > 1.5 ? .07 : .035), .05, 1.);
      diffuseColor.rgb *= 1. + h * (kA.w > 1.5 ? .03 : .045);
    }
  #if CM_EDGE
    float edge = cmEdge(normalize(vNormal), -vViewPosition) * kB.z * (.6 + .4 * mid);
    if (ki == 8 && vSm.x > .42) {      // gunmetal: the blacking is gone from every edge
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + vec3(.05, .046, .04), clamp(edge * .9, 0., 1.)); roughnessFactor = clamp(roughnessFactor - edge * .1, .34, 1.);
    } else if (ki == 3 || ki == 8) {   // metal: handled edges rub bright and smooth
      diffuseColor.rgb *= 1. + edge * .45; roughnessFactor = clamp(roughnessFactor - edge * .22, .08, 1.);
    } else if (ki == 1 || ki == 2 || ki == 11) {   // glaze, hide, lacquer: worn pale and dull at the rims
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + .015, edge * .5); roughnessFactor = clamp(roughnessFactor + edge * .18, .05, 1.);
      cmCoat *= 1. - edge * .7;
    }
  #endif
  }
`;

// Per-kind secondary lobes, after three has filled the physical material struct.
const CLASS_LOBES = /* glsl */`
  {
    int ki = int(clamp(vSm.z + .5, 0., 14.));
    vec4 kA = cmKindA[ki], kB = cmKindB[ki];
    // dielectric specular level per class (cloth scatters, it does not mirror); metals keep F0 = albedo
    material.specularColor *= mix(kB.w, 1., metalnessFactor);
    // polished metal glints a little hotter than albedo F0 (still under the bloom input cap after exposure)
    if (ki == 8 && vSm.x < .42) { material.specularColor = min(material.specularColor * 1.45 + .04, vec3(1.)); material.specularF90 = 1.; }
    // Hair: the grazing Fresnel of a white dielectric turned dark hair silver (as if greying); fibres reflect
    // their own pigment, so the grazing lobe is tinted by it and held low.
    vec3 cmHairHue = diffuseColor.rgb / max(1e-4, max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b));
    if (ki == 5) { material.specularColor *= cmHairHue; material.specularF90 = .25; }
  #ifdef USE_SHEEN
    material.sheenColor = ki == 5 ? diffuseColor.rgb * 1.6 * kA.x : mix(vec3(.03), diffuseColor.rgb * 2.4 + .012, .7) * kA.x;
    material.sheenRoughness = .62;
  #endif
  #ifdef USE_CLEARCOAT
    material.clearcoat = saturate(kA.y * cmCoat);
    material.clearcoatRoughness = min(max(kA.z + geometryRoughness * .5, .0525), 1.);   // a sharp coat glint
  #endif
  }
`;

// Effects that need the surface normal: inner light, glass rims, crystal facets, nacre's turning colour.
// Kajiya-Kay highlights along each hair lock: the strand direction is the screen-space gradient of the lock's
// along coordinate, so the two lobes band across the hair the way they do on real hair instead of a plastic dot.
const HAIR_LOBES = /* glsl */`
#if NUM_DIR_LIGHTS > 0
  {
    float aV = (vSm.z - 5.) / .8 + .5; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
    float ax = dFdx(aV), ay = dFdy(aV);
    if (cmHairLock > .5) {
      vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
      vec3 T = (ax * r1 + ay * r2) * sign(det); T = T - normal * dot(T, normal);
      if (dot(T, T) > 1e-12) {
        T = normalize(T); vec3 Vv = normalize(vViewPosition);
        vec3 T1 = normalize(T - normal * .1), T2 = normalize(T + normal * .2);
        // Both lobes take the hair's own hue: the primary is narrow and only lightly desaturated, the secondary
        // (light that went through the fibre) is the pigment itself. A white primary read as grey on black hair.
        vec3 hue = diffuseColor.rgb / max(1e-4, max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b));
        float value = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
        vec3 c1 = mix(hue, vec3(1.), .25) * (.035 + .25 * value), c2 = diffuseColor.rgb * .8;
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 L = directionalLights[i].direction, Hh = normalize(L + Vv);
          float d1 = dot(T1, Hh), d2 = dot(T2, Hh);
          float s1 = pow(sqrt(max(0., 1. - d1 * d1)), 160.), s2 = pow(sqrt(max(0., 1. - d2 * d2)), 26.);
          float wrap = clamp(dot(normal, L) * .8 + .2, 0., 1.);
          reflectedLight.directSpecular += directionalLights[i].color * (c1 * s1 + c2 * s2) * wrap * cmHairGloss;
        }
        // The character rim (char-material-rim.js) adds a neutral grey band at grazing angles; on hair keep only
        // a pigment-tinted part of it.
        vec3 rv = normalize(vViewPosition);
        float fres = pow(1. - clamp(dot(normal, rv), 0., 1.), cmRimPower);
        float side = clamp(dot(normal, cmRimDir) * .55 + .45, 0., 1.), up = clamp(normal.y * .5 + .65, 0., 1.);
        reflectedLight.directDiffuse -= min(cmRimColor * fres * side * up * (.55 - hue * (.12 + .4 * value)), reflectedLight.directDiffuse * .6);
        // Light passes through a lock: its far side is never a black cut-out.
        reflectedLight.indirectDiffuse += diffuseColor.rgb * hue * .16;
      }
    }
  }
#endif
`;

// White hair in full sun went past the light the bloom keeps for spells (cinematic-profile.js, bloomThreshold 1.9), and an
// elder's whole head became a lamp on high and ultra. Highlights roll off just under it; the hair stays white.
const HAIR_CEILING = /* glsl */`
if (cmHairGloss > 0.) {
  float lum = dot(outgoingLight, vec3(.2126, .7152, .0722));
  if (lum > 1.2) outgoingLight *= (1.2 + .6 * (1. - exp((1.2 - lum) / .6))) / lum;
}
`;

const OPTICS = /* glsl */`
  {
    float k = vSm.z; vec3 viewDir = normalize(vViewPosition);
    if (k > 6.5 && k < 7.5) totalEmissiveRadiance += vColor.rgb * 3.4 * cmPulse;
    else if (k > 11.5 && k < 12.5) {
      float rim = pow(1. - abs(dot(normal, viewDir)), 2.2);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .85, .9), rim * .55);
      totalEmissiveRadiance += vColor.rgb * (.1 + .5 * pow(1. - rim, 3.) * (.6 + .4 * csNoise(vCsP * 30.)));     // light held inside
    } else if (k > 12.5 && k < 13.5) {
      vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(facet, normal) < 0.) facet = -facet;
      normal = normalize(mix(normal, facet, .75));
      float rim = pow(1. - abs(dot(normal, viewDir)), 2.);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .97, 1.), rim * .6);
      totalEmissiveRadiance += vColor.rgb * (.14 + .22 * (1. - rim));
    } else if (k > 13.5) {
      float turn = dot(normal, viewDir);
      // Shell is cream first: the colour sits low in it and gathers toward grazing angles, never a full rainbow.
      vec3 sheenC = .5 + (.13 + .2 * pow(1. - abs(turn), 1.5)) * cos(6.2832 * (turn * .9 + csNoise(vCsP * 9.) * .22 + vec3(.0, .33, .67)));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (.5 + sheenC * .9), .7);
    }
  }
`;

const tables = new Map();
function tableUniforms(quality) {
  if (!tables.has(quality)) { const t = kindTable(quality); tables.set(quality, { cmKindA: { value: t.A }, cmKindB: { value: t.B } }); }
  return tables.get(quality);
}

// A bell sleeve that has settled round the arm no longer flares, so it must not keep the flared normal: that
// tips the whole cuff at the sky and it reads as thin, washed-out cloth.
const SLEEVE_NORMAL = /* glsl */`
#if defined(USE_SKINNING) && !defined(FLAT_SHADED)
{
  float csStand = length(sv);
  if (csStand > .0005) {
    vec3 csRound = normalize(normalMatrix * (bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix * vec4(sv, 0.)).xyz);
    vNormal = normalize(mix(vNormal, csRound * (dot(vNormal, csRound) < 0. ? -1. : 1.), .75 * smoothstep(0., .03, csStand)));
  }
}
#endif
`;

/**
 * @param motion per-costume numbers from clearance.js (leg joints, bones and radii); null leaves cloth as skinned
 * @param quality render tier: low keeps the standard (no sheen/clearcoat) path and one detail tap
 * @param pulse optional shared `{ value }` uniform driving ember inlays (combat swell, see groom.js)
 */
export function costumeMaterial(motion = null, quality = 'high', pulse = null) {
  const tier = tierOf(quality);
  const params = { name: 'sheet-costume', vertexColors: true, side: DoubleSide, roughness: 1, metalness: 0 };
  // Lobes exist only where the tier wants them; the per-kind table then dials them per surface.
  const material = tier.physical
    ? new MeshPhysicalMaterial({ ...params, sheen: tier.sheen ? 1 : 0, sheenColor: new Color(1, 1, 1), sheenRoughness: .62, clearcoat: tier.clearcoat ? 1 : 0, clearcoatRoughness: .2, specularIntensity: 1 })
    : new MeshStandardMaterial(params);
  if (quality !== 'low') { material.defines = { ...material.defines, CM_STRANDS: '' }; material.alphaToCoverage = true; } // hair frays into strands
  const detail = bindDetail(material);
  const kinds = tableUniforms(quality), pulseU = pulse ?? { value: 1 };
  material.userData.cmPulse = pulseU;
  const defines = `#define CM_DETAIL_TAPS ${tier.detailTaps}\n#define CM_EDGE ${tier.edgeWear ? 1 : 0}\n`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, motionUniforms(motion), kinds, { cmDetailTex: { value: detail }, cmPulse: pulseU }, foldUniforms());
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 sm;\nattribute float cmAo;\nvarying float vCmAo;\nvarying vec3 vSm;\nvarying vec3 vCsP;\nvarying vec3 vCmN;\n${MOTION_PARS}${FOLD_VERTEX_PARS}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${MOTION_VERTEX}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${LAYER_VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCsP = position; vSm = sm; vCmN = normal; vCmAo = cmAo; ${FOLD_VERTEX}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${SLEEVE_NORMAL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${defines}#include <common>\nvarying vec3 vSm;\nvarying vec3 vCsP;\nvarying vec3 vCmN;\nvarying float vCmAo;\nuniform vec4 cmKindA[15];\nuniform vec4 cmKindB[15];\nuniform float cmPulse;\nfloat cmCoat = 1.;\nfloat cmHairLock = 0., cmHairGloss = 0.;\n${FOLD_FRAGMENT_PARS}${NOISE}${DETAIL_GLSL}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nfloat csH = 0.;\n{${DETAIL}\n${CLASS_DETAIL}}\n{${FOLD_FRAGMENT}}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${CLASS_LOBES}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FOLD_NORMAL}\nnormal = csBump(-vViewPosition, normal, csH * .0011);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${OPTICS}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${HAIR_LOBES}\nreflectedLight.indirectDiffuse *= 1. - vCmAo * .55; reflectedLight.indirectSpecular *= 1. - vCmAo * .7;`)
      .replace('#include <opaque_fragment>', `${HAIR_CEILING}\n#include <opaque_fragment>`);
  };
  // Bake the layer occlusion into the (cached, shared) costume geometry on its first draw.
  material.onBeforeRender = (renderer, scene, camera, geometry) => ensureOcclusion(geometry);
  material.customProgramCacheKey = () => `sheet-costume-32|${quality === 'low' ? 'low' : tier.clearcoat ? 'cc' : 'sh'}`;
  return withRim(material);
}

/** Depth material for the shadow pass that moves cloth the same way, so shadows follow the settled garment. */
export function costumeDepthMaterial(motion = null, seat) {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, motionUniforms(motion, seat));
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${MOTION_PARS}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${MOTION_VERTEX}`);
  };
  material.customProgramCacheKey = () => 'sheet-costume-depth-4';
  return material;
}
