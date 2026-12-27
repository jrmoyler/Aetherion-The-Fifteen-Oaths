// The covenant screen presents the same authored hero pipeline used in gameplay.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BodyFactory, loadModel } from '../three/models.js';
import { referenceFacesReady } from '../three/character/reference-face.js';
import { installAnimGraph } from '../three/anim-graph.js';
import { dressCharacter } from '../three/character/dress.js';
import { appleTouch, isTouch } from '../core/quality.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { h, prefersReducedMotion } from './dom.js';
import './oath-stage.css';

// Mean tone of the ground in each realm's painting (tools/art/realm_backdrops.py), so court and painting meet.
const FLOORS = { 'oath-01': '#605452', 'oath-02': '#8290a1', 'oath-03': '#646367', 'oath-04': '#bdb5ae', 'oath-05': '#be9f89', 'oath-06': '#b6a89b', 'oath-07': '#c49971', 'oath-08': '#97877d', 'oath-09': '#d8c8b6', 'oath-10': '#54555c', 'oath-11': '#9c9590', 'oath-12': '#60504c', 'oath-13': '#d0c1b6', 'oath-14': '#908780', 'oath-15': '#99938f' };
const DIM = .5, VISTA_Z = -8.4;

/** Ringed flagstones with a fifteen-mark inlay, drawn grey and tinted by the realm. */
function pavement(seed) {
  const size = 1024, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size;
  let n = seed * 7919 + 11; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, unit = size / 6.8, mid = size / 2;
  g.fillStyle = '#5c5955'; g.fillRect(0, 0, size, size);
  const rings = [0, .42, .82, 1.22, 1.38, 1.86, 2.36, 2.88, 3.5];
  for (let r = 1; r < rings.length; r++) {
    const inlay = r === 4, count = inlay ? 60 : Math.max(6, Math.round(rings[r] * 11)), start = rnd();
    for (let i = 0; i < count; i++) {
      const a = (i + start) / count * Math.PI * 2, b = (i + 1 + start) / count * Math.PI * 2, gap = .012, v = inlay ? 92 + rnd() * 12 : 168 + rnd() * 44, warm = rnd() * 8;
      g.fillStyle = `rgb(${v + warm},${v + warm * .4},${v - warm * .5})`; g.beginPath();
      g.arc(mid, mid, (rings[r] - gap) * unit, a + gap / rings[r], b - gap / rings[r]); g.arc(mid, mid, Math.max(0, rings[r - 1] + gap) * unit, b - gap / Math.max(.2, rings[r - 1]), a + gap / Math.max(.2, rings[r - 1]), true); g.closePath(); g.fill();
    }
  }
  g.fillStyle = '#e9dcb8'; for (let i = 0; i < 15; i++) { const a = i / 15 * Math.PI * 2 + Math.PI / 2; g.save(); g.translate(mid + Math.cos(a) * 1.3 * unit, mid + Math.sin(a) * 1.3 * unit); g.rotate(a); g.fillRect(-.03 * unit, -.075 * unit, .06 * unit, .15 * unit); g.restore(); }
  for (let i = 0; i < 9000; i++) { const w = 1 + rnd() * 2.4; g.fillStyle = rnd() < .5 ? 'rgba(30,26,24,.10)' : 'rgba(255,250,240,.09)'; g.fillRect(rnd() * size, rnd() * size, w, w); }
  for (let i = 0; i < 26; i++) { let x = rnd() * size, y = rnd() * size, a = rnd() * 6.3; g.strokeStyle = 'rgba(40,34,30,.34)'; g.lineWidth = .7 + rnd(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (rnd() - .5) * 1.1; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); } g.stroke(); }
  return c;
}

/** Mean colour of a painting's top edge, so the open air above it is the same air. */
function skyOf(image) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 1; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, image.height * .02, image.width, image.height * .1, 0, 0, 8, 1); const d = g.getImageData(0, 0, 8, 1).data; let r = 0, u = 0, b = 0;
  for (let i = 0; i < 32; i += 4) { r += d[i]; u += d[i + 1]; b += d[i + 2]; } return `rgb(${r >> 3},${u >> 3},${b >> 3})`;
}

