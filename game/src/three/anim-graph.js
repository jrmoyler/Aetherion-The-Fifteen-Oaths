// Layered animation graph for skinned heroes and creatures (replaces the single-crossfade animator from models.js
// for every GLB body spawned by actors.js; it keeps that animator's public surface, so the controller, combat,
// cinematics and dev tools drive it unchanged).
//
//   base layer    one of: locomotion blend space (anim-blend.js, foot-phase synced) | jump | fall | land | dodge |
//                 swim | dead | pose (emote, sit, victory…), crossfaded with per-transition times (anim-moves.js)
//   action layer  attacks / casts / reactions. Each clip is split by bone mask (anim-rig.js): standing still the
//                 whole body plays it, while moving only the upper body (everything under spine1) does, so a
//                 sorcerer can run and cast and a ninja can swing on the move.
//   procedural    lean, directed flinch, look-at, foot IK + hip drop, secondary springs (anim-procedural.js)
//
// The mixer never advances time on its own: every action's time and weight is written here and the mixer only
// evaluates (update(0)). That keeps phase sync exact and lets hit-stop scale the whole graph.
import { AnimationMixer, LoopRepeat, Vector3 } from 'three';
import { BASE_CLIPS, GAIT_SPEED } from './character/locomotion.js';
import { waterClips } from './character/water-motion.js';
import { prepareCombatClips, contactTime } from './combat-clips.js';
import { withPerformedMoves, beatClips } from './motion-moves.js';
import { PERFORMED, loadBeats } from './performances.js';
import { discoverRig, splitClip } from './anim-rig.js';
import { footPhase, strikeContact } from './anim-analysis.js';
import { locomotionWeights, phaseRate, damp, smooth01, clamp, windup } from './anim-blend.js';
import { resolveClip, blendTime, actionFade, isCombatMove, ComboTracker } from './anim-moves.js';
import { DenizenMotion, creatureClips } from './creature-motion.js';
import { personClips } from './creature/person-clips.js';
import { shiftClips } from './creatureProportions.js';
import { ProceduralPose } from './anim-procedural.js';
import { BeatWatch } from './anim-beats.js';

const STATE_SOURCE = { jump: 'jump', fall: 'fall', land: 'land', dodge: 'dodge', swim: 'swim', dead: 'dead', loco: 'loco', glide: 'fall', ride: 'pose' }; // motion: glide hangs in jump_loop, ride sits
const ONCE_STATES = new Set(['jump', 'land', 'dodge', 'dead']);
/** How long each blow hangs at the top of its wind-up before it goes (see windup): the heavier, the longer. */
const GATHER = { attack_1: .25, attack_2: .3, attack_3: .5, attack_4: .6, heavy_slam: .7, dash_strike: .35, cast_ultimate: .5, cast_aoe: 0, cast_projectile: .3, cast_release: .25 };
const POSE_ACTIONS = { emote: 'emote', emote_bow: 'emote', victory: 'emote', sit: 'emote', interact: 'emote' };

// A new transition starts at the exact pose weights on screen. Subtracting a
// fixed amount from each outgoing clip loses weight during a three-way blend
// and makes the mixer pull the character toward its bind pose.
function fadeTo(source, target, seconds) {
  source.from = source.w;
  source.target = target;
  source.fadeT = 0;
  source.rate = 1 / Math.max(.02, seconds);
}

function advanceFade(source, dt) {
  if (source.w === source.target) return;
  source.fadeT = Math.min(1, source.fadeT + dt * source.rate);
  source.w = source.fadeT === 1 ? source.target
    : source.from + (source.target - source.from) * smooth01(source.fadeT);
}

/**
 * Stance per character (fractions of body height, radians). Ninja stand low and open, weight ready to move;
 * sorcerers stand tall with the heels closer; residents just stand. The rest is seeded by who they are.
 */
