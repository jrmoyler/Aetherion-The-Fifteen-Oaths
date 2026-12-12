/**
 * Needle Glass — crystal — a blade hinged at the hand.
 *
 * Crystal — a needle of glass swings across the cast and shatters on the far side.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'needleglass',
  meta: {
    label: 'Needle Glass',
    accent: '#f8f0ff',
    key: '',
    element: 'crystal',
    hint: 'Crystal — a needle of glass swings across the cast and shatters on the far side',
    cast: 'line',
    glyph: '<path d="M50 16V28"/><path d="M18 78L50 28L82 70"/><circle cx="50" cy="18" r="5"/><path d="M78 62L86 72L78 84L70 72Z"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 24, // metres/second the front travels
    lifetime: 1.8, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast1', // which clip the body throws
    impactTime: 1.05, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 0, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#9768f3',
    lightIntensity: 10.4, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.35, // 0..1 how much it shimmers
    impactLight: 12.1, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.22, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 30.8, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 1.4, // radians/second the body turns
    thickness: 0.22, // width of a single body part, metres
    count: 6, // parts in the body (max 12)
    height: 2.6, // how tall the body stands, metres
    sweep: 1.1, // lateral reach, metres
    lean: 0.45, // how far the body opens on the beat
    bodyOpacity: 0, // the template body; off — the needle is the body now
    edgeGlow: 2.08,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.42,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 4, // breaths per second (radians)
    colorA: '#9768f3',
    colorB: '#ffffff',
    colorC: '#260a5c',
    lensWarp: 0, // strength of the distortion it writes (off with the body)

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off)
    colorVoiceA: '#9768f3',
    colorVoiceB: '#ffffff',

    /* --- 3 · the ground --- */
    groundWidth: 2.4, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the template strip (off: the needle sweeps its own glass sheet)
    groundHeat: 1.1, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.55, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundStain: 0.35, // strength of the residue decal left at the beat
    groundStainReach: 0.9, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#3a1f78',
    colorGroundB: '#260a5c',
    colorGroundStain: '#2a2440', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48); off — the needle breaks into real shards
    detailSize: 0.6, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 1.6, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.56, // rim light on the pieces
    detailOpacity: 1, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    detailRough: 0.16, // roughness of the lit pieces
    detailMetal: 0.08, // metalness of the lit pieces
    detailShadow: 1, // 1 = the pieces cast shadows
    colorDetailA: '#f8f0ff',
    colorDetailB: '#9768f3',
    colorDetailC: '#260a5c',

    /* --- 5 · hero rig --- */
    heroSize: 3, // scale of the hero rig, metres per authored unit
    heroReach: 1, // ring rigs: share of the circle radius they span
    heroLift: 0.9, // how far the rig rises, drops or arcs, metres
    heroSpin: 1, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 1.43, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the template rig is (off: the needle replaces it)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroMinSpan: 1.5, // line rigs grow to at least this cross-section, metres (heroSize is the floor)
    heroRough: 0.16, // roughness of the lit rig
    heroMetal: 0.08, // metalness of the lit rig
    heroShadow: 1, // 1 = the rig casts shadows
    colorHeroA: '#f8f0ff',
    colorHeroB: '#9768f3',
    colorHeroC: '#260a5c',

    /* --- 6 · shed --- */
    dustRate: 10, // puffs per second
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#f8f0ff',
    colorDustB: '#9768f3',
    colorDustC: '#260a5c',
    colorDustD: '#1a140e',
    streakRate: 14, // sparks per second
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#f4eaff',
    colorStreakB: '#f8f0ff',
    colorStreakC: '#9768f3',
    colorStreakD: '#9768f3',
    chipRate: 8, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#3a1f78',
    colorChipB: '#9768f3',
    colorChipC: '#260a5c',
    colorChipD: '#120624',

    /* --- 7 · motes --- */
    moteRate: 0, // motes per second off the pieces (none: the pieces are off)
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#f4eaff',
    colorMoteB: '#f8f0ff',
    colorMoteC: '#9768f3',
    colorMoteD: '#9768f3',

    /* --- 8 · the beat --- */
    impactShake: 0.5, // camera punch on the beat
    impactFlash: 0.05, // screen flash on the beat (kept low)
    colorFlash: '#f8f0ff',
    burstRadius: 2, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 44, // fragments thrown up and out on the beat
    impactDust: 13, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#f4eaff',
    colorBurstB: '#9768f3',
    colorBurstC: '#260a5c',
    shockRadius: 1.8, // decal size, metres
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#2a1458',
    colorShockB: '#6a48c0',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 2.4, // aftershock ring size, metres
    aftershockShake: 0.2, // camera punch of the aftershock
    aftershockLight: 7.7, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 1.15, // reach of the blow, metres
    hitImpulse: 7.5, // how hard bodies are thrown
    hitLift: 3.2, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.75, // 0..1 how far a felled body is stained
    markTime: 0.35, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#2a2440', // what the body is stained toward
    colorMarkRim: '#9768f3',
    markRimGlow: 2.08, // rim light on a marked body
    colorMarkEdge: '#f8f0ff',
    markEdgeGlow: 3.38, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the trail --- */
    trailWidth: 0.26, // ribbon width at the head, metres
    trailLife: 0.9, // seconds a point of ribbon lasts after the head crosses it
    trailOpacity: 0, // strength of the ribbon (off: the needle shows the travel)
    trailGlow: 1.43, // brightness of the ribbon
    trailCore: 0.4, // 0..1 how white the fresh middle of the ribbon runs
    trailBreakup: 1.25, // how hard the ribbon breaks up as it ages
    scarWidth: 0.6, // width of the scar on the floor, metres
    scarLife: 2.6, // seconds the scar takes to cool and go
    scarOpacity: 0, // strength of the scar (off: the glass sheet is the floor)
    scarGlow: 2.08, // brightness of its hot seam
    colorScarA: '#9768f3',
    colorScarB: '#260a5c',
    wakeSpacing: 0, // metres between wake decals along the path (0 = none)
    wakeRadius: 0.7, // size of each wake decal, metres
    wakeLife: 1.6, // seconds each wake decal lingers
    wakeChips: 5.2, // fragments thrown at each wake

    /* --- 15 · the needle (the cast's own hero) --- */
    needleSegments: 9, // glass sections the needle is built of, and the shards it breaks into (max 12)
    needleBase: 0.36, // radius at the hinge, metres
    needleTaper: 0.65, // how the needle narrows to its point (1 = straight cone, lower = fuller)
    needleGap: 0.035, // share of each section left as a lit seam between sections
    needleTipHeight: 0.45, // the point's height above the floor in flight, metres
    needleSway: 0.6, // metres the point swings either side of the line as it flies (well inside hitRadius)
    needleSwayRate: 9, // radians/second of that swing
    hingeSize: 0.7, // the hinge stone at the hand (a point turned back), metres
    needleGrow: 0.12, // seconds the needle takes to leave the hand
    plungeDepth: 0.35, // how far the point drives into the floor at the end, metres
    plungeTime: 0.08, // seconds the plunge takes
    swingShare: 0.55, // how far the needle swings across on the hinge, × sweep (radians)
    swingDelay: 0.04, // seconds after the plunge it starts to swing
    swingTime: 0.34, // seconds the swing across takes
    swingOvershoot: 0.12, // share of the swing it overshoots the far stop by and settles back

    /* --- 16 · the shatter --- */
    shatterDelay: 0.06, // seconds at the far stop before it shatters
    shardFly: 0.24, // seconds a section takes to fly up and stand as a shard
    shardHop: 0.9, // how high a section hops as it breaks free, metres
    shardHeight: 1.5, // a standing shard's height, × its section's length (clamped below)
    shardMaxHeight: 2.1, // tallest a shard stands, metres
    shardMinWidth: 0.16, // thinnest a shard is, metres
    shardPoint: 0.12, // a shard's top, × its root (0 = a sharp point)
    shardTilt: 0.32, // radians a shard leans off upright
    shardSettle: 0.28, // metres a shard sinks through the linger
    shardLean: 0.18, // extra radians it leans over as it settles
    clusterShards: 5, // big shards bursting out at the far stop (max 7)
    clusterHeight: 2.3, // their height, metres
    clusterWidth: 0.34, // their root radius, metres
    clusterSplay: 0.55, // radians they fan outward
    shatterChips: 46, // glass chips thrown at the shatter
    shatterSparks: 30, // pale sparks thrown at the shatter
    shatterShake: 0.32, // camera punch of the shatter
    shatterLight: 9, // light punch of the shatter
    exitFrom: 1.55, // fade clock (1 = fade start, 2 = end) from which the shards crumble
    crumbleChips: 8, // chips each shard throws as it crumbles

    /* --- 17 · the glass --- */
    glassGlow: 1.3, // brightness of the arrises and the trapped light
    glassEdge: 0.07, // width of the lit arrises (barycentric)
    glassRefract: 0.55, // strength of the refracted bands inside each facet
    glassRefractScale: 3.2, // how fine those bands are
    glassCool: 0.6, // seconds for fresh glass to cool by ~63 %, × global lifetime
    glassRim: 0.3, // pale fresnel on the silhouette
    glassRough: 0.08,
    glassMetal: 0.3,
    colorGlass: '#1c0e36', // the dark smoky amethyst
    colorGlassCore: '#f4eaff', // white-hot core
    colorGlassTint: '#c9a8ff', // pale tint
    colorGlassBody: '#7a4ae0', // saturated body
    colorGlassDeep: '#160630', // dark deep

    /* --- 18 · the swept sheet --- */
    sheetOpacity: 0.9, // strength of the glass sheet on the floor
    sheetGlow: 0.6, // brightness of its crazed seams
    sheetCells: 1.6, // crazing cells per metre
    sheetStrip: 0.9, // half-width of the strip laid under the needle in flight, metres
    sheetInner: 0.8, // bare floor kept round the hinge, metres
    colorSheet: '#1a0b33', // the sheet's filled glass
    colorSheetSeam: '#8a5af0' // its crazed seams
  }
};
