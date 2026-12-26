#!/usr/bin/env node
// matrix-sync: the element audit. One row per castable in the game, with its Oath force (`element`) and its
// Matrix school (`school`), where each came from, and every reassignment.
//   node tools/audit-ability-elements.mjs [--clone <Ability-Matrix clone>] [--check]
// Writes docs/upgrades/ability-elements.generated.json and docs/upgrades/ABILITY_ELEMENTS.md.
// --clone refreshes docs/upgrades/eteru-element-corrections.json (upstream's own corrections since ec13f1a).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { OATHS, OATH_BY_ID, CLASSES } from '../shared/oaths.js';
import { ABILITY_BY_ID, ABILITIES_BY_OATH, KITS, hotbarFor } from '../shared/abilities.js';
import { eteruRows, eteruAbility, ETERU_SCHOOL_ELEMENT, ETERU_SCHOOLS, ETERU_PIN } from '../shared/eteru/index.js';

const root = new URL('..', import.meta.url).pathname, at = (p) => root + p;
const args = process.argv.slice(2), check = args.includes('--check');
const clone = args.includes('--clone') ? args[args.indexOf('--clone') + 1] : null;
const BEFORE = 'ec13f1ac'; // the upstream commit before its element correction

/** Catalogue casts whose upstream school sits outside the family of the Oath that carries them. See the doc. */
export const CROSS_FAMILY = Object.freeze(['atlas/chakram', 'atlas/refractor', 'casting/chains', 'casting/gyro', 'casting/lance',
  'handcast/flux', 'handcast/shard', 'handcast/voidslash', 'linear-ext/electrical', 'linear-extended/cascade']);

const corrPath = at('docs/upgrades/eteru-element-corrections.json');
if (clone) {
  const old = JSON.parse(execFileSync('git', ['-C', clone, 'show', `${BEFORE}:presets/eteru/catalog.json`], { maxBuffer: 1 << 28 })).abilities;
  const now = JSON.parse(readFileSync(at('runtime/ability-matrix/presets/eteru/catalog.json'))).abilities;
  const changed = {};
  for (let i = 0; i < now.length; i++) if (old[i].element !== now[i].element) changed[now[i].id] = [old[i].element, now[i].element];
  writeFileSync(corrPath, JSON.stringify({ from: BEFORE, to: ETERU_PIN, changed }, null, 0) + '\n');
}
const corrections = JSON.parse(readFileSync(corrPath));
if (corrections.to !== ETERU_PIN) throw new Error('eteru-element-corrections.json was read at another pin: re-run with --clone');
const sourceSchool = new Map(JSON.parse(readFileSync(at('runtime/ability-matrix/presets/eteru/catalog.json'))).abilities.map((r) => [r.id, r.school]));

const oathOf = new Map();
for (const [oath, list] of Object.entries(ABILITIES_BY_OATH)) for (const a of list) oathOf.set(a.id, oath);
const kitUse = new Map();
for (const [oath, kit] of Object.entries(KITS)) for (const [cls, slots] of Object.entries(kit)) for (const s of slots) kitUse.set(s.id, [...(kitUse.get(s.id) ?? []), cls]);

