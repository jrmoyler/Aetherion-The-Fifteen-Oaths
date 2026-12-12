// A light projectile reflects at the first solid it reaches, and only if that
// solid is a Glass Labyrinth pillar. Ordinary cover keeps its normal behaviour.
const bindings = new WeakMap();
const clearance = 0.002;

function entryDistance(x, z, dx, dz, length, ridge) {
  const ox = x - ridge.x, oz = z - ridge.z;
  const advance = -(dx * ox + dz * oz);
  const determinant = advance * advance - (ox * ox + oz * oz - ridge.r * ridge.r);
  if (determinant <= 0) return Infinity;
  const entry = advance - Math.sqrt(determinant);
  if (entry < 0) return ox * ox + oz * oz < ridge.r * ridge.r ? 0 : Infinity;
  return entry <= length ? entry : Infinity;
}

export function mirrorContact(terrain, x, z, dx, dz, length) {
  let nearest = Infinity, contact = null;
  for (const ridge of terrain.solidRidges()) {
    const entry = entryDistance(x, z, dx, dz, length, ridge);
    if (entry >= nearest) continue;
    nearest = entry;
    contact = ridge;
  }
  if (!contact || nearest === 0) return null;
  const field = [...terrain.regions.values()].find(r => r.ridges.includes(contact));
  if (field?.uid !== 'mechanics/worldshape/the-glass-labyrinth') return null;
  const hitX = x + dx * nearest, hitZ = z + dz * nearest;
  const nx = (hitX - contact.x) / contact.r, nz = (hitZ - contact.z) / contact.r;
  const normalSpeed = dx * nx + dz * nz;
  return { field: field.uid, point: [hitX, 0, hitZ], normal: [nx, 0, nz],
    direction: [dx - 2 * normalSpeed * nx, 0, dz - 2 * normalSpeed * nz], distance: nearest };
}

// Native and hosted packs share the same pooled, metre-based flight contract.
// Restart the remainder of the *same* cast at the facet. Its updated origin,
// heading and front drive rendering, contact, and the eventual footprint.
export function bindGlassReflection(ability, getTerrain, record) {
  if (!record || typeof ability?.advance !== 'function') return;
  if (!bindings.has(ability)) {
    const advance = ability.advance.bind(ability);
    ability.advance = function(dt) {
      const binding = bindings.get(this);
      const terrain = binding.getTerrain();
      if (!terrain || !terrain.regions.size || binding.record.reflection) return advance(dt);
      const prior = Math.min(this.length, this.front);
      const x = this.origin.x + this.direction.x * prior, z = this.origin.z + this.direction.z * prior;
      const done = advance(dt);
      const travelled = Math.min(this.front, this.length) - prior;
      if (travelled <= 0) return done;
      const {x:dx,z:dz} = this.direction;
      const hit = mirrorContact(terrain, x, z, dx, dz, travelled);
      if (!hit) return done;
      const approach = [hit.point[0] - dx * clearance, 0, hit.point[2] - dz * clearance];
      if (terrain.blocked(this.origin.toArray(), approach)) return done;
      const remaining = this.length - prior - hit.distance;
      if (remaining <= clearance) return done;
      const [rx,,rz] = hit.direction;
      const firstOrigin = this.origin.toArray();
      this.origin.set(hit.point[0] + clearance * rx, 0, hit.point[2] + clearance * rz);
      this.direction.set(rx, 0, rz);
      this.side.set(-rz, 0, rx);
      this.length = remaining - clearance;
      this.front = Math.max(0, travelled - hit.distance - clearance);
      this.u = Math.min(1, this.front / this.length);
      this.pointAt(this.u, this.position);
      binding.record.reflection = { ...hit, origin: firstOrigin, incident: [dx, 0, dz] };
      binding.record.origin = this.origin.toArray();
      binding.record.frontX = this.origin.x;
      binding.record.frontZ = this.origin.z;
      return this.u >= 1;
    };
  }
  bindings.set(ability, {getTerrain, record});
}
