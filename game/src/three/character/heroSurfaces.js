// Companion masks for the painted, single-texture hero rigs. Keep the GLBs
// immutable and give every live body its own material and weather response.
import { Color, DataTexture, TextureLoader } from 'three';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { smoothPortrait } from './portraitNormals.js';
import { fitPortrait } from './portrait.js';
import { bindDetail } from '../char-material-detail.js';
import { probeRim, withRim } from '../char-material-rim.js';

// Matches the author's dry factor. Binding it up front prevents a second
// shader compile when a streamed map arrives in the middle of a camera pan.
const dry = new DataTexture(new Uint8Array([255, 209, 0, 255]), 1, 1);
dry.needsUpdate = true;
const loader = new TextureLoader();
const live = new Map();

function assign(material, map) {
  material.aoMap = material.roughnessMap = material.metalnessMap = map;
}

function request(url, material, load) {
  let entry = live.get(url);
  if (!entry) {
    entry = { users: new Set() };
    live.set(url, entry);
    entry.ready = Promise.resolve().then(() => load(url)).then(texture => {
      if (!entry.users.size) { texture.dispose(); return false; }
      texture.flipY = false;
      entry.texture = texture;
      for (const m of entry.users) assign(m, texture);
      return true;
    }, () => {
      // Old offline caches can contain only the GLB. Keep the painted hero
      // and its dry factor, and allow a future spawn to try the map again.
      if (live.get(url) === entry) live.delete(url);
      return false;
    });
  }
  entry.users.add(material);
  if (entry.texture) assign(material, entry.texture);
  material.addEventListener('dispose', function release() {
    material.removeEventListener('dispose', release);
    entry.users.delete(material);
    assign(material, dry);
    if (entry.users.size) return;
    if (live.get(url) === entry) live.delete(url);
    entry.texture?.dispose();
  });
  return entry.ready;
}

// Multi-class PBR micro-detail driven by ORM weights (masked off portrait skin)
// using the shared procedural cmDetailTex: brushed/Damascus metal, pebbled leather,
// and clearcoat-equivalent lacquer glare.
const DETAIL_METAL_LEATHER = /* glsl */`
{
  vec3 hsDx = dFdx(-vViewPosition), hsDy = dFdy(-vViewPosition);
  float nearDetail = 1. - smoothstep(.004, .016, max(length(hsDx), length(hsDy)));
  float nonSkin = 1. - hsSkinMask;
  if (nearDetail > .002 && nonSkin > .002) {
    vec3 an = pow(abs(hsRestN), vec3(4.));
    an /= (an.x + an.y + an.z + 1.e-5);
    float bevel = clamp(length(fwidth(normalize(vNormal))) / max(length(fwidth(-vViewPosition)) * 85., 1.e-4), 0., 1.);
    // Steel & brass (metalnessFactor > 0.45): brushed streaks, Damascus fold contrast, convex bevel glint.
    float metalW = smoothstep(.42, .56, metalnessFactor) * nonSkin;
    if (metalW > .01) {
      vec3 qm = hsRestP / .11;
      float brush = (texture2D(cmDetailTex, qm.zy).b * an.x + texture2D(cmDetailTex, qm.xz).b * an.y + texture2D(cmDetailTex, qm.xy).b * an.z) * 2. - 1.;
      float foldPhase = 780. * (hsRestP.x + .29 * hsRestP.z) + 2.6 * sin(28. * hsRestP.y + 7. * hsRestP.z);
      float damascus = sin(foldPhase) * (1. - smoothstep(.55, 2.6, fwidth(foldPhase))) * (1. - bevel * .7);
      diffuseColor.rgb *= 1. + nearDetail * metalW * (.048 * damascus + .22 * bevel);
      roughnessFactor = clamp(roughnessFactor + nearDetail * metalW * (.065 * brush + .055 * damascus - .16 * bevel), .08, 1.);
      hsDetailH += brush * .00045 * metalW;
    }
    // Leather & oilskin (0.38..0.72 non-metal): pebbled Worley grain + convex edge scuff.
    float leatherW = (1. - smoothstep(.42, .56, metalnessFactor))
                   * smoothstep(.35, .43, roughnessFactor)
                   * (1. - smoothstep(.68, .76, roughnessFactor)) * nonSkin;
    if (leatherW > .01) {
      vec3 ql = hsRestP / .065;
      float grain = (texture2D(cmDetailTex, ql.zy).g * an.x + texture2D(cmDetailTex, ql.xz).g * an.y + texture2D(cmDetailTex, ql.xy).g * an.z) * 2. - 1.;
      diffuseColor.rgb *= 1. + nearDetail * leatherW * (.055 * grain + .11 * bevel);
      roughnessFactor = clamp(roughnessFactor + nearDetail * leatherW * (.065 * grain + .08 * bevel), .12, 1.);
      hsDetailH += grain * .0007 * leatherW;
    }
  }
}`;

