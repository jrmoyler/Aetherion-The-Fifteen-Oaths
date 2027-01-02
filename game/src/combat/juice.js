// Combat juice: the presentation layer that makes hits land. Never touches the simulation — it only
// reads confirmed server events and drives camera, animation freeze (hit-stop), sparks, the streak
// counter and the damage-taken overlay.
//
// Bus events emitted (for audio / HUD):
//   juice:hit   { dmg, crit, targetIsPlayer, element, src, dst, dot, severity, kill:false, combo }
//               only for hits the local player (or their pet) dealt or took.
//   juice:kill  { id, x, y, z, element, boss }  a creature/player the local player (or pet) killed.
//   juice:combo { count }  streak changed; count 0 = streak dropped.
//   juice:hitstop { ms }   a presentation freeze started.
//   hit:landed  { x, y, z, dx, dz, tier, crit, big }  at the point of contact, as the blow is seen to land.
//   lens:focus  { strength, ms }  soften what is behind the fight for a moment; heavy blows only.
import { ComboTracker, SHAKE_MAX_S, STOP_MAX, cameraFor, contactPoint, elementColor, hitSeverity, hitStopMs, strikeTier, weightOf } from './juice-logic.js';
import { createJuiceOverlay } from './juice-overlay.js';
import { createJuiceBursts } from '../three/juice-death.js';
import { prefs } from '../ui/prefs.js';

const WARM = [1, 0.62, 0.3]; // the flash of a blow, linear: the same warm light whatever the element, which the sparks carry
const FLASH = { light: [3, 3.2, 0.09], heavy: [4.5, 4.5, 0.13], finisher: [8, 7, 0.17] }; // intensity, reach (m), life (s)
/** What flies off a body that is not flesh. */
const MATTER = { golem: '#b9ab95', construct: '#c6ced6', treant: '#a97f4e', serpent: '#9fb08a', spider: '#8d8078' };
const REST_MS = 110;  // after a freeze a body moves at least this long, or a flurry would hold it still for good
const SETTLE = 0.12;  // s in which a body held by a freeze catches up with where the world has it

const FREEZE_SCALE = 0.04; // animation rate during a hit-stop (not a dead stop: reads as "impact", not "lag")

