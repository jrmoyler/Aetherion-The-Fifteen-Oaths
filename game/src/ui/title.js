// The campaign entry point sits over the live Three.js world.
import { h, anim } from './dom.js';
import './game-shell.css';
import './oathlight.css';
import './social/worlds.css';
import { OATH_BY_ID } from '@shared/oaths.js';
import { pwa } from './pwa.js';

export function createTitle(root, { onPlay, onChangeHero, onWorld, peekWorld, onSettings, onClickSound, version = '' }) {
  const letters = 'AETHERION'.split('').map((c) => h('span', null, c));
  const word = h('div', { class: 'ae-logo__word', 'aria-hidden': 'true' }, letters);
  const sub = h('div', { class: 'ae-logo__sub' }, 'The Fifteen Oaths');
  const logo = h('h1', { class: 'ae-logo', 'aria-label': 'Aetherion: The Fifteen Oaths', style: { margin: 0, fontWeight: 400 } },
    h('div', { class: 'ae-inlay', 'aria-hidden': 'true' },
      Array.from({ length: 15 }, (_, i) => h('i', { style: { animationDelay: i * .085 + 's' } }))),
    word, h('div', { class: 'ae-logo__rule' }, sub));
  const chapter = h('p', { class: 'ae-title__chapter' }, 'Chapter I · The Broken Ward');
  const synopsis = h('p', { class: 'ae-title__synopsis' }, 'The Archivist is dead. Their last Weave fragment is in your hands. Clear the evacuation road and discover who broke the ward.');

  const play = h('button', { class: 'ae-btn ae-btn--primary', type: 'button' }, 'Begin Story');
  const change = h('button', { class: 'ae-btn', type: 'button', hidden: true }, 'Change Hero');
  // Co-op: found a small world for friends, or walk into one with its code (net/index.js peek, selectWorld).
  const host = h('button', { class: 'ae-btn', type: 'button' }, 'Host a world');
  const joinCode = h('button', { class: 'ae-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'ae-join' }, 'Join with a code');
  const worlds = h('div', { class: 'ae-title__worlds', role: 'group', 'aria-label': 'Play together', hidden: true }, host, joinCode);
  const codeIn = h('input', { id: 'ae-join-code', type: 'text', maxlength: '14', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'XXXX-XXXX', 'aria-describedby': 'ae-join-status' });
  const enter = h('button', { class: 'ae-btn', type: 'submit' }, 'Join');
  const cancel = h('button', { class: 'ae-btn', type: 'button' }, 'Cancel');
  const form = h('form', { id: 'ae-join', class: 'ae-title__join', hidden: true, novalidate: true },
    h('label', { for: 'ae-join-code' }, 'World code'), h('div', null, codeIn, enter, cancel));
  const worldStatus = h('p', { id: 'ae-join-status', class: 'ae-title__status', role: 'status', 'aria-live': 'polite' });
  // Co-op needs a server. It is asked for once per visit; with none, Host and Join give way to a line that says so.
  const retry = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, 'Look again');
  const alone = h('div', { class: 'ae-title__alone', hidden: true },
    h('p', null, h('b', null, 'Playing together is not available here.'), ' No game server answers at this address. Your own story plays without one.'),
    h('p', { class: 'ae-note' }, 'To host for friends, run ', h('code', null, 'npm --prefix server start'), ' on one computer and have everyone open the game from that computer’s address.'), retry);
  let reachable = null; // null: not asked yet
  const settings = h('button', { class: 'ae-btn', type: 'button' }, 'Settings');
  const install = h('button', { class: 'ae-btn', type: 'button', hidden: true }, 'Install App');
  const save = h('p', { class: 'ae-title__save', hidden: true });
  const menu = h('nav', { class: 'ae-title__menu', 'aria-label': 'Main menu' },
    play, save, worlds, form, worldStatus, alone, h('div', { class: 'ae-title__utilities' }, change, settings, install));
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

  for (const [button, action] of [[play, onPlay], [change, onChangeHero], [settings, onSettings]]) {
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

  return {
    el,
    show({ hero, resume, offerOnline, lastWorld = '' } = {}) {
      el.inert = false;
      openJoin(false);
      codeIn.value = lastWorld;
      refreshInstall();
      const primaryLabel = resume ? 'Continue Story' : 'Begin Story';
      play.textContent = primaryLabel;
      play.setAttribute('aria-label', primaryLabel);
      change.hidden = !hero;
      worlds.hidden = !offerOnline; alone.hidden = true;
      if (offerOnline) void findServer();
      save.hidden = !hero;
      save.textContent = hero ? `${hero.name} · ${OATH_BY_ID[hero.oath][hero.cls].title}` : '';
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
