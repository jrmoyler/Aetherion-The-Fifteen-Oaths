import { AdditiveBlending, Color, DoubleSide, NormalBlending, ShaderMaterial, Vector3 } from 'three';
import { noiseGLSL } from '../../shaders/lib/noise.glsl.js';
import { commonGLSL } from '../../shaders/lib/common.glsl.js';
import { sharedUniforms } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';

const ID = 'katabatic';

/**
 * Katabatic Sheet — four shaders, none of them shared.
 *
 * Body placement is the shear read (Wind — a katabatic sheet slides downhill along the line and shears sideways).
 * The fragment field is wind-specific (f 10.00 / 3.01, speed 1.45),
 * then carved by this spell's own mask. The lens writes distortion
 * (direction in RG around 0.5, strength in B, coverage in A). The ground
 * pattern belongs to wind, not to a shared stamp. The voice is a
 * second placement — bore — so the cast has a layer that
 * is not the body. Every uniform is filled from settings.katabatic each frame.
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
  

    // descending folded wind sail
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
    float field = abs(sin(vWorld.x * 10.00 + vWorld.z * 3.01 - uTime * 1.45));
    float carved = (1.0 - smoothstep(0.04, 0.48, field));
    vec3 col = mix(uColorC, uColorA, carved);
    col += uColorB * (1.0 - carved) * uGlow;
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
    vec2 dir = vec2(vLocal - 0.5, 0.15); dir = length(dir) < 0.001 ? vec2(1.0, 0.0) : normalize(dir);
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
    float pat = (1.0 - smoothstep(0.0, 0.25, abs(fract(rad * 5.0 - uTime * 0.40) - 0.5)));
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
    float band = 0.5 + 0.5 * sin(vLocal * 10.00 + uTime * 1.45 + uSeed);
    float grain = snoise01(vWorld * 3.01 + vec3(uSeed, uTime * 0.30, 0.0));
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
    float pat = clamp(abs(sin(vSpan * 10.0 - uTime * 5.0 + vSeed * 9.0)), 0.0, 1.0);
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

export function createKatabaticSheetBodyMaterial() {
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

export function createKatabaticSheetLensMaterial() {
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

export function createKatabaticSheetGroundMaterial() {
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

export function createKatabaticSheetVoiceMaterial() {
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
 * wind is energy: emissive over a dark body, normal-blended and
 * depth-writing, on LAYER.VFX.
 */
