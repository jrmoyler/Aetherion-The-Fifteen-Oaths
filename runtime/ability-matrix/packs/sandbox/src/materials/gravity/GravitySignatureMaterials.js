import { Color, DoubleSide, NormalBlending, ShaderMaterial, Vector3 } from 'three';
import { noiseGLSL } from '../../shaders/lib/noise.glsl.js';
import { commonGLSL } from '../../shaders/lib/common.glsl.js';
import { sharedUniforms } from '../../core/FrameUniforms.js';

/**
 * Gravity signature — the shaders every gravity cast shares for the part of its
 * look that is *gravity* rather than the cast's own object:
 *
 *  - **the sheet** — a polar grid dropped into a gravity well in the vertex
 *    stage (the textbook picture of space bent round a mass), its lines glowing
 *    gold-white on near-black, flowing inward and winding into a spiral. It is
 *    drawn below the floor and writes its own depth (MaelstromVortex's trick), so
 *    the dent is seen as a dent.
 *  - **the lens** — a camera-facing quad at the mass: a thin Einstein ring of
 *    bent light (brightest on the side the matter is moving toward), a faint
 *    second image, optionally a tilted accretion band and a black core.
 *  - **the warp** — the same two shapes on `LAYER.DISTORTION`, pulling the world
 *    behind them inward, so the background visibly bends.
 *
 * Colours are a four-stop ramp (white-hot core, pale tint, saturated body, dark
 * deep) passed in by the owner each frame; nothing here reads `settings`.
 */

const SHAPE_GLSL = /* glsl */ `
  float gsWellShape(float x, float throat, float bowl, float bowlPow) {
    float a = max(throat, 0.02);
    float f = 1.0 / (1.0 + (x * x) / (a * a));
    float f1 = 1.0 / (1.0 + 1.0 / (a * a));
    float w = clamp((f - f1) / (1.0 - f1), 0.0, 1.0);
    float b = pow(clamp(1.0 - x * x, 0.0, 1.0), max(bowlPow, 0.2));
    return mix(w, b, clamp(bowl, 0.0, 1.0));
  }
`;

