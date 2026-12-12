/**
 * Magnetar Volley — cosmic — a fan of bolts on staggered arcs.
 *
 * Cosmic — magnetar seeds arc, then burst into paired flares.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'magnetar',
  meta: {
    label: 'Magnetar Volley',
    accent: '#e7deff',
    key: '',
    element: 'cosmic',
    hint: 'Cosmic — magnetar seeds arc, then burst into paired flares',
    cast: 'line',
    glyph: '<path d="M18 70Q34 30 50 70"/><path d="M34 70Q50 24 66 70"/><path d="M50 70Q66 30 82 70"/><path d="M36 36L64 64M64 36L36 64"/><circle cx="78" cy="72" r="5"/><path d="M68 72H88"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 33, // metres/second the front travels
    lifetime: 2.2, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast3', // which clip the body throws
    impactTime: 1.25, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 0, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#f155b7',
    lightIntensity: 10.4, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.3, // 0..1 how much it shimmers
    impactLight: 13.2, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.32, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 30.8, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 3, // radians/second the body turns
    thickness: 0.34, // width of a single body part, metres
    count: 8, // parts in the body (max 12)
    height: 3.5, // how tall the body stands, metres
    sweep: 1.8, // lateral reach, metres
    lean: 0.85, // how far the body opens on the beat
    bodyOpacity: 0, // the template curtains (off: they stood round the caster and hid him)
    edgeGlow: 2.73,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.42,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 6, // breaths per second (radians)
    colorA: '#f155b7',
    colorB: '#ffffff',
    colorC: '#4e0432',
    lensWarp: 0, // off: the curtain shape it warps is gone

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off)
    colorVoiceA: '#f155b7',
    colorVoiceB: '#ffffff',

    /* --- 3 · the ground --- */
    groundWidth: 2.4, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the template field (off: each magnetar writes its own field on the floor)
    groundHeat: 1.5, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.1, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundStain: 0.4, // strength of the residue decal left at the beat
    groundStainReach: 0.9, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#f155b7',
    colorGroundB: '#4e0432',
    colorGroundStain: '#141a3a', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48; off: the magnetars are the pieces)
    detailSize: 0.5, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 1.1, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.56, // rim light on the pieces
    detailOpacity: 0.85, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    colorDetailA: '#e7deff',
    colorDetailB: '#f155b7',
    colorDetailC: '#4e0432',

    /* --- 5 · hero rig --- */
    heroSize: 1.4, // scale of the hero rig, metres per authored unit
    heroReach: 1, // ring rigs: share of the circle radius they span
    heroLift: 2.42, // how far the rig rises, drops or arcs, metres
    heroSpin: 1.5, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 1.43, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the template rig is (off: the cast-local magnetars are the hero)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroMinSpan: 1.5, // line rigs grow to at least this cross-section, metres (heroSize is the floor)
    colorHeroA: '#e7deff',
    colorHeroB: '#f155b7',
    colorHeroC: '#4e0432',

    /* --- 6 · shed --- */
    dustRate: 0, // puffs per second (off)
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#e7deff',
    colorDustB: '#f155b7',
    colorDustC: '#4e0432',
    colorDustD: '#1a140e',
    streakRate: 0, // sparks per second (off: the seeds and flares throw their own)
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#ffffff',
    colorStreakB: '#e7deff',
    colorStreakC: '#f155b7',
    colorStreakD: '#f155b7',
    chipRate: 0, // fragments per second (off)
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#f155b7',
    colorChipB: '#e7deff',
    colorChipC: '#4e0432',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 0, // motes per second off the pieces (none: no pieces)
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#ffffff',
    colorMoteB: '#e7deff',
    colorMoteC: '#f155b7',
    colorMoteD: '#f155b7',

    /* --- 8 · the beat --- */
    impactShake: 0.55, // camera punch on the beat
    impactFlash: 0.05, // screen flash on the beat (a tint, never a full-frame flash)
    colorFlash: '#e7deff',
    burstRadius: 2.6, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 0, // fragments thrown up and out on the beat
    impactDust: 0, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#ffffff',
    colorBurstB: '#f155b7',
    colorBurstC: '#4e0432',
    shockRadius: 0, // arc decal size, metres (0 = none: no outline rings)
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#f155b7',
    colorShockB: '#ffffff',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 0, // aftershock dust ring size, metres (0 = none)
    aftershockShake: 0.22, // camera punch of the aftershock
    aftershockLight: 8.4, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 1.15, // reach of the blow, metres
    hitImpulse: 9.5, // how hard bodies are thrown
    hitLift: 3.52, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.8, // 0..1 how far a felled body is stained
    markTime: 0.4, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#141a3a', // what the body is stained toward
    colorMarkRim: '#f155b7',
    markRimGlow: 2.08, // rim light on a marked body
    colorMarkEdge: '#e7deff',
    markEdgeGlow: 3.38, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the trail --- */
    trailWidth: 0.26, // ribbon width at the head, metres
    trailLife: 1.1, // seconds a point of ribbon lasts after the head crosses it
    trailOpacity: 0, // strength of the template ribbon (off: the seed arcs carry the travel)
    trailGlow: 1.43, // brightness of the ribbon
    trailCore: 0.8, // 0..1 how white the fresh middle of the ribbon runs
    trailBreakup: 1.25, // how hard the ribbon breaks up as it ages
    scarWidth: 0.35, // width of the scar on the floor, metres
    scarLife: 2.6, // seconds the scar takes to cool and go
    scarOpacity: 0, // strength of the template scar (off)
    scarGlow: 2.08, // brightness of its hot seam
    colorScarA: '#f155b7',
    colorScarB: '#4e0432',
    wakeSpacing: 0, // metres between wake decals along the path (0 = none)
    wakeRadius: 0.6, // size of each wake decal, metres
    wakeLife: 1.6, // seconds each wake decal lingers
    wakeChips: 2, // fragments thrown at each wake

    /* --- 15 · the seeds (cast-local signature) --- */
    seedArc: 0.8, // how high the seeds arc over the line, metres
    seedBraid: 0.16, // how far the two seeds of a pair braid round each other, metres
    seedTwists: 2, // braids along one flight
    seedSize: 0.14, // radius of a seed's dense core in flight, metres
    seedTrailWidth: 0.07, // width of a seed's arc trail, metres
    seedTrailLife: 0.2, // seconds an arc trail lingers after its pair lands
    seedTrailGlow: 0.9, // brightness of the arc trails
    seedSparks: 90, // sparks per second off each seed in flight

    /* --- 16 · the magnetars --- */
    coreRadius: 0.55, // radius of each landed magnetar's dense core, metres
    coreHeight: 1.35, // how high the core hangs, metres
    coreGrow: 0.12, // seconds the core takes to swell on landing
    coreSpin: 2.2, // radians/second the crust turns
    coreSeamGlow: 1.6, // glow of the magenta fractures in the crust
    coreRimGlow: 1.2, // hot fresnel rim round the core
    coreSpecular: 1.1, // sun highlight on the crust
    nearScale: 0.7, // size of the first magnetar, × (the last is × 1)
    jetLength: 3.6, // length of each of the paired flares, metres
    jetWidth: 0.34, // width of a flare at its mouth, metres
    jetTilt: 0.45, // radians the flare axis leans off vertical
    jetFlicker: 0.15, // 0..1 how much the flares pulse in length
    jetGlow: 2.1, // brightness of the flares
    jetOpacity: 0.9, // strength of the flares (their dark edges carry the deep tone)
    precessRate: 1.8, // radians/second of the flare axis's sweep (the pulsar lighthouse)
    precessSwing: 1.1, // radians the axis sweeps either side of its outward lean
    fieldSize: 1.7, // reach of the magnetic field loops, metres
    fieldThickness: 0.032, // thickness of a field line, metres
    fieldGlow: 1.0, // brightness of the field lines
    fieldFlow: 1.4, // how fast light runs along the field lines
    landBurst: 0.55, // size of the burst as a pair lands, metres
    landSparks: 24, // sparks fired along the flare axis on landing
    landShake: 0.12, // camera punch per landing
    landLight: 3, // light punch per landing
    collapseAt: 1.2, // fade progress at which the flares start to die
    collapseEnd: 1.7, // fade progress by which the cores have collapsed
    colorCoreDeep: '#12030d', // crust, deep
    colorCore: '#3a0f2c', // crust, lit
    colorMagSeam: '#f155b7', // fractures, flares and field: body
    colorMagDeep: '#26061f', // flares and field: deep edge
    colorMagHot: '#ffe3f4', // the white-hot core of the flares

    /* --- 17 · the field on the floor --- */
    floorRadius: 1.0, // radius of each magnetar's field burned on the floor, metres
    floorOpacity: 0.9, // strength of the field on the floor
    floorGlow: 0.7, // glow of the filing lines
    floorLines: 3, // filing lines per octave of the field
    floorHeatLife: 1.0, // seconds the filings stay hot
    colorFloorDeep: '#07020a', // burn, deep
    colorFloor: '#1e0a1c' // burn, lit
  }
};
