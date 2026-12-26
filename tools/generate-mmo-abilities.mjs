// Generates the gameplay catalog from the pinned CASTABLE_REGISTRY.json and shared/ability-supplement.json.
// Sandbox timings are rescaled into live-world cooldowns / mana costs; source fields are kept for traceability.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

// Ten kit techniques the Matrix files under a school from another Oath's family. Their Oath, look and name decide:
// an ability's school belongs to its element (shared/ability-elements.js), so a badge never contradicts the kit it sits in.
const KIT_SCHOOL = {
  'linear-ext/electrical': 'storm', 'casting/gyro': 'storm', 'casting/chains': 'holy', 'casting/lance': 'light', 'linear-extended/cascade': 'arcane',
  'atlas/chakram': 'force', 'atlas/refractor': 'tech', 'handcast/flux': 'blood', 'handcast/voidslash': 'void', 'handcast/shard': 'shadow',
};

/** Validate source identity before adapting settings into the gameplay budget. */
export const SECONDARY_ELEMENT_OATH = Object.freeze({
  crystal: 'oath-05', sound: 'oath-06', holy: 'oath-09', gravity: 'oath-10',
  void: 'oath-11', illusion: 'oath-13', motion: 'oath-14', force: 'oath-15',
});

export function generateAbilities(reg, supplement) {
  for (const source of [reg, supplement]) {
    if (!/^[a-f0-9]{40}$/.test(source.sourceCommit)) throw new Error('Missing pinned ability source revision');
  }
  const elementToOath = Object.fromEntries(reg.elements.map((e) => [e.sourceElementId, e.oathId]));
  const oathElement = Object.fromEntries(reg.elements.map((e) => [e.oathId, e.sourceElementId]));
  // Ability Matrix grew from 15 to 23 elements. Canon keeps exactly fifteen Oaths, and eight of them already
  // carry a paired force in their name (Earth & Crystal, Wind & Sound, ...), so each newer element joins that Oath.
  for (const [element, oath] of Object.entries(SECONDARY_ELEMENT_OATH)) {
    if (elementToOath[element]) throw new Error(`Secondary element collides with a registry element: ${element}`);
    elementToOath[element] = oath;
  }
  const revisions = supplement.elementRevisions ?? {};
  const out = {};
  const originalIds = new Set(reg.castables.map(c => c.sourceCatalog.uid));
  const seen = new Set();
  for (const c of [...reg.castables, ...supplement.castables]) {
    const s = c.sourceCatalog;
    const preset = c.sourcePreset;
    if (!s || !['ability', 'buff', 'summon'].includes(s.kind)) throw new Error('Unsupported castable kind');
    if (!preset || preset.uid !== s.uid || preset.pack !== s.pack || preset.id !== s.id || preset.element !== s.element) {
      throw new Error(`Preset identity mismatch: ${s.uid}`);
    }
    // Matrix Expansion keeps an engine id (exp-...) that differs from its public uid slug.
    if (s.pack === 'matrix-expansion' ? !/^matrix-expansion\/[a-z0-9-]+$/.test(s.uid) : s.uid !== `${s.pack}/${s.id}`) throw new Error(`Malformed ability uid: ${s.uid}`);
    const set = preset.settings ?? {};
    for (const [key, value] of Object.entries({ range: s.range, minRange: s.minRange, zoneRadius: s.zoneRadius, cooldown: s.cooldown,
      settingsRange: set.range, settingsRadius: set.radius, settingsZoneRadius: set.zoneRadius, speed: set.speed })) {
      if (value != null && (!Number.isFinite(value) || value < 0)) throw new Error(`Invalid ${key}: ${s.uid}`);
    }
    const oath = elementToOath[s.element];
    if (!oath) throw new Error(`Unmapped ability element: ${s.uid} (${s.element})`);
    if (seen.has(s.uid)) throw new Error(`Duplicate ability uid: ${s.uid}`);
    seen.add(s.uid);
    const shape = s.kind === 'buff' ? 'self' : s.kind === 'summon' ? 'summon' : (s.cast === 'line' ? 'line' : 'zone');
    const radius = shape === 'self' ? 0 : s.zoneRadius ?? set.zoneRadius ?? set.radius ?? (shape === 'zone' ? 5 : shape === 'line' ? 1.2 : 0);
    const range = shape === 'self' ? 0 : Math.min(30, Math.max(8, s.range ?? set.range ?? 18));
    (out[oath] ??= []).push({
      // `element` drives reactions and statuses in the simulation, so it is always the Oath's own force;
      // `school` is the castable's element in the current Ability Matrix (crystal, sound, void, ...).
      id: s.uid, name: s.label, element: oathElement[oath], school: KIT_SCHOOL[s.uid] ?? revisions[s.uid] ?? s.element, kind: s.kind, shape,
      sourceShape: s.cast ?? s.kind,
      sourceCommit: originalIds.has(s.uid) ? reg.sourceCommit : supplement.sourceCommit,
      sourceMinRange: s.minRange ?? set.minRange ?? 0,
      accent: s.accent, range, radius: Math.round(Math.min(9, Math.max(0, radius)) * 10) / 10,
      speed: set.speed ?? null, sourceCooldown: s.cooldown, castAnim: s.castAnim ?? null,
      glyph: s.glyph?.replace(/\s+/g, ' ') ?? null,
      // Source rules text, kept only where the matrix wrote more than the ability's name.
      ...(s.hint && s.hint !== s.label ? { hint: s.hint } : {}),
    });
  }
  // Deterministic kit assignment: ninja prefers line/self, sorcerer prefers zone/summon.
  const kits = {};
  for (const [oath, list] of Object.entries(out)) {
    // Keep every established distinct slot. Blood shipped four originals, so
    // its fifth slot must come from that Oath's expansion instead of duplicating
    // the basic technique and making the default loadout impossible to save.
    const defaults = list.filter(a => originalIds.has(a.id));
    const lines = defaults.filter((a) => a.shape === 'line' || a.shape === 'self');
    const zones = defaults.filter((a) => a.shape === 'zone' || a.shape === 'summon' || a.shape === 'ring');
    const pick = (pref, other) => {
      const kit = [...pref, ...other].slice(0, 5);
      for (const a of list) {
        if (kit.length >= 5) break;
        if (a.id.startsWith('codex/') && !kit.includes(a) && pref.some(p => p.shape === a.shape)) kit.push(a);
      }
      return kit;
    };
    const n = pick(lines, zones), so = pick(zones, lines);
    const scale = (a, slot) => ({
      id: a.id, slot,
      cooldown: slot === 4 ? 45 : [6, 9, 13, 18][slot],
      mana: slot === 4 ? 45 : [12, 18, 24, 30][slot],
      damage: a.shape === 'self' ? 0 : Math.round((slot === 4 ? 95 : [32, 40, 52, 64][slot]) * (a.shape === 'zone' ? 0.85 : 1)),
      castTime: slot === 4 ? 0.9 : a.shape === 'zone' ? 0.45 : 0.25,
    });
    kits[oath] = { ninja: n.map((a, i) => scale(a, i)), sorcerer: so.map((a, i) => scale(a, i)) };
  }
  return { abilities: out, kits };
}

export function renderAbilities(reg, supplement) {
  const { abilities: out, kits } = generateAbilities(reg, supplement);
  const header = '// GENERATED by tools/generate-mmo-abilities.mjs from CASTABLE_REGISTRY.json and shared/ability-supplement.json. Do not edit by hand.\n';
  return header + `export const ABILITIES_BY_OATH = ${JSON.stringify(out, null, 1)};\n\nexport const KITS = ${JSON.stringify(kits, null, 1)};\n`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reg = JSON.parse(fs.readFileSync(new URL('../CASTABLE_REGISTRY.json', import.meta.url)));
  const supplement = JSON.parse(fs.readFileSync(new URL('../shared/ability-supplement.json', import.meta.url)));
  const target = new URL('../shared/abilities.generated.js', import.meta.url);
  const output = renderAbilities(reg, supplement);
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(target, 'utf8') !== output) throw new Error('Generated ability catalog is stale; run npm run mmo:abilities');
    console.log('Ability catalog matches both pinned sources.');
  } else {
    fs.writeFileSync(target, output);
    console.log(Object.entries(generateAbilities(reg, supplement).abilities).map(([k, v]) => `${k}:${v.length}`).join(' '));
  }
}
