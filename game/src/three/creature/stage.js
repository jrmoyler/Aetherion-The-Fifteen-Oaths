// Creature staging for review sheets and stills. Browser only; nothing in the game imports this.
// It stands one creature on a studio floor through the same calls the world makes (dressDenizen, the animation
// graph, then the creature runtime in ./index.js when it exists), so a sheet shows what the game draws.
//
//   node game/qa/creature-stage.mjs            (writes the sheets under docs/upgrades/evidence/connect-and-play/creatures)
//   spec: { id, role?, pose: 'idle'|'strike'|'air'|'roar', move, wind, at, phase, afx, sc, yaw, pet, label, sub,
//     event: 'intro'|'phase'|'down' (seen `at` seconds after it), silhouette: true, zoom }
import { dressCharacter } from '../character/dress.js';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AssetLibrary, BodyFactory } from '../models.js';
import { dressDenizen } from '../denizens.js';
import { enrol } from '@shared/own-bodies.js';
import { CREATURE_BY_ID } from '@shared/creatures.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { installAnimGraph } from '../anim-graph.js';
import { addContactShadow } from '../contactShadow.js';
enrol(CREATURE_BY_ID);

let W = 512, H = 512, floor;
let renderer, scene, camera, assets, factory, kit, runtime, hero, previous;

async function boot(quality) {
  if (renderer) return;
  renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
  scene = new T.Scene(); scene.background = new T.Color('#27313f'); scene.fog = new T.FogExp2('#27313f', .012);
  const pm = new T.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pm.fromScene(room, .035).texture; scene.environmentIntensity = .4; room.dispose(); pm.dispose();
  floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: 0x4a5560, roughness: .86 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const key = new T.DirectionalLight(0xffe4c4, 3), rim = new T.DirectionalLight(0x9fcfff, 3.2);
  key.position.set(-5, 9, 6); rim.position.set(3, 4, -5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -9, right: 9, bottom: -9, top: 9, near: .1, far: 40 }); key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.0004; key.shadow.normalBias = .012;
  scene.add(floor, key, rim, new T.HemisphereLight(0xdbeaff, 0x8a7460, 1.15));
  // A grey figure 1.8 m tall: the hero's height, so a boss reads as a boss.
  hero = new T.Mesh(new T.CapsuleGeometry(.24, 1.32, 4, 10), new T.MeshStandardMaterial({ color: 0x8d949c, roughness: .9 }));
  hero.position.y = .9; hero.castShadow = true; hero.visible = false; scene.add(hero);
  camera = new T.PerspectiveCamera(24, W / H, .1, 200);
  assets = new AssetLibrary({ assetBase: '/assets/' }); factory = new BodyFactory({ quality: { name: quality } });
  kit = await assets.load('/assets/denizens.glb');
  // The creature runtime does not exist at the baseline the "before" sheets are taken from.
  const entry = './index.js';
  runtime = await import(/* @vite-ignore */ entry).catch(() => null);
}

export const hasRuntime = async () => { await boot('high'); return !!runtime; };

