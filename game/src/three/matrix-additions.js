import { guardEffects } from './fight-clarity.js';
import { combatFloor } from '../combat/surface.js';
import { Vector3 } from 'three';
import { fxKey } from './fx-palette.js';
import { fieldMesh } from './matrix-forms.js';
import { clockWell } from './matrix-dial.js';

const at = p => new Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0);

// A field follows the terrain once, at placement. Moving wards follow their actor instead and stay flat.
function field(ctx, ab, school, center, radius, options = {}) {
  const ward = ab.shape === 'self', { world } = ctx, { yaw = 0 } = options, c = Math.cos(yaw), s = Math.sin(yaw);
  const height = combatFloor(world, center.x, center.z, center.y);
  const conform = !ward && Number.isFinite(height) && Math.abs(height - center.y) < 1;
  const make = ab.id === 'foundry/sunken-clock' ? clockWell : (ab, options) => fieldMesh(ab, school, options);
  const mesh = make(ab, {
    radius, ward, detail: ctx.quality?.particles ?? 1, reduced: ctx.actors?.orbit?.reducedMotion, ...options,
    floorAt(x, z) { const y = conform ? combatFloor(world, center.x + x * c + z * s, center.z + z * c - x * s, center.y) - center.y : 0; return Number.isFinite(y) ? y : 0; },
  });
  mesh.position.copy(center); mesh.rotation.y = yaw;
  return mesh;
}

export function createMatrixAdditions(ctx, fx) {
  const active = new Set();
  function cast(ab, opts = {}) {
    if (!Number.isInteger(ab?.sigil)) return null;
    if (active.size >= 32) active.values().next().value.stop();
    const origin = at(opts.caster?.position ?? opts.pos);
    const target = at(opts.target ?? origin);
    const { shape, family } = ab;
    const directed = shape === 'line' || shape === 'summon';
    const direction = opts.dir ? at(opts.dir) : target.clone().sub(origin);
    direction.y = 0;
    if (direction.lengthSq() < .001) direction.z = 1;
    const key = fxKey(ab.school, ab.element);
    const shot = shape === 'projectile' || shape === 'line';
    const self = shape === 'self';
    const center = self ? origin : target;
    const radius = self ? 1.1 : shape === 'summon' ? 1.5 : Math.max(1.5, ab.radius);
    const count = family === 'weave' ? 3 : family === 'worldshape' ? 4 : ab.repeat ?? 1;
    const gap = ab.interval ?? 1;
    const windup = Math.max(0, opts.castTime ?? ab.castTime ?? 0);
    const travel = shot ? ab.range / ab.speed : shape !== 'zone' ? 0 :
      ab.speed ? Math.min(1, Math.hypot(target.x - origin.x, target.z - origin.z) / ab.speed) : .25;
    const ultimate = opts.ultimate && shape === 'zone';
    const life = windup + travel + Math.max(ultimate ? 3 : 0, gap * (count-1)) +
      (family === 'stance' ? 8 : family === 'counter' ? 2 : ab.healing ? 3 : ab.id === 'foundry/sunken-clock' ? 2.6 : shot ? 1.7 : family === 'convergence' ? 1.5 : 1.2);
    let age = 0, emitted = 0, extra = 0, struck = -9, marked = 0, landed = 0, done = false, mesh;
    const bolts = [];
    const handle = {
      sourceId: ab.id, sourcePack: ab.id.split('/')[0],
      get done() { return done; }, get view() { return mesh; },
      update(dt) {
        age += dt;
        if (age >= life) return handle.stop();
        const flight = age - windup, phase = flight - (shot ? 0 : travel);
        if (age < windup) return; // an interrupted cast leaves nothing behind
        // The authority captures the corridor at release. During the charge
        // the caster can strafe, but the follow-up pulses stay on that path.
        if (directed && !emitted) {
          if (opts.caster?.position) origin.copy(opts.caster.position);
          target.copy(origin).addScaledVector(direction.normalize(), shape === 'summon' ? 2 : ab.range);
          const height = combatFloor(ctx.world, target.x, target.z, origin.y);
          if (Number.isFinite(height)) target.y = height;
        }
        if (!shot && !mesh) {
          mesh = field(ctx, ab, key, center, radius);
          ctx.scene.add(guardEffects(mesh));
        }
        if (phase < 0) {
          // The outline is drawn while the spell is still on its way, so it never lands out of nowhere.
          if (mesh) mesh.material[0].uniforms.omen.value = .7 * Math.min(1, (age - windup) / Math.min(.3, travel));
          return;
        }
        // Where the first bolt comes down it leaves the spell's own mark: a line, all along its way.
        if (shot && !mesh && bolts[0]) {
          const line = shape === 'line', spot = line ? origin : bolts[0].landed;
          if (spot) {
            const yaw = Math.atan2(target.x - origin.x, target.z - origin.z);
            mesh = field(ctx, ab, key, spot, line ? 1 : Math.min(2.1, Math.max(1.15, radius * 1.3)), line ? { yaw, length: ab.range, pace: ab.range / ab.speed } : { yaw, family: 'landing' });
            ctx.scene.add(guardEffects(mesh)); marked = phase;
          }
        }
        if (mesh && shot) {
          const { uniforms } = mesh.material[0], heard = bolts.filter(b => b?.landed).length;
          if (heard > landed) { landed = heard; struck = phase; }
          if (uniforms.sunk) uniforms.sunk.value += (landed - uniforms.sunk.value) * Math.min(1, dt * 9);
          uniforms.age.value = phase - marked; uniforms.beat.value = phase - struck; uniforms.opacity.value = Math.min(1, (life-age)/.45);
        } else if (mesh) {
          if (self) {
            if (opts.caster?.position) mesh.position.copy(opts.caster.position);
            // A stance circles; a guard stays between its owner and what is in front of them.
            mesh.rotation.y = family === 'counter' ? opts.caster?.facing ?? Math.atan2(opts.dir?.x ?? 0, opts.dir?.z ?? 1) : phase * .95;
          }
          mesh.material[0].uniforms.age.value = phase;
          mesh.material[0].uniforms.beat.value = phase - struck;
          mesh.material[0].uniforms.opacity.value = Math.min(1, (life-age)/.45);
        }
        if (ultimate && extra < 3 && phase >= extra + 1) {
          extra++;
          // A worldshape already pulses every second. Avoid duplicate flashes.
          if (gap !== 1 || extra >= count) fx.impact(key, mesh.position, .65, { shake:false });
        }
        while (emitted < count && phase >= emitted * gap) {
          emitted++;
          if (shot) {
            bolts.push(fx.projectile(key, { ...opts, speed:ab.speed, pos:origin, target,
              caster: emitted === 1 ? opts.caster : null,
              targetActor: shape === 'line' ? null : opts.targetActor }));
          } else {
            struck = phase;
            fx.impact(key, mesh.position, opts.ultimate ? .85 : .52, { shake:false });
          }
        }
      },
      stop() {
        if (done) return;
        done = true;
        active.delete(handle);
        for (const bolt of bolts) bolt?.stop?.();
        if (mesh) {
          mesh.removeFromParent();
          mesh.geometry.dispose();
          for (const material of mesh.material) material.dispose();
        }
      },
    };
    active.add(handle);
    handle.update(0);
    return handle;
  }
  function stopAll() { for (const h of active) h.stop(); }
  return { cast, update(dt) { for (const h of active) h.update(dt); }, stopAll, dispose:stopAll,
    get activeCount() { return active.size; } };
}
