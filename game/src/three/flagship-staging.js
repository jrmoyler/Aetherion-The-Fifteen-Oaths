// The spells that have their own page in the reference book, tuned toward it. The imported packs ship editor defaults;
// everything here is a change to those live settings, or a shader patch made once per pooled cast, so the packs stay
// as they were imported.
import { AdditiveBlending, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, ZeroFactor } from 'three';
import { flameRing } from './fx-flames.js';

export const FLAGSHIP = {
  linear: {
    // Daybreak throws this one. It arrived in glacier blue, under a gold seal, out of a gold hero's hand; it is a sunbeam now,
    // with the blue of early sky kept for the outermost haze so the gold has something to stand against.
    beam: { muzzleSize: .9, lightColor: '#ffc56a', lightIntensity: 14, coreWidth: .34, coreFill: .9, shellFill: .42, haloOpacity: .22, colorInner: '#ffeebc', colorOuter: '#ffa62e', colorHalo: '#c2560a', colorRing: '#ffd27a', colorEmber: '#ffb648', colorShockA: '#ffb03a',
      colorSparkB: '#fff0c4', colorSparkC: '#ffb03a', colorSparkD: '#7a3408', colorMoteB: '#ffe6a4', colorMoteC: '#ffb648', colorMoteD: '#6a2e06',
      colorBurstA: '#fff3cf', colorBurstC: '#ff9d2a', colorDustA: '#7a6448', colorDustB: '#ffe0a0' }
  },
  sandbox: {
    // Plate 000: a narrow jet that folds into one tall curling wave.
    riptide: { waveTime: 1.7, waveWidth: 5.6, waveHeight: 7.6, waveSlope: .55, curlEnd: 2.35, curlPower: 2.1, lipNoise: .34, waveNoiseScale: 2.1,
      waveFoamStart: .62, waveStreaks: .75, waveTranslucency: 1, crashAt: .78, riseEnd: .36, rippleIntensity: .12, rippleSpacing: 3.4, splashCount: 260, jetRadius: .26 },
    // Plate 021: an orange whip with a white wire in it that stays an S from hand to tip, not a straight beam of light.
    solarlash: { coreGlow: 2.6, edgeGlow: 1.7, coreSharpness: 3.4, pulseGlow: 1.2, flareGlow: 2.4, waveAmp: .85, waveLength: 5.2, arch: 1.15, sweep: 1.9,
      snapOvershoot: .12, snapTime: .07, recoilDelay: .03, recoilTime: .85, recoilSlack: 1.05, recoilWave: 1.9, rootRadius: .1, tipRadius: .03,
      ringGlow: 2.2, colorPlasmaB: '#ffd98a', colorPlasmaC: '#ff8a1e' },
    // Plate 015: a breaking front full of tumbling ice, over a rutted trail rather than a carpet.
    avalanche: { frontCurl: .95, frontHeight: 2.9, frontBillow: .8, frontBillowScale: 1.5, shellErode: .8, shellAmbient: .38, colorShellShadow: '#6f92c4', colorShellDeep: '#34568c',
      boulderSize: .46, boulderSizeJitter: .3, boulderSpread: 1.05, boulderBack: .5, boulderBounce: 1.1, driftWidth: 2.3, driftHeight: .2, driftEdge: .95, driftNoise: .26, driftNoiseScale: 1.7,
      rutDepth: .2, rutWidth: .32, colorDriftLit: '#a9bedb', colorDriftShadow: '#3d5680' },
    // The open seams drowned the stone they run through, and whoever stood inside it.
    geode: { seamGlow: 3.4, innerLightSize: .9 },
    // The ice wall was lost in its own steam, over a floor lit like a lamp.
    calving: { crevasseGlow: .75, crackGlow: 2.2, powderCount: 26, powderOpacity: .2, powderSize: .95, powderLifetime: 1.3, sloughRate: 24, colorPowderA: '#d5e6f2', colorPowderB: '#b4cfe2', glitterCount: 90, lightIntensity: 3, slamLight: 22 },
    // Slim bars with a lit seam, more of them: a cage, where there were nine painted posts.
    feintcage: { cageCount: 14, cageWidth: .17, cageHeight: 3.7, cageSeamGlow: .7, cageEdgeGlow: .55, colorCageBody: '#2b0d1f', colorCageSeam: '#d8418f', colorCageHot: '#ff9ccf', cageLit: .8, feintOpacity: .26 }
  },
  'linear-extended': {
    // A wireframe one pixel wide was a rumour of a serpent against bright stone. It has a skin now, and a thicker line.
    cyber: { wireWidth: 1.6, wireSolid: .85, wireIntensity: 1.7, facetFill: .3, facetRim: 1.6, facetPower: 2.2, scanDepth: .3, wireHaloGain: .45, colorWire: '#22b8ff', colorFacet: '#0f63c9' }
  },
  'linear-ext': {
    // The arms stood like glossy magenta pillars. They run to a fine point and curl now, in the wet blue-green of the sea they
    // come out of, pale along the sucker side; the magenta is left in the cups and at the thin tips.
    kraken: { taper: .02, swell: 1.12, swellAt: .1, armRoughness: .3, thickness: .36, flatten: .8, twist: .3, idleLean: -1.05, idleCurl: 5.1, rearLean: -1.5, rearCurl: 3.4, waveIdle: .7, waveFreq: 1.35,
      colorSkin: '#17626f', colorSkinDeep: '#08283a', colorBelly: '#5b9a97', colorFlush: '#c9327c', colorSucker: '#dcefe2', colorRim: '#6fd3d6', mottle: .9, mottleScale: 4.6, bellyBlend: .6,
      chroma: .1, specular: .2, gloss: 70, envIntensity: .14, glow: .82, rim: .3, biolume: .35, suckerGlow: .5, translucency: .35, suckerDensity: 21, suckerSize: .86, suckerSpan: 1.35, suckerRows: .66, suckerRelief: .85, suckerStart: .1 },
    // Plate 012: a polished black ball cracked with gold, throwing long arcs down to the platform.
    electrical: { rimIntensity: .75, rimWidth: .5, rimPower: 4, fresnelGlow: .7, fresnelGlowPower: 6, hoverHeight: 3.5, colorPulse: '#5a2608', shellDiffuse: .12, reflectivity: .2, plasmaIntensity: .12,
      surfaceArcScale: 2.1, surfaceArcWidth: .05, surfaceArcGlowWidth: .2, surfaceArcIntensity: 2.2, surfaceArcCharge: .3, surfaceArcRestrike: 3,
      colorMid: '#ff9a34', colorOuter: '#ff7a1c', colorEdge: '#ff6a12', arcCount: 26, arcLength: 4.4, arcUpBias: -.42, arcBow: .5, arcWidth: .05, arcGlow: 2.2,
      colorArcOuter: '#ff8a28', colorArcHalo: '#ff6a18', platformInnerGlow: .28, colorPlatformInner: '#ff8a30' },
    // Plate 029: a few charred spires, cracked with embers, standing in a ring of real flame (fx-flames.js).
    pyre: { spikeCount: 74, density: .62, ringShare: .52, lateShare: .08, ringHeight: 1.75, skirtHeight: .7, radius: .55, radiusJitter: .35, belly: 1.2, bellyAt: .16, taper: .05, bend: 1.2, fan: .5, leanJitter: .7, twist: 1, rubble: .5,
      rock: 1, colorRock: '#1c1210', colorAsh: '#3a302b', envIntensity: .25, specular: .25, glow: 1, birthGlow: 0, frontGlow: .12, flameGain: 1, flameScale: 2.3, flameStretch: .55, flameSpeed: .16,
      rim: 0, tipGlow: 0, colorCore: '#ffc860', colorFlame: '#ff6a12', veil: .35, veilHeight: 1.1, smokeOpacity: .13, emberRate: 210, fieldFill: .45, fieldCore: .25, fieldRings: 1.2 }
  },
  casting: {
    // The burn lands half a second after the release; the dragon used to turn up two and a half seconds later, and take
    // seven more to finish. It is out of its tear and breathing by the time the numbers rise, and gone in five.
    dragon: { portalOpen: .3, arriveTime: .55, traceTime: 1.9, spreadDelay: .05, spreadTime: 1.2, departTime: 1.3, flapRate: 1.7, fadeTime: 3.5 }
  },
  collective: {
    // A column of dust with the wind drawn on it. The stock inner shell alone was brighter than the sky behind it.
    tempest: { innerOpacity: .3, innerGlow: .55, filamentGlow: .5, bandContrast: 1, filament: .75, outerOpacity: 1, rim: .15, baseRadius: .75, twist: 1.5, bandFrequency: 1.25, topFade: .4, lightIntensity: 2.4,
      colorFunnelBase: '#3a3126', colorFunnelMid: '#6d6557', colorFunnelTop: '#93a7ad', colorFilament: '#c9e4ea', colorWind: '#6fa9b8', burstIntensity: .4, streakRate: 130, debrisRate: 110 },
    // A shield you can see somebody inside.
    aegis: { cellFill: .035, cellVariance: .9, edgeWidth: .035, edgeBright: 1, colorEdge: '#5cbfec', crown: .97, fresnelPower: 3.6, fresnelBright: .55, backFace: .22, scanCount: 1, scanBright: .55, scanWidth: .02, intensity: .95,
      formFlash: 1.1, impactBright: 1.3, sigilGlow: 1.05, sigilOpacity: .7, sigilStar: 0, moteRate: 22, moteSize: .07, moteGlow: 1.4, slamBurstIntensity: .35, slamFlash: .08, lightIntensity: 2.6, slamLight: 6 }
  }
};

