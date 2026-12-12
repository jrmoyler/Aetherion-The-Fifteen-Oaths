/**
 * Role budgets for the live roster.
 *
 * A stationary-target measurement is an upper bound: the dummy or the
 * Arch-Wizard stands inside the volume and takes a blow every 0.45 s for as
 * long as the volume touches it. That is not a competitive duel. These
 * functions turn that raw blow count into a role budget.
 *
 * No role's stationary total reaches an Archmage (150). Persistent volumes
 * keep their visual lifetime; only the damage window is bounded. Values are
 * not flattened: a heavier measured cast still sits higher inside its role.
 *
 * Pure. No three.js. Safe in node and in the sandbox bundle.
 */

export const ARCHMAGE_HP = 150;
export const BLOW_INTERVAL = 0.45;
export const HP_PER_BLOW = 10;

/** @typedef {'strike'|'zone'|'persistent'|'summon'|'defense'|'support'|'conditional'|'ultimate'} Role */

/**
 * `floor` is the governed damage of a single raw blow.
 * `stationaryMax` is the most one standing target can lose to one cast.
 * `damageWindow` is how long blows still count. The mesh may outlive it.
 * `minCooldown` is the duel floor for that role (still at least 1.5 s).
 */
export const BUDGETS = Object.freeze({
  strike: Object.freeze({ floor: 22, stationaryMax: 44, damageWindow: 1.35, minCooldown: 1.5, cost: 16, competitive: 0.62 }),
  zone: Object.freeze({ floor: 18, stationaryMax: 58, damageWindow: 2.4, minCooldown: 2.0, cost: 22, competitive: 0.48 }),
  persistent: Object.freeze({ floor: 16, stationaryMax: 68, damageWindow: 3.6, minCooldown: 4.5, cost: 30, competitive: 0.36 }),
  summon: Object.freeze({ floor: 18, stationaryMax: 76, damageWindow: 6.0, minCooldown: 7.0, cost: 36, competitive: 0.44 }),
  defense: Object.freeze({ floor: 0, stationaryMax: 12, damageWindow: 0.9, minCooldown: 2.4, cost: 20, competitive: 0, mitigate: 52 }),
  support: Object.freeze({ floor: 0, stationaryMax: 8, damageWindow: 0.9, minCooldown: 2.2, cost: 18, competitive: 0, heal: 46 }),
  conditional: Object.freeze({ floor: 0, stationaryMax: 52, damageWindow: 1.8, minCooldown: 2.8, cost: 16, competitive: 0.42 }),
  ultimate: Object.freeze({ floor: 36, stationaryMax: 96, damageWindow: 2.25, minCooldown: 8.0, cost: 56, competitive: 0.5 })
});

export const COUNTERPLAY = Object.freeze({
  strike: Object.freeze(['sidestep the telegraph', 'a single contact is the whole hit']),
  zone: Object.freeze(['leave the disc', 'damage ends before the visual does']),
  persistent: Object.freeze(['leave the volume', 'standing still is the upper bound, not the duel']),
  summon: Object.freeze(['focus the summon', 'its damage window ends before recall']),
  defense: Object.freeze(['bait the guard', 'mitigation is the value, not a killing blow']),
  support: Object.freeze(['pressure the caster', 'the cast is a heal or a shield']),
  conditional: Object.freeze(['do not feed the condition', 'an empty field deals nothing']),
  ultimate: Object.freeze(['respect the telegraph', 'the cooldown is the counterweight'])
});

/** Casts whose measured shape is not what a keyword would guess. */
const NAMED = Object.freeze({
  'linear-ext/aether': 'persistent',
  'linear-ext/firePortal': 'persistent',
  'linear-ext/portal': 'persistent',
  'linear-ext/boost': 'support',
  'linear-ext/fire': 'support',
  'linear-ext/magic': 'support',
  'handcast/drone': 'summon',
  'handcast/monowheel': 'summon',
  'atlas/sanctuary': 'defense',
  'matrix-expansion/absolution': 'support',
  'matrix-expansion/antiphase': 'conditional',
  'matrix-expansion/inertia-verdict': 'conditional',
  'matrix-expansion/lagrange-trap': 'conditional',
  'matrix-expansion/nightshade-inheritance': 'conditional',
  'matrix-expansion/paradox-audience': 'conditional',
  'matrix-expansion/pulse-covenant': 'support',
  'matrix-expansion/thunderhead-parasite': 'conditional'
});

const ZONE_CASTS = new Set(['zone', 'ground', 'gate', 'ring', 'scribe', 'point', 'dome', 'field', 'well']);

const r2 = (x) => Math.round(x * 100) / 100;

export function damageAmount(entry) {
  return (entry?.effects ?? []).filter((fx) => fx.op === 'damage').reduce((n, fx) => n + (Number(fx.amount) || 0), 0);
}

/**
 * How many blows still count. A body is struck at t = 0, 0.45, 0.90, …
 * Blows past the role window are visual only.
 */
