// Bounded presentation controls, plus the per-realm mood: sky, sun, air and colour grade.
// Each realm's mood is derived from its Oath palette (shared/oaths.js) so the fifteen realms read apart at a
// glance without replacing any authored material colour.
export function cinematicProfile(quality = {}) {
  const high = quality.name === 'high' || quality.name === 'ultra';
  return {
    ao: Boolean(quality.ssao && high), aoScale: quality.name === 'ultra' ? .75 : .5,
    aoSamples: quality.name === 'ultra' ? 16 : 8, aoIntensity: .65,
    // Ray steps of the light shafts, and the depth-based motion blur. Both read the resolved scene depth.
    shafts: quality.ssao && high ? (quality.name === 'ultra' ? 28 : 18) : 0, motionBlur: Boolean(quality.ssao && high),
    // Samples of the disc that softens the far distance (depthOfField.js); core/quality.js says which tiers have it.
    focus: quality.ssao && high ? quality.depthOfField ?? 0 : 0,
    bloom: Boolean(quality.bloom), bloomStrength: .26, bloomRadius: .12, bloomThreshold: 1.9,
    contrast: 1.025, saturation: .98, vignette: .08,
    practicalLights: quality.name === 'low' ? 2 : quality.name === 'medium' ? 4 : 6,
  };
}

/**
 * Realm moods, keyed by biome. Colours are sRGB hex.
 *   horizon   daylight fog / sky-horizon colour (aerial perspective)
 *   zenith    multiplier on the Preetham dome (sky hue identity)
 *   glow      halo colour around the sun disc
 *   sun       tint on the sun's own colour; az = azimuth of the solar arc (rad), alt = noon altitude (rad)
 *   sky/ground hemisphere ambient colours
 *   fog       density multiplier on top of the realm's Biome Triad air
 *   shadow/light  display-space split tone; sat, contrast (0..1 S-curve mix), vignette, exposure
 */
export const REALM_MOOD = Object.freeze({
  volcanic:   { horizon: '#a8735a', zenith: [1.0, .78, .64], glow: '#ff9a50', sun: '#ffb47a', az: 2.4, alt: .62, sky: '#b4988a', ground: '#563022', fog: 1.22, shadow: '#2c120c', light: '#ffd0a0', sat: 1.06, contrast: .4, vignette: .3, exposure: 1.02 },
  glacial:    { horizon: '#c2d6e4', zenith: [.86, .96, 1.12], glow: '#ffe6c8', sun: '#fff0dc', az: -2.2, alt: .48, sky: '#a4c4ea', ground: '#6e8296', fog: 1.0, shadow: '#0c1a30', light: '#f2f6ff', sat: .94, contrast: .34, vignette: .24, exposure: .94 },
  alpine:     { horizon: '#a9b6c9', zenith: [.84, .92, 1.14], glow: '#ffd8b0', sun: '#ffe2c4', az: 1.1, alt: .66, sky: '#98acd0', ground: '#4a4a3e', fog: 1.0, shadow: '#121a32', light: '#fff0dc', sat: 1.0, contrast: .4, vignette: .28, exposure: 1.0 },
  coast:      { horizon: '#d9c6a6', zenith: [.78, .96, 1.14], glow: '#ffc88c', sun: '#ffcf98', az: -1.0, alt: .6, sky: '#8db6d2', ground: '#6a5838', fog: 1.0, shadow: '#0e2232', light: '#ffe6c0', sat: 1.08, contrast: .4, vignette: .28, exposure: 1.0 },
  canyon:     { horizon: '#d6b08a', zenith: [1.0, .9, 1.02], glow: '#ffb070', sun: '#ffc286', az: 2.0, alt: .6, sky: '#bca6b8', ground: '#6a4428', fog: 1.0, shadow: '#26162e', light: '#ffdcb4', sat: 1.08, contrast: .44, vignette: .3, exposure: 1.0 },
  cliffs:     { horizon: '#ccd9e2', zenith: [.88, .97, 1.1], glow: '#ffe2c0', sun: '#fff0d8', az: -2.6, alt: .7, sky: '#b4cae0', ground: '#7a6a50', fog: .95, shadow: '#182030', light: '#fff4e2', sat: 1.02, contrast: .34, vignette: .24, exposure: .98 },
  forest:     { horizon: '#b4c49c', zenith: [.9, 1.0, 1.0], glow: '#ffd890', sun: '#ffd894', az: .4, alt: .62, sky: '#a4bc9c', ground: '#3a3018', fog: 1.2, shadow: '#0e1e12', light: '#fff0b8', sat: 1.08, contrast: .42, vignette: .32, exposure: 1.0 },
  marsh:      { horizon: '#a6ae8c', zenith: [.92, 1.0, .86], glow: '#e8ec9c', sun: '#ecea9e', az: -.4, alt: .56, sky: '#98a886', ground: '#2a2a16', fog: 1.3, shadow: '#121a0a', light: '#f0f4c0', sat: .96, contrast: .4, vignette: .36, exposure: .98 },
  meadow:     { horizon: '#eed8b4', zenith: [.86, .95, 1.1], glow: '#ffd49a', sun: '#ffd8a2', az: -1.6, alt: .64, sky: '#b4cceb', ground: '#6a5836', fog: .95, shadow: '#1e2638', light: '#fff2d2', sat: 1.06, contrast: .36, vignette: .26, exposure: .98 },
  highland:   { horizon: '#a8a2c6', zenith: [.86, .84, 1.16], glow: '#ffd2c4', sun: '#ffe0d2', az: 2.8, alt: .58, sky: '#a6a6d6', ground: '#3e3e48', fog: 1.05, shadow: '#181438', light: '#f0e8ff', sat: 1.0, contrast: .44, vignette: .32, exposure: 1.0 },
  badlands:   { horizon: '#a69690', zenith: [.92, .86, .96], glow: '#ffb894', sun: '#ffc8a0', az: 1.6, alt: .5, sky: '#968ea0', ground: '#3a2e28', fog: 1.1, shadow: '#140c1c', light: '#ffe6d6', sat: .86, contrast: .5, vignette: .4, exposure: .94 },
  crimson:    { horizon: '#d29c9a', zenith: [1.05, .84, .9], glow: '#ff9c84', sun: '#ffb492', az: -2.8, alt: .56, sky: '#bc9cae', ground: '#4a1e1e', fog: 1.1, shadow: '#2a0a14', light: '#ffe0cc', sat: 1.04, contrast: .46, vignette: .36, exposure: .98 },
  terraces:   { horizon: '#dcc6d6', zenith: [.95, .88, 1.1], glow: '#ffc8b0', sun: '#ffd2b4', az: .9, alt: .62, sky: '#bcaed6', ground: '#5a4a3e', fog: 1.0, shadow: '#20143a', light: '#fff0e0', sat: 1.06, contrast: .4, vignette: .28, exposure: .98 },
  plateau:    { horizon: '#e4cc9c', zenith: [.9, .95, 1.06], glow: '#ffbc74', sun: '#ffca7c', az: -.8, alt: .58, sky: '#acbecf', ground: '#6a4e2e', fog: 1.0, shadow: '#12242a', light: '#ffe8c0', sat: 1.05, contrast: .42, vignette: .3, exposure: 1.0 },
  industrial: { horizon: '#ae9e8e', zenith: [.95, .9, .86], glow: '#ffae60', sun: '#ffba6c', az: 2.2, alt: .54, sky: '#9e9ea8', ground: '#3a2e26', fog: 1.25, shadow: '#121820', light: '#ffd8a8', sat: .92, contrast: .5, vignette: .36, exposure: .98 },
});
const NEUTRAL_MOOD = REALM_MOOD.meadow;

