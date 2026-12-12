import { PerspectiveCamera, Vector3, MathUtils, MOUSE, TOUCH } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { settings } from '../config/settings.js';
import { clamp, damp } from '../utils/math.js';
import { LAYER } from './Layers.js';

const _dir = new Vector3();
const _desiredTarget = new Vector3();
const _reach = new Vector3();
/** How far, in metres across the floor, a cast may pull the look-at from the caster. */
const MAX_FOCUS_REACH = 14;
const isFiniteVec = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
const isFiniteQuat = (q) => Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) && Number.isFinite(q.w);

/**
 * Third-person orbit rig.
 *
 * - Left mouse is reserved for drawing, so orbiting is bound to right-drag.
 * - The distance always resolves back to `settings.camera.distance`, so framing
 *   stays consistent no matter where the orbit target drifts. The wheel zooms by
 *   writing that same setting, which means zoom keeps working while the rig is
 *   following an ability, and the editor slider stays the single source of truth.
 * - The rig gently drifts its look-at point toward whatever ability is casting.
 */
export class CameraRig {
  constructor(domElement) {
    const box = domElement.getBoundingClientRect();
    const w = Math.max(2, box.width || window.innerWidth);
    const h = Math.max(2, box.height || window.innerHeight);
    this.camera = new PerspectiveCamera(
      settings.camera.fov,
      w / h,
      0.1,
      400
    );
    this.camera.position.set(-6.5, 6.0, 9.5);
    this.camera.layers.enable(LAYER.VFX);
    this.camera.layers.enable(LAYER.SHAPED);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.enableZoom = false; // the wheel drives `settings.camera.distance` instead
    this.controls.minPolarAngle = settings.camera.minPolar;
    this.controls.maxPolarAngle = settings.camera.maxPolar;
    this.controls.rotateSpeed = 0.65;

    // Free the left button for path drawing.
    this.controls.mouseButtons = { LEFT: null, MIDDLE: null, RIGHT: MOUSE.ROTATE };
    this.controls.touches = { ONE: null, TWO: TOUCH.DOLLY_ROTATE };

    this.anchor = new Vector3(0, 0, 0); // the character
    this.focus = new Vector3(0, 0, 0); // point of interest (ability head)
    this.focusWeight = 0;
    this.shakeOffset = new Vector3();
    this.shakeRoll = 0;

    this.controls.target.set(0, settings.camera.targetHeight, 0);
    this.controls.update();

    // Actual distance, eased toward `settings.camera.distance` so a wheel flick
    // glides instead of snapping.
    this.distance = settings.camera.distance;

    this.domElement = domElement;
    this._onWheel = this._onWheel.bind(this);
    domElement.addEventListener('wheel', this._onWheel, { passive: false });
  }

  /** Wheel zoom. Multiplicative, so each notch feels the same at any distance. */
  _onWheel(event) {
    event.preventDefault();

    const cam = settings.camera;
    // Firefox reports lines (deltaMode 1) and pages (2) rather than pixels.
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
    const delta = (event.deltaY * scale) / 100;

    cam.distance = clamp(
      cam.distance * Math.exp(delta * 0.12 * cam.zoomSpeed),
      cam.minDistance,
      cam.maxDistance
    );
  }

  /** Point the rig should orbit around (character position). */
  setAnchor(x, y, z) {
    this.anchor.set(x, y, z);
  }

  /** Nudge the look-at point toward an ability. `weight` 0..1, decays on its own. */
  lookAt(point, weight = 1) {
    // A cast can hand over a point or a progress that is not a number (a
    // zero-length cast, a shot between phases). One NaN here used to poison the
    // orbit target for good — NaN never damps back — and the caster and every
    // target vanished with the camera. Ignore it instead.
    if (!point || !isFiniteVec(point) || !Number.isFinite(weight)) {
      this.rejectedFocus = (this.rejectedFocus ?? 0) + 1;
      return;
    }
    this.focus.copy(point);
    // Frame the cast, never at the cost of losing the caster: a bolt flying
    // off to the horizon pulls the look-at no further than MAX_FOCUS_REACH.
    _reach.subVectors(this.focus, this.anchor);
    _reach.y = 0;
    const reach = _reach.length();
    if (reach > MAX_FOCUS_REACH) this.focus.addScaledVector(_reach, MAX_FOCUS_REACH / reach - 1);
    this.focus.y = clamp(this.focus.y, -2, 12);
    this.focusWeight = Math.max(this.focusWeight, clamp(weight, 0, 1));
  }

