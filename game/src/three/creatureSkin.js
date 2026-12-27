// Per-family surface identity for the creature GLBs: fur, scale, chitin, stone, crystal, bark, paint, cloth.
//
// The forge bodies ship a grey relief atlas and one flat factor per slot, so at review and gameplay distance
// they read as tinted clay. This pass evaluates a family-specific micro- and macro-surface in the mesh's bind
// space (the `position` attribute before skinning), so every pattern stays glued to the body while the rig
// moves and survives any re-sculpt of the GLB that keeps the body / secondary / accent / glow slots.
// Each surface drives albedo breakup, roughness, metalness and a derivative bump from the same signal, and
// fur gets a strand-aligned highlight and a soft fuzz lobe. No textures, no extra draws: one program per
// surface kind, shared by every creature that uses it.
import { Box3, Color, Vector4 } from 'three';

export const SURFACES = ['fur', 'mane', 'horn', 'scale', 'membrane', 'chitin', 'stone', 'crystal', 'bark',
  'moss', 'paint', 'gunmetal', 'brass', 'cloth', 'energy'];

// Archetype slot map. Index 0 body, 1 secondary, 2 accent. Bind-space grain makes features coarser (<1) or
// finer (>1) per species; bosses inherit their node scale, so their scales and plates grow with them.
const FAMILY = {
  hound:     { slots: ['fur', 'mane', 'horn'], grain: 1 },
  boar:      { slots: ['fur', 'mane', 'horn'], grain: .8, coarse: 1 },
  stag:      { slots: ['fur', 'mane', 'horn'], grain: 1.5 },
  drake:     { slots: ['scale', 'membrane', 'horn'], grain: .75 },
  serpent:   { slots: ['scale', 'membrane', 'horn'], grain: 1.35 },
  raptor:    { slots: ['scale', 'scale', 'horn'], grain: 1.6 },
  spider:    { slots: ['chitin', 'chitin', 'horn'], grain: 1 },
  golem:     { slots: ['stone', 'stone', 'crystal'], grain: 1 },
  treant:    { slots: ['bark', 'moss', 'bark'], grain: 1 },
  construct: { slots: ['paint', 'paint', 'brass'], grain: 1 },
  wraith:    { slots: ['cloth', 'cloth', 'brass'], grain: 1 },
  wisp:      { slots: ['crystal', 'crystal', 'brass'], grain: 1 },
};
const SLOT = { body: 0, secondary: 1, accent: 2 };
// Sculpted additions carry an explicit finish tag (denizenSurfaces.js); map it onto the family surfaces.
const FINISH = { rock: 'stone', iron: 'gunmetal', ormolu: 'brass', wood: 'bark', weave: 'cloth', horn: 'horn', crystal: 'crystal' };

/** The surface a creature material should wear, or null to leave it untouched. */
export function surfaceFor(archetype, slotName, finish) {
  const family = FAMILY[archetype];
  if (!family) return null;
  if (slotName === 'glow') return archetype === 'wisp' ? 'energy' : null;
  if (finish) {
    const s = FINISH[finish];
    if (s === 'stone' && archetype === 'treant') return 'bark';
    return s ?? null;
  }
  const i = SLOT[slotName];
  return i === undefined ? null : family.slots[i];
}

export function grainFor(archetype) {
  return FAMILY[archetype]?.grain ?? 1;
}

// Coat direction in bind space: back toward the tail on the trunk, straight down the legs.
const FLOW = /* glsl */`
vec3 crFlowAt(vec3 p, vec4 box){
  float h=clamp((p.y-box.x)/max(box.y-box.x,.01),0.,1.);
  float leg=1.-smoothstep(.28,.55,h);
  return normalize(vec3(0.,-.5-2.2*leg,-1.+.85*leg));
}
`;

