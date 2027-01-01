// Chooses where the breakable street property of each town stands (shared/property.js says what): beside its houses, stalls and
// walls, on level floor, clear of roads, people, shrine, spawn and one another. Writes shared/property-spots.js, and then
// shared/gift-spots.js: what heroes may give a town (shared/gifts.js), about its square in the floor that is left.
// node tools/world/town-property.mjs   (after changing a city plan or TOWN_STOCK)
import { writeFileSync, existsSync } from 'node:fs';
import { createServer } from '../../game/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';

const out = new URL('../../shared/property-spots.js', import.meta.url), RAD = Math.PI / 180;
if (!existsSync(out)) writeFileSync(out, 'export const PROPERTY_SPOTS = {};\n');
const giftsOut = new URL('../../shared/gift-spots.js', import.meta.url);
if (!existsSync(giftsOut)) writeFileSync(giftsOut, 'export const GIFT_SPOTS = {};\n');
const root = fileURLToPath(new URL('../../game/', import.meta.url)), shared = (f) => '/@fs' + fileURLToPath(new URL(`../../shared/${f}`, import.meta.url));
const server = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] } });
const { computeMetas, makeContext, cityGen, toWorld } = await server.ssrLoadModule('/src/three/architecture/gen.js');
const { openGround } = await server.ssrLoadModule('/src/three/architecture/plazaLayout.js');
const { CollisionWorld } = await server.ssrLoadModule('/src/core/collision.js');
const { PROPERTY, TOWN_STOCK } = await server.ssrLoadModule(shared('property.js'));
const { GIFTS } = await server.ssrLoadModule(shared('gifts.js'));
const { createSim } = await server.ssrLoadModule(shared('sim/index.js'));
const { waterLevelAt, lavaAt } = await server.ssrLoadModule(shared('terrain.js'));
const S = createSim({ seed: 15015, bots: 0, campaign: true })._S, standing = [...S.npcs, ...createSim({ seed: 15015, bots: 0 })._S.npcs]; // some change places with the campaign

