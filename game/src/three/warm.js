// Shaders are compiled while nobody is waiting for them. A material that first meets the screen in the middle of a
// fight stops the game for as long as its program takes to link; asked for ahead, the driver links it in the background.

/** `target()` names what the scene is drawn into: a program for the canvas is not the program for an HDR buffer. */
export function createWarm(renderer, scene, camera, target = () => null) {
  /** Resolves when everything under `object` can be drawn without a stall, or after `limit` ms, whichever is first. */
  return function warm(object = scene, limit = 2500) {
    const before = renderer.getRenderTarget(); let work;
    try { renderer.setRenderTarget(target()); work = renderer.compileAsync(object, camera, scene); }
    catch (error) { console.warn('[render] shaders not prepared', error); return Promise.resolve(false); }
    finally { renderer.setRenderTarget(before); }
    let clock; const late = new Promise((resolve) => { clock = setTimeout(resolve, limit, false); });
    return Promise.race([work.then(() => true, () => false), late]).finally(() => clearTimeout(clock));
  };
}
