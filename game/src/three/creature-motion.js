// Additive performances over the native Blender takes. All edits are in local
// joint space. The graph snapshots these joints with its other procedural bones.
import { Quaternion, Vector3 } from 'three';
import { clamp, damp, smooth01 } from './anim-blend.js';
import { applyWorldRotation, legIK, rotateBoneToward } from './anim-ik.js';

// Walk / run translation in metres per second at asset scale (approximate
// velocity of the toes during stance), and normalized strike frame in the
// forge's quad, biped, hover, serpent and spider attack curves.
const MOTION = {
  hound: [.40, 2.4, .38], stag: [.52, 3.6, .38], boar: [.48, 2.5, .38],
  drake: [.61, 2.6, .38], raptor: [1.22, 5, .43], spider: [.96, 3.25, .44],
  treant: [.49, 1.7, .48], golem: [.82, 2.75, .48], construct: [.92, 2.8, .48],
  serpent: [1.35, 4, .46], wraith: [1.7, 4.8, .44], wisp: [1.8, 5, .46],
};

// Four-legged strikes: metres the body draws back and sinks before the blow, and is thrown forward in it.
const LUNGE = { hound: [.2, .11, .42], boar: [.16, .04, .3], stag: [.16, .08, .3] };
// The upright part of a serpent, which rears and throws itself at the target.
const RISE = ['spine3', 'spine4', 'spine5', 'spine6'];

const cached = new WeakMap();
const limb = /^(?:half_)?(?:thigh|shin|meta|foot|toe|htoe|upper|fore|carp|ftoe|scap)_[LR]\.quaternion$/;
// A few IK keys reverse the knee in one frame (e.g. the stag's right shin
// turns 62 degrees at 30 Hz). Filter across the loop seam in quaternion space,
// never across an impact or a death, and keep the loaded asset immutable.
export function creatureClips(raw) {
  if (cached.has(raw)) return cached.get(raw);
  const clips = raw.map(source => {
    if (!/^(walk|run)$/.test(source.name) || !source.tracks.some(t => limb.test(t.name))) return source;
    const clip = source.clone();
    const a = new Quaternion(), b = new Quaternion(), c = new Quaternion();
    for (const track of clip.tracks) {
      if (!limb.test(track.name)) continue;
      const n = track.times.length - 1;
      if (n < 3 || track.times[0] !== 0 || Math.abs(track.times[n] - clip.duration) > .001) continue;
      const v = track.values.slice();
      for (let i = 0; i <= n; i++) {
        a.fromArray(v, ((i + n - 1) % n) * 4);
        b.fromArray(v, ((i + 1) % n) * 4);
        c.fromArray(v, (i % n) * 4);
        c.slerp(a.slerp(b, .5), .5).normalize().toArray(track.values, i * 4);
      }
    }
    return clip;
  });
  cached.set(raw, clips);
  return clips;
}

// Head inclination, glance, supporting arm lift and wrist turn during the
// greeting. The native right hand remains free to perform the interaction.
const GREETING = {
  warden: [.05, .14, .18, -.2], trainer: [-.12, -.08, .72, .38],
  quartermaster: [.1, -.22, .46, -.42], artisan: [.16, .24, .9, -.55],
  chronicler: [.22, -.12, .34, .12], oathkeeper: [.26, 0, .61, .55],
};

