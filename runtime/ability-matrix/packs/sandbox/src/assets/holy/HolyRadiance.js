// HOLY radiance — the element's own light, shared by the holy casts that were
// reviewed for element identity. It is NOT a rig: it is the four things a
// viewer reads as "holy" before they read anything else.
//
//   1. PILLARS   a ring of tapering columns of light rising from the floor
//                with a wide central column; streaks climb them.
//   2. HALOS     a flat nimbus ring and a tilted, slowly wheeling second ring
//                hung above the working (a crown of light, not a torus rig).
//   3. MOTES     gold dust and four-point stars rising and twinkling.
//   4. GLYPH     a consecration seal written on the floor: ring pair, twelve
//                ticks, an {8/3} star, a cross; a pulse ring leaves it at the
//                beat and the seal stays for the linger.
//
// Colour is the four-stop holy ramp: deep amber -> gold -> pale -> white core.
// Everything is additive on LAYER.VFX, pooled (one mesh + one geometry + one
// material per layer, nothing allocated per frame) and driven only by the
// cast's own clocks, so it follows every slider that moves the cast.
//
// Interface matches `signatures/Veil.js`: `{ mesh: Group, update, dispose }`
// so it can be attached with `assembly(lead, createHolyRadiance(...))`.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial
} from 'three';
import { LAYER } from '../../core/Layers.js';

export const HOLY_RAMP = Object.freeze({
  deep: '#7a4713',
  body: '#f2b53f',
  pale: '#ffe8a3',
  core: '#fffdf0'
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const RAMP_GLSL = `
  vec3 holyRamp(float k) {
    k = clamp(k, 0.0, 1.0);
    vec3 c = mix(uDeep, uBody, smoothstep(0.0, 0.38, k));
    c = mix(c, uPale, smoothstep(0.34, 0.74, k));
    return mix(c, uCore, smoothstep(0.72, 1.0, k));
  }`;

function rampUniforms(extra = {}, palette = HOLY_RAMP) {
  return {
    uTime: { value: 0 },
    uAmt: { value: 0 },
    uDeep: { value: new Color(palette.deep) },
    uBody: { value: new Color(palette.body) },
    uPale: { value: new Color(palette.pale) },
    uCore: { value: new Color(palette.core) },
    ...extra
  };
}

function addMaterial(options) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    ...options
  });
}

function pooled(mesh, order) {
  mesh.layers.set(LAYER.VFX);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  return mesh;
}

