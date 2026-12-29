// Row-major labels for the supplied 128px Kiln II sheets. Each row is eight
// cells, except the two class basics. An explicit label follows "=" where
// the move's name cannot be read from the ID. Eteru pages are addressed by ID.
export const KILN_CELLS = new Map();
export const COMBO_IDS = new Map();

function sheet(file, group, rows, columns = 8) {
  let index = 0;
  for (const row of rows) {
    for (const entry of row.split('|')) {
      const [key, name = key.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())] = entry.split('=');
      const id = group + '/' + key;
      KILN_CELLS.set(id, [file, index++, columns, rows.length, name]);
      if (group === 'combo') COMBO_IDS.set(name, id);
    }
  }
}

sheet('equipment', 'equipment', [
  "amulet|armor|bag|blade|boots|compass|crossed-blades|currency",
  "ether|gloves|hood|key|letter|map|ninja|potion",
  "ring|scroll|settings|shield|shrine|skull|sorcerer|staff",
  "tome|oath-01=Kiln Oath medallion|oath-02=Rime Archive medallion|oath-03=Storm Relay medallion|oath-04=Tidal Covenant medallion|oath-05=Fault Choir medallion|oath-06=Reed Resonance medallion|oath-07=Graft Sanctuary medallion",
  "oath-08=Bitterglass Guild medallion|oath-09=Oath of Daybreak medallion|oath-10=Tidal Observatory medallion|oath-11=The Missing Court medallion|oath-12=Sanguine Covenant medallion|oath-13=Folded Theatre medallion|oath-14=Escapement Road medallion|oath-15=Impulse Foundry medallion",
]);

sheet('frame', 'frame', [
  "ability|boss|button|empty|enemy|joystick-base|joystick-thumb|level",
  "minimap|needle|pip-empty|pip-full|portrait|reticle|selected|ultimate",
]);

sheet('material', 'material', [
  "bearing|crate-8=Bitterglass Guild crate|blank|bone|broth|camp-kit|clay|cloth",
  "crystal|disc|dried-meat|ember|crate-14=Escapement Road crate|crate-5=Fault Choir crate|feast|feather",
  "fibre|crate-13=Folded Theatre crate|forage-mix|gear|glass|crate-7=Graft Sanctuary crate|herb|hide",
  "crate-15=Impulse Foundry crate|ingot|kelp|crate-1=Kiln Oath crate|leather|meat|crate-9=Oath of Daybreak crate|ore",
  "paper|parcel|pigment|reagent|reed|crate-6=Reed Resonance crate|resin|crate-2=Rime Archive crate",
  "roast|salt|salve|crate-12=Sanguine Covenant crate|scrap|seed|seed-bundle|stew",
  "stone|crate-3=Storm Relay crate|crate-11=The Missing Court crate|crate-4=Tidal Covenant crate|crate-10=Tidal Observatory crate|timber|water|whet-kit",
]);

sheet('portrait', 'portrait', [
  "oath-01-ninja=Kiln Oath · Ninja|oath-01-sorcerer=Kiln Oath · Sorcerer|oath-02-ninja=Rime Archive · Ninja|oath-02-sorcerer=Rime Archive · Sorcerer|oath-03-ninja=Storm Relay · Ninja|oath-03-sorcerer=Storm Relay · Sorcerer|oath-04-ninja=Tidal Covenant · Ninja|oath-04-sorcerer=Tidal Covenant · Sorcerer",
  "oath-05-ninja=Fault Choir · Ninja|oath-05-sorcerer=Fault Choir · Sorcerer|oath-06-ninja=Reed Resonance · Ninja|oath-06-sorcerer=Reed Resonance · Sorcerer|oath-07-ninja=Graft Sanctuary · Ninja|oath-07-sorcerer=Graft Sanctuary · Sorcerer|oath-08-ninja=Bitterglass Guild · Ninja|oath-08-sorcerer=Bitterglass Guild · Sorcerer",
  "oath-09-ninja=Oath of Daybreak · Ninja|oath-09-sorcerer=Oath of Daybreak · Sorcerer|oath-10-ninja=Tidal Observatory · Ninja|oath-10-sorcerer=Tidal Observatory · Sorcerer|oath-11-ninja=The Missing Court · Ninja|oath-11-sorcerer=The Missing Court · Sorcerer|oath-12-ninja=Sanguine Covenant · Ninja|oath-12-sorcerer=Sanguine Covenant · Sorcerer",
  "oath-13-ninja=Folded Theatre · Ninja|oath-13-sorcerer=Folded Theatre · Sorcerer|oath-14-ninja=Escapement Road · Ninja|oath-14-sorcerer=Escapement Road · Sorcerer|oath-15-ninja=Impulse Foundry · Ninja|oath-15-sorcerer=Impulse Foundry · Sorcerer",
]);