// Per-boss accents, in radians at anticipation / contact / recoil. No
// translation of the base, and no change to the authoritative hit window.
// A separate recoil beat gives heavy attachments time to settle after impact.
const ACCENTS = {
  'furnace-wyrm-vahl': [['neck2', 'rotateX', .16, -.11, .08], ['jaw', 'rotateX', -.22, -.08, -.14]],
  'glacier-librarian': [['head', 'rotateZ', .19, -.08, .04], ['handL', 'rotateY', -.37, .24, -.1]],
  'thunderhead-colossus': [['forearmL', 'rotateX', .25, -.14, .19], ['chest', 'rotateZ', -.1, .1, -.04]],
  'abyssal-maw': [['spine7', 'rotateX', .09, -.08, .05], ['neck_end', 'rotateZ', .2, -.16, .1]],
  'geode-titan': [['chest', 'rotateX', .07, -.08, .06], ['head', 'rotateX', -.12, .16, -.12]],
  'hollow-chorus': [['jaw', 'rotateX', -.38, -.14, -.22], ['head', 'rotateX', .22, -.04, .11]],
  'elder-graft-behemoth': [['chest', 'rotateZ', .09, -.1, .08], ['handR', 'rotateY', -.32, .2, -.15]],
  'mother-of-vials': [['abdomen', 'rotateZ', .18, -.12, .07], ['fangL', 'rotateZ', .19, -.15, .07], ['fangR', 'rotateZ', -.19, .15, -.07]],
  'seraph-last-light': [['forearmL', 'rotateZ', .31, -.09, .18], ['forearmR', 'rotateZ', -.31, .09, -.18]],
  'gravemass': [['chest', 'rotateY', -.3, .24, -.12], ['head', 'rotateY', .23, -.16, .1]],
  'absent-magistrate': [['head', 'rotateY', -.25, .17, -.07], ['handR', 'rotateZ', -.35, .36, .1]],
  'crimson-rite': [['wing2L', 'rotateZ', .25, -.22, .12], ['wing2R', 'rotateZ', -.25, .22, -.12]],
  'the-unfolded': [['handR', 'rotateY', .5, -.31, .1], ['handL', 'rotateY', -.5, .31, -.1]],
  'escapement-engine': [['head', 'rotateZ', -.2, .2, -.14], ['forearmR', 'rotateX', -.23, .2, -.15]],
  'bulwark-prime': [['forearmL', 'rotateZ', -.17, .15, -.08], ['forearmR', 'rotateZ', .17, -.15, .08]],
};

const pole = new Vector3(), target = new Vector3();
const left = new Vector3(), right = new Vector3(), axis = new Vector3(), wrist = new Vector3();
const facing = new Quaternion(), swing = new Quaternion(), ahead = new Vector3(), up = new Vector3(0, 1, 0);
const sides = ['L', 'R'];

export class DenizenMotion {
  constructor(rig, creature, role) {
    this.family = creature?.archetype;
    this.greeting = GREETING[role];
    this.boss = creature?.role === 'boss';
    const [walk, run, contact] = MOTION[this.family] ?? [];
    const scale = creature?.scale ?? 1;
    this.gait = walk ? { walk: walk * scale, run: run * scale, quickest: 2 } : undefined;
    this.contact = contact;
    this.time = 0;
    this.joints = new Map();
    this.legs = [];
    this.strides = [];
    this.reach = 1; this.flex = 0;
    const use = name => {
      const bone = rig.get(name);
      if (bone) this.joints.set(name, bone);
      return bone;
    };
    this.accents = (ACCENTS[creature?.id] ?? []).map(([name, rotate, wind, hit, recoil]) =>
      ({ bone: use(name), rotate, wind, hit, recoil })).filter(a => a.bone);
    if (this.greeting) {
      for (const name of ['head', 'forearmL', 'handL']) use(name);
      return;
    }
    const pair = (a, b, c, side) => {
      const thigh = use(a + side), shin = use(b + side), foot = use(c + side);
      if (thigh && shin?.parent === thigh && foot?.parent === shin) {
        this.legs.push({ thigh, shin, foot, offset: 0, fore: a === 'upper', held: new Vector3() });
      }
    };
    for (const side of sides) {
      if (rig.get('meta' + side)) pair('thigh', 'shin', 'meta', side);
      if (rig.get('carp' + side)) pair('upper', 'fore', 'carp', side);
      if (this.family === 'spider') for (let i = 1; i <= 4; i++)
        pair('femur' + i, 'tibia' + i, 'tarsus' + i, side);
      for (const name of ['ear', 'wing1', 'wing2', 'palp', 'hood', 'upperarm', 'forearm', 'hand']) use(name + side);
    }
    for (const side of sides) for (const [upper, tip, fore] of [['thigh', 'toe', 0], ['thigh', 'htoe', 0], ['upper', 'ftoe', 1]]) {
      if (rig.get(tip + side) && rig.get(upper + side)) this.strides.push({ upper: use(upper + side), tip: rig.get(tip + side), fore, rest: null, off: 0 });
    }
    if (this.strides.length === 4) { use('spine1'); use('spine2'); }
    // What has to come to rest when it dies, from the body out: the height each next joint lies at, the way it falls
    // if it was upright, and how far it turns aside. A `limb` is only kept out of the ground.
    this.body = [];
    const lay = (names, row) => names.slice(1).forEach((name, i) => {
      const bone = use(names[i]), next = rig.get(name);
      if (bone && next) this.body.push({ bone, next, way: 1, bend: 0, ...row(i) });
    });
    if (this.family === 'serpent') {
      lay(['spine1', 'spine2', 'spine3', 'spine4', 'spine5', 'spine6', 'spine7', 'spine8', 'spine9', 'neck_end', 'head', 'jaw'], i => ({ rest: .13, bend: Math.sin(i * .9) * .42 }));
      lay(['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7'], i => ({ rest: .11 - .013 * i, way: -1, bend: Math.sin(i * .9) * .15 }));
    }
    for (const side of sides) {
      if (rig.get('clav' + side)) lay(['upperarm' + side, 'forearm' + side, 'hand' + side], i => ({ rest: .3 - .1 * i, limb: true, bend: (side === 'L' ? .5 : -.35) * (1 - i) }));
      if (this.family === 'drake') lay(['wing1' + side, 'wing2' + side, 'fing2' + side], i => ({ rest: .3 - .15 * i, way: -1, bend: side === 'L' ? .6 : -.6 }));
    }
    for (const name of ['head', 'neck2', 'chest', 'core', 'abdomen', 'spine7', 'orbit_a', 'orbit_b', ...(LUNGE[this.family] ? ['hips'] : [])]) use(name);
    if (this.family === 'serpent') for (const name of RISE) use(name);
    this.size = scale;
  }

