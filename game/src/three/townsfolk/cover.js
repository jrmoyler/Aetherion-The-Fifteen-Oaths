// Where to hide. Rays fan out on the side away from the trouble; each is walked a pace at a time, so a way found is a way
// that can be run, never through a wall and never past the danger. A spot counts when something solid stands between.
const FAN = [0, .35, -.35, .75, -.75, 1.15, -1.15, 1.5, -1.5, 1.85, -1.85], PACE = .8, FAR = 22, SIDE = 4.8;

/** A search that can be spread over several ticks: one `look` per call. bias 0..1 is the seeker's own. */
export const newSearch = (bias = 0) => ({ i: 0, bias, best: null, score: Infinity, found: 0, open: null, reach: -1 });
const end = { x: 0, z: 0, y: 0 };

function walk(scan, from, start, probe, x, z, y, yaw, far, gone, via) {
  const sx = Math.sin(yaw) * PACE, sz = Math.cos(yaw) * PACE, least = Math.max(6.5, from.r * .45); let shade = 0;
  for (let s = PACE; s <= far; s += PACE) {
    const nx = x + sx, nz = z + sz, d = Math.hypot(nx - from.x, nz - from.z); if (d < start - .5 && d < from.r) break;
    const ny = probe.ground(nx, nz, y); if (ny == null) break;
    x = nx; z = nz; y = ny;
    if (d < least || gone + s < 1.5 || !probe.free(x, z)) continue;
    if (d > scan.reach) { scan.reach = d; scan.open = { x, z, via, covered: false }; }
    if (!probe.hidden(from, x, z, y)) { shade = 0; continue; }
    // A step further in than the edge of the shadow, and not so near that only a post is between them.
    const worth = gone + s + Math.max(0, from.r * .8 - d) * .6 + (shade ? 0 : .9);
    if (worth < scan.score) { scan.score = worth; scan.best = { x, z, via, covered: true }; }
    if (shade++) { scan.found++; break; }
  }
  end.x = x; end.z = z; end.y = y;
}

/**
 * at: {x, z, y}; from: {x, z, r}. probe.ground(x, z, y) -> height or null; probe.hidden(from, x, z, y) -> bool;
 * probe.free(x, z) -> bool (nobody else has it, no beast near). Returns undefined while there is more to look at, then
 * {x, z, via: null|{x, z}, covered}, or null when there is nowhere to go.
 */
export function look(scan, at, from, probe) {
  const start = Math.hypot(at.x - from.x, at.z - from.z), away = start < .1 ? scan.bias * 6 : Math.atan2(at.x - from.x, at.z - from.z);
  const yaw = away + FAN[scan.i++] * (scan.bias < .5 ? 1 : -1), had = scan.found; walk(scan, from, start, probe, at.x, at.z, at.y, yaw, FAR, 0, null);
  const gone = Math.hypot(end.x - at.x, end.z - at.z);
  // Nothing on this line: look round the corner at the end of it.
  if (scan.found === had && gone > 1.5) { const { x, z, y } = end, via = { x, z }; walk(scan, from, start, probe, x, z, y, yaw + Math.PI / 2, SIDE, gone, via); if (scan.found === had) walk(scan, from, start, probe, x, z, y, yaw - Math.PI / 2, SIDE, gone, via); }
  return scan.i >= FAN.length || scan.found >= 3 || (scan.found && scan.score < 7) ? scan.best ?? scan.open : undefined;
}
/** The whole search at once. */
export function findCover(at, from, probe, bias = 0) { const scan = newSearch(bias); let r; while ((r = look(scan, at, from, probe)) === undefined); return r; }
