import test from 'node:test';
import * as awaitThree from 'three';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, MeshPhysicalMaterial, Color } from 'three';
import {
  MATERIAL_CLASSES, CLASS_NAMES, KIND_CLASS, TIERS, classParams, kindTable, classifyTexel, classifyWeights,
  GARMENT_CLASSIFY, rimParams, inlayPulse, hsv,
} from './char-material-model.js';
import { buildDetailField, detailSample, DETAIL_SIZE, bindDetail, detailUsers } from './char-material-detail.js';
import { withRim, withFoeRim, gentleLights, FOE_RIM, LOCAL_LIGHT, RIM_UNIFORMS, updateRim } from './char-material-rim.js';
import { withClassDetail, garmentMaterial, forgeMaterial, arsenalWeaponMaterial } from './char-material-forge.js';
import { skinLobes, finishSkin, finishEye } from './char-material-skin.js';
import { costumeMaterial } from './character/sheets/material.js';
import { REALM_MOOD, hexRGB } from './cinematic-profile.js';

const STUB = () => ({
  uniforms: {},
  vertexShader: '#include <common>\n#include <begin_vertex>\n#include <skinning_vertex>\n',
  fragmentShader: '#include <common>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <normal_fragment_maps>\n#include <lights_physical_fragment>\n#include <lights_fragment_end>\n#include <emissivemap_fragment>\n',
});

test('every physical class is plausible: dielectrics stay dielectric, metals metallic, cloth rough with sheen', () => {
  for (const [name, c] of Object.entries(MATERIAL_CLASSES)) {
    assert.ok(c.roughness[0] >= 0 && c.roughness[0] < c.roughness[1] && c.roughness[1] <= 1, name);
    assert.ok(c.metalness === 0 || c.metalness >= .85, `${name}: metalness is 0 or metal (${c.metalness})`);
    assert.ok(c.sheen >= 0 && c.sheen <= 1 && c.clearcoat >= 0 && c.clearcoat <= 1, name);
    assert.ok(c.detailScale > .01 && c.detailScale < .5, `${name}: detail tile ${c.detailScale} m`);
  }
  assert.ok(MATERIAL_CLASSES.cloth.sheen > .5 && MATERIAL_CLASSES.cloth.roughness[0] >= .6, 'cloth: sheen, never glossy');
  assert.ok(MATERIAL_CLASSES.lacquer.clearcoat > .5 && MATERIAL_CLASSES.lacquer.clearcoatRoughness < .25, 'lacquer: a glossy coat');
  assert.ok(MATERIAL_CLASSES.ceramic.clearcoat > 0, 'glazed porcelain carries a coat');
  assert.equal(MATERIAL_CLASSES.metal.sheen, 0);
});

test('costume kinds map onto known classes and the kind table packs two vec4 per kind', () => {
  assert.equal(KIND_CLASS.length, 15);
  for (const name of KIND_CLASS) assert.ok(CLASS_NAMES.includes(name), name);
  assert.equal(KIND_CLASS[0], 'cloth'); assert.equal(KIND_CLASS[8], 'metal'); assert.equal(KIND_CLASS[11], 'lacquer');
  const t = kindTable('high');
  assert.equal(t.A.length, 60); assert.equal(t.B.length, 60);
  assert.ok(t.A[0] > 0, 'cloth sheen at high'); assert.ok(t.A[11 * 4 + 1] > .5, 'lacquer clearcoat at high');
  assert.equal(t.A[0 * 4 + 3], 0, 'cloth samples the weave channel'); assert.equal(t.A[8 * 4 + 3], 2, 'polished metal samples brushed streaks');
});

test('tiers: low drops sheen and clearcoat and keeps one detail tap; medium keeps both lobes', () => {
  assert.equal(TIERS.low.physical, false); assert.equal(TIERS.low.detailTaps, 1);
  const low = kindTable('low'), med = kindTable('medium');
  for (let i = 0; i < 15; i++) { assert.equal(low.A[i * 4], 0); assert.equal(low.A[i * 4 + 1], 0); }
  assert.ok(med.A[0] > 0 && med.A[11 * 4 + 1] > .5, 'medium: cloth sheen and lacquer coat (gameplay default)');
  assert.equal(classParams('metal', 'low').edge, 0);
  assert.equal(classParams('unknown-class', 'high').sheen, MATERIAL_CLASSES.cloth.sheen, 'unknown classes fall back to cloth');
});