  // The native strides are short: at a full chase the paws skated about a third of the ground they crossed. Past what
  // a quicker cadence can carry, swing each leg wider about its own mean angle, and let a four-legged back gather
  // and stretch with the legs under it.
  stride(graph, weight, dt) {
    if (!this.strides.length || !graph.root) return;
    let covered = 0, gait = 0;
    for (const k of ['walk', 'run']) {
      const w = graph.locoW[k] ?? 0;
      covered += w * this.gait[k] * graph.gaitDur[k]; gait += w;
    }
    covered *= graph.gaitCadence ?? 0;
    const want = gait > .5 && covered > .01 && (graph.forward ?? 1) > .5 ? clamp(graph.speed / covered, 1, 1.9) : 1;
    this.reach = damp(this.reach, want, 8, dt);
    if (weight < .01) return;
    graph.root.getWorldQuaternion(facing);
    axis.set(1, 0, 0).applyQuaternion(facing); ahead.set(0, 0, 1).applyQuaternion(facing);
    let fore = 0, hind = 0;
    for (const s of this.strides) {
      s.upper.getWorldPosition(left); s.tip.getWorldPosition(right).sub(left);
      const angle = Math.atan2(right.dot(ahead), -right.y);
      s.rest = s.rest === null ? angle : damp(s.rest, angle, 1.5, dt);
      s.off = angle - s.rest;
      if (s.fore) fore += s.off; else hind += s.off;
      const extra = clamp((this.reach - 1) * s.off, -.6, .6) * weight * gait;
      if (Math.abs(extra) > .001) applyWorldRotation(s.upper, swing.setFromAxisAngle(axis, -extra));
    }
    const back = this.joints.get('spine1'), chest = this.joints.get('chest');
    if (!back || !chest) return;
    const run = graph.locoW.run ?? 0;
    this.flex = damp(this.flex, clamp((fore - hind) * .11, -.13, .13) * run * weight, 18, dt);
    applyWorldRotation(back, swing.setFromAxisAngle(axis, -this.flex));
    applyWorldRotation(chest, swing.setFromAxisAngle(axis, this.flex * .8));
  }

  // The native bites are played from the neck alone. Gather the whole body behind the blow and throw it forward: the
  // hind paws stay where they stand and push, the forepaws leave the ground with the chest.
  lunge(graph, coil, snap) {
    const hips = this.joints.get('hips'), [back, sink, throwAhead] = LUNGE[this.family];
    if (!hips?.parent || coil + snap < .001) return;
    graph.root.getWorldQuaternion(facing);
    axis.set(1, 0, 0).applyQuaternion(facing); ahead.set(0, 0, 1).applyQuaternion(facing);
    for (const leg of this.legs) leg.foot.getWorldPosition(leg.held);
    hips.getWorldPosition(target).addScaledVector(ahead, (throwAhead * snap - back * coil) * this.size).addScaledVector(up, -(sink * coil + sink * .4 * snap) * this.size);
    hips.position.copy(hips.parent.worldToLocal(target)); hips.updateWorldMatrix(false, true);
    applyWorldRotation(hips, swing.setFromAxisAngle(axis, .1 * coil - .16 * snap)); hips.updateWorldMatrix(false, true);
    for (const leg of this.legs) {
      leg.shin.getWorldPosition(pole).sub(leg.held).normalize();
      legIK(leg, leg.held, pole, leg.fore ? 1 - Math.min(1, snap) * .85 : 1);
    }
  }

