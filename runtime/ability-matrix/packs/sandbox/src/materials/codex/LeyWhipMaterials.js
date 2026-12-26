import { AdditiveBlending, Color, DoubleSide, FrontSide, NormalBlending, ShaderMaterial, Vector3, Vector4 } from 'three';
import { noiseGLSL } from '../../shaders/lib/noise.glsl.js';
import { commonGLSL } from '../../shaders/lib/common.glsl.js';
import { sharedUniforms } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';

const ID = 'leywhip';

/**
 * Ley Whip — four shaders, none of them shared.
 *
 * Body placement is the shear read (Arcane — a ley line cracks sideways off the cast).
 * The fragment field is arcane-specific (f 6.00 / 3.63, speed 1.89),
 * then carved by this spell's own mask. The lens writes distortion
 * (direction in RG around 0.5, strength in B, coverage in A). The ground
 * pattern belongs to arcane, not to a shared stamp. The voice is a
 * second placement — bore — so the cast has a layer that
 * is not the body. Every uniform is filled from settings.leywhip each frame.
 */

const BODY_VERTEX = /* glsl */ `

  uniform vec3 uCenter;
  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uRadius;
  uniform float uLength;
  uniform float uHeight;
  uniform float uThickness;
  uniform float uCount;
  uniform float uSpin;
  uniform float uOpen;
  uniform float uGrow;
  uniform float uAlong;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying vec3 vWorld;
  varying float vViewZ;
  void main() {
    float u = uv.x;
    float v = uv.y;
    vec3 p = vec3(0.0);
    float local = u;


    float s = clamp(uAlong, 0.0, 1.0);
    float bow = sin(s * 3.1415926);
    p = uOrigin + uDir * (s * uLength) + uSide * ((u - 0.5) * uThickness * 2.0 + bow * uRadius * max(uOpen, 0.20));
    p.y = v * uHeight * (0.28 + 0.72 * uGrow);
    local = s;
  

    // zigzag ley ribbon
    vec3 sculptForward = uDir;
    vec3 sculptSide = uSide;
    float sculptWidth = max(uThickness, 0.08);
    float sculptRise = max(uHeight * 0.22, 0.08) * uGrow;
    p += sculptSide * position.x * sculptWidth;
    p.y += position.y * sculptRise;
    p += sculptForward * position.z * sculptWidth;


    vUv = vec2(u, v);
    vLocal = local;
    vAlong = uAlong;
    vWorld = p;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }

`;

const BODY_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uDissolve;
  uniform float uSoftFade;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uEdge;
  uniform float uPhrase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;
  uniform float uShaderIntensity;
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying vec3 vWorld;
  varying float vViewZ;
  ${noiseGLSL}
  ${commonGLSL}
  void main() {
    float field = abs(sin(atan(vUv.y - 0.5, vUv.x - 0.5) * 6.00 + vLocal * 3.63));
    float carved = pow(clamp(field, 0.0, 1.0), 1.70);
    vec3 col = mix(uColorC, uColorA, carved);
    col += uColorB * step(0.62, carved) * uEdge * 0.8;
    col *= 1.0 + uPhrase * 0.18;
    float mask = uOpacity * (0.22 + 0.78 * clamp(carved, 0.0, 1.0));
    mask *= smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
    if (uDissolve > 0.0) {
      float n = snoise01(vWorld * 0.45 + vec3(uSeed, uTime * 0.20, 0.0));
      float hold = smoothstep(uDissolve, uDissolve + 0.14, n * 0.65 + carved * 0.35);
      col += uColorA * (1.0 - hold) * 0.65;
      mask *= hold;
    }
    if (mask < 0.02) discard;
    vec2 screenUV = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    mask *= softFade(uSceneDepth, screenUV, vViewZ, uCameraNear, uCameraFar, max(uSoftFade, 0.02));
    if (mask < 0.02) discard;
    gl_FragColor = vec4(col * mask * uGlobalGlow * mix(1.0, uShaderIntensity, 0.65), mask);
  }
`;

const LENS_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uWarp;
  uniform float uShaderIntensity;
  uniform float uDissolve;
  uniform float uPhrase;
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying vec3 vWorld;
  varying float vViewZ;
  void main() {
    float mask = smoothstep(0.0, 0.10, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
    mask *= (0.40 + 0.60 * clamp(vLocal, 0.0, 1.0)) * (1.0 - uDissolve);
    float s = uWarp * uShaderIntensity * mask * (1.0 + uPhrase * 0.25);
    if (s < 0.01) discard;
    float a = vLocal * 6.2831853; vec2 dir = vec2(cos(a), sin(a));
    gl_FragColor = vec4(dir * 0.5 + 0.5, s, mask);
  }
`;

const GROUND_VERTEX = /* glsl */ `
  uniform vec3 uCenter;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uLength;
  uniform float uWidth;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vViewZ;
  void main() {
    vUv = vec2(position.x + 0.5, position.y + 0.5);
    vec3 p = uCenter + uDir * (position.y * uLength) + uSide * (position.x * uWidth);
    p.y = 0.04;
    vWorld = p;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

/*
 * The ground is a filled field, not a sigil. Before the beat it is a faint
 * footprint (zone casts) or the strip the head has already crossed (line
 * casts); on the beat it lands from the centre out to the rim behind a hot lip,
 * holds through the linger with the element's own pattern carved into it,
 * cools, and finally breaks up from the rim inward. The colour is the ramp's
 * dark end — the stain the element leaves, mixed toward a pale coat for the
 * elements that frost or bleach — with the body tone in the carving.
 */
const GROUND_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uGlow;
  uniform float uErode;
  uniform float uOpacity;
  uniform float uPhrase;
  uniform float uLand;
  uniform float uPre;
  uniform float uHeat;
  uniform float uCoat;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorStain;
  uniform vec3 uColorHot;
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vViewZ;
  ${noiseGLSL}
  ${commonGLSL}
  void main() {
    vec2 q = vUv - 0.5;
    float rad = length(q) * 2.0;
    float ang = atan(q.y, q.x);
    float grain = snoise(vec3(vWorld.xz * 0.85, uSeed)) * 0.5 + 0.5;
    float pat = step(0.55, abs(sin(ang * 5.0 + uSeed))) * (1.0 - smoothstep(0.85, 1.05, rad));
    pat = clamp(pat, 0.0, 1.0);
    float rag = fbm3(vec3(vWorld.xz * 0.45, uSeed * 3.7)) * 0.5 + 0.5;
    // A ragged strip from the hand to the head, landing behind the head.
    float reach = abs(q.x) * 2.0 * (0.8 + 0.4 * rag);
    reach = max(reach, 1.0 - smoothstep(0.0, 0.08, vUv.y));
    float lead = vUv.y - uLand;
    float foot = 1.0 - smoothstep(0.8, 1.0, reach);
    float landed = 1.0 - smoothstep(-0.12, 0.0, lead);
    float cover = foot * max(landed, uPre);
    float lip = foot * (1.0 - smoothstep(0.0, 0.1, abs(lead)));
    // Cooling out: the field breaks up from its edge inward.
    cover *= smoothstep(uErode, uErode + 0.2, (1.0 - reach) * 0.55 + grain * 0.45);
    float mask = cover * uOpacity * (0.86 + 0.14 * grain);
    if (mask < 0.01) discard;
    vec3 dark = mix(uColorStain, uColorB, 0.3 + 0.4 * grain);
    vec3 pale = mix(uColorA, vec3(1.0), 0.4);
    vec3 col = mix(dark, pale, uCoat) * (0.72 + 0.28 * rag);
    col = mix(col, uColorA * (0.5 + 0.4 * uCoat), pat * 0.55);
    float heat = uHeat * uGlow;
    col += uColorA * pat * heat * 0.45;
    col += uColorA * (1.0 - smoothstep(0.0, 0.55, reach)) * heat * 0.2;
    col += uColorHot * lip * heat * 1.6;
    col *= 1.0 + uPhrase * 0.08;
    vec2 screenUV = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    mask *= softFade(uSceneDepth, screenUV, vViewZ, uCameraNear, uCameraFar, 0.45);
    gl_FragColor = vec4(col * uGlobalGlow, mask);
  }
`;