test('garment atlas texels classify into cloth, leather, metal, skin and lacquer', () => {
  const cases = [
    [{ r: .7, g: .7, b: .72 }, { metalness: .9, roughness: .3 }, 'metal'],
    [{ r: .3, g: .26, b: .2 }, { metalness: .7, roughness: .7 }, 'metal'],
    [{ r: .6, g: .08, b: .06 }, { metalness: 0, roughness: .3 }, 'lacquer'],
    [{ r: .05, g: .05, b: .05 }, { metalness: 0, roughness: .2 }, 'cloth'], // too dark to be a visible coat
    [{ r: .32, g: .2, b: .12 }, { metalness: 0, roughness: .6 }, 'leather'],
    [{ r: .8, g: .6, b: .48 }, { metalness: 0, roughness: .55 }, 'skin'],
    [{ r: .12, g: .14, b: .3 }, { metalness: 0, roughness: .85 }, 'cloth'],
    [{ r: .9, g: .88, b: .8 }, { metalness: 0, roughness: .9 }, 'cloth'],
  ];
  for (const [c, o, want] of cases) assert.equal(classifyTexel(c, o), want, JSON.stringify([c, o]));
  for (let i = 0; i < 200; i++) {
    const w = classifyWeights({ r: (i * 37 % 100) / 100, g: (i * 53 % 100) / 100, b: (i * 71 % 100) / 100 }, { metalness: (i % 7) / 6, roughness: (i % 11) / 10 });
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9 && Object.values(w).every((v) => v >= 0 && v <= 1), JSON.stringify(w));
  }
  // The GLSL twin carries the same thresholds.
  for (const edge of ['.4,.6', '.37,.47', '.11,.14', '.18,.26', '.58,.66', '.3,.4', '.36,.44', '.71,.79', '.4,.5', '.74,.82']) assert.ok(GARMENT_CLASSIFY.includes(edge), edge);
  assert.deepEqual(hsv(1, 0, 0), { h: 0, s: 1, v: 1 });
});

test('the detail tile is deterministic, tiles seamlessly and has relief in every channel', () => {
  const a = buildDetailField(64), b = buildDetailField(64);
  assert.deepEqual(a, b);
  const full = buildDetailField(DETAIL_SIZE);
  for (let k = 0; k < 4; k++) {
    let sum = 0, min = 255, max = 0, seam = 0, inner = 0;
    for (let y = 0; y < DETAIL_SIZE; y++) {
      for (let x = 0; x < DETAIL_SIZE; x++) { const v = full[(y * DETAIL_SIZE + x) * 4 + k]; sum += v; min = Math.min(min, v); max = Math.max(max, v); }
      // wrap seam vs an ordinary neighbouring pair
      seam += Math.abs(full[(y * DETAIL_SIZE + DETAIL_SIZE - 1) * 4 + k] - full[(y * DETAIL_SIZE) * 4 + k]);
      inner += Math.abs(full[(y * DETAIL_SIZE + 100) * 4 + k] - full[(y * DETAIL_SIZE + 101) * 4 + k]);
    }
    const mean = sum / DETAIL_SIZE ** 2;
    assert.ok(mean > 70 && mean < 190, `channel ${k}: mean ${mean}`);
    assert.ok(max - min > 100, `channel ${k}: range ${min}..${max}`);
    assert.ok(seam < inner * 2.5 + DETAIL_SIZE * 4, `channel ${k}: seam ${seam} vs inner ${inner}`);
  }
  for (const v of detailSample(.3, .7)) assert.ok(v >= -1 && v <= 1);
});

test('the shared detail texture is reference counted per material and released once', () => {
  const before = detailUsers();
  const m = new MeshStandardMaterial(), n = new MeshStandardMaterial();
  const t1 = bindDetail(m), t2 = bindDetail(n);
  assert.equal(t1, t2); assert.equal(detailUsers(), before + 2);
  m.dispose(); m.dispose(); assert.equal(detailUsers(), before + 1, 'a double dispose releases once');
  n.dispose(); assert.equal(detailUsers(), before);
});

test('costume material: one program per tier, physical lobes only where the tier has them', () => {
  const low = costumeMaterial(null, 'low'), med = costumeMaterial(null, 'medium'), high = costumeMaterial(null, 'high');
  assert.ok(low.isMeshStandardMaterial && !low.isMeshPhysicalMaterial);
  assert.ok(med.isMeshPhysicalMaterial && med.sheen > 0 && med.clearcoat > 0);
  assert.ok(high.isMeshPhysicalMaterial && high.sheen > 0 && high.clearcoat > 0);
  const keys = new Set([low, med, high].map((m) => m.customProgramCacheKey()));
  assert.equal(keys.size, 2, 'medium and high share one program');
  assert.equal(costumeMaterial(null, 'high').customProgramCacheKey(), high.customProgramCacheKey(), 'same tier, same program');
  for (const [m, taps] of [[low, 1], [high, 3]]) {
    const shader = STUB(); m.onBeforeCompile(shader);
    assert.ok(shader.fragmentShader.includes(`#define CM_DETAIL_TAPS ${taps}`));
    assert.ok(shader.fragmentShader.includes('uniform vec4 cmKindA[15]') && shader.uniforms.cmKindA.value.length === 60);
    assert.ok(shader.fragmentShader.includes('material.sheenColor') && shader.fragmentShader.includes('cmRimColor'));
    assert.ok(shader.vertexShader.includes('vCmN = normal') && shader.vertexShader.includes('vCmAo = cmAo'));
    assert.ok(shader.fragmentShader.includes('* cmPulse'), 'ember inlays pulse');
  }
  const pulse = { value: .5 }, shared = costumeMaterial(null, 'high', pulse), shader = STUB(); shared.onBeforeCompile(shader);
  assert.equal(shader.uniforms.cmPulse, pulse);
  for (const m of [low, med, high, shared]) m.dispose();
});