const NOISE = /* glsl */`
vec3 cr_mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 cr_mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 cr_perm(vec4 x){return cr_mod289(((x*34.)+1.)*x);}
float crNoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=cr_mod289(i);
  vec4 p=cr_perm(cr_perm(cr_perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  vec3 ns=.142857142857*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=inversesqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
float crFbm(vec3 p){return crNoise(p)*.55+crNoise(p*2.07)*.28+crNoise(p*4.13)*.17;}
vec3 crHash3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
// Cellular distance: x nearest, y second nearest, z a per-cell random id.
vec3 crCell(vec3 p){
  vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.,id=0.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 g=vec3(float(x),float(y),float(z));vec3 o=crHash3(i+g);vec3 r=g+o-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;id=o.x;}else if(d<d2)d2=d;}
  return vec3(sqrt(d1),sqrt(d2),id);}
vec3 crBump(vec3 pos,vec3 n,float h){
  vec3 sx=dFdx(pos),sy=dFdy(pos);vec3 r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1);
  vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*n-grad);}
// 1 where a feature of the given period (bind metres) spans several pixels, 0 when it would alias.
float crLod(vec3 p,float period){float w=length(fwidth(p));return 1.-smoothstep(period*.18,period*.6,w);}
`;

const VERTEX_PARS = /* glsl */`
uniform vec4 crBox;
varying vec3 vCrP; varying vec3 vCrN; varying vec3 vCrF;
${FLOW}`;
const VERTEX_FLOW = /* glsl */`
{
  vec3 crFlow = crFlowAt(position, crBox);
#ifdef USE_SKINNING
  crFlow = (skinMatrix * vec4(crFlow, 0.)).xyz;
#endif
  vCrF = normalize((modelViewMatrix * vec4(crFlow, 0.)).xyz);
}
`;
const FRAGMENT_PARS = /* glsl */`
uniform vec4 crBox, crNose, crOath; uniform float crHound; uniform float crGrain; uniform float crWet; uniform float crLong; uniform float crSeed;
varying vec3 vCrP; varying vec3 vCrN; varying vec3 vCrF;
${NOISE}${FLOW}`;

