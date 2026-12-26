// Pure Three.js migration of the canonical measured city kit.
// City styles oath-01 .. oath-07.
import { cornice, finial, rearFacade } from './kit.js';
import { TAU, polar, rot2, colBox, stairs, terrace, banner, bannerPole, balustrade, genericHouse, brazier, lanternPost, emblemStanding, treeProto, pool, roundPool, squareTower, roundTower, crenelProto, arcPts, waterfall, hangingLanternProto, boxProto, proto, circleArcs, catenary, guardRail, deckStrip, overlayOf } from './kit.js';
import { terraceStairs, arcade, arcArcade, blockWall, relayPylon, cable, giantTree, sail, hangLanterns, crystalCluster, rockMass, ringBanners, channelRing, freeSpots, outerRocks, horizonCrags, skyline } from './motifs.js';

const D = Math.PI / 180;

export default {
  // ================================================================ 01 Kiln Oath
  'oath-01': {
    plaza: 'square', glow: '#ff6a1a', flame: '#ff8a3a', lamp: 'brazier', emblemScale: 0, centerRings: false,
    dress: { rim: { items: ['crates', 'urn'], step: 13, r: 44.1 }, tiers: { items: ['brazier', 'urn', 'statue'], step: 7 } },
    banner: { color: '#7a1c14', trim: '#c8783a', emblem: '#e8a050' },
    // kiln court: one broad fired-clay ring band with a fine outer and inner ring (no logo)
    inlayExtra(S, mat, y) { for (const [r, w] of [[8.0, 1.1], [6.1, 0.35], [10.1, 0.18], [4.9, 0.12]]) S.d.ring(mat, 0, y, 0, r, r + w, 0.025, 96); },
    mats: {
      pave: ['paving.slab', { tint: '#54504c' }], border: ['stone.basalt', { tint: '#3f3b38' }], ground: ['paving.flagstone', { tint: '#4c4744' }],
      wall: ['stone.basalt', { tint: '#4a4542' }], terra: ['stone.terracotta', { tint: '#b8623d' }], trim: ['stone.terracotta', { tint: '#a45232' }], metal: ['metal.iron'],
      inlay: ['stone.terracotta', { tint: '#c06238' }], roof: ['stone.basalt', { tint: '#443f3c' }], lava: ['emissive.lava', { emissiveIntensity: 2.2 }],
      house: ['stone.basalt', { tint: '#4a4340' }], found: ['stone.basalt', { tint: '#3c3734' }], wood: ['wood.weathered', { tint: '#4a362a' }], dark: ['stone.basalt', { tint: '#141110' }],
    },
    rim: (S) => ({ type: 'solid', rail: S.M.wall, post: S.M.trim, h: 1.1, postEvery: 4.2 }),
    hall(S) {
      const M = S.M;
      terraceStairs(S, { x0: -44, x1: 44, z0: 50, z1: 98, h: 3.2, mat: M.wall, coping: M.trim, stairW: 16, run: 5.6 });
      S.reserve(0, 74, 46);
      terrace(S, M.wall, 0, 82, 58, 32, 7.6, { coping: M.trim, y0: 3 });
      stairs(S, M.trim, 0, 62.4, 0, 11, 7.2, 3.4, 7.6, { cheek: M.wall });
      const y = 7.8;
      // gate hall: arched terracotta facade, recessed glowing kiln furnaces with iron grate bars
      for (const x of [-10, 0, 10]) {
        S.b.archWall(M.terra, x, y, 72.5, 8, 13, 2.2, 4.6, 8.4);
        S.d.box(M.glow, x, y, 73.36, 4.5, 8.1, 0.14);
        for (const gx of [-1.2, 0, 1.2]) S.d.box(M.metal, x + gx, y, 73.12, 0.24, 7.8, 0.24);
        S.d.box(M.metal, x, y + 3.6, 73.12, 4.4, 0.24, 0.24);
        S.d.box(M.metal, x, y + 8.6, 71.3, 5.4, 0.5, 0.3);
        S.light(x, y + 3.8, 69.5, '#ff7020', 22, 2.2);
      }
      for (const s of [-1, 1]) S.b.box(M.terra, s * 15.5, y, 72.5, 3, 13, 2.2);
      S.b.box(M.terra, 0, y, 82, 34, 13, 17); cornice(S, M.trim, 0, y + 12.45, 82, 34, 17);
      S.d.box(M.trim, 0, y + 13, 81.5, 35, 0.6, 18.4);
      S.F.push(0, y + 13.6, 81.5, 0);
      for (let i = 0; i < 14; i++) { const x = -16.5 + i * 2.54; S.inst.add(crenelProto(M.trim, 1.1, 1.1, 0.6), x, 0, -8.9); S.inst.add(crenelProto(M.trim, 1.1, 1.1, 0.6), x, 0, 8.9); }
      S.F.pop();
      // central keep with glowing slits
      S.b.box(M.wall, 0, y + 13, 80, 13, 8, 10); cornice(S, M.trim, 0, y + 20.45, 80, 13, 10);
      for (const x of [-3.4, 0, 3.4]) S.d.box(M.glow, x, y + 15, 74.95, 0.9, 4.2, 0.1);
      S.d.box(M.trim, 0, y + 21, 80, 14, 0.6, 11);
      S.col.box(0, 81, 17, 10.5, 0, y - 1, y + 21, false);
      S.light(0, y + 4, 70, '#ff6a20', 24, 2.4);
      // flanking vented towers
      for (const s of [-1, 1]) {
        squareTower(S, s * 22, 79, 8, 22, { y, mat: M.wall, trim: M.trim, windows: false });
        for (let k = 0; k < 3; k++) S.d.box(M.glow, s * 22 + (k - 1) * 1.8, y + 15, 74.95, 0.45, 3.4, 0.1);
        S.d.box(M.trim, s * 22, y + 6, 79, 8.4, 1.2, 8.4);
      }
      for (const s of [-1, 1]) bannerPole(S, s * 12.5, 57, 12, { y: 3.4, pole: M.metal, base: M.wall, w: 1.8, bh: 7 });
      for (const s of [-1, 1]) brazier(S, s * 7.5, 55, 3.4, 1.2, s > 0);
      S.hallDoor = { x: 0, y: 7.6, z: 70 };
    },
    signature(S) {
      const M = S.M;
      // lava moat around three sides of the plaza
      const lavaChunk = (x, z, ry, L) => {
        S.F.push(x, 0, z, ry);
        S.d.box(M.lava, 0, 0.0, 0, 4.4, 0.12, L + 0.02);
        for (const s of [-1, 1]) S.b.box(M.wall, s * 2.5, -0.3, 0, 0.7, 1.0, L + 0.02);
        S.F.pop();
        S.col.box(x, z, 2.8, L / 2, ry, -1, 0.7, false);
      };
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, -1]]) {
        for (let t = -42; t <= 42; t += 6) {
          const x = nx ? nx * 47.5 : t, z = nz ? nz * 47.5 : t;
          if (!S.clear(x, z, 3) || (z > 40)) continue;
          lavaChunk(x, z, nx ? 0 : Math.PI / 2, 6.02);
        }
      }
      // arched terracotta viaducts with curbed lava channels beneath
      for (const [a0, a1] of [[-128 * D, -62 * D], [62 * D, 128 * D]]) {
        const chords = arcArcade(S, M.terra, 66, a0, a1, 10, 7.5, 3.2, 7, { skip: (x, z) => !S.clear(x, z, 4) });
        for (const c of chords) {
          S.d.box(M.wall, c.mx, 10, c.mz, c.L + 0.1, 0.9, 0.6, { ry: c.ry });
          S.reserve(c.mx, c.mz, 4);
          const [ox, oz] = rot2(0, -4.6, c.ry);
          if (S.rand() < 0.7) {
            const lw = c.L * 0.88, ld = 4.1;
            S.F.push(c.mx + ox, 0, c.mz + oz, c.ry);
            S.d.box(M.lava, 0, 0.04, 0, lw, 0.10, ld);
            for (const s of [-1, 1]) S.b.box(M.wall, 0, -0.25, s * (ld / 2 + 0.28), lw + 0.8, 0.78, 0.56);
            for (const s of [-1, 1]) S.b.box(M.wall, s * (lw / 2 + 0.28), -0.25, 0, 0.56, 0.78, ld + 0.56);
            S.F.pop();
            S.light(c.mx + ox, 1.5, c.mz + oz, '#ff5a10', 12, 1.0);
          }
        }
      }
      // vented foundry towers
      for (const a of freeSpots(S, 76, [40 * D, -40 * D, 150 * D, -150 * D, 180 * D], 6)) {
        const [x, z] = polar(76, a);
        roundTower(S, x, z, 3.8, 16, { mat: M.terra, trim: M.metal, taper: 0.8 });
        for (let k = 0; k < 4; k++) S.d.torus(M.metal, x, 2 + k * 3.6, z, 3.75 - k * 0.2, 0.12, 24, 4);
        for (let k = 0; k < 8; k++) { const b = (k / 8) * TAU; const r = 3.8 * (1 - 0.2 * (11 / 16)) + 0.02; S.d.box(M.glow, x + Math.sin(b) * r, 9.5, z + Math.cos(b) * r, 0.35, 2.6, 0.08, { ry: b }); }
        S.d.cyl(M.metal, x, 16.5, z, 1.4, 1.1, 3.2, 10); S.d.disc(overlayOf(M.glow), x, 19.72, z, 1.05, 12);
        S.reserve(x, z, 7); S.light(x, 10, z, '#ff6020', 12, 1);
      }
      // volcanic outcrops beyond the walls, with lava pools
      outerRocks(S, M.wall, 12, 165, 230, [12, 26], [10, 26]);
      // horizon: jagged basalt escarpments ringing the caldera
      horizonCrags(S, M.wall, -Math.PI, Math.PI, 260, 420, 22, [40, 80], [30, 70]);
      for (let i = 0; i < 4; i++) { const a = S.rand() * TAU; const [x, z] = polar(175 + S.rand() * 40, a); if (S.clear(x, z, 6)) { const w = 10 + S.rand() * 8, d = 6 + S.rand() * 6; let g = S.gy(x, z); for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [ox, oz] = rot2(cx * w / 2, cz * d / 2, a); g = Math.min(g, S.gy(x + ox, z + oz)); } S.d.box(M.lava, x, g - 0.02, z, w, 0.1, d, { ry: a }); } }
    },
    house(S, w, d, h, rand) {
      const M = S.M;
      S.b.box(M.house, 0, 0, d / 2, w, h, d);
      S.d.box(M.trim, 0, h - 0.7, d / 2, w + 0.25, 0.7, d + 0.25);
      S.d.box(M.trim, 0, h, d / 2, w + 0.25, 0.5, d + 0.25);
      S.b.box(M.house, 0, h + 0.5, d / 2, w - 0.8, 0.12, d - 0.8);
      S.d.box(M.trim, w * 0.28, h, d * 0.7, 1.2, 2.4, 1.2); S.d.disc(overlayOf(M.glow), w * 0.28, h + 2.42, d * 0.7, 0.4, 8);
      S.d.box(M.dark, 0, 0, -0.04, 1.5, 2.5, 0.1); S.d.box(M.trim, 0, 2.5, -0.08, 2.0, 0.35, 0.2);
      for (const sx of [-1, 1]) if (w > 6) S.d.box(rand() < 0.5 ? M.glow : M.dark, sx * w * 0.3, h * 0.5, -0.03, 0.7, 1.1, 0.06);
      rearFacade(S, w, d, h);
    },
    wallOpts: (S) => ({ mat: S.M.wall, trim: S.M.trim, h: 8 }),
  },

  // ================================================================ 02 Rime Archive
  'oath-02': {
    glow: '#8fdcff', flame: '#c4ecff', lamp: 'brazier', emblemScale: 2.6, centerRings: false,
    dress: { rim: { items: ['statue', 'urn'], step: 12, r: 50.5 }, tiers: { items: ['urn', 'statue'], step: 8 } },
    banner: { color: '#2b2e33', trim: '#c9d3da', emblem: '#9fd4f0' },
    // archive floor: crisp gold rule lines on glossy frosted slate - centre roundel, cross axes, outer ring
    inlayExtra(S, mat, y) {
      for (const [r, w] of [[5.4, 0.22], [6.2, 0.14], [12, 0.18], [24, 0.22]]) S.d.ring(mat, 0, y, 0, r, r + w, 0.025, 96);
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const o of [-0.52, 0.52]) { const [x, z] = polar(22, a); const [ox, oz] = rot2(o, 0, a); S.d.box(mat, x + ox, y, z + oz, 0.22, 0.025, 31, { ry: a }); }
    },
    mats: {
      pave: ['paving.slab', { tint: '#7d8fa2', roughness: 0.16 }], border: ['stone.darkgranite', { tint: '#5d6b7a' }], ground: ['paving.flagstone', { tint: '#72808e' }],
      wall: ['stone.darkgranite', { tint: '#788696' }], trim: ['stone.slate', { tint: '#8d9cab' }], snow: ['rock.cliff', { tint: '#e8eef2' }], metal: ['metal.iron', { tint: '#4a4c50' }],
      inlay: ['metal.brass', { tint: '#c4b282' }], roof: ['tile.roof', { tint: '#c4ced6' }], ice: ['ice.glacial'], house: ['stone.darkgranite', { tint: '#6e7a87' }],
      found: ['stone.darkgranite', { tint: '#5a6470' }], wood: ['wood.weathered', { tint: '#3a3430' }], fall: ['liquid.fall', { tint: '#e6f4fb', emissiveIntensity: 1.5 }],
    },
    rim: (S) => ({ type: 'solid', rail: S.M.wall, post: S.M.trim, h: 1.0, postEvery: 5, cap: (x, y, z) => S.d.box(S.M.ice, x, y - 0.12, z, 0.72, 0.38, 0.72) }),
    hall(S) {
      const M = S.M; const h = 2.4;
      terraceStairs(S, { x0: -38, x1: 38, z0: 50, z1: 86, h, mat: M.trim, coping: M.wall, stairW: 18, run: 4.5 });
      S.reserve(0, 70, 44);
      // sculpted glacial cliff wall backing the cantilevered archive
      for (let cx = -56; cx <= 56; cx += 16) rockMass(S, M.snow, cx, 92, 22, 34, { y: h - 2, n: 3 });
      S.col.box(0, 90, 62, 4, 0, h - 3, h + 30, false);
      // cantilevered archive slab on pillars with stepped monumental cornice
      S.b.box(M.wall, 0, 17, 70, 92, 3.6, 40);
      S.d.box(M.trim, 0, 16.55, 70, 90, 0.5, 38.6);
      S.d.box(M.trim, 0, 20.6, 70, 93.4, 0.55, 41.2);
      S.d.box(M.wall, 0, 21.15, 70, 88, 0.85, 37.5);
      S.d.box(M.ice, 0, 21.95, 70, 85, 0.32, 35.5);
      for (const x of [-32, -16, 16, 32]) for (const z of [54, 84]) { S.b.box(M.wall, x, h, z, 3.2, 17 - h, 3.2); colBox(S, x, z, 3.2, 3.2, 0, h - 1, 17, false); }
      // organically clustered icicle stalactites along the slab edge (varied scale, not a uniform comb)
      for (let x = -44; x <= 44; x += 2.6) {
        const cluster = 1 + Math.floor(S.rand() * 3);
        const major = 2.2 + S.rand() * 5.2;
        for (let k = 0; k < cluster; k++) {
          const L = k === 0 ? major : major * (0.35 + S.rand() * 0.55);
          const rad = k === 0 ? 0.28 + S.rand() * 0.18 : 0.14 + S.rand() * 0.12;
          S.d.cyl(M.ice, x + (k - 0.5) * 0.65 + S.rand() * 0.3, 17.15, 50.1 + S.rand() * 0.7, rad, 0.02, L, 5, { rx: Math.PI });
        }
      }
      // glacial waterfalls down the back wall and slab sides
      for (const x of [-50, -36, -22, 22, 36, 50]) { waterfall(S, x, 27.5, 85.4, 9, h, 0); S.d.box(M.water, x, h + 0.02, 83.5, 10, 0.05, 3.5); S.d.box(M.ice, x, h - 0.2, 85.6, 10.5, 1.6, 1.8); }
      for (const s of [-1, 1]) { waterfall(S, s * 46.5, 16.9, 60, 5, 0.06, s * Math.PI / 2); S.d.box(M.ice, s * 46.5, -0.35, 60, 3.6, 1.15, 6.4); colBox(S, s * 46.5, 60, 3.6, 6.4, 0, -1, 0.8, true); }
      // central archive tower with glowing ice core
      S.b.box(M.wall, 0, h, 66, 8, 30, 8);
      S.d.box(M.glow, 0, h + 4, 61.95, 1.3, 20, 0.12);
      S.d.box(M.trim, 0, h + 30, 66, 9, 0.8, 9);
      S.d.cyl(M.ice, 0, h + 30.8, 66, 3.4, 0.05, 7, 4, { ry: Math.PI / 4 });
      colBox(S, 0, 66, 8, 8, 0, h - 1, h + 30, false);
      S.light(0, h + 6, 60, '#9fe0ff', 18, 1.8);
      // vault shelves with ice ledgers
      for (const x of [-36, -26, 26, 36]) { S.b.box(M.trim, x, h, 80, 7, 12, 3); colBox(S, x, 80, 7, 3, 0, h - 1, h + 12, false); for (let k = 0; k < 4; k++) S.d.box(M.ice, x, h + 1.4 + k * 2.6, 78.4, 6, 1.6, 0.4); }
      S.hallDoor = { x: 0, y: h, z: 58 };
    },
    signature(S) {
      const M = S.M;
      for (const a of freeSpots(S, 66, [105 * D, -105 * D], 14)) {
        const [x, z] = polar(66, a); S.F.push(x, 0, z, a);
        S.b.box(M.wall, 0, 13, 3, 32, 3.2, 17); S.d.box(M.trim, 0, 16.2, 3, 33, 0.4, 18);
        for (const px of [-12, 12]) for (const pz of [-3, 9]) { S.b.box(M.wall, px, 0, pz, 2.6, 13, 2.6); colBox(S, px, pz, 2.6, 2.6, 0, -1, 13, false); }
        for (const px of [-7, 7]) { waterfall(S, px, 13, -5.6, 4, 0.06, 0); S.d.box(M.ice, px, -0.3, -5.6, 5.2, 1.05, 1.8); }
        for (let px = -15; px <= 15; px += 1.4) { const L = 1 + S.rand() * 3.5; S.d.cyl(M.ice, px, 13.1, -5.4, 0.3, 0.02, L, 5, { rx: Math.PI }); }
        S.F.pop(); S.reserve(x, z, 18);
      }
      // ice pillars
      for (const a of freeSpots(S, 55, [35 * D, -35 * D, 70 * D, -70 * D, 140 * D, -140 * D, 180 * D], 4)) {
        const [x, z] = polar(55, a);
        S.b.box(M.wall, x, -0.5, z, 3.6, 1.3, 3.6, { ry: a });
        for (let k = 0; k < 3; k++) { const o = polar(0.9, a + k * 2.1); S.b.cyl(M.ice, x + o[0], 0.8, z + o[1], 0.75 - k * 0.12, 0.6 - k * 0.1, 9 - k * 2.4, 6, { ry: k }); S.d.cyl(M.ice, x + o[0], 0.8 + 9 - k * 2.4, z + o[1], 0.6 - k * 0.1, 0.02, 1.2, 6, { ry: k }); }
        S.col.circle(x, z, 1.8, -1, 9, false); S.reserve(x, z, 3);
      }
      // stone blocks with ice caps near the rim
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.13; const [x, z] = polar(47.6, a); if (!S.clear(x, z, 2)) continue;
        S.b.box(M.wall, x, 0, z, 2.6, 2.1, 2.6, { ry: a + 0.2 }); S.d.box(M.ice, x, 2.05, z, 2.75, 0.55, 2.75, { ry: a + 0.25 });
        colBox(S, x, z, 2.6, 2.6, a + 0.2, -1, 2.6, false);
      }
      // enclosing glacial basin: sculpted faceted snow-capped glacier cliffs with cascading falls behind the archive
      const A0 = -82 * D, A1 = 82 * D, R = 104; const n = 14;
      for (let i = 0; i < n; i++) {
        const a0 = A0 + (A1 - A0) * (i / n), a1 = A0 + (A1 - A0) * ((i + 1) / n), am = (a0 + a1) / 2;
        const [x0, z0] = polar(R + (i % 2) * 4, a0), [x1, z1] = polar(R + ((i + 1) % 2) * 4, a1);
        const [cx, cz] = polar(R + 4, am);
        const hh = 34 + S.rand() * 16; const g = Math.min(S.gy(x0, z0), S.gy(x1, z1));
        rockMass(S, M.snow, cx, cz, 26, hh + 8, { y: g, n: 3 });
        const segL = Math.hypot(x1 - x0, z1 - z0), segRy = Math.atan2(x1 - x0, z1 - z0);
        S.col.box((x0 + x1) / 2, (z0 + z1) / 2, 5, segL / 2, segRy, g - 3, g + hh, false);
        const [mx, mz] = polar(R - 4.8, am);
        if (i % 2 === 0) { waterfall(S, mx, g + hh * 0.78, mz, 7 + S.rand() * 4, g, am + Math.PI); S.d.box(M.ice, mx, g - 0.3, mz, 9.5, 1.9, 3.4, { ry: am }); colBox(S, mx, mz, 9.5, 3.4, am, g - 1, g + 1.6, true); }
      }
      outerRocks(S, M.wall, 10, 165, 235, [16, 30], [16, 34]);
      outerRocks(S, M.ice, 6, 175, 240, [10, 20], [8, 18]);
      // horizon: snow-capped granite peaks behind the glacial basin
      horizonCrags(S, M.wall, -100 * D, 100 * D, 240, 380, 16, [50, 90], [60, 120]);
      horizonCrags(S, M.snow, -95 * D, 95 * D, 300, 420, 10, [40, 70], [90, 140]);
    },
    house(S, w, d, h) { genericHouse(S, w, d, h, { roof: S.M.roof, pitch: 0.6 }); },
    districts: { skip: (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 88 * D },
    wallOpts: (S) => ({ mat: S.M.wall, trim: S.M.trim, h: 8 }),
  },

  // ================================================================ 03 Storm Relay
  'oath-03': {
    glow: '#b4a2ff', flame: '#d6ccff', lamp: 'lantern', emblemScale: 0,
    dress: { rim: { items: ['urn', 'bench'], step: 11, r: 47.5 }, tiers: { items: ['lantern', 'urn', 'statue'], step: 7 } },
    banner: { color: '#1e2a44', trim: '#c58a4a', emblem: '#d89a5a' },
    mats: {
      pave: ['paving.slab', { tint: '#566272', roughness: 0.14 }], border: ['stone.darkgranite', { tint: '#3e4552' }], ground: ['paving.flagstone', { tint: '#464e5a', roughness: 0.24 }],
      wall: ['stone.darkgranite', { tint: '#4e5868' }], trim: ['stone.darkgranite', { tint: '#667082' }], metal: ['metal.copper'], inlay: ['metal.copper'],
      roof: ['metal.copper', { tint: '#4f8473' }], slate: ['stone.slate', { tint: '#3e4654' }], ceramic: ['plaster.lime', { tint: '#e8e6e0' }], house: ['stone.darkgranite', { tint: '#545d6c' }],
      found: ['stone.darkgranite', { tint: '#3e4552' }], dark: ['stone.basalt', { tint: '#222730' }], wood: ['wood.weathered', { tint: '#36302a' }], bolt: ['emissive.glow', { emissive: '#ffe6a0', emissiveIntensity: 1.8 }],
    },
    inlayExtra(S, mat, y) { for (const [r, w] of [[20.5, 0.30], [26.5, 0.30], [32.5, 0.30], [33.3, 0.18], [21.2, 0.18]]) S.d.ring(mat, 0, y, 0, r, r + w, 0.025, 112); },
    rim: (S) => ({ type: 'stone', rail: S.M.trim, post: S.M.wall, cap: (x, y, z) => S.d.sphere(S.M.metal, x, y + 0.1, z, 0.17, 8) }),
    hall(S) {
      const M = S.M; const h = 3.6;
      terraceStairs(S, { x0: -40, x1: 40, z0: 50, z1: 94, h, mat: M.wall, coping: M.trim, stairW: 14, run: 5.8 });
      S.reserve(0, 70, 42);
      S.b.archWall(M.wall, 0, h, 64, 18, 15, 3, 8, 11);
      S.d.box(M.metal, 0, h + 15, 64, 18.6, 0.45, 3.4);
      S.d.box(M.metal, 0, h + 11.2, 62.4, 9, 0.35, 0.2);
      S.d.beam(M.metal, [0, h + 11, 64], [0, h + 9.3, 64], 0.1);
      S.d.torus(M.metal, 0, h + 7.8, 64, 1.5, 0.12, 28, 6, { rx: Math.PI / 2 });
      S.d.sphere(M.glow, 0, h + 7.8, 64, 0.85, 14);
      S.light(0, h + 7.8, 62, '#c8b8ff', 16, 1.6);
      for (const s of [-1, 1]) colBox(S, s * 7, 64, 5, 3, 0, h - 1, h + 15, false);
      S.pylons = [];
      for (const s of [-1, 1]) S.pylons.push({ a: Math.atan2(s * 15, 70), top: relayPylon(S, s * 15, 70, 36, { y: h, scale: 1.05 }) });
      // suspended bridge between the flank pylons
      S.d.box(M.trim, 0, h + 17, 70, 26, 0.6, 3.2);
      for (const sz of [-1.5, 1.5]) S.d.box(M.metal, 0, h + 18.1, 70 + sz, 26, 0.12, 0.12);
      for (let x = -12; x <= 12; x += 2) for (const sz of [-1.5, 1.5]) S.d.box(M.metal, x, h + 17.6, 70 + sz, 0.08, 0.6, 0.08);
      S.b.box(M.wall, 0, h, 84, 54, 16, 14); cornice(S, M.trim, 0, h + 15.45, 84, 54, 14); S.b.hip(M.slate, 0, h + 16.2, 84, 55.6, 15.6, 5.5); finial(S, M.metal, -27.5 + 9.5, h + 21.7, 84, 1.2); finial(S, M.metal, 27.5 - 9.5, h + 21.7, 84, 1.2); colBox(S, 0, 84, 54, 14, 0, h - 1, h + 16, false);
      for (let i = -3; i <= 3; i++) { S.d.box(M.metal, i * 7.5, h, 76.9, 0.5, 16, 0.3); if (i) S.d.box(M.glow, i * 7.5 - 3.75 * Math.sign(i) * 0, h + 9, 76.95, 1.4, 3.2, 0.1); }
      S.d.box(M.dark, 0, h, 76.9, 4, 6, 0.2);
      S.hallDoor = { x: 0, y: h, z: 70 };
    },
    signature(S) {
      const M = S.M;
      for (const [a, r] of [[48 * D, 54], [-48 * D, 54], [88 * D, 58], [-88 * D, 58], [128 * D, 62], [-128 * D, 62], [24 * D, 78], [-24 * D, 78]]) {
        const [x, z] = polar(r, a); if (!S.clear(x, z, 6)) continue;
        S.pylons.push({ a, top: relayPylon(S, x, z, 26 + S.rand() * 9) }); S.reserve(x, z, 8);
      }
      const P = [...S.pylons].sort((p, q) => p.a - q.a);
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = P[(i + 1) % P.length]; const d = Math.hypot(p.top[0] - q.top[0], p.top[2] - q.top[2]);
        if (d > 80) continue;
        cable(S, M.metal, p.top, q.top, 3 + d * 0.06, 0.08);
        cable(S, M.dark, [p.top[0], p.top[1] - 1.1, p.top[2]], [q.top[0], q.top[1] - 1.1, q.top[2]], 4 + d * 0.07, 0.06);
        // arcing discharge along every other span: a jagged, forked bolt hugging the cable sag
        if (i % 2 === 0) {
          const bolt = (a0, b0, sag, amp) => { const c = catenary(a0, b0, sag, 18).map(([x, y, z], k) => (k === 0 || k === 18 ? [x, y, z] : [x + (S.rand() - 0.5) * amp, y + (S.rand() - 0.5) * amp, z + (S.rand() - 0.5) * amp])); S.d.tube(M.bolt, c, 0.06, 4); return c; };
          const c = bolt(p.top, q.top, 2 + d * 0.05, 1.6); const k = 6 + Math.floor(S.rand() * 6); bolt(c[k], [c[k][0] + (S.rand() - 0.5) * 6, c[k][1] - 4 - S.rand() * 4, c[k][2] + (S.rand() - 0.5) * 6], 0.5, 1.0);
        }
      }
      outerRocks(S, M.wall, 12, 160, 240, [16, 30], [22, 46]);
      // horizon: sheer dark crags crowding the relay
      horizonCrags(S, M.wall, -Math.PI, Math.PI, 200, 340, 26, [30, 60], [50, 110]);
    },
    house(S, w, d, h, rand) { genericHouse(S, w, d, h, { roofType: 'hip', roof: rand() < 0.2 ? S.M.roof : S.M.slate }); },
    wallOpts: (S) => ({ mat: S.M.wall, trim: S.M.trim, h: 7 }),
  },

  // ================================================================ 04 Tidal Covenant
  'oath-04': {
    glow: '#58d4ff', flame: '#ffcf80', lamp: 'brazier', emblemScale: 2.8,
    dress: { rim: null, tiers: { items: ['urn', 'planter', 'urn', 'statue'], step: 6, vines: true } },
    banner: { color: '#1d3352', trim: '#b08a4a', emblem: '#e9e1d2' },
    mats: {
      pave: ['paving.slab', { tint: '#dad2c2' }], border: ['stone.limestone', { tint: '#cdc4b2' }], ground: ['paving.flagstone', { tint: '#cfc7b6' }],
      wall: ['stone.limestone', { tint: '#e2dacb' }], trim: ['stone.limestone', { tint: '#d0c6b2' }], metal: ['metal.brass'], inlay: ['metal.brass'],
      roof: ['tile.roof', { tint: '#bba98e' }], house: ['plaster.lime', { tint: '#ece6dc' }], found: ['stone.limestone', { tint: '#c4baa6' }],
      nacre: ['stone.marble', { tint: '#efe9df', backFaceCulling: false }], glass: ['glass.tinted', { tint: '#7ab0c0' }],
      leaves: ['foliage.leaves', { tint: '#587f35' }], bark: ['bark.living', { tint: '#7a6850' }], wood: ['wood.weathered', { tint: '#5a4a3a' }],
    },
    rim: (S) => ({ type: 'stone', rail: S.M.trim, post: S.M.wall }),
    hall(S) {
      const M = S.M; const h = 3;
      terraceStairs(S, { x0: -38, x1: 38, z0: 56, z1: 90, h, mat: M.wall, coping: M.trim, stairW: 16, run: 5 });
      S.reserve(0, 72, 42);
      // Sunlit Tri-Arch Tidal Gate (matching reference-110): ivory limestone & nacre piers, bronze oculus, flanking buttresses
      const cz = 74;
      // Central soaring arch tower
      S.b.archWall(M.nacre, 0, h, cz, 11.5, 19.5, 3.2, 5.6, 13.8);
      cornice(S, M.trim, 0, h + 18.95, cz, 12.0, 3.6);
      S.d.box(M.metal, 0, h + 19.6, cz, 12.2, 0.35, 3.8);
      // Bronze-gold circular water oculus above central arch
      S.d.torus(M.metal, 0, h + 12.2, cz - 1.55, 2.75, 0.24, 36, 6, { rx: Math.PI / 2 });
      S.d.torus(M.metal, 0, h + 12.2, cz - 1.55, 2.05, 0.12, 32, 5, { rx: Math.PI / 2 });
      // Flanking twin arches + stepped coastal buttresses
      for (const s of [-1, 1]) {
        S.b.archWall(M.wall, s * 10.2, h, cz + 0.4, 8.8, 14.8, 2.8, 4.2, 10.4);
        cornice(S, M.trim, s * 10.2, h + 14.25, cz + 0.4, 9.2, 3.2);
        S.d.box(M.metal, s * 10.2, h + 14.85, cz + 0.4, 9.4, 0.28, 3.4);
        // Tall fluted flanking piers + finials
        S.b.box(M.nacre, s * 5.8, h, cz - 0.3, 2.1, 20.2, 3.6);
        S.d.box(M.metal, s * 5.8, h + 14.5, cz - 0.3, 2.35, 0.4, 3.85);
        finial(S, M.metal, s * 5.8, h + 20.4, cz - 0.3, 1.35);
        S.b.box(M.wall, s * 15.2, h, cz + 0.6, 2.6, 15.6, 3.8);
        finial(S, M.metal, s * 15.2, h + 15.8, cz + 0.6, 1.15);
        // Translucent turquoise glass water panels in flanking arches
        S.d.box(M.glass, s * 10.2, h, cz + 0.8, 4.0, 9.8, 0.18);
        S.d.box(M.metal, s * 10.2, h + 4.8, cz + 0.65, 4.1, 0.18, 0.24);
        // Flanking waterfalls from side arches into side catch basins
        waterfall(S, s * 10.2, h + 9.8, cz - 1.1, 2.4, h + 0.4, 0);
        S.F.push(0, h, 0, 0); roundPool(S, s * 10.2, cz - 4.2, 2.8, { rim: M.trim, waterY: 0.35, rimH: 0.55 }); S.F.pop();
      }
      // Central tall glass water gate & main cascade into wide turquoise basin
      S.d.box(M.glass, 0, h, cz + 1.2, 5.2, 13.0, 0.2);
      waterfall(S, 0, h + 11.4, cz - 1.6, 3.4, h + 0.4, 0);
      S.F.push(0, h, 0, 0); roundPool(S, 0, cz - 5.6, 4.8, { rim: M.trim, waterY: 0.38, rimH: 0.6 }); S.F.pop();
      colBox(S, 0, cz + 1.2, 16, 2, 0, h - 1, h + 16, false);
      S.hallDoor = { x: 0, y: h, z: 64 };
      for (const s of [-1, 1]) brazier(S, s * 9, 61, h, 1.3, true);
    },
    signature(S) {
      const M = S.M;
      channelRing(S, 46.6, 51.6, [...S.roads, 0], 7, { liquid: M.water, curb: M.trim, level: 0.3 });
      // two-tier aqueducts with bronze spout hoods pouring parabolic waterfalls cleanly into wide plunge pools
      for (const [a0, a1] of [[-142 * D, -52 * D], [52 * D, 142 * D]]) {
        const skip = (x, z) => !S.clear(x, z, 3);
        const ch = arcArcade(S, M.wall, 72, a0, a1, 9, 7.5, 3, 6.4, { skip });
        arcArcade(S, M.wall, 72, a0, a1, 6, 3.75, 2.6, 4.3, { skip, y: 9 });
        ch.forEach((c, i) => {
          S.d.box(M.water, c.mx, 15.05, c.mz, c.L, 0.05, 1.7, { ry: c.ry });
          for (const s of [-1, 1]) { const [ox, oz] = rot2(0, s * 1.2, c.ry); S.d.box(M.trim, c.mx + ox, 15, c.mz + oz, c.L, 0.6, 0.35, { ry: c.ry }); }
          S.reserve(c.mx, c.mz, 4.5);
          if (i % 2 === 1) {
            // Carved bronze-rimmed weir spout hood + full cascade into wide turquoise plunge pool (zero mid-air cutoffs)
            const [sx, sz] = rot2(0, -1.65, c.ry);
            S.d.box(M.trim, c.mx + sx, 14.9, c.mz + sz, 3.2, 0.55, 0.85, { ry: c.ry });
            S.d.box(M.metal, c.mx + sx, 15.35, c.mz + sz, 3.4, 0.18, 0.95, { ry: c.ry });
            waterfall(S, c.mx + sx, 15.0, c.mz + sz, 2.7, 0.38, c.ry);
            const [px, pz] = rot2(0, -4.5, c.ry);
            roundPool(S, c.mx + px, c.mz + pz, 3.7, { rim: M.trim, waterY: 0.38, rimH: 0.58 });
          } else {
            // Alternating bays carry bronze arch keystones
            const [kx, kz] = rot2(0, -1.55, c.ry);
            S.d.box(M.metal, c.mx + kx, 13.8, c.mz + kz, 0.7, 0.9, 0.25, { ry: c.ry });
          }
        });
      }
      ringBanners(S, 55, [30 * D, -30 * D, 150 * D, -150 * D], 10, { pole: M.metal, base: M.trim });
      const palm = treeProto('palm', M.bark, M.leaves);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + 0.1; const [x, z] = polar(56 + (i % 2) * 6, a);
        if (S.clear(x, z, 2)) {
          // Carved octagonal limestone planter curb + dark soil bed grounding every palm
          S.b.cyl(M.trim, x, 0.04, z, 1.05, 0.98, 0.48, 8);
          S.d.cyl(M.wood, x, 0.46, z, 0.82, 0.82, 0.08, 8);
          S.inst.add(palm, x, 0.44, z, a * 3, 1, 1 + (i % 3) * 0.15, 1);
        }
      }
      outerRocks(S, M.wall, 8, 170, 230, [14, 26], [10, 22]);
      // seaward horizon: white limestone sea stacks and headlands standing in the open water behind the hall
      horizonCrags(S, M.wall, -70 * D, 70 * D, 230, 520, 18, [24, 55], [26, 70], { minGround: -6 });
      horizonCrags(S, M.wall, 110 * D, 250 * D, 260, 520, 12, [20, 45], [20, 55], { minGround: -6 });
      // sea-wall terraces with tall falls dropping off the fortress lip toward the water
      for (const a of [-40 * D, -20 * D, 20 * D, 40 * D]) {
        const [x, z] = polar(118, a); if (!S.clear(x, z, 6)) continue; const g = S.gy(x, z);
        S.b.box(M.wall, x, g - 4, z, 16, 18 - g + 4, 6, { ry: a });
        cornice(S, M.trim, x, 17.45, z, 16, 6, a);
        S.d.box(M.trim, x, 18, z, 16.6, 0.6, 6.6, { ry: a });
        S.d.box(M.trim, x, 11.5, z, 16.35, 0.55, 6.35, { ry: a });
        for (const px of [-6.8, -2.4, 2.4, 6.8]) { const [ox, oz] = rot2(px, -3.1, a); S.d.box(M.trim, x + ox, 2, z + oz, 1.1, 15.5, 0.45, { ry: a }); }
        // Seen from the square these are four great blank slabs: give each a loggia of tall sea-glass windows under a stepped crown.
        S.F.push(x, 0, z, a);
        for (const px of [-4.6, 0, 4.6]) {
          const w = px ? 2.5 : 3.1; S.d.archWall(M.trim, px, 4.4, -3.12, w + 1, 6.8, .3, w - .5, 5.9, { seg: 8 }); S.d.box(M.glass, px, 4.4, -3.03, w - .3, 5.4, .06);
          S.d.box(M.trim, px, 4.1, -3.3, w + 1.2, .3, .7); S.d.box(M.metal, px, 6.9, -3.12, w - .4, .12, .12); S.d.box(M.dark ?? M.wood, px, 12.7, -3.05, w - .9, 3.2, .1); S.d.box(M.trim, px, 15.9, -3.15, w - .3, .35, .4);
          for (const s of [-1, 1]) S.d.box(M.trim, px + s * (w - .7) / 2, 12.6, -3.12, .22, 3.4, .25);
        }
        S.b.box(M.wall, 0, 18.6, 0, 9.5, 2.1, 4.6); cornice(S, M.trim, 0, 20.15, 0, 9.5, 4.6); S.b.hip(M.roof, 0, 20.7, 0, 10.2, 5.4, 2.1); for (const s of [-1, 1]) finial(S, M.metal, s * 7, 18.6, 0, 1.1);
        S.F.pop();
        const [fx, fz] = polar(121.2, a); waterfall(S, fx, 17.6, fz, 6, g, a + Math.PI); S.col.box(x, z, 8, 3, a, g - 4, 18, false); S.reserve(x, z, 9);
      }
    },
    house(S, w, d, h, rand) { genericHouse(S, w, d, h, { roofType: rand() < 0.25 ? 'dome' : 'flat', roof: S.M.roof }); },
    wallOpts: (S) => ({ mat: S.M.wall, trim: S.M.trim, h: 7 }),
  },

  // ================================================================ 05 Fault Choir
  'oath-05': {
    glow: '#b07cff', flame: '#ffb070', lamp: 'brazier', emblemScale: 0,
    dress: { rim: { items: ['urn', 'statue'], step: 12, r: 47, skip: (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 2.1 }, tiers: { items: ['urn', 'statue', 'brazier'], step: 7 } },
    banner: { color: '#7a2a22', trim: '#c8a77a', emblem: '#e6cfa6' },
    mats: {
      pave: ['paving.slab', { tint: '#c6a67c' }], border: ['stone.sandstone', { tint: '#a8865c' }], ground: ['paving.flagstone', { tint: '#b4946a' }],
      wall: ['stone.sandstone'], shale: ['stone.shale', { tint: '#8a7058' }], trim: ['stone.sandstone', { tint: '#9a7a56' }], metal: ['metal.iron'],
      inlay: ['stone.shale', { tint: '#7a6248' }], roof: ['stone.sandstone', { tint: '#a88a64' }], crystal: ['crystal.amethyst', { tint: '#8a62c8', emissiveIntensity: 1.4 }], vein: ['emissive.glow', { emissive: '#a070ff', emissiveIntensity: 1.6 }],
      house: ['stone.sandstone', { tint: '#b89a74' }], found: ['stone.shale', { tint: '#7a6450' }], wood: ['wood.weathered', { tint: '#5a4430' }],
    },
    rim: (S) => ({ type: 'solid', rail: S.M.wall, post: S.M.shale, h: 1.3, postEvery: 3 }),
    hall(S) {
      const M = S.M;
      terraceStairs(S, { x0: -42, x1: 42, z0: 50, z1: 98, h: 2.2, mat: M.shale, coping: M.trim, stairW: 20, run: 3.8 });
      terrace(S, M.wall, 0, 81, 54, 34, 5.2, { coping: M.trim, y0: 1.5 });
      stairs(S, M.trim, 0, 60.5, 0, 12, 5.2, 2.4, 5.2);
      S.reserve(0, 74, 46);
      trilithon(S, 0, 54.5, 0, 2.2, 20, 17);
      S.b.box(M.wall, 0, 5.2, 90, 62, 18, 12); cornice(S, M.trim, 0, 5.2 + 17.45, 90, 62, 12);
      S.d.box(M.trim, 0, 23.2, 90, 63, 1.2, 13);
      S.d.box(M.dark, 0, 5.2, 83.9, 6, 9, 0.2);
      for (const x of [-20, -10, 10, 20]) { S.b.box(M.trim, x, 5.2, 83, 2.4, 18, 2.4); S.col.box(x, 83, 1.2, 1.2, 0, 4, 23, false); }
      colBox(S, 0, 90, 62, 12, 0, 1, 23, false);
      for (const x of [-27, -14, 14, 27]) S.d.box(M.crystal, x, 1.0, 49.9, 5 + S.rand() * 3, 0.3, 0.2);
      arcade(S, M.wall, -78, 104, 78, 104, 16, 9, 4, 12);
      S.hallDoor = { x: 0, y: 5.2, z: 80 };
    },
    signature(S) {
      const M = S.M;
      for (const a of freeSpots(S, 63, [60 * D, -60 * D, 120 * D, -120 * D, 180 * D], 8)) { const [x, z] = polar(63, a); trilithon(S, x, z, a, 0.06, 18, 15); S.reserve(x, z, 10); crystalCluster(S, x + Math.cos(a) * 7, z - Math.sin(a) * 7, 1.2, 0.06); }
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.2; const [x, z] = polar(48 + (i % 3), a); if (S.clear(x, z, 2)) crystalCluster(S, x, z, 0.8 + (i % 2) * 0.5, 0.06); }
      // stratified canyon walls closing the view behind the hall, laced with crystal veins
      for (let i = 0; i < 26; i++) {
        const a = -118 * D + (236 * D) * (i / 25) + (S.rand() - 0.5) * 0.05; const r = 112 + S.rand() * 22; const [x, z] = polar(r, a);
        if (!S.clear(x, z, 6)) continue;
        const w = 18 + S.rand() * 14, hh = 34 + S.rand() * 22; rockMass(S, i % 3 ? M.wall : M.shale, x, z, w, hh, { n: 3 });
        if (i % 2 === 0) { const g = S.gy(x, z); const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([x - Math.cos(a) * (w * 0.5 - t * w) + (S.rand() - 0.5) * 2, g + hh * (0.25 + 0.4 * t) + (S.rand() - 0.5) * 3, z + Math.sin(a) * (w * 0.5 - t * w) - Math.sin(a) * 0]); } S.d.tube(M.vein, pts.map(([px, py, pz]) => { const [ox, oz] = polar(-w * 0.32, a); return [px + ox, py, pz + oz]; }), 0.22, 4); }
      }
      // fractured plaza lip in front: tumbled sandstone blocks split by glowing crystal seams
      for (let i = 0; i < 40; i++) {
        const a = 128 * D + (104 * D) * (i / 39); const r = 45.5 + (i % 3) * 1.7 + S.rand(); const [x, z] = polar(r, a);
        if (!S.clear(x, z, 2)) continue;
        const bw = 1.8 + S.rand() * 1.6, bh = 0.8 + S.rand() * 2.6; S.b.box(i % 4 ? M.wall : M.shale, x, -1.5, z, bw, bh + 1.5, bw * (0.8 + S.rand() * 0.4), { ry: a + (S.rand() - 0.5) * 0.3, rz: (S.rand() - 0.5) * 0.06 });
        colBox(S, x, z, bw, bw, a, -1.5, bh, false);
        if (i % 3 === 0) S.d.box(M.vein, x + Math.cos(a) * bw * 0.55, -0.2, z - Math.sin(a) * bw * 0.55, 0.12, 0.25 + bh * 0.5, bw, { ry: a });
      }
      outerRocks(S, M.shale, 9, 160, 240, [20, 36], [20, 44]);
    },
    house(S, w, d, h) {
      genericHouse(S, w, d, h, { roofType: 'flat' });
      for (let x = -w / 2 + 0.8; x < w / 2; x += 1.6) S.d.box(S.M.wood, x, h - 0.7, -0.4, 0.25, 0.25, 0.9);
    },
    wallOpts: (S) => ({ mat: S.M.wall, trim: S.M.shale, h: 9 }),
  },

  // ================================================================ 06 Reed Resonance
  'oath-06': {
    glow: '#ffe6c0', flame: '#ffd090', lamp: 'lantern', emblemScale: 0, centerRings: false,
    dress: { rim: { items: ['crates', 'bench', 'planter'], step: 9, r: 47, skip: (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 66 * Math.PI / 180 } },
    banner: { color: '#c0402a', trim: '#efe6d6', emblem: '#f6f0e4' },
    mats: {
      pave: ['paving.slab', { tint: '#d6c8b0', roughness: 0.52 }], border: ['stone.limestone', { tint: '#c4b49a' }], ground: ['paving.flagstone', { tint: '#c8ba9f' }],
      wall: ['stone.limestone', { tint: '#d4c6ac' }], trim: ['wood.weathered', { tint: '#7e5d3e' }], metal: ['wood.weathered', { tint: '#543f2c' }],
      inlay: ['wood.lacquer', { tint: '#b83c26' }], roof: ['tile.roof', { tint: '#7a5c42' }], wood: ['wood.weathered', { tint: '#96724c' }],
      linen: ['cloth.banner', { tint: '#f0e2c6' }], house: ['plaster.lime', { tint: '#e4d8c4' }], found: ['stone.limestone', { tint: '#b8a88e' }],
    },
    // wind-swept rule lines: bold concentric arcs in lacquer red and weathered timber (wide enough to avoid distance aliasing)
    inlayExtra(S, mat, y) {
      for (const [r, a0, arc, w] of [[9, 0.3, 5.0, 0.26], [13.6, 2.2, 3.6, 0.24], [20, 3.6, 3.0, 0.24], [24.8, 0.4, 4.4, 0.28], [31.2, 2.4, 3.4, 0.24], [35.5, 4.6, 2.6, 0.24]]) S.d.ring(mat, 0, y, 0, r, r + w, 0.035, 96, { a0, arc });
      for (const [r, a0, arc] of [[11, 3.4, 2.2], [27.5, 5.2, 2.0], [17, 0.9, 1.6]]) S.d.ring(S.M.trim, 0, y, 0, r, r + 0.42, 0.035, 64, { a0, arc });
    },
    rim: (S) => ({ type: 'wood', rail: S.M.wood, post: S.M.trim, cap: (x, y, z) => S.d.sphere(S.M.trim, x, y + 0.05, z, 0.17, 8) }),
    hall(S) {
      const M = S.M; const A0 = -62 * D, A1 = 62 * D;
      for (let k = 0; k < 7; k++) {
        const r0 = 46 + k * 2.3, r1 = r0 + 2.3, h = (k + 1) * 0.5;
        const pts = [...arcPts(r1, A0, A1, 3), ...arcPts(r0, A1, A0, 3)];
        S.b.prism(M.wall, pts, 0, -0.5, 0, h + 0.5);
        const n = Math.ceil(((A1 - A0) * r0) / 4);
        for (let i = 0; i < n; i++) { const a = A0 + (A1 - A0) * ((i + 0.5) / n); const [x, z] = polar((r0 + r1) / 2, a); S.col.box(x, z, ((A1 - A0) * r1) / n / 2 + 0.1, 1.2, a, -1, h, true); }
      }
      S.reserve(0, 60, 22); S.reserve(-25, 52, 12); S.reserve(25, 52, 12);
      // acoustic fins
      const ribs = [];
      for (let i = 0; i <= 10; i++) {
        const a = A0 + (A1 - A0) * (i / 10);
        const pts = [[63, -0.5], [64, 6], [62.5, 11], [58, 15.5], [53, 17]].map(([r, y]) => { const [x, z] = polar(r, a); return [x, y + 3.5, z]; });
        S.b.tube(M.wood, pts, 0.45, 7); ribs.push(pts);
        const [bx, bz] = polar(63, a); S.col.circle(bx, bz, 0.6, -1, 10, false);
      }
      for (let i = 0; i < ribs.length - 1; i += 2) { const p = ribs[i], q = ribs[i + 1]; sail(S, M.linen, [p[1], q[1], q[3], p[3]], { sag: 0.06, seg: 8 }); }
      S.hallDoor = { x: 0, y: 3.5, z: 56 };
    },
    signature(S) {
      const M = S.M;
      for (const s of [-1, 1]) {
        const angs = [s * 78 * D, s * 98 * D, s * 118 * D].filter((a) => { const [x, z] = polar(57, a); return S.clear(x, z, 2); });
        const tops = angs.map((a) => { const [x, z] = polar(57, a); S.b.cyl(M.wood, x, -0.5, z, 0.28, 0.22, 13, 8); S.col.circle(x, z, 0.4, -1, 12, false); S.reserve(x, z, 3); return [x, 12.4, z]; });
        for (let i = 0; i < tops.length - 1; i++) {
          const a = angs[i], b = angs[i + 1]; const [ix, iz] = polar(47.5, a), [jx, jz] = polar(47.5, b);
          sail(S, M.linen, [tops[i], tops[i + 1], [jx, 6.5, jz], [ix, 6.5, iz]], { sag: 0.1 });
          S.d.tube(M.metal, [tops[i], [ix, 6.5, iz]], 0.03, 4); S.d.tube(M.metal, [tops[i + 1], [jx, 6.5, jz]], 0.03, 4);
        }
      }
      for (const a of freeSpots(S, 64, [150 * D, -150 * D, 180 * D, 130 * D], 6).slice(0, 1)) {
        const [x, z] = polar(64, a);
        S.b.cyl(M.wall, x, -0.3, z, 3.4, 3.6, 1.3, 16);
        for (let i = 0; i < 14; i++) { const b = (i / 14) * TAU; const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10; const r = 2.9 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - 0.2 * t) + 0.15; pts.push([x + Math.sin(b) * r, 1 + t * 10, z + Math.cos(b) * r]); } S.d.tube(M.wood, pts, 0.13, 5); }
        for (const [t, r] of [[0.2, 2.2], [0.45, 2.85], [0.75, 2.2]]) S.d.torus(M.wood, x, 1 + t * 10, z, r, 0.1, 24, 4);
        S.col.circle(x, z, 3.5, -1, 11, false); S.reserve(x, z, 5);
      }
      ringBanners(S, 47.8, [24 * D, -24 * D, 140 * D, -140 * D, 165 * D, -165 * D], 9, { pole: M.wood, base: M.trim, w: 0.9, bh: 6.5 });
      outerRocks(S, M.wall, 8, 170, 235, [18, 30], [10, 24]);
      // seaward cliffs and headlands (the panel's open coast beyond the terraces)
      horizonCrags(S, M.wall, -60 * D, 80 * D, 250, 480, 16, [30, 70], [30, 80]);
    },
    house(S, w, d, h) {
      const M = S.M; genericHouse(S, w, d, h, { trim: M.trim, roof: M.roof });
      for (const x of [-w / 2 + 0.12, -w / 6, w / 6, w / 2 - 0.12]) S.d.box(M.trim, x, 0, -0.06, 0.24, h, 0.14);
      S.d.box(M.trim, 0, h * 0.55, -0.07, w, 0.22, 0.14);
      // The same frame behind, braced corner to corner.
      for (const x of [-w / 2 + 0.12, -w / 6, w / 6, w / 2 - 0.12]) S.d.box(M.trim, x, 0, d + 0.04, 0.24, h, 0.1);
      for (const s of [-1, 1]) S.d.beam(M.trim, [s * w * .47, h * .56, d + .05], [s * w * .2, h * .98, d + .05], .18);
      for (const s of [-1, 1]) { S.d.box(M.trim, s * (w / 2 + 0.03), 0, d / 2, 0.14, h, 0.24); S.d.box(M.trim, s * (w / 2 + 0.03), h * 0.55, d / 2, 0.14, 0.22, d); }
    },
    wallOpts: (S) => ({ type: 'palisade', h: 4.5, trim: S.M.trim, stakeProto: proto(`stake:${S.M.wood}`, (b) => { b.cyl(S.M.wood, 0, 0, 0, 0.17, 0.15, 5.4, 6); b.cyl(S.M.wood, 0, 5.4, 0, 0.15, 0.01, 0.6, 6); }), towers: false }),
  },

  // ================================================================ 07 Graft Sanctuary
  'oath-07': {
    glow: '#ffc04a', flame: '#ffb040', lamp: 'lantern', emblemScale: 0, centerRings: false,
    dress: { rim: { items: ['planter', 'crates', 'planter'], step: 9, r: 46.5 }, tiers: { items: ['planter', 'lantern'], step: 6, vines: true } },
    inlayExtra(S, mat, y) { for (const [r, w] of [[9.5, 0.28], [21, 0.28], [33, 0.26]]) S.d.ring(mat, 0, y, 0, r, r + w, 0.035, 96); },
    banner: { color: '#3a4a2a', trim: '#c89a40', emblem: '#ffc04a' },
    mats: {
      pave: ['paving.flagstone', { tint: '#a88c62', roughness: 0.62 }], border: ['stone.sandstone', { tint: '#8a6f4c' }], ground: ['paving.earth', { tint: '#9a7a52' }],
      wall: ['stone.sandstone', { tint: '#7a6a50' }], trim: ['wood.weathered', { tint: '#6a5038' }], metal: ['wood.weathered', { tint: '#4a3a28' }],
      inlay: ['stone.sandstone', { tint: '#6e5234' }], roof: ['tile.roof', { tint: '#9a8452' }], bark: ['bark.living', { tint: '#6a5236' }], leaves: ['foliage.leaves', { tint: '#7a9a42' }],
      wood: ['wood.weathered', { tint: '#7a5a3a' }], house: ['wood.weathered', { tint: '#7a5e40' }], found: ['stone.sandstone', { tint: '#6a5a44' }],
    },
    rim: (S) => ({ type: 'wood', rail: S.M.trim, post: S.M.bark, h: 1.0 }),
    hall(S) {
      const M = S.M; const h = 2.5;
      terraceStairs(S, { x0: -32, x1: 32, z0: 54, z1: 92, h, mat: M.wall, coping: M.trim, stairW: 14, run: 4.2 });
      S.reserve(0, 74, 40);
      const T = giantTree(S, 0, 76, 6, 32, { y: h, roots: 9, branches: 7 });
      S.d.box(M.dark, 0, h, 69.6, 2.8, 5, 0.3); S.d.box(M.glow, 0, h, 69.8, 2.4, 4.6, 0.2);
      S.b.archWall(M.wood, 0, h, 69.3, 4.6, 6.2, 0.6, 2.8, 5.0); colBox(S, 0, 69.3, 4.6, 0.6, 0, h - 1, h + 6.2, false);
      S.light(0, h + 3, 67, '#ffb040', 14, 1.6);
      S.b.ring(M.wood, 0, 12, 76, 6.2, 11.5, 0.45, 40, { bottom: true });
      S.col.circle(0, 76, 11.5, 11.8, 12.45, true);
      // stair from the terrace rising straight at the trunk, landing on the ring through a rail gap
      treeStair(S, 0, 76, 11.5, 135 * D, h + 0.2, 12.45, 15, 2.6);
      // ring balustrade is built in signature() once the rope-bridge openings are known
      S.hallRing = { x: 0, z: 76, r: 11.3, y: 12.45, gaps: [135 * D], halfW: 1.9 };
      hangLanterns(S, T.branches);
      S.hallDoor = { x: 0, y: h, z: 66 };
    },
    signature(S) {
      const M = S.M; const PY = 8.4; // platform deck height
      const trees = freeSpots(S, 57, [40 * D, -40 * D, 62 * D, -62 * D, 118 * D, -118 * D, 150 * D, -150 * D], 6).map((a) => { const [x, z] = polar(57, a); return { x, z, a, R: 2.6 + S.rand() * 0.8, gaps: [a] }; });
      trees.sort((p, q) => p.a - q.a);
      // rope bridges: neighbouring trees, and each tree to the hall tree's upper ring
      const bridges = []; const H = S.hallRing;
      const ends = trees.map((t) => Object.assign(t, { r: t.R + 4.4, y: PY }));
      const link = (p, q) => { bridges.push([p, q]); p.gaps.push(Math.atan2(q.x - p.x, q.z - p.z)); q.gaps.push(Math.atan2(p.x - q.x, p.z - q.z)); };
      for (let i = 0; i < ends.length - 1; i++) if (Math.hypot(ends[i].x - ends[i + 1].x, ends[i].z - ends[i + 1].z) <= 70) link(ends[i], ends[i + 1]);
      if (H) for (const e of ends) if (Math.hypot(e.x - H.x, e.z - H.z) <= 75) link(H, e);
      for (const t of trees) {
        const { x, z, a, R } = t;
        const T = giantTree(S, x, z, R, 22 + S.rand() * 6, { branches: 8 });
        S.F.push(x, 0, z, a + Math.PI); banner(S, 0, 7.4, R + 4.5, 0, 1.5, 5.2, { bar: M.trim }); S.F.pop();
        S.b.ring(M.wood, x, 8, z, R + 0.6, R + 4.6, 0.4, 28, { bottom: true });
        S.col.circle(x, z, R + 4.6, 7.8, PY, true);
        // stair on the outward side, rising at the trunk and landing on the platform ring
        const [bx, bz] = polar(R + 17.3, a);
        treeStair(S, x, z, R + 4.6, a, Math.max(0.06, S.gy(x + bx, z + bz)), PY, 13, 2.6);
        ringRail(S, x, z, R + 4.4, PY, t.gaps, 1.5, 0.95);
        hangLanterns(S, T.branches); S.reserve(x, z, R + 7);
        const [rx, rz] = polar(R + 12, a); S.reserve(x + rx, z + rz, 7);
      }
      if (H) ringRail(S, H.x, H.z, H.r, H.y, H.gaps, H.halfW);
      for (const [p, q] of bridges) ropeBridge(S, p, q);
      for (const t of trees) { const [bx, bz] = polar(t.R + 17.6, t.a), [tx, tz] = polar(t.R + 2.5, t.a); S.qaMark('treeStair', [[t.x + bx, 0.06, t.z + bz], [t.x + tx, PY, t.z + tz]]); }
      // root arches over the plaza entrances and roots along the rim
      for (const a of [...S.roads, 0]) {
        for (const off of [0, 0.6]) {
          const [x0, z0] = polar(44.5 + off, a - 6.5 / 44.5), [x1, z1] = polar(44.5 + off, a + 6.5 / 44.5); const [mx, mz] = polar(45 + off, a);
          S.b.tube(M.bark, [[x0, -0.4, z0], [x0 * 0.98 + mx * 0.02, 4, z0 * 0.98 + mz * 0.02], [mx, 7.6 - off, mz], [x1 * 0.98 + mx * 0.02, 4, z1 * 0.98 + mz * 0.02], [x1, -0.4, z1]], (t) => 0.75 - Math.sin(t * Math.PI) * 0.35 - off * 0.3, 7);
        }
      }
      const broad = treeProto('broad', M.bark, M.leaves);
      for (let i = 0; i < 90; i++) { const a = S.rand() * TAU, r = 152 + S.rand() * 110; const [x, z] = polar(r, a); if (!S.clear(x, z, 3)) continue; const s = 1.4 + S.rand() * 1.6; S.inst.add(broad, x, S.gy(x, z) - 0.3, z, S.rand() * TAU, s, s, s); }
    },
    house(S, w, d, h) {
      const M = S.M; const r = Math.min(w, d) / 2;
      S.b.cyl(M.house, 0, 0, d / 2, r, r * 0.95, h * 0.7, 14);
      S.b.cyl(M.roof, 0, h * 0.7 - 0.2, d / 2, r + 1.0, 0.1, r * 1.3, 14);
      S.d.box(M.dark, 0, 0, d / 2 - r + 0.05, 1.2, 2.2, 0.2); S.d.box(M.glow, r * 0.6, h * 0.35, d / 2 - r * 0.75, 0.6, 0.6, 0.1, { ry: -0.6 });
    },
    wallOpts: (S) => ({ type: 'palisade', h: 5, trim: S.M.bark, stakeProto: proto(`stake:${S.M.bark}`, (b) => { b.cyl(S.M.bark, 0, 0, 0, 0.24, 0.2, 5.6, 6); b.cyl(S.M.bark, 0, 5.6, 0, 0.2, 0.02, 0.8, 6); }), towers: false }),
  },
};

