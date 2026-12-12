/**
 * Katabatic Sheet — wind — a sheet that shears sideways as it travels.
 *
 * Wind — a katabatic sheet slides downhill along the line and shears sideways.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'katabatic',
  meta: {
    label: 'Katabatic Sheet',
    accent: '#e9fff8',
    key: '',
    element: 'wind',
    hint: 'Wind — a katabatic sheet slides downhill along the line and shears sideways',
    cast: 'line',
    glyph: '<path d="M16 62C30 28 48 78 64 36C74 18 80 48 88 30"/><path d="M30 50H70"/><path d="M68 70C74 64 82 76 88 70"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 36.45, // metres/second the front travels
    lifetime: 2, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast2', // which clip the body throws
    impactTime: 1.15, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 0, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#6fc6d6',
    lightIntensity: 7.2, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.3, // 0..1 how much it shimmers
    impactLight: 7.7, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.27, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 35.2, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 3.3, // radians/second the body turns
    thickness: 0.28, // width of a single body part, metres
    count: 7, // parts in the body (max 12)
    height: 3.05, // how tall the body stands, metres
    sweep: 1.45, // lateral reach, metres
    lean: 0.65, // how far the body opens on the beat
    bodyOpacity: 0, // the old shear placement (0 = off: the slab is the body now)
    edgeGlow: 1.67,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.29,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 5, // breaths per second (radians)
    colorA: '#47e1b6',
    colorB: '#ffffff',
    colorC: '#0a4333',
    lensWarp: 1.02, // strength of the distortion it writes

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (0 = off)
    colorVoiceA: '#47e1b6',
    colorVoiceB: '#ffffff',

    /* --- 3 · the ground --- */
    groundWidth: 2.4, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the old template field (0 = off: the rime field replaces it)
    groundHeat: 1.5, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.35, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundStain: 0.9, // strength of the residue decal left at the beat
    groundStainReach: 0.9, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#47e1b6',
    colorGroundB: '#0a4333',
    colorGroundStain: '#0c2328', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48; 0 = off, the wind is read through the slab and what it drives)
    detailSize: 0.5, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 1.68, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.08, // rim light on the pieces
    detailOpacity: 0.85, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    colorDetailA: '#e9fff8',
    colorDetailB: '#47e1b6',
    colorDetailC: '#0a4333',

    /* --- 5 · hero rig --- */
    heroSize: 2, // scale of the hero rig, metres per authored unit
    heroReach: 1, // ring rigs: share of the circle radius they span
    heroLift: 0.96, // how far the rig rises, drops or arcs, metres
    heroSpin: 1, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 0.99, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the rig is (0 = off: the slab is the hero)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroMinSpan: 1.5, // line rigs grow to at least this cross-section, metres (heroSize is the floor)
    colorHeroA: '#e9fff8',
    colorHeroB: '#47e1b6',
    colorHeroC: '#0a4333',

    /* --- 6 · shed --- */
    dustRate: 80, // puffs per second
    dustSize: 0.3,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.7,
    colorDustA: '#c8dfe4',
    colorDustB: '#7ea3ad',
    colorDustC: '#173a42',
    colorDustD: '#071418',
    streakRate: 90, // sparks per second
    streakSize: 0.07,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.7,
    colorStreakA: '#f2fdff',
    colorStreakB: '#cbeef4',
    colorStreakC: '#7fc0cc',
    colorStreakD: '#2b6f7c',
    chipRate: 14.4, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#dff6fa',
    colorChipB: '#8fc9d4',
    colorChipC: '#2b6f7c',
    colorChipD: '#0b2a31',

    /* --- 7 · motes --- */
    moteRate: 26, // motes per second off the pieces
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#f2fdff',
    colorMoteB: '#cbeef4',
    colorMoteC: '#6fb6c4',
    colorMoteD: '#2b6f7c',

    /* --- 8 · the beat --- */
    impactShake: 0.33, // camera punch on the beat
    impactFlash: 0.08, // screen flash on the beat
    colorFlash: '#bfe9f0',
    burstRadius: 2.3, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0.08, // strength of the burst shell; the slab's spread carries the beat
    impactChips: 4, // fragments thrown up and out on the beat
    impactDust: 8, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#e6fbff',
    colorBurstB: '#4f9fae',
    colorBurstC: '#06222a',
    shockRadius: 3.2, // decal size, metres
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#5fa9b6',
    colorShockB: '#dff6fa',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 2.4, // aftershock ring size, metres
    aftershockShake: 0.13, // camera punch of the aftershock
    aftershockLight: 4.9, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 1.15, // reach of the blow, metres
    hitImpulse: 6.8, // how hard bodies are thrown
    hitLift: 3.84, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.5, // 0..1 how far a felled body is stained
    markTime: 0.25, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#3a4a46', // what the body is stained toward
    colorMarkRim: '#7fc0cc',
    markRimGlow: 1.44, // rim light on a marked body
    colorMarkEdge: '#e9fff8',
    markEdgeGlow: 2.34, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the trail --- */
    trailWidth: 0.64, // ribbon width at the head, metres
    trailLife: 1.3, // seconds a point of ribbon lasts after the head crosses it
    trailOpacity: 0, // strength of the ribbon (0 = off)
    trailGlow: 0.99, // brightness of the ribbon
    trailCore: 0.8, // 0..1 how white the fresh middle of the ribbon runs
    trailBreakup: 1.25, // how hard the ribbon breaks up as it ages
    scarWidth: 1.4, // width of the scar on the floor, metres
    scarLife: 2.6, // seconds the scar takes to cool and go
    scarOpacity: 0, // strength of the scar (0 = off: the rime field marks the floor)
    scarGlow: 1.44, // brightness of its hot seam
    colorScarA: '#47e1b6',
    colorScarB: '#0a4333',
    wakeSpacing: 0, // metres between wake decals along the path (0 = none)
    wakeRadius: 1, // size of each wake decal, metres
    wakeLife: 1.6, // seconds each wake decal lingers
    wakeChips: 1.6, // fragments thrown at each wake

    /* --- 15 · the fall wind (upgrade) --- */
    slabTail: 1.4, // metres in front of the hand the tail of the slab starts
    slabHeight: 1.2, // height of the slab's head, metres
    slabWidth: 6, // width of the head, metres
    slabNose: 2.4, // length of the rolled nose, metres
    slabHeadLen: 5, // metres behind the nose over which the slab rises to its head
    slabTailHeight: 0.14, // height of the tail, × the head
    slabBodyHeight: 0.6, // height of the body behind the head, × the head
    slabBulge: 0.9, // how long the rolled head runs back from the nose, × the nose (plus 0.4)
    slabOverhang: 0.95, // how far the nose overhangs forward, × its length
    slabBillow: 0.2, // height of the billows rolling back over it, metres
    slabBillowLength: 1.8, // metres between billows
    slabRoll: 9, // radians/second the billows roll toward the tail (slowing through the linger)
    slabShear: 1.7, // metres the sheet bends sideways at the far end (the shear grows with distance)
    slabGrow: 0.16, // seconds the slab takes to rise off the fist
    slabSpread: 0.65, // how much wider the head spreads into its two lobes after the beat, × width
    slabSlump: 0.35, // 0..1 how far the head slumps into a cold pool after the beat
    slabCleft: 0.2, // depth of the cleft that splits the spreading head into two lobes
    slabSettle: 0.75, // seconds the head takes to spread and slump, × global lifetime
    slabDrain: 2.4, // metres the cold pool creeps on past the group through the linger
    slabDrainTail: 0.55, // share of the line the tail drains forward through the linger
    slabExitAt: 1.3, // fade progress the slab starts to tear apart at
    slabOpacity: 0.68, // strength of the slab's dark mass
    slabStreaks: 1.1, // brightness of the driven-snow streaks
    slabFlow: 5, // speed of the streaks racing back along it
    slabFresnel: 0.8, // rim brightening at grazing angles
    slabLip: 1.2, // brightness of the white rolled lip on the nose
    hazeOffset: 0.55, // metres the loose outer layer of fog billows off the core
    hazeOpacity: 0.85, // strength of that outer layer
    colorAirCore: '#f2fdff', // white lip
    colorAirTint: '#b4d2da', // pale ice
    colorAirBody: '#2f5f6c', // saturated cold teal
    colorAirDeep: '#061318', // deep slate, carries the mass

    /* --- 16 · the rime (upgrade) --- */
    rimeWidth: 3.6, // width of the frosted strip, metres
    rimePool: 3.2, // radius of the cold pool's frost round the group, metres
    rimeGrow: 1, // how far the rime crystals spread through the linger
    rimeComb: 0.9, // radians the frost is combed sideways at the far end
    rimeScale: 0.9, // crystal density
    rimeOpacity: 0.92, // strength of the field
    rimeGlow: 1, // fresh frost and glints
    rimeErodeAt: 1.5, // fade progress the field starts to break up at
    colorRimeA: '#dff6fa', // frost
    colorRimeB: '#5fa3b0', // rime
    colorRimeDeep: '#06171b', // frozen ground

    /* --- 17 · spindrift (upgrade) --- */
    driftRate: 340, // snow streaks per second torn off the crest and thrown sideways
    driftSpeed: 5, // metres/second
    driftLife: 0.8, // seconds
    driftSize: 0.3, // size of a snow streak
    mistRate: 110, // puffs per second of cold mist rolled off the nose along the floor
    mistSpeed: 3.2, // metres/second
    mistSize: 1.3, // size of a mist puff
    spraySnow: 220, // snow streaks thrown out sideways on the beat
    poolMist: 70 // puffs per second rolling out of the cold pool through the linger
  }
};