  // A snake strikes with the length of its neck: it rears, then falls on the target with its head held level.
  rear(graph, sweep) {
    if (Math.abs(sweep) < .001) return;
    graph.root.getWorldQuaternion(facing); axis.set(1, 0, 0).applyQuaternion(facing);
    const angle = sweep > 0 ? -.11 * sweep : -.17 * sweep;
    for (const name of RISE) { const bone = this.joints.get(name); if (bone) applyWorldRotation(bone, swing.setFromAxisAngle(axis, angle)); }
    const head = this.joints.get('head');
    if (head) { head.updateWorldMatrix(true, false); applyWorldRotation(head, swing.setFromAxisAngle(axis, -angle * RISE.length * .85)); }
  }

  // The authored deaths leave a serpent's neck a metre in the air, a drake's wings standing like sails, and push a
  // golem's arms through the floor. Lay those joints down in turn, from the body out.
  collapse(graph) {
    const death = graph.sources.get('dead');
    if (!death || !this.body.length) return;
    const k = death.w * smooth01((death.t / (graph.clips.get('death')?.duration ?? 1.6) - .16) / .5);
    if (k < .001) return;
    graph.root.getWorldPosition(right);
    const base = graph.baseY ?? right.y, size = graph.root.getWorldScale(wrist).y;
    for (const { bone, next, rest, way, bend, limb } of this.body) {
      bone.getWorldPosition(left); next.getWorldPosition(right);
      const length = left.distanceTo(right), floor = graph.ground?.(right.x, right.z, base + .6);
      // A limb is lifted by how deep it has sunk, so nothing snaps as it crosses the line.
      const w = limb ? k * clamp(((Number.isFinite(floor) ? floor : base) + rest * size - right.y) / (.25 * size), 0, 1) : k;
      if (w < .001) continue;
      const drop = clamp((Number.isFinite(floor) ? floor : base) + rest * size - left.y, -length * .95, length * .95);
      // The way it already lay, turned a little; a joint standing upright falls the way the animal faces.
      graph.root.getWorldQuaternion(facing);
      ahead.set(0, 0, way).applyQuaternion(facing);
      target.subVectors(right, left).setY(0).addScaledVector(ahead, length * .6).normalize();
      target.applyAxisAngle(up, bend).multiplyScalar(Math.sqrt(length * length - drop * drop)).setY(drop).add(left);
      rotateBoneToward(bone, left, right, target, w);
    }
  }

  // Retain the authored lift and bend plane. Correct only the height difference
  // across the animal's footprint and fade out when the forefeet leave for a strike.
  plant(graph, weight, dt) {
    if (!this.legs.length || !graph.near || !graph.ground || !Number.isFinite(graph.baseY)) return;
    const y = graph.baseY;
    for (const leg of this.legs) {
      leg.foot.getWorldPosition(target);
      const floor = graph.ground(target.x, target.z, y + .6);
      const delta = Number.isFinite(floor) ? clamp(floor - y, -.18, .18) : 0;
      leg.offset = damp(leg.offset, delta, 14, dt);
      if (Math.abs(leg.offset) < .001 || weight < .001) continue;
      leg.shin.getWorldPosition(pole).sub(target).normalize();
      target.y += leg.offset;
      legIK(leg, target, pole, weight);
    }
  }

  // Broad gauntlets need room through the overhead windup. Derive the
  // lateral axis from the current shoulders, even on a turned or scaled boss.
  separateHands(weight) {
    const j = this.joints;
    if (!j.has('upperarmL') || !j.has('upperarmR')) return;
    j.get('upperarmL').getWorldPosition(left);
    j.get('upperarmR').getWorldPosition(right);
    axis.subVectors(left, right);
    const span = axis.length();
    if (span < 1e-5) return;
    axis.divideScalar(span);
    for (const side of sides) {
      const hand = j.get('hand' + side);
      if (!hand) continue;
      const shoulder = side === 'L' ? left : right;
      const sign = side === 'L' ? 1 : -1;
      hand.getWorldPosition(wrist);
      const across = sign * target.subVectors(wrist, shoulder).dot(axis);
      const correction = -span * .14 - across;
      if (correction > 0) {
        target.copy(wrist).addScaledVector(axis, sign * correction);
        rotateBoneToward(j.get('upperarm' + side), shoulder, wrist, target, weight);
      }
    }
  }

