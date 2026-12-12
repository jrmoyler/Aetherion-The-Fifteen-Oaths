/**
 * The VFX Shots packs' `Dummies` API, answered by the sandbox's own bodies.
 *
 * A shot is choreographed around three named mannequins — 'back', 'left' and
 * 'right' — standing on a 4.95 m ring round the point it lands on. Spells read
 * where they stand (`get`, `getWorldPosition`), knock them (`hit`), freeze,
 * slump and dress them (`setFreeze`, `setSag`, `setStatus`, `setTint`,
 * `setRim`). The matrix has one set of bodies for every pack, so this adapter
 * gives a shot those three names over the sandbox dummies:
 *
 *   - when a shot is cast, the three sandbox bodies nearest the three ring
 *     spots (in front of, and either side of, the landing point as the caster
 *     sees it) take the three names. A name with no body near enough keeps an
 *     empty spot on the ring, so the spell still aims where its own dummy would
 *     have stood;
 *   - statuses, tints, rims and hit flashes go onto that body's StatusSkin in
 *     the WebGPU layer; a full freeze stops its animation where it is;
 *   - the first lethal blow of a cast (strength ≥ 0.55, the threshold VFX Shots
 *     2 uses for its own NPCs) throws every standing body inside the cast's
 *     circle, the same way the sandbox's other far casts do.
 *
 * Each cast keeps its own hit region (a "zone": centre, direction, radius,
 * whether it has killed, any lethal blow still scheduled). Several shots can
 * be in the air at once (the packs run four at a time), so a blow is always
 * resolved against the zone of the cast that struck it — the runtime marks
 * that cast active around its update (`useZone`) — never against whichever
 * cast happened to be bound last.
 */
import { Object3D, Vector3 } from 'three';
import { StatusSkin } from './StatusSkin.js';

export const NAMES = ['back', 'left', 'right'];
/** The packs' ring radius and mannequin height (world/Dummies.js). */
const RING_RADIUS = 4.95;
const PACK_BODY_TOP = 1.764;
const BODY_TOP = 1.8;
const DEFAULT_RIM = 2.15;
/** VFX Shots 2's `LETHAL_HIT_STRENGTH` (abilities/AbilityManager.js). */
export const LETHAL = 0.55;
/** VFX Shots 2's `settings.npcs.hit.zonePadding`. */
const ZONE_PADDING = 0.6;
const SIN_120 = Math.sin((2 * Math.PI) / 3);

const _up = new Vector3(0, 1, 0);
const _side = new Vector3();
const _spot = new Vector3();
const _delta = new Vector3();
const _found = [];

export class ShotDummies {
  /**
   * @param {object} options
   * @param {import('../../combat/DummyField.js').DummyField} options.field the sandbox dummies
   * @param {import('./GpuLayer.js').GpuLayer} options.layer
   * @param {object} options.hostSettings the sandbox settings (for the blow's force)
   * @param {boolean} [options.killOnLethal] kill on the first lethal `hit` (VFX Shots);
   *   VFX Shots 2 reports its own lethal moment through `onSpellHit` instead
   */
  constructor({ field, layer, hostSettings, killOnLethal = true }) {
    this.field = field;
    this.layer = layer;
    this.hostSettings = hostSettings;
    this.killOnLethal = killOnLethal;
    this.centre = new Vector3();
    this.forward = new Vector3(0, 0, -1);
    this.zoneRadius = 5;
    this._now = 0;
    /** the latest cast's hit region, and the one a blow is being struck in */
    this.zone = null;
    this._activeZone = null;
    /** name → { root, dummy|null, skin|null, hits, freeze } */
    this._entries = new Map(NAMES.map((name) => [name, this._entry(name)]));
    /** sandbox Dummy → StatusSkin, made once per body */
    this._skins = new WeakMap();
    this._dressed = new Set();
  }

  _entry(name) {
    const root = new Object3D();
    root.name = `ShotDummy_${name}`;
    return { name, root, dummy: null, skin: null, hits: [], freeze: 0, sag: 0 };
  }

  /* ------------------------------------------------------------------ */
  /* casting                                                             */
  /* ------------------------------------------------------------------ */

  /**
   * Put names on bodies for a cast landing at `centre`, thrown along `forward`.
   * Called by the runtime just before the pack's own `cast`.
   */
  bind(centre, forward, zoneRadius) {
    this.centre.set(centre.x, 0, centre.z);
    this.forward.set(forward.x, 0, forward.z);
    if (this.forward.lengthSq() < 1e-6) this.forward.set(0, 0, -1);
    this.forward.normalize();
    this.zoneRadius = zoneRadius ?? 5;
    // A new region for this cast; earlier casts keep theirs.
    this.zone = {
      centre: this.centre.clone(),
      forward: this.forward.clone(),
      radius: this.zoneRadius,
      killed: false,
      pendingLethal: undefined,
      stepped: false
    };
    _side.crossVectors(this.forward, _up).normalize();

    const reach = RING_RADIUS * 2.2;
    const candidates = this.field?.findTargets ? [...this.field.findTargets(this.centre.x, this.centre.z, reach, _found)] : [];
    for (const name of NAMES) {
      const entry = this._entries.get(name);
      this._ringSpot(name, _spot);
      let best = null;
      let bestD = Infinity;
      for (const dummy of candidates) {
        const d = _delta.set(dummy.position.x - _spot.x, 0, dummy.position.z - _spot.z).lengthSq();
        if (d < bestD) {
          bestD = d;
          best = dummy;
        }
      }
      if (best) candidates.splice(candidates.indexOf(best), 1);
      this._dress(entry, best);
      entry.root.position.copy(best ? best.position : _spot).setY(0);
      this._face(entry);
    }
    return this.zone;
  }

