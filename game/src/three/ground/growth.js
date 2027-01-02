// What covers the ground of each realm, and how thickly, as one function of place. Terrain tints itself with it, the
// grass grows from it and the ground's own surface switches on it, so all three always agree.
import * as THREE from 'three';
import { noise2 } from '@shared/terrain.js';
import { cleared as cultivated } from '../../../../shared/home-ground.js';
const smooth = THREE.MathUtils.smoothstep;
// cover: share of open ground grown over; height in metres; colour of the living mass; patch: size of clearings in metres.
export const REALM_GROWTH = Object.freeze({
  forest: { cover: .62, height: .34, colour: '#4d6a2c', patch: 17 }, meadow: { cover: 1, height: .46, colour: '#6f8f35', patch: 30 }, marsh: { cover: .95, height: .62, colour: '#5f7f34', patch: 14 },
  coast: { cover: .7, height: .55, colour: '#93a15a', patch: 13 }, cliffs: { cover: .95, height: .36, colour: '#6e8c3b', patch: 22 }, glacial: { cover: .16, height: .26, colour: '#a9a77f', patch: 9 },
  alpine: { cover: .7, height: .3, colour: '#7f8f48', patch: 16 }, highland: { cover: .72, height: .32, colour: '#97924f', patch: 18 }, canyon: { cover: .42, height: .36, colour: '#a59858', patch: 10 },
  badlands: { cover: .3, height: .32, colour: '#ab9c62', patch: 9 }, plateau: { cover: .85, height: .56, colour: '#b3a254', patch: 24 }, volcanic: { cover: .16, height: .26, colour: '#77704f', patch: 8 },
  crimson: { cover: .85, height: .42, colour: '#a5583f', patch: 18 }, terraces: { cover: .9, height: .44, colour: '#8d9a44', patch: 20 }, industrial: { cover: .56, height: .42, colour: '#85855a', patch: 10 },
});
for (const g of Object.values(REALM_GROWTH)) g.rgb = new THREE.Color(g.colour);
const out = { density: 0, height: 0, rgb: null };
/** `c` is the painted ground colour before growth: bare snow and pale ice keep grass off. */
export function growthAt(biome, x, z, dry, up, s, c) {
  const g = REALM_GROWTH[biome] ?? REALM_GROWTH.meadow, n = noise2(x / g.patch, z / g.patch), m = noise2(x / 4.3 + 40, z / 4.3), wide = noise2(x / 95, z / 95 + 9);
  // Patches: a realm with little cover grows in islands, one with much is broken only by clearings.
  let d = smooth(n * .75 + m * .35 + wide * .3 + (g.cover * 2 - 1) * .95, -.35, .3) * Math.min(1, g.cover * 1.35);
  d *= smooth(up, .74, .9) * (biome === 'marsh' ? smooth(dry, -.25, .15) : smooth(dry, .25, 1.5)) * (1 - smooth(s.roadW, .05, .5)) * (1 - smooth(s.plaza, .5, .82)) * (1 - smooth(s.lava, .01, .08));
  if (c) d *= 1 - smooth(Math.min(c.r, c.g, c.b), .42, .62);
  // Estate gardens supply their own foliage. Keep the ground atlas bare so
  // the separate instanced meadow pass cannot grow through the paving.
  if (cultivated(x,z)) d = 0;
  out.density = d; out.height = g.height * (.72 + .5 * (m * .5 + .5) + .3 * wide); out.rgb = g.rgb; return out;
}
