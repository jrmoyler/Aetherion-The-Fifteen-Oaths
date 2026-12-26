import { describeEteru } from './gameplay.js';
export { describeEteru, eteruSettings } from './gameplay.js';

// Shared by both spellbooks. Index immutable rows on first search. New lab
// entries are distinct objects, so revisions never reuse stale search text.
const indexed = new WeakMap();
function indexOf(entry) {
  let text = indexed.get(entry);
  if (!text) {
    const a = entry;
    text = [a.uid, a.label, a.hint, a.id, a.pack, a.family, a.kind, a.cast, a.castAnim,
      a.key, a.element, a.element === 'storm' ? 'Lightning' : '', a.category,
      a.school, a.type, a.role, a.sourceKind, a.sourceKey, a.pack === 'eteru' ? describeEteru(a) : '', a.ultimate ? 'ultimate' : '']
      .join(' ').toLowerCase();
    indexed.set(entry, text);
  }
  return text;
}

export function searchQuery(query) {
  const value = query.toLowerCase().trim();
  if (!value) return () => true;
  // Exact source links must not also return every preset starting with these digits.
  const id = value.match(/^(?:#?eteru[\/_]|#)(\d+)$/);
  if (id) return entry => entry.uid === 'eteru/' + Number(id[1]);
  const words = value.split(/\s+/);
  return entry => {
    const text = indexOf(entry);
    return words.every(word => text.includes(word));
  };
}

export function inEteruScope(entry, scope) {
  if (scope === 'originals') return entry.pack !== 'eteru' && entry.status === 'live' &&
    ['ability', 'buff', 'summon'].includes(entry.kind);
  if (entry.pack !== 'eteru') return false;
  return scope === 'eteru' || (scope === 'eteru-ultimate' && entry.ultimate) ||
    scope === 'role:' + entry.role || scope === 'category:' + entry.category;
}

// Keep the main selector short. Only show source categories relevant to the
// chosen elements and role. Counts are independent of the free text search.
export function facetCounts(rows, elements, role = '') {
  const counts = new Map();
  for (const row of rows) {
    if (row.pack !== 'eteru' || (elements.size && !elements.has(row.element)) || (role && row.role !== role)) continue;
    counts.set(row.category, (counts.get(row.category) || 0) + 1);
  }
  return [...counts].sort(([a],[b]) => a.localeCompare(b, 'en'));
}

export function addEteruFilters(select, entries, role, category) {
  const rows = entries.filter(a => a.pack === 'eteru');
  const second = select.children[1];
  select.insertBefore(new Option('Matrix originals', 'originals'), second);
  if (rows.length) select.insertBefore(new Option('All Eteru', 'eteru'), second);
  if (rows.some(a => a.ultimate)) select.insertBefore(new Option('Ultimate moves', 'eteru-ultimate'), second);
  for (const value of [...new Set(rows.map(row => row.role))].sort()) {
    role.append(new Option(value[0].toUpperCase() + value.slice(1), value));
  }
  let activeRole, activeCategory;
  function snapshot() {
    activeRole = role.value;
    activeCategory = category.value;
  }
  category.addEventListener('change', snapshot, true);
  function refresh(elements) {
    const active = ['', 'live', 'castable', 'ability', 'eteru', 'eteru-ultimate'].includes(select.value);
    const source = select.value === 'eteru-ultimate' ? rows.filter(a => a.ultimate) : rows;
    const eligible = new Set(source.filter(a => !elements.size || elements.has(a.element)).map(a => a.role));
    for (const option of role.options) option.disabled = !!option.value && !eligible.has(option.value);
    if (!active || !eligible.has(role.value)) role.value = '';
    role.disabled = !active || !eligible.size;
    const previous = category.value;
    const counts = facetCounts(source, elements, role.value);
    category.replaceChildren(new Option('All categories', ''));
    for (const [label, count] of counts) category.append(new Option(label + ' (' + count + ')', label));
    category.disabled = !active || !counts.length;
    if (active && counts.some(([label]) => previous === label)) category.value = previous;
    snapshot();
  }
  refresh(new Set());
  return {
    refresh,
    matches(a) {
      return (!activeRole || inEteruScope(a, 'role:' + activeRole)) &&
        (!activeCategory || inEteruScope(a, 'category:' + activeCategory));
    },
    get count() { return Number(!!role.value) + Number(!!category.value); }
  };
}

export const bookmarkKey = 'matrix.spellbook.stars.v1';

// Local and optional. In private browsing a failed write keeps the session's
// stars working. Refresh on a storage event or when the dialog opens again.
export function bookmarks() {
  let starred = new Set(), session = false;
  function read() {
    if (session) return;
    try {
      const saved = JSON.parse(localStorage.getItem(bookmarkKey) || '[]');
      starred = new Set(Array.isArray(saved) ? saved.filter(uid => typeof uid === 'string') : []);
    } catch { /* Storage may be denied. */ }
  }
  read();
  return {
    read,
    has: uid => starred.has(uid),
    toggle(uid) {
      read();
      if (starred.has(uid)) starred.delete(uid); else starred.add(uid);
      try { localStorage.setItem(bookmarkKey, JSON.stringify([...starred])); }
      catch { session = true; }
      return starred.has(uid);
    }
  };
}

// CSS background positions address cells, including the final partial page.
// Each sprite is a frame from the live renderer (tools/eteru-book-art.mjs).
export function artStyle(id, outer = false) {
  const i = Number(id) - 1;
  if (!Number.isInteger(i) || i < 0 || i >= 4930) return '';
  const root = outer ? 'packs/sandbox/' : '';
  return 'background-image:url(' + root + 'spellbook-art/' + Math.floor(i / 400) + '.webp);' +
    'background-size:2000% 2000%;background-position:' + (i % 20 * 100 / 19) + '% ' +
    (Math.floor(i / 20) % 20 * 100 / 19) + '%';
}
