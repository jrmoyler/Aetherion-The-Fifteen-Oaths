// A fight, looked at: a real realm with its light and post chain (world-stage.js), real bodies, the game's own camera behind
// the hero, and either one of the thirty ultimates replayed from the simulation, a technique, or a boss winding up.
// Each moment is drawn twice from the same state: with the clarity rule off and on. Driven by qa/fight-stage.mjs.
import * as THREE from 'three';
import { open as openWorld, shot } from './world-stage.js';
import { AssetLibrary, BodyFactory } from '../src/three/models.js';
import { installAnimGraph } from '../src/three/anim-graph.js';
import { dressDenizen } from '../src/three/denizens.js';
import * as creatures from '../src/three/creature/index.js';
import { OrbitCamera } from '../src/three/camera.js';
import { createForegroundCutaway, scenery } from '../src/three/foreground.js';
import { clarity, LIGHT_CAP, createFightClarity } from '../src/three/fight-clarity.js';
import { createDirector } from '../src/three/ultimates/index.js';
import { initVFX } from '../src/three/vfx.js';
import { CREATURE_BY_ID } from '@shared/creatures.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { wearArmor } from '../src/three/arsenal-armor.js';
import { heightAt } from '@shared/terrain.js';
import { Actor } from '../src/three/actor.js';
import { applyReaction } from '../src/three/juice-react.js';
import { HitFlashes, WARDED, bindFlash } from '../src/three/hit-flash.js';
import { carryArsenal, loadoutParts } from '../src/three/arsenal.js';
import { gloom } from '../src/three/postprocessing.js';
import { strikeClips } from '@shared/signatures.js';