/**
 * The rules land a zone's blow between a quarter and half a second after the release. These long rites did theirs one and a
 * half to three seconds later: the numbers rose from an empty floor, then the spell arrived to nobody. Same scenes, same
 * order, with the build-up drawn in so the strike and the numbers are one event.
 */
export const PACE = {
  casting: {
    gyro: { summonTime: .4, chargeTime: .25, stormTime: 2.4, overloadTime: .6, departTime: .9 },
    amethyst: { drawTime: .15, socketOpen: .15, riseTime: .25, hoverTime: .12, aimTime: .12, riseStagger: .02, socketStagger: .015 },
    reliquary: { drawTime: .25, haloAt: .2, haloRise: .35, bindAt: .3, whipTime: .2, wrapTime: .2, hoistTime: .4, igniteAt: .8, igniteTime: .8, witherTime: 1.3 },
    tome: { conjureTime: .3, growTime: .2, openTime: .3, judgeTime: 1.9, closeTime: .9 }
  },
  sandbox: {
    permafrost: { growTime: .35, holdTime: .06, spikeTime: .3 },
    geode: { growTime: .3, crackDelay: .35, crackTime: .45, burstDelay: 1, crystalDelay: .25, crystalGrow: .5, crystalStagger: .25 }
  },
  'linear-extended': { rend: { sigilTime: .25, tendrilDelay: .08, tendrilTime: .4, chargeTime: .55, starTime: .3 } },
  'linear-ext': { aether: { assembleTime: .45, riseTime: .4, openTime: .3 }, portal: { buildTime: .55, openTime: .4 } },
  collective: { prism: { descentTime: .4, chargeTime: .2 } }
};

