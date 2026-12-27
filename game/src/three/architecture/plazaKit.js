// Loads a town's plaza pieces and sets them out as laid down by plazaLayout.js: one mesh per surface, holding every
// piece at both levels of detail; the index list says which pieces are near enough to deserve the finer one.
// Fetched when a town first comes close, never before the title.
import * as THREE from 'three';
import { architectureMaterial } from '../worldMaterials.js';
import { surfaceMaps } from './surfaces.js';
import { toWorld } from './gen.js';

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
    mat.customProgramCacheKey = () => `${key}:plaza-3:${name}:${!!maps}`;
    mat.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vPiece, vPieceN;${name === 'cloth' ? '\nuniform vec3 uCityWind;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPiece=position; vPieceN=normal;${name === 'cloth' ? `
          float loose=1.-color.a; vec2 blow=vec2(dot(uCityWind.xy,modelMatrix[0].xz),dot(uCityWind.xy,modelMatrix[2].xz));
          transformed.xz+=blow*loose*loose*(.05+.03*sin(uCityWind.z*2.1+position.x*.8+position.z*.6-loose*5.));` : ''}`);
      if (name === 'cloth') shader.uniforms.uCityWind = wind;
      if (maps) shader.uniforms.uGrain = { value: maps.map };
      if (name === 'glow') shader.uniforms.uDusk = dusk;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPiece, vPieceN;${maps ? '\nuniform sampler2D uGrain;' : ''}${name === 'glow' ? '\nuniform float uDusk;' : ''}`)
        // Colours are stored as square roots: eight bits then hold the darks. Alpha is how rough the maker left it.
        .replace('#include <color_fragment>', `vec3 ink=vColor.rgb*vColor.rgb; diffuseColor.rgb*=ink;
          ${maps ? `vec3 side=pow(abs(vPieceN),vec3(5.)); side/=side.x+side.y+side.z; vec3 at=vPiece/${o.grain[1].toFixed(2)};
          float grain=texture2D(uGrain,at.zy).r*side.x+texture2D(uGrain,at.xz).r*side.y+texture2D(uGrain,at.xy).r*side.z;
          diffuseColor.rgb*=mix(1.,grain*1.32,${o.grain[2].toFixed(2)});` : ''}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness*${name === 'cloth' ? '1.' : 'vColor.a'},.12,1.);`);
      if (maps && name !== 'cloth') {
        // Same triplanar grain as the albedo, with surface-specific gloss and
        // a shallow slope normal. Preserve the baked AO in vertex colours.
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
          vec3 across = cross(dp2, normal), along = cross(normal, dp1);
          float area = dot(dp1, across);
          float relief = ${name === 'stone' ? '.0035' : name === 'wood' ? '.002' : '.0008'};
          vec3 ridge = (across*dFdx(grain) + along*dFdy(grain)) * sign(area) * relief / max(abs(area), 1.e-8);
          normal = normalize(normal - ridge / max(1., length(ridge)*4.));
          roughnessFactor = clamp(roughnessFactor + (.68 - grain)*.27, .12, 1.);`);
      }
      if (name === 'glow') {
        // Backlit glass retains a coloured body at dusk. At grazing angles
        // narrow highlights pick out the shoulder of the vessel or lantern.
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float rim = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
          float fresnel = rim * rim * rim;
          totalEmissiveRadiance += ink * (.35 + 1.35*uDusk) * (1. - .62*rim)
            + sqrt(ink) * fresnel * (.58 + .32*uDusk);`);
      }
    };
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
