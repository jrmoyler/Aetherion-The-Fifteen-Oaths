// A ring of living flame. Each tongue is a card turned to the camera about its own upright axis; the fire on it is
// noise that climbs, bends the tongue as it rises and eats the tip away, so no two frames share an outline.
import { Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three';

const TAU = Math.PI * 2;
const scatter = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

const VERTEX = `
  attribute vec4 seat, shape; // bearing, share of the radius, height, half width | seed, delay, lean, cool
  uniform float uTime, uRadius, uBurn, uAge, uSweep;
  varying vec2 vUv; varying vec3 vKind;
  void main() {
    float caught = clamp((uAge - shape.y * uSweep) / .22, 0., 1.);
    float surge = caught * (1. + .35 * sin(caught * 3.1416));
    float breath = .86 + .14 * sin(uTime * 5.3 + shape.x * 40.) + .1 * sin(uTime * 11.7 + shape.x * 91.);
    float tall = seat.z * surge * breath * mix(.25, 1., uBurn);
    vec3 foot = vec3(cos(seat.x), 0., sin(seat.x)) * seat.y * uRadius;
    vec3 world = (modelMatrix * vec4(foot, 1.)).xyz;
    vec2 toward = normalize(cameraPosition.xz - world.xz + 1e-4), across = vec2(toward.y, -toward.x);
    float h = uv.y, sway = (sin(uTime * 3.1 + shape.x * 20. - h * 2.6) * .17 + sin(uTime * 7.3 + shape.x * 53. - h * 4.) * .07) * h * h * seat.z;
    world.xz += across * (position.x * 2. * seat.w + sway) - foot.xz / max(uRadius, .1) * shape.z * h * h * tall;
    world.y += h * tall - .06;
    vUv = uv; vKind = vec3(shape.x, caught, shape.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }`;
const FRAGMENT = `
  uniform float uTime, uBurn, uGlow; uniform vec3 uEmber, uFlame, uHot;
  varying vec2 vUv; varying vec3 vKind;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  void main() {
    float y = vUv.y, x = vUv.x * 2. - 1., s = vKind.x * 97.;
    float slow = noise(vec2(x * 1.1 + s, y * 1.7 - uTime * 1.9)), mid = noise(vec2(x * 2.6 - s, y * 3.4 - uTime * 3.3)), fine = noise(vec2(x * 6. + s, y * 7. - uTime * 5.2));
    x += (slow - .5) * 1.25 * y + (mid - .5) * .4 * y; // the whole tongue bends as gusts climb it
    float width = .62 * pow(1. - y, .72) * smoothstep(-.12, .2, y) + .05;
    float body = 1. - abs(x) / width;
    // Erosion grows with height: a solid foot, a ragged waist, and scraps that tear loose above.
    float heat = body - (mid * .75 + fine * .45 - .3) * (.35 + 1.75 * y) - (1. - uBurn) * (.3 + y);
    float a = smoothstep(0., .42, heat) * smoothstep(0., .07, y) * smoothstep(1., .82, y) * smoothstep(1., .7, abs(vUv.x * 2. - 1.)) * vKind.y;
    if (a < .01) discard;
    float t = clamp(heat * (1.25 - y * .75) * vKind.z, 0., 1.);
    vec3 c = mix(uEmber * .55, uFlame, smoothstep(.08, .5, t));
    c = mix(c, uHot, smoothstep(.55, 1.05, t));
    // Premultiplied: the hot heart adds light, the cooler edge still covers what is behind it.
    gl_FragColor = vec4(c * a * uGlow * (.75 + t * .7), a * (.72 - t * .3));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** `count` tongues on a circle of radius 1 (`uRadius` scales it). Call `burn(state)` each frame. */
export function flameRing({ count = 64, height = 2.5, seed = 7, reduced = false, colors = ['#c01807', '#ff7d1a', '#fff0bd'], glow = 1 } = {}) {
  const card = new PlaneGeometry(1, 1, 1, 7), geometry = new InstancedBufferGeometry(), rnd = scatter(seed * 131 + 17);
  geometry.index = card.index; geometry.setAttribute('position', card.attributes.position); geometry.setAttribute('uv', card.attributes.uv);
  const seat = new Float32Array(count * 4), shape = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const a = (i + rnd() * .8) / count * TAU, stand = i % 4 === 0; // one tongue in four stands tall, the rest lap at its foot
    // The crest climbs and falls around the ring, so there are gaps to see through.
    const crest = .72 + .28 * Math.sin(a * 3 + seed) + .18 * Math.sin(a * 5 - seed * 2);
    const tall = height * crest * (stand ? .95 + rnd() * .35 : .3 + rnd() * .4);
    seat.set([a, .93 + (rnd() - .5) * (stand ? .1 : .3), tall, .3 + tall * .17 + rnd() * .1], i * 4);
    shape.set([rnd(), rnd() * .35 + Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI * .65, .04 + rnd() * .16, .85 + rnd() * .35], i * 4);
  }
  geometry.setAttribute('seat', new InstancedBufferAttribute(seat, 4)); geometry.setAttribute('shape', new InstancedBufferAttribute(shape, 4));
  geometry.instanceCount = count;
  const uniforms = { uTime: { value: 0 }, uRadius: { value: 1 }, uBurn: { value: 0 }, uAge: { value: 0 }, uSweep: { value: .4 }, uGlow: { value: glow },
    uEmber: { value: new Color(colors[0]) }, uFlame: { value: new Color(colors[1]) }, uHot: { value: new Color(colors[2]) } };
  const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(geometry, material); mesh.name = 'FlameRing'; mesh.frustumCulled = false; mesh.visible = false;
  return {
    mesh,
    /** `age` since it caught, `burn` 1 standing to 0 out. Reduced motion keeps the fire but slows it to a glow's pace. */
    burn({ age, burn, radius, sweep = .4 }) {
      mesh.visible = age > 0 && burn > .01;
      uniforms.uTime.value = age * (reduced ? .22 : 1) + seed; uniforms.uAge.value = age; uniforms.uBurn.value = burn; uniforms.uRadius.value = radius; uniforms.uSweep.value = sweep;
    },
    dispose() { mesh.removeFromParent(); geometry.dispose(); card.dispose(); material.dispose(); },
  };
}
