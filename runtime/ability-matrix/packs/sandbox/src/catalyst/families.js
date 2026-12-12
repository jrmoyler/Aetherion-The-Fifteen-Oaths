/** Pure contact operators. All scalar balances use normalized simulation units. */
const unit = (value, fallback) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : fallback));
const snap = n => Math.round(n * 1e6) / 1e6;

// `energy` is paid once per contact. Local and routed energy occupy separate
// accounts. Any gain must debit an explicitly supplied resident reserve.
const primitives = {
  synthesis: (c) => ({ productIntensity: c.energy * c.quantity }),
  decomposition: (c) => ({ productIntensity: c.energy, fragments: 2 }),
  catalysis: (c) => ({ productIntensity: c.energy, consumed: 0 }),
  inhibition: (c) => ({
    productIntensity: c.target * c.energy,
    targetRemaining: c.target * (1 - c.energy),
  }),
  amplification: (c) => {
    const gain = Math.min(c.target * 0.25, 1 - c.energy);
    return { productIntensity: c.energy + gain, gain, targetRemaining: c.target - gain };
  },
  neutralization: (c) => {
    const cancelled = Math.min(c.target, c.energy);
    return { productIntensity: cancelled, targetRemaining: c.target - cancelled, neutralized: cancelled };
  },
  'phase-transition': (c) => ({
    productIntensity: c.energy * c.quantity,
    converted: Math.min(c.quantity, c.intensity * c.quantity),
  }),
  propagation: (c) => ({ productIntensity: c.energy * 0.35, spread: c.energy * 0.65 }),
  saturation: (c) => {
    const charge = Math.min(1, c.exposure + c.energy);
    if (charge < 0.65) return { activated: false, productIntensity: 0, charge };
    return { productIntensity: charge, charge: 0, gain: Math.max(0, charge - c.energy) };
  },
  resonance: (c) => {
    const gain = Math.min(c.target * c.resonance * 0.3, 1 - c.energy);
    return { productIntensity: c.energy + gain, gain, targetRemaining: c.target - gain };
  },
  displacement: (c) => ({
    productIntensity: c.energy,
    displaced: Math.min(c.target, c.energy),
    targetRemaining: Math.max(0, c.target - c.energy),
  }),
  cascade: (c) => ({ productIntensity: c.energy * 0.55, spread: c.energy * 0.45 }),
};
export const REACTION_FAMILIES = Object.freeze(Object.keys(primitives));

export function applyFamily(definition, state = {}) {
  if (!Object.hasOwn(primitives, definition.family)) throw new RangeError('Unknown reaction family');
  const intensity = unit(state.intensity, 1);
  const quantity = unit(state.quantity, 1);
  const target = unit(state.targetIntensity, intensity);
  const energy = intensity * unit(definition.transfer, 1);
  const consumed = Math.min(quantity, intensity * unit(definition.consumption, 0));
  const outcome = {
    activated: true, productIntensity: 0, consumed, remaining: 0, gain: 0,
    transfer: energy, spread: 0, charge: 0, displaced: 0, fragments: 1,
    converted: 0, neutralized: 0, targetRemaining: target, status: definition.combat?.status ?? null,
    ...primitives[definition.family]({
      intensity, quantity, energy, target,
      exposure: unit(state.exposure, 0), resonance: unit(state.resonance, 0),
    }),
  };
  outcome.remaining = quantity - outcome.consumed;
  for (const [key, value] of Object.entries(outcome)) {
    if (typeof value === 'number') outcome[key] = snap(value);
  }
  return outcome;
}
