// Sunlight in the air: march each view ray through the key light's own shadow maps and add what the lit stretches scatter
// towards the eye. Shafts fall between trunks and through gates because the same maps that shade the ground shade the air.
//
// Half resolution, sixteen ray offsets in a 4x4 pattern, then one depth-aware 4x4 gather at full resolution that
// averages exactly those sixteen. High and Ultra only: it needs the resolved scene depth and both cascades.
import { Color, HalfFloatType, Matrix4, Vector3, ShaderMaterial, WebGLRenderTarget } from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

/** How strongly air scatters forward, towards somebody looking at the sun (Henyey-Greenstein g). */
export const FORWARD = .62;
/** Rays end here; past it the realm's fog already carries the light. Metres. */
export const SHAFT_REACH = 150;

/**
 * Scattering per metre at the ground. Follows the fog the realm and its weather already set, so clear highland air
 * barely shows a shaft and a marsh at dawn is full of them. Bounded: this may never become a white veil.
 */
export function airDensity(fogDensity = 0) {
  return Math.min(.0022, Math.max(0, fogDensity) * .32);
}

const vertexShader = 'varying vec2 at; void main(){ at = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
const march = /* glsl */`
  precision highp sampler2DShadow;
  varying vec2 at;
  uniform highp sampler2D sceneDepth;
  #ifdef COMPARE
    uniform sampler2DShadow nearMap, farMap;
    float lit( sampler2DShadow map, vec3 p ) { return texture( map, p ); }
  #else
    uniform highp sampler2D nearMap, farMap;
    float lit( sampler2D map, vec3 p ) { return step( p.z, textureLod( map, p.xy, 0. ).r ); }
  #endif
  uniform mat4 inverseLens, cameraWorld, nearMatrix, farMatrix;
  uniform vec3 toSun, sunColor;
  uniform float density, baseHeight;
  float inside( vec2 uv ) { vec2 d = abs( uv - .5 ); return 1. - smoothstep( .44, .495, max( d.x, d.y ) ); }
  void main() {
    vec4 eye = inverseLens * vec4( at * 2. - 1., textureLod( sceneDepth, at, 0. ).r * 2. - 1., 1. );
    eye.xyz /= eye.w;
    float surface = length( eye.xyz ), reach = min( surface, ${SHAFT_REACH.toFixed(1)} );
    vec3 ray = mat3( cameraWorld ) * ( eye.xyz / surface ), from = cameraWorld[ 3 ].xyz;
    // 4x4 ordered offsets. The gather below covers one whole tile, so the pattern itself never reaches the picture.
    ivec2 cell = ivec2( gl_FragCoord.xy ) & 3;
    int x = cell.x ^ cell.y, y = cell.y;
    float offset = ( float( ( ( x & 1 ) << 3 ) | ( ( y & 1 ) << 2 ) | ( x & 2 ) | ( ( y & 2 ) >> 1 ) ) + .5 ) / 16.;
    float light = 0., before = 0., thickness = 0.;
    for ( int i = 0; i < STEPS; i ++ ) {
      // Closer steps near the eye, where a shaft is widest on screen.
      float s = ( float( i ) + 1. ) / float( STEPS ), next = reach * s * s, span = next - before;
      vec3 p = from + ray * ( before + span * offset );
      vec3 n = ( nearMatrix * vec4( p, 1. ) ).xyz, f = ( farMatrix * vec4( p, 1. ) ).xyz;
      float inNear = inside( n.xy ), inFar = inside( f.xy ), sun = 1.;
      if ( inNear < 1. && inFar > 0. && f.z < 1. ) sun = mix( 1., lit( farMap, f ), inFar );
      if ( inNear > 0. && n.z < 1. ) sun = mix( sun, lit( nearMap, n ), inNear );
      float air = density * exp( -max( 0., p.y - baseHeight ) * .03 ) * span;
      light += sun * air * exp( -thickness );
      thickness += air;
      before = next;
    }
    const float g = ${FORWARD};
    float facing = dot( ray, toSun );
    float phase = ( 1. - g * g ) / ( 12.566 * pow( max( .001, 1. + g * g - 2. * g * facing ), 1.5 ) );
    gl_FragColor = vec4( sunColor * light * phase * 3.1416, min( surface, 60000. ) );
  }`;