const VOICE_VERTEX = /* glsl */ `

  uniform vec3 uCenter;
  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uRadius;
  uniform float uLength;
  uniform float uHeight;
  uniform float uThickness;
  uniform float uCount;
  uniform float uSpin;
  uniform float uOpen;
  uniform float uGrow;
  uniform float uAlong;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying vec3 vWorld;
  varying float vViewZ;
  void main() {
    float u = position.x + 0.5;
    float v = position.y + 0.5;
    vec3 p = vec3(0.0);
    float local = u;


    float s = clamp(uAlong, 0.0, 1.0);
    p = uOrigin + uDir * (s * uLength) + uSide * ((u - 0.5) * uThickness * 1.5);
    p.y = 0.18 + v * uHeight * 0.22 * uGrow;
    local = s;
  

    vUv = vec2(u, v);
    vLocal = local;
    vAlong = uAlong;
    vWorld = p;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }

`;

const VOICE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uDissolve;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uPhrase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying vec3 vWorld;
  varying float vViewZ;
  ${noiseGLSL}
  ${commonGLSL}
  void main() {
    float band = 0.5 + 0.5 * sin(vLocal * 6.00 + uTime * 1.89 + uSeed);
    float grain = snoise01(vWorld * 3.63 + vec3(uSeed, uTime * 0.30, 0.0));
    float mask = (0.30 + 0.70 * band) * (0.45 + 0.55 * grain);
    mask *= uOpacity * (1.0 - uDissolve);
    mask *= smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
    if (mask < 0.02) discard;
    vec3 col = mix(uColorA, uColorB, band) * (1.0 + uGlow) * (1.0 + uPhrase * 0.40);
    vec2 screenUV = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    mask *= softFade(uSceneDepth, screenUV, vViewZ, uCameraNear, uCameraFar, 0.35);
    gl_FragColor = vec4(col * mask * uGlobalGlow, mask);
  }
`;


const DETAIL_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute vec3 aEdge;
  attribute vec4 aInfo;
  attribute vec3 aStyle;
  attribute vec3 aPivot;
  attribute vec4 aHinge;
  uniform float uGrowArt;
  uniform float uOpenArt;
  uniform float uSwing;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vSeed;
  varying float vSpan;
  varying float vViewZ;
  varying vec3 vEdge;
  varying vec4 vInfo;
  varying vec2 vStyle;
  vec3 rotAxis(vec3 v, vec3 k, float a) {
    float c = cos(a);
    float s = sin(a);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }
  void main() {
    // Each authored part folds about its own pivot: aInfo.w picks whether it
    // follows the rise (0) or the beat (1), aInfo.z delays it within that.
    float art = mix(uGrowArt, uOpenArt, aInfo.w);
    float fold = smoothstep(aInfo.z, aInfo.z + 0.5, art) * aHinge.w * uSwing;
    vec3 p = position;
    vec3 n = normal;
    if (abs(fold) > 1e-4 && dot(aHinge.xyz, aHinge.xyz) > 0.5) {
      p = aPivot + rotAxis(position - aPivot, aHinge.xyz, fold);
      n = rotAxis(normal, aHinge.xyz, fold);
    }
    mat4 model = modelMatrix;
    #ifdef USE_INSTANCING
      model = modelMatrix * instanceMatrix;
    #endif
    vec4 wp = model * vec4(p, 1.0);
    vWorld = wp.xyz;
    vNormalW = normalize(mat3(model) * n);
    vSeed = aSeed;
    vSpan = aStyle.z;
    vEdge = aEdge;
    vInfo = aInfo;
    vStyle = aStyle.xy;
    vec4 mv = viewMatrix * wp;
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

/*
 * Energy over a dark body. The deep stop fills the faces that look at the
 * camera, the body colour climbs the span and the lit side, and the light
 * tint rides the silhouette as a fresnel shell, so the rig reads as a volume
 * of something rather than as its own outline. Hot parts and arrises glow on
 * top and feed the bloom.
 */
const DETAIL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uEdge;
  uniform float uRim;
  uniform float uDeep;
  uniform float uDissolve;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform vec3 uLightDir;
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vSeed;
  varying float vSpan;
  varying float vViewZ;
  varying vec3 vEdge;
  varying vec4 vInfo;
  varying vec2 vStyle;
  ${noiseGLSL}
  ${commonGLSL}
  void main() {
    vec3 n = normalize(vNormalW);
    if (!gl_FrontFacing) n = -n;
    vec3 view = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - abs(dot(n, view)), 2.2);
    float lit = clamp(dot(n, normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0);
    float pat = clamp(step(0.6, abs(sin(vWorld.x * 12.0 + vWorld.z * 12.0 + uTime * 2.0))), 0.0, 1.0);
    float form = clamp(0.15 + 0.45 * vSpan + 0.4 * lit, 0.0, 1.0);
    vec3 col = mix(uColorC, uColorB, mix(1.0, form, uDeep));
    col *= 0.86 + 0.28 * fract(vInfo.y * 0.61803 + vInfo.x * 0.37);
    col = mix(col, uColorC, pat * 0.35 * uDeep);
    col += uColorB * pat * 0.22 * uGlow;
    // The fresnel shell.
    col += mix(uColorB, uColorA, rim) * rim * uRim * uGlow * 1.15;
    // Hot core parts breathe.
    col += mix(uColorB, uColorA, 0.6) * vStyle.y * (1.1 + 0.5 * sin(uTime * 3.0 + vInfo.x * 1.7)) * uGlow;
    // Arrises: a hairline, dropped once a triangle is too small to carry one.
    float edge = min(min(vEdge.x, vEdge.y), vEdge.z);
    float slope = fwidth(edge) + 1e-4;
    float line = (1.0 - smoothstep(slope * 0.6, slope * 1.7, edge)) * (1.0 - smoothstep(0.14, 0.3, slope)) * vStyle.x;
    col += uColorA * line * uEdge * 0.3;
    col *= 0.9 + 0.1 * sin(uTime * (3.0 + vSeed * 5.0) + vSeed * 31.0);
    float mask = uOpacity * clamp(0.72 + 0.28 * rim + 0.3 * vStyle.y + 0.2 * line, 0.0, 1.0);
    if (uDissolve > 0.0) {
      float cut = snoise01(vWorld * 1.7 + vec3(vSeed * 9.0, uTime * 0.2, 0.0));
      mask *= smoothstep(uDissolve, uDissolve + 0.12, cut);
      col += uColorA * (1.0 - smoothstep(uDissolve, uDissolve + 0.08, cut)) * 1.5;
    }
    if (mask < 0.02) discard;
    vec2 screenUV = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    mask *= softFade(uSceneDepth, screenUV, vViewZ, uCameraNear, uCameraFar, 0.3);
    if (mask < 0.02) discard;
    gl_FragColor = vec4(col * uGlobalGlow, mask);
  }
`;