let ctx, assets, factory, kit, orbit, cutaway, director, rule, now = 0, env; const steps = [], actors = new Map(), DT = 1 / 30;
export async function open(o) {
  await openWorld(o); ctx = window.ctx;
  ctx.net = { selfId: 'c1' }; ctx.combat = { target: 'm1' }; ctx.gameplayNow = () => now * 1000; ctx.flashScale = 1;
  ctx.addUpdate = (fn, order = 50) => { const item = { fn, order }; steps.push(item); steps.sort((a, b) => a.order - b.order); return () => steps.splice(steps.indexOf(item), 1); };
  assets = new AssetLibrary({ assetBase: '/assets/' }); factory = new BodyFactory({ quality: ctx.quality }); kit = await assets.load('/assets/denizens.glb');
  cutaway = createForegroundCutaway(); orbit = new OrbitCamera(ctx);
  env = { cutaway, quality: ctx.quality, groundAt: heightAt, scene: ctx.scene, bus: ctx.bus, stage: true };
  ctx.actors = { orbit, entities: actors, get player() { return actors.get('c1'); }, get: (id) => actors.get(id) ?? null, forEach: (fn) => actors.forEach((a) => a.root.visible && fn(a)) };
  rule = createFightClarity(ctx);
  director = createDirector({ scene: ctx.scene, quality: () => ctx.quality.name, ground: heightAt, actor: (id) => actors.get(id) ?? null, selfId: () => 'c1', emit: (n, p) => ctx.bus.emit(n, p) });
}
async function stand(id, { hero, creature, wear, x, z, ry = 0 }) {
  let a = actors.get(id); const want = (hero ?? creature) + (wear ?? '');
  if (a && a.want !== want) { creatures.forget(a); a.root.removeFromParent(); a.body.dispose?.(); actors.delete(id); a = null; }
  if (!a) {
    const c = CREATURE_BY_ID[creature], root = new THREE.Group(); root.scaling = root.scale; ctx.scene.add(root);
    const url = hero ? assets.characterUrl(hero) : await assets.creatureUrl(c.archetype, c.oath, c.id), gltf = await assets.load(url), [, n, cls] = hero?.split('-') ?? [];
    const desc = hero ? { kind: 'player', identity: id, oath: `oath-${n}`, cls } : { kind: 'mob', identity: creature, model: creature, oath: c.oath, creature: c };
    const body = factory.createGltf(gltf, desc, root); if (c) dressDenizen(body, desc, kit, { value: 0 }, ctx.quality.name === 'low');
    installAnimGraph(body, gltf, { kind: desc.kind, creature: c, quality: ctx.quality.name, ground: heightAt });
    a = { id, want, kind: desc.kind, root, position: root.position, body, creature: c, name: c?.name, oath: desc.oath, model: creature, alive: true, visible: true, fade: 1, dist: 6, rank: 0, state: {}, radius: body.radius, element: c?.element, hp: 1, mhp: 1, facing: 0, playAnim: (n, o) => body.animator.playAnim?.(n, o) };
    if (c) { root.scale.setScalar(c.scale ?? 1); await creatures.adoptBody(a, env, { url }); }
    if (wear) await wearArmor(body, wear.split('|'), { oath: a.oath, cls: desc.cls });
    bindFlash(a); actors.set(id, a);
  }
  a.root.visible = true; a.root.position.set(x, heightAt(x, z), z); a.root.rotation.y = ry; a.facing = ry; return a;
}
const draw = () => { const r = ctx.renderer; ctx.scene.updateMatrixWorld(); ctx.postprocessing.render(DT, ctx.vfx?.renderPasses ?? {}); r.getContext().finish(); const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, 0); return c; };
function pair() {
  rule.update(1); cutaway.update(orbit.cam, actors.get('c1')); scenery.update(orbit.cam, actors.get('c1')); cutaway.stepAside(orbit.cam, actors.get('c1'), actors, 1); const count = clarity.uFightCount.value, lens = clarity.uFightLens.value.clone();
  const on = draw(); clarity.uFightCount.value = 0; clarity.uFightLens.value.set(0, .01); clarity.uFightCeiling.value = 1e3; cutaway.update(null); scenery.update(null);
  const off = draw(); clarity.uFightCount.value = count; clarity.uFightLens.value.copy(lens); clarity.uFightCeiling.value = LIGHT_CAP; return [off, on];
}
function step() {
  now += DT; ctx.clock.time = now; ctx.clock.dt = DT;
  for (const a of actors.values()) if (a.root.visible) { if (a.kind === 'mob') creatures.creatureFrame(a, DT, now, env); a.body.animator.update(DT); }
  for (const a of actors.values()) if (a.root.visible) applyReaction(a, DT);
  flashes.update(DT); orbit.update(DT); for (const s of [...steps]) s.fn(DT);
}
const white = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) > 205) n++; return +(n / (d.length / 4) * 100).toFixed(1); };
// The Attack button with the hero's own weapon in hand: clip, cut, signature and the foe's flash, each where the game puts it.
const flashes = new HitFlashes({ dark: () => gloom(ctx.scene.fog?.color) });
async function arm(hero, weapon) {
  if (hero.armed) return; hero.armed = true;
  const parts = weapon ? [{ id: weapon }] : loadoutParts({ gear: null, oath: hero.oath, cls: hero.cls }), got = await Promise.all(parts.map((p) => carryArsenal(hero.body, p.id, { lod: 1, actorRoot: hero.root, rarity: p.rarity, element: p.element, stowed: p.stowed })));
  hero.body.arsenalHandles = got; hero.body.arsenalHandle = got[0]; hero.actionTime = () => now; hero.lungeFor = Actor.prototype.lungeFor; bindFlash(hero);
}
async function swing(hero, foe, beat, { ward, yaw }) {
  ctx.vfx ??= await initVFX(ctx); const ability = { id: 'basic/stage', kind: 'basic', shape: 'melee', slot: 0, element: OATH_BY_ID[hero.oath].element, clips: strikeClips(hero.oath, 1) };
  hero.strikeStep = 0; hero.body.animator.nextCombo = () => beat; Actor.prototype.playAnim.call(hero, 'attack_1', { ability, slot: 0, target: foe });
  ctx.vfx.castEffect(ability, { caster: hero, element: ability.element, local: true, target: foe?.position.clone(), targetActor: foe, combo: beat, dir: { x: Math.sin(yaw), z: Math.cos(yaw) } });
  return now + hero.strikeContact;
}
/** job: { oath, at: [x, z], hour, yaw, pitch, hero, foes: [[creature, dx, dz, ry]], ult?, spell?, strike?, swing?: beat 1..3, weapon?: arsenal id, ward?, times: [s] } → rows of [off, on] canvases */
export async function run(job) {
  const [x, z] = job.at, yaw = job.yaw ?? 0, rel = (dx, dz) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
  for (const a of actors.values()) a.root.visible = false;
  const hero = await stand('c1', { hero: job.hero, wear: job.wear, x, z, ry: yaw + (job.face ?? 0) }); let i = 0; hero.cls = job.hero.split('-')[2];
  for (const [creature, dx, dz, ry = Math.PI] of job.foes) { const [fx, fz] = rel(dx, dz); await stand(`m${++i}`, { creature, x: fx, z: fz, ry: yaw + ry }); }
  ctx.combat.target = i ? 'm1' : null;
  const c = OATH_BY_ID[job.oath].center; // the world is settled and lit where the hero stands
  await shot({ oath: job.oath, eye: [x - c[0] - Math.sin(yaw) * 6, 3, z - c[1] - Math.cos(yaw) * 6], look: [x - c[0], 1.5, z - c[1]], hour: job.hour ?? 14, png: false });
  orbit.follow(hero, true); orbit.yaw = yaw; orbit.showT = 0; orbit.bossK = 0; orbit.bossT = 0; if (job.pitch != null) orbit.pitch = job.pitch; orbit.dist = job.dist ?? 5.6; orbit.lastYaw = undefined; orbit.update(0);
  for (let k = 0; k < 20; k++) step();
  const frames = [], start = now, rec = job.ult; let ei = 0, si = 0;
  if (rec) { await director.preload(rec.id); }
  const cast = async (id, self) => { ctx.vfx ??= await initVFX(ctx); const { ABILITY_BY_ID } = await import('@shared/abilities.js'), ab = ABILITY_BY_ID[id]; await ctx.vfx.prepare([ab]); const foe = actors.get('m1'); const h = ctx.vfx.castEffect({ ...ab }, { caster: hero, element: ab.element, local: true, target: (self ? hero : foe).position.clone(), targetActor: self ? hero : foe, dir: { x: Math.sin(yaw), z: Math.cos(yaw) }, castTime: ab.castTime ?? .3 }); await Promise.race([h?.ready, new Promise((r) => setTimeout(r, 4000))]); hero.playAnim('cast_release'); };
  if (job.spell) await cast(job.spell);
  let lands = Infinity; if (job.swing) { await arm(hero, job.weapon); for (let k = 0; k < 4; k++) step(); lands = await swing(hero, actors.get('m1'), job.swing, { ward: job.ward, yaw }) - start; }
  const begun = now; if (job.swing) lands += start - begun;
  if (job.phase) creatures.bossEvent(actors.get('m1'), { op: 'phase', phase: job.phase }, env, now);
  for (const t of job.times) {
    while (now - begun < t - 1e-6) {
      const s = now - begun;
      if (s >= lands) { lands = Infinity; flashes.flash(actors.get('m1'), job.ward ? WARDED : undefined); }
      if (job.strike && !job.struck && s >= (job.strikeAt ?? 0)) { job.struck = true; creatures.beginStrike(actors.get('m1'), { type: 'cast', move: job.strike, wind: job.wind ?? 1.2, castTime: job.wind ?? 1.2 }, now, env); }
      for (const c of job.spells ?? []) if (!c.done && s >= c.at) { c.done = true; await cast(c.id, c.self); }
      if (rec) {
        while (si < rec.snaps.length && rec.snaps[si].t <= s) { for (const [id, dx, dz] of rec.snaps[si].p) { const a = actors.get(id); if (a) a.root.position.set(x + dx, heightAt(x + dx, z + dz), z + dz); } si++; }
        while (ei < rec.events.length && rec.events[ei].t <= s) { const e = place(rec.events[ei++].e, x, z); director.handle(e); ctx.bus.emit('net:ev', { e }); }
      }
      step(); director.update(DT);
    }
    frames.push(pair());
  }
  if (rec) { director.handle({ type: 'ult', op: 'end', src: 'c1', id: rec.id }); for (let k = 0; k < 150; k++) director.update(DT); }
  ctx.vfx?.stopAll(); return frames;
}
// Recorded positions are relative to the caster (every x and z had his taken off); put them back.
function place(v, x, z) {
  if (Array.isArray(v)) return v.length === 4 && v.every((n) => typeof n === 'number') ? [v[0] + x, v[1] + z, v[2] + x, v[3] + z] : v.map((n) => place(n, x, z));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, n]) => [k, typeof n === 'number' ? (k === 'x' ? n + x : k === 'z' ? n + z : n) : place(n, x, z)]));
  return v;
}
/** rows of { label, frames }: each frame is a pair, off above on. */
export function sheet(rows, scale = 1) {
  const w = rows[0].frames[0][0].width * scale, h = rows[0].frames[0][0].height * scale, cols = Math.max(...rows.map((r) => r.frames.length)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = cols * w; c.height = rows.length * (2 * h + 18); g.fillStyle = '#15171c'; g.fillRect(0, 0, c.width, c.height); g.font = '13px system-ui';
  rows.forEach((r, y) => { const top = y * (2 * h + 18); r.frames.forEach((f, x) => f.forEach((k, n) => { g.drawImage(k, x * w, top + 18 + n * h, w, h); g.fillStyle = '#fff'; g.fillText(`${n ? 'after' : 'before'} · ${white(k)}% white`, x * w + 6, top + 32 + n * h); })); g.fillStyle = '#e8e6ef'; g.fillText(r.label, 6, top + 13); });
  return c.toDataURL('image/jpeg', .85);
}
