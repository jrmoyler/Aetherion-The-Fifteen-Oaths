/**
 * Ley Whip — arcane — a sheet that shears sideways as it travels.
 *
 * Arcane — a ley line cracks sideways off the cast.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'leywhip',
  meta: {
    label: 'Ley Whip',
    accent: '#d5dbff',
    key: '',
    element: 'arcane',
    hint: 'Arcane — a ley line cracks sideways off the cast',
    cast: 'line',
    glyph: '<path d="M16 62C30 28 48 78 64 36C74 18 80 48 88 30"/><path d="M36 36L64 64M64 36L36 64"/><path d="M78 62L86 78H70Z"/><path d="M78 84L70 68H86Z"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 31.5, // metres/second the front travels
    lifetime: 2.2, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast3', // which clip the body throws
    impactTime: 1.25, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 0, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#5f70f2',
    lightIntensity: 10.4, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.45, // 0..1 how much it shimmers
    impactLight: 11, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.32, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 28.6, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 3.9, // radians/second the body turns
    thickness: 0.34, // width of a single body part, metres
    count: 8, // parts in the body (max 12)
    height: 3.5, // how tall the body stands, metres
    sweep: 1.8, // lateral reach, metres
    lean: 0.85, // how far the body opens on the beat
    bodyOpacity: 0, // the template body sheet (off: the whip carries the read)
    edgeGlow: 2.73,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.42,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 6, // breaths per second (radians)
    colorA: '#5f70f2',
    colorB: '#ffffff',
    colorC: '#071055',
    lensWarp: 0, // off: the body shape it warps is gone

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off)
    colorVoiceA: '#5f70f2',
    colorVoiceB: '#ffffff',

    /* --- 3 · the ground --- */
    groundWidth: 2.4, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the template field (off: the fissure is the ground)
    groundHeat: 1.5, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.12, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundStain: 0.45, // strength of the residue decal left at the beat
    groundStainReach: 0.9, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#5f70f2',
    colorGroundB: '#071055',
    colorGroundStain: '#24143a', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48; off: the slabs are the pieces)
    detailSize: 0.55, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 1.54, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.56, // rim light on the pieces
    detailOpacity: 0.85, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    colorDetailA: '#d5dbff',
    colorDetailB: '#5f70f2',
    colorDetailC: '#071055',

    /* --- 5 · hero rig --- */
    heroSize: 2, // scale of the hero rig, metres per authored unit
    heroReach: 1, // ring rigs: share of the circle radius they span
    heroLift: 0.88, // how far the rig rises, drops or arcs, metres
    heroSpin: 1, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 1.43, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the template rig is (off: the cast-local whip is the hero)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroMinSpan: 1.5, // line rigs grow to at least this cross-section, metres (heroSize is the floor)
    colorHeroA: '#d5dbff',
    colorHeroB: '#5f70f2',
    colorHeroC: '#071055',

    /* --- 6 · shed --- */
    dustRate: 0, // puffs per second (off: the fissure throws its own)
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#d5dbff',
    colorDustB: '#5f70f2',
    colorDustC: '#071055',
    colorDustD: '#1a140e',
    streakRate: 0, // sparks per second (off: the whip throws its own)
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#ffffff',
    colorStreakB: '#d5dbff',
    colorStreakC: '#5f70f2',
    colorStreakD: '#5f70f2',
    chipRate: 0, // fragments per second (off)
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#5f70f2',
    colorChipB: '#d5dbff',
    colorChipC: '#071055',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 0, // motes per second off the pieces (none: no pieces)
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#ffffff',
    colorMoteB: '#d5dbff',
    colorMoteC: '#5f70f2',
    colorMoteD: '#5f70f2',

    /* --- 8 · the beat --- */
    impactShake: 0.44, // camera punch on the beat
    impactFlash: 0.05, // screen flash on the beat (a tint, never a full-frame flash)
    colorFlash: '#d5dbff',
    burstRadius: 2.6, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 26, // fragments thrown up and out on the beat
    impactDust: 10, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#ffffff',
    colorBurstB: '#5f70f2',
    colorBurstC: '#071055',
    shockRadius: 0, // arc decal size, metres (0 = none: the fissure is the mark)
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#5f70f2',
    colorShockB: '#ffffff',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 0, // aftershock dust ring size, metres (0 = none)
    aftershockShake: 0.18, // camera punch of the aftershock
    aftershockLight: 7, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 1.15, // reach of the blow, metres
    hitImpulse: 9.03, // how hard bodies are thrown
    hitLift: 3.52, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.75, // 0..1 how far a felled body is stained
    markTime: 0.35, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#24143a', // what the body is stained toward
    colorMarkRim: '#5f70f2',
    markRimGlow: 2.08, // rim light on a marked body
    colorMarkEdge: '#d5dbff',
    markEdgeGlow: 3.38, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the trail --- */
    trailWidth: 0.68, // ribbon width at the head, metres
    trailLife: 1.3, // seconds a point of ribbon lasts after the head crosses it
    trailOpacity: 0, // strength of the template ribbon (off: the whip and fissure carry the travel)
    trailGlow: 1.43, // brightness of the ribbon
    trailCore: 0.8, // 0..1 how white the fresh middle of the ribbon runs
    trailBreakup: 1.25, // how hard the ribbon breaks up as it ages
    scarWidth: 1.4, // width of the scar on the floor, metres
    scarLife: 2.6, // seconds the scar takes to cool and go
    scarOpacity: 0, // strength of the template scar (off: the fissure is the scar)
    scarGlow: 2.08, // brightness of its hot seam
    colorScarA: '#5f70f2',
    colorScarB: '#071055',
    wakeSpacing: 0, // metres between wake decals along the path (0 = none)
    wakeRadius: 1, // size of each wake decal, metres
    wakeLife: 1.6, // seconds each wake decal lingers
    wakeChips: 1.6, // fragments thrown at each wake

    /* --- 15 · the whip (cast-local signature) --- */
    whipRadius: 0.17, // cord radius at the handle, metres
    whipTipRadius: 0.05, // cord radius at the tip, metres
    whipCrest: 1.35, // how high the lash arcs over the line in flight, metres
    whipTipHeight: 0.45, // tip height above the floor in flight, metres
    whipAmp: 0.75, // how far the ley path snakes side to side, metres
    whipWavelength: 4.2, // metres per full side-to-side swing of the path
    whipRamp: 1.4, // metres from the hand over which the snake builds
    lashAmp: 0.6, // the travelling lash ripple in flight, metres
    lashRate: 22, // radians/second the lash ripple runs toward the tip
    slamTime: 0.1, // seconds the cord takes to slam flat on the beat
    flickAmp: 1.2, // how far the tip cracks sideways on the beat, metres
    flickRate: 26, // radians/second of the tip's crack
    flickDecay: 0.22, // seconds the crack takes to die
    writheAmp: 0.09, // the cord's crawl while it lies in the fissure, metres
    writheRate: 5, // radians/second of that crawl
    whipSinkAt: 1.1, // fade progress at which the cord sinks into the fissure
    whipSinkEnd: 1.55, // fade progress by which it is gone
    whipSeamGlow: 1.5, // glow of the braided ley seams
    whipPulseGlow: 2.2, // glow of the pulses running down the cord
    whipPulseRate: 2.4, // pulses per second
    whipRimGlow: 0.6, // fresnel rim in the body colour
    whipHalo: 0.1, // thickness of the energy halo round the cord, metres
    whipHaloGlow: 0.55, // brightness of that halo
    colorWhipDeep: '#05082a', // sheath, deep
    colorWhip: '#1a2370', // sheath, lit
    colorWhipSeam: '#5f70f2', // braided seam, body
    colorWhipHot: '#d5dbff', // seam and pulse, hot
    whipSparks: 140, // sparks per second off the tip in flight
    crackSparks: 90, // sparks thrown sideways when the tip cracks
    crackBurst: 1.1, // size of the small burst at the crack, metres
    crackShake: 0.3, // extra camera punch of the crack
    crackLight: 10, // extra light punch of the crack

    /* --- 16 · the fissure --- */
    fissureOpacity: 1, // strength of the cracked floor
    fissureGlow: 1.5, // glow of the open seams
    fissureWidth: 0.2, // width of the main crack once open, metres
    fissureBed: 1.3, // width of the dark heaved bed round it, metres
    branchSpacing: 1.05, // metres between the sideways cracks
    branchLength: 2.3, // how far a sideways crack runs, metres
    branchAngle: 0.45, // radians a crack slants off square to the line
    branchWidth: 0.13, // width of a sideways crack at its root, metres
    branchGrow: 0.22, // seconds a sideways crack takes to run out
    branchJag: 0.22, // how jagged the cracks run, metres
    fissureHeatLife: 1.1, // seconds the seams stay white-hot
    fissurePulseRate: 1.6, // ley pulses per second running out along the cracks
    fissurePulseGlow: 1.2, // brightness of those pulses
    fissureLetGo: 1.55, // fade progress at which the fissure seals
    fissureMotes: 30, // motes per second rising off the open seams
    fissureDust: 22, // dust puffs thrown as each crack runs out
    colorFissureDeep: '#03040e', // bed, deep
    colorFissure: '#121733', // bed, lit

    /* --- 17 · the slabs --- */
    slabCount: 2, // slabs heaved up beside each sideways crack (0..2)
    slabSize: 0.75, // slab length, metres
    slabThickness: 0.16, // slab thickness, metres
    slabHeave: 0.28, // how high the slabs are shoved up, metres
    slabTilt: 0.42, // radians the slabs tip away from the crack
    slabSettle: 0.35, // share of the heave they settle back over the linger
    slabSinkAt: 1.25, // fade progress at which they sink back
    slabEdgeGlow: 0.9, // ley light along the broken edges
    colorSlabDeep: '#07080f', // stone, deep
    colorSlab: '#252a40' // stone, lit
  }
};
