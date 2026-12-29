// node tools/world/wild-shapes.mjs    Sculpts the rock, ice and wood of the wilds (game/src/three/wildShapes.js) into
// game/public/assets/sanctuary/shapes.bin, so that coming near a realm costs the game a download and no thinking.
// realmLandmarks.test.mjs notices when the file is older than the code.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { SHAPES, packShapes } from '../../game/src/three/wildShapes.js';

const out = new URL('../../game/public/assets/sanctuary/shapes.bin', import.meta.url), raw = packShapes(Object.fromEntries(Object.entries(SHAPES).map(([name, make]) => [name, make()])));
if (process.argv[1] === fileURLToPath(import.meta.url)) { const file = gzipSync(raw, { level: 9 }); writeFileSync(out, file); console.log(`shapes.bin ${(file.length / 1024).toFixed()} KB, ${(raw.length / 1024).toFixed()} KB unpacked`); }
