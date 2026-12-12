// Wind-identity kit (cast-local to the wind casts that import it).
//
// Wind has no solid mass: it is swept, curved STREAKS that carry things. This kit
// builds exactly that and nothing solid:
//   - strip(): a ribbon along any curve, UV x along the flow, y across it
//   - airMaterial(): flowing streak-lane shader, 4-stop ramp (deep rim -> body -> light -> hot core)
//   - leafCloud(): a merged cloud of tumbling leaf / dust-flake quads carried on helices, moved
//     entirely in the vertex shader (no per-frame CPU work)
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  NormalBlending,
  ShaderMaterial
} from 'three';
import { LAYER } from '../../../core/Layers.js';

export const TAU = Math.PI * 2;

/** Build one ribbon: fn(t, centre[3], halfWidth[3]) fills both vectors. */
export function strip(segs, fn, seed = 0) {
  const pos = new Float32Array((segs + 1) * 6);
  const uv = new Float32Array((segs + 1) * 4);
  const sd = new Float32Array((segs + 1) * 2);
  const index = [];
  const c = [0, 0, 0];
  const w = [0, 0, 0];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    fn(t, c, w);
    pos.set([c[0] - w[0], c[1] - w[1], c[2] - w[2], c[0] + w[0], c[1] + w[1], c[2] + w[2]], i * 6);
    uv.set([t, 0, t, 1], i * 4);
    sd[i * 2] = seed;
    sd[i * 2 + 1] = seed;
    if (i < segs) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  return { pos, uv, sd, index };
}

/** Concatenate strips into one draw. */
export function ribbons(list) {
  let vCount = 0;
  let iCount = 0;
  for (const s of list) {
    vCount += s.pos.length / 3;
    iCount += s.index.length;
  }
  const pos = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const sd = new Float32Array(vCount);
  const index = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const s of list) {
    pos.set(s.pos, vo * 3);
    uv.set(s.uv, vo * 2);
    sd.set(s.sd, vo);
    for (let k = 0; k < s.index.length; k++) index[io + k] = s.index[k] + vo;
    vo += s.pos.length / 3;
    io += s.index.length;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('aSeed', new Float32BufferAttribute(sd, 1));
  g.setIndex(Array.from(index));
  return g;
}

/**
 * A unit funnel of helical streamers (radius 1, height 1): `n` ribbons wound `turns` times round
 * the axis, widening from r0 to r1 with height. Scale it to the cast.
 */
export function helixFunnel({ n = 5, turns = 1.4, r0 = 0.2, r1 = 0.8, grow = 1.3, hw = 0.06, bulge = 0.05, segs = 56 } = {}) {
  const list = [];
  for (let k = 0; k < n; k++) {
    const a0 = (TAU * k) / n;
    list.push(
      strip(
        segs,
        (t, c, w) => {
          const ang = a0 + TAU * turns * t;
          const r = r0 + (r1 - r0) * Math.pow(t, grow);
          c[0] = Math.cos(ang) * r;
          c[1] = t;
          c[2] = Math.sin(ang) * r;
          w[0] = 0;
          w[1] = hw + bulge * Math.sin(Math.PI * t);
          w[2] = 0;
        },
        k * 0.19 + 0.3
      )
    );
  }
  return ribbons(list);
}

const AIR_VERTEX = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uFlutter;
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    vUv = uv;
    vSeed = aSeed;
    vec3 p = position;
    float ph = uv.x * 9.0 - uTime * 3.2 + aSeed * 6.2831853;
    p.y += sin(ph) * uFlutter * (0.25 + uv.x);
    p.x += cos(ph * 0.7) * uFlutter * 0.35 * uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const AIR_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFlow;
  uniform float uLanes;
  uniform float uHot;
  uniform float uHead;
  uniform vec3 uDeep;
  uniform vec3 uBody;
  uniform vec3 uLight;
  varying vec2 vUv;
  varying float vSeed;
  float h11(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  void main() {
    float lane = floor(vUv.y * uLanes);
    float r = h11(lane + vSeed * 31.0);
    float inLane = 1.0 - abs(fract(vUv.y * uLanes) - 0.5) * 2.0;
    inLane = pow(clamp(inLane, 0.0, 1.0), 1.4);
    float speed = uFlow * (0.55 + r * 0.9);
    float s = fract(vUv.x * (1.1 + r * 2.3) - uTime * speed + r * 9.0);
    float streak = smoothstep(0.0, 0.07, s) * (1.0 - smoothstep(0.22, 0.85, s));
    float across = abs(vUv.y - 0.5) * 2.0;
    float sheet = 0.16 * (1.0 - across * across);
    float a = (streak * inLane * (0.4 + 0.6 * r) + sheet);
    float ends = smoothstep(0.0, 0.1, vUv.x) * (1.0 - smoothstep(0.7, 1.0, vUv.x));
    ends *= 1.0 - smoothstep(0.78, 1.0, across);
    // the leading edge of the flow is the brightest line of the ribbon
    float lead = smoothstep(0.82, 1.0, across) * (1.0 - smoothstep(0.9, 1.0, across)) * uHead;
    a = clamp((a + lead * 0.5) * ends, 0.0, 1.0);
    vec3 col = mix(uDeep, uBody, smoothstep(0.0, 0.35, a));
    col = mix(col, uLight, smoothstep(0.35, 0.75, a));
    col = mix(col, vec3(1.0), smoothstep(0.75, 1.0, a) * uHot);
    col *= 1.0 + uHot * 0.5 * streak;
    float alpha = a * uOpacity;
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function airMaterial(extra = {}) {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uFlow: { value: 1.2 },
      uLanes: { value: 9 },
      uHot: { value: 0.6 },
      uHead: { value: 1 },
      uFlutter: { value: 0.06 },
      uDeep: { value: new Color('#0a4337') },
      uBody: { value: new Color('#47e1c1') },
      uLight: { value: new Color('#d9fff6') },
      ...extra
    },
    vertexShader: AIR_VERTEX,
    fragmentShader: AIR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending
  });
}

