// The pinned Djinn passes a public { x, y, z, order } record for each chunk of
// flying debris. Modern Three expects an Euler instance in setFromEuler().
// This import is resolved only for DjinnAbility by the sandbox Vite config.
export * from 'three';
import { Euler, Quaternion as ThreeQuaternion } from 'three';

const debrisRotation = new Euler();

export class Quaternion extends ThreeQuaternion {
  setFromEuler(rotation, update = true) {
    if (rotation instanceof Euler) return super.setFromEuler(rotation, update);
    debrisRotation.set(rotation.x, rotation.y, rotation.z, rotation.order);
    return super.setFromEuler(debrisRotation, update);
  }
}
