// The showcase set: production heroes, creatures, townsfolk, spells and finishing chain in front of a realm plate
// (qa/showcase-plates.js), advanced only in fixed steps. Nothing here is a stand-in for shipped art, and nothing reads
// the wall clock, so frame N of a shot is the same picture whoever renders it and wherever a job starts.
//
// Everything is staged in one frame: the subject at the origin facing +Z, the lens on the +Z side, and `turn` spins the
// realm round them to choose the view behind.
import * as THREE from 'three';
import { TIERS } from '../src/core/quality.js';
import { Bus } from '../src/core/bus.js';
import { loadModel, BodyFactory } from '../src/three/models.js';
import { installAnimGraph } from '../src/three/anim-graph.js';
import { setTravelDirection } from '../src/three/character/locomotion.js';
import { referenceFacesReady } from '../src/three/character/reference-face.js';
import { Actor } from '../src/three/actor.js';
import { applyReaction } from '../src/three/juice-react.js';
import { addContactShadow } from '../src/three/contactShadow.js';
import { dressDenizen } from '../src/three/denizens.js';
import { createPostprocessing } from '../src/three/postprocessing.js';
import { ABILITY_BY_ID } from '@shared/abilities.js';
import { CREATURE_BY_ID } from '@shared/creatures.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { castRole, castTrade, dyesOf } from '../src/three/townsfolk/cast.js';
import { dyeCloth } from '../src/three/townsfolk/dye.js';
import { makePerson } from '../src/three/townsfolk/person.js';

export const DT = 1 / 30;
const REACH = 40, rad = Math.PI / 180;
const v3 = (a) => new THREE.Vector3(...a);
// Painted faces and other textures go on loading after a body is built. No frame is taken until the last one is in.
let loading = false; Object.assign(THREE.DefaultLoadingManager, { onStart: () => { loading = true; }, onLoad: () => { loading = false; } });
const settled = async () => { do { await referenceFacesReady(); await new Promise((r) => setTimeout(r, 60)); } while (loading); };

// ------------------------------------------------------------------ realm
const LOOKUP = `const float TAU = 6.2831853;
vec3 lit(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)) * 2.; }
vec3 vista(sampler2D map, vec3 d){ return lit(textureLod(map, vec2(atan(d.x, d.z) / TAU + .5, asin(clamp(normalize(d).y, -1., 1.)) / 3.1415927 + .5), 0.).rgb); }`;
/** Pack the six faces into one softened panorama: the lens is focused on the hero, the realm falls out of focus. */
function panorama(renderer, faces, blur, width) {
  const target = new THREE.WebGLRenderTarget(width, width / 2, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.RepeatWrapping });
  const material = new THREE.ShaderMaterial({ toneMapped: false, depthTest: false, uniforms: { blur: { value: blur * rad }, ...Object.fromEntries(faces.map((t, i) => [`f${i}`, { value: t }])) },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv; uniform float blur; uniform sampler2D f0,f1,f2,f3,f4,f5;
      vec3 one(vec3 d){ vec3 a = abs(d); vec3 c; // the six cameras of showcase-plates.js, undone
        if (a.x >= a.y && a.x >= a.z) c = d.x > 0. ? texture2D(f0, vec2(d.z, d.y) / a.x * .5 + .5).rgb : texture2D(f1, vec2(-d.z, d.y) / a.x * .5 + .5).rgb;
        else if (a.y >= a.z) c = d.y > 0. ? texture2D(f2, vec2(-d.x, -d.z) / a.y * .5 + .5).rgb : texture2D(f3, vec2(-d.x, d.z) / a.y * .5 + .5).rgb;
        else c = d.z > 0. ? texture2D(f4, vec2(-d.x, d.y) / a.z * .5 + .5).rgb : texture2D(f5, vec2(d.x, d.y) / a.z * .5 + .5).rgb;
        return c * c; }
      void main(){ float u = (vUv.x - .5) * 6.2831853, v = (vUv.y - .5) * 3.1415927; vec3 d = vec3(sin(u) * cos(v), sin(v), cos(u) * cos(v));
        vec3 s = normalize(cross(vec3(0., 1., .0001), d)), t = cross(d, s), sum = vec3(0.); float w = 0.;
        for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + .5) / 40.) * blur, a = float(i) * 2.399963; vec3 c = one(d + (s * cos(a) + t * sin(a)) * r); float k = 1. + 1.5 * c.g * c.g; sum += c * k; w += k; }
        gl_FragColor = vec4(sqrt(sum / w), 1.); }` });
  // A second, smaller pass over the first dissolves the pattern of the forty samples.
  const again = new THREE.ShaderMaterial({ toneMapped: false, depthTest: false, uniforms: { blur: { value: blur * rad * .45 }, map: { value: target.texture } }, vertexShader: material.vertexShader,
    fragmentShader: `varying vec2 vUv; uniform float blur; uniform sampler2D map; void main(){ float c = max(.05, cos((vUv.y - .5) * 3.1415927)); vec3 sum = vec3(0.);
      for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + .5) / 24.) * blur, a = float(i) * 2.399963; vec3 s = textureLod(map, vUv + vec2(cos(a) / (6.2831853 * c), sin(a) / 3.1415927) * r, 0.).rgb; sum += s * s; } gl_FragColor = vec4(sqrt(sum / 24.), 1.); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), out = target.clone(), set = new THREE.Scene().add(quad), eye = new THREE.Camera(); quad.frustumCulled = false;
  renderer.setRenderTarget(target); renderer.render(set, eye); quad.material = again; renderer.setRenderTarget(out); renderer.render(set, eye); renderer.setRenderTarget(null);
  target.dispose(); material.dispose(); again.dispose(); quad.geometry.dispose(); return out.texture;
}
const image = (url) => new THREE.TextureLoader().loadAsync(url).then((t) => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });

