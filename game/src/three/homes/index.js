// Homes and yards in the world: fetched the first time one comes near. Shapes: shell.js, forms.js, stations.js, in the realm's
// own city materials (../worldArchitecture.js). A home is built a few milliseconds a frame; its furnishing apart from it, so
// that moving a chair never rebuilds a house. The rules for what may stand where are the simulation's (shared/homes.js).
//   ctx.openworld.homes: stand(e), forget(id), update(...), furnish { begin, turn, confirm, cancel, state, nearest }
import * as THREE from 'three';
import { FOOT, HOMES, HOME_PLOTS, PIECES, TURNS, frontOf, into, outOf, readKit, refusal, settle } from '../../../../shared/homes.js';
import { heightAt } from '../../../../shared/terrain.js';
import { Builder, Frame } from '../architecture/builder.js';
import { makeContext } from '../architecture/gen.js';
import { createHearth } from '../openworld/fire.js';
import { raiseForm } from './forms.js';
import { raisePiece, raiseStation, raiseYard } from './stations.js';
import { PI, at } from './shell.js';

const POSE = ['x', 'y', 'z', 'rx', 'ry', 'rz'], YARD_SEEN = 300;
/** A drawing context for a house standing at e, whose solids can be taken away again. */
export function siteContext(meta, e, collision) {
  const solids = [], keep = (s) => { solids.push(s); return s; };
  const S = makeContext({ ...meta, cx: e.x, cz: e.z, Y: e.y, theta: e.ry ?? 0, c: Math.cos(e.ry ?? 0), s: Math.sin(e.ry ?? 0) }, false, { collision: collision && { addBox: (...a) => keep(collision.addBox(...a)), addCircle: (...a) => keep(collision.addCircle(...a)), addRamp: (...a) => keep(collision.addRamp(...a)) } });
  S.run = e.run ?? FOOT.ramp; S.solidsOf = solids; return S;
}
const dropAt = (e, lx, lz) => { const [x, z] = outOf([e.x, e.z, e.ry ?? 0], lx, lz); return e.y - heightAt(x, z); };
/** Everything a home is made of, without its furnishing. Also used by the stage and the tests. */
export function drawHome(S, e) { const h = HOMES[e.oath], out = raiseForm(S, h, { run: S.run, drop: dropAt(e, h.door, FOOT.hd + S.run) }); at(S, h.post[0], 0, h.post[1], h.post[2], () => raiseStation(S, h.realm)); return out; }
export function drawYard(S, e) { S.drop = dropAt(e, 0, 3.9 + S.run); raiseYard(S, HOMES[e.oath].realm); }