  /**
   * Make `zone` the one blows are struck in (until the next call); returns the
   * previous one so a caller can restore it. `null` falls back to the latest.
   */
  useZone(zone) {
    const previous = this._activeZone;
    this._activeZone = zone ?? null;
    return previous;
  }

  /** The zone a blow struck now belongs to. */
  _zone() {
    return this._activeZone ?? this.zone;
  }

  /**
   * Resolve `zone`'s scheduled lethal blow against its own cast's clock
   * (shot time `t`). The runtime calls this after each cast's update.
   */
  stepZone(zone, t) {
    if (!zone) return;
    zone.stepped = true;
    if (zone.pendingLethal !== undefined && zone.pendingLethal <= t + 1e-6) {
      zone.pendingLethal = undefined;
      this.killZone(undefined, zone);
    }
  }

  /** Where the pack's own mannequin `name` would stand round the landing point. */
  _ringSpot(name, out) {
    out.copy(this.centre);
    if (name === 'back') return out.addScaledVector(this.forward, RING_RADIUS);
    const s = name === 'left' ? -1 : 1;
    return out.addScaledVector(_side, s * RING_RADIUS * SIN_120).addScaledVector(this.forward, -RING_RADIUS * 0.5);
  }

  _face(entry) {
    _delta.set(this.centre.x - entry.root.position.x, 0, this.centre.z - entry.root.position.z);
    if (_delta.lengthSq() > 1e-6) entry.root.rotation.set(0, Math.atan2(_delta.x, _delta.z), 0);
  }

  _dress(entry, dummy) {
    if (entry.dummy && entry.dummy !== dummy) this._undress(entry);
    entry.dummy = dummy;
    entry.skin = null;
    if (!dummy) return;
    let skin = this._skins.get(dummy);
    if (!skin) {
      skin = new StatusSkin();
      this._skins.set(dummy, skin);
    }
    skin.reset();
    entry.skin = skin;
    this._dressed.add(dummy);
    const meshes = dummy.skinnedMeshes ? dummy.skinnedMeshes([]) : [];
    for (const mesh of meshes) this.layer.skinOf.set(mesh, skin.material);
    entry.meshes = meshes;
  }

  _undress(entry) {
    const dummy = entry.dummy;
    if (!dummy) return;
    entry.skin?.reset();
    for (const mesh of entry.meshes ?? []) this.layer.skinOf.delete(mesh);
    if (dummy.mixer && entry.freeze >= 0.999) dummy.mixer.timeScale = 1;
    this._dressed.delete(dummy);
    entry.dummy = null;
    entry.skin = null;
    entry.meshes = [];
  }

  /**
   * Throw every standing body inside a cast's circle, out of its middle —
   * once per cast. `zone` defaults to the cast striking now, else the latest.
   */
  killZone(extra = ZONE_PADDING, zone = this._zone()) {
    if (!zone || zone.killed) return 0;
    zone.killed = true;
    zone.pendingLethal = undefined;
    const field = this.field;
    if (!field?.findTargets) return 0;
    const hit = this.hostSettings?.dummies?.hit;
    if (hit && hit.enabled === false) return 0;
    const { centre, forward } = zone;
    const radius = zone.radius * (hit?.zoneScale ?? 1) + extra;
    const bodies = [...field.findTargets(centre.x, centre.z, radius, _found)];
    let n = 0;
    for (const dummy of bodies) {
      _delta.set(dummy.position.x - centre.x, 0, dummy.position.z - centre.z);
      if (_delta.lengthSq() < 1e-6) _delta.copy(forward);
      else _delta.normalize();
      for (const entry of this._entries.values()) {
        if (entry.dummy === dummy && entry.freeze >= 0.999 && dummy.mixer) dummy.mixer.timeScale = 1;
      }
      if (dummy.kill(_delta.x, _delta.z, hit ?? { impulse: 6, lift: 3.4, spin: 1.4 })) n++;
    }
    return n;
  }

  /* ------------------------------------------------------------------ */
  /* the packs' Dummies API                                              */
  /* ------------------------------------------------------------------ */

  get names() {
    return NAMES;
  }

  _resolve(name) {
    if (name === 'centre' || name === 'center') return this._entries.get('back');
    return this._entries.get(name) ?? null;
  }

  _targets(name) {
    if (name === 'all') return [...this._entries.values()];
    const entry = this._resolve(name);
    return entry ? [entry] : [];
  }

  get(name) {
    return this._resolve(name)?.root ?? null;
  }

