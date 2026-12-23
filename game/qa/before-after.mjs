// Labelled side-by-side sheets from two folders of same-named images (matched by path and name, whatever the extension).
//   node qa/before-after.mjs BEFORE_DIR AFTER_DIR [--out DIR] [--match text] [--rows 3] [--width 900] [--labels "Before,After"] [--title text]
// Writes one JPEG per pair (pairs/NAME.jpg) and paged sheets (sheet-01.jpg ...). Needs ImageMagick.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { args } from './showcase-lib.mjs';

const opt = args(), [before, after] = opt._;
if (!before || !after) { console.log('usage: node qa/before-after.mjs BEFORE_DIR AFTER_DIR [--out DIR] [--match text] [--rows 3] [--width 900] [--labels "Before,After"] [--title text]'); process.exit(1); }
const out = resolve(opt.out ?? 'qa/out/before-after'), width = +(opt.width ?? 900), rows = +(opt.rows ?? 3), [left, right] = (opt.labels ?? 'Before,After').split(',');
const list = (dir) => { if (!existsSync(dir)) throw new Error(`No folder ${dir}`); return new Map(readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => [f.replace(/\.\w+$/, ''), join(dir, f)])); };
const a = list(before), b = list(after), names = [...a.keys()].filter((n) => b.has(n) && (!opt.match || n.includes(opt.match))).sort();
const alone = [...[...a.keys()].filter((n) => !b.has(n)).map((n) => `${n} (only before)`), ...[...b.keys()].filter((n) => !a.has(n)).map((n) => `${n} (only after)`)];
if (alone.length) console.log(`Not paired: ${alone.join(', ')}`);
if (!names.length) { console.log('No images with the same name in both folders.'); process.exit(1); }
const magick = (argv) => { const r = spawnSync('convert', argv, { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr || r.error?.message); };
const FONT = ['/usr/share/fonts/truetype/crosextra/Carlito-Regular.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find(existsSync), font = FONT ? ['-font', FONT] : [];
const PAPER = '#101218', INK = '#f3eee4', DIM = '#a9a498', gap = Math.round(width / 75), bar = Math.round(width / 16), size = Math.round(width / 26);
const strip = (text, w, colour, points) => ['(', '-size', `${w}x${bar}`, `xc:${PAPER}`, ...font, '-pointsize', String(points), '-fill', colour, '-gravity', 'West', '-annotate', `+${gap}+0`, text.replaceAll('%', '%%').replaceAll('\\', '/'), ')'];
rmSync(join(out, 'pairs'), { recursive: true, force: true }); mkdirSync(join(out, 'pairs'), { recursive: true });
for (const f of readdirSync(out)) if (/^sheet-\d+\.jpg$/.test(f)) rmSync(join(out, f));
const pairs = names.map((name) => {
  const file = join(out, 'pairs', `${name}.jpg`); mkdirSync(dirname(file), { recursive: true });
  // The second picture takes the first one's height, so different capture sizes still line up.
  const side = (path, label) => ['(', ...strip(label, width, INK, size), '(', path, '-auto-orient', '-background', PAPER, '-alpha', 'remove', '-resize', `${width}x`, ')', '-append', ')'];
  magick([...strip(name, width * 2 + gap, DIM, Math.round(size * .8)), '(', ...side(a.get(name), left), '(', '-size', `${gap}x1`, `xc:${PAPER}`, ')', ...side(b.get(name), right), '-background', PAPER, '-gravity', 'North', '+append', ')', '-append', '-bordercolor', PAPER, '-border', `${gap}`, '-quality', '92', file]);
  return file;
});
const sheets = []; for (let i = 0; i < pairs.length; i += rows) { const file = join(out, `sheet-${String(i / rows + 1).padStart(2, '0')}.jpg`), w = width * 2 + gap * 3;
  magick([...(opt.title ? strip(opt.title, w, INK, Math.round(size * 1.3)) : []), ...pairs.slice(i, i + rows), '-background', PAPER, '-append', '-quality', '90', file]); sheets.push(file); }
console.log(`${pairs.length} pairs, ${sheets.length} sheets in ${out}\n${sheets.join('\n')}`);
