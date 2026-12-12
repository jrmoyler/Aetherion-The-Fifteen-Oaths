/**
 * Project Genesis — Environmental State Debugging Panel & Editor Folder.
 *
 * Collapsible native HTML `<details>` control following `DESIGN.md`
 * (#101923 surface, #e8edf5 text, #e9b75b active/focus, 1px #435268 borders,
 * 44px touch targets, collapsed by default so the arena remains unobstructed).
 *
 * Provides live spatial telemetry at the caster, overlay heatmap switching,
 * Biome Triad preset selection, weather controls, deterministic replay
 * recording/verification, and quick diagnostic test pulses.
 */
import { BIOME_IDS, BIOME_PRESETS } from './materials.js';
import { OVERLAY_MODES } from './WorldStateOverlay.js';

const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};

export class WorldStateDebugPanel {
  constructor({ app, engine, overlay, adapter, recorder, bridge }) {
    this.app = app;
    this.engine = engine;
    this.overlay = overlay;
    this.adapter = adapter;
    this.recorder = recorder;
    this.bridge = bridge;

    this._elapsed = 0;
    this._replayStatus = 'Idle';
    this._installStyles();

    const parentDock = document.querySelector('.duel-dock');
    this._ownsDock = !parentDock;
    this.dock = parentDock ?? el('div', { className: 'duel-dock genesis-dock' });
    if (this._ownsDock) document.body.append(this.dock);

    this.panel = el('details', { className: 'duel-panel genesis-panel' });
    this.panel.open = false;
    this.dock.append(this.panel);

    this._buildPanel();
  }

  _installStyles() {
    if (document.getElementById('genesis-debug-style')) return;
    const style = document.createElement('style');
    style.id = 'genesis-debug-style';
    style.textContent = `
      .genesis-panel h3 { margin: 6px 0 3px; font-size: 11px; color: #b8c4d6; text-transform: uppercase; letter-spacing: 0.04em; }
      .genesis-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 6px; font: 11px/1.3 ui-monospace, Menlo, Consolas, monospace; background: #0b1118; border: 1px solid #2b384a; border-radius: 4px; padding: 5px 7px; }
      .genesis-grid span { color: #8c9bb0; }
      .genesis-grid b { color: #e8edf5; font-weight: 600; }
      .genesis-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
      .genesis-panel button, .genesis-panel select { min-height: 28px; padding: 3px 7px; background: #162230; color: #e8edf5; border: 1px solid #435268; border-radius: 4px; font: 11px/1.15 system-ui, sans-serif; cursor: pointer; }
      .genesis-panel select { width: 100%; }
      .genesis-panel button[aria-pressed="true"] { border-color: #e9b75b; color: #e9b75b; background: #242117; }
      .genesis-panel button:focus-visible, .genesis-panel select:focus-visible { outline: 2px solid #e9b75b; outline-offset: 1px; }
      .genesis-status { margin: 3px 0 4px; font: 11px/1.3 ui-monospace, Menlo, Consolas, monospace; color: #e9b75b; }
      .matrix-embedded .genesis-panel:not([data-forced="1"]) { display: none !important; }
    `;
    document.head.appendChild(style);
  }

