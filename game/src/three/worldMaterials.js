import * as THREE from 'three';
import { applySurfaceShading } from './surfaceState.js';
import { realmTerrainMaterial, createRealmWater } from './realmGround.js';
// Analytic mineral grain avoids image downloads while retaining world-space surface detail.
export function naturalMaterial(color, roughness = .92, masonry = false) {
  const albedo = new THREE.Color(color);
  // Pale limestone retains its warm hue without clipping under outdoor light.
  if (Math.max(albedo.r,albedo.g,albedo.b) > .65) albedo.multiplyScalar(.68);
  const mat = new THREE.MeshStandardMaterial({color: albedo, roughness});
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStonePosition;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 stoneLocal = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nstoneLocal = instanceMatrix * stoneLocal;\n#endif\nvStonePosition = (modelMatrix * stoneLocal).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStonePosition;
      float grain(vec3 p){return fract(sin(dot(floor(p),vec3(127.1,311.7,74.7)))*43758.5453);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 samplePos = vStonePosition * 23.0;
      vec3 footprint = fwidth(samplePos);
      float detail = 1. - smoothstep(.35, 1., max(footprint.x, max(footprint.y, footprint.z)));
      float g = mix(.5, grain(samplePos), detail);
      float strata = sin(vStonePosition.y * 5.4 + sin(vStonePosition.x*.17)*2.0);
      vec2 masonry = vec2(vStonePosition.x + vStonePosition.z, vStonePosition.y) / vec2(1.8,.65);
      masonry.x += mod(floor(masonry.y),2.)*.5;
      vec2 edge = min(fract(masonry),1.-fract(masonry));
      float seam = 1.-smoothstep(.012,.04,min(edge.x,edge.y));
      diffuseColor.rgb *= (.88 + g*.08 + strata*.035) * (1.-seam*.15*${masonry ? '1.' : '0.'});`);
  };
  mat.customProgramCacheKey = () => `natural-world-v3-${masonry ? "masonry" : "mineral"}`;
  return mat;
}
/**
 * Textured PBR material for sanctuary architecture. `maps` comes from architecture/surfaces.js
 * (tileable albedo / normal / roughness in metric UV space). A world-space macro variation breaks
 * tiling across large walls and plazas, and `envBoost` lifts image-based reflections for metals
 * (the scene environment intensity is deliberately low for stone and foliage).
 */
export function architectureMaterial(color, o = {}) {
  const albedo = new THREE.Color(color);
  const lum = Math.max(albedo.r, albedo.g, albedo.b);
  if (lum > .72) albedo.multiplyScalar(.72 / lum + (1 - .72 / lum) * .35);
  const maps = o.maps;
  const mat = new THREE.MeshStandardMaterial({
    color: albedo, roughness: maps ? (o.roughness ?? 1) : (o.roughness ?? .9), metalness: o.metalness ?? 0,
    map: maps?.map ?? null, normalMap: maps?.normalMap ?? null, roughnessMap: maps?.roughnessMap ?? null,
  });
  if (maps) {
    for (const t of [maps.map, maps.normalMap, maps.roughnessMap]) t.repeat.set(1 / maps.tile, 1 / maps.tile);
    mat.normalScale.set(maps.normalScale * (o.normal ?? 1), maps.normalScale * (o.normal ?? 1));
  }
  const macro = o.macro ?? .14, boost = o.envBoost ?? 1, wear = o.wear ?? .22, grime = o.grime ?? 1.6;
  mat.onBeforeCompile = shader => {
    // Paving and steps take rain, frost and scorch too; walls (vEdge.w >= 0) stay dry.
    // The round plazas are cylinder caps and carry no face size (vEdge.z 0): those are known by lying level.
    applySurfaceShading(shader, 'vArchWorld', '(vEdge.w<0.||vEdge.z<=0.&&abs(normalize(cross(dFdx(vArchWorld),dFdy(vArchWorld))).y)>.995?1.:0.)', '(vEdge.w<0.?1.:0.)');
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vArchWorld;\nattribute vec4 aEdge;\nvarying vec4 vEdge;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 archLocal = vec4(transformed,1.);\n#ifdef USE_INSTANCING\narchLocal = instanceMatrix * archLocal;\n#endif\nvArchWorld = (modelMatrix * archLocal).xyz;\nvEdge = aEdge;\nif (aEdge.z == 0. && normal.y > .97) vEdge.w = -1.;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vArchWorld;
      varying vec4 vEdge;
      float archHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float archNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(archHash(i),archHash(i+vec3(1,0,0)),f.x),mix(archHash(i+vec3(0,1,0)),archHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(archHash(i+vec3(0,0,1)),archHash(i+vec3(1,0,1)),f.x),mix(archHash(i+vec3(0,1,1)),archHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float archMacro = archNoise(vArchWorld*.09)*.65 + archNoise(vArchWorld*.31)*.35;
      diffuseColor.rgb *= 1. - ${macro.toFixed(3)} + archMacro * ${(macro * 2).toFixed(3)};
      // weathering from builder face coordinates (vEdge = u, v, width, height[<0: horizontal face])
      float archWear = 0., archGrime = 0., archRunoff = 0., archMoss = 0.;
      if (vEdge.z > 0.) {
        float fw = vEdge.z, fh = abs(vEdge.w);
        float d = min(min(vEdge.x, fw - vEdge.x), min(vEdge.y, fh - vEdge.y));
        archWear = (1. - smoothstep(.012, .085, d)) * (.55 + archNoise(vArchWorld * 7.) * .9);
        if (vEdge.w > 0.) {
          float reach = min(1.7, fh * .45);
          float contact = (1. - smoothstep(0., min(.55, fh * .22), vEdge.y)) * .28;    // tight ground-contact AO
          archGrime = contact + (1. - smoothstep(0., reach, vEdge.y)) * .36;          // contact grime / AO at the base
          archGrime += (1. - smoothstep(0., min(.45, fh * .2), fh - vEdge.y)) * .16;  // shadowed under the cap / eave
          float streak = archNoise(vec3((vArchWorld.x + vArchWorld.z) * 2.1, vArchWorld.y * .16, 3.));
          archRunoff = smoothstep(.55, .85, streak) * (1. - vEdge.y / max(fh, .01));
          archGrime += archRunoff * (.16 + .12 * uSurfaceAmbient.x);
          ${o.porous ? `// Lichen favours rough, damp recesses below the stonework.
          archMoss = smoothstep(.23, .49, archGrime) * smoothstep(.39, .77, archMacro + .21 * streak);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.093, .127, .053), archMoss * (.46 + .26 * uSurfaceAmbient.x));` : ''}
        }
      }
      diffuseColor.rgb *= (1. + archWear * ${wear.toFixed(3)}) * (1. - min(.72, archGrime * ${grime.toFixed(3)}));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      // Couple architectural weathering into roughness: burnished arris, matte grime/moss, slick rain runoff.
      roughnessFactor = clamp(roughnessFactor - archWear * .10 + min(.55, archGrime * .22) + archMoss * .24, .08, 1.);
      roughnessFactor = mix(roughnessFactor, .28, archRunoff * (.22 + .45 * uSurfaceAmbient.x));`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      radiance *= ${boost.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => `arch-v4-${!!o.porous}-${macro}-${boost}-${wear}-${grime}`;
  return mat;
}
/**
 * The continent's ground: Biome Triad's terrain shader with each realm's world settings (rock and strata on slopes,
 * sand ripples, wet shorelines, snow glints, lava crust), Aetherion's road, plaza and lava masks, and the surface-state
 * layer. Placement lives in realmGround.js; the shader itself is copied in biome-ground.generated.js.
 */
export function terrainMaterial(quality = 'high') { return realmTerrainMaterial(quality); }
/** Sea and marsh pool with Biome Triad's water (see createRealmWater for the quality gating of reflections). */
export function realmWater(ctx, options) { return createRealmWater(ctx, options); }

export function pavingMaterial(color) {
  const material=new THREE.MeshStandardMaterial({color,roughness:.88});
  material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPaving;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvPaving=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vPaving;
    float stoneHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 stoneUV=vPaving.xz/vec2(2.4,1.6);
    stoneUV.x+=mod(floor(stoneUV.y),2.)*.5;
    vec2 edge=min(fract(stoneUV),1.-fract(stoneUV));
    float aa=max(fwidth(stoneUV.x),fwidth(stoneUV.y));
    float grout=1.-smoothstep(.012-aa,.025+aa,min(edge.x,edge.y));
    float slab=stoneHash(floor(stoneUV));
    float wear=sin(vPaving.x*11.+sin(vPaving.z*17.))*sin(vPaving.z*8.);
    diffuseColor.rgb*=.78+slab*.24+wear*.018;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.40,grout);`);
  };return material;
}