const DETAIL_NORMAL = /* glsl */`
// Small-scale relief from painted dye and multi-class PBR detail. Attenuate
// in the distance and keep portrait skin untouched.
{
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 u = cross(dy, normal), v = cross(normal, dx);
  float depth = dot(dx, u);
  float h = dot(diffuseColor.rgb, vec3(.21, .72, .07)) * .0018 + hsDetailH;
  float nearDetail = (1. - smoothstep(.004, .016, max(length(dx), length(dy)))) * (1. - hsSkinMask);
  vec3 slope = (u * dFdx(h) + v * dFdy(h)) * sign(depth) / max(abs(depth), 1.e-8);
  normal = normalize(normal - nearDetail * slope / max(1., length(slope) * 4.));
}`;

// Lacquer/enamel/porcelain dual Fresnel clearcoat-equivalent specular lobe (when relief is active)
// plus restrained Oath accent grazing filigree tint on metallic fittings & upper-edge Fresnel.
const OATH_AND_COAT = (relief) => /* glsl */`
{
  float nonSkin = 1. - hsSkinMask;
  if (nonSkin > .002) {
    vec3 hv = normalize(vViewPosition);
    float hNdotV = clamp(dot(normal, hv), 0., 1.);
    float hFres = pow(1. - hNdotV, 3.4);
    float metalMask = smoothstep(.42, .56, metalnessFactor) * nonSkin;
    ${relief ? `
    // Lacquer, enamel & porcelain (roughness < 0.38, non-metal): crisp dual Fresnel clearcoat lobe.
    float lacMask = (1. - smoothstep(.42, .56, metalnessFactor))
                  * (1. - smoothstep(.32, .40, roughnessFactor))
                  * step(.06, dot(diffuseColor.rgb, vec3(.21, .72, .07))) * nonSkin;
    if (lacMask > .005) {
      vec3 lDir = normalize(vec3(-.42, .68, .58));
      vec3 lCol = vec3(.9, .88, .85);
      #if NUM_DIR_LIGHTS > 0
        lDir = directionalLights[0].direction;
        lCol = min(directionalLights[0].color, vec3(2.2));
      #endif
      vec3 halfV = normalize(lDir + hv);
      float coatSpec = pow(max(dot(normal, halfV), 0.), 144.) * .38 * smoothstep(-.05, .35, dot(normal, lDir));
      float coatFres = (.04 + .96 * pow(1. - hNdotV, 5.)) * .26;
      reflectedLight.directSpecular += min((lCol * coatSpec + vec3(.88, .92, .98) * coatFres) * lacMask, vec3(.45));
    }` : ''}
    // Restrained Oath accent grazing filigree tint on metallic fittings & upper-edge Fresnel.
    float upperEdge = smoothstep(.05, .85, normal.y);
    float oathWeight = (metalMask * (.20 + .46 * hFres) + upperEdge * hFres * .18 * (1. - roughnessFactor * .5)) * nonSkin;
    reflectedLight.directSpecular += min(hsOathAccent * oathWeight * .34, vec3(.32));
    // Soft-clamp total outgoing radiance strictly < 1.85 (bloom threshold is 1.9).
    vec3 hsTot = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
               + reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    float hsPeak = max(hsTot.r, max(hsTot.g, hsTot.b));
    if (hsPeak > 1.35) {
      float hsEx = hsPeak - 1.35;
      float hsSc = (1.35 + (hsEx * .48) / (hsEx + .48)) / hsPeak;
      reflectedLight.directDiffuse *= hsSc; reflectedLight.indirectDiffuse *= hsSc;
      reflectedLight.directSpecular *= hsSc; reflectedLight.indirectSpecular *= hsSc;
    }
  }
}`;

