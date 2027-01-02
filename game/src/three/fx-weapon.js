// Weapon geometry for action FX: where a hero's blade (or focus) is in the world right now, and an
// analytic swing arc for bodies without a hand socket (creatures, the review stage, remote actors
// whose body has not streamed in). Read-only with respect to the actor: nothing here moves a body.
//
// Weapons are modelled in metres along +Y of the right-hand socket (see actor-weapons.js), and the
// canon skinned weapons are authored on the same socket axis, so the blade is hand + axis * reach.
import { Vector3 } from 'three';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { buildCut } from './fx-trail.js';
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

/**
 * lead: seconds before contact in which the stroke is looked for. sweep: seconds the edge takes past contact. life: seconds
 * it burns away in. over: reach past the true tip. arc: a slash (rad). jab: the widest a dagger, a fist or a palm may draw,
 * which is otherwise what it truly swept. open: how squarely a slash must face the eye (1: full on), and roll: how far (rad) it
 * may be turned about the blade to do so; lean: and how far off it, when the blade points straight away from the eye. line: share of the tip's path that runs straight out, past which it is a thrust.
 */
export const CUT = Object.freeze({ lead: .18, sweep: .06, life: .2, over: 1.18, arc: 2.8, jab: 1.5, least: .7, line: .5, open: .6, roll: 1, lean: .42 });
const KNIVES = new Set(['short_blades', 'martial', 'integrated']), STEEL = new Set(['swords', 'short_blades', 'heavy_impact', 'polearms', 'flexible', 'shields', 'martial', 'integrated', 'manifested']), SAMPLES = 32;
const _hilt = new Vector3(), _point = new Vector3(), _n = new Vector3(), _x = new Vector3(), _y = new Vector3(), _v = new Vector3(), _w = new Vector3();
/** Whether this blow is drawn as wide as it was swung and no wider. */
const narrow = (caster) => caster.lastMove === 'dash_strike' || caster.lastMove === 'cast_release' || KNIVES.has(caster.body?.arsenalHandle?.entry?.family) && !/twin/.test(caster.body.arsenalHandle.id);

/**
 * The one smooth cut that a handful of blade samples belong to. `tips` and `hilts` are xyz triples about the chest, `times`
 * seconds from contact (negative before it), `ry` the way the body faces, `low` how far down the ground is, `least` how far
 * arm and steel go at full stretch, `view` the way to the eye.
 *
 * Nothing here asks how fast a swing ought to be: clips differ tenfold and many spend their speed before the frame that
 * lands. The stroke is the fastest stretch nearest the blow, grown both ways while the tip keeps its heading, which leaves
 * out the wind-up and the recoil. Its swept area gives the plane, the tip at contact the heading and the radius; a curve drawn on those
 * can not hook. Returns null only when the blade never moved.
 */
export function fitCut(tips, hilts, times, count, { ry = 0, low = 1.1, tight = false, least = 0, view = null } = {}) {
  const at = (a, i, out) => out.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), step = (i, out) => at(tips, i, out).sub(at(tips, i - 1, _w));
  const same = (i) => { const a = step(i, _v).length(); _x.copy(_v); const b = step(i + 1, _v).length(); return _x.dot(_v) > .3 * a * b; };
  let best = 0, peak = 0;
  for (let i = 1; i < count; i++) { const k = step(i, _v).length() / Math.max(1e-3, times[i] - times[i - 1]) * Math.max(.05, 1 - Math.abs(times[i]) / CUT.lead); if (k > best) { best = k; peak = i; } }
  if (!(best > .05)) return null;
  let i0 = peak, i1 = peak; while (i0 > 1 && same(i0 - 1)) i0--; while (i1 < count - 1 && same(i1)) i1++;
  let swept = 0, path = 0, out = 0; _n.set(0, 0, 0);
  for (let i = i0; i <= i1; i++) { at(tips, i - 1, _v); at(tips, i, _w); swept += _v.angleTo(_w); path += _v.distanceTo(_w); out += Math.abs(_w.length() - _v.length()); _n.add(_v.cross(_w)); }
  const end = count - 1, forward = new Vector3(Math.sin(ry), 0, Math.cos(ry)); at(tips, end, _point); at(hilts, end, _hilt);
  const blade = _point.distanceTo(_hilt), thrust = tight && out / path > CUT.line;
  if (_n.lengthSq() < 1e-6) _n.crossVectors(_point, step(peak, _v)); // straight out: any plane through the line will do
  if (_n.lengthSq() < 1e-6) _n.set(0, 1, 0).addScaledVector(_point, -_point.y / Math.max(1e-6, _point.lengthSq()));
  _n.normalize();
  // Some clips have drawn the steel in beside the body by the time the blow counts: a cut is never smaller than arm and blade at full stretch.
  // x runs to the tip at contact, y the way it is going, both in the plane; the plane stands off the chest by `off`.
  const off = thrust ? 0 : _point.dot(_n); _x.copy(_point).addScaledVector(_n, -off); const radius = Math.max(.35, thrust ? 0 : least, _x.length()); _x.normalize(); _y.crossVectors(_n, _x).normalize();
  const centre = _n.clone().multiplyScalar(off);
  // Seen along its own plane an arc is a hook or a hair. Roll it about the line to the tip, which stays where the steel is, until it opens.
  if (view && !thrust) {
    _v.copy(view).normalize(); _v.addScaledVector(_x, -_v.dot(_x)); const most = _v.length();
    if (most > .2) { const a = Math.atan2(_v.dot(_y), _v.dot(_n)), to = Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a, turn = Math.sign(to) * Math.min(CUT.roll, Math.max(0, Math.abs(to) - Math.acos(Math.min(1, CUT.open / most)))); _n.applyAxisAngle(_x, -turn); _y.crossVectors(_n, _x); }
    _v.copy(view).normalize(); const d = _v.dot(_n); _v.addScaledVector(_n, -d); const rest = Math.acos(Math.abs(d)) - Math.acos(CUT.open);
    if (rest > 0 && _v.lengthSq() > 1e-4) { const k = Math.min(CUT.lean, rest); _n.multiplyScalar(Math.cos(k)).addScaledVector(_v.normalize(), Math.sin(k) * Math.sign(d || 1)).normalize(); _x.addScaledVector(_n, -_x.dot(_n)).normalize(); _y.crossVectors(_n, _x); }
  }
  const x = _x.clone(), y = _y.clone(), n = _n.clone();
  const wide = tight ? Math.min(CUT.jab, Math.max(CUT.least, swept)) : CUT.arc, fx = forward.dot(x), fy = forward.dot(y), front = Math.hypot(fx, fy), ahead = Math.max(-.9, Math.min(.9, Math.atan2(fy, fx)));
  // Centred on the blade as it lands, leaning to where the foe stands, and never with an end in the ground. The blade stays in it.
  let middle = 0, cost = Infinity;
  if (!thrust) for (let j = -9; j <= 9; j++) {
    const s = j * wide * .05; let under = 0; for (let k = -2; k <= 2; k++) { const a = s + k * wide / 4; under = Math.max(under, -low - centre.y - (Math.cos(a) * x.y + Math.sin(a) * y.y) * radius * CUT.over); }
    const c = s * s + front * (s - ahead) ** 2 + 6 * under; if (c < cost) { cost = c; middle = s; }
  }
  return { centre, x, y, n, radius, reach: radius * CUT.over, width: Math.min(.34 * radius + .08, Math.max(.36, blade * .8)), from: middle - wide / 2, to: middle + wide / 2, angle: thrust ? 0 : wide, swept, thrust };
}