export function stanceFor(identity, kind, height = 1.8) {
  if (kind === 'mob' || !identity) return null;
  let seed = 2166136261; for (const ch of String(identity)) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = (i, a, b) => a + (b - a) * ((Math.imul(seed ^ (i * 2654435761), 1597334677) >>> 0) / 4294967296);
  const side = r(1, 0, 1) < .5 ? -1 : 1, ninja = /ninja/.test(identity), hero = ninja || /sorcerer/.test(identity);
  return {
    height, lead: side * (ninja ? r(2, .03, .058) : hero ? r(2, .025, .055) : r(2, .01, .04)),
    wide: ninja ? r(3, .045, .066) : hero ? r(3, .022, .042) : r(3, .008, .028), sink: ninja ? r(4, .008, .014) : r(4, .004, .009),
    shift: r(5, .008, .017), open: r(6, .12, ninja ? .34 : .24), tilt: r(7, .02, .055), toes: r(8, .14, .3),
    chest: -r(9, .03, .08), arms: ninja ? r(10, .16, .26) : r(10, .06, .14), swing: r(11, -.1, .1),
  };
}

export class AnimGraph {
  /**
   * @param root   cloned body scene (its bones are driven)
   * @param gltf   { scene, animations } as loaded
   * @param opts   { kind:'player'|'mob'|'npc', quality:'low'|..., ground(x,z,y), height }
   */
  constructor(root, gltf, opts = {}) {
    this.root = root;
    this.kind = opts.kind ?? 'player';
    this.quality = opts.quality ?? 'high';
    this.ground = opts.ground ?? null;
    this.height = opts.height ?? 1.8;
    // public animator surface (models.js compatible)
    this.state = 'loco'; this.stateT = 0; this.speed = 0; this.yawVel = 0; this.lateral = 0; this.forward = 1; this.backwards = false;
    this.channel = false; this.action = null; this.interval = 0; this.accum = 0;
    this.combatHold = 0; this.lookAt = null; this.lookWeight = 1; this.near = true; this.baseY = null; this.actor = null;
    this.combo = new ComboTracker();
    this.rig = discoverRig(root);
    this.humanoid = this.kind !== 'mob' && this.rig.biped;
    this.denizen = this.kind === 'player' ? null : new DenizenMotion(this.rig, opts.creature, opts.role);
    this.mask = (this.humanoid || (this.rig.biped && opts.creature)) && this.rig.upper.size ? this.rig.upper : null;
    const cls = this.kind === 'mob' ? null : /ninja|sorcerer/.exec(opts.identity ?? '')?.[0];
    const raw = withPerformedMoves(gltf.scene, gltf.animations ?? [], cls);
    const clips = this.kind === 'mob' ? shiftClips(opts.creature?.person ? personClips(raw) : creatureClips(raw), opts.jointShift) : prepareCombatClips(raw, (clip, guess) => strikeContact(root, clip, this.rig, guess));
    this.gltfScene = gltf.scene; this.authored = cls ? gltf.animations ?? [] : null;
    this.clips = new Map(clips.map(c => [c.name.toLowerCase(), c]));
    this.mixer = new AnimationMixer(root);
    this.entries = new Map();
    this.has = name => this.clips.has(name) || ((name === 'swim' || name === 'tread_water') && this.kind !== 'mob' && this.loadWater());
    // base layer
    this.sources = new Map([['loco', { w: 1, target: 1, rate: 8, t: 0, clip: null }]]);
    this.baseKey = 'loco';
    this.locoW = {}; this.phase = 0; this.idleT = 0; this.combatW = 0; this.turnW = 0;
    // gait durations + measured heel-strike phases (shared phase sync)
    this.gaitDur = {}; this.gaitPhase = {};
    for (const name of BASE_CLIPS) {
      const c = this.clips.get(name); if (!c) continue;
      this.gaitDur[name] = c.duration;
      this.gaitPhase[name] = GAIT_SPEED[name] ? footPhase(root, c, this.rig) : 0;
    }
    // beats between the gaits: a hard stop, a stumble (anim-beats.js). One at a time, over locomotion only.
    this.watch = new BeatWatch(); this.beat = null; this.hardLanding = 0;
    // action layer: [{name, e, t, w, target, rate, loop, dur, speed, ending}]
    this.slots = [];
    this.move = 0; // 0 = full-body actions, 1 = upper-body only (smoothed from locomotion)
    // Serpent tails carry the slither, and wraith cloth already has baked
    // flutter. Adding loose appendage gravity pulls both through the floor.
    const baked = ['serpent', 'wraith'].includes(this.denizen?.family);
    this.proc = new ProceduralPose(root, this.rig, clips, {
      quality: this.quality, humanoid: this.humanoid,
      extraBones: this.denizen?.joints.values(), baked, stance: stanceFor(opts.identity, this.kind, this.height),
    });
    this.lunge = null;
    this.evaluate(0);
  }

