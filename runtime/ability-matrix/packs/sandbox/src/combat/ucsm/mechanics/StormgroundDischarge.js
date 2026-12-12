import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3 } from 'three';

// The return channel is drawn once, including the earthward leaders. A
// cylindrical core keeps its width from the reverse angle used in the arena.
function channelGeometry() {
  const positions = [], normals = [], travel = [], indices = [];
  const sides = 8;
  const down = new Vector3(0, 1, 0);
  function conduit(points, thickness) {
    const start = positions.length / 3;
    for (let j = 0; j < points.length; j++) {
      const point = points[j];
      const tangent = points[Math.min(points.length - 1, j + 1)].clone().sub(points[Math.max(0, j - 1)]).normalize();
      const across = tangent.clone().cross(down).normalize();
      const up = across.clone().cross(tangent);
      const taper = 1 - 0.30 * j / (points.length - 1);
      for (let k = 0; k < sides; k++) {
        const a = 2 * Math.PI * k / sides;
        const normal = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const p = point.clone().addScaledVector(normal, thickness * taper);
        positions.push(p.x, p.y, p.z);
        normals.push(normal.x, normal.y, normal.z);
        travel.push((point.x + 2.6) / 5.2);
        if (j === points.length - 1) continue;
        const a0 = start + j * sides + k, a1 = start + j * sides + (k + 1) % sides;
        indices.push(a0, a0 + sides, a1, a1, a0 + sides, a1 + sides);
      }
    }
  }
  const spine = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, envelope = Math.sin(Math.PI * t);
    const grain = Math.sin(i * 4.87) * 0.13 + Math.sin(i * 1.52) * 0.08;
    spine.push(new Vector3(5.2 * t - 2.6, 1.49 - envelope * (0.39 + grain), envelope * grain * 1.6));
  }
  conduit(spine, 0.055);
  for (const [index, side] of [[4, -1], [10, 1], [13, -1]]) {
    const root = spine[index];
    const joint = root.clone().add(new Vector3(0.20, -0.19, side * 0.28));
    const bend = joint.clone().add(new Vector3(-0.055, -0.12, side * 0.13));
    conduit([root, joint, bend, bend.clone().add(new Vector3(0.25, -0.25, side * 0.21))], 0.033);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('dischargePosition', new Float32BufferAttribute(travel, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function addStormgroundDischarge(view, group, ridges) {
  const key = 'stormground-discharge';
  if (!view.geo[key]) {
    view.geo[key] = channelGeometry();
    const material = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    material.onBeforeCompile = shader => {
      shader.uniforms.dischargeClock = view.terrainTime;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute float dischargePosition;
        varying float vRun;
        varying vec3 vArcNormal;
        varying vec3 vArcEye;`).replace('#include <project_vertex>', `#include <project_vertex>
        vRun = dischargePosition;
        vArcNormal = normalize(normalMatrix * normal);
        vArcEye = -mvPosition.xyz;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        uniform float dischargeClock;
        varying float vRun;
        varying vec3 vArcNormal;
        varying vec3 vArcEye;`).replace('#include <color_fragment>', `#include <color_fragment>
        float core = smoothstep(0.18, 0.81, abs(dot(normalize(vArcNormal),normalize(vArcEye))));
        float packet = pow(max(0.0,cos(vRun*8.0-dischargeClock*15.0)),8.0);
        diffuseColor.rgb = mix(vec3(.28,.11,.79), vec3(.93,.87,1.0), core) * (1.0+packet*.27);`);
    };
    material.customProgramCacheKey = () => key;
    view.mat[key] = material;
    view.resources.push(view.geo[key], material);
  }
  const [[ax, az], [bx, bz]] = ridges;
  const channel = new Mesh(view.geo[key], view.mat[key]);
  channel.name = key;
  channel.position.set((ax + bx) / 2, 0, (az + bz) / 2);
  channel.rotation.y = -Math.atan2(bz - az, bx - ax);
  channel.scale.x = Math.hypot(bx - ax, bz - az) / 5.2;
  channel.userData.worldshapeMotion = { type: 'discharge' };
  channel.visible = false;
  group.add(channel);
  return channel;
}
