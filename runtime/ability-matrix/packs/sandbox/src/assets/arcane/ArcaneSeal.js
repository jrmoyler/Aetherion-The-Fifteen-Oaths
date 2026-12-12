import {
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial
} from 'three';
import { LAYER } from '../../core/Layers.js';

/**
 * ARCANE SEAL: the shared visual noun of the arcane element.
 *
 * A filled magic circle on the floor (a dark violet disc cut with a band of
 * scribed runes, a counter-turning heptagram, tick marks and a pulsing core)
 * and, optionally, floating bands of glyphs that turn about the circle's axis
 * at different speeds. It is presentation only: every cast that wears it keeps
 * its own hero, hits and timing, and just drives `update` with where the circle
 * is, how big it is and how visible it is.
 *
 * Colour ramp: deep violet (the dark body that grounds it) -> saturated
 * violet -> pale lilac -> gold-white core. HDR values exceed 1 only in the
 * strokes' cores so bloom lifts the runes and nothing else.
 */

const COMMON = /* glsl */ `
  const float PI = 3.14159265;
  const float TAU = 6.2831853;
  float hash(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
  float seg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }
  // A scribed rune in a unit cell: a few strokes joined on a 3x3 lattice,
  // sometimes spined, so each cell is a different letter of one alphabet.
  float glyph(vec2 q, float id) {
    float d = 1e3;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float h1 = hash(id * 1.731 + fi * 4.17);
      float h2 = hash(id * 2.417 + fi * 9.31);
      vec2 a = vec2(floor(h1 * 3.0), floor(fract(h1 * 9.7) * 3.0)) * 0.5;
      vec2 b = vec2(floor(h2 * 3.0), floor(fract(h2 * 7.3) * 3.0)) * 0.5;
      if (distance(a, b) < 0.01) b = vec2(a.x, 1.0 - a.y);
      d = min(d, seg(q, a, b));
    }
    if (hash(id * 5.1) > 0.4) d = min(d, seg(q, vec2(0.5, 0.0), vec2(0.5, 1.0)));
    if (hash(id * 8.3) > 0.65) d = min(d, length(q - vec2(0.5, 1.12)) - 0.02);
    return d;
  }
  // Runes laid into a band: cells along u, one row across v (both 0..1).
  float runeBand(float u, float v, float cells, float seed, float w) {
    float cu = u * cells;
    float id = floor(cu) + seed;
    vec2 q = vec2(fract(cu), v);
    q = (q - 0.18) / 0.64;
    if (q.x < -0.05 || q.x > 1.05 || q.y < -0.05 || q.y > 1.05) return 0.0;
    float d = glyph(q, id);
    return 1.0 - smoothstep(w, w * 2.4, d);
  }
  float line(float x, float w) { return 1.0 - smoothstep(0.0, w, abs(x)); }
`;