export async function createShowcase({ width = 1920, height = 1080, ss = 1, tier = 'high', msaa = 4, ao = true, plates = '/showcase/plates' } = {}) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
  const quality = { ...TIERS[tier], msaa, ssao: ao };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, width / height, .1, 200);
  const post = createPostprocessing(renderer, scene, camera, quality);
  renderer.setPixelRatio(1); renderer.setSize(width * ss, height * ss, false); post.resize(width * ss, height * ss, 1);
  // ---- light: one soft-edged key, a rim in the Oath's colour, the realm itself as fill
  const key = new THREE.DirectionalLight('#fff0da', 3), rim = new THREE.DirectionalLight('#cfe0ff', 1.6), hemi = new THREE.HemisphereLight('#cfdcf0', '#5c5040', .5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0003; key.shadow.normalBias = .02; key.shadow.radius = 3;
  scene.add(key, key.target, rim, rim.target, hemi);
  const uniforms = { vistaMap: { value: null }, planMap: { value: null }, turn: { value: new THREE.Matrix3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, focus: { value: new THREE.Vector3(0, 0, 0) }, sharp: { value: new THREE.Vector2(3, 7) }, bright: { value: 1 }, cap: { value: 1 }, eye: { value: 1.5 }, plan: { value: 9 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(REACH, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: true, uniforms,
    vertexShader: 'varying vec3 at; void main(){ at=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(at,1.); }',
    fragmentShader: `${LOOKUP} varying vec3 at; uniform sampler2D vistaMap; uniform mat3 turn; uniform float bright, eye; void main(){ if (at.y < -.02) discard; gl_FragColor=vec4(vista(vistaMap, turn*(at-vec3(0.,eye,0.)))*bright,1.); }` }));
  // The paving is really lit and really shaded, with its albedo solved so that the set's own light returns the plate.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(REACH, 96).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  floor.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LOOKUP} varying vec3 at; uniform sampler2D vistaMap, planMap; uniform mat3 turn; uniform vec3 gain, focus; uniform vec2 sharp; uniform float eye, plan, bright, cap;`)
      .replace('#include <map_fragment>', `vec3 p = turn * at; vec3 far = vista(vistaMap, p - vec3(0., eye, 0.)); vec2 puv = vec2(p.x, -p.z) / plan * .5 + .5;
        float close = (1. - smoothstep(sharp.x, sharp.y, distance(at.xz, focus.xz))) * (1. - smoothstep(.86, 1., max(abs(p.x), abs(p.z)) / plan));
        if (close > 0.) far = mix(far, lit(texture2D(planMap, puv).rgb), close); far *= min(1., cap / max(1e-4, dot(far, vec3(.2126, .7152, .0722)))); // the plate's own sun glint would sit in the wrong place
        diffuseColor.rgb = far * gain * bright;`); };
  floor.receiveShadow = true; scene.add(dome, floor);

  const ctx = { scene, camera, renderer, canvas, quality, bus: new Bus(), updates: [], params: new URLSearchParams(), render: { sceneDepth: post.depthTexture }, actors: { entities: new Map(), player: null, get: (id) => ctx.actors.entities.get(id), forEach: (fn) => ctx.actors.entities.forEach(fn) },
    addUpdate(fn) { ctx.updates.push(fn); return () => { ctx.updates = ctx.updates.filter((f) => f !== fn); }; } };
  const factory = new BodyFactory({ quality: { name: tier } }), cast = [], tickers = [];
  const api = { THREE, ctx, renderer, scene, camera, post, key, rim, hemi, uniforms, cast, time: 0, width, height };

  /** Stand the set in a realm. key/rim: [azimuth, elevation] in degrees from the lens axis, + is camera right. */
  api.realm = async (name, { turn = 0, blur = .55, light = {}, bright = 1, wide = 4096 } = {}) => {
    const reply = await fetch(`${plates}/${name}.json`); if (!reply.ok) throw new Error(`No realm plate ${name}: run node qa/showcase-plates.mjs --only ${name} first`); const meta = await reply.json();
    const maps = await Promise.all([0, 1, 2, 3, 4, 5, 'plan'].map((f) => image(`${plates}/${name}-${f}.webp`)));
    // The planned view is straight ahead (towards the shrine) at turn 0, behind a subject seen from +Z.
    const spin = meta.ahead + Math.PI + turn * rad;
    uniforms.turn.value.setFromMatrix4(new THREE.Matrix4().makeRotationY(spin)); uniforms.eye.value = meta.eye; uniforms.plan.value = meta.plan; uniforms.cap.value = .8 / meta.exposure; uniforms.bright.value = bright;
    uniforms.planMap.value = maps[6]; maps[6].generateMipmaps = true; maps[6].minFilter = THREE.LinearMipmapLinearFilter; maps[6].anisotropy = 8; maps[6].needsUpdate = true;
    uniforms.vistaMap.value = panorama(renderer, maps.slice(0, 6), blur, wide); for (const m of maps.slice(0, 6)) m.dispose();
    const hidden = scene.children.filter((o) => o !== dome && o !== floor && o.visible); hidden.forEach((o) => { o.visible = false; });
    uniforms.gain.value.setScalar(1); const glow = new THREE.AmbientLight('#ffffff', Math.PI); scene.add(glow);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(scene, .02, .1, 100, { position: new THREE.Vector3(0, 1.2, 0) }).texture; pm.dispose(); glow.removeFromParent(); hidden.forEach((o) => { o.visible = true; });
    api.light({ sunColor: meta.sun.color, ...light }); renderer.toneMappingExposure = (light.exposure ?? 1) * meta.exposure;
    for (const [k, value] of Object.entries(meta.grade)) if (post.grade?.[k]) post.grade[k].value = value;
    api.meta = meta; const d = v3(meta.sun.dir).applyAxisAngle(new THREE.Vector3(0, 1, 0), -spin); api.sunAt = [Math.round(Math.atan2(d.x, d.z) / rad), Math.round(Math.asin(d.y) / rad)]; return api;
  };
  api.light = ({ key: k = [-38, 42], keyPower = 3, keyColor, sunColor, rim: r = [150, 34], rimPower = 2.2, rimColor = '#dfe9ff', fill = .4, ambient = .85, exposure } = {}) => {
    const place = (light, [az, el], d = 12) => light.position.set(Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), Math.cos(az * rad) * Math.cos(el * rad)).multiplyScalar(d);
    place(key, k); place(rim, r); key.intensity = keyPower; rim.intensity = rimPower; hemi.intensity = fill; scene.environmentIntensity = ambient; rim.color.set(rimColor);
    // The realm's sun tints the key, held back so that skin still reads as skin.
    if (keyColor) key.color.set(keyColor); else { const c = new THREE.Color(...(sunColor ?? [1, .9, .75])); c.multiplyScalar(1 / Math.max(c.r, c.g, c.b)); key.color.set('#fff4e4').lerp(c, .45); }
    api.keyDir = key.position.clone(); api.rimDir = rim.position.clone(); if (exposure && api.meta) renderer.toneMappingExposure = exposure * api.meta.exposure;
    const e = new THREE.Vector3(hemi.color.r, hemi.color.g, hemi.color.b).multiplyScalar(hemi.intensity);
    for (const l of [key, rim]) e.addScaledVector(new THREE.Vector3(l.color.r, l.color.g, l.color.b), l.intensity * l.position.y / l.position.length());
    uniforms.gain.value.set(Math.PI / e.x, Math.PI / e.y, Math.PI / e.z);
  };

  // ------------------------------------------------------------------ cast
  const ground = () => 0;
  async function enter(state, desc, url, { at = [0, 0], ry = 0, dress } = {}) {
    const actor = new Actor(scene, { id: state.id, x: at[0], z: at[1], ry, ...state }, { actionTime: () => api.time });
    const gltf = await loadModel(url), body = factory.createGltf(gltf, desc, actor.root);
    if (dress) dressDenizen(body, desc, await loadModel('./assets/denizens.glb'));
    installAnimGraph(body, gltf, { kind: actor.kind, creature: actor.creature, role: desc.role, identity: desc.cls ? `${desc.oath}-${desc.cls}` : actor.id, quality: tier, ground });
    actor.body = body; actor.radius = body.radius; body.setFade(1); actor.fade = 1; actor.dist = 0; actor.visible = true;
    actor.root.traverse((n) => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; n.frustumCulled = false; } });
    body.animator.near = true; body.animator.baseY = 0; actor.contact = addContactShadow(actor, actor.creature?.radius ?? .55, true);
    Object.defineProperty(actor, 'facing', { get: () => actor.root.rotation.y, configurable: true }); actor.height = body.height * actor.root.scale.x;
    ctx.actors.entities.set(actor.id, actor); cast.push(actor); return actor;
  }
  /** id 'oath-07-ninja'. */
  api.hero = (id, place = {}) => enter({ id: place.name ?? id, k: 'p', oath: id.slice(0, 7), cls: id.slice(8) }, { kind: 'p', oath: id.slice(0, 7), cls: id.slice(8) }, `./assets/characters/${id}.glb`, place);
  api.creature = async (model, place = {}) => { const c = CREATURE_BY_ID[model]; files ??= await (await fetch('./assets/creatures/manifest.json')).json();
    const file = (files.find((f) => f.id === `${c.archetype}-${c.oath}`) ?? files.find((f) => f.id === c.archetype)).file.split('/').pop();
    const actor = await enter({ id: place.name ?? model, k: 'm', model, oath: c.oath, scale: place.scale }, { kind: 'mob', oath: c.oath, model }, `./assets/creatures/${file}`, { ...place, dress: true });
    if (place.scale) { actor.root.scale.setScalar(place.scale); actor.height = actor.body.height * place.scale; } return actor; };
  let files;
  api.resident = async (oath, role, place = {}) => { const body = castRole(role, oath), actor = await enter({ id: place.name ?? `${oath}-${role}`, k: 'n', oath, role }, { kind: 'npc', oath, role }, `./assets/characters/folk/${body}.glb`, place);
    dyeCloth(actor.body.meshes.find((m) => m.isSkinnedMesh), ...dyesOf(oath, body, OATH_BY_ID[oath].palette)); return actor; };
  /** Townsfolk as the cities show them. people: [{ oath, job, body?, x, z, yaw, walk?, bow? }] */
  api.townsfolk = async (people) => {
    const folk = await Promise.all(people.map(async (p, i) => { const body = p.body ?? castTrade(p.job, p.oath, i, 6), g = await loadModel(`./assets/characters/folk/${body}.glb`), person = makePerson(g, { job: p.job, scale: 1, dyes: dyesOf(p.oath, body, OATH_BY_ID[p.oath].palette) }, scene); person.skin.castShadow = true; if (p.bow) person.play('emote_bow'); return { person, phase: i * 3.1, ...p }; }));
    tickers.push((dt) => { for (const p of folk) { if (p.walk) { p.x += Math.sin(p.yaw) * p.walk * dt; p.z += Math.cos(p.yaw) * p.walk * dt; } p.person.pose(dt, { x: p.x, y: 0, z: p.z, yaw: p.yaw, speed: p.walk ?? 0, look: 0, fear: 0, time: api.time + p.phase, distance: 2 }); } });
    return folk;
  };
  api.magic = async () => {
    const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js'), url = (await import('../../runtime/ability-matrix/packs/handcast/public/hdri/spruit_sunrise.hdr?url')).default;
    ctx.sourceEnvironmentTexture = await new RGBELoader().loadAsync(url); ctx.sourceEnvironmentTexture.mapping = THREE.EquirectangularReflectionMapping;
    api.vfx = await (await import('../src/three/vfx.js')).initVFX(ctx);
  };
  /** The hero performs the ability's own move and the spell leaves with it, as it does in play. */
  api.castSpell = async (id, caster, target, opts = {}) => {
    const ability = ABILITY_BY_ID[id]; if (!ability) throw new Error(`Unknown spell ${id}`);
    const at = Array.isArray(target) ? new THREE.Vector3(target[0], 0, target[1]) : target.position;
    if (opts.play !== false) { if (opts.clip) caster.body.animator.playAnim(opts.clip); else caster.playAnim('cast_release', { ability, target: Array.isArray(target) ? null : target }); }
    const handle = api.vfx.castEffect(ability, { caster, pos: caster.position.clone(), target: at.clone(), element: ability.element, castTime: opts.delay ?? .22 });
    await handle?.ready; return handle;
  };
  api.tick = (fn) => tickers.push(fn);

  // ------------------------------------------------------------------ time and picture
  /** One fixed step. `move(actor)` paths set actor.path = (t) => [x, z, ry]; feet follow the distance really covered. */
  api.step = (dt = DT) => {
    api.time += dt;
    for (const actor of cast) {
      const an = actor.body.animator, r = actor.root;
      if (actor.path) {
        const [x, z, ry = r.rotation.y] = actor.path(api.time), dx = x - r.position.x, dz = z - r.position.z;
        const speed = Math.hypot(dx, dz) / dt; actor.speed = actor.speed == null ? speed : actor.speed + (speed - actor.speed) * Math.min(1, dt * 9);
        an.yawVel = (ry - r.rotation.y) / dt; r.position.x = x; r.position.z = z; r.rotation.y = ry; setTravelDirection(an, dx, dz, ry); an.speed = actor.speed < .15 ? 0 : actor.speed;
      }
      an.update(dt); applyReaction(actor, dt, 1); r.updateMatrixWorld(true);
      actor.contact.update(() => 0, () => -100, api.time);
    }
    for (const fn of tickers) fn(dt);
    for (const fn of ctx.updates) fn(dt);
  };
  /** Where the shadow map looks: round the action only, for crisp edges. */
  api.frame = (centre = [0, 1, 0], reach = 2.6) => {
    key.target.position.set(...centre); key.position.copy(api.keyDir).add(key.target.position); rim.target.position.copy(key.target.position); rim.position.copy(api.rimDir).add(key.target.position);
    const c = key.shadow.camera; if (c.right !== reach) { Object.assign(c, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 26 }); c.updateProjectionMatrix(); }
  };
  api.lens = ({ eye, look, fov = 30, roll = 0 }) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...eye); camera.up.set(Math.sin(roll * rad), Math.cos(roll * rad), 0); camera.lookAt(...look); camera.updateMatrixWorld(); };
  /** Draw the frame and return it (with the caption, when there is one) at the output size. */
  const page = document.createElement('canvas'); page.width = width; page.height = height; const pen = page.getContext('2d', { willReadFrequently: true });
  api.draw = async ({ overlay, type = 'image/jpeg', q = .96, fade = 1 } = {}) => {
    const t = performance.now(); renderer.info.reset(); scene.updateMatrixWorld(); post.render(DT, api.vfx?.renderPasses ?? {});
    pen.imageSmoothingEnabled = true; pen.imageSmoothingQuality = 'high'; pen.drawImage(canvas, 0, 0, width, height);
    if (fade < 1) { pen.fillStyle = `rgba(8,9,12,${1 - fade})`; pen.fillRect(0, 0, width, height); }
    overlay?.(pen, width, height);
    const data = page.toDataURL(type, q); return { data, ms: Math.round(performance.now() - t), tris: renderer.info.render.triangles, calls: renderer.info.render.calls };
  };
  api.settled = settled; api.oath = (id) => OATH_BY_ID[id];
  window.showcase = api; return api;
}