export function createKatabaticSheetDetailMaterial(rig = false) {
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
    float field = abs(sin(vWorld.x * 10.00 + vWorld.z * 3.01 - uTime * 1.45));
    float carved = clamp(field, 0.0, 1.0);
    vec3 col = mix(uColorC, uColorA, carved);
    col += uColorB * (1.0 - carved) * uGlow;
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
    float seam = (1.0 - smoothstep(0.0, 0.08, abs(fract(x * 3.0 - along * 0.6) - 0.5))) * 0.6;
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
export function createKatabaticSheetTrailMaterial() {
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
export function createKatabaticSheetScarMaterial() {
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
/* The fall wind — cast-local upgrade shaders (slab, rime floor).            */
/* ------------------------------------------------------------------------ */

const SLAB_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uLength;
  uniform float uTail;
  uniform float uHead;
  uniform float uNose;
  uniform float uHeadLen;
  uniform float uHeight;
  uniform float uTailH;
  uniform float uBodyH;
  uniform float uBulge;
  uniform float uOver;
  uniform float uHalfW;
  uniform float uBillow;
  uniform float uBillowLen;
  uniform float uRoll;
  uniform float uShear;
  uniform float uSpread;
  uniform float uSlump;
  uniform float uCleft;
  uniform float uFlutter;
  uniform float uSeed;
  uniform float uShell;
  attribute vec2 aGrid;
  varying vec2 vGrid;
  varying float vH;
  varying float vTn;
  varying float vD;
  varying vec3 vNormalW;
  varying vec3 vWorld;

  ${noiseGLSL}

  // One point of the gravity current: a thin tail at the hand, a tall rolled
  // head, an overhanging nose, billows rolling back, a cleft that splits the
  // head into two lobes once it spreads, and a sideways shear that grows
  // with distance down the line.
  vec3 slabPoint(vec2 g, out float hNorm, out float tn, out float dOut) {
    float d = mix(uTail, uHead + uNose, g.x);
    float x = d - uHead;
    float rise = smoothstep(uHead - uHeadLen, uHead, d);
    float back = clamp((d - uTail) / max(0.01, uHead - uTail), 0.0, 1.0);
    float hb = mix(uTailH, uBodyH, max(rise, back * 0.3));
    tn = clamp(x / max(0.05, uNose), 0.0, 1.0);
    float hn = sqrt(max(0.0, 1.0 - tn * tn));
    // The head is a rolled ridge across the sheet, standing proud of the
    // thinner body behind it; the nose falls from its crest to the floor.
    float q = x / max(0.05, uNose * (0.4 + uBulge));
    float h = x < 0.0 ? max(hb, exp(-q * q)) : hn;
    // Billows ride its back and roll toward the tail.
    float wave = sin((uHead - d) * 6.2831853 / max(0.2, uBillowLen) - uRoll + uSeed * 3.0);
    float bill = uBillow * wave * smoothstep(uTail, uTail + 1.2, d) * (1.0 - tn) * (0.4 + 0.6 * rise);
    float w = uHalfW * mix(0.45, 1.0, rise) * (1.0 + uSpread * (0.3 + 0.7 * rise));
    w *= mix(1.0, 0.8, tn * tn);
    float a = g.y * 1.5707963;
    float across = sin(a) * w;
    float up = cos(a);
    // Offset the leading fingers across the wind. Their shoulders have
    // separate heights and velocities, so the nose rolls in uneven lobes.
    float rolls = 0.5 + 0.5 * cos(g.y * 8.5 + uRoll * 0.42 + uSeed);
    float crown = pow(max(up, 0.0), 0.85) * (0.45 + 0.32 * rolls);
    float lobe = uCleft * uSpread * exp(-g.y * g.y * 9.0) * smoothstep(-uHeadLen, 0.0, x);
    float n = snoise(vec3(d * 0.6 - uTime * 0.9, g.y * 2.2, uSeed));
    float top = uHeight * (1.0 - uSlump);
    // Puffs bulge out of its surface so the outline is lumpy, not glazed.
    float lumps = snoise(vec3(d * 1.1 + uTime * 0.7, g.y * 3.0, uSeed + 5.0)) * 0.5 + 0.5;
    float y = (h * top * crown + bill * crown) * (1.0 - lobe) * (1.0 + 0.14 * n * uFlutter);
    y += crown * h * top * 0.22 * lumps * uFlutter;
    y = max(0.0, y);
    // Shear: the whole sheet bends sideways, more the further down the line;
    // once it spreads, its two lobes slide apart.
    float s = clamp(d / max(1.0, uLength), 0.0, 1.3);
    across += uShear * s * s;
    across += sign(g.y) * uSpread * rise * w * 0.3;
    float hf = clamp(y / max(0.05, h * top), 0.0, 1.0);
    float fwd = uNose * uOver * tn * sin(3.1415927 * hf) * (1.0 - 0.5 * uSlump);
    hNorm = clamp(y / max(0.05, uHeight), 0.0, 1.0);
    fwd += uNose * rise * (rolls - 0.45) * (0.6 + tn);
    dOut = d;
    return uOrigin + uDir * (d + fwd) + uSide * across + vec3(0.0, y + 0.01, 0.0);
  }

  void main() {
    float h0; float t0; float d0;
    float h1; float t1; float d1;
    float h2; float t2; float d2;
    vec3 p = slabPoint(aGrid, h0, t0, d0);
    vec3 pu = slabPoint(aGrid + vec2(0.006, 0.0), h1, t1, d1);
    vec3 pv = slabPoint(aGrid + vec2(0.0, 0.05), h2, t2, d2);
    vNormalW = normalize(cross(pu - p, pv - p) + vec3(0.0, 1e-4, 0.0));
    // The haze layer floats off the core along the normal, swelling and
    // shrinking with its own billows, so the fog reads as layered, not a skin.
    float swell = snoise(vec3(d0 * 0.8 - uTime * 1.4, aGrid.y * 2.5, uSeed + 31.0)) * 0.5 + 0.5;
    p += vNormalW * uShell * (0.5 + 0.8 * swell) * smoothstep(0.0, 0.25, aGrid.x);
    vGrid = aGrid;
    vH = h0;
    vTn = t0;
    vD = d0;
    vWorld = p;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const SLAB_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uGlobalGlow;
  uniform float uShaderIntensity;
  uniform vec3 uLightDir;
  uniform float uOpacity;
  uniform float uLip;
  uniform float uSlumpF;
  uniform float uShell;
  uniform float uShellAlpha;
  uniform float uStreak;
  uniform float uFlow;
  uniform float uFresnel;
  uniform float uDissolve;
  uniform float uSeed;
  uniform vec3 uColorCore;
  uniform vec3 uColorTint;
  uniform vec3 uColorBody;
  uniform vec3 uColorDeep;
  varying vec2 vGrid;
  varying float vH;
  varying float vTn;
  varying float vD;
  varying vec3 vNormalW;
  varying vec3 vWorld;

  ${noiseGLSL}

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorld);
    if (dot(N, V) < 0.0) N = -N;
    // Billowing cold fog: two scales of puffs carried back along the slab,
    // their gradient bending the normal so every puff is lit by the sun.
    float layer = step(0.001, uShell);
    vec3 fp = vec3(vD * 0.9 + uTime * uFlow * (0.35 + 0.4 * layer), vGrid.y * 3.2, vH * 2.6 + uSeed + layer * 7.0);
    float b1 = 1.0 - abs(snoise(fp));
    float b2 = 1.0 - abs(snoise(fp * 2.3 + 4.0));
    float puff = b1 * 0.65 + b2 * 0.35;
    vec3 Nb = normalize(N + (vec3(snoise(fp + 9.0), snoise(fp + 17.0), snoise(fp + 23.0))) * 0.45);
    float lam = clamp(dot(Nb, normalize(uLightDir)) * 0.7 + 0.3, 0.0, 1.0);
    float fres = pow(1.0 - abs(dot(N, V)), 2.0);
    // Driven snow racing back along it in fine lines.
    float st = snoise(vec3((vD + uTime * uFlow) * 0.3, vGrid.y * 18.0, uSeed));
    float streak = smoothstep(0.55, 0.95, st);
    // Ramp: deep in the folds and at the base, saturated cold through the
    // puffs, pale ice only on the sunlit tops of the puffs; no white glaze.
    // Diffuse forward scattering within each billow softens its boundary.
    float vapor = smoothstep(-0.55, 0.65, snoise(fp * 0.76 + b2 * 0.36));
    float t = clamp(0.22 + 0.42 * vapor + 0.17 * lam + 0.12 * vH, 0.0, 1.0);
    vec3 col = mix(uColorDeep, uColorBody, smoothstep(0.1, 0.62, t));
    col = mix(col, uColorTint, smoothstep(0.62, 0.98, t) * 0.7);
    col += uColorTint * streak * uStreak * (0.2 + 0.8 * vH) * 0.35;
    // Spray off the crest of the rolled head: a soft frosty band, not a glaze.
    float crown = 1.0 - smoothstep(0.55, 0.95, abs(vGrid.y));
    float lip = smoothstep(0.0, 0.2, vTn) * (1.0 - smoothstep(0.35, 0.7, vTn)) * crown * smoothstep(0.55, 0.9, puff);
    col += uColorCore * lip * uLip * 0.13 * uShaderIntensity * (1.0 - uSlumpF);
    // Dense through the middle, thin vapour at the limb, ragged where it meets
    // the floor and torn into streamers along the crown; the tail thins out.
    float alpha = uOpacity * smoothstep(0.0, 0.35, vGrid.x) * (0.6 + 0.4 * smoothstep(0.1, 0.5, vH));
    alpha *= mix(1.0, mix(0.3, 0.05, layer), clamp(fres * uFresnel * 1.4, 0.0, 1.0));
    // The haze is thin and torn: puffs, with sky between them.
    alpha *= mix(1.0, smoothstep(0.35, 0.8, puff) * uShellAlpha, layer);
    float fringe = 1.0 - abs(vGrid.y) + (puff - 0.5) * 0.4;
    alpha *= smoothstep(0.0, 0.25, fringe);
    // Open gaps through the core as well as the outer haze, and feather
    // the nose to zero density where its surface meets the floor.
    float density = 0.5 + 0.5 * snoise(fp * 0.84 + vec3(0.0, b2, 0.0));
    alpha *= smoothstep(0.16, 0.69, density + 0.12 * b2);
    alpha *= 1.0 - smoothstep(0.62 + 0.14 * density, 1.0, vTn);
    float tear = snoise(vec3((vD + uTime * uFlow) * 0.45, vGrid.y * 6.0, uSeed + 11.0)) * 0.5 + 0.5;
    alpha *= mix(1.0, smoothstep(0.2, 0.6, tear), smoothstep(0.6, 0.98, vH) * 0.8);
    float dn = snoise(vWorld * 0.85 + vec3(0.0, uTime * 0.4, uSeed)) * 0.5 + 0.5;
    float keep = smoothstep(uDissolve * 1.15 - 0.08, uDissolve * 1.15 + 0.04, dn);
    alpha *= keep * (1.0 - smoothstep(0.30, 0.76, abs(vGrid.y))) * 0.55;
    col += uColorTint * (1.0 - smoothstep(0.0, 0.12, keep)) * step(0.001, uDissolve) * 0.5;
    if (alpha < 0.01) discard;
    col *= mix(vec3(.51,.69,.77),vec3(1.08),clamp(crown * .48 + lip * .48 + streak * .32,0.0,1.0));
    gl_FragColor = vec4(col * mix(1.0, uGlobalGlow, 0.5), clamp(alpha, 0.0, 1.0));
  }
`;

/**
 * The fall wind: a dense slab of cold air bent in the vertex stage into a
 * gravity current (see `createKatabaticSlabGeometry`). Normal blending so its
 * deep slate-teal mass reads on the dark floor; sun-lit crown, driven-snow
 * streaks racing back along it, a white rolled lip on the nose, a noise
 * dissolve on the way out. The owner fills the pose (`setPose`) each frame;
 * `sync` reads the look from settings.katabatic.
 */
const BILLOW_VERTEX = /* glsl */ `
  attribute vec3 aPlume;
  uniform vec3 uOrigin, uDir, uSide;
  uniform float uHead, uTail, uLength, uHeight, uHalfW, uShell, uRoll;
  uniform float uNose, uShear, uSpread, uSlump, uSeed;
  varying vec2 vPuff;
  varying float vPhase;
  void main() {
    vPhase = aPlume.z + uSeed;
    float phase = vPhase + 0.55 * uRoll;
    float row = aPlume.y;
    float at = mix(uTail, uHead, 1.0 - row * (0.17 + 0.11 * sin(vPhase)));
    at += (sin(phase) * 0.55 + 0.35 - row * 0.25) * uNose;
    float run = clamp(at / max(1.0, uLength), 0.0, 1.3);
    float side = aPlume.x * uHalfW * (1.0 + uSpread) + uShear * run * run;
    float scale = (0.68 + 0.22 * sin(vPhase)) * (1.0 + uShell * 0.35);
    float height = max(0.12, uHeight * (1.0 - uSlump) * scale);
    vec3 centre = uOrigin + uDir * at + uSide * side;
    centre.y += height * (0.61 + 0.19 * cos(phase));
    vec4 view = viewMatrix * vec4(centre, 1.0);
    view.xy += position.xy * vec2(scale * uHalfW * 0.58, height * 0.69);
    vPuff = position.xy;
    gl_Position = projectionMatrix * view;
  }
`;
const BILLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColorTint, uColorBody, uColorDeep;
  uniform float uRoll, uShellAlpha, uOpacity, uDissolve;
  varying vec2 vPuff;
  varying float vPhase;
  ${noiseGLSL}
  void main() {
    vec3 sampleAt = vec3(vPuff * 1.24, vPhase + uRoll * 0.16);
    float churn = snoise(sampleAt) + 0.36 * snoise(sampleAt * 2.5);
    float density = 1.0 - dot(vPuff, vPuff) + churn * 0.49;
    float alpha = smoothstep(0.10 + uDissolve, 0.86 + uDissolve, density);
    alpha *= (1.0 - smoothstep(0.66, 1.0, length(vPuff))) * uShellAlpha * uOpacity * (1.0 - uDissolve);
    if (alpha < 0.01) discard;
    vec3 col = mix(uColorDeep, uColorBody, smoothstep(-0.7, 0.5, churn));
    col = mix(col, uColorTint, smoothstep(-0.5, 1.0, churn + 0.65 * vPuff.y) * 0.48);
    gl_FragColor = vec4(col, min(0.85, alpha));
  }
`;

export function createKatabaticSlabMaterial(haze = false) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uOrigin: { value: new Vector3() },
      uDir: { value: new Vector3(0, 0, 1) },
      uSide: { value: new Vector3(1, 0, 0) },
      uLength: { value: 10 },
      uTail: { value: 1 },
      uHead: { value: 4 },
      uNose: { value: 1.5 },
      uHeadLen: { value: 3 },
      uHeight: { value: 2 },
      uTailH: { value: 0.15 },
      uBodyH: { value: 0.5 },
      uBulge: { value: 0.3 },
      uOver: { value: 0.4 },
      uHalfW: { value: 1.7 },
      uBillow: { value: 0.2 },
      uBillowLen: { value: 2.4 },
      uRoll: { value: 0 },
      uShear: { value: 1.5 },
      uSpread: { value: 0 },
      uSlump: { value: 0 },
      uCleft: { value: 0.5 },
      uFlutter: { value: 1 },
      uSeed: { value: 0 },
      uOpacity: { value: 0.9 },
      uLip: { value: 1.5 },
      uSlumpF: { value: 0 },
      uShell: { value: 0 },
      uShellAlpha: { value: 0.5 },
      uStreak: { value: 1 },
      uFlow: { value: 3 },
      uFresnel: { value: 0.8 },
      uDissolve: { value: 0 },
      uColorCore: { value: new Color() },
      uColorTint: { value: new Color() },
      uColorBody: { value: new Color() },
      uColorDeep: { value: new Color() }
    }),
    vertexShader: haze ? BILLOW_VERTEX : SLAB_VERTEX,
    fragmentShader: haze ? BILLOW_FRAGMENT : SLAB_FRAGMENT
  });
  material.userData.sync = () => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    u.uNose.value = Math.max(0.1, c.slabNose);
    u.uHeadLen.value = Math.max(0.2, c.slabHeadLen);
    u.uTailH.value = c.slabTailHeight;
    u.uBodyH.value = c.slabBodyHeight;
    u.uBulge.value = c.slabBulge;
    u.uOver.value = c.slabOverhang;
    u.uHalfW.value = Math.max(0.1, c.slabWidth * 0.5);
    u.uBillow.value = c.slabBillow;
    u.uBillowLen.value = c.slabBillowLength;
    u.uShear.value = c.slabShear;
    u.uCleft.value = c.slabCleft;
    u.uFlutter.value = g.turbulence;
    u.uOpacity.value = c.slabOpacity * g.opacity;
    u.uLip.value = c.slabLip * g.glow;
    u.uStreak.value = c.slabStreaks * g.glow;
    u.uFlow.value = c.slabFlow * g.animationSpeed;
    u.uFresnel.value = c.slabFresnel * g.fresnel;
    u.uColorCore.value.copy(getColor(c.colorAirCore));
    u.uColorTint.value.copy(getColor(c.colorAirTint));
    u.uColorBody.value.copy(getColor(c.colorAirBody));
    u.uColorDeep.value.copy(getColor(c.colorAirDeep));
    u.uShell.value = haze ? Math.max(0.001, c.hazeOffset) : 0;
    u.uShellAlpha.value = c.hazeOpacity;
  };
  return material;
}

