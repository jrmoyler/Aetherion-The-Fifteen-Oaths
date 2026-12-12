import { Mesh } from 'three';
import { LAYER } from '../../../core/Layers.js';
import { TAU, strip, ribbons, airMaterial, leafCloud } from '../../../assets/codex/signatures/WindAir.js';

/**
 * The air of a Jetstream Loom anchor.
 *
 * Wind has no solid mass, so the anchor's identity is not its brass mast but the
 * funnel of swept streaks climbing it and the leaves and grit that funnel carries.
 * One geometry and one material per presentation (owned and disposed through
 * `v.resources`), driven by the presentation's own `terrainTime` clock; each anchor
 * only wraps them in two meshes.
 */
function ensure(v) {
  if (v.geo.windAnchorAir) return;
  const list = [];
  for (let k = 0; k < 5; k++) {
    const a0 = (TAU * k) / 5;
    list.push(
      strip(
        48,
        (t, c, w) => {
          const ang = a0 + TAU * 1.5 * t;
          const r = 0.2 + 0.46 * Math.pow(t, 1.25);
          c[0] = Math.cos(ang) * r;
          c[1] = t;
          c[2] = Math.sin(ang) * r;
          w[0] = 0;
          w[1] = 0.05 + 0.05 * Math.sin(Math.PI * t);
          w[2] = 0;
        },
        k * 0.2 + 0.3
      )
    );
  }
  const geometry = ribbons(list);
  const material = airMaterial({ uTime: v.terrainTime });
  material.uniforms.uLanes.value = 3;
  material.uniforms.uFlow.value = 1.5;
  material.uniforms.uOpacity.value = 0.9;
  material.uniforms.uHead.value = 0.5;
  material.uniforms.uDeep.value.set('#0a4a45');
  material.uniforms.uBody.value.set('#4fe3c4');
  material.uniforms.uLight.value.set('#e2fff6');
  const leaves = leafCloud(46);
  const lu = leaves.material.uniforms;
  lu.uTime = v.terrainTime;
  lu.uRadius.value = 0.62;
  lu.uHeight.value = 2.05;
  lu.uSize.value = 0.075;
  lu.uLift.value = 1.4;
  lu.uSwirl.value = 3.4;
  lu.uOpacity.value = 0.95;
  v.geo.windAnchorAir = geometry;
  v.mat.windAnchorAir = material;
  v.geo.windAnchorLeaves = leaves.geometry;
  v.mat.windAnchorLeaves = leaves.material;
  v.resources.push(geometry, material, leaves.geometry, leaves.material);
}

/** Add the funnel and its carried leaves to an anchor group. */
export function buildWindAnchorAir(v, g) {
  ensure(v);
  const funnel = new Mesh(v.geo.windAnchorAir, v.mat.windAnchorAir);
  funnel.name = 'weave-wind-funnel';
  funnel.scale.set(1.05, 2.05, 1.05);
  funnel.position.y = 0.16;
  const leaves = new Mesh(v.geo.windAnchorLeaves, v.mat.windAnchorLeaves);
  leaves.name = 'weave-wind-leaves';
  leaves.position.y = 0.12;
  for (const m of [funnel, leaves]) {
    m.layers.set(LAYER.VFX);
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    m.renderOrder = 14;
    g.add(m);
  }
}

/**
 * Jetstream Province: the metal deck is only the ground the wind stands on. What the eye
 * should read is the air itself: streamlines that run the length of the deck, pinching at
 * the throat and opening at the exhaust, and a swept funnel carrying leaves round each tower.
 */
export function buildProvinceAir(v, g, data, spec, ridges) {
  ensure(v);
  const R = spec.radius;
  const key = 'provinceStreams:' + spec.style;
  if (!v.geo[key]) {
    const list = [];
    const lanes = 9;
    for (let k = 0; k < lanes; k++) {
      const lane = (k - (lanes - 1) / 2) / ((lanes - 1) / 2); // -1..1
      list.push(
        strip(
          60,
          (t, c, w) => {
            const z = (t - 0.5) * R * 1.7;
            // narrow intake at the near end, open exhaust at the far end
            const open = 0.42 + 0.78 * t;
            const x = lane * R * 0.5 * open + 0.16 * Math.sin(t * 9 + k * 1.7);
            const h = spec.height * Math.max(0, 1 - Math.hypot(x, z) / R);
            c[0] = x;
            c[1] = h + 0.32 + 0.22 * Math.sin(t * 7 + k) + 0.5 * t * Math.abs(lane);
            c[2] = z;
            w[0] = 0.16 + 0.1 * Math.sin(Math.PI * t);
            w[1] = 0.05;
            w[2] = 0;
          },
          k * 0.13 + 0.4
        )
      );
    }
    v.geo[key] = ribbons(list);
    v.resources.push(v.geo[key]);
  }
  const lane = new Mesh(v.geo[key], v.mat.windAnchorAir);
  lane.name = key;
  const yaw = Math.atan2(data.direction[0], data.direction[2]);
  lane.rotation.y = yaw;
  lane.layers.set(LAYER.VFX);
  lane.castShadow = false;
  lane.receiveShadow = false;
  lane.frustumCulled = false;
  lane.renderOrder = 14;
  g.add(lane);
  for (const [x, z, r] of ridges) {
    const h = spec.height * Math.max(0, 1 - Math.hypot(x, z) / R);
    const funnel = new Mesh(v.geo.windAnchorAir, v.mat.windAnchorAir);
    funnel.scale.set(r * 1.7, 2.9, r * 1.7);
    funnel.position.set(x, h + 0.1, z);
    const leaves = new Mesh(v.geo.windAnchorLeaves, v.mat.windAnchorLeaves);
    leaves.scale.set(r * 1.6, 1.25, r * 1.6);
    leaves.position.set(x, h + 0.1, z);
    for (const m of [funnel, leaves]) {
      m.layers.set(LAYER.VFX);
      m.castShadow = false;
      m.receiveShadow = false;
      m.frustumCulled = false;
      m.renderOrder = 14;
      g.add(m);
    }
  }
}