export function createHomes(ctx, { root, low, reduced }) {
  const city = () => ctx.world?.architecture ?? ctx.architecture, metas = new Map(city().metas.map((m) => [m.id, m])), material = city().material;
  const sites = new Map(), work = [], yards = Object.entries(HOME_PLOTS).map(([oath, { yard: [x, z, ry, y, run] }]) => ({ id: `yard:${oath}`, obj: 'yard', oath, x, z, ry, y, run }));
  const ruin = (group) => { group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); group.removeFromParent(); };
  const clear = (solids) => { for (const s of solids) ctx.collision?.remove(s); solids.length = 0; };

  function* raise(s) {
    const { e } = s, S = siteContext(metas.get(e.oath), e, ctx.collision); s.solids = S.solidsOf; let made = { lights: [], parts: [], flue: null };
    // Bodies stand at once; the sight of them follows within moments.
    if (e.obj === 'yard') drawYard(S, e); else made = drawHome(S, e); yield;
    const body = new THREE.Group(); body.visible = false; s.group.add(body); yield* S.b.building(body, e.id, material); yield;
    if (e.obj === 'home') {
      const h = HOMES[e.oath], z = frontOf(h) + .18; made.parts.push({ curtain: true, at: [h.door, 2.46, z], ry: 0, build: (b) => { for (const q of [-.47, .47]) b.cloth(S.M.linen ?? S.M.banner, q, 0, 0, .92, .95, PI, 5, 5); b.cyl(S.M.metal, -.97, 0, 0, .025, .025, 1.94, 7, { rz: -PI / 2 }); }, off: { sy: .06 }, on: { sy: 1 } });
      for (const p of made.parts) { const b = new Builder(new Frame()), pivot = new THREE.Group(), spin = new THREE.Group(); p.build(b); pivot.position.set(...p.at); pivot.rotation.y = p.ry; pivot.add(spin); body.add(pivot); b.build(spin, `${e.id}:part`, material); s.parts.push({ spin, off: p.off, on: p.on, curtain: p.curtain, t: p.curtain ? +(s.e.door === 'closed') : +(s.e.stage === 'set') }); }
      for (const p of s.parts) pose(p); yield;
      const [hx, hz, hr] = h.hearth, w = (q) => { const [x, zz] = outOf([e.x, e.z, e.ry], q[0], q[2]); return [x, e.y + q[1], zz]; };
      s.fire = createHearth(root, { at: w([hx + Math.sin(hr) * .12, .22, hz + Math.cos(hr) * .12]), flue: w(made.flue), size: .62, reduced: reduced(), seed: 4 + h.realm, low }); s.lamps = made.lights.map(w);
    } else s.lamps = [outOf([e.x, e.z, e.ry], 0, -.4)].map(([x, z]) => [x, e.y + 2.4, z]);
    s.glow = new THREE.Color(metas.get(e.oath).style.flame ?? metas.get(e.oath).style.glow); s.S = S;
    if (ctx.render?.warm && ctx.clock?.time > 2) { let ready = false; ctx.render.warm(s.group, 4000).then(() => { ready = true; }); while (!ready) yield 'wait'; }
    body.visible = true; s.body = body; s.built = true; yield* furnishing(s);
  }
  /** The furnishing of a home, drawn anew beside the old and then put in its place. */
  function* furnishing(s) {
    const kit = s.e.kit ?? ''; s.kit = kit; if (s.e.obj !== 'home') return;
    const S = siteContext(metas.get(s.e.oath), s.e, ctx.collision), room = new THREE.Group(), pieces = readKit(kit); let n = 0;
    clear(s.things ?? []); s.things = S.solidsOf; for (const p of pieces) { raisePiece(S, p, yOf(s.e.oath, p)); if (++n % 12 === 0) yield; }
    room.visible = false; s.group.add(room); yield* S.b.building(room, `${s.e.id}:kit`, material); if (s.room) ruin(s.room); s.room = room; room.visible = true; s.pieces = pieces;
  }
  const pose = (p) => { const t = p.t * p.t * (3 - 2 * p.t), m = (k, d) => { const a = p.off[k] ?? d, b = p.on[k] ?? d; return a + (b - a) * t; }, v = POSE.map((k) => m(k, 0)), s = m('s', 1); p.spin.position.set(v[0], v[1], v[2]); p.spin.rotation.set(v[3], v[4], v[5], 'YXZ'); p.spin.scale.set(s, s * m('sy', 1), s * m('sz', 1)); p.spin.visible = s > .03; };
  function stand(e) {
    const s = sites.get(e.id); if (s) { s.e = e; if (s.built && e.obj === 'home' && s.kit !== (e.kit ?? '') && !s.busy) { s.busy = true; work.push([s, furnishing(s)]); } return; }
    const group = new THREE.Group(); group.name = `Home:${e.id}`; group.position.set(e.x, e.y, e.z); group.rotation.y = e.ry ?? 0; root.add(group);
    const site = { e, group, parts: [], solids: [], lamps: [], pieces: [], busy: true }; sites.set(e.id, site); work.push([site, raise(site)]);
  }
  function forget(id) { const s = sites.get(id); if (!s) return; for (let i = work.length; i--;) if (work[i][0] === s) work.splice(i, 1); clear(s.solids); clear(s.things ?? []); s.fire?.dispose(); ruin(s.group); sites.delete(id); if (ghost?.site === s) cancel(); }

  // ---------- furnishing: a see-through piece ahead of the player, with the simulation's own refusal in words
  let ghost = null;
  const pale = new THREE.MeshBasicMaterial({ color: '#d8c48e', transparent: true, opacity: .5, depthWrite: false }), edge = new THREE.MeshBasicMaterial({ color: '#9fd48a', transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const here = () => { const p = ctx.actors?.player?.position; if (!p) return null; for (const s of sites.values()) if (s.e.obj === 'home' && s.built) { const [x, z] = into([s.e.x, s.e.z, s.e.ry], p.x, p.z); if (Math.abs(x) < FOOT.hw + 1 && Math.abs(z) < FOOT.hd + 1 && Math.abs(p.y - s.e.y) < 3) return { s, x, z }; } return null; };
  function begin(kind, index = -1) {
    cancel(); const h = here(); if (!h || !PIECES[kind]) return false; const S = siteContext(metas.get(h.s.e.oath), h.s.e, null), g = new THREE.Group(); raisePiece(S, [kind, 0, 0, 0]); S.b.build(g, 'ghost', () => pale);
    const d = PIECES[kind], rim = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.d).rotateX(-PI / 2), edge); rim.position.y = .045; g.add(rim); g.traverse((o) => { o.castShadow = o.receiveShadow = false; o.renderOrder = 4; }); h.s.group.add(g);
    const old = h.s.pieces[index]; ghost = { kind, index, site: h.s, g, turn: old?.[3] ?? 0, at: [kind, 0, 0, 0], why: '', own: old ? 0 : null }; aim(); return true;
  }
  function cancel() { if (!ghost) return; ghost.g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); ghost.g.removeFromParent(); ghost = null; }
  function aim() {
    const h = here(), a = ctx.actors?.player; if (!h || h.s !== ghost.site) return cancel(); const d = PIECES[ghost.kind], r = (a.root.rotation.y - ghost.site.e.ry), reach = 1 + Math.max(d.w, d.d) * .5;
    ghost.at = settle(ghost.kind, h.x + Math.sin(r) * reach, h.z + Math.cos(r) * reach, ghost.turn); ghost.why = refusal(ghost.site.e.oath, ghost.site.pieces, ghost.at, ghost.index) ?? '';
    ghost.g.position.set(ghost.at[1], yOf(ghost.site.e.oath, ghost.at), ghost.at[2]); ghost.g.rotation.y = ghost.at[3] / TURNS * PI * 2; pale.color.set(ghost.why ? '#c9826f' : '#d8c48e'); edge.color.set(ghost.why ? '#e2705c' : '#9fd48a');
  }
  const send = (s, m) => ctx.net?.send?.({ t: 'home', id: s.e.id, option: String(s.e.rev), ...m });
  const furnish = {
    begin, cancel, get state() { return ghost && { kind: ghost.kind, index: ghost.index, why: ghost.why, name: PIECES[ghost.kind].name }; },
    turn(n = 2) { if (ghost) { ghost.turn += n; aim(); } },
    /** Asks for it to be set down there. Returns why not, or null. */
    confirm() { if (!ghost) return 'Choose a piece first.'; if (ghost.why) return ghost.why; const [kind, x, z, ry] = ghost.at; send(ghost.site, ghost.index < 0 ? { op: 'place', kind, x, z, ry } : { op: 'move', n: ghost.index, x, z, ry }); return null; },
    lift() { if (!ghost || ghost.index < 0) return; send(ghost.site, { op: 'lift', n: ghost.index }); cancel(); },
    step(op) { const h = here(); if (h) send(h.s, { op }); },
    /** The piece at the player's hands: {index, kind, name} or null. */
    nearest() { const h = here(); if (!h) return null; const r = (ctx.actors.player.root.rotation.y - h.s.e.ry), x = h.x + Math.sin(r) * .9, z = h.z + Math.cos(r) * .9; let best = null, far = 1.7; h.s.pieces.forEach(([k, px, pz], index) => { const d = Math.hypot(px - x, pz - z) - Math.min(PIECES[k].w, PIECES[k].d) * .3 + (PIECES[k].flat ? .5 : 0); if (d < far) { far = d; best = { index, kind: k, name: PIECES[k].name }; } }); return best; },
  };

  /** Under its roof: a room keeps its lamp lit by day too. */
  const within = ({ e }, p) => { if (e.obj !== 'home' || Math.abs(p.y - e.y) > 4) return false; const [x, z] = into([e.x, e.z, e.ry], p.x, p.z); return Math.abs(x) < 6.6 && z > -6.6 && z < frontOf(HOMES[e.oath]) + .3; };
  let clock = 1;
  return {
    stand, forget, furnish, sites, answerName: (oath) => HOMES[oath].answer.name,
    /** near: gathers what burns, for the shared pool of lights. */
    update(dt, time, tall, near, p, night) {
      if ((clock += dt) > .7) { clock = 0; for (const y of yards) { const d = Math.hypot(y.x - p.x, y.z - p.z); if (d < YARD_SEEN) stand(y); else if (d > YARD_SEEN + 40) forget(y.id); } work.sort((a, b) => Math.hypot(a[0].e.x - p.x, a[0].e.z - p.z) - Math.hypot(b[0].e.x - p.x, b[0].e.z - p.z)); }
      const stop = performance.now() + (time > 1 ? 4 : 40);
      while (work.length && performance.now() < stop) { const [s, job] = work[0], r = job.next(); if (r.value === 'wait') break; if (r.done) { work.shift(); s.busy = false; if (s.e.obj === 'home' && s.kit !== (s.e.kit ?? '')) stand(s.e); } }
      for (const s of sites.values()) {
        if (!s.built) continue;
        for (const q of s.parts) { const want = +(q.curtain ? s.e.door === 'closed' : s.e.stage === 'set'); if (q.t !== want) { q.t = reduced() ? want : want > q.t ? Math.min(want, q.t + dt * .7) : Math.max(want, q.t - dt * .7); pose(q); } }
        if (s.fire) { const power = s.fire.update(dt, time, tall); near.push({ id: s.e.id, at: s.fire.at, color: s.fire.color, d: s.fire.at.distanceTo(p), power: power * 9 }); }
        const dim = Math.max(night, within(s, p) ? .9 : 0); if (dim > .2) s.lamps.forEach((l, i) => { const a = (s.lampAt ??= [])[i] ??= new THREE.Vector3(...l); near.push({ id: `${s.e.id}:${i}`, at: a, color: s.glow, d: a.distanceTo(p) + 1, power: 7 * dim }); });
      }
      if (ghost) aim();
    },
    get stats() { return { sites: sites.size, waiting: work.length }; },
    dispose() { cancel(); for (const id of [...sites.keys()]) forget(id); pale.dispose(); edge.dispose(); },
  };
}
/** Indoors a piece stands on the boards, outdoors on the paving. */
function yOf(oath, [, x, z]) { const h = HOMES[oath], f = frontOf(h); return z < f && (Array.isArray(h.room) ? x > h.room[0] && x < h.room[2] : Math.hypot(x - h.room.x, z - h.room.z) < h.room.r) ? .032 : .006; }
