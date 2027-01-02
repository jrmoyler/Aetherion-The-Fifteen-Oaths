// Creature runtime: everything a hostile creature, boss or pet shows beyond its authored body and clips.
// actors.js calls these on mob code paths only:
//   adoptBody(actor, env, { url })     a body has just been built: dress it, crown it, give it wings
//   creatureFrame(actor, dt, now, env) once a frame, before the animation graph poses the body
//   beginStrike(actor, event, now, env, target)   a `cast` from a mob: perform `move`, land it at `wind`
//   bossEvent(actor, event, env, now)  intro | phase | enrage | down
//   releaseBody(actor) / forget(actor) body swap / despawn
// env: { calm? (reduced motion), flashScale? (0..1), quality, groundAt(x, z), scene, bus, linkPartner?(actor), stage? }
import { sparing } from './trim.js';
import { Color } from 'three';
import { OATH_BY_ID } from '@shared/oaths.js';
import { withFoeRim } from '../char-material-rim.js';
import { bindFlash } from '../hit-flash.js';
import { startLunge } from '../juice-react.js';
import { lungeDistance } from '../anim-moves.js';
import { measureRig, kitMeshes, MATS } from './kit.js';
import { lifeUniforms } from './surface.js';
import { buildDress, rankOf, TIER_SCALE, BUDGET } from './dress.js';
import { MOVES, moveOf, strikePlan, chargeAt, chargeGain, beats, ROAR_PEAK } from './strike.js';
import { newFlight, stepFlight, altitudeShadow, canFly, hovers } from './flight.js';
import { auraRing, altitudeBlob, ghostShape, throatLight, affixVisual } from './visuals.js';
import { petBody as petTable, petOf } from './pets.js';
import { isKin } from './kinSkin.js';
import { propFrame, dropProp } from './props.js';

export { BUDGET };
export const petBody = petTable;
/** Metres-per-unit of an actor: its creature's own size times `sc`, the multiplier the simulation sends for Wardens, Heralds, adds and pets. */
const sizeOf = (actor, creature, tier) => (creature.scale ?? 1) * (actor.sc ?? 1) * (TIER_SCALE[tier] ?? 1);

const states = new WeakMap(), ghosts = new WeakMap();
const geometry = new Map();   // recipe key → { built, users }
let bossModule = null;
const loadBosses = () => (bossModule ??= import('./bosses.js'));

const HEIGHT = { hound: 1, boar: 1.1, stag: 1.6, raptor: 1.5, drake: 1.6, golem: 2.4, construct: 2.2, treant: 2.6, wraith: 2.1, serpent: 1.4, spider: 1, wisp: 1.2 };
const HEAD = { spider: 'hips', wisp: 'core' };
const hashOf = (s) => { s = String(s); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h / 9973; };
const tierOf = (c) => c?.pet ? 'pet' : ['boss', 'elite', 'veteran', 'game'].includes(c?.role) ? c.role : 'common';
const _c = new Color();

function share(key, make) {
  let g = geometry.get(key);
  if (!g) { g = { built: make(), users: 0 }; geometry.set(key, g); }
  g.users++; return g.built;
}
function unshare(key) {
  const g = geometry.get(key); if (!g || --g.users > 0) return;
  for (const name of MATS) g.built?.[name]?.dispose();
  geometry.delete(key);
}

/** The creature an actor is: its table entry, or the body a pet's ability gives it. */
export function creatureOf(actor) {
  if (actor.creature) return actor.creature.pet || actor.own == null ? actor.creature : (actor.creature = petOf(actor.creature));
  if (actor.kind !== 'mob' || !actor.model) return null;
  return actor.petCreature ??= petTable(actor.model, actor.oath, actor.element)?.creature ?? null;
}

// Lit surfaces stay under the bloom threshold (1.9): the brightest channel of emissive x intensity is held at 1.85.
function lightCap(material) { const e = material.emissive ?? _c.set(0); return 1.85 / Math.max(.2, e.r, e.g, e.b); }

