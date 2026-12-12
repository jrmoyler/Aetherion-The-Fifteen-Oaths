/**
 * The 46 signature mutation modifiers: one intrinsic and one reactive per
 * canonical element (combat/ucsm/ontology.js ELEMENT_IDS). They are runtime
 * transformations of existing castables, not new castables.
 *
 * Fields (validated by graph.js):
 *   id, name, element, kind ('intrinsic' | 'reactive'), family, subject ('self' | 'other')
 *   elements    castable elements this modifier can ride on
 *   deliveries  castable deliveries it can act on (the subject's delivery for subject:'other')
 *   when        activation condition (conditions.js)
 *   cost        { energy (fraction of one cast), stability (fraction) }
 *   params      family parameters (families.js)
 *   aftermath   optional persistent world deposit while live: { channel, delta, every }
 *   emitsReaction  submit a Catalyst contact after success (bounded by causal depth)
 *   delayTicks  delayed / interruptible execution
 *   counterplay { mechanism, text }; consequence; visual { motif, continuity }
 */
const PROJ = ['projectile'];
const MOVING = ['projectile', 'pulse'];
const LINEAR = ['projectile', 'beam', 'tether', 'pulse'];
const AREA = ['field', 'construct', 'pulse'];
const ACTIVE = ['projectile', 'beam', 'pulse', 'field', 'tether', 'construct'];
const M = 1_000_000;