  loadWater() {
    if (this.waterLoaded) return this.clips.has('swim');
    this.waterLoaded = true;
    try { for (const clip of waterClips(this.gltfScene, this.height)) if (!this.clips.has(clip.name)) this.clips.set(clip.name, clip); } catch { /* optional */ }
    return this.clips.has('swim');
  }

  /** The beats arrive behind the game: false until they are here (then they are this model's own clips). */
  beatsReady() {
    if (!this.authored) return false;
    if (this.beatsIn) return true;
    if (!PERFORMED.beats) { loadBeats(); return false; }
    this.beatsIn = true;
    for (const clip of beatClips(this.gltfScene, this.authored) ?? []) this.clips.set(clip.name, clip);
    return true;
  }

  /** Lay one beat over the gait. `k` 0..1 how much of it shows; `mirror` leads with the other foot. */
  playBeat(name, { k = 1, mirror = false, speed = 1, fade = .07 } = {}) {
    if (this.state !== 'loco' || !this.beatsReady()) return false;
    const e = this.entry(mirror ? `${name}~` : name); if (!e) return false;
    this.beat = { kind: name, e, t: 0, w: this.beat?.w ?? 0, k, speed, dur: e.dur, ending: false };
    fadeTo(this.beat, k, fade);
    return true;
  }

  get stumbling() { return !!this.beat && !this.beat.ending && this.beat.kind.startsWith('stumble'); }
  /** A blow pushed the whole body: (lx, lz) is the way it goes, in body space. The feet go after it and catch it. */
  shoved(lx, lz) {
    if (!this.humanoid || this.state === 'dead') return false;
    return this.playBeat(lz > 0 ? 'stumble_f' : 'stumble_b', { mirror: lx > 0 === lz > 0, speed: lz > 0 ? 1.15 : 1.3, fade: .06 });
  }

  /** Lazily build the lower/upper actions for a clip. */
  entry(name) {
    let e = this.entries.get(name);
    if (e) return e;
    const clip = this.clips.get(name);
    if (!clip) return null;
    const split = this.mask ? splitClip(clip, this.mask) : { lower: clip, upper: null };
    const mk = c => { if (!c) return null; const a = this.mixer.clipAction(c); a.setLoop(LoopRepeat, Infinity); a.enabled = true; a.setEffectiveWeight(0); a.play(); return a; };
    e = { name, clip, dur: clip.duration, lower: mk(split.lower), upper: mk(split.upper) };
    this.entries.set(name, e);
    return e;
  }

  // ------------------------------------------------------------------ public API (models.js compatible)
  setState(name) {
    if (name === 'land' && this.stumbling && !this.hardLanding) name = 'loco'; // thrown, and already catching itself
    if (this.state === name) return;
    if (name === 'loco' && this.state === 'land' && this.stateT < this.landTime * 0.6) return;
    const prev = this.state;
    // The controller says a landing was hard just before it asks for it; the next time in the air clears that.
    if (name === 'jump' || name === 'fall') this.hardLanding = 0;
    if (name === 'land') this.landClip = this.hardLanding && this.beatsReady() && this.clips.has('land_hard') ? 'land_hard' : 'land';
    this.state = name; this.stateT = 0;
    if (name === 'dead') { this.combo.reset(); this.combatHold = 0; }
    if (name === 'dead' || name === 'dodge' || name === 'jump' || name === 'swim' || (name === 'loco' && prev === 'dead')) this.clearActions(name === 'dead' ? 0.12 : 0.08);
    const key = STATE_SOURCE[name] ?? (this.has(resolveClip(name, this.has) ?? '') ? 'pose' : 'loco');
    this.switchBase(key, name);
  }

