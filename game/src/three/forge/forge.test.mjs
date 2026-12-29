// Code-built weapons, holds and the client's reading of the arsenal contract.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3, MeshStandardMaterial } from 'three';
import { buildProceduralWeapon, KINDS, resolveKind, forgeCacheSize } from './index.js';
import { forgeSurface, forgeFx, FORGE_CLOCK, tickForge } from './material.js';
import { ELEMENTS, PROCEDURAL_KINDS, proceduralWeapons, proceduralRecord, allWeaponIds, weaponEntry, readGear, weaponRating, rarityIndex, weaponClassOf } from './contract.js';
import { holdPlan, socketsOfGlb, gripPoint, reachOf, BASIS, toSocket, loaderName } from './holds.js';
import { cloneSurface } from './clone.js';
import { weaponSegment } from '../fx-weapon.js';
import { selectMove } from '../anim-moves.js';
import { hitStopMs, cameraFor } from '../../combat/juice-logic.js';
import { bagView, weaponSummary, noteFound, codexSections, BAG_SLOTS } from '../../ui/arsenal-bag.js';
import { ARSENAL_WEAPONS } from '../../../../shared/arsenal.js';

const NODES = ['grip.primary', 'edge.base', 'edge.tip', 'vfx.muzzle'];
const STUB = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <emissivemap_fragment>' });

test('every kind builds for every element at both LODs, inside the budgets, with its named points', () => {
  const kinds = [...new Set([...KINDS, ...Object.keys(PROCEDURAL_KINDS)])];
  let built = 0;
  for (const kind of kinds) for (const element of ELEMENTS) for (const lod of [1, 2]) {
    const weapon = buildProceduralWeapon(proceduralRecord(element, kind), { lod, rarity: 4 }), name = `${element} ${kind} lod${lod}`;
    const pair = weapon.userData.forge.pair, each = weapon.userData.triangles / (pair ? 2 : 1);
    assert.ok(each > 60, `${name} has a real shape (${each} triangles)`);
    assert.ok(each < (lod === 1 ? 6000 : 1500), `${name} is inside its budget (${each})`);
    assert.ok(weapon.userData.drawCalls <= (pair ? 4 : 2), `${name} draws in ${weapon.userData.drawCalls} calls`);
    for (const node of NODES) assert.ok(weapon.getObjectByName(node), `${name} has ${node}`);
    const box = new Box3().setFromObject(weapon), size = box.getSize(new Vector3());
    assert.ok([size.x, size.y, size.z].every((v) => Number.isFinite(v) && v < 3) && size.length() > .2, `${name} has finite bounds`);
    const body = weapon.getObjectByName('forge.body'), position = body.geometry.getAttribute('position');
    for (const attr of ['normal', 'color', 'aSurf', 'aAnim']) assert.equal(body.geometry.getAttribute(attr).count, position.count, `${name} ${attr}`);
    assert.ok(position.array.every(Number.isFinite), `${name} has no NaN`);
    const base = weapon.getObjectByName('edge.base').position, tip = weapon.getObjectByName('edge.tip').position;
    assert.ok(base.distanceTo(tip) > .05, `${name} has an edge`);
    weapon.userData.dispose(); built++;
  }
  assert.equal(built, kinds.length * 15 * 2);
  assert.equal(forgeCacheSize(), 0, 'nothing is left in the cache once every weapon is disposed');
});

test('an element changes the object, not only its colour', () => {
  const outline = (element) => { const w = buildProceduralWeapon(proceduralRecord(element, 'blade'), { lod: 1 }); const g = w.getObjectByName('forge.body').geometry, n = g.getAttribute('position').count, b = new Box3().setFromObject(w).getSize(new Vector3()); w.userData.dispose(); return `${n}:${b.x.toFixed(3)}:${b.z.toFixed(3)}`; };
  assert.equal(new Set(ELEMENTS.map(outline)).size, 15);
});

