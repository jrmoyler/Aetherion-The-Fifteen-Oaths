// The service worker's shelves for everything beyond the title. Used by vite.config.js to write the worker and by
// test/release-size.mjs to prove that every file of the offline plan has a shelf with room for it.
//
// The caps are only a guard against years of superseded files. Each stands well above what the whole game puts on its
// shelf, and nothing expires with age: a copy made for a journey without a network must still be there at the end of it.
// (Each `urlPattern` is written into the worker as text, so it may use nothing from outside itself.)
const shelf = (cacheName, handler, maxEntries, urlPattern) => ({ urlPattern, handler, options: { cacheName, cacheableResponse: { statuses: [200] }, expiration: { maxEntries, purgeOnQuotaError: false } } });

export const OFFLINE_CACHES = [
  // Named after their contents: whoever asks for one again gets the same bytes, so the first copy is final.
  shelf('aetherion-code-v1', 'CacheFirst', 1500, ({ url, sameOrigin }) => sameOrigin && /\/assets\/[^/]+-[\w-]{8,}\.(js|css|hdr)$/.test(url.pathname)),
  shelf('aetherion-spellbook-v1', 'CacheFirst', 400, ({ url, sameOrigin }) => sameOrigin && /\/spellbook-art\/[^/]+\.webp$/.test(url.pathname)),
  // 53 packs of animals, near and far.
  shelf('aetherion-animals-v1', 'CacheFirst', 400, ({ url, sameOrigin }) => sameOrigin && /\/animals\/[^/]+\.glb$/.test(url.pathname)),
  // Places, pictures and models: there without a network, and freshened when there is one.
  shelf('aetherion-assets-v4', 'StaleWhileRevalidate', 4000, ({ url, sameOrigin }) => sameOrigin && (/\/(districts|ui|textures)\/.*\.(glb|webp|jpe?g|png)$/.test(url.pathname) || /\/assets\/.*\.(glb|ktx2|bin|hdr|png|jpe?g|webp|json)$/.test(url.pathname))),
];
/** Shelves of earlier releases, cleared by core/offlineFill.js once their contents have been replaced. */
export const RETIRED_CACHES = ['aetherion-wildlife-code-v1', 'aetherion-assets-v1', 'aetherion-assets-v2', 'aetherion-assets-v3'];

/** Built files that no player's game asks for: the review rooms, their puppet, credits and the plan itself. */
export const NOT_THE_GAME = [/^review\.html$/, /(^|\/)viewer\.html$/, /^assets\/review-[^/]+$/, /^assets\/dummy-[^/]+\.fbx$/, /\.(md|txt)$/, /^(sw|workbox-[^/]+)\.js$/, /^offline\.json$/, /^favicon\.ico$/, /^animals\/\.synced\.json$/];