/** Lay the reference tuning over a pack's live settings. Unknown keys are left out: a pack update must not grow stray sliders. */
export function tuneFlagships(modules, table = FLAGSHIP) {
  if (table === FLAGSHIP) tuneFlagships(modules, PACE);
  for (const [pack, spells] of Object.entries(table)) for (const [id, values] of Object.entries(spells)) {
    const live = modules[pack]?.settings?.[id];
    if (live) for (const [key, value] of Object.entries(values)) if (key in live) live[key] = value;
  }
}

const swap = (source, from, to) => {
  if (!source.includes(from)) throw new Error(`Source shader no longer contains: ${from}`);
  return source.replace(from, to);
};

const once = (material, change) => { if (!material || material.userData.staged) return; change(material); material.userData.staged = true; material.needsUpdate = true; };

/** The stock blade is a tongue of solid lava. The plate's is a burnt spire: black stone, with fire left only in its cracks. */
export function pyreSpire(fragment) {
  return swap(fragment, 'float heat = flame * shape * uFlameGain * flicker;', `
    float seam = smoothstep(0.62, 0.9, lips) * smoothstep(0.3, 0.6, soft);
    float heat = seam * mix(1.15, 0.15, smoothstep(0.05, 0.85, h)) * uFlameGain * flicker;`);
}

function lightPyre(instance, { reduced = false, detail = 1 } = {}) {
  if (!instance?.group || instance.flames) return;
  instance.group.traverse(({ material }) => {
    if (material?.uniforms?.uFlameStretch) once(material, m => { m.fragmentShader = pyreSpire(m.fragmentShader); }); // three meshes share it
  });
  const flames = instance.flames = flameRing({ count: detail < .5 ? 30 : 72, height: 3.1, reduced });
  flames.mesh.layers.set(1); flames.mesh.renderOrder = 8; instance.group.add(flames.mesh);
  const { _sync: sync, dispose } = instance;
  instance._sync = function (fade) {
    sync.call(this, fade);
    flames.mesh.position.copy(this._state.centre);
    // Catches with the spires, dies back into the floor while they are still going to ash.
    flames.burn({ age: this.phase === 'travel' ? 0 : this._openTime, burn: 1 - Math.min(1, this.fadeTime / (this.fadeDuration * .62)), radius: this.radius });
  };
  instance.dispose = function () { flames.dispose(); dispose.call(this); };
}

