// Travel rig: what a body wears when it glides or rides.
//   glide: a cloth-and-spar wing in the Oath's colours that snaps open, flexes with speed and banks
//          with the turn, and the body hung prone beneath it (the animator holds jump_loop).
//   ride:  a mount body (the stag GLB, tinted and saddled per Oath) under a rider lifted to the saddle.
// Presentation only. The controller owns where the body is; the simulation owns who may glide or ride.
// One rig per actor, built the first time it is needed and hidden, not destroyed, between uses.
import { Group, Mesh, BufferGeometry, BufferAttribute, CylinderGeometry, BoxGeometry, MeshStandardMaterial, Color, DoubleSide } from 'three';
import { OATH_BY_ID } from '@shared/oaths.js';
import { GLIDE, MOUNT } from '@shared/sim/motion.js';
import { createModelBody } from '../models.js';
import { dressDenizen } from '../denizens.js';

const SPAN = 2.5;          // m, half span of the wing
const CHORD = 1.7;         // m, root chord
const HANG = 1.05;         // m above the feet where the body pivots under the wing
const PRONE = 1.12;        // rad the body leans forward in level flight
const ease = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);

/** One half of the wing: a leading spar, two battens and a cloth panel that bellies between them. */
function halfWing(side, cloth, wood) {
  const g = new Group();
  const N = 6, pos = [], idx = [];
  // rows from root (i=0) to tip (i=N); two columns: leading edge and trailing edge, scalloped
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = side * SPAN * t;
    const lead = CHORD * 0.42 - t * t * 0.55, chord = CHORD * (1 - 0.62 * t);
    const scallop = Math.sin(t * Math.PI * 3) ** 2 * 0.16 * (1 - t);
    pos.push(x, 0.02, lead, x, -0.05 * Math.sin(t * Math.PI), lead - chord * 0.5, x, 0, lead - chord + scallop);
  }
  for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) {
    const a = i * 3 + c, b = a + 3;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const panel = new Mesh(geo, cloth); panel.castShadow = true; g.add(panel);
  const spar = new Mesh(new CylinderGeometry(0.022, 0.034, SPAN * 1.03, 6), wood);
  spar.rotation.z = Math.PI / 2; spar.rotation.y = side * 0.215; spar.position.set(side * SPAN * 0.5, 0.03, CHORD * 0.42 - 0.2);
  g.add(spar);
  for (const t of [0.34, 0.68]) {
    const len = CHORD * (1 - 0.62 * t), batten = new Mesh(new CylinderGeometry(0.012, 0.012, len, 5), wood);
    batten.rotation.x = Math.PI / 2; batten.position.set(side * SPAN * t, 0.015, CHORD * 0.42 - t * t * 0.55 - len / 2);
    g.add(batten);
  }
  return g;
}

function buildGlider(oath) {
  const o = OATH_BY_ID[oath], pal = o?.palette ?? {};
  const cloth = new MeshStandardMaterial({ color: new Color(pal.secondary ?? '#c8b49a').lerp(new Color('#efe6d2'), 0.35), roughness: 0.86, metalness: 0, side: DoubleSide, emissive: new Color(o?.accent ?? '#000000'), emissiveIntensity: 0.06 });
  const trim = new MeshStandardMaterial({ color: pal.accent ?? o?.accent ?? '#8a6a4a', roughness: 0.7, side: DoubleSide });
  const wood = new MeshStandardMaterial({ color: pal.trim ?? '#6b4a2c', roughness: 0.8 });
  const root = new Group(); root.name = 'Glider';
  const left = halfWing(1, cloth, wood), right = halfWing(-1, cloth, wood);
  const keel = new Mesh(new CylinderGeometry(0.026, 0.026, CHORD * 1.12, 6), wood); keel.rotation.x = Math.PI / 2; keel.position.z = -CHORD * 0.12;
  const bar = new Mesh(new CylinderGeometry(0.02, 0.02, 0.9, 6), wood); bar.rotation.z = Math.PI / 2; bar.position.set(0, -0.42, 0.2);
  const pennant = new Mesh(new BoxGeometry(0.16, 0.012, 0.7), trim); pennant.position.set(0, 0.03, -CHORD * 0.72);
  for (const sx of [-0.42, 0.42]) { const strut = new Mesh(new CylinderGeometry(0.012, 0.012, 0.6, 5), wood); strut.position.set(sx * 0.9, -0.21, 0.2); strut.rotation.z = -sx * 0.35; root.add(strut); }
  root.add(left, right, keel, bar, pennant);
  return { root, left, right, pennant, materials: [cloth, trim, wood], open: 0, vel: 0 };
}