const SHEET_VERTEX = /* glsl */ `
  uniform vec3  uCenter;
  uniform float uRadius;
  uniform float uDepth;
  uniform float uThroat;
  uniform float uBowl;
  uniform float uBowlPow;
  uniform float uRipple;
  uniform float uRipplePhase;

  varying vec2  vPolar;
  varying vec3  vWorld;
  varying float vViewZ;
  varying float vSlope;
  varying float vSag;

  ${SHAPE_GLSL}

  float heightAt(float x) {
    float h = -uDepth * gsWellShape(x, uThroat, uBowl, uBowlPow);
    h += uRipple * sin(x * 22.0 - uRipplePhase) * x * (1.0 - x) * 4.0;
    return h;
  }

  void main() {
    float x = position.x;
    float a = position.y * 6.2831853;
    float h = heightAt(x);
    vec3 world = uCenter + vec3(cos(a), 0.0, sin(a)) * x * uRadius;
    world.y = h + 0.014;
    vSlope = (heightAt(min(x + 0.01, 1.0)) - heightAt(max(x - 0.01, 0.0))) / (0.02 * max(uRadius, 0.1));
    vPolar = vec2(x, a);
    vSag = gsWellShape(x, uThroat, uBowl, uBowlPow);
    vWorld = world;
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const SHEET_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform vec3  uCenter;
  uniform float uRadius;
  uniform float uOpen;
  uniform float uRings;
  uniform float uSpokes;
  uniform float uLineWidth;
  uniform float uFlow;
  uniform float uTwist;
  uniform float uGlow;
  uniform float uReveal;
  uniform float uFade;
  uniform float uOpacity;
  uniform float uPit;
  uniform float uDepthFalloff;
  uniform float uDepthBias;
  uniform vec3  uColorA;
  uniform vec3  uColorB;
  uniform vec3  uColorC;
  uniform vec3  uColorD;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;

  varying vec2  vPolar;
  varying vec3  vWorld;
  varying float vViewZ;
  varying float vSlope;
  varying float vSag;

  ${noiseGLSL}
  ${commonGLSL}

  float gsLine(float d, float w) {
    float fw = fwidth(d) + 1e-4;
    return 1.0 - smoothstep(w, w + fw * 1.5, d);
  }

  void main() {
    float x = vPolar.x;
    float a = vPolar.y;
    float deep = vSag * uOpen;
    float dm = max(-vWorld.y, 0.0);
    float shade = exp(-dm * uDepthFalloff);
    vec2 rd = vec2(cos(a), sin(a));
    vec3 Nw = normalize(vec3(-rd.x * vSlope, 1.0, -rd.y * vSlope));
    vec3 Vw = normalize(cameraPosition - vWorld);
    float lit = 0.35 + 0.65 * pow(max(dot(Nw, Vw), 0.0), 1.4);

    // The sheet's grid: rings flowing inward, spokes winding into a spiral.
    float rp = fract(x * uRings + uFlow);
    float ringL = gsLine(min(rp, 1.0 - rp), uLineWidth * uRings * 0.5);
    float sp = fract(a / 6.2831853 * uSpokes + uTwist * pow(abs(1.0 - x), 2.0));
    float spokeL = gsLine(min(sp, 1.0 - sp), uLineWidth * uSpokes * 0.08) * smoothstep(0.02, 0.12, x);
    float grid = max(ringL, spokeL * 0.8);
    float stretch = 1.0 + clamp(abs(vSlope), 0.0, 3.0) * 0.5;

    // Four stops: deep sheet, body on the lit wall, tint in the lines, white-hot only at the throat/rim.
    float band = smoothstep(0.06, 0.45, deep) * (1.0 - smoothstep(0.5, 0.95, deep));
    vec3 sheet = mix(uColorD * 0.55, uColorC * 0.45, band * lit);
    sheet = mix(sheet, uColorD * 0.2, smoothstep(0.55, 1.0, deep));
    vec3 lineCol = mix(uColorB, uColorA, smoothstep(0.35, 1.0, deep));
    vec3 col = sheet * shade + lineCol * grid * uGlow * stretch * (0.45 + 0.55 * lit) * (0.35 + 0.65 * shade);

    // A mottled, restless sheet: space is not flat paper.
    float n = snoise(vec3(vWorld.xz * 1.1, uTime * 0.25 + uSeed));
    col += uColorC * max(n, 0.0) * 0.16 * (1.0 - smoothstep(0.0, 0.8, deep)) * uGlow;

    // The rim, where flat floor turns to sheet — a hot lip.
    float rim = exp(-pow(abs((x - 1.0) / 0.02), 2.0));
    col += uColorA * rim * uGlow * 1.6 * uOpen;

    // The throat: a pit that eats light, ringed by a thin hot ring of bent light.
    float photon = 0.0;
    if (uPit > 0.001) {
      float pit = 1.0 - smoothstep(uPit * 0.9, uPit, x);
      photon = exp(-pow((x - uPit) / 0.014, 2.0)) * (0.65 + 0.35 * sin(a * 3.0 - uTime * 7.0));
      col = mix(col, uColorD * 0.08, pit);
      col += uColorA * photon * uGlow * 2.4;
    }

    float edge = 1.0 - smoothstep(0.985, 1.0, x);
    float body = mix(0.34, 0.9, smoothstep(0.0, 0.45, deep));
    float alpha = uOpacity * uReveal * uFade * edge * clamp(body + grid * 0.6 + rim, 0.0, 1.0);
    if (alpha < 0.01) discard;

    // Below the floor: placed just in front of where the view ray crosses it.
    float depthOut = gl_FragCoord.z;
    vec3 ray = vWorld - cameraPosition;
    if (vWorld.y < 0.0 && ray.y < -1e-4) {
      float len = length(ray);
      float t = cameraPosition.y / (cameraPosition.y - vWorld.y);
      vec3 cross0 = cameraPosition + ray * t;
      if (length(cross0.xz - uCenter.xz) > uRadius * 1.003) discard;
      float dOut = t * len - uDepthBias;
      float vz = vViewZ * (dOut / len);
      depthOut = viewZToPerspectiveDepth(vz, uCameraNear, uCameraFar);
    }
    gl_FragDepth = depthOut;
    gl_FragColor = vec4(col * uGlobalGlow, clamp(alpha, 0.0, 1.0));
  }
`;

