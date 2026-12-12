// Player-owned fields are scoped to their AbilityManager context. CPU pools have
// their own context; their spells cannot consume the player's wards.
const fields = new WeakMap();

export function mountField(ctx, cast) {
  if (!fields.has(ctx)) fields.set(ctx, new Set());
  fields.get(ctx).add(cast);
}
export function unmountField(ctx, cast) {
  fields.get(ctx)?.delete(cast);
}
function nearby(field, x, z) {
  return Math.hypot(field.position.x - x, field.position.z - z) <= field.config.zoneRadius;
}
function crossing(field, ax, az, bx, bz) {
  const dx = bx - ax,
    dz = bz - az;
  const along = Math.min(
    1,
    Math.max(0, ((field.position.x - ax) * dx + (field.position.z - az) * dz) / (dx * dx + dz * dz || 1)),
  );
  return nearby(field, ax + dx * along, az + dz * along);
}
function crossesSeam(field, x, z, nextX, nextZ) {
  const signed = (px, pz) =>
    (px - field.position.x) * field.direction.x + (pz - field.position.z) * field.direction.z;
  const start = signed(x, z),
    end = signed(nextX, nextZ);
  if (start * end > 0 || Math.abs(start) < 1e-8 || Math.abs(start - end) < 1e-8) return false;
  const contact = start / (start - end);
  return nearby(field, x + (nextX - x) * contact, z + (nextZ - z) * contact);
}
/** A line front entering a ward is absorbed, delayed and returned, or severed. */
export function interceptLine(ctx, ax, az, bx, bz, sourceX, sourceZ) {
  for (const field of fields.get(ctx) ?? []) {
    const crossesField = field.element === 'spatialExcision' ? crossesSeam : crossing;
    if (!crossesField(field, ax, az, bx, bz)) continue;
    if (field.intercept?.(sourceX, sourceZ)) return true;
  }
  return false;
}
export function illusionTarget(ctx, player) {
  for (const field of fields.get(ctx) ?? []) {
    if (field.element === 'paradoxAudience' && nearby(field, player.x, player.z)) return field.decoy();
  }
  return player;
}
/** Project only the incoming step onto the verdict's axis. */
export function constrainEnemyStep(ctx, x, z, dx, dz) {
  for (const field of fields.get(ctx) ?? []) {
    if (field.element !== 'inertiaVerdict' || !nearby(field, x, z)) continue;
    const dot = dx * field.direction.x + dz * field.direction.z;
    return [dot * field.direction.x, dot * field.direction.z];
  }
  return [dx, dz];
}
export function crossesExcision(ctx, x, z, nextX, nextZ) {
  for (const field of fields.get(ctx) ?? []) {
    if (field.element === 'spatialExcision' && crossesSeam(field, x, z, nextX, nextZ)) return true;
  }
  return false;
}
