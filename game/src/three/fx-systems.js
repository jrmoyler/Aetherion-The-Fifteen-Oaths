// Shared renderables for the action-FX layer. Every effect in fx-layer.js draws through these: three
// particle stores (additive glow sprites, alpha-blended dust/rock sprites, spark streak quads) and
// fixed pools of meshes (flashes, shock rings, ground decals, sigils, status shells, distortion
// writers, ribbons). Everything is created once per tier and reused; nothing allocates per hit.
import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, PlaneGeometry, Points, SphereGeometry, Vector3,
} from 'three';
import { ObjectPool, ParticleStore } from './fx-pool.js';
import {
  decalMaterial, distortionMaterial, flashMaterial, glowPointsMaterial, ringMaterial, shellMaterial,
  sigilMaterial, softPointsMaterial, streakMaterial,
} from './fx-materials.js';
import { createRibbonMesh } from './fx-trail.js';
import { createFormField } from './fx-forms.js';

const PARK = -1e5;

function pointsSystem(name, max, material, withAlpha) {
  const store = new ParticleStore(max);
  const pos = new BufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage);
  const col = new BufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage);
  const size = new BufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage);
  const shape = new BufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage);
  const seed = new BufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage);
  const alpha = withAlpha ? new BufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage) : null;
  for (let i = 0; i < max; i++) pos.array[i * 3 + 1] = PARK;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', pos); geometry.setAttribute('aColor', col); geometry.setAttribute('aSize', size);
  geometry.setAttribute('aShape', shape); geometry.setAttribute('aSeed', seed);
  if (alpha) geometry.setAttribute('aAlpha', alpha);
  const points = new Points(geometry, material);
  points.name = name; points.frustumCulled = false; points.renderOrder = withAlpha ? 3 : 6;
  points.visible = false;
  return {
    store, points, material,
    update(dt, time) {
      store.step(dt);
      points.visible = store.alive > 0;
      if (!points.visible) return;
      const p = store.p, c = store.c;
      for (let i = 0; i < max; i++) {
        const j = i * 3;
        if (!store.isAlive(i)) { if (size.array[i] !== 0) { size.array[i] = 0; pos.array[j + 1] = PARK; } continue; }
        const k = store.progress(i);
        pos.array[j] = p[j]; pos.array[j + 1] = p[j + 1]; pos.array[j + 2] = p[j + 2];
        size.array[i] = store.size0[i] + (store.size1[i] - store.size0[i]) * k;
        shape.array[i] = store.shape[i]; seed.array[i] = store.seed[i] + (store.shape[i] >= 2 ? time * 0.4 * (store.seed[i] - 0.5) : 0);
        const fadeIn = Math.min(1, k * 14), fadeOut = (1 - k) ** (withAlpha ? 1.2 : 1.5);
        const fl = store.flicker[i] ? 1 - store.flicker[i] * 0.5 * (0.5 + 0.5 * Math.sin(time * 37 + store.seed[i] * 50)) : 1;
        if (alpha) { alpha.array[i] = store.alpha[i] * fadeIn * fadeOut; col.array[j] = c[j]; col.array[j + 1] = c[j + 1]; col.array[j + 2] = c[j + 2]; }
        else { const f = fadeIn * fadeOut * fl; col.array[j] = c[j] * f; col.array[j + 1] = c[j + 1] * f; col.array[j + 2] = c[j + 2] * f; }
      }
      pos.needsUpdate = col.needsUpdate = size.needsUpdate = shape.needsUpdate = seed.needsUpdate = true;
      if (alpha) alpha.needsUpdate = true;
    },
    clear() { store.clear(); size.array.fill(0); for (let i = 0; i < max; i++) pos.array[i * 3 + 1] = PARK; pos.needsUpdate = size.needsUpdate = true; points.visible = false; },
    dispose() { points.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

// Spark streaks: each particle is a camera-facing quad from its position back along its velocity.
function streakSystem(max) {
  const store = new ParticleStore(max);
  const pos = new BufferAttribute(new Float32Array(max * 4 * 3), 3).setUsage(DynamicDrawUsage);
  const col = new BufferAttribute(new Float32Array(max * 4 * 3), 3).setUsage(DynamicDrawUsage);
  const quad = new BufferAttribute(new Float32Array(max * 4 * 2), 2);
  const index = [];
  for (let i = 0; i < max; i++) {
    const v = i * 4; quad.array.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8);
    index.push(v, v + 1, v + 3, v, v + 3, v + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', pos); geometry.setAttribute('aColor', col); geometry.setAttribute('aQuad', quad); geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = streakMaterial();
  const mesh = new Mesh(geometry, material);
  mesh.name = 'FxSparkStreaks'; mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 7;
  const head = new Vector3(), tail = new Vector3(), side = new Vector3(), view = new Vector3(), vel = new Vector3();
  return {
    store, mesh,
    update(dt, time, eye) {
      store.step(dt);
      mesh.visible = store.alive > 0;
      if (!mesh.visible) { geometry.setDrawRange(0, 0); return; }
      let q = 0;
      for (let i = 0; i < max; i++) {
        if (!store.isAlive(i)) continue;
        const j = i * 3, k = store.progress(i);
        vel.set(store.v[j], store.v[j + 1], store.v[j + 2]);
        const speed = vel.length();
        head.set(store.p[j], store.p[j + 1], store.p[j + 2]);
        tail.copy(head).addScaledVector(vel, -Math.min(0.085, 0.015 + speed * 0.0055) * (1 - k * 0.45) * (store.size1[i] || 1));
        view.copy(eye).sub(head);
        side.crossVectors(vel, view);
        const sl = side.length(); if (sl < 1e-6) side.set(0, 1, 0); else side.multiplyScalar(1 / sl);
        const w = store.size0[i] * (1 - k * 0.6), tw = w * 0.15;
        const v = q * 12, f = (1 - k) ** 1.3;
        const P = pos.array, C = col.array;
        P[v] = tail.x - side.x * tw; P[v + 1] = tail.y - side.y * tw; P[v + 2] = tail.z - side.z * tw;
        P[v + 3] = tail.x + side.x * tw; P[v + 4] = tail.y + side.y * tw; P[v + 5] = tail.z + side.z * tw;
        P[v + 6] = head.x - side.x * w; P[v + 7] = head.y - side.y * w; P[v + 8] = head.z - side.z * w;
        P[v + 9] = head.x + side.x * w; P[v + 10] = head.y + side.y * w; P[v + 11] = head.z + side.z * w;
        const r = store.c[j] * f, g = store.c[j + 1] * f, b = store.c[j + 2] * f;
        for (let n = 0; n < 4; n++) { C[v + n * 3] = r; C[v + n * 3 + 1] = g; C[v + n * 3 + 2] = b; }
        q++;
      }
      pos.needsUpdate = col.needsUpdate = true;
      geometry.setDrawRange(0, q * 6);
    },
    clear() { store.clear(); mesh.visible = false; geometry.setDrawRange(0, 0); },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

// A pool of meshes that share geometry; each item keeps its own material (same program).
function meshPool(root, name, max, geometry, makeMaterial, setup = null) {
  const pool = new ObjectPool((n) => {
    const material = makeMaterial();
    const mesh = new Mesh(geometry, material);
    mesh.name = `${name}:${n}`; mesh.frustumCulled = false; mesh.visible = false;
    setup?.(mesh);
    root.add(mesh);
    return { mesh, material, u: material.uniforms, owner: null };
  }, max, { onEvict: (item) => { item.owner?.evicted?.(item); item.owner = null; item.mesh.visible = false; } });
  return {
    pool,
    claim(owner) { const item = pool.acquire(); item.owner = owner; item.mesh.visible = true; return item; },
    release(item, owner) { if (!item || item.owner !== owner) return; item.owner = null; item.mesh.visible = false; pool.release(item); },
    releaseAll() { pool.releaseAll(); },
    get inUse() { return pool.inUse; },
    dispose() { pool.forEach(it => { it.mesh.removeFromParent(); it.material.dispose(); }); geometry.dispose(); },
  };
}

function ribbonPool(root, max, mode, points) {
  const pool = new ObjectPool(() => { const r = createRibbonMesh(points, mode); root.add(r.mesh); r.owner = null; return r; }, max,
    { onEvict: (r) => { r.owner?.evicted?.(r); r.owner = null; r.hide(); } });
  return {
    claim(owner) { const r = pool.acquire(); r.owner = owner; return r; },
    release(r, owner) { if (!r || r.owner !== owner) return; r.owner = null; r.hide(); pool.release(r); },
    releaseAll() { pool.releaseAll(); },
    get inUse() { return pool.inUse; },
    dispose() { pool.forEach(r => r.dispose()); },
  };
}

/**
 * Build the shared systems under `root`. `getLightPool()` returns the source LightPool (shared point
 * lights that already live in the scene) or null; the FX layer borrows at most `tier.maxLights`.
 */
export function createFxSystems(root, tier, { getLightPool = () => null } = {}) {
  const low = tier.name === 'low';
  const glow = pointsSystem('FxGlowPoints', tier.glow, glowPointsMaterial(), false);
  const soft = pointsSystem('FxSoftPoints', tier.soft, softPointsMaterial(), true);
  const streaks = streakSystem(tier.sparks);
  root.add(soft.points, glow.points, streaks.mesh);
  const forms = createFormField(root, tier.name);
  const quad = new PlaneGeometry(1, 1), flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const flatRing = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), flatSigil = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const flashes = meshPool(root, 'FxFlash', low ? 8 : 16, quad, flashMaterial, m => { m.renderOrder = 8; });
  const rings = meshPool(root, 'FxShockRing', low ? 4 : 10, flatRing, ringMaterial, m => { m.renderOrder = 4; });
  const decals = meshPool(root, 'FxDecal', tier.decals, flat, decalMaterial, m => { m.renderOrder = 1; });
  const sigils = meshPool(root, 'FxSigil', low ? 4 : 8, flatSigil, sigilMaterial, m => { m.renderOrder = 2; });
  const shells = tier.statusShells ? meshPool(root, 'FxStatusShell', 12, new SphereGeometry(1, 20, 14), shellMaterial, m => { m.renderOrder = 5; }) : null;
  const distorts = tier.distortion ? meshPool(root, 'FxDistortion', 4, new PlaneGeometry(1, 1), distortionMaterial, m => { m.layers.set(2); }) : null;
  const weaponRibbons = ribbonPool(root, low ? 3 : 8, 0, low ? 32 : 64);
  const projRibbons = ribbonPool(root, low ? 4 : 12, 1, low ? 24 : 40);

  // Borrowed point lights: driven directly (the source pool fades released lights out itself).
  const lightJobs = [];
  function light(colorLinear, x, y, z, intensity, distance, life) {
    if (!tier.lights || lightJobs.length >= tier.maxLights) return false;
    const pool = getLightPool();
    const entry = pool?.acquire?.();
    if (!entry?.light) return false;
    entry.light.position.set(x, y, z); entry.light.color.setRGB(colorLinear[0], colorLinear[1], colorLinear[2]);
    entry.light.distance = distance; entry.light.decay = 2; entry.light.intensity = intensity;
    lightJobs.push({ pool, entry, intensity, life, age: 0 });
    return true;
  }
  function updateLights(dt) {
    for (let i = lightJobs.length - 1; i >= 0; i--) {
      const j = lightJobs[i]; j.age += dt;
      if (j.age >= j.life || !j.entry.inUse) { j.entry.light.intensity = 0; j.pool.release(j.entry); lightJobs.splice(i, 1); continue; }
      const k = j.age / j.life;
      j.entry.light.intensity = j.intensity * (k < 0.15 ? 1 : (1 - k) / 0.85) ** 2;
    }
  }

  const eye = new Vector3();
  let time = 0;
  return {
    tier, glow, soft, streaks, forms, flashes, rings, decals, sigils, shells, distorts, weaponRibbons, projRibbons, light,
    get time() { return time; },
    get lightsInUse() { return lightJobs.length; },
    get distorting() { return (distorts?.inUse ?? 0) > 0; },
    update(dt, camera, pixelHeight, motion = 1, flash = 1) {
      time += dt;
      if (camera) camera.getWorldPosition(eye);
      const px = (pixelHeight || 720) * 0.5 * (camera?.projectionMatrix?.elements?.[5] ?? 1.73);
      glow.material.uniforms.uPixel.value = px; soft.material.uniforms.uPixel.value = px;
      glow.update(dt, time); soft.update(dt, time); streaks.update(dt, time, eye); forms.update(dt, motion, flash);
      updateLights(dt);
    },
    eye,
    clear() {
      glow.clear(); soft.clear(); streaks.clear(); forms.clear();
      for (const p of [flashes, rings, decals, sigils, shells, distorts, weaponRibbons, projRibbons]) p?.releaseAll();
      for (const j of lightJobs) { j.entry.light.intensity = 0; j.pool.release(j.entry); }
      lightJobs.length = 0;
    },
    dispose() {
      this.clear();
      glow.dispose(); soft.dispose(); streaks.dispose(); forms.dispose();
      for (const p of [flashes, rings, decals, sigils, shells, distorts, weaponRibbons, projRibbons]) p?.dispose();
      quad.dispose();
    },
  };
}

