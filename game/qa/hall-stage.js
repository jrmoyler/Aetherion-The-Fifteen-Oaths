// A dungeon on its own, without the game round it: buildHall under the light it has in play. Driven by hall-stage.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorldLights } from '../src/three/world-lights.js';
import { buildHall, buildPorch } from '../src/three/dungeons/hall.js';
import { indoors, KEY_OFFSET } from '../src/three/dungeons/mood.js';
import { DUNGEONS, puzzleOf } from '@shared/dungeons.js';
let R, hall, scene, L;
export async function open(n, { w = 960, h = 540, low = false, porch = false } = {}) {
  R ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(w, h); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(R.domElement);
  hall?.dispose(); scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#000', .01); scene.background = new THREE.Color('#000'); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
  L = createWorldLights(scene, { name: low ? 'low' : 'high', shadows: !low }); const t = performance.now();
  if (porch) { hall = buildPorch(n, DUNGEONS[n - 1].name, { low }); scene.background.set('#9fb6cc'); scene.fog.density = .002; const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6f7a58', roughness: 1 })); g.receiveShadow = true; scene.add(g); }
  else { hall = await buildHall(n, { low }); hall.puzzle(puzzleOf(n).start(7)); }
  scene.add(hall.group); if (!porch) indoors(hall.dress, { scene, ...L, renderer: R });
  let tris = 0; hall.group.traverse((o) => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; });
  return { ms: Math.round(performance.now() - t), tris };
}
export function shot({ eye, look, at = -1, fov = 60, out, solved }) {
  const cam = new THREE.PerspectiveCamera(fov, R.domElement.width / R.domElement.height, .1, 400); cam.position.set(...eye); cam.lookAt(...look);
  hall.show?.(at); if (out) hall.out(...out); if (solved) hall.puzzle(solved);
  L.sun.position.set(look[0], 0, look[2]).add(KEY_OFFSET); L.sun.target.position.set(look[0], 0, look[2]); scene.updateMatrixWorld(true);
  R.info.reset?.(); R.render(scene, cam); return { px: R.domElement.toDataURL('image/png').split(',')[1], calls: R.info.render.calls, tris: R.info.render.triangles };
}