const s = (element, kind, name, family, rest) => ({
  id: `${element}/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
  name, element, kind, family, subject: 'self', priority: kind === 'reactive' ? 20 : 10,
  cost: { energy: 0.05, stability: 0.1 }, ...rest
});

export const SIGNATURE_MUTATIONS = [
  /* ---- Fire ---- */
  s('fire', 'intrinsic', 'Ignition Front', 'delivery-metamorphosis', {
    elements: ['fire'], deliveries: PROJ,
    when: { trigger: 'tick', self: { minTravel: 4 }, world: { moisture: { max: 0.6 } } },
    params: { to: 'pulse', topology: 'front', length: 4.5, radiusScale: 0.8, speedScale: 0.55, lifeTicks: 40, pulseEvery: 6, damageScale: 0.7 },
    aftermath: { channel: 'temperature', delta: 0.22, every: 4 },
    consequence: 'A bolt flattens into a 4.5 m burning wall that walks forward, trading burst for a corridor of ignition and heated ground.',
    counterplay: { mechanism: 'starve', text: 'Saturated ground (moisture ≥ 0.6) keeps it a bolt; water fields stall it.' },
    visual: { motif: 'front', continuity: 'The bolt core smears laterally into a ribbon of flame tongues; the trail behind it stays scorched.' }
  }),
  s('fire', 'reactive', 'Fuel Draft', 'absorption', {
    elements: ['fire', 'wind', 'light'], deliveries: ACTIVE,
    when: { trigger: 'reaction', reaction: { product: ['fire', 'nature', 'poison', 'wind'] } },
    params: { source: 'reaction', amount: 0.45, element: 'reaction-product', shift: 0.15, radiusScale: 0.35, potencyGain: 0.3 },
    emitsReaction: true,
    consequence: 'Drinks a nearby volatile reaction product: hotter, wider, carrying a share of the fuel’s element.',
    counterplay: { mechanism: 'starve', text: 'Inhibitor reactions (water, frost) leave nothing burnable to draw in.' },
    visual: { motif: 'absorb', continuity: 'Product vapor spirals into the flame body before it swells.' }
  }),

  /* ---- Frost ---- */
  s('frost', 'intrinsic', 'Rime Dendrite', 'morphogenesis', {
    elements: ['frost'], deliveries: MOVING,
    when: { trigger: 'impact', impact: 'any' },
    params: { to: 'field', topology: 'lattice', radiusScale: 2.6, branches: 6, lifeTicks: 60, pulseEvery: 10, slow: true, speedScale: 0, trade: true },
    consequence: 'On impact the shard grows into a 6-branch crystalline lattice that keeps chilling everything inside it.',
    counterplay: { mechanism: 'suppress', text: 'Fire contact or a null field halts the growth; the lattice is brittle to force.' },
    visual: { motif: 'crystal-growth', continuity: 'Branches extrude from the impact point over 12 ticks, frosting the floor.' }
  }),
  s('frost', 'reactive', 'Hygroscopic Bloom', 'adaptive-persistence', {
    elements: ['frost', 'water'], deliveries: ['field', 'construct'],
    when: { trigger: 'environment', world: { moisture: { min: 0.35 } } },
    params: { renewTicks: 20, energyCost: 0.08, radiusGrowth: 0.25, channel: 'moisture', maxRadius: 5.5, drain: 'moisture' },
    consequence: 'A frost field feeds on ground moisture: grows and lasts longer, but dries the floor it eats.',
    counterplay: { mechanism: 'starve', text: 'Heat dries the cell; on dry ground the bloom cannot renew and melts on schedule.' },
    visual: { motif: 'bloom', continuity: 'Rime creeps outward along wet cells only.' }
  }),

  /* ---- Lightning (storm) ---- */
  s('storm', 'intrinsic', 'Arc Relay', 'recursive-manifestation', {
    elements: ['storm'], deliveries: ['projectile', 'beam', 'tether'], inherit: false,
    when: { trigger: 'tick', self: { minTravel: 2 } }, cooldownTicks: 8, maxApplications: 3,
    params: { share: 0.12, childDelivery: 'construct', childRadius: 1.1, childLifeTicks: 36, childPulse: 8, damageScale: 0.3 },
    consequence: 'Drops up to three arc nodes along its path; each keeps shocking its patch of the corridor.',
    counterplay: { mechanism: 'suppress', text: 'Nodes are low-energy children: any degradation or null contact pops them.' },
    visual: { motif: 'echo', continuity: 'A filament snaps from the bolt to each node as it is laid.' }
  }),
  s('storm', 'reactive', 'Leader Fork', 'bifurcation', {
    elements: ['storm', 'light'], deliveries: MOVING, inherit: false,
    when: { trigger: 'environment', world: { conductivity: { min: 0.45 } } },
    params: { count: 3, mode: 'conductive', radiusScale: 0.75, damageShare: 1.1 },
    consequence: 'Over conductive ground the bolt forks along the three most conductive neighbouring cells.',
    counterplay: { mechanism: 'starve', text: 'Dry, insulating ground keeps it single.' },
    visual: { motif: 'split', continuity: 'The parent stretches into three leaders that peel off from its tip.' }
  }),

  /* ---- Water ---- */
  s('water', 'intrinsic', 'Undertow Recall', 'reversal', {
    elements: ['water'], deliveries: ['projectile', 'pulse', 'tether'],
    when: { trigger: 'expiring' },
    params: { mode: 'direction', displacement: 0.8, speedScale: 0.8, extraTicks: 24 },
    consequence: 'At the end of its reach the wave turns back, dragging struck bodies toward the caster.',
    counterplay: { mechanism: 'interrupt', text: 'Cancelling the cast before the turn ends it; it never resurrects.' },
    visual: { motif: 'reverse', continuity: 'The crest curls over and the foam trail reverses direction.' }
  }),
  s('water', 'reactive', 'Confluence', 'fusion', {
    elements: ['water', 'frost', 'nature'], deliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'ally', elements: ['water', 'frost', 'nature', 'earth'] } },
    params: { resultDelivery: 'field', radiusScale: 1.6, loss: 0.12, minLifeTicks: 60 },
    consequence: 'Two allied flows merge into one standing tidal field (energy conserved minus 12%).',
    counterplay: { mechanism: 'disperse', text: 'Keep the flows apart: it merges only on contact, and fusion-loop protection stops re-merging.' },
    visual: { motif: 'fuse', continuity: 'Both bodies stretch toward each other and pool.' }
  }),

  /* ---- Earth ---- */
  s('earth', 'intrinsic', 'Ballast Roll', 'phase-shift', {
    elements: ['earth'], deliveries: MOVING,
    when: { trigger: 'tick', self: { minAge: 6 } },
    params: { to: 'grounded', speedScale: 0.6, displacement: 0.7 },
    consequence: 'Drops to the floor and rolls: slower, follows terrain, bowls struck bodies aside.',
    counterplay: { mechanism: 'suppress', text: 'Unstable ground (fault cells) or a null field keeps it airborne.' },
    visual: { motif: 'phase', continuity: 'The clod sinks and starts tumbling, kicking up dust.' }
  }),
  s('earth', 'reactive', 'Mudslide', 'kinetic-adaptation', {
    elements: ['earth', 'water', 'nature'], deliveries: ['projectile', 'pulse', 'tether'],
    when: { trigger: 'environment', world: { moisture: { min: 0.5 } } },
    params: { speedScale: 0.55, curve: 'roll', displacement: 1.1, from: 'world' },
    consequence: 'On wet ground becomes a heavy slurry: half speed, double shove.',
    counterplay: { mechanism: 'starve', text: 'Dry the ground and it keeps its pace.' },
    visual: { motif: 'retime', continuity: 'Body thickens and slumps, leaving a mud trail.' }
  }),

  /* ---- Crystal ---- */
  s('crystal', 'intrinsic', 'Facet Split', 'bifurcation', {
    elements: ['crystal'], deliveries: PROJ, inherit: false,
    when: { trigger: 'impact', impact: 'any' },
    params: { count: 4, mode: 'fan', spread: 0.6, radiusScale: 0.55, damageShare: 1.0, lifeScale: 0.5 },
    consequence: 'Shatters on contact into four shards that fan onward; the payload is split, not copied.',
    counterplay: { mechanism: 'suppress', text: 'Shards share one lineage hit window: stacking bodies does not multiply damage.' },
    visual: { motif: 'split', continuity: 'The prism cracks along its facets before the shards leave.' }
  }),
  s('crystal', 'reactive', 'Harmonic Lattice', 'resonant-evolution', {
    elements: ['crystal', 'sound', 'light'], deliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'ally', elements: ['sound', 'crystal'] } },
    params: { potencyStep: 0.15, maxBonus: 0.45, addStatus: 'sound', pulseEvery: 8 },
    consequence: 'Ringing allied sound or crystal tunes it: +15% potency per stack (max 3) and resonating pulses.',
    counterplay: { mechanism: 'suppress', text: 'Counter-phase (hostile sound/storm) or a null field stops the stacking.' },
    visual: { motif: 'resonate', continuity: 'Facets light up in sequence with each stack.' }
  }),

  /* ---- Wind ---- */
  s('wind', 'intrinsic', 'Shear Vortex', 'kinetic-adaptation', {
    elements: ['wind'], deliveries: MOVING,
    when: { trigger: 'tick', self: { minAge: 4 } },
    params: { curve: 'helix', curveRate: 0.35, speedScale: 1.15, displacement: 0.5 },
    consequence: 'Starts corkscrewing: sweeps a wider corridor and buffets what it passes.',
    counterplay: { mechanism: 'suppress', text: 'The helix is predictable: step inside the axis.' },
    visual: { motif: 'retime', continuity: 'Streamlines twist into a helix around the core.' }
  }),
  s('wind', 'reactive', 'Carrier Current', 'transmutation', {
    elements: ['wind', 'sound'], deliveries: [...LINEAR, 'field'],
    when: { trigger: 'environment', cellElement: ['fire', 'frost', 'poison', 'storm', 'water', 'nature', 'crystal'] },
    params: { to: 'cell', share: 0.4, statuses: 'add' },
    consequence: 'Picks up 40% of whatever element saturates the ground it crosses and carries it on.',
    counterplay: { mechanism: 'starve', text: 'Clean ground gives it nothing to carry.' },
    visual: { motif: 'transmute', continuity: 'Tinted grit is drawn up into the gust.' }
  }),

  /* ---- Sound ---- */
  s('sound', 'intrinsic', 'Standing Wave', 'delivery-metamorphosis', {
    elements: ['sound'], deliveries: ['projectile', 'beam'],
    when: { trigger: 'impact', impact: 'any' },
    params: { to: 'field', radiusScale: 3, lifeTicks: 50, pulseEvery: 8, damageScale: 0.45 },
    consequence: 'Locks into a standing wave where it lands: a pulsing resonance field instead of one hit.',
    counterplay: { mechanism: 'suppress', text: 'Counter-phase sound or a null field collapses the node.' },
    visual: { motif: 'redeliver', continuity: 'Wavefronts stop travelling and stack into nodes.' }
  }),
  s('sound', 'reactive', 'Echo Choir', 'recursive-manifestation', {
    elements: ['sound', 'crystal'], deliveries: ACTIVE, inherit: false, cooldownTicks: 14, maxApplications: 2,
    when: { trigger: 'environment', world: { stability: { min: 0.7 } } },
    params: { share: 0.15, childDelivery: 'pulse', childRadius: 1.8, childLifeTicks: 14, damageScale: 0.3 },
    consequence: 'Hard ground throws echoes: up to two delayed pulses re-sound along the path.',
    counterplay: { mechanism: 'starve', text: 'Soft or shattered ground (low stability) swallows the echo.' },
    visual: { motif: 'echo', continuity: 'Rings peel off and re-emit after a beat.' }
  }),

  /* ---- Nature ---- */
  s('nature', 'intrinsic', 'Rootbound Anchor', 'adaptive-persistence', {
    elements: ['nature'], deliveries: ['field', 'construct', 'projectile'],
    when: { trigger: 'environment', world: { moisture: { min: 0.25 } } },
    params: { renewTicks: 24, energyCost: 0.1, anchor: true, drain: 'moisture' },
    consequence: 'Roots into moist ground: stops, renews its life while the soil feeds it, then withers.',
    counterplay: { mechanism: 'starve', text: 'Burn or dry the soil; renewal costs energy and has an absolute ceiling.' },
    visual: { motif: 'bloom', continuity: 'Roots thread down into the cell before the canopy fills.' }
  }),
  s('nature', 'reactive', 'Symbiosis', 'fusion', {
    elements: ['nature', 'water', 'earth', 'light'], deliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'ally', elements: ['water', 'light', 'earth', 'nature'] } },
    params: { resultDelivery: 'field', radiusScale: 1.3, loss: 0.08, minLifeTicks: 75, heal: 0.08 },
    consequence: 'Merges with an allied water/light/earth cast into a growth field that also mends allies.',
    counterplay: { mechanism: 'disperse', text: 'Keep the casts apart: it merges only on contact with an allied water, light, earth or nature cast.' },
    visual: { motif: 'fuse', continuity: 'Tendrils reach across and braid the two casts.' }
  }),

  /* ---- Poison ---- */
  s('poison', 'intrinsic', 'Corrosive Decay', 'degradation', {
    elements: ['poison'], deliveries: ['field', 'pulse', 'projectile', 'construct'], cooldownTicks: 15, maxApplications: 4,
    when: { trigger: 'tick', self: { minAge: 20 } }, cost: { energy: 0, stability: 0.05 },
    params: { energyLoss: 0.18, damageScale: 0.85, radiusScale: 1.12, deposit: { channel: 'contamination', delta: 0.25 } },
    consequence: 'The cloud thins as it spreads, but leaves the ground contaminated long after it is gone.',
    counterplay: { mechanism: 'suppress', text: 'Wind disperses it; cleansing water lowers the contamination it leaves.' },
    visual: { motif: 'decay', continuity: 'Colour bleeds into the floor as the cloud loses opacity.' }
  }),
  s('poison', 'reactive', 'Miasma', 'transmutation', {
    elements: ['poison', 'nature', 'water'], deliveries: ACTIVE,
    when: { trigger: 'reaction', reaction: { product: ['fire', 'wind', 'water'] } },
    params: { to: 'reaction-product', share: 0.5, statuses: 'add', durationTicks: 45 },
    consequence: 'A reaction product cooks the toxin into a hybrid vapour for 1.5 s, then it settles back.',
    counterplay: { mechanism: 'starve', text: 'Without a fire, wind or water reaction product nearby it stays plain poison; it reverts on its own.' },
    visual: { motif: 'transmute', continuity: 'Vapour boils off the toxin and recondenses later.' }
  }),

  /* ---- Light ---- */
  s('light', 'intrinsic', 'Sightline Lock', 'targeting-adaptation', {
    elements: ['light'], deliveries: MOVING,
    when: { trigger: 'tick', self: { minAge: 3 } },
    params: { mode: 'homing', acquireRadius: 9, turnRate: 0.22 },
    consequence: 'Locks the nearest hostile it can see and bends toward it.',
    counterplay: { mechanism: 'resist', text: 'Breaking line of sight, or illusion misdirection, drops the lock.' },
    visual: { motif: 'lock', continuity: 'A thin sightline is drawn to the target before the bolt bends.' }
  }),
  s('light', 'reactive', 'Lens Focus', 'morphogenesis', {
    elements: ['light', 'crystal', 'water'], deliveries: ['beam', 'projectile', 'tether'],
    when: { trigger: 'reaction', reaction: { product: ['light', 'crystal', 'water'] } },
    params: { topology: 'line', radiusScale: 0.5, lengthScale: 1.35, trade: true, durationTicks: 60 },
    consequence: 'A lens-forming product focuses it: half the width, 35% more reach, denser damage for 2 s.',
    counterplay: { mechanism: 'starve', text: 'Without a light, crystal or water reaction product nearby it stays a plain cast; narrower is easier to sidestep and it relaxes back after 60 ticks.' },
    visual: { motif: 'reshape', continuity: 'The beam pinches through a lens of the product.' }
  }),

  /* ---- Holy ---- */
  s('holy', 'intrinsic', 'Consecration Chorus', 'resonant-evolution', {
    elements: ['holy'], deliveries: ['field', 'aura', 'construct', 'pulse'], subject: 'other', subjectDeliveries: ['projectile', 'beam', 'pulse', 'tether'],
    when: { trigger: 'contact', other: { allegiance: 'ally' } },
    params: { potencyStep: 0.12, maxBonus: 0.36, heal: 0.08, addStatus: 'holy' },
    consequence: 'Allied casts passing through are blessed: more potency and a sanctifying mend.',
    counterplay: { mechanism: 'suppress', text: 'Shadow or void interference cuts the chorus; stacks are capped.' },
    visual: { motif: 'resonate', continuity: 'Halo rings pass onto the blessed cast.' }
  }),
  s('holy', 'reactive', 'Absolution', 'reversal', {
    elements: ['holy', 'light'], deliveries: ['field', 'construct', 'aura', 'beam'], subject: 'other', priority: 30,
    subjectDeliveries: ['projectile', 'pulse', 'beam', 'tether'],
    when: { trigger: 'contact', other: { allegiance: 'enemy', elements: ['shadow', 'void', 'blood', 'poison'] } },
    params: { mode: 'ownership', power: 700 },
    consequence: 'A hostile shadow/void/blood/poison cast is absolved: it turns around under the holy caster’s ownership.',
    counterplay: { mechanism: 'resist', text: 'Mutation resistance ≥ 0.7 (cinematic shots, summons, ascended casts) cannot be seized.' },
    visual: { motif: 'reverse', continuity: 'The hostile cast is bleached gold as it turns.' }
  }),

  /* ---- Cosmic ---- */
  s('cosmic', 'intrinsic', 'Orbital Capture', 'kinetic-adaptation', {
    elements: ['cosmic'], deliveries: MOVING,
    when: { trigger: 'impact', impact: 'range-end' },
    params: { curve: 'orbit', curveRate: 0.2, speedScale: 0.8, orbitAround: 'owner', lifeTicks: 60 },
    consequence: 'Instead of fading at max range it falls into orbit around the caster as a moving ward.',
    counterplay: { mechanism: 'suppress', text: 'Gravity wells or null fields knock it out of orbit.' },
    visual: { motif: 'retime', continuity: 'The trail bends into an ellipse around the caster.' }
  }),
  s('cosmic', 'reactive', 'Stellar Ignition', 'ascension', {
    elements: ['cosmic', 'fire', 'light'], deliveries: ACTIVE, delayTicks: 18,
    when: { trigger: 'reaction', reaction: { product: ['fire', 'light', 'cosmic', 'gravity'] }, self: { minEnergy: Math.round(0.9 * M) } },
    cost: { energy: 0.35, stability: 0.25 },
    params: { chargeTicks: 18, energyCost: 0.35, potencyScale: 1.6, radiusScale: 2.2, to: 'field', addStatus: 'fire', lifeTicks: 45 },
    consequence: 'Charges for 18 ticks on a stellar product, then ignites into a star field (interruptible).',
    counterplay: { mechanism: 'interrupt', text: 'Suppress or cancel during the 18-tick charge and it fizzles (half the cost refunded).' },
    visual: { motif: 'ascend', continuity: 'The core contracts while charging, then blooms.' }
  }),

  /* ---- Gravity ---- */
  s('gravity', 'intrinsic', 'Lensing Topology', 'morphogenesis', {
    elements: ['gravity'], deliveries: AREA,
    when: { trigger: 'tick', self: { minAge: 10 } },
    params: { topology: 'ring', radiusScale: 1.5, pulseEvery: 8, trade: true, displacement: -0.6 },
    consequence: 'The well hollows into a ring that drags everything toward its rim.',
    counterplay: { mechanism: 'suppress', text: 'The centre is safe; force barriers resist the pull.' },
    visual: { motif: 'reshape', continuity: 'Space folds inward at the centre and piles at the rim.' }
  }),
  s('gravity', 'reactive', 'Accretion Merge', 'fusion', {
    elements: ['gravity', 'cosmic', 'earth'], deliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'ally', deliveries: ['projectile', 'pulse'] } },
    params: { radiusScale: 1.25, loss: 0.1 },
    consequence: 'Captures an allied projectile and merges into one heavier mass (no damage stacking).',
    counterplay: { mechanism: 'disperse', text: 'One bigger target to dodge; fusion-loop protection stops re-merging.' },
    visual: { motif: 'fuse', continuity: 'The captured cast spirals in before merging.' }
  }),

  /* ---- Shadow ---- */
  s('shadow', 'intrinsic', 'Umbral Slip', 'phase-shift', {
    elements: ['shadow'], deliveries: ['projectile', 'pulse', 'tether'],
    when: { trigger: 'contact', other: { allegiance: 'enemy' } },
    params: { to: 'ethereal', durationTicks: 30, damageScale: 0.8 },
    consequence: 'Slips through hostile casts and barriers for 1 s instead of colliding (still respects invulnerability).',
    counterplay: { mechanism: 'suppress', text: 'Light or holy fields hold it material.' },
    visual: { motif: 'phase', continuity: 'The body thins to a silhouette and re-solidifies.' }
  }),
  s('shadow', 'reactive', 'Umbral Siphon', 'absorption', {
    elements: ['shadow', 'void'], deliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'enemy', elements: ['light', 'holy', 'fire'] } },
    params: { source: 'other', amount: 0.5, potencyGain: 0.2 },
    consequence: 'Drinks a hostile light/holy/fire cast’s energy (it loses exactly what this gains).',
    counterplay: { mechanism: 'resist', text: 'Bigger lights survive the drain; the siphon is capped by its lineage ceiling.' },
    visual: { motif: 'absorb', continuity: 'Light is pulled into the dark core in strands.' }
  }),

  /* ---- Void ---- */
  s('void', 'intrinsic', 'Hollow Conversion', 'transmutation', {
    elements: ['void'], deliveries: ACTIVE, subject: 'other', priority: 30,
    subjectDeliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'enemy' } },
    params: { to: 'void', share: 0.6, statuses: 'replace', damageScale: 0.5 },
    consequence: 'Hostile casts it touches are hollowed: 60% void, half damage, their own statuses stripped.',
    counterplay: { mechanism: 'resist', text: 'Resistant casts shrug it off; avoid crossing the void.' },
    visual: { motif: 'transmute', continuity: 'Colour drains out of the hostile cast from the contact point.' }
  }),
  s('void', 'reactive', 'Entropic Sink', 'degradation', {
    elements: ['void', 'gravity', 'time'], deliveries: ['field', 'construct'], subject: 'other', priority: 30,
    subjectDeliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'enemy' } },
    params: { energyLoss: 0.35, stabilityLoss: 0.3, suppressTicks: 20, terminateBelow: 0.1 },
    consequence: 'Hostile casts inside lose a third of their energy and cannot mutate for 20 ticks.',
    counterplay: { mechanism: 'resist', text: 'Go around: the sink is stationary.' },
    visual: { motif: 'decay', continuity: 'Hostile casts unravel at the edges inside the sink.' }
  }),

  /* ---- Blood ---- */
  s('blood', 'intrinsic', 'Sanguine Apotheosis', 'ascension', {
    elements: ['blood'], deliveries: ['field', 'tether', 'beam', 'construct', 'pulse'], delayTicks: 12,
    when: { trigger: 'impact', impact: 'target', self: { minDamageDealt: Math.round(0.4 * M) } },
    cost: { energy: 0.3, stability: 0.25 },
    params: { chargeTicks: 12, energyCost: 0.3, potencyScale: 1.5, radiusScale: 1.4, addStatus: 'blood', lifeTicks: 40 },
    consequence: 'After drawing enough blood it charges and ascends: stronger, wider, bleeding.',
    counterplay: { mechanism: 'interrupt', text: 'Deny hits; suppress during the 12-tick charge.' },
    visual: { motif: 'ascend', continuity: 'Veins of red gather to the core before it swells.' }
  }),
  s('blood', 'reactive', 'Hemophage', 'absorption', {
    elements: ['blood', 'poison', 'shadow'], deliveries: ACTIVE,
    when: { trigger: 'impact', impact: 'target' },
    params: { source: 'hits', amount: 0.25, potencyGain: 0.15 },
    consequence: 'Every body struck feeds it energy and potency (bounded by its lineage ceiling).',
    counterplay: { mechanism: 'starve', text: 'Shields and invulnerability deny the feed.' },
    visual: { motif: 'absorb', continuity: 'Droplets stream back into the cast from struck bodies.' }
  }),

  /* ---- Arcane ---- */
  s('arcane', 'intrinsic', 'Rune Amplifier', 'resonant-evolution', {
    elements: ['arcane'], deliveries: ['field', 'construct', 'aura'], subject: 'other', subjectDeliveries: ['projectile', 'beam', 'pulse', 'tether'],
    when: { trigger: 'contact', other: { allegiance: 'ally' } },
    params: { potencyStep: 0.2, maxBonus: 0.4, addStatus: 'arcane' },
    consequence: 'Allied casts that pass through the rune are inscribed: +20% potency, capped at +40%.',
    counterplay: { mechanism: 'suppress', text: 'Null fields erase the inscription; stacks are capped.' },
    visual: { motif: 'resonate', continuity: 'A glyph transfers onto the passing cast.' }
  }),
  s('arcane', 'reactive', 'Spell Weave', 'transmutation', {
    elements: ['arcane', 'illusion', 'time'], deliveries: ACTIVE,
    when: { trigger: 'reaction' },
    params: { to: 'reaction-product', share: 0.35, statuses: 'add' },
    consequence: 'Weaves 35% of any nearby reaction product into itself, gaining that element’s status.',
    counterplay: { mechanism: 'starve', text: 'No reactions nearby, nothing to weave.' },
    visual: { motif: 'transmute', continuity: 'Product colour is drawn in as glyph threads.' }
  }),

  /* ---- Illusion ---- */
  s('illusion', 'intrinsic', 'Mirror Decoys', 'bifurcation', {
    elements: ['illusion'], deliveries: MOVING, inherit: false,
    when: { trigger: 'tick', self: { minAge: 5 } },
    params: { count: 3, mode: 'decoy', spread: 0.45, radiusScale: 0.9 },
    consequence: 'Splits into three identical bolts; only one carries the payload, the others draw locks.',
    counterplay: { mechanism: 'suppress', text: 'Decoys carry no damage: read which one deals the hit.' },
    visual: { motif: 'split', continuity: 'The bolt mirrors itself sideways; copies are a hair dimmer.' }
  }),
  s('illusion', 'reactive', 'Misdirection', 'targeting-adaptation', {
    elements: ['illusion', 'shadow'], deliveries: ACTIVE, subject: 'other', priority: 30,
    subjectDeliveries: MOVING,
    when: { trigger: 'contact', other: { allegiance: 'enemy', deliveries: MOVING } },
    params: { mode: 'deflect', turn: 1.4 },
    consequence: 'Hostile projectiles that touch it lose their lock and veer 80° away.',
    counterplay: { mechanism: 'resist', text: 'Resistant casts keep their course.' },
    visual: { motif: 'misdirect', continuity: 'The hostile bolt’s target line flickers and swings away.' }
  }),

  /* ---- Time ---- */
  s('time', 'intrinsic', 'Rewind Loop', 'adaptive-persistence', {
    elements: ['time'], deliveries: ['projectile', 'pulse', 'tether', 'field'], maxApplications: 1,
    when: { trigger: 'expiring' },
    params: { renewTicks: 30, energyCost: 0.15, rewind: true },
    consequence: 'At the end it rewinds to where it was 20 ticks ago and plays once more.',
    counterplay: { mechanism: 'interrupt', text: 'Only once per cast; cancelling before expiry ends it.' },
    visual: { motif: 'renew', continuity: 'The trail runs backwards before the replay.' }
  }),
  s('time', 'reactive', 'Temporal Decay', 'degradation', {
    elements: ['time', 'void'], deliveries: ['field', 'construct', 'aura'], subject: 'other', priority: 30,
    subjectDeliveries: ACTIVE,
    when: { trigger: 'contact', other: { allegiance: 'enemy' } },
    params: { energyLoss: 0.15, lifeLoss: 20, damageScale: 0.9 },
    consequence: 'Hostile casts that enter age 20 ticks and lose energy.',
    counterplay: { mechanism: 'resist', text: 'Resistant casts (at or above its power) are untouched; fast casts spend less time inside.' },
    visual: { motif: 'decay', continuity: 'The hostile cast greys and its trail shortens.' }
  }),

  /* ---- Motion ---- */
  s('motion', 'intrinsic', 'Terminal Velocity', 'ascension', {
    elements: ['motion'], deliveries: MOVING,
    when: { trigger: 'tick', self: { minTravel: 6 } },
    cost: { energy: 0.2, stability: 0.2 },
    params: { chargeTicks: 0, energyCost: 0.2, potencyScale: 1.4, radiusScale: 1.3, addStatus: 'force', lifeTicks: 20 },
    consequence: 'Past 6 m of travel it breaks through: heavier, wider, staggering.',
    counterplay: { mechanism: 'suppress', text: 'Close the distance: it cannot ascend inside 6 m.' },
    visual: { motif: 'ascend', continuity: 'A shock cone forms at the nose and peels back.' }
  }),
  s('motion', 'reactive', 'Ricochet', 'reversal', {
    elements: ['motion', 'force', 'earth'], deliveries: MOVING,
    when: { trigger: 'contact', other: { allegiance: 'any', deliveries: ['construct', 'field'] } },
    params: { mode: 'direction', speedScale: 1.1, extraTicks: 20 },
    consequence: 'Bounces off constructs and fields instead of stopping.',
    counterplay: { mechanism: 'suppress', text: 'Once per cast; position barriers to send it back to its owner.' },
    visual: { motif: 'reverse', continuity: 'A spark flash at the contact, then the arc reflects.' }
  }),

  /* ---- Tech ---- */
  s('tech', 'intrinsic', 'Smart Seeker', 'targeting-adaptation', {
    elements: ['tech'], deliveries: ['projectile', 'pulse', 'construct'],
    when: { trigger: 'tick', self: { minAge: 2 } },
    params: { mode: 'homing', acquireRadius: 11, turnRate: 0.3 },
    consequence: 'Acquires the nearest visible hostile within 11 m and tracks it.',
    counterplay: { mechanism: 'resist', text: 'Decoys and misdirection steal the lock; cover breaks sight.' },
    visual: { motif: 'lock', continuity: 'Reticle brackets close on the target.' }
  }),
  s('tech', 'reactive', 'Drone Fabrication', 'recursive-manifestation', {
    elements: ['tech', 'storm'], deliveries: ACTIVE, inherit: false, cooldownTicks: 20, maxApplications: 2,
    when: { trigger: 'environment', world: { conductivity: { min: 0.4 } } },
    params: { share: 0.18, childDelivery: 'construct', childRadius: 0.8, childLifeTicks: 60, childSpeed: 0, childPulse: 12, damageScale: 0.3 },
    consequence: 'On charged ground it prints up to two turret constructs that pulse at nearby bodies.',
    counterplay: { mechanism: 'starve', text: 'Ground the charge; turrets are fragile children.' },
    visual: { motif: 'echo', continuity: 'A wireframe assembles into a turret over a few ticks.' }
  }),

  /* ---- Force ---- */
  s('force', 'intrinsic', 'Kinetic Bulwark', 'delivery-metamorphosis', {
    elements: ['force'], deliveries: MOVING,
    when: { trigger: 'impact', impact: 'range-end' },
    params: { to: 'construct', topology: 'front', length: 4, radiusScale: 0.6, lifeTicks: 75, blocks: true, damageScale: 0.3 },
    consequence: 'At the end of its flight it stands up as a 4 m barrier that blocks hostile projectiles (each block costs it energy).',
    counterplay: { mechanism: 'suppress', text: 'Suppress it at the end of its flight and no wall forms; every blocked shot drains it, so go around the ends.' },
    visual: { motif: 'redeliver', continuity: 'The pressure front unfolds sideways into a wall.' }
  }),
  s('force', 'reactive', 'Overpressure', 'ascension', {
    elements: ['force', 'motion', 'sound'], deliveries: ACTIVE, delayTicks: 10,
    when: { trigger: 'contact', other: { allegiance: 'enemy' } },
    cost: { energy: 0.25, stability: 0.3 },
    params: { chargeTicks: 10, energyCost: 0.25, potencyScale: 1.3, radiusScale: 2.4, to: 'pulse', addStatus: 'force', lifeTicks: 20 },
    consequence: 'A hostile collision compresses it; 10 ticks later it releases as a shockwave.',
    counterplay: { mechanism: 'interrupt', text: 'Suppress or cancel during the compression to fizzle it.' },
    visual: { motif: 'ascend', continuity: 'Visible compression rings tighten, then release.' }
  })
];
