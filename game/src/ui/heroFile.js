// A hero as a file on the player's own disk. Loaded when somebody asks for one.
import { levelShown } from './heroStage.js';

export function saveText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
const plain = (name) => name.normalize('NFKD').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'hero';
/** Returns the file's name, or null when there is nothing to write. */
export function saveHeroFile(saves, hero) {
  const text = saves.pack(hero);
  if (!text) return null;
  const { save } = saves.of(hero), level = save && levelShown(save), file = `aetherion-${plain(hero.name)}${level ? `-level-${level}` : '-damaged'}.json`;
  saveText(file, text);
  return file;
}
