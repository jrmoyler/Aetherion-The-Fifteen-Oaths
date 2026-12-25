// Pinned, repeatable import of jrmoyler/Ability-Matrix into runtime/ability-matrix.
//
//   node tools/import-ability-matrix.mjs <Ability-Matrix clone> [--pin <commit>] [--check]
//
// Reads the upstream tree at one commit straight from the clone's object store (the clone's working
// tree is never touched or trusted), copies every file in SCOPE byte-for-byte, re-applies the game's
// recorded integration patches by three-way merge, and rewrites the SHA-256 manifest
// (docs/upgrades/ability-source-import.json) and the patch record (source-integration-patches.json).
//
//   --pin <commit>  move to a new upstream commit (full 40-character id). Without it the commit
//                   already recorded in the manifest is used, so a re-run reproduces the same tree.
//   --check         change nothing; fail if any imported file differs from upstream at the pin
//                   for a reason that is not a recorded patch.
//
// Not imported, on purpose: upstream docs/, evidence/, review frames, the standalone vfx-shots packs
// (the game runs the copies vendored under packs/sandbox/src/vendor), tests, capture tools and the
// editor's public models. The frozen 100-castable snapshot (CASTABLE_SOURCE_MANIFEST.json) keeps every
// file it lists; a file upstream later deleted stays, a file upstream changed is recorded here.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const REPOSITORY = 'https://github.com/jrmoyler/Ability-Matrix';
export const DEST = 'runtime/ability-matrix';
/** Upstream paths the game needs. A trailing slash imports the whole directory. */
export const SCOPE = [
  'packs/sandbox/src/',
  'packs/linear/src/', 'packs/linear-ext/src/', 'packs/linear-extended/src/',
  'packs/casting/src/', 'packs/handcast/src/', 'packs/collective/src/',
  'presets/eteru/',
  'packs/sandbox/public/licenses/',
  'packs/sandbox/public/spellbook-art/',
  'scripts/eteru-catalog.mjs', 'scripts/eteru-balance.mjs', 'tools/vendor-eteru.mjs',
];
/** Read by tools/build-eteru-catalog.mjs for upstream's own review verdicts; never copied. */
export const GATE_INPUTS = ['docs/eteru-review/arena.csv', 'docs/eteru-review/balance.csv'];

const root = new URL('../', import.meta.url);
const abs = (p) => new URL(p, root);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const inScope = (p) => SCOPE.some((s) => (s.endsWith('/') ? p.startsWith(s) : p === s));

