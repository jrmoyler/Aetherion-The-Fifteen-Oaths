// Contact sheets of the whole cast on one plain stage: heroes in their clips with their weapon, and any body from close or from the play camera.
// Browser only; nothing in the game imports this. Run: node qa/cast-sheet.mjs
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AssetLibrary, BodyFactory } from '../src/three/models.js';
import { installAnimGraph } from '../src/three/anim-graph.js';
import { loadBeats } from '../src/three/performances.js';
import { carryArsenal, loadoutParts, tickCarried } from '../src/three/arsenal.js';
import { castRole, dyesOf, roleDyes } from '../src/three/townsfolk/cast.js';
import { dyeCloth } from '../src/three/townsfolk/dye.js';
import { castTrade } from '../src/three/townsfolk/cast.js';
import { makePerson } from '../src/three/townsfolk/person.js';
import { createTravel } from '../src/three/mount/index.js';
import { OATH_BY_ID } from '@shared/oaths.js';

let W = 360, H = 420, r, scene, cam, assets, factory, key, rim, hemi, floor;
const LIGHT = {
  studio: { bg: '#5d6670', floor: 0x59616a, sun: '#fff0ce', k: 2.4, hemi: 1.1, exp: .95 },
  pale: { bg: '#cdd6de', floor: 0xe2ddd0, sun: '#fff4dc', k: 3.6, hemi: 1.3, exp: 1 },
  night: { bg: '#141a28', floor: 0x232a36, sun: '#9db8ff', k: .9, hemi: .5, exp: 1.05 },
};
async function boot() {
  if (r) return;
  r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H);
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping;
  scene = new T.Scene(); const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45;
  hemi = new T.HemisphereLight('#d5e8ff', '#574a38', 1.1); key = new T.DirectionalLight('#fff0ce', 2.4); key.position.set(-2, 4, 3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0002; key.shadow.normalBias = .02; rim = new T.DirectionalLight('#9fc4ff', 1.2); rim.position.set(2, 2.5, -3);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshStandardMaterial({ roughness: .9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(hemi, key, rim, floor); cam = new T.PerspectiveCamera(28, W / H, .05, 200);
  assets = new AssetLibrary({ assetBase: '/assets/' }); factory = new BodyFactory({ quality: { name: 'high' } });
}
function light(name = 'studio') {
  const l = LIGHT[name]; scene.background = new T.Color(l.bg); floor.material.color.set(l.floor); key.color.set(l.sun); key.intensity = l.k; hemi.intensity = l.hemi; r.toneMappingExposure = l.exp;
}
async function body(who) {
  const root = new T.Group(); scene.add(root); let b, desc, gltf;
  if (who.citizen) { // a passer-by as the streets pose them
    const id = who.id ?? castTrade(who.citizen, who.oath, who.seed ?? 3, 6); gltf = await assets.load(`/assets/characters/folk/${id}.glb`);
    const person = makePerson(gltf, { job: who.citizen, scale: 1, dyes: dyesOf(who.oath, id, OATH_BY_ID[who.oath].palette) }, root); let T0 = 0;
    return { root, b: person.body, travel: { tick() {}, dispose() { person.dispose(); }, person: (dt, s) => person.pose(dt, { x: 0, y: 0, z: 0, yaw: 0, speed: s.speed ?? 0, look: s.gaze ?? 0, fear: s.fear ?? 0, time: T0 += dt, distance: 4 }) } };
  }
  if (who.folk) { // folk: role + oath
    const role = who.role ? castRole(who.role, who.oath) : who.folk; gltf = await assets.load(assets.folkUrl(role)); desc = { kind: 'npc', oath: who.oath, role: who.role }; b = factory.createGltf(gltf, desc, root);
    dyeCloth(b.meshes.find((m) => m.isSkinnedMesh), ...(who.role ? roleDyes(who.role, who.oath, OATH_BY_ID[who.oath].palette) : dyesOf(who.oath, role, OATH_BY_ID[who.oath].palette)));
  } else { desc = { kind: 'player', oath: who.oath, cls: who.cls }; gltf = await assets.load(assets.characterUrl(`${who.oath}-${who.cls}`)); b = factory.createGltf(gltf, desc, root); }
  installAnimGraph(b, gltf, { kind: desc.kind, identity: who.folk ?? `${who.oath}-${who.cls}`, role: who.role, quality: 'high', ground: () => 0 });
  let travel = null; b.arsenalHandles = [];
  if (!who.folk && who.weapon !== null) {
    const parts = who.weapon ? [{ id: who.weapon, rarity: who.rarity ?? 0, element: who.element ?? null, stowed: false }] : loadoutParts({ oath: who.oath, cls: who.cls });
    for (const p of parts) b.arsenalHandles.push(await carryArsenal(b, p.id, { lod: 1, actorRoot: root, rarity: p.rarity, element: p.element, stowed: p.stowed }));
  }
  if (who.travel) { // on the stag or under the wing, at `pace` m/s
    const actor = { id: 'rider', root, body: b, oath: who.oath, isSelf: false, speedEst: who.pace ?? 0, glideView: who.travel === 'glide' ? { s: who.pace ?? 12, gamma: who.gamma ?? -.12, bank: who.bank ?? 0 } : null };
    travel = createTravel({ quality: { name: 'high', shadows: true } }, assets); travel.setMode(actor, who.travel);
    const list = new Map([['rider', actor]]); travel.tick = (dt) => travel.update(dt, list); travel.tick(1 / 60);
    if (who.travel === 'ride') for (let i = 0; i < 200 && !root.getObjectByName('Tack'); i++) await new Promise((ok) => setTimeout(ok, 50));
  }
  return { root, b, travel };
}
/** who: { oath, cls, weapon?, rarity?, element? } or { folk, role?, oath }; travel: 'ride'|'glide', pace. shots: [{ clip, at, speed, state, yaw, dist, look, light, opts }] */
export async function row(who, shots, size) {
  await boot(); if (size && (size[0] !== W || size[1] !== H)) { [W, H] = size; r.setSize(W, H); }
  const { root, b, travel } = await body(who), an = b.animator, out = [];
  if (shots.some((s) => s.beat || s.hard)) { await loadBeats(); an.beatsReady(); }
  for (const s of shots) {
    light(s.light); an.setState('loco'); an.speed = s.speed ?? 0; an.forward = 1;
    const step = (t) => { for (let e = 0; e < t - 1e-6; e += 1 / 60) { if (travel?.person) { travel.person(1 / 60, s); continue; } travel?.tick(1 / 60); an.update(1 / 60); tickCarried?.(b, 1 / 60, 1); } };
    if (who.travel) an.setState(who.travel);
    step(1.6); an.hardLanding = s.hard ?? 0; if (s.beat) an.playBeat(s.beat, { mirror: s.mirror }); if (s.state) an.setState(s.state); if (s.clip) an.playAnim(s.clip, s.opts ?? {}); step(s.at ?? .3);
    const give = Math.exp(s.stretch ?? 0); root.scale.set(give ** -.5, give, give ** -.5); // squash.js, held still
    root.updateMatrixWorld(true); const yaw = s.yaw ?? .55, d = s.dist ?? 4.6, look = s.look ?? [0, .95, 0];
    cam.fov = s.fov ?? 28; cam.aspect = W / H; cam.updateProjectionMatrix();
    cam.position.set(look[0] + Math.sin(yaw) * d, look[1] + (s.rise ?? .35), look[2] + Math.cos(yaw) * d); cam.lookAt(...look);
    r.render(scene, cam); out.push(r.domElement.toDataURL('image/jpeg', .88));
  }
  let tris = 0; root.traverseVisible((m) => { if (m.isMesh) tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; });
  travel?.dispose(); b.dispose(); root.removeFromParent(); return { out, tris: Math.round(tris) };
}
/** rows: [{ label, who, shots }]; every row is drawn left to right. */
export async function sheet(rows, { cell = [300, 350], heads = [], jpeg = .8 } = {}) {
  const [w, h] = cell, cols = Math.max(...rows.map((x) => x.shots.length * (x.tiers?.length ?? 1))), cv = document.createElement('canvas'), top = 24; cv.width = cols * w; cv.height = top + rows.length * h;
  const g = cv.getContext('2d'); g.fillStyle = '#10161f'; g.fillRect(0, 0, cv.width, cv.height); g.font = '600 14px system-ui'; g.fillStyle = '#e9d4a6'; heads.forEach((t, i) => g.fillText(t, i * w + 8, 17));
  for (const [j, x] of rows.entries()) {
    let { out, tris } = x.tiers ? { out: [] } : await row(x.who, x.shots, cell);
    for (const who of x.tiers ?? []) { const one = await row(who, x.shots, cell); out.push(...one.out); tris = one.tris; } // one body per cell
    for (const [i, u] of out.entries()) { const im = new Image(); im.src = u; await im.decode(); g.drawImage(im, i * w, top + j * h, w - 2, h - 2); }
    g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillText(`${x.label} · ${tris}`, 8, top + j * h + 17); g.shadowBlur = 0; g.fillStyle = '#e9d4a6';
  }
  return cv.toDataURL('image/jpeg', jpeg);
}