function shapeUniforms() {
  return {
    uCenter: { value: new Vector3() },
    uOrigin: { value: new Vector3() },
    uDir: { value: new Vector3(0, 0, 1) },
    uSide: { value: new Vector3(1, 0, 0) },
    uRadius: { value: 1 },
    uLength: { value: 1 },
    uHeight: { value: 1 },
    uThickness: { value: 0.3 },
    uCount: { value: 6 },
    uSpin: { value: 0 },
    uOpen: { value: 1 },
    uGrow: { value: 1 },
    uAlong: { value: 1 },
    uSeed: { value: 0 }
  };
}

function writeShape(u, st, spin) {
  u.uCenter.value.copy(st.center);
  u.uOrigin.value.copy(st.origin);
  u.uDir.value.copy(st.dir);
  u.uSide.value.copy(st.side);
  u.uRadius.value = st.radius;
  u.uLength.value = st.length;
  u.uHeight.value = st.height;
  u.uThickness.value = st.thickness;
  u.uCount.value = st.count;
  u.uSpin.value = spin;
  u.uOpen.value = st.open;
  u.uGrow.value = st.grow;
  u.uAlong.value = st.along;
  u.uSeed.value = st.seed;
}

export function createLeyWhipBodyMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      ...shapeUniforms(),
      uDissolve: { value: 0 },
      uSoftFade: { value: 0.4 },
      uOpacity: { value: 1 },
      uGlow: { value: 1 },
      uEdge: { value: 2 },
      uPhrase: { value: 0 },
      uColorA: { value: new Color() },
      uColorB: { value: new Color() },
      uColorC: { value: new Color() }
    }),
    vertexShader: BODY_VERTEX,
    fragmentShader: BODY_FRAGMENT
  });
  material.userData.sync = (st) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    writeShape(u, st, st.spin);
    u.uDissolve.value = st.dissolve;
    u.uSoftFade.value = c.softFade;
    u.uOpacity.value = c.bodyOpacity * g.opacity * st.fade;
    u.uGlow.value = c.bodyGlow * g.glow * st.pulse;
    u.uEdge.value = c.edgeGlow * g.glow * st.pulse;
    u.uPhrase.value = st.phrase;
    u.uColorA.value.copy(getColor(c.colorA));
    u.uColorB.value.copy(getColor(c.colorB));
    u.uColorC.value.copy(getColor(c.colorC));
  };
  return material;
}

export function createLeyWhipLensMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      ...shapeUniforms(),
      uWarp: { value: 1 },
      uDissolve: { value: 0 },
      uPhrase: { value: 0 }
    }),
    vertexShader: BODY_VERTEX,
    fragmentShader: LENS_FRAGMENT
  });
  material.userData.sync = (st) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    writeShape(u, st, st.spin);
    u.uDissolve.value = st.dissolve;
    u.uPhrase.value = st.phrase;
    u.uWarp.value = c.lensWarp * g.distortion * st.fade * (1.0 - st.dissolve);
  };
  return material;
}

export function createLeyWhipGroundMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: sharedUniforms({
      uCenter: { value: new Vector3() },
      uDir: { value: new Vector3(0, 0, 1) },
      uSide: { value: new Vector3(1, 0, 0) },
      uLength: { value: 4 },
      uWidth: { value: 4 },
      uSeed: { value: 0 },
      uGlow: { value: 1 },
      uErode: { value: 0 },
      uOpacity: { value: 1 },
      uPhrase: { value: 0 },
      uLand: { value: 0 },
      uPre: { value: 0 },
      uHeat: { value: 0 },
      uCoat: { value: 0 },
      uColorA: { value: new Color() },
      uColorB: { value: new Color() },
      uColorStain: { value: new Color() },
      uColorHot: { value: new Color() }
    }),
    vertexShader: GROUND_VERTEX,
    fragmentShader: GROUND_FRAGMENT
  });
  material.userData.sync = (st) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    u.uCenter.value.copy(st.groundCenter);
    u.uDir.value.copy(st.dir);
    u.uSide.value.copy(st.side);
    u.uLength.value = Math.max(0.2, st.foot);
    u.uWidth.value = Math.max(0.2, st.footWidth);
    u.uSeed.value = st.seed;
    u.uGlow.value = c.groundGlow * g.glow;
    u.uErode.value = st.erode;
    u.uOpacity.value = c.groundOpacity * g.opacity;
    u.uPhrase.value = st.phrase;
    u.uLand.value = st.land;
    u.uPre.value = st.pre;
    u.uHeat.value = c.groundHeat * st.heat;
    u.uCoat.value = c.groundCoat;
    u.uColorA.value.copy(getColor(c.colorGroundA));
    u.uColorB.value.copy(getColor(c.colorGroundB));
    u.uColorStain.value.copy(getColor(c.colorGroundStain));
    u.uColorHot.value.copy(getColor(c.colorB));
  };
  return material;
}