/** Straight stair rising toward a tree (cx,cz) from compass side `phi`, top landing `rTop` from the trunk. */
function treeStair(S, cx, cz, rTop, phi, y0, y1, run, w) {
  const M = S.M; const r1 = rTop - 0.3, rm = r1 + run / 2, r0 = r1 + run;
  const [mx, mz] = polar(rm, phi);
  stairs(S, M.wood, cx + mx, cz + mz, phi + Math.PI, w, run, y0, y1);
  // side rails up to the platform edge (so walking along the ring is not blocked)
  const rEdge = rTop + 0.15; const yEdge = y0 + (y1 - y0) * ((r0 - rEdge) / run);
  for (const s of [-1, 1]) {
    const [ox, oz] = rot2(s * (w / 2 + 0.05), 0, phi);
    const [bx, bz] = polar(r0, phi), [tx, tz] = polar(rEdge, phi);
    guardRail(S, [cx + bx + ox, y0, cz + bz + oz], [cx + tx + ox, yEdge, cz + tz + oz], { rail: M.wood, post: M.trim, h: 0.95 });
  }
}

/** Wooden balustrade around a tree platform with openings at the given compass angles. */
function ringRail(S, cx, cz, r, y, gaps, halfW, h = 1.0) {
  for (const [a0, a1] of circleArcs(r, gaps, halfW)) balustrade(S, arcPts(r, a0, a1, 2.5).map(([x, z]) => [x + cx, z + cz]), { type: 'wood', rail: S.M.trim, y, h });
}

