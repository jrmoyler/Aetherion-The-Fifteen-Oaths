// What the plants let go of: a few petals, leaves or seeds on the wind round the camera, never a shower. They are solid,
// curved and lit like the leaves they came from, ride the wind that leans the grass, and turn over as they fall.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { translucent } from './flora/leafLight.js';

/** How many there are in all, and the half size in metres of the box they live in. More than this is weather. */
export const PETALS = Object.freeze({ low: 12, medium: 24, high: 35, ultra: 35 }), BOX = Object.freeze([12, 5, 12]);
// shape: [width as a share of length, where it is widest (1 in the middle, more toward the tip), cup, fold along the rib]
const SHAPES = { petal: [.72, 1.5, .5, .1], leaf: [.44, .85, .28, .42], oak: [.5, 1.25, .3, .3], sliver: [.13, 1, .3, .1], seed: [.34, 1, .1, .1], flake: [.62, 1, .7, -.3] };
// What falls in each realm: share of the full number, then kinds as [shape, length in metres, colours, fall in m/s, how many of ten].
// The ice and the works grow nothing that flies.
export const DRIFT = Object.freeze({
  forest: [1, ['oak', .13, ['#8a9a35', '#b98b2c', '#6f8a34'], .42, 7], ['seed', .035, ['#ffeebc'], .05, 3]],
  meadow: [1, ['petal', .075, ['#fdf3ee', '#f6cfd6', '#fbe49a'], .3, 5], ['seed', .045, ['#fff6dc'], .04, 5]],
  cliffs: [.8, ['petal', .075, ['#fdf3ee', '#cfd6f6'], .3, 5], ['leaf', .1, ['#93a04a'], .4, 5]],
  terraces: [1, ['petal', .085, ['#f7bccb', '#fbd9e1', '#ee9db5'], .28, 9], ['leaf', .09, ['#9aa64e'], .4, 1]],
  crimson: [1, ['petal', .085, ['#f0a6b4', '#e27b90'], .28, 6], ['leaf', .11, ['#b43a2c', '#d0662f', '#a42b33'], .42, 4]],
  marsh: [.7, ['sliver', .15, ['#a8a54e', '#8b9a4a'], .36, 6], ['seed', .04, ['#f3efcf'], .05, 4]],
  highland: [.5, ['sliver', .1, ['#8a7a4c', '#6d7f52'], .5, 7], ['seed', .035, ['#f0eadf'], .05, 3]],
  alpine: [.6, ['sliver', .1, ['#c79a3c', '#a88a3c'], .5, 8], ['seed', .035, ['#f5f1e4'], .05, 2]],
  coast: [.45, ['petal', .085, ['#fbf0e6', '#f7c5a8'], .3, 7], ['leaf', .11, ['#a5a85a'], .42, 3]],
  canyon: [.6, ['leaf', .09, ['#d3a845', '#b98a3a'], .42, 6], ['seed', .045, ['#fff4dd'], .04, 4]],
  badlands: [.4, ['leaf', .08, ['#a98a4f', '#8f6f42'], .42, 6], ['seed', .04, ['#f2e2c0'], .05, 4]],
  plateau: [.6, ['sliver', .11, ['#cdb56a', '#b79a4c'], .3, 5], ['seed', .045, ['#fff1cf'], .04, 5]],
  volcanic: [.7, ['flake', .06, ['#4a4441', '#6a625c', '#38332f'], .2, 10]],
});
const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Nothing swells up in front of the lens: gone at 1.2 m, whole from 3.5 m. */
export const nearFade = (metres) => smooth(1.2, 3.5, metres);
/** How much of a realm's fall is in the air. Rain beats it down; a roof keeps it out; it thins at night. */
export const petalsShown = (biome, { wet = 0, daylight = 1, roof = false, height = 0 } = {}) => roof ? 0 : (DRIFT[biome]?.[0] ?? 0) * (1 - smooth(.25, .6, wet)) * (.45 + .55 * clamp(daylight)) * (1 - smooth(14, 26, height));
/** Slow eddies that neither gather leaves nor scatter them (a Beltrami flow: its divergence is nothing everywhere). */
export function eddy(x, y, z, t, out) {
  const k = .5, a = x * k + t * .31, b = y * k - t * .23, c = z * k + t * .27;
  out.x = Math.sin(c) + Math.cos(b); out.y = Math.sin(a) + Math.cos(c); out.z = Math.sin(b) + Math.cos(a); return out;
}
/** Where `at` lies in an endless field seen through a box of half width `half` round `mid`. */
export const wrapped = (at, mid, half) => mid + (((at - mid + half) % (2 * half)) + 2 * half) % (2 * half) - half;