// Albedo, roughness, metalness and bump. Runs after <metalnessmap_fragment>; diffuseColor already carries the
// slot tint, the relief atlas and the baked cavity colour.
const SURFACE = /* glsl */`
float crH = 0., crSheen = 0., crClear = 0.;
{
  vec3 p = vCrP; vec3 n = normalize(vCrN) * (gl_FrontFacing ? 1. : -1.); float up = n.y;
  float hgt = clamp((p.y - crBox.x) / max(crBox.y - crBox.x, .01), 0., 1.);
  // Stable in bind space and continuous across the primary and secondary slots.
  // Shift the coat and weathering fields per species, reusing their noise samples.
  float macro = crFbm(p * 1.7 + 3.1 + crSeed * 8.);
  float mid = crFbm(p * 8.3 * crGrain + crSeed * 19.);
#if CR_SURF == 0 || CR_SURF == 1 || CR_SURF == 3 || CR_SURF == 5
  // Paired flanks with broken bars along the ribs, fading at the belly and at range.
  float rib = dot(vec3(abs(p.x), p.y, p.z),vec3(5.,4.,11.+crSeed*17.))*crGrain;
  float bars = sin(rib + 3.*macro + .75*mid);
  float marking = smoothstep(.34,.87,bars+.45*mid)*smoothstep(.24,.68,hgt)*crLod(p,.13/crGrain);
  diffuseColor.rgb *= 1.-marking*mix(.15,.38,crSeed);
#endif
#if CR_SURF == 0 || CR_SURF == 1
  // fur / mane: clumped locks running with the coat, fine strands that fade before they alias,
  // dark roots between clumps, a darker spine, a paler belly and darker socks.
  // Projecting absolute positions onto each triangle's tangent causes UV-like
  // streaks on the muzzle and ears. Comb a continuous volume in bind space.
  vec3 F = crFlowAt(p, crBox);
  vec3 q = p - F * dot(p - vec3(0., .34, 0.), F) * crLong;
  q += vec3(.009*mid,.012*macro,.009*mid);
  float g = crGrain * (CR_SURF == 1 ? .7 : 1.);
  float clump = crNoise(q * 9. * g + 7.) * crLod(p, .1 / g);
  float lock_ = crNoise(q * 23. * g) * crLod(p, .045 / g);
  float strand = crNoise(q * 148. * g) * crLod(q, .008 / g);
  float body = (.8 + .2 * clump + .12 * lock_ + .16 * strand);
  float belly = (1. - smoothstep(-.75, .15, up)) * (1. - smoothstep(.35, .8, hgt));
  float spine = smoothstep(.55, .98, up);
  body *= mix(1., 1.42, belly) * mix(1., .78, spine) * (1. + .2 * macro);
  body *= mix(.66, 1., smoothstep(.03, .26, hgt));
  diffuseColor.rgb *= body;
  // warmer, paler tips where locks rise: hair is not one flat pigment
  // grizzled guard-hair tips: paler, warmer where locks lift, so even near-black coats show their lay
  float tip = smoothstep(.15, .85, clump * .5 + .5 + lock_ * .25 + strand * .2) * (1. - belly * .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 1.75, 1.5) + vec3(.022, .019, .015), tip * .5);
  roughnessFactor = clamp(.74 + .14 * (.5 - clump * .5) + .16 * strand, .6, .95);
  metalnessFactor = 0.;
  crH = clump * .6 + lock_ * .3 + strand * .18;
  #if CR_SURF == 0
    float pad = 1.-smoothstep(.76,1.12,length((p-crNose.xyz)*vec3(.8,1.2,1.))/crNose.w + .08*mid);
    float pores = crNoise(p*185.) * crLod(p,.007);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02,.015,.014)*(1.+pores*.45), pad);
    roughnessFactor = mix(roughnessFactor, .4+.075*pores, pad);
    crH = mix(crH, pores*.075, pad);
    // Bare lip, dark gums and the shaded crease behind the canines.
    float mouth = crHound * smoothstep(.61,.71,p.z) * (1.-smoothstep(.81,.84,p.z));
    float lip = mouth * (1.-smoothstep(.008,.019,abs(p.y-.857)+.003*mid));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.036,.011,.012)*(1.+.31*pores),lip);
    roughnessFactor = mix(roughnessFactor,.49,lip);
    crH *= 1.-lip;
  #endif
  crSheen = CR_SURF == 1 ? 1.25 : 1.;
#elif CR_SURF == 2
  // horn, claw, tooth: fibrous keratin with growth rings and a polished wear
  float fibre = crNoise(p * vec3(70., 9., 70.) * crGrain) * crLod(p, .02);
  float ring = sin(p.y * 90. * crGrain + mid * 3.) * .5 + .5;
  diffuseColor.rgb *= (.82 + .14 * fibre + .1 * ring + .1 * macro);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.12, .9), smoothstep(.2, .8, mid * .5 + .5) * .35);
  roughnessFactor = clamp(.34 + .14 * ring + .08 * fibre, .2, .7);
  metalnessFactor = 0.;
  crH = fibre * .3 + ring * .25;
  crClear = .5;
#elif CR_SURF == 3
  // scale: overlapping cells, dark seams, domed crowns that catch light, paler ventral scutes
  float lod = crLod(p, .09 / crGrain);
  vec3 c = crCell(p * vec3(1.15, 1., .8) * 12. * crGrain);
  float seam = 1. - smoothstep(.0, .16, c.y - c.x);
  float crown = 1. - smoothstep(.0, .62, c.x);
  float belly = (1. - smoothstep(-.6, .1, up)) * (1. - smoothstep(.3, .75, hgt));
  float tone = mix(1., (.5 + .65 * crown) * (1. - .5 * seam) * (.8 + .4 * c.z), lod);
  diffuseColor.rgb *= tone * (1. + .18 * macro) * mix(1., .8, smoothstep(.5, .95, up));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 1.7, 1.35) + vec3(.03, .025, .015), belly * .7);
  roughnessFactor = clamp(mix(.55, mix(.78, .3, crown) + .25 * seam, lod) + .08 * mid, .22, .9);
  metalnessFactor = 0.;
  crH = (crown * .8 - seam * .6) * lod + mid * .2;
  crClear = .7 * (.3 + .7 * lod);
#elif CR_SURF == 4
  // wing membrane: stretched hide with branching veins, light shows through from behind
  float vein = 1. - smoothstep(.0, .08, abs(crNoise(p * vec3(3., 9., 3.) * crGrain + mid * .4)));
  float vein2 = 1. - smoothstep(.0, .05, abs(crNoise(p * vec3(9., 22., 9.) * crGrain))) ;
  diffuseColor.rgb *= (.9 + .2 * macro + .1 * mid) * (1. - .35 * vein - .15 * vein2 * crLod(p, .02));
  roughnessFactor = clamp(.58 + .12 * mid - .1 * vein, .4, .85);
  metalnessFactor = 0.;
  crH = vein * .8 + vein2 * .3 + mid * .2;
  crSheen = .35;
#elif CR_SURF == 5
  // chitin: lacquered plates with dark sutures, pitted and hair-flecked, a thin-film sheen at grazing
  vec3 c = crCell(p * 6.5 * crGrain);
  float suture = (1. - smoothstep(.0, .09, c.y - c.x)) * crLod(p, .12 / crGrain);
  float pits = smoothstep(.55, .9, crNoise(p * 160. * crGrain)) * crLod(p, .012);
  diffuseColor.rgb = max(diffuseColor.rgb, vec3(.012, .011, .012));
  diffuseColor.rgb *= (.85 + .35 * c.z + .2 * macro) * (1. - .5 * suture) * (1. - .3 * pits);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.6, 1.25, .8), smoothstep(.2, .9, mid * .5 + .5) * .3 * (1. - suture));
  roughnessFactor = clamp(.2 + .35 * suture + .25 * pits + .08 * mid, .12, .8);
  metalnessFactor = 0.;
  crH = (1. - c.x) * .6 - suture * .9 - pits * .3;
  crClear = 1.;
#elif CR_SURF == 6
  // stone: mottled mineral, strata, hairline cracks, glinting flecks, dust settled on top faces
  float m2 = crFbm(p * 9. + 5.);
  float crack = pow(max(0., 1. - abs(crNoise(p * vec3(5., 7., 5.)))), 14.) * crLod(p, .06);
  float crack2 = pow(max(0., 1. - abs(crNoise(p * 17. + 2.))), 18.) * crLod(p, .02);
  float strata = sin(p.y * 24. + macro * 5. + m2) * .5 + .5;
  float fleck = smoothstep(.78, .96, crNoise(p * 95.)) * crLod(p, .01);
  float tone = (.74 + .34 * (macro * .5 + .5) + .14 * m2 + .08 * strata) * (1. - .65 * crack - .4 * crack2);
  diffuseColor.rgb *= tone;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, 1.03, .86), smoothstep(-.3, .7, macro) * .5);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.84, .92, 1.08), (1. - smoothstep(-.6, .2, m2)) * .35);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + .012, smoothstep(.55, .95, up) * .4);
  diffuseColor.rgb += fleck * .05;
  roughnessFactor = clamp(roughnessFactor * .25 + .66 + .14 * m2 + .1 * crack - .4 * fleck, .3, .97);
  metalnessFactor = fleck * .35;
  crH = m2 * .7 + strata * .2 - crack * 1.4 - crack2 * .6;
#elif CR_SURF == 7 || CR_SURF == 14
  // crystal: clear body with milky veils and fracture planes (facets and inner light below)
  float veil = smoothstep(-.4, .8, crFbm(p * 6. + 1.3));
  float frac = pow(max(0., 1. - abs(crNoise(p * 9.))), 16.);
  diffuseColor.rgb *= .55 + .45 * veil + .4 * frac;
  roughnessFactor = clamp(.08 + .2 * veil, .05, .4);
  metalnessFactor = 0.;
  crH = frac * .6;
  crClear = 1.;
#elif CR_SURF == 8
  // bark: deep vertical furrows between corky plates, pale lichen, moss in the up-facing grooves
  vec3 bq = p * vec3(6.5, .8, 6.5) * crGrain + vec3(0., crNoise(p * 2.5) * 1.6, 0.);
  float r = crNoise(bq);
  float furrow = 1. - smoothstep(.0, .22, abs(r));
  float plate = crNoise(p * vec3(16., 4., 16.) * crGrain);
  float fine = crNoise(p * vec3(60., 14., 60.) * crGrain) * crLod(p, .02);
  diffuseColor.rgb *= mix(.95 + .2 * plate + .1 * fine + .15 * macro, .32, furrow);
  float lichen = smoothstep(.45, .7, crNoise(p * 4.2 + 11.)) * (1. - furrow);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .21, .15) * (.8 + .4 * fine), lichen * .55);
  float moss = furrow * smoothstep(-.1, .6, up) * smoothstep(-.2, .5, macro);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .065, .018) * (.7 + .6 * plate), moss * .8);
  roughnessFactor = clamp(.8 + .12 * furrow + .06 * fine, .6, 1.);
  metalnessFactor = 0.;
  crH = -furrow * 1.5 + plate * .45 + fine * .2;
  crSheen = moss * .8;
#elif CR_SURF == 9
  // moss and leaf litter: clumped, fuzzy, varied greens
  float clump = crNoise(p * 30. * crGrain), tuft = crNoise(p * 120. * crGrain) * crLod(p, .01);
  diffuseColor.rgb *= .7 + .3 * clump + .15 * tuft + .2 * macro;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.15, .6), smoothstep(-.2, .8, mid) * .45);
  roughnessFactor = .9; metalnessFactor = 0.;
  crH = clump * .6 + tuft * .3;
  crSheen = 1.;
#elif CR_SURF == 10
  // painted plate: chipped at worn patches to bare steel, grime streaked down from the joints
  float wear = crFbm(p * 5.2 + 2.) + .3 * crNoise(p * 34.);
  float chip = smoothstep(.36, .48, wear) * crLod(p, .015);
  float streak = crNoise(p * vec3(38., 2.2, 38.));
  float grime = smoothstep(.1, .9, streak * .5 + .5) * (.5 + .5 * (1. - smoothstep(.1, .7, hgt)));
  float scratch = (1. - smoothstep(.0, .04, abs(crNoise(p * vec3(4., 60., 4.))))) * crLod(p, .01) * smoothstep(.2, .6, macro);
  vec3 paint = diffuseColor.rgb * (.92 + .14 * macro) * (1. - .28 * grime);
  vec3 bare = vec3(.5, .5, .52) * (.85 + .25 * crNoise(p * 220.));
  diffuseColor.rgb = mix(mix(paint, bare, chip), bare * 1.1, scratch * .6);
  metalnessFactor = mix(.0, .92, max(chip, scratch * .6));
  roughnessFactor = clamp(mix(.42 + .2 * grime, .28, chip), .2, .85);
  crH = -chip * .7 + streak * .08 - scratch * .2;
  crClear = .6 * (1. - chip);
#elif CR_SURF == 11
  // gunmetal: blued, brushed, oil-dark in the hollows
  float brush = crNoise(p * vec3(14., 420., 14.)) * crLod(p, .006);
  diffuseColor.rgb = max(diffuseColor.rgb, vec3(.035, .038, .045)) * (1.25 + .25 * brush + .25 * macro);
  metalnessFactor = .85;
  roughnessFactor = clamp(.34 + .12 * brush + .12 * mid, .18, .7);
  crH = brush * .15 + mid * .2;
#elif CR_SURF == 12
  // brass trim: polished high points, tarnish and verdigris in the low ones
  float tarnish = smoothstep(.1, .8, mid * .5 + macro * .5);
  float verd = smoothstep(.6, .85, crNoise(p * 25. + 4.)) * tarnish;
  diffuseColor.rgb *= (1. - .45 * tarnish);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .2, .15), verd * .7);
  metalnessFactor = 1. - verd * .8;
  roughnessFactor = clamp(.24 + .32 * tarnish + .3 * verd, .14, .85);
  crH = mid * .2 - verd * .3;
#elif CR_SURF == 13
  // cloth: vertical drape folds, a coarse weave, the hem dragged dark and frayed
  float folds = crNoise(p * vec3(7., 1.1, 7.));
  float weave = sin(p.x * 700. + p.z * 700.) * sin(p.y * 700.) * crLod(p, .004);
  float hem = smoothstep(.0, .42, hgt);
  diffuseColor.rgb *= (.78 + .28 * (folds * .5 + .5) + .06 * weave + .12 * macro) * mix(.5, 1., hem);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.9, .95, 1.12), (1. - smoothstep(-.6, .2, macro)) * .3);
  roughnessFactor = clamp(.86 + .08 * weave, .7, 1.);
  metalnessFactor = 0.;
  crH = folds * .9 + weave * .1;
  crSheen = .9;
#endif
#if CR_SURF != 14
  // Retain mud around the lower limbs, with rain collecting first on
  // upward-facing ridges. Evaluate in bind space to follow joint rotation.
  float grit=(1.-smoothstep(.012,.22,hgt+.048*mid))*(.54+.32*macro);
  float film=clamp(crWet*(.48+.52*up+.31*mid),0.,1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.064,.038,.017),grit*.55);
  diffuseColor.rgb*=1.-.26*film;
  roughnessFactor=mix(roughnessFactor,.185,.69*film);
  crSheen*=1.-.53*film;
  // Subtle Oath realm weathering: scorch/rime/verdigris micro-crack sheen modulated by Oath palette.
  if (crOath.w > .001) {
    float wCrack = pow(max(0., 1. - abs(crNoise(p * 11.5 * crGrain + crSeed * 13.))), 12.) * crLod(p, .05 / crGrain);
    float wRime = smoothstep(.32, .84, up * .55 + macro * .45 + .18 * mid) * smoothstep(.22, .85, hgt);
    float wMask = clamp(wCrack * .78 + wRime * .28, 0., 1.) * crOath.w;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .65, crOath.rgb, .62), wMask * .46);
    roughnessFactor = mix(roughnessFactor, .28, wCrack * crOath.w * .55);
    crClear = max(crClear, wCrack * crOath.w * .52);
    crH -= wCrack * crOath.w * .42;
  }
#endif
}
`;

