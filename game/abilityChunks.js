// Keep framework singletons in the normal Rollup graph. Only assign the
// authored implementations, never their transitive dependencies.
export function abilityChunks(id) {
  const path = id.split('/packs/sandbox/src/')[1];
  if (!path) return;
  const codex = /(Ability|Materials)\.js$/.test(path) && /^(?:abilities|materials|assets)\/codex\/(\w)/i.exec(path);
  if (codex) {
    const initial = codex[1].toUpperCase();
    return 'codex-' + (initial < 'F' ? 'a-e' : initial < 'M' ? 'f-l' : initial < 'S' ? 'm-r' : 's-z');
  }
  if (path.startsWith('abilities/expansion-2026/')) return 'expansion';
  if (path.startsWith('atelier/')) return 'atelier';
  if (path.startsWith('vendor/vfx-shots-2/')) return 'shots-2';
}