sheet('rank', 'rank', [
  "accord|adept|exemplar|initiate|oathbreaker|oathsworn|questioned|standing-even",
  "standing-high|standing-low|steward|suspect|suspicion|trial",
]);

sheet('school', 'school', [
  "arcane|blood|cosmic|crystal|earth|fire|force|frost",
  "fusion|gravity|holy|illusion|light|motion|nature|poison",
  "prismatic|shadow|sound|storm|tech|time|void|water",
  "wind",
]);

sheet('seal', 'seal', [
  "oath-01=Kiln Oath|oath-02=Rime Archive|oath-03=Storm Relay|oath-04=Tidal Covenant|oath-05=Fault Choir|oath-06=Reed Resonance|oath-07=Graft Sanctuary|oath-08=Bitterglass Guild",
  "oath-09=Oath of Daybreak|oath-10=Tidal Observatory|oath-11=The Missing Court|oath-12=Sanguine Covenant|oath-13=Folded Theatre|oath-14=Escapement Road|oath-15=Impulse Foundry",
]);

sheet('station', 'station', [
  "bench|camp|fire|foundry|rack|shelter|shrine|storage",
]);

sheet('verb', 'verb', [
  "build|cook|crafting|gathering|hunting|learn|mine|rest",
  "sneak|trade",
]);

sheet('basic', 'basic', [
  "sorcerer=Bolt|ninja=Strike",
], 2);

sheet('hud', 'hud', [
  "allies|available|back|bag|bookmark|boss|camp|character",
  "chat|close|coins|combat|compass|confirm|covenant|dodge",
  "elite|experience|fishing|forward|glider|guide-scope|health|potion=Health potion",
  "horn|inspect|install|interact|quest=Journal|jump|key|lantern",
  "left|locate|locked|mail|mana|ether=Mana potion|mastery|menu",
  "minus|mob|mount|mute|npc|party|pause|plus",
  "pouch|guide=Quest marker|records|rift|right|search|shrine|skull",
  "smith|sound|spellbook|sprint|stamina|swap|target|trail",
  "travel|treasure|unlocked|walk|waypoint|wilds|map=World map|write",
]);

sheet('status', 'status', [
  "bleed|burn|chill|critical|daze|defense|detonation|feather",
  "freeze|haste|link|mana-regen|poison|regeneration|resistance|root",
  "shield|shock|sight|silence|slow|stealth|strength|stun",
  "weaken",
]);

sheet('ultimate', 'ultimate', [
  "oath-01-sorcerer=Cindervault Unsealed|oath-01-ninja=Tempering Run|oath-02-sorcerer=The Sealed Stacks|oath-02-ninja=Winter Keeps the Count|oath-03-sorcerer=Answering Sky|oath-03-ninja=Relay Break|oath-04-ninja=Undertow|oath-04-sorcerer=What the Tide Returns",
  "oath-05-ninja=Faultline Verdict|oath-05-sorcerer=The Choir Stands|oath-06-ninja=Fourfold Cadence|oath-06-sorcerer=Standing Wave|oath-07-ninja=Graftwound|oath-07-sorcerer=Sanctuary Entire|oath-08-ninja=Assay|oath-08-sorcerer=Distillation Column",
  "oath-09-sorcerer=Meridian|oath-09-ninja=Vow at First Light|oath-10-ninja=Perigee|oath-10-sorcerer=Predicted Impact|oath-11-ninja=No Witnesses|oath-11-sorcerer=The Court Adjourns|oath-12-ninja=Debt Called Due|oath-12-sorcerer=Open Covenant",
  "oath-13-sorcerer=The Fourth Wall|oath-13-ninja=Understudies|oath-14-sorcerer=As It Was|oath-14-ninja=Borrowed Second|oath-15-ninja=Hammerfall Protocol|oath-15-sorcerer=Railbreaker",
]);

