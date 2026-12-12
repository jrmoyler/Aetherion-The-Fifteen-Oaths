// Rotor Stack, as wind: four tiers of swept air-arms spinning against each other, a funnel of
// helical streamers climbing through them and a cloud of leaves and dust flakes carried round.
// Nothing here is solid; every surface is a flowing streak ribbon.
import { Group } from 'three';
import { TAU, strip, ribbons, airMaterial, airMesh, ramp, leafCloud, helixFunnel } from './WindAir.js';

const TIERS = 4;
const ARMS = 3;

function armGeometry(radius) {
  const list = [];
  for (let k = 0; k < ARMS; k++) {
    const a0 = (TAU * k) / ARMS;
    list.push(
      strip(
        28,
        (t, c, w) => {
          // a spiral arm that trails behind its leading tip: swept back, pitched up
          const ang = a0 - 1.55 * Math.pow(t, 1.15);
          const r = radius * (0.1 + 0.9 * t);
          c[0] = Math.cos(ang) * r;
          c[1] = 0.32 * t * radius * 0.5 + 0.06 * Math.sin(t * 6);
          c[2] = Math.sin(ang) * r;
          const hw = radius * 0.17 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.7) * (1 - 0.35 * t);
          w[0] = Math.cos(ang) * hw * 0.8;
          w[1] = hw * 0.55;
          w[2] = Math.sin(ang) * hw * 0.8;
        },
        k * 0.31 + 0.1
      )
    );
  }
  return ribbons(list);
}

export function createSignature() {
  const group = new Group();
  const inner = new Group();
  group.add(inner);
  const armMat = airMaterial();
  armMat.uniforms.uLanes.value = 7;
  armMat.uniforms.uFlow.value = 1.6;
  const funnelMat = airMaterial();
  funnelMat.uniforms.uLanes.value = 3;
  funnelMat.uniforms.uFlow.value = 1.1;
  funnelMat.uniforms.uHead.value = 0.4;
  const armGeo = armGeometry(1);
  const funnelGeo = helixFunnel({ n: 4, turns: 1.15, r0: 0.22, r1: 0.95, grow: 1.0, hw: 0.075, bulge: 0.05 });
  const tiers = [];
  for (let i = 0; i < TIERS; i++) {
    const m = airMesh(armGeo, armMat, 14);
    inner.add(m);
    tiers.push(m);
  }
  const funnel = airMesh(funnelGeo, funnelMat, 13);
  inner.add(funnel);
  const leaves = leafCloud(64);
  inner.add(leaves.mesh);
  group.visible = false;
  let hold = 0;

  return {
    mesh: group,
    update(cast, st, c, g) {
      const strength = st.fade * Math.min(1, c.heroOpacity * g.opacity) * g.shaderIntensity;
      group.visible = cast.isActive && strength > 0.015;
      if (!group.visible) return;
      const R = Math.max(1, c.zoneRadius);
      const beat = st.beat;
      const grow = 0.2 + 0.8 * st.grow;
      group.position.copy(cast.origin);
      group.rotation.y = Math.atan2(cast.direction.x, cast.direction.z);
      inner.position.set(0, 0, cast.u * cast.length);
      hold = cast.age;
      const t = hold;
      const spin = t * 3.6 + beat * 2.2;
      const height = Math.min(c.heroMaxHeight, c.height * 0.95) * grow;
      const arm = R * (0.42 + 0.28 * beat) * grow;
      for (let i = 0; i < TIERS; i++) {
        const m = tiers[i];
        const f = i / (TIERS - 1);
        m.position.y = 0.35 + f * height * (0.72 + 0.28 * beat);
        m.scale.setScalar(arm * (1.12 - 0.34 * f));
        m.rotation.y = (i % 2 ? -1 : 1) * spin * (1.15 - 0.2 * f) + i * 0.7;
        m.rotation.z = 0.1 * Math.sin(t * 2.4 + i * 1.3);
        m.rotation.x = 0.08 * Math.cos(t * 2.1 + i);
      }
      funnel.scale.set(R * (0.62 + 0.3 * beat) * grow, height * 1.1, R * (0.62 + 0.3 * beat) * grow);
      funnel.rotation.y = t * (1.4 + 0.8 * beat);
      const lm = leaves.material.uniforms;
      lm.uTime.value = t;
      lm.uRadius.value = R * (0.5 + 0.3 * beat) * grow;
      lm.uHeight.value = height * 1.1;
      lm.uSize.value = 0.2 + 0.06 * R * 0.2;
      lm.uLift.value = 1 + beat * 1.4;
      lm.uSwirl.value = 2.4 + beat * 1.2;
      lm.uOpacity.value = Math.min(1, strength * 1.15);
      const flow = 1 + beat * 0.9;
      for (const mat of [armMat, funnelMat]) {
        const u = mat.uniforms;
        u.uTime.value = t;
        u.uFlow.value = (mat === armMat ? 1.6 : 1.1) * flow;
        ramp(mat, c.colorC, c.colorA, c.colorHeroA);
      }
      armMat.uniforms.uOpacity.value = strength * 1.0;
      funnelMat.uniforms.uOpacity.value = strength * 0.6;
      funnelMat.uniforms.uHot.value = 0.3 + 0.5 * beat;
    },
    dispose() {
      armGeo.dispose();
      funnelGeo.dispose();
      armMat.dispose();
      funnelMat.dispose();
      leaves.geometry.dispose();
      leaves.material.dispose();
    }
  };
}
