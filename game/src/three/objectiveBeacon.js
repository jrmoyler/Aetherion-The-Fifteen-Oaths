import { loadSagaSeal } from './sagaSeal.js';
import { createGuidingThread } from './guidingThread.js';
import { DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { routedWaypoint, trackedObjective } from '../ui/questNavigation.js';
import { sliver } from './sliver.js';
import { initStoryScenery } from './storyScenery.js';

export function trackedDestination(quests) {
  return trackedObjective(quests)?.waypoint ?? null;
}

// The 3D signal follows the same route as the objective HUD, including city gates.
export function initObjectiveBeacon(ctx) {
  const scenery = initStoryScenery(ctx);
  const thread = createGuidingThread(ctx);
  ctx.scene.add(thread.mesh);
  const group = new Group();
  const guide = ctx.actors?.createGuide?.(group.position);
  group.name = 'Tracked covenant destination';
  group.visible = false;
  const ground = new Mesh(new RingGeometry(1.35, 1.55, 96), new MeshBasicMaterial({
    color: 0xd9b86f, transparent: true, opacity: .7, side: DoubleSide, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  }));
  ground.rotation.x = -Math.PI / 2;
  const pointer = new Mesh(sliver('y', 20, 16).scale(.24, .44, .24), new MeshBasicMaterial({
    color: 0xffd79b, transparent: true, opacity: .96, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  pointer.renderOrder = 20;
  group.add(ground, pointer);
  ctx.scene.add(group);

  let seal, requested = false, disposed = false;
  function release(model) {
    model.traverse(mesh => {
      if (mesh.isMesh) { mesh.geometry.dispose(); mesh.material.dispose(); }
    });
  }
  let phase = 0;
  let lastX = NaN, lastZ = NaN;
  const off = ctx.addUpdate((dt) => {
    const state = ctx.ui?.state, player = ctx.actors?.player;
    const quest = trackedObjective(state?.quests);
    const destination = quest?.waypoint;
    thread.mesh.visible = false;
    if (guide) guide.actor.visible = false;
    if (!state?.inGame || state.you?.districts?.trial || !player?.alive || !destination || ctx.cinematicActive) {
      group.visible = false;
      return;
    }
    const target = routedWaypoint(player.position, destination);
    const distance = Math.hypot(player.position.x - target.x, player.position.z - target.z);
    const still = ctx.actors.orbit?.reducedMotion;
    phase = still ? 0 : phase + dt;
    if (quest.chapter) thread.update(player.position, target, distance, phase, dt,
      state.inCombat || (quest.kind === 'kill' && target === destination && distance <= 32));
    group.visible = distance < 265;
    if (!group.visible) return;
    if (lastX !== target.x || lastZ !== target.z) {
      group.position.set(target.x, ctx.world.groundAt(target.x, target.z, ctx.world.heightAt(target.x, target.z) + 1) + .14, target.z);
      lastX = target.x;
      lastZ = target.z;
    }

    ground.visible = distance < 45;
    ground.material.opacity = .52 + Math.sin(phase * 2) * .12;
    pointer.position.y = 2.9 + Math.min(1.8, distance * .011) + Math.sin(phase * 2.5) * .12;
    pointer.scale.setScalar(Math.max(.8, distance / 44));
    pointer.rotation.y = phase * .72;
    // Use the detailed seal nearby, with a small signal during combat and at a distance.
    const showSeal = quest.saga && !state.inCombat && distance < 45;
    if (showSeal && !requested) {
      requested = true;
      loadSagaSeal().then(model => {
        if (disposed) return release(model);
        seal = model;
        seal.visible = false;
        group.add(seal);
      }).catch(() => { /* the original pointer remains available offline */ });
    }
    if (guide && distance <= 90 && !state.inCombat && !(showSeal && seal)) {
      const a = guide.actor;
      a.name = target !== destination ? 'Sanctuary road' : quest.saga ? quest.title : destination.label || quest.title;
      a.distance = Math.round(distance);
      a.visible = !!a.name;
      // A placed guide replaces the floating shard. Keep the shard as a
      // fallback when the projected marker does not fit around other panels.
    }
    pointer.visible = !(showSeal && seal) && !(guide?.actor.visible && guide.shown());
    if (seal) {
      seal.visible = !!showSeal;
      seal.position.copy(pointer.position);
      seal.scale.setScalar(Math.max(.54, distance * .024));
      seal.quaternion.copy(ctx.camera.quaternion);
    }
  }, 58);

  return { dispose() {
    disposed = true;
    guide?.dispose();
    if (seal) release(seal);
    off(); thread.dispose(); scenery.dispose(); group.removeFromParent();
    for (const mesh of [ground, pointer]) { mesh.geometry.dispose(); mesh.material.dispose(); }
  } };
}