/** Hex '#rrggbb' -> [r,g,b] in 0..1, unconverted (sRGB components). */
export function hexRGB(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

/** The mood of a realm biome; unknown biomes get a neutral daylight mood. */
export function realmMood(biome) { return REALM_MOOD[biome] ?? NEUTRAL_MOOD; }

/**
 * Display-referred finishing grade, run after tone mapping (OutputPass): a filmic S-curve, saturation,
 * split toning toward the realm's shadow / light colours, a tinted vignette and a sub-LSB dither that keeps
 * sky gradients from banding. One texture fetch and a handful of ALU ops: cheap enough for the low tier.
 */
export const CinematicGrade = {
  uniforms: {
    tDiffuse: { value: null }, contrast: { value: .38 }, saturation: { value: 1.0 }, vignette: { value: .28 },
    shadowTint: { value: [.12, .14, .2] }, lightTint: { value: [1, .96, .9] }, split: { value: .55 }, time: { value: 0 },
    // Written by lens.js: how far the corners close in over the realm's own vignette, and how near a fire or under a roof one stands.
    corner: { value: .1 }, hearth: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float contrast, saturation, vignette, split, time, corner, hearth; uniform vec3 shadowTint, lightTint; varying vec2 vUv;
  void main(){
    vec4 tex=texture2D(tDiffuse,vUv); vec3 c=clamp(tex.rgb,0.,1.);
    c=mix(c,c*c*(3.-2.*c),contrast);
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,saturation);
    vec3 st=shadowTint-dot(shadowTint,vec3(.3333)); float sh=(1.-l)*(1.-l);
    c+=st*sh*split*.45;
    vec3 lt=lightTint/max(dot(lightTint,vec3(.3333)),1e-3);
    c*=mix(vec3(1.),lt,l*l*split*.6);
    // All four corners alike, whatever the window's shape; the middle of each side much less. A light or a warning mark
    // out there keeps most of its brightness, and the middle of the picture is left warm.
    vec2 p=vUv*2.-1.; float edge=smoothstep(.45,1.9,dot(p,p)); l=dot(c,vec3(.2126,.7152,.0722));
    float shade=edge*min(.8,vignette+corner)*(1.-.6*smoothstep(.45,.9,max(c.r,max(c.g,c.b))));
    c=mix(c,c*(.34+shadowTint*.7),shade);
    c*=1.+(1.-edge)*(.02+.07*hearth)*vec3(1.,.55,-.2);
    c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
    gl_FragColor=vec4(c,1.);}`,
};
