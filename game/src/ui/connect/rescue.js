// What a stuck hero sees (the realm decides: shared/sim/rescue.js). One note in the coach's place: a hint, the one offer
// of help with its price said first, or the line for a comeback. It takes no focus and pauses nothing, waits while the
// hero is down, a window is open, a guardian is up or the companion is talking, and its time only runs while it is seen.
// The offer also stands on the death screen, where there is a hand free to take it.
import { h } from '../dom.js';

const HOLD = { hint: 16000, aid: 7000, won: 11000, offer: 45000 };
const STEP = 300;
const KICKER = { hint: 'Look again', aid: 'Help taken', won: 'You came back' };
const TAKEN = { ward: 'The ward is on you until this fight is won. That win will not be recorded.', time: 'The longer glass is set. That finish will not be recorded.' };
const TAKE = (o) => (/^trial:/.test(o.key) ? 'Take the time' : 'Take the ward');

/** What to show next. `s` = {queue, offer, answered:Set, blocked}. Pure, so the order can be tested. */
export function nextNote({ queue, offer, answered, blocked }) {
  if (blocked) return null;
  if (queue.length) return queue[0];
  return offer && !answered.has(offer.key) ? { kind: 'offer', ...offer } : null;
}
export const purse = (e) => [e.gold > 0 && `+${e.gold} gold`, e.shards > 0 && `+${e.shards} Weave Shards`].filter(Boolean).join(' · ');

export function createRescue(ui) {
  const { ctx, gs } = ui, queue = [], answered = new Set(), seen = new Set(); // seen: shown here once, whether or not it was answered
  const kicker = h('small'), text = h('span'), extra = h('span', { class: 'cn-rescue__cost' });
  const acts = h('div', { class: 'cn-rescue__acts' });
  const close = h('button', { type: 'button' }, 'Close');
  const el = h('div', { class: 'cn-coach cn-rescue', hidden: true, role: 'status', 'aria-live': 'polite' }, h('p', null, kicker, text, extra), acts, close);
  (ui.hud.notes ?? ui.hud.el).append(el);

  // ---- the same offer on the death screen
  const fallenText = h('p'), fallenTake = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' });
  const fallen = h('div', { class: 'cn-rescue__fallen', hidden: true }, fallenText, fallenTake);
  ui.dialogs?.death?.querySelector('.ae-death__box')?.append(fallen);

  let showing = null, left = 0, quiet = 0;
  const offer = () => gs.you?.rescue?.offer ?? null;
  const answer = (op, o) => {
    if (!o || answered.has(o.key)) return;
    if (ctx.net?.send?.({ t: 'rescue', op, key: o.key }) === false) return; // not heard: it may be asked again
    answered.add(o.key); seen.add(o.key); drop();
  };
  const button = (label, primary, run) => { const b = h('button', { class: `ae-btn ae-btn--sm${primary ? ' ae-btn--primary' : ''}`, type: 'button' }, label); b.onclick = (e) => { e.stopPropagation(); ui.sfx(primary ? 'confirm' : 'click'); run(); }; return b; };

  function drop() { if (showing && showing.kind !== 'offer') { const i = queue.indexOf(showing); if (i >= 0) queue.splice(i, 1); } showing = null; el.hidden = true; }
  close.onclick = (e) => { e.stopPropagation(); ui.sfx('click'); if (showing?.kind === 'offer') answer('decline', showing); else drop(); };
  fallenTake.onclick = () => { ui.sfx('confirm'); answer('accept', offer()); };

  function show(n) {
    showing = n; left = HOLD[n.kind];
    el.dataset.kind = n.kind;
    kicker.textContent = n.kind === 'offer' ? n.title : KICKER[n.kind];
    text.textContent = n.text;
    extra.textContent = n.kind === 'offer' ? n.cost : n.more ?? ''; extra.hidden = !extra.textContent;
    acts.replaceChildren(...(n.kind === 'offer' ? [button(TAKE(n), true, () => answer('accept', n)), button('I will do it alone', false, () => answer('decline', n))] : []));
    close.setAttribute('aria-label', n.kind === 'offer' ? 'No, thank you' : 'Dismiss');
    el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in');
  }
  function tick() {
    if (!gs.inGame) { el.hidden = true; return; }
    const down = !!ui.dialogs?.deathOpen, o = offer();
    const open = down && o && !answered.has(o.key);
    if (open && fallen.hidden) { fallenText.textContent = `${o.text} ${o.cost}`; fallenTake.textContent = TAKE(o); }
    else if (down && !open && !fallen.hidden) { fallenText.textContent = 'It is done. The ward goes with you.'; fallenTake.hidden = true; return; }
    if (!down) { fallen.hidden = true; fallenTake.hidden = false; } else if (open) fallen.hidden = false;
    const blocked = !gs.alive || down || ctx.cinematicActive || ui.bossUp || ui.anyWindow() || performance.now() < quiet || !!ui.hud.notes?.querySelector(':is(.cn-device, .ae-ow-hint):not([hidden])');
    if (showing?.kind === 'offer' && o?.key !== showing.key) drop(); // answered elsewhere, or help was turned away
    const n = nextNote({ queue, offer: o, answered: seen, blocked });
    if (!n) { el.hidden = true; return; }
    if (!showing || (showing.kind === 'offer') !== (n.kind === 'offer')) show(n);
    el.hidden = false; left -= STEP;
    if (left <= 0) { if (showing.kind === 'offer') seen.add(showing.key); drop(); } // unanswered, it is not asked again here; the death screen still holds it
  }

  ctx.bus.on('say:line', (e) => { quiet = Math.max(quiet, performance.now() + (Number(e?.ms) || 0)); });
  ctx.bus.on('net:welcome', () => { queue.length = 0; answered.clear(); seen.clear(); showing = null; el.hidden = true; });
  ctx.bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (e?.type !== 'rescue') return;
    const say = (n) => { if (queue.length < 4) queue.push(n); };
    if (e.op === 'hint') say({ kind: 'hint', text: e.text });
    else if (e.op === 'aid') { if (!ui.dialogs?.deathOpen) say({ kind: 'aid', text: TAKEN[e.kind] ?? TAKEN.ward }); }
    else if (e.op === 'won') { // whatever was still waiting to be said about it is no longer wanted
      queue.length = 0; if (showing && showing.kind !== 'offer') drop(); answered.delete(e.key); seen.delete(e.key);
      say({ kind: 'won', text: e.text, more: purse(e) }); ui.log?.(`${e.text}${purse(e) ? ` ${purse(e)}.` : ''}`);
    }
  });
  const timer = setInterval(() => { try { tick(); } catch (err) { console.warn('[rescue]', err); } }, STEP);
  return { el, fallen, get showing() { return showing?.kind ?? null; }, dispose() { clearInterval(timer); el.remove(); fallen.remove(); } };
}
