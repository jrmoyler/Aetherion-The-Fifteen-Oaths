import { labDock } from './labDock.js';
import './arenaBook.css';
import { ELEMENT_GROUPS } from '../config/elements.js';
import { addEteruFilters, artStyle, bookmarks, describeEteru } from '../../../../presets/eteru/spellbook.js';

export function installArenaBook(app, api) {
  const launcher = document.createElement('button');
  launcher.className = 'catalyst-launch spellbook-launch';
  launcher.type = 'button';
  launcher.textContent = 'Spellbook';
  launcher.setAttribute('aria-haspopup', 'dialog');
  const dock = labDock();
  dock.prepend(launcher);
  dock.parentElement.querySelector('.hud-labs__toggle').textContent = 'Book & Labs';
  let book;
  launcher.onclick = async () => {
    launcher.disabled = true;
    try {
      if (!book) {
        const [catalog, practice] = await Promise.all([import('./arenaCatalog.js'), import('./practiceCatalog.js')]);
        book = createBook({ ...catalog, ...practice }, app, api);
      }
      const restore = book.refresh();
      book.showModal();
      restore();
      // Avoid opening the software keyboard over mobile results.
      const target = matchMedia('(pointer: coarse)').matches ? 'button' : 'input';
      book.querySelector(target).focus({ preventScroll: true });
    } catch (error) {
      app.hud.showToast(error.message);
    } finally {
      launcher.disabled = false;
    }
  };
}

