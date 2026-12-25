import { WEAVE_FX } from './WeaveShaders.js';
import { WORLDSHAPE_FX } from './WorldshapeShaders.js';

// Multipliers are attached once per instance. Shader materials are shared,
// so changing their base settings would leak into other simultaneous casts.
const layers = {
  'the-pale-monarch': { ground: .58, motes: .62 },
  'thundergod-conduction': { motes: .44, surface: .82 },
  'diamond-sovereign': { surface: .58, motes: .42, ground: .60 },
  'venom-regent': { ground: .52, surface: .66, motes: .52 },
  'astral-imperator': { ground: .58 },
  'singularity-sovereign': { ground: .60 },
  'the-unwritten-form': { surface: 1.24, motes: .74 },
  'the-thousand-faced-sovereign': { ground: .56 },
  'vector-ascendant': { surface: .78, motes: .64 },
  'aegis-exemplar': { surface: .73, shock: .77 },
  'shatterpoint-reversal': { ground: .65, motes: .60 },
  'feedback-execution': { surface: .58, motes: .50, ground: .68 },
  'undertow-reversal': { surface: .81, motes: .62 },
  'faultline-retort': { ground: .52, motes: .73 },
  'facet-reprisal': { surface: 1.12, motes: .57 },
  'antivenom-paradox': { surface: .67, motes: .59 },
  'flashpoint-riposte': { ground: .49 },
  'mass-reversal': { ground: .68 },
  'nocturne-riposte': { surface: 1.38, ground: 1.15 },
  'sigil-interception': { ground: .76 },
  'adaptive-countermeasure': { motes: .52, surface: .85 },
  'promethean-ignition': { shock: .47 },
  'absolute-crystallization': { ground: .57, motes: .64, shock: .71 },
  'storm-catalyst': { ground: .39, shock: .52, motes: .65 },
  'hydrodynamic-synthesis': { shock: .52 },
  'elemental-lithification': { motes: .52, shock: .35 },
  'prismatic-multiplication': { surface: .67, ground: .39, motes: .56, shock: .36 },
  'harmonic-amplification': { ground: .55, motes: .71 },
  'photonic-transmutation': { ground: .43 },
  'stellar-synthesis': { ground: .57, shock: .69 },
  'annihilation-interface': { ground: .61, shock: .54 },
  'universal-spellforge': { motes: .38, surface: .47, shock: .47, ground: .79 },
  'phantasmal-synthesis': { ground: .54 },
  'kinetic-convergence': { ground: .58, shock: .56, motes: .58 },
  'glaciers-dominion': { ground: .54, lines: 1.18 },
  'the-living-floodplain': { veil: .78, lines: 1.32 },
  'continental-uprising': { ground: .72, lines: 1.42 },
  'blight-territory': { ground: .70, veil: .8 },
  'celestial-fracture': { lines: 1.37, veil: .74 },
  'the-endless-dusk': { veil: 1.6, lines: 1.8, ground: 1.22 },
  'the-hollow-frontier': { veil: 1.5, lines: 1.56 },
  'the-crimson-biome': { ground: .44, lines: 1.73 },
  'nanoforge-territory': { lines: 1.5, ground: .82 }
};

const crowns = new Set([
  'infernal-circuit', 'cryostasis-mesh', 'hydrostatic-labyrinth', 'tectonic-triangulation',
  'jetstream-loom', 'harmonic-interference', 'plague-circuit', 'constellation-engine',
  'lagrangian-architecture', 'penumbra-web', 'nullspace-topology', 'runic-compiler',
  'impossible-geometry', 'chronometric-lattice', 'vector-rail', 'distributed-combat-network'
]);

export function refineMechanic(view, group, data, kind) {
  const slug = data.uid?.split('/').pop();
  if (crowns.has(slug) && (kind === 'anchor' || kind === 'link')) {
    // The shoulder view can align the two left posts. Vary height only,
    // leaving planted feet, connection points and floor radii in place.
    if (kind === 'anchor') {
      const used = new Set();
      for (const item of view.items.values()) {
        if (item.kind === 'anchor' && item.data.uid === data.uid && item.data.ownerId === data.ownerId)
          used.add(item.g.userData.spireHeight);
      }
      const levels = slug === 'constellation-engine' ? [.82, 1, 1.41] : [.88, 1, 1.28];
      group.userData.spireHeight = levels.find(h => !used.has(h)) ?? 1;
    }
    group.traverse(node => {
      const rec = WEAVE_FX.get(node);
      if (!rec) return;
      if (rec.kind === 'ribbon') rec.clarity = kind === 'anchor' ? .77 : slug === 'penumbra-web' ? 1.45 : 1.09;
      if (rec.kind === 'anchorMotes' || rec.kind === 'linkMotes') rec.clarity = .57;
    });
    return;
  }
  const profile = layers[slug];
  if (!profile || kind === 'terrain-aim' || kind === 'anticipation') return;
  group.traverse(node => {
    const rec = node.userData.vfx ?? WORLDSHAPE_FX.get(node);
    if (!rec) return;
    rec.clarity = profile[rec.role ?? rec.kind] ?? 1;
    // On a multi-hit field, overlapping fronts otherwise resolve to white.
    // Preserve the full ground boundary while reducing the transient band.
    if (rec.role === 'shock' && profile.shock && kind === 'convergence' && slug !== 'absolute-crystallization')
      rec.fade = (rec.fade ?? 1) * Math.sqrt(profile.shock);
    if (rec.role === 'surface' && node.name === 'convergenceHero:prismatic-multiplication')
      rec.fade = .50;
  });
}
