// Element and school filter for any ability list (loadout, codex, ability browser). It holds no data of
// its own: hand it the list, it shows the fifteen elements with counts, and opening an element shows
// its schools. The catalogue's element and school fields are read through shared/ability-elements.js.
import { ELEMENTS, ELEMENT_SCHOOLS, ELEMENT_LABEL, SCHOOLS, categoryCounts, filterByCategory } from '@shared/ability-elements.js';

/** Pure: next filter state after a click. Clicking the active chip clears it. */
export function nextFilter(state, pick) {
  if (pick.school) return state.school === pick.school ? { element: state.element, school: null } : { element: SCHOOLS[pick.school].element, school: pick.school };
  return state.element === pick.element && !state.school ? { element: null, school: null } : { element: pick.element, school: null };
}

export function createElementFilter({ abilities = [], caster = null, onChange = () => {} } = {}) {
  const el = document.createElement('div'); el.className = 'ae-elfilter'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Filter by element');
  let list = abilities, state = { element: null, school: null };
  const chip = (key, label, n, on, data) => `<button type="button" class="ae-el" style="--el:${SCHOOLS[key].color}" aria-pressed="${on}" ${data}>${label}<span class="ae-elfilter__n">${n}</span></button>`;
  function render() {
    const n = categoryCounts(list, caster);
    let html = ELEMENTS.filter((e) => n.elements[e]).map((e) => chip(e, ELEMENT_LABEL[e], n.elements[e], state.element === e && !state.school, `data-element="${e}"`)).join('');
    if (state.element && ELEMENT_SCHOOLS[state.element].length > 1) html += '<span style="flex-basis:100%"></span>' + ELEMENT_SCHOOLS[state.element].filter((s) => n.schools[s]).map((s) => chip(s, SCHOOLS[s].label, n.schools[s], state.school === s, `data-school="${s}"`)).join('');
    el.innerHTML = html;
  }
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state = nextFilter(state, b.dataset.school ? { school: b.dataset.school } : { element: b.dataset.element }); render(); onChange(filterByCategory(list, state, caster), state); });
  render();
  return { el, get state() { return state; }, set(abilitiesNext) { list = abilitiesNext; render(); }, apply: () => filterByCategory(list, state, caster), clear() { state = { element: null, school: null }; render(); onChange(list, state); } };
}
