// Animated sanctuary element shaders: parabolic waterfalls, sunlit pools/canals,
// convective molten lava, and flickering brazier flames.
// All materials extend MeshStandardMaterial via onBeforeCompile so they inherit
// Three.js scene fog, tone mapping, IBL, and cascaded shadows cleanly.
import * as THREE from 'three';

const NOISE_GLSL = /* glsl */`
float elHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float elNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(elHash(i), elHash(i + vec2(1.0, 0.0)), f.x),
    mix(elHash(i + vec2(0.0, 1.0)), elHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float elFbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * elNoise(p);
    p = m * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v;
}
`;

/**
 * Animated waterfall shader (liquid.fall).
 * Expects vertex attribute aEdge = (u_across 0..1, v_height 0..1 [0=foot, 1=lip], width_m, height_m).
 * When aEdge.z <= 0 (fallback geometry), derives coordinates from vMapUv.
 */
export function createWaterfallMaterial(color, fm, { time, low = false } = {}) {
  const base = new THREE.Color(color);
  const mat = new THREE.MeshStandardMaterial({
    color: base,
    map: fm.fall,
    roughness: 0.24,
    metalness: 0.02,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    emissive: base.clone().multiplyScalar(0.18),
  });
  fm.fall.repeat.set(1 / 3.0, 1 / 8.0);
  mat.customProgramCacheKey = () => `sanctuary-waterfall-v1-${low ? 'low' : 'hi'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uElTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aEdge;
        varying vec4 vFallEdge;
        varying vec3 vFallWorld;
        varying vec3 vFallNormal;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vFallEdge = aEdge;
        vFallWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFallNormal = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uElTime;
        varying vec4 vFallEdge;
        varying vec3 vFallWorld;
        varying vec3 vFallNormal;
        ${NOISE_GLSL}`)
      .replace('#include <map_fragment>', `
        {
          float hasEdge = step(0.01, vFallEdge.z);
          float u = mix(fract(vMapUv.x), vFallEdge.x, hasEdge);
          float v = mix(fract(vMapUv.y), vFallEdge.y, hasEdge);
          float wM = max(1.0, vFallEdge.z);
          float hM = max(1.0, abs(vFallEdge.w));
          float isMist = step(vFallEdge.w, -0.01); // negative height flags plunge mist skirt

          // Gravity-accelerated downward scroll: faster near the bottom than at the lip.
          float accel = mix(1.45, 0.85, v);
          float phase = fract(vFallWorld.x * 0.037 + vFallWorld.z * 0.053) * 10.0;
          vec2 flowA = vec2(u * wM * 0.85 + sin(v * 6.0 - uElTime * 2.2) * 0.12, v * hM * 0.24 + uElTime * 1.55 * accel + phase);
          vec2 flowB = vec2(u * wM * 1.9 - sin(v * 9.0 - uElTime * 3.1) * 0.08, v * hM * 0.42 + uElTime * 2.45 * accel - phase * 0.7);
          float nA = elFbm(flowA);
          float nB = elNoise(flowB * 1.6);
          float streaks = smoothstep(0.28, 0.78, nA * 0.65 + nB * 0.35);

          // Organic feathered side edges so the cascade breaks into droplets instead of a sharp rectangle.
          float edgeJitter = (nA - 0.5) * 0.16 + (nB - 0.5) * 0.09;
          float sideMask = smoothstep(0.02, 0.18, u + edgeJitter) * smoothstep(0.02, 0.18, (1.0 - u) - edgeJitter);
          float lipFoam = smoothstep(0.84, 0.99, v + (nB - 0.5) * 0.08);
          float footBoil = smoothstep(0.24, 0.0, v - (nA - 0.5) * 0.08);
          float topFade = smoothstep(1.0, 0.96, v);
          float botFade = smoothstep(0.0, 0.07, v);

          // Core water colour: luminous deep turquoise inside, aerated snow-white in foam streaks & plunge.
          vec3 deepCol = diffuseColor.rgb * vec3(0.26, 0.62, 0.80);
          vec3 foamCol = vec3(0.94, 0.98, 1.0);
          float foamAmt = clamp(streaks * 0.68 + lipFoam * 0.88 + footBoil * 0.94 + isMist * 0.7, 0.0, 1.0);

          // Backlit Fresnel lift for sunlit water sheen.
          vec3 V = normalize(cameraPosition - vFallWorld);
          float fres = pow(1.0 - abs(dot(V, normalize(vFallNormal))), 2.2);
          vec3 col = mix(deepCol, foamCol, foamAmt) + foamCol * fres * 0.24;

          float alpha;
          if (isMist > 0.5) {
            // Ground-hugging billowing spray mist at the plunge foot (feathered cleanly on all sides).
            float radial = smoothstep(0.0, 0.22, v) * smoothstep(1.0, 0.14, v);
            float billow = elFbm(vec2(u * wM * 1.1 + uElTime * 0.24, v * 3.4 - uElTime * 0.9 + phase));
            alpha = sideMask * radial * smoothstep(0.28, 0.76, billow) * 0.62;
            col = mix(foamCol, vec3(0.97, 0.99, 1.0), 0.55);
          } else {
            float bodyAlpha = mix(0.46, 0.94, foamAmt);
            alpha = bodyAlpha * sideMask * topFade * mix(botFade, 1.0, footBoil * 0.72);
          }
          if (alpha < 0.02) discard;
          diffuseColor.rgb = col;
          diffuseColor.a = alpha;
        }
      `);
  };
  return mat;
}

