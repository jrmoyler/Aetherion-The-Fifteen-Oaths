// One district court under a plain sky, for comparing with its atlas plate.
import * as T from 'three';
import { loadCraft, loadCourt } from '../src/three/wardKit.js';
import { buildWard } from '../src/three/wardArchitecture.js';
import { wards } from '../../shared/ward-plan.js';

let kit, renderer;
export async function court({ n, visit = null, at = [0, 6, -21], look = [0, 6, -52], W = 960, H = 600, fov = 58, t = 2, low = false }) {
  kit ??= await loadCraft(low);
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping;
  }
  renderer.setSize(W, H);
  const scene = new T.Scene(), sky = new T.Color('#a9c4dd'); scene.background = sky;
  scene.add(new T.HemisphereLight(0xdfeaff, 0x7a6a55, 1.5));
  const sun = new T.DirectionalLight(0xfff0d8, 3); sun.position.set(-26, 46, 20); sun.target.position.set(0, 0, -46);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  scene.add(sun, sun.target);
  const ground = new T.Mesh(new T.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#7d8a5a', roughness: 1 })); ground.position.y = -.2; ground.receiveShadow = true; scene.add(ground);
  const props = await loadCourt(n, low);
  const work = buildWard(kit, wards[n - 1], null, props);
  work.group.position.set(0, 0, 0); work.group.rotation.y = 0; scene.add(work.group);
  work.update(t, 0, true, visit); work.update(t, 0, true, visit);   // a still clock settles the State at once
  const camera = new T.PerspectiveCamera(fov, W / H, .1, 500); camera.position.set(...at); camera.lookAt(...look);
  renderer.render(scene, camera);
  const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  const data = renderer.domElement.toDataURL('image/jpeg', .86);
  work.dispose(); ground.geometry.dispose(); ground.material.dispose(); sun.shadow.map?.dispose();
  return { data, info };
}