// columns: id, name, catalogue, oath, class, shape, element, school, old element/school, reason
const rows = [];
for (const a of Object.values(ABILITY_BY_ID)) {
  const oath = oathOf.get(a.id) ?? OATHS.find((o) => o.element === a.element)?.id ?? null;
  const cross = CROSS_FAMILY.includes(a.id);
  rows.push([a.id, a.name, a.kind === 'mechanic' || a.kind === 'foundry' ? 'matrix/' + a.kind : a.id.split('/')[0], oath, (kitUse.get(a.id) ?? []).join('+') || 'any',
    a.shape, a.element, a.school, null, cross ? 'kept: kit placement predates upstream school; see cross-family list' : null]);
}
for (const o of OATHS) for (const cls of Object.keys(CLASSES ?? { ninja: 1, sorcerer: 1 })) {
  const b = hotbarFor(o.id, cls)?.[0]; if (!b) continue;
  rows.push([`${b.id}@${o.id}`, b.name, 'basic', o.id, cls, b.shape, o.element, o.element, b.element ?? null, 'assigned: a basic attack takes its wielder\'s Oath force and that force\'s primary school']);
}
for (const r of eteruRows()) {
  const a = eteruAbility(r.uid), was = corrections.changed[r.id];
  rows.push([r.uid, r.label, 'eteru', a.oath, 'any', a.shape, a.element, a.school, was ? was[0] : null,
    was ? `upstream correction ${BEFORE}..${ETERU_PIN.slice(0, 7)} (source facet: ${sourceSchool.get(r.id)})` : null]);
}