/** Saddle, blanket and reins in the Oath's colours, sized to the mount's back. */
function buildTack(oath, back, length) {
  const o = OATH_BY_ID[oath], pal = o?.palette ?? {};
  const leather = new MeshStandardMaterial({ color: '#4a3324', roughness: 0.75 });
  const blanketM = new MeshStandardMaterial({ color: pal.secondary ?? '#8a6a4a', roughness: 0.9 });
  const trimM = new MeshStandardMaterial({ color: o?.accent ?? '#d8b25a', roughness: 0.5, metalness: 0.3 });
  const g = new Group(); g.name = 'Tack';
  const blanket = new Mesh(new BoxGeometry(0.62, 0.05, length * 0.42), blanketM); blanket.position.y = back + 0.02;
  const edge = new Mesh(new BoxGeometry(0.66, 0.03, length * 0.44), trimM); edge.position.y = back - 0.005;
  const seat = new Mesh(new BoxGeometry(0.4, 0.09, length * 0.26), leather); seat.position.y = back + 0.08;
  const pommel = new Mesh(new BoxGeometry(0.2, 0.14, 0.08), leather); pommel.position.set(0, back + 0.16, length * 0.13);
  const cantle = new Mesh(new BoxGeometry(0.34, 0.16, 0.07), leather); cantle.position.set(0, back + 0.17, -length * 0.13);
  g.add(edge, blanket, seat, pommel, cantle);
  for (const sx of [-1, 1]) {
    const girth = new Mesh(new BoxGeometry(0.03, back * 0.42, 0.09), leather); girth.position.set(sx * 0.32, back - back * 0.2, 0);
    const stirrup = new Mesh(new BoxGeometry(0.05, 0.05, 0.14), trimM); stirrup.position.set(sx * 0.36, back - 0.52, 0.05);
    const rein = new Mesh(new CylinderGeometry(0.008, 0.008, length * 0.5, 4), leather); rein.rotation.x = Math.PI / 2 - 0.25; rein.position.set(sx * 0.1, back + 0.32, length * 0.36);
    g.add(girth, stirrup, rein);
  }
  for (const m of g.children) { m.castShadow = true; }
  return { root: g, materials: [leather, blanketM, trimM] };
}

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
    if (r.pivot) { a.root.remove(r.pivot); r.pivot = null; r.inner = null; }
  }

  function ensureSteed(a, r) {
    if (r.steedHolder || !assets) return;
    const holder = r.steedHolder = new Group(); holder.name = 'Mount'; a.root.add(holder);
    const oath = a.oath;
    Promise.resolve(assets.creatureUrl(MOUNT.id, oath)).then((url) => url && assets.load(url)).then((gltf) => {
      if (!gltf || disposed || rigs.get(a) !== r || r.steedHolder !== holder) return;
      const body = r.steed = createModelBody(gltf, holder); body.setVisible?.(true); body.setFade?.(1);
      // A living coat, not the bare model: the same skin, fur and eyes the wild stags wear, harness-coloured by Oath.
      const o = OATH_BY_ID[oath]?.palette;
      if (o) try { dressDenizen(body, { kind: 'mob', oath, creature: { id: 'mount-stag', archetype: 'stag', role: 'normal', oath, scale: 1, tint: { body: '#8d6c4c', secondary: '#d8c6a2', accent: o.secondary, glow: o.glow } } }, null, ctx.world?.wetness ?? { value: 0 }, ctx.quality?.name === 'low'); } catch (err) { console.warn('[travel] mount coat', err); }
      for (const m of body.meshes ?? []) { m.castShadow = shadows(); m.receiveShadow = true; }
      // size the animal so its back is at saddle height, whatever the model's own scale
      const h = body.height || 2.1, k = (MOUNT.saddle / 0.62) / h; // the back sits at about 0.62 of a stag's height, antlers included
      holder.scale.setScalar(k);
      r.back = MOUNT.saddle - 0.14;
      r.tack = buildTack(oath, (r.back - 0.1) / k, 1.9 / k * 0.8); holder.add(r.tack.root);
      body.animator?.setState?.('loco');
    }).catch((err) => console.warn('[travel] mount body', err));
  }

  function setMode(a, mv, mt) {
    if (!a) return;
    const r = rigOf(a);
    mv = mv || '';
    if (r.mv === mv) return;
    const was = r.mv; r.mv = mv; r.mt = mt ?? null;
    if (mv === 'glide') {
      if (!r.glider) { r.glider = buildGlider(a.oath); a.root.add(r.glider.root); }
      r.glider.root.visible = true; r.glider.open = 0; r.glider.vel = 0;
    }
    if (mv === 'ride') { ensureSteed(a, r); if (r.steedHolder) r.steedHolder.visible = true; }
    if (was === 'ride' && r.steedHolder) r.steedHolder.visible = false;
    if (mv && a.body?.animator && !a.isSelf) a.body.animator.setState(mv === 'glide' ? 'glide' : 'ride');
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
          G.pennant.rotation.x = Math.sin(performance.now() * 0.012) * 0.12 * Math.min(1, speed / GLIDE.cruise);
        }
      }
      if (r.mv !== 'glide') { r.lean = ease(r.lean, 0, 12, dt); r.roll = ease(r.roll, 0, 12, dt); }
      // ---- ride
      if (r.steedHolder) {
        const on = r.mv === 'ride';
        r.lift = ease(r.lift, on ? (r.back ?? MOUNT.saddle) : 0, 10, dt);
        if (on && r.steed?.animator) {
          const an = r.steed.animator;
          an.speed = speed; an.forward = 1; an.lateral = 0;
          const air = a.controller ? !a.controller.grounded : false;
          if (air && an.state !== 'jump' && an.state !== 'fall') an.setState('jump'); else if (!air && an.state !== 'loco') an.setState('loco');
          an.update(dt);
          // the rider leans into the pace and the turn, and rises with the gait
          r.gallop += dt * (4 + speed * 0.75);
          r.gy = speed > 1 ? Math.abs(Math.sin(r.gallop)) * Math.min(0.07, speed * 0.006) : 0;
          r.lean = ease(r.lean, Math.min(0.28, speed / MOUNT.gallop * 0.26), 6, dt);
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
    releasePivot(a, r);
    if (r.glider) { a.root.remove(r.glider.root); for (const m of r.glider.materials) m.dispose(); r.glider.root.traverse((o) => o.geometry?.dispose()); }
    if (r.steedHolder) { a.root.remove(r.steedHolder); r.steed?.dispose?.(); if (r.tack) { for (const m of r.tack.materials) m.dispose(); r.tack.root.traverse((o) => o.geometry?.dispose()); } }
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
    setMode, update, meter,
    /** The actor's body was rebuilt (assets arrived): hang the new one. */
    rebind(a) { const r = rigs.get(a); if (r && r.mv) { releasePivot(a, r); mountPivot(a, r); } },
    forget(a) { const r = rigs.get(a); if (r) drop(a, r); },
    dispose() { disposed = true; for (const off of offs) off?.(); bar?.remove(); for (const [a, r] of [...rigs]) drop(a, r); },
  };
}
