// Shaders are compiled while nobody is waiting for them. A material that first meets the screen in the middle of a
// fight stops the game for as long as its program takes to link; asked for ahead, the driver links it in the background.

const drawn = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;
/** Two objects with the same key get the same program, so one of them is enough to ask for it. */
function kind(o, material) {
  const g = o.geometry;
  return `${material.uuid}|${o.isInstancedMesh ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${o.isPoints ? 1 : 0}${o.isSprite ? 1 : 0}${o.instanceColor ? 1 : 0}${o.receiveShadow ? 1 : 0}|${g ? Object.keys(g.attributes) + '|' + Object.keys(g.morphAttributes ?? {}) : ''}`;
}
const programsOf = (renderer, material) => { const p = renderer.properties.get(material); return p.programs?.size ? [...p.programs.values()] : p.currentProgram ? [p.currentProgram] : []; };

/** Counts the graphics contexts a renderer has had. A fence or a program of a lost one means nothing to the next. */
const contexts = new WeakMap();

/** Some browsers cannot say whether a link is done, and asking for the result waits for it. A fence set behind the order can:
 * once it is passed, so is the order. Returns a question that never blocks. */
function passed(renderer) {
  if (renderer.extensions?.has('KHR_parallel_shader_compile')) return () => true;
  const gl = renderer.getContext?.(); if (!gl?.fenceSync) return () => true;
  let sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const mine = contexts.get(renderer);
  return () => { if (contexts.get(renderer) !== mine) return true; if (sync && (gl.isContextLost() || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED)) { gl.deleteSync(sync); sync = null; } return !sync; };
}

/** Ordered, but not known to be linked. */
const ordered = new WeakSet();

// A program its last user has let go is deleted, and the driver may not be asked about it: it is waited for no longer.
const alive = (p) => !('program' in p) || p.program !== undefined, linked = (p) => !alive(p) || p.isReady();

/** Ask for the programs of one object. What is on screen already keeps the program it has until the new one is linked:
 * a material shared with something newly loaded would otherwise stop the next frame. */
function ask(renderer, scene, camera, target, object) {
  const before = renderer.getRenderTarget(), had = new Map();
  for (const m of [].concat(object.material)) { const of = renderer.properties.get(m); if (of.currentProgram) had.set(m, { of: { ...of }, known: programsOf(renderer, m) }); }
  let materials;
  try { renderer.setRenderTarget(target()); materials = renderer.compile({ traverse: (each) => each(object), traverseVisible() {} }, camera, scene); }
  finally { renderer.setRenderTarget(before); }
  const through = passed(renderer);
  return [...materials].map((material) => {
    const of = renderer.properties.get(material), old = had.get(material), mine = programsOf(renderer, material).filter((p) => !(old?.known ?? []).includes(p));
    let fresh = null;
    mine.forEach((p) => ordered.add(p));
    if (old && of.currentProgram && of.currentProgram !== old.of.currentProgram) { fresh = { ...of }; Object.assign(of, old.of); }
    // A material thrown away meanwhile (a summon that leaves) has no programs any more, and is waited for no longer.
    const ready = () => through() && programsOf(renderer, material).every(linked);
    const settle = () => { mine.forEach((p) => { ordered.delete(p); if (alive(p) && p.isReady?.()) p.getUniforms?.(); }); if (fresh && renderer.properties.get(material) === of) { fresh.__version = Math.max(fresh.__version ?? 0, of.__version ?? 0); Object.assign(of, fresh); } fresh = null; };
    return { material, ready, settle };
  });
}

function picturesOf(material, out, seen) {
  for (const t of Object.values(material)) if (t?.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); if (t.version > 0 && (t.isDataTexture || t.isCompressedTexture || (t.image && t.image.complete !== false))) out.push(t); }
}