/** The sheet. Writes its own depth. */
export function createGravitySheetMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uCenter: { value: new Vector3() },
      uRadius: { value: 3 },
      uDepth: { value: 0.6 },
      uThroat: { value: 0.3 },
      uBowl: { value: 0.55 },
      uBowlPow: { value: 1.6 },
      uRipple: { value: 0 },
      uRipplePhase: { value: 0 },
      uSeed: { value: 0 },
      uOpen: { value: 0 },
      uRings: { value: 9 },
      uSpokes: { value: 24 },
      uLineWidth: { value: 0.011 },
      uFlow: { value: 0 },
      uTwist: { value: 0 },
      uGlow: { value: 2 },
      uReveal: { value: 0 },
      uFade: { value: 1 },
      uOpacity: { value: 1 },
      uPit: { value: 0 },
      uDepthFalloff: { value: 0.45 },
      uDepthBias: { value: 0.08 },
      uColorA: { value: new Color('#fff3d0') },
      uColorB: { value: new Color('#e9c97a') },
      uColorC: { value: new Color('#6a3fd0') },
      uColorD: { value: new Color('#0d0824') }
    }),
    vertexShader: SHEET_VERTEX,
    fragmentShader: SHEET_FRAGMENT
  });
  return material;
}

/* -------------------------------------------------------------------- */
/* The lens — a camera-facing quad at the mass                           */
/* -------------------------------------------------------------------- */

const BILLBOARD_VERTEX = /* glsl */ `
  uniform vec3  uFocus;
  uniform float uSize;
  varying vec2  vP;
  void main() {
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 world = uFocus + (right * position.x + up * position.y) * uSize;
    vP = position.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const LENS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uRing;       // 0..1 how bright the Einstein ring is
  uniform float uCore;       // 0..1 black core
  uniform float uDisc;       // 0..1 tilted accretion band
  uniform float uTilt;       // radians the band is turned in the frame
  uniform float uSpin;       // integrated, for the band's swirl
  uniform float uFade;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uGlobalGlow;
  uniform vec3  uColorA;
  uniform vec3  uColorB;
  uniform vec3  uColorC;
  uniform vec3  uColorD;
  varying vec2  vP;

  ${noiseGLSL}

  vec3 ramp(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 c = mix(uColorD, uColorC, smoothstep(0.0, 0.34, t));
    c = mix(c, uColorB, smoothstep(0.34, 0.7, t));
    return mix(c, uColorA, smoothstep(0.7, 1.0, t));
  }

  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    float ang = atan(vP.y, vP.x);
    float coreR = 0.30;
    float ringR = 0.46;

    // Einstein ring: a thin bright circle of bent light, brightest on the
    // side the matter is moving toward, broken by noise.
    float dop = 0.55 + 0.45 * cos(ang - uTilt);
    float ringN = 0.7 + 0.5 * snoise(vec3(cos(ang) * 2.0, sin(ang) * 2.0, uTime * 0.6 + uSeed));
    float ring = exp(-pow((r - ringR) / 0.028, 2.0)) * dop * ringN;
    float ring2 = exp(-pow((r - ringR * 1.34) / 0.05, 2.0)) * 0.28 * dop;
    float glowR = exp(-pow((r - ringR) / 0.16, 2.0)) * 0.35;

    // Tilted band: an ellipse, swirling, bright on the approaching side.
    vec2 q = vec2(cos(uTilt) * vP.x + sin(uTilt) * vP.y, -sin(uTilt) * vP.x + cos(uTilt) * vP.y);
    vec2 e = vec2(q.x, q.y / 0.2);
    float d = length(e);
    float swirl = snoise(vec3(atan(e.y, e.x) * 2.0 + uSpin, d * 7.0, uSeed)) * 0.5 + 0.5;
    float disc = smoothstep(0.52, 0.6, d) * (1.0 - smoothstep(0.88, 1.0, d));
    disc *= (0.55 + 0.9 * swirl) * (0.45 + 0.55 * smoothstep(-0.8, 0.8, q.x)) * uDisc;
    // The far half of the band is lensed over the top: a thin arc above and below.
    float arc = exp(-pow((r - ringR * 1.08) / 0.05, 2.0)) * smoothstep(0.0, 0.55, abs(q.y) / max(r, 0.01)) * uDisc * 0.8;

    float heat = ring * uRing * 1.1 + ring2 * uRing + disc * 0.9 + arc;
    vec3 col = ramp(clamp(heat, 0.0, 1.3) * 0.85) * (0.4 + heat * uGlow);
    col += uColorC * glowR * uRing * 0.6;
    float alpha = clamp(heat * 1.3 + glowR * uRing * 0.4, 0.0, 1.0);

    // The black core eats light.
    float coreMask = (1.0 - smoothstep(coreR * 0.92, coreR, r)) * uCore;
    col = mix(col, uColorD * 0.05, coreMask);
    alpha = max(alpha, coreMask);

    alpha *= uFade * uOpacity * (1.0 - smoothstep(0.86, 1.0, r));
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * uGlobalGlow, alpha);
  }
`;