test('garment, forge and arsenal materials compile the class pass, and arsenal twins are shared', () => {
  const src = new MeshStandardMaterial({ name: 'oath-01-ninja', metalness: 1, roughness: 1, emissive: new Color('#ff6a1a') });
  const g = garmentMaterial(src, 'high', { inlay: new Color('#ff7a2a') }), shader = STUB(); g.onBeforeCompile(shader);
  assert.ok(g.isMeshPhysicalMaterial && g.userData.garment && g.sheen === 1 && g.clearcoat === 1);
  assert.ok(shader.fragmentShader.includes('cmClassify(') && shader.fragmentShader.includes('cmInlay'));
  const gl = garmentMaterial(src, 'low');
  assert.ok(!gl.isMeshPhysicalMaterial, 'low tier atlas is standard');
  const f = forgeMaterial('metal', .5, 'high'), fs = STUB(); f.onBeforeCompile(fs);
  assert.ok(!fs.fragmentShader.includes('cmClassify('), 'single-class materials skip the classifier');
  assert.ok(f.customProgramCacheKey().includes('forged'), 'rough metal is forged');
  const weapon = new MeshStandardMaterial({ metalness: .86, roughness: .3 });
  assert.equal(arsenalWeaponMaterial(weapon, 'high'), arsenalWeaponMaterial(weapon, 'high'));
  assert.notEqual(arsenalWeaponMaterial(weapon, 'high'), arsenalWeaponMaterial(weapon, 'low'));
  const custom = withClassDetail(new MeshStandardMaterial(), { cls: 'leather' });
  assert.ok(custom.userData.cmRim);
  for (const m of [g, gl, f, custom]) m.dispose();
});

test('rim light: always present, stronger at night, follows the key by day and the sky at night', () => {
  for (const [biome, mood] of Object.entries(REALM_MOOD)) {
    const sun = hexRGB(mood.sun), sky = hexRGB(mood.sky);
    const day = rimParams({ keyY: .7, keyIntensity: 3, keyColor: sun, skyColor: sky, hemiIntensity: .78 });
    const night = rimParams({ keyY: .5, keyIntensity: .3, keyColor: [.6, .7, 1], skyColor: [.16, .23, .36], hemiIntensity: .24 });
    for (const r of [day, night]) assert.ok(r.color.every((c) => Number.isFinite(c) && c > .01 && c < 1), `${biome}: ${r.color}`);
    assert.ok(night.strength > day.strength * 1.5, `${biome}: night rim ${night.strength} vs day ${day.strength}`);
    assert.ok(night.color[2] >= night.color[0], `${biome}: night rim is cool`);
    // by day the rim carries the sun's hue
    const warmSun = sun[0] > sun[2] + .05;
    if (warmSun) assert.ok(day.color[0] > day.color[2], `${biome}: day rim follows the warm sun`);
  }
});

test('rim patch is idempotent, shares uniforms and refreshes from the scene key light', () => {
  const m = withRim(withRim(new MeshStandardMaterial())), shader = STUB(); m.onBeforeCompile(shader);
  assert.equal(shader.fragmentShader.match(/uniform vec3 cmRimColor/g).length, 1);
  assert.equal(shader.uniforms.cmRimColor, RIM_UNIFORMS.cmRimColor);
  assert.match(shader.fragmentShader, /smoothstep\(\.58, \.92, rimEdge\)/);
  assert.match(shader.fragmentShader, /roughnessFactor/);
  assert.match(shader.fragmentShader, /rimPeak > 1\.4/);
  // a minimal scene/camera stand-in
  const { Scene, DirectionalLight, HemisphereLight, PerspectiveCamera } = awaitThree;
  const scene = new Scene(), sun = new DirectionalLight('#ffd0a0', 3); sun.position.set(-1, 2, 1); sun.castShadow = true; sun.intensity = .3; sun.color.set('#b4caff');
  scene.add(sun, sun.target, new HemisphereLight('#2a3a5c', '#111111', .24));
  const camera = new PerspectiveCamera(); camera.position.set(0, 1, 4); camera.updateMatrixWorld(); scene.updateMatrixWorld(true);
  updateRim({ info: { render: { frame: 1 } } }, scene, camera);
  const night = RIM_UNIFORMS.cmRimColor.value.clone();
  sun.intensity = 3; sun.color.set('#ffd0a0'); scene.updateMatrixWorld(true);
  updateRim({ info: { render: { frame: 2 } } }, scene, camera);
  assert.ok(night.b > night.r && night.b > RIM_UNIFORMS.cmRimColor.value.b, 'night rim is cool and stronger');
  assert.ok(RIM_UNIFORMS.cmRimColor.value.r > RIM_UNIFORMS.cmRimColor.value.b, 'day rim follows the warm key');
  m.dispose();
});

