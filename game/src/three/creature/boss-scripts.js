// Boss scripts from the sim stream (`shared/sim/bosses.js`, BOSS_SCRIPTS), read without depending on them: the
// glob matches nothing until that file exists, and then loads it on demand, the first time a boss is in view.
const found = import.meta.glob('../../../../shared/sim/bosses.js');
let scripts = null, loading = null;

export function loadBossScripts() {
  if (scripts || loading) return loading ?? Promise.resolve(scripts);
  const load = Object.values(found)[0];
  loading = (load ? load() : Promise.resolve(null)).then((m) => { scripts = m?.BOSS_SCRIPTS ?? {}; return scripts; }).catch(() => (scripts = {}));
  return loading;
}
/** BOSS_SCRIPTS[id] once loaded, else null. Never throws. */
export const bossScript = (id) => scripts?.[id] ?? null;
/** What the cast bar calls a move: the script's label, else the move id in plain words. */
export function moveLabel(id, move) {
  if (!move) return '';
  return bossScript(id)?.moves?.[move]?.label ?? String(move).replace(/^mob\//, '').replace(/[-_/]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