function createBook({ arenaEntries, findEntries, playEntry, practiceEntries, creationEntries, selectPractice, castPractice, entryKind }, app, api) {
  const fixed = [...arenaEntries, ...practiceEntries.filter(e => e.kind !== 'foundry' || app.openFoundry)];
  const live = new Set(arenaEntries);
  let entries, results;
  const book = document.createElement('dialog');
  book.className = 'arena-book';
  book.setAttribute('aria-label', 'Spellbook');
  book.innerHTML = `
    <header><strong>Spellbook</strong><output></output><button type="button" autofocus>Close</button></header>
    <section>
      <input type="search" aria-label="Search spellbook" placeholder="Find a spell or #ID">
      <button type="button" class="starred" aria-label="Favorites only" aria-pressed="false">★ <span>Favorites</span></button>
      <button type="button" class="refine" aria-expanded="false" aria-controls="book-facets">Filters</button>
    </section>
    <section>
      <select aria-label="Collection">
        <option value="">All playable</option><option value="ability">Abilities</option>
        <option value="summon">Summons</option><option value="buff">Buffs</option>
        <option value="move">Moves</option><option value="mechanic">Mechanics</option>
        ${app.openFoundry ? '<option value="foundry">Foundry</option>' : ''}
        <option value="creation">My creations</option>
        <option value="reaction">Reactions</option><option value="mutation">Mutations</option><option value="domain">Domains</option>
        <optgroup label="Mechanic family">
          <option value="weave">Weaves</option><option value="stance">Stances</option>
          <option value="counter">Counters</option><option value="worldshape">Worldshaping</option>
          <option value="convergence">Convergence</option>
        </optgroup>
      </select>
      <select aria-label="Element"><option value="">All elements</option></select>
    </section>
    <section id="book-facets" hidden>
      <select aria-label="Eteru role"><option value="">All roles</option></select>
      <select aria-label="Eteru category"></select>
    </section>
    <ul aria-label="Spells"></ul>
    <footer>
      <button type="button" aria-label="Previous page">Previous</button>
      <select aria-label="Result range"></select>
      <button type="button" aria-label="Next page">Next</button>
    </footer>`;
  document.body.append(book);
  book.onkeydown = event => event.stopPropagation();
  book.querySelector('button').onclick = () => book.close();
  const search = book.querySelector('input');
  const [collection, element, role, category, page] = book.querySelectorAll('select');
  const refine = book.querySelector('.refine'), controls = book.querySelector('#book-facets');
  const starred = book.querySelector('.starred'), footer = book.querySelector('footer');
  const [previous, next] = footer.querySelectorAll('button');
  const favorites = bookmarks();
  const facets = addEteruFilters(collection, arenaEntries, role, category);
  const elements = new Map(ELEMENT_GROUPS.map(e => [e.id,e]));
  let onlyStars = false;
  refine.onclick = () => {
    controls.hidden = !controls.hidden;
    refine.setAttribute('aria-expanded', String(!controls.hidden));
  };
  starred.onclick = () => {
    onlyStars = !onlyStars;
    starred.setAttribute('aria-pressed', String(onlyStars));
    render();
  };
  for (const group of ELEMENT_GROUPS) element.append(new Option(group.label, group.id));
  const list = book.querySelector('ul');
  const pageSize = 72;
  const render = (position = 0) => {
    refine.textContent = facets.count ? 'Filters · ' + facets.count : 'Filters';
    results = findEntries(search.value, collection.value, entries, element.value)
      .filter(a => (!onlyStars || favorites.has(a.uid)) && facets.matches(a));
    book.querySelector('output').textContent = results.length + ' found';
    page.replaceChildren();
    footer.hidden = results.length <= pageSize;
    for (let i = 0; i < results.length; i += pageSize) {
      page.append(new Option(`${i + 1}–${Math.min(i + pageSize, results.length)} of ${results.length}`, i));
    }
    if (position > 0) page.selectedIndex = Math.min(position, page.length - 1);
    showPage();
  };
  const showPage = () => {
    const start = Number(page.value);
    previous.disabled = !start;
    next.disabled = start + pageSize >= results.length;
    list.replaceChildren();
    list.scrollTop = 0;
    if (!results.length) {
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.textContent = 'Show all';
      clear.onclick = () => {
        search.value = collection.value = element.value = role.value = category.value = '';
        onlyStars = false;
        starred.setAttribute('aria-pressed', 'false');
        refreshFilters();
        starred.focus();
      };
      list.textContent = onlyStars ? 'No favorites here. Star a spell to keep it in reach. ' : 'No matches. ';
      list.append(clear);
    }
    for (const entry of results.slice(start, start + pageSize)) {
      const row = document.createElement('li');
      row.dataset.uid = entry.uid;
      const el = elements.get(entry.element);
      row.style.setProperty('--tone', el?.accent || entry.accent || '#f1cc88');
      const star = document.createElement('button');
      star.className = 'bookmark';
      star.type = 'button';
      star.title = 'Favorite ' + entry.label;
      star.setAttribute('aria-label', star.title);
      function setStar(on) {
        star.textContent = on ? '★' : '☆';
        star.setAttribute('aria-pressed', String(on));
      }
      setStar(favorites.has(entry.uid));
      star.onclick = () => {
        setStar(favorites.toggle(entry.uid));
        if (onlyStars) {
          const index = [...list.children].indexOf(row);
          const oldPage = page.selectedIndex;
          render(oldPage);
          (list.children[index]?.querySelector('button') || list.querySelector('button') || starred).focus();
        }
      };
      const art = document.createElement('span');
      art.className = 'art';
      art.setAttribute('aria-hidden', 'true');
      const isEteru = entry.pack === 'eteru';
      if (isEteru) art.style.cssText = artStyle(entry.id);
      else art.textContent = (el?.label || entry.kind).slice(0, 2);
      const info = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = entry.label;
      const meta = document.createElement('small');
      meta.textContent = [el?.label, entry.ultimate ? 'Ultimate' : entry.role || entry.family || entry.kind,
        isEteru ? '#' + entry.id : entry.pack].filter(Boolean).join(' · ');
      summary.append(meta);
      const detail = document.createElement('p');
      detail.textContent = [entry.hint, isEteru && describeEteru(entry),
        [entry.category, entry.cast, entry.cooldown != null && entry.cooldown + ' s cooldown'].filter(Boolean).join(' · ')]
        .filter(Boolean).join(' ');
      info.append(summary, detail);
      row.append(star, art, info);
      const actions = document.createElement('div');
      actions.className = 'actions';
      row.append(actions);
      const add = (label, aim, study = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        if (!aim && !study) button.className = 'quick-cast';
        button.setAttribute('aria-label', label + ' ' + entry.label);
        button.onclick = async () => {
          book.close();
          try {
            if (!live.has(entry)) {
              api.stopAuto();
              if (study) return void await selectPractice(app, entry);
              const result = await castPractice(app, entry);
              app.hud.showToast(result.ok ? (label === 'Deploy' ? 'Deployed · ' : 'Cast · ') + entry.label : result.reason || 'Unable to cast ' + entry.label);
              return;
            }
            const result = await playEntry(api, entry, aim);
            if (result === false || result?.ok === false) app.hud.showToast(result?.reason || 'Unable to cast ' + entry.label);
          } catch (error) {
            app.hud.showToast(error.message);
          }
        };
        actions.append(button);
      };
      if (entry.kind === 'ability' || entry.kind === 'mechanic') add('Arm', true);
      const lab = !live.has(entry);
      add(lab ? (entryKind(entry) === 'domain' ? 'Deploy' : 'Cast') : ({ move: 'Play', summon: 'Toggle', buff: 'Toggle' })[entry.kind] || 'Cast', false);
      if (lab) add('Open', false, true);
      list.append(row);
    }
  };
  function refreshFilters() {
    facets.refresh(new Set(element.value ? [element.value] : []));
    render();
  }
  search.oninput = category.onchange = () => render();
  role.onchange = collection.onchange = element.onchange = refreshFilters;
  page.onchange = showPage;
  previous.onclick = () => { page.selectedIndex--; showPage(); if (previous.disabled) page.focus(); };
  next.onclick = () => { page.selectedIndex++; showPage(); if (next.disabled) page.focus(); };
  // Saved creations change between visits. Avoid sorting thousands of rows
  // and reading local storage on every search keystroke.
  book.refresh = () => {
    entries = [...fixed, ...creationEntries().filter(e => e.creation !== 'spell' || app.openFoundry)]
      .sort((a, b) => a.label.localeCompare(b.label, 'en'));
    favorites.read();
    const oldPage = page.selectedIndex, scroll = list.scrollTop;
    render(oldPage);
    return () => { list.scrollTop = scroll; };
  };
  return book;
}