/** `target()` names what the scene is drawn into: a program for the canvas is not the program for an HDR buffer. */
export function createWarm(renderer, scene, camera, target = () => null, ready = null) {
  /** Resolves when everything under `object` can be drawn without a stall, or after `limit` ms, whichever is first.
   * Writing the shaders is work of its own: during play it is spread out, `slice` ms at a time. */
  return function warm(object = scene, limit = 2500, slice = 4) {
    const known = new Set(), all = [], list = [], waiting = new Set(), pictures = [], seen = new Set(), crowd = slice > 50 ? Infinity : 6;
    object.traverse?.((o) => { if (!drawn(o) || !o.material) return; all.push(o); const mine = Array.isArray(o.material) ? o.material : [o.material], fresh = mine.map((m) => kind(o, m)).filter((k) => !known.has(k)); if (fresh.length) { fresh.forEach((k) => known.add(k)); list.push(o); } });
    // Out of time for whoever waits; what was ordered is still put in place when it is done.
    const finish = (left, until = performance.now() + 60000) => { for (const w of left) if (w.ready()) { w.settle(); left.delete(w); } if (left.size && performance.now() < until) setTimeout(finish, 50, left, until).unref?.(); };
    // Three's own compileAsync asks every material for its program until all are linked. One that is disposed meanwhile (a
    // summon that leaves, an ultimate that ends) has none any more: it threw out of a timer, and nobody was ever answered.
    return new Promise((resolve) => {
      const end = performance.now() + limit; let at = 0;
      const look = () => {
        const stop = performance.now() + slice;
        // A driver that is handed forty programs at once keeps everything else waiting behind them: a few at a time.
        try { while (at < list.length && waiting.size < crowd && performance.now() < stop) for (const w of ask(renderer, scene, camera, target, list[at++])) { waiting.add(w); picturesOf(w.material, pictures, seen); } }
        catch (error) { console.warn('[render] shaders not prepared', error); return resolve(false); }
        for (const w of waiting) if (w.ready()) { w.settle(); waiting.delete(w); }
        // Pictures are sent across one by one as well, instead of all with the first draw.
        while (pictures.length && performance.now() < stop) { try { renderer.initTexture?.(pictures.pop()); } catch { /* it is sent when drawn */ } }
        if (at >= list.length && !waiting.size && !pictures.length) { ready?.(all); resolve(true); } else if (performance.now() >= end) { if (waiting.size) finish(waiting); resolve(false); } else setTimeout(look, at < list.length && waiting.size < crowd ? 0 : 10);
      };
      look();
    });
  };
}

/** What of an object chooses its program, next to the material. */
const variant = (o) => (o.isInstancedMesh ? 1 : 0) | (o.isSkinnedMesh ? 2 : 0) | (o.instanceColor ? 4 : 0) | (o.receiveShadow ? 8 : 0) | (o.isPoints ? 16 : 0) | (o.isLine ? 32 : 0) | (o.morphTargetInfluences?.length ? 64 : 0) | (o.geometry?.attributes?.color ? 128 : 0);

const PLAIN = ['type', 'transparent', 'blending', 'vertexColors', 'fog', 'toneMapped', 'alphaHash', 'alphaToCoverage', 'premultipliedAlpha', 'dithering', 'flatShading', 'precision', 'depthPacking', 'sizeAttenuation', 'glslVersion', 'vertexShader', 'fragmentShader'], SOME = ['alphaTest', 'clearcoat', 'sheen', 'transmission', 'iridescence', 'anisotropy', 'dispersion'];
const texts = new Map(), short = (v) => { if (typeof v !== 'string' || v.length < 40) return v; let n = texts.get(v); if (!n) texts.set(v, n = `#${texts.size}`); return n; };
/** New materials made alike (every enemy's marked ground, every spark) want the program the last one had. */
function family(material, o) {
  const pictures = []; for (const k in material) if (material[k]?.isTexture) pictures.push(k + (material[k].channel || ''));
  // Three draws what is seen through and has two sides in two goes, and turns the material round in between.
  const side = material.transparent && !material.forceSinglePass ? 'each' : material.side;
  return [variant(o), side, Object.keys(o.geometry?.attributes ?? {}), ...PLAIN.map((k) => short(material[k])), ...SOME.map((k) => (material[k] > 0 ? 1 : 0)), pictures, material.defines ? JSON.stringify(material.defines) : '', short(material.customProgramCacheKey?.() ?? '')].join('|');
}

/**
 * The last guard, for whatever nobody asked for ahead: no frame waits for a program to be linked.
 * A thing that has none yet is left out of the picture for the few frames that takes. One material can stand for several
 * programs (a herd drawn as instances, a single animal with bones), so it is the pair that is let through.
 * A thing on screen whose material needs another program (its picture has arrived, the sky was lit anew) goes on being
 * drawn as it was until that one is there.
 * `reset()`: the graphics context was lost, and everything known with it; it is off until switched on again.
 * `flush()` belongs after each frame. `pass(objects)`: these are known to be ready. `patience`: the longest it waits.
 */
