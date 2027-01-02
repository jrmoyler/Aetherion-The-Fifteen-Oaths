// Settings added on top of ui/settings.js: Play (difficulty, sprint, tips) and Accessibility (colours, text size,
// how long messages stay, flashes). Everything is stored with the other preferences; difficulty is stored with the
// hero by the simulation (shared/sim/records.js) because it changes the fight, not the picture.
import { h } from '../dom.js';
import { prefs } from '../prefs.js';
import { RARITY } from '../icons.js';
import { DIFFICULTY } from '@shared/sim/records.js';
import { PALETTES, hexNumber, paletteOf, paletteVars } from './palette.js';

const DIFF_TEXT = {
  story: 'You hit a quarter harder and take two fifths less. For the tale.',
  standard: 'The fight as it was tuned.',
  veteran: 'You hit a tenth softer and take almost twice as much. Rifts pay half again as many shards, style grades pay more, and better gear falls more often.',
};

export function applyAccessibility(ui, base) {
  const { ctx, root } = ui;
  const name = prefs.get('palette') === 'safe' ? 'safe' : 'standard', p = paletteOf(name);
  const rarity = name === 'safe' ? p.rarity : base;
  for (const [k, v] of Object.entries({ ...paletteVars(name), ...Object.fromEntries(Object.entries(rarity).map(([r, c]) => [`--rar-${r}`, c])) })) root.style.setProperty(k, v);
  for (const [k, c] of Object.entries(rarity)) if (RARITY[k]) RARITY[k].color = c; // icons, tooltips and loot cards read this table when they draw
  const size = Number(prefs.get('textSize')) || 1;
  root.classList.toggle('ae-text-l', size > 1.05 && size < 1.25); root.classList.toggle('ae-text-xl', size >= 1.25);
  const flash = Math.max(0, Math.min(1, Number(prefs.get('flash') ?? 1)));
  root.style.setProperty('--ae-flash', String(flash));
  ctx.flashScale = flash;
  ctx.palette = { name, telegraph: hexNumber(p.telegraph), telegraphEdge: hexNumber(p.telegraphEdge), ally: hexNumber(p.ally), foe: hexNumber(p.foe), css: p };
  ctx.bus.emit('palette:changed', ctx.palette);
}

export function createSettingsExtra(ui, { coach }) {
  const { ctx, gs } = ui, S = ui.settings;
  const base = Object.fromEntries(Object.entries(RARITY).map(([k, v]) => [k, v.color]));
  const apply = () => applyAccessibility(ui, base);
  apply();
  prefs.subscribe((k) => { if (['palette', 'textSize', 'flash'].includes(k)) apply(); });
  if (!S?.body) return { apply };

  const seg = (label, key, options, onPick) => {
    const el = h('div', { class: 'ae-seg', role: 'group', 'aria-label': label }, options.map(([value, text]) => {
      const b = h('button', { type: 'button', 'data-v': String(value) }, text);
      b.onclick = () => { ui.sfx('click'); onPick ? onPick(value) : prefs.set(key, value); paint(); };
      return b;
    }));
    const paint = (cur = prefs.get(key)) => el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(cur) ? 'true' : 'false'));
    paint();
    return { row: S.row(label, el, h('span')), paint };
  };

  // ---- Play
  const diffNote = h('p', { class: 'ae-note', role: 'status' });
  const current = () => gs.you?.records?.diff ?? 'standard';
  const diff = seg('Difficulty', null, Object.values(DIFFICULTY).map((d) => [d.id, d.label]), (value) => {
    if (!gs.inGame) { diffNote.textContent = 'Difficulty belongs to a hero. Choose it from the Menu once you are in the world.'; return; }
    if (ctx.net?.send?.({ t: 'records', op: 'difficulty', value }) === false) diffNote.textContent = 'The realm did not answer. Try again in a moment.';
    else diffNote.textContent = `${DIFFICULTY[value].label}: ${DIFF_TEXT[value]} It cannot change in the middle of a fight.`;
  });
  const paintDiff = () => { diff.paint(current()); if (!diffNote.textContent || gs.inGame) diffNote.textContent ||= `${DIFFICULTY[current()].label}: ${DIFF_TEXT[current()]}`; };
  ctx.bus.on('net:you', () => queueMicrotask(() => { diff.paint(current()); }));
  // Held by the hero's save, like difficulty: the realm decides who is offered help, online and alone.
  const help = seg('Help when stuck', null, [['on', 'On'], ['off', 'Off']], (value) => { if (gs.inGame) ctx.net?.send?.({ t: 'rescue', op: 'help', on: value === 'on' }); });
  const paintHelp = () => help.paint(gs.you?.rescue?.help === false ? 'off' : 'on');
  ctx.bus.on('net:you', () => queueMicrotask(paintHelp));
  const tips = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, 'Show every tip again');
  tips.onclick = () => { ui.sfx('click'); coach?.reset(); tips.textContent = 'Tips will return as you play'; };
  const play = S.sec('Play',
    diff.row, diffNote,
    S.toggle('sprintToggle', 'Sprint: press once (off: hold)'),
    S.toggle('oathLook', 'Keep my Oath look'),
    h('p', { class: 'ae-note' }, 'On: armour you wear shows as trim on your Oath’s own clothes. Off: you wear every piece as it was made.'),
    S.toggle('coach', 'Tips while playing'),
    help.row,
    h('p', { class: 'ae-note' }, 'On: after the same fall three times you get a hint, and after five a free ward for that fight, yours to refuse. It belongs to the hero you are playing.'),
    S.toggle('board', 'The day’s board'),
    seg('Companion remarks', 'remarks', [['on', 'On'], ['rare', 'Rare'], ['off', 'Off']]).row,
    S.toggle('remarkVoice', 'Companion murmur under the words'),
    h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, tips));

  // ---- Accessibility
  const swatches = h('div', { class: 'ae-note', style: { display: 'flex', flexWrap: 'wrap', gap: '4px 12px' } });
  const paintSwatches = () => swatches.replaceChildren(...Object.entries(RARITY).map(([k, r]) => h('span', { style: { color: `var(--rar-${k})` } }, `◆ ${r.label}`)), h('span', { style: { color: 'var(--telegraph)' } }, '▲ Danger on the ground'));
  const palette = seg('Colours', 'palette', Object.entries(PALETTES).map(([id, p]) => [id, p.label]), (v) => { prefs.set('palette', v); paintSwatches(); });
  paintSwatches();
  const access = S.sec('Accessibility',
    palette.row, swatches,
    seg('Text size', 'textSize', [[1, 'Standard'], [1.15, 'Large'], [1.3, 'Largest']]).row,
    S.slider('toastTime', 'Messages stay', 0.6, 3, 0.1, (v) => `${v.toFixed(1)}×`),
    S.slider('flash', 'Screen flashes', 0, 1, 0.05, (v) => `${Math.round(v * 100)}`),
    S.toggle('devOverlay', 'Performance overlay (F3)'),
    h('p', { class: 'ae-note' }, 'Impact shake is under Controls. Reduce motion, under Display, also stills the camera and the interface.'));
  S.body.prepend(play, access);
  S.extra.push(paintDiff, paintHelp);
  return { apply };
}
