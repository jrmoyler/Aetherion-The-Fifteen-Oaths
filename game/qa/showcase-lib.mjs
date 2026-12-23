// Shared plumbing of the showcase tools: options, dev server, browser, files. Run everything from game/.
//   SHOWCASE_OUT   output folder (default qa/out/showcase, not in git)
//   BASE           a running `npx vite --port N` to use; without it each job starts its own server on a free port
//   CHROMIUM       browser binary
import { chromium } from 'playwright';
import { existsSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
export const OUT = resolve(process.env.SHOWCASE_OUT ?? 'qa/out/showcase');
export function args(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) { if (!argv[i].startsWith('--')) out._.push(argv[i]); else out[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; }
  return out;
}
export async function serve() {
  if (process.env.BASE) return { base: process.env.BASE.replace(/\/?$/, '/'), close() {} };
  const { createServer } = await import('vite'), server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, logLevel: 'error', cacheDir: process.env.VITE_CACHE_DIR });
  await server.listen(); return { base: server.resolvedUrls.local[0], close: () => server.close() };
}
const BROWSER = process.env.CHROMIUM ?? ['/opt/pw-browsers/chromium'].find(existsSync);
export const launch = () => chromium.launch({ executablePath: BROWSER, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--font-render-hinting=none'] });
/** Whole files only: an interrupted job never leaves half a frame for the next one to skip. */
export function save(file, data) { const bytes = typeof data === 'string' ? Buffer.from(data.slice(data.indexOf(',') + 1), 'base64') : data; writeFileSync(`${file}.part`, bytes); renameSync(`${file}.part`, file); }
