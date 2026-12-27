// Dev closeup stage: /inspect.html?id=oath-04-ninja&view=face|full|back
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel, BodyFactory } from './three/models.js';
import { referenceFacesReady } from './three/character/reference-face.js';
import { dressCharacter } from './three/character/dress.js';
import { installAnimGraph } from './three/anim-graph.js';
const q = new URLSearchParams(location.search), id = q.get('id') ?? 'oath-04-ninja', view = q.get('view') ?? 'face';
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d6670');
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45;
scene.add(new THREE.HemisphereLight('#d5e8ff', '#574a38', 1.1));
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
let weapon = null, weaponTime = +(q.get('t') ?? 1.7);
if (q.get('arsenal') || q.get('forge')) {
  const { carryArsenal, tickCarried } = await import('./three/arsenal.js');
  const wid = q.get('forge') ? `arsenal:elemental/${q.get('forge')}` : `arsenal:${q.get('arsenal')}`;
  weapon = await carryArsenal(body, wid, { lod: +(q.get('lod') ?? 1), actorRoot: root, rarity: +(q.get('rarity') ?? 0), element: q.get('element'), stowed: q.has('stow') });
  const { tickForge } = await import('./three/forge/clock.js');
  tickForge(weaponTime, weaponTime); tickCarried(body, weaponTime, weaponTime);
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
if (view === 'face') { camera.position.set(hp.x + Math.sin(yaw) * 1.05, hp.y + .05, hp.z + Math.cos(yaw) * 1.05); camera.lookAt(hp.x, hp.y - .01, hp.z); }
else if (view === 'back') { camera.position.set(hp.x - .5, hp.y + .1, hp.z - 1.2); camera.lookAt(hp.x, hp.y - .03, hp.z); }
else if (view === 'carry') { camera.position.set(-1.9, 1.5, -3.9); camera.lookAt(0, .95, 0); }
else if (view === 'at') { const [x, y, z] = (q.get('look') ?? '0,1,0').split(',').map(Number), d = +(q.get('dist') ?? 1.2); camera.position.set(x + Math.sin(yaw) * d, y + .08, z + Math.cos(yaw) * d); camera.lookAt(x, y, z); }
else if (view === 'side') { camera.position.set(4.6, 1.2, .3); camera.lookAt(0, .95, 0); }
else if (view === 'rear') { camera.position.set(-1.2, 1.3, -4.6); camera.lookAt(0, .95, 0); }
else if (view === 'front') { camera.position.set(0, 1.1, 4.7); camera.lookAt(0, .95, 0); }
else { const d = +(q.get('dist') ?? 4.75); camera.position.set(Math.sin(yaw * .72) * d, 1.3, Math.cos(yaw * .72) * d); camera.lookAt(0, +(q.get('up') ?? .95), 0); }
renderer.render(scene, camera);
window.__info = { meshes: body.meshes.map(m => ({ name: m.name, mat: m.material.name, map: !!m.material.map, nmap: !!m.material.normalMap, color: m.material.color?.getHexString(), r: m.material.roughness, mt: m.material.metalness, verts: m.geometry.attributes.position.count })), hp: hp.toArray() };
window.__body = body; window.__root = root; window.__THREE = THREE; window.__scene = scene; window.__camera = camera; window.__renderer = renderer;
// Swap the carried weapon in place and redraw (contact sheets): __carry('arsenal:swords/saber', { rarity, element, lod, stowed, t, cam, look, fov })
window.__carry = async (wid, o = {}) => {
  for (const held of [...(body.carried ?? [])]) held.dispose();
  const { carryArsenal } = await import('./three/arsenal.js'), { tickForge } = await import('./three/forge/clock.js');
  const w = wid ? await carryArsenal(body, wid, { lod: o.lod ?? 1, actorRoot: root, rarity: o.rarity ?? 0, element: o.element ?? null, stowed: !!o.stowed }) : null;
  if (o.rest) w?.rest?.(0, { state: 'loco', slots: [], combatW: o.fight ?? 0 }); // as the game holds it between actions
  tickForge(0, o.t ?? 1.7); root.updateMatrixWorld(true);
  if (o.cam) { camera.position.set(...o.cam); if (o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); } camera.lookAt(...(o.look ?? [0, .95, 0])); }
  renderer.render(scene, camera); window.__weapon = w;
  return w && { mode: w.mode, held: w.held, reach: w.reach, tier: w.tier };
};
window.__done = true;
