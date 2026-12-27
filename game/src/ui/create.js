// Character creation: choose an oath and fighting style, with optional lore and technique previews.
import { h, anim, esc, rgbTriplet, pad2, prefersReducedMotion } from './dom.js';
import { OATHS, OATH_BY_ID, ROUTES } from '@shared/oaths.js';
import { COVENANT_TERMS } from './lore.js';
import { artHTML } from './art.js';
import { emblemSVG } from './emblems.js';
import { hotbarView, slotHTML, shapeLabel } from './abilityView.js';
import { saveCharacter } from './prefs.js';
import { createOathStage } from './oath-stage.js';
import { playstyle } from './playstyle.js';

import { biomeLabel, loadSavedHero, validateName } from './heroProfile.js';
export { biomeLabel, loadSavedHero, validateName };

const SYL_A = ['Ka', 'Ve', 'Sor', 'Ta', 'Mi', 'Ira', 'Do', 'Ese', 'Ry', 'Ha', 'Lio', 'Na', 'Bri', 'Ul', 'Que'];
const SYL_B = ['ren', 'sha', 'lin', 'mar', 'vek', 'dra', 'nis', 'tho', 'wen', 'kai', 'ros', 'el', 'th', 'vai', 'dan'];
const randomName = () => { const r = (a) => a[Math.floor(Math.random() * a.length)]; return r(SYL_A) + r(SYL_B) + (Math.random() < 0.4 ? r(SYL_B) : ''); };

