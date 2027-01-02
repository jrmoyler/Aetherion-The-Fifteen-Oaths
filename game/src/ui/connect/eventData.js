// World events as the maps and the call to action need them. No DOM here: tested in node.
export const EVENT_KINDS = {
  worldboss: { label: 'Herald', color: '#ff8a5c', rank: 0, act: 'Bring it down', icon: 'crown' },
  surge: { label: 'Surge', color: '#ffd166', rank: 1, act: 'Break the surge', icon: 'burst' },
  meteors: { label: 'Meteor shower', color: '#c7a6ff', rank: 2, act: 'Star-iron is falling', icon: 'star' },
  storm: { label: 'Storm', color: '#8fc7ff', rank: 3, act: 'Lightning strikes harder here', icon: 'bolt' },
};
const key = (e) => e.id ?? `${e.kind}:${e.region}`;

/** The list after one 'world' event; `start` adds or replaces, `end` removes. Welcome's list is used as it is. */
export function applyWorldEvent(list, e) {
  if (!e || !EVENT_KINDS[e.kind]) return list;
  const rest = list.filter((x) => key(x) !== key(e) && !(e.id == null && x.kind === e.kind && x.region === e.region));
  if (e.state === 'end') return rest;
  return [...rest, { id: e.id ?? null, kind: e.kind, region: e.region, until: e.until ?? 0, x: e.x, z: e.z, mob: e.mob ?? null, text: e.text ?? null, ...(e.phase && { phase: e.phase, name: e.name, done: e.done, todo: e.todo }) }];
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** Compass point of a bearing in radians (0 = north, +Z; PI/2 = east, +X). */
export const compass = (bearing) => POINTS[((Math.round(bearing / (Math.PI / 4)) % 8) + 8) % 8];
export function clock(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

/**
 * Markers, most urgent first. `where(id)` gives a live {x, z} for a creature in sight (a walking Herald);
 * `regionName(id)` names a realm; `centers[region]` is used when an old server sent no place.
 */
export function eventMarkers(list, { now = 0, pos = null, where = () => null, regionName = (id) => id, centers = {} } = {}) {
  const out = [];
  for (const e of list ?? []) {
    const kind = EVENT_KINDS[e.kind]; if (!kind) continue;
    if (e.until && now && e.until <= now) continue;
    const live = e.mob ? where(e.mob) : null, c = centers[e.region];
    const x = live?.x ?? e.x ?? c?.[0], z = live?.z ?? e.z ?? c?.[1];
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const realm = regionName(e.region);
    const d = pos ? Math.hypot(x - pos.x, z - pos.z) : null;
    out.push({
      id: key(e), kind: e.kind, x, z, color: kind.color, icon: kind.icon, rank: kind.rank, live: !!live,
      title: e.name ?? (e.kind === 'worldboss' ? `Herald of ${realm}` : `${kind.label} · ${realm}`),
      phase: e.phase ?? null, // a regional event says what it wants: everything when you are there, a word of it from afar
      brief: e.todo?.length ? (e.phase === 'forecast' ? 'Warning' : e.todo[0]) : null, // all a phone has room for
      sub: e.todo?.length ? (d != null && d < 90 ? e.todo.join(' · ') : e.phase === 'forecast' ? 'Warning' : e.todo[0]).replace(/\.$/, '') : e.kind === 'surge' && e.text ? e.text.replace(/^./, (ch) => ch.toUpperCase()) : kind.act,
      left: e.until && now ? e.until - now : null,
      distance: d, bearing: pos ? Math.atan2(x - pos.x, z - pos.z) : null,
    });
  }
  return out.sort((a, b) => a.rank - b.rank || (a.distance ?? 0) - (b.distance ?? 0));
}

/** The one event worth calling out on screen: a fight you can reach, else weather you are standing under. */
export function callToAction(markers, { reach = 2400, weather = 520 } = {}) {
  return markers.find((m) => m.rank <= 1 && m.distance != null && m.distance <= reach)
    ?? markers.find((m) => m.rank > 1 && m.distance != null && m.distance <= weather) ?? null;
}
/** "Herald of Solara · 420 m NE · 12:30 left". */
export function describe(m) {
  const parts = [m.title];
  if (m.distance != null) parts.push(m.distance < 12 ? 'here' : `${Math.round(m.distance)} m ${compass(m.bearing)}`);
  if (m.left != null) parts.push(`${clock(m.left)} left`);
  return parts.join(' · ');
}
