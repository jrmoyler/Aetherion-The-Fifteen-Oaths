export function eteruSettings(row) {
  const { range, minRange, cooldown, castAnim, zoneRadius, duration, cast, ultimate, speed } = row;
  return {
    range, minRange, cooldown, castAnim,
    ...(cast === 'self' ? { aimStyle: 'self' } : {}),
    ...(cast === 'zone' ? { zoneRadius } : {}),
    speed: speed ?? 48,
    lifetime: Math.max(0.5, Math.min(duration, 12)), scale: 1,
    lightColor: row.accent, lightIntensity: ultimate ? 7 : 3, lightRadius: ultimate ? 8 : 4
  };
}

// One set of gameplay rules shared by the book, framework and live arena.
// The source "summon" facet includes weapons and wings, not controllable pets.
export function actionOf(row) {
  if (row.role === 'movement') return ['portal','rift'].includes(row.type) ? 'dash' : 'haste';
  if (row.role === 'defense') return 'ward';
  if (row.role === 'feedback') return 'focus';
  if (row.role === 'support') {
    if (row.type === 'heal' || ['918','928','939','962'].includes(row.id)) return 'heal';
    if (['916','936'].includes(row.id)) return 'haste';
    if (['921','943','946'].includes(row.id) || row.type === 'summon') return 'ward';
    if (row.type === 'seal') return 'sanctuary';
    if (['917','920'].includes(row.id) || row.type === 'buff') return 'empower';
    return 'focus';
  }
  if (row.role === 'attack') return row.cast;
  return row.role === 'debuff' ? 'debuff' : 'terrain';
}

// Only the strongest active speed or reach boost can apply at a time.
// Using the manager's live list makes cancellation and pooled reuse immediate.
export function activeBonus(active, stat) {
  let max = 0;
  for (const cast of active ?? []) {
    const action = cast.eteruAction;
    if (action === stat || (stat === 'haste' && action === 'dash')) max = Math.max(max, cast.row.power);
  }
  return max;
}

function recoveryGroup(row) {
  if (row.ultimate) return 'ultimate';
  const action = actionOf(row);
  if (action === 'dash') return 'haste';
  if (action === 'sanctuary') return 'ward';
  // Keep cross-element chains open when two spells share a targeting shape.
  return row.cast === 'self' ? action : action + '/' + row.element;
}

// Free casting remains available in practice. In duels, swapping to another
// variant cannot chain ultimates, stack healing or bypass a role's recovery.
export function duelRecovery(app, uid, timers = app.cooldowns) {
  if (app.duel?.mode !== 'duel') return 0;
  const row = app.eteru?.rows.get(uid);
  if (!row) return 0;
  const group = recoveryGroup(row);
  let left = 0;
  for (const [other, seconds] of timers) {
    if (seconds <= left) continue;
    const prior = app.eteru.rows.get(other);
    if (prior && recoveryGroup(prior) === group) left = seconds;
  }
  return left;
}

export function describeEteru(row) {
  const n = row.power;
  const percent = Math.round(n * 100);
  const hp = Math.round(n * 22 * 10) / 10;
  return {
    line: `Strikes along the path for ${n} duel HP.`,
    zone: `Strikes the landing circle for ${n} duel HP.`,
    dash: `Dashes and adds ${percent}% movement speed.`,
    haste: `Adds ${percent}% movement speed while active.`,
    ward: `Refreshes a shield worth ${hp} duel HP.`,
    focus: `Shortens other cooldowns by ${n} s.`,
    heal: `Restores up to ${hp} duel HP.`,
    empower: `Extends cast reach by ${percent}% while active.`,
    sanctuary: `Grants a ${hp} duel HP ward and an elemental field.`,
    debuff: `Applies elemental status for ${n} s in the circle.`,
    terrain: `Leaves a reactive field for ${n} s.`
  }[actionOf(row)];
}
