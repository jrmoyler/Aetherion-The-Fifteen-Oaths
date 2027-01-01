// Camera and body motion blur in linear HDR, before the bloom and the tone curve, as a shutter would record it.
//
// Every pixel's place in the last frame follows from its depth and the two camera matrices. Bodies move by themselves:
// each of the nearest few hands over a capsule and how far it travelled, so the hero the camera follows stays sharp while
// the ground runs past, and a rival who dashes across a still view streaks. Labels and the reticle are DOM, never blurred.
import { Matrix4, ShaderMaterial, Vector3, Vector4 } from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

/** Shutter time at full strength, seconds. A fixed time, not a share of the frame: a slow machine must not smear more. */
export const SHUTTER = 1 / 60;
/** Longest streak, as a share of the picture's height. */
export const LONGEST = .03;
export const MOVERS = 8;
/** Speed drawn towards the edges at full pace and full strength, as a share of the picture's height at its corners. The ground
 *  alone streaks only where it is near; at a gallop or in a dive the rest of the view has to run past too. */
export const RUSH = .034;
/** How long the rush is this frame: the player's slider times how fast he goes, and nothing while he walks or fights on foot. */
export const rushFor = (strength, pace) => RUSH * Math.min(1, Math.max(0, strength) * 1.4) * Math.min(1, Math.max(0, pace - .12) / .88);
/** Further than this in one frame is a cut, not a movement: metres, and cosine of the turn. */
const LEAP = 4, TURN = Math.cos(.6);

/** How much of the frame-to-frame motion the shutter saw. */
export const exposure = (strength, dt) => dt > 0 ? Math.min(2, Math.max(0, strength) * SHUTTER / Math.max(dt, 1 / 240)) : 0;

const vertexShader = 'varying vec2 at; void main(){ at = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
const fragmentShader = /* glsl */`
  varying vec2 at;
  uniform sampler2D tDiffuse;
  uniform highp sampler2D sceneDepth;
  uniform highp mat4 toPast, inverseLens, viewToPast;
  uniform highp vec4 movers[ ${MOVERS} ];
  uniform highp vec4 travels[ ${MOVERS} ];
  uniform vec3 upward;
  uniform float seen, aspect, rush;
  uniform int count;
  vec3 viewAt( vec2 p ) { vec4 v = inverseLens * vec4( p * 2. - 1., textureLod( sceneDepth, p, 0. ).r * 2. - 1., 1. ); return v.xyz / v.w; }
  void main() {
    vec4 pixel = textureLod( tDiffuse, at, 0. );
    float depth = textureLod( sceneDepth, at, 0. ).r;
    highp vec4 past = toPast * vec4( at * 2. - 1., depth * 2. - 1., 1. );
    vec2 streak = at - ( past.xy / past.w * .5 + .5 );
    vec3 here = viewAt( at ); float sharp = 0.;
    // Movers are in view space: xyz the feet, w the height. travels: xyz the way travelled, w the radius.
    for ( int i = 0; i < count; i ++ ) {
      vec3 d = here - movers[ i ].xyz;
      float up = dot( d, upward ), side = length( d - upward * clamp( up, 0., movers[ i ].w ) );
      float own = 1. - smoothstep( travels[ i ].w * .8, travels[ i ].w * 1.15, side );
      if ( own <= 0. ) continue;
      sharp = max( sharp, own );
      highp vec4 was = viewToPast * vec4( here - travels[ i ].xyz, 1. );
      streak = mix( streak, at - ( was.xy / was.w * .5 + .5 ), own );
    }
    // What the player aims at stays readable.
    vec2 centred = ( at - .5 ) * vec2( aspect, 1. );
    streak *= seen * mix( .35, 1., smoothstep( .05, .34, length( centred ) ) );
    // Out from the middle, growing to the corners, longest on what is near; nobody's body, and hardly the sky.
    float far = length( centred );
    streak += centred / vec2( aspect, 1. ) / max( far, .01 ) * rush * smoothstep( .26, .95, far ) * ( 1. - sharp ) * mix( .3, 1., exp( here.z / 45. ) );
    float size = length( streak * vec2( aspect, 1. ) );
    streak *= min( 1., ( ${LONGEST} + rush ) / max( size, 1e-6 ) );
    vec2 pixels = streak * vec2( textureSize( tDiffuse, 0 ) );
    if ( dot( pixels, pixels ) < .6 ) { gl_FragColor = pixel; return; }
    float jitter = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
    vec3 sum = pixel.rgb; float total = 1.;
    for ( int i = 0; i < 9; i ++ ) {
      vec2 p = at + streak * ( ( float( i ) + jitter ) / 9. - .5 );
      if ( p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1. ) continue;
      // Something nearer keeps its colour to itself, or the hero would leave a ghost on the ground behind.
      float nearer = here.z - viewAt( p ).z;
      float w = 1. - smoothstep( .02, .08, -nearer / max( -here.z, .1 ) );
      sum += textureLod( tDiffuse, p, 0. ).rgb * w; total += w;
    }
    gl_FragColor = vec4( sum / total, pixel.a );
  }`;

