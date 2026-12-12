import * as THREE from 'three';
import { MetamorphosisPresentation, PALETTE } from './presentation.js';

/**
 * The Metamorphosis Lab's own WebGL view of its arena. It exists only while
 * the Lab is open; it draws the Lab simulation's actual state: UCSM bodies,
 * Genesis cells (as ground deposits: scorch and embers, frost, charge
 * crackle, contamination, wet ground, growth, element wash) and
 * Metamorphosis phenotypes. The camera frames the action. Nothing here is
 * authoritative and nothing here writes to any simulation.
 */

const NOISE2 = /* glsl */ `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p){ return n2(p) * .55 + n2(p * 2.07 + 3.1) * .3 + n2(p * 4.3 + 7.7) * .15; }`;

const decalVertex = /* glsl */ `
  attribute vec3 aCell; attribute vec4 aHeat; attribute vec4 aCold; attribute vec4 aMisc; attribute vec3 aTint;
  varying vec2 vUv, vW; varying vec4 vHeat, vCold, vMisc; varying vec3 vTint;
  void main(){
    vec3 p = vec3(aCell.x + position.x * aCell.z * .8, .012, aCell.y + position.y * aCell.z * .8);
    vUv = position.xy; vW = p.xz; vHeat = aHeat; vCold = aCold; vMisc = aMisc; vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const decalFragment = /* glsl */ `
  uniform float uTime, uStill;
  varying vec2 vUv, vW; varying vec4 vHeat, vCold, vMisc; varying vec3 vTint;
  ${NOISE2}
  void main(){
    float t = uTime * (1. - uStill);
    float wob = fbm(vW * 1.3) * .5;
    float e = smoothstep(1., .45, length(vUv) * .92 + wob - .25);
    if (e <= 0.) discard;
    vec3 col = vec3(0.); float a = 0.;
    // element wash and wet ground
    float wash = vMisc.w * e * .38;
    col = mix(col, vTint * .75, wash); a += wash * (1. - a);
    float wet = vCold.z * e * (.45 + .2 * fbm(vW * 3.));
    col = mix(col, vec3(.02, .07, .11), wet); a += wet * .6 * (1. - a);
    // growth: green speckle
    float sprout = step(.82, h21(floor(vW * 9.))) * vCold.w * e;
    col = mix(col, vec3(.25, .55, .18), sprout); a += sprout * (1. - a);
    // scorch: charred blotches, with ember cracks while hot
    float charN = fbm(vW * 2.2);
    float charA = smoothstep(.25, .6, charN + vHeat.x * .7 - .3) * clamp(vHeat.x * 1.4, 0., 1.) * e;
    col = mix(col, vec3(.03, .02, .015), charA); a += charA * .92 * (1. - a);
    float hot = max(vHeat.y, vHeat.z);
    float crack = 1. - smoothstep(0., .07, abs(fbm(vW * 3.4 + vec2(0., t * .15)) - .5));
    float flick = mix(1., .75 + .25 * sin(t * 9. + vW.x * 4.), 1. - uStill);
    vec3 ember = vec3(1., .38, .06) * crack * hot * e * 1.8 * flick + vec3(.9, .25, .03) * hot * e * .35;
    col += ember; a = max(a, clamp(dot(ember, vec3(.33)), 0., 1.));
    // frost and snow: pale rime with crystalline veins
    float frost = clamp(max(vCold.x, vCold.y) * 1.3, 0., 1.) * e;
    float vein = 1. - smoothstep(0., .05, abs(fract(fbm(vW * 4.5) * 5.) - .5));
    vec3 rime = mix(vec3(.55, .75, .92), vec3(.92, .98, 1.), vein);
    col = mix(col, rime, frost * (.55 + .4 * vein)); a += frost * (.55 + .35 * vein) * (1. - a);
    // charge: violet-white crackle that re-forms
    float tc = uStill > .5 ? 0. : floor(uTime * 8.);
    float arc = (1. - smoothstep(0., .025, abs(fbm(vW * 1.6 + tc * 1.7) - .5))) * step(.45, n2(vW * .8 + tc));
    vec3 spark = vec3(.55, .55, 1.) * arc * vMisc.x * e * .85;
    col += spark; a = max(a, clamp(dot(spark, vec3(.33)), 0., 1.));
    // contamination: sick blotches and bubbles
    float cont = smoothstep(.42, .62, fbm(vW * 2.4 + 7.)) * vMisc.y * e;
    col = mix(col, vec3(.32, .5, .07), cont); a += cont * .8 * (1. - a);
    vec2 g = fract(vW * 3.) - .5; float bub = smoothstep(.2, .15, length(g)) * smoothstep(.1, .15, length(g)) * step(.7, h21(floor(vW * 3.)));
    col += vec3(.7, .95, .3) * bub * vMisc.y * e; a = max(a, bub * vMisc.y * e);
    gl_FragColor = vec4(col, clamp(a, 0., 1.));
    #include <colorspace_fragment>
  }`;

const clamp01 = v => Math.max(0, Math.min(1, v || 0));

export function createMutationStage(host, { reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d15);
  scene.fog = new THREE.Fog(0x070d15, 20, 64);
  const camera = new THREE.PerspectiveCamera(44, 1, 0.05, 140);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.domElement.dataset.metamorphosisStage = '';
  renderer.domElement.setAttribute('aria-label', 'Mutation stage. Lineage, phenotype and refusal details are listed in the inspector.');
  host.replaceChildren(renderer.domElement);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x1a2531, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(48, 24, 0x2f4253, 0x223140);
  grid.position.y = 0.004;
  // the casting lane: caster at z 0, the rival at z 14
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 18), new THREE.MeshBasicMaterial({ color: 0x24384a, transparent: true, opacity: 0.35, depthWrite: false }));
  lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.006, 7);
  const sun = new THREE.DirectionalLight(0xe6f1ff, 1.8);
  sun.position.set(-6, 12, -4);
  scene.add(floor, grid, lane, sun, new THREE.HemisphereLight(0xdfeaff, 0x2c3d4e, 1.1));

  // Genesis ground deposits: one soft decal per live cell, painted from the cell's own channels.
  const CELLS = 320;
  const decalGeo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  decalGeo.index = quad.index;
  decalGeo.setAttribute('position', quad.attributes.position);
  const decalAttrs = { aCell: 3, aHeat: 4, aCold: 4, aMisc: 4, aTint: 3 };
  const decalArrays = {};
  for (const [k, n] of Object.entries(decalAttrs)) { decalArrays[k] = new Float32Array(CELLS * n); decalGeo.setAttribute(k, new THREE.InstancedBufferAttribute(decalArrays[k], n).setUsage(THREE.DynamicDrawUsage)); }
  decalGeo.instanceCount = 0;
  const decalUniforms = { uTime: { value: 0 }, uStill: { value: 0 } };
  const decals = new THREE.Mesh(decalGeo, new THREE.ShaderMaterial({ uniforms: decalUniforms, vertexShader: decalVertex, fragmentShader: decalFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  decals.frustumCulled = false;
  decals.renderOrder = 0;
  scene.add(decals);

  // UCSM bodies: capsules with a health collar; a hit flashes the body.
  const bodyGeometry = new THREE.CapsuleGeometry(0.32, 0.9, 6, 12);
  const collarGeometry = new THREE.TorusGeometry(0.46, 0.045, 6, 32);
  const bodies = new Map();
  const team = { player: 0x8fd4ff, opponents: 0xff9b7a };

  const presentation = new MetamorphosisPresentation(scene, { capacity: 96, reducedMotion, minRadius: 0.52 });
  const tint = new THREE.Color();

  function syncCells(world) {
    let i = 0;
    const A = decalArrays;
    for (const cell of world.cells.values()) {
      if (i >= CELLS) break;
      const heat = clamp01(((cell.temperature ?? 20) - 45) / 320);
      const cold = Math.max(cell.ice ?? 0, cell.snow ?? 0);
      const notable = heat + cold + (cell.scorch ?? 0) + (cell.burn ?? 0) + (cell.charge ?? 0) + (cell.contamination ?? 0) + (cell.saturation ?? 0) + (cell.growth ?? 0) * 0.3 + Math.max(0, (cell.moisture ?? 0) - 0.3);
      if (notable < 0.04 && !cell.dominantElement) continue;
      A.aCell.set([cell.x, cell.z, world.cellSize ?? 2], i * 3);
      A.aHeat.set([clamp01(Math.max(cell.scorch ?? 0, heat * 0.8)), clamp01(cell.burn), heat, clamp01(cell.luminance)], i * 4);
      A.aCold.set([clamp01(cell.ice), clamp01(cell.snow), clamp01(((cell.moisture ?? 0) - 0.25) / 0.75), clamp01(cell.growth)], i * 4);
      A.aMisc.set([clamp01(cell.charge), clamp01(cell.contamination), 0, cell.dominantElement ? clamp01(0.35 + (cell.saturation ?? 0.5)) : 0], i * 4);
      tint.set(PALETTE[cell.dominantElement]?.[0] ?? 0x445566);
      A.aTint.set([tint.r, tint.g, tint.b], i * 3);
      i++;
    }
    decalGeo.instanceCount = i;
    decals.visible = i > 0;
    for (const k of Object.keys(decalAttrs)) decalGeo.attributes[k].needsUpdate = true;
  }

  function syncBodies(manager, dt) {
    const seen = new Set();
    for (const e of manager.entities.values()) {
      seen.add(e.id);
      let b = bodies.get(e.id);
      if (!b) {
        const mat = new THREE.MeshStandardMaterial({ color: team[e.teamId] ?? 0xcccccc, roughness: 0.55, metalness: 0.05, emissive: 0x000000 });
        const mesh = new THREE.Mesh(bodyGeometry, mat);
        const collar = new THREE.Mesh(collarGeometry, new THREE.MeshBasicMaterial({ color: 0x9fffc1 }));
        collar.rotation.x = Math.PI / 2;
        scene.add(mesh, collar);
        b = { mesh, collar, max: e.maxHealth ?? e.health ?? 1, health: e.health ?? 1, flash: 0 };
        bodies.set(e.id, b);
      }
      if ((e.health ?? 0) < b.health - 1e-6) b.flash = 1;
      b.health = e.health ?? 0;
      b.flash = Math.max(0, b.flash - dt * 2.2);
      b.mesh.position.set(e.position[0], 0.78, e.position[2]);
      b.collar.position.set(e.position[0], 1.72, e.position[2]);
      const h = Math.max(0, (e.health ?? 0) / (b.max || 1));
      b.collar.scale.setScalar(0.35 + 0.65 * h);
      b.collar.material.color.setHSL(0.33 * h, 0.75, 0.6);
      b.mesh.material.emissive.setRGB(b.flash * 1.4, b.flash * 0.55, b.flash * 0.3);
      b.mesh.material.opacity = e.alive === false ? 0.25 : 1;
      b.mesh.material.transparent = e.alive === false;
    }
    for (const [id, b] of bodies) if (!seen.has(id)) { scene.remove(b.mesh, b.collar); b.mesh.material.dispose(); b.collar.material.dispose(); bodies.delete(id); }
  }

  // Camera: from the caster's side, elevated, framing the live action and the bodies near it.
  const view = { center: new THREE.Vector3(0, 0, 6), dist: 15, snap: true };
  const goalCenter = new THREE.Vector3(), offset = new THREE.Vector3(-0.52, 0.78, -0.42).normalize();
  function frame(sim, dt) {
    const pts = presentation.focus();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const add = (x, z, r = 0) => { minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r); minZ = Math.min(minZ, z - r); maxZ = Math.max(maxZ, z + r); };
    for (const [x, z, r] of pts) add(x, z, r);
    if (pts.length) {
      // context: bodies close to the action are kept in frame
      const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
      for (const e of sim?.manager?.entities?.values() ?? []) {
        const [x, , z] = e.position;
        if (Math.hypot(x - cx, z - cz) < Math.max(5, (maxZ - minZ) / 2 + 3)) add(x, z, 0.6);
      }
    } else { add(-3, -1); add(3, 13); }
    const spanZ = maxZ - minZ, spanX = maxX - minX;
    const extent = Math.max(spanZ, spanX * 1.6, 4.2) + 1.6;
    goalCenter.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    const goalDist = Math.min(12.5, Math.max(6.2, extent * 0.58));
    const k = view.snap || reducedMotion() ? 1 : 1 - Math.exp(-dt * 4);
    view.center.lerp(goalCenter, k);
    view.dist += (goalDist - view.dist) * k;
    view.snap = false;
    camera.position.copy(view.center).addScaledVector(offset, view.dist);
    camera.lookAt(view.center.x, 0.4, view.center.z);
  }

  let lastCells = -1, time = 0, faulted = false;
  function draw(sim, dt) {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    if (renderer.domElement.clientWidth !== width || renderer.domElement.clientHeight !== height || camera.aspect !== width / height) {
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    time += dt;
    decalUniforms.uTime.value = time;
    decalUniforms.uStill.value = reducedMotion() ? 1 : 0;
    if (sim) {
      const rev = sim.world.revision ?? -2;
      if (rev !== lastCells || rev === -2) { syncCells(sim.world); lastCells = rev; }
      syncBodies(sim.manager, dt);
      // a presentation fault must never stop the Lab: report it once and keep drawing the arena
      try { presentation.sync(sim.engine, dt); } catch (error) { if (!faulted) { faulted = true; console.error('Metamorphosis presentation', error); } }
    }
    frame(sim, dt);
    renderer.render(scene, camera);
  }

  return {
    draw,
    accept: (events, extra) => presentation.accept(events, extra),
    reset() { presentation.reset(); lastCells = -1; view.snap = true; },
    info: () => ({ ...renderer.info.render, ...presentation.info(), decals: decalGeo.instanceCount }),
    canvas: renderer.domElement,
    dispose() {
      presentation.dispose();
      for (const b of bodies.values()) { b.mesh.material.dispose(); b.collar.material.dispose(); }
      bodyGeometry.dispose(); collarGeometry.dispose();
      decalGeo.dispose(); quad.dispose(); decals.material.dispose();
      floor.geometry.dispose(); floor.material.dispose();
      lane.geometry.dispose(); lane.material.dispose();
      grid.geometry.dispose(); grid.material.dispose();
      renderer.dispose(); renderer.forceContextLoss(); host.replaceChildren();
    }
  };
}
