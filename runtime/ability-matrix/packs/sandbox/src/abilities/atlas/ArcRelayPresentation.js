import { Matrix4, MathUtils, Vector3 } from 'three';
import { settings } from '../../config/settings.js';

const rod = new Matrix4();
const scale = new Vector3();

// The discharge draws two additive braids per link, one core per target,
// and a second pass of forked bolts. Budget light across those layers as
// the lattice grows. The parent refreshes its editor uniforms every step.
export function relayPresentation(Base) {
  return class ArcRelayPresentation extends Base {
    _updateNode(node, dt, overload) {
      super._updateNode(node, dt, overload);
      // Keep the flash above the silhouette. The original node point still
      // drives contact, damage, floor marks and the centre of the lattice.
      node.core.position.y += settings.dummies.height * 0.61;
      node.coreMaterial.uniforms.uSize.value *= 0.72;
      node.warp.position.copy(node.core.position);
    }

    _writeForks(overload) {
      // Both the fork geometry and the shader braid follow the same lifted
      // terminals, including the hand-to-first-node link.
      for (const link of this.tethers) {
        if (!link.active || link.toNode < 0) continue;
        const u = link.material.uniforms;
        link.state.to.copy(this.nodes[link.toNode].core.position);
        u.uTo.value.copy(link.state.to);
        if (link.fromNode >= 0) {
          link.state.from.copy(this.nodes[link.fromNode].core.position);
          u.uFrom.value.copy(link.state.from);
        }
      }
      super._writeForks(overload);
    }

    _updateCage(overload) {
      super._updateCage(overload);
      const eye = this.ctx.camera?.position;
      if (!eye || !this.prongs.count) return;
      const perNode = this.prongs.count / this._nodeCount;
      for (let i = 0; i < this.prongs.count; i++) {
        const center = this.nodes[Math.floor(i / perNode)].point;
        this.prongs.getMatrixAt(i, rod);
        const dx = rod.elements[12] - center.x, dz = rod.elements[14] - center.z;
        const ex = eye.x - center.x, ez = eye.z - center.z;
        const facing = (dx * ex + dz * ez) / Math.max(1e-5, Math.hypot(dx, dz) * Math.hypot(ex, ez));
        // Open a window through the near rods, retaining the full silhouette
        // and hot tips around the sides and back. Scale about the floor pivot.
        const front = MathUtils.smoothstep(facing, 0.06, 0.78);
        rod.scale(scale.set(0.78, 1 - 0.79 * front, 0.78));
        this.prongs.setMatrixAt(i, rod);
        this.prongHeat.setY(i, this.prongHeat.getY(i) * (0.5 - 0.28 * front));
      }
    }

    _frame(dt) {
      super._frame(dt);
      // Keep a single strike crisp, with diminishing gain per additional
      // relay. Bound the correction so distant branches stay legible.
      const share = Math.pow(Math.min(5, Math.max(1, this._nodeCount)), -0.85);
      this.forks.material.uniforms.uGain.value = 0.55 * share;
      this.prongMaterial.userData.uniforms.uProngGlow.value *= 0.58;
      for (const tether of this.tethers) {
        if (!tether.active) continue;
        const u = tether.material.uniforms;
        u.uIntensity.value *= 0.56 * share;
        u.uGlowWidth.value *= 0.66;
        u.uPulseGlow.value *= 0.72;
        // Prevent the snap from expanding a link into a solid white band.
        u.uWidthScale.value = Math.min(1.28, u.uWidthScale.value);
        u.uLevel.value = Math.min(1.55, u.uLevel.value);
      }
      for (let i = 0; i < this._nodeCount; i++) {
        const node = this.nodes[i];
        const u = node.coreMaterial.uniforms;
        u.uIntensity.value *= 0.72 * share;
        u.uBall.value *= 0.72;
        node.warpMaterial.uniforms.uStrength.value *= 0.55 * share;
      }
    }
  };
}
