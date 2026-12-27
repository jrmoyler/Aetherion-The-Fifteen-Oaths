// What the player is told when a hero cannot be kept, had to be recovered, or the world behind the game has stopped.
import { h } from '../dom.js';
import { saveHeroFile, saveText } from '../heroFile.js';

const WHY = {
  full: ['This browser’s storage is full, so the game cannot save.', 'Your last good save is still there, but nothing since then is kept. Free some space, or save a copy of your hero to a file now.'],
  blocked: ['This browser is not letting the game store anything.', 'That is usual in private windows. Your hero will be gone when you close this page, unless you save a copy to a file.'],
  unreadable: ['The save on this device is damaged, and there is no room to set it aside.', 'The game will not write over it. Save a copy of your hero to a file so that today’s progress is kept.'],
};

export function createSaveGuard(ui) {
  const { ctx, gs } = ui, bus = ctx.bus;
  const title = h('h2', null, ''), lead = h('p', { class: 'ae-guard__lead' }), rest = h('p'), said = h('p', { class: 'ae-note', role: 'status' }), acts = h('div', { class: 'ae-guard__acts' });
  const win = h('div', { class: 'ae-window ae-guard ae-panel', hidden: true, role: 'alertdialog', 'aria-label': 'Your hero' }, h('div', { class: 'ae-titlebar' }, title), h('div', { class: 'ae-guard__body' }, lead, rest, said, acts));
  ui.registerWindow('guard', { win, onOpen: () => requestAnimationFrame(() => requestAnimationFrame(() => acts.querySelector('button')?.focus({ preventScroll: true }))) });
  const button = (label, fn, kind = '', back = false) => h('button', { class: `ae-btn${kind}`, type: 'button', ...(back && { 'data-nav-back': '' }), onclick: () => { ui.sfx('click'); fn(); } }, label);
  const close = () => ui.closeWindow('guard');
  const copy = () => { const name = saveHeroFile(ctx.net.saves, gs.character); said.textContent = name ? `Saved as ${name} in your downloads.` : 'There is nothing to save yet.'; };
  function fill(head, first, second, ...buttons) { title.textContent = head; win.setAttribute('aria-label', head); lead.textContent = first; rest.textContent = second; said.textContent = ''; acts.replaceChildren(...buttons); }

  const chip = h('button', { class: 'ae-guard-chip', type: 'button', hidden: true }, 'Not saving. Your progress is at risk.');
  chip.onclick = () => { ui.sfx('click'); trouble(ctx.net.saves.failing); ui.openWindow('guard'); };
  (ui.hud.notes ?? ui.hud.el).prepend(chip);

  const waiting = []; // shown one at a time, once the player stands in the world with nothing else open
  function trouble(why) {
    const [first, second] = WHY[why] ?? WHY.blocked;
    fill('Your hero is not being saved', first, second, button('Save a copy to a file', copy, ' ae-btn--primary'), button('Play on without saving', close, '', true));
  }
  function onSave(e) {
    if (e.recovered) {
      const at = e.at > 0 ? new Date(e.at) : null, when = at ? ` from ${at.toDateString() === new Date().toDateString() ? at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : '';
      // The recap says it to a player who picks a story up again; without one it is a passing word, once the loading screen has gone.
      const text = ui.recovered = `Your last save could not be read. You are back at the spare copy${when}.`;
      waiting.push(() => { if (!ctx.resumingStory) ui.toast(text, 'warn', 9000); ui.log(`${text} The damaged one is kept under Settings, Heroes.`); return false; });
    } else if (e.lost) {
      waiting.push(() => { const kept = ctx.net.saves.kept().filter((k) => k.name === gs.character?.name).at(-1);
        fill('This is a new start', `The save of ${gs.character?.name} could not be read, and neither could its spare copy.`, 'The damaged save has not been deleted. It is kept under Settings, Heroes, and you can save it to a file.', button('Begin again', close, ' ae-btn--primary'),
          ...(kept ? [button('Save the damaged copy', () => { saveText('aetherion-damaged-save.txt', ctx.net.saves.keptText(kept.key)); said.textContent = 'The damaged save is in your downloads.'; })] : [])); return true; });
    } else if (e.ok) { if (!chip.hidden) { chip.hidden = true; if (ui.topWindow() === 'guard') close(); ui.toast('Saving works again.', 'good'); } }
    else if (chip.hidden) { chip.hidden = false; waiting.push(() => { if (chip.hidden) return false; trouble(ctx.net.saves.failing); return true; }); }
  }
  bus.on('net:save', onSave);
  if (ctx.net?.saves?.failing) onSave({ ok: false });
  ctx.addUpdate?.(() => { while (waiting.length && gs.inGame && gs.alive && !ui.anyWindow() && !ctx.cinematicActive && !ui.loadingUp?.()) if (waiting.shift()()) ui.openWindow('guard'); }, 61);

  // The simulation runs beside the page. When it dies nothing moves, hits or answers any more, and only a reload brings it back.
  bus.on('net:stopped', ({ back } = {}) => {
    if (back) { if (ui.topWindow() === 'guard') close(); ui.toast('The world is moving again.', 'good'); return; }
    if (!gs.inGame) return;
    const at = ctx.net.saves.of(gs.character).save?.savedAt, ago = at ? Math.max(0, Math.round((ctx.net.serverTime() - at) / 1000)) : null;
    fill('The world has stopped', 'The part of the game that runs the world has stopped answering. This can happen when a device runs short of memory.',
      ago === null ? 'Reload to go back in from your last save.' : `Your hero was saved ${ago < 90 ? 'moments ago' : `${Math.round(ago / 60)} minutes ago`}. Reload and you will stand where you were then.`,
      button('Reload', () => location.reload(), ' ae-btn--primary'), button('Wait a little longer', close, '', true));
    ui.openWindow('guard');
  });
  return { win };
}