test('shared geometry is reused between weapons and survives one of them leaving', () => {
  const entry = proceduralRecord('fire', 'blade'), a = buildProceduralWeapon(entry, { lod: 2 }), b = buildProceduralWeapon(entry, { lod: 2 });
  assert.equal(a.getObjectByName('forge.body').geometry, b.getObjectByName('forge.body').geometry);
  assert.notEqual(a.getObjectByName('forge.body').material, b.getObjectByName('forge.body').material, 'each weapon fades on its own');
  a.userData.dispose();
  assert.ok(b.getObjectByName('forge.body').geometry.getAttribute('position'), 'the survivor keeps its geometry');
  b.userData.dispose();
  assert.equal(forgeCacheSize(), 0);
  assert.equal(resolveKind('focus'), 'catalyst'); assert.equal(resolveKind('warglaive'), 'spear'); assert.equal(resolveKind('???', 'shields'), 'shield'); assert.equal(resolveKind('???'), 'blade');
});

test('weapon materials keep their shader through clone(), share one clock and stay under the bloom cap', () => {
  for (const element of ELEMENTS) for (const make of [forgeSurface, forgeFx]) {
    const m = make({ element, tier: 4 }), twin = m.clone(), again = twin.clone();
    for (const copy of [twin, again]) {
      assert.equal(copy.onBeforeCompile, m.onBeforeCompile); assert.equal(copy.customProgramCacheKey(), m.customProgramCacheKey());
      const shader = STUB(); copy.onBeforeCompile(shader);
      assert.equal(shader.uniforms.fgTime, FORGE_CLOCK, 'one clock object for every copy');
      assert.ok(shader.fragmentShader.includes('fgTime') && !shader.fragmentShader.includes('undefined'));
      for (const [, r, g, b] of shader.fragmentShader.matchAll(/const vec3 FG_\w+ = vec3\(([\d.]+),([\d.]+),([\d.]+)\)/g)) assert.ok(Math.max(+r, +g, +b) <= 2.0001, `${element} emissive constant under 2.0`);
    }
    m.dispose(); twin.dispose(); again.dispose();
  }
  tickForge(0, 12.5); assert.equal(FORGE_CLOCK.value, 12.5);
  // forged GLB materials: three's own clone() drops the patch; ours keeps it
  const forged = new MeshStandardMaterial(); forged.onBeforeCompile = () => {}; forged.customProgramCacheKey = () => 'k';
  assert.equal(cloneSurface(forged).onBeforeCompile, forged.onBeforeCompile); assert.equal(cloneSurface(forged).customProgramCacheKey(), 'k');
});

const glbJson = (path) => { const data = readFileSync(path); return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8')); };
test('all 75 forged weapons resolve a grip, a hold and a reach from their own files', () => {
  const ids = Object.keys(ARSENAL_WEAPONS); assert.equal(ids.length, 75);
  const modes = new Set();
  for (const id of ids) {
    const entry = ARSENAL_WEAPONS[id], sockets = socketsOfGlb(glbJson(new URL(`../../../public/assets/arsenal/${entry.lods[1].path}`, import.meta.url)));
    const plan = holdPlan(id, entry, weaponClassOf(id).hand), grip = gripPoint(plan, sockets);
    assert.ok(sockets['grip.primary'], `${id} authors grip.primary`);
    assert.ok(grip.every(Number.isFinite) && Math.hypot(...grip) < 1.2, `${id} grip is on the weapon`);
    assert.ok(plan.mode && (plan.mode === 'belt' || plan.mode === 'shoulder' || BASIS[plan.basis]), `${id} has a hold (${plan.mode})`);
    const reach = reachOf(sockets);
    if (sockets['edge.base'] && sockets['edge.tip']) { const a = sockets['edge.base'], b = sockets['edge.tip']; assert.ok(Math.abs(reach - Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) < 1e-9 && reach < 2.6, `${id} reach is base to tip`); }
    modes.add(plan.mode);
  }
  for (const mode of ['right', 'left', 'dual', 'fists', 'forearm', 'shield', 'shoulder', 'belt']) assert.ok(modes.has(mode), `some weapon is carried '${mode}'`);
  for (const [name, b] of Object.entries(BASIS)) { // every basis is a proper rotation
    const [x, y, z] = b, det = x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]);
    assert.equal(det, 1, `${name} keeps handedness`);
  }
  assert.deepEqual(toSocket('edge', [0, 1, 0]), [0, 1, 0], 'a blade runs up the fist');
  assert.deepEqual(toSocket('muzzle', [0, 0, 1]), [0, 1, 0], 'a barrel points where a blade would');
  assert.equal(loaderName('grip.primary'), 'gripprimary');
  assert.equal(holdPlan('arsenal:elemental/fire-daggers', proceduralRecord('fire', 'daggers')).mode, 'dual');
  assert.equal(holdPlan('arsenal:elemental/frost-shield', proceduralRecord('frost', 'shield')).mode, 'shield');
});