export function createCharacterScreen(root, { sfx, taken = () => null, controls = null } = {}) {
  const last = loadSavedHero();
  const state = { oath: last?.oath ?? 'oath-09', cls: last?.cls ?? 'ninja', name: last ? randomName() : 'Wayfarer', slot: 1, pane: 0 };
  let resolveFn = null;
  let leaving = false;
  const stage = createOathStage({ focus: () => { if (mobileStage.matches) return null; const c = col2.getBoundingClientRect(), d = dossier.getBoundingClientRect(); return { left: c.left, right: c.right, top: c.top + (innerHeight > 800 ? 74 : 46), bottom: d.top - 58 }; } });
  const mobileStage = matchMedia('(max-width: 1100px), (max-height: 619px)');

  // --- column 1: oath grid
  const cards = OATHS.map((o) => {
    const b = h('button', {
      class: 'ae-oath-card', type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: '-1', 'data-oath': o.id,
      style: `--oc:${o.accent};--oc-rgb:${rgbTriplet(o.accent)}`, 'aria-label': `${o.name}, ${o.elementLabel}`,
    }, h('span', { class: 'em', html: emblemSVG(o.id, { title: false }) }), h('span', { class: 'nm' }, o.name), h('span', { class: 'el' }, o.elementLabel), h('span', { class: 'ix' }, pad2(o.index)));
    b.addEventListener('click', () => { selectOath(o.id); sfx?.('click'); });
    b.addEventListener('mouseenter', () => sfx?.('hover'));
    return b;
  });
  const grid = h('div', { class: 'ae-oath-grid ae-scroll', role: 'radiogroup', 'aria-label': 'Choose your Oath' }, cards);
  grid.addEventListener('keydown', (e) => {
    const i = OATHS.findIndex((o) => o.id === state.oath);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length || 3;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (d) { e.preventDefault(); const n = (i + d + 15) % 15; selectOath(OATHS[n].id); cards[n].focus(); sfx?.('hover'); }
  });
  const col1 = h('div', { class: 'ae-cc__col', 'data-pane': '0' },
    h('div', { class: 'ae-panel' }, h('div', { class: 'ae-titlebar' }, h('h2', null, 'Choose an Oath')),
      h('p', { class: 'ae-cc__intro' }, 'Your oath sets your starting realm and elemental powers. Start in Daybreak or choose another realm.'), grid));

  // --- column 2: dossier (parchment)
  const dossier = h('div', { class: 'ae-dossier ae-scroll', style: { flex: 1, minHeight: 0 } });
  const col2 = h('div', { class: 'ae-cc__col', 'data-pane': '1' },
    h('div', { class: 'ae-parch', style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } },
      h('div', { class: 'ae-titlebar' }, h('h2', null, 'Covenant Lore')), dossier));

  // --- column 3: discipline, abilities, name
  const clsCards = ['ninja', 'sorcerer'].map((c) => {
    const b = h('button', { class: 'ae-cls-card', type: 'button', 'aria-pressed': 'false', 'data-cls': c });
    b.addEventListener('click', () => { selectClass(c); sfx?.('click'); });
    b.addEventListener('mouseenter', () => sfx?.('hover'));
    return b;
  });
  const slotsEl = h('div', { class: 'slots', role: 'listbox', 'aria-label': 'Ability preview' });
  const abDetail = h('div', { class: 'ae-ab-detail', 'aria-live': 'polite' });
  const ledger = h('table', { class: 'ae-ledger' });
  ledger.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-i]'); if (tr) { state.slot = Number(tr.dataset.i); renderSlots(); sfx?.('click'); } });
  const nameInput = h('input', { class: 'ae-input', id: 'ae-name', type: 'text', maxlength: '16', autocomplete: 'off', spellcheck: 'false', placeholder: 'Your name in the Weave', value: state.name, enterkeyhint: 'done' });
  const nameErr = h('div', { class: 'ae-err', id: 'ae-name-err', role: 'alert' });
  nameInput.setAttribute('aria-describedby', 'ae-name-err');
  const dice = h('button', { class: 'ae-btn ae-btn--sm ae-btn--ghost', type: 'button', title: 'Suggest a name' }, 'Suggest');
  const confirmBtn = h('button', { class: 'ae-btn ae-btn--primary', type: 'button' }, 'Enter the world');
  const openingTitle = h('strong'), openingLine = h('span');
  const opening = h('div', { class: 'ae-cc__opening', 'aria-live': 'polite', hidden: true }, openingTitle, openingLine);
  const promise = h('p', { class: 'ae-cc__promise' });
  let origins;
  function describeOpening() {
    const entry = origins?.[state.oath];
    if (!entry) return;
    openingTitle.textContent = entry.title;
    openingLine.textContent = entry[state.cls];
    opening.hidden = false;
  }
  const techniques = h('details', { class: 'ae-cc__techniques' }, h('summary', null, 'Techniques'),
    h('div', { class: 'ae-bar-preview' }, slotsEl, abDetail, ledger));
  const col3 = h('div', { class: 'ae-cc__col', 'data-pane': '2' },
    h('div', { class: 'ae-panel' },
      h('div', { class: 'ae-titlebar' }, h('h2', null, 'Choose a Fighting Style')),
      h('div', { class: 'ae-scroll', style: { flex: 1, minHeight: 0 } },
        h('div', { class: 'ae-cls', role: 'group', 'aria-label': 'Fighting style' }, clsCards),
        techniques, promise, opening),
      h('div', { class: 'ae-name-row' },
        h('div', { class: 'ae-field' }, h('label', { for: 'ae-name' }, 'Hero name'), h('div', { class: 'ae-cc__name-input' }, nameInput, dice), nameErr))));

  // --- steps / nav
  const steps = ['Oath', 'Lore', 'Hero'].map((t, i) => {
    const b = h('button', { class: 'ae-step', type: 'button', role: 'tab', 'aria-selected': i === 0 ? 'true' : 'false' }, t);
    b.addEventListener('click', () => { setPane(i); sfx?.('click'); });
    return b;
  });
  const back = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, 'Back to title');
  const next = h('button', { class: 'ae-btn ae-btn--sm ae-btn--primary', type: 'button' }, 'Choose fighting style');
  const selected = h('span', { class: 'ae-cc__selected' });
  const nav = h('div', { class: 'ae-cc__nav' }, back, selected, next, confirmBtn);
  const el = h('section', { class: 'ae-cc', hidden: true, 'aria-label': 'Character creation' },
    h('header', { class: 'ae-cc__head' }, h('h1', null, 'Choose Your Hero'), h('div', { class: 'ae-cc__steps', role: 'tablist', 'aria-label': 'Hero creation' }, steps)),
    h('div', { class: 'ae-cc__body' }, col1, col2, col3), nav);
  root.append(el);
  el.classList.add('ae-cc--live');
  function placeStage() {
    // Wide screens give the hero the whole view and hang the panels over it; small ones stack.
    if (mobileStage.matches) el.insertBefore(stage.el, el.querySelector('.ae-cc__body')); else el.prepend(stage.el);
    if (!mobileStage.matches) techniques.open = true;
    stage.resize();
    setPane(state.pane);
  }
  const cols = [col1, col2, col3];
  mobileStage.addEventListener('change', placeStage);

  function setPane(i) {
    state.pane = Math.max(0, Math.min(2, i));
    cols.forEach((c, k) => c.classList.toggle('is-current', k === state.pane));
    steps.forEach((s, k) => s.setAttribute('aria-selected', k === state.pane ? 'true' : 'false'));
    back.textContent = mobileStage.matches && state.pane !== 0 ? 'Back to oaths' : 'Back to title';
    next.hidden = !mobileStage.matches || state.pane === 2;
    confirmBtn.hidden = !next.hidden;
    if (mobileStage.matches) cols[state.pane].scrollTop = 0;
  }
  back.addEventListener('click', () => {
    if (leaving) return;
    sfx?.('click');
    if (mobileStage.matches && state.pane !== 0) {
      setPane(0);
      steps[0].focus();
      return;
    }
    leaving = true;
    const finish = resolveFn; resolveFn = null;
    finish?.(null);
  });
  next.addEventListener('click', () => { setPane(2); steps[2].focus(); sfx?.('click'); });

  function renderDossier() {
    const o = OATH_BY_ID[state.oath];
    const terms = COVENANT_TERMS[o.id] || ['', ''];
    const roads = ROUTES.filter((r) => r.includes(o.id)).map((r) => OATH_BY_ID[r[0] === o.id ? r[1] : r[0]]);
    dossier.innerHTML = `
      <div class="ae-dossier__top">
        <div class="ae-dossier__emblem">${emblemSVG(o.id, { ring: true })}</div>
        <div><div class="kicker">Oath ${pad2(o.index)} of XV</div><h2>${esc(o.name)}</h2><div class="elem">${esc(o.elementLabel)}</div></div>
      </div>
      <div class="ae-dossier__landscape" role="img" aria-label="${esc(o.name)} sanctuary" style="background-image:url('${new URL(`./ui/realm/${pad2(o.index)}.webp`, document.baseURI).href}')"></div>
      <dl class="ae-facts">
        <div><dt>Realm</dt><dd>${esc(biomeLabel(o.biome))}</dd></div>
      </dl>
      <p class="ae-dossier__fight">${esc(playstyle(o.id, state.cls).fight)}</p>
      <div class="ae-terms">
        <div><div class="ae-section-label"><b>i.</b>The Service</div><p>${esc(terms[0])}</p></div>
        <div><div class="ae-section-label"><b>ii.</b>The Price</div><p>${esc(terms[1])}</p></div>
      </div>
      <div class="ae-section-label ae-dossier__roads"><b>iii.</b>Roads lead to</div>
      <div class="ae-roads ae-dossier__roads">${roads.map((r) => `<span><i>${emblemSVG(r.id, { title: false })}</i>${esc(r.name)}</span>`).join('')}</div>
      <div class="ae-dossier__mark" aria-hidden="true">${emblemSVG(o.id, { title: false })}</div>`;
  }

  function renderClasses() {
    describeOpening();
    const big = playstyle(state.oath, state.cls).ultimate;
    promise.innerHTML = big ? `<b>Level ${big.level} · ${esc(big.name)}</b> ${esc(big.line)}` : '';
    const o = OATH_BY_ID[state.oath];
    clsCards.forEach((b) => {
      const c = b.dataset.cls; const d = o[c]; const ninja = c === 'ninja'; const play = playstyle(o.id, c);
      b.setAttribute('aria-pressed', String(c === state.cls));
      b.innerHTML = `<div class="ae-class-portrait" aria-hidden="true">${artHTML(o.id, c)}</div><div class="ae-class-kind">${ninja ? 'Ninja' : 'Sorcerer'}</div><div class="t">${esc(d.title)}</div>
        <p>${esc(play.feel)}</p>
        <div class="facts">${play.facts.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>
        <div class="w">${esc(d.weapon[0].toUpperCase() + d.weapon.slice(1))}</div>`;
    });
  }

  const slotName = (a) => [a.ult && 'Signature', controls ? controls.name(`slot${state.slot}`) : a.key].filter(Boolean).join(' · ');
  function renderSlots() {
    const view = hotbarView(state.oath, state.cls);
    slotsEl.innerHTML = '';
    view.forEach((v, i) => {
      const s = h('button', { class: `ae-slot${v.ult ? ' is-ult' : ''}`, type: 'button', role: 'option', 'aria-selected': i === state.slot ? 'true' : 'false', 'aria-label': v.name,
        style: `--ab:${v.accent};--ab-rgb:${v.accentRgb}`, html: slotHTML(v) });
      const pick = () => { state.slot = i; renderSlots(); };
      s.addEventListener('click', () => { pick(); sfx?.('click'); });

      slotsEl.append(s);
    });
    const a = view[state.slot] || view[0];
    if (!a) { abDetail.textContent = ''; return; }
    const st = [
      ['Shape', shapeLabel(a.shape)], ['Range', `${a.range ?? '—'} m`], a.radius ? ['Radius', `${a.radius} m`] : null,
      ['Cooldown', `${a.cooldown ?? '—'} s`], ['Mana', a.mana || '—'], a.castTime ? ['Cast', `${a.castTime} s`] : ['Cast', 'Instant'], a.damage ? ['Power', a.damage] : null,
    ].filter(Boolean);
    ledger.innerHTML = `<thead><tr><th>Technique</th><th>Shape</th><th>Range</th><th>CD</th><th>Mana</th></tr></thead><tbody>${view.map((v, i) =>
      `<tr data-i="${i}" class="${i === state.slot ? 'is-sel' : ''}"><td><span class="k">${v.key}</span>${esc(v.name)}</td><td>${shapeLabel(v.shape)}</td><td>${v.range ?? '—'} m</td><td>${v.cooldown ?? '—'} s</td><td>${v.mana || '—'}</td></tr>`).join('')}</tbody>`;
    abDetail.innerHTML = `<h4 style="color:${a.accent}"><span style="color:var(--text)">${esc(a.name)}</span><small>${slotName(a)}</small></h4>
      <p>${esc(a.desc)}</p><div class="ae-stats">${st.map(([k, v]) => `<span>${k} <b>${esc(v)}</b></span>`).join('')}</div>`;
  }

  function selectOath(id) {
    if (!OATH_BY_ID[id]) return;
    state.oath = id;
    const o = OATH_BY_ID[id];
    selected.textContent = `${o.name} · ${o.elementLabel}`;
    el.style.setProperty('--accent', o.accent); el.style.setProperty('--accent-rgb', rgbTriplet(o.accent));
    cards.forEach((c) => { const on = c.dataset.oath === id; c.setAttribute('aria-checked', on ? 'true' : 'false'); c.tabIndex = on ? 0 : -1; });
    renderDossier(); renderClasses(); renderSlots(); stage.update(state.oath, state.cls);
    dossier.scrollTop = 0;
  }
  function selectClass(c) { state.cls = c; renderClasses(); renderSlots(); stage.update(state.oath, state.cls); }

  function checkName(showError) {
    let r = validateName(nameInput.value);
    // The same name under the same Oath and style is the same hero: say so instead of quietly opening the old save.
    const old = r.ok && taken({ name: r.name, oath: state.oath, cls: state.cls });
    if (old) r = { ok: false, msg: `You already have ${r.name} here, at level ${old.lvl ?? 1}. Choose another name, or go back to the title to continue.` };
    nameInput.setAttribute('aria-invalid', r.ok || !showError ? 'false' : 'true');
    nameErr.textContent = r.ok || !showError ? '' : r.msg;
    return r;
  }
  nameInput.addEventListener('input', () => checkName(nameInput.value.length > 2));
  nameInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') submit(); });
  nameInput.addEventListener('keyup', (e) => e.stopPropagation());
  dice.addEventListener('click', () => { nameInput.value = randomName(); checkName(true); sfx?.('click'); });
  confirmBtn.addEventListener('click', submit);

  function submit() {
    if (leaving || !resolveFn || confirmBtn.hidden) return;
    const r = checkName(true);
    if (!r.ok) {
      sfx?.('error');
      if (getComputedStyle(col3).display === 'none') setPane(2);
      nameInput.focus();
      anim(nameInput, { translateX: [0, -6, 6, -4, 4, 0], duration: 380, ease: 'linear' });
      return;
    }
    const ch = { name: r.name, oath: state.oath, cls: state.cls };
    leaving = true;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Entering the world…';
    stage.dispose();
    saveCharacter(ch);
    sfx?.('confirm');
    const fn = resolveFn; resolveFn = null;
    fn?.(ch);
  }

  selectOath(state.oath);
  placeStage();

  return {
    /** Another device is in hand: the technique on show names its button. */
    relabel() { const view = hotbarView(state.oath, state.cls), a = view[state.slot] ?? view[0], at = abDetail.querySelector('h4 small'); if (a && at) at.textContent = slotName(a); },
    el,
    open() {
      // Preview the same first memory the campaign will use. Keep the title
      // independent of the story bundle, including on a slow connection.
      if (!origins) import('@shared/sim/origins.js').then(({ ORIGINS }) => {
        origins = ORIGINS;
        describeOpening();
      }).catch(error => console.warn('[origin] Preview unavailable', error));
      el.inert = false;
      leaving = false;
      setPane(0);
      confirmBtn.disabled = false; confirmBtn.textContent = 'Enter the world';
      el.hidden = false; el.style.opacity = '1'; stage.show();
      return new Promise((res) => {
        resolveFn = res;
        if (!prefersReducedMotion()) {
          anim(el, { opacity: [0, 1], duration: 180, ease: 'outCubic' });
        }
        cards.find((c) => c.dataset.oath === state.oath)?.focus({ preventScroll: true });
      });
    },
    async hide() {
      el.inert = true;
      leaving = true;
      stage.dispose();
      await new Promise((res) => { const a = anim(el, { opacity: [1, 0], duration: 180, ease: 'inQuad', onComplete: res }); if (!a) res(); else setTimeout(res, 250); });
      el.hidden = true;
    },
  };
}
