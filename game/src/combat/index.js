import { combatFloor } from './surface.js';
// Combat — targeting, casting, feedback. init(ctx) → { hotbar, target, setTarget, cast, cooldowns, castBar }.
// Client-side prediction: cooldown/mana pre-checks against the latest `net:you`, local anticipation VFX and
// animation the instant a slot is pressed, then `{t:'cast'}` to the server. Server events resolve visuals
// for everyone else (cast/hit/heal/status/death/interrupt/fail). See game/CONTRACTS.md.
import { Vector3, Vector2, Raycaster, Color } from 'three';
import { hotbarFor, ABILITY_BY_ID } from '@shared/abilities.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { HitFlashes, StatusVisuals } from './feedback.js';
import { createStrikeWarnings } from './strike-warning.js';
import { createArenas } from './arenas.js';
import { ActionBuffer, PRESS_BUFFER_MS, ContactGate, reconcileCooldown } from './timing.js';
import { replaceHotbar } from './loadout.js';
import { gameplayInputAllowed, readCombatActions } from './input-actions.js';
import { SHOT, basicFor, strikeClips } from '@shared/signatures.js';
import { assessLock, compareLocks, lockReach } from './targeting.js';
import { createContacts } from './matrix-contact.js';
import { createJuice } from './juice.js';

const ELEMENT_FLASH = {
  fire: '#ff8a3c', frost: '#bfefff', storm: '#cfe0ff', water: '#8fe6ff', earth: '#ffd7a0', wind: '#e6fbff', nature: '#c8ff9a', poison: '#b6ff3d',
  light: '#fff4c0', cosmic: '#d8b8ff', shadow: '#b48cff', blood: '#ff5a6a', arcane: '#e0a8ff', time: '#ffe0a0', tech: '#a8f0ff',
};
const STEP_IN = 1.5; // metres a basic melee strike may close by itself
const isTouch = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;