/** The banding of a tornado winds up it, and the dark between two bands is dust, not a hole. */
export function tempestDust(fragment) {
  const s = swap(fragment, 'sin(vCyl.y * uBandFreq * 3.14159 + wob - uRisePhase * 2.0)', 'sin(vCyl.y * uBandFreq * 2.2 + vCyl.x * 2.0 + wob * 1.1 - uRisePhase * 1.4)');
  return swap(s, 'color *= mix(1.0, lambert, uLit);', `color *= mix(1.0, lambert, uLit);
    color *= mix(0.3, 1.1, bands) * mix(0.75, 1.15, fil);`);
}

/** The whirlpool is a hole seen through its own mouth: below the floor, a sight line that misses the pool sees stone.
 *  The pack also takes the floor for y = 0, which only its own stage has. */
export function sinkMaelstrom(vertex, fragment) {
  const v = swap(swap(vertex, 'varying float vHeight;', 'varying float vHeight; varying vec3 vMouth;'), 'vWorld = world.xyz;', 'vWorld = world.xyz; vMouth = modelMatrix[3].xyz;');
  let f = swap(fragment, 'varying float vHeight;', 'varying float vHeight; varying vec3 vMouth;');
  f = swap(f, 'float x = vPolar.x;', `if (vWorld.y < vMouth.y - 0.02) {
      vec3 sight = vWorld - cameraPosition;
      vec2 mouth = cameraPosition.xz + sight.xz * clamp((vMouth.y - cameraPosition.y) / min(sight.y, -1e-4), 0.0, 1.0) - vMouth.xz;
      if (length(mouth) > uRadius * 0.99 * min(uFlood, 1.0)) discard;
    }
    float x = vPolar.x;`);
  f = swap(f, 'vWorld.y < 0.0 && ray.y < -1e-4', 'vWorld.y < vMouth.y && ray.y < -1e-4');
  return [v, swap(f, 'cameraPosition.y / (cameraPosition.y - vWorld.y)', '(cameraPosition.y - vMouth.y) / (cameraPosition.y - vWorld.y)')];
}

/** The gravity well likewise: its throat is deeper than its near lip is wide, so the tip hung out below the disc. */
export function sinkWell(vertex, fragment) {
  const v = swap(swap(vertex, 'varying vec3  vNormalW;', 'varying vec3  vNormalW; varying vec3 vSunk; varying vec3 vMouth;'), 'vec3 eye = cameraPosition;', 'vec3 eye = cameraPosition; vSunk = world; vMouth = uCentre + vec3(0.0, uLift, 0.0);');
  const f = swap(fragment, 'varying vec3  vNormalW;', 'varying vec3  vNormalW; varying vec3 vSunk; varying vec3 vMouth;');
  // The rim is feathered into the floor, so what is seen through the feathered part has to fade with it.
  return [v, swap(f, 'if (alpha < 0.003) discard;', `if (vSunk.y < vMouth.y - 0.02) {
      vec3 sight = vSunk - cameraPosition;
      vec2 mouth = cameraPosition.xz + sight.xz * clamp((vMouth.y - cameraPosition.y) / min(sight.y, -1e-4), 0.0, 1.0) - vMouth.xz;
      alpha *= 1.0 - smoothstep(1.0 - uFeather * 1.5, 1.0 - uFeather * 0.7, length(mouth) / uReach);
    }
    if (alpha < 0.003) discard;`)];
}

/** Seams burn at the dome's edge and thin to threads where they cross whoever is inside. */
export function aegisLattice(fragment) {
  return swap(fragment, 'float edgeLight = seam * uEdgeBright * (1.0 + impact * 1.5);', `seam *= mix(0.2, 1.0, pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.4));
    float edgeLight = seam * uEdgeBright * (1.0 + impact * 1.5);`);
}

// The crack brightened the whole whip two and a half times over, which bloomed into a solid beam and hid the snap itself.
function crackQuietly({ lashMaterial: lash } = {}) {
  if (!lash || lash.userData.quiet) return;
  lash.fragmentShader = swap(lash.fragmentShader, 'uSnapFlash * 1.5', 'uSnapFlash * 0.2');
  lash.userData.quiet = true; lash.needsUpdate = true;
}