export class MotionBlur extends Pass {
  constructor(camera, depth) {
    super();
    this.camera = camera;
    /** Set by the game: calls back once per body with { position, body, root }. */
    this.bodies = null;
    this.known = new WeakMap(); this.frame = 0;
    this.past = new Matrix4(); this.pastEye = new Vector3(); this.pastLook = new Vector3(); this.started = false;
    this.material = new ShaderMaterial({ name: 'MotionBlur', vertexShader, fragmentShader, depthTest: false, depthWrite: false, uniforms: {
      tDiffuse: { value: null }, sceneDepth: { value: depth }, inverseLens: { value: camera.projectionMatrixInverse },
      toPast: { value: new Matrix4() }, viewToPast: { value: new Matrix4() }, upward: { value: new Vector3(0, 1, 0) },
      movers: { value: Array.from({ length: MOVERS }, () => new Vector4()) }, travels: { value: Array.from({ length: MOVERS }, () => new Vector4()) },
      count: { value: 0 }, seen: { value: 0 }, rush: { value: 0 }, aspect: { value: 1 } } });
    this.quad = new FullScreenQuad(this.material);
    this.now = new Matrix4(); this.eye = new Vector3(); this.look = new Vector3(); this.nearest = [];
  }
  /** Forget the last frame: after a resize, a lost context or a cut there is no motion to show. */
  reset() { this.started = false; this.known = new WeakMap(); }
  /** Once a frame, drawn or not. True when this frame has motion worth a pass. */
  advance(dt, strength, pace = 0) {
    const { camera, material: { uniforms: u } } = this;
    camera.updateMatrixWorld();
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(this.look);
    const cut = !this.started || this.eye.distanceTo(this.pastEye) > LEAP || this.look.dot(this.pastLook) < TURN;
    const seen = cut ? 0 : exposure(strength, dt);
    if (seen > 0) {
      u.viewToPast.value.multiplyMatrices(this.past, camera.matrixWorld);
      u.toPast.value.multiplyMatrices(u.viewToPast.value, camera.projectionMatrixInverse);
      u.upward.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      u.seen.value = seen; u.rush.value = rushFor(strength, pace); u.aspect.value = camera.aspect || 1;
    }
    this.follow(seen > 0);
    // A paused game holds its last picture; keep the pose so play resumes without a jolt.
    if (dt > 0 || cut) { this.past.copy(this.now); this.pastEye.copy(this.eye); this.pastLook.copy(this.look); this.started = true; }
    return seen > 0;
  }
  follow(wanted) {
    const near = this.nearest, { eye, camera } = this, frame = ++this.frame; near.length = 0;
    this.bodies?.((actor) => {
      const p = actor?.position; if (!p) return;
      let was = this.known.get(actor);
      const distance = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      if (!was) this.known.set(actor, was = { x: p.x, y: p.y, z: p.z, dx: 0, dy: 0, dz: 0, distance, actor, frame });
      const fresh = was.frame === frame - 1;
      was.dx = p.x - was.x; was.dy = p.y - was.y; was.dz = p.z - was.z;
      if (!fresh || Math.hypot(was.dx, was.dy, was.dz) > LEAP) was.dx = was.dy = was.dz = 0;
      was.x = p.x; was.y = p.y; was.z = p.z; was.distance = distance; was.frame = frame;
      if (distance < 60) near.push(was);
    });
    const u = this.material.uniforms; u.count.value = 0;
    if (!wanted) return;
    near.sort((a, b) => a.distance - b.distance);
    for (const m of near.slice(0, MOVERS)) {
      const i = u.count.value++, height = (m.actor.body?.height ?? 1.8) * (m.actor.root?.scale?.y || 1);
      this.eye.set(m.x, m.y, m.z).applyMatrix4(camera.matrixWorldInverse);
      u.movers.value[i].set(this.eye.x, this.eye.y, this.eye.z, height);
      this.eye.set(m.dx, m.dy, m.dz); const far = this.eye.length();
      if (far > 0) this.eye.transformDirection(camera.matrixWorldInverse).multiplyScalar(far);
      u.travels.value[i].set(this.eye.x, this.eye.y, this.eye.z, Math.max(.7, height * .5));
    }
    this.eye.setFromMatrixPosition(camera.matrixWorld);
  }
  render(renderer, write, read) {
    this.material.uniforms.tDiffuse.value = read.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(renderer);
  }
  dispose() { this.material.dispose(); this.quad.dispose(); }
}
