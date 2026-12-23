import { combatFloor } from '../combat/surface.js';
import { Vector3 } from 'three';
import { fxKey } from './fx-palette.js';
import { fieldMesh } from './matrix-forms.js';

const at = p => new Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0);

// A field follows the terrain once, at placement. Moving wards follow their actor instead and stay flat.
function field(ctx, ab, school, center, radius) {
  const ward = ab.shape === 'self', { world } = ctx;
  const height = combatFloor(world, center.x, center.z, center.y);
  const conform = !ward && Number.isFinite(height) && Math.abs(height - center.y) < 1;
  const mesh = fieldMesh(ab, school, {
    radius, ward, detail: ctx.quality?.particles ?? 1, reduced: ctx.actors?.orbit?.reducedMotion,
    floorAt(x, z) { const y = conform ? combatFloor(world, center.x + x, center.z + z, center.y) - center.y : 0; return Number.isFinite(y) ? y : 0; },
  });
  mesh.position.copy(center);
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
    if (shape === 'line' || shape === 'summon') {
      const direction = opts.dir ? at(opts.dir) : target.clone().sub(origin);
      direction.y = 0;
      if (direction.lengthSq() < .001) direction.z = 1;
      target.copy(origin).addScaledVector(direction.normalize(), shape === 'summon' ? 2 : ab.range);
      const height = combatFloor(ctx.world, target.x, target.z, origin.y);
      if (Number.isFinite(height)) target.y = height;
    }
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
      (family === 'stance' ? 8 : family === 'counter' ? 2 : ab.healing ? 3 : .95);
    let age = 0, emitted = 0, extra = 0, struck = -9, done = false, mesh;
    const bolts = [];
    const handle = {
      sourceId: ab.id, sourcePack: ab.id.split('/')[0],
      get done() { return done; },
      update(dt) {
        age += dt;
        if (age >= life) return handle.stop();
        const phase = age - windup - (shot ? 0 : travel);
        if (age < windup) return; // an interrupted cast leaves nothing behind
        if (!shot && !mesh) {
          mesh = field(ctx, ab, key, center, radius);
          ctx.scene.add(mesh);
        }
        if (phase < 0) {
          // The outline is drawn while the spell is still on its way, so it never lands out of nowhere.
          if (mesh) mesh.material[0].uniforms.omen.value = .7 * Math.min(1, (age - windup) / Math.min(.3, travel));
          return;
        }
        if (mesh) {
          if (self) {
            if (opts.caster?.position) mesh.position.copy(opts.caster.position);
            mesh.rotation.y = phase * .95;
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
