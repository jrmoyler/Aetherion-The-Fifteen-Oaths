/**
 * Late Bolt — time — a fan of bolts on staggered arcs.
 *
 * Time — bolts leave late and arrive in reverse order.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'latebolt',
  meta: {
    label: 'Late Bolt',
    accent: '#ffe2a8',
    key: '',
    element: 'time',
    hint: 'Time — bolts leave late and arrive in reverse order',
    cast: 'line',
    glyph: '<path d="M18 70Q34 30 50 70"/><path d="M34 70Q50 24 66 70"/><path d="M50 70Q66 30 82 70"/><path d="M36 36L64 64M64 36L36 64"/><circle cx="78" cy="72" r="9"/><path d="M78 66V72L83 75"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 28.5, // metres/second the front travels
    lifetime: 2.2, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast3', // which clip the body throws
    impactTime: 1.25, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 0, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#ed7b26',
    lightIntensity: 8.8, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.2, // 0..1 how much it shimmers
    impactLight: 9.9, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.32, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 22, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 2.7, // radians/second the body turns
    thickness: 0.34, // width of a single body part, metres
    count: 8, // parts in the body (max 12)
    height: 3.5, // how tall the body stands, metres
    sweep: 1.8, // lateral reach, metres
    lean: 0.85, // how far the body opens on the beat
    bodyOpacity: 0, // the template fan sheets; off — the bolts are the body now
    edgeGlow: 2.31,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.35,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 6, // breaths per second (radians)
    colorA: '#ed7b26',
    colorB: '#ffffff',
    colorC: '#4c270b',
    lensWarp: 0, // strength of the distortion it writes (off with the sheets)

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off)
    colorVoiceA: '#ed7b26',
    colorVoiceB: '#ffffff',

    /* --- 3 · the ground --- */
    groundWidth: 2.4, // footprint width, metres
    groundGlow: 0.9,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the template strip (off: every strike beds its own dial)
    groundHeat: 1.1, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.2, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundStain: 0.9, // strength of the residue decal left at the beat
    groundStainReach: 0.9, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#b4560f',
    colorGroundB: '#2a1204',
    colorGroundStain: '#3a3024', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48); off — the bolts replace the cream capsules
    detailSize: 0.55, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 1, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.32, // rim light on the pieces
    detailOpacity: 1, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    detailRough: 0.32, // roughness of the lit pieces
    detailMetal: 0.85, // metalness of the lit pieces
    detailShadow: 1, // 1 = the pieces cast shadows
    colorDetailA: '#ffe2a8',
    colorDetailB: '#ed7b26',
    colorDetailC: '#4c270b',

    /* --- 5 · hero rig --- */
    heroSize: 1.4, // scale of the hero rig, metres per authored unit
    heroReach: 1, // ring rigs: share of the circle radius they span
    heroLift: 2.2, // how far the rig rises, drops or arcs, metres
    heroSpin: 1.5, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 1.21, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the template rig is (off: the bolts and dials replace the glyph)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroMinSpan: 1.5, // line rigs grow to at least this cross-section, metres (heroSize is the floor)
    heroRough: 0.32, // roughness of the lit rig
    heroMetal: 0.85, // metalness of the lit rig
    heroShadow: 1, // 1 = the rig casts shadows
    colorHeroA: '#ffe2a8',
    colorHeroB: '#ed7b26',
    colorHeroC: '#4c270b',

    /* --- 6 · shed --- */
    dustRate: 14, // puffs per second
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#ffe2a8',
    colorDustB: '#ed7b26',
    colorDustC: '#4c270b',
    colorDustD: '#1a140e',
    streakRate: 16, // sparks per second
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#fff1c8',
    colorStreakB: '#ffe2a8',
    colorStreakC: '#ed7b26',
    colorStreakD: '#ed7b26',
    chipRate: 6, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#ed7b26',
    colorChipB: '#ffe2a8',
    colorChipC: '#4c270b',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 0, // motes per second off the pieces (none: the pieces are off)
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#fff1c8',
    colorMoteB: '#ffe2a8',
    colorMoteC: '#ed7b26',
    colorMoteD: '#ed7b26',

    /* --- 8 · the beat --- */
    impactShake: 0.39, // camera punch on the beat
    impactFlash: 0.05, // screen flash on the beat (kept low)
    colorFlash: '#ffe2a8',
    burstRadius: 2.6, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 17, // fragments thrown up and out on the beat
    impactDust: 13, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#fff1c8',
    colorBurstB: '#ed7b26',
    colorBurstC: '#4c270b',
    shockRadius: 1.8, // decal size, metres
    shockLife: 0.85,
    shockRing: 0.06, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#5a2a08',
    colorShockB: '#c0661a',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 2.4, // aftershock ring size, metres
    aftershockShake: 0.15, // camera punch of the aftershock
    aftershockLight: 6.3, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 1.15, // reach of the blow, metres
    hitImpulse: 8.55, // how hard bodies are thrown
    hitLift: 3.2, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.85, // 0..1 how far a felled body is stained
    markTime: 0.9, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#3a3024', // what the body is stained toward
    colorMarkRim: '#ed7b26',
    markRimGlow: 1.76, // rim light on a marked body
    colorMarkEdge: '#ffe2a8',
    markEdgeGlow: 2.86, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the trail --- */
    trailWidth: 0.26, // ribbon width at the head, metres
    trailLife: 1.1, // seconds a point of ribbon lasts after the head crosses it
    trailOpacity: 0, // strength of the ribbon (off: the bolts show the travel)
    trailGlow: 1.21, // brightness of the ribbon
    trailCore: 0.8, // 0..1 how white the fresh middle of the ribbon runs
    trailBreakup: 1.25, // how hard the ribbon breaks up as it ages
    scarWidth: 0.35, // width of the scar on the floor, metres
    scarLife: 2.6, // seconds the scar takes to cool and go
    scarOpacity: 0, // strength of the scar (off: each strike beds its own dial)
    scarGlow: 1.76, // brightness of its hot seam
    colorScarA: '#ed7b26',
    colorScarB: '#4c270b',
    wakeSpacing: 0, // metres between wake decals along the path (0 = none)
    wakeRadius: 0.6, // size of each wake decal, metres
    wakeLife: 1.6, // seconds each wake decal lingers
    wakeChips: 2, // fragments thrown at each wake

    /* --- 15 · the bolts (the cast's own hero) --- */
    boltSize: 2.4, // length of a bolt, metres
    boltWidth: 1.15, // girth, × the authored proportions (shaft 0.09 m, head 0.21 m across at 1 m long)
    boltArc: 1.5, // height of a long throw's arc above the fan, metres (short throws lob lower)
    boltFlight: 0.34, // share of the line a bolt is in the air for (the late ones leave late)
    boltBury: 0.26, // share of a bolt's length driven into the floor
    boltLodge: 0.72, // radians from upright a lodged bolt leans, its tail out to alternate sides of the line
    boltTurn: 0.3, // flight share over which a bolt swings from the fan to point-first
    boltQuiver: 0.16, // radians a struck bolt shudders through
    boltQuiverTime: 0.35, // seconds that shudder takes to die, × global lifetime
    boltTick: 0.5236, // radians a lodged bolt's vanes step round on every tick (a clock's twelfth)
    boltTickEvery: 0.32, // seconds between ticks
    boltTickSnap: 0.09, // seconds a tick takes to snap round
    boltSparks: 70, // sparks per second shed off the tails of bolts in flight
    exitFrom: 1.5, // fade clock (1 = fade start, 2 = end) from which the bolts rewind
    boltRewind: 0.22, // share of its arc a bolt draws back up as it rewinds out of the floor
    rewindMotes: 14, // amber motes each bolt leaves as it rewinds

    /* --- 16 · the fan (the bolts waiting) --- */
    fanHeight: 3.0, // hub height, metres — above the caster's head so the fan frames him
    fanBack: -0.5, // how far behind the caster the hub hangs, metres (below 0: ahead of him, away from the camera)
    fanSide: 0.55, // how far off to his casting shoulder the hub hangs, metres
    fanRadius: 0.32, // gap between the hub and the bolts' tails, metres
    fanSpread: 2.5, // radians the fan opens through (π = a half clock face)
    fanScale: 0.55, // a waiting bolt's size, × boltSize
    fanSway: 0.05, // radians each waiting bolt trembles through
    fanGrow: 0.14, // seconds the fan takes to open at the cast

    /* --- 17 · the strikes --- */
    strikeBed: 1.25, // dark scorched bed round each strike, metres
    strikeCrack: 1.05, // crack round each strike, metres
    strikeChips: 12, // chips thrown at each strike
    strikeDust: 7, // dust puffs rolled out at each strike
    strikeSparks: 16, // sparks sprayed back up the arc at each strike
    strikeShake: 0.13, // camera punch of each strike
    strikeLight: 2.6, // light punch of each strike
    colorStrikeBed: '#140802', // the deep the floor is scorched toward
    colorStrikeEmber: '#6a300a', // the embers left in that bed

    /* --- 18 · the dials --- */
    dialOpacity: 0.9, // strength of the clock faces
    dialGlow: 0.6, // brightness of their ticks and hands
    dialRadius: 0.95, // floor dial round each struck bolt, metres
    dialHub: 0.5, // the dial behind the caster that the fan grows from, metres
    dialTicks: 12, // ticks round each face
    dialIn: 0.16, // seconds a floor dial takes to open
    colorDialFace: '#0e0804', // the filled face

    /* --- 19 · the bronze --- */
    boltGlow: 1.25, // brightness of the seams (bands, bodkin edges, vane tips)
    boltCool: 0.55, // seconds for a struck bolt's seams to cool by ~63 %, × global lifetime
    boltCrawl: 0.9, // strength of the light crawling along each bolt
    boltCrawlRate: 0.9, // crawls per second
    boltRim: 0.06, // warm fresnel on the silhouette
    boltRough: 0.42,
    boltMetal: 0.7,
    colorBronze: '#120a05', // the lit metal: near-black bronze carrying the mass
    colorBoltCore: '#fff1c8', // white-hot core
    colorBoltTint: '#ffc65a', // pale tint
    colorBoltBody: '#d0661a', // saturated body
    colorBoltDeep: '#140602' // dark deep
  }
};