test('trails read the carried weapon: reach is edge base to edge tip', () => {
  const weapon = buildProceduralWeapon(proceduralRecord('storm', 'greatblade'), { lod: 2 });
  weapon.position.set(2, 1, -3); weapon.rotation.set(.4, 1.1, -.7); weapon.updateMatrixWorld(true);
  const edge = { base: weapon.getObjectByName('edge.base'), tip: weapon.getObjectByName('edge.tip') };
  const actor = { body: { sockets: {}, arsenalHandle: { held: true, stowed: false, edge, holder: weapon } } }, base = new Vector3(), tip = new Vector3();
  assert.ok(weaponSegment(actor, base, tip));
  assert.ok(Math.abs(base.distanceTo(tip) - edge.base.position.distanceTo(edge.tip.position)) < 1e-6);
  actor.body.arsenalHandle.stowed = true;
  assert.equal(weaponSegment(actor, base, tip), false, 'a stowed weapon leaves no trail');
  weapon.userData.dispose();
});

test('the client reads classes, gear and ratings from the shared contract', () => {
  assert.equal(Object.keys(proceduralWeapons()).length, 15 * Object.keys(PROCEDURAL_KINDS).length);
  assert.equal(allWeaponIds().filter((id) => !weaponEntry(id).build).length, 75);
  assert.equal(rarityIndex('epic'), 3); assert.equal(rarityIndex({ rarity: 'legendary' }), 4); assert.equal(rarityIndex(9), 4); assert.equal(rarityIndex(undefined), 0);
  assert.equal(readGear(null), null); assert.equal(readGear({ w: 'nope' }), null);
  const gear = readGear({ w: 'arsenal:swords/saber', r: 3, el: 'fire', a: ['arsenal:armor/helmet/01', 'junk'], o: 'arsenal:shields/buckler', s: 'arsenal:elemental/frost-blade' });
  assert.equal(gear.weapon, 'arsenal:swords/saber'); assert.equal(gear.rarity, 3); assert.equal(gear.element, 'fire'); assert.equal(gear.offhand, 'arsenal:shields/buckler'); assert.equal(gear.stowed, 'arsenal:elemental/frost-blade');
  assert.ok(gear.armor.every((key) => key.startsWith('arsenal:armor/')));
  const sword = { id: 'a', slot: 'weapon', kind: 'gear', arsenal: 'arsenal:swords/saber', rarity: 'rare', stats: { power: 10 } }, great = { ...sword, id: 'b', arsenal: 'arsenal:swords/greatsword' };
  const a = weaponRating(sword, 'ninja'), b = weaponRating(great, 'ninja');
  assert.ok(a.dps > 0 && Math.abs(a.dps - b.dps) / a.dps < .12, 'classes stay within the simulation\'s damage band');
  assert.ok(b.cooldown > a.cooldown && b.range > a.range);
  assert.equal(weaponRating({ slot: 'head' }), null);
});