function wear(S, actor, built, key, env) {
  if (!built || !built.tris) { if (key) unshare(key); return null; }
  const kit = kitMeshes(built, S.rig, { glow: S.glow, shadows: !!env.stage, low: S.low, life: S.life, stagger: S.life ? .55 : 0 });
  for (const m of kit.meshes) { if (S.tier !== 'pet') withFoeRim(m.material); S.body.meshes.push(m); if (S.tier === 'boss') env.cutaway?.bindGiant(m.material); else env.cutaway?.bindBody(m.material, actor); }
  for (const m of kit.meshes) bindFlash(actor, m);
  kit.key = key; S.kits.push(kit); S.tris += built.tris; S.draws += kit.meshes.length;
  kit.uniforms.grow.value = S.grow;
  if (kit.glow) { const cap = lightCap(kit.glow); S.lights.push({ material: kit.glow, idle: Math.min(kit.glow.emissiveIntensity, cap / 2.4), cap }); }
  S.body.setFade?.(actor.fade ?? 1);
  return kit;
}

export function adoptBody(actor, env, { url = '' } = {}) {
  releaseBody(actor);
  const creature = creatureOf(actor), body = actor.body;
  if (!creature || !body?.meshes?.length) return null;
  const low = (env.quality?.name ?? 'high') === 'low';
  const arch = creature.archetype, tier = tierOf(creature), rank = rankOf(actor.name);
  const oath = OATH_BY_ID[creature.oath ?? actor.oath], element = actor.element ?? oath?.element ?? 'earth';
  const tint = creature.tint ?? {}, glow = tint.glow ?? oath?.palette?.glow ?? '#ffffff';
  const S = { body, creature, arch, tier, rank, element, glow, low, url, kits: [], lights: [], tris: 0, draws: 0, t: hashOf(actor.id + arch) * 20,
    rig: null, strike: null, act: { act: 'lunge', gather: 0, release: 0, charge: 0, gain: 1 }, flight: null, ring: null, blob: null, throat: null, affixes: new Map(),
    phase: 0, grow: [0, 1, 0, 0], growTo: [1, 1, 0, 0], flash: 0, down: 0, enraged: false, boss: null, life: null, show: null, shed: null, heat: 0, stage: null,
    px: actor.root.position.x, pz: actor.root.position.z, ry: actor.root.rotation.y, speed: 0, yawVel: 0, appear: env.stage ? 1 : 0 };
  states.set(actor, S);
  for (const mesh of body.meshes) if (tier === 'boss') env.cutaway?.bindGiant(mesh.material); else env.cutaway?.bindBody(mesh.material, actor);
  if (tier !== 'pet') for (const mesh of body.meshes) withFoeRim(mesh.material);
  S.trim = sparing(body.meshes, tier === 'boss');
  const ghost = ghosts.get(actor); if (ghost) ghost.leaving = true;
  S.scale = sizeOf(actor, creature, tier);
  actor.root.scale.setScalar(S.scale);
  const graph = body.animator, motion = graph?.denizen ?? null;
  S.motion = motion;
  // Existing lit anatomy (eyes, enamel, inlays) charges with the strike on every tier, not only on bosses.
  for (const mesh of body.meshes) { const m = mesh.material; if (!m?.emissive || !(m.name === 'glow' || m.name === 'kin' || mesh.name.endsWith('__inlay'))) continue; S.lights.push({ material: m, idle: m.emissiveIntensity, cap: Math.max(m.emissiveIntensity, lightCap(m)) }); }
  if (tier !== 'game' && !creature.own) { // one of the altered is whole as it is
    S.rig = measureRig(body.meshes);
    if (S.rig) {
      const recipe = tier === 'boss' && !rank;
      // Bosses wear their own build (below); everything else wears the dress of its tier, Oath and office.
      if (!recipe) {
        const sculpted = isKin(body), key = ['dress', url, creature.id, tier, rank, element, low].join('|');
        wear(S, actor, share(key, () => buildDress(S.rig, { archetype: arch, element, tier, rank, palette: tint, sculpted, low, seed: 1 + hashOf(creature.id) * 50 })), key, env);
      } else S.boss = loadBosses().then((mod) => {
        if (states.get(actor) !== S || actor.body !== body) return;
        if (mod.PEOPLE[creature.id]) { // a person: dressed for the part, and never burnt in or broken up
          const key = ['person', url, creature.id, low].join('|'); wear(S, actor, share(key, () => mod.buildBoss(S.rig, creature.id, element, tint, low)), key, env); env.warm?.(actor.root);
          S.title = mod.PEOPLE[creature.id].title; S.growFor = mod.growFor; applyPhase(S, S.phase); return;
        }
        if (!mod.BOSSES[creature.id]) return;
        const key = ['boss', url, creature.id, low].join('|'), built = share(key, () => mod.buildBoss(S.rig, creature.id, element, tint, low));
        S.life = lifeUniforms(glow); S.style = mod.STYLE[creature.id]; S.life.uCut.value = S.style.rise; S.life.uLife.value = S.appear; S.fall = mod.FALL; S.shed = built.shed;
        mod.skinBoss(body.meshes, creature.id, S.life, { unit: S.rig.unit, box: [0, body.height ?? 2], low });
        wear(S, actor, built, key, env);
        if (env.scene) S.show = new mod.Spectacle(env.scene, creature.id, { glow, low });
        env.warm?.(actor.root); for (const part of ['wave', 'column', 'motes', 'bits']) if (S.show?.[part]) env.warm?.(S.show[part]);
        S.title = mod.BOSSES[creature.id].title; S.growFor = mod.growFor;
        applyPhase(S, S.phase);
      }).catch((e) => console.warn('[creature] boss build unavailable', e));
    }
  }
  if (motion) { motion.lights = S.lights; motion.act = S.act; motion.sizeK = TIER_SCALE[tier] ?? 1; if (graph.strikeLights) graph.strikeLights = null; }
  if (canFly(arch) || hovers(arch)) { S.flight = newFlight(arch, hashOf(actor.id + 'f')); if (motion) motion.fly = S.flight; }
  // Rank on the ground: elites, Wardens, Heralds and bosses stand in a ring of their element; a pet in a green one.
  const ringed = tier === 'boss' || rank || tier === 'pet' || (tier === 'elite' && !low);
  if (ringed) { S.ring = auraRing(rank === 'warden' ? '#b79cff' : glow); S.ringK = tier === 'boss' ? 2.6 : rank ? 2.2 : tier === 'pet' ? 1.2 : 1.7; actor.root.add(S.ring); S.ring.position.y = .04 / S.scale; S.draws++; }
  actor.kitStats = { get tris() { return Math.round(S.tris); }, get draws() { return S.draws; } };
  return S.boss ?? S;
}

