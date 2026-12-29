// Rarity you can see on a forged (GLB) weapon. The same ladder the code-built weapons climb in their own shader:
//   common     weathered forged iron hammer patina + dark fuller, no inlay or glow
//   uncommon   polished bevel edge-catch + crisp darkened fuller + folded-steel contrast
//   rare       element-matched cut lozenge + twin fuller channels + glancing Oath rim sheen + tight halo
//   epic       recessed breathing Oath glyphs inside the fuller channel + restrained edge sheath + wider halo
//   legendary  mythic Oath rune-script lighting sequentially with traveling glint (<= 1.84) + gold-hearted halo & rune ring
// Material work is a shader patch chained after the forged-metal patch; the shell is one extra additive mesh.
// `quality: 'low'` keeps the material tier and the halo and drops the shell; far weapons (lod 2) drop it too.
import { Color, Mesh, Vector2, Vector3, Box3 } from 'three';
import { fxPalette, hdr } from '../fx-palette.js';
import { FORGE_CLOCK } from './clock.js';
import { forgeFx } from './material.js';
import { shellGeometry } from './fx.js';
import { loaderName } from './holds.js';
import { rarityHalo } from './halo.js';
import { reliefPalette } from './relief.js';

const ROUGH = [1.15, .86, .74, .64, .54], GLOW = [0, 0, .4, .6, .85];
const SURFACE_HDR_CAP = 1.84; // strictly < 1.85 (below 1.9 bloom threshold)
const AX = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

// Tier-aware forged blade work in each metal part's local frame (never swims when gripping, stowing or fading):
//   T0: weathered hammer patina + dark stamped fuller groove (no inlay wire, no glow)
//   T1: polished bevel edge-catch + crisp darkened fuller + folded-steel contrast
//   T2: element-matched cut lozenge + twin inlaid fuller channels
//   T3: recessed breathing Oath glyphs inside the fuller channel
//   T4: sequential mythic Oath rune-script ignition traveling along the fuller
function etchGlsl(tier) {
  let code = /* glsl */`
  {
    float crossBlade = abs(vFgWidth);
    float coverage = 1. - smoothstep(.09, .34, fwidth(vFgWidth));`;
  if (tier === 0) {
    code += /* glsl */`
    // Tier 0 (Common): weathered forged iron hammer patina + single dark fuller, zero inlay or glow.
    float pat = fract(sin(dot(floor(vec2(vFgA * 38., vFgWidth * 18.)), vec2(41.3, 289.1))) * 43758.5);
    diffuseColor.rgb *= .88 + .16 * pat;
    roughnessFactor = clamp(roughnessFactor + (.5 - pat) * .12, .12, 1.);
    float fullerD = crossBlade + max(0., .08 - vFgA) * 3. + max(0., vFgA - .62) * 1.1;
    float fAA = clamp(fwidth(fullerD), .005, .18);
    float groove = (1. - smoothstep(.11 - fAA, .11 + fAA, fullerD)) * coverage;
    diffuseColor.rgb *= 1. - groove * .48;
    roughnessFactor = mix(roughnessFactor, .76, groove * .55);`;
  } else if (tier === 1) {
    code += /* glsl */`
    // Tier 1 (Uncommon): polished bevel edge-catch + crisp darkened fuller + folded-steel contrast.
    float bevel = smoothstep(.30, .48, crossBlade) * coverage;
    diffuseColor.rgb *= 1. + bevel * .14;
    roughnessFactor = mix(roughnessFactor, max(.14, roughnessFactor * .66), bevel);
    float fgFoldP = vFgWidth * 62. + sin(vFgA * 22. + vFgWidth * 9.) * 2.6;
    float fgFold = sin(fgFoldP) * (1. - smoothstep(.55, 2.6, fwidth(fgFoldP))) * (1. - bevel);
    diffuseColor.rgb *= 1. + fgFold * .07;
    roughnessFactor = clamp(roughnessFactor + fgFold * .08, .06, 1.);
    float fullerD = crossBlade + max(0., .075 - vFgA) * 3. + max(0., vFgA - .62) * 1.0;
    float fAA = clamp(fwidth(fullerD), .005, .18);
    float groove = (1. - smoothstep(.11 - fAA, .11 + fAA, fullerD)) * coverage;
    diffuseColor.rgb *= 1. - groove * .56;
    roughnessFactor = mix(roughnessFactor, .62, groove * .5);`;
  } else {
    code += /* glsl */`
    // Tier 2+ (Rare / Epic / Legendary): element-matched cut lozenge + twin fuller channels.
    float diamond = abs(vFgA - .20) * 6. + crossBlade;
    float channel = abs(crossBlade - .165) + max(0., .072 - vFgA) * 3. + max(0., vFgA - .61) * .9;
    float d = min(abs(diamond - .30), channel);
    float aa = clamp(fwidth(d), .005, .18);
    float groove = (1. - smoothstep(.058 - aa, .058 + aa, d)) * coverage;
    float wire = (1. - smoothstep(.028 - aa, .028 + aa, d)) * coverage;
    diffuseColor.rgb *= 1. - groove * .72;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(fgInlay, fgTint * .6, .22), wire);
    roughnessFactor = mix(roughnessFactor, .24, wire);`;
    if (tier >= 3) {
      code += /* glsl */`
    // Recessed Oath rune-script inside the fuller channel (T3 breathing, T4 sequential mythic ignition).
    float fgRSpan = smoothstep(.08, .14, vFgA) * (1. - smoothstep(.58, .66, vFgA));
    float fgRBand = (1. - smoothstep(.12, .22, crossBlade)) * fgRSpan;
    float fgRC = vFgA * 22.;
    float fgRId = floor(fgRC);
    float fgRH = fract(sin(fgRId * 127.1 + 31.7) * 43758.5);
    vec2 fgRq = vec2((vFgWidth / .14) * (step(.5, fgRH) * 2. - 1.), fract(fgRC) - .5);
    float fgRDia = abs(abs(fgRq.x) * .85 + abs(fgRq.y) - .34) - .07;
    float fgRBar = max(abs(fgRq.x - fgRq.y * (.35 + .45 * fract(fgRH * 11.))) - .06, abs(fgRq.y) - .36);
    float fgRSdf = min(fgRDia, fgRBar);
    float fgRAA = clamp(fwidth(fgRSdf) * .75, .01, .16);
    float fgRCov = (1. - smoothstep(.18, .55, fwidth(fgRC))) * coverage;
    float fgRune = (1. - smoothstep(-fgRAA, fgRAA, fgRSdf)) * fgRBand * fgRCov;
    diffuseColor.rgb *= 1. - fgRune * .45;`;
      if (tier === 3) {
        code += /* glsl */`
    float fgBreath = .52 + .48 * sin(fgTime * 2.2 - vFgA * 5.2 + fgRH * 3.14);
    fgRuneEmit = mix(fgTint, fgCore, .4) * fgRune * fgBreath * .95;`;
      } else {
        code += /* glsl */`
    float fgWave = fract(fgTime * .30) * 1.45 - .20;
    float fgIgnite = exp(-pow((vFgA - fgWave) * 7.5, 2.));
    float fgSeq = .40 + .60 * fgIgnite + .22 * sin(fgTime * 2.8 - fgRId * .65);
    fgRuneEmit = mix(fgTint, fgCore, clamp(.38 + fgIgnite * .62, 0., 1.)) * fgRune * fgSeq * 1.15;`;
      }
    }
  }
  code += '\n  }';
  return code;
}

