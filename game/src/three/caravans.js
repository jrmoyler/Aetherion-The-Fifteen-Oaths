// Carts on the covenant roads (shared/trade.js): where each one is follows from server time and the closed roads, so
// nothing is sent for them. The three nearest are drawn: a cart from caravans/cart.js in the open world's instanced pool, a
// harnessed stag, and a carter who walks beside it as one of the townsfolk (citizens-yards.js). Also answers the road
// book and the map: prices here, what is on its way, and which road is broken. Loaded after the game has started.
import * as THREE from 'three';
import { OATHS, OATH_BY_ID } from '@shared/oaths.js';
import { MOUNT } from '@shared/sim/motion.js';
import { CARTS, FLOWS, PACE, ROADS, cartAt, goodName, inbound, isClosed, journey, state } from '@shared/trade.js';
import { createModelBody } from './models.js';
import { dressDenizen } from './denizens.js';
import { INSTITUTION } from '@shared/institutions.js';
import { forecast, underfoot } from '@shared/weather.js';
import { initWorkposts } from './workposts.js';
import { initCoaches } from './caravans/coach.js';
import { BEAST, WHEEL, cartModel, wheelModel } from './caravans/cart.js';

const SKY = { clear: 'clear', rain: 'rain', storm: 'a storm', snow: 'snow', mist: 'mist', ash: 'falling ash', 'heavy snow': 'heavy snow', 'heavy ash': 'thick ash', 'heavy mist': 'thick mist' }, UP = new THREE.Vector3(0, 1, 0);
const seat = (oath) => OATH_BY_ID[oath].name;
export function initCaravans(ctx) {
  const low = ctx.quality?.name === 'low', most = low ? 1 : 3, far = low ? 85 : 145, root = new THREE.Group(); root.name = 'Caravans'; ctx.scene.add(root);
  const shown = new Map(), offs = []; let closed = ctx.net?.welcome?.world?.closed ?? [], look = 0, disposed = false;
  const now = () => ctx.net?.serverTime?.() ?? Date.now(), heightAt = (x, z) => ctx.world.heightAt(x, z), pool = () => ctx.openworld?.pool;
  offs.push(ctx.bus.on('net:welcome', (w) => { closed = w?.world?.closed ?? []; for (const c of [...shown.values()]) drop(c); }));
  offs.push(ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type !== 'road') return; if (e.op === 'close') closed = [...closed, { key: e.key, from: e.from, until: e.until }]; else closed = closed.map((c) => (c.key === e.key && c.until > e.until ? { ...c, until: e.until } : c)); ctx.ui?.emit?.('roads'); }));

  function drop(c) { c.gone = true; for (const k of ['body', 'l', 'r', 'shade']) pool()?.remove(`${c.id}:${k}`); c.body?.dispose?.(); c.holder.removeFromParent(); shown.delete(c.id); }
  function add(f, n, at) {
    const id = `car-${f.n}-${n}`, holder = new THREE.Group(); holder.name = 'Caravan:beast'; root.add(holder);
    const c = { id, f, n, at, holder, roll: 0, grow: at.end < 8 ? 0 : 1, body: null, gone: false, lead: { x: at.x, z: at.z, yaw: at.yaw }, mats: Array.from({ length: 4 }, () => new THREE.Matrix4()) };
    shown.set(id, c); const assets = ctx.actors?.assets, oath = f.from, o = OATH_BY_ID[oath].palette;
    Promise.resolve(assets?.creatureUrl(MOUNT.id, oath)).then((url) => url && assets.load(url)).then((gltf) => {
      if (!gltf || c.gone || disposed) return;
      const body = c.body = createModelBody(gltf, holder); body.setVisible?.(true); body.setFade?.(1);
      try { dressDenizen(body, { kind: 'mob', oath, creature: { id: 'mount-stag', archetype: 'stag', role: 'normal', oath, scale: 1, tint: { body: '#a87a52', secondary: '#e2d2b0', accent: o.secondary, glow: o.glow ?? o.secondary } } }, null, ctx.world?.wetness); } catch (err) { console.warn('[caravans] coat', err); }
      for (const m of body.meshes ?? []) { m.castShadow = ctx.quality?.shadows !== false; m.receiveShadow = true; }
      holder.scale.setScalar(MOUNT.saddle / .62 / (body.height || 2.1)); body.animator?.setState?.('loco');
    }).catch((err) => console.warn('[caravans] beast', err));
    return c;
  }
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), spot = {};
  function pose(c, dt) {
    const at = c.at, s = Math.sin(at.yaw), k = Math.cos(at.yaw), fx = at.x + s * BEAST, fz = at.z + k * BEAST, y = heightAt(at.x, at.z), fy = heightAt(fx, fz), side = heightAt(at.x + k * .9, at.z - s * .9) - heightAt(at.x - k * .9, at.z + s * .9);
    c.grow = Math.min(1, c.grow + dt * 1.5); c.roll += PACE * dt / WHEEL.r;
    Q.setFromEuler(E.set(-Math.atan2(fy - y, BEAST) * .9, at.yaw, Math.atan2(side, 1.8) * .8)); const g = Math.max(.01, c.grow);
    c.mats[0].compose(P.set(at.x, y, at.z), Q, S.setScalar(g));
    for (const i of [1, 2]) c.mats[i].multiplyMatrices(c.mats[0], M.compose(P.set(i === 1 ? -WHEEL.x : WHEEL.x, WHEEL.r, 0), T.setFromAxisAngle(AX, c.roll), S.setScalar(1)));
    c.mats[3].compose(P.set(at.x, y + .04, at.z), T.setFromAxisAngle(UP, at.yaw), S.set(3, 1, 4.4));
    const own = pool(); if (own) {
      const oath = c.f.from, d = ctx.openworld.detail;
      if (c.round !== at.round) { c.round = at.round; own.place(`${c.id}:body`, `cart:${oath}:${at.round ? 1 : 0}`, () => cartModel(oath, at.round, d), c.mats[0]); own.place(`${c.id}:l`, `wheel:${oath}`, () => wheelModel(oath, d), c.mats[1]); own.place(`${c.id}:r`, `wheel:${oath}`, () => wheelModel(oath, d), c.mats[2]); own.place(`${c.id}:shade`, 'contact', ctx.openworld.disc, c.mats[3]); }
      for (const key of ['body', 'l', 'r', 'shade']) { const e = own.entries.get(`${c.id}:${key}`); if (e) own.models.get(e.name).dirty = true; }
    }
    c.holder.position.set(fx, fy, fz); c.holder.rotation.set(-Math.atan2(heightAt(fx + s, fz + k) - heightAt(fx - s, fz - k), 2), at.yaw, 0, 'YXZ');
    if (c.body) { c.body.setFade?.(c.grow); const a = c.body.animator; if (a) { a.speed = PACE; a.forward = 1; a.lateral = 0; a.update(dt); } }
    c.lead.x = at.x + s * 2.4 - k * 1.5; c.lead.z = at.z + k * 2.4 + s * 1.5; c.lead.yaw = at.yaw; // on the crown side, by the beast's shoulder
  }
  offs.push(ctx.addUpdate((dt) => {
    const p = ctx.actors?.player?.position; if (!p || !pool()) return; const t = now();
    if ((look -= dt) <= 0) {
      look = .5; const near = [];
      for (const f of FLOWS) for (let n = 0; n < CARTS; n++) { const at = cartAt(f, n, t, closed, spot); if (!at) continue; const d = Math.hypot(at.x - p.x, at.z - p.z); if (d < far + (shown.has(`car-${f.n}-${n}`) ? 15 : 0)) near.push([d, f, n]); }
      near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, most); const keep = new Set(near.map(([, f, n]) => `car-${f.n}-${n}`));
      for (const c of [...shown.values()]) if (!keep.has(c.id)) drop(c);
      for (const [, f, n] of near) if (!shown.has(`car-${f.n}-${n}`)) add(f, n, { ...cartAt(f, n, t, closed) });
    }
    for (const c of [...shown.values()]) { if (!cartAt(c.f, c.n, t, closed, c.at)) drop(c); else pose(c, dt); }
  }, 46));
  const here = () => ctx.world.regionAt?.(ctx.actors.player.position.x, ctx.actors.player.position.z)?.id ?? ctx.net?.you?.goods?.at;
  const posts = initWorkposts(ctx), coaches = initCoaches(ctx, { closed: () => closed, now });
  return {
    posts, coaches,
    /** What the interact key does beside a cart, or a post of the town's work. */
    action(p) { let best = null, bd = 6.5; for (const c of shown.values()) { const d = Math.min(Math.hypot(c.at.x - p.x, c.at.z - p.z), Math.hypot(c.holder.position.x - p.x, c.holder.position.z - p.z)); if (d < bd) { bd = d; best = c; } } return coaches.action(p) ?? posts.action(p) ?? (best && { id: best.id, label: `Hail the cart from ${seat(best.f.from)}`, d: bd }); },
    get carts() { return shown; },
    crossings() { return coaches.crossings(); },
    /** Broken roads as the map draws them: the road itself, and the way round. */
    breaks() { const t = now(), c = (o) => OATH_BY_ID[o].center; return ROADS.filter((r) => isClosed(closed, r.key, t)).map((r) => ({ name: r.name, a: c(r.a), b: c(r.b), via: c(r.via), round: seat(r.via), left: Math.max(...closed.filter((x) => x.key === r.key).map((x) => x.until)) - t })); },
    /** The next few carts due in a realm, soonest first. */
    due(oath) { const t = now(), out = []; for (const f of inbound(oath)) for (let n = 0; n < CARTS; n++) { const j = journey(f, n, t, closed); if (j.gone < j.ms) out.push({ good: goodName(f.good), from: seat(f.from), round: j.round && seat(f.via), left: j.ms - j.gone }); } return out.sort((a, b) => a.left - b.left).slice(0, 4); },
    rows(goods) { return (goods?.rows ?? []).map(([n, index, buy, sell, from]) => ({ n, name: goodName(n), state: state(index), index, buy, sell, from: from && seat(from) })); },
    /** The sky over this realm and what it does next, in words. */
    sky(oath = here()) {
      const o = OATH_BY_ID[oath] ?? OATHS[0], seed = ctx.net?.welcome?.world?.seed ?? 0, a = forecast(seed, o.id, now()), m = Math.max(1, Math.round((a.in ?? 0) / 60000)), foot = underfoot(seed, o.id, now());
      return `Over ${o.name}: ${SKY[a.now]}${a.next ? ` now, ${SKY[a.next]} in about ${m} minute${m > 1 ? 's' : ''}.` : ', and no change in sight.'}${foot && ` ${foot}`}`;
    },
    /** What this realm's town is at, and what comes next. */
    work(oath = here()) { return INSTITUTION[oath] ? posts.line(oath) : ''; },
    /** The public cars that stop at this realm. */
    rides(oath = here()) { return coaches.lineOf(oath); },
    dispose() { disposed = true; posts.dispose(); coaches.dispose(); for (const c of [...shown.values()]) drop(c); for (const off of offs) if (typeof off === 'function') off(); root.removeFromParent(); },
  };
}