/**
 * Animated sunlit sanctuary water (pools, canals, plunge basins, alchemical reagent).
 */
export function createPoolWaterMaterial(color, fm, { time, isReagent = false, low = false } = {}) {
  const base = new THREE.Color(color);
  const mat = new THREE.MeshStandardMaterial({
    color: base,
    roughness: isReagent ? 0.16 : 0.05,
    metalness: isReagent ? 0.08 : 0.18,
    normalMap: fm.ripple,
    normalScale: new THREE.Vector2(0.42, 0.42),
    transparent: true,
    opacity: isReagent ? 0.92 : 0.90,
    depthWrite: false,
  });
  mat.envMapIntensity = isReagent ? 1.8 : 3.6;
  fm.ripple.repeat.set(1 / 5.5, 1 / 5.5);
  if (isReagent) {
    mat.emissive.set(color);
    mat.emissiveIntensity = 0.45;
  } else {
    mat.emissive.set('#0b3c52').multiplyScalar(0.18);
    mat.emissiveIntensity = 1.0;
  }
  mat.customProgramCacheKey = () => `sanctuary-pool-v2-${isReagent ? 'reag' : 'water'}-${low ? 'low' : 'hi'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uElTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aEdge;
        varying vec3 vPoolWorld;
        varying vec4 vPoolEdge;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vPoolWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPoolEdge = aEdge;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uElTime;
        varying vec3 vPoolWorld;
        varying vec4 vPoolEdge;
        ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 wp = vPoolWorld.xz;
          // Dual-layer animated interference caustics
          vec2 c1 = wp * 0.62 + vec2(uElTime * 0.24, -uElTime * 0.18);
          vec2 c2 = mat2(0.8, 0.6, -0.6, 0.8) * wp * 0.84 + vec2(-uElTime * 0.19, uElTime * 0.27);
          float w1 = abs(elNoise(c1) - 0.5);
          float w2 = abs(elNoise(c2) - 0.5);
          float caustic = pow(1.0 - min(1.0, (w1 + w2) * 1.55), 3.6);

          // Beer-Lambert depth absorption: shallow turquoise at basin edges -> deep sapphire-teal in center
          float depthWave = elFbm(wp * 0.16 + uElTime * 0.04);
          float edgeProx = 0.0;
          float edgeFoam = 0.0;
          if (vPoolEdge.z > 0.01) {
            float fw = vPoolEdge.z, fh = abs(vPoolEdge.w);
            float d = min(min(vPoolEdge.x, fw - vPoolEdge.x), min(vPoolEdge.y, fh - vPoolEdge.y));
            edgeProx = 1.0 - smoothstep(0.0, 1.6, d);
            float foamNoise = elNoise(wp * 2.4 + vec2(uElTime * 0.32, -uElTime * 0.22));
            edgeFoam = (1.0 - smoothstep(0.03, 0.42, d + (foamNoise - 0.5) * 0.22)) * 0.65;
          }
          vec3 shallowCol = ${isReagent ? 'diffuseColor.rgb * 1.25' : 'vec3(0.09, 0.44, 0.54)'};
          vec3 deepCol = ${isReagent ? 'diffuseColor.rgb * 0.52' : 'vec3(0.025, 0.16, 0.30)'};
          vec3 col = mix(deepCol, shallowCol, clamp(0.28 + depthWave * 0.32 + edgeProx * 0.45, 0.0, 1.0));

          // Sunlit caustic filaments + grazing Fresnel sky reflection
          col += ${isReagent ? 'vec3(0.32, 0.44, 0.10)' : 'vec3(0.20, 0.52, 0.58)'} * caustic * 0.72;
          vec3 V = normalize(cameraPosition - vPoolWorld);
          float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.2);
          col = mix(col, ${isReagent ? 'vec3(0.75, 0.92, 0.45)' : 'vec3(0.68, 0.84, 0.94)'}, fres * 0.52);
          col = mix(col, vec3(0.92, 0.97, 1.0), edgeFoam);
          diffuseColor.rgb = col;
          diffuseColor.a = clamp(diffuseColor.a + edgeFoam * 0.12 + fres * 0.1, 0.80, 0.98);
        }
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Second cross-drifting ripple perturbation to break single-axis tiling
          vec2 p = vPoolWorld.xz * 1.05;
          float rx = elNoise(p + vec2(uElTime * 0.42, uElTime * 0.25)) - elNoise(p + vec2(0.08 + uElTime * 0.42, uElTime * 0.25));
          float rz = elNoise(p * 1.35 - vec2(uElTime * 0.31, -uElTime * 0.38)) - elNoise(p * 1.35 + vec2(0.0, 0.08) - vec2(uElTime * 0.31, -uElTime * 0.38));
          normal = normalize(normal + mat3(viewMatrix) * vec3(rx * 0.65, 0.0, rz * 0.65));
        }
      `);
  };
  return mat;
}

