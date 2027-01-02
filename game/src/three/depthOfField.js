// Depth of field in linear HDR: everything up to the focus and a little past it stays exactly as it was drawn, and what
// lies further off goes soft. Nothing in front is ever blurred, so the hero and the foliage by the lens stay crisp.
//
// Two small draws at half resolution and one at full, all from the resolved scene depth:
//   1. shrink: each half-size texel takes only the far part of its four pixels, with how soft it is. A hero's colour never
//      enters it, which is why no halo of him hangs in the blurred wall behind;
//   2. gather: a disc of samples, each counted only if its own circle reaches this far. A lantern becomes a small disc;
//   3. lay the soft picture over the far pixels of the sharp one.
// Cost in texture fetches per pixel of the picture: 2 (shrink) + taps / 4 (gather) + 6 (lay) = 10 in ordinary play with 8
// taps, 15 on High and 18 on Ultra at full softness. Nothing at all when the picture is sharp: the pass is then left out.
import { HalfFloatType, NearestFilter, ShaderMaterial, WebGLRenderTarget } from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

/** Largest circle, as a share of the picture's height (its radius). */
export const WIDEST = .012;
/** Radius of the circle of something `distance` metres from the eye; `start` is where softness begins. A share of the height. */
export const circle = (distance, start, aperture) => aperture * Math.max(0, 1 - start / Math.max(distance, 1e-3));
/** A disc of up to three pixels is filled by eight samples; a wide one needs them all. */
export const tapsFor = (radius, most) => radius <= 3 ? Math.min(8, most) : most;

const vertexShader = 'varying vec2 at; void main(){ at = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
// View distance along the axis is enough: softness changes slowly with the angle.
const circles = /* glsl */`
  varying vec2 at;
  uniform highp sampler2D sceneDepth;
  uniform highp vec2 lens;   // projectionMatrix [2][2] and [3][2]
  uniform float start, aperture;   // metres, radius in pixels of the full picture
  float soft( float depth ) { highp float z = lens.y / ( depth * 2. - 1. + lens.x ); return aperture * max( 0., 1. - start / max( z, 1e-3 ) ); }`;
const shrink = /* glsl */`${circles}
  uniform sampler2D tDiffuse;
  void main() {
    ivec2 corner = ivec2( gl_FragCoord.xy ) * 2, last = textureSize( tDiffuse, 0 ) - 1;
    vec3 sum = vec3( 0. ); float total = 0., wide = 0.;
    for ( int i = 0; i < 4; i ++ ) {
      ivec2 p = min( corner + ivec2( i & 1, i >> 1 ), last );
      float c = soft( texelFetch( sceneDepth, p, 0 ).r );
      if ( c <= 0. ) continue;
      vec3 colour = texelFetch( tDiffuse, p, 0 ).rgb; float peak = max( colour.r, max( colour.g, colour.b ) );
      if ( ! ( peak >= 0. && peak < 6e4 ) ) continue;   // a broken pixel stays one pixel
      // A lone glint counts for little beside its neighbours, or one burning pixel paints a whole disc white; a lantern fills all four.
      float w = c / ( 1. + peak ); sum += colour * min( 1., 6. / max( peak, 1e-3 ) ) * w; total += w; wide = max( wide, c );
    }
    gl_FragColor = total > 0. ? vec4( sum / total, wide ) : vec4( 0. );
  }`;
const gather = /* glsl */`
  varying vec2 at;
  uniform sampler2D tDiffuse;
  uniform vec2 pixel;      // one pixel of the full picture, in uv
  uniform float aperture;  // pixels
  uniform int taps;
  void main() {
    vec4 own = textureLod( tDiffuse, at, 0. );
    // A texel that lies wholly on something sharp still gathers, at full reach: the edge beside it is filled from behind.
    float reach = own.a > 0. ? own.a : aperture;
    vec3 sum = own.rgb * step( 1e-4, own.a ); float total = step( 1e-4, own.a );
    for ( int i = 0; i < TAPS; i ++ ) {
      if ( i >= taps ) break;
      float k = ( float( i ) + .5 ) / float( taps ), r = sqrt( k ) * reach, a = float( i ) * 2.39996;
      vec4 s = textureLod( tDiffuse, at + vec2( cos( a ), sin( a ) ) * r * pixel, 0. );
      if ( s.a <= 0. ) continue;
      // Its own circle has to reach this texel. Lights count for more than what they stand before, as on film.
      float w = smoothstep( r - 1., r + 1., s.a + .5 ) * ( 1. + 3. * smoothstep( 1.1, 2.4, max( s.r, max( s.g, s.b ) ) ) );
      sum += s.rgb * w; total += w;
    }
    gl_FragColor = total > 0. ? vec4( sum / total, 1. ) : vec4( 0. );   // colour times its share, for the linear filter below
  }`;