// ---- checks and counts
const ELEMENTS = OATHS.map((o) => o.element), problems = [];
const count = (list, f) => { const m = {}; for (const r of list) { const k = f(r); m[k] = (m[k] ?? 0) + 1; } return m; };
for (const r of rows) {
  if (!ELEMENTS.includes(r[6])) problems.push(`${r[0]}: element ${r[6]}`);
  if (!ETERU_SCHOOLS.includes(r[7])) problems.push(`${r[0]}: school ${r[7]}`);
  if (ETERU_SCHOOL_ELEMENT[r[7]] !== r[6] && !CROSS_FAMILY.includes(r[0])) problems.push(`${r[0]}: school ${r[7]} outside the ${r[6]} family`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
const eteru = rows.filter((r) => r[2] === 'eteru'), game = rows.filter((r) => r[2] !== 'eteru' && r[2] !== 'basic'), basics = rows.filter((r) => r[2] === 'basic');
const json = { generated: 'tools/audit-ability-elements.mjs', pin: ETERU_PIN, columns: ['id', 'name', 'catalogue', 'oath', 'class', 'shape', 'element', 'school', 'was', 'reason'],
  schoolElement: ETERU_SCHOOL_ELEMENT, crossFamily: CROSS_FAMILY, counts: { total: rows.length, catalogue: game.length, basic: basics.length, eteru: eteru.length,
    bySchool: count(rows, (r) => r[7]), byElement: count(rows, (r) => r[6]), byCatalogue: count(rows, (r) => r[2]) }, rows };
const jsonText = JSON.stringify(json).replace(/\],\[/g, '],\n[') + '\n';

const label = (s) => (s === 'storm' ? 'Lightning (storm)' : s[0].toUpperCase() + s.slice(1));
const bySchoolGame = count(game, (r) => r[7]), bySchoolEteru = count(eteru, (r) => r[7]), byPlay = count(eteruRows().filter((r) => r.playable), (r) => r.school);
const table = (head, lines) => `| ${head.join(' | ')} |\n| ${head.map((h, i) => (i && /^\d|count|casts|playable|total/i.test(h) ? '---:' : '---')).join(' | ')} |\n${lines.map((l) => `| ${l.join(' | ')} |`).join('\n')}\n`;
const changed = eteru.filter((r) => r[8]);
const md = `# Ability elements

Generated by \`node tools/audit-ability-elements.mjs\`. Do not edit by hand; the full table (one row per castable) is
[ability-elements.generated.json](ability-elements.generated.json). Source pin: \`${ETERU_PIN}\`.

Every castable in the game carries two categories:

- **element**: one of the fifteen Oath forces. The simulation reads it: on-hit status, reactions, innate modifiers.
- **school**: one of the Ability Matrix's 23 elements, as upstream names them after its correction commit. The
  spellbook, effect palettes and Matrix catalysts read it.

The helper functions \`elementOf\` / \`schoolOf\` and the 23-school table belong to the ultimates stream
(\`shared/ability-elements.js\`). This audit guarantees the two fields exist on every entry; \`tests/ability-categories.test.mjs\`
fails when one is missing, when a school is not one of the 23, or when a cast has no effect route.

## Counts

${rows.length.toLocaleString('en')} castables: ${game.length} in the game's catalogues (423 source casts and 184 Matrix techniques),
${basics.length} basic attacks (one per Oath and class), and ${eteru.length.toLocaleString('en')} Eteru casts. The thirty Oath Ultimates the
ultimates stream adds in \`shared/ultimates.js\` are not on this branch and are covered by that stream's own test.

## School to Oath force

One table decides the element of any cast from its school. Fifteen schools share a name with an Oath force; the
eight newer ones go to the Oath whose name already carries them.

${table(['School', 'Oath force (element)', 'Oath', 'Catalogue casts', 'Eteru casts', 'Eteru playable', 'Total'], ETERU_SCHOOLS.map((s) => {
    const o = OATHS.find((x) => x.element === ETERU_SCHOOL_ELEMENT[s]);
    return [label(s), ETERU_SCHOOL_ELEMENT[s], `${o.name} (${o.elementLabel})`, bySchoolGame[s] ?? 0, bySchoolEteru[s] ?? 0, byPlay[s] ?? 0, (bySchoolGame[s] ?? 0) + (bySchoolEteru[s] ?? 0)];
  }))}
## What was assigned here, and by what rule

- **Eteru, ${eteru.length.toLocaleString('en')} casts**: upstream gives each a school and no Oath. The element is assigned by the table above;
  the cast's home Oath is the Oath of that element. No Eteru cast lacked a school.
- **Basic attacks, ${basics.length}**: the catalogue leaves their element empty. They take the wielder's Oath force and its primary
  school. (At run time the simulation already resolves them this way; the audit writes it down.)
- **Catalogue casts, ${game.length}**: all already carried both fields. None was changed by this sync: the import at the new
  pin altered no school of an existing cast.

## Upstream's corrections (${changed.length} Eteru casts)

Upstream reviewed all 4,930 casts and moved ${changed.length} to a different school between \`${BEFORE}\` and the pin. Its corrected
value is the truth here. Moves, as old school to new school:

${table(['From', 'To', 'Casts'], Object.entries(count(changed, (r) => `${r[8]}>${r[7]}`)).sort((a, b) => b[1] - a[1]).map(([k, n]) => [...k.split('>').map(label), n]))}
Each of the ${changed.length} is listed with its old value in the JSON (\`was\` column).

## Cross-family casts (${CROSS_FAMILY.length}): kept, and why

Ten catalogue casts sit in an Oath's kit while upstream files them under a school of another family. They keep the
Oath's element in the simulation and upstream's school for presentation. Moving them to the other Oath would change
default kits and drop them from saved loadouts, so they stay. The spellbook lists them under their school.

${table(['Cast', 'Name', 'Oath', 'Element (simulation)', 'School (upstream)'], rows.filter((r) => CROSS_FAMILY.includes(r[0])).map((r) => ['`' + r[0] + '`', r[1], OATH_BY_ID[r[3]].name, r[6], label(r[7])]))}
This is the one place the catalogue departs from the rule "a cast's school belongs to its element's family". The
test pins the list: an eleventh fails it.
`;
let stale = 0;
for (const [p, body] of [['docs/upgrades/ability-elements.generated.json', jsonText], ['docs/upgrades/ABILITY_ELEMENTS.md', md]]) {
  if (check) { if (!existsSync(at(p)) || readFileSync(at(p), 'utf8') !== body) { console.error('stale: ' + p); stale++; } } else writeFileSync(at(p), body);
}
console.log(`${rows.length} castables audited: ${game.length} catalogue, ${basics.length} basic, ${eteru.length} Eteru; ${changed.length} upstream corrections; ${CROSS_FAMILY.length} cross-family kept`);
if (stale) process.exit(1);
