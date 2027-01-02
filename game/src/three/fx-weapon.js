// Weapon geometry for action FX: where a hero's blade (or focus) is in the world right now, and an
// analytic swing arc for bodies without a hand socket (creatures, the review stage, remote actors
// whose body has not streamed in). Read-only with respect to the actor: nothing here moves a body.
//
// Weapons are modelled in metres along +Y of the right-hand socket (see actor-weapons.js), and the
// canon skinned weapons are authored on the same socket axis, so the blade is hand + axis * reach.
import { Vector3 } from 'three';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { TrailBuffer, buildRibbon } from './fx-trail.js';
import { hdr } from './fx-palette.js';

// Reach (m from the grip to the tip) per weapon family, matched against the Oath weapon name.
const REACH = [
  [/staff|focus|scythe|hammer|mace/, 1.15], [/rapier/, 0.98], [/whip|lash|flail/, 1.05],
  [/fan/, 0.55], [/gauntlet|ring/, 0.28], [/bow|crossbow|cannon|repeater/, 0.6], [/codex|shield/, 0.45],
  [/saber|sabre|sword|blade|cleaver|wedge|crescent/, 0.86],
];
export function weaponName(actor) { return OATH_BY_ID[actor?.oath]?.[actor?.cls]?.weapon ?? ''; }
export function weaponReach(actor) {
  const name = weaponName(actor);
  for (const [re, r] of REACH) if (re.test(name)) return r;
  return actor?.kind === 'mob' ? 0.7 : 0.85;
}

const _axis = new Vector3();
/** The actor's right-hand socket, or null when the body has none (only the root). */
export function handSocket(actor, side = 'R') {
  const s = actor?.body?.sockets;
  if (!s) return null;
  const direct = s[`socket.hand.${side}`] ?? s[`hand.${side}`] ?? s[side === 'R' ? 'RightHand' : 'LeftHand'];
  if (direct) return direct;
  // rigs that name the bone differently (mixamorigRightHand, hand_r, Hand.R ...): search once, cache
  const cache = actor.body._fxHands ??= {};
  if (!(side in cache)) {
    const re = side === 'R' ? /(right.?hand|hand[._]?r)$/i : /(left.?hand|hand[._]?l)$/i;
    cache[side] = Object.entries(s).find(([k]) => re.test(k))?.[1] ?? null;
  }
  return cache[side];
}

/** World grip and tip of the weapon. Returns false (outputs untouched) without a hand socket. */
export function weaponSegment(actor, base, tip, reach = weaponReach(actor)) {
  // A carried arsenal weapon knows where its own edge is (authored edge.base / edge.tip): use that when it is in hand.
  const held = actor?.body?.arsenalHandle;
  if (held?.held && !held.stowed && held.edge?.base?.parent && held.edge.tip?.parent) {
    held.edge.base.getWorldPosition(base); held.edge.tip.getWorldPosition(tip);
    // A hammer head or a muzzle is a short edge: the trail then runs from the grip instead.
    if (base.distanceToSquared(tip) < 0.09) held.holder.getWorldPosition(base);
    if (base.distanceToSquared(tip) > 1e-4) return true;
  }
  const hand = handSocket(actor, 'R');
  if (!hand?.getWorldPosition) return false;
  hand.getWorldPosition(base);
  _axis.set(0, 1, 0);
  hand.localToWorld(_axis).sub(base);
  const len = _axis.length();
  if (!(len > 1e-6)) return false;
  tip.copy(base).addScaledVector(_axis, reach / len);
  return true;
}

const SHOOTS = new Set(['archery', 'tech_ranged', 'casting_implements', 'ritual', 'integrated']);
/** Where a shot leaves the carried weapon (its vfx.muzzle), or false when nothing in hand has one. */
export function weaponMuzzle(actor, out) {
  const held = actor?.body?.arsenalHandle, node = held?.held && !held.stowed ? held.edge?.muzzle : null;
  if (!node?.parent) return false;
  node.getWorldPosition(out);
  return true;
}

