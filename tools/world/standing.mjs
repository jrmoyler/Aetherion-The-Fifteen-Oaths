// node tools/world/standing.mjs   Writes shared/standing.generated.js: what the world of the live seed has standing out of doors,
// so that no tree, boulder or grass is drawn through it. Run again whenever places, yards, posts or dungeon doors move.
import { existsSync, writeFileSync } from 'node:fs';
const OUT = new URL('../../shared/standing.generated.js', import.meta.url);
if (!existsSync(OUT)) writeFileSync(OUT, 'export const STANDING = [];\n'); // the world reads the list it is made from
const { createSim } = await import('../../shared/sim/index.js'), { LANDINGS, LINES, wayAt } = await import('../../shared/coaches.js');
export function standing(seed = 15015) {
  const S = createSim({ seed, bots: 0, campaign: true, clock: () => 1.7e12 })._S, r = Math.round;
  return [...S.places.map((t) => [r(t.x), r(t.z), 17]), ...S.yards.map((t) => [r(t.x), r(t.z), 17]), ...S.dungeonDoors.map((t) => [r(t.x), r(t.z), 6]), ...S.divertPosts.flat().map((t) => [r(t.x), r(t.z), 3]), ...LANDINGS.map((t) => [r(t.x), r(t.z), 7]),
    ...LINES.filter((l) => l.kind === 'lift' || l.kind === 'ballast').flatMap((l) => Array.from({ length: Math.ceil(l.run / 9) + 1 }, (_, i) => { const w = wayAt(l, Math.min(l.run, i * 9)); return [r(w.x), r(w.z), 6]; }))]; // the way under a cable is kept clear
}
if (import.meta.url === `file://${process.argv[1]}`) { writeFileSync(OUT, `// Made by tools/world/standing.mjs. [x, z, radius] of the towns, villages, watch houses, practice yards, dungeon doors, guardian posts, landings and the way under a cable.\nexport const STANDING = ${JSON.stringify(standing())};\n`); process.exit(0); }
