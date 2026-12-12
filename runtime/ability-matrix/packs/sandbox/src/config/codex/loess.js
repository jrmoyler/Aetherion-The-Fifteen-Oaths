/**
 * Loess Curtain — earth — a sheet that shears sideways as it travels.
 *
 * Earth — a curtain of loess snaps sideways and buries the line.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'loess',
  meta: {
    label: 'Loess Curtain',
    accent: '#efe0c4',
    key: '',
    element: 'earth',
    hint: 'Earth — a curtain of loess snaps sideways and buries the line',
    cast: 'line',
    glyph: '<path d="M16 62C30 28 48 78 64 36C74 18 80 48 88 30"/><path d="M70 82L78 66L86 82Z"/>'
  },
  settings: {
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 20.4, // metres/second the front travels
    lifetime: 1.8, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast1', // which clip the body throws
    impactTime: 1.05, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 0, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#be702d',
    lightIntensity: 6.4, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.12, // 0..1 how much it shimmers
    impactLight: 8.8, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.22, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 13.2, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 0.84, // radians/second the body turns
    thickness: 0.22, // width of a single body part, metres
    count: 6, // parts in the body (max 12)
    height: 2.6, // how tall the body stands, metres
    sweep: 1.1, // lateral reach, metres
    lean: 0.45, // how far the body opens on the beat
    bodyOpacity: 0, // the old shear placement (0 = off: the curtain is the body now)
    edgeGlow: 1.28,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.26,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 4, // breaths per second (radians)
    colorA: '#be702d',
    colorB: '#fffaf0',
    colorC: '#33200f',
    lensWarp: 0.42, // strength of the distortion it writes

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (0 = off)
    colorVoiceA: '#be702d',
    colorVoiceB: '#fffaf0',

    /* --- 3 · the ground --- */
    groundWidth: 2.4, // footprint width, metres
    groundGlow: 0.15,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0.4, // strength of the field
    groundHeat: 0.05, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.05, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundStain: 0.9, // strength of the residue decal left at the beat
    groundStainReach: 0.9, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#4a3019',
    colorGroundB: '#1c120a',
    colorGroundStain: '#3a2a1a', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48; 0 = off, the silt is read through the curtain and the drift)
    detailSize: 0.55, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 1.26, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 0.96, // rim light on the pieces
    detailOpacity: 1, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    detailRough: 0.92, // roughness of the lit pieces
    detailMetal: 0, // metalness of the lit pieces
    detailShadow: 1, // 1 = the pieces cast shadows
    colorDetailA: '#efe0c4',
    colorDetailB: '#be702d',
    colorDetailC: '#33200f',

    /* --- 5 · hero rig --- */
    heroSize: 2, // scale of the hero rig, metres per authored unit
    heroReach: 1, // ring rigs: share of the circle radius they span
    heroLift: 0.72, // how far the rig rises, drops or arcs, metres
    heroSpin: 1, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 0.88, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the rig is (0 = off: the curtain and the drift are the hero)
    heroDeep: 0.75, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroMinSpan: 1.5, // line rigs grow to at least this cross-section, metres (heroSize is the floor)
    heroRough: 0.92, // roughness of the lit rig
    heroMetal: 0, // metalness of the lit rig
    heroShadow: 1, // 1 = the rig casts shadows
    colorHeroA: '#efe0c4',
    colorHeroB: '#be702d',
    colorHeroC: '#33200f',

    /* --- 6 · shed --- */
    dustRate: 104, // puffs per second
    dustSize: 0.32,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.75,
    colorDustA: '#c9a575',
    colorDustB: '#8a5b2e',
    colorDustC: '#3a2412',
    colorDustD: '#1a140e',
    streakRate: 12, // sparks per second
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#fffaf0',
    colorStreakB: '#efe0c4',
    colorStreakC: '#be702d',
    colorStreakD: '#be702d',
    chipRate: 54, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#be702d',
    colorChipB: '#efe0c4',
    colorChipC: '#33200f',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 26, // motes per second off the pieces
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#fffaf0',
    colorMoteB: '#efe0c4',
    colorMoteC: '#be702d',
    colorMoteD: '#be702d',

    /* --- 8 · the beat --- */
    impactShake: 0.72, // camera punch on the beat
    impactFlash: 0.06, // screen flash on the beat
    colorFlash: '#efe0c4',
    burstRadius: 2, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0.12, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 51, // fragments thrown up and out on the beat
    impactDust: 34, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#fffaf0',
    colorBurstB: '#be702d',
    colorBurstC: '#33200f',
    shockRadius: 0, // decal size, metres (0 = no dust ring round the group)
    shockLife: 0.85,
    shockRing: 0, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#be702d',
    colorShockB: '#fffaf0',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 2.4, // aftershock ring size, metres
    aftershockShake: 0.29, // camera punch of the aftershock
    aftershockLight: 5.6, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 1.15, // reach of the blow, metres
    hitImpulse: 9.38, // how hard bodies are thrown
    hitLift: 2.88, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.7, // 0..1 how far a felled body is stained
    markTime: 0.5, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 23.4, // motes per second off a freshly marked body
    colorMarkBody: '#3a2a1a', // what the body is stained toward
    colorMarkRim: '#be702d',
    markRimGlow: 1.28, // rim light on a marked body
    colorMarkEdge: '#efe0c4',
    markEdgeGlow: 2.08, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 12 · the trail --- */
    trailWidth: 0.6, // ribbon width at the head, metres
    trailLife: 1.3, // seconds a point of ribbon lasts after the head crosses it
    trailOpacity: 0, // strength of the ribbon (0 = off)
    trailGlow: 0.88, // brightness of the ribbon
    trailCore: 0.8, // 0..1 how white the fresh middle of the ribbon runs
    trailBreakup: 1.25, // how hard the ribbon breaks up as it ages
    scarWidth: 1.4, // width of the scar on the floor, metres
    scarLife: 2.6, // seconds the scar takes to cool and go
    scarOpacity: 0, // strength of the scar (0 = off: the drift buries the line)
    scarGlow: 1.28, // brightness of its hot seam
    colorScarA: '#be702d',
    colorScarB: '#33200f',
    wakeSpacing: 0, // metres between wake decals along the path (0 = none)
    wakeRadius: 1, // size of each wake decal, metres
    wakeLife: 1.6, // seconds each wake decal lingers
    wakeChips: 6, // fragments thrown at each wake

    /* --- 15 · the curtain (upgrade) --- */
    curtainWidth: 5.6, // width of the wall of silt, metres
    curtainHeight: 3.3, // height of the wall, metres
    curtainStart: 2.2, // metres in front of the hand it rises (it never stands over the caster)
    curtainGrow: 0.24, // seconds it takes to rise to full height
    curtainPleat: 0.14, // depth of its pleats, metres
    curtainPleats: 5, // pleats across it
    curtainBelly: 0.6, // how far its middle bellies forward, metres
    curtainFray: 0.5, // how ragged and billowed its top is
    curtainChurn: 0.8, // how fast the silt boils up through it
    curtainSkew: 0.35, // radians it is turned off square while it runs; it swings across as it goes
    curtainSnapYaw: 1.15, // radians it snaps round its hinge end on the beat
    curtainSnapTime: 0.2, // seconds the snap takes
    curtainSnapCrack: 0.25, // metres the whip-crack ripple runs across it on the snap
    curtainFallTime: 0.5, // seconds it takes to slam down over the group after the snap begins
    curtainHinge: -1, // which end it snaps round: -1 left, 1 right
    curtainLit: 1, // how much the sun models its billows
    curtainOpacity: 1, // strength of the wall
    curtainDepth: 1.1, // metres behind the front wall a second, looser wall of dust stands
    curtainBackOpacity: 0.6, // strength of that second wall
    colorSiltCore: '#e2d0b2', // sunlit dust
    colorSiltTint: '#b0916c', // pale silt
    colorSiltBody: '#6a4a2d', // ochre
    colorSiltDeep: '#1b120a', // heavy dark silt at the hem

    /* --- 16 · the drift (upgrade) --- */
    driftStart: 3.4, // metres in front of the caster the drift starts (it stays out from under their feet)
    driftHeight: 1, // height of the dunes laid along the line, × their authored profile (0.3–0.8 m, rising toward the group)
    driftWidth: 1, // width of the drift field, × its authored profile (3.2 m across, dunes 0.7–1.8 m wide)
    moundHeight: 1.3, // height of the heap over the group, × its authored profile (1.35 m)
    moundSize: 1.3, // spread of the heap, × its authored profile (2.3 m radius)
    moundRise: 0.3, // seconds the heap takes to pile up under the falling curtain
    driftSlump: 0.22, // 0..1 how far the drift and heap settle through the linger
    driftSinkAt: 1.5, // fade progress they start to sink into the floor
    driftRough: 1, // roughness of the lit silt
    driftShadow: 1, // 1 = the drift and heap cast shadows
    colorDriftA: '#c4a273', // crest
    colorDriftB: '#7d5532', // body
    colorDriftC: '#2a190c', // troughs

    /* --- 17 · the pall (upgrade) --- */
    hemDust: 220, // dust puffs per second rolled out along the floor from the curtain's hem
    hemSize: 1.7, // size of a hem puff
    slamDust: 70, // dust puffs thrown out when the curtain slams down
    slamShake: 0.45, // camera punch of the slam
    pallRate: 45, // dust puffs per second smoking off the drift through the linger
    pallSize: 1.5, // size of a pall puff
    pallRise: 0.9, // metres/second the pall lifts
    trickleRate: 40 // grains per second slipping down the heap's slip face
  }
};
