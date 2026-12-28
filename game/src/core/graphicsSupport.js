// Whether this browser can show the game at all, and if not, what the player can do about it. A generic failure screen
// with a "reduced graphics" button sends people in circles when the browser has no 3D graphics to reduce.
const STEPS = 'Turn on hardware (graphics) acceleration in the browser’s settings, update the browser and the graphics driver, then restart the browser.';

/** null when the game can run, else { reason, message }. `make` returns a fresh canvas. */
export function graphicsProblem({ make = () => document.createElement('canvas'), known = typeof WebGL2RenderingContext !== 'undefined' } = {}) {
  const ask = (kind) => { try { const gl = make().getContext(kind); if (!gl) return false; gl.getExtension?.('WEBGL_lose_context')?.loseContext(); return true; } catch { return false; } };
  if (known && ask('webgl2')) return null;
  if (!known) return { reason: 'old', message: 'This browser is too old for the game: it has no WebGL 2. A current Chrome, Edge, Firefox or Safari (15.4 or newer) can run it.' };
  if (ask('webgl')) return { reason: 'webgl1', message: `The graphics driver of this device only offers WebGL 1, and the game needs WebGL 2. ${STEPS}` };
  return { reason: 'blocked', message: `The browser did not give the game any 3D graphics. ${STEPS}` };
}

/** Some drivers refuse a context when a particular card is asked for, and give one when it is not. */
export function openRenderer(create) {
  try { return create({ antialias: false, powerPreference: 'high-performance' }); }
  catch (error) { console.warn('[render] no context for the fast card, taking the default', error); return create({ antialias: false }); }
}
