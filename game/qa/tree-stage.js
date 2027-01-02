// A line-up of species under a plain sky, for judging trees one by one.
import * as THREE from 'three';
import { createForest } from '../src/three/flora/forest.js';
import { paintingLeaves } from '../src/three/flora/leaf-atlas.js';
import { vegetationMotion } from '../src/three/realmVegetation.js';
import { createWorldLights } from '../src/three/world-lights.js';
import { TIERS } from '../src/core/quality.js';
export async function lineup({ keys, W = 1600, H = 900, spacing = 14, distance = 26, height = 2.2, fov = 45, look = 6, sun = [-90, 120, 75], turn = 0, tier = 'high', back = 0, overdraw = false, time = 0, wind: blowing = true }) {
  const quality = { ...TIERS[tier] }, renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9c4dd'); scene.fog = new THREE.FogExp2('#a9c4dd', .0015);
  const camera = new THREE.PerspectiveCamera(fov, W / H, .1, 3000), lights = createWorldLights(scene, quality); lights.hemi.intensity = 1.1;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5d6a3c', roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
  const wind = { time: { value: time } }, motion = vegetationMotion(wind), forest = createForest({ scene, renderer, quality }, motion); motion.update({ x: 0, y: 0, z: 0 }, !blowing);
  forest.plant(keys.map((key, i) => { const sp = forest.species(key); return { key, x: (i - (keys.length - 1) / 2) * spacing, y: 0, z: -back * i, height: sp.form.H, turn: turn + i }; }));
  camera.position.set(0, height, distance); camera.lookAt(0, look, 0); camera.updateMatrixWorld(); forest.view(camera.position);
  lights.track(new THREE.Vector3(0, 0, distance * .5), new THREE.Vector3(...sun), camera); scene.updateMatrixWorld(); renderer.render(scene, camera);
  // Trees are dealt to the shadow maps from where the light stood a frame ago.
  forest.view(camera.position, camera, lights); lights.invalidate(); lights.track(new THREE.Vector3(0, 0, distance * .5), new THREE.Vector3(...sun), camera, 1e9); renderer.render(scene, camera);
  const tris = renderer.info.render.triangles, picture = renderer.domElement.toDataURL('image/png');
  console.log(JSON.stringify(forest.stats()), tris, overdraw ? layers() : ''); return picture;
  /** Every leaf drawn as one step of grey, added up: mean layers over the pixels any leaf card touched, cut-outs included. */
  function layers() {
    
    const target = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), black = new THREE.Scene(), px = new Uint8Array(W * H * 4); black.background = new THREE.Color(0);
    forest.root.traverse((m) => { if (m.isInstancedMesh && m.count && /leaf/.test(m.name) && !/shadow/.test(m.name)) { const c = new THREE.InstancedMesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x010101, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), m.count); c.instanceMatrix = m.instanceMatrix; c.frustumCulled = false; black.add(c); } });
    target.texture.colorSpace = THREE.NoColorSpace; for (const c of black.children) c.material.color.setRGB(1 / 255, 1 / 255, 1 / 255, THREE.LinearSRGBColorSpace);
    renderer.setRenderTarget(target); renderer.render(black, camera); renderer.readRenderTargetPixels(target, 0, 0, W, H, px); renderer.setRenderTarget(null);
    let sum = 0, n = 0, most = 0; for (let i = 0; i < px.length; i += 4) if (px[i]) { sum += px[i]; n++; most = Math.max(most, px[i]); } return `cards ${(sum / n).toFixed(1)} deep over ${n} px, most ${most}`;
  }
}
/** The painted leaf sheets side by side on a plain ground, with the share of each card its leaves cover. */
export async function sheet({ kinds, size = 384 }) {
  const c = document.createElement('canvas'), across = Math.min(5, kinds.length); c.width = across * size; c.height = Math.ceil(kinds.length / across) * size; const g = c.getContext('2d'); g.fillStyle = '#8fa6b8'; g.fillRect(0, 0, c.width, c.height);
  for (const [i, kind] of kinds.entries()) {
    let step; const work = paintingLeaves(kind); while (!(step = work.next()).done); const { data, width } = step.value.map.image, one = document.createElement('canvas'); one.width = one.height = width; const image = new ImageData(width, width); let cover = 0;
    for (let y = 0; y < width; y++) image.data.set(data.subarray((width - 1 - y) * width * 4, (width - y) * width * 4), y * width * 4); for (let k = 3; k < data.length; k += 4) if (data[k] > 110) cover++;
    one.getContext('2d').putImageData(image, 0, 0); g.drawImage(one, i % across * size, Math.floor(i / across) * size, size, size); console.log(kind, `${(cover / (width * width) * 100).toFixed(0)}% covered`);
  }
  return c.toDataURL('image/png');
}
