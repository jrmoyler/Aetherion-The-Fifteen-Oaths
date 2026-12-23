// The imported impact shells draw fire as one smooth additive ball: its facets show at the rim and its middle burns to
// a flat disc. The source files stay as they were imported; this build step gives the shared shell a flame's form.
const FIRE_FROM = `      color = gradient4(uColorA, uColorB, uColorC, uColorC * 0.15, 1.0 - heat);
      color += dis.y * uColorA * 3.0;
      alpha *= (1.0 - uAge) * (0.55 + fres * 0.8) * dis.x;`;
const FIRE_TO = `      // Tongues climb the shell and are eaten away from the thin places outward; the rim is lost in them.
      vec3 fireN = normalize(vNormalW);
      vec3 fireP = fireN * (2.1 + uAge * 1.3) + vec3(uSeed * 7.0, uSeed * 3.0 - uTime * 1.5, uSeed);
      float fireBig = fbm4(fireP) * 0.5 + 0.5, fireLick = 1.0 - ridged(fireP * vec3(1.9, 1.1, 1.9) + fireBig * 1.6, 4);
      float fireBody = fireBig * 0.62 + fireLick * 0.3 + fireN.y * 0.06, eaten = mix(0.16, 0.86, pow(uAge, 0.7));
      float fireHeat = clamp((fireBody - eaten) / 0.34, 0.0, 1.0);
      float fireFace = smoothstep(0.02, 0.62, abs(dot(normalize(vViewDir), fireN)));
      color = gradient4(uColorA * 1.5, uColorB * 1.25, uColorC, uColorC * 0.1, 1.0 - fireHeat);
      color += uColorA * exp(-uAge * 9.0) * 1.4 * fireFace;
      alpha *= (1.0 - uAge * uAge) * smoothstep(0.0, 0.22, fireBody - eaten) * fireFace * 1.15;`;
const EARTH_FROM = `alpha *= (1.0 - uAge) * (0.5 + heat * 0.4) * dis.x;`;
const EARTH_TO = `alpha *= (1.0 - uAge) * (0.5 + heat * 0.4) * dis.x * smoothstep(0.02, 0.6, abs(dot(normalize(vViewDir), normalize(vNormalW))));`;
const FROST_FROM = 'uColorFrost * (rime * 3.0 + grow * 2.5)', FROST_TO = 'uColorFrost * (rime * 1.3 + grow * 0.4)';

const RING_FROM = `      float ring = smoothstep(uWidth, 0.0, abs(d - radius));
      alpha = ring * (1.0 - uAge) * 0.9;
      color = mix(uColorA, uColorB, ring);`;
const RING_TO = `      // A pressure front: a thin bright edge outside, and behind it a wake of lifted dust torn into streaks.
      float ringBreak = fbm3(vec3(c * 5.0, uSeed * 5.0 + uAge)) * 0.5 + 0.5, ringOut = d - radius - (ringBreak - 0.5) * uWidth * 0.5;
      float ring = smoothstep(uWidth * 0.3, 0.0, abs(ringOut)) * (0.35 + 0.95 * ringBreak);
      float wake = smoothstep(-uWidth * 2.6, 0.0, ringOut) * step(ringOut, 0.0) * smoothstep(0.42, 0.78, ringBreak);
      alpha = (ring + wake * 0.34) * (1.0 - uAge) * 0.9;
      color = mix(uColorA, uColorB, clamp(ring, 0.0, 1.0));`;

/** The reshaped source, or null when the file is not one of the shared effects. */
export function shapeBurst(code, id) {
  if (/effects\/BurstSphere\.js/.test(id) && code.includes(FIRE_FROM)) return code.replace(FIRE_FROM, FIRE_TO).replace(EARTH_FROM, EARTH_TO);
  if (/effects\/GroundDecals\.js/.test(id) && code.includes(RING_FROM)) return code.replace(RING_FROM, RING_TO);
  if (/GlacialMaterials\.js/.test(id) && code.includes(FROST_FROM)) return code.replace(FROST_FROM, FROST_TO);
  return null;
}
export const burstForm = () => ({ name: 'aetherion-burst-form', enforce: 'pre', transform(code, id) { const next = shapeBurst(code, id); return next ? { code: next, map: null } : null; } });