function applyPhase(S, phase) {
  S.phase = phase;
  const g = S.growFor ? S.growFor(phase) : [1, 1, 0, 0];
  for (let i = 0; i < 4; i++) S.growTo[i] = g[i];
}

export function releaseBody(actor) {
  const S = states.get(actor); if (!S) return;
  states.delete(actor);
  for (const kit of S.kits) { for (const m of kit.meshes) { const i = S.body.meshes.indexOf(m); if (i >= 0) S.body.meshes.splice(i, 1); } kit.dispose(); if (kit.key) unshare(kit.key); }
  for (const a of S.affixes.values()) a.release();
  S.show?.dispose(); S.show = null;
  S.ring?.userData.release(); S.blob?.userData.release(); S.throat?.userData.release();
  if (S.motion) { S.motion.lights = null; S.motion.act = null; S.motion.fly = null; }
  actor.kitStats = null;
}
/** Drop the loading silhouette too: the actor is leaving the world. */
export function forget(actor) { releaseBody(actor); dropProp(actor); const g = ghosts.get(actor); if (g) { g.mesh.userData.release(); ghosts.delete(actor); } }

// The loading silhouette: an element-coloured shape of about the right size, never an empty spot that pops.
function ghostFrame(actor, dt, adopted) {
  let g = ghosts.get(actor);
  if (!g) {
    if (adopted || actor.kind !== 'mob' || actor.bodyUrl) return;
    const creature = creatureOf(actor); if (!creature) return;
    const oath = OATH_BY_ID[creature.oath ?? actor.oath], h = HEIGHT[creature.archetype] ?? 1.5;
    const mesh = ghostShape(creature.pet ? '#8dffc0' : creature.tint?.glow ?? oath?.palette?.glow ?? '#ffffff');
    const r = Math.max(.3, (creature.radius ?? .55) / Math.max(.3, creature.scale ?? 1));
    mesh.scale.set(r * 1.5, h / 2, r * 1.9); actor.root.add(mesh);
    g = { mesh, k: 0, leaving: false, t: 0 }; ghosts.set(actor, g);
  }
  g.t += dt;
  g.k = Math.max(0, Math.min(1, g.k + (g.leaving ? -2.4 : 2.2) * dt));
  const u = g.mesh.material.uniforms; u.uTime.value = g.t; u.uOpacity.value = .6 * g.k; u.uPulse.value = g.leaving ? (1 - g.k) * .35 : 0;
  g.mesh.visible = actor.visible !== false && actor.alive !== false && g.k > .01;
  if (g.leaving && g.k <= 0) { g.mesh.userData.release(); ghosts.delete(actor); }
}