const FLOOR_FRAGMENT = /* glsl */ `
  uniform float uTime, uAlpha, uGrow, uSpin, uGlow;
  uniform vec3 uDeep, uBody, uTint, uCore, uGold;
  varying vec2 vP;
  ${COMMON}
  void main() {
    float r = length(vP);
    if (r > 1.0 || uAlpha < 0.003) discard;
    float a = atan(vP.y, vP.x);
    float g = uGrow * 1.12;
    float wipe = 1.0 - smoothstep(g - 0.1, g, r);
    float lead = exp(-pow((r - g + 0.05) * 16.0, 2.0)) * step(uGrow, 0.995);
    float pulse = 0.78 + 0.22 * sin(a * 3.0 - uTime * 2.6 + r * 6.0);

    // Dark filled body: the seal is a surface, not a drawing of one.
    float fill = (0.52 + 0.3 * smoothstep(1.0, 0.0, r)) * step(r, 0.99);
    vec3 rgb = uDeep * fill * 0.9;
    float alpha = fill * 0.78 * wipe;
    vec3 glow = vec3(0.0);

    // Rings: gold rails, violet backing rails.
    float ringGold = line(r - 0.972, 0.014) + line(r - 0.70, 0.010) + line(r - 0.335, 0.010);
    float ringBody = line(r - 0.940, 0.008) + line(r - 0.725, 0.008) + line(r - 0.36, 0.007) + line(r - 0.50, 0.007);
    glow += uGold * ringGold * 1.05 + uBody * ringBody * 1.5;

    // Tick marks on the outer collar.
    float tk = abs(fract((a + uSpin * 0.35) / TAU * 72.0) - 0.5);
    float tick = (1.0 - smoothstep(0.05, 0.16, tk)) * step(0.945, r) * step(r, 0.968);
    glow += uTint * tick * 0.7;

    // Outer glyph band, turning with the cast.
    float aa = (a + uSpin) / TAU + 1.0;
    float bandV = (r - 0.728) / (0.935 - 0.728);
    float outerRunes = (bandV > 0.0 && bandV < 1.0) ? runeBand(aa, bandV, 30.0, 3.0, 0.05) : 0.0;
    glow += mix(uTint, uCore, 0.2) * outerRunes * 1.35 * pulse;
    alpha = max(alpha, outerRunes * 0.4 * wipe);

    // Inner glyph band, turning the other way.
    float ab = (a - uSpin * 1.4) / TAU + 1.0;
    float innerV = (r - 0.365) / (0.495 - 0.365);
    float innerRunes = (innerV > 0.0 && innerV < 1.0) ? runeBand(ab, innerV, 15.0, 41.0, 0.06) : 0.0;
    glow += mix(uGold, uCore, 0.25) * innerRunes * 1.4 * pulse;

    // Heptagram {7/3}: seven chords, slowly counter-turning.
    float rot = -uSpin * 0.55;
    float star = 1e3;
    for (int i = 0; i < 7; i++) {
      float a0 = rot + float(i) * TAU / 7.0;
      float a1 = rot + float(i + 3) * TAU / 7.0;
      vec2 p0 = vec2(cos(a0), sin(a0)) * 0.69;
      vec2 p1 = vec2(cos(a1), sin(a1)) * 0.69;
      star = min(star, seg(vP, p0, p1));
    }
    float starLine = (1.0 - smoothstep(0.0, 0.011, star)) * step(r, 0.70) * step(0.335, r);
    glow += mix(uBody, uTint, 0.5) * starLine * 1.35 * pulse;
    // Vertices carry small nodes.
    float node = 0.0;
    for (int i = 0; i < 7; i++) {
      float an = rot + float(i) * TAU / 7.0;
      node = max(node, 1.0 - smoothstep(0.012, 0.03, length(vP - vec2(cos(an), sin(an)) * 0.69)));
    }
    glow += uCore * node * 1.3;

    // Heart of the seal.
    float heart = exp(-r * r * 90.0) * (0.8 + 0.2 * sin(uTime * 3.2));
    glow += mix(uTint, uCore, 0.6) * heart * 1.6;
    float spokes = line(fract((a - uSpin * 0.2) / TAU * 7.0 + 0.5) - 0.5, 0.02) * step(r, 0.335) * step(0.05, r);
    glow += uBody * spokes * 0.8;

    glow += uCore * lead * 1.8;
    glow *= wipe * uGlow;
    float aout = clamp(alpha + dot(glow, vec3(0.2)) * 0.5, 0.0, 1.0) * uAlpha;
    gl_FragColor = vec4((rgb * wipe + glow) * uAlpha, aout);
  }
`;

const RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform float uTime, uAlpha, uGlow, uCells, uSeed, uSweep;
  uniform vec3 uDeep, uBody, uTint, uCore, uGold;
  varying vec2 vUv;
  ${COMMON}
  void main() {
    float v = vUv.y;
    if (uAlpha < 0.003) discard;
    float edge = min(v, 1.0 - v);
    float rails = (1.0 - smoothstep(0.0, 0.05, edge)) + 0.55 * line(edge - 0.115, 0.018);
    float runes = (v > 0.2 && v < 0.8) ? runeBand(vUv.x, (v - 0.2) / 0.6, uCells, uSeed, 0.052) : 0.0;
    float sweep = pow(0.5 + 0.5 * cos((vUv.x - uSweep) * TAU), 6.0);
    vec3 glow = uGold * rails * 1.1 + mix(uTint, uCore, 0.15 + 0.55 * sweep) * runes * (1.25 + 1.4 * sweep);
    float fade = smoothstep(0.0, 0.08, edge);
    float alpha = (0.34 * fade + rails * 0.5 + runes * 0.4);
    vec3 rgb = uDeep * 0.34 * fade;
    gl_FragColor = vec4((rgb + glow * uGlow) * uAlpha, clamp(alpha, 0.0, 1.0) * uAlpha);
  }
