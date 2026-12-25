// The shared world you are in: a chip in the HUD with its join code, and a window with the code to copy,
// who is here and a way to party up. Hidden in the local story. State: ctx.net.world, bus net:world.
import { h } from '../dom.js';
import { ICONS } from '../icons.js';
import { OATH_BY_ID } from '@shared/oaths.js';

async function copyText(text, field) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* no permission, or not a secure page */ }
  field.focus(); field.select();
  try { return document.execCommand('copy'); } catch { return false; }
}

export function createWorldPanel(env) {
  const { ui, ctx } = env;
  const chipCode = h('b', null, ''), chipCount = h('span', { class: 'ae-num' }, '');
  const chip = h('button', { class: 'ae-worldchip', type: 'button', hidden: true, 'aria-haspopup': 'dialog' }, h('small', null, 'World'), chipCode, chipCount);
  const name = h('h2', { id: 'ae-world-name' }, 'Shared world');
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close', html: ICONS.close });
  const code = h('input', { class: 'ae-world__code', type: 'text', readonly: true, 'aria-label': 'Join code' });
  const copy = h('button', { class: 'ae-btn ae-btn--primary', type: 'button' }, 'Copy code');
  const said = h('p', { class: 'ae-world__said', role: 'status', 'aria-live': 'polite' });
  const share = h('div', { class: 'ae-world__share' }, code, copy);
  const about = h('p', { class: 'ae-world__about' });
  const count = h('h3', null, '');
  const list = h('ul', { class: 'ae-world__list' });
  const win = h('div', { class: 'ae-window ae-world ae-panel', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ae-world-name' },
    h('div', { class: 'ae-titlebar' }, name, close),
    h('div', { class: 'ae-world__body ae-scroll' }, share, said, about, count, list,
      h('p', { class: 'ae-world__about' }, 'Each of you keeps your own place in the story. Heroes of the same Oath walk the same roads, and a party shares its fights.')));

  function render() {
    const w = ctx.net?.world ?? null;
    chip.hidden = !w;
    ui.root.classList.toggle('has-world', !!w);
    if (!w) { if (!win.hidden) ui.closeWindow('world'); return; }
    const here = `${w.players.length}/${w.cap}`;
    chipCode.textContent = w.code ?? 'Open'; chipCount.textContent = here;
    chip.setAttribute('aria-label', `${w.name}, ${here} players${w.code ? `, code ${w.code}` : ''}. Open world details`);
    name.textContent = w.name;
    share.hidden = !w.code; code.value = w.code ?? '';
    about.textContent = w.code ? 'Friends enter this world with the code. It is kept for you when everyone leaves.' : 'Anyone can wander into this world. To play only with friends, host a world from the title screen.';
    count.textContent = `Here now · ${here}`;
    const party = new Set((env.social()?.party?.members ?? []).map((m) => m.id));
    const held = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    list.replaceChildren(...w.players.map((p) => {
      const me = p.id === env.selfId();
      const invite = !me && !p.away && !party.has(p.id) && h('button', { class: 'ae-btn', type: 'button', 'data-id': p.id, 'aria-label': `Invite ${p.name} to your party` }, 'Invite');
      if (invite) invite.addEventListener('click', () => { ui.sfx('click'); env.send({ t: 'party', op: 'invite', target: p.id }); invite.disabled = true; invite.textContent = 'Invited'; });
      return h('li', { class: p.away ? 'is-away' : '' }, h('div', null, h('b', null, p.name), h('small', null, OATH_BY_ID[p.oath]?.[p.cls]?.title ?? '')),
        invite || h('span', null, me ? 'You' : p.away ? 'Away' : 'In your party'));
    }));
    if (held) [...list.querySelectorAll('button')].find((b) => b.dataset.id === held)?.focus();
  }

  chip.addEventListener('click', () => ui.openWindow('world'));
  close.addEventListener('click', () => ui.closeWindow('world'));
  code.addEventListener('focus', () => code.select());
  copy.addEventListener('click', async () => {
    ui.sfx('click');
    said.textContent = await copyText(code.value, code) ? 'Code copied. Send it to your friends.' : 'Copying is blocked here. The code is selected, so you can copy it yourself.';
  });
  env.bus.on('net:world', render);
  env.bus.on('social:change', (c) => { if (c?.what === 'party' || c?.what === 'welcome') render(); });
  return { chip, win, render, onOpen: () => { said.textContent = ''; render(); } };
}
