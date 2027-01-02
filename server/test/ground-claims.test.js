// Everything that stands in the open world picks its own ground, each by its own rules. Here they are laid over one another:
// no home plot, lived-in place, event yard, proving ground, dungeon door or war ground may stand on another's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { siteOf } from '../../shared/sim/regional.js';
import { HOME_PLOTS } from '../../shared/home-ground.js';
import { WAR_FIELDS } from '../../shared/estates.js';
import { OATHS, SANCTUARY } from '../../shared/oaths.js';
import { LANDINGS, LINES } from '../../shared/coaches.js';
import { propertyOf } from '../../shared/property.js';
import { GIFTS, piecesOf } from '../../shared/gifts.js';
import { choosePosts } from '../../shared/post-ground.js';

// In worlds 15030 and 15241 a watch house once found no ground at all, and the world could not be made.
// The live worlds run with the story's encounters in them, which moves some places: those are checked as they are played.
for (const [seed, campaign] of [[15015, 'shared'], [15015], [7], [20260], [15030], [15241], [15030, 'shared']]) test(`nothing stands on anything else's ground (world ${seed}${campaign ? ', with the story' : ''})`, () => {
  const sim = createSim({ seed, campaign, bots: 0, firstEventMs: 1e12, clock: () => 1.7e12 }), S = sim._S, claims = [];
  const claim = (what, x, z, r) => { assert.ok(Number.isFinite(x) && Number.isFinite(z), what); claims.push({ what, x, z, r }); };
  for (const o of OATHS) {
    const { yard, plots } = HOME_PLOTS[o.id]; claim(`home yard ${o.id}`, yard[0], yard[1], 6); plots.forEach((p, i) => claim(`home plot ${o.id}.${i}`, p[0], p[1], 10));
    const at = siteOf(S, o.id); assert.ok(at, `event yard ${o.id}`); claim(`event yard ${o.id}`, at.x, at.z, 14);
    const rite = S.rites.yards.get(o.id); assert.ok(rite, `proving ground ${o.id}`); claim(`proving ground ${o.id}`, rite.x, rite.z, 9);
  }
  for (const p of S.places) claim(`place ${p.key}`, p.x, p.z, 15);
  for (const y of S.yards) claim(`practice yard ${y.n}`, y.x, y.z, 17);
  S.divertPosts.forEach((l, i) => l.forEach((o, k) => claim(`guardian post ${i + 1}.${k}`, o.x, o.z, 2)));
  for (const [oath, w] of Object.entries(S.waters)) claim(`angler's stand ${oath}`, w.e.x, w.e.z, 3);
  for (const d of S.dungeonDoors) claim(`dungeon door ${d.n}`, d.x, d.z, 6);
  for (const [x, z, r] of WAR_FIELDS) claim('war ground', x, z, r);
  // The posts of a town's work stand inside its walls, among what the town owns and may be given.
  for (const c of S.sanctuaries) {
    const posts = choosePosts(c, () => true); assert.equal(posts.length, 3, c.oathId);
    for (const [i, p] of posts.entries()) {
      assert.ok(Math.hypot(p.x - c.center[0], p.z - c.center[1]) < SANCTUARY.cityRadius, c.oathId); claim(`work post ${c.oathId}.${i}`, p.x, p.z, 2);
      for (const e of [...propertyOf(c.oathId), ...GIFTS.flatMap((g) => piecesOf(c.oathId, g.id))]) assert.ok(Math.hypot(e.x - p.x, e.z - p.z) > 3.5, `${c.oathId} post ${i} and ${e.name}`);
    }
  }
  // The gates of the public cars: where one stands, and where a rider is set down.
  for (const l of LINES) if (!l.ends) for (const m of [0, l.run]) claim(`car gate ${l.key}.${m ? 'b' : 'a'}`, l.x + l.ux * m, l.z + l.uz * m, 5);
  for (const l of LANDINGS) claim(`landing ${l.line.key}.${l.end}`, l.x, l.z, l.r);
  const over = [];
  claims.forEach((a, i) => { for (const b of claims.slice(i + 1)) { if (a.what.startsWith('home') && b.what.startsWith('home')) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < a.r + b.r) over.push(`${a.what} and ${b.what}: ${d.toFixed(1)} m apart`); } });
  assert.deepEqual(over, []);
});
test('the list of what stands out of doors, which keeps trees and grass off it, is the live world\'s (if not: node tools/world/standing.mjs)', async () => {
  const { standing } = await import('../../tools/world/standing.mjs'), { STANDING } = await import('../../shared/standing.generated.js'); assert.deepEqual(STANDING, standing());
});