`;

const PALETTE = {
  deep: '#1a0b3d',
  body: '#8a46ff',
  tint: '#cdb0ff',
  core: '#fff2cf',
  gold: '#ffc95e'
};

function paint(material, palette) {
  const u = material.uniforms;
  u.uDeep.value.set(palette.deep);
  u.uBody.value.set(palette.body);
  u.uTint.value.set(palette.tint);
  u.uCore.value.set(palette.core);
  u.uGold.value.set(palette.gold);
}

function baseUniforms(palette, extra) {
  return {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
    uGlow: { value: 1 },
    uDeep: { value: new Color() },
    uBody: { value: new Color() },
    uTint: { value: new Color() },
    uCore: { value: new Color() },
    uGold: { value: new Color() },
    ...extra
  };
}

function shader(vertexShader, fragmentShader, uniforms, extra = {}) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    premultipliedAlpha: true,
    side: DoubleSide,
    toneMapped: false,
    uniforms,
    vertexShader,
    fragmentShader,
    ...extra
  });
}

/**
 * @param {object} [options]
 * @param {number} [options.rings] floating glyph bands (0 to 3)
 * @param {object} [options.palette] overrides for deep/body/tint/core/gold
 * @param {boolean} [options.floor] draw the floor circle (default true)
 */
export function createArcaneSeal({ rings = 2, palette = {}, floor = true } = {}) {
  const colours = { ...PALETTE, ...palette };
  const group = new Group();
  group.name = 'ArcaneSeal';
  group.visible = false;

  const floorGeometry = new PlaneGeometry(2, 2, 1, 1);
  floorGeometry.rotateX(-Math.PI / 2);
  const floorMaterial = shader(
    /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = vec2(position.x, position.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    FLOOR_FRAGMENT,
    baseUniforms(colours, { uGrow: { value: 1 }, uSpin: { value: 0 } }),
    { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }
  );
  paint(floorMaterial, colours);
  const floorMesh = new Mesh(floorGeometry, floorMaterial);
  floorMesh.layers.set(LAYER.VFX);
  floorMesh.frustumCulled = false;
  floorMesh.renderOrder = 6;
  floorMesh.visible = false;
  if (floor) group.add(floorMesh);

  const bandGeometry = new CylinderGeometry(1, 1, 1, 96, 1, true);
  const bands = [];
  const cells = [18, 26, 14];
  for (let i = 0; i < Math.min(3, rings); i++) {
    const material = shader(
      RING_VERTEX,
      RING_FRAGMENT,
      baseUniforms(colours, { uCells: { value: cells[i] }, uSeed: { value: 7 + i * 19 }, uSweep: { value: 0 } })
    );
    paint(material, colours);
    const mesh = new Mesh(bandGeometry, material);
    mesh.layers.set(LAYER.VFX);
    mesh.frustumCulled = false;
    mesh.renderOrder = 7 + i;
    mesh.visible = false;
    group.add(mesh);
    bands.push({ mesh, material });
  }

  return {
    group,
    /**
     * @param {object} o
     * x,y,z      floor centre (y is the floor height)
     * radius     floor circle radius (m)
     * alpha      0..1 overall visibility
     * grow       0..1 radial draw-on of the floor
     * spin       radians, turns the rune bands
     * time       seconds, drives pulses
     * glow       glow multiplier
     * ringRadius floating band radius as a fraction of `radius` (default 0.62)
     * ringLift   height of the lowest band above the floor (m)
     * ringGap    spacing between bands (m)
     * ringHeight band height (m)
     * ringAlpha  extra multiplier for the bands
     */
    update(o) {
      const alpha = Math.max(0, Math.min(1, o.alpha ?? 1));
      const visible = alpha > 0.01 && (o.radius ?? 0) > 0.05;
      group.visible = visible;
      if (!visible) return;
      const glow = o.glow ?? 1;
      const time = o.time ?? 0;
      if (floor) {
        floorMesh.visible = (o.floorAlpha ?? 1) > 0.01;
        floorMesh.position.set(o.x, o.y + 0.025, o.z);
        floorMesh.scale.set(o.radius, 1, o.radius);
        const u = floorMaterial.uniforms;
        u.uAlpha.value = alpha * (o.floorAlpha ?? 1);
        u.uGrow.value = o.grow ?? 1;
        u.uSpin.value = o.spin ?? 0;
        u.uTime.value = time;
        u.uGlow.value = glow;
      }
      const ringRadius = (o.ringRadius ?? 0.62) * o.radius;
      const ringHeight = o.ringHeight ?? Math.max(0.28, o.radius * 0.16);
      const gap = o.ringGap ?? ringHeight * 1.5;
      const lift = o.ringLift ?? ringHeight * 0.9;
      const ringAlpha = alpha * (o.ringAlpha ?? 1);
      for (let i = 0; i < bands.length; i++) {
        const { mesh, material } = bands[i];
        const shown = ringAlpha > 0.01 && (o.rings ?? bands.length) > i;
        mesh.visible = shown;
        if (!shown) continue;
        const rise = Math.min(1, Math.max(0, (o.grow ?? 1) * 1.4 - i * 0.18));
        const scaleRadius = ringRadius * (1 - 0.14 * i) * (0.55 + 0.45 * rise);
        mesh.position.set(o.x, o.y + lift + i * gap + 0.06 * Math.sin(time * 1.4 + i * 2.0), o.z);
        mesh.scale.set(scaleRadius, ringHeight * rise, scaleRadius);
        mesh.rotation.y = (i % 2 ? -1 : 1) * ((o.spin ?? 0) * (1 + 0.45 * i) + i * 1.3);
        const u = material.uniforms;
        u.uAlpha.value = ringAlpha * rise;
        u.uGlow.value = glow;
        u.uTime.value = time;
        u.uSweep.value = (time * (0.35 + 0.12 * i)) % 1;
      }
    },
    hide() {
      group.visible = false;
    },
    dispose() {
      floorGeometry.dispose();
      floorMaterial.dispose();
      bandGeometry.dispose();
      for (const band of bands) band.material.dispose();
    }
  };
}
