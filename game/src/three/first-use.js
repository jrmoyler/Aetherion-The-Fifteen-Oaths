// Everything a hero does for the first time in a visit is rehearsed before they do it: the plain strike and the
// techniques on their bar, a hit, a kill, a level gained, the mount and the wing, the familiar, the first champion.
//
// Linking a program ahead (warm.js) is only half of it. A driver finishes a program at the first draw with it, pictures
// and geometry cross over at that draw too, and an effect builds its parts when it is first cast. So each thing is really
// played once, far behind the lens and under the ground, in frames that have time for it. Whatever kind of material shows
// up that has never been on screen is then drawn once through a stand-in cut down to a single pixel, a few in a frame.
// One thing at a time, never in a fight, and again for what is new when the bar changes.
import { Group, Vector3, Vector4 } from 'three';
import { CREATURES, petModel } from '../../../shared/creatures.js';
import { OATH_BY_ID } from '../../../shared/oaths.js';

const BACK = 48, UNDER = 42;        // m behind the lens and below the ground
const AT_ONCE = 4, PATIENCE = 90;   // stand-ins on stage, and the frames one may take
const LOOK = 4, LONGEST = 5;      // frames between two looks round, and the seconds one rehearsal may last
const drawn = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !!o.material;
const nothing = () => {};
const PIXEL = new Vector4(0, 0, 1, 1);

/** The same thing for the driver (geometry, material, what it is drawn as), without its place in the scene. */
export function standIn(object, renderer = null, material = object.material) {
  const p = Object.create(object), g = object.geometry, was = { start: 0, count: 0, copies: 0 };
  p.parent = null; p.children = []; p.visible = true; p.frustumCulled = p.castShadow = false; p.material = material;
  // Its matrices are the original's and are only read: a skinned mesh would otherwise write into its skeleton's.
  p.updateMatrixWorld = p.updateWorldMatrix = nothing;
  if (object.isInstancedMesh && !object.count) p.count = 1;
  p.onBeforeRender = function (...a) {
    object.onBeforeRender?.apply(object, a);
    was.start = g.drawRange.start; was.count = g.drawRange.count; was.copies = g.instanceCount;
    if (!(was.count > 0)) g.setDrawRange(0, 3); if (g.isInstancedBufferGeometry && !(was.copies > 0)) g.instanceCount = 1;
    if (renderer) { renderer.state.setScissorTest(true); renderer.state.scissor(PIXEL); }
  };
  p.onAfterRender = function (...a) {
    g.setDrawRange(was.start, was.count); if (g.isInstancedBufferGeometry) g.instanceCount = was.copies;
    if (renderer) { const t = renderer.getRenderTarget(); renderer.state.setScissorTest(t ? t.scissorTest : renderer.getScissorTest()); renderer.state.scissor(t ? t.scissor : renderer.getScissor(PIXEL_OLD)); }
    object.onAfterRender?.apply(object, a);
  };
  return p;
}
const PIXEL_OLD = new Vector4();