// Two one-frame pops at the burst: the seams went dark the instant the shell broke, and the heart's light, a card facing
// the camera, was sliced along the floor. The seams now cool with the hollow, and the card fades out before it lands.
function settleGeode({ shellMaterial: shell, glowMaterial: glow } = {}) {
  if (!shell || !glow || shell.userData.settled) return;
  const { sync } = shell.userData;
  shell.userData.sync = state => sync({ ...state, crack: Math.max(state.crack, state.open) });
  glow.fragmentShader = swap(glow.fragmentShader, 'float light = core * 1.6 + halo * 0.7 + rays * uRays * 1.4;',
    'float light = (core * 1.6 + halo * 0.7 + rays * uRays * 1.4) * smoothstep(-0.46, -0.08, vLocal.y);');
  shell.userData.settled = true; glow.needsUpdate = true;
}

/** The cups of the arm: a magenta bowl inside its pale lip. */
export function krakenCups(fragment) {
  return swap(fragment, '/* ---- shading ---- */', 'skin = mix(skin, uColorFlush * 0.42, clamp(cup - rim, 0.0, 1.0) * 0.85); skin = mix(skin, uColorSucker, rim * 0.7);');
}

/** Patch one pooled cast's own materials; safe to call on every cast. `reduced` and `detail` follow the player's settings. */
export function stageFlagship(id, instance, options) {
  if (id === 'solarlash') return crackQuietly(instance);
  if (id === 'geode') return settleGeode(instance);
  if (id === 'pyre') return lightPyre(instance, options);
  if (id === 'kraken') once(instance.material, m => { m.fragmentShader = krakenCups(m.fragmentShader); });
  if (id === 'tempest') for (const m of [instance.outerMaterial, instance.innerMaterial, instance.devilMaterial]) once(m, () => { m.fragmentShader = tempestDust(m.fragmentShader); });
  if (id === 'aegis') once(instance.domeMaterial, m => { m.fragmentShader = aegisLattice(m.fragmentShader); });
  if (id === 'graviton') once(instance.wellMaterial, m => { [m.vertexShader, m.fragmentShader] = sinkWell(m.vertexShader, m.fragmentShader); });
  if (id === 'maelstrom') once(instance.funnelMaterial, m => { [m.vertexShader, m.fragmentShader] = sinkMaelstrom(m.vertexShader, m.fragmentShader); });
}

/** The packs were lit for a black stage, where every glow is plain addition. In daylight on white paving that is white plus
 *  gold, which is white: the cast vanished. Each additive layer now also covers what is behind it, by as much as it is
 *  bright. Over dark ground nothing changes. */
export function glowCovers(material) {
  if (!material?.isShaderMaterial || material.blending !== AdditiveBlending || material.userData.covers) return false;
  const main = /void\s+main\s*\(\s*(void)?\s*\)/;
  if (!main.test(material.fragmentShader) || !material.fragmentShader.includes('gl_FragColor')) return false;
  material.fragmentShader = `${material.fragmentShader.replace(main, 'void packMain()')}
void main() {
  packMain();
  vec3 lit = max(gl_FragColor.rgb${material.premultipliedAlpha ? '' : ' * gl_FragColor.a'}, vec3(0.0));
  gl_FragColor = vec4(lit, min(0.72, max(lit.r, max(lit.g, lit.b)) * 0.75));
}`;
  Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  material.userData.covers = true; material.needsUpdate = true;
  return true;
}

/** Everything under `root`, and whatever its pools add later. */
export function survivePaleGround(root) {
  root.traverse(node => {
    for (const material of [].concat(node.material ?? [])) glowCovers(material);
    if (!node.isGroup || node.userData.pale) return;
    node.userData.pale = true; node.addEventListener('childadded', ({ child }) => survivePaleGround(child));
  });
}

/** A muzzle burst is a puff at the hand. Several packs blow it wider than the caster, who then stands inside a glass ball
 *  for half a second. `body` gives the caster's place in the same space as the bursts. */
export function keepCasterClear(bursts, body, reach = 1.5, most = .62) {
  const spawn = bursts.spawn;
  bursts.spawn = function (mode, position, options = {}) {
    const at = body();
    if (at && (options.endRadius ?? 3) > most && Math.hypot(position.x - at.x, position.z - at.z) < reach) options = { ...options, radius: Math.min(options.radius ?? .4, .2), endRadius: most, opacity: (options.opacity ?? 1) * .7 };
    return spawn.call(this, mode, position, options);
  };
}