export function createLeyWhipVoiceMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      ...shapeUniforms(),
      uDissolve: { value: 0 },
      uOpacity: { value: 1 },
      uGlow: { value: 1 },
      uPhrase: { value: 0 },
      uColorA: { value: new Color() },
      uColorB: { value: new Color() }
    }),
    vertexShader: VOICE_VERTEX,
    fragmentShader: VOICE_FRAGMENT
  });
  material.userData.sync = (st) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    writeShape(u, st, st.voiceSpin);
    u.uDissolve.value = st.dissolve;
    u.uOpacity.value = c.bodyOpacity * c.voiceOpacity * g.opacity * st.fade;
    u.uGlow.value = c.bodyGlow * g.glow * 1.25 * st.pulse;
    u.uPhrase.value = st.phrase;
    u.uColorA.value.copy(getColor(c.colorVoiceA));
    u.uColorB.value.copy(getColor(c.colorVoiceB));
  };
  return material;
}

/**
 * `rig` true builds the hero rig's material: the same shader, its own look.
 * arcane is energy: emissive over a dark body, normal-blended and
 * depth-writing, on LAYER.VFX.
 */
export function createLeyWhipDetailMaterial(rig = false) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uOpacity: { value: 1 },
      uGlow: { value: 1 },
      uEdge: { value: 1 },
      uRim: { value: 1 },
      uDeep: { value: 0.75 },
      uDissolve: { value: 0 },
      uGrowArt: { value: 0 },
      uOpenArt: { value: 0 },
      uSwing: { value: 1 },
      uColorA: { value: new Color() },
      uColorB: { value: new Color() },
      uColorC: { value: new Color() }
    }),
    vertexShader: DETAIL_VERTEX,
    fragmentShader: DETAIL_FRAGMENT
  });
  material.userData.solid = false;
  const u = material.uniforms;
  material.userData.sync = (st) => {
    const c = settings[ID];
    const g = settings.global;
    const k = rig ? 'hero' : 'detail';
    const K = rig ? 'Hero' : 'Detail';
    u.uOpacity.value = c[k + 'Opacity'] * g.opacity * st.fade;
    u.uGlow.value = c[k + 'Glow'] * g.glow * st.pulse;
    u.uEdge.value = c[k + 'Edge'];
    u.uRim.value = g.fresnel;
    u.uDeep.value = c[k + 'Deep'];
    u.uSwing.value = c[k + 'Swing'];
    u.uGrowArt.value = Math.min(1, Math.max(0, st.grow));
    u.uOpenArt.value = Math.min(1, Math.max(0, st.beat));
    u.uDissolve.value = st.dissolve * 0.6;
    u.uColorA.value.copy(getColor(c['color' + K + 'A']));
    u.uColorB.value.copy(getColor(c['color' + K + 'B']));
    u.uColorC.value.copy(getColor(c['color' + K + 'C']));
  };
  return material;
}

/* ---- the trail: the line cast's wake, along its own shear path (LineTrail.js) ---- */

const TRAIL_VERTEX = /* glsl */ `

  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uLength;
  uniform float uRadius;
  uniform float uHeight;
  uniform float uThickness;
  uniform float uLanes;
  uniform float uAlong;
  uniform float uTravel;
  uniform float uSince;
  uniform float uLife;
  uniform float uWidth;
  vec3 trailPath(float s, float lane) {
    vec3 p = uOrigin + uDir * (s * uLength) + uSide * (sin(s * 3.1415926) * uRadius * 0.6);
    p.y = uHeight * 0.32;
    return p;
  }
  float trailPass(float s, float lane) {
    return s;
  }
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying float vAge;
  varying vec3 vWorld;
  varying float vViewZ;
  void main() {
    float s = position.x;
    float lane = position.z;
    vec3 p = trailPath(s, lane);
    vec3 t = trailPath(min(s + 0.01, 1.0), lane) - trailPath(max(s - 0.01, 0.0), lane);
    // Seconds since the head crossed this point; negative ahead of the head.
    float age = (uAlong - trailPass(s, lane)) * uTravel + uSince;
    float k = clamp(age / max(uLife, 0.05), 0.0, 1.0);
    float w = uWidth * pow(1.0 - k, 0.7) * smoothstep(-0.01, 0.06, age) * smoothstep(0.0, 0.04, s);
    w *= step(lane, uLanes - 0.5);
    vec3 across = normalize(cross(normalize(t + vec3(0.0, 1e-4, 0.0)), cameraPosition - p));
    p += across * position.y * w;
    vUv = vec2(s, position.y);
    vLocal = s;
    vAlong = s;
    vAge = age / max(uLife, 0.05);
    vWorld = p;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const TRAIL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uLength;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uEdge;
  uniform float uCore;
  uniform float uBreakup;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;
  varying vec2 vUv;
  varying float vLocal;
  varying float vAlong;
  varying float vAge;
  varying vec3 vWorld;
  varying float vViewZ;
  ${noiseGLSL}
  ${commonGLSL}
  void main() {
    if (vAge < 0.0 || vAge > 1.0) discard;
    float x = abs(vUv.y);
    float field = abs(sin(atan(vUv.y - 0.5, vUv.x - 0.5) * 6.00 + vLocal * 3.63));
    float carved = clamp(field, 0.0, 1.0);
    vec3 col = mix(uColorC, uColorA, carved);
    col += uColorB * step(0.62, carved) * uEdge * 0.8;
    float core = (1.0 - smoothstep(0.0, 0.32, x)) * (1.0 - vAge);
    col = mix(col, uColorB, core * uCore);
    // Breaks up from the tail forward, the way an old beam goes to embers.
    float n = snoise01(vec3(vLocal * uLength * 1.3 - uTime * 0.7, vUv.y * 1.4, uSeed));
    float hold = smoothstep(vAge * uBreakup - 0.10, vAge * uBreakup + 0.06, n);
    float mask = (1.0 - smoothstep(0.5, 1.0, x)) * hold * pow(1.0 - vAge, 1.2) * uOpacity;
    if (mask < 0.01) discard;
    vec2 screenUV = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    mask *= softFade(uSceneDepth, screenUV, vViewZ, uCameraNear, uCameraFar, 0.25);
    gl_FragColor = vec4(col * mask * uGlow * uGlobalGlow, mask);
  }
`;