test('inlay pulse breathes at rest and swells in combat', () => {
  let rest = 0, fight = 0;
  for (let i = 0; i < 400; i++) { rest += inlayPulse(i * .05, 0); fight += inlayPulse(i * .05, 1); }
  assert.ok(rest / 400 > .7 && rest / 400 < .95 && fight / 400 > 1.05);
});

test('skin and eye finishing: two-lobe skin and wet eyes on high, single lobe on low', () => {
  assert.equal(skinLobes('low').clearcoat, 0); assert.ok(skinLobes('high').clearcoat > 0 && skinLobes('high').clearcoat < .2);
  const skin = finishSkin(new MeshPhysicalMaterial({ sheen: .2 }), 'low');
  assert.equal(skin.sheen, 0); assert.equal(skin.clearcoat, 0);
  const s = STUB(); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat csH=0.;');
  finishSkin(new MeshPhysicalMaterial(), 'high').onBeforeCompile(s);
  assert.ok(s.fragmentShader.includes('cmCav') && s.fragmentShader.indexOf('cmCav = clamp') > s.fragmentShader.indexOf('float csH'));
  const e = STUB(); finishEye(new MeshPhysicalMaterial({ clearcoat: .4 }), 'high').onBeforeCompile(e);
  assert.ok(e.fragmentShader.includes('catchL'));
  assert.equal(finishEye(new MeshPhysicalMaterial({ clearcoat: .4 }), 'low').clearcoat, 0);
});


test('layer occlusion: a shell in front of a surface darkens it, open surfaces stay open', async () => {
  const { bakeOcclusion, ensureOcclusion } = await import('./char-material-ao.js');
  // a 10x10 cm sheet facing +z, with a belt strip 1.5 cm in front of its middle facing back at it
  const P = [], N = [];
  for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { P.push(x * .01, y * .01, 0); N.push(0, 0, 1); }
  for (let x = 0; x < 11; x++) for (let y = 4; y < 7; y++) { P.push(x * .01, y * .01, .015); N.push(0, 0, -1); }
  const ao = bakeOcclusion(new Float32Array(P), new Float32Array(N));
  const under = ao[5 * 11 + 5], open = ao[0 * 11 + 5];
  assert.ok(under > .3 && under > open * 2, `under the belt ${under}, open ${open}`);
  assert.ok([...ao].every((v) => v >= 0 && v <= 1));
  const { BufferGeometry, Float32BufferAttribute } = awaitThree;
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3));
  ensureOcclusion(g); const first = g.attributes.cmAo; ensureOcclusion(g);
  assert.ok(first && g.attributes.cmAo === first && first.count === P.length / 3);
});

test('a spell in the hand cannot bleach the sleeve: lamps are capped before the sun is added', () => {
  const chunk = gentleLights(), cap = chunk.indexOf('took'), sun = chunk.indexOf('NUM_DIR_LIGHTS'), lamp = chunk.lastIndexOf('NUM_SPOT_LIGHTS', cap);
  assert.ok(lamp > 0 && lamp < cap && cap < sun, 'after the point and spot lights, before the sun');
  const given = (l) => LOCAL_LIGHT * (1 - Math.exp(-l / LOCAL_LIGHT)); assert.ok(given(200) <= LOCAL_LIGHT); assert.ok(given(.05) > .047, 'a faint light is left alone');
});
test('a foe carries an outline in its own shader once, on any tier', () => {
  const m = withFoeRim(new awaitThree.MeshStandardMaterial()); withFoeRim(m); const shader = { uniforms: {}, fragmentShader: awaitThree.ShaderLib.standard.fragmentShader, vertexShader: '' };
  m.onBeforeCompile(shader); assert.equal(shader.uniforms.cmFoeRim, FOE_RIM.cmFoeRim); assert.equal(shader.fragmentShader.split('uniform vec4 cmFoeRim;').length, 2); assert.match(m.customProgramCacheKey(), /foe1$/); assert.equal(FOE_RIM.cmFoeRim.value.w, 0, 'none without a fight');
});