const PASS = 1.5; // everyone fits between any two solid things
function near(c, x, z) { // metres from a point to a body's footprint
  if (c.type === 'circle') return Math.hypot(x - c.cx, z - c.cz) - c.r;
  const dx = x - c.cx, dz = z - c.cz, lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
  return Math.hypot(Math.max(0, Math.abs(lx) - c.hw), Math.max(0, Math.abs(lz) - c.hd));
}
const found = {}, given = {};
for (const m of computeMetas()) {
  const world = new CollisionWorld(), C = makeContext(m, false, { ctx: {}, scene: null, collision: world, lightBudget: 46 }); C.b.dry = C.d.dry = C.inst.dry = true; for (const _ of cityGen(C)) {}
  const city = S.sanctuaries.find((s) => s.oathId === m.id), shrineZ = C.style.shrineZ ?? 31, all = [...new Set([...world.cells.values()].flat())];
  let seed = m.oath.index * 991 + 7; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  // Townsfolk who stand still (citizens.js).
  const folk = []; for (let ring = 0; ring < 4; ring++) for (let i = 0, n = 12 + ring * 6; i < n; i++) { const a = (i + .35 * ring) * Math.PI * 2 / n, r = 36 + ring * 28; folk.push([Math.sin(a) * r, -12 + 12 + Math.cos(a) * r]); }
  const keep = [...openGround(shrineZ), ...folk.map(([x, z]) => [x, z, 1.1])];
  if (C.hallDoor) keep.push([C.hallDoor.x, C.hallDoor.z, 5]);
  const people = [...standing.filter((n) => n.oath === m.id).map((n) => [n.x, n.z, 2.6]), [city.shrine.x, city.shrine.z, 6], [city.spawn.x, city.spawn.z, 7]];
  /** Fit floor for a footprint r at town (x, z): its height and the nearest wall, or null. */
  function floor(x, z, r) {
    if (Math.hypot(x, z) - r < 16.5) return null;
    if (Math.abs(x) < 5.5 + r && z > -24 && z < shrineZ + 6) return null;
    for (const a of C.roads) { const dx = Math.sin(a), dz = Math.cos(a); if (x * dx + z * dz > 0 && Math.abs(x * dz - z * dx) < 6.6 + r) return null; }
    if (keep.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r)) return null;
    const [wx, wz] = toWorld(m, x, z); if (people.some(([ox, oz, or]) => Math.hypot(wx - ox, wz - oz) < or + r)) return null;
    const g = world.groundAt(wx, wz, m.Y + 1.2, .6); if (g < m.Y - .6 || g > m.Y + 1.4 || g < waterLevelAt(wx, wz) + .4 || lavaAt(wx, wz) > .02) return null;
    let lo = g, hi = g; for (const q of [.55, 1.15]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, h = world.groundAt(wx + Math.cos(a) * (r + .1) * q, wz + Math.sin(a) * (r + .1) * q, g + .5, .6); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (hi - lo > .1) return null;
    let wall = 99, face = 0;
    for (const c of all) {
      if (c.yMax < g + .3 || c.yMin > g + 3) continue;
      const d = near(c, wx, wz); if (d < wall) { wall = d; const e = .3, gx = near(c, wx + e, wz) - near(c, wx - e, wz), gz = near(c, wx, wz + e) - near(c, wx, wz - e); face = Math.atan2(gx, gz); }
      if (d < r + .35) return null;
    }
    return { g, wall, face, wx, wz };
  }
  const placed = [], stock = TOWN_STOCK[m.id].flatMap(([sub, n]) => Array(n).fill(sub));
  // Little gatherings: the plaza's edge where a newcomer looks first, the market, then the streets and doors beyond.
  const anchors = [], good = [];
  for (let r = 20; r <= 92; r += 1.5) for (let a = 0; a < 360; a += 90 / r) { const x = Math.sin(a * RAD) * r, z = Math.cos(a * RAD) * r, f = floor(x, z, 1); if (f) good.push({ x, z, r, ...f }); }
  const markets = C.market.map((s) => [s.x, s.z]);
  const worth = (p) => { const market = Math.min(30, ...markets.map(([x, z]) => Math.hypot(x - p.x, z - p.z))); return (p.r < 40 ? 7 - Math.abs(p.r - 31) * .15 : 3 - (p.r - 40) * .06) + (p.wall < 3.2 ? 3 : p.wall < 6 ? 1.5 : 0) + Math.max(0, 14 - market) * .45 + rnd() * 1.5; };
  for (const p of good) p.w = worth(p); good.sort((a, b) => b.w - a.w);
  const want = Math.ceil(stock.length / 3);
  for (const gap of [24, 19, 14, 10]) for (const p of good) { if (anchors.length >= want) break; if (anchors.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > gap) && anchors.filter((q) => q.r < 40).length + (p.r < 40 ? 1 : 0) <= 4) anchors.push(p); }
  // Big things first, one to a gathering; small things fill in round them; no two of a kind together.
  const order = stock.sort((a, b) => PROPERTY[b].r - PROPERTY[a].r);
  const load = anchors.map(() => []);
  for (const sub of order) {
    const r = PROPERTY[sub].r; let best = null;
    for (const [i, a] of anchors.entries()) for (const p of good) {
      const d = Math.hypot(p.x - a.x, p.z - a.z); if (d > 9) continue;
      if (sub === 'stall' && markets.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 7)) continue; // never across another trader's counter
      if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + r + (q.r + r > 2.2 ? PASS : PASS - .3))) continue;
      // Either snug against its wall or a full stride away from it: never a gap that half holds a body.
      const f = floor(p.x, p.z, r); if (!f) continue; const off = f.wall - r; if (off > 1 && off < PASS) continue;
      const w = -d * .5 - load[i].length * 2.6 - (load[i].includes(sub) ? 6 : 0) - (r > 1.4 && load[i].some((s) => PROPERTY[s].r > 1.4) ? 7 : 0) + (off < 1 ? 1.6 : 0) + (sub === 'stall' && p.r > 40 ? 1.5 : 0);
      if (!best || w > best.w) best = { w, i, sub, r, x: p.x, z: p.z, ...f };
    }
    if (!best) { console.log(m.id, 'no room for', sub); continue; }
    load[best.i].push(sub);
    // It faces away from the wall behind it, or towards the middle of the square.
    const home = best.wall < 4 ? best.face : Math.atan2(m.cx - best.wx, m.cz - best.wz);
    placed.push({ ...best, ry: home + (rnd() - .5) * (sub === 'stall' || sub === 'fence' ? .2 : .7) });
  }
  const q = (v) => Math.round(v * 100) / 100;
  // Gifts: the pieces of one kind spread round the square where they are seen from the middle of it, the rest stand close to their first.
  const gifts = []; given[m.id] = [];
  for (const gift of GIFTS) {
    const mine = [];
    for (const [k, [sub, n]] of gift.pieces.entries()) for (let i = 0; i < n; i++) {
      const r = PROPERTY[sub].r; let best = null;
      for (const p of good) {
        if (p.r > 62 || (k && Math.hypot(p.x - mine[0].x, p.z - mine[0].z) > 7)) continue;
        if (sub === 'stall' && markets.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 7)) continue;
        if ([...placed, ...gifts].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r + PASS)) continue;
        const f = floor(p.x, p.z, r); if (!f) continue; const off = f.wall - r; if (off > 1 && off < PASS) continue;
        const apart = k || !mine.length ? 0 : Math.min(...mine.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
        const w = -Math.abs(p.r - 27) * .35 + Math.min(40, apart) * .3 - (k ? Math.hypot(p.x - mine[0].x, p.z - mine[0].z) * .6 : 0);
        if (!best || w > best.w) best = { w, sub, r, x: p.x, z: p.z, ...f };
      }
      if (!best) { console.log(m.id, 'no room for the gift of', gift.id, sub); continue; }
      const piece = { ...best, r, ry: Math.atan2(m.cx - best.wx, m.cz - best.wz) + (k ? (rnd() - .5) * .8 : 0) };
      mine.push(piece); gifts.push(piece); given[m.id].push(`'${gift.id}'`, `'${sub}'`, q(piece.wx), q(piece.g), q(piece.wz), q(Math.atan2(Math.sin(piece.ry), Math.cos(piece.ry))));
    }
  }
  found[m.id] = placed.sort((a, b) => order.indexOf(a.sub) - order.indexOf(b.sub)).flatMap((p) => [`'${p.sub}'`, q(p.wx), q(p.g), q(p.wz), q(Math.atan2(Math.sin(p.ry), Math.cos(p.ry)))]);
  console.log(m.id, m.oath.name, `${placed.length}/${stock.length}`, 'on the plaza', placed.filter((p) => Math.hypot(p.x, p.z) < 40).length, 'against a wall', placed.filter((p) => p.wall < p.r + 1).length, 'at', load.map((l) => l.join('+')).join(' | '));
}
writeFileSync(out, `// GENERATED by tools/world/town-property.mjs: kind, x, floor height, z, heading of each piece, in world metres.\nexport const PROPERTY_SPOTS = {\n${Object.entries(found).map(([id, list]) => `  '${id}': [${list.join(',')}],`).join('\n')}\n};\n`);
writeFileSync(giftsOut, `// GENERATED by tools/world/town-property.mjs: gift, kind, x, floor height, z, heading of each piece, in world metres.\nexport const GIFT_SPOTS = {\n${Object.entries(given).map(([id, list]) => `  '${id}': [${list.join(',')}],`).join('\n')}\n};\n`);
await server.close(); process.exit(0);