test('weapon classes pick the clip chain and the weight of a hit', () => {
  const great = { kind: 'basic', shape: 'melee', clips: ['attack_3', 'attack_4', 'heavy_slam'] };
  assert.deepEqual([1, 2, 3, 4].map((comboStep) => selectMove(great, { comboStep }).clip), ['attack_3', 'attack_4', 'heavy_slam', 'attack_3']);
  assert.equal(selectMove({ kind: 'basic', shape: 'melee' }, { comboStep: 2 }).clip, 'attack_2', 'no class: the old chain');
  const light = { dmg: 5, mhp: 100 };
  assert.equal(hitStopMs(light), 0); assert.equal(hitStopMs({ ...light, feel: { hitStop: .02 } }), 0, 'a dagger does not stop on a light hit');
  assert.equal(hitStopMs({ ...light, feel: { hitStop: .09 } }), 90, 'a maul does');
  assert.equal(hitStopMs({ ...light, dot: true, feel: { hitStop: .09 } }), 0);
  assert.ok(cameraFor({ ...light, feel: { shake: .7 } }).shake > cameraFor(light).shake);
});

test('the bag orders and filters without touching the pack, and the codex remembers', () => {
  assert.equal(BAG_SLOTS, 40);
  const pack = [{ id: 1, kind: 'gear', slot: 'head', rarity: 'common', lvl: 3, name: 'Cap' }, null, { id: 2, kind: 'gear', slot: 'weapon', rarity: 'epic', lvl: 2, name: 'Edge', arsenal: 'arsenal:elemental/fire-blade', element: 'fire', stats: {} }, { id: 3, kind: 'consumable', name: 'Draught' }];
  assert.deepEqual(bagView(pack).map((i) => i.id), [1, 2, 3]);
  assert.deepEqual(bagView(pack, { sort: 'rarity' }).map((i) => i.id), [2, 1, 3]);
  assert.deepEqual(bagView(pack, { filter: 'weapon' }).map((i) => i.id), [2]);
  assert.equal(pack.length, 4);
  const sum = weaponSummary(pack[2], 'ninja', 'oath-01', null);
  assert.ok(sum.dps > 0 && sum.lines.some((line) => line.includes('Fire')) && sum.delta === null);
  assert.equal(weaponSummary(pack[0], 'ninja', 'oath-01'), null);
  const store = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; } }, found = new Set();
  assert.deepEqual(noteFound(found, pack, store), ['arsenal:elemental/fire-blade']); assert.deepEqual(noteFound(found, pack, store), []);
  const sections = codexSections(found), all = sections.flatMap((s) => s.entries);
  assert.equal(all.length, allWeaponIds().length); assert.equal(all.filter((e) => e.found).length, 1);
});

test('a loadout is the drawn weapon, the off hand and the stowed one; a great weapon puts the shield away', async () => {
  const { readFileSync: read } = await import('node:fs');
  const source = read(new URL('../arsenal.js', import.meta.url), 'utf8');
  // arsenal.js needs the bundler's aliases, so the rule is checked on its text and on the contract it reads.
  assert.ok(/hand === 'both' \|\| hand === 'placed'/.test(source) && source.includes('export function loadoutParts'));
  assert.equal(weaponClassOf('arsenal:swords/greatsword').hand, 'both');
  assert.equal(weaponClassOf('arsenal:swords/saber').hand, 'right');
  for (const file of ['../actors.js', '../equipBody.js', '../../ui/charpanel.js']) {
    const text = read(new URL(file, import.meta.url), 'utf8');
    assert.ok(!/^import .*from '\.\/(arsenal|forge\/(contract|holds|index|material|rarity|kinds))\.js'/m.test(text) && !/^import .*arsenal-bag/m.test(text), `${file} loads the arsenal after the title`);
  }
});