/** Soft daylight dome: no hard lamps for glazed armour to mirror as white bars. */
function studio() {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.16,.14,.12),vec3(.62,.68,.78),smoothstep(-.35,.75,n.y));
      c+=vec3(1.5,1.35,1.1)*pow(max(dot(n,normalize(vec3(-.55,.6,.6))),0.),5.); gl_FragColor=vec4(c,1.); }` }));
  return new THREE.Scene().add(dome);
}

export function createOathStage({ focus, dress, fps = 60 } = {}) {
  const title = h('h2'), subtitle = h('p'), status = h('span', { role: 'status' });
  let canvas = h('canvas', { tabindex: '0', 'aria-label': 'Selected character. Drag to rotate.' });
  const retry = h('button', { type: 'button', class: 'ae-btn ae-btn--sm', hidden: true }, 'Retry character');
  const left = h('button', { type: 'button', 'aria-label': 'Rotate character left' }, '↶');
  const right = h('button', { type: 'button', 'aria-label': 'Rotate character right' }, '↷');
  const pose = h('button', { type: 'button' }, 'Try stance');
  const el = h('section', { class: 'ae-oath-stage', 'aria-label': 'Your chosen hero' }, canvas,
    h('div', { class: 'ae-oath-stage__heading' }, title, subtitle),
    h('div', { class: 'ae-oath-stage__status' }, status, retry),
    h('div', { class: 'ae-oath-stage__tools' }, left, right, pose));
  let renderer, scene, camera, controls, anchor, set, body, rim, observer, frame, environment, motes;
  let vista = null, undress = null, active = false, version = 0, selection, last = 0, poseTime = 0, stature = 1.8;
  const factory = new BodyFactory({ quality: { name: 'high' } });
  const clearSet = () => { set?.traverse(n => { if (n.isMesh) { n.geometry.dispose(); n.material.map?.dispose(); n.material.dispose(); } }); set?.removeFromParent(); set = vista = null; };
  /** The painting is never tiled: it grows until it spans the view (with room to orbit), its floor line staying put. */
  function fitVista() {
    if (!vista) return;
    const away = camera.position.distanceTo(controls.target) - VISTA_Z, across = 2 * away * Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    const lean = Math.abs(camera.view?.offsetX ?? 0) / Math.max(1, el.clientWidth), k = Math.max(1, across * (1.12 + 2 * lean) / vista.userData.width);
    vista.scale.set(k, k, 1); const sunk = .1 + .35 * (k - 1); vista.position.y = vista.userData.height * k / 2 - sunk;
    vista.userData.base.value = .015 + .96 * sunk / (vista.userData.height * k);   // where the ground line crosses the painting
  }
  /** The threshold: a paved court under the hero, the realm's painting behind, out of focus. */
  function decorate(o) {
    clearSet(); set = new THREE.Group(); scene.add(set);
    const stone = new THREE.Color(FLOORS[o.id]), far = stone.clone().multiplyScalar(DIM);
    scene.fog.color.copy(far); scene.background = far;
    const paving = new THREE.CanvasTexture(pavement(o.index)); paving.colorSpace = THREE.SRGBColorSpace; paving.anisotropy = 8;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 96), new THREE.MeshStandardMaterial({ map: paving, color: stone.clone().lerp(new THREE.Color('#ffffff'), .12), roughness: .62, metalness: .04, transparent: true }));
    // The court dissolves into the painted ground instead of ending at a rim.
    floor.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= 1. - smoothstep(.62, .98, length(vMapUv * 2. - 1.));'); };
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; set.add(floor);
    // Beyond the court the same flagstones run on, larger and quieter, until the painted ground takes over: no flat apron.
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: far, map: paving, toneMapped: false })); apron.rotation.x = -Math.PI / 2; apron.position.y = -.01;
    apron.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `vec2 q = (vMapUv - .5) * 120.; float away = length(q);
      float slab = texture2D(map, q / 13.6 + .5).g; diffuseColor.rgb *= mix(1., .62 + .62 * slab, 1. - smoothstep(4.6, 6.6, away));`); };
    set.add(apron);
    // The chosen Oath is the lit mark of the fifteen on the ring.
    const mark = new THREE.Mesh(new THREE.RingGeometry(1.262, 1.338, 24, 1, Math.PI * 1.5 - .09, .18), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.accent).multiplyScalar(1.5) })); mark.rotation.x = -Math.PI / 2; mark.position.y = .004; set.add(mark);
    new THREE.TextureLoader().load(new URL(`./ui/realm/${o.id.slice(5)}.webp`, document.baseURI).href, (map) => {
      if (!set || selection?.oath !== o.id) { map.dispose(); return; }
      map.colorSpace = THREE.SRGBColorSpace; map.repeat.set(.97, .96); map.offset.set(.015, .015);
      const height = 4.15, width = height * map.image.width / map.image.height, sky = skyOf(map.image);
      scene.background = scene.background.clone().set(sky).multiplyScalar(DIM);
      vista = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(DIM, DIM, DIM), toneMapped: false, fog: false, transparent: true, depthWrite: false }));
      const base = { value: 0 };
      vista.material.onBeforeCompile = (shader) => { shader.uniforms.base = base; shader.fragmentShader = `uniform float base;\n${shader.fragmentShader}`.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= smoothstep(base, base + .2, vMapUv.y) * (1. - smoothstep(.8, .97, vMapUv.y));'); };
      vista.position.z = VISTA_Z; vista.userData = { width, height, base }; set.add(vista); fitVista();
    });
    motes.material.color.set(o.accent); rim.color.set(o.accent).lerp(new THREE.Color('#ffffff'), .45);
  }
  /** The hero as dressed, crown of hat or horns to sole: the bare model's height leaves the headwear out. */
  function standing() {
    const all = new THREE.Box3(), one = new THREE.Box3(); body.root.updateWorldMatrix(true, true);
    body.root.traverseVisible((n) => { if (n.isSkinnedMesh) { n.computeBoundingBox(); all.union(one.copy(n.boundingBox).applyMatrix4(n.matrixWorld)); } });
    return all.isEmpty() ? body.height : THREE.MathUtils.clamp(all.max.y, 1.5, 2.6);
  }
  function frameHero() { stature = standing(); camera.position.set(.3, stature * .56, 4.4); controls.target.set(0, stature * .5, 0); resize(); }
  /** Fit the hero to the part of the stage no panel covers. */
  function resize() {
    if (!renderer) return;
    const width = Math.max(1, el.clientWidth), height = Math.max(1, el.clientHeight), box = el.getBoundingClientRect(), free = focus?.();
    const cx = free ? (free.left + free.right) / 2 - box.left : width * (width > height * 1.15 ? .68 : .5),   // a wide small stage keeps its left for the name and the buttons
       top = free ? free.top - box.top : height * .04, low = free ? free.bottom - box.top : height * .96, tall = Math.max(80, low - top);
    el.style.setProperty('--tools-y', `${Math.round(height - low - 56)}px`);
    renderer.setSize(width, height, false); camera.aspect = width / height;
    const wide = free ? Math.max(80, free.right - free.left) : 2 * Math.min(cx, width - cx), room = Math.max(stature * 1.1 / tall, stature * .5 / wide);   // metres per pixel
    const reach = room * height / (2 * Math.tan(camera.fov * Math.PI / 360)), away = camera.position.clone().sub(controls.target).setLength(reach);
    controls.target.set(0, stature * .5, 0); camera.position.copy(controls.target).add(away);
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - (top + low) / 2, width, height); controls.update(); fitVista();
  }
  function frameLoop(now) {
    if (!active) { frame = 0; return; }
    frame = requestAnimationFrame(frameLoop);
    if (now - last < 1000 / fps - 4) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (!document.hidden && el.getClientRects().length) {
      const still = prefersReducedMotion();
      if (!still || poseTime > 0) body?.animator.update(dt);
      body?.garments?.update(dt, undefined, still);
      motes.visible = !still;
      if (!still) { const p = motes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (.05 + i % 7 * .012); if (y > 2.6) y = 0; p.setXYZ(i, p.getX(i) + Math.sin(now * .0004 + i) * dt * .04, y, p.getZ(i)); } p.needsUpdate = true; }
      poseTime = Math.max(0, poseTime - dt);
      controls.update(); renderer.render(scene, camera);
    }
  }
  function boot() {
    if (renderer) return true;
    if (canvas.width === 1) {
      const next = canvas.cloneNode(false);
      canvas.replaceWith(next); canvas = next;
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      scene = new THREE.Scene(); scene.fog = new THREE.Fog('#080b11', 7, 14);
      const pmrem = new THREE.PMREMGenerator(renderer), room = studio(); environment = pmrem.fromScene(room, .02); room.children[0].geometry.dispose(); room.children[0].material.dispose(); pmrem.dispose();
      scene.environment = environment.texture; scene.environmentIntensity = .85;
      camera = new THREE.PerspectiveCamera(26, 1, .05, 40);
      camera.position.set(.35, 1.1, 4.6);
      controls = new OrbitControls(camera, canvas); controls.enablePan = false; controls.enableZoom = false;
      controls.minPolarAngle = 1.1; controls.maxPolarAngle = 1.56; controls.target.set(0, .9, 0); controls.update();
      scene.add(new THREE.HemisphereLight('#dfeaff', '#5a4a3a', .9));
      const key = new THREE.DirectionalLight('#fff0d8', 2.7); key.position.set(-2.4, 4.2, 3.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0003; key.shadow.normalBias = .02;
      Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.4, bottom: -1.2, near: 1, far: 10 }); scene.add(key);
      rim = new THREE.DirectionalLight('#a8cfff', 2.4); rim.position.set(2.6, 2.8, -3); scene.add(rim);
      const spots = new Float32Array(54 * 3); for (let i = 0; i < 54; i++) { const a = i * 2.399, r = .6 + i % 9 * .24; spots.set([Math.cos(a) * r, i * .618 % 1 * 2.6, Math.sin(a) * r - .5], i * 3); }
      motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3)), new THREE.PointsMaterial({ size: .016, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes);
      anchor = new THREE.Group(); scene.add(anchor);
      observer = new ResizeObserver(resize); observer.observe(el); resize();
      return true;
    } catch (error) {
      renderer?.dispose(); renderer = null;
      el.dataset.status = 'error'; status.textContent = '3D preview unavailable. You can still enter the world.';
      return false;
    }
  }
  async function update(oath, cls) {
    selection = { oath, cls }; const o = OATH_BY_ID[oath]; if (!o) return;
    title.textContent = o[cls].title; subtitle.textContent = `${o.name} · ${o.elementLabel}`;
    el.style.setProperty('--stage-accent', o.accent); el.dataset.oath = oath; el.dataset.cls = cls; el.dataset.class = cls;
    canvas.setAttribute('aria-label', `${o[cls].title}, ${o.elementLabel}. Drag to rotate.`);
    if (!active || !boot()) return;
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(frameLoop); }
    const request = ++version;
    status.textContent = 'Summoning your hero…'; el.dataset.ready = 'false'; el.dataset.status = 'loading'; delete el.dataset.model; retry.hidden = true; pose.disabled = true;
    const drop = () => { undress?.(); undress = null; body?.dispose(); body = null; };
    try {
      // The last hero keeps the stage until the next one is dressed, so choosing never flashes an empty floor.
      const [gltf] = await Promise.all([loadModel(`./assets/characters/${oath}-${cls}.glb`), referenceFacesReady()]);
      if (!active || request !== version) return;
      drop(); anchor.rotation.y = .12; decorate(o);
      body = factory.createGltf(gltf, { oath, cls, kind: 'player' }, anchor);
      dressCharacter(body, `./assets/characters/${oath}-${cls}.glb`, { compact: appleTouch() || isTouch() });
      installAnimGraph(body, gltf, { kind: 'player', identity: `${oath}-${cls}`, quality: 'high', ground: () => 0 });
      frameHero(); // dressing can take seconds on a phone and the hero is already in view
      if (dress) status.textContent = '';
      if (dress) { const made = body, off = await dress(body, selection, anchor); if (!active || request !== version || body !== made) { if (body === made) undress = off; else off?.(); return; } undress = off; }
      anchor.traverse((node) => { if (node.isMesh) node.castShadow = node.receiveShadow = true; });
      for (let i = 0; i < 24; i++) body.animator.update(.05);
      frameHero();
      status.textContent = ''; el.dataset.ready = 'true'; el.dataset.status = 'ready'; el.dataset.model = `./assets/characters/${oath}-${cls}.glb`; pose.disabled = false;
    } catch (error) {
      if (!active || request !== version) return;
      drop(); el.dataset.status = 'error'; status.textContent = 'Your hero could not load. Retry to restore the preview.'; retry.hidden = false;
    }
  }
  left.onclick = () => { if (anchor) anchor.rotation.y -= Math.PI / 6; };
  right.onclick = () => { if (anchor) anchor.rotation.y += Math.PI / 6; };
  pose.onclick = () => { body?.animator.playAnim(selection.cls === 'sorcerer' ? 'cast_release' : 'attack_1'); poseTime = 2; };
  retry.onclick = () => selection && update(selection.oath, selection.cls);
  return {
    el, update, resize,
    show() { active = true; if (selection) update(selection.oath, selection.cls); },
    dispose() {
      active = false; version++; cancelAnimationFrame(frame); frame = 0;
      if (!renderer) return;
      undress?.(); undress = null; observer?.disconnect(); controls?.dispose();
      body?.dispose(); body = null; clearSet(); environment?.dispose();
      motes?.geometry.dispose(); motes?.material.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      canvas.width = canvas.height = 1;
      renderer = scene = camera = controls = anchor = rim = observer = environment = motes = null;
    },
  };
}
