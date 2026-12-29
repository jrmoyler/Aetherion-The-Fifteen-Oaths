// Dev closeup stage & 3D Lab Explore: /inspect.html?id=oath-04-ninja&view=face|full|back|side|carry
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel, BodyFactory } from './three/models.js';
import { referenceFacesReady } from './three/character/reference-face.js';
import { dressCharacter } from './three/character/dress.js';
import { installAnimGraph } from './three/anim-graph.js';

const q = new URLSearchParams(location.search), id = q.get('id') ?? 'oath-04-ninja', view = q.get('view') ?? 'face';
const showHud = q.get('hud') === '1' || (!q.has('plain') && !q.has('still') && q.get('hud') !== '0' && !navigator.webdriver);

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(showHud ? Math.min(devicePixelRatio || 1, 2) : 1);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d6670');
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45;
const hemi = new THREE.HemisphereLight('#d5e8ff', '#574a38', 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0ce', 2.4); sun.position.set(-2, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0002; sun.shadow.normalBias = .02; scene.add(sun);
const rim = new THREE.DirectionalLight('#9fc4ff', 1.2); rim.position.set(2, 2.5, -3); scene.add(rim);

const camera = new THREE.PerspectiveCamera(view === 'face' ? 22 : 30, innerWidth / innerHeight, .05, 100);
const root = new THREE.Group(); scene.add(root);
const gltf = await loadModel(`./assets/characters/${id}.glb`);
const body = new BodyFactory({ quality: { name: q.get('q') ?? 'high' } }).createGltf(gltf, { kind: 'p', oath: id.slice(0, 7), cls: id.slice(8) }, root);
if (!q.has('plain')) dressCharacter(body, `./assets/characters/${id}.glb`, { compact: q.has('compact') });
if (!q.has('plain')) installAnimGraph(body, gltf, { kind: 'player', identity: id, ground: () => 0 });
body.animator.update(.016);
for (const m of body.meshes) { const n = m.material?.name ?? ''; if ((q.has('nogear') && n.startsWith('gear')) || (q.has('nohair') && n.startsWith('hair'))) m.visible = false; }
for (let i = 0; i < 40; i++) body.animator.update(.05);
root.updateMatrixWorld(true);

// Weapons: ?arsenal=family/name (forged) or ?forge=element-kind (code-built), with &lod= &rarity=0..4 &element= &stow=1 &t=seconds
let weapon = null, weaponTime = +(q.get('t') ?? 1.7), arsenalMod = null, forgeClockMod = null;
const ensureArsenal = async () => {
  if (!arsenalMod) arsenalMod = await import('./three/arsenal.js');
  if (!forgeClockMod) forgeClockMod = await import('./three/forge/clock.js');
};
if (q.get('arsenal') || q.get('forge')) {
  await ensureArsenal();
  const wid = q.get('forge') ? `arsenal:elemental/${q.get('forge')}` : `arsenal:${q.get('arsenal')}`;
  weapon = await arsenalMod.carryArsenal(body, wid, { lod: +(q.get('lod') ?? 1), actorRoot: root, rarity: +(q.get('rarity') ?? 0), element: q.get('element'), stowed: q.has('stow') });
  forgeClockMod.tickForge(weaponTime, weaponTime); arsenalMod.tickCarried(body, weaponTime, weaponTime);
  root.updateMatrixWorld(true);
  window.__weapon = weapon;
}
if (q.get('armor')) {
  const { wearArmor } = await import('./three/arsenal-armor.js');
  const worn = await wearArmor(body, q.get('armor').split(',').map((piece) => `arsenal:armor/${piece}`));
  window.__armor = worn && { ids: worn.ids, triangles: worn.triangles };
  if (q.get('speed')) body.animator.speed = +q.get('speed');
  if (q.get('clip')) body.animator.playAnim(q.get('clip'));
  if (q.get('clip') || q.get('speed')) for (let i = 0; i < +(q.get('frames') ?? 12); i++) body.animator.update(.05);
  root.updateMatrixWorld(true);
}
if (!q.get('armor') && q.get('clip')) {
  body.animator.playAnim(q.get('clip'));
  for (let i = 0; i < +(q.get('frames') ?? 12); i++) body.animator.update(.05);
  root.updateMatrixWorld(true);
}
await Promise.all([referenceFacesReady(), body.surfaceReady]);

const head = body.groom?.anchor.children[0] ?? body.sockets.head;
const hp = new THREE.Vector3(); (head ?? root).getWorldPosition(hp);
const yaw = +(q.get('yaw') ?? .35);
const target = new THREE.Vector3(0, +(q.get('up') ?? .95), 0);

function applyView(v, controls = null) {
  camera.fov = v === 'face' ? 22 : 30;
  camera.updateProjectionMatrix();
  if (v === 'face') { camera.position.set(hp.x + Math.sin(yaw) * 1.05, hp.y + .05, hp.z + Math.cos(yaw) * 1.05); target.set(hp.x, hp.y - .01, hp.z); }
  else if (v === 'back') { camera.position.set(hp.x - .5, hp.y + .1, hp.z - 1.2); target.set(hp.x, hp.y - .03, hp.z); }
  else if (v === 'carry') { camera.position.set(-1.9, 1.5, -3.9); target.set(0, .95, 0); }
  else if (v === 'at') { const [x, y, z] = (q.get('look') ?? '0,1,0').split(',').map(Number), d = +(q.get('dist') ?? 1.2); camera.position.set(x + Math.sin(yaw) * d, y + .08, z + Math.cos(yaw) * d); target.set(x, y, z); }
  else if (v === 'side') { camera.position.set(4.6, 1.2, .3); target.set(0, .95, 0); }
  else if (v === 'rear') { camera.position.set(-1.2, 1.3, -4.6); target.set(0, .95, 0); }
  else if (v === 'front') { camera.position.set(0, 1.1, 4.7); target.set(0, .95, 0); }
  else { const d = +(q.get('dist') ?? 4.75); camera.position.set(Math.sin(yaw * .72) * d, 1.3, Math.cos(yaw * .72) * d); target.set(0, +(q.get('up') ?? .95), 0); }
  camera.lookAt(target);
  if (controls) { controls.target.copy(target); controls.update(); }
}

applyView(view);
renderer.render(scene, camera);

window.__info = { meshes: body.meshes.map(m => ({ name: m.name, mat: m.material.name, map: !!m.material.map, nmap: !!m.material.normalMap, color: m.material.color?.getHexString(), r: m.material.roughness, mt: m.material.metalness, verts: m.geometry.attributes.position.count })), hp: hp.toArray() };
window.__body = body; window.__root = root; window.__THREE = THREE; window.__scene = scene; window.__camera = camera; window.__renderer = renderer;

// Swap the carried weapon in place and redraw (contact sheets): __carry('arsenal:swords/saber', { rarity, element, lod, stowed, t, cam, look, fov })
window.__carry = async (wid, o = {}) => {
  for (const held of [...(body.carried ?? [])]) held.dispose();
  await ensureArsenal();
  const w = wid ? await arsenalMod.carryArsenal(body, wid, { lod: o.lod ?? 1, actorRoot: root, rarity: o.rarity ?? 0, element: o.element ?? null, stowed: !!o.stowed }) : null;
  if (o.rest) w?.rest?.(0, { state: 'loco', slots: [], combatW: o.fight ?? 0 }); // as the game holds it between actions
  forgeClockMod.tickForge(0, o.t ?? 1.7); root.updateMatrixWorld(true);
  if (o.cam) { camera.position.set(...o.cam); if (o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); } camera.lookAt(...(o.look ?? [0, .95, 0])); }
  renderer.render(scene, camera); window.__weapon = weapon = w;
  return w && { mode: w.mode, held: w.held, reach: w.reach, tier: w.tier };
};

