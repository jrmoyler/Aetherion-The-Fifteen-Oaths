import { Vector3 } from 'three';

// Keep the previous texture paired with its own projection matrix. The
// surface shader and wave animation still run at full rate between captures.
export function reflectionRefresh(target) {
  const eye = new Vector3(), front = new Vector3(), at = new Vector3(), axis = new Vector3();
  let stamp = -Infinity, focus, aspect, age = 0;
  target.addEventListener('dispose', () => { stamp = -Infinity; });
  return (camera, time, strained = false) => {
    at.setFromMatrixPosition(camera.matrixWorld);
    axis.setFromMatrixColumn(camera.matrixWorld, 2);
    const distance = eye.distanceToSquared(at), turn = front.dot(axis);
    const moved = distance > .0004 || turn < .99999;
    const interval = strained ? 1 / 8 : moved ? 1 / 30 : 1 / 15;
    if (++age < (strained ? 6 : moved ? 2 : 4) && time >= stamp && time - stamp < interval - .001 &&
        distance < .09 && turn > .9994 && camera.aspect === aspect && Math.abs(camera.fov - focus) < .3) return false;
    stamp = time; age = 0;
    eye.copy(at); front.copy(axis); aspect = camera.aspect; focus = camera.fov;
    return true;
  };
}
