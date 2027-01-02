// A personal map pin should survive incoming quest lists, but never become a saved
// quest, change a count or leak between two characters or simulations.
const roadPins = new WeakMap();
export function trackDistrict(quests, site) {
  if (!site) return roadPins.delete(quests);
  roadPins.set(quests, {
    id: 'road:' + site.n, district: site.n, chapter: 'All Roads · ' + site.id,
    objective: site.name, title: site.title, text: site.place, kind: 'interact',
    waypoint: { x: site.x, z: site.z, label: site.name },
  });
}

/** The estate a story trail sets out from, marked like a district. */
export function trackTrailStart(quests, trail, estate) {
  roadPins.set(quests, {
    id: 'trail:' + estate.id, district: null, chapter: 'All Roads · ' + trail.name,
    objective: estate.label, title: trail.name, text: trail.text, kind: 'interact',
    waypoint: { x: estate.x, z: estate.z, label: estate.label },
  });
}

/** A place somebody at a desk pointed out (`mark`, shared/sim/services.js): led to until the player is there or follows something else. */
export function trackMark(quests, { x, z, label }) {
  roadPins.set(quests, { id: `mark:${x},${z}`, district: null, chapter: 'Marked for you', objective: label, title: label, text: '', kind: 'interact', waypoint: { x, z, label } });
}

/**
 * The one objective the marker leads to. A tale of the saga (`saga`, see openworldView.sagaObjective) leads when the player
 * chose to follow it, or when the campaign has no thread of its own.
 */
export function trackedObjective(quests) {
  if (roadPins.has(quests)) return roadPins.get(quests);
  let fallback = null, chapter = null, tale = null;
  for (const quest of quests instanceof Map ? quests.values() : quests || []) {
    if (quest.done || !Number.isFinite(quest.waypoint?.x) || !Number.isFinite(quest.waypoint?.z)) continue;
    if (quest.saga) { if (quest.follow) return quest; tale ??= quest; continue; }
    if (quest.chapter) { chapter ??= quest; continue; }
    fallback ??= quest;
  }
  return chapter ?? tale ?? fallback;
}

function routeThroughGate(position, route, returning) {
  const dx = route.gate.x - route.origin.x, dz = route.gate.z - route.origin.z;
  const gateDistance = Math.hypot(dx, dz);
  const x = position.x - route.origin.x, z = position.z - route.origin.z;
  const forward = (x * dx + z * dz) / gateDistance;
  const lateral = Math.abs(x * dz - z * dx) / gateDistance;
  const fromCenter = Math.hypot(x, z);
  const innerDistance = Math.hypot(route.inner.x - route.origin.x, route.inner.z - route.origin.z);
  if (returning) {
    // Projecting a diagonal gate back onto its axis can put the exact gate
    // a fraction of a metre outside. Let the bearing advance to the plaza.
    if (fromCenter > gateDistance - 7 && (forward > gateDistance + 1 || lateral > 10)) return route.gate;
    if (forward > innerDistance + 6 && lateral < 28) return route.inner;
    return null;
  }
  if ((forward >= gateDistance - 7 && lateral <= 12) || fromCenter > gateDistance + 7) return null;
  const farFromInner = Math.hypot(position.x - route.inner.x, position.z - route.inner.z) > 6;
  const align = lateral > (route.alignWidth ?? 12) || (forward < innerDistance && farFromInner);
  return align && fromCenter < 100 ? route.inner : route.gate;
}

export function routedWaypoint(position, waypoint) {
  if (!waypoint) return null;
  const outbound = waypoint.approach && routeThroughGate(position, waypoint.approach, waypoint.returning);
  return outbound || (waypoint.arrival && routeThroughGate(position, waypoint.arrival, true)) || waypoint;
}

/** Camera-relative guidance for the Three.js camera, with +Z north and +X east on the map. */
export function objectiveGuidance(position, heading, waypoint) {
  if (![position?.x, position?.z, heading, waypoint?.x, waypoint?.z].every(Number.isFinite)) return null;
  const dx = waypoint.x - position.x, dz = waypoint.z - position.z;
  const distance = Math.hypot(dx, dz);
  const raw = (heading - Math.atan2(dx, dz)) * 180 / Math.PI;
  const angle = ((raw + 180) % 360 + 360) % 360 - 180;
  const direction = Math.abs(angle) < 25 ? 'Ahead' : Math.abs(angle) > 145 ? 'Behind you' : angle > 0 ? 'Turn right' : 'Turn left';
  return { distance, angle, label: distance <= 8 ? 'Destination reached' : `${direction} · ${Math.round(distance)} m` };
}

// Resolve the same leg as the compass, including intermediate sanctuary gates.
export function storyHeading(position, quests) {
  const quest = trackedObjective(quests);
  if (!quest?.chapter || !Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return null;
  const goal = routedWaypoint(position, quest.waypoint);
  const dx = goal.x - position.x, dz = goal.z - position.z;
  return Math.hypot(dx, dz) > .5 ? Math.atan2(dx, dz) : null;
}
