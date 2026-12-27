import { Frustum, Matrix4, Sphere } from 'three';

/**
 * Skinned bodies carry no bounds that three.js could cull them by, so every one of them was drawn, piece by piece, behind
 * the camera too. This asks once per body instead: `aim` the view each frame, then `sees` a ball around the body.
 */
export function createView() {
  const frustum = new Frustum(), matrix = new Matrix4(), ball = new Sphere(); let ready = false;
  return {
    aim(camera) {
      ready = Boolean(camera?.isCamera); if (!ready) return;
      camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    },
    sees(position, radius) { if (!ready) return true; ball.center.copy(position); ball.radius = radius; return frustum.intersectsSphere(ball); },
  };
}
