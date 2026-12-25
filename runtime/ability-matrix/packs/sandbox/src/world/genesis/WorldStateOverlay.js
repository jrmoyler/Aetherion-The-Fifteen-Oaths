/**
 * Project Genesis — Zero-GC GPU World State Mirror & Debug Overlay Driver.
 *
 * Mirrors the active `ElementalWorldEngine` cells in a moving square window
 * centred on the caster into three lightweight RGBA `DataTexture`s read directly
 * by `Ground.js`:
 *
 *   - `stateTexture` (RGBA Uint8):
 *       R = thermal normalized (0.5 = ambient; >0.5 hot; <0.5 freezing)
 *       G = moisture / wetness (0..1)
 *       B = electrical charge & live conductivity surge (0..1)
 *       A = contamination (0..1)
 *   - `detailTexture` (RGBA Uint8):
 *       R = scorch (0..1)
 *       G = ice / frost glaze (0..1)
 *       B = live burn / ember intensity (0..1)
 *       A = elemental saturation (0..1)
 *
 *   - residueTexture (RGBA Uint8): linear RGB pigment and emissive strength,
 *     each weighted by contamination so a clean neighbour cannot tint the edge.
 *
 * All typed arrays are allocated once at construction. GPU uploads occur only
 * when `engine.revision` advances or the caster window shifts by half a cell.
 */
import { DataTexture, LinearFilter, ClampToEdgeWrapping, RGBAFormat, UnsignedByteType, Vector2 } from 'three';
import { clamp, resolveDeviceProfile } from './materials.js';

export const OVERLAY_MODES = Object.freeze([
  'off',
  'composite',
  'temperature',
  'moisture',
  'conductivity',
  'contamination',
  'saturation'
]);

export const OVERLAY_MODE_CODE = Object.freeze(
  Object.fromEntries(OVERLAY_MODES.map((m, i) => [m, i]))
);

// Linear albedo and crack emission. Keep separate from the calibrated
// contamination scalar used by debugging and simulation.
const pigments = {
  toxin: [0.18, 0.44, 0.14, 0.32],
  blight: [0.23, 0.34, 0.06, 0.26],
  void: [0.105, 0.028, 0.24, 0.17],
  blood: [0.27, 0.014, 0.036, 0.12],
  radiation: [0.21, 0.09, 0.39, 0.29],
  ash: [0.07, 0.06, 0.055, 0],
  none: [0.07, 0.07, 0.08, 0]
};

