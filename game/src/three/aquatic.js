// Near-shore residents supplement the distant Biome Triad flocks. Local scenery
// only, with no network state or colliders. See docs/qa/oathbound/AQUATIC.md.
import * as THREE from 'three';
import { currentAt, waveHeightAt } from '../../../shared/environment.js';
import { reefFish, reefGarden } from './aquaticGeometry.js';

const CELL = 10, RADIUS = 22;
const TIERS = { low: [1, 7, 2], medium: [2, 9, 3], high: [3, 12, 4] };
const squared = (x, z) => x*x + z*z;

// Nachat Aquarium CC0 motion program, tetra-DCKxnIdu.js (fishH).
// Convert their head-first X axis to +Z and normalize our 85 cm model.
// See docs/qa/oathbound/AQUATIC.md for provenance and modifications.
const SWIM_GLSL = `
  attribute vec2 swim;
  float fishH(float s, float cyc, float amp) {
    const vec3 env = vec3(.02,-.08,.16);
    float tip = env.x + env.y + env.z;
    float A0 = env.x + env.y * s + env.z * s * s;
    float A1 = tip * (0.25 + 0.75 * pow(max(s, 0.0), 1.6));
    float A = mix(A0, A1, swim.y);
    return amp * A / tip * sin(6.2831853 * (s / .95 - cyc));
  }
`;
const BEND_GLSL = `
  float s = (.37 - position.z) / .85;
  float amp = (.078 + .065 * swim.y) * uFlex;
  float cyc = swim.x;
  float slope = (fishH(s - .002, cyc, amp) - fishH(s + .002, cyc, amp)) / (.004 * .85);
  objectNormal.z -= slope * objectNormal.x;
  objectNormal = normalize(objectNormal);
`;

function habitat(x, z, floor, level, tetras, discus, wet) {
  const phase = x * .247 + z * .341;
  const fish = [];
  for (let i = 0; i < tetras + discus; i++) {
    const a = phase + i*2.4, r = .85 + i*.12;
    const px = x + r*Math.cos(a), pz = z + r*Math.sin(a);
    if (!wet(px, pz, level)) continue;
    fish.push({
      x: px, z: pz, vx: -Math.sin(a), vz: Math.cos(a), a, cycle: a % 1,
      discus: i >= tetras, size: (i >= tetras ? 1 : .68) * (.94 + .16*Math.cos(i*7)),
    });
  }
  return { x, z, floor, level, phase, fish, fade: 0 };
}

// Distinct phases keep the fish together on each turn without a rigid formation.
// A swimmer splits the shoal. Inertia and the returning tide reunite it.
function swim(school, player, time, dt, wet, flow, alert) {
  const { x, z, phase, level } = school;
  currentAt(x, z, time, flow);
  const turn = time * .56 + phase, blend = 1 - Math.exp(-3.3*dt);
  const near = Math.abs(player.y - level) < 2.5;
  for (const f of school.fish) {
    const a = f.discus ? turn * .67 + Math.PI : turn;
    const dx = x + 2.5*Math.sin(a) + 1.3*Math.sin(f.a + .19*time) - f.x;
    const dz = z + 2*Math.cos(a) + 1.1*Math.cos(f.a + .17*time) - f.z;
    const rx = f.x - player.x, rz = f.z - player.z;
    const distance = Math.sqrt(squared(rx, rz));
    const flee = near ? Math.max(0, (alert ? 6 : 3.4) - distance) / Math.max(.25, distance) : 0;
    const speed = (f.discus ? 1.16 : 1.8) + Math.min(2.5, 4*flee);
    const tx = dx + flow.x + 3*rx*flee, tz = dz + flow.z + 3*rz*flee;
    const gain = speed / Math.max(speed, Math.hypot(tx,tz));
    f.vx += (tx*gain - f.vx)*blend;
    f.vz += (tz*gain - f.vz)*blend;
    f.power = Math.min(1, Math.hypot(f.vx,f.vz) * .28);
    f.cycle = (f.cycle + dt * (1.25 + 1.8*f.power)) % 1;
    const nx = f.x + dt*f.vx, nz = f.z + dt*f.vz;
    if (wet(nx,nz,level)) {
      f.x = nx;
      f.z = nz;
    } else {
      // Reflect before crossing dry terrain or the edge of a raised pool.
      f.vx = (x-f.x)*.5 - .4*f.vx;
      f.vz = (z-f.z)*.5 - .4*f.vz;
    }
  }
}