export function creatureFrame(actor, dt, now, env) {
  if (actor.prop) { propFrame(actor, dt, env, () => OATH_BY_ID[actor.oath]?.palette?.glow ?? actor.creature?.tint?.glow); return; }
  const S = states.get(actor);
  if (!S || ghosts.has(actor)) ghostFrame(actor, dt, !!S);
  if (!S) return;
  const root = actor.root, p = root.position, fade = Math.max(0, actor.fade ?? 1), near = (actor.dist ?? 0) < 60, lively = (actor.dist ?? 0) < 34 || S.tier === 'boss';
  S.t += dt;
  S.trim?.(actor.dist);
  // Speed and turn rate from what the root actually did.
  if (dt > 0) {
    const vx = (p.x - S.px) / dt, vz = (p.z - S.pz) / dt; let dy = root.rotation.y - S.ry; if (dy > Math.PI) dy -= 2 * Math.PI; else if (dy < -Math.PI) dy += 2 * Math.PI;
    S.speed += (Math.min(30, Math.hypot(vx, vz)) - S.speed) * Math.min(1, dt * 6); S.yawVel += (Math.max(-6, Math.min(6, dy / dt)) - S.yawVel) * Math.min(1, dt * 6);
    S.px = p.x; S.pz = p.z; S.ry = root.rotation.y; actor.speedEst = S.speed;
  }
  // `sc` from the sim can arrive after spawn (Wardens, Heralds).
  const want = sizeOf(actor, S.creature, S.tier);
  if (Math.abs(want - S.scale) > 1e-3) { S.scale = want; root.scale.setScalar(want); }
  // Materialise, phase growth, death collapse.
  S.appear = Math.min(1, S.appear + dt / (S.life ? 1.7 : .7));
  const dead = actor.alive === false;
  if (dead && S.tier === 'boss') S.down = Math.min(1, S.down + dt / (S.life ? S.fall : 1.6));
  else if (S.down > 0) { S.down = 0; S.appear = 0; if (S.life) S.life.uForm.value.set(1, 1, 1); }
  const a = S.appear, over = a < 1 ? 1 + .22 * Math.sin(a * Math.PI) : 1;
  for (let i = 0; i < 4; i++) {
    let to = S.growTo[i] * (i === 0 ? a * over : 1);
    if (S.down > 0 && !S.life) to *= i === 0 ? 1 - S.down * S.down : Math.max(0, 1 - S.down * 3);
    S.grow[i] += (to - S.grow[i]) * Math.min(1, dt * (to > S.grow[i] ? 3.2 : 5.5));
  }
  S.flash = Math.max(0, S.flash - dt / .9);
  if (S.stage) bossStage(S, actor, dt, env);
  // Strike in flight.
  const act = S.act, K = S.strike;
  if (K) {
    const el = now - K.t0, graph = S.body.animator;
    if (!K.started && el >= K.plan.delay) { K.started = true; graph.playAnim?.(K.move.clip, { speed: K.plan.speed, time: K.plan.time, blend: Math.min(.16, Math.max(.05, K.wind * .2)) }); }
    if (K.started && !K.landed && el >= K.wind) { K.landed = true; const top = graph.slots?.at(-1); if (top && top.name === K.move.clip) top.speed = 1; if (K.move.danger >= 2 && K.boss) env.bus?.emit('camera:shake', { strength: .22, duration: .25 }); }
    const b = beats(el, K.wind);
    act.act = K.move.act; act.gather = b.gather; act.release = b.release; act.charge = chargeAt(el, K.wind); act.gain = K.gain;
    if (b.done || dead) { S.strike = null; act.gather = act.release = act.charge = 0; }
  }
  // Non-boss kits have private surface uniforms. Feed them the same strike
  // envelope as the actor's eyes, including on Low. Calm keeps the colour cue.
  for (const kit of S.kits) {
    const wind = env.calm ? 0 : act.charge;
    kit.uniforms.bristle.value = wind;
    kit.uniforms.time.value = S.t;
    kit.uniforms.life.uStrikePulse.value = wind;
    kit.uniforms.life.uStrikeGain.value = env.flashScale ?? 1;
    kit.uniforms.life.uCalm.value = env.calm ? 1 : 0;
    if (!S.life) kit.uniforms.life.uCharge.value = act.charge;
  }
  if (S.motion) S.motion.glow = Math.min(1.2, .3 * S.phase + (S.enraged ? .3 : 0) + S.flash * 1.4 + (S.down > 0 ? (1 - S.down) * 1.2 : 0));
  // Breath gathering in the throat.
  if (S.strike?.move.throat && lively) {
    if (!S.throat) { const head = S.rig?.skeleton.bones.find((b) => b.name === (HEAD[S.arch] ?? 'head')); if (head) { S.throat = throatLight(S.glow); head.add(S.throat); S.throat.scale.setScalar(.05 * (S.rig.unit ?? 1)); S.throat.position.set(0, 0, .06 * (S.rig.unit ?? 1)); } }
    if (S.throat) { const u = S.throat.material.uniforms; S.throat.visible = true; u.uOpacity.value = Math.min(.7, act.charge) * fade; u.uPulse.value = .4 * act.charge + .08 * Math.sin(S.t * 40); }
  } else if (S.throat) S.throat.visible = false;
  // Flight.
  const F = S.flight;
  if (F) {
    const ground = env.groundAt ? env.groundAt(p.x, p.z) : 0;
    stepFlight(F, { air: actor.air, y: p.y, ground, speed: S.speed, yawVel: S.yawVel, slow: S.tier === 'boss' }, dt);
    if (!F.hover) {
      const sh = altitudeShadow(F.alt);
      if (sh.opacity > .01 && near && env.scene) {
        if (!S.blob) { S.blob = altitudeBlob(); env.scene.add(S.blob); }
        const r = Math.max(.5, (S.creature.radius ?? .6) * 1.5) * sh.spread * (TIER_SCALE[S.tier] ?? 1);
        S.blob.visible = actor.visible !== false; S.blob.position.set(p.x, ground + .06, p.z); S.blob.scale.set(r, 1, r * 1.25); S.blob.rotation.y = root.rotation.y;
        S.blob.material.uniforms.uOpacity.value = sh.opacity * fade;
      } else if (S.blob) S.blob.visible = false;
    }
  }
  // Rank ring.
  if (S.ring) {
    const u = S.ring.material.uniforms, r = Math.max(.6, (S.creature.radius ?? .6) / Math.max(.2, S.creature.scale ?? 1)) * S.ringK;
    S.ring.visible = near && !dead; S.ring.scale.set(r, 1, r);
    u.uTime.value = S.t * (env.calm ? .25 : 1 + S.phase);
    u.uPhase.value = S.enraged ? 2 : S.phase;
    u.uHeat.value = S.life ? S.life.uHeat.value : Math.min(1, act.charge * .7 + S.flash * .6);
    u.uCalm.value = env.calm ? 1 : 0;
    u.uOpacity.value = (.5 + .16 * S.phase + .3 * act.charge + .4 * S.flash) * fade;
    S.ring.position.y = (.04 - (F && !F.hover ? Math.max(0, F.alt) : 0)) / S.scale;
  }
  if (S.life) live(S, actor, dt, dead, fade, env);
  // Affixes.
  syncAffixes(S, actor, lively && !dead);
  for (const v of S.affixes.values()) v.update(env.calm ? S.t * .15 : S.t, actor, v.kind === 'beam' ? env.linkPartner?.(actor) : null);
}