const NORMAL = /* glsl */`
#if CR_SURF == 7 || CR_SURF == 14
  { vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(facet, normal) < 0.) facet = -facet;
    normal = normalize(mix(normal, facet, .7)); }
#endif
  normal = crBump(-vViewPosition, normal, crH * .0022 / crGrain);
`;

// Secondary lobes after the analytic lights. Strand highlights and fuzz on fur, a coat glint on scale, horn and
// chitin, light through membranes, inner light in crystal. All are fractions of the existing light, so the
// bloom input stays well under the post chain's cap.
const LOBES = /* glsl */`
{
  vec3 crV = normalize(vViewPosition);
  float crNV = clamp(dot(normal, crV), 0., 1.);
  float crFres = pow(1. - crNV, 3.);
#if NUM_DIR_LIGHTS > 0
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    vec3 L = directionalLights[i].direction, Hh = normalize(L + crV), lc = directionalLights[i].color;
    float nl = dot(normal, L);
  #if CR_SURF == 0 || CR_SURF == 1
    vec3 T = vCrF - normal * dot(vCrF, normal);
    if (dot(T, T) > 1e-8) {
      T = normalize(T);
      vec3 T2 = normalize(T + normal * .25);
      float d1 = dot(T, Hh), d2 = dot(T2, Hh);
      float s1 = pow(sqrt(max(0., 1. - d1 * d1)), 60.), s2 = pow(sqrt(max(0., 1. - d2 * d2)), 14.);
      float wrap = clamp(nl * .7 + .3, 0., 1.);
      reflectedLight.directSpecular += lc * (s1 * .03 * (diffuseColor.rgb * 4. + .1) + s2 * .3 * diffuseColor.rgb) * wrap;
    }
    // fuzz: coat edges glow with the light that scatters through the tips
    reflectedLight.directDiffuse += lc * (diffuseColor.rgb * 1.15 + vec3(.02, .018, .015)) * crFres * clamp(nl + .28, 0., 1.) * .44 * crSheen;
  #elif CR_SURF == 4
    reflectedLight.directDiffuse += lc * diffuseColor.rgb * vec3(1.25, .9, .75) * clamp(-nl, 0., 1.) * .52;
  #elif CR_SURF == 8 || CR_SURF == 9 || CR_SURF == 13
    reflectedLight.directDiffuse += lc * diffuseColor.rgb * crFres * clamp(nl + .5, 0., 1.) * .56 * crSheen;
  #endif
  #if CR_SURF == 2 || CR_SURF == 3 || CR_SURF == 5 || CR_SURF == 7 || CR_SURF == 10 || CR_SURF == 14
    // thin coat glint (keratin, scale wax, chitin lacquer, crystal, paint) over the base lobe
    float coat = pow(clamp(dot(normal, Hh), 0., 1.), 44.) * clamp(nl, 0., 1.) * (.06 + .94 * pow(1. - clamp(dot(crV, Hh), 0., 1.), 5.) + .28);
    vec3 film = vec3(1.);
    #if CR_SURF == 5 || CR_SURF == 3
      film = .6 + .4 * cos(6.2832 * (crNV * 1.3 + vec3(0., .33, .67)));
    #endif
    reflectedLight.directSpecular += lc * film * coat * crClear * .34;
  #endif
  }
#endif
#if defined( RE_IndirectDiffuse )
  // grazing sky reflection: a silhouette-defining sheen that does not depend on albedo, so near-black coats,
  // lacquered chitin and wet scale keep their outline against dark ground
  {
    float k = 0.;
  #if CR_SURF == 0 || CR_SURF == 1
    k = .24;
  #elif CR_SURF == 3 || CR_SURF == 2
    k = .30;
  #elif CR_SURF == 5
    k = .40;
  #elif CR_SURF == 10 || CR_SURF == 11 || CR_SURF == 4
    k = .18;
  #elif CR_SURF == 6 || CR_SURF == 8 || CR_SURF == 13
    k = .12;
  #endif
    reflectedLight.indirectSpecular += irradiance * pow(1. - crNV, 3.6) * k;
  }
  #if CR_SURF == 0 || CR_SURF == 1 || CR_SURF == 9 || CR_SURF == 13
    reflectedLight.indirectDiffuse += irradiance * (diffuseColor.rgb + vec3(.012)) * crFres * .68 * crSheen;
  #endif
#endif
}
`;