export function initAquatic(ctx) {
  const { world, scene } = ctx;
  const [limit, tetras, discus] = TIERS[ctx.quality?.name] ?? TIERS.high;
  const clock = { value: 0 }, wave = { value: 1 };
  const entries = [];
  function batch(name, geometry, count, plant = false) {
    if (!plant) geometry.setAttribute('swim', new THREE.InstancedBufferAttribute(
      new Float32Array(count * limit * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    material.customProgramCacheKey = () => plant ? 'reefLeaves' : 'reefTails';
    material.onBeforeCompile = shader => {
      shader.uniforms.uSwim = clock;
      shader.uniforms.uFlex = wave;
      const header = 'uniform float uSwim, uFlex;\n';
      if (plant) {
        shader.vertexShader = header + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed.x += .16 * uFlex * smoothstep(.36,1.1,position.y)
            * sin(uSwim*1.9 + position.z*3.0 + instanceMatrix[3].z);`);
      } else {
        shader.vertexShader = header + SWIM_GLSL + shader.vertexShader
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + BEND_GLSL)
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += fishH(s,cyc,amp);');
      }
      // Preserve lateral stripes through water and on the unlit flank.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${plant ? '.22' : '.68'};`);
    };
    const mesh = new THREE.InstancedMesh(geometry, material, count * limit);
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    entries.push(mesh);
    return mesh;
  }
  const cardinal = batch('Cardinal tetras', reefFish(false), tetras);
  const gold = batch('Sunburst discus', reefFish(true), discus);
  const garden = batch('Driftwood gardens', reefGarden(), 1, true);
  const pose = new THREE.Object3D(), flow = {}, sample = {};
  let schools = [], time = 0, accumulator = 0, alert = 0;
  let lastX = Infinity, lastY = Infinity, lastZ = Infinity;
  const offSplash = ctx.bus?.on('player:splash', () => { alert = .85; });
  function wet(x, z, level) {
    if (level !== world.waterLevelAt(x,z)) return false;
    world.sampleTerrain(x,z,sample);
    return sample.h < level - 1.26 && sample.lava < .05;
  }

  function locate(p) {
    const candidates = [];
    const cx = Math.round(p.x / CELL), cz = Math.round(p.z / CELL);
    for (let i = cx-2; i <= cx+2; i++) {
      for (let j = cz-2; j <= cz+2; j++) {
        const x = i*CELL, z = j*CELL, d = squared(p.x-x, p.z-z);
        const level = world.waterLevelAt(x,z);
        if (d > RADIUS**2 || Math.abs(p.y-level) > 15 || !wet(x,z,level)) continue;
        const old = schools.find(s => s.x === x && s.z === z);
        // Hysteresis prevents schools trading places when circling a bay.
        candidates.push({ x, z, floor: sample.h, level, old, rank: Math.sqrt(d) - (old ? 4 : 0) });
      }
    }
    candidates.sort((a,b) => a.rank - b.rank);
    schools = candidates.slice(0,limit).map(c => c.old ?? habitat(c.x,c.z,c.floor,c.level,tetras,discus,wet));
    lastY = p.y;
    lastX = p.x;
    lastZ = p.z;
  }

  function place(mesh, x, y, z, yaw, scale) {
    pose.position.set(x,y,z);
    pose.rotation.y = yaw;
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++, pose.matrix);
  }

  function update(dt) {
    const p = ctx.actors?.player?.position ?? ctx.camera?.position;
    if (!p || !(dt > 0)) return;
    const moved = squared(lastX-p.x,lastZ-p.z) > 4 || Math.abs(lastY-p.y) > 4;
    if (moved) locate(p);
    if (!schools.length && !entries.some(m => m.visible)) return;
    const reduced = ctx.actors?.orbit?.reducedMotion;
    accumulator += dt;
    if (accumulator < 1/30 && !moved) return;
    const step = Math.min(.1, accumulator);
    accumulator = 0;
    time = ctx.clock?.time ?? time + step;
    clock.value += step * (reduced ? .4 : 1);
    wave.value = reduced ? .35 : 1;
    alert = Math.max(0, alert-step);
    for (const mesh of entries) mesh.count = 0;
    for (const s of schools) {
      s.fade = Math.min(1, s.fade + step*2);
      swim(s, p, time, step, wet, flow, alert > 0);
      if (s.level - s.floor < 4) place(garden, s.x, s.floor-.05, s.z, s.phase, s.fade);
      for (const f of s.fish) {
        const y = s.level - .71 + .08*Math.sin(f.a + clock.value*2) + waveHeightAt(f.x,f.z,time)*.65;
        const mesh = f.discus ? gold : cardinal;
        mesh.geometry.attributes.swim.setXY(mesh.count, f.cycle, f.power);
        place(mesh, f.x, y, f.z, Math.atan2(f.vx,f.vz), f.size*s.fade);
      }
    }
    for (const mesh of entries) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh !== garden) mesh.geometry.attributes.swim.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  const off = ctx.addUpdate(update, 42);
  return {
    stats: () => ({ schools: schools.length, tetras: cardinal.count, discus: gold.count, gardens: garden.count }),
    dispose() {
      off();
      offSplash?.();
      schools.length = 0;
      for (const mesh of entries) {
        scene.remove(mesh);
        mesh.count = 0;
        mesh.dispose();
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
    },
  };
}