  _buildPanel() {
    const p = this.panel;
    p.append(el('summary', { textContent: 'World State (Genesis)' }));
    this.statusLine = el('div', { className: 'genesis-status', 'aria-live': 'polite', textContent: 'Active · Arena · 0 cells' });
    p.append(this.statusLine);

    // Live cell probe at caster.
    this.probeGrid = el('div', { className: 'genesis-grid' });
    this._probeEls = {};
    for (const [key, label] of [
      ['temp', 'Temp'],
      ['moisture', 'Moisture'],
      ['cond', 'Conduct'],
      ['contam', 'Contam'],
      ['sat', 'Saturat'],
      ['hash', 'Hash']
    ]) {
      const val = el('b', { textContent: '—' });
      this._probeEls[key] = val;
      this.probeGrid.append(el('div', {}, el('span', { textContent: `${label}: ` }), val));
    }
    p.append(this.probeGrid);

    // Debug heatmap overlay switcher.
    p.append(el('h3', { textContent: 'Heatmap overlay' }));
    const overlayRow = el('div', { className: 'genesis-row', role: 'group', 'aria-label': 'World state overlay' });
    this._overlayButtons = OVERLAY_MODES.map((mode) => {
      const btn = el('button', { type: 'button', textContent: mode });
      btn.setAttribute('aria-pressed', String(this.overlay.debugMode === mode));
      btn.addEventListener('click', () => {
        this.overlay.setMode(mode);
        this._syncButtons();
      });
      overlayRow.append(btn);
      return [mode, btn];
    });
    p.append(overlayRow);

    // Biome Triad preset selector.
    p.append(el('h3', { textContent: 'Biome Triad adapter' }));
    this.biomeSelect = el('select', { 'aria-label': 'Biome preset' });
    for (const id of BIOME_IDS) {
      this.biomeSelect.append(el('option', { value: id, textContent: `${BIOME_PRESETS[id].label} (${id})` }));
    }
    this.biomeSelect.value = this.engine.biomeId;
    this.biomeSelect.addEventListener('change', () => {
      this.adapter.setBiome(this.biomeSelect.value);
      this.overlay.sync(this.app.character?.position?.x ?? 0, this.app.character?.position?.z ?? 0, true);
      this._refreshReadout();
    });
    p.append(this.biomeSelect);

    // Deterministic replay controls.
    p.append(el('h3', { textContent: 'Deterministic replay' }));
    const replayRow = el('div', { className: 'genesis-row' });
    this.recBtn = el('button', { type: 'button', textContent: 'Record' });
    this.recBtn.addEventListener('click', () => {
      if (!this.recorder.recording) {
        this.recorder.start();
        this._replayStatus = `Recording @ tick ${this.engine.tick}`;
        this.recBtn.textContent = 'Stop';
        this.recBtn.setAttribute('aria-pressed', 'true');
      } else {
        const rec = this.recorder.stop();
        this._replayStatus = `Saved ${rec.inputs.length} inputs · hash ${rec.finalHash}`;
        this.recBtn.textContent = 'Record';
        this.recBtn.setAttribute('aria-pressed', 'false');
      }
      this._refreshReadout();
    });

    this.verifyBtn = el('button', { type: 'button', textContent: 'Verify replay' });
    this.verifyBtn.addEventListener('click', async () => {
      if (!this.recorder.lastRecording) {
        this._replayStatus = 'No recording yet';
        this._refreshReadout();
        return;
      }
      const { verifyReplay } = await import('./ReplayRecorder.js');
      const res = verifyReplay(this.recorder.lastRecording);
      this._replayStatus = res.ok
        ? `Verified OK (${res.verifiedCheckpoints} cp · ${res.actualHash})`
        : `DESYNC @ tick ${res.mismatch?.tick}`;
      this._refreshReadout();
    });

    const resetBtn = el('button', { type: 'button', textContent: 'Reset ground' });
    resetBtn.addEventListener('click', () => {
      this.engine.reset(this.engine.biomeId);
      this.overlay.sync(this.app.character?.position?.x ?? 0, this.app.character?.position?.z ?? 0, true);
      this._refreshReadout();
    });

    replayRow.append(this.recBtn, this.verifyBtn, resetBtn);
    p.append(replayRow);
    this.replayLine = el('div', { className: 'genesis-status', textContent: 'Replay: Idle' });
    p.append(this.replayLine);
  }

  _syncButtons() {
    for (const [mode, btn] of this._overlayButtons) {
      btn.setAttribute('aria-pressed', String(this.overlay.debugMode === mode));
    }
  }

  open(forced = false) {
    if (forced) this.panel.dataset.forced = '1';
    this.panel.open = true;
    this._syncButtons();
    this._refreshReadout();
  }