test('a common pair sharing one material is finished once: twice would not compile, and the weapon would not be seen', async () => {
  const { finishForged } = await import('./rarity.js'), { Group, Mesh, BoxGeometry } = await import('three');
  const metal = new MeshStandardMaterial(), pair = [0, 1].map(() => { const h = new Group(); h.add(new Mesh(new BoxGeometry(.1, .6, .1), metal)); return h; });
  for (const h of pair) finishForged(h, { rarity: 0, element: 'fire' });
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>' };
  metal.onBeforeCompile(shader); assert.equal(shader.vertexShader.match(/uniform vec3 fgAxis/g).length, 1);
});

test('the orbit axis of legendary glyphs follows the shield or blade, with a single shell pass', () => {
  for (const [kind, axis] of [['shield', [0, 0, 1]], ['blade', [0, 1, 0]], ['bow', [1, 0, 0]]]) {
    const group = buildProceduralWeapon(proceduralRecord('fire', kind), { rarity: 4 });
    const mesh = group.getObjectByName('forge.fx');
    assert.equal(mesh.material.forceSinglePass, true);
    const { aFx, normal } = mesh.geometry.attributes;
    let glyphs = 0;
    for (let i = 0; i < aFx.count; i++) {
      if (aFx.getZ(i) !== 3) continue;
      glyphs++;
      assert.deepEqual(new Vector3().fromBufferAttribute(normal, i).toArray(), axis);
    }
    assert.ok(glyphs >= 32);
    group.userData.dispose();
  }
});

test('elemental finishes use defined interpolation ranges at every tier', () => {
  for (const element of ELEMENTS) for (const tier of [0, 1, 2, 3, 4]) for (const quality of ['high', 'low']) {
    const surface = forgeSurface({ element, tier, quality }), shader = STUB();
    surface.onBeforeCompile(shader);
    assert.ok(!shader.vertexShader.includes('dFdx') && !shader.vertexShader.includes('dFdy'), `${element} vertex shader stays derivative-free`);
    assert.ok(!shader.fragmentShader.includes('undefined') && !shader.vertexShader.includes('undefined'), `${element} t${tier} ${quality} has no undefined`);
    for (const [, a, b] of shader.fragmentShader.matchAll(/smoothstep\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,/g)) {
      assert.ok(Number(a) < Number(b), `${element} t${tier} ${quality} requires ordered smoothstep edges (${a}, ${b})`);
    }
    const cap = shader.fragmentShader.match(/fgGlow = min\(glow, vec3\(([\d.]+)\)\)/);
    assert.ok(cap && Number(cap[1]) < 1.85, `${element} t${tier} surface emissive cap stays below 1.85 (${cap?.[1]})`);
    surface.dispose();
  }
  for (const element of ELEMENTS) {
    const fx = forgeFx({ element, strength: 1 }), shader = STUB();
    fx.onBeforeCompile(shader);
    assert.equal(fx.forceSinglePass, true);
    for (const [, a, b] of shader.fragmentShader.matchAll(/smoothstep\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,/g)) {
      assert.ok(Number(a) < Number(b), `${element} fx requires ordered smoothstep edges (${a}, ${b})`);
    }
    fx.dispose();
  }
});