/** One set of uniforms lights, burns in and takes apart a boss's body and everything it wears. */
function live(S, actor, dt, dead, fade, env) {
  const L = S.life, d = S.down, sc = S.scale, tall = (S.body.height ?? 2) * sc, flash = env.flashScale ?? 1;
  S.heat += (Math.min(1, S.phase * .42 + (S.enraged ? .25 : 0)) - S.heat) * Math.min(1, dt * 1.6);
  const last = d > 0 ? Math.min(1, d * 5) * (1 - Math.max(0, d - .75) * 3) : 0;   // everything it had goes up at once
  L.uClock.value = S.t; L.uCalm.value = env.calm ? 1 : 0; L.uHeat.value = Math.max(S.heat, last * 1.3); L.uCharge.value = Math.max(Math.min(1, S.act.charge * S.act.gain), last); L.uFlash.value = S.flash * .8 * flash;
  L.uFoot.value.copy(actor.root.position); L.uTall.value = tall; L.uWell.value.copy(actor.root.position);
  if (dead) {
    const k = Math.max(0, Math.min(1, (d - .24) / .7)), e = k * k * (3 - 2 * k), f = S.style.form; L.uCut.value = S.style.fall; L.uLife.value = 1 - e;
    if (f[1] < .1) L.uWell.value.y += tall * .5;   // crushed to a point in the air, not into the floor
    const q = env.calm ? 0 : Math.max(0, Math.min(1, (d - .1) / .8)) ** 2; L.uForm.value.set(1 + (f[0] - 1) * q, 1 + (f[1] - 1) * q, 1 + (f[2] - 1) * q);
  } else { L.uCut.value = S.style.rise; L.uLife.value = S.appear; }
  S.show?.update(dt, fade, flash, env.groundAt);
}