const SCAR_VERTEX = /* glsl */ `

  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uLength;
  uniform float uRadius;
  uniform float uHeight;
  uniform float uThickness;
  uniform float uLanes;
  uniform float uAlong;
  uniform float uTravel;
  uniform float uSince;
  uniform float uLife;
  uniform float uWidth;
  vec3 trailPath(float s, float lane) {
    vec3 p = uOrigin + uDir * (s * uLength) + uSide * (sin(s * 3.1415926) * uRadius * 0.6);
    p.y = uHeight * 0.32;
    return p;
  }
  float trailPass(float s, float lane) {
    return s;
  }
  varying vec2 vUv;
  varying float vAge;
  varying vec3 vWorld;
  varying float vViewZ;
  void main() {
    float s = position.x;
    float lane = position.z;
    vec3 p = trailPath(s, lane);
    vec3 t = trailPath(min(s + 0.01, 1.0), lane) - trailPath(max(s - 0.01, 0.0), lane);
    t.y = 0.0;
    float age = (uAlong - trailPass(s, lane)) * uTravel + uSince;
    float w = uWidth * smoothstep(-0.01, 0.1, age) * smoothstep(0.0, 0.05, s) * step(lane, uLanes - 0.5);
    vec3 across = normalize(cross(normalize(t + vec3(1e-4, 0.0, 0.0)), vec3(0.0, 1.0, 0.0)));
    p += across * position.y * w;
    p.y = 0.035;
    vUv = vec2(s, position.y);
    vAge = age / max(uLife, 0.05);
    vWorld = p;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vViewZ = mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const SCAR_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uLength;
  uniform float uOpacity;
  uniform float uGlow;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uGlobalGlow;
  varying vec2 vUv;
  varying float vAge;
  varying vec3 vWorld;
  varying float vViewZ;
  ${noiseGLSL}
  ${commonGLSL}
  void main() {
    if (vAge < 0.0 || vAge > 1.0) discard;
    float x = abs(vUv.y);
    float along = vUv.x * uLength;
    float grain = snoise(vec3(vWorld.xz * 1.1, uSeed)) * 0.5 + 0.5;
    float seam = step(0.55, abs(sin(along * 3.0 + uSeed))) * (1.0 - smoothstep(0.0, 0.3, x));
    seam = clamp(seam, 0.0, 1.0);
    float cool = 1.0 - vAge;
    float mask = (1.0 - smoothstep(0.55, 1.0, x + (grain - 0.5) * 0.35)) * (0.45 + 0.55 * grain);
    mask *= (1.0 - smoothstep(0.6, 1.0, vAge)) * uOpacity;
    if (mask < 0.01) discard;
    // Dark scorched bed, with the element's hot seam cooling out of it.
    vec3 col = uColorB * 0.35 + uColorA * seam * cool * cool * uGlow;
    vec2 screenUV = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    mask *= softFade(uSceneDepth, screenUV, vViewZ, uCameraNear, uCameraFar, 0.4);
    gl_FragColor = vec4(col * uGlobalGlow, mask * (0.55 + 0.45 * seam));
  }
`;

function trailUniforms() {
  return {
    uOrigin: { value: new Vector3() },
    uDir: { value: new Vector3(0, 0, 1) },
    uSide: { value: new Vector3(1, 0, 0) },
    uLength: { value: 1 },
    uRadius: { value: 1 },
    uHeight: { value: 1 },
    uThickness: { value: 0.3 },
    uLanes: { value: 1 },
    uAlong: { value: 0 },
    uTravel: { value: 0.5 },
    uSince: { value: 0 },
    uLife: { value: 1 },
    uWidth: { value: 0.3 },
    uSeed: { value: 0 },
    uOpacity: { value: 1 },
    uGlow: { value: 1 }
  };
}

function writeTrail(u, st, trail, travel, life, width, opacity, glow) {
  u.uOrigin.value.copy(st.origin);
  u.uDir.value.copy(st.dir);
  u.uSide.value.copy(st.side);
  u.uLength.value = st.length;
  u.uRadius.value = st.radius;
  u.uHeight.value = st.height;
  u.uThickness.value = st.thickness;
  u.uLanes.value = trail.lanes;
  u.uAlong.value = trail.along;
  u.uTravel.value = travel;
  u.uSince.value = trail.since;
  u.uLife.value = life;
  u.uWidth.value = width;
  u.uSeed.value = st.seed;
  u.uOpacity.value = opacity;
  u.uGlow.value = glow;
}

/** The ribbon along the path. `travel` is the seconds the head takes over the whole line. */
export function createLeyWhipTrailMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      ...trailUniforms(),
      uEdge: { value: 1 },
      uCore: { value: 1 },
      uBreakup: { value: 1 },
      uColorA: { value: new Color() },
      uColorB: { value: new Color() },
      uColorC: { value: new Color() }
    }),
    vertexShader: TRAIL_VERTEX,
    fragmentShader: TRAIL_FRAGMENT
  });
  material.userData.sync = (st, trail, travel) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    writeTrail(u, st, trail, travel, c.trailLife * g.lifetime, c.trailWidth, c.trailOpacity * g.opacity, c.trailGlow * g.glow);
    // The body's edge term is tuned for a small shape; along a whole line it would go white.
    u.uEdge.value = c.edgeGlow * g.glow * 0.3;
    u.uCore.value = c.trailCore;
    u.uBreakup.value = c.trailBreakup;
    u.uColorA.value.copy(getColor(c.colorA));
    u.uColorB.value.copy(getColor(c.colorB));
    u.uColorC.value.copy(getColor(c.colorC));
  };
  return material;
}

/** The scar the path leaves on the floor, cooling from the element's seam to a dark bed. */
export function createLeyWhipScarMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: sharedUniforms({
      ...trailUniforms(),
      uColorA: { value: new Color() },
      uColorB: { value: new Color() }
    }),
    vertexShader: SCAR_VERTEX,
    fragmentShader: SCAR_FRAGMENT
  });
  material.userData.sync = (st, trail, travel) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    writeTrail(u, st, trail, travel, c.scarLife * g.lifetime, c.scarWidth, c.scarOpacity * g.opacity, c.scarGlow * g.glow);
    u.uColorA.value.copy(getColor(c.colorScarA));
    u.uColorB.value.copy(getColor(c.colorScarB));
  };
  return material;
}

/* ------------------------------------------------------------------------ */
/* The cast-local signature: the ley cord, its halo, the fissure, the slabs  */
/* ------------------------------------------------------------------------ */

/** Sideways cracks the fissure shader can draw (the ability fills these). */
export const MAX_BRANCHES = 20;