export function createProgramGate(renderer, scene, camera, target = () => null, { patience = 30000, slice = 4, now = () => performance.now() } = {}) {
  let known = new WeakMap(); const queue = new Set(), asking = new Set(), draw = renderer.renderBufferDirect, families = new Map();
  // A driver finishes a program at the first draw with it, however long ago it was linked. So that is rationed too:
  // `fresh` counts the kinds drawn for the first time in this frame, `seen` those that have been.
  const HELD = {}, seen = new Set(), BRIEF = 3; let active = null, fresh = 0;
  const entry = (material, v) => { let all = known.get(material); if (!all) known.set(material, all = new Map()); let e = all.get(v); if (!e) all.set(v, e = { open: false, program: null, tries: 0, wait: null, since: 0, material, object: null }); return e; };
  const order = (e, object) => { if (!queue.has(e) && !asking.has(e)) { e.object = object; e.since = now(); queue.add(e); } };
  const settleIn = (e) => { for (const w of e.wait) w.settle(); e.wait = null; if (!e.open) e.program = renderer.properties.get(e.material).currentProgram ?? null; e.open = true; asking.delete(e); };
  /** Three looks here for the program it needs, and links one if there is none. While a frame is drawn it is given the
   * one used so far instead, and the right one is ordered. Orders that do not settle it are not repeated for ever. */
  class Programs extends Map {
    get(key) {
      const found = super.get(key); if (!active) return found;
      if (found && !ordered.has(found)) { active.tries = 0; return found; }
      if (!found && active.tries > 3) return found;
      if (!found || !active.program) order(active, active.drawn);
      if (active.program) return active.program;
      active.open = false; throw HELD;
    }
  }
  /** What a new material would want is there already, linked. It is kept when the last thing that used it leaves: the next spell of its kind needs it. */
  const kin = (material, object) => { const p = families.get(family(material, object)); return !!p && p.usedTimes !== 0 && !ordered.has(p); };
  const remember = (e, object, program = e.program) => { if (!program || e.kept) return; e.kept = true; const k = family(e.material, object); if (families.has(k) || families.size >= 400) return; families.set(k, program); if (program.usedTimes > 0) program.usedTimes++; };
  const gate = {
    on: false, held: 0,
    reset() { gate.on = false; contexts.set(renderer, (contexts.get(renderer) ?? 0) + 1); known = new WeakMap(); queue.clear(); asking.clear(); families.clear(); seen.clear(); },
    pass(objects) { for (const o of objects) for (const m of [].concat(o.material ?? [])) { const e = entry(m, variant(o)); e.open = e.free = true; remember(e, o, renderer.properties.get(m).currentProgram); } },
    /** What kind of thing this is to the driver, and whether one like it has been on screen. */
    kindOf: family, met: (kind) => seen.has(kind),
    flush() {
      fresh = 0;
      for (const e of asking) if (e.wait.every((w) => w.ready()) || now() - e.since > patience) settleIn(e);
      const stop = now() + slice;
      for (const e of queue) {
        if (asking.size >= 6 || now() >= stop) break;
        queue.delete(e); e.tries++;
        try { e.wait = ask(renderer, scene, camera, target, e.object); } catch { e.wait = []; }
        e.object = null; if (e.wait.every((w) => w.ready())) settleIn(e); else asking.add(e);
      }
    },
    dispose() { renderer.renderBufferDirect = draw; },
  };
  renderer.renderBufferDirect = function (cam, from, geometry, material, object, group) {
    if (!gate.on || from !== scene) return draw.call(renderer, cam, from, geometry, material, object, group);
    let e = known.get(material)?.get(variant(object));
    if (!e && kin(material, object)) { e = entry(material, variant(object)); e.open = true; }
    if (!e?.open) {
      // An object can be drawn with a material that is not its own (a pass overriding all of them); that is made on the spot.
      if (object.material !== material && !(Array.isArray(object.material) && object.material.includes(material))) return draw.call(renderer, cam, from, geometry, material, object, group);
      if (!e) order(e = entry(material, variant(object)), object);
      gate.held++; return;
    }
    if (!e.shown) { e.kind ??= family(material, object); if (!seen.has(e.kind) && !e.free && fresh >= BRIEF) { gate.held++; return; } }
    const of = renderer.properties.get(material);
    if (of.programs && !(of.programs instanceof Programs)) of.programs = new Programs(of.programs);
    active = e; e.drawn = object;
    try { draw.call(renderer, cam, from, geometry, material, object, group); } catch (error) { if (error !== HELD) throw error; gate.held++; return; } finally { active = null; e.drawn = null; }
    e.program = renderer.properties.get(material).currentProgram ?? null;
    if (!e.shown) { e.shown = true; if (!seen.has(e.kind)) { seen.add(e.kind); fresh++; } }
    remember(e, object);
  };
  return gate;
}