  get landTime() { return (this.clips.get(this.landClip ?? 'land')?.duration ?? 0.2) / (this.landClip === 'land_hard' ? this.landRate : 1); }
  /** A body that fell too far takes the time the controller holds it for. */
  get landRate() { return this.hardLanding > 1 ? .8 : 1; }

  /** Play a one-shot (or looping cast_channel) on the action layer. opts: { loop, speed, blend, time } */
  playAnim(name, opts = {}) {
    if (this.state === 'dead' && name !== 'death' && name !== 'dead') return;
    if (name === 'dead' || name === 'death') return this.setState('dead');
    const clipName = resolveClip(name, this.has);
    if (!clipName) return;
    const top = this.slots.at(-1);
    // An ordinary hit never cancels a swing or cast in flight: it lands as the additive flinch instead.
    if (clipName === 'hit') {
      if (top && !top.ending && (isCombatMove(top.name) || top.name === 'hit' || top.name === 'stagger' || top.name === 'hit_heavy')) return;
    }
    if (isCombatMove(clipName)) this.combatHold = 3;
    const e = this.entry(clipName); if (!e) return;
    const loop = opts.loop ?? clipName === 'cast_channel';
    const fade = actionFade(clipName);
    const fin = opts.blend ?? fade.in;
    // A Three mixer has one action per clip. Restart its phase at the current
    // blended weight when prediction and confirmation request that clip again.
    const previousIndex = this.slots.findIndex(slot => slot.e === e);
    const weight = previousIndex < 0 ? 0 : this.slots.splice(previousIndex, 1)[0].w;
    for (const s of this.slots) { fadeTo(s, 0, fin); s.ending = true; }
    const speed = Math.max(0.05, Math.abs(opts.speed ?? 1));
    this.slots.push({ name: clipName, e, t: Math.min(opts.time ?? 0, e.dur), w: weight, loop, speed, dur: e.dur, out: fade.out, ending: false,
      contact: contactTime(clipName), gather: this.denizen ? 0 : GATHER[clipName] ?? 0,
      hold: loop ? Math.max(2.5, e.dur / speed) : e.dur / speed, age: 0 });
    fadeTo(this.slots.at(-1), 1, fin);
    this.action = POSE_ACTIONS[clipName] ?? (isCombatMove(clipName) ? clipName : null);
    this.lastMove = clipName;
    return e;
  }

  /** Compatibility with the models.js animator (tests / tools call select(name).loop). Plays on the base layer. */
  select(name) {
    const clipName = resolveClip(name, this.has) ?? name;
    if (STATE_SOURCE[name]) this.setState(name);
    const e = this.entry(clipName);
    return e?.lower ?? null;
  }

  /** Next basic-attack step (1..4) for this body, honouring the combo window. */
  nextCombo(now, chain = 0) {
    const max = chain >= 3 ? chain : this.clips.has('attack_4') ? 4 : 3; // a weapon's own chain ends where its clips end
    return this.combo.next(now, max, step => this.clips.get(`attack_${step}`)?.duration ?? 0.6);
  }

  /** Directed bone-level flinch. (lx, lz) blow direction in body space, k 0..1. Heavy blows play hit_heavy/stagger. */
  react(lx, lz, k = 0.5) {
    if (this.state === 'dead') return;
    this.proc.flinch(lx, lz, k);
    const top = this.slots.at(-1);
    const busy = top && !top.ending && isCombatMove(top.name) && (top.loop || top.t < top.dur * 0.7);
    if (k < 0.8 || busy) return;
    if (this.clips.has('stagger') || this.clips.has('hit_heavy')) this.playAnim(k >= 0.95 && this.clips.has('stagger') ? 'stagger' : 'hit_heavy');
    else if (this.clips.has('hit')) this.playAnim('hit', { speed: 0.72 }); // no authored stagger: a slower, deeper hit
  }

  /** Presentation lunge (body-space metres along +Z) for a strike; read by juice-react via actor._lunge. */
  strikeLunge(clipName) { const c = this.clips.get(clipName); return c ? { clip: clipName, dur: c.duration, contact: contactTime(clipName) ?? c.duration * (this.denizen?.contact ?? .35) } : null; }

  clearActions(fadeTime = 0.1) {
    for (const s of this.slots) { fadeTo(s, 0, fadeTime); s.ending = true; }
    this.action = null; this.channel = false;
  }