const CORD_VERTEX = /* glsl */ `
  uniform float uInflate;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec2 vUv;
  void main() {
    vec3 p = position + normal * uInflate * (1.0 - 0.55 * uv.x);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * The cord: a braided sheath of deep indigo, lit by the sun, with two ley
 * strands twisted round it whose seams glow body-blue; pulses of pale light
 * run down the braid toward the tip, and the tip itself runs hot. On the
 * exit it is eaten from noise behind a hot edge as it sinks into the crack.
 */
const CORD_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3  uLightDir;
  uniform float uGlobalGlow;
  uniform vec3  uDeep;
  uniform vec3  uBody;
  uniform vec3  uSeam;
  uniform vec3  uHot;
  uniform float uSeamGlow;
  uniform float uPulseGlow;
  uniform float uPulseRate;
  uniform float uRimGlow;
  uniform float uLen;
  uniform float uSink;
  uniform float uSlam;
  uniform float uSeed;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    float q = vUv.x;
    float n = snoise01(vec3(vWorld * 3.1 + uSeed));
    float eat = uSink * 1.08 - 0.04;
    if (n < eat) discard;
    float burn = (1.0 - smoothstep(0.0, 0.06, n - eat)) * step(0.001, uSink);

    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(vNormalW);
    if (dot(N, V) < 0.0) N = -N;
    vec3 L = normalize(uLightDir);
    float ndl = max(dot(N, L), 0.0);
    float ndv = clamp(dot(N, V), 0.0, 1.0);

    // Two strands braided round the cord: the seams between them glow.
    float metres = q * uLen;
    float braid = sin(vUv.y * 6.2831853 * 2.0 + metres * 5.5);
    float seam = 1.0 - smoothstep(0.0, 0.32, abs(braid));
    float strand = smoothstep(-0.2, 0.9, braid);
    float grain = snoise01(vec3(vUv.y * 9.0, metres * 3.0, uSeed));

    vec3 albedo = mix(uDeep, uBody, 0.25 + 0.45 * strand * grain);
    vec3 color = albedo * (0.22 + 1.0 * ndl) + albedo * 0.25 * (0.5 + 0.5 * N.y);
    color += uSeam * pow(1.0 - ndv, 2.5) * uRimGlow * uGlobalGlow;

    // Pulses run down the braid toward the tip.
    float ph = fract(metres * 0.32 - uTime * uPulseRate + uSeed);
    float pulse = smoothstep(0.82, 0.97, ph) * (1.0 - smoothstep(0.97, 1.0, ph));
    float flick = 0.8 + 0.2 * sin(uTime * 23.0 + metres * 4.0);
    color = mix(color, uDeep * 0.5 + uSeam * uSeamGlow * flick * uGlobalGlow, seam * 0.85);
    color += mix(uSeam, uHot, pulse) * pulse * (0.35 + 0.65 * seam) * uPulseGlow * uGlobalGlow;

    // The tip runs hot; the slam flashes the whole braid pale for a moment.
    float tip = smoothstep(0.86, 1.0, q);
    color += mix(uSeam, uHot, tip) * tip * 1.2 * uGlobalGlow;
    color += uHot * seam * uSlam * 1.4 * uGlobalGlow;

    color = mix(color, uHot * 1.6 * uGlobalGlow, burn);
    color *= mix(vec3(.54,.51,.65),vec3(1.10),clamp(ndl * .45 + pulse * .68 + seam * .36 + burn,0.0,1.0));
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** The halo: a soft additive shell round the cord, brightest seen face on. */
const HALO_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uGlobalGlow;
  uniform vec3  uSeam;
  uniform vec3  uHot;
  uniform vec3  uDeep;
  uniform float uGlow;
  uniform float uLen;
  uniform float uSink;
  uniform float uPulseRate;
  uniform float uSeed;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec2 vUv;
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(vNormalW);
    float ndv = abs(dot(N, V));
    float metres = vUv.x * uLen;
    float ph = fract(metres * 0.32 - uTime * uPulseRate + uSeed);
    float pulse = smoothstep(0.75, 0.97, ph) * (1.0 - smoothstep(0.97, 1.0, ph));
    float a = pow(ndv, 2.2) * (1.0 - uSink) * (0.55 + 0.45 * pulse);
    vec3 color = mix(uDeep * 2.0 + uSeam * 0.35, uSeam, 0.5 + 0.5 * pulse) * uGlow * uGlobalGlow;
    gl_FragColor = vec4(color * a, 1.0);
  }
`;

function cordUniforms() {
  return sharedUniforms({
    uInflate: { value: 0 },
    uDeep: { value: new Color() },
    uBody: { value: new Color() },
    uSeam: { value: new Color() },
    uHot: { value: new Color() },
    uSeamGlow: { value: 1 },
    uPulseGlow: { value: 1 },
    uPulseRate: { value: 1 },
    uRimGlow: { value: 0.5 },
    uGlow: { value: 1 },
    uLen: { value: 1 },
    uSink: { value: 0 },
    uSlam: { value: 0 },
    uSeed: { value: 0 }
  });
}

function writeCord(u, p) {
  const c = settings[ID];
  const g = settings.global;
  u.uDeep.value.copy(getColor(c.colorWhipDeep));
  u.uBody.value.copy(getColor(c.colorWhip));
  u.uSeam.value.copy(getColor(c.colorWhipSeam));
  u.uHot.value.copy(getColor(c.colorWhipHot));
  u.uSeamGlow.value = c.whipSeamGlow * g.shaderIntensity;
  u.uPulseGlow.value = c.whipPulseGlow * g.shaderIntensity;
  u.uPulseRate.value = c.whipPulseRate * g.animationSpeed;
  u.uRimGlow.value = c.whipRimGlow * g.fresnel;
  u.uLen.value = p.len;
  u.uSink.value = p.sink;
  u.uSlam.value = p.slam;
  u.uSeed.value = p.seed;
}

/** The cord itself: opaque, lit, braided. */
export function createLeyWhipCordMaterial() {
  const material = new ShaderMaterial({
    transparent: false,
    depthWrite: true,
    depthTest: true,
    side: FrontSide,
    toneMapped: false,
    uniforms: cordUniforms(),
    vertexShader: CORD_VERTEX,
    fragmentShader: CORD_FRAGMENT
  });
  /** @param {object} p  len, sink, slam, seed */
  material.userData.sync = (p) => writeCord(material.uniforms, p);
  return material;
}

/** The halo round the cord: additive, inflated along the normals. */
export function createLeyWhipHaloMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    side: FrontSide,
    toneMapped: false,
    uniforms: cordUniforms(),
    vertexShader: CORD_VERTEX,
    fragmentShader: HALO_FRAGMENT
  });
  material.userData.sync = (p) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    writeCord(u, p);
    u.uInflate.value = c.whipHalo;
    u.uGlow.value = c.whipHaloGlow * g.glow * g.opacity;
  };
  return material;
}

