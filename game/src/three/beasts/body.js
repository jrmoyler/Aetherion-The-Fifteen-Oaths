// A beast's body: two meshes on one skeleton (close and far) and a small player for its seven ways of moving.
// Speed picks the walk and the run and sets their rate, so feet keep their place on the ground.
import { AnimationMixer, LoopRepeat, Sphere, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { beastSkin } from './skin.js';

const ACTS = ['idle', 'walk', 'run', 'feed', 'shelter', 'alert', 'soar'];
const near01 = (v) => Math.max(0, Math.min(1, v));

/** How far into the run an animal is at `speed`, and how fast each gait must play. Pure. */
export function gait(speed, walk, run) {
  const go = near01(speed / Math.max(.15, walk * .45)), k = near01((speed - walk * 1.15) / Math.max(.3, run * .72 - walk * 1.15));
  return { go, run: k, walkRate: Math.max(.35, Math.min(2.1, speed / walk)), runRate: Math.max(.5, Math.min(2.4, speed / run)) };
}

export function createBeastBody(gltf, parent, { low = false, shadows = true } = {}) {
  const root = clone(gltf.scene), info = gltf.scene.userData.beast ?? gltf.userData?.beast ?? { walk: 1, run: 5, size: 1 }, sockets = {}; let near = null, far = null;
  root.traverse((o) => { if (o.isBone) sockets[o.name] = o; if (o.isSkinnedMesh) { o.material = beastSkin(low); if (/far/.test(o.name)) far = o; else near = o; } });
  const ball = new Sphere(new Vector3(0, info.size * .6, 0), info.size * 1.9);
  for (const m of [near, far]) if (m) { m.boundingSphere = ball.clone(); m.computeBoundingSphere = () => {}; m.receiveShadow = true; m.castShadow = false; }
  if (near) near.castShadow = shadows; if (far) far.visible = false;
  parent.add(root);
  const mixer = new AnimationMixer(root), acts = {};
  for (const name of ACTS) { const c = gltf.animations.find((q) => q.name === name); if (!c) continue; const a = acts[name] = mixer.clipAction(c); a.setLoop(LoopRepeat, Infinity); a.enabled = false; a.weight = 0; }
  const w = Object.fromEntries(Object.keys(acts).map((k) => [k, k === 'idle' ? 1 : 0])), want = { ...w };
  let phase = 0, wait = 0, far2 = false;
  const animator = {
    speed: 0, state: 'idle', soar: 0, hold: false, // `hold`: a machine with no ground under it, or a beast in the air
    setState(s) { this.state = s; }, play() {}, playAnim() {},
    update(dt) {
      const g = gait(this.speed, info.walk, info.run), still = 1 - g.go, pose = acts[this.state] && !/walk|run/.test(this.state) ? this.state : 'idle';
      for (const k in want) want[k] = 0;
      if (this.soar && acts.soar) { want.soar = this.soar; want.run = 1 - this.soar; } else { want.walk = g.go * (1 - g.run); want.run = g.go * g.run; want[pose] += still; }
      const ease = 1 - Math.exp(-dt * (this.state === 'shelter' ? 2.6 : 7)); let all = 0;
      for (const k in w) { w[k] += (want[k] - w[k]) * ease; if (w[k] < .004) w[k] = 0; all += w[k]; }
      const wr = info.walk / (acts.walk?.getClip().duration ?? 1), rr = info.run / (acts.run?.getClip().duration ?? 1); void wr; void rr;
      phase = (phase + dt * (g.run * g.runRate / (acts.run?.getClip().duration ?? 1) + (1 - g.run) * g.walkRate / (acts.walk?.getClip().duration ?? 1))) % 1;
      for (const k in acts) { const a = acts[k], on = w[k] > 0; if (on !== a.enabled || (on && !a.isRunning())) { a.enabled = on; if (on) { a.paused = false; a.play(); } else a.stop(); } if (!on) continue; a.setEffectiveWeight(w[k] / (all || 1)); if (k === 'walk' || k === 'run') { a.time = phase * a.getClip().duration; a.timeScale = 0; } else a.setEffectiveTimeScale(1); }
      mixer.update(dt);
    },
  };
  return {
    root, meshes: [near, far].filter(Boolean), sockets, animator, info, height: info.size,
    setVisible(v) { root.visible = v; }, setFade() {},
    /** Far away the small mesh is drawn, without a shadow, and posed five times a second. */
    setFar(v) { if (v === far2 || !far || !near) return; far2 = v; far.visible = v; near.visible = !v; },
    tick(dt, slow = false) { if (!slow) { animator.update(dt + wait); wait = 0; return; } wait += dt; if (wait >= .2) { animator.update(wait); wait = 0; } },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(root); root.removeFromParent(); for (const m of [near, far]) m?.skeleton?.dispose?.(); },
  };
}
