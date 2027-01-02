// The window shared by the Covenant, Craft, Camp, Path, Home and Trades screens: one title bar, one row of tabs, and a body that can be drawn
// again on every word from the realm without losing the reader's place or the key they were about to press.
import { h } from '../dom.js';
import { ICONS } from '../icons.js';

export const PAGES = [['covenant', 'Covenant', 'O'], ['wilds', 'Craft', 'L'], ['camp', 'Camp', 'H'], ['path', 'Path', 'Y'], ['beasts', 'Beasts', ','], ['elements', 'Elements', null], ['home', 'Home', null], ['trades', 'Trades', null]];

export function createFrame(ui, id, title) {
  const close = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close', html: ICONS.close });
  close.onclick = () => ui.closeWindow(id);
  const tabs = h('nav', { class: 'ae-ow__tabs', 'aria-label': 'Life in the realms' }, ...PAGES.map(([page, label, key]) => {
    const b = h('button', { type: 'button', class: 'ae-ow__tab', 'data-action': page, 'aria-current': page === id ? 'page' : null }, h('span', null, label), key ? h('kbd', null, key) : null);
    b.onclick = () => { if (page !== id) { ui.sfx('click'); ui.openWindow(page); } };
    return b;
  }));
  // With large letters the row can still be wider than the window: then it slides, and the tab you are on is brought into it. Seen here
  // both when the window opens and when a phone is turned.
  const here = tabs.querySelector('[aria-current]');
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (here && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = here.offsetLeft - (tabs.clientWidth - here.offsetWidth) / 2; }).observe(tabs);
  const said = h('p', { class: 'ae-ow__said', role: 'status', 'aria-live': 'polite' });
  const body = h('div', { class: 'ae-ow__body' });
  const win = h('div', { class: `ae-window ae-panel ae-ow ae-ow--${id}`, hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'ae-titlebar' }, h('h2', null, title), tabs, close), body, said);
  let hush = 0;
  return {
    win, body,
    /** Columns of nodes. Controls carry data-key; scrolling panes carry data-pane. */
    draw(...columns) {
      const focus = body.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      const at = new Map([...win.querySelectorAll('[data-pane]')].map((el) => [el.dataset.pane, el.scrollTop])), outer = body.scrollTop;
      body.replaceChildren(...columns);
      for (const el of win.querySelectorAll('[data-pane]')) if (at.has(el.dataset.pane)) el.scrollTop = at.get(el.dataset.pane);
      body.scrollTop = outer;
      if (focus) { const el = [...body.querySelectorAll('[data-key]')].find((k) => k.dataset.key === focus); if (el && !el.disabled) el.focus({ preventScroll: true }); else { win.tabIndex = -1; win.focus({ preventScroll: true }); } }
    },
    /** What the realm answered, kept in the window because toasts stand behind it. */
    say(text) { said.textContent = text; said.classList.add('is-on'); clearTimeout(hush); hush = setTimeout(() => said.classList.remove('is-on'), 6000); },
  };
}

export const meter = (share, { label, tone = 'gold', marks = [] } = {}) => h('div', { class: `ae-ow-meter is-${tone}`, role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(share * 100)) },
  h('i', { style: { width: `${(share * 100).toFixed(1)}%` } }), ...marks.map((m) => h('b', { style: { left: `${m * 100}%` } })));
export const section = (title, ...children) => h('section', { class: 'ae-ow-sec' }, title ? h('h3', null, title) : null, ...children);
export const pane = (name, cls, ...children) => h('div', { class: `ae-ow__pane ae-scroll ${cls ?? ''}`, 'data-pane': name }, ...children);
export function act(ui, key, label, fn, { primary = false, disabled = false, title = null, cls = '' } = {}) {
  const b = h('button', { type: 'button', class: `ae-ow-btn${primary ? ' is-primary' : ''} ${cls}`, 'data-key': key, disabled, title }, label);
  b.onclick = () => { ui.sfx('click'); fn(b); };
  return b;
}