const FISSURE_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * The ley line cracked open on the floor. A main crack follows the snaking
 * ley path the cord lies along, opening behind the head as it passes; from it
 * the sideways cracks run out (the spell's name), each a jagged seam that
 * grows from the main line, white-hot at its running tip and cooling through
 * pale and body blue to a deep indigo wall. Round every crack the floor is
 * darkened and heaved (a filled bed, not an outline). Through the linger, ley
 * pulses run out along the cracks; at the end the seams cool and seal.
 */
const FISSURE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uGlobalGlow;
  uniform vec3  uOrigin;
  uniform vec3  uDir;
  uniform vec3  uSide;
  uniform float uFront;
  uniform float uAmp;
  uniform float uWave;
  uniform float uPhase;
  uniform float uRamp;
  uniform float uMainW;
  uniform float uBedW;
  uniform float uOpen;
  uniform float uHeat;
  uniform float uCool;
  uniform float uBranchW;
  uniform float uJag;
  uniform float uPulseRate;
  uniform float uPulseGlow;
  uniform float uGlow;
  uniform float uOpacity;
  uniform float uSeal;
  uniform float uSeed;
  uniform int   uBranchCount;
  uniform vec4  uBranchA[${MAX_BRANCHES}];
  uniform vec4  uBranchB[${MAX_BRANCHES}];
  uniform vec3  uDeepC;
  uniform vec3  uBedC;
  uniform vec3  uWallC;
  uniform vec3  uSeamC;
  uniform vec3  uPaleC;
  uniform vec3  uHotC;
  varying vec3 vWorld;
  ${noiseGLSL}

  // Seam colour from heat: deep wall -> body -> pale -> hot (HDR only at the top).
  vec3 ramp(float h) {
    vec3 c = mix(uWallC, uSeamC, smoothstep(0.0, 0.35, h));
    c = mix(c, uPaleC, smoothstep(0.35, 0.75, h));
    return mix(c, uHotC * 1.6, smoothstep(0.8, 1.0, h));
  }

  void main() {
    vec2 p = vWorld.xz;
    vec2 d = p - uOrigin.xz;
    float s = dot(d, uDir.xz);
    float l = dot(d, uSide.xz);
    float grain = snoise01(vec3(p * 2.6, uSeed));
    float mott = snoise01(vec3(p * 0.7, uSeed + 4.0));

    // The main crack along the snaking ley path, open up to the head.
    float env = smoothstep(0.0, uRamp, s);
    float path = uAmp * env * sin(s * uWave + uPhase);
    float jag = (snoise(vec3(s * 1.9, uSeed, 1.0)) * 0.7 + snoise(vec3(s * 5.3, uSeed, 2.0)) * 0.3) * uJag * 0.6;
    float lat = l - path - jag;
    float reach = smoothstep(uFront + 0.15, uFront - 0.25, s) * smoothstep(0.15, 0.6, s);
    float mw = max(uMainW * uOpen, 0.02);
    float main = (1.0 - smoothstep(0.55, 1.0, abs(lat) / mw)) * reach;
    float bedW = uBedW * (0.42 + 0.2 * mott + 0.15 * (grain - 0.5));
    float bed = (1.0 - smoothstep(bedW * 0.5, bedW, abs(lat))) * reach;
    float age = max(uFront - s, 0.0);
    float mainHeat = uHeat * (0.45 + 0.55 * exp(-age / max(uCool, 0.05)));
    float ph = fract(s * 0.28 - uTime * uPulseRate + uSeed);
    float mainPulse = smoothstep(0.8, 0.97, ph) * (1.0 - smoothstep(0.97, 1.0, ph));

    float crack = main;
    float heat = mainHeat;
    float pulse = mainPulse;

    // The sideways cracks.
    for (int i = 0; i < ${MAX_BRANCHES}; i++) {
      if (i >= uBranchCount) break;
      vec4 A = uBranchA[i];
      vec4 B = uBranchB[i];
      if (B.y <= 0.001) continue;
      vec2 e = p - A.xy;
      float t = dot(e, A.zw);
      float run = B.x * B.y;
      if (t < -0.3 || t > run + 0.4) continue;
      float perp = dot(e, vec2(-A.w, A.z));
      float bj = (snoise(vec3(t * 2.3, B.w, 3.0)) * 0.7 + snoise(vec3(t * 6.1, B.w, 4.0)) * 0.3) * uJag * smoothstep(0.0, 0.5, t);
      float off = abs(perp - bj);
      float w = uBranchW * (1.0 - 0.78 * clamp(t / max(B.x, 0.1), 0.0, 1.0)) * uOpen;
      float tipCut = smoothstep(run + 0.05, run - 0.15, t) * smoothstep(-0.25, 0.05, t);
      float bc = (1.0 - smoothstep(0.5, 1.0, off / max(w, 0.015))) * tipCut;
      float bb = (1.0 - smoothstep(0.4, 1.0, off / max(w * 5.5, 0.08))) * tipCut;
      bed = max(bed, bb * (0.75 + 0.25 * mott));
      float bh = B.z * (0.5 + 0.5 * exp(-max(run - t, 0.0) / 0.5));
      float bp = fract(t * 0.45 - uTime * uPulseRate * 1.3 + B.w);
      float bpulse = smoothstep(0.78, 0.97, bp) * (1.0 - smoothstep(0.97, 1.0, bp));
      if (bc > crack) {
        crack = bc;
        heat = bh;
        pulse = bpulse;
      }
    }

    // The bed: a filled, darkened and heaved floor round the cracks.
    vec3 color = mix(uDeepC, uBedC, 0.3 + 0.55 * mott) * (0.55 + 0.45 * grain);
    float alpha = bed * (0.78 + 0.2 * mott);
    // The crack: a dark wall with the seam glowing at its bottom.
    float seam = crack * (1.0 - uSeal);
    float h = clamp(heat, 0.0, 1.0);
    vec3 seamCol = ramp(h);
    color = mix(color, uDeepC * 0.4, crack * 0.85);
    color += mix(seamCol, uPaleC, 0.2 * h) * seam * (0.5 + 1.4 * h) * uGlow * uGlobalGlow * (0.7 + 0.3 * grain);
    color += mix(uSeamC, uPaleC, 0.6) * seam * pulse * uPulseGlow * uGlobalGlow;
    alpha = max(alpha, crack * 0.97);

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0) * uOpacity);
  }
