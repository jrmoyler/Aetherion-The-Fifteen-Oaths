// Pooled element-coloured spark bursts for killing blows and heavy impacts. One Points object for
// the whole game (fixed-size buffers, CPU integrated, additive), so a brawl never allocates.
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Points, PointsMaterial } from 'three';

function sparkTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); if (!g) return null;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
  return new CanvasTexture(c);
}

export function createJuiceBursts(scene, quality = 'high') {
  const low = quality === 'low';
  const MAX = low ? 120 : quality === 'medium' ? 260 : 420;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), age = new Float32Array(MAX), base = new Float32Array(MAX * 3);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -1e5; // parked far below the world
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(col, 3));
  const map = sparkTexture();
  const material = new PointsMaterial({ size: low ? 0.32 : 0.26, map, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true, toneMapped: false });
  const points = new Points(geometry, material);
  points.name = 'juice-bursts'; points.frustumCulled = false; points.renderOrder = 4;
  scene?.add?.(points);
  let cursor = 0, active = 0;
  const tmp = new Color();
  return {
    points,
    get active() { return active; },
    /** Burst of `count` sparks at (x,y,z): `kind` 'death' fountains up and out, 'hit' is a small flat spray. */
    burst(x, y, z, color, count = 40, kind = 'death', dir = null) {
      if (!Number.isFinite(x)) return;
      tmp.set(color ?? '#ffffff');
      const n = Math.min(MAX, Math.round(count * (low ? 0.45 : 1)));
      for (let k = 0; k < n; k++) {
        const i = cursor; cursor = (cursor + 1) % MAX;
        if (life[i] <= age[i]) active++;
        const a = Math.random() * Math.PI * 2, up = kind === 'death' ? 2.5 + Math.random() * 4.5 : 0.8 + Math.random() * 2;
        const out = kind === 'death' ? 1.2 + Math.random() * 3.2 : 1.5 + Math.random() * 3;
        let vx = Math.cos(a) * out, vz = Math.sin(a) * out;
        if (dir && kind === 'hit') { vx = vx * 0.5 + dir.x * 3.5; vz = vz * 0.5 + dir.z * 3.5; }
        vel[i * 3] = vx; vel[i * 3 + 1] = up; vel[i * 3 + 2] = vz;
        pos[i * 3] = x + (Math.random() - 0.5) * 0.5; pos[i * 3 + 1] = y + Math.random() * (kind === 'death' ? 1.2 : 0.3); pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
        // a quarter of each burst runs hotter, but never so white that the element is lost
        const hot = Math.random() < 0.25 ? .45 : 0;
        base[i * 3] = tmp.r + (1 - tmp.r) * hot; base[i * 3 + 1] = tmp.g + (1 - tmp.g) * hot; base[i * 3 + 2] = tmp.b + (1 - tmp.b) * hot;
        age[i] = 0; life[i] = (kind === 'death' ? 0.7 : 0.35) + Math.random() * (kind === 'death' ? 0.7 : 0.25);
      }
    },
    update(dt) {
      if (!active || !(dt > 0)) return;
      let alive = 0;
      const drag = Math.exp(-2.2 * dt);
      for (let i = 0; i < MAX; i++) {
        if (age[i] >= life[i]) continue;
        age[i] += dt;
        const j = i * 3;
        if (age[i] >= life[i]) { pos[j + 1] = -1e5; col[j] = col[j + 1] = col[j + 2] = 0; continue; }
        alive++;
        vel[j] *= drag; vel[j + 2] *= drag; vel[j + 1] = vel[j + 1] * drag - 9.0 * dt;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        const f = 1 - age[i] / life[i], b = f * f * 1.6;
        col[j] = base[j] * b; col[j + 1] = base[j + 1] * b; col[j + 2] = base[j + 2] * b;
      }
      active = alive;
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
    dispose() { points.removeFromParent(); geometry.dispose(); material.dispose(); map?.dispose(); },
  };
}
