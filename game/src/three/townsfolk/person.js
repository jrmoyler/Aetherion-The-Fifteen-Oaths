// One passer-by: a light skinned body, dyed for the city, that walks, looks, bows, flees and cheers, with both hands on
// whatever its trade carries. citizens.js decides what it does; this module only poses it.
import { Group, Mesh, Quaternion, Vector3 } from 'three';
import { createModelBody } from '../models.js';
import { applyWorldRotation, rotateBoneToward, solveTwoBone } from '../anim-ik.js';
import { GAIT_SPEED } from '../character/locomotion.js';
import { dyeCloth } from './dye.js';
import { PROPS, propGeometry, propMaterial } from './props.js';

const UP = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), c = new Vector3(), t = new Vector3(), ob = new Vector3(), oc = new Vector3(), pole = new Vector3(), q = new Quaternion(), chest = new Vector3(), ahead = new Vector3();
const COWER = { R: [-.15, .16, .3], L: [.15, .16, .3] }; // palms up before the chest: any higher and sleeves cover the face

export function makePerson(gltf, look, parent) {
  const holder = new Group(); holder.name = 'citizen'; parent.add(holder);
  const body = createModelBody(gltf, holder), k = body.height / 1.8, S = body.sockets, skin = body.meshes.find((m) => m.isSkinnedMesh), figure = gltf.scene.userData.aetherion ?? {};
  // How far each sleeve lets its arm go (tools/characters/folk/gestures.mjs).
  const free = (side, pose) => figure.reach?.[side]?.[pose] ?? 1, prop = figure.held || Math.min(free('R', 'carry'), free('L', 'carry')) < .8 ? null : PROPS[look.job]; // most people came with their own tools
  skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false;
  body.animator.stride = figure.stride ?? 1;
  dyeCloth(skin, ...look.dyes);
  const item = prop && new Mesh(propGeometry(prop.make), propMaterial()), pen = prop?.write && new Mesh(propGeometry(prop.write), propMaterial());
  for (const m of [item, pen]) if (m) { m.scale.setScalar(k); m.receiveShadow = true; holder.add(m); if (prop.turn && m === item) m.rotation.set(...prop.turn, 'YXZ'); }
  holder.scale.setScalar(look.scale);
  const hands = !!figure.held; // full hands stay where they are
  let playing = '', grip = 0, held = 0, wait = 0, opacity = 1, still = 0, talk = 0;
  const own = Math.random() * 40, tempo = .85 + Math.random() * .3, wide = .75 + Math.random() * .5; // nobody shifts their weight on anybody else's beat

  /** Bring one hand to a point in chest space, weighted. The hand goes with the forearm: held to its old heading it would break at the wrist. */
  function reach(side, x, y, z, w) {
    const upper = S[`upperarm.${side}`], fore = S[`forearm.${side}`], palm = S[`hand.${side}`]; if (!upper || !fore || !palm || w < .01) return;
    upper.getWorldPosition(a); fore.getWorldPosition(b); palm.getWorldPosition(c);
    t.set(x * k, y * k, z * k).add(chest); holder.localToWorld(t); t.lerp(c, 1 - w);
    pole.set(side === 'L' ? .5 : -.5, -1, -.35).applyQuaternion(holder.quaternion);
    solveTwoBone(a, b, c, t, pole, ob, oc);
    rotateBoneToward(upper, a, b, ob); fore.getWorldPosition(b); palm.getWorldPosition(c); rotateBoneToward(fore, b, c, t);
  }
  const lean = (bone, axis, angle) => { if (bone && Math.abs(angle) > 1e-4) { q.setFromAxisAngle(axis, angle); applyWorldRotation(bone, q); } };
  /** The idle clip is a soldier's. People stand on one hip, then the other, look about them, and talk with their hands. */
  function livingWeight(T, look) {
    const t = T * tempo + own, side = Math.tanh(Math.sin(t * .62) * 3.2) * wide * still, sway = Math.sin(t * 1.7) * .012 * still;
    ahead.set(Math.sin(holder.rotation.y), 0, Math.cos(holder.rotation.y));
    lean(S.spine1, ahead, side * .055 + sway); lean(S.spine2, ahead, -side * .085); lean(S.neck, ahead, side * .045);
    // The chest follows the eyes a little way; a glance that moves the skull alone is a doll's.
    const glance = Math.tanh(Math.sin(t * .37 + 1.3) * Math.sin(t * .91) * 2.4) * .3 * still * (1 - Math.min(1, Math.abs(look) * 2));
    lean(S.spine2, UP, look * .24 + side * .05); lean(S.neck, UP, look * .2 + glance * .4); lean(S.head, UP, look * .4 + glance * .6);
  }
  return {
    holder, body, skin, item,
    play(name, opts) { playing = name; body.animator.playAnim(name, opts); },
    /** state: x y z yaw speed look fear time distance busy */
    pose(dt, state) {
      holder.position.set(state.x, state.y, state.z); holder.rotation.y = state.yaw;
      // Far figures are sampled less often; the elapsed time is kept.
      wait += dt; const every = state.distance < 15 ? 0 : state.distance < 32 ? 1 / 20 : 1 / 9; if (wait < every) return; dt = wait; wait = 0;
      body.animator.speed = state.speed; body.animator.update(dt);
      if (body.animator.action !== playing) playing = '';
      holder.updateWorldMatrix(true, true);
      livingWeight(state.time, state.look);
      const spine = S.spine2 ?? S.spine1; spine.getWorldPosition(chest); holder.worldToLocal(chest);
      const idle = playing || state.fear > .15 ? 0 : 1, T = state.time, ease = Math.min(1, dt * 7);
      grip += (idle - grip) * ease; held += ((!hands && state.fear > .15 && state.speed < .2 ? 1 : 0) - held) * ease;
      if (item) {
        const [x, y, z] = prop.at, beat = prop.sway ? Math.sin(T * (state.speed > .2 ? 9 : 1.6)) * prop.sway : 0, sweep = prop.sweep ? Math.sin(T * 2.1) * .17 : 0;
        item.position.set((x + sweep) * k, y * k + beat, z * k).add(chest);
        if (prop.ground) item.position.y = prop.ground * k + Math.max(0, Math.sin(T * 5.2)) * .05 * Math.min(1, state.speed);
        if (prop.sweep) item.rotation.z = prop.turn[2] + sweep * 1.4;
        // Startled people drop what they carry out of the way: it is hidden rather than left floating.
        item.visible = grip > .35;
        const strum = prop.play ? Math.sin(T * 8.5) * .05 : 0, w = grip;
        if (prop.R && !prop.write) reach('R', prop.R[0] + sweep * .7, prop.R[1] + strum + beat / k, prop.R[2], w);
        if (prop.L) reach('L', prop.L[0] + sweep, prop.L[1] + beat / k + (prop.play ? Math.sin(T * 1.3) * .02 : 0), prop.L[2] + (prop.play ? Math.sin(T * .9) * .03 : 0), w);
        if (pen) {
          const line = (T * .33) % 1, px = -.1 + line * .16, py = prop.R[1] - .035 + Math.abs(Math.sin(T * 11)) * .006, pz = prop.R[2] - .02;
          reach('R', px - .02, py + .08, pz - .07, w); pen.position.set(px * k, py * k, pz * k).add(chest); pen.rotation.set(-.5, 0, .5); pen.visible = item.visible;
        }
      }
      // Hands with nothing in them mark the words, in bursts, one more than the other.
      still += ((state.speed < .2 && idle ? 1 : 0) - still) * ease;
      if (!item && !hands) {
        const beat = T * tempo + own, say = state.distance < 26 && T ? Math.max(0, Math.sin(beat * .45) * 1.6 - .5) : 0; talk += (Math.min(1, say) * still - talk) * Math.min(1, dt * 4);
        const R = talk * .8, L = talk * Math.max(0, Math.sin(beat * .83)) * .8;
        reach('R', -.2 - Math.sin(beat * 2.3) * .05, -.2 + Math.sin(beat * 4.1) * .06, .27 + Math.sin(beat * 3.1) * .04, R * free('R', 'offer'));
        reach('L', .21 + Math.sin(beat * 2.7) * .04, -.22 + Math.sin(beat * 3.7) * .05, .25, L * free('L', 'offer'));
      }
      if (held > .02) for (const side of ['R', 'L']) reach(side, ...COWER[side], held * free(side, 'guard'));
    },
    fade(v) { if (Math.abs(v - opacity) < .004) return; opacity = v; body.setFade(v); if (item) item.visible = item.visible && v > .6; if (pen) pen.visible = item.visible; },
    get opacity() { return opacity; },
    dispose() { body.dispose(); holder.removeFromParent(); },
  };
}
export const walkClipSpeed = GAIT_SPEED.walk ?? 1.4;
