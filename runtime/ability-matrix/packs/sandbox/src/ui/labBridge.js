/**
 * One spellbook. When the arena runs inside the Matrix page, its lab entries
 * (Foundry casts, signature reactions, mutation probes, signature domains) are
 * listed in the page's spellbook instead of a second book in the arena. The
 * page asks the arena to cast or open one with {matrix:'openLab', uid, cast}.
 *
 * Saved creations from every lab are read by the page straight from
 * localStorage (same origin); this bridge only re-announces the list when one
 * is saved.
 */
import { practiceEntries, creationEntries, selectPractice, castPractice } from './practiceCatalog.js';

const fields = ({ uid, id, kind, creation, label, element, hint, score }) => ({ uid, id, kind, creation, label, element, hint, score });

export function installLabBridge(app) {
  const parent = window.parent;
  if (!parent || parent === window) return null;
  const post = message => parent.postMessage(message, location.origin);
  const announce = () => post({
    matrix: 'labCatalog',
    entries: [...practiceEntries, ...creationEntries()].map(fields),
  });
  async function open(uid, cast) {
    const entry = [...practiceEntries, ...creationEntries()].find(e => e.uid === uid);
    if (!entry) return post({ matrix: 'labResult', uid, ok: false, reason: 'Not in the spellbook any more' });
    if (cast) {
      const result = await castPractice(app, entry);
      post({ matrix: 'labResult', uid, ok: result.ok, reason: result.reason });
      if (result.ok) post({ matrix: 'cast', uid, fired: true });
      return;
    }
    await selectPractice(app, entry);
    post({ matrix: 'labResult', uid, ok: true });
  }
  window.addEventListener('message', event => {
    const d = event.data;
    if (event.source !== parent || event.origin !== location.origin || d?.matrix !== 'openLab' || typeof d.uid !== 'string') return;
    open(d.uid, d.cast === true).catch(error => post({ matrix: 'labResult', uid: d.uid, ok: false, reason: error.message }));
  });
  window.addEventListener('matrix:creations', announce);
  announce();
  return { announce };
}
