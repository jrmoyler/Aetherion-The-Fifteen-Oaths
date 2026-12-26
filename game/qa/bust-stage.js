import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AssetLibrary, BodyFactory } from '../src/three/models.js';
import { installAnimGraph } from '../src/three/anim-graph.js';
import { referenceFacesReady } from '../src/three/character/reference-face.js';
import { dressCharacter } from '../src/three/character/dress.js';
import { OATHS } from '@shared/oaths.js';

/** Head and shoulders of the thirty finished heroes, lit like a studio portrait, for tools/art/portraits.mjs. */
const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(768, 768); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(19, 1, .1, 60), pm = new T.PMREMGenerator(r), room = new RoomEnvironment(); scene.environment = pm.fromScene(room, .04).texture; scene.environmentIntensity = .42; room.dispose(); pm.dispose();
const lamp = (color, power, x, y, z) => { const l = new T.DirectionalLight(color, power); l.position.set(x, y, z); scene.add(l, l.target); return l; };
const key = lamp(0xffe6cc, 2.7, -2.6, 2.4, 4), fill = lamp(0xc4d6ff, .75, 3.6, .6, 3.4), rimA = lamp(0xffffff, 3.6, 3, 2.4, -3.6), rimB = lamp(0xffffff, 2.2, -3.4, 1.8, -3);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 14 }); key.shadow.bias = -.0004; key.shadow.normalBias = .006; key.shadow.radius = 3;
const wall = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tint: { value: new T.Color() } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }',
  fragmentShader: `varying vec2 v; uniform vec3 tint; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){ float g=n(v*vec2(3.,2.))*.5+n(v*vec2(7.,4.)+3.)*.3+n(v*vec2(19.,9.))*.2; float d=distance(v,vec2(.56,.62)); vec3 c=mix(vec3(.010,.013,.022),tint*.16+vec3(.018,.02,.026),smoothstep(.75,.05,d)*(.45+g)); gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }` })); wall.frustumCulled = false; wall.renderOrder = -10; scene.add(wall);
const assets = new AssetLibrary({ assetBase: '/assets/' }), factory = new BodyFactory({ quality: { name: 'high' } }); let previous;
window.heroes = OATHS.flatMap((o) => ['ninja', 'sorcerer'].map((c) => `${o.id}-${c}`));
window.shoot = async (id) => {
  const oath = id.slice(0, 7), cls = id.slice(8), url = assets.characterUrl(id), gltf = await assets.load(url), root = new T.Group(); scene.add(root); await referenceFacesReady();
  const body = factory.createGltf(gltf, { kind: 'player', identity: id, oath, cls, noWeapon: true }, root); dressCharacter(body, url, { compact: false }); const graph = installAnimGraph(body, gltf, { kind: 'player', quality: 'high', ground: () => 0 });
  for (let i = 0; i < 24; i++) graph.update(1 / 30); root.updateMatrixWorld(true);
  const head = root.getObjectByName('head') ?? root.getObjectByName('sockethead'), chest = root.getObjectByName('spine2') ?? head, a = head.getWorldPosition(new T.Vector3()), c = chest.getWorldPosition(new T.Vector3());
  // The crown is measured on the skin within a head's width of the skull, so tall horns do not shrink the face.
  let top = a.y; const v = new T.Vector3(); root.traverseVisible((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (Math.hypot(v.x - a.x, v.z - a.z) < .13) top = Math.max(top, v.y); } });
  const skull = Math.min(top - a.y, .36), high = a.y + skull + .07, low = c.y + .07, half = Math.max((high - low) / 2, .225), at = new T.Vector3(a.x * .6 + c.x * .4, high - half, a.z * .7 + c.z * .3), yaw = cls === 'ninja' ? .36 : -.32, far = half / Math.tan(camera.fov * Math.PI / 360) + .1;
  camera.position.set(at.x + Math.sin(yaw) * far, at.y + .05, at.z + Math.cos(yaw) * far); camera.lookAt(at);
  for (const l of [key, fill, rimA, rimB]) { l.userData.offset ??= l.position.clone(); l.position.copy(l.userData.offset).applyAxisAngle(new T.Vector3(0, 1, 0), yaw).add(at); l.target.position.copy(at); }
  const tone = new T.Color(OATHS.find((o) => o.id === oath).palette.glow); wall.material.uniforms.tint.value.copy(tone); rimA.color.copy(tone).lerp(new T.Color('#fff'), .55); rimB.color.copy(tone).lerp(new T.Color('#fff'), .7);
  r.render(scene, camera); r.render(scene, camera); const png = r.domElement.toDataURL('image/png').split(',')[1]; root.removeFromParent(); previous?.dispose(); previous = body; return png;
};
/** The same hero full length on nothing (alpha): the figure on the loading screen. */
window.shootFull = async (id) => {
  const oath = id.slice(0, 7), cls = id.slice(8), url = assets.characterUrl(id), gltf = await assets.load(url), root = new T.Group(); scene.add(root); await referenceFacesReady();
  const body = factory.createGltf(gltf, { kind: 'player', identity: id, oath, cls }, root); dressCharacter(body, url, { compact: false });
  const graph = installAnimGraph(body, gltf, { kind: 'player', identity: id, quality: 'high', ground: () => 0 }); for (let i = 0; i < 40; i++) { graph.update(1 / 30); body.garments?.update(1 / 30, undefined, false); }
  root.rotation.y = cls === 'ninja' ? .3 : -.24; root.updateMatrixWorld(true); root.traverse((n) => { if (n.isMesh) n.castShadow = n.receiveShadow = true; });
  const all = new T.Box3(), one = new T.Box3(); root.traverseVisible((n) => { if (!n.isMesh) return; if (n.isSkinnedMesh) { n.computeBoundingBox(); one.copy(n.boundingBox); } else { n.geometry.boundingBox ?? n.geometry.computeBoundingBox(); one.copy(n.geometry.boundingBox); } all.union(one.applyMatrix4(n.matrixWorld)); });
  const tall = Math.min(all.max.y, 2.9) + .06, at = new T.Vector3((all.min.x + all.max.x) / 2, tall / 2 - .02, 0), old = camera.fov; r.setSize(720, 960, false); r.setClearColor(0, 0); camera.fov = 16; camera.aspect = .75; camera.updateProjectionMatrix();
  camera.position.copy(at).add(new T.Vector3(0, .12, Math.max(tall / 2, (all.max.x - all.min.x) / 1.5) / Math.tan(8 * Math.PI / 180) + .3)); camera.lookAt(at);
  for (const l of [key, fill, rimA, rimB]) { l.userData.offset ??= l.position.clone(); l.position.copy(l.userData.offset).add(at); l.target.position.copy(at); } Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); key.shadow.camera.updateProjectionMatrix();
  const tone = new T.Color(OATHS.find((o) => o.id === oath).palette.glow); rimA.color.copy(tone).lerp(new T.Color('#fff'), .4); rimB.color.copy(tone).lerp(new T.Color('#fff'), .6);
  wall.visible = false; r.render(scene, camera); r.render(scene, camera); const png = r.domElement.toDataURL('image/png').split(',')[1];
  wall.visible = true; Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1 }); key.shadow.camera.updateProjectionMatrix(); r.setSize(768, 768); camera.fov = old; camera.aspect = 1; camera.updateProjectionMatrix(); root.removeFromParent(); previous?.dispose(); previous = body; return png;
};
window.ready = true;
