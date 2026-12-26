// A visual verb describes the path of the two materials. A second form
// supplies the physical medium where the reaction actually needs one.
const groups = {
  'plume bloom': ['Thermal Shock', 'Wildfire'],
  'arcs plume': ['Plasma Arc'],
  plume: ['Vapor Dominion', 'Toxic Fumes'],
  'pool plume': ['Magma Seam'],
  'arcs pool': ['Storm Conduction'],
  'pool bloom': ['Glacial Bloom', 'Overgrowth'],
  pool: ['Mire', 'Contaminated Tide'],
  bloom: ['Permafrost'],
  arcs: ['Overload'],
  'arcs bloom': ['Superconduct', 'Arc Prism'],
  'sweep arcs': ['Static Squall', 'Railspark'],
  'sweep pool': ['Squall'],
  'sweep bloom': ['Blizzard Front'],
  'sweep plume': ['Miasma Corridor'],
  sweep: ['Concussive Gust', 'Shatter Rush'],
  'fracture bloom': ['Splinter Break', 'Fracture Chorus', 'Resonance Fracture'],
  'implosion bloom': ['Crush Shatter'],
  'implosion pool': ['Undertow'],
  implosion: ['Crushing Momentum', 'Unmaking', 'Abyss', 'Starless', 'Null Sigil'],
  'orbit pool': ['Borrowed Pulse'],
  orbit: ['Gravity Slingshot', 'Celestial Orbit', 'Starfall Delay'],
  'ward bloom': ['Living Bastion'],
  ward: ['Aegis', 'Sacrificial Sanctuary', 'Autonomous Bastion'],
  'pulse bloom': ['Tremor', 'Prism Cathedral', 'Bloomlight', 'Heat Lens'],
  pulse: ['Thunderclap', 'Searing Light', 'Dispel Shade', 'Purge'],
  'bind arcs': ['Arrest'],
  'bind bloom': ['Blight', 'Thornblood', 'Cryo Venom'],
  bind: ['Septic Wound', 'Cauterise', 'Stalled Gale'],
  echo: ['Paradox Velocity', 'Mirage', 'Phantom Theatre'],
};
const byName = new Map();
for (const [forms, names] of Object.entries(groups)) {
  for (const name of names) byName.set(name, forms.split(' '));
}

export function reactionForms(name, partnerForm) {
  if (name === 'Arcane Amplification') {
    return ['amplify', ...(['bloom', 'plume', 'arcs', 'pool'].includes(partnerForm) ? [partnerForm] : [])];
  }
  const forms = byName.get(name);
  if (!forms) throw new Error(`Missing combination choreography for ${name}`);
  return [...forms];
}