// Wicking darkens the hem more than the chest. Use rest height so the
// tide mark follows the garment through rolls, steps and upper-body casts.
export function weatherCloth(m, wet = { value: 0 }, relief = false, accent = null) {
  const detailTex = relief ? bindDetail(m) : null;
  const oathColor = accent ? new Color(accent) : new Color(0, 0, 0);
  const prior = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prior.call(m, shader, renderer);
    shader.uniforms.costumeRain = wet;
    shader.uniforms.hsOathAccent = { value: oathColor };
    if (relief) shader.uniforms.cmDetailTex = { value: detailTex };
    const vertVars = relief
      ? 'varying float restHeight; varying vec3 hsRestP; varying vec3 hsRestN;\n'
      : 'varying float restHeight;\n';
    const vertBody = relief
      ? '#include <begin_vertex>\nrestHeight = position.y; hsRestP = position; hsRestN = normal;'
      : '#include <begin_vertex>\nrestHeight = position.y;';
    shader.vertexShader = vertVars + shader.vertexShader.replace('#include <begin_vertex>', vertBody);
    const skinDecl = shader.fragmentShader.includes('float hsSkinMask') ? '' : 'float hsSkinMask = 0.;\n';
    const fragVars = 'varying float restHeight; uniform float costumeRain; uniform vec3 hsOathAccent;\n'
      + skinDecl
      + (relief ? 'varying vec3 hsRestP; varying vec3 hsRestN; uniform sampler2D cmDetailTex; float hsDetailH = 0.;\n' : '');
    shader.fragmentShader = fragVars + shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float boot = 1.-smoothstep(.09,.39,restHeight);
        float film = clamp(costumeRain*(.51+.31*boot+.15*metalnessFactor),0.,1.);
        diffuseColor.rgb *= 1.-film*.22*(1.-metalnessFactor);
        roughnessFactor = mix(roughnessFactor,min(.23,roughnessFactor),film);
        // A wet highlight breaks first along the metal embroidery and fittings.
        float burnish = smoothstep(.48, .9, metalnessFactor);
        roughnessFactor = mix(roughnessFactor, max(.16, roughnessFactor * .74), burnish);`
        + (relief ? '\n' + DETAIL_METAL_LEATHER : ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${OATH_AND_COAT(relief)}`);
    if (relief) shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${DETAIL_NORMAL}`);
  };
  m.customProgramCacheKey = () => key() + (relief ? '|paint-relief-2' : '|wicking-2');
  m.needsUpdate = true;
}

// Phones stream only their own 512² mask and, for exposed faces, the shared atlas.
// Nearby remote heroes opt in after visibility and animation budgets are known.
export function fitHeroSurfaces(body, url, wet, local, compact, load = path => loader.loadAsync(path)) {
  const match = url.match(/\/characters\/(oath-\d{2}-(?:ninja|sorcerer))\.glb$/);
  if (!match) return;
  const mesh = body.meshes.find(m => m.isSkinnedMesh && m.material.name === match[1]);
  const m = mesh?.material;
  if (!m?.map || m.aoMap || m.roughnessMap || m.metalnessMap || m.normalMap) return;
  mesh.geometry = smoothPortrait(mesh.geometry);
  probeRim(mesh);
  withRim(m);
  const accent = OATH_BY_ID[match[1].slice(0, 7)]?.accent ?? null;
  weatherCloth(m, wet, !compact, accent);
  if (compact && !local) return;
  const loadPortrait = fitPortrait(m, match[1], body.animator);
  assign(m, dry);
  m.roughness = m.metalness = 1;
  m.aoMapIntensity = .76;
  const path = url.replace(match[0], '/characters/surfaces/' + match[1] + '.webp');
  body.loadSurface = () => {
    body.loadSurface = null;
    body.surfaceReady = Promise.all([request(path, m, load), loadPortrait?.()]).then(([surface]) => surface);
  };
  if (local) body.loadSurface();
}