  switchBase(key, stateName) {
    const prevKind = this.baseKey;
    let src = this.sources.get(key);
    if (!src) { src = { w: 0, target: 0, rate: 8, t: 0, clip: null }; this.sources.set(key, src); }
    const fade = blendTime(prevKind, key);
    for (const [k, s] of this.sources) fadeTo(s, k === key ? 1 : 0, fade);
    src.t = 0; src.state = stateName;
    this.setHandsFree?.(key === 'swim');
    if (key === 'pose') src.clip = resolveClip(stateName === 'ride' ? 'sit' : stateName, this.has);
    this.baseKey = key;
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return false;
    this.stateT += dt;
    this.accum += dt;
    if (this.accum + 1e-9 < this.interval) return false;
    dt = this.accum; this.accum = 0;
    this.combatHold = Math.max(0, this.combatHold - dt);
    // jump_start → loop, land → loco
    if (this.state === 'jump' && this.baseKey === 'jump' && this.stateT >= (this.clips.get('jump_start')?.duration ?? 0)) this.switchBase('fall', 'fall');
    if (this.state === 'fall' && this.baseKey !== 'fall') this.switchBase('fall', 'fall');
    if (this.state === 'land' && this.stateT >= this.landTime) { this.state = 'loco'; this.stateT = 0; this.switchBase('loco', 'loco'); }
    this.evaluate(dt);
    return true;
  }

