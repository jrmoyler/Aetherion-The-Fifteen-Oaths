// The heightfield can only lean: a cliff in it is a smooth ramp a few vertices wide. Wherever the ground is too steep
// to hold soil, sculpted buttresses of the realm's own stone stand in the slope, so a face breaks into ledges, joints
// and an uneven rim, with fallen blocks at its foot. Scenery only: walking still follows the shared heightfield.
import * as THREE from 'three';
import { heightAt, sampleTerrain } from '@shared/terrain.js';
import { regionAt } from '@shared/oaths.js';
import { cragGeometry } from '../architecture/crag.js';
import { cliffMaterial } from './cliff.js';

const COVER = { glacial: 'snow', highland: 'snow', canyon: 'none', badlands: 'none', plateau: 'none', volcanic: 'none', crimson: 'none', industrial: 'none' };
/** Upward part of the ground normal below which rock shows. */
export const SHEER = .73;
const TALL = 14, WIDE = 5, STEP = 5.4;
// Bare country is laid down flat: its cliffs end in one level rim. Peaks of their own height beside each other read as a saw.
const LEVEL = new Set(['canyon', 'badlands', 'plateau', 'crimson']);
const roll = (a, b, c) => { let v = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Whether rock of this reach and summit would come up through a road anywhere under it. */
function breaksRoad(x, z, reach, summit) {
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, r = reach * (k % 3 + 1) / 3, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, s = sampleTerrain(px, pz, {}); if (s.road < 5.5 && summit > s.h - .3) return true; }
  return false;
}

/**
 * Where one tile's buttresses and fallen blocks go. Pure: the same tile always answers the same.
 * Returns { crags: [{ x, y, z, turn, lean, wide, tall, deep, shape, biome, ground }], blocks: [boulder items] }.
 */
export function planOutcrops(...tile) { const work = planningOutcrops(...tile); let step; do step = work.next(); while (!step.done); return step.value; }

/** The same plan a row at a time, so a streaming world never stops for it. */
export function* planningOutcrops(ix, iz, tile, share = 1) {
  const crags = [], blocks = [], cells = Math.round(tile / STEP), size = tile / cells, sample = {};
  for (let j = 0; j < cells; j++, yield) for (let i = 0; i < cells; i++) {
    const a = ix * cells + i, b = iz * cells + j, x = (a + .15 + .7 * roll(a, b, 1)) * size, z = (b + .15 + .7 * roll(a, b, 2)) * size;
    const gx = (heightAt(x + 3, z) - heightAt(x - 3, z)) / 6, gz = (heightAt(x, z + 3) - heightAt(x, z - 3)) / 6, slope = Math.hypot(gx, gz), up = 1 / Math.hypot(slope, 1);
    if (slope < .12) continue;
    const ux = gx / slope, uz = gz / slope;
    if (up > SHEER + .08) {
      // Level enough to stand on: fallen blocks lie here if a face rises just above.
      if (roll(a, b, 3) > .5 * share || heightAt(x + ux * 9, z + uz * 9) - heightAt(x + ux * 4, z + uz * 4) < 5.4) continue;
      const s = sampleTerrain(x, z, sample); if (s.road < 9 || s.plaza > .25 || s.lava > .05) continue;
      const big = .5 + 1.5 * roll(a, b, 4) ** 2;
      blocks.push({ biome: regionAt(x, z).biome, x, y: s.h - big * .12, z, sx: big * 1.5, sy: big * (.9 + .4 * roll(a, b, 5)), sz: big * 1.2, turn: roll(a, b, 6) * 9, shade: .8 + roll(a, b, 7) * .35 });
      continue;
    }
    if (up > SHEER || roll(a, b, 8) > (.62 + .5 * (SHEER - up)) * share) continue;
    const s = sampleTerrain(x, z, sample); if (s.road < 4 || s.plaza > .55 || s.lava > .02 || s.h < -11) continue;
    // A road along the foot keeps its verge; one along the rim may have the rock right under it, never above it.
    const ground = s.h, near = s.road, verge = near < 11; if (verge && sampleTerrain(x + ux * 3, z + uz * 3, sample).road > near) continue; let top = ground, foot = ground;
    for (let k = 1; k <= 5; k++) top = Math.max(top, heightAt(x + ux * k * 3, z + uz * k * 3));
    for (let k = 1; k <= 5; k++) foot = Math.min(foot, heightAt(x - ux * k * 3, z - uz * k * 3));
    const drop = top - foot, tall = clamp(drop * (.6 + .45 * roll(a, b, 9)), 6, 27), wide = clamp(tall * (.26 + .14 * roll(a, b, 10)), 2.8, 7.5);
    const biome = regionAt(x, z).biome, level = LEVEL.has(biome);
    const summit = Math.min(ground + tall * (level ? .25 + .05 * roll(a, b, 11) : .12 + .2 * roll(a, b, 11)), top - (verge ? 2.2 : .5) + (level ? .5 : 1.4) * roll(a, b, 12));
    if (near < 26 && breaksRoad(x - ux * wide * .35, z - uz * wide * .35, wide * (level ? 2.1 : 1.75), summit)) continue;
    // Standing out from the slope, not back into the ground people walk on above it.
    crags.push({ x: x - ux * wide * .35, y: summit - tall, z: z - uz * wide * .35, turn: Math.atan2(ux, uz) + (roll(a, b, 13) - .5) * .7, lean: (roll(a, b, 14) - .3) * .12, wide: wide * ((level ? 1.35 : 1) + .7 * roll(a, b, 15)), tall, deep: wide, shape: Math.floor(roll(a, b, 16) * 4), biome, ground });
  }
  return { crags, blocks };
}

