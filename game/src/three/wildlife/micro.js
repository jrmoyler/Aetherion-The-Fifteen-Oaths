// The smallest life: the 53 insects animaJS can pose but does not simulate. A handful stand, crawl, skate or
// flutter within a few metres of the player, a different handful every few steps, so that over a walk through a
// realm all of its kinds turn up. They are drawn larger than life (MICRO_SCALE) because a beetle at true size is
// two pixels from a third-person camera.
import { Group, Vector3 } from 'three';
import { animalSpecies, makeFieldInsect, makeAnimalGroup, makeGroundBeetle, makeCaddisfly, makeWhirligig } from 'animajs';
import { MICRO, REALM_HABITATS } from './habitats.js';
import { classify, hash } from './placement.js';

export const MICRO_SCALE = 2.5;
export const MICRO_CELL = 14;      // metres: the cast changes when the player crosses into another cell
const NIGHT = new Set(['firefly', 'cricket', 'katydid', 'mole-cricket', 'silk-moth', 'mosquito', 'crane-fly', 'stag-beetle', 'rhinoceros-beetle', 'hercules-beetle', 'darkling-beetle', 'ground-beetle', 'burying-beetle']);
// These three belong to the first animaJS pack and have samplers of their own.
const OWN = {
  'ground-beetle': ({ chart, phase }) => makeGroundBeetle({ ground: chart, phase }),
  caddisfly: ({ model, socket, home, phase }) => makeCaddisfly({ model, perch: () => socket, home, phase }),
  'whirligig-beetle': ({ model, chart, phase }) => makeWhirligig({ model, water: chart, phase }),
};

/** The kinds a cell shows: deterministic, feasible for its ground, at most `kinds`. */
export function microCast(biome, cx, cz, { kinds, night = false, water = false }) {
  const set = MICRO[REALM_HABITATS[biome]?.micro];
  if (!set || kinds <= 0) return [];
  const pool = [];
  for (const rig of Object.keys(set)) {
    if (rig === 'water' && !water) continue;
    for (const key of set[rig]) if (!night || NIGHT.has(key)) pool.push({ key, rig });
  }
  const out = [];
  for (let i = 0; i < kinds && pool.length; i++) out.push(pool.splice(Math.floor(hash(cx, cz, 300 + i) * pool.length), 1)[0]);
  return out;
}

