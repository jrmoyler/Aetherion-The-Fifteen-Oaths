// Loads a town's plaza pieces and sets them out as laid down by plazaLayout.js: one mesh per surface, holding every
// piece at both levels of detail; the index list says which pieces are near enough to deserve the finer one.
// Fetched when a town first comes close, never before the title.
import * as THREE from 'three';
import { architectureMaterial } from '../worldMaterials.js';
import { surfaceMaps } from './surfaces.js';
import { toWorld } from './gen.js';
import { weathered } from '../weathering.js';

const base = (import.meta.env?.BASE_URL ?? '/') + 'assets/sanctuary/';

/** The packed models as { 'hero': { stone: { position, normal, ink, index, span }, ... }, 'hero.far': ... }. */
export function readPieces(buffer) {
  const view = new DataView(buffer), head = view.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, head))), start = 28 + head;
  const array = (i) => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], at = start + v.byteOffset, wide = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
    return new wide(buffer, at, v.byteLength / wide.BYTES_PER_ELEMENT);
  };
  return Object.fromEntries(doc.nodes.map((n) => [n.name, Object.fromEntries(doc.meshes[n.mesh].primitives.map((p) => [p.extras.surface,
    { position: array(p.attributes.POSITION), normal: array(p.attributes.NORMAL), ink: array(p.attributes.COLOR_0), index: array(p.indices), span: n.scale[0] / 32767 }]))]));
}

/** Every placed copy of every piece that has `surface`, as one geometry in town space. */
export function gather(pieces, placed, surface, far) {
  return merge(placed.map((p) => [p, pieces[p.name + (far ? '.far' : '')]?.[surface]]).filter(([, g]) => g));
}

function merge(parts) {
  if (!parts.length) return null;
  let vertices = 0, corners = 0; for (const [, g] of parts) { vertices += g.position.length / 4; corners += g.index.length; }
  const position = new Float32Array(vertices * 3), normal = new Int8Array(vertices * 4), ink = new Uint8Array(vertices * 4), index = new (vertices > 65535 ? Uint32Array : Uint16Array)(corners);
  let v = 0, k = 0;
  for (const [p, g] of parts) {
    const c = Math.cos(p.ry), s = Math.sin(p.ry), P = g.position, N = g.normal, n = P.length / 4;
    for (let i = 0; i < n; i++) {
      const o = i * 4, x = P[o] * g.span, z = P[o + 2] * g.span, q = (v + i) * 3, m = (v + i) * 4;
      position[q] = p.x + x * c + z * s; position[q + 1] = .16 + P[o + 1] * g.span; position[q + 2] = p.z - x * s + z * c;
      normal[m] = N[o] * c + N[o + 2] * s; normal[m + 1] = N[o + 1]; normal[m + 2] = N[o + 2] * c - N[o] * s;
    }
    ink.set(g.ink, v * 4);
    for (let i = 0; i < g.index.length; i++) index[k++] = g.index[i] + v;
    v += n;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(ink, 4, true)); geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere(); return geometry;
}

const FINE = { hero: 46, relic: 34 };          // metres within which a piece is drawn in full; the small ones, 20

