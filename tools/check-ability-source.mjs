// Aetherion uses a pinned upgrade over the original sandbox. Verify the actual
// runtime first, then run the unchanged upstream tests against their own pin.
// This never downloads files or edits the live packs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const repo = fileURLToPath(new URL('../', import.meta.url));
const runtime = join(repo, 'runtime/ability-matrix');
const source = JSON.parse(readFileSync(join(repo, 'CASTABLE_SOURCE_MANIFEST.json'), 'utf8'));
assert.equal(source.sourceCommit, '4c4a1eb6de6b17fba94c6a074d28cb6b9f32d451');
execFileSync(process.execPath, ['--test', 'tests/migration-integrity.test.mjs'], { cwd: repo, stdio: 'inherit' });

const dir = mkdtempSync(join(tmpdir(), 'aetherion-matrix-'));
try {
  for (const { sourcePath, destinationPath } of source.files) {
    const file = resolve(dir, sourcePath);
    assert.ok(file.startsWith(dir + sep));
    assert.equal(destinationPath, 'runtime/ability-matrix/' + sourcePath);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(join(repo, destinationPath), file);
  }
  const patch = gunzipSync(readFileSync(new URL('./fixtures/ability-matrix-4c4a1eb.patch.gz', import.meta.url)));
  execFileSync('git', ['apply', '--whitespace=nowarn', '-'], { cwd: dir, input: patch });
  for (const { sourcePath, sha256 } of source.files) {
    assert.equal(createHash('sha256').update(readFileSync(join(dir, sourcePath))).digest('hex'), sha256, sourcePath);
  }
  symlinkSync(join(runtime, 'node_modules'), join(dir, 'node_modules'), 'junction');
  const tests = readdirSync(join(dir, 'tests')).filter(s => s.endsWith('.test.mjs')).map(s => join('tests', s));
  assert.ok(tests.length);
  execFileSync(process.execPath, ['--test', ...tests], { cwd: dir, stdio: 'inherit' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
