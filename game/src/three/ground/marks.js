// Every foot that comes down near the player: it leaves a print in the ground (prints.js) and throws some of it up (clods.js).
// Heroes step when their own animation strikes; everything else by the ground it covers. `ground:stamp` lets a blow, a
// landing or a spell leave a mark of its own. The same bodies part the grass they stand in (bend.js).
import * as THREE from 'three';
import { createPrintMap, wearRate } from './prints.js';
import { createBendMap } from './bend.js';
import { YIELD, TREADS, treadOf, wadeOf, groundUnder, walk, footAt, strikeBetween } from './footfall.js';
import { createClods } from './clods.js';

const NEAR = { low: 11, medium: 15, high: 15.5, ultra: 15.5 }, SCAN = 3; // metres from the player that a step is looked at; frames between looks at the crowd
const HOOVED = /stag|hind|deer|doe|fawn|calf|boar|sow|pig|chamois|ibex|mouflon|bison|elk|horse|haflinger|friesian|pony|mule|donkey|bull|cow|swiss|angus|galloway|limousin|jersey|buffalo|goat|sheep|merino|ram|lamb|alpaca|llama|foal|simmental|highland/;
const PAWED = /fox|wolf|lynx|bear|badger|jackal|dog|collie|labrador|terrier|chow/, LARGE = /stag|bison|elk|horse|haflinger|friesian|bull|cow|swiss|angus|galloway|limousin|jersey|buffalo|bear/, SMALL = /fawn|calf|piglet|lamb|kid|foal|cria|roe|goat|sheep|merino|ram|fox|terrier|dachshund/;
/** How an animal of the wild, or a farm, treads: [tread, scale], or null for the small things that leave no mark to speak of. */
export const wildTread = (key) => { const t = HOOVED.test(key) ? TREADS.stag : PAWED.test(key) ? TREADS.hound : null; return t && [t, LARGE.test(key) ? 1.05 : SMALL.test(key) ? .55 : .8]; };
const EVENTS = { foot: 1, hoof: 1, paw: 1, claw: 1, skid: 1, crater: 1 };
const _v = new THREE.Vector3();