/** `count` camera-independent crossed blade pairs: x in [-1,1], y in [0,1]. */
function pillarGeometry(count) {
  const positions = new Float32Array(count * 2 * 4 * 3);
  const info = new Float32Array(count * 2 * 4 * 4); // angle, ring (0 = centre, 1 = rim), width, phase
  const uvs = new Float32Array(count * 2 * 4 * 2);
  const index = [];
  let v = 0;
  for (let s = 0; s < count; s++) {
    const centre = s === 0;
    const around = ((s - 1) / Math.max(1, count - 1)) * Math.PI * 2;
    for (let b = 0; b < 2; b++) {
      const angle = around + (b * Math.PI) / 2 + s * 0.31;
      for (let k = 0; k < 4; k++) {
        const x = k % 2 === 0 ? -1 : 1;
        const y = k < 2 ? 0 : 1;
        positions.set([x, y, 0], v * 3);
        info.set([angle, centre ? 0 : 1, centre ? 1 : 0.34 + 0.18 * ((s * 7) % 3), around], v * 4);
        uvs.set([x * 0.5 + 0.5, y], v * 2);
        v++;
      }
      const o = v - 4;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aInfo', new BufferAttribute(info, 4));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

/** `count` billboard quads for rising motes. */
function moteGeometry(count) {
  const corners = new Float32Array(count * 4 * 2);
  const seeds = new Float32Array(count * 4 * 4);
  const positions = new Float32Array(count * 4 * 3);
  const index = [];
  let state = 0x2f6e2b1;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const seed = [rand(), rand(), 0.35 + rand() * 0.9, rand()];
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k;
      corners.set([k % 2 === 0 ? -1 : 1, k < 2 ? -1 : 1], v * 2);
      seeds.set(seed, v * 4);
    }
    const o = i * 4;
    index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aCorner', new BufferAttribute(corners, 2));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  geometry.setIndex(index);
  return geometry;
}

/**
 * @param {object} [options]
 * @param {boolean} [options.zone=true]    centre on the zone (cast.u * cast.length) or on a travelling head.
 * @param {(cast, st) => number} [options.radius]  working radius in metres (default `st.radius`).
 * @param {number} [options.pillars=7]     central column + (n-1) satellite columns.
 * @param {number} [options.motes=90]
 * @param {number} [options.moteScale=1]  multiplier for individual points.
 * @param {'seal'|'incense'|'vows'|'hymn'} [options.pattern='seal']  floor motif.
 * @param {number} [options.haloHeight=0.85]  halo height, × radius (min 2.3 m).
 * @param {number} [options.haloSize=0.5]  halo radius, × radius.
 * @param {number} [options.height=0.95]   pillar height, × radius (min 2.6 m).
 * @param {number} [options.glyph=1]       floor seal strength (0 hides it).
 * @param {boolean} [options.halos=true]   false when the cast already carries its own halo.
 * @param {number} [options.strength=1]    overall multiplier.
 * @param {(cast, st) => number} [options.envelope]  override the 0..1 strength.
 */
export function createHolyRadiance(options = {}) {
  const {
    zone = true,
    radius = (cast, st) => st.radius,
    pillars = 7,
    motes = 90,
    moteScale = 1,
    pattern = 'seal',
    haloHeight = 0.85,
    haloSize = 0.5,
    height = 0.95,
    glyph = 1,
    halos = true,
    strength = 1,
    envelope = null,
    palette = HOLY_RAMP
  } = options;

  const group = new Group();
  group.frustumCulled = false;

  // ---- pillars -----------------------------------------------------------
  const pillarMaterial = addMaterial({
    uniforms: rampUniforms({ uR: { value: 3 }, uH: { value: 3 } }, palette),
    vertexShader: `
      attribute vec4 aInfo; varying vec2 vUv; varying float vRing; varying float vPhase;
      uniform float uR, uH, uTime;
      void main() {
        vUv = uv; vRing = aInfo.y; vPhase = aInfo.w;
        float a = aInfo.x + uTime * (aInfo.y > 0.5 ? 0.22 : 0.0);
        float rr = aInfo.y > 0.5 ? uR * (0.72 + 0.06 * sin(uTime * 1.3 + aInfo.w * 5.0)) : 0.0;
        vec3 centre = aInfo.y > 0.5 ? vec3(sin(aInfo.w + uTime * 0.22) * rr, 0.0, cos(aInfo.w + uTime * 0.22) * rr) : vec3(0.0);
        float w = (aInfo.y > 0.5 ? aInfo.z * uR * 0.2 : uR * 0.34) * (1.0 - 0.45 * position.y);
        float h = uH * (aInfo.y > 0.5 ? (0.62 + 0.32 * fract(aInfo.w * 3.7)) : 1.0);
        vec3 p = centre + vec3(cos(a) * position.x * w, position.y * h, sin(a) * position.x * w);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv; varying float vRing; varying float vPhase;
      uniform float uTime, uAmt;
      uniform vec3 uDeep, uBody, uPale, uCore;
      ${RAMP_GLSL}
      void main() {
        float x = abs(vUv.x * 2.0 - 1.0);
        float y = vUv.y;
        float side = 1.0 - smoothstep(0.15, 1.0, x);
        float rise = pow(1.0 - y, 1.35);
        float streak = 0.55 + 0.45 * sin(vUv.x * 21.0 + vPhase * 9.0 - uTime * 2.4 + y * 7.0);
        float climb = 0.5 + 0.5 * sin(y * 14.0 - uTime * 5.0 + vPhase * 11.0);
        float d = side * side * rise * (0.55 + 0.45 * streak) * (0.7 + 0.3 * climb);
        d *= mix(0.5, 1.0, 1.0 - vRing * 0.35);
        float a = d * uAmt;
        if (a < 0.006) discard;
        vec3 col = holyRamp(0.18 + d * 0.95);
        gl_FragColor = vec4(col * (0.8 + 1.4 * d), a * 0.62);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pillarMesh = pooled(new Mesh(pillarGeometry(pillars), pillarMaterial), 15);
  group.add(pillarMesh);

  // ---- halos -------------------------------------------------------------
  const haloVertex = `
    varying vec2 vP;
    void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const haloFragment = `
    varying vec2 vP; uniform float uTime, uAmt, uInner;
    uniform vec3 uDeep, uBody, uPale, uCore;
    ${RAMP_GLSL}
    void main() {
      float r = length(vP);
      float k = (r - uInner) / (1.0 - uInner);
      float core = exp(-pow((k - 0.6) / 0.21, 2.0));
      float skirt = exp(-pow((k - 0.5) / 0.42, 2.0)) * 0.42;
      float ang = atan(vP.y, vP.x);
      float shimmer = 0.82 + 0.18 * sin(ang * 14.0 + uTime * 3.0);
      float d = (core + skirt) * shimmer * step(uInner, r);
      float a = d * uAmt;
      if (a < 0.006) discard;
      gl_FragColor = vec4(holyRamp(0.25 + core * 0.8) * (0.9 + 1.8 * core), a * 0.85);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const makeHalo = (inner) =>
    pooled(
      new Mesh(
        new RingGeometry(inner, 1, 96, 1),
        addMaterial({
          uniforms: rampUniforms({ uInner: { value: inner } }, palette),
          vertexShader: haloVertex,
          fragmentShader: haloFragment
        })
      ),
      16
    );
  const haloFlat = makeHalo(0.7);
  const haloTilt = makeHalo(0.78);
  group.add(haloFlat, haloTilt);

  // ---- motes -------------------------------------------------------------
  const moteMaterial = addMaterial({
    uniforms: rampUniforms({ uR: { value: 3 }, uH: { value: 3 }, uSize: { value: 0.1 } }, palette),
    vertexShader: `
      attribute vec2 aCorner; attribute vec4 aSeed;
      varying vec2 vC; varying float vLife; varying float vTw;
      uniform float uTime, uR, uH, uSize;
      void main() {
        vC = aCorner;
        float life = fract(aSeed.w + uTime * 0.11 * aSeed.z);
        vLife = life;
        vTw = 0.55 + 0.45 * sin(uTime * (3.0 + aSeed.z * 4.0) + aSeed.x * 40.0);
        float ang = aSeed.x * 6.2831853 + uTime * 0.14 * (aSeed.z - 0.7);
        float rr = uR * (0.1 + 1.05 * sqrt(aSeed.y)) + 0.18 * sin(uTime * 1.7 + aSeed.w * 30.0);
        vec3 p = vec3(cos(ang) * rr, 0.08 + life * uH, sin(ang) * rr);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float s = uSize * (0.55 + aSeed.z * 0.8) * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.82, 1.0, life));
        mv.xy += aCorner * s;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vC; varying float vLife; varying float vTw;
      uniform float uAmt;
      uniform vec3 uDeep, uBody, uPale, uCore;
      ${RAMP_GLSL}
      void main() {
        float r = length(vC);
        float disc = exp(-r * r * 5.0);
        float cross = exp(-abs(vC.x) * 18.0) * exp(-abs(vC.y) * 2.2) + exp(-abs(vC.y) * 18.0) * exp(-abs(vC.x) * 2.2);
        float d = (disc * 0.9 + cross * 0.75 * vTw) * (1.0 - smoothstep(0.7, 1.0, vLife) * 0.7);
        float a = d * uAmt;
        if (a < 0.01) discard;
        gl_FragColor = vec4(holyRamp(0.35 + 0.65 * disc) * (1.0 + 1.6 * disc), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const moteMesh = pooled(new Mesh(moteGeometry(motes), moteMaterial), 17);
  group.add(moteMesh);

  // ---- consecration glyph ------------------------------------------------
  const glyphMaterial = addMaterial({
    defines: { HOLY_PATTERN: ({ incense: 1, vows: 2, hymn: 3 })[pattern] ?? 0 },
    uniforms: rampUniforms({ uReveal: { value: 0 }, uPulse: { value: 0 } }, palette),
    vertexShader: `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vP;
      uniform float uTime, uAmt, uReveal, uPulse;
      uniform vec3 uDeep, uBody, uPale, uCore;
      ${RAMP_GLSL}
      float seg(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a, ba = b - a;
        return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
      }
      float line(float dist, float w) { float f = fwidth(dist) + 1e-4; return 1.0 - smoothstep(w, w + f * 1.5, dist); }
      void main() {
        vec2 p = vP;
        float r = length(p);
        if (r > 1.0) discard;
        float rev = smoothstep(uReveal - 0.18, uReveal, 1.0 - r) ;
        rev = 1.0 - smoothstep(uReveal - 0.15, uReveal, r);
        float rot = uTime * 0.12;
        float cs = cos(rot), sn = sin(rot);
        vec2 q = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
        float g = 0.0;
        #if HOLY_PATTERN == 1
          // Five nested curls follow the five suspended bowls.
          vec2 sector = vec2(cos(atan(p.y,p.x)*5.), sin(atan(p.y,p.x)*5.));
          float lobe = length(vec2(r - .51, .13 * sector.y));
          g = line(abs(lobe - .16), .006) * smoothstep(-.55,.75,sector.x);
          g += .58 * line(abs(r - .74 - .045 * sector.x), .004);
        #elif HOLY_PATTERN == 2
          // Four pointed links close around the gate arches.
          vec2 diag = abs(vec2(p.x+p.y, p.x-p.y)) * .707107;
          float link = abs(max(diag.x,diag.y) - .58) + min(diag.x,diag.y) * .6;
          g = line(abs(link - .22), .009);
          g += .65 * line(abs(max(abs(p.x),abs(p.y)) - .63), .005);
        #elif HOLY_PATTERN == 3
          // Seven harmonics travel along a pair of vibrating wave fronts.
          float wave = cos(7. * atan(q.y,q.x) - 2. * uTime);
          g = line(abs(r - .64 - .07 * wave), .005);
          g += .65 * line(abs(r - .75 + .04 * wave), .005);
        #else
        g += line(abs(r - 0.96), 0.012) * 1.0;
        g += line(abs(r - 0.88), 0.006) * 0.8;
        g += line(abs(r - 0.52), 0.007) * 0.7;
        g += line(abs(r - 0.22), 0.007) * 0.8;
        // twelve ticks between the outer rings
        float a12 = atan(q.y, q.x);
        float tick = abs(fract(a12 * 12.0 / 6.2831853 + 0.5) - 0.5) * (6.2831853 / 12.0) * r;
        g += line(tick, 0.006) * step(0.88, r) * step(r, 0.96) * 0.9;
        // {8/3} star
        float star = 1e3;
        for (int i = 0; i < 8; i++) {
          float a0 = 6.2831853 * float(i) / 8.0;
          float a1 = 6.2831853 * float((i + 3) - 8 * ((i + 3) / 8)) / 8.0;
          star = min(star, seg(q, vec2(cos(a0), sin(a0)) * 0.8, vec2(cos(a1), sin(a1)) * 0.8));
        }
        g += line(star, 0.006) * 0.9;
        // cross
        float cross = min(seg(q, vec2(-0.22, 0.0), vec2(0.22, 0.0)), seg(q, vec2(0.0, -0.22), vec2(0.0, 0.22)));
        g += line(cross, 0.01) * 0.9;
        #endif
        // petal glow between rings
        float wash = (1. - smoothstep(.4, .96, r)) * .1 + (1. - smoothstep(0., .3, r)) * .28;
        float pulse = exp(-pow(abs(r - uPulse) / 0.05, 2.0)) * step(uPulse, 1.0) * 1.2;
        #if HOLY_PATTERN > 0
          wash *= .22;
          pulse *= .18;
        #endif
        float d = (g * 0.85 + wash + pulse) * rev;
        float a = d * uAmt;
        if (a < 0.006) discard;
        gl_FragColor = vec4(holyRamp(0.25 + clamp(g + pulse, 0.0, 1.0) * 0.75 + wash) * (0.9 + 1.4 * min(g + pulse, 1.0)), min(a, 0.95));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const glyphMesh = pooled(new Mesh(new PlaneGeometry(2, 2, 1, 1), glyphMaterial), 11);
  glyphMesh.rotation.x = -Math.PI / 2;
  glyphMesh.position.y = 0.035;
  group.add(glyphMesh);

  const allMaterials = [pillarMaterial, haloFlat.material, haloTilt.material, moteMaterial, glyphMaterial];

  return {
    mesh: group,
    update(cast, st, config, globals) {
      const since = cast.impactTime + cast.fadeTime;
      const landed = clamp01(since * 3.2);
      const gather = zone ? clamp01(cast.u) * 0.28 : 0.55;
      let env = envelope ? envelope(cast, st) : gather + (1 - gather) * landed;
      env *= st.fade * (globals.opacity ?? 1) * strength;
      const live = cast.isActive && env > 0.012;
      group.visible = live;
      if (!live) return;

      const R = Math.max(0.6, radius(cast, st));
      const z = zone ? cast.u * cast.length : cast.u * cast.length;
      group.position.set(0, 0, 0);
      const glow = (globals.glow ?? 1) * (config.heroGlow ?? 1);
      const amt = env * Math.min(1.6, glow);
      const t = cast.age;

      const H = Math.max(2.6, R * height);
      for (const m of allMaterials) {
        m.uniforms.uTime.value = t;
        m.uniforms.uAmt.value = amt;
      }
      // pillars
      pillarMesh.visible = true;
      pillarMesh.position.set(0, 0, z);
      pillarMaterial.uniforms.uR.value = R;
      pillarMaterial.uniforms.uH.value = H * (0.55 + 0.45 * landed);
      pillarMaterial.uniforms.uAmt.value = amt * (0.35 + 0.65 * landed);
      // halos
      const hy = Math.max(2.3, R * haloHeight) * (0.82 + 0.18 * landed) + 0.06 * Math.sin(t * 1.6);
      const hr = Math.max(0.7, R * haloSize);
      haloFlat.visible = halos;
      haloFlat.position.set(0, hy, z);
      haloFlat.rotation.set(-Math.PI / 2, 0, t * 0.4);
      haloFlat.scale.setScalar(hr);
      haloFlat.material.uniforms.uAmt.value = amt * smooth(0.0, 0.6, landed + gather);
      haloTilt.visible = halos;
      haloTilt.position.set(0, hy + 0.35 * hr, z);
      haloTilt.rotation.set(-Math.PI / 2 + 0.42 * Math.sin(t * 0.9), 0.5 * Math.cos(t * 0.7), t * -0.55);
      haloTilt.scale.setScalar(hr * 0.62);
      haloTilt.material.uniforms.uAmt.value = amt * landed * 0.9;
      // motes
      moteMesh.visible = true;
      moteMesh.position.set(0, 0, z);
      moteMaterial.uniforms.uR.value = R;
      moteMaterial.uniforms.uH.value = H * 1.15;
      moteMaterial.uniforms.uSize.value = Math.max(0.1, R * 0.05) * moteScale * (globals.particleSize ?? 1);
      moteMaterial.uniforms.uAmt.value = amt;
      // glyph
      glyphMesh.visible = glyph > 0.01;
      glyphMesh.position.set(0, 0.035, z);
      glyphMesh.scale.setScalar(R * 1.08);
      glyphMaterial.uniforms.uReveal.value = 1.15 * clamp01(since * 2.2 + gather);
      glyphMaterial.uniforms.uPulse.value = clamp01(since * 1.6) < 1 ? clamp01(since * 1.6) * 1.1 : 2;
      glyphMaterial.uniforms.uAmt.value = amt * glyph * (0.5 + 0.5 * landed);
    },
    dispose() {
      pillarMesh.geometry.dispose();
      haloFlat.geometry.dispose();
      haloTilt.geometry.dispose();
      moteMesh.geometry.dispose();
      glyphMesh.geometry.dispose();
      for (const m of allMaterials) m.dispose();
    }
  };
}