const lay = /* glsl */`${circles}
  uniform sampler2D tDiffuse, tSoft;
  void main() {
    vec4 pixel = textureLod( tDiffuse, at, 0. );
    float c = soft( textureLod( sceneDepth, at, 0. ).r );
    if ( c < .2 ) { gl_FragColor = pixel; return; }
    // Four filtered reads half a texel out close the gaps between the samples, or a star would show as a handful of dots.
    vec2 h = .5 / vec2( textureSize( tSoft, 0 ) );
    vec4 far = ( textureLod( tSoft, at + h, 0. ) + textureLod( tSoft, at - h, 0. ) + textureLod( tSoft, at + vec2( h.x, - h.y ), 0. ) + textureLod( tSoft, at + vec2( - h.x, h.y ), 0. ) ) * .25;
    gl_FragColor = vec4( mix( pixel.rgb, far.rgb / max( far.a, 1e-3 ), smoothstep( .2, 1.3, c ) * step( .01, far.a ) ), pixel.a );
  }`;

export class DepthOfField extends Pass {
  constructor(camera, depth, { taps = 28 } = {}) {
    super();
    this.camera = camera; this.most = taps;
    /** Where softness begins (metres) and how wide it opens at the horizon (share of the height). Written by lens.js. */
    this.start = 60; this.aperture = 0;
    this.half = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }); this.disc = this.half.clone();
    // Unfiltered: between a far texel and an empty one a linear filter would invent a dark one.
    this.half.texture.minFilter = this.half.texture.magFilter = NearestFilter;
    const make = (name, fragmentShader, uniforms, defines = {}) => new ShaderMaterial({ name, vertexShader, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
    const shared = { sceneDepth: { value: depth }, lens: { value: [1, 1] }, start: { value: 60 }, aperture: { value: 0 } };
    this.shared = shared;
    this.shrink = make('FocusShrink', shrink, { ...shared, tDiffuse: { value: null } });
    this.gather = make('FocusGather', gather, { aperture: shared.aperture, tDiffuse: { value: this.half.texture }, pixel: { value: [1, 1] }, taps: { value: 8 } }, { TAPS: taps });
    this.lay = make('FocusLay', lay, { ...shared, tDiffuse: { value: null }, tSoft: { value: this.disc.texture } });
    this.quad = new FullScreenQuad(this.shrink); this.height = 1;
  }
  /** True when this frame has anything to soften: under half a pixel nobody could tell. */
  ready() {
    const radius = Math.min(WIDEST, this.aperture) * this.height;
    if (!(radius > .5)) return false;
    const e = this.camera.projectionMatrix.elements, u = this.shared;
    u.lens.value[0] = e[10]; u.lens.value[1] = e[14]; u.start.value = this.start; u.aperture.value = radius;
    this.gather.uniforms.taps.value = tapsFor(radius, this.most);
    return true;
  }
  setSize(w, h) {
    this.height = h; const hw = Math.max(1, Math.ceil(w / 2)), hh = Math.max(1, Math.ceil(h / 2));
    this.half.setSize(hw, hh); this.disc.setSize(hw, hh); this.gather.uniforms.pixel.value = [1 / w, 1 / h];
  }
  render(renderer, write, read) {
    const draw = (material, target) => { this.quad.material = material; renderer.setRenderTarget(target); this.quad.render(renderer); };
    this.shrink.uniforms.tDiffuse.value = this.lay.uniforms.tDiffuse.value = read.texture;
    draw(this.shrink, this.half); draw(this.gather, this.disc); draw(this.lay, this.renderToScreen ? null : write);
  }
  dispose() { for (const it of [this.half, this.disc, this.shrink, this.gather, this.lay, this.quad]) it.dispose(); }
}
