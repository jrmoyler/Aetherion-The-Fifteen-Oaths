// The heroes kept in this browser. Every rule about their safety is here, so it can be tested without a page:
//   aeth.tok.offline.local.NAME|oath|cls  -> token, one per hero
//   aeth.save.TOKEN                       -> the hero as the simulation last wrote it
//   aeth.back.TOKEN                       -> an earlier copy that was read back whole, a few minutes older
//   aeth.kept.NAME|oath|cls|TOKEN         -> a save that could not be read, exactly as it was found
// A save that cannot be read is never written over: it is set aside first, and if there is no room for that nothing is written.
const TOKEN = 'aeth.tok.offline.local.', SAVE = 'aeth.save.', BACK = 'aeth.back.', KEPT = 'aeth.kept.';
const BACKUP_EVERY = 3 * 60_000;
const FILE_KIND = 'aetherion-hero', FILE_MAX = 2_000_000;

export const heroKey = (ch) => `${TOKEN}${ch.name}|${ch.oath}|${ch.cls}`;
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The save in `text`, or null when it is not one. `ch` also asks that it belong to that hero. */
export function parseSave(text, ch = null) {
  let s;
  try { s = JSON.parse(text); } catch { return null; }
  if (!isObject(s) || typeof s.oath !== 'string' || typeof s.cls !== 'string') return null;
  if (s.lvl !== undefined && !(Number.isFinite(s.lvl) && s.lvl >= 1)) return null;
  if (ch && (s.oath !== ch.oath || s.cls !== ch.cls)) return null;
  return sound(s) ? s : null; // text that parses can still hold what the simulation cannot walk through
}

/** Every value the simulation walks through without asking has the shape it expects. */
function sound(s) {
  const lists = ['inventory', 'quests', 'discovered'], maps = ['equipment', 'saga', 'wilds', 'camp', 'covenant', 'renown', 'mastery', 'records', 'beasts'];
  return (s.lvl === undefined || Number.isInteger(s.lvl)) && lists.every((k) => s[k] == null || Array.isArray(s[k])) && maps.every((k) => s[k] == null || isObject(s[k]))
    && ['inventory', 'quests'].every((k) => (s[k] ?? []).every(isObject)) && ['xp', 'gold', 'chainStep', 'bountiesDone'].every((k) => s[k] == null || Number.isFinite(s[k]));
}

/**
 * store: a Storage, or a function that returns one (it may throw: some browsers refuse even to name it).
 * onTrouble({ok, why}) is told when writing starts to fail and when it works again; why is 'full', 'blocked' or 'unreadable'.
 */