/** The lens ring, core and band. */
export function createGravityLensMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uFocus: { value: new Vector3() },
      uSize: { value: 1 },
      uSeed: { value: 0 },
      uRing: { value: 1 },
      uCore: { value: 0 },
      uDisc: { value: 0 },
      uTilt: { value: 0.3 },
      uSpin: { value: 0 },
      uFade: { value: 1 },
      uOpacity: { value: 1 },
      uGlow: { value: 2 },
      uColorA: { value: new Color('#fff3d0') },
      uColorB: { value: new Color('#e9c97a') },
      uColorC: { value: new Color('#6a3fd0') },
      uColorD: { value: new Color('#0d0824') }
    }),
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: LENS_FRAGMENT
  });
}

/* -------------------------------------------------------------------- */
/* The warp — LAYER.DISTORTION                                           */
/* -------------------------------------------------------------------- */

const WARP_BILLBOARD_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform float uShaderIntensity;
  varying vec2 vP;

  ${noiseGLSL}

  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    // Light is bent in toward the mass: strongest just outside the ring.
    vec2 inward = -vP / max(r, 1e-3);
    float mask = exp(-pow((r - 0.55) / 0.26, 2.0)) * (1.0 - smoothstep(0.88, 1.0, r));
    float churn = snoise(vec3(vP * 3.0, uTime * 1.2)) * 0.25;
    float strength = uStrength * uShaderIntensity * mask;
    if (strength < 0.002) discard;
    vec2 dir = normalize(inward + vec2(churn, -churn));
    gl_FragColor = vec4(dir * 0.5 + 0.5, strength, mask);
  }
