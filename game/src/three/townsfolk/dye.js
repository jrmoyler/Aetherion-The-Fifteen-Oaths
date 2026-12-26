// A city dresses its people. The bodies are fixed paintings, so a dye changes the cloth in the shader: coloured
// cloth takes the first dye, grey cloth a little of the second, and anything the colour of skin or leather is left as painted.
import { BufferAttribute, Color, Matrix4, Vector3 } from 'three';

const pigment = (hex, strength) => {
  const c = new Color(hex), l = c.r * .2126 + c.g * .7152 + c.b * .0722 + .02;
  // Cap extreme dye chroma so dyed garments read as rich woven wool/linen instead of neon plastic.
  const s = strength * .76;
  return new Color(Math.min(1.55, 1 + (c.r / l - 1) * s), Math.min(1.55, 1 + (c.g / l - 1) * s), Math.min(1.55, 1 + (c.b / l - 1) * s));
};

/** Mark heads, hands and feet once per geometry: no dye ever reaches them. Joint weights blend from chest to chin, so a face goes by height instead. */
export function markSkin(mesh) {
  const g = mesh.geometry; if (g.attributes.aCloth) return;
  const { position, skinIndex, skinWeight } = g.attributes, bones = mesh.skeleton.bones, bare = bones.map((b) => /^(head|neck|hand|thumb|finger|foot|toe)/.test(b.name)), cloth = new Uint8Array(skinIndex.count);
  const inBind = (name) => { const i = bones.findIndex((b) => b.name === name); return i < 0 ? null : new Vector3().setFromMatrixPosition(new Matrix4().copy(mesh.skeleton.boneInverses[i]).invert()); };
  const neck = inBind('neck'), hips = inBind('hips'), reach = neck && hips ? (neck.y - hips.y) * .09 : 0, p = new Vector3();
  for (let i = 0; i < cloth.length; i++) { let w = 0;
    if (reach && p.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).y > neck.y - reach) { cloth[i] = 255 * Math.max(0, 1 - (p.y - neck.y + reach) / reach); if (!cloth[i]) continue; } for (let k = 0; k < 4; k++) if (bare[skinIndex.getComponent(i, k)]) w += skinWeight.getComponent(i, k); cloth[i] = Math.min(cloth[i] || 255, 255 * (1 - Math.max(0, Math.min(1, (w - .45) * 2.4)))); }
  g.setAttribute('aCloth', new BufferAttribute(cloth, 1, true));
}

export function dyeCloth(mesh, first, second, amount = .85) {
  markSkin(mesh);
  const m = mesh.material, dyes = { uDyeA: { value: pigment(first, .92) }, uDyeB: { value: pigment(second, .72) }, uDye: { value: amount } }, before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer); Object.assign(shader.uniforms, dyes);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCloth; varying float vCloth; varying vec3 vFolkBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth = aCloth; vFolkBind = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uDyeA, uDyeB; uniform float uDye; varying float vCloth; varying vec3 vFolkBind; float vFolkSkin = 0.; float vFolkFabric = 0.;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = sqrt(max(diffuseColor.rgb, 0.)); float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, .02);
        // Skin and leather run from red-brown to tan: red leads, blue trails, green sits in between.
        float hue = c.r >= hi - .001 && c.b <= lo + .03 ? (c.g - c.b) / max(hi - lo, .01) : -1.;
        float flesh = smoothstep(.18, .30, hue) * (1. - smoothstep(.74, .88, hue)) * smoothstep(.08, .20, sat);
        float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), coloured = smoothstep(.16, .36, sat), on = vCloth * (1. - flesh) * uDye;
        vFolkSkin = max(flesh, 1. - vCloth);
        vFolkFabric = on;
        // White cloth stays white. Lift near-black cloth gently before dyeing while keeping fold contrast.
        float lift = l + .05 * smoothstep(.004, .05, l) * (1. - smoothstep(.1, .4, l));
        float weave = .975 + .035 * sin(vFolkBind.x * 520. + vFolkBind.z * 520.) * sin(vFolkBind.y * 540.) + .018 * sin(vFolkBind.y * 190. + vFolkBind.x * 95.);
        diffuseColor.rgb = mix(diffuseColor.rgb, lift * mix(uDyeB, uDyeA, coloured) * weave, on * mix(.85 - .7 * smoothstep(.35, .7, l), 1., coloured)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .58, vFolkSkin * .65);
        roughnessFactor = mix(roughnessFactor, .84, vFolkFabric * .6);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 fv = normalize(vViewPosition); float fnv = clamp(dot(normal, fv), 0., 1.); float ffres = pow(1. - fnv, 3.);
        // Grazing woven-cloth sheen so robes and tunics read as tactile textiles.
        reflectedLight.indirectDiffuse += diffuseColor.rgb * ffres * .24 * vFolkFabric;
        // Warm subsurface scatter lift on skin shadow terminators (attenuated on very fair skin so facial planes never clip).
        #if NUM_DIR_LIGHTS > 0
          float fnl = dot(normal, directionalLights[0].direction);
          float fLum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
          float sss = smoothstep(-.35, .32, fnl) * (1. - smoothstep(.12, .60, fnl)) * smoothstep(.82, .20, fLum);
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.15, .52, .34) * sss * .20 * vFolkSkin;
        #endif
      }`);
  };
  m.customProgramCacheKey = () => `${key}|town-dye-6`;
}