export function blowsInWindow(blows, role) {
  const n = Math.max(0, Math.floor(Number(blows) || 0));
  if (!n) return 0;
  const window = BUDGETS[role]?.damageWindow ?? BUDGETS.strike.damageWindow;
  const cap = 1 + Math.floor((window - 1e-9) / BLOW_INTERVAL);
  return Math.max(1, Math.min(n, cap));
}

/**
 * Compress a raw stationary total into the role band.
 * `shape` is 0..1 from how wide, forceful and slow the cast is, so two
 * casts with the same blow count do not come out identical.
 * Monotonic in `raw`. Never reaches ARCHMAGE_HP.
 */
export function shapeScore(entry) {
  const targets = Math.min(7, Math.max(1, Number(entry?.targetsHit) || 1));
  const impulse = Math.min(16, Math.max(0, Number(entry?.measured?.impulse) || 0));
  const radius = Math.min(8, Math.max(0, Number(entry?.radius) || 0));
  const travel = Math.min(4, Math.max(0, Number(entry?.castTime) || 0));
  const score = ((targets - 1) / 6) * 0.5
    + (impulse / 16) * 0.28
    + (radius / 8) * 0.14
    + Math.min(1, travel / 2) * 0.08;
  return Math.round(score * 1000) / 1000;
}

export function compressDamage(raw, role, shape = 0.4) {
  const band = BUDGETS[role] ?? BUDGETS.strike;
  if (!(raw > 0)) return 0;
  if (role === 'defense' || role === 'support' || role === 'conditional') return 0;
  const cap = band.stationaryMax;
  const floor = band.floor;
  const t = 1 - Math.exp(-raw / (cap * 0.9));
  const s = Math.min(1, Math.max(0, shape));
  const shapeWeight = raw <= 20 ? 0.72 : 0.28;
  const mix = t * (1 - shapeWeight) + s * shapeWeight;
  let v = Math.round(floor + (cap - floor) * mix);
  v = Math.max(floor, Math.min(cap, v));
  if (v >= ARCHMAGE_HP) v = ARCHMAGE_HP - 1;
  return v;
}

/** Governed damage after `blows` raw contacts, capped by the role window. Monotonic. */
export function damageAfterBlows(role, blows, shape = 0.4) {
  const n = blowsInWindow(blows, role);
  if (!n) return 0;
  let total = 0;
  for (let i = 1; i <= n; i++) total = Math.max(total, compressDamage(i * HP_PER_BLOW, role, shape));
  return total;
}

/**
 * HP of blow `index` (0-based) if the target keeps standing.
 * The sum through the window equals `damageAfterBlows`.
 * A cast that only connects once pays the first marginal and stops.
 */
export function marginalBlow(role, index, shape = 0.4) {
  const i = Math.floor(Number(index) || 0);
  if (i < 0) return 0;
  const cap = blowsInWindow(999, role);
  if (i >= cap) return 0;
  return Math.max(0, damageAfterBlows(role, i + 1, shape) - damageAfterBlows(role, i, shape));
}

export function classifyRole(meta = {}, entry = null) {
  const uid = meta.uid ?? entry?.uid ?? '';
  if (NAMED[uid]) return NAMED[uid];
  const kind = meta.kind ?? '';
  const cast = meta.cast ?? '';
  const text = `${meta.label ?? ''} ${meta.hint ?? ''} ${entry?.notes ?? ''}`.toLowerCase();
  const effects = entry?.effects ?? [];
  const raw = entry?.governance?.rawStationaryDamage ?? damageAmount(entry);
  const blows = entry?.measured?.blowsMaxTarget ?? (raw > 0 ? raw / HP_PER_BLOW : 0);
  const active = entry?.measured?.active ?? entry?.duration ?? 0;
  const targets = entry?.targetsHit ?? 0;
  if (kind === 'summon' || effects.some((fx) => fx.op === 'spawn')) return 'summon';
  if (kind === 'buff' || cast === 'self') return 'support';
  if (!(raw > 0)) {
    if (/incoming|when it attack|parr|counter|trap|orbit|cancel|witness|attach/.test(text)) return 'conditional';
    if (/shield|barrier|ward|sanctuary|aegis|dome|bastion/.test(text)) return 'defense';
    if (/heal|restor|mend|regen|cleanse|buff|aura/.test(text)) return 'support';
    return 'conditional';
  }
  if (active >= 12 || /still live at the 20 s cap/.test(text)) return 'persistent';
  if (blows >= 8 && active >= 4.5) return 'persistent';
  if ((ZONE_CASTS.has(cast) || targets >= 5) && blows >= 4 && active >= 2.2) {
    return active >= 6.5 ? 'persistent' : 'zone';
  }
  if (targets >= 5 && blows >= 3) return 'zone';
  if (raw >= 140 && (entry?.cooldown ?? 0) >= 6) return 'ultimate';
  return 'strike';
}

export function cooldownFor(role, presetCooldown) {
  const band = BUDGETS[role] ?? BUDGETS.strike;
  const preset = Number.isFinite(presetCooldown) ? presetCooldown : 3;
  return r2(Math.max(preset, band.minCooldown, 1.5));
}