const EMISSIVE = /* glsl */`
#if CR_SURF == 7
  // light held inside the crystal, strongest face-on and in the veils; well under the bloom cap
  totalEmissiveRadiance += diffuseColor.rgb * (.18 + .3 * pow(clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.));
#elif CR_SURF == 14
  {
    // Broad luminous bodies: a hotter rim, a cooler, turbulent core, so the form survives tone mapping
    // instead of clipping to a flat white disc.
    float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.);
    float swirl = crFbm(vCrP * 4.5) * .5 + .5;
    float band = sin(vCrP.y * 18. + swirl * 6.) * .5 + .5;
    totalEmissiveRadiance *= (.28 + .5 * swirl + .2 * band) * (.45 + .9 * pow(1. - nv, 1.5));
  }
#endif
`;

// Bind-space centre and radius of the hairless nose pad on the forge rigs.
const nose = {
  hound: [0, .888, .845, .032], stag: [0, 1.4, .915, .045], boar: [0, .53, 1.022, .064],
};
// Oath weathering accent tints (scorch, rime, verdigris, salt, amethyst dust, sap, tarnish, ash).
const OATH_WEATHER = {
  'oath-01': '#b84214', 'oath-02': '#9ad6f4', 'oath-03': '#4c9486', 'oath-04': '#4ab6c4', 'oath-05': '#8e5ad0',
  'oath-06': '#c8b698', 'oath-07': '#84a83a', 'oath-08': '#6c9c2c', 'oath-09': '#d8b458', 'oath-10': '#6854b8',
  'oath-11': '#4c3a6e', 'oath-12': '#9a1c28', 'oath-13': '#c4b0dc', 'oath-14': '#b8944a', 'oath-15': '#9c6430',
};
const _oathCol = new Color();
const installed = new WeakSet();

