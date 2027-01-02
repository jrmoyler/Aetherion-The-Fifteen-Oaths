// Travel rig: what a body wears when it glides or rides.
//   glide: a cloth-and-spar wing in the Oath's colours that snaps open, flexes with speed and banks
//          with the turn, and the body hung prone beneath it (the animator holds jump_loop).
//   ride:  a mount body (the stag GLB, tinted and saddled per Oath) under a rider lifted to the saddle.
// Presentation only. The controller owns where the body is; the simulation owns who may glide or ride.
// One rig per actor, built the first time it is needed and hidden, not destroyed, between uses.
import { Group, Vector3 } from 'three';
import { OATH_BY_ID } from '@shared/oaths.js';
import { GLIDE, MOUNT } from '@shared/sim/motion.js';
import { createModelBody } from '../models.js';
import { dressDenizen } from '../denizens.js';
import { travelPose } from './astride.js';
import { buildGlider } from './wing.js';
import { buildTack, hideOf } from './tack.js';
import { rideOf } from '@shared/beasts.js';
import { createBeastBody } from '../beasts/body.js';

const AT = new Vector3(), TO = new Vector3();
const HANG = 1.05;         // m above the feet where the body pivots under the wing
const PRONE = 1.12;        // rad the body leans forward in level flight
const ease = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);