/** World position of a hand (or a sensible chest-height fallback in front of the actor). */
export function handPoint(actor, side, out, forward = 0.45) {
  // Bolts and shots leave the weapon itself when the hero carries one that shoots or channels.
  if (side === 'R' && SHOOTS.has(actor?.body?.arsenalHandle?.entry?.family) && weaponMuzzle(actor, out)) return out;
  const hand = handSocket(actor, side);
  if (hand?.getWorldPosition) return hand.getWorldPosition(out);
  const p = actor?.position ?? actor?.root?.position;
  const ry = facingOf(actor);
  const h = (actor?.body?.height ?? actor?.height ?? 1.8) * (actor?.root?.scale?.y ?? 1);
  const lateral = side === 'L' ? -0.22 : side === 'R' ? 0.22 : 0;
  // the actor's right is (-cos ry, 0, sin ry): facing +Z, the right hand is on -X
  out.set((p?.x ?? 0) + Math.sin(ry) * forward - Math.cos(ry) * lateral, (p?.y ?? 0) + h * 0.62, (p?.z ?? 0) + Math.cos(ry) * forward + Math.sin(ry) * lateral);
  return out;
}

/** Yaw the actor faces (rotation.y convention: forward = (sin ry, 0, cos ry)). */
export function facingOf(actor, dir = null) {
  if (dir && Number.isFinite(dir.x) && Number.isFinite(dir.z) && Math.hypot(dir.x, dir.z) > 1e-3) return Math.atan2(dir.x, dir.z);
  if (Number.isFinite(actor?.facing)) return actor.facing;
  return actor?.root?.rotation?.y ?? 0;
}

// Three swing shapes of the combo (attack_1..3): forehand diagonal, backhand diagonal, rising overhead.
export const SWINGS = Object.freeze([
  { from: 1.95, to: -1.35, roll: -0.42, lift: 0.05 },
  { from: -1.9, to: 1.4, roll: 0.5, lift: 0.0 },
  { from: 2.3, to: -0.9, roll: 1.35, lift: 0.15 },
]);
export const easeOutCubic = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/**
 * Analytic swing sample at progress t (0..1). Writes grip `base` and `tip` in world space around an
 * actor at `pos` facing `ry`. `reach` is the blade length, `height` the body height.
 */
export function swingPoint(pos, ry, swing, t, reach, height, base, tip) {
  const s = SWINGS[((swing % 3) + 3) % 3];
  const th = s.from + (s.to - s.from) * easeOutCubic(t);
  // arc in the actor frame: x right, y up, z forward; then rolled about the forward axis
  const lx = Math.sin(th), lz = Math.cos(th);
  const cr = Math.cos(s.roll), sr = Math.sin(s.roll);
  const rx = lx * cr, ry2 = lx * sr, rz = lz;
  const fx = Math.sin(ry), fz = Math.cos(ry), rgx = -Math.cos(ry), rgz = Math.sin(ry);
  const cy = (pos?.y ?? 0) + height * (0.6 + s.lift);
  const wx = rgx * rx + fx * rz, wz = rgz * rx + fz * rz, wy = ry2;
  const grip = 0.32, r = grip + reach * 1.05;
  base.set((pos?.x ?? 0) + wx * grip, cy + wy * grip, (pos?.z ?? 0) + wz * grip);
  tip.set((pos?.x ?? 0) + wx * r, cy + wy * r, (pos?.z ?? 0) + wz * r);
  return tip;
}

/** The second colour of a cut: what its torn edge burns in, against the element's own. Each is taken from the Oath's livery. */
export const SLASH_EDGE = Object.freeze({ fire: '#e0203c', frost: '#2f62ff', storm: '#f08a3a', water: '#e0b050', earth: '#a45cf0', wind: '#e0502e', nature: '#f2a22a', poison: '#8a4ae0', light: '#f0702e', cosmic: '#3fa8ff', shadow: '#e0407a', blood: '#ff9a4a', arcane: '#35c8f0', time: '#2fb0a8', tech: '#ff8a34' });
/** That colour for a resolved palette (fx-layer.js `colors`), linear; a school with no livery of its own keeps its rim. */
export const slashEdge = (c) => SLASH_EDGE[c.key] ? hdr(SLASH_EDGE[c.key], 1.1) : c.rim;