/**
 * Give a creature material its family surface. Chains any existing onBeforeCompile (rim, finishes).
 * @param material a MeshStandardMaterial from a creature GLB or a socketed ornament
 * @param surface one of SURFACES
 * @param opts.grain feature density multiplier; opts.box [minY, maxY] of the bind-space body
 */
export function withCreatureSkin(material, surface, { grain = 1, box = [0, 1], long = .82, creature, wet: optsWet = { value:0 } } = {}) {
  const index = SURFACES.indexOf(surface);
  if (!material || index < 0 || installed.has(material)) return material;
  installed.add(material);
  let hash = 2166136261;
  for (const c of creature?.id ?? '') hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  const oathHex = OATH_WEATHER[creature?.oath] ?? creature?.tint?.accent ?? creature?.tint?.glow ?? null;
  const oathVec = oathHex ? (_oathCol.set(oathHex), new Vector4(_oathCol.r, _oathCol.g, _oathCol.b, .36)) : new Vector4(0, 0, 0, 0);
  // Keep material-dependent values out of the shader source. A stag and a
  // hound must share the fur program without inheriting the first coat length.
  const uniforms = { crSeed: { value: (hash >>> 0) / 4294967296 }, crLong: { value: long },
    crWet: optsWet, crOath: { value: oathVec },
    crHound: { value: creature?.archetype === 'hound' ? 1 : 0 },
    crNose: { value: new Vector4(...(nose[creature?.archetype] ?? [0,0,0,.001])) },
    crBox: { value: new Vector4(box[0], box[1], 0, 0) }, crGrain: { value: grain } };
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (shader.fragmentShader.includes('uniform float crGrain;')) return;
    Object.assign(shader.uniforms, uniforms);
    const defines = `#define CR_SURF ${index}\n`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `${defines}#include <common>
${VERTEX_PARS}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n${VERTEX_FLOW}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrP = position; vCrN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${defines}#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${SURFACE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${EMISSIVE}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LOBES}`);
  };
  material.customProgramCacheKey = () => `${key ? key() : ''}|cr2-${surface}`;
  material.userData.creatureSurface = surface;
  material.needsUpdate = true;
  return material;
}

/** Bind-space vertical extent of a creature body, for the belly/back and sock gradients. */
export function bodyBox(meshes) {
  const box = new Box3();
  for (const mesh of meshes) {
    const g = mesh.geometry;
    if (!g?.attributes?.position) continue;
    if (!g.boundingBox) g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  return box.isEmpty() ? [0, 1] : [box.min.y, box.max.y];
}
