import * as THREE from 'three';
import { sampleTerrain, waterLevelAt, heightAt } from '@shared/terrain.js';
import { windAt, waveHeightAt, currentAt, thermalAt, MOLTEN_THRESHOLD } from '@shared/environment.js';
import { OATH_BY_ID } from '@shared/oaths.js';

const kiln = OATH_BY_ID['oath-01'].center;
const TAU = 2 * Math.PI;

// Stable sites on the same molten mask that deals damage. Terrain sampling is
// limited to entering a new 32 m cell, and skipped entirely outside the Kiln.
export function findVents(x, z, limit) {
  if (Math.hypot(x - kiln[0], z - kiln[1]) > 900) return [];
  const vents = [], s = {};
  for (let iz = z - 84; iz <= z + 84; iz += 7) {
    for (let ix = x - 84; ix <= x + 84; ix += 7) {
      sampleTerrain(ix, iz, s);
      if (s.lava < MOLTEN_THRESHOLD || s.h < waterLevelAt(ix, iz)) continue;
      vents.push({ x: ix, y: s.h, z: iz, lift: thermalAt(ix, iz, s.lava), d: (ix-x)**2 + (iz-z)**2 });
    }
  }
  return vents.sort((a,b) => a.d - b.d).slice(0, limit);
}

export function initElementalWeather(ctx) {
  const low = ctx.quality?.name === 'low', capacity = low ? 6 : 12;
  const flow = {}, wind = {}, last = new THREE.Vector3(Infinity,0,0);
  const slots = Array.from({ length: capacity }, () => ({ age: Infinity, life: 0 }));
  const rings = new THREE.BufferGeometry(), segments = 24;
  const vertices = new THREE.BufferAttribute(new Float32Array(capacity * segments * 6), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.array.length), 3);
  rings.setAttribute('position', vertices); rings.setAttribute('color', colors);
  const wakes = new THREE.LineSegments(rings, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  wakes.renderOrder = 2; wakes.name = 'Breaking ripples';
  const sparks = new THREE.BufferGeometry(), perVent = low ? 18 : 36;
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * perVent * 3), 3);
  const heat = new THREE.BufferAttribute(new Float32Array(capacity * perVent), 1);
  sparks.setAttribute('position', positions); sparks.setAttribute('heat', heat);
  const cinders = new THREE.Points(sparks, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float heat; varying float glow;
      void main(){
        vec4 p = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * p;
        glow = heat * (1.-smoothstep(55.,93.,-p.z));
        gl_PointSize = clamp((22.+heat*46.) / max(1.,-p.z), 1., 13.);
      }`,
    fragmentShader: `varying float glow;
      void main(){
        float core = 1. - smoothstep(0., .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(1., .09 + .48*glow*core, .045, core * glow);
      }`,
  }));
  cinders.name = 'Kiln spatter';
  for (const mesh of [wakes,cinders]) {
    mesh.visible = false; mesh.frustumCulled = false; ctx.scene.add(mesh);
  }
  let cursor = 0, cellX, cellZ, vents = [], rain = 0, wake = 0;
  function ripple(x, z, size, life) {
    Object.assign(slots[cursor], { x, z, size, life, age: 0 });
    cursor = (cursor + 1) % capacity;
  }
  const offSplash = ctx.bus.on('player:splash', ({x, z, impactSpeed}) => {
    ripple(x, z, 1.5 + Math.min(2, impactSpeed * .2), 1.4);
  });
  function update(dt) {
    const p = ctx.actors?.player?.position;
    if (!p) return;
    const time = ctx.clock.time, calm = ctx.actors.orbit?.reducedMotion;
    const x = Math.round(p.x / 32) * 32, z = Math.round(p.z / 32) * 32;
    if (cellX !== x || cellZ !== z) {
      cellX = x; cellZ = z; vents = findVents(x,z,capacity);
    }
    let n = 0;
    for (const v of vents) {
      windAt(v.x,v.z,time,wind);
      for (let i=0; i<(calm ? 4 : perVent); i++) {
        // A burst follows a ballistic arc with crosswind drag. Finer
        // particles cool before they can fall back into the channel.
        const phase = i * 2.39996 + v.x + v.z;
        const vy = 2 + v.lift * (.42 + .25 * Math.cos(phase));
        const age = (time + i * .39 + v.d) % (vy * .44);
        const h = vy * age - 4.905 * age * age;
        if (h <= 0) continue;
        const drag = age * age * .17;
        positions.setXYZ(n, v.x + Math.cos(phase)*age + wind.x*drag, v.y + h + .18,
          v.z + Math.sin(phase)*age + wind.z*drag);
        heat.setX(n++, 1 - age * 4.905 / vy);
      }
    }
    cinders.visible = n > 0;
    if (n) { sparks.setDrawRange(0,n); heat.needsUpdate = positions.needsUpdate = true; }
    const level = waterLevelAt(p.x,p.z);
    wake -= dt;
    if (p.y < level + .1 && wake <= 0 && last.distanceToSquared(p) > .09 && heightAt(p.x,p.z) < level) {
      ripple(p.x,p.z,1.05,.98); last.copy(p); wake = calm ? .7 : .24;
    }
    const weather = ctx.render.weather;
    if (!calm && (weather.kind === 'rain' || weather.kind === 'storm') && (rain -= dt) <= 0 && p.y < level + 12) {
      rain = .07 / Math.max(.1, weather.intensity);
      const rx = p.x + Math.sin(time * 81) * 8, rz = p.z + Math.cos(time * 57) * 8;
      if (heightAt(rx,rz) < waterLevelAt(rx,rz)) ripple(rx,rz,.32,.55);
    }
    let count = 0;
    for (const r of slots) {
      if ((r.age += dt) >= r.life || Math.hypot(p.x-r.x,p.z-r.z) > 18) continue;
      currentAt(r.x,r.z,time,flow); r.x += flow.x * dt; r.z += flow.z * dt;
      const k = r.age / r.life, radius = r.size * Math.sqrt(k), intensity = .54 * (1 - k);
      for (let i=0; i<segments*2; i++) {
        const a = Math.ceil(i / 2) * TAU / segments;
        const xx = r.x + radius * Math.cos(a), zz = r.z + radius * Math.sin(a);
        vertices.setXYZ(count,xx,waterLevelAt(xx,zz) + waveHeightAt(xx,zz,time) + .035,zz);
        colors.setXYZ(count++,intensity*.52,intensity*.86,intensity);
      }
    }
    wakes.visible = count > 0;
    if (count) { rings.setDrawRange(0,count); vertices.needsUpdate = colors.needsUpdate = true; }
  }
  const off = ctx.addUpdate(update, 46);
  return {
    stats: () => ({ vents: vents.length, sparks: cinders.visible ? sparks.drawRange.count : 0,
      ripples: wakes.visible ? rings.drawRange.count / (segments * 2) : 0 }),
    dispose() {
      off(); offSplash();
      for (const mesh of [wakes,cinders]) {
        ctx.scene.remove(mesh); mesh.material.dispose(); mesh.geometry.dispose();
      }
    },
  };
}