/** Render one spec; resolves to a JPEG data URL plus what was measured. */
export async function tile(spec, quality = 'high', size2 = 512) {
  await boot(quality);
  if (size2 !== W) { W = H = size2; renderer.setSize(W, H); }
  const base = CREATURE_BY_ID[spec.id];
  if (!base && !spec.pet) throw new Error('Unknown creature ' + spec.id);
  let creature = base && spec.role && spec.role !== base.role ? { ...base, role: spec.role, scale: spec.role === 'boss' ? base.scale : undefined } : base;
  if (creature && spec.oathDress) creature = { ...creature, id: creature.id + ':' + spec.oathDress, oath: spec.oathDress, tint: { ...creature.tint, glow: OATH_BY_ID[spec.oathDress].palette.glow, accent: OATH_BY_ID[spec.oathDress].palette.secondary } };
  let desc = { kind: 'mob', identity: spec.id, model: spec.id, oath: creature?.oath ?? spec.oath, creature };
  let arch = creature?.archetype;
  if (spec.pet) {
    const pet = runtime?.petBody?.(spec.pet, spec.oath ?? 'oath-01');
    if (!pet) throw new Error('No pet body for ' + spec.pet);
    creature = pet.creature; arch = pet.creature.archetype; desc = { kind: 'mob', identity: spec.pet, model: spec.pet, oath: pet.creature.oath, creature };
  }
  const url = await assets.creatureUrl(arch, desc.oath, creature?.id);
  const gltf = await assets.load(url);
  const root = new T.Group(); scene.add(root);
  const sc = (creature.scale ?? 1) * (spec.sc ?? 1); root.scale.setScalar(sc);
  const body = factory.createGltf(gltf, desc, root);
  if (creature.person) dressCharacter(body, url, { compact: quality === 'low', local: false, wet: { value: 0 } });
  dressDenizen(body, desc, kit, { value: 0 }, quality === 'low');
  const graph = installAnimGraph(body, gltf, { kind: 'mob', creature, quality, ground: () => 0 });
  const actor = { name: spec.warden ? 'Rift Warden' : spec.herald ? 'Herald of the Oath' : creature.name, sc: spec.sc != null ? sc : undefined, id: 'stage', kind: 'mob', root, body, creature, oath: desc.oath, model: desc.model, alive: true, visible: true, fade: 1, dist: 6, rank: 0,
    position: root.position, radius: body.radius, state: {}, element: spec.element, air: spec.pose === 'air', afx: spec.afx, own: spec.pet ? 'owner' : undefined, role: spec.pet ? 'pet' : creature.role };
  const env = { quality: { name: quality, shadows: true }, groundAt: () => 0, scene, bus: { emit() {}, on() { return () => {}; } }, stage: true, linkPartner: () => ({ root: { position: new T.Vector3(root.position.x + 2.6, 0, root.position.z + .6), scale: root.scale } }) };
  if (runtime && !spec.before) await runtime.adoptBody?.(actor, env, { url });
  const contact = addContactShadow(actor, creature.radius ?? .55, true);
  let now = 0;
  const step = (dt) => { now += dt; runtime && !spec.before && runtime.creatureFrame?.(actor, dt, now, env); graph.update(dt); };
  for (let i = 0; i < 20; i++) step(1 / 30);
  if (spec.phase && runtime && !spec.before) { runtime.bossEvent?.(actor, { op: 'phase', phase: spec.phase, phases: 3 }, env, now); for (let i = 0; i < 60; i++) step(1 / 30); }
  if (spec.pose === 'air') { root.position.y = spec.height ?? 5; for (let i = 0; i < 45; i++) { graph.speed = 0; step(1 / 30); } }
  if (spec.pose === 'roar') { runtime && !spec.before ? runtime.bossEvent?.(actor, { op: 'intro' }, env, now) : graph.playAnim('roar'); for (let i = 0; i < 24; i++) step(1 / 30); }
  if (spec.pose === 'strike') {
    const ev = { type: 'cast', move: spec.move ?? 'claw', wind: spec.wind ?? .8, castTime: spec.wind ?? .8 };
    if (runtime && !spec.before) runtime.beginStrike?.(actor, ev, now, env); else graph.playAnim('attack');
    const until = spec.at ?? ev.wind; for (let t = 0; t < until; t += 1 / 60) step(1 / 60);
  }
  if (spec.event && runtime) {
    if (spec.event === 'down') { actor.alive = false; graph.playAnim('death'); }
    runtime.bossEvent?.(actor, { op: spec.event, phase: spec.to ?? 2, phases: 3 }, env, now);
    for (let t = 0; t < (spec.at ?? 1); t += 1 / 30) step(1 / 30);
  }
  root.updateMatrixWorld(true);
  contact.update(() => 0, () => -Infinity, now, 1);
  // Frame on what is drawn.
  const box = new T.Box3(), v = new T.Vector3(); let tris = 0, draws = 0;
  root.traverseVisible((m) => {
    if (!m.isMesh || m.userData.noFrame) return;
    draws++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
    const p = m.geometry.attributes.position, n = Math.max(1, Math.floor(p.count / 1500));
    for (let i = 0; i < p.count; i += n) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (Number.isFinite(v.x + v.y + v.z)) box.expandByPoint(v); }
  });
  const size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
  hero.visible = !!spec.hero; if (spec.hero) { hero.position.set(box.max.x + .7, .9, box.max.z * .2); box.expandByPoint(new T.Vector3(hero.position.x + .3, 1.8, hero.position.z)); box.getSize(size); box.getCenter(mid); }
  if (spec.pose === 'air') { box.expandByPoint(new T.Vector3(mid.x, 0, mid.z)); box.getSize(size); box.getCenter(mid); }
  const long = ['hound', 'boar', 'stag', 'raptor', 'drake', 'serpent', 'spider'].includes(arch);
  const yaw = spec.yaw ?? (long ? .95 : .42), reach = Math.max(size.y, Math.hypot(size.x, size.z) * .8) * .5 / Math.tan(T.MathUtils.degToRad(12)) * (spec.zoom ?? 1.12);
  camera.position.set(mid.x + Math.sin(yaw) * reach, mid.y + reach * .16, mid.z + Math.cos(yaw) * reach); camera.lookAt(mid);
  // `far`: what a player sees that many metres away, a 250 px crop of a 1080-line view at the game's 55 degrees.
  if (spec.far) { camera.position.set(Math.sin(yaw) * spec.far, 4, Math.cos(yaw) * spec.far); camera.lookAt(mid); }
  camera.fov = spec.far ? 2 * T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(27.5)) * 250 / 1080)) : 24; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  renderer.render(scene, camera);
  const data = spec.silhouette ? silhouette() : renderer.domElement.toDataURL('image/jpeg', .9);
  const info = { id: spec.id, tris: Math.round(tris), draws, height: +size.y.toFixed(2), finite: Number.isFinite(size.x + size.y + size.z), extra: actor.kitStats ?? null };
  contact.dispose(); runtime?.releaseBody?.(actor); root.removeFromParent();
  previous?.dispose(); previous = body;
  return { data, info };
}