sheet('catalyst', 'catalyst', [
  "fire/earth=Kiln Rib|fire/light=Ash Shutter|fire/nature=Wick Bridge|frost/crystal=Needle Seam|frost/motion=Cold Bearing|frost/wind=Hoar Ladder|storm/tech=Coil Heart|storm/arcane=Grounding Comb",
  "storm/water=Stepping Arc|water/light=Tide Lens|water/force=Brake Basin|water/nature=Capillary Stitch|earth/force=Vault Keystone|earth/motion=Scree Brake|earth/sound=Fault Zipper|crystal/sound=Facet Register",
  "crystal/light=Split Prism|crystal/earth=Seed Lattice|wind/gravity=Lift Pocket|wind/poison=Scent Shear|wind/motion=Draft Stair|sound/holy=Choir Lock|sound/storm=Null Beat|sound/crystal=Echo Bridge",
  "nature/blood=Sap Splint|nature/poison=Root Sieve|nature/motion=Burr Line|poison/shadow=Venom Ink|poison/blood=Nerve Latch|poison/water=Bloom Blister|light/tech=Sightline|light/illusion=Truth Seam",
  "light/crystal=Mirror Relay|holy/force=Oath Stitch|holy/poison=Absolution|holy/light=Votive Chain|cosmic/gravity=Binary Anchor|cosmic/light=Eclipse Shunt|cosmic/fire=Meteor Script|gravity/earth=Mass Collar",
  "gravity/motion=Vector Well|gravity/cosmic=Tidal Pinion|shadow/illusion=Penumbra Fold|shadow/tech=Blind Contact|shadow/nature=Ink Trellis|void/force=Hollow Rivet|void/arcane=Rune Erasure|void/gravity=Lacuna Train",
  "blood/earth=Marrow Braid|blood/water=Clot Gate|blood/sound=Pulse Suture|arcane/crystal=Rune Doubler|arcane/holy=Unbinding|arcane/tech=Relay Script|illusion/time=Afterimage Loom|illusion/motion=False Bearing",
  "illusion/sound=Whisper Copy|time/earth=Dwell Anchor|time/storm=Interval Lock|time/motion=Seconds Hand|motion/tech=Flywheel|motion/force=Glancing Track|motion/wind=Slipstream|tech/storm=Bus Coupler",
  "tech/illusion=Phase Scrambler|tech/crystal=Trace Via|force/crystal=Rivet Plane|force/gravity=Impulse Sink|force/earth=Pressure Key",
]);

sheet('mutation', 'mutation', [
  "fire/intrinsic=Ignition Front|fire/reactive=Fuel Draft|frost/intrinsic=Rime Dendrite|frost/reactive=Hygroscopic Bloom|storm/intrinsic=Arc Relay|storm/reactive=Leader Fork|water/intrinsic=Undertow Recall|water/reactive=Confluence",
  "earth/intrinsic=Ballast Roll|earth/reactive=Mudslide|crystal/intrinsic=Facet Split|crystal/reactive=Harmonic Lattice|wind/intrinsic=Shear Vortex|wind/reactive=Carrier Current|sound/intrinsic=Standing Wave|sound/reactive=Echo Choir",
  "nature/intrinsic=Rootbound Anchor|nature/reactive=Symbiosis|poison/intrinsic=Corrosive Decay|poison/reactive=Miasma|light/intrinsic=Sightline Lock|light/reactive=Lens Focus|holy/intrinsic=Consecration Chorus|holy/reactive=Absolution",
  "cosmic/intrinsic=Orbital Capture|cosmic/reactive=Stellar Ignition|gravity/intrinsic=Lensing Topology|gravity/reactive=Accretion Merge|shadow/intrinsic=Umbral Slip|shadow/reactive=Umbral Siphon|void/intrinsic=Hollow Conversion|void/reactive=Entropic Sink",
  "blood/intrinsic=Sanguine Apotheosis|blood/reactive=Hemophage|arcane/intrinsic=Rune Amplifier|arcane/reactive=Spell Weave|illusion/intrinsic=Mirror Decoys|illusion/reactive=Misdirection|time/intrinsic=Rewind Loop|time/reactive=Temporal Decay",
  "motion/intrinsic=Terminal Velocity|motion/reactive=Ricochet|tech/intrinsic=Smart Seeker|tech/reactive=Drone Fabrication|force/intrinsic=Kinetic Bulwark|force/reactive=Overpressure",
]);

sheet('combo', 'combo', [
  "fire/chill=Thermal Shock|frost/burn=Quench|storm/soak=Overload|frost/soak=Flash Freeze|fire/poison=Vapour Ignition|light/weaken=Revelation|earth/stagger=Fault Line|wind/burn=Fanned Flames",
  "tech/shock=Short Circuit|time/slow=Stopped Clock|blood/bleed=Haemorrhage|cosmic/root=Crush|water/burn=Scald|nature/soak=Overgrowth|poison/bleed=Septic Wound|shadow/expose=Blind Spot",
  "arcane/gravity=Lensing",
]);

sheet('conditions', 'status', [
  "soak|gravity|stagger|expose|sunder|regen=Regeneration|empower|invuln=Invulnerability",
  "stance|counter|combat|radiant",
]);

sheet('weapon', 'weapon', [
  "swords=Sword|great=Great weapon|short_blades=Short blade|paired=Paired blades|polearms=Polearm|heavy_impact=Heavy weapon|archery=Bow|crossbow",
  "casting_implements=Casting implement|ritual=Ritual focus|martial=Martial weapon|flexible=Flexible weapon|thrown=Thrown weapon|tech_ranged=Tech firearm|integrated=Integrated arm|shields=Shield",
  "manifested=Manifested weapon|deployables=Deployable",
]);

