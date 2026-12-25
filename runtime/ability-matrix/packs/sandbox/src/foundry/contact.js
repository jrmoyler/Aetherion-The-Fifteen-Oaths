import * as T from 'three';

const palette = {
  'copper-tap': [0xff7628, 0x54bcff],
  'switchyard-rain': [0x9167ff, 0x94efff],
  'lenticular-fault': [0xce72ff, 0x8deaff],
  'proof-mark': [0xba74ff, 0xffdaa1],
  'sunken-clock': [0x35d8cc, 0xffcb71],
  'vector-slip': [0x22efbb, 0xcdffed],
  'spindle-rush': [0x44daff, 0x86ffbe],
};
const tau = Math.PI * 2;
const up = new T.Vector3(0, 1, 0);

// One bounded batch per cast. Rebuild from absolute replay time so scrubbing,
// pauses and repeated contacts never accumulate geometry or random state.
export function createContact(scene, uid) {
  const key = uid.split('/')[1];
  if (uid !== 'foundry/' + key || !Object.hasOwn(palette, key)) return null;
  const colors = palette[key].map((c) => new T.Color(c));
  const crystal = key === 'lenticular-fault';
  const geometry = new T.CylinderGeometry(crystal ? 0.025 : 0.82, 1, 1, 6);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { age: { value: 0 }, gain: { value: 1 } },
    vertexShader: `
      varying vec3 pigment;
      varying float edge;
      varying vec2 st;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        edge=1.-abs(dot(n,normalize(-p.xyz)));
        pigment=instanceColor;
        st=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 pigment;
      varying float edge;
      varying vec2 st;
      uniform float age,gain;
      void main(){
        float sweep=pow(.5+.5*cos(6.283*(st.y-age)),6.);
        vec3 c=pigment*(.48+.65*st.y)+mix(pigment,vec3(.78,.94,1.),.38)*(.46*edge*edge+.29*sweep);
        gl_FragColor=vec4(c,gain*(.74+.23*edge));
        #include <colorspace_fragment>
      }`,
  });
  const batch = new T.InstancedMesh(geometry, material, 256);
  batch.frustumCulled = false;
  batch.visible = false;
  scene.add(batch);
  const pose = new T.Object3D(),
    axis = new T.Vector3();
  function stroke(a, b, width, ink = 0) {
    axis.subVectors(b, a);
    const length = axis.length();
    if (length < 0.001) return;
    pose.position.lerpVectors(a, b, 0.5);
    pose.scale.set(width, length, width);
    pose.quaternion.setFromUnitVectors(up, axis.normalize());
    pose.updateMatrix();
    batch.setMatrixAt(batch.count, pose.matrix);
    batch.setColorAt(batch.count++, colors[ink]);
  }
  // Local +Z follows the caster-to-contact vector.
  const point = (x, y, z = 0) => new T.Vector3(x, y, z);
  const radial = (a, r, h) => point(Math.cos(a) * r, h, Math.sin(a) * r);
  function path(n, at, w, ink) {
    let prev = at(0);
    for (let i = 1; i <= n; i++) {
      const next = at(i / n);
      stroke(prev, next, w, ink);
      prev = next;
    }
  }
  return function draw({ position, caster, age, still, opacity, camera }) {
    batch.count = 0;
    batch.visible = age >= 0 && age < 16 && opacity > 0;
    if (!batch.visible) return;
    batch.position.fromArray(position);
    batch.rotation.y = Math.atan2(position[0] - caster[0], position[2] - caster[2]);
    const span = Math.max(0.01, Math.hypot(position[0] - caster[0], position[2] - caster[2]));
    const view = camera
      ? Math.atan2(camera.x - position[0], camera.z - position[2])
      : batch.rotation.y + Math.PI;
    const p = still ? 0.32 : age / 16;
    const open = Math.min(1, 0.48 + p * 2.6);
    material.uniforms.age.value = p * 2;
    material.uniforms.gain.value = opacity * (still ? 0.78 : Math.min(1, (1 - p) * 2));
    if (key === 'copper-tap' || key === 'switchyard-rain') {
      const rain = key === 'switchyard-rain';
      for (let j = 0; j < (rain ? 5 : 2); j++) {
        const a = rain ? j * 2.4 : j * Math.PI,
          r = rain ? open * (0.56 + j * 0.19) : 0.34;
        if (rain && j > 1 && p < (j - 1) * 0.07) continue;
        const tip = radial(a, r, rain ? 0.065 : 0.94);
        const source = rain
          ? radial(a, r + 0.26, 2.38 - j * 0.14)
          : point(0, 1, -Math.min(3, Math.hypot(position[0] - caster[0], position[2] - caster[2])));
        const bolt = (u) =>
          source
            .clone()
            .lerp(tip, u)
            .addScaledVector(
              point(Math.sin(73 * u + j + p * 7), Math.cos(45 * u + j), Math.cos(91 * u + j + p * 6)),
              0.14 * Math.sin(u * Math.PI),
            );
        path(16, bolt, rain ? 0.032 : 0.045, j % 2);
        for (let k = -1; k <= 1; k++) {
          const end = radial(a + k * 0.55, r + 0.48 * open, 0.045);
          path(
            6,
            (u) =>
              tip
                .clone()
                .lerp(end, u)
                .addScaledVector(radial(31 * u, 0.09, 0.08), Math.sin(u * Math.PI)),
            0.019,
            1,
          );
        }
      }
    } else if (crystal) {
      for (let j = 0; j < 11; j++) {
        const a = j * 2.4,
          r = 0.48 + 0.15 * (j % 3);
        const base = radial(a, r, 0.025);
        const front = Math.cos(a + view - batch.rotation.y - Math.PI / 2);
        const tip = radial(a, r + 0.36, open * (0.18 + 1.87 * Math.max(0, -front)));
        if (front > 0.42) continue;
        stroke(base, tip, 0.17, j % 2);
        stroke(base, tip.clone().multiplyScalar(1.08), 0.052, 1 - (j % 2));
        stroke(base, radial(a + 0.24, r + 0.56, 0.04), 0.046, 1);
      }
    } else if (key === 'proof-mark') {
      batch.rotation.y = view + Math.PI;
      const seal = (a, r) => point(Math.cos(a) * r, 1.72 + Math.sin(a) * r, -0.47);
      for (let j = 0; j < 4; j++) {
        const a = (j * tau) / 4;
        path(12, (u) => seal(a + 0.1 + u * 1.37, 0.64 * open), 0.024, 0);
        stroke(seal(a, 0.62 * open), seal(a, 0.87 * open), 0.035, 1);
        path(2, (u) => seal(a + (u * tau) / 4, (u === 0.5 ? 0.3 : 0.59) * open), 0.032, 1);
        stroke(radial(a, 0.54, 0.05), radial(a + 0.79, 0.89, 0.05), 0.024);
      }
    } else if (key === 'sunken-clock') {
      batch.rotation.y = view + Math.PI;
      const r = 1.83 * Math.max(0.79, open);
      path(64, (u) => radial(u * tau, r, 0.065), 0.039, 0);
      for (let j = 0; j < 36; j++) {
        const a = (j * tau) / 36;
        stroke(radial(a, r, 0.07), radial(a, r * (j % 3 ? 0.93 : 0.8), 0.07), j % 3 ? 0.024 : 0.044, 1);
      }
      for (const n of [1, 4])
        stroke(
          point(0, 0.09),
          radial(-0.28 - p * n * 0.36 - 0.39 * n, r * (n === 1 ? 0.74 : 0.96), 0.15),
          0.062,
          1,
        );
      for (let j = 0; j < 2; j++)
        path(28, (u) => radial(j * Math.PI + u * 2.5 - p * 3, 0.62, 0.1 + (1 - p) * u), 0.022, 0);
    } else if (key === 'vector-slip') {
      const reach = Math.max(0.05, span - 0.62);
      for (const side of [-1, 1]) {
        stroke(point(side * 0.33, 0.07, -reach), point(side * 0.33, 0.07, 0), 0.022);
        for (let j = 0; j < 5; j++) {
          const z = ((-j + p * 0.6) * reach) / 5;
          stroke(point(side * 0.39, 0.11, z - reach * 0.16), point(0, 0.11, z), 0.051, j % 2);
          stroke(
            point(side * 0.38, 0.94, z - reach * 0.19),
            point(side * 0.38, 0.94, z - reach * 0.06),
            0.024,
            1,
          );
        }
      }
    } else {
      for (let j = 0; j < 3; j++)
        path(
          48,
          (u) => {
            const a = (j * tau) / 3 + u * tau * 1.6 - p * 5;
            const r = (0.31 + 0.48 * Math.sin(Math.PI * u)) * open;
            return point(r * Math.cos(a), 1.08 + r * Math.sin(a), (u - 1) * span * 0.85);
          },
          0.056,
          j % 2,
        );
      for (const side of [-1, 1])
        path(22, (u) => point(side * 0.65 * Math.sin(Math.PI * u), 0.05, (u - 1) * span * 0.85), 0.024, 1);
    }
    batch.instanceMatrix.needsUpdate = true;
    batch.instanceColor.needsUpdate = true;
  };
}
