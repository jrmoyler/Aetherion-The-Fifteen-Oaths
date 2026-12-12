import { createPracticeProp } from './PracticeProp.js';
import { shapeContains } from '../CombatStateManager.js';
import { convergenceStrikeShapes } from './ConvergenceVariants.js';

/** Rehearsal-only opponents for the gallery Cast button. Reuse living targets
 * that can survive the opening strike. Empty footprints get a visible practice
 * stake with ordinary UCSM health, position, ownership and damage responses. */
export function stageConvergencePractice(host, p, position, serial) {
  const { systems: s, presentation: v } = host,
    m = s.m;
  const caster = m.entities.get('caster');
  const dx = position[0] - caster.position[0],
    dz = position[2] - caster.position[2],
    length = Math.hypot(dx, dz) || 1;
  const areas = convergenceStrikeShapes(p, { position, direction: [dx / length, 0, dz / length] });
  const stakes = [];
  const distinct = new Set();
  areas.forEach((area, i) => {
    const at = area.kind === 'disc' ? [area.x, 0, area.z] : [(area.ax + area.bx) / 2, 0, (area.az + area.bz) / 2];
    if (p.element === 'gravity') {
      at[0] += (dx / length) * i * 0.8;
      at[2] += (dz / length) * i * 0.8;
    }
    const standing = [...m.entities.values()].find(
      (e) =>
        e.alive &&
        e.health > 2 &&
        e.teamId !== caster.teamId &&
        !distinct.has(e.id) &&
        shapeContains(area, e.position[0], e.position[2])
    );
    if (standing) {
      distinct.add(standing.id);
      return;
    }
    const id = 'convergence-practice-' + i;
    const e = m.upsertEntity({ id, teamId: 'targets', position: at, health: 8, alive: true });
    distinct.add(id);
    stakes.push({ id, body: e, object: createPracticeProp(v, at) });
  });
  let device = null,
    deviceSource = null;
  if (p.element === 'void') {
    deviceSource = 'practice:convergence:device:' + serial;
    m.submit({
      eventId: deviceSource,
      type: 'spawn',
      ownerId: 'practice-engineer',
      teamId: 'targets',
      abilityUid: 'sandbox/practice-construct',
      element: 'void',
      tags: ['construct'],
      shape: { kind: 'disc', x: position[0], z: position[2], r: 0.6 },
      durationTicks: s.t(4),
      position
    });
    device = createPracticeProp(v, position, true);
  }
  const deviceId = 'rg:' + deviceSource;
  let originalExpiry;
  return {
    update() {
      for (const { body, object } of stakes)
        if (object) {
          object.visible = body.alive;
          object.position.fromArray(body.position);
        }
      if (!device) return;
      const region = m.regions.get(deviceId);
      if (!region) return;
      originalExpiry ??= region.expiresTick;
      if (region.expiresTick < originalExpiry) {
        device.scale.y = 0.58;
        device.rotation.z = 0.3;
      }
    },
    dispose() {
      for (const { id, object } of stakes) {
        m.entities.delete(id);
        m.history.delete(id);
        object?.removeFromParent();
      }
      if (deviceSource) {
        m.cancelEvents((e) => e.eventId === deviceSource);
        m.regions.delete(deviceId);
        device?.removeFromParent();
      }
    }
  };
}