/** Set the four-stop ramp (deep, body, light) from hex strings. */
export function ramp(material, deep, body, light) {
  material.uniforms.uDeep.value.set(deep);
  material.uniforms.uBody.value.set(body);
  material.uniforms.uLight.value.set(light);
}

export function airMesh(geometry, material, order = 14) {
  const mesh = new Mesh(geometry, material);
  mesh.layers.set(LAYER.VFX);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

// ---------------------------------------------------------------------------
// Leaf / dust-flake cloud carried on helices (all motion in the vertex shader)
// ---------------------------------------------------------------------------
const LEAF_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute vec2 aCorner;
  uniform float uTime;
  uniform float uRadius;
  uniform float uHeight;
  uniform float uSize;
  uniform float uLift;
  uniform float uSwirl;
  varying vec2 vC;
  varying float vSeed;
  varying float vH;
  float h11(float n) { return fract(sin(n * 91.7 + 17.3) * 43758.5453); }
  void main() {
    vC = aCorner;
    vSeed = aSeed;
    float r1 = h11(aSeed), r2 = h11(aSeed + 3.0), r3 = h11(aSeed + 7.0);
    float cycle = fract(r1 + uTime * (0.05 + r2 * 0.08) * (0.4 + uLift));
    float y = cycle * uHeight;
    float rad = uRadius * (0.22 + 0.78 * r3) * (0.55 + 0.6 * cycle);
    float ang = r2 * 6.2831853 + uTime * uSwirl * (0.7 + r1 * 0.8) * (1.0 + cycle * 0.8);
    vec3 centre = vec3(cos(ang) * rad, y, sin(ang) * rad);
    vec3 tang = vec3(-sin(ang), 0.0, cos(ang));
    float tum = uTime * (2.5 + r3 * 5.0) + r1 * 6.2831853;
    vec3 e1 = normalize(mix(tang, vec3(0.0, 1.0, 0.0), 0.5 + 0.5 * sin(tum)));
    vec3 e2 = normalize(cross(e1, vec3(cos(ang), 0.25, sin(ang))));
    vec3 off = (e1 * aCorner.x * 1.6 + e2 * aCorner.y) * uSize * (0.7 + r2 * 0.7);
    vH = cycle;
    vec4 mv = modelViewMatrix * vec4(centre + off, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const LEAF_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uOpacity;
  uniform vec3 uLeafA;
  uniform vec3 uLeafB;
  uniform vec3 uLeafC;
  varying vec2 vC;
  varying float vSeed;
  varying float vH;
  void main() {
    float d = length(vec2(vC.x * 0.8, vC.y));
    if (d > 1.0) discard;
    float vein = smoothstep(0.1, 0.0, abs(vC.y)) * 0.35;
    float pick = fract(vSeed * 5.31);
    vec3 col = pick < 0.5 ? mix(uLeafC, uLeafA, 0.4 + vein) : mix(uLeafC, uLeafB, 0.5 + vein);
    col += vec3(0.35) * smoothstep(0.55, 1.0, vH) * (1.0 - d) * 0.3;
    float a = uOpacity * (1.0 - smoothstep(0.7, 1.0, d)) * (1.0 - smoothstep(0.85, 1.0, vH)) * smoothstep(0.0, 0.08, vH);
    if (a < 0.02) discard;
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function leafCloud(count = 90) {
  const pos = new Float32Array(count * 4 * 3);
  const corner = new Float32Array(count * 4 * 2);
  const seed = new Float32Array(count * 4);
  const index = [];
  const q = [
    [-1, 0],
    [0, 1],
    [1, 0],
    [0, -1]
  ];
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k;
      corner[v * 2] = q[k][0];
      corner[v * 2 + 1] = q[k][1] * 0.55;
      seed[v] = i + 0.37;
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aCorner', new Float32BufferAttribute(corner, 2));
  g.setAttribute('aSeed', new Float32BufferAttribute(seed, 1));
  g.setIndex(index);
  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uRadius: { value: 2 },
      uHeight: { value: 4 },
      uSize: { value: 0.16 },
      uLift: { value: 1 },
      uSwirl: { value: 2.2 },
      uOpacity: { value: 0 },
      uLeafA: { value: new Color('#9fb86a') },
      uLeafB: { value: new Color('#d8c38a') },
      uLeafC: { value: new Color('#3a4a22') }
    },
    vertexShader: LEAF_VERTEX,
    fragmentShader: LEAF_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide
  });
  const mesh = airMesh(g, material, 15);
  return { mesh, material, geometry: g };
}
