// Bounded presentation controls, plus the per-realm mood: sky, sun, air and colour grade.
// Each realm's mood is derived from its Oath palette (shared/oaths.js) so the fifteen realms read apart at a
// glance without replacing any authored material colour. The actors keep the full strength of their own colours.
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
 *   pair      the two hues (degrees) everything in the realm is a shade of: the one that leads, and its opposite.
 *             Every colour below belongs to one of them (cinematic-profile.test.mjs checks); light takes one, shade the other
 *   horizon   daylight fog / sky-horizon colour: what the farthest land ends in, the lightest of the air
 *   haze      the nearer air, deeper and in the shade's hue, so each ridge is lighter than the one before it (aerial.js)
 *   zenith    multiplier on the Preetham dome (sky hue identity)
 *   glow      halo colour around the sun disc
 *   sun       tint on the sun's own colour; az = azimuth of the solar arc (rad), alt = noon altitude (rad)
 *   sky/ground hemisphere ambient colours
 *   fog       density multiplier on top of the realm's Biome Triad air
 *   shadow/light  display-space split tone; sat, contrast (0..1 S-curve mix), vignette, exposure
 */
export const REALM_MOOD = Object.freeze({
  volcanic:   { pair: [18, 210], horizon: '#b47a5e', haze: '#5c6c80', zenith: [1.0, .78, .64], glow: '#ff9a50', sun: '#ffb47a', az: 2.4, alt: .56, sky: '#98a0b2', ground: '#563022', fog: 1.22, shadow: '#101c2c', light: '#ffd0a0', sat: 1.06, contrast: .4, vignette: .3, exposure: 1.02 },
  glacial:    { pair: [210, 32], horizon: '#c2d6e4', haze: '#7da6cf', zenith: [.86, .96, 1.12], glow: '#ffd8a8', sun: '#ffe9cc', az: -2.2, alt: .44, sky: '#a4c4ea', ground: '#6e8296', fog: 1.0, shadow: '#0c1a30', light: '#fff4e4', sat: .98, contrast: .34, vignette: .24, exposure: .94 },
  alpine:     { pair: [217, 30], horizon: '#b4c4da', haze: '#6f8fc0', zenith: [.84, .92, 1.14], glow: '#ffcf9e', sun: '#ffdcb8', az: 1.1, alt: .58, sky: '#98acd0', ground: '#4a4238', fog: 1.0, shadow: '#121a32', light: '#fff0dc', sat: 1.02, contrast: .4, vignette: .28, exposure: 1.0 },
  coast:      { pair: [195, 26], horizon: '#ecc8ae', haze: '#79b2c8', zenith: [.78, .96, 1.14], glow: '#ffb888', sun: '#ffc896', az: -1.0, alt: .54, sky: '#86b8d2', ground: '#6a5238', fog: 1.0, shadow: '#0c2431', light: '#ffe4c8', sat: 1.08, contrast: .4, vignette: .28, exposure: 1.0 },
  canyon:     { pair: [28, 252], horizon: '#dcb490', haze: '#8d85b8', zenith: [1.0, .9, 1.02], glow: '#ffb070', sun: '#ffc286', az: 2.0, alt: .54, sky: '#aca8ca', ground: '#6a4428', fog: 1.0, shadow: '#1e1838', light: '#ffdcb4', sat: 1.08, contrast: .44, vignette: .3, exposure: 1.0 },
  cliffs:     { pair: [208, 36], horizon: '#ccd9e2', haze: '#8aaed0', zenith: [.88, .97, 1.1], glow: '#ffdcb0', sun: '#ffecd0', az: -2.6, alt: .6, sky: '#b0c8e2', ground: '#7a6a50', fog: .95, shadow: '#14202f', light: '#fff2dc', sat: 1.02, contrast: .34, vignette: .24, exposure: .98 },
  forest:     { pair: [166, 32], horizon: '#b8d2c8', haze: '#78a995', zenith: [.9, 1.0, 1.02], glow: '#ffcc88', sun: '#ffce92', az: .4, alt: .54, sky: '#9cbcae', ground: '#3a2c18', fog: 1.2, shadow: '#0c2019', light: '#ffe8c6', sat: 1.06, contrast: .42, vignette: .32, exposure: 1.0 },
  marsh:      { pair: [72, 252], horizon: '#b0b88e', haze: '#77759a', zenith: [.92, 1.0, .86], glow: '#e8ec9c', sun: '#f0ea9e', az: -.4, alt: .5, sky: '#a2aa88', ground: '#2c2a16', fog: 1.3, shadow: '#17132c', light: '#f4f4c0', sat: 1.0, contrast: .4, vignette: .36, exposure: .98 },
  meadow:     { pair: [36, 214], horizon: '#eed8b4', haze: '#98b2d6', zenith: [.86, .95, 1.1], glow: '#ffd49a', sun: '#ffd8a2', az: -1.6, alt: .56, sky: '#b4cceb', ground: '#6a5836', fog: .95, shadow: '#1a2640', light: '#fff2d2', sat: 1.06, contrast: .36, vignette: .26, exposure: .98 },
  highland:   { pair: [244, 30], horizon: '#b4b0d2', haze: '#7f80bc', zenith: [.86, .84, 1.16], glow: '#ffd4ae', sun: '#ffe0c4', az: 2.8, alt: .52, sky: '#a6a6d6', ground: '#3e3e48', fog: 1.05, shadow: '#181438', light: '#fff0e0', sat: 1.02, contrast: .44, vignette: .32, exposure: 1.0 },
  badlands:   { pair: [254, 26], horizon: '#b89e8e', haze: '#78728f', zenith: [.92, .86, .96], glow: '#ffb480', sun: '#ffc898', az: 1.6, alt: .46, sky: '#928ea8', ground: '#3a2e28', fog: 1.1, shadow: '#120e22', light: '#ffe6d2', sat: .9, contrast: .5, vignette: .4, exposure: .94 },
  crimson:    { pair: [358, 212], horizon: '#d89c98', haze: '#7c8ba8', zenith: [1.05, .84, .9], glow: '#ff9c84', sun: '#ffb492', az: -2.8, alt: .5, sky: '#a8b0c6', ground: '#4a1e1e', fog: 1.1, shadow: '#0f1b2d', light: '#ffdcd0', sat: 1.06, contrast: .46, vignette: .36, exposure: .98 },
  terraces:   { pair: [10, 190], horizon: '#efcac6', haze: '#82b4be', zenith: [.95, .9, 1.08], glow: '#ffbeaa', sun: '#ffceb6', az: .9, alt: .54, sky: '#a6c6d0', ground: '#5a463e', fog: 1.0, shadow: '#0f2730', light: '#ffece2', sat: 1.06, contrast: .4, vignette: .28, exposure: .98 },
  plateau:    { pair: [36, 199], horizon: '#e8cea0', haze: '#8cb0c0', zenith: [.9, .95, 1.06], glow: '#ffbc74', sun: '#ffca7c', az: -.8, alt: .52, sky: '#a8c0cf', ground: '#6a4e2e', fog: 1.0, shadow: '#10262e', light: '#ffe8c0', sat: 1.05, contrast: .42, vignette: .3, exposure: 1.0 },
  industrial: { pair: [30, 214], horizon: '#b8a088', haze: '#6c7e98', zenith: [.95, .9, .86], glow: '#ffae60', sun: '#ffba6c', az: 2.2, alt: .48, sky: '#94a2b8', ground: '#3a2e26', fog: 1.25, shadow: '#101a28', light: '#ffd8a8', sat: .96, contrast: .5, vignette: .36, exposure: .98 },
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
