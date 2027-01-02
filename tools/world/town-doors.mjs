// Chooses where the doors of each capital's four public rooms stand, flat against a house, and the one thing of its own that every
// quarter has (shared/town.js says what), clear of roads, people, street property and gifts. Writes shared/town-spots.js.
// node tools/world/town-doors.mjs   (after changing a city plan, town property or the lists in shared/town.js)
import { writeFileSync, existsSync } from 'node:fs';
import { createServer } from '../../game/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';

const out = new URL('../../shared/town-spots.js', import.meta.url);
if (!existsSync(out)) writeFileSync(out, 'export const TOWN_SPOTS = {};\n');
const root = fileURLToPath(new URL('../../game/', import.meta.url)), shared = (f) => '/@fs' + fileURLToPath(new URL(`../../shared/${f}`, import.meta.url));
const server = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] } });
const { computeMetas, makeContext, cityGen, toWorld } = await server.ssrLoadModule('/src/three/architecture/gen.js');
const { openGround } = await server.ssrLoadModule('/src/three/architecture/plazaLayout.js');
const { CollisionWorld } = await server.ssrLoadModule('/src/core/collision.js');
const { PROPERTY } = await server.ssrLoadModule(shared('property.js')), { PROPERTY_SPOTS } = await server.ssrLoadModule(shared('property-spots.js')), { GIFT_SPOTS } = await server.ssrLoadModule(shared('gift-spots.js'));
const { createSim } = await server.ssrLoadModule(shared('sim/index.js'));
const { waterLevelAt, lavaAt } = await server.ssrLoadModule(shared('terrain.js'));
const { ROOM_OF, THINGS } = await server.ssrLoadModule(shared('town.js')), { quarterAt, gateOf } = await server.ssrLoadModule(shared('places.js'));
const S = createSim({ seed: 15015, bots: 0, campaign: true })._S, standing = [...S.npcs, ...createSim({ seed: 15015, bots: 0 })._S.npcs];