export function resourceCost(role, stationaryDamage) {
  const band = BUDGETS[role] ?? BUDGETS.strike;
  const span = Math.max(1, band.stationaryMax);
  const power = Math.min(1, Math.max(0, (stationaryDamage || band.floor) / span));
  const amount = Math.round((band.cost * (0.72 + 0.5 * power)) / 2) * 2;
  return { resource: 'mana', amount: Math.max(8, Math.min(72, amount)) };
}

export function competitiveDamage(role, stationary) {
  const factor = BUDGETS[role]?.competitive ?? 0;
  return Math.max(0, Math.round((stationary || 0) * factor));
}

/**
 * Rewrite one balance entry. Raw measured blows stay under `measured`.
 * `effects` damage becomes the stationary upper bound (0 for conditional).
 * `governance` records the role, the window, and the competitive expectation.
 */
export function governEntry(meta, entry) {
  const role = classifyRole(meta, entry);
  const band = BUDGETS[role];
  const shape = shapeScore(entry);
  const rawBlows = entry?.measured?.blowsMaxTarget
    ?? (damageAmount(entry) > 0 ? damageAmount(entry) / HP_PER_BLOW : 0);
  const rawStationary = Math.round((Number(rawBlows) || 0) * HP_PER_BLOW);
  const counted = blowsInWindow(rawBlows, role);
  const stationary = rawStationary > 0 ? damageAfterBlows(role, rawBlows, shape) : 0;
  const competitive = competitiveDamage(role, role === 'conditional' ? 0 : stationary);
  const presetCd = Number.isFinite(entry?.measured?.presetCooldown)
    ? entry.measured.presetCooldown
    : (Number.isFinite(meta.presetCooldown) ? meta.presetCooldown : undefined);
  const cooldown = cooldownFor(role, presetCd);
  const cost = resourceCost(role, stationary || band.cost);
  const active = entry?.measured?.active ?? entry?.duration ?? 0;
  const capped = active >= 19.9 || counted < (Number(rawBlows) || 0);
  const support = {};
  if (role === 'defense') support.mitigate = band.mitigate;
  if (role === 'support') {
    support.heal = Math.round(Math.min(64, band.heal + Math.min(12, (active || 0))));
    support.mitigate = 12;
  }
  if (role === 'conditional') {
    const primedRaw = Math.max(30, (presetCd ?? 3) * 12);
    const primedStationary = compressDamage(primedRaw, 'strike');
    support.primed = {
      scenario: 'incoming attack, marked target, or an ally inside the cast',
      stationaryWhenPrimed: primedStationary,
      competitiveWhenPrimed: competitiveDamage('conditional', primedStationary),
      unmet: 0
    };
  }
  const priorNotes = String(entry?.notes ?? '')
    .split('; ')
    .map((note) => note.replace(/; visual lifetime is unchanged/g, '').trim())
    .filter((note) => note && !/^(role |stationary upper bound|competitive expectation|damage window |visual lifetime )/.test(note));
  const effects = (entry?.effects ?? []).filter((fx) => {
    if (fx.op === 'damage' || fx.op === 'heal' || fx.op === 'shield') return false;
    if (fx.op === 'status' && fx.status === 'primed') return false;
    return true;
  });
  if (stationary > 0 && role !== 'conditional') effects.unshift({ op: 'damage', amount: stationary });
  if (role === 'defense') effects.push({ op: 'shield', amount: support.mitigate, duration: r2(Math.max(1.2, Math.min(active || 3, 6))) });
  if (role === 'support') effects.push({ op: 'heal', amount: support.heal, duration: r2(Math.max(1, Math.min(active || 3, 8))) });
  if (role === 'conditional') effects.push({ op: 'status', status: 'primed', duration: r2(band.damageWindow), target: 'enemy' });
  const notes = [
    ...priorNotes,
    `role ${role}`,
    `stationary upper bound ${stationary} (raw ${rawStationary} over ${r2(active)} s)`,
    `competitive expectation ${competitive} against a moving target`,
    capped ? `damage window ${band.damageWindow} s, visual lifetime unchanged` : null
  ].filter(Boolean);
  return {
    ...entry,
    cooldown,
    effects,
    notes: notes.join('; '),
    governance: {
      role,
      shape,
      rawStationaryDamage: rawStationary,
      rawBlows: Math.round(Number(rawBlows) || 0),
      blowsInWindow: counted,
      damageWindow: band.damageWindow,
      stationaryDamage: stationary,
      competitiveDamage: competitive,
      capped: !!capped,
      counterplay: [...COUNTERPLAY[role]],
      cost,
      ...support
    }
  };
}

/** A moving opponent is not the stationary dummy. Expected damage, not a second measurement. */
export function describeScale(role) {
  const band = BUDGETS[role];
  return {
    role,
    stationaryBand: [band.floor, band.stationaryMax],
    competitiveFactor: band.competitive,
    damageWindow: band.damageWindow,
    minCooldown: band.minCooldown,
    counterplay: [...COUNTERPLAY[role]],
    note: 'Stationary damage assumes the target never leaves the volume. Competitive damage is that upper bound times the role factor for dodge, telegraph and travel. They are not interchangeable.'
  };
}