  update(dt) {
    const cam = settings.camera;

    if (this.camera.fov !== cam.fov) {
      this.camera.fov = cam.fov;
      this.camera.updateProjectionMatrix();
    }
    this.controls.minPolarAngle = cam.minPolar;
    this.controls.maxPolarAngle = cam.maxPolar;

    // Blend the orbit target between the character and any active ability.
    const blend = MathUtils.clamp(this.focusWeight * cam.autoFrame, 0, 0.85);
    _desiredTarget.copy(this.anchor);
    _desiredTarget.y += cam.targetHeight;
    _desiredTarget.lerp(this.focus, blend);

    this.controls.target.set(
      damp(this.controls.target.x, _desiredTarget.x, cam.damping, dt),
      damp(this.controls.target.y, _desiredTarget.y, cam.damping, dt),
      damp(this.controls.target.z, _desiredTarget.z, cam.damping, dt)
    );

    this.focusWeight = damp(this.focusWeight, 0, 0.08, dt);

    this.controls.update();
    this._recover();

    // Enforce the orbit distance (zoom and the editor slider both land here).
    this.distance = damp(this.distance, cam.distance, cam.zoomDamping, dt);
    _dir.copy(this.camera.position).sub(this.controls.target);
    const len = _dir.length() || 1;
    _dir.multiplyScalar(1 / len);
    this.camera.position.copy(this.controls.target).addScaledVector(_dir, this.distance);
    this._recover();

    // Camera shake is additive and applied after the controls have settled.
    if (this.shakeOffset.lengthSq() > 0) {
      this.camera.position.add(this.shakeOffset);
      this.camera.rotateZ(this.shakeRoll);
    }
  }

  /**
   * Put the rig back on the caster if anything left it non-finite. The camera
   * is the one object every draw depends on: if its matrix goes NaN, nothing
   * in the arena is drawn and it never comes back on its own.
   */
  _recover() {
    const cam = settings.camera;
    if (!Number.isFinite(this.focusWeight)) this.focusWeight = 0;
    if (!isFiniteVec(this.focus)) this.focus.copy(this.anchor);
    if (!Number.isFinite(this.distance) || this.distance <= 0) this.distance = cam.distance;
    if (!isFiniteVec(this.shakeOffset)) this.shakeOffset.set(0, 0, 0);
    if (!Number.isFinite(this.shakeRoll)) this.shakeRoll = 0;
    const target = this.controls.target;
    if (isFiniteVec(target) && isFiniteVec(this.camera.position) && isFiniteQuat(this.camera.quaternion)) return;
    const anchor = isFiniteVec(this.anchor) ? this.anchor : this.anchor.set(0, 0, 0);
    target.set(anchor.x, anchor.y + cam.targetHeight, anchor.z);
    this.camera.position.set(anchor.x - 6.5, anchor.y + 6.0, anchor.z + 9.5);
    this.camera.quaternion.identity();
    this.camera.lookAt(target);
    this.controls.update();
    this.recoveries = (this.recoveries ?? 0) + 1;
  }

  /** One-finger look. Same orbit the right mouse uses, in pixels. */
  applyLook(dx, dy) {
    const w = this.domElement.getBoundingClientRect().width || window.innerWidth || 1;
    const speed = this.controls.rotateSpeed ?? 0.65;
    this.controls.rotateLeft((2 * Math.PI * dx * speed) / w);
    this.controls.rotateUp((2 * Math.PI * dy * speed) / w);
  }

  /** Pinch zoom. `ratio` > 1 means fingers moved apart (pull the camera in). */
  pinch(ratio) {
    const cam = settings.camera;
    cam.distance = clamp(cam.distance / ratio, cam.minDistance, cam.maxDistance);
  }

  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.domElement.removeEventListener('wheel', this._onWheel);
    this.controls.dispose();
  }
}