function near(c, x, z) { // metres from a point to a body's footprint
  if (c.type === 'circle') return Math.hypot(x - c.cx, z - c.cz) - c.r;
  const dx = x - c.cx, dz = z - c.cz, lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
  return Math.hypot(Math.max(0, Math.abs(lx) - c.hw), Math.max(0, Math.abs(lz) - c.hd));
}
const q = (v) => Math.round(v * 100) / 100, found = {};
for (const m of computeMetas()) {
  const n = m.oath.index ?? Number(m.id.slice(-2)), world = new CollisionWorld(), C = makeContext(m, false, { ctx: {}, scene: null, collision: world, lightBudget: 46 }); C.b.dry = C.d.dry = C.inst.dry = true; for (const _ of cityGen(C)) {}
  const city = S.sanctuaries.find((s) => s.oathId === m.id), shrineZ = C.style.shrineZ ?? 31, all = [...new Set([...world.cells.values()].flat())], gate = gateOf(n);
  const folk = []; for (let ring = 0; ring < 4; ring++) for (let i = 0, k = 12 + ring * 6; i < k; i++) { const a = (i + .35 * ring) * Math.PI * 2 / k, r = 36 + ring * 28; folk.push([Math.sin(a) * r, Math.cos(a) * r]); }
  const keep = [...openGround(shrineZ), ...folk.map(([x, z]) => [x, z, 1.1])]; if (C.hallDoor) keep.push([C.hallDoor.x, C.hallDoor.z, 6]);
  const taken = [...standing.filter((p) => p.oath === m.id).map((p) => [p.x, p.z, 2.4]), [city.shrine.x, city.shrine.z, 6], [city.spawn.x, city.spawn.z, 7]];
  const P = PROPERTY_SPOTS[m.id] ?? [], G = GIFT_SPOTS[m.id] ?? []; for (let i = 0; i < P.length; i += 5) taken.push([P[i + 1], P[i + 3], PROPERTY[P[i]].r + .5]); for (let i = 0; i < G.length; i += 6) taken.push([G[i + 2], G[i + 4], PROPERTY[G[i + 1]].r + .5]);
  /** Level free floor of radius r at a world point, or null. */
  function floor(wx, wz, r, road = 5.6, skip = null) {
    const [x, z] = back(wx, wz); if (Math.hypot(x, z) - r < 16.5 || (Math.abs(x) < 5.5 + r && z > -24 && z < shrineZ + 6)) return null;
    for (const a of C.roads) { const dx = Math.sin(a), dz = Math.cos(a); if (x * dx + z * dz > 0 && Math.abs(x * dz - z * dx) < road + r) return null; }
    if (keep.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r) || taken.some(([ox, oz, or]) => Math.hypot(wx - ox, wz - oz) < or + r)) return null;
    const g = world.groundAt(wx, wz, m.Y + 1.6, .6); if (g < m.Y - 1.2 || g > m.Y + 3 || g < waterLevelAt(wx, wz) + .4 || lavaAt(wx, wz) > .02) return null;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, h = world.groundAt(wx + Math.cos(a) * r, wz + Math.sin(a) * r, g + .5, .6); if (Math.abs(h - g) > .16) return null; }
    let wall = 99, face = 0; for (const c of all) { if (c === skip || c.yMax < g + .3 || c.yMin > g + 3) continue; const d = near(c, wx, wz); if (d < r + .25) return null; if (d < wall) { wall = d; const e = .3; face = Math.atan2(near(c, wx + e, wz) - near(c, wx - e, wz), near(c, wx, wz + e) - near(c, wx, wz - e)); } }
    return { g, wall, face };
  }
  const [ax, az] = toWorld(m, 0, 0), [bx, bz] = toWorld(m, 1, 0), ux = bx - ax, uz = bz - az, back = (x, z) => { const [vx, vz] = toWorld(m, 0, 1), px = vx - ax, pz = vz - az, k = ux * pz - uz * px, dx = x - ax, dz = z - az; return [(dx * pz - dz * px) / k, (ux * dz - uz * dx) / k]; };
  const where = (x, z) => quarterAt(n, x - m.oath.center[0], z - m.oath.center[1], gate), doors = [], things = [];
  // ---- every flat house front a door could be set against
  const fronts = []; for (const c of all) {
    if (c.type === 'circle' || c.yMax - Math.max(c.yMin, m.Y) < 3.3) continue;
    for (const [nx, nz, half, off] of [[1, 0, c.hd, c.hw], [-1, 0, c.hd, c.hw], [0, 1, c.hw, c.hd], [0, -1, c.hw, c.hd]]) {
      if (half < 1.9 || half > 16) continue; const X = nx * c.c - nz * c.s, Z = nx * c.s + nz * c.c;
      for (let t = -half + 1.9; t <= half - 1.8; t += 1.3) { const x = c.cx + X * off - Z * t, z = c.cz + Z * off + X * t; fronts.push({ x, z, nx: X, nz: Z, c, mid: Math.abs(t) }); }
    }
  }
  const hang = (kind) => {
    const want = ROOM_OF[n - 1][kind]; let best = null;
    for (const f of fronts) {
      const r = Math.hypot(f.x - m.oath.center[0], f.z - m.oath.center[1]); if (r > 128 || r < 26) continue;
      const d = doors.reduce((a, o) => Math.min(a, Math.hypot(o.x - f.x, o.z - f.z)), 99); if (d < 16) continue;
      const here = where(f.x, f.z), w = (here === want ? 40 : here === '' ? 8 : 0) - Math.abs(r - 62) * .1 - f.mid * .5; if (best && w <= best.w) continue;
      const a = floor(f.x + f.nx * 1.75, f.z + f.nz * 1.75, 1.3); if (!a || !floor(f.x + f.nx * 3.6, f.z + f.nz * 3.6, 1, 2)) continue;
      // Solid behind, and nothing standing proud of the front within the width of the door.
      if (![-1.3, 1.3].every((t) => { const x = f.x - f.nz * t, z = f.z + f.nx * t; return near(f.c, x, z) < .1 && all.every((c) => c === f.c || c.yMax < a.g + .4 || c.yMin > a.g + 3.2 || near(c, x + f.nx * .8, z + f.nz * .8) > .25); })) continue;
      best = { w, x: f.x, z: f.z, y: a.g, ry: Math.atan2(f.nx, f.nz), here };
    }
    if (!best) return console.log(m.id, 'NO DOOR', want);
    doors.push(best); taken.push([best.x + Math.sin(best.ry) * 1.6, best.z + Math.cos(best.ry) * 1.6, 2.6]);
  };
  for (const kind of [0, 1, 2]) hang(kind);
  for (const [i, t] of THINGS[n - 1].entries()) {
    let best = null; const r = 1.05;
    for (let d = 36; d <= 120; d += 1.6) for (let a = 0; a < 360; a += 95 / d) {
      const x = m.oath.center[0] + Math.sin(a * Math.PI / 180) * d, z = m.oath.center[1] + Math.cos(a * Math.PI / 180) * d, here = where(x, z); if (here !== t.quarter) continue;
      const w = -Math.abs(d - 58) * .08; if (best && w + 2.5 <= best.w) continue;
      const f = floor(x, z, r, 4.4); if (!f) continue; const off = f.wall - r, v = w + (off < 1 ? 2.5 : off < 1.6 ? -3 : 0); if (!best || v > best.w) best = { w: v, x, z, y: f.g, ry: off < 1.6 ? f.face : Math.atan2(m.oath.center[0] - x, m.oath.center[1] - z) };
    }
    if (!best) { console.log(m.id, 'NO ROOM', t.quarter, t.name); things.push(null); continue; }
    things.push(best); taken.push([best.x, best.z, 2.2]);
  }
  hang(3); // the apartments came last, and moved nothing that stood already
  const row = (o) => (o ? [q(o.x), q(o.y), q(o.z), q(Math.atan2(Math.sin(o.ry), Math.cos(o.ry)))] : [0, 0, 0, 0]);
  found[n] = { doors: doors.flatMap(row), things: things.flatMap(row) };
  console.log(n, 'fronts', fronts.length, 'doors', doors.map((d, i) => `${ROOM_OF[n - 1][i]}:${d.here}`).join(' | '), 'things', things.filter(Boolean).length, '/', things.length);
}
writeFileSync(out, `// GENERATED by tools/world/town-doors.mjs: x, floor height, z, heading of each door and each quarter's thing, in world metres.\nexport const TOWN_SPOTS = {\n${Object.entries(found).map(([n, t]) => `  ${n}: { doors: [${t.doors.join(',')}], things: [${t.things.join(',')}] },`).join('\n')}\n};\n`);
await server.close(); process.exit(0);
