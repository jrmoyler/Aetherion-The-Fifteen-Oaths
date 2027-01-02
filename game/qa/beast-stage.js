// Beasts on a studio floor, through the same body and coat the world draws them with. See beast-stage.mjs.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createBeastBody } from '/src/three/beasts/body.js';

let r, scene, cam, man; const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), had = new Map();
function boot(w, h) {
  if (!r) {
    r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    scene = new T.Scene(); scene.background = new T.Color('#8b97a3'); const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .035).texture; scene.environmentIntensity = .45;
    const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x77806e, roughness: .95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    const key = new T.DirectionalLight(0xffe9cf, 3), rim = new T.DirectionalLight(0xa9cdff, 1.6); key.position.set(-4, 7, 5); rim.position.set(4, 4, -5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: .1, far: 20 }); key.shadow.normalBias = .01;
    scene.add(floor, key, rim, new T.HemisphereLight(0xdbeaff, 0x8a7a60, .9)); cam = new T.PerspectiveCamera(24, 1, .05, 100);
    man = new T.Group(); const grey = new T.MeshStandardMaterial({ color: 0x9aa0a8, roughness: .9 }), put = (g, y, x = 0) => { const m = new T.Mesh(g, grey); m.position.set(x, y, 0); man.add(m); }; put(new T.CapsuleGeometry(.17, .46, 4, 10), 1.2); put(new T.SphereGeometry(.12, 12, 9), 1.68); put(new T.CapsuleGeometry(.075, .75, 4, 8), .45, .1); put(new T.CapsuleGeometry(.075, .75, 4, 8), .45, -.1); scene.add(man);
  }
  r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
}
const load = async (id) => had.get(id) ?? (had.set(id, await loader.loadAsync(`/assets/creatures/beasts/${id}.glb?${Date.now()}`)), had.get(id));
/** shots: [{id, act, at, speed, yaw, far, man, soar}] -> one JPEG sheet. */
export async function sheet(shots, { cols = 4, cell = 300, rate = .8 } = {}) {
  boot(cell, cell); const rows = Math.ceil(shots.length / cols), c = document.createElement('canvas'); c.width = cols * cell; c.height = rows * cell; const g = c.getContext('2d'); const info = [];
  for (const [i, s] of shots.entries()) {
    const gltf = await load(s.id), pen = new T.Group(); scene.add(pen); const b = createBeastBody(gltf, pen, { low: s.low }); if (s.far) b.setFar(true);
    const fast = s.act === 'run' ? b.info.run : s.act === 'walk' ? b.info.walk : 0; b.animator.speed = s.speed ?? fast; b.animator.setState(s.act ?? 'idle'); if (s.act === 'soar') b.animator.soar = 1;
    for (let k = 0; k < 40; k++) b.animator.update(1 / 20); b.animator.update(s.at ?? .01); pen.updateMatrixWorld(true);
    const box = new T.Box3(), v = new T.Vector3(); const m = s.far ? b.meshes[1] : b.meshes[0]; m.skeleton.update(); for (let k = 0; k < m.geometry.attributes.position.count; k += 5) { m.getVertexPosition(k, v); box.expandByPoint(v.applyMatrix4(m.matrixWorld)); }
    const mid = box.getCenter(new T.Vector3()), R = box.getSize(new T.Vector3()).length() / 2, yaw = s.yaw ?? .9, d = (s.zoom ?? 1) * R / Math.tan(.2094) * 1.02; man.visible = !!s.man; if (s.man) man.position.set(Math.cos(yaw) * -(R * .9 + .2), 0, Math.sin(yaw) * (R * .9 + .2));
    if (s.head) { b.sockets.head.getWorldPosition(mid); } cam.position.set(mid.x + Math.sin(yaw) * d, mid.y + d * (s.up ?? .22), mid.z + Math.cos(yaw) * d); cam.lookAt(mid); r.render(scene, cam);
    const x = i % cols * cell, y = Math.floor(i / cols) * cell; g.drawImage(r.domElement, x, y); g.fillStyle = '#10151c'; g.font = '13px sans-serif'; g.fillText(`${s.id} ${s.act ?? 'idle'}${s.far ? ' far' : ''}  ${box.max.y.toFixed(2)} m`, x + 8, y + 16);
    info.push({ id: s.id, low: +box.min.y.toFixed(3), top: +box.max.y.toFixed(3), walk: +b.info.walk.toFixed(2), run: +b.info.run.toFixed(2) }); b.dispose(); scene.remove(pen);
  }
  return { data: c.toDataURL('image/jpeg', rate), info };
}
