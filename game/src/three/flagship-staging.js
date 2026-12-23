// The spells that have their own page in the reference book, tuned toward it. The imported packs ship editor defaults;
// everything here is a change to those live settings, or a shader patch made once per pooled cast, so the packs stay
// as they were imported.

export const FLAGSHIP = {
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
    geode: { seamGlow: 3.4, innerLightSize: .9 }
  },
  'linear-ext': {
    // Plate 012: a polished black ball cracked with gold, throwing long arcs down to the platform.
    electrical: { rimIntensity: .75, rimWidth: .5, rimPower: 4, fresnelGlow: .7, fresnelGlowPower: 6, hoverHeight: 3.5, colorPulse: '#5a2608', shellDiffuse: .12, reflectivity: .2, plasmaIntensity: .12,
      surfaceArcScale: 2.1, surfaceArcWidth: .05, surfaceArcGlowWidth: .2, surfaceArcIntensity: 2.2, surfaceArcCharge: .3, surfaceArcRestrike: 3,
      colorMid: '#ff9a34', colorOuter: '#ff7a1c', colorEdge: '#ff6a12', arcCount: 26, arcLength: 4.4, arcUpBias: -.42, arcBow: .5, arcWidth: .05, arcGlow: 2.2,
      colorArcOuter: '#ff8a28', colorArcHalo: '#ff6a18', platformInnerGlow: .28, colorPlatformInner: '#ff8a30' },
    // Plate 029: tongues of flame taller than the people caught in them.
    pyre: { ringHeight: 2.5, skirtHeight: 1.7, radius: .5, radiusJitter: .4, belly: 1.4, bellyAt: .2, taper: .05, bend: 1.1, fan: .7, leanJitter: .8, twist: .6, rubble: .12, tipGlow: .05,
      glow: .8, birthGlow: .25, frontGlow: .5, flameGain: 1.12, flameScale: 2.6, flameStretch: .5, flameSpeed: 2.1, soot: .1, sharp: .4, rim: 0, colorCore: '#ffc860', colorFlame: '#ff6a12', specular: 0 }
  }
};

/** Lay the reference tuning over a pack's live settings. Unknown keys are left out: a pack update must not grow stray sliders. */
export function tuneFlagships(modules, table = FLAGSHIP) {
  for (const [pack, spells] of Object.entries(table)) for (const [id, values] of Object.entries(spells)) {
    const live = modules[pack]?.settings?.[id];
    if (live) for (const [key, value] of Object.entries(values)) if (key in live) live[key] = value;
  }
}

const swap = (source, from, to) => {
  if (!source.includes(from)) throw new Error(`Source shader no longer contains: ${from}`);
  return source.replace(from, to);
};

/** Fire is hottest at its foot, thins as it climbs and tears loose at the edges; the stock blade is the reverse of all three. */
export function pyreFlame(fragment) {
  let s = swap(fragment, 'float shape = mix(0.22, 1.0, pow(h, uHeatBias));', 'float shape = mix(1.05, 0.42, pow(h, 0.8));');
  s = swap(s, 'float heat = flame * shape * uFlameGain * flicker;', `
    float lick = fbm3(vec3(vLocal.xz * 3.4, vLocal.y * 2.1 - uTime * uFlameSpeed * 1.25 + vSeed * 23.0)) * 0.5 + 0.5;
    float torn = lick + ndv * 0.42 - h * 0.62 - 0.14;
    if (torn < 0.12) discard;
    float edge = 1.0 - smoothstep(0.12, 0.34, torn);
    float heat = flame * shape * uFlameGain * flicker * (1.0 - edge * 0.55);`);
  return s;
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

/** Patch one pooled pyre's blades; safe to call on every cast. */
export function stageFlagship(id, instance) {
  if (id === 'solarlash') return crackQuietly(instance);
  if (id === 'geode') return settleGeode(instance);
  if (id !== 'pyre' || !instance?.group) return;
  instance.group.traverse(({ material }) => {
    if (!material?.uniforms?.uFlameStretch || material.userData.flame) return;
    material.fragmentShader = pyreFlame(material.fragmentShader);
    material.userData.flame = true;
    material.needsUpdate = true;
  });
}