  close() {
    this.panel.open = false;
  }

  toggle() {
    if (this.panel.open) this.close();
    else this.open(true);
  }

  _refreshReadout() {
    const pos = this.app.character?.position;
    const x = pos?.x ?? 0;
    const z = pos?.z ?? 0;
    const s = this.engine.sample(x, z);
    const m = this.engine.metrics();
    const lastIx = this.engine.recentInteractions[this.engine.recentInteractions.length - 1];
    const ixText = lastIx?.interactions?.length ? ` · ${lastIx.interactions[lastIx.interactions.length - 1]}` : '';
    this.statusLine.textContent = `${BIOME_PRESETS[m.biomeId]?.label ?? m.biomeId} · ${m.activeCells} cells · t=${m.tick}${ixText}`;
    this._probeEls.temp.textContent = `${s.temperature.toFixed(1)}°C`;
    this._probeEls.moisture.textContent = `${Math.round(s.moisture * 100)}%`;
    this._probeEls.cond.textContent = `${Math.round(s.conductivity * 100)}% (q=${Math.round(s.charge * 100)}%)`;
    this._probeEls.contam.textContent = `${Math.round(s.contamination * 100)}% ${s.contaminationKind !== 'none' ? s.contaminationKind : ''}`.trim();
    this._probeEls.sat.textContent = `${Math.round(s.saturation * 100)}%`;
    this._probeEls.hash.textContent = m.stateHash;
    this.replayLine.textContent = `Replay: ${this._replayStatus}`;
    if (this.biomeSelect.value !== m.biomeId) this.biomeSelect.value = m.biomeId;
    this._syncButtons();
  }

  update(dt) {
    if (!this.panel.open) return;
    this._elapsed += dt || 0.016;
    if (this._elapsed < 0.12) return;
    this._elapsed = 0;
    this._refreshReadout();
  }

  /** Optional lil-gui folder under the main VFX editor. */
  buildEditor(gui) {
    if (!gui?.addFolder) return null;
    const folder = gui.addFolder('World State — Project Genesis');
    const state = {
      biome: this.engine.biomeId,
      overlay: this.overlay.debugMode,
      strength: this.overlay.strength,
      debugOpacity: this.overlay.debugOpacity,
      temperature: this.engine.weather.temperature,
      precipitation: this.engine.weather.precipitation,
      reset: () => {
        this.engine.reset(this.engine.biomeId);
        this.overlay.sync(this.app.character?.position?.x ?? 0, this.app.character?.position?.z ?? 0, true);
      }
    };
    folder.add(this.bridge, 'enabled').name('on');
    folder.add(this.bridge, 'emitFeedback').name('UCSM feedback');
    folder.add(state, 'biome', BIOME_IDS).name('biome').onChange((v) => {
      this.adapter.setBiome(v);
      this.overlay.sync(this.app.character?.position?.x ?? 0, this.app.character?.position?.z ?? 0, true);
    });
    folder.add(state, 'overlay', OVERLAY_MODES).name('debug heatmap').onChange((v) => {
      this.overlay.setMode(v);
      this._syncButtons();
    });
    folder.add(state, 'strength', 0, 1.5, 0.05).name('surface intensity').onChange((v) => {
      this.overlay.strength = v;
    });
    folder.add(state, 'debugOpacity', 0.1, 1, 0.05).name('heatmap opacity').onChange((v) => {
      this.overlay.debugOpacity = v;
    });
    folder.add(state, 'temperature', -40, 80, 1).name('ambient °C').onChange((v) => {
      this.engine.setWeather({ temperature: v });
    });
    folder.add(state, 'precipitation', 0, 1, 0.05).name('precipitation').onChange((v) => {
      this.engine.setWeather({ precipitation: v });
    });
    folder.add(state, 'reset').name('reset world state');
    folder.close();
    return folder;
  }

  dispose() {
    this.panel.remove();
    if (this._ownsDock) this.dock.remove();
  }
}
