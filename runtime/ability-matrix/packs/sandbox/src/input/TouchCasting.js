/**
 * Drag-to-aim casting for touch screens.
 *
 * Press the Cast button, drag your thumb to aim, let go to cast:
 *
 *   idle → pressed ─(drag past the dead zone)→ aiming ─(release)→ cast
 *            │                                   │
 *            │                                   ├─(release back on the button)→ cancel
 *            │                                   └─(release on the Cancel target)→ cancel
 *            ├─(release inside the dead zone)→ cast (a tap: the quick cast the
 *            │                                  old Cast button made)
 *            └─(held past `longPressMs`)→ still pressed, `held` set: hold-to-fire
 *                                          casts keep firing, a release recasts
 *                                          at the last aimed point
 *
 * The drag is read like a MOBA's virtual aim stick: its direction is turned
 * from screen space into the ground plane through the camera's heading, and
 * its length picks the distance. A line cast only takes the direction and
 * always reaches its full range; a zone cast puts its circle at a fraction of
 * its range, clamped between `minRange` and `range`. The resulting ground
 * point is projected back to the screen and fed to the aim controller that is
 * already in the slot, so the arrow / circle the desktop draws is the preview.
 *
 * Everything that decides anything is a pure function below (no DOM, no
 * three.js), so node:test covers it. `TouchCasting` is only the DOM wiring,
 * and it is mounted only for a coarse primary pointer: a mouse on a desktop
 * keeps the old click-to-cast button and never sees this overlay.
 */

import { Vector2, Vector3 } from 'three';

const _ndc = new Vector2();
const _world = new Vector3();

/** Tuning, in CSS pixels and milliseconds. */
export const TOUCH_CAST = Object.freeze({
  /** A drag shorter than this is still a tap. */
  deadZone: 18,
  /** Drag length that reaches a zone cast's full range. */
  maxDrag: 120,
  /** Hold this long without dragging and the press becomes a hold. */
  longPressMs: 450,
  /** Coming back this close to where the press began cancels on release. */
  cancelRadius: 30,
  /** Haptic pulse lengths. */
  hapticArm: 8,
  hapticHold: 14,
  hapticCancel: 24,
  /** How many recent abilities the quick-slot bar keeps. */
  recentSlots: 4
});

export const GestureState = Object.freeze({
  IDLE: 'idle',
  PRESSED: 'pressed',
  AIMING: 'aiming',
  CAST: 'cast',
  CANCEL: 'cancel'
});

/* ------------------------------------------------------------------ */
/* Environment                                                          */
/* ------------------------------------------------------------------ */

function media(env, query) {
  try {
    return !!env?.matchMedia?.(query)?.matches;
  } catch {
    return false;
  }
}

function defaultEnv() {
  return typeof window === 'undefined' ? null : window;
}

/**
 * Whether the drag-to-aim overlay mounts. Only a coarse *primary* pointer
 * counts: a touch laptop driven with its trackpad, or any mouse, keeps the
 * desktop behaviour unchanged.
 */
export function touchCastingEnabled(env = defaultEnv()) {
  if (!env) return false;
  return media(env, '(pointer: coarse)');
}

export function prefersReducedMotion(env = defaultEnv()) {
  return media(env, '(prefers-reduced-motion: reduce)');
}