export function createSaves(store, { onTrouble = () => {}, now = () => Date.now() } = {}) {
  const box = () => (typeof store === 'function' ? store() : store);
  const get = (k) => { try { return box().getItem(k); } catch { return null; } };
  const put = (k, v) => { // throws unless the value is really there afterwards
    const s = box(); s.setItem(k, v);
    if (s.getItem(k) !== v) throw new Error('not kept');
  };
  const drop = (k) => { try { box().removeItem(k); } catch { /* nothing to remove from */ } };
  let failing = null;
  const latest = new Map(); // token -> the newest state this page has seen, on disk or not
  function report(why) {
    if (why === failing) return;
    failing = why; onTrouble({ ok: !why, why });
  }
  const reason = (e) => (/quota|exceeded|full/i.test(`${e?.name} ${e?.message}`) ? 'full' : 'blocked');

  const keys = (prefix) => { try { const s = box(); return Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k) => k?.startsWith(prefix)); } catch { return []; } };
  /** Copy an unreadable save out of the way of the next write. False when it could not be copied. */
  function setAside(token, ch) {
    const text = get(SAVE + token);
    if (text == null || parseSave(text)) return true;
    let k = `${KEPT}${ch.name}|${ch.oath}|${ch.cls}|${token}`;
    while (get(k) != null && get(k) !== text) k += '+'; // a second damaged save does not push out the first
    try { put(k, text); return true; } catch { return false; }
  }

  const api = {
    get failing() { return failing; },
    /** {save, from: 'main'|'backup'} , {save: null, from: 'unreadable'} or {save: null, from: null} when there is none. */
    read(token, ch = null) {
      const text = get(SAVE + token), main = text && parseSave(text, ch);
      if (main) return { save: main, from: 'main' };
      const copy = get(BACK + token), back = copy && parseSave(copy, ch);
      if (back) return { save: back, from: 'backup' };
      return { save: null, from: text != null || copy != null ? 'unreadable' : null };
    },
    /** Keep `data`. The copy it replaces becomes the backup once the backup is a few minutes old. */
    write(token, data) {
      latest.set(token, data);
      if (!setAside(token, data)) { report('unreadable'); return false; }
      try {
        const old = get(SAVE + token), was = old && parseSave(old);
        if (was) {
          const copy = parseSave(get(BACK + token) ?? '');
          if (!copy || !(Math.abs((was.savedAt ?? 0) - (copy.savedAt ?? 0)) < BACKUP_EVERY)) {
            try { put(BACK + token, old); } catch { /* the hero matters more than the spare */ }
          }
        }
        put(SAVE + token, JSON.stringify(data));
        report(null);
        return true;
      } catch (e) { report(reason(e)); return false; }
    },
    token: (ch) => get(heroKey(ch)),
    /** Remember which save belongs to this hero. */
    claim(ch, token) {
      if (get(heroKey(ch)) === token) return true;
      const old = get(heroKey(ch));
      if (old) setAside(old, ch); // a new hero of the same name takes the key; what was there can still be saved to a file
      try { put(heroKey(ch), token); return true; } catch (e) { report(reason(e)); return false; }
    },
    /** What stands for this hero: {token, save, from}. */
    of(ch) { const token = get(heroKey(ch)); return token ? { token, ...api.read(token, ch) } : { token: null, save: null, from: null }; },
    /** Every hero kept here, the one played last first. */
    heroes() {
      const out = [];
      for (const k of keys(TOKEN)) {
        const [name, oath, cls] = k.slice(TOKEN.length).split('|');
        if (!name || !oath || !cls) continue;
        const ch = { name, oath, cls }, { save, from } = api.of(ch);
        if (from) out.push({ ...ch, save, from, savedAt: Number.isFinite(save?.savedAt) ? save.savedAt : 0 });
      }
      return out.sort((a, b) => b.savedAt - a.savedAt || a.name.localeCompare(b.name));
    },
    /** Remove a hero and every copy of it. */
    remove(ch) {
      const token = get(heroKey(ch));
      for (const k of token ? [SAVE + token, BACK + token, heroKey(ch)] : []) drop(k);
      if (token) latest.delete(token);
    },
    /** Damaged saves set aside: [{name, oath, cls, key}]. */
    kept: () => keys(KEPT).map((key) => { const [name, oath, cls] = key.slice(KEPT.length).split('|'); return { name, oath, cls, key }; }),
    keptText: (key) => (key.startsWith(KEPT) ? get(key) : null),
    dropKept(key) { if (key.startsWith(KEPT)) drop(key); },
    /** A hero as the text of a file, the newest state this page knows. An unreadable save leaves exactly as it was found. */
    pack(ch) {
      const { token, save, from } = api.of(ch);
      if (!token) return null;
      const best = latest.get(token) ?? save;
      if (best) return JSON.stringify({ kind: FILE_KIND, v: 1, name: ch.name, oath: ch.oath, cls: ch.cls, at: now(), save: best });
      return from === 'unreadable' ? get(SAVE + token) ?? get(BACK + token) : null;
    },
    /** Read a file: {hero, save, exists} or {error}. Nothing is written. */
    open(text, { knows = () => true } = {}) {
      const no = (error) => ({ error });
      if (typeof text !== 'string' || text.length > FILE_MAX) return no('That file is too large to be a hero.');
      let f;
      try { f = JSON.parse(text); } catch { return no('That file is not a saved hero, or it is damaged.'); }
      if (f?.kind !== FILE_KIND) return no('That file is not a saved hero.');
      if (f.v !== 1) return no('That hero was saved by a newer version of the game. Reload to update, then try again.');
      const hero = { name: f.name, oath: f.oath, cls: f.cls }, save = isObject(f.save) ? parseSave(JSON.stringify(f.save), hero) : null;
      // Saves never hold markup. A file that does was not written by the game.
      if (!save || !sound(save) || /[<>]/.test(text) || typeof hero.name !== 'string' || hero.name.includes('|') || !knows(hero)) return no('That file is damaged, so this hero cannot be brought in. Nothing here was changed.');
      return { hero, save, exists: !!api.of(hero).from };
    },
    /** Bring in a hero from open(). The one it replaces stays as the backup. */
    adopt({ hero, save }) {
      const old = api.of(hero), token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      try {
        put(SAVE + token, JSON.stringify({ ...save, token, name: hero.name }));
        if (old.save) put(BACK + token, JSON.stringify(old.save));
        put(heroKey(hero), token);
      } catch (e) {
        drop(SAVE + token); drop(BACK + token);
        return { error: reason(e) === 'full' ? 'There is no room left in this browser’s storage. Nothing was changed.' : 'This browser is not letting the game store anything. Nothing was changed.' };
      }
      if (old.from && old.from !== 'unreadable') { drop(SAVE + old.token); drop(BACK + old.token); }
      return { hero };
    },
  };
  return api;
}
