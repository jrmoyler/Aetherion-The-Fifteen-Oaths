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
import { ComboTracker, cameraFor, elementColor, hitSeverity, hitStopMs, strikeTier } from './juice-logic.js';
import { createJuiceOverlay } from './juice-overlay.js';
import { createJuiceBursts } from '../three/juice-death.js';
import { prefs } from '../ui/prefs.js';

const FREEZE_SCALE = 0.04; // animation rate during a hit-stop (not a dead stop: reads as "impact", not "lag")

export function createJuice(ctx, { isSelf, actorOf, elementOfActor }) {
  const bus = ctx.bus;
  const now = () => performance.now();
  // The streak runs on presentation time (sum of clamped frame dt): it pauses with the game and a
  // long hitch cannot silently drop it. Hit-stop stays on the wall clock (it is measured in ms).
  let showClock = 0;
  const combo = new ComboTracker();
  const freezes = new Map(); // actor id -> until (ms, wall clock)
  let globalFreezeUntil = 0;
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => Boolean(media?.matches || prefs.get('reduceMotion'));
  let overlay = null, bursts = null;
  try { overlay = createJuiceOverlay(ctx, { reduced }); } catch (err) { console.warn('[juice] overlay', err); }
  try { bursts = ctx.scene ? createJuiceBursts(ctx.scene, ctx.quality?.name) : null; } catch (err) { console.warn('[juice] bursts', err); }

  const ownerOf = (id) => { try { return ctx.net?.entities?.get?.(id)?.own ?? null; } catch { return null; } };
  const mine = (id) => id != null && (isSelf(id) || isSelf(ownerOf(id)));

  function freeze(ids, ms) {
    if (!(ms > 0)) return;
    const until = now() + ms;
    for (const id of ids) if (id != null) freezes.set(id, Math.max(freezes.get(id) ?? 0, until));
    bus.emit('juice:hitstop', { ms });
  }

  function camera(c, dir) {
    if (c.shake > 0) bus.emit('camera:shake', { strength: c.shake, duration: c.duration });
    if (c.kick > 0 || c.fov > 0) bus.emit('camera:kick', { strength: c.kick, fov: c.fov, dir });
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
    if (stop) freeze([e.src, e.dst], stop);
    if (selfDst) overlay?.damage(amount / mhp, crit);
    if (dst && !selfDst && !dot && (crit || tier)) bursts?.burst(dst.position.x, dst.position.y + (dst.headY ?? 1.6) * 0.6, dst.position.z, elementColor(e.element, '#ffe6c0'), Math.max(crit ? 14 : 0, tier?.sparks ?? 0), 'hit', dir);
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
      if (near && !isSelf(e.id)) bursts?.burst(x, y + 0.4, z, elementColor(element, '#ffffff'), boss ? 120 : a.kind === 'mob' ? 46 : 30, 'death');
    }
    if (isSelf(e.id)) { combo.reset(); bus.emit('juice:combo', { count: 0 }); overlay?.combo(0); camera({ shake: 0.9, duration: 0.6, kick: 0.2, fov: 0 }); return; }
    if (!mine(e.killer)) return;
    freeze([e.id, e.killer], 90);
    globalFreezeUntil = now() + (boss ? 160 : 70);
    camera(cameraFor({ dmg: 1, mhp: 1, kill: true }), null);
    bus.emit('combat:floater', { x, y: y + (a.headY ?? 1.7) + 1.1, z, text: boss ? 'VANQUISHED' : 'KILL', kind: 'kill', own: true, element });
    bus.emit('juice:kill', { id: e.id, x, y, z, element, boss });
  }

  function update(dt) {
    const t = now();
    showClock += Math.max(0, dt) * 1000;
    if (combo.expire(showClock)) { bus.emit('juice:combo', { count: 0 }); overlay?.combo(0); }
    if (freezes.size) for (const [id, until] of freezes) if (t >= until) freezes.delete(id);
    try { bursts?.update(dt * (t < globalFreezeUntil ? 0.15 : 1)); } catch (err) { console.warn('[juice] bursts', err); bursts = null; }
    const p = ctx.actors?.player;
    overlay?.update(dt, { hp: p?.hp, mhp: p?.mhp, comboLeft: combo.remaining(showClock) });
  }

  const api = {
    onHit, onDeath, update, freeze,
    /** Animation-rate multiplier for an actor (hit-stop). 1 = normal. Read by three/actors.js. */
    animScale(actor) {
      if (!actor) return 1;
      const t = now();
      if (t < globalFreezeUntil && (actor.isSelf || actor.alive === false)) return FREEZE_SCALE;
      const until = freezes.get(actor.id) ?? (actor.isSelf ? freezes.get(ctx.net?.selfId) : undefined);
      return until != null && t < until ? FREEZE_SCALE : 1;
    },
    get combo() { return combo.count; },
    bursts: () => bursts,
    dispose() { overlay?.dispose(); bursts?.dispose(); freezes.clear(); },
  };
  return api;
}
