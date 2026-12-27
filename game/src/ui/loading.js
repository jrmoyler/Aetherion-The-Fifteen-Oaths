// Loading screen driven by the `loading` bus event ({p, label}).
// Once a hero is chosen it is about that hero: the realm being entered, the figure, how the Oath fights, then tips.
import './loading.css';
import { h, anim, clamp, isCoarse, rgbTriplet } from './dom.js';
import { QUOTES } from './lore.js';
import { emblemSVG } from './emblems.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { tipAt } from './hud-feedback.js';
import { theOath } from './words.js';
import { biomeLabel, loadSavedHero } from './heroProfile.js';

export function createLoading(root, controls = null) {
  const fill = h('div', { class: 'ae-progress__fill' });
  const spark = h('div', { class: 'ae-progress__spark', 'aria-hidden': 'true' });
  const label = h('span', null, 'Kindling');
  const pct = h('span', { class: 'ae-num' }, '0%');
  const qText = h('span', { class: 'ae-quote__text' });
  const qCite = h('cite');
  const quote = h('blockquote', { class: 'ae-quote' }, qText, qCite);
  const tipText = h('span');
  const tipHead = h('b', null, 'Tip');
  const tip = h('p', { class: 'ae-loading__tip' }, tipHead, tipText);
  const core = h('div', { class: 'core', html: emblemSVG('oath-09') });
  const sigil = h('div', { class: 'ae-loading__ring', 'aria-hidden': 'true' },
    h('i', { class: 'ae-sigil__halo' }), h('i', { class: 'ae-sigil__orbit ae-sigil__orbit--a' }), h('i', { class: 'ae-sigil__orbit ae-sigil__orbit--b' }), core);
  // A step that has not moved for a while says so, names itself and offers a way out: never a silent bar.
  const slowText = h('span');
  const slow = h('p', { class: 'ae-loading__slow', role: 'status', hidden: true }, slowText,
    h('button', { class: 'ae-btn ae-btn--sm', type: 'button', onclick: () => { const u = new URL(location.href); u.searchParams.set('q', 'low'); location.href = u.href; } }, 'Reload with low graphics'));
  let movedAt = performance.now();
  const watch = setInterval(() => {
    if (el.hidden) return;
    const s = Math.round((performance.now() - movedAt) / 1000);
    slow.hidden = s < 20;
    if (!slow.hidden) slowText.textContent = `Still on “${label.textContent}” after ${s} seconds. A first visit compiles shaders and can take a minute on a slow device.`;
  }, 2000);
  const progress = h('div', { class: 'ae-progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Loading' }, fill, spark);
  const word = h('div', { class: 'ae-loading__word' }, 'Aetherion'), sub = h('div', { class: 'ae-loading__sub' }, 'The Fifteen Oaths');
  const realm = h('div', { class: 'ae-loading__realm', 'aria-hidden': 'true' }), figure = h('div', { class: 'ae-loading__hero', 'aria-hidden': 'true' });
  const el = h('div', { class: 'ae-loading', role: 'status', 'aria-live': 'polite' }, realm, figure,
    h('div', { class: 'ae-loading__inner' },
      sigil,
      word, sub,
      progress,
      h('div', { class: 'ae-loading__meta' }, label, pct),
      tip,
      slow,
      quote));
  root.append(el);

  const device = () => controls?.device() ?? (isCoarse() ? 'touch' : 'kbm');
  let qi = Math.floor(Math.random() * QUOTES.length);
  let ti = Math.floor(Math.random() * 6);
  let timer = null;
  let fights = null; // how the chosen Oath plays: said first, then the general tips
  function setHero(hero) {
    const o = OATH_BY_ID[hero?.oath]; if (!o || !o[hero.cls]) return;
    el.classList.add('has-hero');
    el.style.setProperty('--accent', o.accent); el.style.setProperty('--accent-rgb', rgbTriplet(o.accent));
    core.innerHTML = emblemSVG(o.id);
    word.textContent = o.name; sub.textContent = `${hero.name ? `${hero.name}, ` : ''}${o[hero.cls].title} · ${biomeLabel(o.biome)}`;
    const at = (path) => new URL(path, document.baseURI).href;
    realm.style.backgroundImage = `url('${at(`./ui/realm/${o.id.slice(5)}.webp`)}')`;
    const art = h('img', { src: at(`./ui/hero/${o.id}-${hero.cls}.webp`), alt: '', decoding: 'async' });
    art.onload = () => figure.replaceChildren(art); art.onerror = () => figure.replaceChildren();
    import('./playstyle.js').then(({ playstyle }) => { fights = playstyle(o.id, hero.cls).fight; if (!el.hidden) say(`How ${theOath(o.name)} fights`, fights); }).catch(() => {});
  }
  const say = (head, text) => { tipHead.textContent = head; tipText.textContent = text; };
  const nextQuote = () => {
    const [t, c] = QUOTES[qi % QUOTES.length]; qi++;
    qText.textContent = `“${t}”`; qCite.textContent = c;
    // Text appears at full opacity: a fade stalls half-visible while shaders compile on the main thread.
    say('Tip', controls ? controls.fill(tipAt(device(), ti++)) : tipAt('touch', ti++));
  };
  const startQuotes = () => { if (!timer) { nextQuote(); timer = setInterval(nextQuote, 9000); } };
  startQuotes();
  setHero(loadSavedHero()); // a returning player sees their own hero from the first frame

  let value = 0;
  return {
    el, setHero,
    get visible() { return !el.hidden; },
    set(p, text) {
      const next = clamp(Number(p) || 0, 0, 1);
      if (next !== value || (text && text !== label.textContent)) { movedAt = performance.now(); slow.hidden = true; }
      value = next;
      fill.style.transform = `scaleX(${value})`;
      spark.style.left = `${(value * 100).toFixed(1)}%`;
      progress.setAttribute('aria-valuenow', Math.round(value * 100));
      pct.textContent = `${Math.round(value * 100)}%`;
      if (text) label.textContent = text;
    },
    show(text, p = 0) {
      el.hidden = false; el.style.opacity = '1'; movedAt = performance.now(); slow.hidden = true;
      this.set(p, text); startQuotes();
    },
    async hide() {
      if (el.hidden) return;
      await new Promise((res) => {
        const a = anim(el, { opacity: [1, 0], duration: 700, ease: 'inOutQuad', onComplete: res });
        if (!a) res();
        setTimeout(res, 900);
      });
      el.hidden = true; clearInterval(timer); timer = null;
    },
  };
}
