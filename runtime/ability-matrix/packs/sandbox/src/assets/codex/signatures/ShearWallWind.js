// Shear Wall, as wind: the wall is made of lateral STREAMLINES. Every row of the wall is a pair of
// flowing air ribbons (one per half) that run sideways along the pleated plane; neighbouring rows
// flow opposite ways, so the eye reads layers of air sliding past each other. The halves part on the
// tear. A crest of curled streamers rolls over the top edge.
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { strip, ribbons, airMaterial, airMesh, ramp } from './WindAir.js';

const ROWS = 6;
const _x = new Vector3();
const _z = new Vector3();
const _y = new Vector3(0, 1, 0);
const _m = new Matrix4();
const _q = new Quaternion();

/** One half-row: x runs 0..1 away from the centre, flow direction flips with `flip`. */
function halfRow(sign, flip, row, pleats, depth, seed) {
  return strip(
    36,
    (t, c, w) => {
      const span = (flip ? 1 - t : t) * 0.5 * sign;
      c[0] = span * 2; // -1..1 across, scaled by half-width in update
      c[1] = 0;
      c[2] = Math.sin((span * 2 * pleats + row * 0.9) * Math.PI) * depth * 0.5;
      w[0] = 0;
      w[1] = 1;
      w[2] = 0;
    },
    seed
  );
}

export function createSignature() {
  const group = new Group();
  const rows = [];
  const mats = [];
  const geos = [];
  for (let r = 0; r < ROWS; r++) {
    const flip = r % 2 === 1;
    const left = halfRow(-1, flip, r, 1.5, 0.1, r * 0.17 + 0.2);
    const right = halfRow(1, !flip, r, 1.5, 0.1, r * 0.17 + 0.6);
    const geoL = ribbons([left]);
    const geoR = ribbons([right]);
    const mat = airMaterial();
    mat.uniforms.uLanes.value = 3;
    mat.uniforms.uFlow.value = 2.4;
    mats.push(mat);
    geos.push(geoL, geoR);
    const holder = new Group();
    const mL = airMesh(geoL, mat, 15);
    const mR = airMesh(geoR, mat, 15);
    holder.add(mL, mR);
    group.add(holder);
    rows.push({ holder, mL, mR, flip });
  }
  group.visible = false;

  return {
    mesh: group,
    update(cast, wall, c, g, clock) {
      const strength = wall.fade * Math.min(1, wall.grow) * g.opacity * g.shaderIntensity;
      group.visible = strength > 0.015;
      if (!group.visible) return;
      _z.copy(wall.dir).negate();
      _x.copy(wall.side);
      _m.makeBasis(_x, _y, _z);
      _q.setFromRotationMatrix(_m);
      group.quaternion.copy(_q);
      group.position.copy(wall.center);
      const half = c.wallWidth * 0.5;
      const rowH = c.wallHeight / ROWS;
      for (let r = 0; r < ROWS; r++) {
        const row = rows[r];
        const f = r / (ROWS - 1);
        const shiftDir = r % 2 ? -1 : 1;
        const lift = wall.lift * (0.3 + 0.7 * f);
        row.holder.position.set(wall.shift * shiftDir * 0.6, (0.15 + r * rowH) * wall.grow + lift, 0.15 * f);
        const sx = half * (0.92 - 0.1 * f) * (0.4 + 0.6 * wall.grow);
        row.mL.scale.set(sx, rowH * 1.0, 1);
        row.mR.scale.copy(row.mL.scale);
        row.mL.position.x = -wall.split * 0.5;
        row.mR.position.x = wall.split * 0.5;
        // the crest curls forward over the front like a breaking wave
        const curl = f * f * c.wallCurl * 0.55;
        row.holder.position.z += curl;
        row.holder.rotation.x = -0.2 * f;
        const u = mats[r].uniforms;
        u.uTime.value = clock;
        u.uFlow.value = 2.2 + 0.4 * r + wall.flash * 2;
        u.uOpacity.value = Math.min(1, strength * (0.7 + 0.2 * f));
        u.uHot.value = 0.08 + 0.35 * wall.flash;
        u.uFlutter.value = 0.015 + 0.02 * f;
        ramp(mats[r], c.colorAirD, c.colorAirB, c.colorAirA);
        u.uBody.value.lerp(u.uLight.value, 0.35);
      }
    },
    dispose() {
      for (const gg of geos) gg.dispose();
      for (const m of mats) m.dispose();
    }
  };
}
