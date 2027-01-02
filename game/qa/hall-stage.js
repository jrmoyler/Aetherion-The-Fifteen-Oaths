// A dungeon on its own, without the game round it: buildHall under the light it has in play. Driven by hall-stage.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorldLights } from '../src/three/world-lights.js';
import { buildHall, buildPorch } from '../src/three/dungeons/hall.js';
import { indoors, KEY_OFFSET } from '../src/three/dungeons/mood.js';
import { createHazards } from '../src/three/dungeons/hazards.js';
import { buildPlace } from '../src/three/places/hamlet.js';
import { buildStreets, buildYard, buildPost, SHAPES } from '../src/three/town/build.js';
import { hallMaterials, Stage } from '../src/three/dungeons/stage.js';
import { DRESS } from '../src/three/dungeons/dress.js';
import { LOOK } from '../src/three/dungeons/look.js';
import { DUNGEONS, puzzleOf, hallOf, posts } from '@shared/dungeons.js';
let R, hall, scene, L;
export async function open(n, { w = 960, h = 540, low = false, porch = false, place = '', town = '' } = {}) {
  R ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(w, h); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(R.domElement);
  hall?.dispose(); scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#000', .01); scene.background = new THREE.Color('#000'); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
  L = createWorldLights(scene, { name: low ? 'low' : 'high', shadows: !low }); const t = performance.now();
  if (porch || place || town) { hall = town ? display(town, n, low) : place ? buildPlace(place, { low, ground: (x, z) => Math.sin(x * .17) * .5 + Math.sin(z * .13 + 1) * .5 }) : buildPorch(n, DUNGEONS[n - 1].name, { low }); scene.background.set('#9fb6cc'); scene.fog.density = .002; const q = new THREE.PlaneGeometry(90, 90, 60, 60).rotateX(-Math.PI / 2), a = q.attributes.position; if (place) for (let i = 0; i < a.count; i++) a.setY(i, Math.sin(a.getX(i) * .17) * .5 + Math.sin(a.getZ(i) * .13 + 1) * .5); q.computeVertexNormals(); const g = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: '#6f7a58', roughness: 1 })); g.receiveShadow = true; scene.add(g); }
  else { hall = await buildHall(n, { low }); if (puzzleOf(n)) hall.puzzle(puzzleOf(n).start(7)); }
  scene.add(hall.group); if (!porch && !place && !town) indoors(hall.dress, { scene, ...L, renderer: R });
  let tris = 0; hall.group.traverse((o) => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; });
  return { ms: Math.round(performance.now() - t), tris };
}
export function shot({ eye, look, at = -1, fov = 60, out, solved }) {
  const cam = new THREE.PerspectiveCamera(fov, R.domElement.width / R.domElement.height, .1, 400); cam.position.set(...eye); cam.lookAt(...look);
  hall.show?.(at); if (out) hall.out(...out); if (solved) hall.puzzle(solved);
  L.sun.position.set(look[0], 0, look[2]).add(KEY_OFFSET); L.sun.target.position.set(look[0], 0, look[2]); for (const l of scene.children) if (l.shadow) { if (l !== L.sun) { l.position.copy(L.sun.position); l.target?.position.copy(L.sun.target.position); } l.shadow.needsUpdate = true; } scene.updateMatrixWorld(true); // the game asks for its shadows by hand, so the stage must
  R.info.reset?.(); R.render(scene, cam); return { px: R.domElement.toDataURL('image/png').split(',')[1], calls: R.info.render.calls, tris: R.info.render.triangles };
}
/** The hall's own rule part way through gathering, in the room where it is fought with. */
export function danger(n, kind, part = .55) {
  const H = createHazards({ quality: {}, actors: {} }, hall), r = hallOf(n).rooms.find((q) => q.jobs.includes('boss')) ?? hallOf(n).rooms[3], ps = posts(n, r.i);
  const safe = kind === 'cold' || kind === 'charge' || kind === 'tide' ? ps.slice(1).map((p) => [p.x, p.z, kind === 'cold' ? 5 : 3]) : ps.slice(0, 4).map((p) => [p.x, p.z, 2.4]);
  if (kind === 'sham') H.on({ op: 'sham', room: r.i, real: 1, wind: 4 }); else if (kind === 'debt') H.on({ op: 'mark', id: 'x', ms: 4000 }); else if (kind === 'haze') for (const p of ps) H.on({ op: 'pool', x: p.x, z: p.z, r: 3.2, wait: 0, ms: 9000 }); else H.on({ op: 'flood', kind, room: r.i, wind: 4, safe });
  for (let i = 0; i < 20; i++) H.update(4 * part / 20, () => ({ x: r.cx, z: r.cz })); return r.i;
}
/** Out of doors, side by side: 'things' every kind of thing with a door at the end, 'yard', 'post'. */
function display(what, n, low) {
  if (what === 'yard') return buildYard(n, { low }); if (what === 'post') return buildPost(n, 1, { low });
  const D = { ...DRESS[n - 1], ...LOOK[n - 1] }, M = hallMaterials(D, low), k = new Stage(7, low ? .5 : 1, null), names = Object.keys(SHAPES);
  names.forEach((s, i) => { k.at((i % 5 - 2) * 2.9, 0, -Math.floor(i / 5) * 3.6 + 2); SHAPES[s](k, D.c, D); }); k.at();
  const group = k.meshes(M, { name: 'things', shadows: !low }), S = buildStreets(n, { doors: [-4.4, 0, -9, 0, 0, 0, -9, 0, 4.4, 0, -9, 0], things: Array(28).fill(-60) }, [0, 0, 0], { low, materials: M }); group.add(S.group); return { group, dispose() { group.removeFromParent(); } };
}
