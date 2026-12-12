import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LineBasicMaterial, LineSegments } from 'three';
import { WEAVE_LOOK } from './WeaveLook.js';

/** A hollow diamond marks the next anchor. Two rails show the width of each
 * prospective link. A crossed-out point means this placement will be refused. */
export class WeavePlacementPreview extends LineSegments {
  constructor() {
    const geometry = new BufferGeometry();
    // Up to four marker strokes and two rails to each of two existing anchors.
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(16 * 3), 3).setUsage(DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    super(geometry, new LineBasicMaterial({ transparent: true, opacity: 0.87, depthTest: false, depthWrite: false }));
    this.name = 'WeavePlacementPreview';
    this.renderOrder = 110;
    this.frustumCulled = false;
    this.visible = false;
  }
  aim(position, preset, placement) {
    const vertices = this.geometry.getAttribute('position');
    let i = 0;
    const point = (x, z) => vertices.setXYZ(i++, x, 0.09, z);
    const [x, , z] = position;
    if (placement.reason) {
      point(x - 0.4, z - 0.4); point(x + 0.4, z + 0.4);
      point(x - 0.4, z + 0.4); point(x + 0.4, z - 0.4);
    } else {
      const r = Math.max(preset.width, 0.48);
      point(x - r, z); point(x, z - r);
      point(x, z - r); point(x + r, z);
      point(x + r, z); point(x, z + r);
      point(x, z + r); point(x - r, z);
      for (const anchor of placement.links) {
        const [ax, , az] = anchor.position;
        const length = Math.hypot(ax - x, az - z);
        const dx = (az - z) * preset.width / length;
        const dz = (x - ax) * preset.width / length;
        point(ax + dx, az + dz); point(x + dx, z + dz);
        point(ax - dx, az - dz); point(x - dx, z - dz);
      }
    }
    this.material.color.set(placement.reason ? '#ff735e' : WEAVE_LOOK[`${preset.element}B`]);
    vertices.needsUpdate = true;
    this.geometry.setDrawRange(0, i);
    this.visible = true;
  }
  dispose() {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
