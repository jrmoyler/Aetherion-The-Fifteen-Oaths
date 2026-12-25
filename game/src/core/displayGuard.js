// A restored context can still have no drawing buffer during rotation, or
// before WebKit brings the page back from the back/forward cache. Resume
// gameplay only after the world has had a chance to draw again.
export function watchDisplay({canvas, document, window, onSuspend, onResume, onLoss, onRestore}) {
  let lost = false, parked = false, suspended = false, awaitingDraw = false;
  let losses = 0, restores = 0, interruptions = 0;
  const events = [];
  function listen(target, name, handler) {
    target.addEventListener(name, handler);
    events.push(() => target.removeEventListener(name, handler));
  }
  function sync() {
    const block = lost || parked || document.hidden;
    if (block && !suspended) {
      suspended = true;
      interruptions++;
      onSuspend();
    } else if (!block && suspended) {
      suspended = false;
      awaitingDraw = true;
      onResume();
    }
  }
  function lose(event) {
    event?.preventDefault();
    if (lost) return;
    lost = true;
    losses++;
    sync();
    onLoss(losses);
  }
  listen(canvas, 'webglcontextlost', lose);
  listen(canvas, 'webglcontextrestored', () => {
    if (!lost) return;
    onRestore(losses);
    lost = false;
    restores++;
    sync();
  });
  listen(window, 'pagehide', () => { parked = true; sync(); });
  listen(window, 'pageshow', () => { parked = false; sync(); });
  listen(document, 'visibilitychange', sync);
  sync();
  return {
    lose,
    get blocked() { return suspended; },
    get waiting() { return awaitingDraw; },
    presented() {
      if (suspended || !awaitingDraw) return false;
      awaitingDraw = false;
      return true;
    },
    stats: () => ({losses, restores, interruptions}),
    dispose() { for (const off of events.splice(0)) off(); },
  };
}

// Three registers a renderer-specific dispose listener on each InstancedMesh.
// After context restoration the same objects are drawn by a new renderer cache.
// A forest pool growing on the next step can otherwise ask the old cache to
// delete its VAOs and buffers from the new context (WebKit INVALID_OPERATION).
// Release bindings during loss. Keep CPU transforms, colours and morph weights
// so Three uploads the original instances on their next draw.
export function releaseInstanceBindings(scene) {
  scene.traverse(object => {
    if (!object.isInstancedMesh) return;
    const morph = object.morphTexture;
    object.dispose();
    if (morph) object.morphTexture = morph;
  });
}