if (showHud) {
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = .08;
  controls.minDistance = .45;
  controls.maxDistance = 12;
  controls.target.copy(target);
  controls.update();

  const hud = document.getElementById('lab-hud');
  const toggle = document.getElementById('lab-toggle');
  const drawer = document.getElementById('lab-drawer');
  const title = document.getElementById('lab-id');
  const viewsEl = document.getElementById('lab-views');
  const turntableBtn = document.getElementById('lab-turntable');
  const lightBtn = document.getElementById('lab-light');
  const clipSel = document.getElementById('lab-clip');
  const weaponSel = document.getElementById('lab-weapon');

  if (hud && toggle && drawer) {
    hud.hidden = false;
    if (title) title.textContent = id;
    const setOpen = (open) => {
      drawer.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Close' : 'Controls';
    };
    setOpen(innerWidth >= 1120 && view !== 'face');
    toggle.addEventListener('click', () => setOpen(drawer.hidden));
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !drawer.hidden) { setOpen(false); toggle.focus({ preventScroll: true }); }
    });

    const syncViewButtons = (active) => {
      for (const b of viewsEl?.querySelectorAll('button[data-view]') ?? []) {
        b.setAttribute('aria-pressed', String(b.dataset.view === active));
      }
    };
    syncViewButtons(view);
    viewsEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-view]');
      if (!btn) return;
      root.rotation.y = 0;
      applyView(btn.dataset.view, controls);
      syncViewButtons(btn.dataset.view);
    });

    let spinning = false;
    turntableBtn?.addEventListener('click', () => {
      spinning = !spinning;
      turntableBtn.textContent = spinning ? 'Turntable: On' : 'Turntable: Off';
    });

    const lights = [
      { label: 'Studio', exp: .95, sun: 2.4, rim: 1.2, hemi: 1.1, env: .45, bg: '#5d6670' },
      { label: 'Bright', exp: 1.24, sun: 2.8, rim: 1.5, hemi: 1.35, env: .72, bg: '#737d89' },
      { label: 'Dramatic', exp: .74, sun: 2.7, rim: 1.9, hemi: .62, env: .28, bg: '#252a33' },
    ];
    let lightIdx = 0;
    lightBtn?.addEventListener('click', () => {
      lightIdx = (lightIdx + 1) % lights.length;
      const L = lights[lightIdx];
      renderer.toneMappingExposure = L.exp;
      sun.intensity = L.sun; rim.intensity = L.rim; hemi.intensity = L.hemi;
      scene.environmentIntensity = L.env; scene.background.set(L.bg);
      lightBtn.textContent = `Light: ${L.label}`;
    });

    if (clipSel) {
      const names = [...new Set([
        ...(gltf.animations ?? []).map((c) => c.name).filter(Boolean),
        'idle', 'walk', 'run', 'attack_1', 'attack_2', 'attack_3', 'attack_4', 'cast', 'dodge',
      ])];
      for (const name of names) {
        const opt = document.createElement('option');
        opt.value = name; opt.textContent = name;
        clipSel.append(opt);
      }
      if (q.get('clip')) clipSel.value = q.get('clip');
      clipSel.addEventListener('change', () => { body.animator.playAnim(clipSel.value); });
    }

    if (weaponSel) {
      import('./three/forge/contract.js').then(({ allWeaponIds, weaponEntry }) => {
        const ids = allWeaponIds();
        for (const wid of ids) {
          const opt = document.createElement('option');
          opt.value = wid;
          const entry = weaponEntry(wid);
          opt.textContent = entry?.name ? `${entry.name} (${wid.replace(/^arsenal:/, '')})` : wid.replace(/^arsenal:/, '');
          weaponSel.append(opt);
        }
        const initialWid = q.get('forge') ? `arsenal:elemental/${q.get('forge')}` : q.get('arsenal') ? `arsenal:${q.get('arsenal')}` : '';
        if (initialWid) weaponSel.value = initialWid;
      }).catch(() => {});
      weaponSel.addEventListener('change', () => { window.__carry(weaponSel.value || null); });
    }

    addEventListener('resize', () => {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(innerWidth, innerHeight, false);
    });

    let prev = performance.now(), simTime = weaponTime;
    const loop = (now) => {
      const dt = Math.min(.05, Math.max(0, (now - prev) / 1000));
      prev = now;
      simTime += dt;
      if (spinning) root.rotation.y += dt * .65;
      body.animator.update(dt);
      if (weapon && forgeClockMod && arsenalMod) {
        forgeClockMod.tickForge(dt, simTime);
        arsenalMod.tickCarried(body, dt, simTime);
      }
      controls.update();
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

window.__done = true;

