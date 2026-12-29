// The solid half of the action effects: what an Oath throws, how it strikes, and what a creature's blow tears out of
// the ground. signature-shapes.js draws them, this file grows them, moves them and paints them.
//
// Two draws each on every tier: the solid body, which carries its own thin dark edge, and the air it moves
// (signature-surface.js). No glow is needed to read one, so they show on snow, at noon, on the low tier and with bloom
// off. Every mesh is made at start and pooled, and all share two programs, so the first swing of a fight compiles nothing.
import { Group, Mesh, Vector3 } from 'three';
import { STRIKE_TIME, SHOTS, STRIKES, BURSTS, creatureShot, eruption, sculptor } from './signature-shapes.js';
import { paintOf, surfaces } from './signature-surface.js';
export { paintOf };

const HOLD_SHOT = [.05, 1e6, 1], ERUPT = [.09, .34, .5], BURST = [.07, .1, .3];
// How far a piece falls as it comes apart, in metres: what is heavy or wet drops, what burns does not.
const FALL = [0, .25, 0, .6, .5, -.1, .2, .5, -.15, -.1, -.1, .7, 0, 0, .15];
const NOON = new Vector3(-8, 14, -6).normalize();
const _s = new Vector3(), _p = new Vector3();

/** `sun()` may name the light the scene is lit by, so a wet thing shines on the side the day is on. */
export function createSignatures(root, tier, sun = () => null) {
  const group = new Group(); group.name = 'Signatures'; group.visible = false; root.add(group);
  const shapes = new Map(), detail = tier.name === 'low' ? .55 : tier.name === 'medium' ? .75 : 1, fine = detail === 1 ? 1 : detail - .15, light = { value: NOON.clone() }, day = { value: 1 };
  /** One geometry per thing drawn, made when first asked for. Eruptions come in many sizes: the oldest are let go. */
  function shape(key, draw) {
    let g = shapes.get(key);
    if (g) { shapes.delete(key); shapes.set(key, g); return g; }
    const s = sculptor(fine); draw(s.pen); shapes.set(key, g = s.build());
    if (shapes.size > 96) for (const [k, old] of shapes) if (k.startsWith('erupt') && !units.some((u) => u.live && u.body.geometry === old.body)) { old.body.dispose(); old.air?.dispose(); shapes.delete(k); break; }
    return g;
  }
  const units = [];
  const first = (() => { const s = sculptor(fine); SHOTS.fire(s.pen); return s.build(); })(); shapes.set('shot/fire', first);
  function unit(kind) {
    const own = (v) => ({ value: v }), uniforms = { uAge: own(0), uClock: own(0), uSpread: own(0), uShot: own(kind === 'shot' ? 1 : 0), uInk: own(.02), uFall: own(0), uLife: own(new Vector3(.06, .1, .1)), uGain: own(1), uKind: own(0), uStuff: own(0), uSun: light, uDay: day,
      uCore: own([1, 1, 1]), uMid: own([1, 1, 1]), uDark: own([0, 0, 0]), uRim: own([1, 1, 1]), uInkColor: own([0, 0, 0]) };
    const { solid, air } = surfaces(uniforms, detail > .6); solid.userData.fightBrief = kind !== 'erupt';
    const u = { kind, live: false, at: 0, uniforms, owner: null }, holder = new Group(); holder.visible = false;
    const body = new Mesh(first.body, solid), veil = new Mesh(first.air, air); veil.renderOrder = 5;
    for (const m of [body, veil]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; holder.add(m); }
    group.add(holder); u.holder = holder; u.body = body; u.veil = veil; units.push(u); return u;
  }
  const few = tier.name === 'low';
  for (const [kind, n] of [['shot', few ? 6 : 10], ['strike', few ? 4 : 7], ['erupt', few ? 3 : 6], ['burst', few ? 3 : 6]]) for (let i = 0; i < n; i++) unit(kind);

  let serial = 0;
  function take(kind, geometry, key, life, name) {
    let u = null;
    for (const v of units) if (v.kind === kind && (!u || (v.live ? 1 : 0) - (u.live ? 1 : 0) < 0 || v.live === u.live && v.at < u.at)) u = v;
    if (u.live) { const lost = u.owner; free(u); lost?.(); }
    const c = paintOf(key), q = u.uniforms;
    group.visible = true;
    u.live = true; u.at = ++serial; u.serial = serial; u.body.geometry = geometry.body; if (geometry.air) u.veil.geometry = geometry.air; u.veil.visible = !!geometry.air; u.body.name = name; u.veil.name = name + ':air';
    q.uCore.value = c.core; q.uMid.value = c.mid; q.uDark.value = c.dark; q.uRim.value = c.rim; q.uInkColor.value = c.ink; q.uKind.value = c.kind; q.uStuff.value = c.stuff; q.uFall.value = kind === 'shot' ? 0 : FALL[c.kind];
    q.uAge.value = 0; q.uSpread.value = 0; q.uClock.value = (serial * .37) % 5; q.uLife.value.set(...life);
    u.holder.visible = true; u.holder.rotation.set(0, 0, 0, 'YXZ'); u.holder.scale.set(1, 1, 1);
    return u;
  }
  function free(u) { u.live = false; u.owner = null; u.holder.visible = false; group.visible = units.some((v) => v.live); }
  /** An outline of about the same width on the screen at any distance, never thicker than the thing deserves. */
  function outline(u, eye) { const d = eye ? _p.copy(u.holder.position).distanceTo(eye) : 8; u.uniforms.uInk.value = Math.min(.045, .004 + d * .0015) / Math.max(.2, u.holder.scale.x); }

  return {
    group, paintOf,
    /** A shot in flight. The caller moves `holder`; +z is forward. */
    shot(key, size, { mob = false } = {}) {
      const u = take('shot', mob ? shape('mob/' + key, (p) => creatureShot(p, key)) : shape('shot/' + key, (p) => (SHOTS[key] ?? SHOTS.arcane)(p)), key, HOLD_SHOT, `BoltBody:${mob ? 'mob' : 'oath'}:${key}`), id = u.serial;
      u.holder.scale.setScalar(size);
      return { holder: u.holder, uniforms: u.uniforms, set evicted(fn) { u.owner = fn; }, get live() { return u.live && u.serial === id; }, stop() { if (u.live && u.serial === id) free(u); } };
    },
    /** A strike at the striker's feet. `hand` 1 or -1, `end` for the blow that closes a chain. */
    strike(key, { x, y, z, yaw, size = 1, hand = 1, end = false, life = null, paint = key }) {
      const u = take('strike', shape(`strike/${key}/${hand}/${end ? 1 : 0}`, (p) => (STRIKES[key] ?? STRIKES.arcane)(p, hand, end)), paint, Object.values(life ?? STRIKE_TIME[key] ?? STRIKE_TIME.arcane), `OathStrike:${key}`), id = u.serial;
      u.holder.position.set(x, y, z); u.holder.rotation.y = yaw; u.holder.scale.setScalar(size);
      return { holder: u.holder, get live() { return u.live && u.serial === id; }, stop() { if (u.live && u.serial === id) free(u); } };
    },
    /** Where a creature's blow lands. `area` as eruption() takes it, in metres. */
    erupt(key, at, yaw, area) {
      const q = (v, s) => Math.round(v / s) * s, a = { kind: area.kind ?? 'circle', reach: Math.max(1, q(area.reach, .5)), half: q(Math.min(Math.PI, area.half ?? Math.PI), .2), width: Math.max(.5, q(area.width ?? 2, .5)), inner: q(area.inner ?? 0, .5), detail };
      if (a.half > 3) a.half = Math.PI;
      const u = take('erupt', shape(`erupt/${key}/${Object.values(a).join('/')}`, (p) => eruption(p, key, a)), key, ERUPT, `Eruption:${key}`), id = u.serial;
      u.holder.position.set(at.x, at.y ?? 0, at.z); u.holder.rotation.y = yaw ?? 0;
      return { holder: u.holder, get live() { return u.live && u.serial === id; }, stop() { if (u.live && u.serial === id) free(u); } };
    },
    /** A shot coming apart at `at`, flying along `yaw`. */
    burst(key, at, yaw, size = 1) {
      const u = take('burst', shape('burst/' + key, (p) => (BURSTS[key] ?? BURSTS.arcane)(p)), key, BURST, `OathBurst:${key}`);
      u.holder.position.set(at.x, at.y, at.z); u.holder.rotation.y = yaw; u.holder.scale.setScalar(size);
    },
    /** Draw an Oath's own things before they are first wanted. */
    prepare(key) { if (!SHOTS[key]) return; shape('shot/' + key, (p) => SHOTS[key](p)); shape('burst/' + key, (p) => BURSTS[key](p)); for (const s of [1, -1]) for (const e of [0, 1]) shape(`strike/${key}/${s}/${e}`, (p) => STRIKES[key](p, s, !!e)); },
    update(dt, camera) {
      const eye = camera ? _s.setFromMatrixPosition(camera.matrixWorld) : null;
      const s = group.visible ? sun() : null;
      if (s?.position) { light.value.copy(s.position); if (s.target) light.value.sub(s.target.position); light.value.y = Math.max(light.value.y, .2); light.value.normalize(); day.value = .45 + .55 * Math.min(1, s.intensity / 1.4); }
      for (const u of units) {
        if (!u.live) continue;
        const q = u.uniforms; q.uAge.value += dt; q.uClock.value += dt; outline(u, eye);
        if (u.kind !== 'shot') { const l = q.uLife.value; if (q.uAge.value > l.x + l.y + l.z + .26) free(u); }
      }
    },
    clear() { for (const u of units) if (u.live) free(u); },
    get inUse() { let n = 0; for (const u of units) if (u.live) n++; return n; },
    dispose() { for (const u of units) { u.body.material.dispose(); u.veil.material.dispose(); } for (const g of shapes.values()) { g.body.dispose(); g.air?.dispose(); } shapes.clear(); group.removeFromParent(); },
  };
}