/** A short haptic pulse where the device has one. Never throws. */
export function pulse(ms, nav = typeof navigator === 'undefined' ? null : navigator) {
  if (!nav || typeof nav.vibrate !== 'function' || !(ms > 0)) return false;
  try {
    return nav.vibrate(ms) !== false;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Gesture state machine                                                */
/* ------------------------------------------------------------------ */

/** A new press. One gesture per pointer id; others never touch it. */
export function createGesture(pointerId, x, y, t = 0) {
  return {
    pointerId,
    state: GestureState.PRESSED,
    x0: x,
    y0: y,
    x,
    y,
    dx: 0,
    dy: 0,
    t0: t,
    held: false,
    /** Back over the button while aiming: a release here cancels. */
    overCancel: false,
    /** What the wiring has to do for this step. */
    effects: ['press']
  };
}

const done = (state) => state === GestureState.CAST || state === GestureState.CANCEL;

/**
 * Advance a gesture by one event. Pure: returns a new gesture.
 *
 * Events: `{ type: 'move', pointerId, x, y, t, onCancelZone }`, `{ type: 'tick', t }`,
 * `{ type: 'up', pointerId, x, y, t, onCancelZone }`, `{ type: 'cancel', pointerId }`.
 * An event from another pointer leaves the gesture as it was (no effects), so
 * a thumb on the stick and a thumb on Cast never disturb each other.
 */
export function stepGesture(g, event, cfg = TOUCH_CAST) {
  if (!g || done(g.state) || g.state === GestureState.IDLE) return g;
  if (event.type !== 'tick' && event.pointerId !== g.pointerId) return { ...g, effects: [] };
  const next = { ...g, effects: [] };

  if (event.type === 'cancel') {
    next.state = GestureState.CANCEL;
    next.effects.push('cancel');
    return next;
  }

  if (event.type === 'move' || event.type === 'up') {
    next.x = event.x;
    next.y = event.y;
    next.dx = event.x - g.x0;
    next.dy = event.y - g.y0;
  }
  const len = Math.hypot(next.dx, next.dy);
  const t = event.t ?? g.t0;

  if (next.state === GestureState.PRESSED) {
    if (len > cfg.deadZone && event.type !== 'tick') {
      next.state = GestureState.AIMING;
      next.effects.push('aim');
    } else if (!next.held && t - g.t0 >= cfg.longPressMs) {
      next.held = true;
      next.effects.push('hold');
    }
  } else if (next.state === GestureState.AIMING && event.type !== 'tick') {
    // Back on the button, or over the Cancel target: a release here cancels.
    const over = len <= cfg.cancelRadius || !!event.onCancelZone;
    if (over !== g.overCancel) next.effects.push(over ? 'cancel-armed' : 'cancel-disarmed');
    next.overCancel = over;
    if (!over) next.effects.push('aim');
  }

  if (event.type === 'up') {
    if (next.state === GestureState.AIMING && (next.overCancel || event.onCancelZone)) {
      next.state = GestureState.CANCEL;
      next.effects.push('cancel');
    } else if (event.onCancelZone) {
      next.state = GestureState.CANCEL;
      next.effects.push('cancel');
    } else {
      const quick = next.state === GestureState.PRESSED;
      next.state = GestureState.CAST;
      next.effects.push(quick ? (next.held ? 'cast-held' : 'cast-quick') : 'cast');
    }
  }
  return next;
}

/** Feed several events in order. Handy for tests and for replaying. */
export function runGesture(g, events, cfg = TOUCH_CAST) {
  const trail = [];
  let cur = g;
  for (const event of events) {
    cur = stepGesture(cur, event, cfg);
    trail.push(...cur.effects);
  }
  return { gesture: cur, effects: trail };
}

/* ------------------------------------------------------------------ */
/* Aim geometry                                                         */
/* ------------------------------------------------------------------ */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Turn a screen-space drag into a ground aim.
 *
 * @param {number} dx screen pixels, right positive
 * @param {number} dy screen pixels, down positive
 * @param {object} o
 * @param {'line'|'zone'|'self'} o.shape
 * @param {number} o.range       metres
 * @param {number} [o.minRange]  metres
 * @param {{x:number,z:number}} [o.forward] camera heading on the ground (unit)
 * @returns {{ x:number, z:number, distance:number, t:number, inDeadZone:boolean }}
 *   x/z is a unit direction on the ground; t is how far along the drag is, 0..1.
 */
export function dragToAim(dx, dy, o) {
  const deadZone = o.deadZone ?? TOUCH_CAST.deadZone;
  const maxDrag = Math.max(deadZone + 1, o.maxDrag ?? TOUCH_CAST.maxDrag);
  const range = Math.max(0.4, o.range ?? 10);
  const minRange = clamp(o.minRange ?? 0, 0, range);
  let fx = o.forward?.x ?? 0;
  let fz = o.forward?.z ?? -1;
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl;
  fz /= fl;
  // Ground right of a heading (y up): forward × up.
  const rx = -fz;
  const rz = fx;

  const len = Math.hypot(dx, dy);
  const inDeadZone = len <= deadZone;
  if (o.shape === 'self') return { x: fx, z: fz, distance: 0, t: 0, inDeadZone };

  // Screen up (−dy) is forward, screen right (+dx) is right.
  let x = fx;
  let z = fz;
  if (len > 1e-6) {
    const sx = dx / len;
    const sy = -dy / len;
    x = rx * sx + fx * sy;
    z = rz * sx + fz * sy;
    const n = Math.hypot(x, z) || 1;
    x /= n;
    z /= n;
  }
  const t = clamp((len - deadZone) / (maxDrag - deadZone), 0, 1);
  const floor = Math.max(0.2, minRange);
  const distance = o.shape === 'zone' ? clamp(floor + t * (range - floor), floor, range) : range;
  return { x, z, distance, t, inDeadZone };
}

/** The ground point an aim lands on. */
export function aimPoint(origin, aim) {
  return { x: origin.x + aim.x * aim.distance, y: 0, z: origin.z + aim.z * aim.distance };
}

/**
 * The quick-slot list after `uid` is selected: a new uid goes in front and
 * pushes the oldest out; one already in the bar stays where it is, so a thumb
 * never has to chase a button that moved. De-duplicated, at most `max`.
 */
export function pushRecent(list, uid, max = TOUCH_CAST.recentSlots) {
  if (!uid || list.includes(uid)) return list.slice(0, max);
  return [uid, ...list].slice(0, max);
}

/** A point inside a DOMRect-like box, with an optional margin. */
export function insideRect(rect, x, y, margin = 0) {
  if (!rect) return false;
  return x >= rect.left - margin && x <= rect.right + margin && y >= rect.top - margin && y <= rect.bottom + margin;
}

/** One-line text status for the screen reader and for anyone not reading colour. */
export function statusText({ state, label, distance, overCancel, held }) {
  const name = label || 'Ability';
  if (state === GestureState.AIMING) {
    if (overCancel) return `${name}: release to cancel`;
    return distance > 0 ? `${name}: aiming, ${distance.toFixed(1)} m — release to cast` : `${name}: aiming — release to cast`;
  }
  if (state === GestureState.PRESSED) return held ? `${name}: held — release to cast` : `${name}: drag to aim`;
  if (state === GestureState.CAST) return `${name}: cast`;
  if (state === GestureState.CANCEL) return `${name}: cancelled`;
  return '';
}

/* ------------------------------------------------------------------ */
/* DOM wiring                                                           */
/* ------------------------------------------------------------------ */

const raf = () => new Promise((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => resolve()) : setTimeout(resolve, 16)));

/**
 * Mounts the drag-to-aim behaviour on the rig's Cast button, a Cancel target,
 * a text status line and the quick-slot bar. `controls` is the TouchControls
 * instance (its `_castAt` is the tap / quick cast).
 */
export class TouchCasting {
  constructor(controls, button, { env = defaultEnv(), cfg = TOUCH_CAST } = {}) {
    this.controls = controls;
    this.app = controls.app;
    this.button = button;
    this.env = env;
    this.cfg = cfg;
    this.gesture = null;
    this.recent = [];
    this.lastAim = null;
    this._holdTimer = 0;
    this._channel = null;
    this._build();
  }

  _build() {
    const doc = this.env.document;
    const b = this.button;
    b.classList.add('touch-btn--drag');
    b.setAttribute('aria-label', 'Cast: tap to cast, or press and drag to aim, release to cast');
    b.addEventListener('pointerdown', this._onDown);
    b.addEventListener('pointermove', this._onMove);
    b.addEventListener('pointerup', this._onUp);
    b.addEventListener('pointercancel', this._onCancel);
    b.addEventListener('lostpointercapture', this._onCancel);
    // Keyboard / switch access: Enter or Space still quick-casts.
    b.addEventListener('click', this._onClick);
    b.addEventListener('contextmenu', (e) => e.preventDefault());

    const cancel = doc.createElement('div');
    cancel.className = 'touch-cancel';
    cancel.setAttribute('aria-hidden', 'true');
    cancel.textContent = 'Release here to cancel';
    doc.body.appendChild(cancel);
    this.cancelZone = cancel;

    const status = doc.createElement('p');
    status.className = 'touch-cast-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    doc.body.appendChild(status);
    this.status = status;

    const bar = doc.createElement('nav');
    bar.className = 'touch-slots';
    bar.setAttribute('aria-label', 'Quick abilities');
    bar.innerHTML = `
      <button type="button" class="touch-slot touch-slot--step" data-step="-1" aria-label="Previous ability">‹</button>
      <div class="touch-slots__recent" data-recent></div>
      <button type="button" class="touch-slot touch-slot--step" data-step="1" aria-label="Next ability">›</button>`;
    doc.body.appendChild(bar);
    this.bar = bar;
    this._recentEl = bar.querySelector('[data-recent]');
    bar.addEventListener('click', this._onSlotClick);
    if (prefersReducedMotion(this.env)) doc.body.classList.add('touch-reduced-motion');
    this.renderSlots();
  }

  /* ---- what is being aimed ---- */

  _mechanic() {
    const mechanics = this.app.combat?.mechanics;
    if (this.app.combat?.enabled && (mechanics?.selected || mechanics?.royalHeld?.())) return mechanics;
    return null;
  }

  /** Shape and reach of whatever is in the slot. */
  _target() {
    const mechanic = this._mechanic();
    if (mechanic) {
      const self = mechanic.selected === 'stance' || mechanic.selected === 'counter';
      return { kind: 'mechanic', shape: self ? 'self' : 'zone', range: 14, minRange: 0 };
    }
    const aim = this.app.activeAim;
    const config = aim?.config ?? {};
    const shape = config.aimStyle === 'self' ? 'self' : aim?.shape === 'zone' ? 'zone' : 'line';
    return { kind: 'aim', aim, shape, range: config.range ?? 12, minRange: config.minRange ?? 0 };
  }

  _label() {
    const uid = this._mechanic()?.selectedUid ?? this.app.slot?.uid;
    return this.app.describe?.(uid)?.label ?? uid ?? '';
  }

  _forward() {
    const cam = this.app.camera;
    if (cam?.matrixWorld?.elements) {
      // Camera looks down its −Z: the third column, negated.
      const e = cam.matrixWorld.elements;
      const x = -e[8];
      const z = -e[10];
      if (Math.hypot(x, z) > 1e-4) return { x, z };
    }
    return { x: 0, z: -1 };
  }

  /** Ground point → { ndc, clientX, clientY } on the canvas. */
  _toScreen(point) {
    _world.set(point.x, point.y, point.z).project(this.app.camera);
    const rect = this.app.canvas.getBoundingClientRect();
    const ndc = { x: _world.x, y: _world.y };
    return {
      ndc,
      clientX: rect.left + ((ndc.x + 1) / 2) * rect.width,
      clientY: rect.top + ((1 - ndc.y) / 2) * rect.height
    };
  }

  _aimFrom(g) {
    const target = this._target();
    const aim = dragToAim(g.dx, g.dy, {
      shape: target.shape,
      range: target.range,
      minRange: target.minRange,
      deadZone: this.cfg.deadZone,
      maxDrag: this.cfg.maxDrag,
      forward: this._forward()
    });
    const origin = this.app.character?.position ?? { x: 0, z: 0 };
    return { target, aim, point: aimPoint(origin, aim) };
  }

  /** Point the live indicator (or the mechanic preview) at a ground point. */
  _preview(point) {
    const screen = this._toScreen(point);
    _ndc.set(screen.ndc.x, screen.ndc.y);
    const mechanic = this._mechanic();
    if (mechanic) {
      mechanic.pointer?.set?.(_ndc.x, _ndc.y);
      return screen;
    }
    // The same path a mouse move takes: every aim controller follows it.
    this.app.activeAim?.point?.(_ndc.clone());
    this.app.input?.emit?.('pointer:move', _ndc.clone());
    return screen;
  }

  /* ---- pointer handlers ---- */

  _onDown = (event) => {
    if (this.gesture) return; // a second finger on Cast is ignored
    event.preventDefault();
    event.stopPropagation();
    try {
      this.button.setPointerCapture(event.pointerId);
    } catch {}
    this.gesture = createGesture(event.pointerId, event.clientX, event.clientY, event.timeStamp ?? performance.now());
    this.button.classList.add('is-pressed');
    this._show(statusText({ state: GestureState.PRESSED, label: this._label() }));
    pulse(this.cfg.hapticArm, this.env.navigator);
    clearTimeout(this._holdTimer);
    this._holdTimer = setTimeout(() => this._apply({ type: 'tick', t: (this.gesture?.t0 ?? 0) + this.cfg.longPressMs }), this.cfg.longPressMs);

    // Hold-to-fire casts (a summon on station) fire for as long as the press lasts.
    const runtime = this.app.slot?.runtime;
    if (!this._mechanic() && runtime?.capturesPointer?.()) {
      this._channel = runtime;
      runtime.pointerFire(true);
      return;
    }
    if (!this._mechanic() && this.app.activeAim && !this.app.activeAim.isArmed) this.app.arm?.();
  };

  _onMove = (event) => {
    if (!this.gesture || event.pointerId !== this.gesture.pointerId) return;
    event.preventDefault();
    // Keep the raw finger position away from InputManager's window listener:
    // the aim comes from the drag, not from where the thumb happens to be.
    event.stopPropagation();
    const onCancelZone = this.gesture.state === GestureState.AIMING && insideRect(this.cancelZone.getBoundingClientRect(), event.clientX, event.clientY);
    this._apply({ type: 'move', pointerId: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, onCancelZone });
  };

  _onUp = (event) => {
    if (!this.gesture || event.pointerId !== this.gesture.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const onCancelZone = this.gesture.state === GestureState.AIMING && insideRect(this.cancelZone.getBoundingClientRect(), event.clientX, event.clientY);
    this._apply({ type: 'up', pointerId: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, onCancelZone });
  };

  _onCancel = (event) => {
    if (!this.gesture || event.pointerId !== this.gesture.pointerId) return;
    this._apply({ type: 'cancel', pointerId: event.pointerId });
  };

  _onClick = (event) => {
    // Pointer presses are handled above; only keyboard activation (detail 0) lands here.
    if (event.detail !== 0 || this.gesture) return;
    event.stopPropagation();
    this._quickCast();
  };

  _onSlotClick = (event) => {
    const btn = event.target.closest('button');
    if (!btn) return;
    event.stopPropagation();
    if (btn.dataset.step) {
      this.app.input?.emit?.('action', 'cycle', Number(btn.dataset.step));
      return;
    }
    if (btn.dataset.uid) {
      pulse(this.cfg.hapticArm, this.env.navigator);
      this.app.arm?.(btn.dataset.uid);
    }
  };

  _apply(event) {
    if (!this.gesture) return;
    const g = stepGesture(this.gesture, event, this.cfg);
    this.gesture = g;
    let shown = null;
    for (const effect of g.effects) {
      if (effect === 'aim') {
        const { aim, point } = this._aimFrom(g);
        this._preview(point);
        this.lastAim = { aim, point };
        shown = { distance: aim.distance };
      } else if (effect === 'hold') {
        pulse(this.cfg.hapticHold, this.env.navigator);
      } else if (effect === 'cancel-armed') {
        pulse(this.cfg.hapticArm, this.env.navigator);
      }
    }
    const body = this.env.document.body;
    body.classList.toggle('is-touch-aiming', g.state === GestureState.AIMING);
    this.cancelZone.classList.toggle('is-over', g.state === GestureState.AIMING && g.overCancel);
    this.button.classList.toggle('is-cancel', g.state === GestureState.AIMING && g.overCancel);
    if (g.state === GestureState.AIMING || g.state === GestureState.PRESSED) {
      this._show(statusText({ state: g.state, label: this._label(), distance: shown?.distance ?? this.lastAim?.aim.distance ?? 0, overCancel: g.overCancel, held: g.held }));
    }
    if (g.state === GestureState.CAST || g.state === GestureState.CANCEL) this._finish(g);
  }

  async _finish(g) {
    clearTimeout(this._holdTimer);
    this.gesture = null;
    this.button.classList.remove('is-pressed', 'is-cancel');
    this.env.document.body.classList.remove('is-touch-aiming');
    this.cancelZone.classList.remove('is-over');
    const label = this._label();
    const channel = this._channel;
    this._channel = null;
    if (channel) {
      channel.pointerFire(false);
      this._show(statusText({ state: g.state, label }));
      return;
    }
    if (g.state === GestureState.CANCEL) {
      pulse(this.cfg.hapticCancel, this.env.navigator);
      if (!this._mechanic()) this.app.activeAim?.cancel?.();
      this._show(statusText({ state: g.state, label }));
      return;
    }
    const effect = g.effects.find((e) => e.startsWith('cast'));
    if (effect === 'cast-quick' || (effect === 'cast-held' && !this.lastAim)) {
      await this._quickCast();
    } else {
      const point = effect === 'cast' ? this._aimFrom(g).point : this.lastAim.point;
      await this._castAtPoint(point);
    }
    this._show(statusText({ state: GestureState.CAST, label }));
  }

  /** The tap: the cast the old button made, in front of the caster. */
  _quickCast() {
    const rect = this.app.canvas.getBoundingClientRect();
    return this.controls._castAt(rect.left + rect.width * 0.5, rect.top + rect.height * 0.62);
  }

  async _castAtPoint(point) {
    const screen = this._preview(point);
    this.lastAim = { ...(this.lastAim ?? {}), point };
    const mechanic = this._mechanic();
    if (mechanic) {
      mechanic.castAt(screen.clientX, screen.clientY);
      return;
    }
    const aim = this.app.activeAim;
    if (!aim) return;
    if (!aim.isArmed) await this.app.arm?.();
    this._preview(point);
    // The controller re-resolves its pointer on its next update.
    await raf();
    aim.confirm();
  }

  _show(text) {
    if (this.status && this.status.textContent !== text) this.status.textContent = text;
  }

  /* ---- quick slots ---- */

  /** Called by the app whenever the slot changes. */
  noteSlot(uid) {
    // First selection: start the bar with the first keyed slots (Q, E, R …).
    if (!this.recent.length) {
      let seed = [];
      try {
        seed = (this.app.uids ?? []).slice(0, this.cfg.recentSlots);
      } catch {}
      for (const u of seed.reverse()) this.recent = pushRecent(this.recent, u, this.cfg.recentSlots);
    }
    this.recent = pushRecent(this.recent, uid, this.cfg.recentSlots);
    this.renderSlots();
  }

  renderSlots() {
    if (!this._recentEl) return;
    const current = this.app.slot?.uid;
    const doc = this.env.document;
    this._recentEl.replaceChildren(
      ...this.recent.map((uid) => {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'touch-slot';
        btn.dataset.uid = uid;
        const label = this.app.describe?.(uid)?.label ?? uid.split('/').pop();
        const on = uid === current;
        btn.setAttribute('aria-pressed', String(on));
        btn.title = label;
        // The selected slot is marked in text, not by colour alone.
        btn.textContent = on ? `• ${label}` : label;
        return btn;
      })
    );
  }

  dispose() {
    clearTimeout(this._holdTimer);
    this.cancelZone?.remove();
    this.status?.remove();
    this.bar?.remove();
    this.env?.document?.body?.classList.remove('is-touch-aiming', 'touch-reduced-motion');
  }
}
