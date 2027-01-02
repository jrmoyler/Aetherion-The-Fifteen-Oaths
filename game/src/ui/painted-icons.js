// Every painted picture of the interface, cut from sheets whose cells carry a 4 px repeated margin: a tile can be drawn at
// any size without a neighbour's edge in it. The sheets hold at least one pixel per device pixel at DPR 2
// (game/qa/art-density.mjs measures it). Pictures belong to an identity, never to a hotbar position.
//
// worldTileHTML(kind, id, size) draws the stock, stations, ranks and verbs of the open world:
//   material  timber fibre herb stone ore meat hide bone leather ingot crystal ember feather clay resin salt water cloth
//             seed scrap kelp reed reagent disc blank paper pigment glass gear bearing parcel; food and kits forage-mix
//             roast dried-meat broth stew feast salve whet-kit seed-bundle camp-kit; raw-1..raw-15 (each realm's stock) and
//             res-1..res-15 (its crate, marked with the covenant's crest)
//   station   camp fire shelter rack bench foundry storage shrine
//   rank      oathbreaker suspect questioned initiate oathsworn adept steward exemplar; standing-low standing-even
//             standing-high, or a standing tier id (reviled distrusted wary stranger welcome honoured cherished);
//             accord trial suspicion
//   verb      hunting gathering crafting rest cook trade build learn mine sneak
// Common synonyms (wood, campfire, workbench, hunt...) are in ALIAS. An unknown id draws the default of its kind.
import { KILN_CELLS, COMBO_IDS } from './kiln-cells.js';
import { ABILITY_SHEETS } from './ability-cells.js';
import { WORLD_CELLS, WORLD_ROWS } from './world-cells.js';
const base = import.meta.env?.BASE_URL ?? '/';
const PAD = 4, ICON_COLUMNS = 8;
export const EQUIPMENT_ATLAS = `${base}ui/equipment-atlas.webp`;
export const oathIndex = id => Math.max(0, Math.min(14, (Number(String(id).split('-')[1]) || 9) - 1));
/** { oath, cell, columns, rows } of each technique's picture in assets/icons/<oath>.webp. */
export const ABILITY_TILES = Object.fromEntries(Object.entries(ABILITY_SHEETS).flatMap(([oath, ids]) => ids.map((id, cell) => [id, { oath, cell, columns: ICON_COLUMNS, rows: Math.ceil(ids.length / ICON_COLUMNS) }])));
export const abilitySheet = oath => `${base}assets/icons/${oath}.webp`;
const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct = v => `${+v.toFixed(4)}%`;
/** Percentages that show one padded cell: `view` px of picture inside a cell of view + 2 PAD. */
function cellGeometry(index, columns, rows, view) {
  const cell = view + 2 * PAD, at = (n, count) => pct((n * cell + PAD) / (count * cell - view) * 100);
  return {
    size: `${pct(columns * cell / view * 100)} ${pct(rows * cell / view * 100)}`,
    position: `${at(index % columns, columns)} ${at(Math.floor(index / columns), rows)}`,
  };
}
function cellCSS(index, columns, rows, view) {
  const { size, position } = cellGeometry(index, columns, rows, view);
  return `background-size:${size};background-position:${position}`;
}
export function tileHTML(index, label = '', atlas = EQUIPMENT_ATLAS, columns = 5, rows = 8, view = 192, ground = '#14161b') {
  return `<span class="ae-painted-icon" role="img" aria-label="${escape(label)}" style="display:block;width:100%;height:100%;background-color:${ground};background-image:url('${atlas}');background-repeat:no-repeat;${cellCSS(index, columns, rows, view)}"></span>`;
}
export function contactIcons(hit) {
  if (hit?.type !== 'hit') return '';
  const parts = [];
  if (hit.catalyst) parts.push(kilnIcon('catalyst/' + hit.catalyst));
  if (hit.mutation) parts.push(kilnIcon('mutation/' + hit.mutation));
  if (!hit.tag && !hit.catalyst && !hit.mutation && typeof hit.rx === 'string') {
    const combo = COMBO_IDS.get(hit.rx.split(' · ').at(-1));
    if (combo) parts.push(kilnIcon(combo));
  }
  return parts.join('');
}
// These moves came after the artwork (the patron, the marshal, two of the older bosses): each borrows the picture of the move it is most like.
const LIKE = new Map(Object.entries({
  cane: 'writ', 'prompt-cards': 'paper-cuts', 'painted-flats': 'fold-plus', limelight: 'lens-sweep', footlights: 'halo', 'stage-left': 'phase-step', likenesses: 'refraction', curtain: 'folding-sweep', bow: 'recess',
  staff: 'piston', 'near-gate': 'tick', 'far-gate': 'tock', 'staff-stop': 'gavel', 'quick-march': 'shoulder-check', 'convoy-through': 'force-lane', 'two-convoys': 'deploy-sentries', 'minute-marks': 'quarter-hour',
  'ground-survey': 'aftershock', 'set-barriers': 'rime-wall',
}).map(([move, like]) => ['enemy/' + move, like]));
export function kilnIcon(id, label) {
  if (typeof id === 'string' && /^eteru\/[1-9]\d{0,3}$/.test(id)) {
    const n = Number(id.slice(6)) - 1;
    if (n >= 4930) return '';
    const page = Math.floor(n / 64), count = Math.min(64, 4930 - page * 64);
    return tileHTML(n % 64, label || id, base + 'ui/kiln/eteru-' + page + '.webp', 8, Math.ceil(count / 8), 128, 'transparent');
  }
  const cell = KILN_CELLS.get(id) ?? KILN_CELLS.get('enemy/' + LIKE.get(id));
  if (!cell) return '';
  const [sheet, index, columns, rows, name] = cell;
  return tileHTML(index, label || name, base + 'ui/kiln/' + sheet + '.webp', columns, rows, 128, 'transparent');
}
export function abilityIcon(ability, cls = 'ninja') {
  if (ability?.kind === 'basic' && ability.wclass) {
    const weapon = kilnIcon('weapon/' + ability.wclass, ability.name);
    if (weapon) return weapon;
  }
  const custom = kilnIcon(ability?.id, ability?.name);
  if (custom) return custom;
  const tile = ABILITY_TILES[ability?.id];
  if (!tile) return tileHTML(cls === 'sorcerer' ? 16 : 15, ability?.name || 'Basic attack');
  // The accent stands in for the picture while its covenant's sheet arrives.
  const ground = /^#[\da-f]{6}$/i.test(ability.accent) ? `color-mix(in srgb,${ability.accent} 28%,#0b0e14)` : '#14161b';
  return tileHTML(tile.cell, ability.name, abilitySheet(tile.oath), tile.columns, tile.rows, 256, ground);
}
const RAW = ['scrap', 'salt', 'ore', 'kelp', 'crystal', 'reed', 'seed', 'reagent', 'disc', 'blank', 'paper', 'pigment', 'glass', 'gear', 'bearing'];
const ALIAS = {
  material: { wood: 'timber', log: 'timber', fiber: 'fibre', herbs: 'herb', rock: 'stone', metal: 'ingot', 'raw-meat': 'meat', food: 'roast', fur: 'hide', vein: 'crystal', raw: 'crystal', cord: 'fibre',
    ...Object.fromEntries(RAW.flatMap((id, i) => [[`raw-${i + 1}`, id], [`res-${i + 1}`, `crate-${i + 1}`]])) },
  station: { lanterns: 'fire', banner: 'camp', trophy: 'storage', campfire: 'fire', tent: 'camp', 'drying-rack': 'rack', workbench: 'bench', forge: 'foundry', chest: 'storage', stash: 'storage' },
  rank: { reviled: 'standing-low', distrusted: 'standing-low', wary: 'standing-low', stranger: 'standing-even', welcome: 'standing-high', honoured: 'standing-high', cherished: 'standing-high' },
  verb: { hunt: 'hunting', gather: 'gathering', forage: 'gathering', craft: 'crafting', cooking: 'cook', sleep: 'rest', trading: 'trade', teach: 'learn' },
};
const KINDS = { materials: 'material', node: 'material', structure: 'station', structures: 'station', stations: 'station', ranks: 'rank', standing: 'rank', verbs: 'verb', skill: 'verb' };
const FALLBACK = { material: 'parcel', station: 'camp', rank: 'initiate', verb: 'gathering' };
/** A painted tile as an HTML string. `size` is CSS px (number) or any CSS length; leave it out to fill the parent. */
export function worldTileHTML(kind, id, size, label = '') {
  const group = KINDS[kind] ?? (Object.hasOwn(WORLD_CELLS, kind) ? kind : 'material'), cells = WORLD_CELLS[group], key = String(id ?? '');
  const alias = Object.hasOwn(ALIAS[group], key) ? ALIAS[group][key] : key, cell = Object.hasOwn(cells, alias) ? cells[alias] : cells[FALLBACK[group]];
  const canonical = Object.hasOwn(cells, alias) ? alias : FALLBACK[group];
  const html = kilnIcon(group + '/' + canonical, label || key.replace(/-/g, ' ')) || tileHTML(cell, label || key.replace(/-/g, ' '), `${base}ui/world-tiles.webp`, 10, WORLD_ROWS);
  if (size == null) return html;
  const length = typeof size === 'number' ? `${size}px` : escape(size);
  return html.replace('width:100%;height:100%', `flex:none;width:${length};height:${length}`);
}
export function equipmentTile(name = '', type = '') {
  const value = `${type} ${name}`.toLowerCase();
  if (/mana|ether|blue.*potion/.test(value)) return 25;
  if (/potion|heal|elixir|draught|salve/.test(value)) return 24;
  if (/staff|wand/.test(value)) return 16;
  if (/tome|book|focus/.test(value)) return 17;
  if (/helm|head|hood/.test(value)) return 19;
  if (/glove|gauntlet|hand/.test(value)) return 20;
  if (/boot|feet|leg/.test(value)) return 21;
  if (/ring/.test(value)) return 22;
  if (/amulet|pendant|neck/.test(value)) return 23;
  if (/armor|armour|chest|robe/.test(value)) return 18;
  if (/shield/.test(value)) return 38;
  if (/sword|blade|dagger|weapon/.test(value)) return 15;
  if (/coin|gold|currency/.test(value)) return 26;
  if (/key/.test(value)) return 39;
  if (/scroll|quest/.test(value)) return 31;
  return 29;
}

// Frame layers share the atlas math with the icons. Define them once on the UI
// root so the independently mounted HUD, touch controls and ultimate can use them.
export function installKilnFrames(root) {
  // Production CSS lives in assets/. A relative URL inside a custom
  // property resolves against the consuming stylesheet in some browsers.
  const url = new URL(base + 'ui/kiln/frame.webp', document.baseURI).href;
  for (const [id, [sheet, index, columns, rows]] of KILN_CELLS) {
    if (sheet !== 'frame') continue;
    const { size, position } = cellGeometry(index, columns, rows, 128);
    root.style.setProperty('--kiln-' + id.slice(6),
      `url("${url}") ${position} / ${size} no-repeat`);
  }
}
