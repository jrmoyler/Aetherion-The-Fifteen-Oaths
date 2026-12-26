// Kept for the documented rebuild command. The import, the SHA-256 manifest and the patch record
// are now one step: see tools/import-ability-matrix.mjs.
// Usage: node tools/record-ability-source-import.mjs <path-to-Ability-Matrix>   (verifies, changes nothing)
import { run } from './import-ability-matrix.mjs';
import path from 'node:path';
run({ clone: path.resolve(process.argv[2]), check: true });