const gather = /* glsl */`
  varying vec2 at;
  uniform sampler2D tDiffuse, shafts;
  uniform highp sampler2D sceneDepth;
  uniform mat4 inverseLens;
  void main() {
    vec4 pixel = texture2D( tDiffuse, at );
    vec4 eye = inverseLens * vec4( at * 2. - 1., textureLod( sceneDepth, at, 0. ).r * 2. - 1., 1. );
    float here = min( length( eye.xyz / eye.w ), 60000. );
    ivec2 last = textureSize( shafts, 0 ) - 1, corner = ivec2( floor( at * vec2( last + 1 ) - 1.5 ) );
    vec4 sum = vec4( 0. );
    for ( int y = 0; y < 4; y ++ ) for ( int x = 0; x < 4; x ++ ) {
      vec4 s = texelFetch( shafts, clamp( corner + ivec2( x, y ), ivec2( 0 ), last ), 0 );
      // Rays past the reach all hold the same stretch of air: sky and far hills may share.
      float apart = abs( min( s.a, ${SHAFT_REACH.toFixed(1)} ) - min( here, ${SHAFT_REACH.toFixed(1)} ) );
      sum += vec4( s.rgb, 1. ) * ( 1e-4 + exp( -apart / ( .35 + here * .06 ) ) );
    }
    gl_FragColor = vec4( pixel.rgb + sum.rgb / sum.a, pixel.a );
  }`;

export class LightShafts extends Pass {
  constructor(camera, depth, scene, { steps = 20 } = {}) {
    super();
    this.camera = camera; this.scene = scene; this.strength = 1;
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    this.target.texture.generateMipmaps = false;
    const lens = { sceneDepth: { value: depth }, inverseLens: { value: camera.projectionMatrixInverse } };
    this.march = new ShaderMaterial({ name: 'LightShafts', defines: { STEPS: steps }, vertexShader, fragmentShader: march, depthTest: false, depthWrite: false,
      uniforms: { ...lens, cameraWorld: { value: camera.matrixWorld }, nearMap: { value: null }, farMap: { value: null }, nearMatrix: { value: new Matrix4() }, farMatrix: { value: new Matrix4() },
        toSun: { value: new Vector3() }, sunColor: { value: new Color() }, density: { value: 0 }, baseHeight: { value: 0 } } });
    this.gather = new ShaderMaterial({ name: 'LightShaftsGather', vertexShader, fragmentShader: gather, depthTest: false, depthWrite: false,
      uniforms: { ...lens, tDiffuse: { value: null }, shafts: { value: this.target.texture } } });
    this.quad = new FullScreenQuad();
  }
  /** Reads the light as it stands; false when there is nothing to draw (no maps yet, no sun, no air). */
  ready() {
    const { sun, distant } = this.scene.userData.keyLights ?? {}, near = sun?.shadow?.map?.depthTexture, far = distant?.shadow?.map?.depthTexture;
    if (!near || !far || !(sun.intensity > .02)) return false;
    const u = this.march.uniforms, density = airDensity(this.scene.fog?.density) * this.strength;
    if (!(density > 0)) return false;
    // A compare map and a raw one need different samplers, and only the maps themselves know which they are.
    const compare = near.compareFunction != null;
    if (compare !== 'COMPARE' in this.march.defines) {
      if (compare) this.march.defines.COMPARE = ''; else delete this.march.defines.COMPARE;
      this.march.needsUpdate = true;
    }
    u.nearMap.value = near; u.farMap.value = far;
    u.nearMatrix.value.copy(sun.shadow.matrix); u.farMatrix.value.copy(distant.shadow.matrix);
    u.toSun.value.copy(sun.position).sub(sun.target.position).normalize();
    u.sunColor.value.copy(sun.color).multiplyScalar(sun.intensity);
    u.density.value = density; u.baseHeight.value = sun.target.position.y;
    return true;
  }
  setSize(width, height) { this.target.setSize(Math.max(1, Math.ceil(width / 2)), Math.max(1, Math.ceil(height / 2))); }
  render(renderer, write, read) {
    this.quad.material = this.march; renderer.setRenderTarget(this.target); this.quad.render(renderer);
    this.gather.uniforms.tDiffuse.value = read.texture;
    this.quad.material = this.gather; renderer.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(renderer);
  }
  dispose() { this.target.dispose(); this.march.dispose(); this.gather.dispose(); this.quad.dispose(); }
}
