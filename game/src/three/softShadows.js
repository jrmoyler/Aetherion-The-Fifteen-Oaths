// Penumbrae for the key light, by patching three's own getShadow once.
//
//   PCF map (medium, high)  hardware 2x2 compares on a turned Vogel disc: 5 of them on a 1024 map, 12 on a larger one.
//   Raw depth map (ultra)   percentage-closer soft shadows: find what stands in the light, then widen the filter with its
//                           distance, so a shadow is crisp at the foot of a post and soft where the crown's shade falls.
//
// A wide filter on sloping ground shades itself unless each tap is compared with the ground *at that tap*, so the caller
// hands over the receiver's own plane (`shadowPlane`, depth per map unit); see world-lights.js.
import { BasicShadowMap, PCFShadowMap, ShaderChunk } from 'three';

/** Penumbra width per metre between caster and ground. The sun's true .0093 looks hard at this scale; hazy sun is wider. */
export const SUN_SPREAD = .02;
/** The filter stops growing at this share of the map's depth range (26 m on the near map). */
export const FURTHEST_BLOCKER = .065;

/** Contact hardening reads depth itself, so it needs a map without a hardware compare. Handhelds stay with PCF. */
export const contactShadows = (quality) => Boolean(quality?.shadows && quality.softShadows && !quality.handheld);
export const shadowMapType = (quality) => contactShadows(quality) ? BasicShadowMap : PCFShadowMap;

/**
 * What `shadow.radius` means. PCF: texels. Contact hardening: map units of penumbra per unit of map depth, from the
 * ortho camera's own size, so the near and the wide map agree on how soft a given shadow is.
 */
export function shadowRadius(quality, camera, wide = false) {
  if (contactShadows(quality)) return (camera.far - camera.near) * SUN_SPREAD / (camera.right - camera.left);
  return quality?.shadowFilter === 'high' ? (wide ? 1.35 : 2.4) : 1;
}

const NOISE = /* glsl */`
float softNoise( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }
vec2 softDisc( int i, float count, float turn ) {
  float a = float( i ) * 2.399963229728653 + turn;
  return vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + .5 ) / count );
}`;
const PCF = /* glsl */`
        vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
        float radius = shadowRadius * texelSize.x, turn = softNoise( gl_FragCoord.xy ) * 6.283185307;
        int taps = shadowMapSize.x > 1500.0 ? 12 : 5;
        shadow = 0.0;
        for ( int i = 0; i < taps; i ++ ) {
          vec2 at = softDisc( i, float( taps ), turn ) * radius;
          shadow += texture( shadowMap, vec3( shadowCoord.xy + at, shadowCoord.z + dot( at, shadowPlane ) ) );
        }
        shadow /= float( taps );
`;
const CONTACT = /* glsl */`
        float turn = softNoise( gl_FragCoord.xy ) * 6.283185307, texel = 1.0 / shadowMapSize.x;
        float reach = max( 1.5 * texel, shadowRadius * ${FURTHEST_BLOCKER} ), blockers = 0.0, gap = 0.0;
        for ( int i = 0; i < 16; i ++ ) {
          vec2 at = softDisc( i, 16.0, turn ) * reach;
          float over = shadowCoord.z + dot( at, shadowPlane ) - textureLod( shadowMap, shadowCoord.xy + at, 0.0 ).r;
          if ( over > 0.0 ) { blockers += 1.0; gap += over; }
        }
        // Fully lit and fully shaded ground stop here: only a penumbra pays for the filter.
        if ( blockers > 15.5 ) shadow = 0.0;
        else if ( blockers > 0.5 ) {
          float radius = clamp( shadowRadius * gap / blockers, 1.5 * texel, reach );
          shadow = 0.0;
          for ( int i = 0; i < 24; i ++ ) {
            vec2 at = softDisc( i, 24.0, turn ) * radius;
            shadow += step( shadowCoord.z + dot( at, shadowPlane ), textureLod( shadowMap, shadowCoord.xy + at, 0.0 ).r );
          }
          shadow /= 24.0;
        }
`;

/**
 * Rewrites three's shadow chunk. Returns the text untouched, with a warning, if a three.js update moved the seams.
 * The seams are code, never comments or spacing: the published build strips both.
 */
export function softenShadowChunk(chunk) {
  const hardware = /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?vogelDiskSample\( 4[\s\S]*?\) \* 0\.2;/;
  const raw = /float depth = texture2D\( shadowMap, shadowCoord\.xy \)\.r;[\s\S]*?#endif/;
  if (!hardware.test(chunk) || !raw.test(chunk)) { console.warn('[light] three.js shadow chunk changed; soft shadows are off'); return chunk; }
  return chunk.replace(hardware, () => PCF.trim()).replace(raw, () => CONTACT.trim())
    .replace('#ifdef USE_SHADOWMAP', () => `#ifdef USE_SHADOWMAP\nvec2 shadowPlane = vec2( 0.0 );\n${NOISE}`);
}

/** The receiver's plane in one map, from screen derivatives. Bounded: a leaf seen edge-on by the sun has no useful slope. */
export const SHADOW_PLANE = /* glsl */`
vec2 receiverPlane( vec3 at, float steepest ) {
  vec3 dx = dFdx( at ), dy = dFdy( at );
  float det = dx.x * dy.y - dx.y * dy.x;
  if ( abs( det ) < 1e-14 ) return vec2( 0.0 );
  vec2 plane = vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det;
  return plane * min( 1.0, steepest / max( length( plane ), 1e-6 ) );
}`;

let patched = false;
export function patchSoftShadows() {
  if (patched) return true;
  const before = ShaderChunk.shadowmap_pars_fragment, next = softenShadowChunk(before);
  patched = true;
  // Keep `shadowPlane` in scope for the cascades even when the filter could not be fitted.
  ShaderChunk.shadowmap_pars_fragment = (next === before ? before.replace('#ifdef USE_SHADOWMAP', '#ifdef USE_SHADOWMAP\nvec2 shadowPlane = vec2( 0.0 );') : next)
    .replace('vec2 shadowPlane = vec2( 0.0 );', `#define SHADOW_PLANE\nvec2 shadowPlane = vec2( 0.0 );\n${SHADOW_PLANE}`);
  return next !== before;
}