const RIME_VERTEX = /* glsl */ `
  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uSide;
  uniform float uLength;
  uniform float uHalfW;
  attribute vec2 aGrid;
  varying float vAlong;
  varying float vAcross;
  varying vec3 vWorld;

  void main() {
    float along = aGrid.x * uLength;
    // Wider toward the far end, where the pool spreads.
    float across = aGrid.y * uHalfW * mix(0.7, 1.6, clamp(aGrid.x, 0.0, 1.15));
    vec3 p = uOrigin + uDir * along + uSide * across;
    p.y = 0.03;
    vAlong = along;
    vAcross = across;
    vWorld = p;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const RIME_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uGlobalGlow;
  uniform float uLength;
  uniform float uFront;
  uniform float uStrip;
  uniform float uShear;
  uniform float uPool;
  uniform float uPoolAt;
  uniform float uGrow;
  uniform float uComb;
  uniform float uScale;
  uniform float uErode;
  uniform float uOpacity;
  uniform float uGlow;
  uniform float uSeed;
  uniform vec3 uColorFrost;
  uniform vec3 uColorRime;
  uniform vec3 uColorDeep;
  uniform vec3 uColorCore;
  varying float vAlong;
  varying float vAcross;
  varying vec3 vWorld;

  ${noiseGLSL}

  void main() {
    float L = max(1.0, uLength);
    float s = clamp(vAlong / L, 0.0, 1.3);
    // The strip follows the slab's sideways shear.
    float centre = uShear * s * s;
    float lat = vAcross - centre;
    float edgeN = fbm3(vec3(vWorld.xz * 0.9, uSeed)) * 0.5;
    float hw = uStrip * mix(0.55, 1.0, s) * (1.0 + 0.2 * uGrow);
    float strip = (1.0 - smoothstep(hw - 0.25, hw + 0.25, abs(lat) + edgeN))
                * (1.0 - smoothstep(uFront - 0.6, uFront + 0.2, vAlong + edgeN * 2.0)) * smoothstep(0.6, 1.4, vAlong);
    // The cold pool spreads sideways round the group and keeps creeping.
    vec2 pc = vec2((vAlong - uPoolAt) / 1.0, lat / 1.6);
    float pool = 1.0 - smoothstep(0.75, 1.0, length(pc) / max(0.05, uPool) + edgeN * 0.6);
    float mask = max(strip, pool);
    if (mask < 0.01) discard;
    // Rime: feathered crystals, combed sideways more the further down the line.
    float ang = uComb * (0.2 + s);
    // In the line's own frame (across, along), so the scour runs with the wind.
    vec2 q = vec2(vAcross, vAlong) * uScale;
    vec2 r = vec2(dot(q, vec2(cos(ang), -sin(ang))), dot(q, vec2(sin(ang), cos(ang))));
    // Rime feathers scattered by the wind: one candidate per jittered cell,
    // each with its own length (0.4–1.6 m), a turn of up to ±25° off the wind
    // and a place in a clump; bare gaps between clumps, thinning toward the
    // strip edges. Spines with barbs swept back, dim frost on frozen ground.
    vec2 cell = vec2(0.95, 1.5);
    vec2 cid = floor(r / cell);
    float hA = fract(sin(dot(cid, vec2(12.9898, 78.233)) + uSeed) * 43758.5453);
    float hB = fract(sin(dot(cid, vec2(39.3468, 11.135)) + uSeed) * 24634.6345);
    float hC = fract(sin(dot(cid, vec2(73.156, 52.235)) + uSeed) * 13758.937);
    vec2 f = fract(r / cell) - 0.5;
    f -= (vec2(hB, hC) - 0.5) * vec2(0.5, 0.35);
    f *= cell;
    float rot = (hC - 0.5) * 0.87;
    f = vec2(f.x * cos(rot) - f.y * sin(rot), f.x * sin(rot) + f.y * cos(rot));
    float len = mix(0.2, 0.75, hB * hB) / max(0.2, uScale) * 0.9;
    float along = 1.0 - smoothstep(len * 0.8, len, abs(f.y));
    float taper = clamp(0.5 - f.y / max(0.05, len * 2.0), 0.0, 1.0);
    float spine = (1.0 - smoothstep(0.018, 0.045, abs(f.x))) * along;
    float barbLine = abs(fract(f.y * 5.0 + abs(f.x) * 7.0) - 0.5);
    float barbW = len * (0.12 + 0.18 * taper);
    float barbs = (1.0 - smoothstep(0.08, 0.2, barbLine)) * (1.0 - smoothstep(barbW * 0.7, barbW, abs(f.x))) * along;
    float clumps = fbm3(vec3(q * 0.35, uSeed + 13.0)) * 0.5 + 0.5;
    float edgeFall = 1.0 - smoothstep(0.35 * hw, hw, abs(lat));
    float present = step(hA, (clumps * 1.3 - 0.35 + 0.25 * uGrow) * (0.35 + 0.65 * edgeFall));
    float feather = clamp(spine + barbs * 0.6, 0.0, 1.0) * present;
    float halo = (1.0 - smoothstep(0.0, barbW * 1.6 + 0.08, abs(f.x))) * along * present;
    float grain = snoise(vec3(q * 3.0, uSeed + 5.0)) * 0.5 + 0.5;
    float cover = max(feather, halo * 0.5);
    vec3 col = uColorDeep * (0.85 + 0.3 * grain);
    // A faint hoar haze in the clumps, the feathers dim frost over it.
    col = mix(col, uColorRime, (halo * 0.35 + smoothstep(0.55, 0.85, clumps) * 0.18) * edgeFall);
    col = mix(col, uColorFrost, feather * 0.94);
    float glint = step(0.985, fract(sin(dot(floor(r * 9.0), vec2(12.9898, 78.233))) * 43758.5453));
    glint *= 0.5 + 0.5 * sin(uTime * 7.0 + vWorld.x * 31.0);
    col += uColorCore * glint * spine * present * uGlow * 0.6;
    // Fresh frost just behind the passing head runs pale.
    float fresh = smoothstep(uFront - 2.5, uFront - 0.2, vAlong) * strip * step(vAlong, uFront);
    col = mix(col, uColorFrost, fresh * 0.35 * uGlow);
    float er = snoise(vec3(vWorld.xz * 0.7, uSeed + 9.0)) * 0.5 + 0.5;
    mask *= smoothstep(uErode - 0.05, uErode + 0.12, er);
    float alpha = mask * uOpacity * clamp(0.08 + 0.95 * cover + 0.18 * fresh, 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * mix(1.0, uGlobalGlow, 0.3), clamp(alpha, 0.0, 1.0));
  }
`;