export function createMicroLife({ parent, models, field, env, tier, scale = MICRO_SCALE }) {
  const root = new Group(); root.name = 'Wildlife insects'; root.scale.setScalar(scale); parent.add(root);
  const stats = { insects: 0, kinds: 0, calls: 0, triangles: 0, cell: '' };
  const view = { eye: new Vector3(), nearSpans: 0, closeSpans: 0, maxDistance: 1e9, visible: () => true };
  const info = {}, S = { h: 0, dx: 0, dz: 0 }, input = { seconds: 0, wind: new Vector3() };
  let slots = [], cast = [], cellKey = '', night = false, seenVersion = 0;

  const frameAt = (x, y, z) => ({ position: new Vector3(x, y, z), up: new Vector3(0, 1, 0), forward: new Vector3(1, 0, 0), across: new Vector3(0, 0, 1) });
  /** A surface in the scaled space of `root`, centred on one insect's spot. */
  function surface(wx0, wz0, level = null) {
    const local = (wx, wz, out) => out.set((wx - root.position.x) / scale, ((level ?? field.at(wx, wz)) - root.position.y) / scale, (wz - root.position.z) / scale);
    const frame = frameAt(0, 0, 0);
    return {
      frame, center: null, radius: Infinity,
      point: (x, z, t, out) => local(wx0 + x * scale, wz0 + z * scale, out),
      sample(x, z, t, out) {
        const wx = wx0 + x * scale, wz = wz0 + z * scale;
        local(wx, wz, out.position);
        if (level != null) { out.up.set(0, 1, 0); out.forward.set(1, 0, 0); out.across.set(0, 0, 1); return out; }
        field.sample(wx, wz, S);
        const nl = 1 / Math.hypot(S.dx, 1, S.dz), nx = -S.dx * nl, ny = nl, nz = -S.dz * nl;
        out.up.set(nx, ny, nz);
        const fx = 1 - nx * nx, fy = -nx * ny, fz = -nx * nz, fl = 1 / Math.hypot(fx, fy, fz);
        out.forward.set(fx * fl, fy * fl, fz * fl); out.across.crossVectors(out.forward, out.up);
        return out;
      },
    };
  }

  function clear() {
    for (const slot of slots) slot.group.dispose();
    slots = [];
  }

  /** Spots for a kind around the cell centre: on dry open ground, or on open water for the skaters. */
  function spots(cx, cz, k, count, rig) {
    const out = [], ox = (cx + .5) * MICRO_CELL, oz = (cz + .5) * MICRO_CELL;
    for (let i = 0; i < count * 5 && out.length < count; i++) {
      const a = hash(cx, cz, 500 + k * 40 + i) * Math.PI * 2, d = 2.5 + 8 * hash(cx, cz, 900 + k * 40 + i);
      const x = ox + d * Math.cos(a), z = oz + d * Math.sin(a);
      classify(x, z, env, info);
      const wet = info.ground === 'water' || info.ground === 'deep';
      if (rig === 'water' ? wet : info.ground && !wet) out.push({ x, z, level: wet ? info.level : null, phase: hash(cx, cz, 700 + k * 40 + i) * 40 });
    }
    return out;
  }

  function build(cx, cz) {
    clear();
    root.position.set((cx + .5) * MICRO_CELL, field.at((cx + .5) * MICRO_CELL, (cz + .5) * MICRO_CELL), (cz + .5) * MICRO_CELL);
    root.updateMatrixWorld(true);
    const per = Math.max(1, Math.floor(tier.micro / Math.max(1, cast.length)));
    cast.forEach(({ key, rig }, k) => {
      const model = models.get(key);
      if (!model) return;
      const places = spots(cx, cz, k, per, rig);
      if (!places.length) return;
      const group = makeAnimalGroup(root, model, places.length, { batchFar: true });
      for (const part of group.parts) { part.mesh.raycast = () => {}; part.mesh.castShadow = false; }
      const motions = places.map((p) => {
        const chart = surface(p.x, p.z, p.level), lift = rig === 'flower' ? .42 : .03;
        const o = chart.point(0, 0, 0, new Vector3()), socket = frameAt(o.x, o.y + lift / scale * 2.5, o.z);
        const home = frameAt(o.x + .12, o.y + .01, o.z + .08);
        const make = OWN[key] ?? (() => makeFieldInsect({ model, ground: chart, water: chart, perch: () => socket, flower: () => socket, home, phase: p.phase }));
        return { motion: make({ model, chart, socket, home, phase: p.phase }), phase: 0 };
      });
      slots.push({ key, model, group, motions });
    });
  }

  /**
   * `focus`: the player; `wanted`: array to which the packs this cell needs are appended. Returns stats.
   */
  function update(seconds, focus, state, wanted, version) {
    const cx = Math.floor(focus.x / MICRO_CELL), cz = Math.floor(focus.z / MICRO_CELL);
    const dark = state.hour < 5.5 || state.hour > 19, key = `${cx}:${cz}:${dark ? 'n' : 'd'}:${state.biome}`;
    if (key !== cellKey || night !== dark) {
      cellKey = key; night = dark;
      classify((cx + .5) * MICRO_CELL, (cz + .5) * MICRO_CELL, env, info);
      const settled = info.city < env.cityRadius + 20;   // no beetles on the paving
      let water = false;
      for (let i = 0; i < 8 && !water; i++) { const a = i * Math.PI / 4; classify((cx + .5) * MICRO_CELL + 7 * Math.cos(a), (cz + .5) * MICRO_CELL + 7 * Math.sin(a), env, info); water = info.ground === 'water' || info.ground === 'deep'; }
      cast = settled ? [] : microCast(state.biome, cx, cz, { kinds: tier.microKinds, night: dark, water });
      clear(); seenVersion = -1;
    }
    for (const { key: k } of cast) { const pack = animalSpecies[k].pack; if (!wanted.includes(pack)) wanted.push(pack); }
    stats.insects = stats.calls = stats.triangles = 0; stats.kinds = slots.length; stats.cell = cellKey;
    const raining = state.weather === 'rain';
    root.visible = !raining && cast.length > 0;
    if (!root.visible) return stats;
    // (Re)build when the models arrive or change.
    if (seenVersion !== version && cast.some(({ key: k }) => models.get(k) !== slots.find((s) => s.key === k)?.model)) build(cx, cz);
    seenVersion = version;
    input.wind.copy(state.wind).multiplyScalar(1 / scale);
    for (const slot of slots) {
      slot.group.reset(view);
      for (const m of slot.motions) { input.seconds = seconds + m.phase; slot.group.place(m.motion(input)); }
      const report = slot.group.finish();
      stats.insects += report.visible; stats.calls += report.calls; stats.triangles += report.triangles;
    }
    return stats;
  }

  return { root, stats, update, hide() { root.visible = false; stats.insects = stats.calls = stats.triangles = 0; }, dispose() { clear(); root.removeFromParent(); } };
}
