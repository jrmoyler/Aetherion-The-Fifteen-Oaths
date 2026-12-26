// A single contrasting stroke gives each local move a readable silhouette before
// the authored effect fills in. All positions are in metres and depth tested.
// Reuse the bolt sculptures, ribbon buffers and palette from the gameplay layer.
import { Vector3 } from 'three';
import { createRibbonMesh } from './fx-trail.js';
import { handPoint, weaponSegment, facingOf } from './fx-weapon.js';
import { combatFloor } from '../combat/surface.js';
import { contactTime } from './combat-clips.js';

const up = new Vector3(0, 1, 0);
const clamp = t => Math.max(0, Math.min(1, t));

export function createCastTraces(ctx, root, bodies) {
  const slots = [];
  const steps = ctx.quality?.name === 'low' ? 14 : 24;
  const tip = new Vector3(), base = new Vector3(), heading = new Vector3();

  function start(ab, opts, colors) {
    const caster = opts.caster;
    if (!opts.local || !caster?.position) return;
    // Projectiles already own a physical school mesh and continuous ribbon.
    if (ab.shape === 'projectile') return;
    let slot = slots.find(s => !s.current);
    if (!slot) {
      if (slots.length === 4) {
        slot = slots.shift();
        slot.current.stop();
      } else {
        const strip = createRibbonMesh(steps + 1, 1);
        strip.mesh.name = 'CastTrace';
        root.add(strip.mesh);
        slot = { strip };
      }
      slots.push(slot);
    }
    const { strip } = slot;
    strip.setColors(colors.core, colors.mid, colors.rim, colors.style);
    const { a, b, age, u } = strip.rows;
    const melee = ab.shape === 'melee', line = ab.shape === 'line', zone = ab.shape === 'zone';
    const moving = line || zone;
    const charge = melee ? Math.max(0, (caster.strikeContact || contactTime(caster.lastMove) || .16) - .12) : opts.castTime ?? 0;
    const yaw = facingOf(caster, opts.dir);
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const from = new Vector3(), to = new Vector3().copy(opts.target ?? caster.position);
    const body = melee ? null : bodies.take(colors.key);
    if (body) {
      body.name = 'CastFocus:' + colors.key;
      root.add(body);
    }
    const reduced = !!ctx.actors?.orbit?.reducedMotion;
    const scale = opts.ultimate ? 1.4 : 1;
    const swing = caster.lastMove;
    const reverse = swing === 'attack_2' || swing === 'attack_4';
    const tilt = swing === 'attack_3' ? .8 : reverse ? -.28 : .28;
    const heights = new Float32Array(steps + 1);
    let time = 0, released = false, duration = melee ? .24 : .44;
    function focus() {
      if (caster.cls !== 'ninja' || !weaponSegment(caster, base, tip)) handPoint(caster, 'R', tip);
      return tip;
    }
    function launch() {
      released = true;
      if (!moving) return;
      from.copy(focus());
      if (line) to.copy(caster.position).addScaledVector(heading.set(dx, 0, dz), ab.range);
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      duration = Math.max(.12, Math.min(1, ab.speed ? distance / ab.speed : zone ? .25 : .15));
      // Sample once at release. This also clears bridges, waves and sloping roads
      // where a source pack authored for a flat floor can go underground.
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
        const floor = combatFloor(ctx.world, x, z, caster.position.y);
        const h = Number.isFinite(floor) ? floor : from.y + (to.y - from.y) * t;
        heights[i] = line ? h + .98 : Math.max(h + .25,
          from.y + (to.y + .25 - from.y) * t + Math.sin(t * Math.PI) * Math.min(3, distance * .21));
      }
      heights[0] = from.y;
    }
    function stop() {
      if (slot.current !== trace) return;
      slot.current = null;
      strip.hide();
      body?.removeFromParent();
    }
    const trace = {
      stop,
      update(dt) {
        if (caster.disposed || caster.alive === false) return stop();
        time += dt;
        const elapsed = time - charge;
        if (elapsed < 0) {
          if (body) {
            body.position.copy(focus());
            body.scale.setScalar(scale * (.26 + .45 * time / charge));
          }
          return;
        }
        if (!released) launch();
        const progress = clamp(elapsed / duration);
        const fade = 1 - clamp((elapsed - duration) / .18);
        if (!fade) return stop();
        const end = Math.max(.06, progress);
        const start = Math.max(0, end - (moving ? Math.min(1, .32 / duration) : .8));
        const p = caster.position;
        for (let i = 0; i <= steps; i++) {
          const k = i / steps, t = start + (end - start) * k;
          const width = (.04 + .16 * Math.sin(Math.PI * k)) * scale;
          const j = i * 3;
          if (moving) {
            const f = t * steps, lo = Math.min(steps - 1, Math.floor(f));
            const h = heights[lo] + (heights[lo + 1] - heights[lo]) * (f - lo);
            tip.set(from.x + (to.x - from.x) * t, h, from.z + (to.z - from.z) * t);
            a[j] = tip.x - dz * width; b[j] = tip.x + dz * width;
            a[j+1] = b[j+1] = h;
            a[j+2] = tip.z + dx * width; b[j+2] = tip.z - dx * width;
          } else {
            // The slash crosses the direction of attack at contact. A self
            // ward rises from the belt toward the shoulder without hiding it.
            const angle = yaw + (melee ? (reverse ? -1 : 1) * (t - .5) * 2.94 : (t - .5) * (reduced ? 2 : 5.6));
            const r = melee ? 1.58 + .36 * Math.sin(t * Math.PI) : .88;
            const y = p.y + (melee ? 1.06 + tilt * (2*t - 1) : .5 + 1.36*t);
            tip.set(p.x + r * Math.sin(angle), y, p.z + r * Math.cos(angle));
            a[j] = b[j] = tip.x;
            a[j+1] = y - width; b[j+1] = y + width;
            a[j+2] = b[j+2] = tip.z;
          }
          age[i] = .55 * (1 - k);
          u[i] = k;
        }
        strip.upload(steps + 1, .98 * fade, reduced ? 0 : time);
        if (body) {
          if (moving) body.quaternion.setFromUnitVectors(up, heading.set(dx, 0, dz));
          body.position.copy(tip);
          body.scale.setScalar(scale * .84 * fade);
        }
      },
    };
    slot.current = trace;
    return trace;
  }
  return {
    start,
    update(dt) { for (const slot of slots) slot.current?.update(dt); },
    clear() { for (const slot of slots) slot.current?.stop(); },
    dispose() { this.clear(); for (const slot of slots) slot.strip.dispose(); slots.length = 0; },
  };
}