test('bladeGeometry carves a concave recessed fuller at LOD 1 (segments >= 16) and stays 6-vertex at LOD 2', async () => {
  const { bladeGeometry } = await import('./geometry.js');
  const lod1 = bladeGeometry({ length: 1, width: .08, thick: .02, segments: 24, fuller: true });
  assert.equal(lod1.triangles, 8 * 2 * 24, 'LOD 1 fuller uses the 8-vertex concave ring');
  const pos = lod1.geometry.getAttribute('position');
  const sampleRow = (targetY) => {
    let ridgeZ = 0, centerZ = Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - targetY) > 1e-4) continue;
      const x = Math.abs(pos.getX(i)), z = Math.abs(pos.getZ(i));
      if (x < 1e-4) centerZ = Math.min(centerZ, z);
      else if (z > ridgeZ) ridgeZ = z;
    }
    return { ridgeZ, centerZ };
  };
  const mid = sampleRow(10 / 24); // t ≈ 0.417 inside fuller channel
  assert.ok(mid.ridgeZ > .009 && mid.centerZ < mid.ridgeZ * .55 && mid.centerZ > mid.ridgeZ * .42,
    `mid-blade fuller trough is concave (${mid.centerZ.toFixed(5)} vs ridge ${mid.ridgeZ.toFixed(5)})`);
  const ricasso = sampleRow(1 / 24); // t ≈ 0.042 <= 0.08 solid ricasso
  assert.ok(Math.abs(ricasso.centerZ - ricasso.ridgeZ) < 1e-5, 'ricasso below t=0.08 is solid');
  const point = sampleRow(20 / 24); // t ≈ 0.833 >= 0.72 solid diamond point
  assert.ok(Math.abs(point.centerZ - point.ridgeZ) < 1e-5, 'point above t=0.72 is solid');
  lod1.geometry.dispose();

  const lod2 = bladeGeometry({ length: 1, width: .08, thick: .02, segments: 12, fuller: true });
  assert.equal(lod2.triangles, 6 * 2 * 12, 'LOD 2 fuller (< 16 segments) keeps the 6-vertex profile');
  lod2.geometry.dispose();

  // Verify every procedural weapon kind at LOD 2 stays comfortably under 1,350 tris.
  for (const kind of KINDS) for (const element of ELEMENTS) {
    const w = buildProceduralWeapon(proceduralRecord(element, kind), { lod: 2, rarity: 4 });
    const each = w.userData.triangles / (w.userData.forge.pair ? 2 : 1);
    assert.ok(each < 1350, `${element} ${kind} LOD 2 (${each}) stays under 1350 tris`);
    w.userData.dispose();
  }
});

test('common procedural weapons omit forge.fx to save a draw call, and tier 1 emits sparse motes only', () => {
  for (const kind of ['blade', 'daggers', 'axe']) {
    const common = buildProceduralWeapon(proceduralRecord('fire', kind), { lod: 1, rarity: 0 });
    const pair = common.userData.forge.pair;
    assert.equal(common.getObjectByName('forge.fx'), undefined, `${kind} tier 0 omits forge.fx`);
    assert.equal(common.userData.drawCalls, pair ? 2 : 1, `${kind} tier 0 saves 1 draw call per blade`);
    for (const node of NODES) assert.ok(common.getObjectByName(node), `${kind} tier 0 preserves ${node}`);
    common.userData.dispose();
  }
  const uncommon = buildProceduralWeapon(proceduralRecord('fire', 'blade'), { lod: 1, rarity: 1 });
  const fx = uncommon.getObjectByName('forge.fx');
  assert.ok(fx, 'tier 1 blade has subtle motes shell');
  const kinds = new Set();
  for (let i = 0; i < fx.geometry.attributes.aFx.count; i++) kinds.add(fx.geometry.attributes.aFx.getZ(i));
  assert.deepEqual([...kinds], [1], 'tier 1 shell contains motes (kind 1) only, no sheath or glyphs');
  uncommon.userData.dispose();
});