/**
 * Convective molten lava shader (emissive.lava): dark basalt crust plates drifting
 * apart over pulsing incandescent amber/orange/crimson fissures, cooler near channel banks.
 */
export function createLavaMaterial(lm, opts, { time, low = false } = {}) {
  const emissiveCol = new THREE.Color(opts.emissive || '#ff5a14');
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: lm.map,
    normalMap: lm.normalMap,
    emissiveMap: lm.emissiveMap,
    emissive: emissiveCol,
    emissiveIntensity: Math.min(opts.emissiveIntensity || 2.1, 2.2),
    roughness: 0.86,
    metalness: 0.05,
  });
  mat.customProgramCacheKey = () => `sanctuary-lava-v2-${low ? 'low' : 'hi'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uElTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aEdge;
        varying vec3 vLavaWorld;
        varying vec4 vLavaEdge;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vLavaWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vLavaEdge = aEdge;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uElTime;
        varying vec3 vLavaWorld;
        varying vec4 vLavaEdge;
        ${NOISE_GLSL}`)
      .replace('#include <emissivemap_fragment>', `
        {
          vec2 wp = vLavaWorld.xz * 0.28;
          // Domain-warped slow convective churn (two counter-drifting flow layers)
          vec2 driftA = wp + vec2(uElTime * 0.065, uElTime * 0.025);
          float warpX = elFbm(driftA * 1.1) - 0.5;
          float warpY = elFbm(driftA * 1.1 + vec2(5.2, 1.3)) - 0.5;
          vec2 warped = wp + vec2(warpX, warpY) * 1.35 + vec2(uElTime * 0.04, -uElTime * 0.02);

          float crustNoise = elFbm(warped * 1.45);
          float fineCrack = 1.0 - smoothstep(0.0, 0.16, abs(elNoise(warped * 3.4 - vec2(uElTime * 0.08, 0.0)) - 0.5));
          float broadRiver = smoothstep(0.35, 0.66, crustNoise);

          // Cooler dark crust along stone moat banks; hottest molten stream down the center
          float bankCool = 1.0;
          if (vLavaEdge.z > 0.01) {
            float fw = vLavaEdge.z, fh = abs(vLavaEdge.w);
            float d = min(min(vLavaEdge.x, fw - vLavaEdge.x), min(vLavaEdge.y, fh - vLavaEdge.y));
            bankCool = smoothstep(0.04, 0.65, d);
          }

          float pulse = 0.90 + 0.13 * sin(uElTime * 1.35 + crustNoise * 6.283);
          float heat = clamp((broadRiver * 0.86 + fineCrack * 0.68) * (0.55 + 0.45 * bankCool) * pulse, 0.0, 1.0);

          // Dark volcanic basalt crust on albedo
          float crust = 1.0 - smoothstep(0.22, 0.68, heat);
          diffuseColor.rgb = mix(vec3(0.20, 0.05, 0.02), vec3(0.075, 0.065, 0.062) * (0.75 + 0.5 * elNoise(wp * 6.0)), crust);

          // Blackbody magma ramp: deep crimson -> blazing molten orange -> incandescent white-gold core
          vec3 ramp = mix(vec3(0.55, 0.04, 0.0), vec3(1.0, 0.30, 0.02), smoothstep(0.10, 0.48, heat));
          ramp = mix(ramp, vec3(1.0, 0.86, 0.38), smoothstep(0.54, 0.92, heat));
          // Keep peak under bloom ceiling (~2.15) so magma radiates warm orange-gold without clipping
          totalEmissiveRadiance = ramp * smoothstep(0.06, 0.88, heat) * 2.15;
        }
      `);
  };
  return mat;
}