export function createGroundMarks(ctx, { paint = null, sample = null } = {}) {
  const tier = ctx.quality?.name ?? 'high', map = createPrintMap(tier), bends = createBendMap(tier), grass = bends.field, clods = createClods(ctx), field = map.field, near = NEAR[tier] ?? NEAR.high;
  const bodies = new WeakMap(), under = { kind: 'none', colour: new THREE.Color(), wet: 0 }, offs = [], wind = { x: 2, z: 0 }; let frame = 0, slow = 0, disposed = false, counts = { prints: 0 };
  const height = (x, z) => ctx.world?.heightAt?.(x, z) ?? 0, look = (x, z) => groundUnder(x, z, sample?.(x, z), paint, under);
  const calm = () => !!ctx.actors?.orbit?.reducedMotion;
  const stateOf = (who) => { let s = bodies.get(who); if (!s) bodies.set(who, s = { side: 1, phase: null, was: 'loco', fast: 0, fastAt: 0 }); return s; };

  /** One print. `deep` is the weight on it. Returns what was underfoot. */
  function press(x, z, yaw, side, kind, size, deep = 1) {
    const ground = look(x, z), give = YIELD[ground.kind]; if (!give.depth) return ground;
    // Small feet carry less; a light tread in sand is still a tread.
    const scale = kind === 'skid' ? 1 : Math.min(2.2, Math.max(.35, size / .3));
    if (field.stamp({ x, z, yaw, side, kind, size, rim: give.rim, depth: give.depth * deep * Math.sqrt(scale) })) counts.prints++;
    return ground;
  }
  let body = null, pace = 0, way = 0, build = 1, tread = TREADS.person, base = 0;
  const fall = (x, z, yaw, side) => {
    const ground = press(x, z, yaw, side, tread.kind, tread.size * build, tread.weight * (.82 + Math.min(.4, pace * .045)));
    if (YIELD[ground.kind].loose) clods.kick(x, Math.max(height(x, z), base), z, way, pace, ground, YIELD[ground.kind].loose, { weight: tread.weight * build * (tread === TREADS.person ? 1 : 1.5), calm: calm() });
  };
  function paced(who, of, x, y, z, yaw, speed, scale) {
    const s = stateOf(who); if (Math.abs(y - height(x, z)) > .45) { s.x = null; return; }
    tread = of; pace = speed; build = scale; base = y; if (s.x != null) way = Math.atan2(x - s.x, z - s.z); walk(s, of, x, z, yaw, speed, scale, fall);
  }
  const drag = (x, z, yaw, length, deep = 1) => { let ground; for (const side of [-1, 1]) footAt(x, z, yaw, side, .1, -length * .5 + side * .07, (a, b) => { ground = press(a, b, yaw + side * .05, side, 'skid', length, deep); }); return ground; };

  /** A body stands in the grass, still or moving; one that leaps or hovers clears it. */
  function wade(of, x, y, z, scale, dt) { const clear = y - height(x, z); if (clear < .9 && clear > -1.5) grass.push(x, z, wadeOf(of, scale), 1 - Math.max(0, clear - .25) / .65, dt); }
  /** A blow or a landing lays the grass flat from its middle; it is a while before it stands. */
  function flatten(x, z, r, power = 1, stay = 3) { if (!calm()) grass.push(x, z, r, power, null, stay); }

  /** A hero, a stranger or a resident with a hero's skeleton: the locked gait says when a heel strikes, the ankle says where. */
  function stepBody(a, dt) {
    const s = stateOf(a), an = a.body?.animator, p = a.position, c = a.controller, riding = c?.mount || a.mv === 'ride' || an?.state === 'ride', speed = c?.groundSpeed ?? an?.speed ?? a.speedEst ?? 0;
    if (riding) { wade(TREADS.stag, p.x, p.y, p.z, 1.25, dt); paced(a, TREADS.stag, p.x, p.y, p.z, a.root.rotation.y, speed, 1.25); s.phase = null; return; }
    wade(TREADS.person, p.x, p.y, p.z, a.root.scaling?.x ?? 1, dt);
    const ground = height(p.x, p.z), standing = c ? c.grounded && !c.swimming : Math.abs(p.y - ground) < .3; if (!standing || Math.abs(p.y - ground) > .45) { s.phase = null; s.was = 'air'; return; }
    const state = an?.state ?? 'loco';
    // A roll or a slide scores the ground from where it began to bite.
    if (state === 'dodge') { if (s.was !== 'dodge') { s.fromX = p.x; s.fromZ = p.z; } s.was = 'dodge'; s.phase = null; return; }
    if (s.was === 'dodge' && s.fromX != null) {
      const dx = p.x - s.fromX, dz = p.z - s.fromZ, d = Math.hypot(dx, dz); if (d > .8 && d < 12) { const yaw = Math.atan2(dx, dz), g = drag(p.x, p.z, yaw, Math.min(1.5, .35 + d * .24)); clods.kick(p.x, p.y, p.z, yaw + Math.PI, 7, g, YIELD[g.kind].loose, { weight: 1.5, calm: calm(), spread: .9 }); }
      s.fromX = null;
    }
    s.was = state;
    // Brought up short from a run, the heels dig in.
    if (speed > 6.4) { s.fast = speed; s.fastAt = .28; s.yaw = s.moved ?? a.root.rotation.y; } else if (s.fastAt > 0) { s.fastAt -= dt; if (speed < 1.4) { s.fastAt = 0; drag(p.x, p.z, s.yaw, .42, .8); } }
    if (s.px != null && Math.hypot(p.x - s.px, p.z - s.pz) > .01) s.moved = Math.atan2(p.x - s.px, p.z - s.pz); s.px = p.x; s.pz = p.z;
    const phase = an?.phase; if (!Number.isFinite(phase) || !an.rig?.legs?.L) { paced(a, TREADS.person, p.x, p.y, p.z, a.root.rotation.y, speed, a.root.scaling?.x ?? 1); return; }
    const side = state === 'loco' && speed > .55 ? strikeBetween(s.phase, phase) : 0; s.phase = phase; if (!side) return;
    const yaw = a.root.rotation.y, foot = an.rig.legs[side > 0 ? 'R' : 'L']?.foot; tread = TREADS.person; pace = speed; way = s.moved ?? yaw; build = a.root.scaling?.x ?? 1; base = p.y;
    let x = p.x, z = p.z, ok = false;
    if (foot) { foot.getWorldPosition(_v); const reach = Math.hypot(_v.x - p.x, _v.z - p.z); if (reach < 1.1 * build) { x = _v.x + Math.sin(yaw) * .07; z = _v.z + Math.cos(yaw) * .07; ok = true; } }
    if (ok) fall(x, z, yaw - .09 * side, side); else footAt(x, z, yaw, side, tread.gauge * build, .15, fall);
  }
  function stepMob(a) {
    const kind = a.creature?.archetype, of = a.prop || a.body?.animator?.denizen?.fly?.alt > .3 ? null : treadOf(kind ?? 'none'); if (!of) return;
    const p = a.position, v = a.body?.animator?.speed ?? a.speedEst ?? 0; wade(of, p.x, p.y, p.z, a.root.scaling?.x ?? 1, lastDt); paced(a, of, p.x, p.y, p.z, a.root.rotation.y, v, a.root.scaling?.x ?? 1);
  }
  let px = 0, pz = 0, span = 0, lastDt = 0;
  const reach = (x, z, r = near) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
  const actor = (a) => { if (!a.alive || a.visible === false || !a.body) return; const p = a.position; if (!reach(p.x, p.z)) { const s = bodies.get(a); if (s) { s.x = null; s.phase = null; } return; } if (a.kind === 'mob') stepMob(a); else stepBody(a, lastDt); };
  function crowd() {
    // Townsfolk and herds are looked at every few frames; a step is placed back along the way it came.
    for (const q of ctx.citizens?.folk ?? []) if (!q.hidden && reach(q.x, q.z)) { wade(TREADS.person, q.x, q.y, q.z, .95, lastDt * SCAN); if (q.pace > .2) paced(q, TREADS.person, q.x, q.y, q.z, q.yaw, q.pace, .95); }
    const wild = ctx.wildlife?.manager?.alive; if (!wild || tier === 'low') return;
    for (const r of wild.values()) { if (!r.shown || !r.site || !reach(r.site.x, r.site.z, near + (r.site.r ?? 20))) continue; for (const w of r.world?.actors ?? []) { const x = r.site.x + w.x, z = r.site.z + w.z; if (!reach(x, z)) continue; const s = stateOf(w), of = (s.of ??= wildTread(String(w.key)) ?? false); if (of) wade(of[0], x, height(x, z), z, of[1], lastDt * SCAN); if (of) paced(w, of[0], x, height(x, z), z, w.heading ?? 0, Math.hypot(w.vx ?? 0, w.vz ?? 0), of[1]); } }
  }

  const on = (name, fn) => { const off = ctx.bus?.on?.(name, fn); if (typeof off === 'function') offs.push(off); };
  on('ground:stamp', (e) => {
    if (!e || !EVENTS[e.kind] || !Number.isFinite(e.x) || !Number.isFinite(e.z)) return;
    const size = e.size ?? (e.kind === 'crater' ? 1.2 : .3); if (e.kind !== 'crater') { press(e.x, e.z, e.yaw ?? 0, e.side ?? 1, e.kind, size, 1); return; }
    flatten(e.x, e.z, size * 2.2); const ground = look(e.x, e.z), give = YIELD[ground.kind]; if (!give.depth) return;
    // Hard earth breaks less deep than snow or sand, and a wide hole is a deep one.
    field.stamp({ x: e.x, z: e.z, yaw: e.yaw ?? 0, kind: 'crater', size, rim: .7, depth: Math.min(.15, (e.depth ?? .07 + size * .07) * (.55 + give.loose * .45)) }); counts.prints++;
    for (let k = 0; k < 4; k++) clods.kick(e.x, height(e.x, e.z), e.z, (e.yaw ?? 0) + k * 1.571, 9, ground, give.loose, { weight: 1 + size, calm: calm(), spread: .8 });
  });
  on('player:land', (e) => {
    if (!Number.isFinite(e?.x) || !((e.impactSpeed ?? 0) > 3.5)) return; const hard = e.kind === 'hard' || e.kind === 'crash', yaw = ctx.actors?.player?.root?.rotation?.y ?? 0; let ground = null; flatten(e.x, e.z, hard ? 2.1 : 1.3, 1, hard ? 1.6 : 1);
    for (const side of [-1, 1]) footAt(e.x, e.z, yaw, side, .13, side * .05, (x, z, y) => { ground = press(x, z, y, side, 'foot', .31, hard ? 1.7 : 1.3); });
    if (e.kind === 'crash') field.stamp({ x: e.x, z: e.z, kind: 'crater', size: .55, depth: YIELD[ground.kind].depth * .9, rim: .5 });
    if (Math.abs((e.y ?? 0) - height(e.x, e.z)) < .4) for (let k = 0; k < 3; k++) clods.kick(e.x, e.y, e.z, yaw + k * 2.1, Math.min(9, 3 + e.impactSpeed * .4), ground, YIELD[ground.kind].loose, { weight: hard ? 1.8 : 1, calm: calm(), spread: 1 });
  });
  on('world:wind', (w) => { if (w?.direction) { wind.x = w.direction.x * (w.speed ?? 2.5); wind.z = w.direction.z * (w.speed ?? 2.5); } });
  on('render:restored', () => { map.restore(); bends.restore(); });

  function update(dt) {
    if (disposed) return; const p = ctx.actors?.player?.position ?? ctx.camera?.position; if (!p) return; px = p.x; pz = p.z; lastDt = dt; frame++;
    field.centre(px, pz); grass.centre(px, pz); const still = calm();
    if (dt > 0 && !ctx.net?.paused) {
      if (!still) grass.tick(dt); // before the bodies, which hold down what they stand on
      ctx.actors?.forEach?.(actor); if (++slow >= SCAN) { slow = 0; crowd(); }
      field.tick(dt, wearRate(ctx.render?.weather, Math.hypot(wind.x, wind.z)));
    }
    field.pump(tier === 'low' ? 12000 : 30000); map.sync(); bends.sync(still); clods.update(ctx.net?.paused ? 0 : dt, wind);
  }
  const stop = ctx.addUpdate?.(update, 71); // after the bodies are posed
  return { update, field, map, clods, bends, flatten, wade, look, press, drag, fall(x, z, yaw, side, of = TREADS.person, speed = 1.4, scale = 1) { tread = of; pace = speed; way = yaw; build = scale; base = height(x, z); fall(x, z, yaw, side); },
    stats: () => ({ ...counts, clods: clods.thrown, waiting: field.jobs.length, tiles: field.used.reduce((n, v) => n + v, 0) }),
    dispose() { disposed = true; stop?.(); offs.forEach((off) => off()); clods.dispose(); map.dispose(); bends.dispose(); } };
}
