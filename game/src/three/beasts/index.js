// Draws the animals nobody fights (world objects `beast` from shared/sim/beasts.js). The simulation moves them five times a
// second; here each walks evenly from one word to the next. Close by, the full mesh with its shadow; past FAR, a tenth of
// it, without shadow, posed five times a second; past GONE, nothing.
import { Group, Mesh, MeshBasicMaterial, CircleGeometry } from 'three';
import { BEAST_BY_ID } from '@shared/beasts.js';
import { createBeastBody } from './body.js';
import { disposeBeastSkins } from './skin.js';

const SHADE = 1.1;
const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
/** The stretch between two words from the realm: where it is now and how fast that makes it. Pure. */
export function stride(s, now) { const k = s.span > 0 ? Math.max(0, Math.min(1, (now - s.at) / s.span)) : 1; return { k, x: s.fx + (s.tx - s.fx) * k, z: s.fz + (s.tz - s.fz) * k, lift: s.fl + (s.tl - s.fl) * k }; }
const PRINT = { 'rime-grazer': 'hoof', 'seed-browser': 'hoof', 'prism-courser': 'hoof', 'steppe-longrunner': 'hoof', 'ironbrush-herdbeast': 'hoof' };

export function initBeasts(ctx) {
  const low = ctx.quality?.name === 'low', shadows = ctx.quality?.shadows !== false && !low, FAR = low ? 26 : 52, GONE = low ? 120 : 190;
  const root = new Group(); root.name = 'Beasts'; ctx.scene.add(root);
  const all = new Map(), models = new Map(), offs = []; let now = 0, disposed = false;
  const shade = shadows ? null : new MeshBasicMaterial({ color: '#0b0d10', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), disc = new CircleGeometry(1, 18); disc.rotateX(-Math.PI / 2);
  const model = (id) => { if (!models.has(id)) models.set(id, ctx.actors.assets.load(`${ctx.actors.assets.base}creatures/beasts/${id}.glb`)); return models.get(id); };

  function meet(e) {
    const holder = new Group(); holder.name = `Beast:${e.sub}`; holder.visible = false; root.add(holder);
    const lift = Math.max(0, e.y - ctx.world.heightAt(e.x, e.z)), s = { id: e.id, sub: e.sub, holder, body: null, gone: false, at: now, span: 0, fx: e.x, fz: e.z, tx: e.x, tz: e.z, fl: lift, tl: lift, ry: e.ry ?? 0, act: e.anim, speed: 0, trod: 0, side: 1, fade: 0 };
    holder.rotation.y = s.ry; all.set(e.id, s);
    model(e.sub).then(async (gltf) => {
      if (!gltf || s.gone || disposed) return;
      const body = createBeastBody(gltf, holder, { low, shadows }); body.root.scale.setScalar(.94 + (e.id.length * 7 + e.id.charCodeAt(e.id.length - 1)) % 13 / 100);
      if (shade) { s.shade = new Mesh(disc, shade); s.shade.scale.set(body.info.size * .42, 1, body.info.size * .6 * SHADE); s.shade.renderOrder = 1; holder.add(s.shade); }
      await ctx.render?.warm?.(holder, 1500); if (s.gone || disposed) { body.dispose(); return; }
      s.body = body; body.animator.setState(s.act); for (let i = 0; i < 12; i++) body.animator.update(.1);
    }).catch((error) => console.warn('[beasts]', error));
    return s;
  }
  function part(s) { s.gone = true; s.body?.dispose(); s.holder.removeFromParent(); all.delete(s.id); }

  const off = ctx.bus.on('net:snap', (m) => {
    const here = new Set();
    for (const e of m.ents ?? []) {
      if (e.k !== 'o' || e.obj !== 'beast' || !BEAST_BY_ID[e.sub]) continue; here.add(e.id);
      const s = all.get(e.id) ?? meet(e); s.act = e.anim ?? s.act; s.ry = e.ry ?? s.ry;
      if (Math.abs(e.x - s.tx) + Math.abs(e.z - s.tz) > .004) {
        const p = stride(s, now), jump = Math.hypot(e.x - p.x, e.z - p.z) > 14;
        s.fx = jump ? e.x : p.x; s.fz = jump ? e.z : p.z; s.fl = p.lift; s.tx = e.x; s.tz = e.z; s.tl = Math.max(0, e.y - ctx.world.heightAt(e.x, e.z)); s.span = jump ? 0 : Math.max(.12, Math.min(.42, now - s.at || .2)); s.at = now;
      } else if (s.tl > 0 && now - s.at > s.span) { s.fl = s.tl; s.tl = Math.max(0, e.y - ctx.world.heightAt(e.x, e.z)); s.at = now; s.span = .2; }
    }
    for (const s of [...all.values()]) if (!here.has(s.id)) part(s);
  });
  if (typeof off === 'function') offs.push(off);

  function update(dt) {
    now += dt; const eye = ctx.camera?.position; if (!eye) return;
    for (const s of all.values()) {
      if (!s.body) continue;
      const p = stride(s, now), h = s.holder, d = Math.hypot(p.x - eye.x, p.z - eye.z); h.visible = d < GONE; if (!h.visible) { h.position.set(p.x, 0, p.z); s.was = false; continue; }
      const going = p.k < 1 ? Math.hypot(s.tx - s.fx, s.tz - s.fz) / s.span : 0; s.speed += (going - s.speed) * (1 - Math.exp(-dt * 8));
      const y = ctx.world.heightAt(p.x, p.z); h.position.set(p.x, y + p.lift, p.z); h.rotation.y = turn(h.rotation.y, s.ry, 1 - Math.exp(-dt * 6));
      const b = s.body, far = d > FAR, an = b.animator; b.setFar(far);
      // It stands on the slope it is on: the hind feet follow the ground, not the air.
      if (!far && p.lift < .05) { const r = b.info.size * .35, sy = Math.sin(h.rotation.y), cy = Math.cos(h.rotation.y), rise = ctx.world.heightAt(p.x + sy * r, p.z + cy * r) - ctx.world.heightAt(p.x - sy * r, p.z - cy * r); b.root.rotation.x += (-Math.atan2(rise, r * 2) * .8 - b.root.rotation.x) * (1 - Math.exp(-dt * 5)); } else b.root.rotation.x *= .9;
      if (s.shade) s.shade.visible = p.lift < .2;
      an.speed = p.lift > .3 ? Math.max(s.speed, b.info.run) : s.speed; if (an.state !== s.act) an.setState(s.act); an.soar = p.lift > 5 && s.speed > 2 ? .7 : 0;
      b.tick(dt, far || (low && d > 14));
      if (!far && p.lift < .05 && s.speed > .4 && (s.trod += s.speed * dt) > b.info.size * .5) { s.trod = 0; s.side = -s.side; const w = b.info.size * .1 * s.side; ctx.bus.emit('ground:stamp', { x: p.x + Math.cos(h.rotation.y) * w, z: p.z - Math.sin(h.rotation.y) * w, yaw: h.rotation.y, kind: PRINT[s.sub] ?? 'paw', size: Math.min(.22, b.info.size * .11), depth: .5 }); }
    }
  }
  const drop = ctx.addUpdate?.(update, 31); if (typeof drop === 'function') offs.push(drop);

  return ctx.beasts = {
    get size() { return all.size; },
    /** Nearest to a point: {id, sub, act, x, z, d}. */
    nearest(p) { let best = null; for (const s of all.values()) { const q = s.holder.position, d = Math.hypot(q.x - p.x, q.z - p.z); if (!best || d < best.d) best = { id: s.id, sub: s.sub, act: s.act, x: q.x, y: q.y, z: q.z, d, ready: !!s.body }; } return best; },
    dispose() { disposed = true; for (const f of offs) f(); for (const s of [...all.values()]) part(s); disc.dispose(); shade?.dispose(); root.removeFromParent(); disposeBeastSkins(); },
  };
}