/** One geometry with both levels of every piece. `choose(fine)` fills the index list from a Set of piece numbers. */
export function levelled(pieces, placed, surface) {
  const parts = [], spans = [];
  let at = 0;
  placed.forEach((p, i) => {
    const near = pieces[p.name]?.[surface], far = pieces[`${p.name}.far`]?.[surface], span = [];
    for (const g of [near, far]) { if (g) parts.push([p, g]); const n = g ? g.index.length : 0; span.push([at, at + n]); at += n; }
    spans[i] = span;
  });
  const geometry = merge(parts); if (!geometry) return null;
  const all = geometry.index.array, live = all.slice();
  geometry.setIndex(new THREE.BufferAttribute(live, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.userData.choose = (fine) => {
    let n = 0; spans.forEach(([near, far], i) => { const [a, b] = fine.has(i) ? near : far; live.set(all.subarray(a, b), n); n += b - a; });
    geometry.index.needsUpdate = true; geometry.setDrawRange(0, n);
  };
  return geometry;
}

// grain: tile of architecture/surfaces.js laid over the piece from the side each face looks at, and how strongly it shows.
const SURFACES = {
  stone: { grain: ['plaster', .9, .55], roughness: 1, envBoost: 1 },
  metal: { grain: ['metal', .8, .5], roughness: .62, metalness: .82, envBoost: 3 },
  wood: { grain: ['wood', .7, .6], roughness: .9, envBoost: 1 },
  cloth: { grain: ['cloth', .35, .35], roughness: .92, envBoost: 1, two: true },
  glow: { roughness: .34, envBoost: 1.5 },
};

export function createPlazaMaterials({ low, wind, dusk, foreground }) {
  const out = {};
  for (const [name, o] of Object.entries(SURFACES)) {
    const mat = out[name] = architectureMaterial('#ffffff', { roughness: o.roughness, metalness: o.metalness ?? 0, envBoost: o.envBoost, macro: .08 });
    mat.name = `plaza.${name}`; mat.color.set('#ffffff'); mat.vertexColors = true; if (o.two) mat.side = THREE.DoubleSide;
    const maps = o.grain && !low ? surfaceMaps(o.grain[0], '', 256) : null, before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    const triRelief = !!(maps && name !== 'cloth');
    mat.customProgramCacheKey = () => `${key}:plaza-4:${name}:${!!maps}`;
    mat.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vPiece, vPieceN;${triRelief ? '\nvarying vec3 vPieceX, vPieceZ;' : ''}${name === 'cloth' ? '\nuniform vec3 uCityWind;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPiece=position; vPieceN=normal;${triRelief ? '\nvPieceX=normalize(normalMatrix*vec3(1.,0.,0.)); vPieceZ=normalize(normalMatrix*vec3(0.,0.,1.));' : ''}${name === 'cloth' ? `
          float loose=1.-color.a; vec2 blow=vec2(dot(uCityWind.xy,modelMatrix[0].xz),dot(uCityWind.xy,modelMatrix[2].xz));
          transformed.xz+=blow*loose*loose*(.05+.03*sin(uCityWind.z*2.1+position.x*.8+position.z*.6-loose*5.));` : ''}`);
      if (name === 'cloth' || name === 'glow') shader.uniforms.uCityWind = wind;
      if (maps) shader.uniforms.uGrain = { value: maps.map };
      if (triRelief) {
        shader.uniforms.uGrainNormal = { value: maps.normalMap };
        shader.uniforms.uGrainRough = { value: maps.roughnessMap };
      }
      if (name === 'glow') shader.uniforms.uDusk = dusk;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPiece, vPieceN;${triRelief ? '\nvarying vec3 vPieceX, vPieceZ;\nuniform sampler2D uGrainNormal, uGrainRough;' : ''}${maps ? '\nuniform sampler2D uGrain;' : ''}${name === 'glow' ? '\nuniform float uDusk;\nuniform vec3 uCityWind;' : ''}`)
        // Colours are stored as square roots: eight bits then hold the darks. Alpha is how rough the maker left it.
        .replace('#include <color_fragment>', `vec3 ink=vColor.rgb*vColor.rgb; diffuseColor.rgb*=ink;
          float groundAO=1.-smoothstep(0.,.55,max(0.,vPiece.y-.16));
          float skyUp=smoothstep(.45,.95,vPieceN.y)*(1.-groundAO*.6);
          ${maps ? `vec3 side=pow(abs(vPieceN),vec3(5.)); side/=max(side.x+side.y+side.z,1.e-5); vec3 at=vPiece/${o.grain[1].toFixed(2)};
          float grain=texture2D(uGrain,at.zy).r*side.x+texture2D(uGrain,at.xz).r*side.y+texture2D(uGrain,at.xy).r*side.z;
          diffuseColor.rgb*=mix(1.,grain*1.32,${o.grain[2].toFixed(2)});` : ''}
          ${name !== 'glow' ? `
          diffuseColor.rgb*=1.-groundAO*${name === 'cloth' ? '.12' : '.26'};
          ${name === 'metal'
            ? 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.76,.86,.84),skyUp*.16);'
            : name !== 'cloth'
              ? 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.88+vec3(.07,.068,.062),skyUp*.22);'
              : ''}` : ''}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness*${name === 'cloth' ? '1.' : 'vColor.a'},.12,1.);
          ${triRelief ? `
          float grainR=texture2D(uGrainRough,at.zy).g*side.x+texture2D(uGrainRough,at.xz).g*side.y+texture2D(uGrainRough,at.xy).g*side.z;
          roughnessFactor=clamp(mix(roughnessFactor,roughnessFactor*(.74+.52*grainR),.65)+(.68-grain)*.16,.12,1.);` : ''}
          ${name === 'metal' ? `
          float inkLum=dot(ink,vec3(.3,.59,.11));
          float metalCrevice=1.-smoothstep(.04,.28,inkLum);
          float metalBevel=smoothstep(.32,.75,inkLum)*(1.-groundAO);
          roughnessFactor=clamp(roughnessFactor+metalCrevice*.28-metalBevel*.16+groundAO*.18+skyUp*.08,.12,1.);` : name !== 'glow' ? `
          roughnessFactor=clamp(roughnessFactor+groundAO*.18+skyUp*.08,.12,1.);` : ''}`);
      if (triRelief) {
        // Real triplanar normal-map relief blended cleanly in view space with distance fade.
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec3 nx=texture2D(uGrainNormal,at.zy).xyz*2.-1.;
            vec3 ny=texture2D(uGrainNormal,at.xz).xyz*2.-1.;
            vec3 nz=texture2D(uGrainNormal,at.xy).xyz*2.-1.;
            vec3 deltaObj=vec3(ny.x*side.y+nz.x*side.z,nx.y*side.x+nz.y*side.z,nx.x*side.x+ny.y*side.y);
            vec3 pY=normalize(cross(vPieceZ,vPieceX));
            float nStrength=${name === 'stone' ? '.42' : name === 'wood' ? '.36' : '.24'}*(1.-smoothstep(22.,68.,vViewPosition.z)*.75);
            vec3 deltaView=(vPieceX*deltaObj.x+pY*deltaObj.y+vPieceZ*deltaObj.z)*nStrength;
            deltaView-=normal*dot(deltaView,normal);
            normal=normalize(normal+deltaView);
          }`);
      }
      if (name === 'cloth') {
        // Velvet grazing sheen scaled by incident light so folds catch soft edge lustre.
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          {
            float clothRim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
            vec3 velvet=(diffuseColor.rgb*.55+vec3(.06))*clothRim*(.28+.42*clamp(length(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse),0.,1.2));
            reflectedLight.indirectSpecular+=min(velvet,vec3(.45));
          }`);
      }
      if (name === 'glow') {
        // Backlit glass & crystal with position-phased living shimmer strictly below the 1.9 bloom threshold.
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {
            float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float fresnel=rim*rim*rim;
            float pulse=.92+.08*sin(uCityWind.z*2.4+vPiece.x*.9+vPiece.y*1.7+vPiece.z*.8);
            vec3 glowRad=(ink*(.35+1.32*uDusk)*(1.-.62*rim)+sqrt(ink)*fresnel*(.55+.30*uDusk))*pulse;
            totalEmissiveRadiance=min(totalEmissiveRadiance+glowRad,vec3(1.85));
          }`);
      }
    };
    if (name !== 'glow') weathered(mat, { amount: .8 });
    foreground.bind(mat, `metal.gold`);          // any of them may stand between the lens and the hero
  }
  return out;
}

