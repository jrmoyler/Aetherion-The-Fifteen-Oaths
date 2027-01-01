// How every button in the game answers a press: it sinks to 0.92 and darkens at once, and on release springs to 1.05 and
// back in 0.15 s, with one short click. One set of listeners on the window, so a button needs nothing of its own. It only
// watches: it never cancels, delays or captures a pointer. The sink is the individual `scale` property (objects.css), which
// multiplies with whatever transform already places the button.
import { prefersReducedMotion } from './dom.js';

const BUTTON = 'button, [role="button"], summary, a[href]';
const SPRING_MS = 150, SPRING = [{ scale: .92 }, { scale: 1.05, offset: .45 }, { scale: 1 }];

/** What sounds on this press. Held combat keys speak for themselves; a finger may be starting to scroll a window's list. */
export function soundOf({ held = false, touch = false, inWindow = false } = {}) { return held ? 'none' : touch && inWindow ? 'click' : 'down'; }
/** Did the finger let go inside the button as it stood before it shrank? */
export const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
/** One click per press: `sfx('click')` from a handler is dropped while the press that caused it has already sounded. */
export function createClickGate(play) {
  let muted = false;
  return {
    sfx(name) { if (name === 'click' && muted) return; play(name); },
    press() { play('click'); },
    mute(on) { muted = on; },
    get muted() { return muted; },
  };
}

export function createPress(gate, { root = window } = {}) {
  const live = new Map(); // pointerId (or 'key') -> { el, rect, sounded }
  const off = [], on = (t, fn) => { root.addEventListener(t, fn, true); off.push(() => root.removeEventListener(t, fn, true)); };
  const find = (t) => { const el = t?.closest?.(BUTTON); return el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.hasAttribute('data-no-press') ? el : null; };
  let last = null; // the press a click may follow

  function sink(el) {
    // A button centred by a translate shrinks about the middle of where it is drawn, not of where it would be.
    const m = /^matrix\(1, 0, 0, 1, (-?[\d.]+), (-?[\d.]+)\)$/.exec(getComputedStyle(el).transform);
    if (m && (+m[1] || +m[2])) el.style.transformOrigin = `calc(50% + ${m[1]}px) calc(50% + ${m[2]}px)`;
    el.classList.add('is-pressed');
  }
  function rise(el, spring = true) {
    el.classList.remove('is-pressed');
    const settle = () => { if (!el.classList.contains('is-pressed')) el.style.transformOrigin = ''; };
    // Played on top of the button's own animations, and only where `scale` is a property of its own.
    if (!spring || prefersReducedMotion() || !CSS.supports('scale', '1')) { settle(); return; }
    el._sprang = performance.now();
    el.animate(SPRING, { duration: SPRING_MS, easing: 'ease-out' }).onfinish = settle;
  }
  /** A press without a finger: a hotkey, a pad or an assistive tool. One that has just sprung is left alone. */
  function tap(el) { if (el && !el.classList.contains('is-pressed') && !(performance.now() - el._sprang < 300)) rise(el); }

  on('pointerdown', (e) => {
    const el = e.button === 0 || e.button === -1 ? find(e.target) : null;
    last = null; if (!el) return;
    const rect = el.getBoundingClientRect(), sound = soundOf({ held: el.hasAttribute('data-hold'), touch: e.pointerType === 'touch', inWindow: !!el.closest('.ae-window, .ae-scroll, .ae-cc, .ae-title') });
    last = { el, rect, sounded: sound !== 'click', x: e.clientX, y: e.clientY };
    live.set(e.pointerId, last); sink(el);
    if (sound === 'down') gate.press();
  });
  const end = (e) => { const p = live.get(e.pointerId); if (!p) return; live.delete(e.pointerId); rise(p.el, e.type === 'pointerup'); };
  on('pointerup', end); on('pointercancel', end);
  // `lostpointercapture` also covers a window that closes under the finger.
  on('lostpointercapture', end); on('blur', (e) => { if (e.target !== window) return; for (const [k, p] of live) { live.delete(k); rise(p.el, false); } });
  on('keydown', (e) => { if (e.repeat || (e.key !== 'Enter' && e.key !== ' ') || live.has('key')) return; const el = find(e.target); if (el && el === e.target) { live.set('key', { el }); sink(el); } });
  on('keyup', () => { const p = live.get('key'); if (p) { live.delete('key'); rise(p.el); } });

  on('click', (e) => {
    const p = last; last = null;
    let el = find(e.target);
    // Shrinking pulls the rim in under a mouse that pressed it: that release is still on the button.
    if (p && !el && p.el.isConnected && !p.el.disabled && !p.el.contains(e.target) && inside(p.rect, e.clientX, e.clientY)) { e.stopPropagation(); e.preventDefault(); last = p; p.el.click(); return; }
    if (!el) return;
    const mine = p?.el === el;
    if (!mine) tap(el);
    if ((!mine || !p.sounded) && !el.hasAttribute('data-hold')) gate.press();
    gate.mute(true); setTimeout(() => {
      gate.mute(false);
      // A list that redraws itself on a click leaves a new button in the old one's place: that one springs.
      if (!el.isConnected && mine) { const next = find(document.elementFromPoint(p.x, p.y)); if (next && next.className.split(' ')[0] === el.className.split(' ')[0]) tap(next); }
    }, 0);
  });
  return { tap, dispose() { off.splice(0).forEach((f) => f()); } };
}
