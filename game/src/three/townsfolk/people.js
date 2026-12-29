// The bodies behind citizens.js: loads the few models a city needs, wakes one body per frame at most, fades people in
// and out, and lays a soft shadow under each. Knows nothing about where people go or why.
import { CircleGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { loadModel } from '../models.js';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { castTrade, dyesOf } from './cast.js';
import { makePerson } from './person.js';
import { createView } from '../in-view.js';

const VARIETY = { low: 3, medium: 4, high: 6, ultra: 6 }, CASTERS = { low: 0, medium: 2, high: 6, ultra: 10 };

export function makePeople(ctx, capacity) {
  const group = new Group(); group.name = 'Townsfolk'; ctx.scene.add(group);
  const tier = ctx.quality?.name ?? 'medium', base = `${ctx.assetBase ?? './assets/'}characters/folk/`, live = new Map(), failed = new Set();
  const shadow = new InstancedMesh(new CircleGeometry(.5, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), capacity * 2);
  shadow.name = 'Foot shadows'; shadow.count = 0; shadow.frustumCulled = false; shadow.renderOrder = 1; shadow.instanceMatrix.setUsage(DynamicDrawUsage);
  shadow.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDisc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDisc = position.xz * 2.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDisc;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= 1. - smoothstep(.1, 1., length(vDisc));');
  };
  group.add(shadow);
  const ready = [], at = new Vector3(), flat = new Quaternion(), size = new Vector3(), matrix = new Matrix4(); let disposed = false; const view = createView();

  function wake(who) {
    const id = castTrade(who.job, who.oathId, who.seed, VARIETY[tier] ?? 4), url = `${base}${id}.glb`, entry = { who, person: null, fade: 0, wanted: true };
    live.set(who.seed, entry); who.trade = id.slice(0, -4); who.dyes = dyesOf(who.oathId, id, OATH_BY_ID[who.oathId].palette); if (failed.has(url)) return entry;
    loadModel(url).then((gltf) => { if (!disposed && live.get(who.seed) === entry) ready.push([entry, gltf]); }).catch((error) => { if (!failed.has(url)) console.warn('[townsfolk] Body unavailable', url, error); failed.add(url); });
    return entry;
  }
  return {
    group, shadow, live,
    /** list: people to show, nearest first; each carries x y z yaw pace look fear distance hidden. */
    show(list, dt, time) {
      for (const e of live.values()) e.wanted = false;
      let discs = 0, casters = ctx.quality?.shadows ? CASTERS[tier] ?? 2 : 0;
      for (const who of list) {
        const e = live.get(who.seed) ?? wake(who); e.wanted = true; e.who = who;
        if (e.person) e.person.skin.castShadow = casters-- > 0 && who.distance < 24 && !who.hidden;
      }
      // One new body a frame: cloning a skeleton is the only costly step.
      while (ready.length) { const [e, gltf] = ready.shift(); if (live.get(e.who.seed) !== e || e.person) continue; try { e.person = makePerson(gltf, e.who, group); e.person.fade(0); } catch (error) { console.warn('[townsfolk] Body failed', error); } break; }
      view.aim(ctx.cinematicActive ? null : ctx.camera);
      for (const [seed, e] of live) {
        const { person, who } = e;
        if (!person) { if (!e.wanted) live.delete(seed); continue; }
        const goal = e.wanted && !who.hidden ? 1 : 0; e.fade += Math.max(-dt * 3.4, Math.min(dt * 2.4, goal - e.fade));
        if (!e.wanted && e.fade <= 0) { person.dispose(); live.delete(seed); continue; }
        person.holder.visible = e.fade > .01; if (!person.holder.visible) continue;
        if (who.cue) { person.play(who.cue, { blend: .2 }); who.cue = null; }
        person.pose(dt, { x: who.x, y: who.y, z: who.z, yaw: who.yaw, speed: who.pace, look: who.look, fear: who.fear, time: time + who.phase, distance: who.distance });
        person.fade(e.fade); person.holder.visible = person.skin.castShadow || view.sees(person.holder.position, 3.5);
        if (discs < shadow.instanceMatrix.count) { shadow.setMatrixAt(discs++, matrix.compose(at.set(who.x, who.y + .025, who.z), flat, size.setScalar(1.35 * who.scale * e.fade))); }
      }
      shadow.count = discs; shadow.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposed = true; for (const e of live.values()) e.person?.dispose(); live.clear(); ready.length = 0;
      shadow.geometry.dispose(); shadow.material.dispose(); shadow.dispose(); group.removeFromParent();
    },
  };
}