export function upstream(clone) {
  const git = (args, opts = {}) => execFileSync('git', ['-C', clone, ...args], { maxBuffer: 1 << 30, ...opts });
  return {
    head: () => git(['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    has: (commit) => { try { return git(['cat-file', '-t', commit], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === 'commit'; } catch { return false; } },
    /** Map of upstream path -> blob id for every file in scope at the commit. */
    tree(commit) {
      const out = git(['ls-tree', '-r', '-z', commit, '--', ...SCOPE.map((s) => s.replace(/\/$/, ''))], { encoding: 'utf8' });
      const files = new Map();
      for (const row of out.split('\0')) {
        const m = /^(\d+) blob ([0-9a-f]+)\t(.+)$/.exec(row);
        if (m && inScope(m[3])) files.set(m[3], m[2]);
      }
      return files;
    },
    blob: (id) => git(['cat-file', 'blob', id]),
    show(commit, file) { try { return git(['show', `${commit}:${file}`], { stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } },
  };
}

function mergeFile(ours, base, theirs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'matrix-merge-'));
  try {
    const f = (n, b) => { const p = path.join(dir, n); fs.writeFileSync(p, b); return p; };
    return execFileSync('git', ['merge-file', '-p', f('ours', ours), f('base', base), f('theirs', theirs)], { maxBuffer: 1 << 28 });
  } catch (e) {
    return null; // conflict (exit status = number of conflicts)
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

export function run({ clone, pin, check = false, log = console.log }) {
  const src = upstream(clone);
  const importUrl = abs('docs/upgrades/ability-source-import.json');
  const patchUrl = abs('docs/upgrades/source-integration-patches.json');
  const recorded = JSON.parse(fs.readFileSync(importUrl));
  const previous = recorded.commit;
  const commit = pin ?? previous;
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Pin must be a full 40-character commit id');
  if (!src.has(commit)) throw new Error(`Commit ${commit} is not in the clone. Fetch it first (git fetch --depth=600 origin main).`);
  const frozenManifest = JSON.parse(fs.readFileSync(abs('CASTABLE_SOURCE_MANIFEST.json')));
  const frozen = new Map(frozenManifest.files.map((f) => [f.destinationPath, f.sha256]));
  const patches = JSON.parse(fs.readFileSync(patchUrl));
  const patchOf = new Map(patches.map((p) => [p.path, p]));
  const tree = src.tree(commit);
  if (!tree.size) throw new Error('Nothing in scope at ' + commit);

  const files = [], problems = [], stats = { copied: 0, unchanged: 0, merged: 0, added: 0, bytes: 0 };
  const keptPatches = [];
  for (const [file, id] of [...tree].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const dest = `${DEST}/${file}`, theirs = src.blob(id), theirSha = sha(theirs);
    const local = fs.existsSync(abs(dest)) ? fs.readFileSync(abs(dest)) : null;
    if (frozen.get(dest) !== theirSha) files.push({ path: dest, sha256: theirSha });
    stats.bytes += theirs.length;
    const patch = patchOf.get(dest);
    if (!patch) {
      if (local && sha(local) === theirSha) { stats.unchanged++; continue; }
      if (check) { problems.push(`${dest}: differs from upstream at ${commit.slice(0, 8)} with no recorded patch`); continue; }
      fs.mkdirSync(path.dirname(abs(dest).pathname), { recursive: true });
      fs.writeFileSync(abs(dest), theirs);
      local ? stats.copied++ : stats.added++;
      continue;
    }
    // A recorded integration patch: carry the game's change over upstream's.
    if (!local) { problems.push(`${dest}: patched file is missing`); continue; }
    if (sha(local) === theirSha) { log('patch absorbed upstream, dropped:', dest); continue; }
    let next = local;
    if (patch.upstreamSHA256 !== theirSha) {
      const base = [previous, frozenManifest.sourceCommit].map((c) => src.has(c) && src.show(c, file)).find((b) => b && sha(b) === patch.upstreamSHA256);
      if (!base) { problems.push(`${dest}: cannot find the upstream base ${patch.upstreamSHA256.slice(0, 12)} of this patch in the clone`); continue; }
      next = mergeFile(local, base, theirs);
      if (!next) { problems.push(`${dest}: the recorded patch conflicts with upstream; merge by hand, then re-run`); continue; }
      if (check) { problems.push(`${dest}: patch is recorded against an older upstream file`); continue; }
      if (sha(next) === theirSha) { fs.writeFileSync(abs(dest), theirs); log('patch absorbed upstream, dropped:', dest); continue; }
      fs.writeFileSync(abs(dest), next);
      stats.merged++;
    }
    keptPatches.push({ ...patch, upstreamSHA256: theirSha, sha256: sha(next) });
  }
  // Patches outside the import scope (none today) keep their record untouched.
  for (const p of patches) if (!tree.has(p.path.slice(DEST.length + 1)) && fs.existsSync(abs(p.path))) keptPatches.push(p);
  // Files this repository holds inside an imported directory that upstream does not have at the pin.
  const strays = [];
  for (const scope of SCOPE.filter((s) => s.endsWith('/'))) {
    const dir = abs(`${DEST}/${scope}`).pathname;
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!e.isFile()) continue;
      const rel = path.posix.join(scope, path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join('/'));
      if (!tree.has(rel) && !frozen.has(`${DEST}/${rel}`)) strays.push(`${DEST}/${rel}`);
    }
  }
  if (strays.length) {
    if (check) problems.push(`${strays.length} file(s) upstream does not have at the pin, e.g. ${strays[0]}`);
    else for (const s of strays) fs.rmSync(abs(s));
  }
  if (problems.length) throw new Error('Import stopped:\n  ' + problems.join('\n  '));
  if (!check) {
    fs.writeFileSync(importUrl, JSON.stringify({ repository: REPOSITORY, commit, previousCommit: commit === previous ? recorded.previousCommit : previous, scope: SCOPE, files }, null, 1) + '\n');
    fs.writeFileSync(patchUrl, JSON.stringify(keptPatches, null, 2) + '\n');
  }
  log(`${check ? 'checked' : 'imported'} ${commit}: ${tree.size} upstream files in scope (${(stats.bytes / 1048576).toFixed(1)} MB), ` +
    `${stats.added} added, ${stats.copied} replaced, ${stats.merged} patches re-applied, ${stats.unchanged} already identical, ` +
    `${strays.length} removed; ${files.length} differ from the frozen snapshot; ${keptPatches.length} patches on record`);
  return { commit, previous, files, patches: keptPatches, stats, strays };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const clone = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--pin');
  if (!clone || !fs.existsSync(path.join(clone, '.git'))) { console.error('Usage: node tools/import-ability-matrix.mjs <Ability-Matrix clone> [--pin <commit>] [--check]'); process.exit(2); }
  const pin = args.includes('--pin') ? args[args.indexOf('--pin') + 1] : undefined;
  try { run({ clone: path.resolve(clone), pin, check: args.includes('--check') }); }
  catch (e) { console.error(e.message); process.exit(1); }
}
