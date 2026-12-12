/**
 * Lattice Flare — light — a ring of standing columns.
 *
 * Light — a lattice of flares stands up and blooms outward.
 *
 * Elemental Codex data block: presentation (`meta`) and the live settings the
 * ability and its editor folder read. Plain data, no imports, so
 * `settings.js` can pull it in without a cycle. Dragging any field re-shapes
 * a cast that is already in the air.
 */
export default {
  id: 'latticeflare',
  meta: {
    label: 'Lattice Flare',
    accent: '#fff7d2',
    key: '',
    element: 'light',
    hint: 'Light — a lattice of flares stands up and blooms outward',
    cast: 'zone',
    glyph: '<path d="M32 86V40L40 28V86"/><path d="M46 86V22L54 12L62 22V86"/><path d="M68 86V40L76 30V86"/><path d="M18 86H82"/><path d="M78 62V74M72 68H84M73 63L83 73M83 63L73 73"/>'
  },
  settings: {
    radiance: 1, // gain of the additive light shafts, spokes and lens flares (0 = off)
    /* --- the cast itself --- */
    range: 18, // maximum cast distance, metres
    minRange: 2, // closer than this and the cast is refused
    speed: 28, // metres/second the front travels
    lifetime: 1.8, // seconds the cast is held before it is released
    cooldown: 0.55, // seconds before it can be armed again
    castAnim: 'cast1', // which clip the body throws
    impactTime: 1.05, // impact phase length, × global lifetime
    fadeTime: 1.25, // fade phase length, × global lifetime
    zoneRadius: 4.2, // circle radius for zone casts, metres

    /* --- light --- */
    lightColor: '#ffdb3d',
    lightIntensity: 12, // the glow riding the cast
    lightRadius: 11,
    lightFlicker: 0.5, // 0..1 how much it shimmers
    impactLight: 15.4, // extra light on the beat, decays on its own

    /* --- 0 · the hand --- */
    handForward: 0.55, // metres in front of the caster the hand is
    handSide: 0.22, // metres to the right of the caster
    handHeight: 1.35, // metres off the floor
    handFlare: 0.22, // size of the flare round the fist as the cast leaves it, metres
    handSparks: 39.6, // sparks thrown off the hand at release
    handMotes: 12, // motes left hanging at the hand

    /* --- 1 · the body --- */
    spinSpeed: 1.4, // radians/second the body turns
    thickness: 0.22, // width of a single body part, metres
    count: 6, // parts in the body (max 12)
    height: 2.6, // how tall the body stands, metres
    sweep: 1.1, // lateral reach, metres
    lean: 0.45, // how far the body opens on the beat
    bodyOpacity: 0, // the template body; off — the lattice is the body now
    edgeGlow: 1.32,
    softFade: 0.4, // soft intersection with the floor and bodies, metres
    bodyGlow: 0.48,
    bodyPulse: 0.12, // breathing in brightness, 0..1
    bodyPulseRate: 4, // breaths per second (radians)
    colorA: '#ffdb3d',
    colorB: '#ffffff',
    colorC: '#957a04',
    lensWarp: 0, // strength of the distortion it writes (off with the body)

    /* --- 2 · the voice --- */
    voiceOpacity: 0, // strength of the second placement (off: it drew hatched walls)
    colorVoiceA: '#ffdb3d',
    colorVoiceB: '#ffffff',

    /* --- 3 · the ground --- */
    groundWidth: 9, // footprint width, metres
    groundGlow: 1.4,
    groundLife: 4.5, // seconds the residue decal stays on the floor after the beat, × global lifetime
    groundOpacity: 0, // strength of the template field (off: the pool of light replaces it)
    groundLand: 0.32, // seconds the field takes to land out to the rim after the beat
    groundHeat: 1.5, // how hot the fresh field and its landing lip glow, cooling through the fade
    groundCoat: 0.42, // 0 dark stain/scorch .. 1 pale coat (rime, glare, scoured sand)
    groundTelegraph: 0.32, // how strongly the footprint shows before the beat
    groundStain: 0.9, // strength of the residue decal left at the beat
    groundStainReach: 1.05, // residue radius, × the circle (zone) or × the ground width (line)
    colorGroundA: '#ffdb3d',
    colorGroundB: '#957a04',
    colorGroundStain: '#24170a', // the dark tone the floor is stained toward

    /* --- 4 · detail pieces --- */
    detailCount: 0, // pieces thrown (max 48); off — the crowns throw real sparks
    detailSize: 0.45, // mean piece size, metres
    detailSizeJitter: 0.35, // ± fraction of that
    detailSpread: 0.8, // reach of the pieces, × the cast reach
    detailLift: 2.4, // how high the pieces climb, metres
    detailSpin: 1, // how fast the pieces orbit, × body spin
    detailGlow: 1.8, // rim light on the pieces
    detailOpacity: 0.85, // how solid the pieces are
    detailSwing: 1, // how far each piece folds its parts, × authored swing
    detailEdge: 1, // light along the piece arrises
    detailDeep: 0.7, // 0..1 how far the pieces fall from body to deep tone across their form
    colorDetailA: '#fff7d2',
    colorDetailB: '#ffdb3d',
    colorDetailC: '#957a04',

    /* --- 5 · hero rig --- */
    heroSize: 2.4, // scale of the hero rig, metres per authored unit
    heroReach: 0.8, // ring rigs: share of the circle radius they span
    heroLift: 2, // how far the rig rises, drops or arcs, metres
    heroSpin: 0.35, // how fast the rig turns, × body spin
    heroSwing: 1, // how far the rig folds its parts, × authored swing
    heroGlow: 1.65, // rim light on the rig
    heroEdge: 1.2, // light along the rig arrises
    heroOpacity: 0, // how solid the template rig is (off: the lattice replaces the wire tower)
    heroDeep: 0.5, // 0..1 how far the rig falls from body to deep tone across its form (colour depth)
    heroMaxHeight: 5, // the rig is scaled and lowered to keep its top under this, metres
    heroFit: 0.72, // mass rigs grow to at least this share of the circle radius (heroSize is the floor)
    colorHeroA: '#fff7d2',
    colorHeroB: '#ffdb3d',
    colorHeroC: '#957a04',

    /* --- 6 · shed --- */
    dustRate: 14, // puffs per second
    dustSize: 0.22,
    dustSpeed: 3.5,
    dustLife: 0.8,
    dustOpacity: 0.55,
    colorDustA: '#8a6a30',
    colorDustB: '#4a3414',
    colorDustC: '#2a1c0a',
    colorDustD: '#1a140e',
    streakRate: 50, // sparks per second
    streakSize: 0.045,
    streakSpeed: 8,
    streakLife: 0.35,
    streakStretch: 1.4,
    colorStreakA: '#fff1c4',
    colorStreakB: '#fff7d2',
    colorStreakC: '#ffdb3d',
    colorStreakD: '#b86a08',
    chipRate: 4, // fragments per second
    chipSize: 0.08,
    chipSpeed: 6,
    chipLife: 0.7,
    colorChipA: '#ffdb3d',
    colorChipB: '#fff7d2',
    colorChipC: '#957a04',
    colorChipD: '#2a241c',

    /* --- 7 · motes --- */
    moteRate: 26, // motes per second off the pieces
    moteSize: 0.06,
    moteSpeed: 1.6, // metres/second they drift at
    moteLife: 1.1,
    colorMoteA: '#fff1c4',
    colorMoteB: '#fff7d2',
    colorMoteC: '#ffdb3d',
    colorMoteD: '#b86a08',

    /* --- 8 · the beat --- */
    impactShake: 0.39, // camera punch on the beat
    impactFlash: 0.08, // screen flash on the beat (kept low: the bloom and the light punch carry it)
    colorFlash: '#fff7d2',
    burstRadius: 3.2, // burst size, metres
    burstLife: 0.7,
    burstOpacity: 0.12, // strength of the burst shell; matter keeps it low and hits with debris instead
    impactChips: 10, // fragments thrown up and out on the beat
    impactDust: 3, // dust puffs rolled out along the floor on the beat
    colorBurstA: '#ffe7a0',
    colorBurstB: '#ffdb3d',
    colorBurstC: '#957a04',
    shockRadius: 6.5, // decal size, metres
    shockLife: 0.85,
    shockRing: 0.1, // strength of the thin shock ring on the beat (0 = none)
    colorShockA: '#ffdb3d',
    colorShockB: '#ffd36a',

    /* --- 9 · the aftershock --- */
    aftershockAt: 1.06, // fade progress the aftershock lands at (1 = fade start)
    aftershockRadius: 5, // aftershock ring size, metres
    aftershockShake: 0.15, // camera punch of the aftershock
    aftershockLight: 9.8, // light punch of the aftershock
    aftershockLife: 0.9, // seconds the aftershock ring lingers

    /* --- 10 · bodies --- */
    hitRadius: 4.4, // reach of the blow, metres
    hitImpulse: 6.75, // how hard bodies are thrown
    hitLift: 3.2, // how high they are thrown
    hitSpin: 2.4, // how fast they tumble

    /* --- 11 · the mark --- */
    markAmount: 0.8, // 0..1 how far a felled body is stained
    markTime: 0.2, // seconds the stain takes to set in
    markLife: 2.2, // seconds a marked body keeps shedding motes, × global lifetime
    markMotes: 18, // motes per second off a freshly marked body
    colorMarkBody: '#3a3020', // what the body is stained toward
    colorMarkRim: '#ffdb3d',
    markRimGlow: 2.4, // rim light on a marked body
    colorMarkEdge: '#fff7d2',
    markEdgeGlow: 3.9, // brightness of the marked edge
    markEdgeWidth: 0.05, // width of the marked edge

    /* --- 14 · the lattice (the cast's own hero) --- */
    latticeColumns: 8, // gilt posts round the circle (max 12)
    latticeRing: 0.74, // where they stand, × the circle radius
    columnHeight: 3.3, // post height, metres
    columnVary: 0.16, // 0..1 height jitter between posts
    columnWidth: 1.9, // post girth, × the authored 0.1 m radius
    columnTease: 0.22, // share of a post through the floor before the beat
    columnRise: 0.2, // seconds a post takes to stand on the beat
    columnStagger: 0.025, // seconds between one post and the next
    strutWidth: 0.15, // lattice bar thickness, metres
    strutLow: 0.32, // where the cross-braces lock low, × post height
    strutHigh: 0.88, // where they lock high (and the top ring runs), × post height
    strutDelay: 0.08, // seconds after its posts that a bay's bars lock in
    bloomBlades: 6, // flare petals crowning each post (max 8)
    bladeLength: 1.15, // petal length, metres
    bladeWidth: 1.5, // petal width, × the authored 0.2 m
    bloomDelay: 0.12, // seconds after the beat the crowns burst open
    bloomTime: 0.3, // seconds the petals take to open
    bloomAngle: 1.2, // radians the petals open out from upright
    bloomSpin: 0.6, // radians/second the open crowns turn
    bloomLean: 0.3, // radians the posts lean outward as the lattice blooms
    bloomSparks: 26, // sparks thrown off each crown as it opens
    crownMotes: 70, // motes per second shed off the open crowns
    drainTime: 1.9, // seconds the light takes to drain down the posts, × global lifetime
    drainLight: 0.75, // share of the light that drains out (tip first)
    sinkFrom: 1.5, // fade clock (1 = fade start, 2 = end) the lattice starts sinking at
    latticeGlow: 1.1, // brightness of the light inside the gilt
    latticeBase: 0.24, // how much of each piece glows (0 = only the joints)
    latticeFlash: 0.15, // extra light on the beat, decays in 0.3 s
    latticeRim: 0.35, // gold fresnel rim on the dark gilt
    latticeRough: 0.35,
    latticeMetal: 0.65,
    colorLattice: '#3a2608', // the dark gilt albedo (the deep that carries the mass)
    colorLatticeCore: '#fff1c4', // white-hot joints
    colorLatticeTint: '#ffc23a', // pale gold
    colorLatticeBody: '#e08c10', // saturated gold
    colorLatticeDeep: '#4a1e02', // deep amber

    /* --- 15 · the floor and the travel --- */
    floorOpacity: 0.92, // strength of the pool of light on the circle
    floorReach: 1.08, // pool radius, × the circle
    floorTelegraph: 0.35, // share of the pool open before the beat
    floorGlow: 1.0, // brightness of the pool
    floorLines: 0.35, // strength of the lattice etched into it
    floorCells: 3, // lattice cells across the radius
    floorWave: 0.55, // seconds the bloom wave takes to roll out to the rim
    colorFloorVoid: '#120a03', // the near-black the pool cools toward
    stakeCount: 7, // small posts that spring up along the floor from hand to circle (max 12)
    stakeHeight: 1.3, // their height, metres
    stakeStart: 2.6, // metres past the hand the first one springs
    stakeLife: 0.3, // seconds each stands before it sinks back
    stakeSide: 1.3 // metres either side of the line the two files of stakes stand
  }
};