/**
 * The rime the fall wind leaves: a filled frost field on the strip the slab
 * has crossed (bent sideways with its shear) and a cold pool spread round the
 * group. Dark frozen ground under feathered rime combed sideways, glints, a
 * pale fresh band behind the head; the crystals keep growing through the
 * linger (`uGrow`) and the field erodes on noise at the end.
 */
export function createKatabaticRimeMaterial() {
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
      uOrigin: { value: new Vector3() },
      uDir: { value: new Vector3(0, 0, 1) },
      uSide: { value: new Vector3(1, 0, 0) },
      uLength: { value: 10 },
      uHalfW: { value: 2.5 },
      uFront: { value: 0 },
      uStrip: { value: 1.6 },
      uShear: { value: 1.5 },
      uPool: { value: 0 },
      uPoolAt: { value: 10 },
      uGrow: { value: 0 },
      uComb: { value: 0.9 },
      uScale: { value: 1.6 },
      uErode: { value: 0 },
      uOpacity: { value: 1 },
      uGlow: { value: 1 },
      uSeed: { value: 0 },
      uColorFrost: { value: new Color() },
      uColorRime: { value: new Color() },
      uColorDeep: { value: new Color() },
      uColorCore: { value: new Color() }
    }),
    vertexShader: RIME_VERTEX,
    fragmentShader: RIME_FRAGMENT
  });
  material.userData.sync = () => {
    const c = settings[ID];
    const g = settings.global;
    const u = material.uniforms;
    u.uHalfW.value = Math.max(0.2, c.rimeWidth * 0.5) * 2.2;
    u.uStrip.value = Math.max(0.1, c.rimeWidth * 0.5);
    u.uShear.value = c.slabShear;
    u.uComb.value = c.rimeComb;
    u.uScale.value = c.rimeScale;
    u.uOpacity.value = c.rimeOpacity * g.opacity;
    u.uGlow.value = c.rimeGlow * g.glow;
    u.uColorFrost.value.copy(getColor(c.colorRimeA));
    u.uColorRime.value.copy(getColor(c.colorRimeB));
    u.uColorDeep.value.copy(getColor(c.colorRimeDeep));
    u.uColorCore.value.copy(getColor(c.colorAirCore));
  };
  return material;
}
