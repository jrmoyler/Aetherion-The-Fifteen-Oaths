// Renders world objects (entity kind 'o': resource nodes, carcasses, camps, foundries, town property) from snapshots.
// Contract: docs/upgrades/OPEN_WORLD.md. Shapes: openworld/models.js. Drawing: openworld/kit.js (instanced, one set of
// materials). Fires, smoke and struck chips: openworld/fire.js. Every tier draws every object; tiers change only detail.
//
// ctx.openworld: get(id), nearest(pos), beginPlacing(), placing, confirmPlacing(), cancelPlacing(), stats, dispose().
import * as THREE from 'three';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { InstancePool, hashId, openWorldMaterials } from './openworld/kit.js';
import { careModel } from './openworld/care.js';
import { CAMP_LAYOUT, FOUNDRY_FLUE, FOUNDRY_MOUTH, campModel, campShapes, elementHeat, foundryModel, nodeModel, realmTint } from './openworld/models.js';
import { createChips, createFireLights, createHearth } from './openworld/fire.js';
import { createWreckage, propModel } from './openworld/property.js';
import { anchorModel, bellModel, benchModel, cradleModel, gaugeModel, hue, matterModel, pegModel, slatModel } from './openworld/matter.js';
import { MATTER, MATTER_BY_SUB, MEET } from '../../../shared/meetings.js';
import { PROPERTY } from '../../../shared/property.js';
import { createModelBody } from './models.js';
import { dressDenizen } from './denizens.js';
import { CREATURES, CREATURE_BY_ID, WILDLIFE } from '../../../shared/creatures.js';