// Boss beats are staged over a second or two; each entry of a stage runs once when its time comes.
const DUR = { wave: 1.6, column: 1.9 };
const due = (G, now, t) => G.t <= t && now > t;
function throwArmour(S, root, calm, force) {
  if (!S.show || !S.shed?.length || calm) return;
  S.show.throwOff(S.shed, S.rig.skeleton, S.rig.source.bindMatrix, root, .1 * S.rig.unit * S.scale, force);
}
function bossStage(S, actor, dt, env) {
  const G = S.stage, t1 = G.t + dt, show = S.show, root = actor.root, size = (S.body.height ?? 2) * S.scale, girth = Math.max(1.2, (S.creature.radius ?? 1) * 1.5), calm = !!env.calm;
  if (G.op === 'intro') {
    if (due(G, t1, 0)) { S.grow[0] = Math.min(S.grow[0], .3); S.grow[1] = 0; if (!calm) show?.pillar(root, girth, size * 1.35, 2, .8); }
    if (due(G, t1, .35)) { S.growTo[0] = 1; show?.shock(root, girth * 4.5, env.groundAt, DUR.wave, .8); if (!calm) show?.burst(root, size, 2.6, .9); }
    if (t1 > 2.4) S.stage = null;
  } else if (G.op === 'phase') {
    // The old armour goes first, then the light, then what was under it.
    if (due(G, t1, 0)) { S.growTo[2] = Math.min(S.growTo[2], S.grow[2]); S.growTo[3] = S.grow[3]; if (S.grow[1] > .2) { throwArmour(S, root, calm, 1); S.grow[1] = .02; } show?.shock(root, girth * 6, env.groundAt, DUR.wave, 1); }
    if (due(G, t1, .18) && !calm) { show?.pillar(root, girth * 1.1, size * 1.5, DUR.column, 1); show?.burst(root, size * 1.15, 2.4, 1, S.style?.motes === 3 ? 3 : 0); }
    if (due(G, t1, .42)) { applyPhase(S, S.phase); S.flash = Math.max(S.flash, .8); }
    if (t1 > 2.4) S.stage = null;
  } else if (G.op === 'enrage') {
    if (due(G, t1, 0)) show?.shock(root, girth * 5, env.groundAt, 1.2, 1); if (due(G, t1, .1) && !calm) show?.burst(root, size, 1.8, 1, 1); if (t1 > 2) S.stage = null;
  } else if (G.op === 'down') {
    if (due(G, t1, .05)) { throwArmour(S, root, calm, .7); show?.shock(root, girth * 4, env.groundAt, 1.3, .8); }
    if (due(G, t1, 1.1) && !calm) show?.burst(root, size, 3.2, 1);
    if (due(G, t1, 1.9)) { if (!calm) show?.pillar(root, girth * 1.2, size * 1.9, 2.5, 1.1); S.flash = 1; show?.shock(root, girth * 7, env.groundAt, 2.2, 1.1); env.bus?.emit('camera:shake', { strength: .4, duration: .7 }); }
    if (t1 > 5) S.stage = null;
  }
  G.t = t1;
}

