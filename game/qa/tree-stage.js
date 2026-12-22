// A line-up of species under a plain sky, for judging trees one by one.
import * as THREE from 'three';
import { createForest } from '../src/three/flora/forest.js';
import { vegetationMotion } from '../src/three/realmVegetation.js';
import { createWorldLights } from '../src/three/world-lights.js';
import { TIERS } from '../src/core/quality.js';
export async function lineup({ keys, W = 1600, H = 900, spacing = 14, distance = 26, height = 2.2, fov = 45, look = 6, sun = [-90, 120, 75], turn = 0 }) {
  const quality = { ...TIERS.high }, renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9c4dd'); scene.fog = new THREE.FogExp2('#a9c4dd', .0015);
  const camera = new THREE.PerspectiveCamera(fov, W / H, .1, 3000), lights = createWorldLights(scene, quality); lights.hemi.intensity = 1.1;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5d6a3c', roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
  const wind = { time: { value: 0 } }, forest = createForest({ scene, renderer, quality }, vegetationMotion(wind));
  forest.plant(keys.map((key, i) => { const sp = forest.species(key); return { key, x: (i - (keys.length - 1) / 2) * spacing, y: 0, z: 0, height: sp.form.H, turn: turn + i }; }));
  camera.position.set(0, height, distance); camera.lookAt(0, look, 0); camera.updateMatrixWorld(); forest.view(camera.position);
  lights.track(new THREE.Vector3(0, 0, distance * .5), new THREE.Vector3(...sun), camera); scene.updateMatrixWorld(); renderer.render(scene, camera);
  console.log(JSON.stringify(forest.stats()), renderer.info.render.triangles); return renderer.domElement.toDataURL('image/png');
}