function makeTexture(data, size) {
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export class WorldStateOverlay {
  constructor(engine, { device = typeof navigator !== 'undefined' ? navigator : null, textureSize = null, worldExtent = null } = {}) {
    this.engine = engine;
    const profile = resolveDeviceProfile(device);
    this.profile = profile;
    this.size = textureSize ?? profile.textureSize;
    this.extent = worldExtent ?? profile.worldExtent; // half-width in metres (covers [-extent, +extent])

    this.enabled = true;
    this.strength = 1.0;
    this.debugMode = 'off';
    this.debugOpacity = 0.72;

    this._stateBytes = new Uint8Array(this.size * this.size * 4);
    this._residueBytes = new Uint8Array(this.size * this.size * 4);
    this._detailBytes = new Uint8Array(this.size * this.size * 4);
    // Initialise state neutral (R=128 ambient temp, G/B/A=0).
    for (let i = 0; i < this.size * this.size; i++) this._stateBytes[i * 4] = 128;

    this.stateTexture = makeTexture(this._stateBytes, this.size);
    this.residueTexture = makeTexture(this._residueBytes, this.size);
    this.detailTexture = makeTexture(this._detailBytes, this.size);
    this.origin = new Vector2(0, 0);

    this._lastRevision = -1;
    this._lastOriginX = NaN;
    this._lastOriginZ = NaN;
    this.uploads = 0;
    this.lastUploadMs = 0;
  }

  setMode(mode) {
    if (!(mode in OVERLAY_MODE_CODE)) throw new Error(`Unknown world-state overlay mode: "${mode}"`);
    this.debugMode = mode;
    return this.debugMode;
  }

  get modeCode() {
    return OVERLAY_MODE_CODE[this.debugMode] ?? 0;
  }

  /**
   * Synchronise the GPU mirror window around `(focusX, focusZ)`.
   * No-ops when nothing changed since the previous upload.
   */
  sync(focusX = 0, focusZ = 0, force = false) {
    const engine = this.engine;
    const cs = engine.cellSize;
    // Snap window origin to half-cell increments to prevent shimmering during walk.
    const snapStep = cs * 0.5;
    const ox = Math.round((Number.isFinite(focusX) ? focusX : 0) / snapStep) * snapStep;
    const oz = Math.round((Number.isFinite(focusZ) ? focusZ : 0) / snapStep) * snapStep;

    const rev = engine.revision;
    if (!force && rev === this._lastRevision && ox === this._lastOriginX && oz === this._lastOriginZ) {
      return false;
    }

    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._lastRevision = rev;
    this._lastOriginX = ox;
    this._lastOriginZ = oz;
    this.origin.set(ox, oz);

    const N = this.size;
    const extent = this.extent;
    const span = extent * 2;
    const state = this._stateBytes;
    const detail = this._detailBytes;
    const residue = this._residueBytes;
    residue.fill(0);
    const amb = engine.ambient;
    const ambTemp = amb.temperature;

    // Fast path: untouched ambient world (0 active cells) fills uniformly from ambient.
    const hasCells = engine.cells.size > 0;
    const ambMoistByte = Math.round(clamp(amb.moisture) * 255);
    const ambIceByte = Math.round(clamp(amb.ice + amb.snow * 0.5) * 255);

    if (!hasCells) {
      for (let i = 0; i < N * N; i++) {
        const o = i * 4;
        state[o] = 128;
        state[o + 1] = ambMoistByte;
        state[o + 2] = 0;
        state[o + 3] = 0;
        detail[o] = 0;
        detail[o + 1] = ambIceByte;
        detail[o + 2] = 0;
        detail[o + 3] = 0;
      }
    } else {
      const grid = engine.grid;
      const ambTempN = 0.5;
      const ambMoist = clamp(amb.moisture);
      const ambIce = clamp(amb.ice + amb.snow * 0.5);

      for (let py = 0; py < N; py++) {
        const wz = oz - extent + ((py + 0.5) / N) * span;
        const gz = wz / cs - 0.5;
        const iz0 = Math.floor(gz);
        const fz = gz - iz0;
        const iz1 = iz0 + 1;
        const w0z = 1 - fz;
        const row = py * N;
        for (let px = 0; px < N; px++) {
          const wx = ox - extent + ((px + 0.5) / N) * span;
          const gx = wx / cs - 0.5;
          const ix0 = Math.floor(gx);
          const fx = gx - ix0;
          const ix1 = ix0 + 1;
          const w0x = 1 - fx;

          const c00 = grid.peekIndex(ix0, iz0);
          const c10 = grid.peekIndex(ix1, iz0);
          const c01 = grid.peekIndex(ix0, iz1);
          const c11 = grid.peekIndex(ix1, iz1);
          const o = (row + px) * 4;

          if (!c00 && !c10 && !c01 && !c11) {
            state[o] = 128;
            state[o + 1] = ambMoistByte;
            state[o + 2] = 0;
            state[o + 3] = 0;
            detail[o] = 0;
            detail[o + 1] = ambIceByte;
            detail[o + 2] = 0;
            detail[o + 3] = 0;
            continue;
          }

          let normT = 0;
          let moist = 0;
          let elec = 0;
          let contam = 0, red = 0, green = 0, blue = 0, glow = 0;
          let scorch = 0;
          let ice = 0;
          let burn = 0;
          let sat = 0;

          for (let k = 0; k < 4; k++) {
            const c = k === 0 ? c00 : k === 1 ? c10 : k === 2 ? c01 : c11;
            const w = k === 0 ? w0x * w0z : k === 1 ? fx * w0z : k === 2 ? w0x * fz : fx * fz;
            if (!c) {
              normT += ambTempN * w;
              moist += ambMoist * w;
              ice += ambIce * w;
            } else {
              const dT = c.temperature - ambTemp;
              const tN = dT >= 0 ? 0.5 + clamp(dT / 260, 0, 0.5) : 0.5 - clamp(-dT / 70, 0, 0.5);
              normT += tN * w;
              moist += clamp(c.moisture) * w;
              elec += clamp(c.charge * 0.85 + Math.max(0, c.conductivity - 0.35) * 0.45) * w;
              const dose = clamp(c.contamination) * w;
              if (dose > 0) {
                const pigment = pigments[c.contaminationKind] ?? pigments.none;
                contam += dose;
                red += pigment[0] * dose;
                green += pigment[1] * dose;
                blue += pigment[2] * dose;
                glow += pigment[3] * dose;
              }
              scorch += clamp(c.scorch) * w;
              ice += clamp(c.ice + c.snow * 0.45) * w;
              burn += clamp(c.burn) * w;
              sat += clamp(c.saturation) * w;
            }
          }

          state[o] = Math.round(clamp(normT) * 255);
          state[o + 1] = Math.round(clamp(moist) * 255);
          state[o + 2] = Math.round(clamp(elec) * 255);
          state[o + 3] = Math.round(clamp(contam) * 255);

          if (contam > 0) {
            residue[o] = Math.round(red * 255);
            residue[o + 1] = Math.round(green * 255);
            residue[o + 2] = Math.round(blue * 255);
            residue[o + 3] = Math.round(glow * 255);
          }

          detail[o] = Math.round(clamp(scorch) * 255);
          detail[o + 1] = Math.round(clamp(ice) * 255);
          detail[o + 2] = Math.round(clamp(burn) * 255);
          detail[o + 3] = Math.round(clamp(sat) * 255);
        }
      }
    }

    this.stateTexture.needsUpdate = true;
    this.residueTexture.needsUpdate = true;
    this.detailTexture.needsUpdate = true;
    this.uploads++;
    this.lastUploadMs = Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(3));
    return true;
  }

  dispose() {
    this.stateTexture.dispose();
    this.residueTexture.dispose();
    this.detailTexture.dispose();
  }
}
