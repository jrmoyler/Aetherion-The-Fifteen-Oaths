// A giant is only as big as the thing next to it. Beside every landmark, and round every boss's lair, stands something whose
// size everybody knows: a ladder, a boat, a hut with a lamp in its window, a pilgrim resting, birds overhead. This module
// decides what goes where. Pure and repeatable; landmarkScale.js draws it.
import { heightAt, waterLevelAt } from '@shared/terrain.js';

const TAU = Math.PI * 2;
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const turn = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

/**
 * What stands beside the landmarks of one plan: [{ prop, x, y, z, ry, ...size }], local +Z looking away from the giant.
 * `top: reach` asks for the highest stone within that many metres of x, z; only the drawn landmark knows how high it is.
 */
export function scaleSites(plan, clear = () => true) {
  const sites = [], R = rng(4111 + [...plan.id].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 7)), [cx, cz] = plan.center;
  const of = (kind) => plan.items.filter((it) => it.kind === kind), big = (list) => [...list].sort((a, b) => b.s[1] * b.r - a.s[1] * a.r)[0];
  const put = (prop, x, z, ry, o = {}) => { const y = o.y ?? (o.afloat ? waterLevelAt(x, z) : heightAt(x, z)); if (!o.afloat && !o.y && !o.top && y < waterLevelAt(x, z) + .15) return null; const site = { prop, x, y, z, ry, ...o }; sites.push(site); return site; };
  const birds = (x, z, y, reach, n = 7) => sites.push({ prop: 'birds', x, y, z, ry: R() * TAU, reach, n });
  const faces = (it) => Math.atan2(cx - it.x, cz - it.z);   // the side seen on the way from the city
  const before = (it, d, side = 0, ry = faces(it)) => [...turn(it.x, it.z, ry, side, d), ry];
  /** A resting place a little way off, somebody at it. */
  const rest = (it, d, side = 0, ry = faces(it)) => { const [x, z] = before(it, d, side, ry); if (!clear(x, z, 3)) return; put('camp', x, z, ry + .5); const [fx, fz] = turn(x, z, ry + .5, 1.9, 1.5); put('pilgrim', fx, fz, ry + 2.6, { sits: true }); };
  const walker = (x, z, ry, o) => put('pilgrim', x, z, ry, o);

  for (const it of of('colonnade')) { const s = it.s[0], [x, z] = turn(it.x, it.z, it.ry, 2.5 * s, .7 * s + 1); put('scaffold', x, z, it.ry, { w: 6, h: 8.4 }); rest(it, .7 * s + 9, -2 * s, it.ry); birds(it.x, it.z, it.y + 13 * it.s[1], 26); }
  for (const it of of('ledge').slice(0, 1)) { walker(it.x, it.z, faces(it), { y: Math.max(it.top, heightAt(it.x, it.z)) }); const [x, z, ry] = before(it, 1.5, 1.4); put('beacon', x, z, ry, { y: Math.max(it.top, heightAt(x, z)), h: 3.4 }); }
  for (const it of of('berg').filter((b) => b.r > 14).slice(0, 2)) { const [x, z, ry] = before(it, it.r * 1.18, 5); put('boat', x, z, ry + 1.3, { afloat: true, crew: true }); birds(it.x, it.z, it.r * .9, it.r * 1.4, 9); }
  for (const it of of('serac').slice(0, 1)) { rest(it, 15, 2); const [x, z, ry] = before(it, 5.5); put('ladder', x, z, ry, { h: 5 }); }
  for (const it of of('inukshuk')) { const [x, z, ry] = before(it, 4.2, 2); put('sledge', x, z, ry + 1); walker(...before(it, 3.6, -1.6).slice(0, 2), ry + Math.PI); }
  for (const it of of('ropebridge')) { for (const [t, y] of [[-.06, it.ya], [1.06, it.yb]]) { const [x, z] = [it.x + (it.mid[0] - it.x) * 2 * t, it.z + (it.mid[1] - it.z) * 2 * t]; put('flags', x, z, it.ry, { y: Math.min(y, heightAt(x, z)) }); } const [x, z] = turn(it.x, it.z, it.ry, -4.5, 2.4); walker(x, z, it.ry + 1.2); birds(it.mid[0], it.mid[1], it.ya + 9, 24, 5); }
  for (const it of of('iceblock').slice(0, 1)) { rest(it, it.r + 7); const [x, z, ry] = before(it, it.r * .62); put('ladder', x, z, ry, { h: 4.4 }); }
  of('seastack').slice(0, 3).forEach((it, i) => {
    const high = it.y * 2 - heightAt(it.x, it.z); if (i < 2) { const [x, z, ry] = before(it, it.r + 2.6, 1.5); put('boat', x, z, ry + 1.4, { afloat: true, crew: i === 0 }); const [lx, lz] = before(it, it.r * .78); put('ladder', lx, lz, ry, { afloat: true, h: 6.5 }); }
    if (i === 0) put('beacon', it.x, it.z, faces(it), { top: 1.6, h: 3.6 }); birds(it.x, it.z, Math.max(9, high * .8), it.r + 12, 9);
  });
  for (const it of of('driftwood').slice(0, 1)) { const [x, z] = turn(it.x, it.z, it.ry, 2, 5); put('boat', x, z, it.ry + .4, { ashore: true }); walker(x + 2.4, z + 1, it.ry); }
  const hoodoos = of('hoodoo'); if (hoodoos.length) { const it = big(hoodoos); const [x, z, ry] = before(it, it.r * .62); put('ladder', x, z, ry, { h: 7 }); rest(it, it.r + 8, 3); birds(it.x, it.z, it.y + it.s[1] + 3, 22); const lone = hoodoos.at(-1); if (lone !== it) walker(...before(lone, lone.r + 3).slice(0, 2), faces(lone) + Math.PI); }
  for (const it of of('alcove')) { const c = it.cave, out = Math.atan2(c.m[0], c.m[1]); for (const side of [-4.4, 3.6]) { const [x, z] = turn(c.x, c.z, out, side, -5); put('hut', x, z, out + side * .03, { y: Math.max(c.y0, heightAt(x, z)), solid: true }); } const [x, z] = turn(c.x, c.z, out, -1, 2); put('camp', x, z, out, { y: Math.max(c.y0, heightAt(x, z)) }); walker(...turn(c.x, c.z, out, 3, 6), out); }
  const homes = of('house'); if (homes.length) { const x = homes.reduce((n, h) => n + h.x, 0) / homes.length, z = homes.reduce((n, h) => n + h.z, 0) / homes.length; put('well', x, z, R() * TAU, { solid: true }); walker(x + 1.9, z + .6, -1.9); for (const h of homes.slice(0, 3)) { const [lx, lz] = turn(h.x, h.z, h.ry, 4.4, 6.2); put('washing', lx, lz, h.ry + .2); } const [bx, bz] = turn(homes[0].x, homes[0].z, homes[0].ry, -3.2, 6.4); put('beacon', bx, bz, homes[0].ry, { h: 2.7 }); birds(x, z, heightAt(x, z) + 16, 26, 6); }
  for (const it of of('giantlog')) { const top = it.Rr * 1.93; for (const s of [-1, 1]) { const [x, z] = turn(it.x, it.z, it.ry, s * 7, s * (it.Rr * .9 + .1)); put('ladder', x, z, it.ry + (s < 0 ? Math.PI : 0), { h: top - .1 }); } const mid = it.y + top; walker(it.x, it.z, it.ry + .4, { y: mid }); const [x, z] = turn(it.x, it.z, it.ry, 3, 8); if (clear(x, z, 3)) put('hut', x, z, it.ry, { solid: true }); }
  for (const it of of('hollowlog')) { const [x, z] = turn(it.x, it.z, it.ry, it.L / 2 + 5, 1.5); put('camp', x, z, it.ry + Math.PI / 2); walker(...turn(it.x, it.z, it.ry, it.L / 2 + 2.6, -1), it.ry + 1.2); }
  for (const it of of('log').slice(0, 2)) walker(...turn(it.x, it.z, it.ry, it.r * .4, 2), it.ry + 2.2, { sits: true });
  for (const it of of('stilthut')) { const [x, z] = turn(it.x, it.z, it.ry, 4.5, .3); put('ladder', x, z, it.ry + Math.PI / 2, { afloat: true, h: 2 }); const [bx, bz] = turn(it.x, it.z, it.ry, 8.6, -1.6); put('boat', bx, bz, it.ry + 1.1, { afloat: true, crew: true }); birds(it.x, it.z, it.y + 9, 20, 6); }
  for (const it of of('cabin')) { const [x, z] = turn(it.x, it.z, it.ry, 5.4, 4.5); put('washing', x, z, it.ry + .3); walker(...turn(it.x, it.z, it.ry, -1.6, 5.2), it.ry - .4); const [bx, bz] = turn(it.x, it.z, it.ry, 2, 4.4); put('beacon', bx, bz, it.ry, { h: 2.6 }); }
  of('pyramid').slice(0, 2).forEach((it, i) => { const half = it.base / 2, side = Math.round((faces(it) - it.ry) / (TAU / 4)) * (TAU / 4) + it.ry, [x, z] = turn(it.x, it.z, side, half * .25, half + .4); put('scaffold', x, z, side, { w: 8, h: 6.3 }); const [dx, dz] = turn(it.x, it.z, side, -half * .3, half + 3); put('derrick', dx, dz, side); if (i === 0) rest(it, half + 13, 4, side); birds(it.x, it.z, it.y + it.height * .8, half, 7); });
  for (const it of of('sphinx')) { const [x, z] = turn(it.x, it.z, it.ry, -3, 5.9); put('scaffold', x, z, it.ry, { w: 6, h: 8.4 }); const [px, pz] = turn(it.x, it.z, it.ry, 17.5, 3); walker(px, pz, it.ry - Math.PI / 2); rest({ ...it }, 21, 5); birds(it.x, it.z, it.y + 24, 20); }
  for (const it of of('temple')) { const k = it.s[0]; for (const s of [-1, 1]) { const [x, z] = turn(it.x, it.z, it.ry, 73 * k, s * 9 * k); put('beacon', x, z, it.ry + Math.PI / 2, { h: 3.6 }); } const [x, z] = turn(it.x, it.z, it.ry, 76 * k, 2); walker(x, z, it.ry - Math.PI / 2); rest(it, 50, 14, it.ry + Math.PI / 2); }
  const mud = of('mudhouse'); if (mud.length) { const x = mud.reduce((n, h) => n + h.x, 0) / mud.length, z = mud.reduce((n, h) => n + h.z, 0) / mud.length, spot = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7], [11, 11], [-11, 11]].map(([a, b]) => [x + a, z + b]).find(([a, b]) => mud.every((m) => Math.hypot(m.x - a, m.z - b) > m.r + 2.4)); if (spot) { put('well', ...spot, 0, { solid: true }); walker(spot[0] + 1.8, spot[1] + .4, -1.7); } }
  for (const it of of('archipelago')) { it.spots.slice(0, 5).forEach(([x, z, r], i) => { const a = R() * TAU, hx = x + Math.cos(a) * r * .34, hz = z + Math.sin(a) * r * .34; put('hut', hx, hz, a, { top: 2.5, high: true }); if (i < 3) put('beacon', x + Math.cos(a + .5) * r * .38, z + Math.sin(a + .5) * r * .38, a, { top: 2, high: true, h: 5 }); birds(x, z, it.y - r * .2, r * .8, 9); }); const [x, z] = it.spots.at(-1); const near = [[x, z], [it.x, it.z]].find(([a, b]) => clear(a, b, 6)); if (near) rest({ x: near[0], z: near[1] }, 0); }
  for (const it of of('sunkencity')) { for (const s of [-1, 1]) { const [x, z] = turn(it.x, it.z, it.ry, s * 8.6, 27); put('beacon', x, z, it.ry, { h: 3.4 }); } walker(...turn(it.x, it.z, it.ry, 2.2, 29), it.ry + Math.PI); walker(...turn(it.x, it.z, it.ry, -3, 41), it.ry + 2.7); const [x, z] = turn(it.x, it.z, it.ry - .12, -48, -7.4); put('scaffold', x, z, it.ry, { w: 4, h: 4.2 }); birds(it.x, it.z, it.UY + 26, 26); }
  for (const it of of('head')) { const ry = it.ry, [x, z] = turn(it.x, it.z, ry, 1.9, .2); put('ladder', x, z, ry + Math.PI / 2, { h: 4.6 }); if (it === of('head')[0]) rest(it, 9, 3, ry); }
  for (const it of of('kopje')) { rest(it, it.r * .52, 4); put('beacon', it.x, it.z, faces(it), { top: it.r * .16, h: 4 }); put('pilgrim', it.x + 1.5, it.z + .8, faces(it), { top: 1.2 }); const [x, z, ry] = before(it, it.r * .6, -9); if (clear(x, z, 3)) put('hut', x, z, ry, { solid: true }); birds(it.x, it.z, it.h ?? it.y + 28, 28, 9); }
  for (const it of of('pithead')) { const [x, z] = turn(it.x, it.z, it.ry, 12, 7); put('hut', x, z, it.ry, { solid: true }); put('ladder', ...turn(it.x, it.z, it.ry, 1.6, 6.9), it.ry, { h: 7 }); walker(...turn(it.x, it.z, it.ry, 7, 9), it.ry - 1.2); const [bx, bz] = turn(it.x, it.z, it.ry, 8.5, 5.4); put('beacon', bx, bz, it.ry, { h: 3.2 }); birds(it.x, it.z, it.y + 27, 16, 6); }
  return sites;
}
/** What the last ones to come this way left round a boss's lair: outside its reach, low, and nothing that stops a blade. */
export const LAIR_RING = [36, 46];
export function lairSites({ x, z, oath = '' }) {
  const R = rng([...String(oath)].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 99)), sites = [], start = R() * TAU;
  ['camp', 'beacon', 'sledge', 'spears', 'spears', 'beacon', 'flags'].forEach((prop, i, all) => {
    const a = start + (i + (R() - .5) * .5) / all.length * TAU, d = LAIR_RING[0] + R() * (LAIR_RING[1] - LAIR_RING[0]), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = heightAt(px, pz);
    if (y < waterLevelAt(px, pz) + .3) return; sites.push({ prop, x: px, y, z: pz, ry: a + Math.PI + (R() - .5) * .8, h: 3, torn: true });
  });
  sites.push({ prop: 'birds', x, y: heightAt(x, z) + 26, z, ry: 0, reach: 24, n: 9 }); return sites;
}
