// Dev/QA stage for the animation runtime (not loaded by the game). Load it from any dev page:
//   const s = await (await import('/src/three/anim-stage.js')).createAnimStage({ id: 'oath-04-ninja', slope: 0.2 });
//   s.step({ speed: 6, frames: 20 }); s.play('attack_2'); s.step({ frames: 4 }); s.render('side');
// Poses are stepped deterministically (fixed dt), so screenshots do not depend on the frame rate.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel, BodyFactory } from './models.js';
import { installAnimGraph } from './anim-graph.js';
import { setTravelDirection } from './character/locomotion.js';

export async function createAnimStage({ id = 'oath-04-ninja', creature = null, slope = 0, quality = 'high', width = 900, height = 900 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  canvas.style.cssText = 'position:fixed;inset:0;z-index:99999;width:' + width + 'px;height:' + height + 'px';
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d6670');
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight('#d5e8ff', '#574a38', 1.1));
  const sun = new THREE.DirectionalLight('#fff0ce', 2.4); sun.position.set(-2, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
  // Ground: a ramp rising along +X (across the hero's stance) so foot IK has something to do.
  const ground = (x) => (Math.abs(x) < 4 ? slope * x : slope * 4 * Math.sign(x));
  const geo = new THREE.PlaneGeometry(8, 8, 32, 32); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i)));
  geo.computeVertexNormals();
  const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8a8272', roughness: 0.9 })); floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(8, 16, '#3a3a3a', '#555'); grid.position.y = 0.002; if (!slope) scene.add(grid);
  const actorRoot = new THREE.Group(); scene.add(actorRoot);
  const url = creature ? `./assets/creatures/${creature}.glb` : `./assets/characters/${id}.glb`;
  const gltf = await loadModel(url);
  const factory = new BodyFactory({ quality: { name: quality } });
  const body = factory.createGltf(gltf, { kind: creature ? 'mob' : 'p', oath: id.slice(0, 7), cls: id.slice(8) }, actorRoot);
  const graph = installAnimGraph(body, gltf, { kind: creature ? 'mob' : 'player', quality, identity: creature ? undefined : id, ground: (x, z) => ground(x, z) });
  graph.baseY = ground(0);
  actorRoot.position.y = ground(0);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.08), new THREE.MeshBasicMaterial({ color: '#ff5a3c' })); marker.visible = false; scene.add(marker);
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.05, 100);
  const views = { side: [4.6, 1.2, 0.3], front: [0, 1.1, 4.7], three: [2.6, 1.5, 3.9], back: [-1.2, 1.3, -4.6], low: [3.0, 0.45, 2.2] };
  const api = {
    graph, body, scene, renderer, camera, marker,
    step({ speed, forward = 1, lateral = 0, yawVel = 0, frames = 1, dt = 1 / 30 } = {}) {
      if (speed != null) { graph.speed = speed; setTravelDirection(graph, lateral, forward, 0); }
      graph.yawVel = yawVel;
      for (let i = 0; i < frames; i++) graph.update(dt);
      return api;
    },
    play(name, opts) { graph.playAnim(name, opts); return api; },
    state(name) { graph.setState(name); return api; },
    look(x, y, z) { marker.position.set(x, y, z); marker.visible = true; graph.lookAt = marker.position; return api; },
    react(lx, lz, k) { graph.react(lx, lz, k); return api; },
    render(view = 'three', target = [0, 0.95, 0]) {
      camera.position.set(...(views[view] ?? view)); camera.lookAt(...target);
      renderer.render(scene, camera); return api;
    },
    feet() {
      actorRoot.updateMatrixWorld(true);
      const out = {};
      for (const s of ['L', 'R']) { const f = graph.rig.legs[s]?.foot; if (!f) continue; const p = f.getWorldPosition(new THREE.Vector3()); out[s] = { x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(4), ground: +ground(p.x).toFixed(3) }; }
      return out;
    },
  };
  return api;
}