export function createJuice(ctx, { isSelf, actorOf, elementOfActor }) {
  const bus = ctx.bus;
  const now = () => performance.now();
  // The streak runs on presentation time (sum of clamped frame dt): it pauses with the game and a
  // long hitch cannot silently drop it. Hit-stop stays on the wall clock (it is measured in ms).
  let showClock = 0;
  const combo = new ComboTracker();
  const freezes = new Map(); // actor id -> until (ms, wall clock)
  const began = new Map();   // actor id -> when the freeze it is in began: blow upon blow never holds it past STOP_MAX
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => Boolean(media?.matches || prefs.get('reduceMotion'));
  let overlay = null, bursts = null;
  try { overlay = createJuiceOverlay(ctx, { reduced }); } catch (err) { console.warn('[juice] overlay', err); }
  try { bursts = ctx.scene ? createJuiceBursts(ctx.scene, ctx.quality?.name) : null; } catch (err) { console.warn('[juice] bursts', err); }

  const ownerOf = (id) => { try { return ctx.net?.entities?.get?.(id)?.own ?? null; } catch { return null; } };
  const mine = (id) => id != null && (isSelf(id) || isSelf(ownerOf(id)));

  const rested = new Map(), held = new Map(); // id -> end of its last freeze; id -> where the freeze caught it
  function freeze(ids, ms) {
    if (!(ms > 0)) return;
    const t = now(); ms = Math.min(ms, STOP_MAX);
    for (const id of ids) if (id != null) {
      const live = freezes.get(id) ?? 0; if (!(live > t)) began.set(id, t);
      const until = Math.min(t + ms, began.get(id) + STOP_MAX);
      if (live < t && ms < 100 && t - (rested.get(id) ?? -1e9) < REST_MS) continue;
      freezes.set(id, Math.max(live, until)); rested.set(id, Math.max(live, until));
      const a = isSelf(id) ? null : actorOf(id), p = a?.position; // your own feet stay yours
      if (p) { const h = held.get(id); if (!h || h.left < SETTLE) held.set(id, { x: p.x, z: p.z, left: SETTLE, ox: 0, oz: 0 }); }
    }
    bus.emit('juice:hitstop', { ms });
  }

  /** While it is held, the struck body shivers a pixel or two along the line of the blow (juice-react.js draws it). */
  function jolt(dst, ms, dir) {
    if (!dst?.position || !dir || !(ms > 0) || reduced()) return;
    const far = ctx.camera ? ctx.camera.position.distanceTo(dst.position) : 7, j = dst._jolt ??= { t: 0, dur: 0, dx: 0, dz: 0, amp: 0 };
    j.t = 0; j.dur = ms / 1000; j.dx = dir.x; j.dz = dir.z; j.amp = Math.min(.03, Math.max(.008, far * .0017)) * (dst.role === 'boss' ? .35 : 1);
  }

  let kickedAt = -1e9, kicked = 0;
  function camera(c, dir) {
    // One swing through six foes is one blow to the camera: the heaviest of them.
    const t = now(), weight = (c.push ?? 0) + c.shake; if (t - kickedAt < 45 && weight <= kicked) return;
    kickedAt = t; kicked = weight;
    if (c.shake > 0) bus.emit('camera:shake', { strength: c.shake, duration: Math.min(SHAKE_MAX_S, c.duration) });
    if (c.kick > 0 || c.fov > 0) bus.emit('camera:kick', { strength: c.kick, fov: c.fov, dir, dx: dir?.x ?? 0, dz: dir?.z ?? 0, push: dir ? c.push ?? 0 : 0 });
  }
  const _at = {};
  /** Contact: light, slivers and the word that goes round, all from the one point where the two bodies met. */
  function land(src, dst, weight, crit, color) {
    const at = contactPoint(src, dst, _at), [glow, reach, life] = FLASH[weight.id], k = ctx.flashScale ?? 1;
    // The lamp hangs a step off the body, towards the blow: closer, and it burns a white ball into the skin.
    try { if (k > 0) ctx.vfx?.fx?.systems?.light?.(WARM, at.x - at.dx * 0.75, at.y + 0.3, at.z - at.dz * 0.75, glow * (0.4 + 0.6 * k), reach, life); } catch { /* a flash is not worth a frame */ }
    bursts?.spray(at.x, at.y, at.z, at.dx, at.dz, color, MATTER[dst.creature?.archetype] ?? null, Math.min(40, weight.sparks + (crit ? 6 : 0)), weight.rank);
    bus.emit('hit:landed', { x: at.x, y: at.y, z: at.z, dx: at.dx, dz: at.dz, tier: weight.id, crit, big: weight.id === 'finisher' });
    if (weight.lens > 0) bus.emit('lens:focus', { strength: weight.lens, ms: 200 });
  }

  /** Called by combat for every confirmed `hit` event. Returns {combo} for number styling. */
  function onHit(e, dst, feel = null) { // feel: the weapon class's { hitStop, shake, sfx } when this is your basic attack
    const amount = Math.round(e.amount ?? 0);
    const selfSrc = mine(e.src), selfDst = isSelf(e.dst);
    if (!(amount > 0) || (!selfSrc && !selfDst)) return { combo: 0 };
    const mhp = Math.max(1, dst?.mhp ?? 100);
    const crit = !!e.crit, dot = !!e.dot;
    let count = 0;
    if (selfSrc && !selfDst && !dot) { count = combo.hit(showClock); bus.emit('juice:combo', { count }); overlay?.combo(count); }
    const severity = hitSeverity({ dmg: amount, mhp, crit });
    const src = actorOf(e.src);
    // A basic strike weighs what its place in the chain says (light, heavy, finisher).
    const tier = isSelf(e.src) && !dot && String(e.ability ?? '').startsWith('basic/') && src?.strikeContact > 0 ? strikeTier(src.lastMove, src.strikeLast) : null;
    let dir = null;
    if (src && dst) { const dx = dst.position.x - src.position.x, dz = dst.position.z - src.position.z, d = Math.hypot(dx, dz); if (d > 0.01) dir = { x: dx / d, z: dz / d }; }
    camera(cameraFor({ dmg: amount, mhp, crit, taken: selfDst, dot, feel, tier }), dir);
    const stop = hitStopMs({ dmg: amount, mhp, crit, dot, feel, tier });
    if (stop) { freeze([e.src, e.dst], stop); jolt(dst, (freezes.get(e.dst) ?? 0) - now(), dir); }
    if (selfDst) overlay?.damage(amount / mhp, crit);
    if (dst && !dot && (tier || severity > 0.04)) land(src, dst, weightOf({ severity, crit, tier }), crit, elementColor(e.element, '#ffd9a0'));
    if (tier && src.lastMove === 'heavy_slam' && dst) bus.emit('ground:stamp', { x: dst.position.x, z: dst.position.z, yaw: dir ? Math.atan2(dir.x, dir.z) : 0, kind: 'crater', size: 0.7, depth: 0.05 });
    bus.emit('juice:hit', { dmg: amount, crit, targetIsPlayer: selfDst, element: e.element ?? null, src: e.src ?? null, dst: e.dst, dot, severity: +severity.toFixed(3), kill: false, combo: count, weapon: feel?.sfx ?? null, block: !!e.block, tier: tier?.id ?? null });
    return { combo: count, tier };
  }

  /** Called by combat for every `death` event. */
  function onDeath(e) {
    const a = actorOf(e.id);
    if (!a) return;
    const element = elementOfActor(a) ?? 'shadow';
    const x = a.position.x, y = a.position.y, z = a.position.z;
    const boss = a.role === 'boss';
    if (a.kind === 'mob' || a.kind === 'player') {
      const near = !ctx.camera || ctx.camera.position.distanceTo(a.position) < 60;
      if (near && !isSelf(e.id)) bursts?.burst(x, y + 0.4, z, elementColor(element, '#ffffff'), boss ? 90 : a.kind === 'mob' ? 34 : 24);
    }
    if (isSelf(e.id)) { combo.reset(); bus.emit('juice:combo', { count: 0 }); overlay?.combo(0); camera({ shake: 0.9, duration: SHAKE_MAX_S, kick: 0.2, fov: 0 }); return; }
    if (!mine(e.killer)) return;
    freeze([e.id, e.killer], hitStopMs({ dmg: 1, kill: true }));
    const by = actorOf(e.killer), at = contactPoint(by, a, _at);
    camera(cameraFor({ dmg: 1, mhp: 1, kill: true }), by && (at.dx || at.dz) ? { x: at.dx, z: at.dz } : null);
    bus.emit('lens:focus', { strength: boss ? 1 : 0.8, ms: boss ? 320 : 200 });
    // The killing blow was told when it landed; a great foe's fall is an event of its own.
    if (boss || a.role === 'elite') bus.emit('hit:landed', { x: at.x, y: at.y, z: at.z, dx: at.dx, dz: at.dz, tier: 'finisher', crit: false, big: true });
    bus.emit('combat:floater', { x, y: y + (a.headY ?? 1.7) + 1.1, z, text: boss ? 'VANQUISHED' : 'KILL', kind: 'kill', own: true, element });
    bus.emit('juice:kill', { id: e.id, x, y, z, element, boss });
  }

  function update(dt) {
    const t = now();
    showClock += Math.max(0, dt) * 1000;
    if (combo.expire(showClock)) { bus.emit('juice:combo', { count: 0 }); overlay?.combo(0); }
    if (freezes.size) for (const [id, until] of freezes) if (t >= until) freezes.delete(id);
    if (rested.size > 64) for (const [id, end] of rested) if (t - end > 1000) { rested.delete(id); began.delete(id); if (!freezes.has(id)) held.delete(id); }
    try { bursts?.update(dt); } catch (err) { console.warn('[juice] bursts', err); bursts = null; }
    const p = ctx.actors?.player;
    overlay?.update(dt, { hp: p?.hp, mhp: p?.mhp, comboLeft: combo.remaining(showClock) });
  }

  const api = {
    onHit, onDeath, update, freeze,
    /** Animation-rate multiplier for an actor (hit-stop). 1 = normal. Read by three/actors.js. */
    animScale(actor) {
      if (!actor) return 1;
      const t = now();
      const until = freezes.get(actor.id) ?? (actor.isSelf ? freezes.get(ctx.net?.selfId) : undefined);
      return until != null && t < until ? FREEZE_SCALE : 1;
    },
    /**
     * Read after an actor is put where the world has it: a struck body stays where the freeze caught it, then catches up.
     * So a shove is seen to begin when the two come unstuck, never under the blade.
     */
    place(actor, dt) {
      const h = held.get(actor.id); if (!h) return;
      const p = actor.position, t = now();
      if (t < (freezes.get(actor.id) ?? 0)) { h.ox = h.x - p.x; h.oz = h.z - p.z; }
      else h.left -= dt;
      if (h.left <= 0 || Math.hypot(h.ox, h.oz) > 3) { held.delete(actor.id); return; } // gone, or taken somewhere else entirely
      const k = h.left / SETTLE, e = k * k * (3 - 2 * k);
      p.x += h.ox * e; p.z += h.oz * e;
    },
    get combo() { return combo.count; },
    bursts: () => bursts,
    dispose() { overlay?.dispose(); bursts?.dispose(); freezes.clear(); began.clear(); rested.clear(); held.clear(); },
  };
  return api;
}
