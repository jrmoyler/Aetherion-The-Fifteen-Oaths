/**
 * Mourn Halo — shadow — a ring that walks, then commits.
 *
 * Shadow — a mourning ring tightens and snuffs the rim.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'mournhalo',
  meta: {
    label: 'Mourn Halo',
    accent: '#d0c4ff',
    key: '',
    element: 'shadow',
    hint: 'Shadow — a mourning ring tightens and snuffs the rim',
    cast: 'zone',
    glyph: '<circle cx="50" cy="50" r="28"/><circle cx="50" cy="50" r="10"/><path d="M50 8V18M50 82V92M8 50H18M82 50H92"/><path d="M84 62A12 12 0 1 0 84 84A8 10 0 1 1 84 62Z"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 22, // metres/second the front travels
    lifetime: 1.8, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast1', // which clip the body throws
    impactTime: 1.05, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 4.2, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#7a5cff',
    lightIntensity: 3.6, // the glow riding the cast (the flames; it drops as they are snuffed)
    lightRadius: 11,
    lightFlicker: 0.4, // 0..1 how much it shimmers
    impactLight: 3.2, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.22, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 17.6, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 1.4, // radians/second the body turns
    thickness: 0.22, // width of a single body part, metres
    count: 6, // parts in the body (max 12)
    height: 2.6, // how tall the body stands, metres
    sweep: 1.1, // lateral reach, metres
    lean: 0.45, // how far the body opens on the beat
    bodyOpacity: 0, // the template ring wall: off, the crown carries the read
    edgeGlow: 0.53,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.19,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 4, // breaths per second (radians)
    colorA: '#6040dd',
    colorB: '#f6f2ff',
    colorC: '#0d0821',
    lensWarp: 0, // strength of the distortion it writes

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off)
    colorVoiceA: '#6040dd',
    colorVoiceB: '#f6f2ff',

    /* --- 3 · the ground --- */
    groundWidth: 9, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the field (off: the ash pool under the crown is the floor)
    groundLand: 0.32, // seconds the field takes to land out to the rim after the beat
    groundHeat: 1.5, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundTelegraph: 0.32, // how strongly the footprint shows before the beat
    groundStain: 0.55, // strength of the residue decal left at the beat
    groundStainReach: 1.05, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#3a3446',
    colorGroundB: '#0d0821',
    colorGroundStain: '#08080c', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48) — off: the crown carries the read
    detailSize: 0.55, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 0.81, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 0.72, // rim light on the pieces
    detailOpacity: 0.85, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    colorDetailA: '#d0c4ff',
    colorDetailB: '#6040dd',
    colorDetailC: '#0d0821',

    /* --- 5 · hero rig --- */
    heroSize: 1.4, // scale of the hero rig, metres per authored unit
    heroReach: 0.85, // ring rigs: share of the circle radius they span
    heroLift: 0.54, // how far the rig rises, drops or arcs, metres
    heroSpin: 1.2, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 0.66, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the rig is — off: the grid-faceted ring read as a debug mesh
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroFit: 0.72, // mass rigs grow to at least this share of the circle radius (heroSize is the floor)
    colorHeroA: '#d0c4ff',
    colorHeroB: '#6040dd',
    colorHeroC: '#0d0821',

    /* --- 6 · shed --- */
    dustRate: 10, // puffs per second
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.95,
    colorDustA: '#4c4852',
    colorDustB: '#2a272e',
    colorDustC: '#141216',
    colorDustD: '#09080b',
    streakRate: 0, // sparks per second (the flames shed their own)
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#f6f2ff',
    colorStreakB: '#d0c4ff',
    colorStreakC: '#6040dd',
    colorStreakD: '#6040dd',
    chipRate: 0, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#6040dd',
    colorChipB: '#d0c4ff',
    colorChipC: '#0d0821',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 26, // motes per second off the pieces
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#f6f2ff',
    colorMoteB: '#d0c4ff',
    colorMoteC: '#6040dd',
    colorMoteD: '#6040dd',

    /* --- 8 · the beat --- */
    impactShake: 0.44, // camera punch on the beat
    impactFlash: 0.02, // screen flash on the beat
    colorFlash: '#d0c4ff',
    burstRadius: 3.2, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 4, // fragments thrown up and out on the beat
    impactDust: 12, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#f6f2ff',
    colorBurstB: '#6040dd',
    colorBurstC: '#0d0821',
    shockRadius: 6.5, // decal size, metres
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#1a1720',
    colorShockB: '#4a4060',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 5, // aftershock ring size, metres
    aftershockShake: 0.18, // camera punch of the aftershock
    aftershockLight: 3.5, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 4.4, // reach of the blow, metres
    hitImpulse: 7.5, // how hard bodies are thrown
    hitLift: 2.88, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.9, // 0..1 how far a felled body is stained
    markTime: 0.6, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 23.4, // motes per second off a freshly marked body
    colorMarkBody: '#08080c', // what the body is stained toward
    colorMarkRim: '#6040dd',
    markRimGlow: 0.96, // rim light on a marked body
    colorMarkEdge: '#d0c4ff',
    markEdgeGlow: 1.56, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the crown (the signature) --- */
    haloSegments: 30, // links in the crown, each with a candle spike (max 48)
    haloReach: 0.92, // radius the crown opens to over the circle, × the circle
    haloTight: 0.52, // radius it tightens to, × the circle
    haloHeight: 2.2, // metres it hangs at when it opens, over the heads
    haloLow: 1.55, // metres it has come down to when it is tight
    haloBand: 1.45, // scale of the band, rails and spikes
    haloSpin: 0.35, // radians/second the crown walks round while it tightens
    haloTightTime: 0.6, // seconds after the beat it takes to tighten
    haloThrowRadius: 0.45, // its radius as it leaves the hand, metres
    haloThrowTilt: 1.0, // radians it is tilted toward the caster in flight
    haloThrowArc: 0.35, // metres the throw arcs up
    haloThrowSpin: 7, // radians/second it spins in flight
    haloHang: 0.14, // seconds the dead crown hangs before it drops
    haloGravity: 15, // metres/second² it falls at
    haloBounce: 0.1, // metres it bounces when it lands
    haloWobble: 0.12, // radians it rocks as it lands
    haloSink: 0.45, // metres it sinks into the ash on the way out
    haloSinkAt: 1.5, // clock (0..2: impact then fade) it starts sinking
    haloEmber: 1.1, // ember on the spikes and the top rail while the candles burn
    haloCool: 2.6, // how fast a snuffed link cools, per second
    haloRim: 0.35, // violet rim light round the iron
    haloSpecular: 0.6, // the iron's glint
    haloOpacity: 1, // 0 hides the crown
    haloShadow: 1, // 1 = the crown casts the sun's shadow
    colorHaloDeep: '#030204', // deep: iron in shadow
    colorHaloBody: '#131116', // body: iron in the sun
    colorHaloRim: '#4a3a78', // tint: the rim light
    colorHaloEmber: '#9d84ff', // core: the ember

    /* --- 13 · the candles --- */
    flameSize: 0.62, // flame height, metres
    flameWidth: 0.15, // flame width, metres
    flameGlow: 1.0, // flame brightness
    flameFlicker: 0.7, // 0..1 how much they flicker
    flameLean: 0.55, // radians they lean in as they gutter before the snuff
    flameTrail: 160, // sparks per second the flames shed in flight
    snuffAt: 0.5, // seconds after the beat the snuff starts
    snuffSpan: 0.3, // seconds the snuff takes to run round the crown
    colorFlameCore: '#efe6ff',
    colorFlameBody: '#7a4cff',
    colorFlameTip: '#07040e',

    /* --- 14 · smoke --- */
    smokePuff: 16, // smoke puffs off each wick as it is snuffed
    smokeWisp: 5, // wisps per second off each dead wick, dying through the fade
    smokeRise: 0.7, // metres/second the smoke rises
    smokeGutter: 6, // sooty wisps per second off each guttering candle before it goes out
    smokeRing: 34, // puffs rolled out along the floor on the snuff
    snuffShake: 0.28, // camera punch on the snuff
    landShake: 0.42, // camera punch when the crown hits the floor
    landDust: 36, // dust rolled out when it lands
    landChips: 14, // ash chips thrown when it lands

    /* --- 15 · the ash pool --- */
    poolLight: 0.4, // the candle light pooled on the floor under the crown
    poolWidth: 1.3, // width of that light, metres
    poolSoot: 0.85, // soot dragged over the floor as the crown tightens
    poolBurn: 1, // the ring burned where the crown lies
    poolShade: 0.45, // the shade inside the crown
    poolOpacity: 1, // 0 hides the pool
    colorPoolLight: '#4a3aa0',
    colorPoolSoot: '#09080b',
    colorPoolAsh: '#2c2932'
  }
};