  evaluate(dt) {
    // weights of base sources
    for (const [k, s] of this.sources) {
      advanceFade(s, dt);
      if (s.w <= 0 && s.target <= 0 && k !== 'loco') this.sources.delete(k);
    }
    // action slots
    let A = 0;
    for (const s of this.slots) {
      s.age += dt;
      if (!s.ending) {
        s.t += dt * s.speed;
        if (s.loop) { if (s.t >= s.dur) s.t %= s.dur; if (s.age >= s.hold) { s.ending = true; fadeTo(s, 0, s.out); } }
        else if (s.t >= s.dur - s.out * s.speed * 0.45) { s.ending = true; fadeTo(s, 0, s.out); }
      } else if (!s.loop) s.t = Math.min(s.dur, s.t + dt * s.speed);
      advanceFade(s, dt);
      A += s.w;
    }
    for (let i = this.slots.length - 1; i >= 0; i--) { const s = this.slots[i]; if (s.w <= 0 && s.target <= 0) { this.zero(s.e); this.slots.splice(i, 1); } }
    const top = this.slots.at(-1);
    const live = top && !top.ending ? top : null;
    this.action = live ? (POSE_ACTIONS[live.name] ?? (isCombatMove(live.name) ? live.name : null)) : null;
    this.channel = !!live && live.name === 'cast_channel';
    if (A > 1) { for (const s of this.slots) s.w /= A; A = 1; }
    // full-body vs upper-body actions
    const travelling = this.state !== 'loco' || this.speed > 0.6;
    const wantMove = this.mask ? (this.state === 'dead' ? 0 : this.state !== 'loco' ? 1 : smooth01((this.speed - 0.35) / 1.4)) : 0;
    this.move = dt > 0 ? damp(this.move, wantMove, travelling ? 14 : 8, dt) : wantMove;
    const m = this.move;
    const baseUpper = 1 - A, baseLower = 1 - A * (1 - m);

    // base sources → clip weights
    const want = this._want ??= new Map(); want.clear();
    const addW = (name, w, t) => { if (w <= 1e-4 || !name) return; const e = this.entry(name); if (!e) return; const cur = want.get(e); if (cur) cur.w += w; else want.set(e, { w, t }); };
    // The authored landing compresses at 50ms. Give the legs back to the
    // shared stride immediately after contact if the player is still moving.
    // A stationary landing retains the complete authored settle.
    const land = this.sources.get('land');
    const stride = land ? land.w * smooth01((this.speed - .5) / 3)
      * smooth01((land.t + dt - (contactTime('land') ?? .05)) / .11) : 0;
    const gait = this.sources.get('loco').w + stride;
    const over = this.stepBeat(dt);
    if (gait > 1e-4) this.locomotion(dt, gait * (1 - over), addW);
    if (over > 0) addW(this.beat.e.name, gait * over, this.beat.t);
    for (const [k, s] of this.sources) {
      if (k === 'loco' || s.w <= 1e-4) continue;
      s.t += dt;
      let name;
      if (k === 'jump') name = 'jump_start';
      else if (k === 'fall') name = this.has('jump_loop') ? 'jump_loop' : 'jump_start';
      else if (k === 'land') name = this.landClip ?? 'land';
      else if (k === 'dodge') name = 'dodge';
      else if (k === 'dead') name = 'death';
      else if (k === 'swim') name = this.has('swim') ? (this.speed < 0.32 && this.has('tread_water') ? 'tread_water' : 'swim') : 'walk';
      else name = s.clip;
      if (!this.has(name)) name = 'idle';
      const c = this.clips.get(name); if (!c) continue;
      const once = ONCE_STATES.has(k);
      const t = once ? Math.min(name === 'land_hard' ? s.t * this.landRate : s.t, c.duration - 1e-4) : s.t % c.duration;
      addW(name, k === 'land' ? s.w - stride : s.w, t);
    }
    // write the mixer
    const seen = this._seen ??= new Set(); seen.clear();
    for (const [e, v] of want) {
      seen.add(e);
      this.set(e.lower, v.w * baseLower, v.t);
      this.set(e.upper, v.w * baseUpper, v.t);
    }
    for (const s of this.slots) {
      const at = windup(s.t, s.contact, s.gather);
      if (seen.has(s.e)) { // the same clip is also a base source (rare): action wins
        const v = want.get(s.e); this.set(s.e.lower, v.w * baseLower + s.w * (1 - m), at); this.set(s.e.upper, v.w * baseUpper + s.w, at); continue;
      }
      seen.add(s.e);
      this.set(s.e.lower, s.w * (1 - m), at);
      this.set(s.e.upper, s.w, at);
    }
    for (const e of this.entries.values()) if (!seen.has(e)) this.zero(e);
    this.proc.reset();
    this.mixer.update(0);
    this.proc.capture();
    if (dt > 0) {
      this.denizen?.apply(this, dt, top, A);
      if (this.strikeLights) {
        const phase = live?.name === 'attack' ? live.t / live.dur : 1;
        const impact = this.denizen.contact;
        const charge = phase < impact ? smooth01(phase / impact) : smooth01((impact + .18 - phase) / .18);
        for (const { material, idle } of this.strikeLights) material.emissiveIntensity = idle * (1 + charge * 1.65);
      }
      this.proc.apply(dt, {
        state: this.state, speed: this.speed, forward: this.forward, lateral: this.lateral,
        yawVel: this.yawVel, lookAt: this.lookAt, lookWeight: this.lookWeight,
        actionWeight: A, idleWeight: gait * (1 - over) * ((this.locoW.idle ?? 0) + .55 * (this.locoW.idle_combat ?? 0)) * (1 - this.turnW),
        guard: gait * (1 - over) * (this.locoW.idle_combat ?? 0) * (1 - this.turnW), clock: this.idleT,
        ground: this.ground, baseY: this.baseY ?? this.root.parent?.getWorldPosition?.(_tmp).y ?? 0, near: this.near,
      });
      this.poseFace?.(dt, this);
      this.poseHands?.(dt, top && !top.ending ? top.name : this.dominantBase(want));
    }
  }

  /** Watch the body for a reason to play a beat, run the one in flight, and give the legs back the moment it moves on. */
  stepBeat(dt) {
    if (!this.authored || !(dt > 0)) return this.beat?.w ?? 0;
    const acting = this.slots.some(s => !s.ending), loco = this.state === 'loco';
    const ask = this.watch.step(dt, this, loco && !acting);
    if (ask && !this.beat) this.playBeat(ask.name, { ...ask, mirror: ask.foot ? this.phase < .25 || this.phase > .75 : false });
    const b = this.beat; if (!b) return 0;
    // A shove also lifts the body for a moment: the stumble waits out the hop and goes on where the feet come down.
    const thrown = this.stumbling && (this.state === 'fall' || this.state === 'jump');
    b.t = Math.min(b.dur - 1e-4, b.t + dt * b.speed * (thrown ? .25 : 1));
    if (!b.ending && ((!loco && !thrown) || acting || this.watch.leaves(b, this.speed) || b.t >= b.dur - .2)) { b.ending = true; fadeTo(b, 0, b.t >= b.dur - .2 ? .2 : .1); }
    advanceFade(b, dt);
    if (b.ending && b.w <= 0) { this.beat = null; return 0; }
    return b.w;
  }

