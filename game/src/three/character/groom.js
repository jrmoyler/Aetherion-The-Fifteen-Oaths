// Character presentation pass applied to every authored hero GLB:
//  1. culls the original low-detail head (triangles skinned to the head bone
//     inside the skull volume) and its painted iris/pupil discs;
//  2. fits a procedural sculpted head, eyes, groom and face gear to the head
//     bone in bind space so it follows every authored clip;
//  3. upgrades the garment atlas material to physical cloth/leather/metal
//     shading with rest-space micro detail (no more uniform plastic gloss).
// Geometry is cached per hero and quality tier; materials are per actor so
// fades never leak between actors.
import { Group, Mesh, Vector3, Color } from 'three';
import { OATH_BY_ID } from '@shared/oaths.js';
import { garmentMaterial } from '../char-material-forge.js';
import { finishSkin, finishEye, finishHeadPart } from '../char-material-skin.js';
import { probeRim } from '../char-material-rim.js';
import { inlayPulse } from '../char-material-model.js';
import { profileFor, sheetProfile, sheetHeadSize } from './profiles.js';
import { buildHead, skinMaterial, eyeMaterial, hairlineOf, EYE, EYE_SHEET_R } from './head.js';
import { buildGroom, hairMaterial, leafTufts } from './hair.js';
import { buildGear, gearCoverage } from './gear.js';
import { coversNeck, recipeFor } from './sheets/recipes/index.js';
import { buildReferenceHair } from './reference-hair.js';
import { applyReferenceFace, applySheetPortrait } from './reference-face.js';
import { withPrimitiveIndices } from './primitive-geometry.js';

const kits = new Map();
const culled = new WeakMap();

function kitFor(key, H, quality, identity = '', sheet = false) {
  const hairPart = sheet ? recipeFor(key)?.parts?.find((p) => p.use === 'hair') : null;
  const profile = sheet ? { ...sheetProfile(profileFor(key, identity)), hairline: hairlineOf(hairPart), neckCovered: coversNeck(recipeFor(key)) } : profileFor(key, identity);
  const id = `${key}|${profile.variant ?? 'hero'}|${H.toFixed(3)}|${quality}|${sheet ? 'sheet' : ''}`;
  if (kits.has(id)) return kits.get(id);
  const head = buildHead(profile, H, quality);
  const groom = buildGroom(key, profile, head.P, head.lash, quality);
  const gear = buildGear(profile, head.P, H, quality);
  const cover = gearCoverage(profile);
  const scale = (g) => { if (g) g.scale(H, H, H); return g; };
  scale(groom.cap); scale(groom.cards); scale(groom.brows);
  for (const part of gear) if (part.geo) scale(part.geo);
  const leaves = gear.some(p => p.leaves) ? scale(leafTufts(head.P, key, quality === 'low' ? 30 : 80)) : null;
  // eyes are built around their own centre so one eye material serves both
  for (const e of head.eyes) e.geo.translate(-e.center.x, -e.center.y, -e.center.z);
  const referenceHair = buildReferenceHair(key, head.P, H, quality);
  const kit = { profile, head, groom, gear, cover, leaves, referenceHair };
  kits.set(id, kit);
  return kit;
}

function own(m) {
  const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData = { ...m.userData }; return c;
}

function headIndex(skeleton) { return skeleton.bones.findIndex(b => b.name === 'head'); }

// Cache head cuts independently from the GLB so another actor or preview can
// still access the original primitive.
function cullHead(mesh, center, H) {
  const hi = headIndex(mesh.skeleton);
  if (hi < 0) return;
  const ni = mesh.skeleton.bones.findIndex(b => b.name === 'neck');
  const geo = mesh.geometry;
  const key = [hi, ni, center.x, center.y, center.z, H].join('|');
  let variants = culled.get(geo);
  if (!variants) culled.set(geo, variants = new Map());
  if (variants.has(key)) {
    mesh.geometry = variants.get(key);
    return;
  }
  const j = geo.attributes.skinIndex, w = geo.attributes.skinWeight, p = geo.attributes.position, idx = geo.index;
  if (!j || !w || !idx) return;
  const n = p.count, kill = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let hw = 0, hh = 0; for (let k = 0; k < 4; k++) { const b = j.getComponent(i, k); if (b === hi || b === ni) hw += w.getComponent(i, k); if (b === hi) hh += w.getComponent(i, k); }
    if (hw < .45) continue;
    const dx = (p.getX(i) - center.x) / H, dy = (p.getY(i) - center.y) / H, dz = (p.getZ(i) - center.z) / H;
    // skull volume, plus anything head-borne above the brow (crests, spikes, old hair)
    const r2 = dx * dx + dz * dz;
    if ((dy > -.44 && (dx * dx) / .2 + (dy * dy) / .3 + ((dz - .06) * (dz - .06)) / .22 < 1) || (dy > -.3 && (dx * dx) / .42 + (dy * dy) / .55 + (dz * dz) / .5 < 1) || (dy > -.12 && r2 < 1.1) || (hh > .6 && dy > -.48 && r2 < 2.5)) kill[i] = 1;
  }
  const src = idx.array, keep = [];
  for (let i = 0; i < src.length; i += 3) if (!(kill[src[i]] && kill[src[i + 1]] && kill[src[i + 2]])) keep.push(src[i], src[i + 1], src[i + 2]);
  const Arr = n > 65535 ? Uint32Array : Uint16Array;
  mesh.geometry = withPrimitiveIndices(geo, new Arr(keep));
  variants.set(key, mesh.geometry);
}

