// Collision floors may be on a deck, or metres below a swimmer. The combat
// solver works in XZ. Keep cues above the highest wave without moving the hit.
export function combatFloor(world, x, z, y) {
  const solid = world?.groundAt?.(x,z,y) ?? world?.heightAt?.(x,z);
  const level = world?.waterLevelAt?.(x,z);
  return Number.isFinite(level) && solid < level ? level + .13 : solid;
}