  apply(graph, dt, top, weight) {
    this.time += dt;
    if (graph.state === 'dead') return this.collapse(graph);
    if (graph.state !== 'loco') return;
    const j = this.joints;
    const t = this.time, idle = (1 - weight) / (1 + graph.speed);
    const phase = top ? clamp(top.t / top.dur, 0, 1) : 0;
    if (this.greeting) {
      const [nod, glance, lift, turn] = this.greeting;
      const greet = top?.name === 'interact' ? top.w * Math.sin(Math.PI * phase) : 0;
      j.get('head')?.rotateX(nod * greet).rotateY(glance * (greet + .4 * idle * Math.sin(t * 1.25)));
      j.get('forearmL')?.rotateX(lift * (greet + .13 * idle));
      j.get('handL')?.rotateY(turn * greet);
      return;
    }
    if (this.gait) this.stride(graph, 1 - weight, dt);
    this.plant(graph, (1 - weight) * (graph.speed > 3 ? .45 : .85), dt);
    if (!this.contact) return;
    const impact = this.contact;
    const power = top?.name === 'attack' ? top.w * (this.boss ? 1.25 : 1) : 0;
    const coil = power * smooth01(phase / (impact - .1)) * smooth01((impact - phase) / .1);
    const snap = power * smooth01((phase - impact + .1) / .1) * smooth01((impact + .28 - phase) / .28);
    if (power && this.accents.length) {
      const recoil = power * smooth01((phase - impact - .1) / .16) * smooth01((1 - phase) / (1 - impact - .26));
      for (const a of this.accents) a.bone[a.rotate](a.wind * coil + a.hit * snap + a.recoil * recoil);
    }
    const sweep = coil - snap;
    const breath = idle * Math.sin(t * (this.boss ? 1.8 : 2.7));
    switch (this.family) {
      case 'hound': case 'stag': case 'boar':
        this.lunge(graph, coil, snap);
        j.get('earL')?.rotateZ(.22 * coil + .21 * idle * Math.max(0, Math.sin(2.1 * t)) ** 12);
        j.get('earR')?.rotateZ(-.22 * coil - .16 * idle * Math.max(0, Math.sin(2.1 * t - .55)) ** 12);
        j.get('neck2')?.rotateZ((this.family === 'boar' ? .14 : .065) * sweep + .04 * breath);
        break;
      case 'drake':
        for (const side of sides) {
          const sign = side === 'L' ? -1 : 1;
          j.get('wing1' + side)?.rotateX(sign * (.08 * breath + .22 * sweep));
          j.get('wing2' + side)?.rotateX(sign * (.06 * idle * Math.sin(t * 2 - .6) - .19 * snap));
        }
        break;
      case 'raptor':
        j.get('head')?.rotateZ(.12 * idle * Math.tanh(3 * Math.sin(2 * t)) + .15 * sweep);
        j.get('forearmR')?.rotateX(.32 * sweep);
        break;
      case 'serpent':
        this.rear(graph, sweep);
        j.get('spine7')?.rotateZ(.1 * breath + .12 * sweep);
        j.get('hoodL')?.rotateZ(.16 * coil); j.get('hoodR')?.rotateZ(-.16 * coil);
        break;
      case 'spider':
        j.get('abdomen')?.rotateX(.045 * breath + .13 * sweep);
        j.get('palpL')?.rotateZ(.16 * idle * Math.sin(8 * t) + .3 * sweep);
        j.get('palpR')?.rotateZ(.16 * idle * Math.cos(8 * t) - .3 * sweep);
        break;
      case 'wisp':
        j.get('orbit_a')?.rotateX(.22 * breath + .55 * sweep);
        j.get('orbit_b')?.rotateZ(-.28 * breath - .6 * sweep);
        break;
      case 'wraith':
        j.get('head')?.rotateZ(.15 * breath - .24 * sweep);
        j.get('handL')?.rotateY(.36 * breath + .62 * sweep);
        j.get('handR')?.rotateY(-.24 * breath - .62 * sweep);
        break;
      case 'construct': case 'treant': case 'golem':
        j.get('chest')?.rotateY(.14 * sweep + (this.family === 'treant' ? .065 : .02) * breath);
        j.get('head')?.rotateY(this.family === 'construct' ? .19 * idle * Math.tanh(5 * Math.sin(t)) : -.08 * sweep);
        j.get('forearmR')?.rotateX(.18 * coil - .085 * snap);
        if (power) this.separateHands(Math.min(1, power));
        break;
    }
  }
}