/** A small sheet; the shader shapes it into whatever its instance is. */
function blade(across = 4, along = 6) {
  const at = [], index = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) at.push(i / across * 2 - 1, j / along, 0);
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(at.length).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(), 1e5); return g;
}
const SHAPE = /* glsl */`
  attribute vec4 form; attribute float fade; varying float vFade; varying vec2 vSheet;
  vec3 sheet(vec2 p) { float w = form.x * .5 * pow(max(sin(3.14159 * pow(p.y * .96 + .02, form.y)), 0.), .75), x = p.x * w;
    return vec3(x, p.y - .5, form.z * (p.y - .5) * (p.y - .5) + form.w * abs(x) + form.z * 1.6 * x * x); }`;
function makeMaterial() {
  const m = new MeshStandardMaterial({ name: 'petals on the wind', side: DoubleSide, roughness: .7, metalness: 0, transparent: true }); m.forceSinglePass = true; m.envMapIntensity = .7;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${SHAPE}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(cross(sheet(position.xy + vec2(.05, 0.)) - sheet(position.xy - vec2(.05, 0.)) + vec3(1e-5, 0., 0.), sheet(position.xy + vec2(0., .03)) - sheet(position.xy - vec2(0., .03))));')
      .replace('#include <begin_vertex>', 'vec3 transformed = sheet(position.xy); vFade = fade; vSheet = position.xy;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying vec2 vSheet;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vFade < .01) discard; diffuseColor.a *= vFade;
        // Deeper where it was held, paler at the rim, a faint rib.
        diffuseColor.rgb *= mix(.68, 1.08, smoothstep(0., .55, vSheet.y)) * (1. - .16 * (1. - smoothstep(.03, .14, abs(vSheet.x))));`)
      // Gold where the sun finds one, cool where it does not.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vec3(1.18, 1.02, .74); reflectedLight.indirectDiffuse *= mix(vec3(.84, 1., 1.16), vec3(1.), keyShadow);');
  };
  m.customProgramCacheKey = () => 'air-petals'; return translucent(m, { through: 1.1, yellow: .25 });
}

export function createAirPetals(ctx) {
  const count = PETALS[ctx.quality?.name] ?? PETALS.high; let s = 48611; const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const geometry = blade(), form = new InstancedBufferAttribute(new Float32Array(count * 4), 4), fade = new InstancedBufferAttribute(new Float32Array(count), 1); geometry.setAttribute('form', form); geometry.setAttribute('fade', fade);
  const material = makeMaterial(), mesh = new InstancedMesh(geometry, material, count); mesh.name = 'Petals on the wind'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = ctx.quality?.shadows !== false; mesh.visible = false; mesh.renderOrder = 1;
  const colour = new Color(); for (let i = 0; i < count; i++) mesh.setColorAt(i, colour);
  ctx.scene?.add(mesh);
  const list = Array.from({ length: count }, () => ({ at: new Vector3((rnd() * 2 - 1) * BOX[0], (rnd() * 2 - 1) * BOX[1], (rnd() * 2 - 1) * BOX[2]), turn: new Quaternion().setFromAxisAngle(new Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), rnd() * 6), axis: new Vector3(rnd() - .5, .4 * (rnd() - .5), rnd() - .5).normalize(), spin: .8 + rnd() * 1.7, own: rnd(), size: .1, fall: .3, floor: -1e9, alive: 0 }));
  const pose = new Object3D(), mid = new Vector3(), ahead = new Vector3(), drift = {}, step = new Quaternion(); let known = '', shown = 0, time = 0, beat = 0, roof = false, height = 0;
  /** Another realm, other trees: each one in the air becomes one of theirs. */
  function dress(biome) {
    known = biome; const kinds = DRIFT[biome]?.slice(1); if (!kinds) return;
    for (const [i, p] of list.entries()) {
      const pick = kinds[(i * 7 % 10) < kinds[0][4] ? 0 : 1] ?? kinds[0], [shape, size, colours, fall] = pick, [w, a, c, f] = SHAPES[shape];
      p.size = size * (.8 + p.own * .45); p.fall = fall * (.75 + p.own * .5); p.light = shape === 'seed'; form.setXYZW(i, w * (.85 + p.own * .3), a, c * (.7 + p.own * .6), f); mesh.setColorAt(i, colour.set(colours[i % colours.length]));
    }
    form.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
  return {
    mesh,
    get shown() { return shown; },
    update(dt, { biome, daylight = 1, wet = 0, wind }) {
      const camera = ctx.camera, eye = camera.position, still = ctx.actors?.orbit?.reducedMotion, dts = Math.min(.1, dt) * (still ? .25 : 1); time += dts; beat += dt;
      if (beat > .4) {
        // A floor above the head is a roof; asked for a few times a second.
        beat = 0; const p = ctx.actors?.player?.position ?? eye, over = ctx.collision?.groundAt?.(p.x, p.z, p.y + 9, 0, true); roof = Number.isFinite(over) && over > p.y + 2.1;
        height = eye.y - (ctx.world?.heightAt?.(eye.x, eye.z) ?? eye.y);
      }
      // A border is crossed with empty hands: what was in the air thins out before the next realm's takes its place.
      const goal = biome === known ? petalsShown(biome, { wet, daylight, roof, height }) * (still ? .5 : 1) : 0; shown += (goal - shown) * (1 - Math.exp(-dt / 1.4));
      if (biome !== known && shown < .03) dress(biome);
      mesh.visible = shown > .02; if (!mesh.visible) return;
      camera.getWorldDirection(ahead); ahead.y = 0; if (ahead.lengthSq() > 1e-4) ahead.normalize(); mid.copy(eye).addScaledVector(ahead, 6); mid.y += 1;
      const wx = (wind?.x ?? 0) * .42, wz = (wind?.z ?? 0) * .42;
      for (const [i, p] of list.entries()) {
        const at = p.at; eddy(at.x, at.y, at.z, time, drift); const swing = Math.sin(time * 2.1 + p.own * 30) * (p.light ? .1 : .35);
        at.x += (wx * (.8 + p.own * .4) + drift.x * .28 + swing * .6) * dts; at.y += (-p.fall + drift.y * .17 + Math.abs(swing) * .3) * dts; at.z += (wz * (.8 + p.own * .4) + drift.z * .28 + swing * .4) * dts;
        const x = wrapped(at.x, mid.x, BOX[0]), y = wrapped(at.y, mid.y, BOX[1]), z = wrapped(at.z, mid.z, BOX[2]); if (Math.abs(x - at.x) + Math.abs(z - at.z) > 1 || (i + (time * 20 | 0)) % 9 === 0) p.floor = ctx.world?.heightAt?.(x, z) ?? -1e9; at.set(x, y, z);
        p.turn.premultiply(step.setFromAxisAngle(p.axis, p.spin * (p.light ? .4 : 1) * dts)).normalize();
        // Gone at the walls of the box, in the last hand's breadth above the ground, and up against the lens.
        const wall = Math.max(Math.abs(x - mid.x) / BOX[0], Math.abs(y - mid.y) / BOX[1], Math.abs(z - mid.z) / BOX[2]), wanted = (i + .5) / count < shown ? 1 : 0; p.alive += (wanted - p.alive) * (1 - Math.exp(-dt / .8));
        fade.setX(i, p.alive * (1 - smooth(.8, .98, wall)) * smooth(.02, .3, y - p.floor) * nearFade(at.distanceTo(eye)));
        pose.position.copy(at); pose.quaternion.copy(p.turn); pose.scale.setScalar(p.size); pose.updateMatrix(); mesh.setMatrixAt(i, pose.matrix);
      }
      mesh.instanceMatrix.needsUpdate = fade.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