export function createRehearsal(ctx) {
  const gate = ctx.render?.gate, scene = ctx.scene, stage = new Group(); stage.name = 'Rehearsal'; scene.add(stage);
  const looked = new WeakSet(), wanted = [], asked = new Set(), onStage = [], jobs = [], done = new Set();
  const spot = new Vector3(), ahead = new Vector3(); let frames = 0, now = null, rest = .4, gone = false;
  const stats = { drawn: 0, given: 0, jobs: [] };
  const hero = () => ctx.actors?.player;

  // ---- whoever casts in the hero's place: no body, but the hero's own materials, which some techniques dress anew
  const understudy = { id: 'understudy', kind: 'player', isUnderstudy: true, alive: true, position: new Vector3(), facing: 0, height: 1.85, root: new Group(), body: null, disposed: false };
  understudy.root.name = 'Understudy'; understudy.root.visible = false; scene.add(understudy.root);
  function dress() {
    const me = hero(); understudy.cls = me.cls; understudy.oath = me.oath; understudy.root.children.length = 0;
    me.body?.root?.traverse((o) => { if (o.isMesh && o.material) { const p = standIn(o); p.visible = o.visible; understudy.root.add(p); } });
  }

  // ---- looking for kinds that have never been drawn
  /** What belongs to the world is drawn when one gets there; its pictures are not fetched for nothing. */
  const ours = (root) => root === understudy.root || root === hero()?.root || /^(AbilityMatrix|Warning samples)/.test(root.name);
  function look() {
    for (const child of scene.children) {
      if (child === stage || child.isLight) continue; const mine = ours(child);
      child.traverse((o) => {
        if (!drawn(o) || looked.has(o)) return;
        if (!o.layers.test(ctx.camera.layers)) return;
        looked.add(o);
        for (const m of [].concat(o.material)) {
          if (!m || m.visible === false || !mine && m.isMeshStandardMaterial) continue;
          const kind = gate.kindOf(m, o); if (gate.met(kind) || asked.has(kind)) continue;
          asked.add(kind); wanted.push({ object: o, material: m, kind });
        }
      });
    }
    // A change of material makes an object new again: the understudy's are looked at every time.
    for (const o of understudy.root.children) looked.delete(o);
  }
  function serve() {
    for (let i = onStage.length - 1; i >= 0; i--) {
      const s = onStage[i]; if (!gate.met(s.kind) && ++s.age < PATIENCE) continue;
      if (gate.met(s.kind)) stats.drawn++; else stats.given++;
      stage.remove(s.proxy); onStage.splice(i, 1);
      let top = s.object; while (top.parent) top = top.parent;
      // Its owner has left and thrown it away meanwhile; what the stand-in made of it again goes as well.
      if (top !== scene) { s.material.dispose(); s.object.geometry.dispose(); }
    }
    while (wanted.length && onStage.length < AT_ONCE) {
      const s = wanted.shift(); if (gate.met(s.kind)) continue;
      // One of several materials is drawn over the whole shape: to the driver it is the same.
      s.proxy = standIn(s.object, ctx.renderer, s.material); s.age = 0; stage.add(s.proxy); onStage.push(s);
    }
  }

  // ---- what is rehearsed
  const V = () => ctx.vfx, at = (x = 0, y = 0, z = 0) => new Vector3(spot.x + x, spot.y + y, spot.z + z);
  const cast = (ab) => () => { dress(); return V().castEffect(ab, { caster: understudy, castTime: .4, element: ab.element, local: true, quiet: true, dir: { x: ahead.x, y: 0, z: ahead.z }, target: at(ahead.x * 6, 0, ahead.z * 6) }); };
  const add = (name, play, hold) => { if (!done.has(name)) { done.add(name); jobs.push({ name, play, hold }); } };
  function bar(hotbar) {
    // In the order they are met: the plain strike, then the techniques from the first on.
    hotbar?.forEach((ab, i) => { if (ab?.id) add(ab.id, cast(ab), i ? undefined : .5); });
  }
  const firstRide = () => { const me = hero(); ctx.actors.prepareTravel?.(ctx.net?.you?.beasts?.mount ?? null); return me && null; };
  /** A body is not built, only brought here and unpacked; it is kept until the first champion is behind them. */
  const kept = [];
  const body = (id) => async () => { const c = CREATURES.find((e) => e.id === id), A = ctx.actors.assets; if (!c || !A) return; const url = await A.creatureUrl(c.archetype, c.oath, c.id), model = url && await A.load(url); if (gone || !model) return; kept.push(model.retainBody?.()); model.scene?.traverse((o) => { for (const m of [].concat(o.material ?? [])) for (const t of Object.values(m)) if (t?.isTexture && !pictures.includes(t)) pictures.push(t); }); };
  const pictures = [];
  function begin() {
    const me = hero(), oath = OATH_BY_ID[me.oath], el = oath?.element ?? 'arcane', level = me.level ?? 1;
    add('mount', firstRide, 1.5); bar(ctx.combat?.hotbar);
    add('hit', () => { V().impact(el, at(), 1, { crit: true }); V().impact('shadow', at(1), .4); }, .5);
    add('warning', () => { for (const key of [el, 'shadow']) V().fx?.signatures?.erupt(key, at(), 0, { kind: 'circle', reach: 4 }); }, .5);
    add('kill', () => V().play(`death:${el}`, { pos: at() }), .8);
    add('level', () => V().play('levelup', { pos: at(), caster: understudy, local: true }), 1.2);
    if (level < 5) { const foe = CREATURES.find((c) => c.oath === me.oath && c.role === 'elite'); add('champion', body(foe?.id), .3); add('familiar', body(petModel({ element: el }, me.oath)[0]), .3); }
  }
  const off = ctx.bus?.on?.('combat:hotbar', ({ hotbar }) => { if (begun) bar(hotbar); });
  const lost = ctx.bus?.on?.('render:lost', () => { done.clear(); asked.clear(); jobs.length = wanted.length = 0; for (const s of onStage) stage.remove(s.proxy); onStage.length = 0; finish(); begun = false; });
  let begun = false;

  const calm = () => !document.getElementById('ui')?.classList.contains('in-combat');
  function finish() { if (!now) return; try { now.handle?.stop?.(); } catch (error) { console.warn('[first use]', now.name, error); } understudy.root.children.length = 0; now = null; rest = .25; }
  function start(job) {
    const me = hero(), eye = ctx.camera; eye.getWorldDirection(ahead).setY(0); if (ahead.lengthSq() < 1e-4) ahead.set(0, 0, 1); ahead.normalize().negate();
    spot.copy(me.position).addScaledVector(ahead, BACK); spot.y = me.position.y - UNDER; understudy.position.copy(spot); understudy.facing = Math.atan2(ahead.x, ahead.z);
    now = { ...job, t: 0, handle: null }; stats.jobs.push(job.name);
    try { const h = job.play(); if (typeof h?.then === 'function') { now.wait = true; const mine = now; h.catch((error) => console.warn('[first use]', job.name, error)).then(() => { mine.wait = false; }); } else now.handle = h; }
    catch (error) { console.warn('[first use]', job.name, error); }
  }
  function update(dt) {
    if (gone || !(dt > 0) || !gate?.on || !hero()?.body) return;
    if (!begun) { begun = true; begin(); }
    frames++; serve();
    if (pictures.length && frames % 2) try { ctx.renderer.initTexture(pictures.pop()); } catch { /* it is sent when drawn */ }
    if (now) {
      now.t += dt; if (frames % LOOK === 0) look();
      if (!now.wait && !wanted.length && !onStage.length && (now.t >= LONGEST || now.t >= (now.hold ?? .6) && (now.hold || now.handle?.done !== false)) || now.t > 12) finish();
    } else if (jobs.length && (rest -= dt) <= 0 && calm()) start(jobs.shift());
  }
  const stop = ctx.addUpdate?.(update, 90);
  return {
    update, stats, get busy() { return !!now || jobs.length > 0 || wanted.length > 0 || onStage.length > 0; },
    dispose() { gone = true; finish(); off?.(); lost?.(); stop?.(); for (const k of kept) k?.(); stage.removeFromParent(); understudy.root.removeFromParent(); },
  };
}