`;

export function createGravityWarpMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uFocus: { value: new Vector3() },
      uSize: { value: 1 },
      uStrength: { value: 1 }
    }),
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: WARP_BILLBOARD_FRAGMENT
  });
}

const FLOOR_WARP_VERTEX = /* glsl */ `
  uniform vec3  uFocus;
  uniform float uSize;
  varying vec2 vXZ;
  void main() {
    vec3 world = uFocus + vec3(position.x, 0.0, position.y) * uSize;
    world.y = 0.25;
    vXZ = position.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const FLOOR_WARP_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform float uShaderIntensity;
  varying vec2 vXZ;

  ${noiseGLSL}

  void main() {
    float r = length(vXZ);
    if (r > 1.0) discard;
    vec2 inward = -vXZ / max(r, 1e-3);
    float toEye = (1.0 - smoothstep(0.0, 0.7, r)) * 0.8;
    float churn = snoise(vec3(vXZ * 4.0, uTime * 1.5)) * 0.3;
    float mask = toEye * (1.0 - smoothstep(0.9, 1.0, r));
    float strength = uStrength * uShaderIntensity * mask;
    if (strength < 0.002) discard;
    vec2 dir = normalize(inward + vec2(churn, -churn));
    gl_FragColor = vec4(dir * 0.5 + 0.5, strength, mask);
  }
`;

/** A flat disc over the well, pulling the world behind it toward the centre. */
export function createGravityFloorWarpMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uFocus: { value: new Vector3() },
      uSize: { value: 3 },
      uStrength: { value: 1 }
    }),
    vertexShader: FLOOR_WARP_VERTEX,
    fragmentShader: FLOOR_WARP_FRAGMENT
  });
}

/* ------------------------------------------------------------------ */
/* the mass: a dark dense core, a lensed rim, and converging infall    */
/* streaks that tighten and brighten as they fall toward the centre    */
/* ------------------------------------------------------------------ */

const MASS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uFlow;       // integrated inward travel
  uniform float uStreaks;    // 0..1 strength of the infall streaks
  uniform float uCore;       // 0..1 dark core strength
  uniform float uFade;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uGlobalGlow;
  uniform vec3  uColorA;
  uniform vec3  uColorB;
  uniform vec3  uColorC;
  uniform vec3  uColorD;
  varying vec2  vP;

  ${noiseGLSL}

  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    float ang = atan(vP.y, vP.x);
    float coreR = 0.17;

    // Converging streaks: angular lanes, each a short bright dash that moves
    // inward and stretches radially (long near the rim, tight near the core).
    float lanes = 46.0;
    float lane = floor((ang / 6.2831853 + 0.5) * lanes);
    float h = fract(sin((lane + uSeed) * 91.7) * 4375.5);
    float h2 = fract(h * 7.31);
    float la = fract((ang / 6.2831853 + 0.5) * lanes) - 0.5;
    // a slight spiral so the fall winds
    float wind = 0.35 * (1.0 - r);
    float la2 = fract(((ang + wind) / 6.2831853 + 0.5) * lanes) - 0.5;
    float u = pow(clamp(r, 0.0, 1.0), 0.6);
    float phase = fract(u * 1.6 + uFlow * (0.55 + h * 0.9) + h2);
    float dash = smoothstep(0.0, 0.08, phase) * (1.0 - smoothstep(0.1, 0.55, phase));
    float width = mix(0.03, 0.12, r);
    float lanePro = exp(-pow(la2 / width, 2.0));
    float streak = lanePro * dash * step(0.25, h) * smoothstep(coreR * 1.2, 0.5, r) * (1.0 - smoothstep(0.9, 1.0, r));
    streak *= 0.6 + 0.8 * (1.0 - r);

    // Dust drawn inward: fine speckle on the same spiral.
    float dustN = snoise(vec3(vec2(cos(ang + wind), sin(ang + wind)) * 5.0, (r + uFlow * 0.5) * 6.0 + uSeed));
    float dust = smoothstep(0.55, 0.9, dustN) * smoothstep(coreR, 0.5, r) * (1.0 - smoothstep(0.6, 1.0, r)) * 0.5;

    float heat = (streak * 1.4 + dust) * uStreaks;
    vec3 col = mix(uColorC, uColorB, smoothstep(0.1, 0.8, heat));
    col = mix(col, uColorA, smoothstep(0.7, 1.4, heat));
    col *= 0.5 + heat * uGlow;
    float alpha = clamp(heat * 1.2, 0.0, 0.95);

    // Dark dense core, rim-lit by lensed light on the infall side.
    float body = 1.0 - smoothstep(coreR * 0.9, coreR, r);
    float rim = exp(-pow((r - coreR * 1.04) / 0.022, 2.0)) * (0.6 + 0.4 * cos(ang - uFlow * 2.0));
    float halo = exp(-pow((r - coreR * 1.25) / 0.1, 2.0)) * 0.45;
    vec3 dark = uColorD * 0.03;
    col = mix(col, dark, body * uCore);
    col += uColorB * rim * uCore * uGlow * 0.8 + uColorC * halo * uCore * 0.7;
    alpha = mix(alpha, 1.0, body * uCore);
    alpha = max(alpha, clamp(rim * uCore + halo * uCore * 0.4, 0.0, 1.0));

    alpha *= uFade * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col * uGlobalGlow, alpha);
  }
`;

export function createGravityMassMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uFocus: { value: new Vector3() },
      uSize: { value: 1 },
      uSeed: { value: 0 },
      uFlow: { value: 0 },
      uStreaks: { value: 1 },
      uCore: { value: 1 },
      uFade: { value: 1 },
      uOpacity: { value: 1 },
      uGlow: { value: 2 },
      uColorA: { value: new Color('#fff3d0') },
      uColorB: { value: new Color('#e9c97a') },
      uColorC: { value: new Color('#6a3fd0') },
      uColorD: { value: new Color('#0d0824') }
    }),
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: MASS_FRAGMENT
  });
}