  getWorldPosition(name, out = new Vector3(), localY = 1.1) {
    const entry = this._resolve(name);
    if (!entry) return null;
    const y = (Math.min(PACK_BODY_TOP, Math.max(0, Number.isFinite(localY) ? localY : 1.1)) / PACK_BODY_TOP) * BODY_TOP;
    const dummy = entry.dummy;
    if (dummy && !dummy.alive && dummy.bodyPoint?.(out)) {
      out.y += y - BODY_TOP * 0.52;
      return out;
    }
    return out.set(entry.root.position.x, y, entry.root.position.z);
  }

  /** The sandbox's bodies are shared: a spell never hides them. */
  setVisible() {}

  setTint(name, color, amount = 1) {
    for (const e of this._targets(name)) {
      if (!e.skin) continue;
      if (color === null || color === undefined) e.skin.u.tint.value = 0;
      else e.skin.setTint(color, amount);
    }
  }

  setRim(name, color, intensity = DEFAULT_RIM) {
    // The sandbox body has its own rim already; the spell's rim is laid over it
    // at a third of the strength the packs' bare mannequins need.
    for (const e of this._targets(name)) e.skin?.setRim(color ?? null, (Math.max(0, Number(intensity) || 0) / DEFAULT_RIM) * 0.7);
  }

  setStatus(name, key, amount, opts = null) {
    for (const e of this._targets(name)) e.skin?.setStatus(key, amount, opts);
  }

  setFreeze(name, amount) {
    const amt = Math.min(1, Math.max(0, Number(amount) || 0));
    for (const e of this._targets(name)) {
      const wasLocked = e.freeze >= 0.999;
      e.freeze = amt;
      const mixer = e.dummy?.alive ? e.dummy.mixer : null;
      if (!mixer) continue;
      if (amt >= 0.999 && !wasLocked) mixer.timeScale = 0;
      else if (amt < 0.999 && wasLocked) mixer.timeScale = 1;
    }
  }

  setSag(name, amount) {
    for (const e of this._targets(name)) e.sag = Math.min(1, Math.max(0, Number(amount) || 0));
  }

  hit(name, opts = {}) {
    const strength = Math.min(2, Math.max(0, Number.isFinite(opts.strength) ? opts.strength : 0.7));
    if (strength <= 0) return;
    const time = Number.isFinite(opts.time) ? Number(opts.time) : this._now;
    const explicit = opts.flashIntensity !== undefined || opts.flash !== undefined;
    const flash = explicit
      ? Math.min(2.5, Math.max(0, Number(opts.flashIntensity ?? opts.flash) || 0))
      : strength < 0.25
        ? 0
        : Math.min(1.65, Math.max(0.2, strength * 1.25));
    const color = opts.flashColor ?? opts.color ?? '#ffffff';
    for (const e of this._targets(name)) {
      if (e.hits.length >= 24) e.hits.shift();
      e.hits.push({ time, flash, color });
    }
    if (!this.killOnLethal || strength < LETHAL) return;
    const zone = this._zone();
    if (!zone) return;
    if (time <= this._now + 1e-6) this.killZone(undefined, zone);
    else zone.pendingLethal = Math.min(zone.pendingLethal ?? Infinity, time);
  }

  clearHits(name = 'all') {
    for (const e of this._targets(name)) e.hits.length = 0;
  }

  /** Step to shot time `now`: hit flashes, scheduled lethal blows, mirrored roots. */
  update(now) {
    const t = Number.isFinite(now) ? Math.max(0, Number(now)) : this._now;
    this._now = t;
    // A zone its runtime steps on its own clock is resolved there (stepZone);
    // otherwise the latest cast's blow falls on this clock.
    const zone = this.zone;
    if (zone && !zone.stepped && zone.pendingLethal !== undefined && zone.pendingLethal <= t + 1e-6) {
      zone.pendingLethal = undefined;
      this.killZone(undefined, zone);
    }
    for (const e of this._entries.values()) {
      if (e.dummy?.alive) {
        e.root.position.set(e.dummy.position.x, 0, e.dummy.position.z);
        this._face(e);
      }
      if (!e.skin) continue;
      let flash = 0;
      let color = null;
      for (const h of e.hits) {
        const dt = t - h.time;
        if (dt < 0 || dt > 0.6) continue;
        const k = h.flash * Math.exp(-dt / 0.07);
        if (k > flash) {
          flash = k;
          color = h.color;
        }
      }
      e.skin.setFlash(color, flash);
    }
  }

  resetAll() {
    this._now = 0;
    if (this.zone) this.zone.pendingLethal = undefined;
    for (const e of this._entries.values()) {
      e.hits.length = 0;
      if (e.freeze >= 0.999 && e.dummy?.mixer) e.dummy.mixer.timeScale = 1;
      e.freeze = 0;
      e.sag = 0;
      e.skin?.reset();
    }
  }

  /** Let go of every body (clear, or the pack retiring its last cast). */
  release() {
    this.resetAll();
    for (const e of this._entries.values()) this._undress(e);
  }

  /** The sandbox's own hit pass has nothing to do for a shot (it calls this). */
  applyHitsWith() {}

  dispose() {
    this.release();
  }
}