/** The outline alone: what covers both a black and a white backdrop is the creature. */
function silhouette() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }), bg = scene.background, fog = scene.fog, shots = [];
  floor.visible = false; scene.fog = null;
  for (const c of ['#000000', '#ffffff']) { scene.background = new T.Color(c); renderer.render(scene, camera); g.drawImage(renderer.domElement, 0, 0); shots.push(g.getImageData(0, 0, W, H)); }
  floor.visible = true; scene.background = bg; scene.fog = fog;
  const [a, b] = shots; for (let i = 0; i < a.data.length; i += 4) { const k = Math.abs(a.data[i + 1] - b.data[i + 1]); a.data[i] = a.data[i + 1] = a.data[i + 2] = 20 + k * .85; a.data[i + 3] = 255; }
  g.putImageData(a, 0, 0); return cv.toDataURL('image/jpeg', .9);
}

/** Compose tiles into one labelled sheet. `specs` may carry label/sub; `cols` tiles per row. */
export async function sheet(specs, { cols = 4, cell = 320, title = '', quality = 'high', jpeg = .8 } = {}) {
  const tiles = []; for (const s of specs) tiles.push(await tile(s, quality, Math.max(512, cell)));
  const canvas = document.createElement('canvas'), head = title ? 44 : 0, row = cell + 46;
  canvas.width = cols * cell; canvas.height = head + Math.ceil(specs.length / cols) * row;
  const g = canvas.getContext('2d'); g.fillStyle = '#10161f'; g.fillRect(0, 0, canvas.width, canvas.height); g.textAlign = 'center';
  if (title) { g.font = '600 20px system-ui'; g.fillStyle = '#e9d4a6'; g.fillText(title, canvas.width / 2, 29); }
  for (const [i, t] of tiles.entries()) {
    const x = i % cols * cell, y = head + Math.floor(i / cols) * row, img = new Image(); img.src = t.data; await img.decode();
    g.drawImage(img, x + 1, y, cell - 2, cell);
    g.font = '600 15px system-ui'; g.fillStyle = '#fffaf0'; g.fillText(specs[i].label ?? specs[i].id, x + cell / 2, y + cell + 19);
    g.font = '12px monospace'; g.fillStyle = '#9fb0c4'; g.fillText(specs[i].sub ?? `${t.info.tris} tris · ${t.info.draws} draws · ${t.info.height} m`, x + cell / 2, y + cell + 37);
  }
  return { data: canvas.toDataURL('image/jpeg', jpeg), info: tiles.map((t) => t.info) };
}

export const oathName = (id) => OATH_BY_ID[id]?.name ?? id;