// Garment atlas: each texel is classified from its base colour and ORM sample into metal, lacquer, leather,
// skin or cloth (char-material-model.js classifyTexel), which picks its detail channel, lobes and edge wear
// (char-material-forge.js). Emissive inlays take the Oath's element colour and breathe with body.cmPulse.
function garment(material, quality, pulse, inlay) {
  if (material.userData.garment) return material;
  return garmentMaterial(material, quality, { pulse, inlay });
}

// `wears` lets a sheet costume take over the hair and face gear ({ hair: false, gear: false }).
export function applyGroom(body, desc, quality = 'high', wears = null) {
  if (desc.kind === 'mob' || !desc.oath || !desc.cls) return;
  const key = `${desc.oath}-${desc.cls}`;
  const skinned = body.meshes.find(m => m.isSkinnedMesh && m.skeleton && headIndex(m.skeleton) >= 0);
  if (!skinned) return;
  const hi = headIndex(skinned.skeleton);
  const bone = skinned.skeleton.bones[hi];
  // bind-space head bone position
  const boneBind = skinned.skeleton.boneInverses[hi].clone().invert();
  const bindPos = new Vector3().setFromMatrixPosition(boneBind);
  skinned.geometry.computeBoundingBox();
  const bb = skinned.geometry.boundingBox, height = bb.max.y - Math.max(0, bb.min.y);
  const H = wears?.sheet ? sheetHeadSize(bindPos.y, wears.headScale ?? 1) : Math.min(.262, Math.max(.205, height * .128));
  const center = new Vector3(bindPos.x, bindPos.y + H * .41, bindPos.z + H * .05);
  const kit = kitFor(key, H, quality, desc.kind === 'npc' ? desc.identity : '', !!wears?.sheet);
  const q = quality;
  // Shared per actor: the inlay pulse (emissive breath, swells while attacking or casting) and the tier, read by
  // the sheet costume and by arsenal armor fitted later.
  body.materialQuality = quality;
  const pulse = body.cmPulse ??= { value: 1 };
  // 1. cull original head + painted eyes
  for (const m of body.meshes) {
    if (!m.isSkinnedMesh) continue;
    const names = (Array.isArray(m.material) ? m.material : [m.material]).map(x => x.name);
    if (names.includes('iris') || names.includes('pupil')) { m.visible = false; m.userData.groomHidden = true; continue; }
    if (m.skeleton) cullHead(m, center, H);
  }
  // 2. head rig in bind space under the head bone
  const anchor = new Group(); anchor.name = 'procedural-head';
  anchor.matrixAutoUpdate = false;
  anchor.matrix.copy(skinned.skeleton.boneInverses[hi]).multiply(skinned.bindMatrix);
  const rig = new Group(); rig.position.copy(center); anchor.add(rig);
  const added = [];
  const add = (geo, material, opts = {}) => {
    if (!geo) return null;
    if (!material.userData.cmRim) finishHeadPart(material, q);
    const mesh = new Mesh(geo, material); mesh.castShadow = opts.shadow !== false; mesh.receiveShadow = true; mesh.renderOrder = opts.order ?? 0;
    (opts.parent ?? rig).add(mesh); added.push(mesh); return mesh;
  };
  const prof = kit.profile;
  const sculptMaterial = own(skinMaterial(prof, H, new Vector3()));
  const skin = wears?.sheet
    ? applySheetPortrait(sculptMaterial, recipeFor(key)?.sheet, H)
    : applyReferenceFace(sculptMaterial, key, H);
  probeRim(add(kit.head.skinGeo, finishSkin(skin, q)));
  const eyeR = prof.sheet ? EYE_SHEET_R : EYE.r, aperture = [(prof.eyeW ?? (prof.sheet ? .056 : .043)) / eyeR, (prof.eyeOpen ?? .014) / eyeR, prof.eyeTilt ?? .1];
  const eyeMat = finishEye(own(eyeMaterial(prof.eye, new Vector3(), prof.sheet ? 1.3 * (prof.irisScale ?? 1) : 1, aperture)), q);
  const eyeMeshes=[];
  // The outer corner is lifted on both sides: the lid line's tilt flips sign from one eye to the other.
  for (const e of kit.head.eyes) {
    let mat = eyeMat;
    if (e.center.x < 0) { mat = own(eyeMat); const prev = mat.onBeforeCompile; mat.onBeforeCompile = (shader, r) => { prev.call(mat, shader, r); shader.uniforms.csEyeA.value = shader.uniforms.csEyeA.value.clone().setZ(-aperture[2]); }; }
    const m = add(e.geo, mat, { shadow: false }); m.position.copy(e.center); eyeMeshes.push(m);
  }
  const lidMeshes=kit.head.lids.map(geo=>add(geo,skin));
  const hairColor = prof.hair?.color ?? '#141012';
  const ownHair = wears?.hair !== false, ownGear = wears?.gear !== false;
  if (ownHair && kit.groom.cap && !kit.cover.hood && !kit.referenceHair) add(kit.groom.cap, own(hairMaterial(hairColor, false, q)), { shadow: true });
  if (ownHair && kit.referenceHair) add(kit.referenceHair.geometry, own(kit.referenceHair.material));
  if (ownHair && kit.groom.cards && !kit.cover.hood && !kit.referenceHair) add(kit.groom.cards, own(hairMaterial(hairColor, true, q)), { order: 1 });
  else if (kit.groom.cards && prof.beard && wears?.beard !== false && wears?.hair !== false) add(kit.groom.cards, own(hairMaterial(hairColor, true, q)), { order: 1 });
  const browColor = new Color(hairColor).multiplyScalar(prof.age > .6 ? .85 : .7).getStyle();
  // Sheet heroes' brows are painted in the skin shader (head.js); the hair-card brows read as scribbles beside them.
  if (!wears?.sheet && (!ownGear || !kit.cover.eyes) && (!ownHair || !kit.referenceHair)) add(kit.groom.brows, own(hairMaterial(browColor, true, q)), { shadow: false, order: 1 });
  if (ownGear) for (const part of kit.gear) if (part.geo) add(part.geo, own(part.material));
  if (ownGear && kit.leaves) add(kit.leaves, own(hairMaterial('#56702c', true, q)), { order: 1 });
  bone.add(anchor);
  // 3. garment material
  const inlay = new Color(OATH_BY_ID[desc.oath]?.accent ?? '#c9a866');
  for (const m of body.meshes) {
    if (!m.isSkinnedMesh || m.userData.groomHidden) continue;
    if (Array.isArray(m.material)) m.material = m.material.map(x => (x.map ? garment(x, q, pulse, inlay) : x));
    else if (m.material.map) { const old = m.material; m.material = garment(old, q, pulse, inlay); old.dispose(); }
  }
  body.meshes.push(...added);
  body.groom = { anchor, meshes: added, H, key };
  const update=body.animator.update.bind(body.animator);let blinkTime=(prof.variant??Number(desc.oath.slice(-2)))*.31;
  // Combat swell for the inlays: any attack or cast clip raises it, and it settles over ~2 s.
  let combat=0;const play=body.animator.playAnim?.bind(body.animator);
  if(play)body.animator.playAnim=(name,opts)=>{if(/^(attack|cast)/.test(name))combat=1;return play(name,opts);};
  body.animator.update=(dt)=>{const advanced=update(dt);if(!Number.isFinite(dt)||dt<=0)return advanced;blinkTime+=dt;
    combat=Math.max(0,combat-dt*.45);pulse.value=inlayPulse(blinkTime,Math.min(1,combat*1.4));
    const phase=blinkTime%(3.6+(prof.variant??0)*.13),blink=body.animator.state==='dead'?0:phase<.18?Math.sin(Math.PI*phase/.18):0;
    for(const lid of lidMeshes)lid.morphTargetInfluences[0]=blink;
    for(const eye of eyeMeshes)eye.scale.y=Math.max(.03,1-blink);
    return advanced;};
  const dispose = body.dispose.bind(body);
  body.dispose = () => { anchor.removeFromParent(); dispose(); };
}
