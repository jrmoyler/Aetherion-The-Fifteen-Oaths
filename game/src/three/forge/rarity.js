// Rarity you can see on a forged (GLB) weapon. The same ladder the code-built weapons climb in their own shader:
//   common     worn and dull            uncommon   polished
//   rare       an element inlay glow on glancing angles, and the first halo (halo.js: what the play camera sees)
//   epic       the glow breathes, and a restrained sheath of the element runs the edge
//   legendary  a glint travels the weapon, motes gather and a rune ring turns at the guard
// Material work is a shader patch chained after the forged-metal patch; the shell is one extra additive mesh.
// `quality: 'low'` keeps the material tier and the halo and drops the shell; far weapons (lod 2) drop it too.
import { Color, Mesh, Vector2, Vector3, Box3 } from 'three';
import { fxPalette, hdr } from '../fx-palette.js';
import { FORGE_CLOCK } from './clock.js';
import { forgeFx } from './material.js';
import { shellGeometry } from './fx.js';
import { loaderName } from './holds.js';
import { rarityHalo } from './halo.js';

const ROUGH = [1.12, .85, .74, .64, .54], GLOW = [0, 0, .4, .6, .85];
const AX = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

// A cut brass lozenge flanked by twin dark channels. Work in each metal
// part's local frame, so changing grip, stowing or fading never swims the inlay.
const ETCH = /* glsl */`
  {
    float crossBlade = abs(vFgWidth);
    float diamond = abs(vFgA - .20) * 6. + crossBlade;
    float channel = abs(crossBlade - .165) + max(0., .072 - vFgA) * 3. + max(0., vFgA - .61) * .9;
    float d = min(abs(diamond - .30), channel);
    float aa = clamp(fwidth(d), .005, .18);
    float coverage = 1. - smoothstep(.09,.34,fwidth(vFgWidth));
    float groove = (1. - smoothstep(.058 - aa, .058 + aa, d)) * coverage;
    float wire = (1. - smoothstep(.028 - aa, .028 + aa, d)) * coverage;
    diffuseColor.rgb *= 1. - groove * .72;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.86,.48,.17), fgTint, .16), wire);
    roughnessFactor = mix(roughnessFactor, .27, wire);
  }`;

function finishMaterial(material, mesh, tier, element, quality) {
  if (material.userData.fgFinish !== undefined) return; // common is tier 0: a pair sharing a material was patched twice, would not compile, and went unseen
  const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
  const size = box.getSize(new Vector3()).toArray(), long = size.indexOf(Math.max(...size));
  const across = [0,1,2].filter(i => i !== long).sort((a,b) => size[b] - size[a])[0];
  const etch = quality !== 'low' && size[long] > .11 && size[across] > .015 &&
    /^(?:tempered steel|steel|bronze|aged bronze|iron|alloy|darksteel)\b/i.test(material.name);
  const width = { value: new Vector2((box.min.getComponent(across) + box.max.getComponent(across)) / 2, Math.max(.001, size[across])) };
  const tint = { value: new Color().fromArray(hdr(fxPalette(element).mid, 1.4)) };
  const span = { value: new Vector2(box.min.getComponent(long), Math.max(1e-3, size[long])) }, axis = { value: AX[long] };
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (etch) Object.assign(shader.uniforms, { fgAcross: { value: AX[across] }, fgWidth: width });
    Object.assign(shader.uniforms, { fgTint: tint, fgSpan: span, fgAxis: axis, fgTime: FORGE_CLOCK });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 fgAxis;\nuniform vec2 fgSpan;\nvarying float vFgA;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFgA = (dot(position, fgAxis) - fgSpan.x) / fgSpan.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 fgTint;\nuniform float fgTime;\nvarying float vFgA;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * ${ROUGH[tier].toFixed(2)}, .05, 1.);${tier === 0 ? '\ndiffuseColor.rgb *= .88;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float fgFr = pow(1. - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.), 4.);
          ${tier >= 2 ? `totalEmissiveRadiance += fgTint * fgFr * ${GLOW[tier].toFixed(2)}${tier >= 3 ? ' * (.8 + .2 * sin(fgTime * 2.3))' : ''};` : ''}
          ${tier >= 4 ? 'totalEmissiveRadiance += fgTint * (1. - smoothstep(0., .07, abs(vFgA - (fract(fgTime * .27) * 1.7 - .35)))) * (.25 + .6 * metalnessFactor);' : ''}
        }`);
    if (etch) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 fgAcross; uniform vec2 fgWidth; varying float vFgWidth;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFgWidth = (dot(position, fgAcross) - fgWidth.x) / fgWidth.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFgWidth;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + ETCH);
    }
  };
  material.customProgramCacheKey = () => `${prevKey?.() ?? ''}|fin${tier}${etch ? '-etch' : ''}`;
  material.userData.fgFinish = tier;
  material.needsUpdate = true;
}

/**
 * Finish every mesh under `holder` for a rarity, and add the element shell where the tier earns one.
 * @returns {{ tick: null, release: Function|null, meshes: Mesh[] }} `meshes` are the ones this added
 */
export function finishForged(holder, { rarity = 0, element = 'arcane', quality = 'high', lod = 1 } = {}) {
  const tier = Math.max(0, Math.min(4, rarity | 0)), key = element ?? 'arcane', added = [];
  holder.traverse((node) => { if (node.isMesh) for (const m of [node.material].flat()) finishMaterial(m, node, tier, key, quality); });
  if (tier < 2) return { tick: null, release: null, meshes: added };
  // The shell lives in the model's frame: from edge.base to edge.tip where the weapon has an edge, else its long side.
  const model = holder.children[0]; if (!model) return { tick: null, release: null, meshes: added };
  const node = (name) => model.getObjectByName(loaderName(name)) ?? model.getObjectByName(name);
  let a = node('edge.base')?.position.toArray(), b = node('edge.tip')?.position.toArray(), half = .035;
  if (!a || !b) {
    const at = model.position.clone(); model.position.set(0, 0, 0); model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model), size = box.getSize(new Vector3()).toArray(), c = box.getCenter(new Vector3()).toArray();
    model.position.copy(at);
    const long = size.indexOf(Math.max(...size)); a = [...c]; b = [...c]; a[long] -= size[long] * .45; b[long] += size[long] * .45; half = Math.min(.12, [...size].sort((x, y) => x - y)[1] * .4);
  }
  const halo = rarityHalo(a, b, tier, key); model.add(halo); added.push(halo);
  if (tier < 3 || quality === 'low' || lod !== 1) return { tick: null, release: () => halo.removeFromParent(), meshes: added };
  const points = []; for (let i = 0; i <= 6; i++) points.push(a.map((v, k) => v + (b[k] - v) * i / 6));
  const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize().toArray();
  const geometry = shellGeometry({
    paths: [{ points, half }], arcs: [], motes: [{ from: a, to: b, r: half * 1.6 }], glyphs: { centre: a, normal: dir, radius: Math.max(.07, half * 2.2) },
    budget: { sheath: .05, motes: 9, arcs: 0, glyphs: 8 },
  }, { tier, lod, key: `${holder.name}:${key}` });
  if (!geometry) return { tick: null, release: null, meshes: added };
  const material = forgeFx({ element: key, strength: tier >= 4 ? .8 : .5, quality });
  const shell = new Mesh(geometry, material); shell.name = 'forge.fx'; shell.renderOrder = 2; shell.castShadow = false;
  model.add(shell); added.push(shell);
  return { tick: null, release: () => { halo.removeFromParent(); shell.removeFromParent(); geometry.dispose(); }, meshes: added };
}