function syncAffixes(S, actor, show) {
  // A boss behind its wards wears the same shell as a shielded creature.
  const own = show && Array.isArray(actor.afx) ? actor.afx : null, list = show && actor.shielded ? ['shielded', ...(own ?? []).filter((id) => id !== 'shielded')] : own;
  if (!list?.length) { if (S.affixes.size) { for (const v of S.affixes.values()) v.release(); S.affixes.clear(); } return; }
  if (S.affixes.size === Math.min(list.length, S.low ? 1 : 3) && [...S.affixes.keys()].every((id) => list.includes(id))) return;
  for (const [id, v] of S.affixes) if (!list.includes(id)) { v.release(); S.affixes.delete(id); }
  const max = S.low ? 1 : 3, sc = S.scale || 1;
  for (const id of list) { if (S.affixes.size >= max) break; if (!S.affixes.has(id)) { S.affixes.set(id, affixVisual(id, actor.root, { r: Math.max(S.body.radius ?? .5, (S.body.height ?? 1.8) * .34), h: S.body.height ?? 1.8 }, S.glow)); S.draws++; } }
}

/**
 * A mob's `cast`. Performs `move` so that its contact frame is on screen `wind` seconds after the event.
 * Returns false when the actor has no creature state (the caller plays the plain attack, as before).
 */
export function beginStrike(actor, event, now, env, target = null) {
  const S = states.get(actor), graph = actor.body?.animator;
  if (!S || !graph?.playAnim || actor.alive === false) return false;
  const move = moveOf(event, S.arch);
  // Only the old phase cast (no `as`) is a change of form: scripted bosses send `boss` events, and their `as: 'phase'` is a blink.
  if (move.id === 'phase' && !event.as) { bossEvent(actor, { op: 'phase', phase: event.phase ?? S.phase + 2 }, env, now); return true; }
  if (move.id === 'roar' && !(move.wind > 0)) { bossEvent(actor, { op: 'intro' }, env, now); return true; }
  const clip = graph.clips?.get?.(move.clip) ?? graph.clips?.get?.('attack'), dur = clip?.duration ?? 1;
  const contact = dur * (move.clip === 'roar' ? ROAR_PEAK : S.motion?.contact ?? .4);
  const plan = strikePlan(move.wind, contact, dur), wind = move.wind > 0 ? move.wind : contact;
  const boss = S.tier === 'boss' || !!S.rank;
  S.strike = { t0: now, wind, move, plan, started: plan.delay <= 0, landed: false, boss, gain: chargeGain(move.danger, boss) };
  actor.strikeUntil = now + plan.delay + (contact - plan.time) / plan.speed + .2;
  actor.lastActionAt = now;
  // Its whole weight, on top of the take: every creature shares one attack clip per body, and a clip alone reads as a twitch.
  actor._form = { t: 0, creature: true, kind: move.act, contact: wind, dur: wind + Math.max(.45, (dur - contact) * .8), hand: (S.hand = -(S.hand ?? -1)), gain: boss ? 1.25 : .8 + .15 * move.danger };
  if (move.danger > 0 && move.wind >= .5) env.brew?.(S.element, actor, move.wind, boss);
  if (plan.delay <= 0) graph.playAnim(move.clip, { speed: plan.speed, time: plan.time });
  if (move.lunge > 0) {
    const t = target?.position ?? event.aim ?? null, p = actor.root.position;
    const gap = t && Number.isFinite(t.x) ? Math.hypot(t.x - p.x, t.z - p.z) : Infinity;
    const reach = (actor.radius ?? .4) + (target?.radius ?? .45) * (target?.root?.scale?.x || 1) + .15;
    let dist = lungeDistance('attack', gap, reach) * Math.min(1.6, move.lunge);
    if (move.lunge > 1.5) dist = Number.isFinite(gap) ? Math.min(8, Math.max(dist, gap - reach)) : dist * 2;
    startLunge(actor, dist, wind, wind + Math.max(.25, dur - contact));
  }
  return true;
}
/** Is a strike performance holding the body? actors.js ignores a snapshot's plain 'attack' while it is. */
export const striking = (actor, now) => now < (actor.strikeUntil ?? 0);