const UP = new THREE.Vector3(0, 1, 0);
/** How far each object may be used from; the simulation allows a little more. */
export const REACH = { node: 4.6, carcass: 4.6, camp: 7.5, foundry: 3.8, prop: 3.9, care: 4.6, matter: 2.9, rite: 3.6, war: 4.6, home: 15, yard: 7, bank: 4.4, work: 5.2 };
const TILT = { timber: .45, stone: .45, ore: .45, vein: .3, fibre: 0, herb: 0 };
const NODE_SIZE = { timber: 1, fibre: 1, herb: 1, stone: 1.05, ore: 1.05, vein: 1.05 }, SHADE = { timber: 3.6, fibre: 1.9, herb: 1.9, stone: 2.9, ore: 2.9, vein: 2.4 };
const CHIP = { work: '#b9a888', timber: '#c9a373', fibre: '#bdb06a', herb: '#7ea552', stone: '#a9a49a', ore: '#b98a5c', vein: '#d9c08a', carcass: '#8a5a48' };
const PROP_SOUND = { clay: 'frost', wood: 'earth', cloth: 'wind', metal: 'tech', stone: 'earth' }, SCUFF = { hit: .3, crack: .6, break: 1, mend: .15 };
const CHIP_SOUND = { work: 'earth', timber: 'earth', fibre: 'nature', herb: 'nature', stone: 'earth', ore: 'tech', vein: 'arcane', carcass: 'blood' };
export function initOpenWorld(ctx) {
  const tier = ctx.quality?.name ?? 'high', low = tier === 'low', detail = low ? .5 : 1, heightAt = (x, z) => ctx.world.heightAt(x, z);
  const root = new THREE.Group(); root.name = 'OpenWorld'; ctx.scene.add(root);
  const time = { value: 0 }, wind = { value: 1 }, materials = openWorldMaterials({ low, time, wind });
  const pool = new InstancePool(root, materials, { shadows: ctx.quality?.shadows !== false }), chips = createChips(root), wreckage = createWreckage(root, { low, reduced: () => reduced() }), lights = createFireLights(root, low ? 1 : 2);
  const seen = new Map(), fires = new Map(), shaken = new Map(), carcasses = new Map(), waiting = [];
  const offs = [], on = (name, fn) => { const off = ctx.bus.on(name, fn); if (typeof off === 'function') offs.push(off); };
  const reduced = () => !!ctx.actors?.orbit?.reducedMotion;
  const daylight = () => Math.max(.16, Math.min(1, (7.2 - Math.abs((ctx.render?.timeOfDay ?? 12) - 12.5)) / 2)); // dust has no light of its own
  let disposed = false, yards = null;

  // ---------- standing things on the ground
  const normal = new THREE.Vector3(), quat = new THREE.Quaternion(), yaw = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3();
  function seat(x, z, ry, { size = 1, tilt = 0, lift = 0, span = 1, y = null } = {}) {
    normal.set(heightAt(x - span, z) - heightAt(x + span, z), 2 * span, heightAt(x, z - span) - heightAt(x, z + span)).normalize();
    const lean = Math.acos(Math.min(1, normal.y)), keep = Math.min(lean, tilt);
    quat.identity(); if (keep > .001) quat.setFromAxisAngle(pos.crossVectors(UP, normal).normalize(), keep);
    quat.multiply(yaw.setFromAxisAngle(UP, ry));
    // What the lean does not follow is sunk instead, so no foot hangs over the low side.
    return new THREE.Matrix4().compose(new THREE.Vector3(x, (y ?? heightAt(x, z)) + lift - Math.tan(Math.min(1, lean - keep)) * span * .3, z), quat, one.setScalar(size));
  }
  /** Town pieces stand level on the paving, whose height the simulation knows; the terrain beneath it does not count. */
  const paved = (e, size, lift, ry = e.ry ?? 0) => new THREE.Matrix4().compose(new THREE.Vector3(e.x, e.y + lift, e.z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(size, size, size));
  const disc = () => { const g = new THREE.CircleGeometry(.5, 20); g.rotateX(-Math.PI / 2); return [{ key: 'contact', geometry: g }]; };
  const shade = (id, x, z, size) => pool.place(`${id}:shade`, 'contact', disc, seat(x, z, 0, { size, tilt: 1.2, lift: .035, span: size * .3 }));
  const from = (e, [x, z]) => { const s = Math.sin(e.ry), c = Math.cos(e.ry); return [e.x + x * c + z * s, e.z - x * s + z * c]; };
  const tints = new Map(), tintOf = (oath) => { if (!tints.has(oath)) tints.set(oath, realmTint(oath)); return tints.get(oath); };

  // Homes and yards have their own module, fetched when this one starts: no title screen waits for it.
  let homes = null; import('./homes/index.js').then((m) => { if (disposed) return; homes = m.createHomes(ctx, { root, low, reduced }); for (const { e } of seen.values()) if (e.obj === 'home' || e.obj === 'bank') homes.stand(e); }).catch((err) => console.warn('[homes]', err));
  // What a woken piece of matter does on the ground around it, and an Oath's rite to its anchor: fetched with the first of either in sight.
  let deeds = null, deedsAsked = false; const stirred = (e) => { if (e.stage === 'met') deeds?.meet(e); else deeds?.end(e.id); };
  function wake() { if (deedsAsked) return; deedsAsked = true; import('./meeting-fx.js').then((m) => { if (disposed) return; deeds = m.createMeetingFx(ctx, root); deeds.warm(); for (const { e } of seen.values()) if (e.obj === 'matter') stirred(e); }).catch((err) => { deedsAsked = false; console.warn('[openworld] answers', err); }); }
  // A proving ground shows each hero their own work on it, so what it looks like comes from the hero's state and not from the thing.
  let rite = null; on('net:you', (you) => { if (you && 'rites' in you) rite = you.rites?.now ?? null; });
  const mark = (e) => (e.obj === 'rite' && e.sub === 'part' && rite?.oath === e.oath ? rite.parts?.[e.n - 1] ?? 0 : 0);
  const signature = (e) => [e.obj, e.sub, e.stage, e.x, e.z, e.ry, (e.parts ?? []).join(), e.marks, e.rev, e.el, e.kind, mark(e)].join('|');
  function forget(id) {
    const was = seen.get(id); if (!was) return;
    for (const k of was.placed) pool.remove(k); if (was.e.obj === 'home' || was.e.obj === 'bank') homes?.forget(id); else if (was.e.obj === 'matter') deeds?.end(id);
    fires.get(id)?.dispose(); fires.delete(id); carcasses.get(id)?.dispose(); carcasses.delete(id); shaken.delete(id); seen.delete(id);
  }
  const crowded = new Set();
  function stand(e) {
    const was = seen.get(e.id), sig = signature(e);
    if (was?.sig === sig) { was.e = e; return; }
    const placed = [], put = (k, name, build, matrix, tint) => { pool.place(`${e.id}:${k}`, name, build, matrix, tint); placed.push(`${e.id}:${k}`); };
    const first = !was, tint = tintOf(e.oath);
    if (e.obj === 'node') {
      const h = hashId(e.id), size = NODE_SIZE[e.sub] * (.9 + (h % 100) / 420);
      put('body', `node:${e.sub}:${e.oath}:${e.stage}`, () => nodeModel(e.sub, e.oath, e.stage, detail), seat(e.x, e.z, e.ry ?? 0, { size, tilt: TILT[e.sub] ?? 0, span: .9 }), tint);
      shade(e.id, e.x, e.z, SHADE[e.sub] * (e.stage === 'spent' ? .75 : 1)); placed.push(`${e.id}:shade`);
    } else if (e.obj === 'camp') {
      const parts = e.parts ?? [];
      for (const part of campShapes(parts)) {
        const [lx, lz, turn] = CAMP_LAYOUT[part], [x, z] = from(e, [lx, lz]), big = part === 'shelter' || part === 'line';
        const marks = part === 'trophy' ? e.marks ?? 0 : 0;
        put(part, `camp:${part}:${e.oath}${marks ? `:${marks}` : ''}`, () => campModel(part, e.oath, detail, marks), seat(x, z, e.ry + turn, { tilt: big ? .16 : .4, span: big ? 1.4 : .7, lift: part === 'bed' ? .02 : 0 }), tint);
        shade(`${e.id}:${part}`, x, z, { shelter: 5, line: 3.6, fire: 2, rack: 2.8, bench: 2.8, bed: 2.3, pack: 1.3, banner: 1.5, lanterns: 1.2, garden: 2.8, trophy: 1.5 }[part]); placed.push(`${e.id}:${part}:shade`);
      }
      const lit = parts.includes('fire');
      if (lit && !fires.has(e.id)) { const y = heightAt(e.x, e.z); fires.set(e.id, createHearth(root, { at: [e.x, y + .1, e.z], reduced: reduced(), seed: 3 + hashId(e.id) % 9, low })); if (!first) fires.get(e.id).stoke(); }
      if (was) for (const part of parts) if (!was.e.partsWere?.includes(part)) raised(e, part);
      e = Object.assign(Object.create(e), { partsWere: [...parts] });
    } else if (e.obj === 'foundry') {
      put('body', `foundry:${e.sub}:${e.oath}`, () => foundryModel(e.sub, e.oath, detail), seat(e.x, e.z, e.ry, { tilt: 0, span: 1.1 }), tint);
      shade(e.id, e.x, e.z, 4.4); placed.push(`${e.id}:shade`);
      if (!fires.has(e.id)) {
        const m = pool.entries.get(`${e.id}:body`).matrix, at = (v) => new THREE.Vector3(...v).applyMatrix4(m).toArray();
        fires.set(e.id, createHearth(root, { at: at([0, FOUNDRY_MOUTH[1] - .2, .12]), flue: at(FOUNDRY_FLUE), heat: elementHeat(e.sub), size: .55, reduced: reduced(), seed: 5 + hashId(e.id) % 9, low }));
      }
    } else if (e.obj === 'prop') {
      put('body', `prop:${e.sub}:${e.oath}:${e.stage}`, () => propModel(e.sub, e.oath, e.stage, detail), paved(e, .96 + (hashId(e.id) % 100) / 1100, 0));
      pool.place(`${e.id}:shade`, 'contact', disc, paved(e, PROPERTY[e.sub].r * (e.stage === 'broken' ? 3.4 : 2.9), .03)); placed.push(`${e.id}:shade`);
      shaken.delete(e.id); if (!first) shake(e, .5);
    } else if (e.obj === 'work') { // the yard of a regional event; its shapes are fetched with the first one in sight
      if (!yards) { import('./openworld/regional.js').then((m) => { yards = m; for (const [id, w] of [...seen]) if (w.e.obj === 'work') { w.sig = ''; queue(w.e); } }).catch((err) => console.warn('[openworld] yard', err)); seen.set(e.id, { sig, e, placed }); return; }
      const heart = e.sub.startsWith('heart');
      put('body', `work:${e.sub}:${e.oath}:${e.stage}`, () => yards.workModel(e.sub, e.oath, e.stage, detail), seat(e.x, e.z, e.ry ?? 0, { tilt: heart ? .05 : .25, span: heart ? 2.4 : .7 }), tint);
      if (e.stage !== 'held') { shade(e.id, e.x, e.z, yards.shadeOf(e.sub)); placed.push(`${e.id}:shade`); }
      if (e.sub === 'post' && !fires.has(e.id)) { const m = pool.entries.get(`${e.id}:body`).matrix; fires.set(e.id, createHearth(root, { at: new THREE.Vector3(...yards.BRAZIER).applyMatrix4(m).toArray(), size: 1.15, reduced: reduced(), seed: 4, low })); }
      if (was && was.e.stage !== e.stage && heart) chips.burst({ x: e.x, y: heightAt(e.x, e.z) + 1, z: e.z }, CHIP.stone, 30);
    } else if (e.obj === 'care') {
      // The country around it is the client's own: the post stands a step aside from a boulder, once that ground is built.
      const spot = ctx.world?.room?.(e.x, e.z), [x, z] = spot ?? [e.x, e.z]; if (spot || !ctx.world?.room) crowded.delete(e.id); else crowded.add(e.id);
      put('body', `care:${e.oath}:${e.stage}`, () => careModel(e.oath, e.stage, detail), seat(x, z, e.ry ?? 0, { tilt: .2, span: .8 }), tint);
      shade(e.id, x, z, 2.6); placed.push(`${e.id}:shade`);
    } else if (e.obj === 'matter') {
      const i = MATTER_BY_SUB[e.sub].i, lit = e.stage !== 'spent'; wake(); stirred(e);
      put('body', `matter:${e.sub}:${e.oath}:${lit}`, () => matterModel(e.sub, e.oath, lit, detail), seat(e.x, e.z, e.ry ?? 0, { tilt: .12, span: .8 }));
      shade(e.id, e.x, e.z, MATTER[i].r * 3.4); placed.push(`${e.id}:shade`);
      if (e.stage === 'met') { // solid things, set on the real ground: how far it reaches, and the screen if it raised one
        const el = e.el ?? i, about = (k, n, r, name, build) => { for (let q = 0; q < n; q++) { const a = (q + .5) / n * Math.PI * 2; put(`${k}${q}`, name, build, seat(e.x + Math.sin(a) * r, e.z + Math.cos(a) * r, a + q * .7, { tilt: .3, span: .2, size: .9 + (q * 7 % 5) * .05 })); } };
        about('peg', low ? 14 : 20, MEET.r, `peg:${el}`, () => pegModel(el, detail)); if (e.kind === 'S') about('slat', 17, MEET.screen, `slat:${el}`, () => slatModel(el, detail));
      }
      shaken.delete(e.id);
    } else if (e.obj === 'rite') {
      wake(); const m = mark(e), at = (x = e.x, z = e.z, turn = e.ry ?? 0) => seat(x, z, turn, { tilt: .1, span: .7 });
      if (e.sub === 'store') {
        const sub = MATTER[Number(e.oath.slice(5)) - 1].sub, [bx, bz] = from(e, [2.1, -.5]);
        put('body', `matter:${sub}:${e.oath}:true`, () => matterModel(sub, e.oath, true, detail), at()); put('bell', `bell:${e.oath}`, () => bellModel(e.oath, detail), at(bx, bz)); shade(`${e.id}:bell`, bx, bz, 2); placed.push(`${e.id}:bell:shade`);
      } else if (e.sub === 'anchor') put('body', `anchor:${e.oath}:${e.stage}`, () => anchorModel(e.oath, e.stage === 'cracked', detail), at());
      else if (e.way === 'share') { const [have, want] = Array.isArray(m) ? m : [0, 0]; put('body', `gauge:${e.oath}:${have}:${want}`, () => gaugeModel(e.oath, have, want, detail), at(undefined, undefined, (e.ry ?? 0))); }
      else if (e.way === 'order') put('body', `bench:${e.oath}:${m}`, () => benchModel(e.oath, !!m, detail), at());
      else put('body', `cradle:${e.oath}:${m}`, () => cradleModel(e.oath, !!m, detail), at());
      shade(e.id, e.x, e.z, 2.8); placed.push(`${e.id}:shade`); shaken.delete(e.id);
    } else if (e.obj === 'carcass') { if (!carcasses.has(e.id)) carcasses.set(e.id, lay(e)); }
    else if (e.obj === 'home' || e.obj === 'bank') homes?.stand(e);
    // Shapes that a change left behind, such as the canvas a shelter replaces.
    if (was) for (const k of was.placed) if (!placed.includes(k)) pool.remove(k);
    seen.set(e.id, { sig, e, placed });
  }
  // A struck piece rocks away from the blow and settles; the same small movement seats one that was just set right.
  const rock = new THREE.Quaternion(), axis = new THREE.Vector3(), flatOne = new THREE.Vector3(), foot = new THREE.Vector3();
  function shake(e, amount, from = null) {
    const entry = pool.entries.get(`${e.id}:body`); if (!entry || reduced()) return;
    const was = shaken.get(e.id), base = was?.base ?? entry.matrix.clone(), a = from ? Math.atan2(e.x - from.x, e.z - from.z) : hashId(e.id) % 6;
    shaken.set(e.id, { base, t: 0, amount: amount * .11 / Math.max(.8, PROPERTY[e.sub]?.r ?? .9), ax: Math.cos(a), az: -Math.sin(a) });
  }
  function rocking(dt) {
    for (const [id, s] of shaken) {
      const entry = pool.entries.get(`${id}:body`); if (!entry) { shaken.delete(id); continue; }
      s.t += dt; const done = s.t > .85;
      s.base.decompose(foot, quat, flatOne);
      if (!done) quat.premultiply(rock.setFromAxisAngle(axis.set(s.ax, 0, s.az), s.amount * Math.sin(s.t * 21) * Math.exp(-s.t * 5)));
      entry.matrix.compose(foot, quat, flatOne); pool.models.get(entry.name).dirty = true;
      if (done) shaken.delete(id);
    }
  }
  function raised(e, part) {
    const [x, z] = from(e, CAMP_LAYOUT[part] ?? [4, 0]), y = heightAt(x, z);
    chips.burst({ x, y, z }, part === 'fire' ? CHIP.stone : CHIP.timber, 24);
  }

  // ---------- the fallen: the animal's own model, at rest. The dying actor keeps the stage until its last movement ends.
  function lay(e) {
    const holder = new THREE.Group(); holder.name = 'OpenWorld:carcass'; holder.visible = false; root.add(holder);
    const state = { holder, body: null, gone: false, settled: false }, assets = ctx.actors?.assets;
    holder.position.set(e.x, heightAt(e.x, e.z), e.z); holder.rotation.y = e.ry ?? 0; holder.scale.setScalar(e.scale ?? 1);
    shade(e.id, e.x, e.z, 2.4);
    const creature = CREATURE_BY_ID[e.who] ?? [...WILDLIFE, ...CREATURES].find((c) => c.archetype === e.sub && c.oath === e.oath) ?? { id: null, archetype: e.sub, role: 'game', oath: e.oath };
    if (assets) assets.creatureUrl(e.sub, e.oath, creature.id).then((url) => url && assets.load(url)).then((gltf) => {
      if (!gltf || state.gone || disposed) return;
      state.body = createModelBody(gltf, holder); state.body.setVisible?.(true); state.body.setFade?.(1);
      for (const m of state.body.meshes) { m.castShadow = ctx.quality?.shadows !== false; m.receiveShadow = true; }
      dressDenizen(state.body, { kind: 'mob', oath: e.oath, creature }, null, ctx.world?.wetness);
      state.body.animator.setState('dead');
      for (let i = 0; i < 60; i++) state.body.animator.update(.1);
    }).catch((err) => console.warn('[openworld] carcass', err));
    return Object.assign(state, {
      update() {
        if (!state.body || holder.visible) return;
        let dying = false;
        ctx.actors.forEach((a) => { if (a.kind === 'mob' && !a.alive && a.deadT < (a.deathHold ?? 1) && Math.hypot(a.position.x - e.x, a.position.z - e.z) < 3) dying = true; });
        if (!dying) holder.visible = true;
      },
      dispose() { state.gone = true; pool.remove(`${e.id}:shade`); state.body?.dispose?.(); holder.removeFromParent(); },
    });
  }

  // ---------- a few motes over what can still be gathered nearby, so a stand of use is told from a stand of grass
  const MOTES = low ? 24 : 40, moteAt = new Float32Array(MOTES * 3), moteSeed = new Float32Array(MOTES), moteGeo = new THREE.BufferGeometry();
  for (let i = 0; i < MOTES; i++) moteSeed[i] = (i * .618) % 1;
  moteGeo.setAttribute('position', new THREE.BufferAttribute(moteAt, 3)); moteGeo.setAttribute('seed', new THREE.BufferAttribute(moteSeed, 1));
  const moteMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time, uScale: { value: 700 }, uStill: { value: 0 } },
    vertexShader: 'attribute float seed; uniform float uTime, uScale, uStill; varying float vA; void main() { float t = mix(fract(uTime * .11 + seed), .5, uStill), a = seed * 40. + t * 2.; vec3 p = position + vec3(cos(a) * .55, .35 + t * 1.15, sin(a) * .55); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uScale * .035 / -m.z, 1.5, 9.); vA = sin(t * 3.1416) * (1. - smoothstep(26., 38., -m.z)); }',
    fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); float a = vA * (1. - smoothstep(.1, .5, d)); if (a < .01) discard; gl_FragColor = vec4(1., .82, .46, a * .8);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const motes = new THREE.Points(moteGeo, moteMat); motes.name = 'OpenWorld:motes'; motes.frustumCulled = false; motes.visible = false; root.add(motes);
  function scatterMotes(p) {
    const near = []; for (const { e } of seen.values()) if (e.obj === 'carcass' || (e.obj === 'node' && e.stage !== 'spent')) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < 38) near.push([d, e]); }
    near.sort((a, b) => a[0] - b[0]); const shown = near.slice(0, MOTES / 4); motes.visible = shown.length > 0; if (!shown.length) return;
    for (let i = 0; i < MOTES; i++) { const e = shown[Math.floor(i / 4)]?.[1]; moteAt.set(e ? [e.x, heightAt(e.x, e.z), e.z] : [0, -1e4, 0], i * 3); }
    moteGeo.attributes.position.needsUpdate = true;
  }

  // ---------- snapshots
  on('net:snap', (m) => {
    const here = new Set();
    for (const e of m.ents ?? []) if (e.k === 'o' && e.obj && e.obj !== 'beast') { here.add(e.id); if (seen.get(e.id)?.sig !== signature(e)) queue(e); else seen.get(e.id).e = seen.get(e.id).e.partsWere ? seen.get(e.id).e : e; }
    for (const id of [...seen.keys()]) if (!here.has(id)) forget(id);
    for (let i = waiting.length; i--;) if (!here.has(waiting[i].id)) waiting.splice(i, 1);
  });
  function queue(e) { const i = waiting.findIndex((w) => w.id === e.id); if (i >= 0) waiting[i] = e; else waiting.push(e); }
  /** A new shape costs a few milliseconds to make: at most a couple a frame, nearest first, and all of them during loading. */
  function settle(p) {
    if (!waiting.length) return;
    waiting.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    const stop = performance.now() + (time.value > 1 ? 5 : 40);
    do stand(waiting.shift()); while (waiting.length && performance.now() < stop);
    pool.flush();
  }

  // ---------- feedback
  on('net:ev', (payload) => {
    const e = payload?.e ?? payload;
    if (e?.type === 'gather') {
      const what = seen.get(e.node)?.e, who = ctx.actors?.get?.(e.id), at = what ? { x: what.x, y: heightAt(what.x, what.z), z: what.z } : who?.position;
      who?.playAnim?.('interact');
      if (!at) return;
      const kind = e.obj === 'carcass' || e.obj === 'work' ? e.obj : e.sub;
      chips.burst(at, CHIP[kind] ?? CHIP.stone, low ? 12 : 20);
      const p = ctx.actors?.player?.position; if (p && Math.hypot(at.x - p.x, at.z - p.z) < 40) ctx.ui?.audio?.impact?.(kind === 'vein' ? OATH_BY_ID[e.oath]?.element ?? CHIP_SOUND.vein : CHIP_SOUND[kind] ?? 'earth', at, false);
    } else if (e?.type === 'prop') {
      const what = seen.get(e.id)?.e ?? waiting.find((w) => w.id === e.id), who = ctx.actors?.get?.(e.src), p = ctx.actors?.player?.position; if (!what) return;
      const at = { x: what.x, y: what.y, z: what.z }, power = SCUFF[e.op === 'hit' && e.stage === 'cracked' ? 'crack' : e.op] ?? .3;
      if (e.op === 'mend') who?.playAnim?.('interact');
      if (p && Math.hypot(at.x - p.x, at.z - p.z) > 90) return;
      wreckage.burst(at, what.sub, what.oath, power, e.op === 'mend' ? null : who?.position); shake(what, e.op === 'mend' ? .4 : .5 + power, who?.position);
      if (p && Math.hypot(at.x - p.x, at.z - p.z) < 45) ctx.ui?.audio?.impact?.(PROP_SOUND[PROPERTY[what.sub].mat], at, e.op === 'break');
    } else if (e?.type === 'meet' || (e?.type === 'rite' && Number.isFinite(e.x))) {
      const p = ctx.actors?.player?.position, far = p ? Math.hypot(e.x - p.x, e.z - p.z) : Infinity; if (far > 70) return;
      const meet = e.type === 'meet', what = meet ? seen.get(e.id)?.e : null, i = meet ? e.el ?? what?.el ?? 0 : Number(e.oath.slice(5)) - 1, loud = meet ? e.op !== 'stop' : e.op === 'done' || e.op === 'break' || e.op === 'won';
      const at = { x: e.x, y: heightAt(e.x, e.z), z: e.z }; wake(); if (!meet) deeds?.rite(e); else if (e.op === 'stop') deeds?.stop(e); else deeds?.meet(e);
      chips.burst(at, `#${hue(i).getHexString()}`, (low ? .6 : 1) * (loud ? 26 : 12));
      if (what) shake(what, loud ? .9 : .3); if (!meet && (e.op === 'step' || e.op === 'done')) ctx.actors?.get?.(e.id)?.playAnim?.('interact');
      if (far < 45) ctx.ui?.audio?.impact?.(MATTER[i].element, at, loud);
    } else if (e?.type === 'rest') fires.get(e.camp)?.stoke();
  });

  // ---------- pitching a camp: a see-through camp ahead of the player, with the simulation's own refusal in words
  let ghost = null, refusal = null;
  function ghostModel() {
    const oath = ctx.world.regionAt?.(ctx.actors.player.position.x, ctx.actors.player.position.z)?.id ?? 'oath-07', g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#d8c48e', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }), owned = [];
    for (const part of ['bed', 'line', 'pack']) for (const { geometry } of campModel(part, oath, .5)) { const mesh = new THREE.Mesh(geometry, m), [x, z, turn] = CAMP_LAYOUT[part]; mesh.position.set(x, 0, z); mesh.rotation.y = turn; mesh.userData.at = [x, z]; mesh.renderOrder = 4; g.add(mesh); owned.push(geometry); }
    const n = 64, edge = new THREE.BufferGeometry(); edge.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); const index = []; for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); edge.setIndex(index); owned.push(edge);
    const rim = new THREE.Mesh(edge, m.clone()); rim.material.opacity = .8; rim.frustumCulled = false; rim.renderOrder = 4; g.add(rim); root.add(g);
    return { g, m, rim, owned, n, x: 0, z: 0, ry: 0, why: 'Reading the ground.', clock: 1, sent: 0 };
  }
  function ground() { // the player's surroundings in the shape shared/sim/camp.js asks about
    const w = ctx.net?.welcome?.world ?? {}, mine = seen, nodes = [], camps = [];
    for (const { e } of mine.values()) { if (e.obj === 'node') nodes.push(e); if (e.obj === 'camp') camps.push({ rec: { x: e.x, z: e.z } }); }
    return { sanctuaries: w.sanctuaries ?? [], camps: w.camps ?? [], lairs: w.lairs ?? [], storyEncounters: w.storySites ?? [], campsites: new Map([['all', camps]]), wilds: { nodes } };
  }
  function aim(dt) {
    const p = ctx.actors.player.position, heading = ctx.actors.player.root.rotation.y, x = p.x + Math.sin(heading) * 4.6, z = p.z + Math.cos(heading) * 4.6, g = ghost;
    g.clock += dt;
    if (Math.hypot(x - g.x, z - g.z) > .05 || g.clock > .5) {
      g.clock = 0; g.x = x; g.z = z; g.ry = heading + Math.PI; g.why = refusal ? refusal(ground(), x, z) : 'Reading the ground.';
      const y = heightAt(x, z), s = Math.sin(g.ry), c = Math.cos(g.ry); g.g.position.set(x, y, z); g.g.rotation.y = g.ry;
      for (const m of g.g.children) if (m.userData.at) { const [lx, lz] = m.userData.at; m.position.y = heightAt(x + lx * c + lz * s, z - lx * s + lz * c) - y + .03; }
      const e = g.rim.geometry.attributes.position; for (let i = 0; i <= g.n; i++) { const a = i / g.n * Math.PI * 2; for (const [k, r] of [[0, 3.7], [1, 3.84]]) { const lx = Math.cos(a) * r, lz = Math.sin(a) * r; e.setXYZ(i * 2 + k, lx, heightAt(x + lx * c + lz * s, z - lx * s + lz * c) - y + .08, lz); } } e.needsUpdate = true;
      const tone = g.why ? '#e2705c' : '#9fd48a'; g.m.color.set(g.why ? '#c9826f' : '#d8c48e'); g.rim.material.color.set(tone);
    }
  }
  const api = {
    pool, detail, disc, // carts on the road are drawn with the same instances and finishes (caravans.js)
    get(id) { return seen.get(id)?.e ?? null; },
    /** The nearest object within reach of a position that `useful(e)` accepts. */
    nearest(p, useful = () => true) {
      let best = null, bd = Infinity;
      for (const { e } of seen.values()) { const d = Math.hypot(e.x - p.x, e.z - p.z), r = REACH[e.obj] ?? 4; if (d <= r && d / r < bd && Math.abs((e.y ?? p.y) - p.y) < 6 && useful(e)) { best = e; bd = d / r; } }
      return best;
    },
    get homes() { return homes; },
    pool, chips, wreckage, // warGround.js stands its walls and engines with the same kit and the same materials
    forEach(fn) { for (const { e } of seen.values()) fn(e); },
    get placing() { return ghost ? { x: ghost.x, z: ghost.z, why: ghost.why, ok: !ghost.why } : null; },
    beginPlacing() {
      if (ghost || !ctx.actors?.player) return; ghost = ghostModel();
      // The rule itself lives with the simulation; it is fetched the first time someone looks for a place to sleep.
      if (!refusal) import('../../../shared/sim/camp.js').then((m) => { refusal = m.groundRefusal; if (ghost) ghost.clock = 1; }).catch(() => { refusal = () => null; });
    },
    /** Sends the request. The ghost stays until the camp stands or the player gives up, so a refusal can be answered by moving. */
    confirmPlacing() { if (!ghost || ghost.why) return ghost?.why ?? null; const q = (v) => Math.round(v * 100) / 100; ghost.sent = 1.2; ctx.net?.send?.({ t: 'camp', op: 'place', kind: 'camp', x: q(ghost.x), z: q(ghost.z), ry: q(ghost.ry) }); return null; },
    cancelPlacing() { if (!ghost) return; ghost.g.removeFromParent(); for (const g of ghost.owned) g.dispose(); ghost.m.dispose(); ghost.rim.material.dispose(); ghost = null; },
    get stats() { return { ...pool.stats, objects: seen.size, fires: fires.size, carcasses: carcasses.size, waiting: waiting.length }; },
    dispose() {
      if (disposed) return; disposed = true; api.cancelPlacing(); for (const off of offs) off(); offUpdate?.(); offSettle?.(); homes?.dispose(); deeds?.dispose();
      for (const id of [...seen.keys()]) forget(id); pool.dispose(); materials.dispose(); chips.dispose(); wreckage.dispose(); lights.dispose(); moteGeo.dispose(); moteMat.dispose(); root.removeFromParent();
    },
  };

  // Runs behind the loading screen too, so the first view already has everything in it.
  const offSettle = ctx.addUpdate(() => settle(ctx.actors?.player?.position ?? ctx.camera.position), 0);
  let moteClock = 1; const size = new THREE.Vector2();
  const offUpdate = ctx.addUpdate((dt) => {
    time.value += dt; wind.value = reduced() ? 0 : 1; moteMat.uniforms.uStill.value = reduced() ? 1 : 0;
    const p = ctx.actors?.player?.position ?? ctx.camera.position;
    const tall = ctx.postprocessing?.field.y ?? ctx.renderer?.getDrawingBufferSize?.(size).y ?? 900; moteMat.uniforms.uScale.value = tall;
    if ((moteClock += dt) > .4) { moteClock = 0; scatterMotes(p); for (const id of crowded) { const s = seen.get(id); if (!s) crowded.delete(id); else if (ctx.world?.room?.(s.e.x, s.e.z)) { s.sig = null; stand(s.e); } } }
    const near = []; for (const [id, f] of fires) { const power = f.update(dt, time.value, tall); near.push({ id, at: f.at, color: f.color, d: f.at.distanceTo(p), power: power * (seen.get(id)?.e.obj === 'foundry' ? 7 : 13) }); }
    homes?.update(dt, time.value, tall, near, p, ctx.render?.dark ?? 0);
    near.sort((a, b) => a.d - b.d); lights.update(near, { dt, night: ctx.render?.dark ?? 0, calm: reduced() });
    for (const c of carcasses.values()) c.update();
    chips.update(dt); deeds?.update(dt); rocking(dt); wreckage.update(dt, tall, daylight()); if (ghost) { ghost.sent = Math.max(0, ghost.sent - dt); aim(dt); }
    pool.flush();
  }, 47);
  return api;
}
