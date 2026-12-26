// Use the same shipped records as the outer Matrix, including non-slot actions.
import base from '../../../../presets/catalog.json' with { type: 'json' };
import atelier from '../../../../presets/atelier/catalog.json' with { type: 'json' };
import expansion from '../../../../presets/expansion/catalog.json' with { type: 'json' };
import mechanics from '../../../../presets/mechanics/catalog.json' with { type: 'json' };

import eteru from '../../../../presets/eteru/catalog.json' with { type: 'json' };
import { inEteruScope, searchQuery } from '../../../../presets/eteru/spellbook.js';

export const arenaEntries = [base, atelier, expansion, mechanics, eteru]
  .flatMap(catalog => catalog.abilities)
  .filter(entry => entry.status === 'live')
  .filter(entry => entry.kind !== 'move' || entry.move || entry.action) // Walk, run, drive and idle are input tips.
  .sort((a, b) => a.label.localeCompare(b.label, 'en'));

export function findEntries(query, collection, entries = arenaEntries, element = '') {
  const matches = searchQuery(query);
  return entries.filter(a =>
    (!element || a.element === element) &&
    (!collection || collection === a.kind || collection === a.family || inEteruScope(a, collection)) &&
    matches(a));
}

export function playEntry(api, entry, aim = false) {
  api.stopAuto();
  if (entry.kind === 'mechanic') return aim ? api.selectMechanic(entry.uid) : api.castMechanic(entry.uid);
  if (entry.kind === 'buff') return api.runAction(entry.pack, entry.action || entry.id);
  if (entry.kind === 'move') return entry.move ? api.move(entry.move) : api.action(entry.action);
  if (aim && entry.kind === 'ability') return api.arm(entry.uid);
  return api.cast(entry.uid);
}