/** Boss beats. e: { op: intro|phase|enrage|break|reset|down, phase, phases }; `phase` counts from 1, as the simulation sends it. */
export function bossEvent(actor, e, env, now = 0) {
  const S = states.get(actor); if (!S) return false;
  const graph = actor.body?.animator, bus = env?.bus;
  const roar = () => { if (actor.alive === false) return; graph?.playAnim?.('roar', { blend: .14 }); const d = graph?.clips?.get?.('roar')?.duration ?? 2, w = d * ROAR_PEAK;
    S.strike = { t0: now, wind: w, move: { ...MOVES.roar, id: 'roar', wind: w }, plan: { delay: 0, speed: 1, time: 0 }, started: true, landed: false, boss: true, gain: 1.6 }; actor.strikeUntil = now + d * .8; };
  // Stop the entire performance. Leaving the held pose behind on a stagger
  // locks the jaw and keeps the body charged until the next cast.
  if (e.op === 'break' || e.op === 'reset' || e.op === 'down') {
    S.strike = null;
    actor.strikeUntil = 0;
    S.act.gather = S.act.release = S.act.charge = 0;
  }
  if (S.life && ['intro', 'phase', 'enrage', 'down'].includes(e.op) && !(e.op === 'phase' && Math.max(0, Math.min(2, Number.isFinite(e.phase) ? e.phase - 1 : S.phase + 1)) === S.phase)) S.stage = { op: e.op, t: 0 };
  if (e.op === 'intro') { roar(); S.flash = 1; bus?.emit('camera:shake', { strength: .3, duration: .7 }); bus?.emit('camera:kick', { strength: .25, fov: 2.5, dir: { x: 0, z: 0 } }); }
  else if (e.op === 'phase') {
    const next = Math.max(0, Math.min(2, Number.isFinite(e.phase) ? e.phase - 1 : S.phase + 1));
    if (next !== S.phase) { applyPhase(S, next); roar(); S.flash = 1; bus?.emit('camera:shake', { strength: .42, duration: .8 }); }
  } else if (e.op === 'enrage') { S.enraged = true; S.flash = 1; roar(); bus?.emit('camera:shake', { strength: .35, duration: .6 }); }
  else if (e.op === 'shield') actor.shielded = !!e.on;   // its wards stand, or the last one just fell
  else if (e.op === 'reset') { S.enraged = false; actor.shielded = false; applyPhase(S, 0); }   // it gave up the chase and healed: back to its first form
  else if (e.op === 'break') { S.flash = 1; bus?.emit('camera:shake', { strength: .3, duration: .4 }); }
  else if (e.op === 'down') { S.flash = 1; actor.shielded = false; bus?.emit('camera:shake', { strength: .55, duration: 1.1 }); }
  return true;
}

/** For tests and the QA stage. */
export const stateOf = (actor) => states.get(actor) ?? null;