/** paint(colour, region biome entry, x, z, height) fills in the bare rock colour the terrain shows at a spot. */
const FROZEN = new THREE.Color('#7f8b99');
export function createOutcrops(tier, paint) {
  const low = tier === 'low', shapes = [], materials = new Map(), dummy = new THREE.Object3D(), colour = new THREE.Color();
  // Sheer courses stepping back to ledges, as bedded rock breaks: a smooth taper would stand there like a tent.
  // Closed all the way round: from a ridge or the far bank the uphill side is seen too, and an open one is a floating shell.
  const shape = (n, level, icy) => shapes[(level ? 4 : icy ? 8 : 0) + n] ??= (() => {
    const { P, N, I } = cragGeometry(level ? [[0, WIDE * 1.12], [TALL * .4, WIDE * 1.04], [TALL * .44, WIDE * .96], [TALL * .74, WIDE * .92], [TALL * .78, WIDE * .84], [TALL * .96, WIDE * .8], [TALL, WIDE * .72]] : [[0, WIDE * 1.08], [TALL * .3, WIDE * 1.02], [TALL * .34, WIDE * .9], [TALL * .6, WIDE * .86], [TALL * .65, WIDE * .7], [TALL * .86, WIDE * .66], [TALL * .91, WIDE * .48], [TALL, WIDE * .4]], 71 + n * 29, low ? .5 : 1.6, level ? .8 : 0, icy ? .8 : .42), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); g.name = `outcrop-${n}`; return g;
  })();
  const stone = (cover) => { if (!materials.has(cover)) { const m = cliffMaterial('#ffffff', { low, cover }); m.name = `outcrop-${cover}`; materials.set(cover, m); } return materials.get(cover); };
  return {
    build(crags) {
      const group = new THREE.Group(), sets = new Map(); group.name = 'Outcrops';
      // Two of the four cuts to a tile, another two next door: they are stretched and turned one by one, and each cut is a draw.
      const cut = crags.length ? Math.floor(Math.abs(crags[0].x) + Math.abs(crags[0].z)) % 4 : 0;
      for (const c of crags) { const key = `${(cut + c.shape % 2) % 4}:${COVER[c.biome] ?? 'turf'}:${LEVEL.has(c.biome) ? 1 : 0}`; if (!sets.has(key)) sets.set(key, []); sets.get(key).push(c); }
      for (const [key, list] of sets) {
        const [n, cover, level] = key.split(':'), mesh = new THREE.InstancedMesh(shape(+n, +level, cover === 'snow'), stone(cover), list.length); mesh.name = `outcrop-${key}`;
        list.forEach((c, i) => {
          dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(c.lean, c.turn, 0, 'YXZ'); dummy.scale.set(c.wide / WIDE, c.tall / TALL, c.deep / WIDE); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
          // Under snow the rock is the blue-grey of the cliffs around it, not a warm brown showing through white.
          paint(colour, c); if (cover === 'snow') colour.lerp(FROZEN, .7); mesh.setColorAt(i, colour);
        });
        mesh.castShadow = !low; mesh.receiveShadow = !low; mesh.computeBoundingSphere(); group.add(mesh);
      }
      return group;
    },
    dispose() { for (const g of shapes) g?.dispose(); for (const m of materials.values()) m.dispose(); },
  };
}
