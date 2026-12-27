// Shaders are compiled while nobody is waiting for them. A material that first meets the screen in the middle of a
// fight stops the game for as long as its program takes to link; asked for ahead, the driver links it in the background.

/** `target()` names what the scene is drawn into: a program for the canvas is not the program for an HDR buffer. */
export function createWarm(renderer, scene, camera, target = () => null) {
  /** Resolves when everything under `object` can be drawn without a stall, or after `limit` ms, whichever is first. */
  return function warm(object = scene, limit = 2500) {
    const before = renderer.getRenderTarget(); let waiting;
    try { renderer.setRenderTarget(target()); waiting = renderer.compile(object, camera, scene); }
    catch (error) { console.warn('[render] shaders not prepared', error); return Promise.resolve(false); }
    finally { renderer.setRenderTarget(before); }
    // Three's own compileAsync asks every material for its program until all are linked. One that is disposed meanwhile (a
    // summon that leaves, an ultimate that ends) has none any more: it threw out of a timer, and nobody was ever answered.
    return new Promise((resolve) => {
      const end = performance.now() + limit;
      const look = () => {
        for (const material of waiting) { const program = renderer.properties.get(material).currentProgram; if (!program || program.isReady()) waiting.delete(material); }
        if (!waiting.size) resolve(true); else if (performance.now() >= end) resolve(false); else setTimeout(look, 10);
      };
      setTimeout(look, 0);
    });
  };
}
