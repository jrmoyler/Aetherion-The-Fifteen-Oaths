// What flies off a blow: solid, lit slivers, hot at birth and cooling as they fall. One instanced mesh for the whole game
// (fixed-size buffers, integrated here), so a brawl never allocates and never costs more than one draw.
// The order of a struck spark (born with the cut, held through the freeze, a fan that opens along the blow once it ends)
// follows the perfect-parry and hit-stop studies of GameDev-AI, MIT, Copyright (c) 2026 csdjk; the code is ours.
import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial } from 'three';
import { guardEffects } from './fight-clarity.js';

/** A splinter along +Z: three long faces to a fine tail, three short ones to a blunt nose. */
function sliver() {
  const ring = [0, 1, 2].map((i) => [Math.cos(i * 2.094) * .5, Math.sin(i * 2.094) * .5, .3]), nose = [0, 0, .5], tail = [.06, 0, -.5], p = [];
  for (let i = 0; i < 3; i++) { const a = ring[i], b = ring[(i + 1) % 3]; p.push(...a, ...b, ...nose, ...b, ...a, ...tail); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

/** Seconds a sliver of a blow is seen, the freeze included. */
export const SPRAY_LIFE = .4;
/** By rank of the blow: speed (m/s), how wide the fan opens (rad), thickness and length (m). */
const SPRAY = [[6, 1.42, .056, .36], [7.6, 1.36, .058, .42], [9, 1.32, .06, .48]];
const SHARE = { low: .55, medium: .8 };

export function createJuiceBursts(scene, quality = 'high') {
  const low = quality === 'low', share = SHARE[quality] ?? 1, MAX = low ? 90 : quality === 'medium' ? 200 : 320;
  const pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX), age = new Float32Array(MAX), wait = new Float32Array(MAX), thick = new Float32Array(MAX), long = new Float32Array(MAX), hot = new Float32Array(MAX);
  const geometry = sliver(), heat = new InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('aHeat', heat);
  const material = new MeshStandardMaterial({ roughness: .42, metalness: .15, flatShading: true });
  material.userData.fightBrief = true;   // gone in a third of a second: it opens over a body, it does not vanish there
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHeat; varying float vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = aHeat;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vHeat;');
  };
  material.customProgramCacheKey = () => 'juice-sliver';
  const mesh = new InstancedMesh(geometry, material, MAX);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage);
  mesh.name = 'juice-slivers'; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
  scene?.add?.(mesh); guardEffects(mesh);
  const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array, H = heat.array, tint = new Color(), stuff = new Color();
  let cursor = 0, active = 0;

  function one(x, y, z, vx, vy, vz, c, w, l, sec, hold, warm) {
    const i = cursor, j = i * 3; cursor = (cursor + 1) % MAX;
    if (age[i] >= life[i]) active++;
    pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b;
    age[i] = 0; life[i] = sec; wait[i] = hold; thick[i] = w; long[i] = l; hot[i] = warm;
  }
  return {
    mesh,
    get active() { return active; },
    /**
     * A blow at (x,y,z) travelling along (dx,dz): a fan that opens round the struck body and past it. `matter` colours the
     * half that is chipped off the victim, `hold` s is the freeze it waits out.
     */
    spray(x, y, z, dx, dz, color, matter = null, count = 9, rank = 0, hold = 0) {
      if (!Number.isFinite(x + y + z)) return 0;
      const [speed, wide, w, l] = SPRAY[rank] ?? SPRAY[0], n = Math.max(8, Math.round(count * share)), aimed = dx || dz;
      hold = Math.min(.12, hold);
      for (let k = 0; k < n; k++) {
        // Evenly round the line of the blow, well off it: straight on lies the body, and a sliver seen end-on is a dot.
        const turn = (k + Math.random() * .8) / n * Math.PI * 2, open = aimed ? wide * (.66 + Math.random() * .34) : 1.5, v = speed * (.45 + Math.random() * .75);
        const side = Math.sin(open) * Math.cos(turn) * v, up = Math.sin(open) * Math.sin(turn) * v * .8 + 1.3, on = Math.cos(open) * v;
        const chip = matter && k % 2, ax = aimed ? dx : Math.sin(turn), az = aimed ? dz : Math.cos(turn);
        (chip ? stuff.set(matter) : tint.set(color)).offsetHSL(0, 0, (Math.random() - .5) * .12);
        const size = (.7 + Math.random() * .6) * (low ? 1.25 : 1);
        one(x + az * side * .045, y + (up - 1.3) * .045, z - ax * side * .045, ax * on + az * side, up, az * on - ax * side, chip ? stuff : tint, w * size * (chip ? 1.5 : 1), l * size * (chip ? .5 : 1),
          Math.min(SPRAY_LIFE - hold, .2 + Math.random() * .16 + rank * .02), hold, chip ? 0 : 1.25);
      }
      return n;
    },
    /** A body giving way: slivers of its element thrown up and out. */
    burst(x, y, z, color, count = 40) {
      if (!Number.isFinite(x)) return;
      const n = Math.min(MAX, Math.round(count * share)); tint.set(color ?? '#ffffff');
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, out = 1.2 + Math.random() * 3.2, r = Math.random() * .25, s = .7 + Math.random() * .8;
        one(x + Math.cos(a) * r, y + Math.random() * 1.2, z + Math.sin(a) * r, Math.cos(a) * out, 2.5 + Math.random() * 4.5, Math.sin(a) * out, tint, .05 * s, .28 * s, .6 + Math.random() * .6, 0, 1.1);
      }
    },
    update(dt) {
      if (!active) { if (mesh.visible) { mesh.visible = false; mesh.count = 0; } return; }
      if (!(dt > 0)) return;
      let n = 0;
      for (let i = 0; i < MAX; i++) {
        if (age[i] >= life[i]) continue;
        const j = i * 3; let t = dt;
        // Held with the two bodies, creeping: the freeze is a beat of the blow, not a stopped clock.
        if (wait[i] > 0) { wait[i] -= dt; t = dt * .1; } else age[i] += dt;
        if (age[i] >= life[i]) continue;
        const drag = Math.exp(-2.6 * t), vx = vel[j] *= drag, vz = vel[j + 2] *= drag, vy = vel[j + 1] = vel[j + 1] * drag - 11 * t;
        pos[j] += vx * t; pos[j + 1] += vy * t; pos[j + 2] += vz * t;
        const f = age[i] / life[i], fade = f < .55 ? 1 : 1 - (f - .55) / .45, w = thick[i] * (.35 + .65 * fade), v = Math.hypot(vx, vy, vz) || 1;
        // A basis along the flight; the sliver shortens as it slows.
        const zx = vx / v, zy = vy / v, zz = vz / v, flat = Math.hypot(zx, zz) || 1, xx = zz / flat, xz = -zx / flat, l = long[i] * fade * Math.min(1, .35 + v * .11), m = n * 16, q = n * 3;
        M[m] = xx * w; M[m + 1] = 0; M[m + 2] = xz * w; M[m + 3] = 0;
        M[m + 4] = zy * xz * w; M[m + 5] = (zz * xx - zx * xz) * w; M[m + 6] = -zy * xx * w; M[m + 7] = 0;
        M[m + 8] = zx * l; M[m + 9] = zy * l; M[m + 10] = zz * l; M[m + 11] = 0;
        M[m + 12] = pos[j]; M[m + 13] = pos[j + 1]; M[m + 14] = pos[j + 2]; M[m + 15] = 1;
        C[q] = col[j]; C[q + 1] = col[j + 1]; C[q + 2] = col[j + 2]; H[n] = hot[i] * (1 - f) * (1 - f);
        n++;
      }
      active = n; mesh.count = n; mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = heat.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); mesh.dispose(); },
  };
}