function finishMaterial(material, mesh, tier, element, quality) {
  if (material.userData.fgFinish !== undefined) return; // common is tier 0: a pair sharing a material was patched twice, would not compile, and went unseen
  const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
  const size = box.getSize(new Vector3()).toArray(), long = size.indexOf(Math.max(...size));
  const across = [0, 1, 2].filter(i => i !== long).sort((a, b) => size[b] - size[a])[0];
  const etch = quality !== 'low' && size[long] > .11 && size[across] > .015 &&
    /^(?:tempered steel|steel|bronze|aged bronze|iron|alloy|darksteel)\b/i.test(material.name);
  const width = { value: new Vector2((box.min.getComponent(across) + box.max.getComponent(across)) / 2, Math.max(.001, size[across])) };
  const pal = fxPalette(element);
  const tint = { value: new Color().fromArray(hdr(pal.mid, 1.35)) };
  const core = { value: new Color().fromArray(hdr(pal.core, 1.55)) };
  const inlay = { value: reliefPalette(element).accent.color.clone() };
  const span = { value: new Vector2(box.min.getComponent(long), Math.max(1e-3, size[long])) }, axis = { value: AX[long] };
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (etch) Object.assign(shader.uniforms, { fgAcross: { value: AX[across] }, fgWidth: width });
    Object.assign(shader.uniforms, { fgTint: tint, fgCore: core, fgInlay: inlay, fgSpan: span, fgAxis: axis, fgTime: FORGE_CLOCK });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 fgAxis;\nuniform vec2 fgSpan;\nvarying float vFgA;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFgA = (dot(position, fgAxis) - fgSpan.x) / fgSpan.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 fgTint;\nuniform vec3 fgCore;\nuniform vec3 fgInlay;\nuniform float fgTime;\nvarying float vFgA;\nvec3 fgRuneEmit = vec3(0.);')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * ${ROUGH[tier].toFixed(2)}, .05, 1.);${tier === 0 ? '\ndiffuseColor.rgb *= .84;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 fgAdd = fgRuneEmit;
          float fgFr = pow(1. - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.), 4.);
          ${tier >= 2 ? `fgAdd += fgTint * fgFr * ${GLOW[tier].toFixed(2)}${tier >= 3 ? ' * (.8 + .2 * sin(fgTime * 2.3))' : ''};` : ''}
          ${tier >= 4 ? 'fgAdd += mix(fgTint, fgCore, .45) * (1. - smoothstep(.0, .07, abs(vFgA - (fract(fgTime * .27) * 1.7 - .35)))) * (.25 + .6 * metalnessFactor);' : ''}
          totalEmissiveRadiance = min(totalEmissiveRadiance + fgAdd, vec3(${SURFACE_HDR_CAP.toFixed(2)}));
        }`);
    if (etch) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 fgAcross; uniform vec2 fgWidth; varying float vFgWidth;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFgWidth = (dot(position, fgAcross) - fgWidth.x) / fgWidth.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFgWidth;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + etchGlsl(tier));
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
  if (!geometry) return { tick: null, release: () => halo.removeFromParent(), meshes: added };
  const material = forgeFx({ element: key, strength: tier >= 4 ? .8 : .5, quality });
  const shell = new Mesh(geometry, material); shell.name = 'forge.fx'; shell.renderOrder = 2; shell.castShadow = false;
  model.add(shell); added.push(shell);
  return { tick: null, release: () => { halo.removeFromParent(); shell.removeFromParent(); geometry.dispose(); }, meshes: added };
}
