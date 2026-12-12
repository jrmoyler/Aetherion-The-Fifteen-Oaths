// Route one traveling projectile at its first single-facet crossing in X/Z.
const EPSILON = 1e-6;
const WATER = 'mechanics/weave/hydrostatic-labyrinth';
const GLASS = 'mechanics/weave/prismatic-cathedral';
const cross = (x, z, dx, dz) => x * dz - z * dx;

export function crossedWeave(links, from, to) {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dz);
  if (length < EPSILON) return null;

  let first = null;
  let tied = false;
  for (const link of links) {
    if (link.uid !== WATER && link.uid !== GLASS) continue;
    const {ax, az, bx, bz} = link.shape;
    const ex = bx - ax;
    const ez = bz - az;
    const determinant = cross(dx, dz, ex, ez);
    if (Math.abs(determinant) < EPSILON) continue;

    const t = cross(ax - from[0], az - from[2], ex, ez) / determinant;
    const edge = cross(ax - from[0], az - from[2], dx, dz) / determinant;
    if (t <= EPSILON || t >= 1 - EPSILON || edge < 0 || edge > 1) continue;
    if (first && t > first.t + EPSILON) continue;
    if (first && Math.abs(t - first.t) <= EPSILON) {
      tied = true;
      continue;
    }
    first = {link, t, ex, ez};
    tied = false;
  }
  if (!first || tied) return null;

  const {link, t, ex, ez} = first;
  const edgeLength = Math.hypot(ex, ez);
  const tx = ex / edgeLength;
  const tz = ez / edgeLength;
  const incidentX = dx / length;
  const incidentZ = dz / length;
  const tangent = incidentX * tx + incidentZ * tz;
  const sign = tangent < 0 ? -1 : 1;
  let outX = tx * sign;
  let outZ = tz * sign;
  if (link.uid === GLASS) {
    // Use the crystal pack's 0.66 air/glass index ratio. Stay on the incident
    // ray's side of the normal while changing its angle to the facet.
    const refracted = tangent * 0.66;
    const normalSign = incidentX * (-tz) + incidentZ * tx < 0 ? -1 : 1;
    const normal = normalSign * Math.sqrt(1 - refracted ** 2);
    outX = tx * refracted - tz * normal;
    outZ = tz * refracted + tx * normal;
  }
  const kink = [from[0] + t * dx, to[1], from[2] + t * dz];
  const remaining = (1 - t) * length;
  return {
    id: link.id,
    uid: link.uid,
    ownerId: link.ownerId,
    kink,
    endpoint: [kink[0] + outX * remaining, to[1], kink[2] + outZ * remaining],
  };
}