/**
 * Sagging rope bridge between two tree platforms (ring edge to ring edge, deck flush with both
 * platforms): planks, two side hand-ropes with hangers, end posts; colliders = a chain of short
 * tilted ramps following the catenary plus solid rope-rail strips on both sides.
 */
function ropeBridge(S, p, q) {
  // p/q: {x, z, r (deck starts this far from the trunk centre, on the platform), y (platform top)}
  const M = S.M; const dx = q.x - p.x, dz = q.z - p.z; const d = Math.hypot(dx, dz); const ux = dx / d, uz = dz / d;
  const a = [p.x + ux * p.r, p.y - 0.06, p.z + uz * p.r], b = [q.x - ux * q.r, q.y - 0.06, q.z - uz * q.r];
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]); const sag = Math.min(1.4, L * 0.04);
  const N = 16; const pts = catenary(a, b, sag, N); // plank centre line
  for (let k = 0; k < N; k++) S.d.beam(M.wood, pts[k], pts[k + 1], 1.4, 0.12);
  const ry = Math.atan2(ux, uz); const side = (s, o) => rot2(s * o, 0, ry);
  for (const s of [-1, 1]) {
    const [ox, oz] = side(s, 0.72);
    const rope = pts.map(([x, y, z], k) => [x + ox, y + 1.0 + Math.sin((k / N) * Math.PI) * 0.25, z + oz]);
    S.d.tube(M.metal, rope, 0.04, 4);
    for (let k = 2; k < N; k += 2) S.d.tube(M.metal, [[pts[k][0] + ox, pts[k][1], pts[k][2] + oz], rope[k]], 0.02, 3);
    for (const e of [a, b]) S.d.cyl(M.trim, e[0] + ox, e[1] - 0.35, e[2] + oz, 0.12, 0.1, 1.9, 6);
  }
  // colliders: 6 straight pieces approximate the sag within ~4 cm
  const C = 6; const cp = catenary([a[0], p.y, a[2]], [b[0], q.y, b[2]], sag, C);
  deckStrip(S, cp, 0.75);
  S.qaMark('ropeBridge', [[p.x, p.y, p.z], ...cp, [q.x, q.y, q.z]]);
  for (const s of [-1, 1]) {
    const [ox, oz] = side(s, 0.8);
    for (let k = 0; k < C; k++) guardRail(S, [cp[k][0] + ox, cp[k][1], cp[k][2] + oz], [cp[k + 1][0] + ox, cp[k + 1][1], cp[k + 1][2] + oz], { visual: false, h: 1.0, chunk: 1e9 });
  }
}

function trilithon(S, x, z, ry, y, h, span) {
  const M = S.M; S.F.push(x, y, z, ry);
  for (const s of [-1, 1]) { S.b.box(M.wall, s * span / 2, -0.5, 0, 4.2, h + 0.5, 4.2); S.d.box(M.shale, s * span / 2, h * 0.3, 0, 4.4, 0.6, 4.4); S.col.box(s * span / 2, 0, 2.1, 2.1, 0, -1, h, false); }
  S.b.box(M.wall, 0, h, 0, span + 6.4, 3.6, 5);
  S.d.box(M.shale, 0, h + 3.6, 0, span + 6.8, 0.6, 5.4);
  for (const s of [-1, 1]) banner(S, s * 3.2, h - 0.2, -1.0, 0, 2, h * 0.55, { bar: null });
  S.d.box(M.crystal, 0, h + 0.8, -2.55, span * 0.6, 0.3, 0.12);
  S.F.pop();
}
