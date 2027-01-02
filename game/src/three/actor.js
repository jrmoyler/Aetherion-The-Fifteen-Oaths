import { setTravelDirection } from './character/locomotion.js';
// Actor: one character/creature in the world (local player, remote player, mob, NPC).
import { Group } from 'three';
import { CREATURE_BY_ID } from '@shared/creatures.js';
import { selectMove, isStrike, lungeDistance } from './anim-moves.js';
import { contactTime, strikeLead } from './combat-clips.js';
import { startLunge } from './juice-react.js';
import { signatureOf } from '@shared/signatures.js';

const KIND = { p: 'player', m: 'mob', n: 'npc' };
export const INTERP_DELAY = 0.12;

export class Actor {
  constructor(scene, st, opts = {}) {
    this.id = st.id;
    this.kind = KIND[st.k] ?? st.kind ?? 'player';
    this.isSelf = !!opts.isSelf;
    this.actionTime = opts.actionTime ?? (() => performance.now() / 1000);
    this.predictedCasts = this.isSelf ? new Map() : null;
    this.name = st.name ?? '';
    this.oath = st.oath ?? 'oath-11';
    this.cls = st.cls ?? 'ninja';
    this.model = st.model ?? null;
    this.level = st.lvl ?? st.level ?? 1;
    this.hp = st.hp ?? 100; this.mhp = st.mhp ?? 100;
    this.alive = st.anim !== 'dead' && (st.hp == null || st.hp > 0);
    const c = this.kind === 'mob' ? CREATURE_BY_ID[this.model] : null;
    this.role = c?.role ?? null;
    this.title = this.kind === 'npc' ? (st.role ?? st.title ?? '') : '';
    this.creature = c;
    this.own = st.own ?? null; this.prop = this.kind === 'mob' ? st.prop ?? null : null; this.sc = st.sc; this.familiar = !!st.familiar; // creature-client: a companion's owner, a boss's object, a size multiplier
    this.root = new Group();
    scene.add(this.root); this.root.scaling = this.root.scale;
    this.root.position.set(st.x ?? 0, st.y ?? 0, st.z ?? 0);
    this.root.rotation.y = st.ry ?? 0;
    const sc = c?.scale ?? st.scale ?? 1;
    this.root.scaling.set(sc, sc, sc);
    this.body = null;
    this.buf = [];
    this.visible = true;
    // Only remote actors run the spawn fade. Local visibility must recover
    // after a close wall even when an arrival was skipped or a save resumed.
    this.fade = this.isSelf ? 1 : 0; this.fadeDir = 1;
    this.deadT = 0;
    this.lastAnim = null; this.animHold = 0; this.atkN = 0;
    this.speedEst = 0; this.prevX = this.root.position.x; this.prevZ = this.root.position.z;
    this.targetRy = this.root.rotation.y;
    this.lastSeen = performance.now() / 1000;
    this.dist = 0;
    this.castUntil = 0; this.castAnim = null;
    this.radius = 0.4;
    this.controller = null;
    this.plate = null;
    this.state = st;
  }
  get position() { return this.root.position; }
  get headY() { return this.prop ? (this.propHeight ?? 2) + 0.12 : (this.body?.height ?? 1.8) * (this.root.scaling.y || 1) + 0.12; }
  get iframes() { return this.controller?.iframes ?? false; }
  socket(name) {
    const s = this.body?.sockets;
    if (!s) return this.root;
    return s[`socket.${name}`] ?? s[name] ?? (name === 'chest' ? s['socket.chest'] : null) ?? this.root;
  }
  /**
   * Play a move. With `opts.ability` (catalog entry) the move is chosen from the ability's shape/school
   * (anim-moves.selectMove): basic melee runs the attack_1→4 combo, zones slam or cast_aoe, lines throw or dash,
   * buffs cast_buff. A plain 'attack_N' / 'attack' request also continues the combo. Melee strikes add a short
   * presentation lunge toward `opts.target` (an Actor or {x,z}); the sim position is never touched.
   */
  playAnim(name, opts = {}) {
    if (!this.body) return;
    const now = this.actionTime();
    this.lastActionAt = now;
    if (this.predictedCasts && Number.isInteger(opts.slot) && opts.slot >= 0 && opts.ability) {
      this.predictedCasts.set(opts.slot, { ability: opts.ability.id, at: now });
    }
    const an = this.body.animator;
    const has = an.has ? n => an.has(n) : () => true;
    let clip = name;
    if (name !== 'cast_channel' && (opts.ability || /^attack(_\d)?$/.test(name))) {
      const ab = opts.ability ?? { kind: 'basic', shape: 'melee' };
      const melee = ab.kind === 'basic' && (ab.shape === 'melee' || this.kind === 'mob');
      const comboStep = melee && an.nextCombo ? an.nextCombo(now, ab.clips?.length) : +(name.match(/_(\d)$/)?.[1] ?? 1);
      this.strikeLast = melee && ab.clips?.length >= 3 && comboStep === ab.clips.length;
      this.strikeStep = melee ? comboStep : 0;
      clip = selectMove(ab, { cls: this.cls, ultimate: !!opts.ultimate, has, comboStep }).clip;
      // Remote sorcerer casts arrive as release requests: keep an explicit cast_aoe / cast_release choice when the
      // ability itself is unknown.
      if (!opts.ability && this.kind === 'mob') clip = has('attack') ? 'attack' : clip;
    }
    if (clip === 'cast_channel') this.channelSlot = opts.slot;
    // Your own basic strike opens part-way into a long wind-up, so press to contact never exceeds a third of a second.
    const lead = opts.slot === 0 && isStrike(clip) ? strikeLead(clip) : 0;
    an.playAnim(clip, lead ? { ...opts, time: lead } : opts);
    this.lastMove = clip;
    this.strikeContact = isStrike(clip) ? Math.max(0, (contactTime(clip) ?? .16) - lead) : 0;
    if (isStrike(clip) && this.alive !== false) this.lungeFor(clip, opts.target, lead);
    // The Oath moves the whole figure, not only the arm: fully through a strike, less through a spell, so no two Oaths fight alike.
    const sig = this.kind === 'player' && opts.ability && clip !== 'cast_channel' ? signatureOf(this.oath) : null;
    if (sig) {
      const melee = opts.ability.kind === 'basic' && opts.ability.shape === 'melee', dur = (an.clips?.get?.(clip)?.duration ?? .6) - lead;
      this._form = { t: 0, kind: !melee && sig.strike.body === 'whirl' ? 'uncoil' : sig.strike.body, contact: this.strikeContact || Math.max(.08, (contactTime(clip) ?? .2) - lead), dur, hand: this.strikeStep % 2 ? 1 : -1, gain: melee ? this.strikeLast ? 1.25 : 1 : .6 };
    }
  }
  // The combat module owns predicted releases. A matching network echo must
  // not retrigger a combo step, even after a long pause or a delayed release.
  predictedCast(event) {
    const cast = this.predictedCasts?.get(event.slot);
    return !!cast && cast.ability === event.ability && this.actionTime() - cast.at < 2.5;
  }

