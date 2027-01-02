// NPC dialogue window (parchment sheet), confirm prompts and the death screen.
import { h, esc, anim } from './dom.js';
import { ICONS } from './icons.js';
import { kilnIcon } from './painted-icons.js';
import { wakePlace } from './wake.js';

export function createDialogs(ui) {
  const { ctx } = ui;
  const role = h('div', { class: 'ae-dialog__role' });
  const text = h('p', { class: 'ae-dialog__text' });
  const opts = h('div', { class: 'ae-dialog__opts', role: 'group' });
  const title = h('h2', null, '');
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close', html: ICONS.close });
  const win = h('div', { class: 'ae-window ae-dialog ae-parch', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ae-dlg-title' },
    h('div', { class: 'ae-titlebar' }, h('span', { class: 'ae-tab-num' }, '❖'), title, h('span', { style: { marginLeft: 'auto' } }), close),
    h('div', { class: 'ae-dialog__body' }, role, text), opts);
  title.id = 'ae-dlg-title';
  let resolver = null;
  const scenes = []; // narration that arrived while someone was still speaking

  function finish(v) {
    const r = resolver; resolver = null;
    ui.closeWindow('dialog');
    r?.(v);
    if (scenes.length) setTimeout(() => { if (!resolver && scenes.length) npc(scenes.shift()); }, 300);
  }
  close.addEventListener('click', () => { ui.sfx('close'); finish(null); });

  /** Show a dialogue; resolves to the chosen option id (or null). */
  function showDialog({ title: t = '', text: body = '', role: r = '', options = [] } = {}) {
    if (resolver) { const prev = resolver; resolver = null; prev(null); }
    title.textContent = t; role.textContent = r; role.hidden = !r; text.textContent = body;
    opts.innerHTML = '';
    const list = options.length ? options : [{ id: null, label: 'Farewell' }];
    list.forEach((o, i) => {
      const b = h('button', { class: 'ae-opt', type: 'button' }, h('b', null, `${i + 1}.`), h('span', null, o.label ?? String(o.id), o.hint ? h('small', { class: 'ae-opt__hint' }, o.hint) : ''));
      if (o.id === 'no' && o.label === 'Stay') {
        b.append(h('span', { style: { width: '24px', height: '24px', alignSelf: 'center' }, 'aria-hidden': 'true', html: kilnIcon('command/stay') }));
      }
      b.addEventListener('click', () => { ui.sfx('click'); finish(o.id ?? null); });
      b.addEventListener('mouseenter', () => ui.sfx('hover'));
      opts.append(b);
    });
    ui.openWindow('dialog');
    anim(text, { opacity: [0, 1], duration: 500 });
    setTimeout(() => opts.querySelector('button')?.focus({ preventScroll: true }), 60);
    return new Promise((res) => { resolver = res; });
  }
  win.addEventListener('keydown', (e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= 9) { const b = opts.children[n - 1]; if (b) { e.preventDefault(); e.stopPropagation(); b.click(); } }
  });

  /** NPC event from the server: options send {t:'interact', id, option}. */
  async function npc(e) {
    const told = e.npc === 'saga'; // a narrated moment: it wants to be read, not answered
    if (told && resolver) { scenes.push(e); return; }
    const choice = await showDialog({ title: e.name || 'Citizen', role: e.role || '', text: e.text || '', options: e.options || [] });
    if (choice != null && !told) { try { ctx.net?.send?.({ t: 'interact', id: e.npc ?? e.id, option: choice }); } catch { /* ignore */ } }
  }

  function confirm(t, body, yes = 'Confirm', no = 'Cancel') {
    return showDialog({ title: t, text: body, options: [{ id: 'yes', label: yes }, { id: 'no', label: no }] }).then((v) => v === 'yes');
  }

  // death screen
  const killer = h('p', null, '');
  const where = h('p', { class: 'ae-death__where' }, '');
  let wakeLabel = 'Return to the Shrine';
  const respawn = h('button', { class: 'ae-btn ae-btn--primary', type: 'button' }, 'Return to the Shrine');
  const back = h('button', { class: 'ae-btn', type: 'button', hidden: true }, 'Return to the shrine instead'); // rescue: only when the hero could try again at once
  const death = h('div', { class: 'ae-death', hidden: true, role: 'alertdialog', 'aria-label': 'You have fallen' },
    h('div', { class: 'ae-death__box' }, h('div', { style: { width: '54px', height: '54px', margin: '0 auto 10px', color: '#c8a8a0' }, html: ICONS.skull }), h('h2', null, 'You have fallen'), killer, where, respawn, back));
  let deathTimer = null, asking = null;
  const war = () => { const m = ui.gs?.you?.wars?.match; return m && !m.over ? m : null; };
  const rise = (at) => {
    if (respawn.disabled) return;
    ui.sfx('confirm');
    if (war()) { ctx.net?.send?.({ t: 'war', op: 'leave' }); respawn.disabled = true; return; } // everyone in a match rises with the wave; the button is the way out
    const ask = () => { try { return ctx.net?.send?.({ t: 'respawn', at }) !== false; } catch { return false; } };
    const sent = ask();
    if (!sent) { where.textContent = 'The realm did not answer. Close any open menu and try again.'; return; }
    respawn.disabled = back.disabled = true; respawn.textContent = 'Returning…';
    // The world refuses a hero who has only just fallen, and on a slow device its clock runs behind this one. The screen
    // goes when the hero is up (the teleport event closes it), never on a timer: that left a body on the ground and no button.
    let tries = 0;
    clearInterval(asking);
    asking = setInterval(() => {
      if (death.hidden || ui.gs?.alive) { clearInterval(asking); hideDeath(); return; }
      ask();
      if (++tries === 4) { respawn.disabled = back.disabled = false; respawn.textContent = wakeLabel; }
    }, 1500);
  };
  respawn.addEventListener('click', () => rise());
  back.addEventListener('click', () => rise('shrine'));
  const waveLine = () => { const at = war()?.wave, s = at ? Math.max(0, Math.ceil((at - (ctx.net?.serverTime?.() ?? Date.now())) / 1000)) : null; return `The fallen of your side rise together at your camp, whole again${s == null ? '' : s ? `, in ${s} s` : ', now'}.`; };
  function showDeath(by, road, again) {
    if (!death.hidden) return;
    killer.textContent = by ? `Struck down by ${by}. The Weave holds your thread.` : 'The Weave holds your thread.';
    // Say where the thread leads before the player commits to it.
    try {
      const gs = ui.gs, at = gs.pos(), w = war() ? { label: 'Leave the match' } : road ? { label: again ? 'Try again' : 'Rise on the road', name: again ? 'the edge of this fight' : 'the roadside in front of this fight', distance: Math.hypot(road[0] - at.x, road[1] - at.z) } : wakePlace({ pos: gs.pos(), shrines: gs.shrines, home: gs.character?.oath, camps: gs.you?.camp?.camps, duel: !!gs.you?.duel });
      wakeLabel = w.label;
      where.textContent = war() ? waveLine() : `You will wake at ${w.name}, ${Math.round(w.distance)} m from here, with ${again ? 'all' : 'three fifths'} of your health and mana. What you carry stays with you.`;
    } catch { wakeLabel = 'Return to the Shrine'; where.textContent = ''; }
    const under = ui.dungeons?.wake(); if (under) { wakeLabel = under.label; where.textContent = under.text; }
    back.hidden = !(road && again); back.disabled = true;
    death.hidden = false;
    if (document.pointerLockElement) document.exitPointerLock?.();
    anim(death, { opacity: [0, 1], duration: 1200, ease: 'outQuad' });
    let n = 3; respawn.disabled = true; respawn.textContent = `${wakeLabel} (${n})`;
    clearInterval(deathTimer);
    if (war()) { respawn.disabled = false; respawn.textContent = wakeLabel; deathTimer = setInterval(() => { if (ui.gs?.alive) hideDeath(); else if (war()) where.textContent = waveLine(); }, 500); ui.sfx('death'); return; }
    deathTimer = setInterval(() => { n--; if (n <= 0) { clearInterval(deathTimer); respawn.disabled = back.disabled = false; respawn.textContent = wakeLabel; respawn.focus(); } else respawn.textContent = `${wakeLabel} (${n})`; }, 1000);
    ui.sfx('death');
  }
  function hideDeath() { clearInterval(asking); if (death.hidden) return; clearInterval(deathTimer); anim(death, { opacity: [1, 0], duration: 500, onComplete: () => { death.hidden = true; } }) || (death.hidden = true); }

  return { win, death, showDialog, npc, confirm, showDeath, hideDeath, get deathOpen() { return !death.hidden; }, cancel: () => finish(null), esc };
}
