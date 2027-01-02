// Everything that ties the windows, keys and devices together and does not need to be in the title bundle:
// key rebinding, the Records window, the coach, world-event markers, Play and Accessibility settings, the
// performance overlay and the words that name a control on the device in hand. ui/index.js loads it once.
import './connect.css';
import { prefs } from '../prefs.js';
import { bindingSVG } from '../gamepad.js';
import { ACHIEVEMENT_BY_ID } from '@shared/sim/records.js';
import { createKeybinds } from './keybinds.js';
import { createKeybindsPanel } from './keybindsPanel.js';
import { createRecordsScreen } from './recordsScreen.js';
import { createEvents } from './events.js';
import { createCoach } from './coach.js';
import { createSettingsExtra } from './settingsExtra.js';
import { createShell } from './shell.js';
import { createRescue } from './rescue.js';
import { createHeroesPanel } from './heroesPanel.js';
import { createSaveGuard } from './saveGuard.js';
import { fmtTime } from './recordsView.js';

const WINDOW_LABEL = { quest: 'Journal', map: 'World map', inventory: 'Character', mastery: 'Oath Mastery', records: 'Records', spellbook: 'Spellbook', covenant: 'Covenant', wilds: 'Craft', camp: 'Camp', path: 'Path', beasts: 'Beasts' };
const TOUCH = { forward: 'the left thumb', slot0: 'The attack button', slot1: 'the first technique button', slot2: 'the second technique button', slot3: 'the third technique button', slot4: 'the fourth technique button',
  slot5: 'the signature button', ult: 'The charge ring', dodge: 'Dodge', jump: 'Jump', sprint: 'Pushing the stick to its edge', potion: 'Tapping the draught beside your techniques', ether: 'Tapping the ether beside your techniques', target: 'Target', interact: 'Interact', map: 'Tap Map', inventory: 'Tap More, then Gear', menu: 'Tap More, then Menu' };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function mount(ui) {
  const { ctx, gs } = ui, input = ctx.input;
  let storage = null; try { storage = localStorage; } catch { /* private browsing */ }
  const keybinds = createKeybinds(input.BINDINGS, storage);
  ui.keybinds = keybinds;

  // ---- the name of a control on the device in hand
  const device = () => { const d = ui.controls.device(); return d === 'gamepad' ? 'pad' : d; };
  const padName = (action) => ui.controls.name(action, 'gamepad');
  const has = (action) => (device() === 'touch' ? action in TOUCH || action in WINDOW_LABEL : device() === 'pad' ? !!padName(action) || action in WINDOW_LABEL : !!keybinds.table[action]?.length);
  const controlName = (action) => {
    const d = device();
    if (d === 'kbm') return keybinds.label(action) || null;
    if (d === 'pad') return padName(action) ?? (WINDOW_LABEL[action] ? `${ui.controls.button('START')}, then ${WINDOW_LABEL[action]},` : null);
    return TOUCH[action] ?? (WINDOW_LABEL[action] ? `Tap More, Menu, then ${WINDOW_LABEL[action]}` : null);
  };
  ui.controlName = controlName;
  /** "Press K to spend shards", worded for the device. */
  ui.hint = (action, what) => {
    const name = controlName(action);
    if (!name) return null;
    return device() === 'touch' ? `${cap(name)} to ${what}`.replace(',, ', ', ') : `Press ${name} to ${what}`.replace(', to', ' to');
  };
  ui.welcomeLine = () => {
    const who = `Welcome to Aetherion, ${gs.character?.name ?? 'wayfarer'}.`;
    if (device() === 'touch') return `${who} Tap More, then Menu to find the journal, map, character, mastery, records and covenant.`;
    if (device() === 'pad') return `${who} ${ui.controls.button('START')} opens the Menu, which lists every window and lets you change buttons.`;
    const k = (a) => keybinds.label(a) || '—';
    return `${who} ${k('quest')} journal · ${k('map')} map · ${k('inventory')} character · ${k('covenant')} covenant · ${k('mastery')} mastery · ${k('records')} records. ${k('menu')} opens the Menu, which lists every window and every key.`;
  };

  // ---- keys printed on the HUD follow the bindings
  function relabel() {
    for (const el of ui.root.querySelectorAll('[data-action]')) {
      const action = el.dataset.action, key = ui.controls.name(action), pad = ui.controls.device() === 'gamepad';
      const mark = el.querySelector(':scope > kbd, :scope > .key');
      if (mark) { // a pad shows its glyphs on the dock; the hotbar has its own (gamepad.js)
        const bind = pad && mark.matches('kbd') ? input.padBindings?.[action] : null, sig = bind ? `${bind}|${ui.controls.style()}` : key ?? '';
        if (mark._sig !== sig) { mark._sig = sig; if (bind) mark.innerHTML = bindingSVG(bind, ui.controls.style()); else mark.textContent = key ?? ''; }
        if (mark.matches('kbd')) mark.hidden = !sig;
      }
      if (el.dataset.name) { el.title = key ? `${el.dataset.name} (${key})` : el.dataset.name; el.setAttribute('aria-label', key ? `${el.dataset.name}, ${pad ? 'button' : 'key'} ${key}` : el.dataset.name); }
    }
  }
  keybinds.onChange(relabel);
  for (const on of ['input:device', 'input:pad', 'input:bindings']) ctx.bus.on(on, relabel);
  prefs.subscribe((k) => { if (k === 'padGlyphs') relabel(); });
  ui.on('hotbar', () => queueMicrotask(relabel));
  ctx.bus.on('combat:hotbar', () => setTimeout(relabel, 0));
  ctx.bus.on('game:start', () => setTimeout(relabel, 0));
  relabel();

  // ---- windows
  const records = createRecordsScreen(ui);
  ui.registerWindow('records', { win: records.win, onOpen: records.onOpen });

  // ---- settings
  const coachBox = {};
  if (ui.settings?.keys) createKeybindsPanel(ui, keybinds, ui.settings.keys);
  const events = createEvents(ui);
  const coach = createCoach(ui, { controlName, has });
  coachBox.coach = coach;
  createSettingsExtra(ui, { coach });
  createRescue(ui); // hints, the one offer and the comeback line for a stuck hero
  if (ui.settings?.body) createHeroesPanel(ui);
  createSaveGuard(ui);
  const shell = createShell(ui, { device, controlName });
  ui.settings?.drawHub?.();

  // ---- sprint: hold, or press once (it lets go when you stop)
  let latch = false, still = 0;
  const setLatch = (on) => { latch = on; try { input.setVirtualSprint(on); } catch { /* ignore */ } };
  // the stowed weapon comes to hand (shared/sim/armory.js swapWeapons); the simulation answers a refusal itself
  ctx.bus.on('input:action', (a) => { if (a === 'swap' && gs.inGame && gs.alive && !ui.anyWindow()) ctx.net.send({ t: 'swap' }); });
  ctx.bus.on('input:action', (a) => { if (a === 'sprint' && prefs.get('sprintToggle') && device() === 'kbm' && gs.inGame) setLatch(!latch); });
  prefs.subscribe((k, v) => { if (k === 'sprintToggle' && !v && latch) setLatch(false); });
  ctx.addUpdate?.((dt) => {
    if (!latch) return;
    const st = input.state;
    if (st.moveX || st.moveY) { still = 0; return; }
    still += dt; if (still > 0.4) { still = 0; setLatch(false); }
  }, 62);

  // ---- a request the world refused never fails in silence
  let refusedAt = 0;
  ctx.bus.on('net:refused', ({ t, why }) => {
    if (!gs.inGame || performance.now() - refusedAt < 1500) return;
    refusedAt = performance.now();
    ui.toast(why === 'paused' ? 'The world stands still while this window is open. Close it to do that.' : `Not connected to the world, so that did not go through (${t}).`, 'warn');
  });

  // ---- records as they are set
  ctx.bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (e?.type !== 'record') return;
    const open = ui.hint('records', 'see your records') ?? '';
    if (e.kind === 'boss') {
      ui.notify?.celebrate({ kind: 'quest', kicker: e.best && e.prev ? 'New best' : e.n > 1 ? 'Boss felled again' : 'Boss felled', title: e.name ?? 'Boss',
        sub: `${fmtTime(e.ms)}${e.best && e.prev ? ` · ${fmtTime(e.prev - e.ms)} faster` : !e.best && e.prev ? ` · best ${fmtTime(e.prev)}` : ''}${e.helped ? ' · with a ward, not recorded' : ''}${e.noHit ? ' · untouched' : ''}${e.rank ? ` · Style ${e.rank}` : ''}`, sound: e.best ? 'levelup' : 'questDone' });
      ui.log(`${e.name ?? 'Boss'} felled in ${fmtTime(e.ms)}${e.best ? ' — a new best' : ''}${e.rank ? `, style ${e.rank}${e.gold || e.xp || e.shards ? ` (${[e.gold && `+${e.gold} gold`, e.xp && `+${e.xp} XP`, e.shards && `+${e.shards} Weave Shards`].filter(Boolean).join(', ')})` : ''}` : ''}. ${open}`);
    } else if (e.kind === 'rift') {
      ui.log(`Tier ${e.key} rift sealed in ${fmtTime(e.ms)}${e.best && e.prev ? ` — ${fmtTime(e.prev - e.ms)} faster than your best` : e.best ? ' — your first time on record' : ''}. ${open}`);
    } else if (e.kind === 'streak') {
      ui.toast(`${e.n} foes without falling${e.shards ? ` · +${e.shards} Weave Shard${e.shards > 1 ? 's' : ''}` : ''}`, 'good');
    } else if (e.kind === 'achievement') {
      const a = ACHIEVEMENT_BY_ID[e.key];
      ui.notify?.celebrate({ kind: 'quest', kicker: 'Feat earned', title: e.name ?? a?.name ?? 'Feat', sub: `${a?.text ?? ''}${e.shards ? ` +${e.shards} Weave Shards` : ''}`, sound: 'questDone' });
      ui.log(`Feat earned: ${e.name ?? a?.name}. ${open}`);
    }
  });

  return { keybinds, records, events, coach, shell, device, controlName, relabel };
}