test('rarity.js uses ordered smoothsteps, stays below the 1.9 bloom cap, and steps cleanly across tiers 0..4', async () => {
  const { finishForged } = await import('./rarity.js'), { Group, Mesh, BoxGeometry } = await import('three');
  for (const tier of [0, 1, 2, 3, 4]) for (const element of [null, 'fire', 'frost', 'storm', 'light', 'shadow', 'nature']) {
    const holder = new Group(), model = new Group();
    const mat = new MeshStandardMaterial({ name: 'Tempered Steel' });
    model.add(new Mesh(new BoxGeometry(.06, .9, .016), mat));
    holder.add(model);
    const finish = finishForged(holder, { rarity: tier, element, quality: 'high', lod: 1 });
    const shader = STUB();
    mat.onBeforeCompile(shader);
    assert.ok(!shader.fragmentShader.includes('undefined') && !shader.vertexShader.includes('undefined'), `t${tier} ${element} shader has no undefined`);
    for (const [, a, b] of shader.fragmentShader.matchAll(/smoothstep\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,/g)) {
      assert.ok(Number(a) < Number(b), `rarity t${tier} ${element} requires ordered smoothstep (${a}, ${b})`);
    }
    const cap = shader.fragmentShader.match(/totalEmissiveRadiance = min\(totalEmissiveRadiance \+ fgAdd, vec3\(([\d.]+)\)\)/);
    assert.ok(cap && Number(cap[1]) < 1.85, `rarity t${tier} emissive cap < 1.85 (${cap?.[1]})`);
    for (const u of ['fgTint', 'fgCore']) {
      const c = shader.uniforms[u].value;
      assert.ok(Math.max(c.r, c.g, c.b) < 1.85, `rarity t${tier} ${element} ${u} stays below 1.85`);
    }
    if (tier === 0) {
      assert.ok(!shader.fragmentShader.includes('wire'), 'tier 0 has no inlaid wire');
      assert.equal(finish.meshes.length, 0, 'tier 0 adds no halo or shell');
    } else if (tier === 1) {
      assert.ok(shader.fragmentShader.includes('bevel') && shader.fragmentShader.includes('fgFold'), 'tier 1 has bevel catch and folded contrast');
      assert.equal(finish.meshes.length, 0, 'tier 1 adds no halo or shell');
    } else if (tier === 2) {
      assert.equal(finish.meshes.length, 1, 'tier 2 adds tight halo only');
      assert.equal(finish.meshes[0].name, 'forge.halo');
    } else {
      assert.equal(finish.meshes.length, 2, `tier ${tier} adds halo + fx shell`);
      assert.ok(shader.fragmentShader.includes('fgRuneEmit = mix'), `tier ${tier} adds recessed fuller Oath runes`);
    }
    finish.release?.();
    for (const m of finish.meshes) m.material?.dispose();
    mat.dispose();
  }
});

test('halo.js varies hMode across all 5 element archetypes, stays 1 quad, ordered smoothsteps, and <= 1.5 HDR', async () => {
  const { rarityHalo, haloMode } = await import('./halo.js');
  assert.equal(rarityHalo([0, 0, 0], [0, 1, 0], 0, 'fire'), null);
  assert.equal(rarityHalo([0, 0, 0], [0, 1, 0], 1, 'fire'), null);
  const expected = {
    light: 0, time: 0, tech: 0,
    storm: 1,
    frost: 2, arcane: 2, cosmic: 2,
    fire: 3, blood: 3, shadow: 3, poison: 3,
    water: 4, wind: 4, nature: 4, earth: 4,
  };
  const modes = new Set();
  for (const element of ELEMENTS) {
    const mode = haloMode(element);
    assert.equal(mode, expected[element], `${element} maps to halo archetype ${expected[element]}`);
    modes.add(mode);
    const halo = rarityHalo([0, .1, 0], [0, 1, 0], 4, element);
    assert.equal(halo.geometry.index.count / 3, 2, `${element} halo is 1 quad (2 tris)`);
    assert.equal(halo.material.forceSinglePass, true, `${element} halo keeps forceSinglePass`);
    assert.equal(halo.material.uniforms.hMode.value, mode, `${element} halo passes hMode uniform`);
    for (const [, a, b] of halo.material.fragmentShader.matchAll(/smoothstep\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,/g)) {
      assert.ok(Number(a) < Number(b), `halo ${element} requires ordered smoothstep (${a}, ${b})`);
    }
    const clamp = halo.material.fragmentShader.match(/min\(lit, vec3\(([\d.]+)\)\)/);
    assert.ok(clamp && Number(clamp[1]) <= 1.5, `halo output stays <= 1.5 (${clamp?.[1]})`);
    halo.material.dispose();
  }
  assert.equal(modes.size, 5, 'all 5 halo archetypes are used across the 15 Oath elements');
});
