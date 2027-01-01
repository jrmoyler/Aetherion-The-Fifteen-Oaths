import { cutVisits, forgiveVisits } from './lastVisit.js';
// Device capability tiers. Every visual module reads ctx.quality and must degrade gracefully.
//   renderScale   internal resolution multiplier (dynamic resolution may lower it further)
//   msaa          hardware multisample count on the scene render target (1 = FXAA only)
//   shadowFilter  'medium' (1 texel) | 'high' (wider) PCF disc; softShadows = contact hardening instead (three/softShadows.js)
//   ssao          GTAO, and with it the resolved scene depth that light shafts and motion blur read (high, ultra)
//   depthOfField  samples of the disc that softens the far distance (three/depthOfField.js); 0 = none, and it needs ssao's depth
//   water         'reflective' draws the shore into a mirror; 'sky' and 'simple' shade only the sky into the water (three/ground/water.js)
//   anisotropy    texture anisotropic filtering level (clamped to the GPU cap)
const TIERS = {
  low: { name: 'low', renderScale: 0.8, shadows: false, shadowSize: 1024, cascades: 1, ssao: false, depthOfField: 0, bloom: false, grass: 0.15, drawDistance: 650, particles: 0.35, water: 'simple', fxaa: true, msaa: 1, shadowFilter: 'medium', softShadows: false, anisotropy: 4 },
  medium: { name: 'medium', renderScale: 0.9, shadows: true, shadowSize: 1024, cascades: 2, ssao: false, depthOfField: 0, bloom: true, grass: 0.45, drawDistance: 1000, particles: 0.6, water: 'sky', fxaa: true, msaa: 1, shadowFilter: 'medium', softShadows: false, anisotropy: 8 },
  high: { name: 'high', renderScale: 1, shadows: true, shadowSize: 2048, cascades: 3, ssao: true, depthOfField: 28, bloom: true, grass: 0.8, drawDistance: 1500, particles: 1, water: 'reflective', fxaa: true, msaa: 4, shadowFilter: 'high', softShadows: false, anisotropy: 16 },
  ultra: { name: 'ultra', renderScale: 1, shadows: true, shadowSize: 4096, cascades: 4, ssao: true, depthOfField: 40, bloom: true, grass: 1, drawDistance: 2200, particles: 1, water: 'reflective', fxaa: true, msaa: 4, shadowFilter: 'high', softShadows: true, anisotropy: 16 },
};

// iPadOS can report a Mac platform and a fine pointer with a trackpad.
export function appleTouch(nav = globalThis.navigator) {
  return /iPhone|iPod|iPad/.test(nav?.userAgent) || (/Mac/.test(nav?.platform) && nav.maxTouchPoints > 1);
}
export const isTouch = () => typeof window !== 'undefined' && (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && matchMedia('(pointer: coarse)').matches;

/** Rough GPU class from the unmasked renderer string: 'discrete' | 'integrated' | 'software' | 'unknown'. */
export function classifyGpu(renderer) {
  const r = String(renderer || '').toLowerCase();
  if (!r) return 'unknown';
  if (/swiftshader|llvmpipe|softpipe|mesa offscreen|basic render/.test(r)) return 'software';
  // Names that sound like a card but are not: Radeon graphics inside a processor ("Radeon(TM) Graphics", "Vega 8
  // Graphics", "780M") and the smallest GeForce chips. Taken for 'unknown' or 'discrete' they were handed the high tier.
  if (/radeon(\(tm\))? (rx )?(graphics|vega \d{1,2}\b(?! ?(56|64))|\d{3}m\b|r[2-7]\b|hd \d)|geforce (mx ?\d|gt ?\d|9\d0m|8\d0m)/.test(r) && !/vega (56|64)/.test(r)) return 'integrated';
  if (/\b(rtx|gtx|geforce|quadro|radeon (rx|pro|vii)|rx \d{3,4}|arc(\(tm\))? [ab]\d+m?|apple m\d|apple gpu)\b/.test(r)) return 'discrete';
  if (/intel|iris|uhd|hd graphics|adreno|mali|powervr|apple a\d/.test(r)) return 'integrated';
  return 'unknown';
}

function probeGpu() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }) || c.getContext('webgl');
    if (!gl) return 'unknown';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return classifyGpu(renderer);
  } catch { return 'unknown'; }
}

/** Pick a tier from device hints. Exported for tests; `gpu` is a classifyGpu() result. */
export function pickTier({ touch, mem, cores, gpu }) {
  if (touch) return mem >= 6 && cores >= 8 ? 'medium' : 'low';
  if (gpu === 'software') return 'low';
  if (gpu === 'discrete') return cores >= 4 ? 'high' : 'medium';
  if (gpu === 'integrated') return cores >= 8 && mem >= 8 ? 'medium' : 'low';
  // The browser keeps the name to itself (and some report neither memory nor cores): start in the middle.
  return 'medium';
}

/** The lightest the game can be, for a device that closed the page last time. It comes before any tier chosen earlier. */
export const spare = (tier, cuts, phone) => cuts >= (phone ? 1 : 2) ? { ...TIERS.low, renderScale: .65, particles: .25, grass: .05, handheld: true, spared: true } : tier;

export function detectQuality() { return spare(chooseTier(), cutVisits(), appleTouch() || isTouch()); }
function chooseTier() {
  const q = new URLSearchParams(location.search).get('q');
  let stored = null;
  try { stored = localStorage.getItem('aetherion.quality'); } catch { /* private mode */ }
  const pick = q || stored;
  const handheld = appleTouch();
  if (pick && Object.hasOwn(TIERS, pick)) {
    // An old Ultra preference must not allocate a 4096² depth texture and
    // four HDR samples per pixel on iPad. Keep its look and use the FXAA pass.
    const tier = { ...TIERS[pick], handheld };
    if (handheld) { tier.shadowSize = Math.min(1024, tier.shadowSize); tier.msaa = 1; }
    return tier;
  }
  if (handheld) return { ...TIERS.low, handheld };
  const mem = navigator.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  const touch = isTouch();
  const gpu = touch ? 'unknown' : probeGpu();
  const name = pickTier({ touch, mem, cores, gpu }), known = ORDER.indexOf(learned());
  return { ...TIERS[known >= 0 && known < ORDER.indexOf(name) ? ORDER[known] : name], gpu, auto: true };
}

// A guess from names is only a guess. When a device the game chose for itself cannot hold its tier even at the lowest
// resolution, the next visit starts one tier down. A tier the player picks is never overruled.
const ORDER = ['low', 'medium', 'high', 'ultra'], LEARNED = 'aetherion.quality.learned';
function learned() { try { return localStorage.getItem(LEARNED); } catch { return null; } }
/** Watches a running game. Call about once a second with the average frame time and whether resolution relief is used up. */
export function createTierWatch(quality, { patience = 45, slowMs = 30 } = {}) {
  let trouble = 0, done = !quality.auto || quality.name === 'low';
  return (averageMs, spent) => {
    if (done) return null;
    trouble = Math.max(0, trouble + (spent && averageMs > slowMs ? 1 : -2));
    if (trouble < patience) return null;
    done = true; const lower = ORDER[ORDER.indexOf(quality.name) - 1];
    try { localStorage.setItem(LEARNED, lower); } catch { /* private mode */ }
    return lower;
  };
}

export function saveQuality(name) { forgiveVisits(); try { localStorage.setItem('aetherion.quality', name); } catch { /* ignore */ } }
export { TIERS };