/** Seconds of the swing drawn before and after contact, seconds it takes to burn away, reach past the true tip, widest sweep (rad), the tip speed (m/s) under which an arm is not cutting, and the path (m) that makes a cut of a sweep. */
export const CUT = Object.freeze({ lead: .17, follow: .1, life: .2, over: 1.18, arc: 2.8, slow: 3.5, cut: 1.1 });
const _hilt = new Vector3(), _point = new Vector3(), _step = new Vector3();
/**
 * The cut an Oath's own steel leaves: the path the blade truly takes through the blow, in the Oath's two colours, torn the
 * way its element tears. `contact` is where the clip lands. A hit-stop holds the arm that draws it, while the sheet already
 * drawn goes on burning away. Only the one sweep that lands is a cut: the wind-up before it and the arm coming back are
 * slow or run the other way, and drawn they would kink it. Null for a hand that swings nothing.
 */
export function bladeArc(ctx, sys, tier, caster, c, contact) {
  if (caster.lastMove === 'cast_release' || !weaponSegment(caster, _hilt, _point)) return null;
  const owner = {}, ribbon = sys.weaponRibbons.claim(owner), buf = new TrailBuffer(64), from = Math.max(0, contact - CUT.lead), to = contact + CUT.follow;
  const shape = { life: CUT.life + CUT.follow + CUT.lead, maxSub: tier.trailSub, maxPoints: ribbon.maxPoints, refSpeed: 7, minWidth: .12, crescent: 1, over: CUT.over };
  let alive = true, arm = 0, age = 0, ended = 0, run = 0, top = 0; const tip = new Vector3(), way = new Vector3(), feet = new Vector3();
  ribbon.setColors(c.core, c.mid, slashEdge(c), c.style); owner.evicted = () => { alive = false; };
  return {
    update(dt, clock = 0) {
      if (!alive) return false;
      const rate = ctx.juice?.animScale?.(caster) ?? 1; age += dt; arm += dt * rate;
      if (arm >= from && !ended) {
        const p = caster.position, seen = weaponSegment(caster, _hilt, _point);
        if (seen && rate > .5 && dt > 0) {
          // The tip's own travel, the run of the body taken out.
          _step.copy(_point).sub(tip); _step.x -= p.x - feet.x; _step.z -= p.z - feet.z; const far = _step.length();
          const idle = buf.count > 0 && (far / dt < Math.max(CUT.slow, top * .3) || _step.dot(way) < .3 * far * way.length());
          if (idle && run >= CUT.cut) ended = age; else if (idle) { buf.clear(); run = top = 0; } else if (buf.count) { run += far; top = Math.max(top, far / dt); }
          if (arm - dt * rate >= from) way.copy(_step); else way.set(0, 0, 0); // the first step has nowhere to have come from
        }
        tip.copy(_point); feet.set(p.x, 0, p.z);
        if (seen && !ended) buf.push(age, _hilt.x, _hilt.y, _hilt.z, _point.x, _point.y, _point.z);
        buf.trim(p.x, (p.y ?? 0) + (caster.body?.height ?? 1.8) * (caster.root?.scale?.y ?? 1) * .62, p.z, CUT.arc);
        if (arm >= to && !ended) ended = age;
      }
      const left = ended ? 1 - (age - ended) / CUT.life : 1; if (left <= 0) { this.stop(); return false; }
      ribbon.upload(buildRibbon(buf, age, ribbon.rows, shape), left, clock);
      return true;
    },
    stop() { if (!alive) return; alive = false; sys.weaponRibbons.release(ribbon, owner); },
    get live() { return alive; },
  };
}
