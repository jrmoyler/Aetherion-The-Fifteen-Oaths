// How a drawn weapon rides in the hand between the blows. The authored grip points a blade up and forward out of the
// fist, which is right for a swing and wrong for a third-person camera: from behind, the hero's own body hides it.
// At rest the wrist lets the blade fall out to the side (a haft stands beside the shoulder); in a fight it comes up
// into a guard that still clears the silhouette. The moment an action starts, the authored grip takes over again, so
// clips, trails and edge markers keep the geometry they were made for.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { damp } from './anim-blend.js';

// Blade direction in the wearer's frame: [outward, up, forward].
const LOW = [.46, -.8, -.38], HIGH = [.36, .9, -.12], SHOULDER = [.46, .82, -.3], GUARD = [.84, .42, .36], HAFT_GUARD = [.5, .72, .42];
const FAMILY = { swords: [LOW, GUARD], short_blades: [LOW, GUARD], manifested: [LOW, GUARD], polearms: [HIGH, HAFT_GUARD], casting_implements: [HIGH, HAFT_GUARD], heavy_impact: [SHOULDER, HAFT_GUARD] };
const GREAT = 1.05; // metres of blade past which it rides on the shoulder: too long to hang, too heavy to hold level
const HOLD = .86, CLEAR = .16; // how much of the wrist's own motion the blade ignores; metres it keeps above the ground

const _m = new Matrix4(), _q = new Quaternion(), _root = new Quaternion(), _turn = new Quaternion(), _goal = new Quaternion(), _axis = new Vector3(), _dir = new Vector3(), _p = new Vector3(), _o = new Vector3();

/** Whether `carryRest` is what points this weapon while its bearer is not striking. */
export const carriesRest = (entry, plan, mode) => !!FAMILY[entry?.family] && plan.basis === 'edge' && (mode === 'right' || mode === 'dual');

/** `rest(dt, animator)` for a carried weapon, or null for one that is not held like a blade or a haft. */
export function carryRest(handle, root) {
  if (!handle.held || !carriesRest(handle.entry, handle.plan, handle.mode)) return null;
  const parts = handle.holders.map((node) => ({ node, seated: node.quaternion.clone() }));
  const length = handle.edge?.tip ? handle.edge.tip.position.length() * (parts[0]?.node.getWorldScale(new Vector3()).y || 1) : .8;
  const pose = handle.entry.family === 'swords' && length > GREAT ? [SHOULDER, GUARD] : FAMILY[handle.entry.family];
  let ease = 1;
  return (dt, animator) => {
    if (handle.stowed) return;
    const busy = !!animator?.slots?.length || !['loco', 'land', 'fall', 'jump'].includes(animator?.state ?? 'loco');
    ease = dt > 0 ? damp(ease, busy ? 0 : 1, busy ? 34 : 7, dt) : busy ? 0 : 1;
    const fight = Math.min(1, Math.max(0, animator?.combatW ?? 0));
    root.getWorldQuaternion(_root); root.getWorldPosition(_o);
    for (const { node, seated } of parts) {
      if (!node.parent) continue;
      if (ease < .004) { node.quaternion.copy(seated); continue; }
      node.parent.updateWorldMatrix(true, false); node.parent.matrixWorld.decompose(_p, _q, _dir);
      const height = _p.y - _o.y, side = Math.sign(_p.sub(_o).applyQuaternion(_turn.copy(_root).invert()).x) || -1;
      _dir.set(0, 0, 0); for (let i = 0; i < 3; i++) _dir.setComponent(i, pose[0][i] * (1 - fight) + pose[1][i] * fight);
      _dir.normalize();
      const low = -Math.max(0, height - CLEAR) / Math.max(length, .1); // a long blade trails back instead of digging in
      if (_dir.y < low) { _dir.y = low; _dir.x = Math.min(_dir.x, Math.sqrt(1 - low * low) * .8); _dir.z = -Math.sqrt(Math.max(0, 1 - low * low - _dir.x * _dir.x)); }
      _dir.x *= side; _dir.applyQuaternion(_root);
      // Roll the flat of the blade to whoever stands behind: edge-on, a knife is a hairline. Of the two flats, the nearer.
      _axis.set(0, 0, 1).applyQuaternion(_root); _axis.addScaledVector(_dir, -_axis.dot(_dir)).normalize();
      if (_axis.dot(_p.set(0, 0, 1).applyQuaternion(seated).applyQuaternion(_q)) < 0) _axis.negate();
      _goal.copy(_q).invert().multiply(_turn.setFromRotationMatrix(_m.makeBasis(_p.crossVectors(_dir, _axis), _dir, _axis)));
      node.quaternion.copy(seated).slerp(_goal, ease * HOLD);
    }
  };
}