/**
 * The cut an Oath's own steel leaves, in the Oath's two colours, torn the way its element tears. The blade is watched
 * through the wind-up; on the frame it lands the sheet behind it stands, and the edge runs on through the foe. A hit-stop
 * holds the arm but not the cut. Null for a body with no hand to read.
 */
export function bladeArc(ctx, sys, tier, caster, c, contact) {
  // An open palm cuts nothing, unless there is steel in the hand that makes it.
  if (caster.lastMove === 'cast_release' && !STEEL.has(caster.body?.arsenalHandle?.entry?.family) || !weaponSegment(caster, _hilt, _point)) return null;
  const owner = {}, ribbon = sys.weaponRibbons.claim(owner), tips = new Float32Array(SAMPLES * 3), hilts = new Float32Array(SAMPLES * 3), times = new Float32Array(SAMPLES), from = Math.max(0, contact - CUT.lead);
  let alive = true, arm = 0, count = 0, fit = null, since = 0; const feet = new Vector3(), look = { run: 0, age: 0, points: Math.min(ribbon.maxPoints, tier.trailSub > 3 ? 48 : 28) };
  const tall = () => (caster.body?.height ?? 1.8) * (caster.root?.scale?.y ?? 1) * .62;
  ribbon.setColors(c.core, c.mid, slashEdge(c), c.style); owner.evicted = () => { alive = false; };
  return {
    update(dt, clock = 0) {
      if (!alive) return false;
      arm += dt * (ctx.juice?.animScale?.(caster) ?? 1); const p = caster.position, chest = tall();
      if (fit) since += dt;
      else if (arm >= from && weaponSegment(caster, _hilt, _point)) {
        if (count === SAMPLES) { tips.copyWithin(0, 3); hilts.copyWithin(0, 3); times.copyWithin(0, 1); count--; } // a very fast screen: the newest matter
        const j = count * 3; // about the chest, so the run and the lunge of the body are no part of the swing
        tips[j] = _point.x - p.x; tips[j + 1] = _point.y - (p.y ?? 0) - chest; tips[j + 2] = _point.z - p.z;
        hilts[j] = _hilt.x - p.x; hilts[j + 1] = _hilt.y - (p.y ?? 0) - chest; hilts[j + 2] = _hilt.z - p.z; times[count++] = arm - contact;
        if (arm >= contact - dt * .5 && count > 1) {
          let grip = Infinity; for (const side of ['R', 'L']) { const hand = handSocket(caster, side); if (hand) grip = Math.min(grip, hand.getWorldPosition(_n).distanceTo(_point)); }
          const stretch = chest * .46 + Math.max(_hilt.distanceTo(_point), grip < Infinity ? grip : 0); // from the hand: of a polearm only the head is an edge
          const eye = (ctx.camera ?? ctx.actors?.camera)?.position; fit = fitCut(tips, hilts, times, count, { ry: facingOf(caster), low: chest - .04, least: stretch, view: eye ? _w.set(eye.x - p.x, eye.y - (p.y ?? 0) - chest, eye.z - p.z).clone() : null, tight: narrow(caster) });
        }
      }
      if (!fit) { if (arm > contact + .12) this.stop(); return alive; }
      look.run = Math.min(1, since / CUT.sweep); const left = 1 - Math.max(0, since - CUT.sweep) / CUT.life; if (left <= 0) { this.stop(); return false; }
      if (look.run < 1) feet.set(p.x, (p.y ?? 0) + chest, p.z); // it goes with the lunge until it is whole, then hangs where it was cut
      look.age = since / (CUT.sweep + CUT.life);
      ribbon.upload(buildCut(fit, feet, ribbon.rows, look), left, clock);
      return true;
    },
    stop() { if (!alive) return; alive = false; sys.weaponRibbons.release(ribbon, owner); },
    get live() { return alive; },
    get fit() { return fit; },
  };
}
