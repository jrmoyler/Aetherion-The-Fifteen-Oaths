import { roadTables } from './roadTables.js';
import { reliefAsset as terrain } from './reliefAsset.js';
import { abilityChunks } from './abilityChunks.js';
import { burstForm } from './burstForm.js';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

// Wildlife (the animaJS library and the layer that places it) is one chunk, fetched after the world is up.
const chunks = (id, api) => (/[\\/]node_modules[\\/]animajs[\\/]|[\\/]src[\\/]three[\\/]wildlife[\\/]/.test(id) ? 'wildlife' : abilityChunks(id, api));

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
        // Everything an installed copy should hold in the end. Only the shell among it is fetched at install (see
        // offlinePlan); the rest is written to offline.json, which core/offlineFill.js works through behind the game.
        globPatterns: [
          '**/*.{js,css,html,webmanifest,woff2}', 'icons/*.png', 'ui/*.webp', 'ui/realm/*.webp', 'ui/hero/*.webp', 'ui/roads/*.webp', 'districts/*.glb', 'districts/surfaces/*.webp',
          'assets/icons/oath-*.webp', 'assets/*.glb', 'assets/estates/*.{webp,bin}', 'assets/sanctuary/*.bin', 'assets/**/manifest.json', 'assets/*.hdr', 'textures/**/*.{png,jpg,jpeg,webp}',
          'assets/ability-source/{handcast,casting}/models/*.glb',
          'assets/ability-source/linear-extended/models/snake.glb',
        ],
        // Wildlife is not needed to start playing: its code and its models are cached when first used, not at install.
        // Likewise the Spellbook's effect packs, table and pictures: cached when a cast or a page first needs them.
        globIgnores: ['**/wildlife-*.js', 'animals/**', 'assets/pack-*.js', 'assets/renderer-*.js', 'assets/eteru-*.js', 'assets/text.generated-*.js', 'spellbook-art/**', 'review.html', 'assets/**/viewer.html', 'assets/review-*'],
        manifestTransforms: [plan.split],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 14 * 1024 * 1024,
        navigateFallbackDenylist: [/\/ws(?:\/|$)/, /\/api(?:\/|$)/, /\/assets\//],
        runtimeCaching: [
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/wildlife-[^/]+\.js$/.test(url.pathname),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-wildlife-code-v1', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 4, purgeOnQuotaError: true } } },
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && (/\/assets\/(pack|renderer|eteru|text\.generated)-[^/]+\.js$/.test(url.pathname) || /\/spellbook-art\/[^/]+\.webp$/.test(url.pathname)),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-spellbook-v1', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 80, purgeOnQuotaError: true } } },
          // 53 packs, two files each. A realm needs about a dozen of the small ones; the cap leaves room for all 106.
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/animals\/[^/]+\.glb$/.test(url.pathname),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-animals-v1', cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 24 * 60 * 60, purgeOnQuotaError: true } } },
          // Named after their contents: whoever asks for one again gets the same bytes, so the first copy is final.
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/[^/]+-[\w-]{8,}\.(js|css|hdr)$/.test(url.pathname),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-code-v1', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 500, maxAgeSeconds: 60 * 24 * 60 * 60, purgeOnQuotaError: true } } },
          // Places, pictures and models: whatever has been seen is there without a network, and freshened when there is one.
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && (/\/(districts|ui|textures)\/.*\.(glb|webp|jpe?g|png)$/.test(url.pathname) || /\/assets\/.*\.(glb|ktx2|bin|hdr|png|jpe?g|webp|json)$/.test(url.pathname)),
            handler: 'StaleWhileRevalidate', options: { cacheName: 'aetherion-assets-v3', cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 700, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true } } },
        ],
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
// listed, code first and the heaviest models last, for the fill that runs once somebody is playing.
function offlinePlan() {
  const code = new Set(), enter = new Set(), late = [/^assets\/.*\.js$/, /^ui\//, /^assets\/[^/]*\.(glb|hdr)$|manifest\.json$/, /^assets\/(estates|sanctuary|icons)\//, /^districts\/surfaces\//, /^districts\//];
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
      writeFileSync(new URL('./dist/offline.json', import.meta.url), JSON.stringify({ enter: rest.filter((e) => enter.has(e.url)).map((e) => e.url), files: rest.map((e) => [e.url, e.size]) }));
      return { manifest: entries.filter(wanted) };
    },
  };
}