export async function init(ctx) {
  const nowMs = () => ctx.gameplayNow?.() ?? performance.now();
  const state = {
    hotbar: [], target: null, cooldowns: {}, castBar: null, gcdUntil: 0,
    you: null, character: ctx.character ?? null, combo: 0,
  };
  const flashes = new HitFlashes();
  const contacts = createContacts(ctx);
  const statuses = new StatusVisuals(ctx);
  const localCasts = new Map(); // slot -> {t, handle, ability}
  const remoteFx = new Map(); // `${src}|${slot}` -> t  (to skip release echoes)
  const recentFxBySrc = new Map(); // src -> t (a cast effect already showed an impact)
  const lastImpactAt = new Map(); // dst -> t
  let toastAt = -Infinity;
  const actionBuffer = new ActionBuffer(PRESS_BUFFER_MS);
  let release = null, nextHeldScan = 0, stepIn = null;
  let pruneAt = 0;
  const cancelRelease = () => { release = null; };
  const sendStep = () => { const s = stepIn; stepIn = null; if (!s) return; state.cooldowns[s.slot] = nowMs() + s.cd; localCasts.get(s.slot).t = nowMs(); s.go(); };
  function finishRelease() {
    const pending = release;
    release = null;
    if (!pending || pending.actor !== player() || pending.actor.alive === false) return;
    const { actor, ab, slot } = pending;
    try {
      actor.playAnim?.(ab.shape === 'zone' ? 'cast_aoe' : 'cast_release', { ability: ab, slot, ultimate: slot === 5 });
    } catch (err) { console.warn('[combat] release animation', err); }
  }
  ctx.scene.onDisposeObservable?.addOnce(() => { cancelRelease(); actionBuffer.clear(); });

  const bus = ctx.bus;
  bus.on('game:paused', ({ paused }) => { if (paused) actionBuffer.clear(); });
  const actors = () => ctx.actors;
  const player = () => ctx.actors?.player ?? null;
  const selfId = () => ctx.net?.selfId ?? player()?.id ?? null;
  const isSelf = (id) => id != null && (id === selfId() || id === player()?.id);
  const actorOf = (id) => { try { return id == null ? null : (isSelf(id) ? player() : ctx.actors?.get?.(id)) ?? null; } catch { return null; } };
  const gate = new ContactGate((id) => isSelf(id));
  const passOn = (e) => bus.emit('net:ev', e);
  ctx.holdBlow = (e) => gate.hold(e, nowMs());
  ctx.awaitsBlow = (id) => gate.awaits(id);
  const elementOfActor = (a) => (a?.element ?? OATH_BY_ID[a?.oath]?.element ?? null);
  const groundY = (x, z, fallback = 0) => { try { const h = combatFloor(ctx.world, x, z, fallback); return Number.isFinite(h) ? h : fallback; } catch { return fallback; } };
  const warnings = createStrikeWarnings(ctx, groundY);
  let juice = null;
  try { juice = createJuice(ctx, { isSelf, actorOf, elementOfActor }); ctx.juice = juice; } catch (err) { console.warn('[combat] juice', err); }
  const toast = (text) => { const t = nowMs(); if (t - toastAt < 900) return; toastAt = t; try { ctx.ui?.toast?.(text, 'warn'); } catch { /* ui optional */ } };

  function setHotbar(character, selectedIds, authoritative) {
    if (!character && !authoritative) return false;
    if (character) state.character = character;
    try {
      const next = authoritative ?? hotbarFor(character.oath, character.cls, selectedIds);
      if (!replaceHotbar(state.hotbar, next)) return false;
      // The server confirmed a different kit. Retire only the old kit's prediction;
      // repeated snapshots of the same kit must never interrupt a cast.
      cancelRelease(); actionBuffer.clear();
      for (const entry of localCasts.values()) entry.handle?.stop?.();
      localCasts.clear(); state.castBar = null; state.gcdUntil = 0; state.combo = 0;
      for (let slot = 0; slot < 6; slot++) {
        state.cooldowns[slot] = 0;
        bus.emit('combat:cooldown', { slot, until: 0, duration: 0 });
      }
      bus.emit('combat:hotbar', { hotbar: state.hotbar, loadout: state.hotbar.slice(1).map((ab) => ab.id) });
      return true;
    } catch (err) { console.warn('[combat] hotbar', err); return false; }
  }
  setHotbar(ctx.character);

  // ------------------------------------------------------------------------------------------ targeting
  function setTarget(id) {
    const v = id ?? null;
    if (v === state.target) return;
    state.target = v;
    try { ctx.net?.send?.({ t: 'target', id: v }); } catch { /* offline stub */ }
    bus.emit('combat:target', { id: v });
  }
  function targetActor() {
    const a = actorOf(state.target);
    if (!a || a.alive === false) return null;
    return a;
  }
  // PvP: hostile players (both flagged / war zone, or the live duel opponent) are valid enemies; friendlies never are.
  const canAttackPlayer = (a) => { try { return !!ctx.net?.canAttack?.(a.id); } catch { return false; } };
  const isEnemy = (a) => !!a && a !== player() && a.alive !== false && (a.kind === 'mob' ? !isFriendlyPet(a) : a.kind === 'player' && canAttackPlayer(a));
  const isFriendlyPet = (a) => { const own = ctx.net?.entities?.get?.(a.id)?.own; return own != null && (isSelf(own) || !ctx.net?.canAttack?.(own)); };
  function findEnemy(maxDist, minFacing = -1, ability = null, cycle = false) {
    const p = player(); if (!p) return null;
    const forward = camForward();
    let best = null;
    const list = cycle ? [] : null;
    ctx.actors?.forEach?.((actor) => {
      if (!isEnemy(actor)) return;
      const reach = ability ? lockReach(ability, actor) : maxDist;
      const candidate = assessLock(ctx, p.position, actor, reach, forward, minFacing);
      if (!candidate) return;
      if (cycle) list.push(candidate);
      else if (!best || compareLocks(candidate, best) < 0) best = candidate;
    });
    if (!cycle) return best?.actor ?? null;
    if (!list.length) return null;
    list.sort(compareLocks);
    const current = list.findIndex(e => e.actor.id === state.target);
    return list[(current + 1) % list.length].actor;
  }
  function nearestEnemy(maxDist = 40) { return findEnemy(maxDist); }
  function cycleTarget() { setTarget(findEnemy(40, -1, null, true)?.id ?? null); }
  function clickPick() {
    if (ctx.input?.state?.pointerLocked) return;
    const sc = ctx.scene; let a = null;
    try { a = ctx.actors?.pick?.(sc.pointerX, sc.pointerY) ?? null; } catch { a = null; }
    if (a && a !== player()) setTarget(a.id);
  }

  // ------------------------------------------------------------------------------------------ aiming
  function camForward() {
    const cam = ctx.actors?.camera ?? ctx.camera;
    let d = null;
    try { d = cam?.getWorldDirection?.(new Vector3()); } catch { d = null; }
    if (!d) { const p = player(); const ry = p?.root?.rotation?.y ?? 0; d = new Vector3(Math.sin(ry), 0, Math.cos(ry)); }
    d.y = 0; if (d.lengthSq() < 1e-6) d.set(0, 0, 1); return d.normalize();
  }
  /** Ground point under the screen-centre (pointer locked) / mouse reticle, clamped to range. */
  function reticle(range) {
    const p = player(); const pos = p.position;
    const cam = ctx.actors?.camera ?? ctx.camera;
    if (!cam || isTouch() || ctx.input?.device === 'gamepad' || ctx.input?.device === 'touch') return pos.clone().add(camForward().multiplyScalar(Math.min(range, 8)));
    try {
      const sc = ctx.scene; const locked = ctx.input?.state?.pointerLocked;
      const rect = ctx.canvas.getBoundingClientRect();
      const x = locked ? rect.width / 2 : sc.pointerX - (rect.left ?? 0);
      const y = locked ? rect.height * 0.45 : sc.pointerY - (rect.top ?? 0);
      if (![x, y].every(Number.isFinite)) return pos.clone().add(camForward().multiplyScalar(Math.min(range, 8)));
      const raycaster = new Raycaster();
      raycaster.setFromCamera(new Vector2(x / rect.width * 2 - 1, 1 - y / rect.height * 2), cam);
      const ray = raycaster.ray;
      if (ray.direction.y < -0.02) {
        let t = (pos.y - ray.origin.y) / ray.direction.y; // plane at player height, then refine on terrain
        for (let k = 0; k < 3; k++) { const q = ray.origin.clone().add(ray.direction.clone().multiplyScalar(t)); const gy = groundY(q.x, q.z, pos.y); t = (gy - ray.origin.y) / ray.direction.y; }
        const hit = ray.origin.clone().add(ray.direction.clone().multiplyScalar(t)); const off = hit.clone().sub(pos); off.y = 0;
        // The last canvas point before clicking the action bar can project
        // behind the hero. Keep ungrounded, off-camera gestures in front.
        if (t < cam.near || off.dot(camForward()) < -.5) {
          return pos.clone().add(camForward().multiplyScalar(Math.min(range, 8)));
        }
        const d = off.length(); if (d > range) off.multiplyScalar(range / d);
        return pos.clone().add(off);
      }
    } catch { /* fall through */ }
    return pos.clone().add(camForward().multiplyScalar(Math.min(range, 8)));
  }
  function computeAim(ab, tgt) {
    const p = player(); const pos = p.position; const range = ab.range ?? 12;
    let dir; let aim;
    if (ab.shape === 'self' || ab.shape === 'summon') { dir = tgt ? tgt.position.clone().sub(pos) : camForward(); aim = pos.clone(); }
    else if (ab.shape === 'zone') {
      // Clamp the projected effect to the same cast center the authority uses.
      aim = tgt ? tgt.position.clone() : reticle(range);
      const offset = aim.clone().sub(pos); offset.y = 0;
      if (offset.lengthSq() > range * range) aim.copy(pos).add(offset.setLength(range));
      dir = aim.clone().sub(pos);
    } else { // line / melee / projectile
      if (tgt) { dir = tgt.position.clone().sub(pos); aim = tgt.position.clone(); } else { dir = camForward(); aim = pos.clone().add(dir.clone().multiplyScalar(range)); }
    }
    dir.y = 0; if (dir.lengthSq() < 1e-6) dir = camForward(); dir.normalize();
    aim.y = groundY(aim.x, aim.z, aim.y);
    return { dir, aim };
  }

  // ------------------------------------------------------------------------------------------ casting
  function manaOk(ab) { const mp = state.you?.mp; return !(Number.isFinite(mp) && mp < (ab.mana ?? 0)); }

  function cast(slot, repeat = false) {
    if (!gameplayInputAllowed(ctx.input)) return false;
    try {
      let ab = state.hotbar[slot]; const p = player();
      if (!ab || !p || p.alive === false) return false;
      const now = nowMs();
      if (state.castBar && now < state.castBar.end) return false;
      if (release && now >= release.due) finishRelease();
      if ((state.cooldowns[slot] ?? 0) > now + 50) { if (slot > 0) toast(`${ab.name} is not ready yet.`); return false; }
      if (slot > 0 && state.gcdUntil > now + 40) return false;
      if (!manaOk(ab)) { if (!repeat) toast('Not enough mana.'); return false; }
      let tgt = targetActor();
      if (tgt && !isEnemy(tgt)) tgt = null; // friendly players, neutral NPCs and allied pets are never attacked
      if (ab.shape !== 'self' && ab.shape !== 'summon') {
        const locked = tgt;
        let near = 0; // a blade that falls just short is carried in by a step (controller.stepIn)
        if (slot === 0 && ab.shape === 'melee' && p.controller?.canStepIn?.()) near = STEP_IN;
        if (tgt && !assessLock(ctx, p.position, tgt, lockReach(ab, tgt) + near, camForward())) tgt = null;
        if (!tgt) {
          const melee = ab.shape === 'melee';
          const cone = melee ? -1 : ctx.input?.state?.pointerLocked ? .94 : .35;
          // Keep free aiming available. Only an explicit lock gets the projectile
          // travel allowance. Never let held attacks drain resources into empty air.
          tgt = findEnemy(ab.range ?? 10, cone, melee ? ab : null);
          if (!tgt && near) { // nobody in reach: someone a step away, in front of the camera
            const ahead = findEnemy((ab.range ?? 3) + STEP_IN + 1, .5);
            if (ahead && assessLock(ctx, p.position, ahead, lockReach(ab, ahead) + near, camForward())) tgt = ahead;
          }
          // Out of a blade's reach is not out of the fight: the same press throws the Oath's own shot (shared/signatures.js).
          if (!tgt && slot === 0 && melee && basicFor(ab, p.oath, SHOT.range) !== ab) {
            const reach = SHOT.range - 1;
            if (locked && assessLock(ctx, p.position, locked, reach, camForward())) tgt = locked;
            else if (!locked) tgt = findEnemy(reach, ctx.input?.state?.pointerLocked ? .8 : .35);
          }
          if (tgt) setTarget(tgt.id);
          else if (locked || repeat) {
            if (locked && !repeat) {
              const gap = Math.hypot(locked.position.x - p.position.x, locked.position.z - p.position.z) - lockReach(ab, locked);
              toast(gap > 0 ? 'Move ' + Math.ceil(gap) + ' m closer.' : 'Find a clear line of sight.');
            }
            return false;
          }
        }
      }
      if (slot === 0) {
        // The Oath's strike at arm's length, its shot past it. A step the hero can take still counts as arm's length.
        const gap = tgt ? Math.hypot(tgt.position.x - p.position.x, tgt.position.z - p.position.z) : NaN, body = tgt ? lockReach({ shape: 'melee', range: 0 }, tgt) - .8 : .5;
        const step = ab.shape === 'melee' && p.controller?.canStepIn?.() ? STEP_IN : 0;
        ab = basicFor(ab, p.oath, gap - step, body);
        const clips = ab.shape === 'melee' && ab.form !== 'deploy' ? strikeClips(p.oath, ab.cooldown) : null; if (clips) ab = { ...ab, clips };
      }
      const { dir, aim } = computeAim(ab, tgt);
      try { p.faceToward?.(aim.x + dir.x * 0.01, aim.z + dir.z * 0.01, 0.6); } catch { /* optional */ }
      const castTime = ab.castTime ?? 0;
      // animation
      let anim;
      // arsenal-client: a weapon class names its own clip chain; the actor steps through it (anim-moves selectMove)
      if (ab.kind === 'basic') anim = ab.clips?.length ? ab.clips[state.combo++ % ab.clips.length] : ab.shape === 'melee' ? `attack_${(state.combo++ % 3) + 1}` : 'cast_release';
      else if (castTime >= 0.4) anim = 'cast_channel';
      else anim = ab.shape === 'zone' ? 'cast_aoe' : 'cast_release';
      try { p.playAnim?.(anim, { speed: 1, ability: ab, slot, ultimate: slot === 5, target: tgt ?? aim }); p.lastActionAt = now / 1000; } catch { /* optional */ }
      cancelRelease();
      // Gameplay time freezes with the local realm. A pause must not consume a release.
      if (castTime >= 0.4) release = { actor: p, ab, slot, due: now + castTime * 1000 };
      // visuals
      const element = ab.element ?? elementOfActor(p) ?? OATH_BY_ID[state.character?.oath]?.element ?? 'arcane';
      const ult = slot === 5;
      const chain = [];
      if (ab.id === 'collective/chain') { try { ctx.actors?.forEach?.((a) => { if (a !== p && a !== tgt && isEnemy(a) && tgt && a.position.distanceTo(tgt.position) < 7.5 && chain.length < 5) chain.push(a); }); } catch { /* ignore */ } }
      const tpos = tgt && ab.shape !== 'zone' ? tgt.position.clone() : aim.clone();
      // A missing art asset or unsupported shader must never swallow gameplay.
      const visual = { caster: p, target: tpos, targetActor: tgt, dir: { x: dir.x, z: dir.z }, castTime, element, local: true, shake: true, ultimate: ult, combo: state.combo, chain };
      let handle;
      try { handle = ctx.vfx?.castEffect?.(ab, visual); }
      catch (error) { console.warn('[combat] cast presentation', ab.id, error); }
      // network
      const go = () => { try { ctx.net?.send?.({ t: 'cast', slot, target: tgt?.id ?? null, aim: { x: +aim.x.toFixed(2), y: +aim.y.toFixed(2), z: +aim.z.toFixed(2) }, dir: { x: +dir.x.toFixed(3), z: +dir.z.toFixed(3) }, to: ctx.actors?.player?.controller?.castMoveTo?.(ab, aim, dir) /* motion: where walls let a blink or dash end */ }); } catch (err) { console.warn('[combat] send', err); } };
      const reach = tgt && ab.shape === 'melee' ? lockReach(ab, tgt) - .3 : Infinity;
      const short = reach < Infinity ? Math.hypot(tgt.position.x - p.position.x, tgt.position.z - p.position.z) - reach : 0;
      if (slot === 0 && short > .3 && p.controller?.stepIn?.(tgt.position.x, tgt.position.z, short)) {
        // The body leaves the ground this frame; the sim hears the swing once the step has closed the gap.
        stepIn = { slot, go, tgt, reach, cd: Math.max(0, ab.cooldown ?? 0) * 1000, due: now + 200 };
      } else go();
      if (slot === 0 && ab.shape === 'melee') gate.swing(now, (p.strikeContact ?? 0) * 1000);
      localCasts.set(slot, { t: now, handle, ability: ab.id });
      recentFxBySrc.set(selfId(), now);
      // cooldowns / cast bar
      const cd = Math.max(0, ab.cooldown ?? 0);
      state.cooldowns[slot] = now + cd * 1000;
      if (slot > 0) state.gcdUntil = now + 400;
      bus.emit('combat:cooldown', { slot, until: state.cooldowns[slot], duration: cd, total: cd });
      if (castTime > 0.05) state.castBar = { slot, name: ab.name, ability: ab.id, start: now, end: now + castTime * 1000, duration: castTime };
      bus.emit('combat:cast', { slot, castTime, name: ab.name, ability: ab.id, element });
      return true;
    } catch (err) { console.warn('[combat] cast failed', err); return false; }
  }

  function readyAt(slot) {
    return Math.max(state.cooldowns[slot] ?? 0, slot > 0 ? state.gcdUntil : 0, state.castBar?.end ?? 0);
  }
  // A single deliberate press just before recovery completes should not disappear.
  function requestCast(slot) {
    if (!gameplayInputAllowed(ctx.input)) { actionBuffer.clear(); return false; }
    if (slot === 0 && ctx.prowess?.tryFinish?.()) return true; // an attack press on a broken foe finishes it
    const now = nowMs(), remaining = readyAt(slot) - now;
    if (remaining > 0 && remaining <= actionBuffer.windowMs && player()?.alive !== false) {
      actionBuffer.push(slot, now, remaining); return false;
    }
    actionBuffer.clear();
    return cast(slot);
  }

  // ------------------------------------------------------------------------------------------ server events
  function onYou(you) {
    if (!you) return;
    state.you = you;
    const character = state.character ?? ctx.character;
    if (Array.isArray(you.hotbar) && you.hotbar.length === 6 && you.hotbar.every((ab) => ab?.id)) {
      setHotbar(character, you.loadout, you.hotbar);
    } else if (Array.isArray(you.loadout) && character) {
      setHotbar(character, you.loadout);
    }
    if (Array.isArray(you.cooldowns) && ctx.net?.serverTime) {
      let st = 0; try { st = ctx.net.serverTime(); } catch { st = 0; }
      const now = nowMs();
      you.cooldowns.forEach((c, slot) => {
        const prediction = localCasts.get(slot);
        const pending = prediction && !prediction.confirmed && now - prediction.t < 1500;
        const until = reconcileCooldown(c, st, now, state.cooldowns[slot] ?? 0, pending);
        if (Math.abs(until - (state.cooldowns[slot] ?? 0)) > 80) {
          state.cooldowns[slot] = until;
          bus.emit('combat:cooldown', { slot, until, duration: Math.max(0, until - now) / 1000, total: state.hotbar[slot]?.cooldown ?? 0 });
        }
      });
    }
    if (you.casting === null && state.castBar && nowMs() > state.castBar.end) state.castBar = null;
    if (Array.isArray(you.fx)) statuses.sync(selfId(), you.fx);
  }

  function playRemoteCast(e) {
    const caster = actorOf(e.src);
    const key = `${e.src}|${e.slot}`; const now = nowMs();
    if (isSelf(e.src) && e.slot >= 0) {
      const lc = localCasts.get(e.slot);
      if (lc && (!e.ability || lc.ability === e.ability) && now - lc.t < 2500) {
        lc.confirmed = true;
        if (e.release && state.castBar?.slot === e.slot) state.castBar = null;
        if (e.release && release?.slot === e.slot) finishRelease();
        // Failed presentation can recover on the authority's echo. Successful
        // predictions and their release packets are still rendered only once.
        if (lc.handle) return;
      }
    }
    if (e.release && remoteFx.has(key) && now - remoteFx.get(key) < ((e.castTime ?? 0) + 3) * 1000) { remoteFx.delete(key); return; }
    const aimV = e.aim ? new Vector3(e.aim.x, e.aim.y ?? 0, e.aim.z) : null;
    const tActor = actorOf(e.target);
    if ((e.strike && isSelf(e.target)) || (e.telegraph && e.shape === 'zone')) warnings.show(e);
    const ab = ABILITY_BY_ID[e.ability];
    if (aimV && (ab?.shape ?? e.shape) === 'zone') {
      aimV.y = groundY(aimV.x, aimV.z, tActor?.position?.y ?? aimV.y);
    }
    const tpos = (ab?.shape ?? e.shape) === 'zone' && aimV ? aimV : tActor?.position?.clone() ?? aimV;
    const pos = caster?.position?.clone() ?? (e.ability?.startsWith('world/') ? aimV : null);
    const element = e.element ?? elementOfActor(caster) ?? 'arcane';
    const common = {
      caster, pos: pos ?? undefined, target: tpos ?? undefined, targetActor: tActor,
      dir: e.dir, castTime: e.castTime ?? 0, strike: e.strike, element, local: isSelf(e.src),
    };
    let h = null;
    if (ab) h = ctx.vfx?.castEffect?.({ ...ab, castTime: e.castTime ?? 0, slot: e.slot >= 1 ? e.slot - 1 : -1 }, { ...common, ultimate: e.slot === 5 });
    else if (String(e.ability).startsWith('basic/')) h = ctx.vfx?.castEffect?.({ id: e.ability, kind: 'basic', ...(e.shape && { shape: e.shape }) }, e.shape === 'projectile' && e.speed > 0 ? { ...common, speed: e.speed } : common);
    else if (e.telegraph || e.shape === 'zone') h = ctx.vfx?.play?.(`zone:${element}`, { ...common, pos: aimV ?? pos, target: aimV ?? tpos, radius: e.radius ?? 3, shake: tActor === player() });
    else if (/roar|phase/.test(e.ability)) h = ctx.vfx?.play?.(`burst:${element}`, { ...common, pos: pos ?? aimV, radius: e.radius ?? 6 });
    else if (String(e.ability).startsWith('item/')) h = ctx.vfx?.play?.('heal', { ...common, pos: pos ?? aimV, follow: caster ? () => caster.position : undefined });
    else if (tpos && pos) { // mob / pet strike: melee arc if close, bolt otherwise
      // A point-blank bolt still travels. A boss claw still sweeps at long reach.
      const far = e.ability === 'mob/bolt' || (!e.strike && pos.distanceTo(tpos) > 4.5);
      h = ctx.vfx?.play?.(`basic:${far ? 'sorcerer' : 'ninja'}:${element}`, common);
    }
    const prediction = isSelf(e.src) && localCasts.get(e.slot);
    if (h && prediction && prediction.ability === e.ability) prediction.handle = h;
    if (h) { recentFxBySrc.set(e.src, now); if ((e.castTime ?? 0) > 0.05) remoteFx.set(key, now); }
    if (caster && caster._fxCast) { /* keep last handle for interrupts */ }
    if (caster) caster._fxCast = h;
  }

  function onHit(e) {
    if (e.ability === 'mob/claw' && !e.dot) warnings.clear(e.src);
    const dst = actorOf(e.dst); const now = nowMs();
    const hx = Number.isFinite(e.x) ? e.x : dst?.position?.x; const hz = Number.isFinite(e.z) ? e.z : dst?.position?.z;
    if (!Number.isFinite(hx)) return;
    const hy = Number.isFinite(e.y) ? e.y : (dst?.position?.y ?? 0) + (dst?.headY ?? 1.6);
    const selfDst = isSelf(e.dst); const selfSrc = isSelf(e.src);
    const element = e.element ?? null;
    // Server hit events are authoritative. Local dodge prediction must never hide damage.
    const p = player();
    const amount = Math.round(e.amount ?? 0);
    let feel = { combo: 0 };
    // arsenal-client: your basic attack lands with its weapon class's weight
    const weaponFeel = selfSrc && !e.dot && String(e.ability ?? '').startsWith('basic/') ? state.hotbar[0]?.feel ?? null : null;
    try { feel = juice?.onHit(e, dst, weaponFeel) ?? feel; } catch (err) { console.warn('[combat] juice hit', err); }
    if (amount <= 0 && !e.absorbed) bus.emit('combat:floater', { x: hx, y: hy, z: hz, text: 'Miss', kind: 'miss', element, taken: selfDst });
    else if (amount > 0) bus.emit('combat:floater', { id: e.dst, x: hx, y: hy, z: hz, text: String(amount), kind: e.crit ? 'crit' : 'damage', element, taken: selfDst, own: selfSrc, dot: !!e.dot, amount, mhp: dst?.mhp ?? null, combo: feel.combo, weight: feel.tier?.number ?? 1 });
    if (e.block) bus.emit('combat:floater', { x: hx, y: hy + 0.5, z: hz, text: 'Blocked', kind: 'status', element, taken: selfDst }); // arsenal-client
    if (e.absorbed) bus.emit('combat:floater', { x: hx, y: hy + 0.35, z: hz, text: `${Math.round(e.absorbed)} absorbed`, kind: 'status', element, taken: selfDst });
    if (e.counter && selfSrc) bus.emit('combat:floater', { x: hx, y: hy + 0.95, z: hz, text: 'Counterstrike', kind: 'crit', own: true });
    if (e.primed && selfSrc) bus.emit('combat:floater', {
      x: hx, y: hy + (e.rx ? 1.25 : .62), z: hz, text: e.primed + ' ready · 4s', kind: 'status', own: true, element,
    });
    if (e.catalyst || e.mutation) contacts.emit(e, hx, hy - .54, hz);
    if (e.rx) bus.emit('combat:floater', {
      x: hx, y: hy + .6, z: hz, text: e.rx, kind: 'status', own: selfSrc, element,
    });
    if (dst && (amount > 0 || e.absorbed)) flashes.flash(dst, new Color(ELEMENT_FLASH[element] ?? '#ffffff'), e.crit ? 1 : e.dot ? 0.35 : 0.75, e.crit ? 0.26 : e.dot ? 0.12 : 0.18, !e.dot);
    // Anchor a restrained impact to the confirmed victim. Predicted travel effects
    // cannot suppress all subsequent hits from this caster for three seconds.
    const castShown = e.src != null && now - (recentFxBySrc.get(e.src) ?? -1e9) < 3000 && !e.dot;
    const last = lastImpactAt.get(e.dst) ?? -1e9;
    if (element && (amount > 0 || e.absorbed) && now - last > (e.dot ? 900 : 140)) {
      lastImpactAt.set(e.dst, now);
      ctx.vfx?.impact?.(element, { x: hx, y: groundY(hx, hz, hy - 1.6), z: hz }, e.catalyst || e.mutation ? .63 : e.rx ? 1.15 : e.dot ? 0.35 : e.crit ? 1 : Math.max(feel.tier?.vfx ?? 0, selfSrc || selfDst ? .62 : castShown ? .45 : .65), { shake: false });
    }
    // Camera shake / kick and hit-stop are scaled by damage in juice.js (camera:shake, camera:kick).
    if (!juice && selfDst && amount > 0) bus.emit('camera:shake', { strength: Math.min(0.6, 0.12 + amount / Math.max(1, p?.mhp ?? state.you?.mhp ?? 150) * 1.6), duration: 0.25 });
  }

  function onEvent(e) {
    if (!e?.type) return;
    switch (e.type) {
      case 'cast': playRemoteCast(e); break;
      case 'hit': onHit(e); break;
      // arsenal-client: a deployable is set down, a second weapon is drawn
      case 'deploy': {
        const a = actorOf(e.src), element = elementOfActor(a) ?? 'tech';
        try { ctx.vfx?.play?.(`burst:${element}`, { pos: { x: e.x, y: (a?.position?.y ?? 0) + 0.1, z: e.z }, radius: 1.6 }); } catch { /* optional */ }
        try { a?.playAnim?.('cast_buff'); } catch { /* optional */ }
        bus.emit('arsenal:deploy', { src: e.src, helper: e.helper, x: e.x, z: e.z, element });
        break;
      }
      case 'swap': {
        const a = actorOf(e.id);
        if (a && isSelf(e.id)) { state.combo = 0; bus.emit('combat:floater', { x: a.position.x, y: a.position.y + (a.headY ?? 1.7), z: a.position.z, text: 'Weapon swapped', kind: 'status', own: true }); }
        bus.emit('arsenal:swap', { id: e.id, w: e.w ?? null, el: e.el ?? null });
        break;
      }
      case 'opening': {
        if (!isSelf(e.dst)) break;
        warnings.clear(e.src);
        const a = actorOf(e.src);
        if (a) bus.emit('combat:floater', { x: a.position.x, y: a.position.y + (a.headY ?? 1.7), z: a.position.z, text: 'Counter now', kind: 'status', own: true });
        break;
      }
      case 'heal': {
        const dst = actorOf(e.dst); if (!dst) break;
        // Passive regeneration ticks a point or two at a time; numbering each one buries the fight in +1s.
        if ((e.amount ?? 0) >= 3) bus.emit('combat:floater', { x: dst.position.x, y: dst.position.y + (dst.headY ?? 1.7), z: dst.position.z, text: `+${Math.round(e.amount ?? 0)}`, kind: 'heal', taken: isSelf(e.dst) });
        const now = nowMs(); if (now - (dst._fxHealAt ?? -1e9) > 700 && (e.amount ?? 0) > 2) { dst._fxHealAt = now; ctx.vfx?.play?.('heal', { caster: dst, follow: () => dst.position }); }
        break;
      }
      case 'status': {
        statuses.ensure(e.dst, e.status, e.dur);
        break;
      }
      case 'death': {
        warnings.clear(e.id);
        if (isSelf(e.id)) { cancelRelease(); actionBuffer.clear(); state.castBar = null; for (const lc of localCasts.values()) lc.handle?.stop?.(); localCasts.clear(); }
        const a = actorOf(e.id);
        statuses.clear(e.id);
        try { juice?.onDeath(e); } catch (err) { console.warn('[combat] juice death', err); }
        if (a) ctx.vfx?.play?.(`death:${elementOfActor(a) ?? 'shadow'}`, { pos: a.position.clone() });
        if (e.id === state.target) setTarget(null);
        break;
      }
      case 'level': { const a = actorOf(e.id); if (a) ctx.vfx?.play?.('levelup', { pos: a.position.clone(), caster: a, local: isSelf(e.id) }); break; }
      case 'interrupt': {
        warnings.clear(e.id);
        const a = actorOf(e.id);
        if (isSelf(e.id) && e.reason === 'moved') toast('Stand still to finish your ultimate. Mana refunded.');
        if (isSelf(e.id)) { cancelRelease(); actionBuffer.clear(); const lc = localCasts.get(e.slot); lc?.handle?.stop?.(); state.castBar = null; bus.emit('combat:cast', { slot: e.slot, castTime: 0, interrupted: true }); }
        else a?._fxCast?.stop?.();
        if (a) bus.emit('combat:floater', { x: a.position.x, y: a.position.y + (a.headY ?? 1.7) + 0.3, z: a.position.z, text: 'Interrupted', kind: 'status' });
        break;
      }
      case 'fail': {
        if (!isSelf(e.id)) break;
        if (release?.slot === e.slot) cancelRelease();
        const lc = localCasts.get(e.slot);
        if (lc && nowMs() - lc.t < 2000) { lc.handle?.stop?.(); localCasts.delete(e.slot); }
        if (e.reason !== 'cooldown') { state.cooldowns[e.slot] = 0; bus.emit('combat:cooldown', { slot: e.slot, until: 0, duration: 0 }); }
        if (state.castBar?.slot === e.slot) state.castBar = null;
        const msg = { mana: 'Not enough mana.', range: 'Target is out of range.', cooldown: 'Not ready yet.', stunned: 'You are stunned.', dead: null, gcd: null, casting: null }[e.reason];
        if (msg) toast(msg);
        break;
      }
      default: break;
    }
  }

  function onSnap(s) {
    const ents = s?.ents; if (!Array.isArray(ents)) return;
    for (const en of ents) if (Array.isArray(en.fx)) statuses.sync(en.id, en.fx);
  }

  // ------------------------------------------------------------------------------------------ wiring
  try {
    bus.on('player:dodge', () => { if (stepIn) sendStep(); });
    bus.on('game:character', (c) => setHotbar(c));
    bus.on('game:start', (c) => { if (c && !state.hotbar.length) setHotbar(c); });
    bus.on('net:you', (p) => { try { onYou(p?.you ?? p); } catch (err) { console.warn('[combat] you', err); } });
    bus.on('net:ev', (p) => { try { onEvent(p?.e ?? p); } catch (err) { console.warn('[combat] ev', err); } });
    bus.on('net:snap', (p) => { try { onSnap(p); } catch (err) { console.warn('[combat] snap', err); } });
    bus.on('actor:despawn', (p) => { const id = p?.id ?? p; statuses.clear(id); warnings.clear(id); if (id === state.target) setTarget(null); });
  } catch (err) { console.warn('[combat] wiring failed', err); }

  let arenas = null;
  try { arenas = createArenas(ctx); } catch (err) { console.warn('[combat] arenas', err); }

  // Input is read before the bodies are posed (three/actors.js, 20): a press turns, swings and sounds on its own frame.
  ctx.addUpdate?.(() => {
    try {
      if (stepIn) {
        const p = player(), t = stepIn.tgt.position;
        if (!p || p.alive === false) stepIn = null;
        else if (nowMs() >= stepIn.due || Math.hypot(t.x - p.position.x, t.z - p.position.z) <= stepIn.reach) { p.controller?.flushMove?.(); sendStep(); }
      }
      if (release && nowMs() >= release.due) finishRelease();
      const inp = ctx.input;
      if (inp) {
        const actions = readCombatActions(inp);
        if (actions.blocked) actionBuffer.clear();
        else {
          if (actions.cycle) cycleTarget();
          if (actions.nearest) setTarget(nearestEnemy(40)?.id ?? null);
          if (actions.pick) clickPick();
          for (const slot of actions.slots) requestCast(slot);
          const queued = actionBuffer.take(nowMs(), (slot) => readyAt(slot) <= nowMs());
          if (queued !== null) cast(queued);
          else if (actions.repeatBasic && !actions.slots.length && !actionBuffer.pending && readyAt(0) <= nowMs() && nowMs() >= nextHeldScan) {
            // A held attack without a reachable target should not scan the entity
            // list on every rendered frame. Deliberate taps always bypass this gate.
            nextHeldScan = cast(0, true) ? 0 : nowMs() + 90;
          }
        }
      }
    } catch (err) { console.warn('[combat] input', err); }
    gate.release(nowMs(), passOn);
  }, 15);

  ctx.addUpdate?.((dt) => {
    contacts.update(dt);
    try { arenas?.update(dt); } catch (err) { console.warn('[combat] arenas', err); arenas = null; }
    try {
      if (state.target != null && !actorOf(state.target)) setTarget(null);
      if (state.castBar && nowMs() > state.castBar.end + 100) state.castBar = null;
      const now = nowMs();
      if (now >= pruneAt) {
        pruneAt = now + 5000;
        for (const map of [remoteFx, recentFxBySrc, lastImpactAt]) for (const [id, time] of map) if (now - time > 15000) map.delete(id);
        for (const [slot, entry] of localCasts) if (now - entry.t > 15000) localCasts.delete(slot);
      }
      warnings.update(dt);
      flashes.update(dt);
      statuses.update();
      juice?.update(dt);
    } catch (err) { console.warn('[combat] update', err); }
  }, 30);

  return {
    hotbar: state.hotbar,
    dispose() { gate.flush(passOn); ctx.holdBlow = ctx.awaitsBlow = null; stepIn = null; contacts.dispose(); warnings.dispose(); arenas?.dispose(); juice?.dispose(); flashes.clear?.(); cancelRelease(); actionBuffer.clear(); },
    get target() { return state.target; },
    set target(id) { setTarget(id); },
    setTarget,
    cast: requestCast,
    cooldowns: state.cooldowns,
    get castBar() { return state.castBar; },
    /** Remaining cooldown seconds for a slot (client view). */
    remaining(slot) { return Math.max(0, ((state.cooldowns[slot] ?? 0) - nowMs()) / 1000); },
    cycleTarget,
    nearestEnemy,
    /** True for creatures and players the local player may attack (PvP rules mirrored from net.canAttack). */
    isEnemy: (id) => isEnemy(actorOf(id)),
    /** Hold these actors' animation for a breath (hit-stop). */
    hold: (ids, ms) => juice?.freeze(ids, ms),
    flash: (actor, color, s, d) => flashes.flash(actor, color ?? new Color(0xffffff), s, d),
  };
}
