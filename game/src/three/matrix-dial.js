// Sunken Clock: where the bolts come down the ground turns to deep water, and a tower clock stands drowned in it to the
// waist, running backwards. Every blow rings the pool, jolts the hands on and drives the clock a little further under.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';

const VERTEX = `
  attribute vec3 face; // place on the dial, and 1 for the dial, 2 for its case, 0 for the water
  uniform float age, beat, sunk;
  varying vec2 vPool; varying vec3 vFace; varying float vHigh;
  void main() {
    vec3 p = position; vFace = face;
    if (face.z > .5) {
      float rise = 1. - pow(1. - clamp(age / .5, 0., 1.), 3.), jolt = exp(-beat * 6.) * sin(beat * 34.) * .05, tilt = .3 + jolt, roll = .16 + jolt;
      p.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p.xy;
      p = vec3(p.x, p.y * cos(tilt) + p.z * sin(tilt), p.y * sin(tilt) * 1. + p.z * cos(tilt));
      p += vec3(.05, .5 - 1.35 * (1. - rise) - sunk * .09, .42);
    }
    vPool = p.xz; vHigh = p.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAGMENT = `
  uniform float age, beat, opacity, still; uniform vec3 tint;
  varying vec2 vPool; varying vec3 vFace; varying float vHigh;
  const float TAU = 6.2831853;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  float line(float d, float w) { float aa = fwidth(d) * .75 + .002; return 1. - smoothstep(w - aa, w + aa, abs(d)); }
  float hand(vec2 p, float turn, float from, float to, float w) {
    float c = cos(turn), s = sin(turn); p = mat2(c, -s, s, c) * p; // +y is twelve
    float along = clamp((p.y - from) / (to - from), 0., 1.), aa = fwidth(p.x) * .75 + .002;
    float blade = w * (1. - along) + w * .9 * exp(-pow((along - .62) * 9., 2.)); // a spade hand, waisted then swollen
    return (1. - smoothstep(blade - aa, blade + aa, abs(p.x))) * step(from, p.y) * step(p.y, to);
  }
  float web(vec2 p, float t) { return pow(1. - abs(noise(p * 5. + t * .6) * 2. - 1.), 6.) + .6 * pow(1. - abs(noise(p * 8. - t * .7) * 2. - 1.), 6.); }
  vec4 water(float t) {
    float open = 1. - pow(1. - clamp(age / .4, 0., 1.), 3.), r = length(vPool), a = atan(vPool.y, vPool.x);
    float shore = open * (1. + (noise(vec2(a * 2.5 + 9., t * .8)) - .5) * .07);
    if (r > shore) discard;
    float wave = sin(r * 26. - beat * 15.) * exp(-beat * 2.2) * smoothstep(0., .3, r);
    float foam = smoothstep(shore - .06, shore - .01, r) * (.5 + .5 * noise(vec2(a * 9. + 30., t * 1.5)));
    vec3 c = tint * (.05 + .16 * (1. - r) + web(vPool + wave * .03, t) * .13 + max(wave, 0.) * .3);
    return vec4(mix(c, tint * .7 + .25, foam * .8), smoothstep(shore, shore - .02, r) * .95);
  }
  vec3 dial(float t) {
    vec2 p = vFace.xy; float d = length(p), a = atan(p.x, p.y);
    vec3 brass = vec3(.62, .4, .14), pale = vec3(1., .88, .6);
    float slot = floor(a / TAU * 12. + .5), off = (a - slot / 12. * TAU) * d, quarter = step(mod(slot + 12., 3.), .5);
    float minute = (fract(a / TAU * 60. + .5) - .5) / 60. * TAU * d;
    float ink = line(minute, .008) * step(.8, d) * step(d, .86) + line(d - .52, .008) + (line(off, mix(.028, .05, quarter)) - quarter * line(off, .014)) * step(.58, d) * step(d, .77);
    // Backwards, in ticks that jump and settle.
    float beatNow = t * 3., wound = (floor(beatNow) + smoothstep(0., .3, fract(beatNow))) * TAU / 60.;
    float hands = max(max(hand(p, wound * 5. - .5, -.18, .76, .05), hand(p, wound * .8 + 1.2, -.13, .5, .08)), 1. - smoothstep(.07, .085, d));
    vec3 c = mix(tint * .1, tint * .3, smoothstep(.9, .1, d) + noise(p * 7.) * .3 - .1);
    c = mix(c, pale * .85, clamp(ink, 0., 1.));
    c = mix(c, pale * (1.05 + exp(-beat * 4.) * .9), hands);
    float ring = smoothstep(.87, .885, d); c = mix(c, brass * (.7 + .9 * smoothstep(.06, 0., abs(d - .935)) + .3 * p.y), ring);
    return c;
  }
  void main() {
    float t = age * still;
    if (vFace.z < .5) gl_FragColor = water(t);
    else {
      vec3 c = vFace.z < 1.5 ? dial(t) : vec3(.3, .19, .07);
      // Light thrown up off the water, strongest where the clock goes under.
      c += tint * web(vFace.xy * 1.3 + vPool, t) * .3 * smoothstep(1.2, 0., vHigh);
      c = mix(c, tint * .8 + .2, smoothstep(.14, .04, vHigh) * .7);
      gl_FragColor = vec4(c, 1.);
    }
    gl_FragColor.a *= opacity;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function clockWell(ab, { radius, floorAt = () => 0, reduced = false }) {
  const rings = 8, steps = 48, position = [], face = [], index = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= steps; j++) {
    const r = i / rings * 1.05, a = j / steps * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    position.push(x, (.06 + floorAt(x * radius, z * radius)) / radius, z);
    face.push(0, 0, 0);
    if (i && j) { const k = i * (steps + 1) + j, up = k - steps - 1; index.push(up - 1, k - 1, up, up, k - 1, k); }
  }
  // The clock: a dial on -z, toward whoever threw it, and the wall of its case behind.
  const size = .78, centre = position.length / 3; position.push(0, 0, -.06); face.push(0, 0, 1);
  for (let j = 0; j <= steps; j++) {
    const a = j / steps * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), k = centre + 1 + j * 3;
    position.push(x * size, y * size, -.06, x * size * 1.03, y * size * 1.03, -.06, x * size * 1.03, y * size * 1.03, .1); face.push(-x, y, 1, -x, y, 2, -x, y, 2);
    if (j) index.push(centre, k - 3, k, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2);
  }
  const geometry = new BufferGeometry(); geometry.setAttribute('face', new Float32BufferAttribute(face, 3)); geometry.setAttribute('position', new Float32BufferAttribute(position, 3)); geometry.setIndex(index);
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, transparent: true, depthWrite: true,
    uniforms: { age: { value: 0 }, beat: { value: 9 }, opacity: { value: 1 }, still: { value: reduced ? .15 : 1 }, sunk: { value: 0 }, tint: { value: new Color(ab.accent) } } });
  const mesh = new Mesh(geometry, [material]); geometry.addGroup(0, index.length, 0);
  mesh.name = 'Matrix:' + ab.id; mesh.scale.setScalar(radius); mesh.frustumCulled = false;
  return mesh;
}