sheet('danger', 'danger', [
  "cleave|charge|ground-slam=Ground slam|falling-meteors=Falling meteors|breath-cone=Breath cone|interrupt|spread-out=Spread out|stack-together=Stack together",
]);

sheet('medal', 'medal', [
  "apprentice|journeyman|expert|master|grandmaster|exalted",
]);

sheet('command', 'command', [
  "summon-mount=Summon mount|dismount|follow|stay|attack|recall",
]);

sheet('quest', 'quest', [
  "main-story=Main story|side-story=Side story|hunt|escort|gather|explore|bounty|delivery",
  "defend|secret",
]);

sheet('motif', 'motif', [
  "footstep=footstep|debris=debris|environment=environment|fire=fire|shockwave=shockwave|trail=trail|wind=wind|splash=splash",
  "water-flow=water flow|weather=weather|smoke=smoke|lightning=lightning|beam=beam|projectile=projectile|aura=aura|ground-mark=ground mark",
  "barrier=barrier|explosion=explosion|crystal=crystal|slash=slash|loot=loot|seal=seal|growth=growth|buff=buff",
  "impact=impact|summon=summon|feedback=feedback|volley=volley|ice=ice|heal=heal|rift=rift|portal=portal",
]);

sheet('button', 'button', [
  "A|B|X|Y|Cross|Circle|Square|Triangle",
  "LB|RB|LT|RT|L1|R1|L2|R2",
]);

sheet('enemy-0', 'enemy', [
  "cinder-sweep|furnace-breath|ember-ring|tail-lash|take-wing=Takes Wing|strafing-run|caldera-burst|land=Lands",
  "vent-eruption|frost-slam|ice-lances|lamp-toll|second-toll|absolute-zero|rime-wall|relay-fist",
  "thunderfall|polarity|arc-sweep|grounding-cross|broadcast=Full Broadcast|tidal-lash|brine-spit|coil-crush",
  "undertow|second-breach|spawning-shelf|tidal-wave|tuning-strike|crystal-spires|shoulder-check|aftershock",
  "fault-slab|compacting-stamp|shard-volley|reed-note|canon|crescendo|falling-voices|refrain",
  "phase-step=Stage Cross|root-burst|canopy-slam|limb-sweep|thorn-ring|graft|bramble-wall|snare-web",
]);

sheet('enemy-1', 'enemy', [
  "pounce|needle-legs|egg-sacs|caustic-rain|fang-sweep|witness-bolt|halo=Blinding Halo|lens-sweep",
  "refraction|ascension|radiant-rain|ballast-fist|collapse|collapse-inverting=Collapse|repulse|repulse-after=Repulse",
  "falling-stars|sentence|shadow-volley|gavel|recess=Final Verdict|recess-full=Final Verdict|rending-sweep|tithe",
  "open-vein|the-tithe-ascends|blood-rain|final-tithe|creditors-due=Creditor's Due|paper-cuts|fold-plus=First Fold|fold-cross=Second Fold",
  "fold-space|folding-sweep|torn-pages|stage-press|tick|tock|gear-toss|quarter-hour",
  "rewind|overtime|closing-gate|force-lane|tool-arm|piston-stamp|rear-vent|deploy-sentries",
]);

sheet('enemy-2', 'enemy', [
  "lockdown=Lockdown Pulse|bombardment|rift-rain|rift-lances|rift-collapse|rift-call|herald-tread=Herald's Tread|herald-call=Herald's Call",
  "herald-decree=Decree|bite=bite|lunge|gore=gore|charge|hoof=hoof|antler-sweep|bound=Bounding Rush",
  "claw=claw|rake|breath|spit|dive|tail-sweep|fist=fist|slam=Ground Slam",
  "hex=hex|phase=Phase Step|wail|web|leap|strike=strike|coil-lash|piston=piston",
  "saw-sweep|rivet|bough=bough|spark=spark|flare|flit|reed-note-basic=Reed Note|witness-basic=Witness Bolt",
  "writ|bolt=bolt|nova=nova|roar=roar|sweep=sweep|summon=summon|burrow=burrow|intro=intro",
]);

KILN_CELLS.set('hud/gear', KILN_CELLS.get('hud/menu'));
KILN_CELLS.set('hud/inventory', KILN_CELLS.get('hud/character'));
KILN_CELLS.set('hud/walkToggle', KILN_CELLS.get('hud/walk'));
KILN_CELLS.set('hud/targetNearest', KILN_CELLS.get('hud/target'));
KILN_CELLS.set('hud/journal', KILN_CELLS.get('hud/quest'));
KILN_CELLS.set('hud/questMarker', KILN_CELLS.get('hud/guide'));
