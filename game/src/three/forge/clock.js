// One clock for every animated weapon surface: a single shared uniform object, advanced once a frame.
// Kept apart from the shaders so modules in the title bundle can advance it without loading them.
export const FORGE_CLOCK = { value: 0 };
/** Advance weapon time. `t` is seconds; it wraps hourly so shader `sin` keeps its precision. */
export function tickForge(dt, t) { FORGE_CLOCK.value = Number.isFinite(t) ? t % 3600 : (FORGE_CLOCK.value + (dt || 0)) % 3600; }