/**
 * Flickering brazier flame shader (emissive.flame).
 * Used on crossed curved flame cards inside brazier bowls; each instanced brazier
 * derives its own animation phase from its world position so flames never sync robotically.
 */
export function createFlameMaterial(color, { wind, time } = {}) {
  const tint = new THREE.Color(color || '#ff8a3a');
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
  mat.customProgramCacheKey = () => 'sanctuary-flame-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uElTime = time;
    shader.uniforms.uCityWind = wind;
    shader.uniforms.uFlameTint = { value: tint };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uElTime;
        uniform vec3 uCityWind;
        varying vec2 vFlameUv;
        varying float vFlamePhase;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFlameUv = uv;
        mat4 fm = modelMatrix;
        #ifdef USE_INSTANCING
          fm *= instanceMatrix;
        #endif
        vec3 basePos = fm[3].xyz;
        vFlamePhase = fract(sin(dot(basePos.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
        float h = uv.y;
        float sway = sin(uElTime * 6.2 + vFlamePhase + h * 4.5) * 0.055 + sin(uElTime * 11.3 + vFlamePhase * 1.7) * 0.025;
        vec3 wflow = vec3(uCityWind.x, 0.0, uCityWind.y);
        vec2 lw = vec2(dot(wflow, fm[0].xyz), dot(wflow, fm[2].xyz)) / max(vec2(0.01), vec2(dot(fm[0].xyz, fm[0].xyz), dot(fm[2].xyz, fm[2].xyz)));
        transformed.xz += (vec2(sway, sway * 0.6) + clamp(lw * 0.035, vec2(-0.18), vec2(0.18))) * h * h;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uElTime;
        uniform vec3 uFlameTint;
        varying vec2 vFlameUv;
        varying float vFlamePhase;
        ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 uv = vFlameUv;
          float t = uElTime * 3.4 + vFlamePhase;
          // Upward-licking turbulent flame distortion
          float n1 = elFbm(vec2(uv.x * 3.8 + vFlamePhase, uv.y * 2.6 - t));
          float n2 = elNoise(vec2(uv.x * 7.5 - vFlamePhase, uv.y * 5.0 - t * 1.65));
          float turb = (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.18;

          // Teardrop silhouette: full near coal bed, tapering organically to flickering tongues
          float x = abs(uv.x - 0.5 + turb * (0.35 + 0.85 * uv.y)) * 2.0;
          float width = mix(0.95, 0.05, pow(uv.y, 0.78));
          float mask = (1.0 - smoothstep(width * 0.35, width, x)) * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.22, uv.y - (n1 - 0.45) * 0.35);
          if (mask < 0.03) discard;

          // Hot incandescent core -> realm flame tint -> smoky crimson tip
          float core = smoothstep(0.55, 0.05, uv.y) * (1.0 - smoothstep(0.0, 0.55, x));
          vec3 tipCol = uFlameTint * vec3(0.9, 0.32, 0.12);
          vec3 midCol = mix(uFlameTint, vec3(1.0, 0.62, 0.16), 0.45);
          vec3 hotCol = vec3(1.0, 0.94, 0.72);
          vec3 col = mix(tipCol, midCol, smoothstep(0.85, 0.3, uv.y));
          col = mix(col, hotCol, core * 0.85);
          // Slight HDR lift (stays safely under 1.9 bloom threshold except brightest core)
          diffuseColor.rgb = col * (1.15 + core * 0.85);
          diffuseColor.a = clamp(mask * 1.15, 0.0, 0.96);
        }
      `);
  };
  return mat;
}
