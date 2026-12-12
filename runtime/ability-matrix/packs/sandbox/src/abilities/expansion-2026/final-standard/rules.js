import { mountField, unmountField } from './fields.js';

export const rules = {
  lithicMomentum: {
    travel(c) {
      // Sweep the distance crossed this update, including at low frame rates.
      const start = c.previousFront,
        end = c.u * c.length,
        radius = c.config.wheelWidth + end * 0.055;
      const mid = (start + end) / 2;
      c.pointAt(mid / c.length, c.queryPoint);
      for (const a of c.enemies(c.queryPoint, (end - start) / 2 + radius)) {
        const dx = a.position[0] - c.origin.x,
          dz = a.position[2] - c.origin.z;
        const along = dx * c.direction.x + dz * c.direction.z;
        const lateral = Math.abs(dx * c.side.x + dz * c.side.z);
        if (along < start - radius || along > end + radius || lateral > radius || c.marked.has(a.id)) continue;
        if (c.hit(a, 0.65 + Math.min(1.2, end * c.config.massGain), 1 + end * 0.064)) c.marked.add(a.id);
      }
      c.previousFront = end;
    },
  },
  diamondRemembrance: {
    land(c) {
      // The first strike seeds a memory even in a quiet arena. Subsequent
      // real impacts in the crystal's field add up to two more locations.
      const struck = c.enemies()[0];
      if (struck && c.hit(struck, 0.46)) c.memories.push([...struck.position]);
      const sub = c.combat?.on('hit', (event) => {
        if (
          c.phase !== 'impact' ||
          c.released ||
          event.abilityUid === c.uid ||
          event.reactionId ||
          c.memories.length >= 3
        )
          return;
        if (event.position && c.within(event.position)) c.memories.push([...event.position]);
      });
      c.unsubscribe = sub?.unsubscribe;
    },
    step(c, t) {
      if (t < c.config.replayPhase || c.released) return;
      c.released = true;
      for (const p of c.memories) {
        c.queryPoint.fromArray(p);
        for (const actor of c.enemies(c.queryPoint, c.config.echoRadius)) c.hit(actor, 0.72);
        c.fx.cue(c.queryPoint, 1.45);
      }
    },
  },
  antiphase: {
    land(c) {
      mountField(c.ctx, c);
    },
    intercept(c) {
      if (c.interceptions >= c.config.cancelLimit) return false;
      c.interceptions++;
      c.lastCancellation = c.impactTime;
      c.punch();
      return true;
    },
  },
  daybreakExposure: {
    step(c, t) {
      if (c.released || t < c.config.focusPhase) return;
      const actors = [...c.enemies()].sort((a, b) => c.distance(a) - c.distance(b));
      if (!actors.length) return;
      c.released = true;
      const target = actors[0],
        precision = Math.max(0, 1 - c.distance(target) / c.config.zoneRadius);
      c.hit(target, 0.63 + precision * c.config.precisionBonus, 1 + precision * 0.7);
      c.queryPoint.fromArray(target.position);
      c.lastExposure = c.impactTime;
      c.fx.cue(c.queryPoint, 0.7 + precision);
    },
  },
  absolution: {
    land(c) {
      const binding = c.ctx.expansionCombat?.bind(c.uid, c.ctx.expansionOwnerId ?? 'caster');
      if (!c.combat || c.combat.standalone || !binding?.absolve) return;
      const allies =
        c.combat.queryActors({ position: c.position.toArray(), radius: c.config.zoneRadius, relation: 'ally' })
          .actors ?? [];
      for (const ally of allies) {
        const change = binding.absolve(
          ally.id,
          c.position.toArray(),
          c.config.zoneRadius,
          c.config.cleanseLimit,
          c.config.shieldPerAilment,
        );
        if (change.ok && change.removed) {
          c.interceptions += change.removed;
          c.punch();
        }
      }
    },
  },
  lagrangeTrap: {
    land(c) {
      mountField(c.ctx, c);
    },
    intercept(c, x, z) {
      if (c.captures.length >= c.config.captureLimit || c.impactTime + c.config.orbitSeconds > c.impactDuration)
        return false;
      c.captures.push({ x, z, start: c.impactTime, release: c.impactTime + c.config.orbitSeconds });
      c.punch();
      return true;
    },
    step(c) {
      for (const shot of c.captures) {
        if (shot.spent || c.impactTime < shot.release) continue;
        shot.spent = true;
        c.queryPoint.set(shot.x, 0, shot.z);
        const source = c.enemies(c.queryPoint, 1.15)[0];
        if (source) c.hit(source, 1.05, 1.3);
        c.fx.cue(c.queryPoint, 1);
      }
    },
  },
  spatialExcision: {
    land(c) {
      mountField(c.ctx, c);
    },
    intercept(c) {
      c.punch();
      return true;
    },
    step(c) {
      for (const a of c.enemies()) {
        const dx = a.position[0] - c.position.x,
          dz = a.position[2] - c.position.z;
        const d = dx * c.direction.x + dz * c.direction.z;
        const previous = c.history.get(a.id);
        if (
          !c.marked.has(a.id) &&
          (Math.abs(d) < c.config.cutWidth || (previous !== undefined && previous * d <= 0))
        ) {
          if (c.hit(a, c.config.seamDamage)) c.marked.add(a.id);
        }
        c.history.set(a.id, d);
      }
    },
  },
  paradoxAudience: {
    land(c) {
      mountField(c.ctx, c);
    },
  },
  inertiaVerdict: {
    land(c) {
      mountField(c.ctx, c);
    },
    step(c) {
      for (const a of c.enemies()) {
        const lateral = (a.position[0] - c.position.x) * c.side.x + (a.position[2] - c.position.z) * c.side.z;
        const old = c.history.get(a.id);
        if (old === undefined) c.history.set(a.id, lateral);
        else if (
          !c.marked.has(a.id) &&
          Math.abs(lateral - old) > c.config.driftLimit &&
          c.hit(a, 1.03, c.config.verdictForce)
        )
          c.marked.add(a.id);
      }
    },
  },
};
export function clearRule(c) {
  c.unsubscribe?.();
  c.unsubscribe = null;
  unmountField(c.ctx, c);
}