export function createTravel(ctx, assets) {
  const rigs = new Map(); // actor -> rig
  let disposed = false;
  const shadows = () => ctx.quality?.shadows !== false;

  function rigOf(a) {
    let r = rigs.get(a);
    if (!r) { r = { mv: '', pivot: null, glider: null, steed: null, steedHolder: null, tack: null, lean: 0, roll: 0, lift: 0, gy: 0, py: a.root.position.y, pyaw: a.root.rotation.y, gallop: 0 }; rigs.set(a, r); }
    return r;
  }

  /** Put the body under a pivot at hang height so it can lean and roll about its chest, not its feet. */
  function mountPivot(a, r) {
    const body = a.body?.root;
    if (!body || r.body === body) return;
    releasePivot(a, r);
    r.pivot = new Group(); r.inner = new Group(); r.pivot.add(r.inner); r.pivot.name = 'TravelPivot';
    r.pivot.position.y = HANG; r.inner.position.y = -HANG;
    a.root.add(r.pivot); r.inner.add(body); r.body = body;
  }
  function releasePivot(a, r) {
    // hand the body back only if it is still the actor's body (a rebuilt body replaces the old one)
    if (r.body) { if (r.body.parent === r.inner) { if (a.body?.root === r.body) a.root.add(r.body); else r.inner.remove(r.body); } r.body = null; }
    if (r.pivot) { r.pivot.visible = true; a.root.remove(r.pivot); r.pivot = null; r.inner = null; }
  }

  function putAway(a, r) {
    if (r.tack) { for (const m of r.tack.materials) m.dispose(); r.tack.root.traverse((o) => o.geometry?.dispose()); }
    a.root.remove(r.steedHolder); r.steed?.dispose?.(); r.echo?.dispose(); r.steedHolder = r.steed = r.echo = r.tack = r.saddle = r.back = r.info = null;
  }
  /** A realm's own mount, or a borrowed shape: its seat and the way it is ridden come with the model. */
  function ensureBeast(a, r, ride) {
    const holder = r.steedHolder = new Group(); holder.name = `Mount:${ride.id}`; a.root.add(holder);
    Promise.resolve(assets.load(`${assets.base}creatures/beasts/${ride.id}.glb`)).then((gltf) => {
      if (!gltf || disposed || rigs.get(a) !== r || r.steedHolder !== holder) return;
      const how = { low: ctx.quality?.name === 'low', shadows: shadows() };
      r.steed = createBeastBody(gltf, holder, how); r.info = r.steed.info; r.back = r.info.seat?.[0] ?? 1;
      if (ride.id === 'mirror-form') { r.echo = createBeastBody(gltf, holder, { ...how, shadows: false }); r.echo.setFar(true); r.echo.root.scale.x = -1; }
    }).catch((err) => console.warn('[travel] mount body', err));
  }
  function ensureSteed(a, r) {
    const ride = rideOf(r.mt); if (!assets) return;
    if (r.steedHolder && r.kind !== ride.id) putAway(a, r);
    if (r.steedHolder) return;
    r.kind = ride.id; if (ride.id !== MOUNT.id) return ensureBeast(a, r, ride);
    const holder = r.steedHolder = new Group(); holder.name = 'Mount'; a.root.add(holder);
    const oath = a.oath;
    Promise.resolve(assets.creatureUrl(MOUNT.id, oath)).then((url) => url && assets.load(url)).then((gltf) => {
      if (!gltf || disposed || rigs.get(a) !== r || r.steedHolder !== holder) return;
      const body = r.steed = createModelBody(gltf, holder); body.setVisible?.(true); body.setFade?.(1);
      // A living coat, not the bare model: the same skin, fur and eyes the wild stags wear, harness-coloured by Oath.
      const o = OATH_BY_ID[oath]?.palette;
      if (o) try { dressDenizen(body, { kind: 'mob', oath, creature: { id: 'mount-stag', archetype: 'stag', role: 'normal', oath, scale: 1, tint: { body: '#c39263', secondary: '#eadcbc', accent: o.secondary, glow: o.glow } } }, null, ctx.world?.wetness ?? { value: 0 }, ctx.quality?.name === 'low'); } catch (err) { console.warn('[travel] mount coat', err); }
      for (const m of body.meshes ?? []) { m.castShadow = shadows(); m.receiveShadow = true; }
      // size the animal so its back is at saddle height, whatever the model's own scale
      const h = body.height || 2.1, k = (MOUNT.saddle / 0.62) / h; // the back sits at about 0.62 of a stag's height, antlers included
      holder.scale.setScalar(k);
      // The shipped stag, in its own units: its back is at 1.17. The harness rides on the spine, so it moves as the back does.
      r.back = 1.17 * k; r.tack = buildTack(oath, hideOf(body.meshes.find((m) => m.isSkinnedMesh).geometry, 1.17), 1.17); holder.add(r.tack.root);
      r.saddle = body.sockets?.spine2; if (r.saddle) { holder.updateWorldMatrix(true, true); r.saddle.attach(r.tack.root); r.saddleY = r.saddle.getWorldPosition(AT).y - holder.getWorldPosition(TO).y; }
      body.animator?.setState?.('loco');
    }).catch((err) => console.warn('[travel] mount body', err));
  }

  /** Everything a first ride or a first glide needs, built beforehand and out of sight. */
  function ready(a, mt) {
    const r = rigOf(a);
    if (!r.mv) { r.mt = mt ?? null; ensureSteed(a, r); if (r.steedHolder) r.steedHolder.visible = false; }
    if (!r.glider) { r.glider = buildGlider(a.oath); r.glider.open = r.glider.vel = 0; r.glider.root.visible = false; a.root.add(r.glider.root); }
  }

  /** Hands on the reins or the bar: what they held goes on the back, and comes to hand again afterwards. */
  function stowArms(a, on) {
    for (const h of a.body?.arsenalHandles ?? []) {
      if (on) { if (!h.stowed) h.travelStowed = h.setStowed(true); } else if (h.travelStowed) { h.travelStowed = false; h.setStowed(false); }
    }
  }

  function setMode(a, mv, mt) {
    if (!a) return;
    const r = rigOf(a);
    mv = mv || '';
    if (r.mv === mv && (mv !== 'ride' || r.mt === (mt ?? null))) return;
    const was = r.mv; r.mv = mv; if (mv) r.mt = mt ?? null; if (mv === 'ride') r.grown = 0;
    if (mv === 'glide') {
      if (!r.glider) { r.glider = buildGlider(a.oath); a.root.add(r.glider.root); }
      r.glider.root.visible = true; r.glider.open = 0; r.glider.vel = 0;
    }
    if (mv === 'ride') { ensureSteed(a, r); if (r.steedHolder) r.steedHolder.visible = true; }
    if (was === 'ride' && mv !== 'ride' && r.steedHolder) r.steedHolder.visible = false;
    if (mv && a.body?.animator && !a.isSelf) a.body.animator.setState(mv === 'glide' ? 'glide' : 'ride');
    if (!mv) { r.pose?.release(); r.pose = r.poseOf = null; stowArms(a, false); }
    if (!mv && a.body?.animator && !a.isSelf && (a.body.animator.state === 'glide' || a.body.animator.state === 'ride')) a.body.animator.setState('loco');
  }

  function update(dt, actors) {
    if (disposed || !(dt > 0)) return;
    for (const [a, r] of rigs) {
      if (!actors.has(a.id) && !a.isSelf) { drop(a, r); continue; }
      const root = a.root, pos = root.position;
      const vy = (pos.y - r.py) / dt; r.py = pos.y;
      let dyaw = root.rotation.y - r.pyaw; r.pyaw = root.rotation.y;
      if (dyaw > Math.PI) dyaw -= Math.PI * 2; else if (dyaw < -Math.PI) dyaw += Math.PI * 2;
      const view = a.glideView; // the local player's flight state; others are read from how they move
      const speed = view ? view.s : (a.controller?.groundSpeed ?? a.speedEst ?? 0);
      const active = r.mv !== '';
      if (active) mountPivot(a, r);
      const as = r.mv === 'ride' ? r.info?.pose ?? 'ride' : r.mv, shape = r.mv === 'ride' && !!rideOf(r.mt).morph;
      if (active && a.body && (r.poseOf !== a.body || r.poseAs !== as)) { r.pose?.release(); stowArms(a, true); r.pose = travelPose(a.body, as); r.poseOf = a.body; r.poseAs = as; }
      if (r.pivot) r.pivot.visible = !(shape && r.steed); // whoever travels as something else is not also standing there
      if (active) stowArms(a, true); // a weapon that finished loading after the summons goes on the back as well
      r.pose?.hold(active, speed / (r.mv === 'glide' ? GLIDE.maxSpeed : MOUNT.gallop));
      // ---- glide
      const G = r.glider;
      if (G) {
        const on = r.mv === 'glide';
        // the wing snaps open on a stiff spring and overshoots a little; it folds faster than it opens
        const k = on ? 190 : 420, c = on ? 15 : 40;
        G.vel += ((on ? 1 : 0) - G.open) * k * dt - G.vel * c * dt; G.open += G.vel * dt;
        if (!on && G.open < 0.02) { G.open = 0; G.vel = 0; G.root.visible = false; }
        if (G.root.visible) {
          const path = view ? view.gamma : Math.atan2(vy, Math.max(speed, 3));
          const bank = view ? view.bank : Math.max(-GLIDE.bankMax, Math.min(GLIDE.bankMax, dyaw / dt * Math.max(speed, GLIDE.stall) / GLIDE.g));
          r.lean = ease(r.lean, on ? PRONE - path * 0.8 : 0, 9, dt);
          r.roll = ease(r.roll, on ? -bank : 0, 9, dt);
          G.root.position.set(0, HANG + 0.78, 0.1);
          G.root.rotation.set(-path * 0.9, 0, r.roll * 1.05, 'YXZ');
          // spars sweep forward from folded; tips flex up with speed and flutter slightly in a dive
          const fold = (1 - Math.min(1.08, Math.max(0, G.open))) * 1.35;
          const flex = Math.min(0.34, 0.05 + (speed / GLIDE.maxSpeed) ** 2 * 0.3) + (speed > GLIDE.cruise * 1.5 ? Math.sin(performance.now() * 0.03) * 0.012 : 0);
          G.left.rotation.set(0, -fold, flex + r.roll * 0.08); G.right.rotation.set(0, fold, -flex + r.roll * 0.08);
          G.root.scale.setScalar(0.35 + 0.65 * Math.min(1, Math.max(0, G.open)));
          G.flutter(performance.now() / 1000, Math.min(1.4, speed / GLIDE.cruise));
        }
      }
      if (r.mv === 'glide' && r.inner && G) {
        // Hands on the bar, whatever the flyer's reach: see where the grips are and bring the body to them.
        const grip = (n) => a.body?.sockets?.[`socket.hand.${n}`] ?? a.body?.sockets?.[`hand.${n}`], L = grip('L'), R = grip('R');
        if (L && R) {
          L.getWorldPosition(AT).add(R.getWorldPosition(TO)).multiplyScalar(.5); r.pivot.worldToLocal(AT);
          G.root.localToWorld(TO.set(0, -.44, .44)); r.pivot.worldToLocal(TO).sub(AT);
          const at = r.inner.position, near = (v) => Math.max(-.7, Math.min(.7, v));
          at.y = ease(at.y, -HANG + near(at.y + HANG + TO.y), 12, dt); at.z = ease(at.z, near(at.z + TO.z), 12, dt);
        }
      } else if (r.inner) { r.inner.position.y = ease(r.inner.position.y, -HANG, 12, dt); if (r.mv !== 'ride') r.inner.position.z = ease(r.inner.position.z, 0, 12, dt); }
      if (r.mv !== 'glide') { r.lean = ease(r.lean, 0, 12, dt); r.roll = ease(r.roll, 0, 12, dt); }
      // ---- ride
      if (r.steedHolder) {
        const on = r.mv === 'ride';
        // Hips on the seat, whatever the rider's length of leg: read where they are and lift the body by the rest.
        const hips = on && r.inner && a.body?.sockets?.hips;
        if (hips) {
          const k = a.body.root.scale.y, foot = r.info?.pose === 'stand' && (a.body.sockets['foot.L'] ?? a.body.sockets.footL);
          // On a deck it is the soles that count: the seated take under the pose holds the hips low.
          if (foot) { foot.getWorldPosition(AT); a.body.root.worldToLocal(AT); r.seatY = r.back + .1 - AT.y * k; }
          hips.getWorldPosition(AT); a.body.root.worldToLocal(AT); if (!foot) r.seatY = (r.back ?? 1.13) + .14 - AT.y * k;
          r.inner.position.z = ease(r.inner.position.z, (r.info?.seat?.[1] ?? 0) - .02 - AT.z, 10, dt);
        }
        // The rider goes with the saddle, which goes with the back.
        const sway = on && r.saddle && r.steed ? r.saddle.getWorldPosition(AT).y - r.steedHolder.getWorldPosition(TO).y - r.saddleY : 0;
        r.lift = ease(r.lift, on ? (r.seatY ?? MOUNT.saddle) + Math.max(-.12, Math.min(.12, sway)) : 0, on && r.lift > .3 ? 22 : 10, dt);
        if (on && r.steed?.animator) {
          const an = r.steed.animator;
          an.speed = speed; an.forward = 1; an.lateral = 0;
          const air = a.controller ? !a.controller.grounded : false;
          if (r.info) { // it gathers itself out of nothing in a quarter of a second, and is cheap when it is far
            r.grown = Math.min(1, (r.grown ?? 1) + dt * 4); r.steedHolder.scale.setScalar(.35 + .65 * r.grown * (2 - r.grown));
            const eye = ctx.camera?.position, far = !!eye && eye.distanceToSquared(pos) > 55 * 55; r.steed.setFar(far); r.steed.tick(air ? dt * .3 : dt, far);
            if (r.echo) { const e = r.echo; e.animator.speed = speed; e.tick(dt, far); const s = Math.min(1, speed / 9); e.root.position.set(.95 + Math.min(.4, Math.abs(dyaw / dt) * .2), 0, -.5 - s * 1.5); }
          } else if (air && an.state !== 'jump' && an.state !== 'fall') an.setState('jump'); else if (!air && an.state !== 'loco') an.setState('loco');
          if (!r.info) an.update(dt);
          // the rider leans into the pace and the turn, and rises with the gait
          r.gallop += dt * (4 + speed * 0.75);
          r.gy = speed > 1 ? Math.abs(Math.sin(r.gallop)) * Math.min(0.07, speed * 0.006) : 0;
          r.lean = ease(r.lean, Math.min(0.24, speed / MOUNT.gallop * 0.22), 6, dt);
          r.roll = ease(r.roll, Math.max(-0.22, Math.min(0.22, -dyaw / dt * 0.09)), 6, dt);
          r.steedHolder.rotation.z = r.roll * 0.6;
        } else r.gy = 0;
      }
      if (r.pivot) {
        r.pivot.position.y = HANG + r.lift + (r.gy ?? 0);
        r.pivot.rotation.set(r.lean, 0, r.roll, 'YXZ');
        if (!active && Math.abs(r.lean) < 0.01 && Math.abs(r.roll) < 0.01 && r.lift < 0.01 && !(G?.root.visible)) releasePivot(a, r);
      }
    }
  }

  function drop(a, r) {
    r.pose?.release(); r.pose = null; stowArms(a, false);
    releasePivot(a, r);
    if (r.glider) { a.root.remove(r.glider.root); for (const m of [...r.glider.materials, ...r.glider.textures]) m.dispose(); r.glider.root.traverse((o) => o.geometry?.dispose()); }
    if (r.steedHolder) putAway(a, r);
    rigs.delete(a);
  }

  // ---- loft meter and the few words a player needs: a thin bar over the hotbar while the wing is out or refilling
  let bar = null, fill = null, hinted = false;
  const offs = [];
  const say = (text, kind = 'info') => { try { ctx.ui?.toast?.(text, kind); } catch { /* no HUD yet */ } };
  const REFUSED = { roof: 'There is no room for a mount under a roof.', room: 'There is no room for a mount here.', water: 'A mount will not come into the water.', air: 'Call a mount from the ground.' };
  if (ctx.bus?.on) {
    offs.push(ctx.bus.on('player:glide', (e) => {
      if (!e?.on || hinted) return; hinted = true;
      const touch = document.getElementById('ui')?.classList.contains('is-touch');
      say(touch ? 'Wing open. Stick forward dives, back flares, sideways banks. Jump folds it.' : 'Wing open. Forward dives, back flares, A / D bank. Jump folds it.');
    }));
    offs.push(ctx.bus.on('player:mount-refused', (e) => { if (REFUSED[e?.why]) say(REFUSED[e.why]); }));
  }
  function meter(loft, gliding) {
    const show = gliding || loft < GLIDE.loft - 0.5;
    if (!bar) {
      if (!show || typeof document === 'undefined') return;
      bar = document.createElement('div'); fill = document.createElement('div');
      bar.setAttribute('role', 'meter'); bar.setAttribute('aria-label', 'Loft'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
      bar.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22%);transform:translateX(-50%);width:min(190px,34vw);height:7px;border-radius:4px;background:rgba(10,14,20,.62);border:1px solid rgba(240,223,180,.55);overflow:hidden;pointer-events:none;z-index:6;transition:opacity .25s';
      fill.style.cssText = 'height:100%;width:100%;transform-origin:left center;background:linear-gradient(90deg,#f0dfb4,#9fd4f0)';
      bar.append(fill); (document.getElementById('ui') ?? document.body).append(bar);
    }
    bar.style.opacity = show ? '1' : '0';
    const k = Math.max(0, Math.min(1, loft / GLIDE.loft));
    fill.style.transform = `scaleX(${k.toFixed(3)})`;
    fill.style.background = k < GLIDE.loftMin / GLIDE.loft * 1.6 ? '#e0683a' : 'linear-gradient(90deg,#f0dfb4,#9fd4f0)';
    bar.setAttribute('aria-valuenow', String(Math.round(k * 100)));
  }

  return {
    setMode, update, meter, ready,
    /** The actor's body was rebuilt (assets arrived): hang the new one. */
    rebind(a) { const r = rigs.get(a); if (r && r.mv) { releasePivot(a, r); mountPivot(a, r); } },
    forget(a) { const r = rigs.get(a); if (r) drop(a, r); },
    dispose() { disposed = true; for (const off of offs) off?.(); bar?.remove(); for (const [a, r] of [...rigs]) drop(a, r); },
  };
}