  dominantBase(want) { let best = null, bw = -1; for (const [e, v] of want) if (v.w > bw) { bw = v.w; best = e.name; } return best; }

  set(action, w, t) {
    if (!action) return;
    if (w <= 1e-4) { if (action.weight !== 0) action.setEffectiveWeight(0); return; }
    action.time = clamp(t, 0, action.getClip().duration - 1e-4);
    action.setEffectiveWeight(w);
  }
  zero(e) { if (!e) return; if (e.lower && e.lower.weight) e.lower.setEffectiveWeight(0); if (e.upper && e.upper.weight) e.upper.setEffectiveWeight(0); }

  /** Locomotion blend space with shared foot phase, turn-in-place stepping and the combat idle. */
  locomotion(dt, sw, addW) {
    const has = n => this.clips.has(n);
    this.combatW = damp(this.combatW, this.combatHold > 0 ? 1 : 0, 3, dt);
    const pivot = this.speed < 0.35 ? smooth01((Math.abs(this.yawVel) - 0.9) / 2.2) * 0.75 : 0;
    this.turnW = damp(this.turnW, pivot, 10, dt);
    const target = locomotionWeights({ speed: this.speed, forward: this.forward ?? (this.backwards ? -1 : 1), lateral: this.lateral ?? 0, combat: this.combatW, turn: this.turnW }, has, this.denizen?.gait);
    // Smooth each clip's weight so direction flips cross through the blend instead of popping.
    const lw = this.locoW;
    for (const k in target) if (!(k in lw)) lw[k] = 0;
    let sum = 0;
    for (const k in lw) { lw[k] = dt > 0 ? damp(lw[k], target[k] ?? 0, 12, dt) : (target[k] ?? 0); if (lw[k] < 1e-3 && !(k in target)) delete lw[k]; else sum += lw[k]; }
    if (sum <= 0) return;
    const turnRate = Math.abs(this.yawVel) * 0.55 * this.turnW;
    const rate = phaseRate(lw, this.gaitDur, this.speed, turnRate * (this.denizen?.gait?.walk ?? GAIT_SPEED.walk), this.denizen?.gait);
    this.gaitCadence = rate;
    this.phase = (this.phase + rate * dt) % 1;
    this.idleT += dt;
    for (const k in lw) {
      const w = lw[k] / sum * sw;
      const dur = this.gaitDur[k] ?? this.clips.get(k)?.duration ?? 1;
      const t = GAIT_SPEED[k] ? ((this.phase + (this.gaitPhase[k] ?? 0)) % 1) * dur : this.idleT % dur;
      addW(k, w, t);
    }
  }

  dispose() { try { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); } catch { /* ignore */ } }
}
const _tmp = new Vector3();

/**
 * Swap a GLB body's animator for the layered graph. Hand-pose hooks installed by the costume code are carried over,
 * and the graph is disposed with the body. Returns the graph (or null when the body has no clips).
 */
export function installAnimGraph(body, gltf, opts = {}) {
  if (!body?.root || !gltf?.animations?.length) return null;
  const old = body.animator;
  const graph = new AnimGraph(body.root, gltf, { ...opts, height: body.height, jointShift: body.jointShift });
  if (old) {
    if (old.poseFace) graph.poseFace = old.poseFace;
    if (old.poseHands) graph.poseHands = old.poseHands;
    if (old.setHandsFree) graph.setHandsFree = old.setHandsFree;
    // The replaced animator's idle must not keep a binding on the skeleton.
    old.interval = Infinity;
  }
  graph.strikeLights = body.strikeLights;
  body.animator = graph;
  const dispose = body.dispose.bind(body);
  body.dispose = () => { graph.dispose(); dispose(); };
  return graph;
}
