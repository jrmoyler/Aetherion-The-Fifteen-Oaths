import { roadTables } from './roadTables.js';
import { reliefAsset as terrain } from './reliefAsset.js';
import { abilityChunks } from './abilityChunks.js';
import { burstForm } from './burstForm.js';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

// Wildlife (the animaJS library and the layer that places it) is one chunk, fetched after the world is up.
const chunks = (id, api) => (/[\\/]node_modules[\\/]animajs[\\/]|[\\/]src[\\/]three[\\/]wildlife[\\/]/.test(id) ? 'wildlife' : abilityChunks(id, api));

export default defineConfig({
  base: './',
  cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
  resolve: { dedupe: ['three'], alias: { 'lil-gui': 'three/addons/libs/lil-gui.module.min.js', '@shared': fileURLToPath(new URL('../shared', import.meta.url)) } },
  server: { fs: { allow: ['..'] }, proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  build: { rollupOptions: { output: { onlyExplicitManualChunks: true, manualChunks: chunks }, input: { game: fileURLToPath(new URL('./index.html', import.meta.url)), review: fileURLToPath(new URL('./review.html', import.meta.url)) } }, target: 'es2022', outDir: 'dist', chunkSizeWarningLimit: 3500, assetsInlineLimit: 0 },
  worker: { format: "es", plugins: () => [reliefAsset()] },
  plugins: [
    reliefAsset(true), burstForm(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: false, // public/manifest.webmanifest is authored by hand (ui owner)
      workbox: {
        globPatterns: [
          '**/*.{js,css,html,webmanifest,woff2}', 'icons/*.png', 'ui/*.webp', 'ui/realm/*.webp', 'ui/roads/*.webp', 'districts/*.glb', 'districts/surfaces/*.webp',
          'assets/icons/oath-*.webp', 'assets/saga-seal.glb', 'assets/estates/*.{webp,bin}', 'assets/sanctuary/*.bin', 'assets/**/manifest.json', 'assets/*.hdr', 'textures/**/*.{png,jpg,jpeg,webp}',
          // The renderer loads these summon rigs before the title screen becomes interactive.
          'assets/ability-source/{handcast,casting}/models/*.glb',
          'assets/ability-source/linear-extended/models/snake.glb',
        ],
        // Wildlife is not needed to start playing: its code and its models are cached when first used, not at install.
        // Likewise the Spellbook's effect packs, table and pictures: cached when a cast or a page first needs them.
        globIgnores: ['**/wildlife-*.js', 'animals/**', 'assets/pack-*.js', 'assets/renderer-*.js', 'assets/eteru-*.js', 'assets/text.generated-*.js', 'spellbook-art/**'],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 14 * 1024 * 1024,
        navigateFallbackDenylist: [/\/ws(?:\/|$)/, /\/api(?:\/|$)/, /\/assets\//],
        runtimeCaching: [
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/.*\.(glb|ktx2|bin|png|jpe?g|webp|json)$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'aetherion-assets-v3', cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 160, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true } } },
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/wildlife-[^/]+\.js$/.test(url.pathname),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-wildlife-code-v1', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 4, purgeOnQuotaError: true } } },
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && (/\/assets\/(pack|renderer|eteru|text\.generated)-[^/]+\.js$/.test(url.pathname) || /\/spellbook-art\/[^/]+\.webp$/.test(url.pathname)),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-spellbook-v1', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 80, purgeOnQuotaError: true } } },
          // 53 packs, two files each. A realm needs about a dozen of the small ones; the cap leaves room for all 106.
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/animals\/[^/]+\.glb$/.test(url.pathname),
            handler: 'CacheFirst', options: { cacheName: 'aetherion-animals-v1', cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 24 * 60 * 60, purgeOnQuotaError: true } } },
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
