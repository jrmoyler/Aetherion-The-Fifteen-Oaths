/**
 * Null Well — void — a floor that inhales, then a column.
 *
 * Void — a null point drinks the circle and does not give it back.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'nullwell',
  meta: {
    label: 'Null Well',
    accent: '#6a5cff',
    key: '',
    element: 'void',
    hint: 'Void — a null point drinks the circle and does not give it back',
    cast: 'zone',
    glyph: '<circle cx="50" cy="54" r="22"/><path d="M50 54V18"/><path d="M40 28L50 16L60 28"/><path d="M30 50H70"/><circle cx="78" cy="72" r="8"/><circle cx="78" cy="72" r="2"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 22, // metres/second the front travels
    lifetime: 2, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast2', // which clip the body throws
    impactTime: 1.15, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 4.45, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#493be3',
    lightIntensity: 2.2, // the glow riding the cast (low: the null point eats light)
    lightRadius: 11,
    lightFlicker: 0.25, // 0..1 how much it shimmers
    impactLight: 2.5, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.27, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 19.8, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 2.64, // radians/second the body turns
    thickness: 0.28, // width of a single body part, metres
    count: 7, // parts in the body (max 12)
    height: 3.05, // how tall the body stands, metres
    sweep: 1.45, // lateral reach, metres
    lean: 0.65, // how far the body opens on the beat
    bodyOpacity: 0, // the template funnel: off, the null point carries the read
    edgeGlow: 0.71,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.22,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 5, // breaths per second (radians)
    colorA: '#493be3',
    colorB: '#e6e0ff',
    colorC: '#050416',
    lensWarp: 0, // strength of the distortion it writes

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off)
    colorVoiceA: '#493be3',
    colorVoiceB: '#e6e0ff',

    /* --- 3 · the ground --- */
    groundWidth: 9, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the field (off: the drained floor is the ground)
    groundLand: 0.32, // seconds the field takes to land out to the rim after the beat
    groundHeat: 1.5, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundTelegraph: 0.32, // how strongly the footprint shows before the beat
    groundStain: 0.6, // strength of the residue decal left at the beat
    groundStainReach: 1.05, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#1a1540',
    colorGroundB: '#050416',
    colorGroundStain: '#050308', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48) — off
    detailSize: 0.6, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 2.24, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 0.84, // rim light on the pieces
    detailOpacity: 0.85, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    colorDetailA: '#6a5cff',
    colorDetailB: '#493be3',
    colorDetailC: '#050416',

    /* --- 5 · hero rig --- */
    heroSize: 2, // scale of the hero rig, metres per authored unit
    heroReach: 0.7, // ring rigs: share of the circle radius they span
    heroLift: 1.05, // how far the rig rises, drops or arcs, metres
    heroSpin: 0.5, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 0.77, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the rig is — off: the grid-faceted funnel read as a wireframe
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroFit: 0.72, // mass rigs grow to at least this share of the circle radius (heroSize is the floor)
    colorHeroA: '#6a5cff',
    colorHeroB: '#493be3',
    colorHeroC: '#050416',

    /* --- 6 · shed --- */
    dustRate: 40, // puffs per second, pulled in along the floor
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#3a3266',
    colorDustB: '#493be3',
    colorDustC: '#050416',
    colorDustD: '#1a140e',
    streakRate: 0, // sparks per second (the null point draws its own)
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#e6e0ff',
    colorStreakB: '#6a5cff',
    colorStreakC: '#493be3',
    colorStreakD: '#493be3',
    chipRate: 0, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#493be3',
    colorChipB: '#6a5cff',
    colorChipC: '#050416',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 26, // motes per second off the pieces
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#e6e0ff',
    colorMoteB: '#6a5cff',
    colorMoteC: '#493be3',
    colorMoteD: '#493be3',

    /* --- 8 · the beat --- */
    impactShake: 0.55, // camera punch on the beat
    impactFlash: 0.02, // screen flash on the beat
    colorFlash: '#6a5cff',
    burstRadius: 3.5, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 4, // fragments thrown up and out on the beat
    impactDust: 10, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#e6e0ff',
    colorBurstB: '#493be3',
    colorBurstC: '#050416',
    shockRadius: 6.5, // decal size, metres
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#120e28',
    colorShockB: '#2a2450',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 5, // aftershock ring size, metres
    aftershockShake: 0.22, // camera punch of the aftershock
    aftershockLight: 4.2, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 4.4, // reach of the blow, metres
    hitImpulse: 9.35, // how hard bodies are thrown
    hitLift: 6.3, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.95, // 0..1 how far a felled body is stained
    markTime: 0.5, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 23.4, // motes per second off a freshly marked body
    colorMarkBody: '#050308', // what the body is stained toward
    colorMarkRim: '#493be3',
    markRimGlow: 1.12, // rim light on a marked body
    colorMarkEdge: '#6a5cff',
    markEdgeGlow: 1.82, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the null point (the signature) --- */
    coreRadius: 1.05, // radius of the null point once it has opened, metres
    coreSeed: 0.26, // its radius in flight, metres
    coreHeight: 2.1, // metres over the eye it hangs at
    coreArc: 1.1, // metres the throw arcs up
    coreOpen: 0.35, // seconds after the beat it takes to open
    coreSwell: 0.15, // how much it swells while it drinks, × its radius
    collapseAt: 1.25, // seconds after the beat it collapses to a point
    collapseTime: 0.22, // seconds the collapse takes
    collapseShake: 0.35, // camera punch when it shuts
    coreRim: 1.4, // the lensed rim at its edge
    coreSwirl: 1, // how fast the rim's bands wind in
    coreTrail: 220, // motes per second it drags in flight
    coreOpacity: 1, // 0 hides it
    colorCoreDeep: '#020106', // deep: the null point itself
    colorCoreRim: '#6d5df0', // body: the swallowed light
    colorCoreHot: '#d9d2ff', // core: the rim's hottest edge

    /* --- 13 · the swallowed light --- */
    haloReach: 2.3, // outer edge of the light being drawn in, × the core radius
    haloGlow: 0.85, // its brightness
    haloFlow: 1, // how fast it crawls in

    /* --- 14 · the siphon --- */
    siphonBase: 1.6, // radius of the column at the floor, metres
    siphonNeck: 0.35, // radius where it meets the core, × the core radius
    siphonRise: 0.4, // seconds it takes to climb to the core
    siphonOpacity: 0.8, // how dense it is
    siphonGlow: 1.8, // its threads
    siphonFlow: 1, // how fast it winds up

    /* --- 15 · the drained floor --- */
    drainReach: 1.05, // radius the floor is drunk to, × the circle
    drainTime: 0.6, // seconds the drain takes to spread to that
    drainBand: 0.45, // width of the lifted light at the front, metres
    drainGlow: 0.6, // its brightness while the null point drinks
    drainKeep: 0.25, // how much of that light is left once it has shut
    drainThreads: 1, // threads wound in across the black
    drainFlow: 1, // how fast they crawl
    drainOpacity: 1, // 0 hides the floor
    drainPull: 70, // motes per second lifted off the floor into the core
    colorDrainSkirt: '#0b0918' // the dark skirt round the drained floor
  }
};
