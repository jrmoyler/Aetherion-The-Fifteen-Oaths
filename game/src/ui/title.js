// The campaign entry point sits over the live Three.js world.
import { h, anim } from './dom.js';
import './game-shell.css';
import './oathlight.css';
import './social/worlds.css';
import './title-heroes.css';
import { OATH_BY_ID } from '@shared/oaths.js';
import { pwa } from './pwa.js';
import { artHTML } from './art.js';
import { levelShown, playedAgo, stageOf, wantsLore } from './heroStage.js';

const OPENING = ['Chapter I · The Broken Ward', 'The Archivist is dead, and you are the last Unbound. Their Weave fragment is in your hands. Clear the evacuation road and discover who broke the ward.'];

export function createTitle(root, { onPlay, onNewHero, onRemove, onCopy, onWorld, peekWorld, onSettings, onClickSound, version = '' }) {
  const letters = 'AETHERION'.split('').map((c) => h('span', null, c));
  const word = h('div', { class: 'ae-logo__word', 'aria-hidden': 'true' }, letters);
  const sub = h('div', { class: 'ae-logo__sub' }, 'The Fifteen Oaths');
  const logo = h('h1', { class: 'ae-logo', 'aria-label': 'Aetherion: The Fifteen Oaths', style: { margin: 0, fontWeight: 400 } },
    h('div', { class: 'ae-inlay', 'aria-hidden': 'true' },
      Array.from({ length: 15 }, (_, i) => h('i', { style: { animationDelay: i * .085 + 's' } }))),
    word, h('div', { class: 'ae-logo__rule' }, sub));
  const chapter = h('p', { class: 'ae-title__chapter' }, OPENING[0]);
  const synopsis = h('p', { class: 'ae-title__synopsis' }, OPENING[1]);

  const play = h('button', { class: 'ae-btn ae-btn--primary', type: 'button' }, 'Begin Story');
  const fresh = h('button', { class: 'ae-btn', type: 'button', hidden: true }, 'New Hero');
  const card = h('div', { class: 'ae-hero-card', hidden: true });
  const others = h('div', { class: 'ae-hero-list ae-scroll', role: 'group', 'aria-label': 'Your other heroes', hidden: true });
  // Co-op: found a small world for friends, or walk into one with its code (net/index.js peek, selectWorld).
  const host = h('button', { class: 'ae-btn', type: 'button' }, 'Host a world');
  const joinCode = h('button', { class: 'ae-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'ae-join' }, 'Join with a code');
  const worlds = h('div', { class: 'ae-title__worlds', role: 'group', 'aria-label': 'Play together', hidden: true }, host, joinCode);
  const codeIn = h('input', { id: 'ae-join-code', type: 'text', maxlength: '14', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'XXXX-XXXX', 'aria-describedby': 'ae-join-status' });
  const enter = h('button', { class: 'ae-btn', type: 'submit' }, 'Join');
  const cancel = h('button', { class: 'ae-btn', type: 'button', 'data-nav-back': '' }, 'Cancel');
  const form = h('form', { id: 'ae-join', class: 'ae-title__join', hidden: true, novalidate: true },
    h('label', { for: 'ae-join-code' }, 'World code'), h('div', null, codeIn, enter, cancel));
  const worldStatus = h('p', { id: 'ae-join-status', class: 'ae-title__status', role: 'status', 'aria-live': 'polite' });
  // Co-op needs a server. It is asked for once per visit; with none, Host and Join give way to a line that says so.
  const retry = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, 'Look again');
  const alone = h('details', { class: 'ae-title__alone', hidden: true }, h('summary', null, 'Playing together is off here'),
    h('p', null, 'No game server answers at this address. Your own story plays without one.'),
    h('p', { class: 'ae-note' }, 'To host for friends, run ', h('code', null, 'npm --prefix server start'), ' on one computer and have everyone open the game from that computer’s address.'), retry);
  let reachable = null; // null: not asked yet
  const settings = h('button', { class: 'ae-btn', type: 'button' }, 'Settings');
  const install = h('button', { class: 'ae-btn', type: 'button', hidden: true }, 'Install App');
  const menu = h('nav', { class: 'ae-title__menu', 'aria-label': 'Main menu' },
    card, play, others, worlds, form, worldStatus, alone, h('div', { class: 'ae-title__utilities' }, fresh, settings, install));
  const foot = h('div', { class: 'ae-title__foot' }, h('span', null, `Fifteen realms · one continent${version ? ` · v${version}` : ''}`));
  const iosHint = h('div', { class: 'ae-ios-hint ae-panel', hidden: true },
    'To install, tap the Share button, then ', h('b', null, 'Add to Home Screen'), '.');

  const el = h('section', { class: 'ae-title', hidden: true, 'aria-label': 'Title screen' },
    h('div', { class: 'ae-cinders', 'aria-hidden': 'true' },
      Array.from({ length: 26 }, (_, i) => h('i', { style: {
        left: 48 + i * 17 % 49 + '%', top: 32 + i * 23 % 76 + '%',
        animationDelay: -i * 1.73 + 's', animationDuration: 6 + i % 7 + 's',
      } }))),
    h('div', { class: 'ae-title__content' }, h('div', { class: 'ae-title__crest' }, logo), chapter, synopsis, menu, iosHint), foot);
  el.style.setProperty('--chapter-art', `url("${new URL('./ui/broken-ward.webp', document.baseURI).href}")`);
  root.append(el);

  const refreshInstall = () => { install.hidden = !pwa.available; };
  pwa.onChange(refreshInstall);

  for (const [button, action] of [[play, onPlay], [fresh, onNewHero], [settings, onSettings]]) {
    button.addEventListener('click', () => { onClickSound?.(); action?.(); });
  }
  let asking = 0; // the latest question to the server; an answer to an older one is ignored
  const tell = (text, bad = false) => { worldStatus.textContent = text; worldStatus.classList.toggle('is-bad', bad); };
  function openJoin(open) {
    asking++;
    form.hidden = !open; worlds.hidden = open;
    joinCode.setAttribute('aria-expanded', String(open));
    codeIn.removeAttribute('aria-invalid');
    busy(false); tell('');
    if (open) { codeIn.focus({ preventScroll: true }); codeIn.select(); }
  }
  function busy(on) { for (const b of [host, joinCode, enter]) b.disabled = on; }
  async function goToWorld(choice, waiting) {
    const mine = ++asking;
    busy(true); tell(waiting);
    const answer = await peekWorld(choice.code);
    if (mine !== asking || el.inert) return;
    busy(false);
    if (!answer.ok) {
      tell(answer.msg, true);
      if (choice.code) { codeIn.setAttribute('aria-invalid', String(answer.code === 'bad-code')); codeIn.focus({ preventScroll: true }); } else host.focus({ preventScroll: true });
      return;
    }
    tell('');
    onWorld(choice);
  }
  host.addEventListener('click', () => { onClickSound?.(); void goToWorld({ host: true }, 'Looking for room to raise your world.'); });
  joinCode.addEventListener('click', () => { onClickSound?.(); openJoin(true); });
  cancel.addEventListener('click', () => { onClickSound?.(); openJoin(false); joinCode.focus({ preventScroll: true }); });
  codeIn.addEventListener('input', () => { codeIn.removeAttribute('aria-invalid'); if (!enter.disabled) tell(''); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (enter.disabled) return;
    onClickSound?.();
    const code = codeIn.value.trim();
    if (!code) { tell('Enter the eight characters your friend gave you.', true); codeIn.focus(); return; }
    void goToWorld({ code }, 'Looking for that world.');
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); openJoin(false); joinCode.focus({ preventScroll: true }); }
    e.stopPropagation(); // typing never reaches the game's keys
  });
  play.addEventListener('click', () => { asking++; });
  install.addEventListener('click', async () => {
    onClickSound?.();
    if (pwa.canPrompt) { await pwa.prompt(); refreshInstall(); } else if (pwa.isIOS) { iosHint.hidden = !iosHint.hidden; }
  });

  async function findServer() {
    worlds.hidden = false; alone.hidden = true;
    if (reachable === null) {
      const mine = ++asking;
      busy(true); tell('Looking for a server to play together on…');
      const answer = await peekWorld();
      reachable = answer.ok || answer.code !== 'offline';
      if (mine === asking) { busy(false); tell(''); }
    }
    if (!form.hidden) return;
    worlds.hidden = !reachable; alone.hidden = reachable;
  }
  retry.addEventListener('click', () => { onClickSound?.(); reachable = null; void findServer().then(() => (reachable ? host : retry).focus({ preventScroll: true })); });

  // ---- the heroes kept here: the one on the card is the one every button below plays
  let heroes = [], current = null, lore = null;
  const oathName = (hero) => OATH_BY_ID[hero.oath].name;
  const levelOf = (hero) => (hero.save ? `Level ${levelShown(hero.save)}` : hero.from === 'unreadable' ? 'Save damaged' : 'Not started');
  const face = (hero) => h('span', { class: 'ae-hero-face', 'aria-hidden': 'true', html: artHTML(hero.oath, hero.cls) });
  function drawCard() {
    card.hidden = !current;
    if (!current) return;
    const remove = h('button', { class: 'ae-hero-card__remove', type: 'button', 'aria-label': `Remove ${current.name}` }, 'Remove');
    remove.onclick = () => { onClickSound?.(); askRemove(); };
    const copy = current.from === 'unreadable' ? h('button', { class: 'ae-hero-card__remove', type: 'button' }, 'Save a copy') : null;
    if (copy) copy.onclick = () => { onClickSound?.(); onCopy(current); };
    card.replaceChildren(face(current), h('div', { class: 'ae-hero-card__who' }, h('b', null, current.name), h('span', null, `${oathName(current)} · ${levelOf(current)}`), h('small', null, current.from === 'backup' ? 'Your last save is damaged. This is the spare copy. ' : '', playedAgo(current.savedAt))),
      ...(current.from ? [h('div', { class: 'ae-hero-card__acts' }, copy, remove)] : []));
  }
  function askRemove() {
    const hero = current, keep = h('button', { class: 'ae-btn', type: 'button', 'data-nav-back': '' }, `Keep ${hero.name}`), gone = h('button', { class: 'ae-btn ae-btn--danger', type: 'button' }, 'Remove for good');
    const back = () => { drawCard(); play.hidden = false; };
    keep.onclick = () => { onClickSound?.(); back(); card.querySelector('.ae-hero-card__remove:last-child')?.focus({ preventScroll: true }); };
    gone.onclick = () => { onClickSound?.(); onRemove(hero); back(); setHeroes(heroes.filter((k) => k !== hero)); play.focus({ preventScroll: true }); };
    play.hidden = true;
    card.replaceChildren(h('div', { class: 'ae-hero-card__ask', role: 'alertdialog', 'aria-label': `Remove ${hero.name}?`, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); keep.click(); } } },
      h('p', null, h('b', null, `Remove ${hero.name}, ${levelOf(hero).toLowerCase()}?`), ' The save and its spare copy are deleted. This cannot be undone.'), h('div', null, keep, gone)));
    keep.focus({ preventScroll: true });
  }
  function describe() {
    const words = !current?.from ? { head: OPENING[0], text: OPENING[1] }
      : current.save ? stageOf(current.save, lore)
        : { head: 'This save cannot be read', text: `Both copies of ${current.name}’s save are damaged. Starting again keeps the damaged one, so it can still be saved to a file.` };
    chapter.textContent = words.head; synopsis.textContent = words.text;
    const label = current?.save ? 'Continue Story' : current?.from ? 'Start again' : 'Begin Story';
    play.textContent = label; play.setAttribute('aria-label', label);
    if (!lore && wantsLore(current?.save)) import('@shared/saga/index.js').then((m) => { lore = m; describe(); }).catch(() => {});
  }
  function choose(hero, focus = false) {
    current = hero;
    drawCard(); describe();
    fresh.hidden = !hero;
    const rest = heroes.filter((k) => k !== current);
    others.hidden = !rest.length;
    others.replaceChildren(...rest.map((k) => {
      const b = h('button', { class: 'ae-hero-row', type: 'button', 'aria-label': `Switch to ${k.name}, ${oathName(k)}, ${levelOf(k)}` }, face(k), h('b', null, k.name), h('span', null, levelOf(k)), h('small', null, oathName(k).replace(/^Oath of (the )?/, '')));
      b.onclick = () => { onClickSound?.(); choose(k, true); };
      return b;
    }));
    if (focus) play.focus({ preventScroll: true });
  }
  function setHeroes(list) { heroes = list; choose(heroes[0] ?? null); }

  return {
    el,
    /** The hero on the card: {name, oath, cls, save, from} or null. */
    get hero() { return current; },
    setHeroes,
    show({ heroes: list = [], offerOnline, lastWorld = '' } = {}) {
      el.inert = false;
      openJoin(false);
      codeIn.value = lastWorld;
      refreshInstall();
      play.hidden = false;
      setHeroes(list);
      worlds.hidden = !offerOnline; alone.hidden = true;
      if (offerOnline) void findServer();
      el.hidden = false;
      el.style.opacity = '1';
      play.focus({ preventScroll: true });
    },
    async hide() {
      el.inert = true;
      await new Promise((resolve) => {
        const animation = anim(el, { opacity: [1, 0], duration: 200, ease: 'inQuad', onComplete: resolve });
        if (!animation) resolve();
        else setTimeout(resolve, 300);
      });
      el.hidden = true;
    },
  };
}
