// Settings, Heroes: every hero kept in this browser, out to a file and back in again (net/saves.js, ui/heroFile.js).
import { h } from '../dom.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { validHero } from '../heroProfile.js';
import { levelShown, playedAgo } from '../heroStage.js';
import { saveHeroFile, saveText } from '../heroFile.js';

const same = (a, b) => !!a && !!b && a.name === b.name && a.oath === b.oath && a.cls === b.cls;
const who = (k) => `${k.name}, level ${levelShown(k.save)}`;

export function createHeroesPanel(ui) {
  const { ctx, gs } = ui, S = ui.settings, saves = () => ctx.net?.saves;
  const list = h('ul', { class: 'ae-heroes' }), said = h('p', { class: 'ae-note ae-heroes__said', role: 'status', 'aria-live': 'polite' }), ask = h('div', { class: 'ae-heroes__ask', hidden: true });
  const button = (label, fn, more = '') => h('button', { class: `ae-btn ae-btn--sm${more}`, type: 'button', onclick: () => { ui.sfx('click'); fn(); } }, label);
  const say = (text, bad = false) => { said.textContent = text; said.classList.toggle('is-bad', bad); };
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Hero file' });
  const bring = button('Bring in a hero from a file', () => { say(''); file.value = ''; file.click(); });
  const leave = button('Save and return to the title', () => { ctx.net?.checkpoint?.(); say('Saving…'); setTimeout(() => location.reload(), 700); });

  function draw() {
    const s = saves(); if (!s) return;
    const kept = s.heroes().filter(validHero);
    list.replaceChildren(...kept.map((k) => h('li', null,
      h('div', null, h('b', null, k.name), h('small', null, `${OATH_BY_ID[k.oath].name} · ${k.save ? `Level ${levelShown(k.save)}` : 'Damaged save'}${same(k, gs.inGame && gs.character) ? ' · Playing now' : k.savedAt ? ` · ${playedAgo(k.savedAt)}` : ''}`)),
      button('Save to a file', () => { const name = saveHeroFile(s, k); say(name ? `Saved as ${name} in your downloads.` : 'There is nothing to save for this hero.', !name); }))),
    ...s.kept().filter(validHero).map((k) => h('li', null,
      h('div', null, h('b', null, k.name), h('small', null, 'Damaged save, set aside. It cannot be played.')),
      h('div', { class: 'ae-heroes__acts' }, button('Save to a file', () => { saveText(`aetherion-${k.name.replace(/[^A-Za-z0-9-]+/g, '-')}-damaged.txt`, s.keptText(k.key)); say('The damaged save is in your downloads.'); }),
        button('Remove', () => { s.dropKept(k.key); draw(); say('The damaged save is gone.'); })))));
    if (!list.children.length) list.append(h('li', null, h('small', null, 'No hero is kept in this browser yet.')));
    leave.hidden = !gs.inGame || ctx.net?.mode !== 'offline';
  }
  function finish(f) {
    ask.hidden = true;
    const done = saves().adopt(f);
    if (done.error) { say(done.error, true); return; }
    draw(); ui.refreshTitle?.();
    say(`${who({ ...f.hero, save: f.save })}, is here${gs.inGame ? '. You will find them on the title screen.' : ' and ready to play.'}`);
  }
  file.addEventListener('change', async () => {
    const picked = file.files?.[0]; if (!picked) return;
    let text = ''; try { text = picked.size > 2_000_000 ? null : await picked.text(); } catch { /* said below */ }
    const f = saves().open(text, { knows: (k) => validHero(k) && k.name.trim() === k.name && k.name.length >= 2 && k.name.length <= 20 });
    ask.hidden = true;
    if (f.error) { say(f.error, true); return; }
    if (gs.inGame && same(f.hero, gs.character)) { say(`You are playing ${f.hero.name} now. Return to the title first, then bring the file in from Settings there.`, true); return; }
    if (!f.exists) { finish(f); return; }
    say('');
    const mine = saves().of(f.hero).save, keep = button(`Keep the one here`, () => { ask.hidden = true; say('Nothing was changed.'); bring.focus(); });
    ask.replaceChildren(h('p', null, `You already have ${f.hero.name} here${mine ? `, at level ${levelShown(mine)}` : ''}. The file holds level ${levelShown(f.save)}. Replace the one here?`), h('div', { class: 'ae-heroes__acts' }, keep, button('Replace it', () => finish(f))));
    ask.hidden = false; keep.focus();
  });
  S.body.append(S.sec('Heroes', h('p', { class: 'ae-note' }, 'Heroes are kept in this browser only. A file is a copy you can keep, or carry to another device.'), list, ask, said,
    h('div', { class: 'ae-heroes__acts' }, bring, leave, file)));
  S.extra.push(() => { ask.hidden = true; say(''); draw(); });
  return { draw };
}