`;

export function createLeyWhipFissureMaterial() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    uniforms: sharedUniforms({
      uOrigin: { value: new Vector3() },
      uDir: { value: new Vector3(0, 0, 1) },
      uSide: { value: new Vector3(1, 0, 0) },
      uFront: { value: 0 },
      uAmp: { value: 0 },
      uWave: { value: 1 },
      uPhase: { value: 0 },
      uRamp: { value: 1 },
      uMainW: { value: 0.2 },
      uBedW: { value: 1 },
      uOpen: { value: 0 },
      uHeat: { value: 0 },
      uCool: { value: 1 },
      uBranchW: { value: 0.1 },
      uJag: { value: 0.2 },
      uPulseRate: { value: 1 },
      uPulseGlow: { value: 1 },
      uGlow: { value: 1 },
      uOpacity: { value: 1 },
      uSeal: { value: 0 },
      uSeed: { value: 0 },
      uBranchCount: { value: 0 },
      uBranchA: { value: Array.from({ length: MAX_BRANCHES }, () => new Vector4()) },
      uBranchB: { value: Array.from({ length: MAX_BRANCHES }, () => new Vector4()) },
      uDeepC: { value: new Color() },
      uBedC: { value: new Color() },
      uWallC: { value: new Color() },
      uSeamC: { value: new Color() },
      uPaleC: { value: new Color() },
      uHotC: { value: new Color() }
    }),
    vertexShader: FISSURE_VERTEX,
    fragmentShader: FISSURE_FRAGMENT
  });
  /**
   * @param {object} p  origin, dir, side, front, amp, wave, phase, ramp, open,
   *   heat, seal, alpha, seed, count, branchA[], branchB[] (Vector4 arrays the
   *   ability owns; copied in, no allocation)
   */
  material.userData.sync = (p) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    u.uOrigin.value.copy(p.origin);
    u.uDir.value.copy(p.dir);
    u.uSide.value.copy(p.side);
    u.uFront.value = p.front;
    u.uAmp.value = p.amp;
    u.uWave.value = p.wave;
    u.uPhase.value = p.phase;
    u.uRamp.value = p.ramp;
    u.uMainW.value = c.fissureWidth;
    u.uBedW.value = c.fissureBed;
    u.uOpen.value = p.open;
    u.uHeat.value = p.heat;
    u.uCool.value = Math.max(0.2, c.speed * 0.06);
    u.uBranchW.value = c.branchWidth;
    u.uJag.value = c.branchJag * (0.5 + 0.5 * g.noiseStrength);
    u.uPulseRate.value = c.fissurePulseRate * g.animationSpeed;
    u.uPulseGlow.value = c.fissurePulseGlow * g.shaderIntensity;
    u.uGlow.value = c.fissureGlow * g.glow;
    u.uOpacity.value = c.fissureOpacity * g.opacity * p.alpha;
    u.uSeal.value = p.seal;
    u.uSeed.value = p.seed;
    u.uBranchCount.value = p.count;
    for (let i = 0; i < MAX_BRANCHES; i++) {
      u.uBranchA.value[i].copy(p.branchA[i]);
      u.uBranchB.value[i].copy(p.branchB[i]);
    }
    u.uDeepC.value.copy(getColor(c.colorFissureDeep));
    u.uBedC.value.copy(getColor(c.colorFissure));
    u.uWallC.value.copy(getColor(c.colorWhipDeep));
    u.uSeamC.value.copy(getColor(c.colorWhipSeam));
    u.uPaleC.value.copy(getColor(c.colorWhipHot));
    u.uHotC.value.copy(getColor(c.colorStreakA));
  };
  return material;
}

const SLAB_VERTEX = /* glsl */ `
  attribute float aKind;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vLocal;
  varying float vKind;
  void main() {
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vec4 world = m * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(m) * normal);
    vLocal = position;
    vKind = aKind;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * The heaved slabs: dark floor stone lit by the sun, its weathered top
 * grained and its freshly broken edges lit from below by the ley light, hot
 * while the crack is fresh and cooling to the deep tone.
 */
const SLAB_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3  uLightDir;
  uniform float uGlobalGlow;
  uniform vec3  uDeep;
  uniform vec3  uBody;
  uniform vec3  uSeam;
  uniform vec3  uHot;
  uniform float uHeat;
  uniform float uEdgeGlow;
  uniform float uSeed;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vLocal;
  varying float vKind;
  ${noiseGLSL}
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(vNormalW);
    if (dot(N, V) < 0.0) N = -N;
    vec3 L = normalize(uLightDir);
    float ndl = max(dot(N, L), 0.0);
    float top = 1.0 - step(0.5, vKind);
    float edge = step(0.5, vKind) * (1.0 - step(1.5, vKind));
    float grain = snoise01(vec3(vWorld * 4.0 + uSeed));
    float crack = 1.0 - smoothstep(0.0, 0.08, abs(snoise(vec3(vWorld.xz * 2.2, uSeed + 7.0))));
    vec3 albedo = mix(uDeep, uBody, 0.25 + 0.55 * grain);
    albedo = mix(albedo, uDeep * 0.6, crack * top * 0.7);
    vec3 color = albedo * (0.18 + 1.05 * ndl) + albedo * 0.22 * (0.5 + 0.5 * N.y);
    color += albedo * pow(max(dot(N, normalize(L + V)), 0.0), 24.0) * 0.35;
    // Broken edges: lit from below by the ley light, strongest low on the edge.
    float low = 1.0 - smoothstep(-1.0, 0.0, vLocal.y);
    float lit = edge * (0.35 + 0.65 * low) + top * crack * 0.25;
    vec3 seamCol = mix(uDeep + uSeam * 0.6, uSeam, clamp(uHeat, 0.0, 1.0));
    seamCol = mix(seamCol, uHot, clamp(uHeat - 0.7, 0.0, 0.3));
    color += seamCol * lit * low * (0.2 + 0.8 * uHeat) * uEdgeGlow * uGlobalGlow;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createLeyWhipSlabMaterial() {
  const material = new ShaderMaterial({
    transparent: false,
    depthWrite: true,
    depthTest: true,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uDeep: { value: new Color() },
      uBody: { value: new Color() },
      uSeam: { value: new Color() },
      uHot: { value: new Color() },
      uHeat: { value: 0 },
      uEdgeGlow: { value: 1 },
      uSeed: { value: 0 }
    }),
    vertexShader: SLAB_VERTEX,
    fragmentShader: SLAB_FRAGMENT
  });
  /** @param {object} p  heat, seed */
  material.userData.sync = (p) => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    u.uDeep.value.copy(getColor(c.colorSlabDeep));
    u.uBody.value.copy(getColor(c.colorSlab));
    u.uSeam.value.copy(getColor(c.colorWhipSeam));
    u.uHot.value.copy(getColor(c.colorWhipHot));
    u.uHeat.value = p.heat;
    u.uEdgeGlow.value = c.slabEdgeGlow * g.shaderIntensity;
    u.uSeed.value = p.seed;
  };
  return material;
}