  interruptCast(slot) {
    this.predictedCasts?.delete(slot);
    if (this.channelSlot != null && slot != null && slot !== this.channelSlot) return;
    this.channelSlot = null;
    this.castUntil = 0;
    this.castAnim = null;
    const animator = this.body?.animator;
    if (animator?.channel || animator?.action === 'cast_channel') animator.clearActions?.(.08);
  }

  lungeFor(clip, target, lead = 0) {
    const body = this.body; if (!body) return;
    const t = target?.position ?? target ?? null;
    const gap = t && Number.isFinite(t.x) ? Math.hypot(t.x - this.root.position.x, t.z - this.root.position.z) : Infinity;
    const reach = (this.radius ?? 0.4) + (target?.radius ?? 0.45) * (target?.root?.scaling?.x || 1) + 0.15;
    const dist = lungeDistance(clip === 'attack' ? 'attack' : clip, gap, reach);
    const dur = body.animator.clips?.get?.(clip)?.duration ?? 0.6;
    startLunge(this, dist, (body.animator.strikeLunge?.(clip)?.contact ?? contactTime(clip) ?? dur * 0.35) - lead, dur - lead);
  }
  /** facing helper for combat (local player) */
  faceToward(x, z, dur) { if (this.controller) this.controller.faceToward(x, z, dur); else this.targetRy = Math.atan2(x - this.root.position.x, z - this.root.position.z); }

  pushSample(t, e) {
    const b = this.buf;
    if (b.length && Math.hypot(e.x - b[b.length - 1].x, e.z - b[b.length - 1].z) > 25) b.length = 0; // teleported
    if (b.length && t <= b[b.length - 1].t) t = b[b.length - 1].t + 0.001;
    b.push({ t, x: e.x, y: e.y, z: e.z, ry: e.ry ?? 0 });
    if (b.length > 24) b.shift();
  }

  /** Interpolate the buffered snapshots at render time rt. Returns true if moved. */
  interpolate(rt, dt) {
    const b = this.buf;
    if (!b.length) return;
    const r = this.root.position;
    let x, y, z, ry;
    if (rt <= b[0].t) { ({ x, y, z, ry } = b[0]); }
    else if (rt >= b[b.length - 1].t) {
      const L = b[b.length - 1];
      const P = b.length > 1 ? b[b.length - 2] : L;
      const ext = Math.min(0.25, rt - L.t), span = Math.max(1e-3, L.t - P.t);
      const k = b.length > 1 && span < 0.5 ? ext / span : 0;
      x = L.x + (L.x - P.x) * k; y = L.y + (L.y - P.y) * k; z = L.z + (L.z - P.z) * k; ry = L.ry;
    } else {
      let i = 0; while (i < b.length - 2 && b[i + 1].t < rt) i++;
      const A = b[i], B = b[i + 1];
      const k = (rt - A.t) / Math.max(1e-4, B.t - A.t);
      x = A.x + (B.x - A.x) * k; y = A.y + (B.y - A.y) * k; z = A.z + (B.z - A.z) * k;
      let d = (B.ry - A.ry) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      ry = A.ry + d * k;
      while (b.length > 3 && b[1].t < rt - 0.5) b.shift();
    }
    r.set(x, y, z);
    this.targetRy = ry;
    // smooth rotation
    let d = (this.targetRy - this.root.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    this.root.rotation.y += d * Math.min(1, dt * 12);
    const yawVel = Math.max(-3, Math.min(3, d * 12));
    // speed estimate (wall-clock based: interpolation follows real time even when frames are slow)
    const realDt = Math.max(1e-3, rt - (this.prevRt ?? rt - dt));
    this.prevRt = rt;
    const dx = x - this.prevX, dz = z - this.prevZ;
    const sp = Math.hypot(dx, dz) / realDt;
    this.prevX = x; this.prevZ = z;
    this.speedEst += (Math.min(sp, 20) - this.speedEst) * Math.min(1, dt * 7);
    if (this.body) {
      const an = this.body.animator;
      setTravelDirection(an, dx, dz, this.root.rotation.y);
      an.speed = this.speedEst < 0.15 ? 0 : this.speedEst;
      an.yawVel += (yawVel - an.yawVel) * Math.min(1, dt * 6);
    }
  }

  dispose() {
    if (this.disposedBody) return;
    this.disposed = true; this.disposedBody = true;
    this.body?.dispose();
    this.root.removeFromParent();
  }
}
