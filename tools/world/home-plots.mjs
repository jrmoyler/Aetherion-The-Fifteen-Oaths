// Chooses the ground homes stand on (shared/homes.js): beside each sanctuary's roads, just past the ward, a common yard with
// the realm's own work station and eight plots about it. Level and dry, clear of roads, camps, lairs, story ground and
// whatever is gathered there. The land itself is not touched: every home brings its own footing.
//   node tools/world/home-plots.mjs --ramps     keeps the plots and measures their ramps again
//   node tools/world/home-plots.mjs     writes shared/home-plots.generated.js
import { writeFileSync } from 'node:fs';
const out = new URL('../../shared/home-plots.generated.js', import.meta.url);
const { createSim } = await import('../../shared/sim/index.js');
const { OATHS, OATH_BY_ID, ROUTES } = await import('../../shared/oaths.js');
const { heightAt, sampleTerrain, waterLevelAt, lavaAt, roadInfo } = await import('../../shared/terrain.js');
const { onApproach } = await import('../../shared/road-approaches.js');
const { inWard } = await import('../../shared/ward-plan.js');
const { HOMES, FOOT } = await import('../../shared/homes.js');
const { ESTATES } = await import('../../shared/estates.js');
const q = (v) => Math.round(v * 100) / 100;
// One flat row of numbers a realm, its yard first, since this ships in the page and again in the worker. A ramp of 0 stands for the usual 4.5.
const write = (all) => writeFileSync(out, `// Written by tools/world/home-plots.mjs. Do not edit: run it again. Five numbers a place, the yard first: x, z, turn, height of the floor, length of its ramp (0: 4.5)
const ROWS = [\n${Object.values(all).map((r) => `  [${[r.yard, ...r.plots].map(([x, z, ry, y, run]) => [x, z, ry, y, run === 4.5 ? 0 : run]).join(', ')}],`).join('\n')}\n];
export const HOME_PLOTS = Object.fromEntries(ROWS.map((r, i) => { const [yard, ...plots] = Array.from({ length: r.length / 5 }, (_, k) => [...r.slice(k * 5, k * 5 + 4), r[k * 5 + 4] || 4.5]); return ['oath-' + String(i + 1).padStart(2, '0'), { yard, plots }]; }));\n`);
if (process.argv.includes('--ramps')) {
  const { HOME_PLOTS } = await import('../../shared/home-ground.js'), again = (p, start, lx) => [...p.slice(0, 4), rampOf(p, start, lx)];
  write(Object.fromEntries(Object.entries(HOME_PLOTS).map(([id, r]) => [id, { yard: again(r.yard, 3.9, 0), plots: r.plots.map((p) => again(p, FOOT.hd, HOMES[id].door)) }]))); process.exit();
}
const S = createSim({ seed: 15015, bots: 0, campaign: true })._S;
const PLOTS = 8, APART = 25;
const far = (list, x, z, r) => list.every((c) => Math.hypot(c.x - x, c.z - z) > r);