/** Fetches and builds the pieces of one town: { group, update(x, z) }, the position being the player's. */
export async function furnish(m, materials, { low, shadows }) {
  const response = await fetch(`${base}${m.id}.bin`); if (!response.ok) throw Error(`plaza pieces ${response.status}`);
  const pieces = readPieces(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const group = new THREE.Group(), geometries = []; group.name = `${m.id}:plaza`;
  for (const [surface, material] of Object.entries(materials)) {
    const geometry = low ? gather(pieces, m.plaza, surface, true) : levelled(pieces, m.plaza, surface); if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material); mesh.name = `${group.name}:${surface}`; mesh.castShadow = shadows && surface !== 'glow'; mesh.receiveShadow = surface !== 'glow';
    mesh.matrixAutoUpdate = false; group.add(mesh); if (!low) geometries.push(geometry);
  }
  const spots = m.plaza.map((p) => [...toWorld(m, p.x, p.z), FINE[p.name] ?? 20]);
  let fine = null;
  const update = (x, z) => {
    if (low) return;
    // A piece keeps its level for three metres past the line, so walking along it does not flicker.
    const next = new Set(); spots.forEach(([px, pz, reach], i) => { if (Math.hypot(px - x, pz - z) < reach + (fine?.has(i) ? 3 : 0)) next.add(i); });
    if (fine && next.size === fine.size && [...next].every((i) => fine.has(i))) return;
    fine = next; for (const g of geometries) g.userData.choose(fine);
  };
  return { group, update };
}
