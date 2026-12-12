/**
 * Lens Well — crystal — a floor that inhales, then a column.
 *
 * Crystal — a lens in the floor drinks the circle, then fires a column of glare.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'lensewell',
  meta: {
    label: 'Lens Well',
    accent: '#efe4ff',
    key: '',
    element: 'crystal',
    hint: 'Crystal — a lens in the floor drinks the circle, then fires a column of glare',
    cast: 'zone',
    glyph: '<circle cx="50" cy="54" r="22"/><path d="M50 54V18"/><path d="M40 28L50 16L60 28"/><path d="M30 50H70"/><path d="M78 62L86 72L78 84L70 72Z"/>'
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
    lightColor: '#8d68f3',
    lightIntensity: 10.4, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.35, // 0..1 how much it shimmers
    impactLight: 12.1, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.27, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 30.8, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 2.2, // radians/second the body turns
    thickness: 0.28, // width of a single body part, metres
    count: 7, // parts in the body (max 12)
    height: 3.05, // how tall the body stands, metres
    sweep: 1.45, // lateral reach, metres
    lean: 0.65, // how far the body opens on the beat
    bodyOpacity: 0, // the template body; off — the lens and its column are the body now
    edgeGlow: 1.32,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.42,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 5, // breaths per second (radians)
    colorA: '#8d68f3',
    colorB: '#fffdf8',
    colorC: '#200a5c',
    lensWarp: 0, // strength of the distortion it writes (off with the body)

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off: the bezel replaces it)
    colorVoiceA: '#8d68f3',
    colorVoiceB: '#fffdf8',

    /* --- 3 · the ground --- */
    groundWidth: 9, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the template field (off: the well replaces the pale disc)
    groundLand: 0.32, // seconds the field takes to land out to the rim after the beat
    groundHeat: 1.1, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.55, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundTelegraph: 0.32, // how strongly the footprint shows before the beat
    groundStain: 0.55, // strength of the residue decal left at the beat
    groundStainReach: 1.05, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#4a2a9a',
    colorGroundB: '#200a5c',
    colorGroundStain: '#2a2440', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48); off — the bezel shards are the crystal now
    detailSize: 0.6, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 3.2, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.56, // rim light on the pieces
    detailOpacity: 1, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    detailRough: 0.16, // roughness of the lit pieces
    detailMetal: 0.08, // metalness of the lit pieces
    detailShadow: 1, // 1 = the pieces cast shadows
    colorDetailA: '#efe4ff',
    colorDetailB: '#8d68f3',
    colorDetailC: '#200a5c',

    /* --- 5 · hero rig --- */
    heroSize: 2, // scale of the hero rig, metres per authored unit
    heroReach: 0.7, // ring rigs: share of the circle radius they span
    heroLift: 1.5, // how far the rig rises, drops or arcs, metres
    heroSpin: 0.5, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 1.43, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the template rig is (off: the lens and column replace the obelisk)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroFit: 0.72, // mass rigs grow to at least this share of the circle radius (heroSize is the floor)
    heroRough: 0.16, // roughness of the lit rig
    heroMetal: 0.08, // metalness of the lit rig
    heroShadow: 1, // 1 = the rig casts shadows
    colorHeroA: '#efe4ff',
    colorHeroB: '#8d68f3',
    colorHeroC: '#200a5c',

    /* --- 6 · shed --- */
    dustRate: 10, // puffs per second
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#5a4a80',
    colorDustB: '#2e1f5a',
    colorDustC: '#200a5c',
    colorDustD: '#1a140e',
    streakRate: 30, // sparks per second
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#e6d8ff',
    colorStreakB: '#efe4ff',
    colorStreakC: '#8d68f3',
    colorStreakD: '#3a1a8a',
    chipRate: 6, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#5a34c0',
    colorChipB: '#9a7ae8',
    colorChipC: '#200a5c',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 26, // motes per second off the pieces
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#e6d8ff',
    colorMoteB: '#efe4ff',
    colorMoteC: '#8d68f3',
    colorMoteD: '#3a1a8a',

    /* --- 8 · the beat --- */
    impactShake: 0.5, // camera punch on the beat
    impactFlash: 0.06, // screen flash on the beat (kept low: the column carries the light)
    colorFlash: '#efe4ff',
    burstRadius: 3.5, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0.05, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 24, // fragments thrown up and out on the beat
    impactDust: 13, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#c6a8ff',
    colorBurstB: '#8d68f3',
    colorBurstC: '#200a5c',
    shockRadius: 5, // decal size, metres
    shockLife: 0.85,
    shockRing: 0.3, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#2e1a6a',
    colorShockB: '#6a48c8',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 5, // aftershock ring size, metres
    aftershockShake: 0.2, // camera punch of the aftershock
    aftershockLight: 7.7, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 4.4, // reach of the blow, metres
    hitImpulse: 8.5, // how hard bodies are thrown
    hitLift: 9, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.75, // 0..1 how far a felled body is stained
    markTime: 0.35, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#2a2440', // what the body is stained toward
    colorMarkRim: '#8d68f3',
    markRimGlow: 2.08, // rim light on a marked body
    colorMarkEdge: '#efe4ff',
    markEdgeGlow: 3.38, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 14 · the lens and its bezel (the cast's own hero) --- */
    lensSize: 0.6, // lens radius, × the circle
    lensDome: 0.5, // height of the lens dome, metres
    lensSink: 0.45, // metres the lens sits below the floor before it surfaces
    lensRise: 0.25, // seconds it takes to surface on the beat
    bezelShards: 11, // crystals standing round the lens (max 16)
    bezelRing: 0.84, // where they stand, × the circle radius
    shardHeight: 1.7, // crystal height, metres
    shardVary: 0.35, // 0..1 height jitter between crystals
    shardWidth: 2.2, // crystal girth, × the authored 0.16 m
    shardRise: 0.3, // seconds each takes to break the floor on the beat
    shardStagger: 0.03, // seconds between one crystal and the next
    shardTiltIn: 0.4, // radians the crystals lean in over the lens as it drinks
    shardSplay: 0.55, // radians they are thrown back outward when the column fires
    shardChips: 6, // chips each throws as it breaks the floor
    crystalGlow: 1.0, // brightness of the light stored in the crystal
    crystalBase: 0.1, // how much of each crystal glows (0 = only its seams and tips)
    crystalRim: 0.6, // violet fresnel rim on the dark crystal
    crystalRough: 0.12,
    crystalMetal: 0.2,
    colorCrystal: '#1c0b44', // the dark crystal albedo (the deep that carries the mass)
    colorCrystalCore: '#f2eaff', // white-hot glare core
    colorCrystalTint: '#b896ff', // pale lilac
    colorCrystalBody: '#6a36e6', // saturated violet
    colorCrystalDeep: '#1e0758', // deep violet

    /* --- 15 · the column of glare --- */
    columnAt: 0.5, // impact clock (0..1) the column fires at; the lens charges until then
    columnRise: 0.14, // seconds the column takes to shoot up
    columnHeight: 5.2, // column height, metres (kept under heroMaxHeight + 1)
    columnWidth: 1.0, // sheath radius, metres
    coreWidth: 0.3, // white core radius, metres
    columnFlare: 1.45, // how wide it punches out on firing, × its width
    columnGlow: 0.85, // brightness of the sheath
    coreGlow: 0.8, // brightness of the core
    columnFlow: 2.6, // how fast the glare streams up
    columnRipple: 0.12, // ripple running up the sheath, × its width
    columnThin: 0.6, // share of its width it loses through the linger
    columnEnd: 1.55, // fade clock it lifts off the lens and burns out by (1 = fade start, 2 = end)
    columnShake: 0.4, // camera punch when it fires
    columnLight: 16, // light punch when it fires
    columnChips: 34, // crystal chips blown up the column when it fires
    inhaleMotes: 150, // motes per second drawn in across the floor into the lens while it drinks
    inhaleDust: 30, // dark dust puffs per second pulled in along the floor
    sinkFrom: 1.55, // fade clock the lens and crystals start sinking at

    /* --- 16 · the well and the seed --- */
    wellOpacity: 0.92, // strength of the dark well on the circle
    wellReach: 1.08, // well radius, × the circle
    wellTelegraph: 0.35, // share of the well open before the beat
    wellGlow: 1.0, // brightness of its streaks and caustics
    wellFlow: 1.5, // how fast the streaks run inward
    wellCaustic: 1.0, // strength of the caustic net the column leaves on the floor
    colorWellVoid: '#07040f', // the near-black of the well
    seedSize: 1.1, // the crystal thrown from the hand, metres
    seedArc: 1.6, // how high it arcs, metres
    seedSpin: 9, // radians/second it tumbles
    seedSparks: 110 // sparks per second it sheds in flight
  }
};