/** The fall of the land under a footprint hw by hd turned by ry, or null where nobody may build. */
function survey(x, z, ry, hw, hd, ramp, keep) {
  const s = Math.sin(ry), c = Math.cos(ry); let lo = Infinity, hi = -Infinity, foot = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 3; j++) {
    const lx = i / 2 * hw, lz = j < 3 ? j / 2 * hd : hd + ramp, X = x + lx * c + lz * s, Z = z - lx * s + lz * c, h = heightAt(X, Z);
    if (h < Math.max(2, waterLevelAt(X, Z) + .7) || lavaAt(X, Z) > .02 || roadInfo(X, Z).d < 7 || onApproach(X, Z) || inWard(X, Z)) return null;
    if (j < 3) { lo = Math.min(lo, h); hi = Math.max(hi, h); } else if (i === 0) foot = h;
  }
  return { lo, hi, foot, fall: Math.max(hi - lo, Math.abs(hi - foot) * .8) };
}
/** How far a ramp must run to meet the ground at one in four or gentler. */
function rampOf([x, z, ry, y], start, lx) { let best = null; for (let run = 4.5; run <= 16; run += .5) { const s = Math.sin(ry), c = Math.cos(ry), lz = start + run, drop = Math.max(0, y - heightAt(x + lx * c + lz * s, z - lx * s + lz * c)), slope = drop / run; if (!best || slope < best.slope) best = { run, slope }; if (slope <= .25) break; } return best.run; }
const all = {};
for (const o of OATHS) {
  const [cx, cz] = o.center, region = (x, z) => S.regionOf(x, z) === o.id;
  const open = (x, z, r) => Math.hypot(x - cx, z - cz) > 150 + r && region(x, z) && far(S.camps, x, z, 24 + r) && far(S.lairs, x, z, 55) && far(S.storyEncounters, x, z, 22 + r) && far(S.wilds.nodes, x, z, r + 1.5)
    && far(ESTATES, x, z, 60) && (!S.oldCamp || far([S.oldCamp.rec], x, z, 40));
  const roads = ROUTES.filter((r) => r.includes(o.id)).map((r) => OATH_BY_ID[r[0] === o.id ? r[1] : r[0]].center);
  let best = null;
  // Steep or crowded realms look farther from the road and accept a taller footing.
  for (const [sides, reach, yardFall, fall] of [[[-15, 15, -20, 20], 420, 1.7, 2.6], [[-28, 28, -42, 42, -64, 64, -90, 90, -120, 120], 620, 2.4, 3.6]]) { if (best?.kept.length >= 6) break; for (const [tx, tz] of roads) {
    const L = Math.hypot(tx - cx, tz - cz), ux = (tx - cx) / L, uz = (tz - cz) / L;
    for (let d = 172; d < Math.min(reach, L - 190); d += 8) for (const side of sides) {
      const yx = cx + ux * d - uz * side, yz = cz + uz * d + ux * side, yry = Math.atan2(uz * side, -ux * side); // the yard looks at the road
      if (!open(yx, yz, 7)) continue; const yard = survey(yx, yz, yry, 4.5, 4, 2); if (!yard || yard.fall > yardFall) continue;
      const found = [];
      for (let ring = 0; ring < 9; ring++) for (let k = 0; k < 28; k++) {
        const a = k / 28 * Math.PI * 2 + ring * .11, r = 20 + ring * 9, x = yx + Math.sin(a) * r, z = yz + Math.cos(a) * r;
        if (!open(x, z, 12)) continue;
        for (const turn of [0, .5, -.5, 1, -1]) { const ry = Math.atan2(yx - x, yz - z) + turn, s = survey(x, z, ry, 8.6, 7.6, 5); if (s && s.fall < fall) found.push({ x, z, ry, ...s, cost: s.fall * 14 + r + Math.abs(turn) * 4 }); }
      }
      found.sort((a, b) => a.cost - b.cost); const kept = [];
      for (const f of found) if (kept.length < PLOTS && far(kept, f.x, f.z, APART)) kept.push(f);
      const score = (PLOTS - kept.length) * 400 + kept.reduce((a, b) => a + b.cost, 0) / Math.max(1, kept.length) + d * .12 + Math.abs(side) * .3;
      if (!best || score < best.score) best = { score, d, yard: { x: yx, z: yz, ry: yry, ...yard }, kept };
    }
  } }
  console.log(o.id, best ? `${best.kept.length} plots, ${best.d} m out, worst fall ${Math.max(...best.kept.map((k) => k.fall)).toFixed(2)}, farthest ${Math.max(...best.kept.map((k) => Math.hypot(k.x - best.yard.x, k.z - best.yard.z))).toFixed(0)} m` : 'NO GROUND');
  // Floors stand a hand above the highest ground they cover, so no grass comes through.
  const row = (p, start, lx) => { const at = [q(p.x), q(p.z), q(Math.atan2(Math.sin(p.ry), Math.cos(p.ry))), q(p.hi + .22)]; return [...at, rampOf(at, start, lx)]; };
  if (best) all[o.id] = { yard: row(best.yard, 3.9, 0), plots: best.kept.map((p) => row(p, FOOT.hd, HOMES[o.id].door)) };
}
write(all);
