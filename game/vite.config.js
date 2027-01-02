import { roadTables } from './roadTables.js';
import { reliefAsset as terrain } from './reliefAsset.js';
import { abilityChunks } from './abilityChunks.js';
import { burstForm } from './burstForm.js';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { OFFLINE_CACHES } from './offlineCaches.js';

// Wildlife (the animaJS library and the layer that places it) is one chunk, fetched after the world is up.
// The realms' animals and the bodies of their own are one chunk: whoever needs the one needs the other.
// The small tables of the lived-in world (places, homes, trades, carts, weather, what meets what and what an Oath runs on) are one chunk too: the same menus and the
// same land ask for them, and a file each would cost a first visit eight requests for sixty kilobytes.
const LIVED_IN = /[\\/]shared[\\/](ability-elements|meetings|oath-costs|places|town|town-spots|standing\.generated|homes|household|home-ground|home-plots\.generated|trades|trade|coaches|gifts|gift-spots|weather|realm-weather|environment)\.js$/;
const chunks = (id, api) => (LIVED_IN.test(id) ? 'lived-in' : /[\\/]shared[\\/](beasts|own-bodies)\.js$/.test(id) ? 'beasts' : /[\\/]node_modules[\\/]animajs[\\/]|[\\/]src[\\/]three[\\/]wildlife[\\/]/.test(id) ? 'wildlife' : abilityChunks(id, api));

const plan = offlinePlan();
export default defineConfig({
  base: './',
  cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
  resolve: { dedupe: ['three'], alias: { 'lil-gui': 'three/addons/libs/lil-gui.module.min.js', '@shared': fileURLToPath(new URL('../shared', import.meta.url)) } },
  server: { fs: { allow: ['..'] }, proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  build: { rollupOptions: { output: { onlyExplicitManualChunks: true, manualChunks: chunks }, input: { game: fileURLToPath(new URL('./index.html', import.meta.url)), review: fileURLToPath(new URL('./review.html', import.meta.url)) } }, target: ['es2022', 'chrome94', 'edge94', 'firefox93', 'safari15.4'], outDir: 'dist', chunkSizeWarningLimit: 3500, assetsInlineLimit: 0 },
  worker: { format: "es", plugins: () => [reliefAsset()] },
  plugins: [
    reliefAsset(true), burstForm(), plan.plugin,
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: false, // public/manifest.webmanifest is authored by hand (ui owner)
      workbox: {
        // Everything the game can ask for, at full quality. Only the shell among it is fetched at install (see
        // offlinePlan); the rest is written to offline.json, which core/offlineFill.js works through behind the game.
        // test/release-size.mjs fails when a built file is in neither and not named in offlineCaches.js as no part of the game.
        globPatterns: ['**/*.{js,css,html,webmanifest,woff2,json,glb,webp,png,jpg,jpeg,bin,hdr,ktx2}'],
        globIgnores: ['review.html', 'assets/**/viewer.html', 'assets/review-*', 'offline.json', 'animals/.synced.json'],
        manifestTransforms: [plan.split],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 32 * 1024 * 1024,
        navigateFallbackDenylist: [/\/ws(?:\/|$)/, /\/api(?:\/|$)/, /\/assets\//],
        runtimeCaching: OFFLINE_CACHES,
      },
    }),
  ],
});

// Resolve identical files for the title, the minimap and the simulation.
// Only the entry build emits files and adds preload tags.
function reliefAsset(publish = false) {
  return [terrain(publish), roadTables(publish)];
}

// What a first visit installs, and what can wait. The shell is the page, the styles, the icons and the code that the
// title and the hero picker run: every chunk reached from the entry without passing through the world. All the rest is
// listed for the fill that runs once somebody is playing: code first, then the places, the creatures and what heroes carry,
// then the people, and the animals, half of it all, last.
function offlinePlan() {
  const code = new Set(), enter = new Set(), late = [/^assets\/.*\.js$/, /^ui\//, /^assets\/[^/]*\.(glb|hdr)$|manifest\.json$/, /^assets\/(estates|sanctuary|icons)\//, /^districts\/surfaces\//, /^districts\//, /^textures\//, /^assets\/ability-source\//, /^assets\/creatures\//, /^assets\/arsenal\//, /^spellbook-art\//, /^assets\/characters\/(?!folk\/)/, /^assets\/characters\/folk\//, /^animals\//];
  const rank = (url) => { const n = late.findIndex((test) => test.test(url)); return n < 0 ? late.length : n; };
  return {
    plugin: {
      name: 'offline-shell', apply: 'build',
      generateBundle(_options, bundle) {
        // A chunk that also lends code to another has no facade; the module it was made for is the last one in it.
        const home = (file) => bundle[file]?.facadeModuleId ?? bundle[file]?.moduleIds?.at(-1) ?? '';
        const visit = (file) => {
          const chunk = bundle[file]; if (!chunk || chunk.type !== 'chunk' || code.has(file)) return; code.add(file);
          for (const next of chunk.imports) visit(next);
          for (const next of chunk.dynamicImports) if (/[\\/]src[\\/](ui|net)[\\/]|virtual_pwa|workbox-window/.test(home(next) || next)) visit(next);
        };
        for (const [file, chunk] of Object.entries(bundle)) if (chunk.type === 'chunk' && chunk.isEntry && chunk.name === 'game') {
          visit(file);
          // What pressing Play is about to import: the world, the actors and the effect packs, with all they import themselves.
          const follow = (name) => { const next = bundle[name]; if (!next || next.type !== 'chunk' || code.has(name) || enter.has(name)) return; enter.add(name); next.imports.forEach(follow); next.dynamicImports.filter((d) => /[\\/]source-packs[\\/](?!eteru)|motion-bank|hand-bank|[\\/]arsenal\.js/.test(home(d))).forEach(follow); };
          chunk.dynamicImports.filter((d) => /[\\/]src[\\/](three|combat)[\\/](?!wildlife)|shared[\\/]eteru/.test(home(d))).forEach(follow);
        }
      },
    },
    split(entries) {
      const tables = /^assets\/(relief|ability-data|district-gates)-[^/]+\.js$/, wanted = ({ url }) => code.has(url) || tables.test(url) || /\.(css|webmanifest)$|^index\.html$|^icons\/|^ui\/[^/]+\.webp$|^assets\/characters\/manifest\.json$/.test(url);
      const rest = entries.filter((e) => !wanted(e)).sort((a, b) => rank(a.url) - rank(b.url) || a.size - b.size);
      writeFileSync(new URL('./dist/offline.json', import.meta.url), JSON.stringify({ enter: rest.filter((e) => enter.has(e.url)).map((e) => e.url), files: rest.map((e) => [e.url, e.size, createHash('md5').update(readFileSync(new URL(`./dist/${e.url}`, import.meta.url))).digest('hex').slice(0, 8)]) }));
      return { manifest: entries.filter(wanted) };
    },
  };
}
