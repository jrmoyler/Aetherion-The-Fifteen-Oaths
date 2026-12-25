import { relayPresentation } from './atlas/ArcRelayPresentation.js';

// The original programs synchronize their editor controls every frame. Apply
// these presentation ratios after that sync so live edits and pooled reuse
// retain the authored animation and palette.
const balances = {
  // Reserve the near-white stop for a moving pulse. The lowered wash reveals
  // the separate brass plates and the direction in which the lotus opens.
  sanctuary: {
    petalMaterial: { uCup: 1.23, uSegmentGap: 1.30, uLightGlow: 0.72, uPulseGlow: 0.80 },
    floorMaterial: { uFill: 0.71, uRimGlow: 0.66, uVeinGlow: 0.78 },
    orbMaterial: { uGlow: 0.62, uRayLength: 0.81 },
  },
  ionstorm: {
    shellMaterial: { uIntensity: 0.42, uBandGlow: 0.7 },
    bodyMaterial: { uIntensity: 0.39, uCoreSharp: 1.7, uCoreGlow: 0.45, uBandGlow: 1.25 },
    groundMaterial: { uRingGlow: 0.48, uPoolGlow: 0.55 },
  },
  bloodroot: {
    rootMaterial: { uVeinWidth: 0.76, uSpecular: 1.25 },
    thornMaterial: { uEnv: 1.35, uRim: 1.28 },
    fieldMaterial: { uOpacity: 0.55 },
  },
  obsidianwall: {
    glassMaterial: { uEnv: 1.48, uSpecular: 1.34, uDeepGlow: 1.35, uRootGlow: 0.72 },
    fissureMaterial: { uGlow: 0.68 },
  },
  geode: {
    shellMaterial: { uSpecular: 1.32, uSeamGlow: 0.67, uAgateGlow: 1.28 },
    crystalMaterial: { uTipGlow: 1.23, uFractureGlow: 1.34 },
  },
  aetherblade: {
    swordMaterial: { uBodyGlow: 0.61, uEdgeGlow: 1.18, uEnv: 1.24 },
    coreMaterial: { uRim: 0.76 },
    circleMaterial: { uHaloGlow: 0.44, uOpacity: 0.72 },
  },
  umbra: {
    handMaterial: { uEdgeGlow: 1.32, uRim: 1.24 },
    poolMaterial: { uRim: 0.64 },
  },
  mirage: {
    bodyMaterial: { uRim: 1.25, uBandStrength: 0.78 },
    veilMaterial: { uOpacity: 0.64 },
    poolMaterial: { uEdgeGlow: 0.65 },
  },
};

export function balanceNativeMaterials(entry) {
  if (entry.ID === 'relay') return { ...entry, Ability: relayPresentation(entry.Ability) };
  const profile = balances[entry.ID];
  if (!profile) return entry;
  class BalancedAbility extends entry.Ability {
    constructor(context) {
      super(context);
      for (const [name, ratios] of Object.entries(profile)) {
        const material = this[name];
        const sync = material.userData.sync;
        const adjustments = Object.entries(ratios).map(([key, factor]) => [material.uniforms[key], factor]);
        material.userData.sync = function () {
          const result = sync.apply(this, arguments);
          for (let i = 0; i < adjustments.length; i++) {
            const [uniform, factor] = adjustments[i];
            uniform.value *= factor;
          }
          return result;
        };
      }
    }
  }
  return { ...entry, Ability: BalancedAbility };
}
