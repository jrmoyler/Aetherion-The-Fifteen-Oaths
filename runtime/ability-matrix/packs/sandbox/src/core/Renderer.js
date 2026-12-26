import { renderBudget } from './RenderBudget.js';
import {
  WebGLRenderer,
  PCFShadowMap,
  ACESFilmicToneMapping,
  SRGBColorSpace
} from 'three';
import { settings } from '../config/settings.js';

/** First wait before asking for a lost context back, ms; doubles each try. */
const RESTORE_FIRST_MS = 600;
const RESTORE_TRIES = 6;

/**
 * Thin wrapper around WebGLRenderer that owns canvas sizing, pixel-ratio
 * budgeting and the render-quality knobs the rest of the app never touches.
 */
export class Renderer {
  constructor(canvas) {
    const touch = window.matchMedia?.('(pointer: coarse)')?.matches;
    const query = window.location.search;
    this.gl = new WebGLRenderer({
      canvas,
      antialias: new URLSearchParams(query).get('quality') === 'cinematic',
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false
    });

    const context = this.gl.getContext();
    const debug = context.getExtension('WEBGL_debug_renderer_info');
    this.budget = renderBudget(query, touch, context.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : context.RENDERER));
    this.gl.setPixelRatio(this.targetPixelRatio());
    const first = this.viewportSize();
    this._w = 0;
    this._h = 0;
    this.gl.setSize(first.w, first.h, false);
    this._w = first.w;
    this._h = first.h;

    this.gl.shadowMap.enabled = !this.budget.lean;
    // r185 deprecates PCFSoftShadowMap and draws PCF instead. Ask for that
    // filter directly so the name stays in scope and the console stays quiet.
    this.gl.shadowMap.type = PCFShadowMap;
    // The frame renders the scene several times (depth prepass, distortion,
    // contact shadows, main pass). Automatic updates would rebuild the cascade
    // shadow maps for every one of them, so the app flags a single update per
    // frame instead.
    this.gl.shadowMap.autoUpdate = false;

    // Tone mapping is executed by the post pipeline's OutputPass, which reads
    // these two properties from the renderer.
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = settings.post.exposure;
    this.gl.outputColorSpace = SRGBColorSpace;

    this.gl.info.autoReset = false;

    this._onResize = null;

    /**
     * Context loss. A GPU that runs short of memory — a heavy cast's textures
     * landing on top of the stacked WebGPU layer, a phone backgrounding the tab
     * — takes the WebGL context away. Everything this canvas draws goes with
     * it (the floor, the caster, every target) while the WebGPU layer above
     * keeps drawing the spells, so it reads as the arena vanishing mid-cast.
     * Calling preventDefault only *allows* a restore; many browsers (mobile
     * Safari above all) never send one on their own. So the renderer asks for
     * it back itself, and tells the app, which veils the arena meanwhile.
     */
    this.contextLost = false;
    this._loseContext = this.gl.getContext().getExtension('WEBGL_lose_context');
    this._restoreTimer = 0;
    this._restoreTries = 0;
    /** @type {((lost: boolean) => void) | null} */
    this.onContextChange = null;
  }

  /** Cap the pixel ratio. The pipeline itself does not change with the screen. */
  targetPixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const { w, h } = this.viewportSize();
    const { pixels, maxRatio } = this.budget;
    return Math.min(dpr, maxRatio, Math.sqrt(pixels / (w * h)));
  }

  /**
   * Size from the canvas box, not the window.
   *
   * A phone URL bar, a rotated tablet, an iframe and an ultrawide panel all
   * disagree with `innerWidth`. Drawing the window when the canvas is a
   * different box is what makes the view blur, letterbox or stall. Zero-size
   * frames (the iframe not laid out yet) are refused and retried.
   */
  viewportSize() {
    const canvas = this.gl.domElement;
    const rect = canvas.getBoundingClientRect();
    let w = Math.round(rect.width);
    let h = Math.round(rect.height);
    if (w < 2 || h < 2) {
      const vv = window.visualViewport;
      w = Math.round(vv?.width || canvas.clientWidth || window.innerWidth || 2);
      h = Math.round(vv?.height || canvas.clientHeight || window.innerHeight || 2);
    }
    return { w: Math.max(2, w), h: Math.max(2, h) };
  }

  applySize() {
    const { w, h } = this.viewportSize();
    if (this._w === w && this._h === h && this.gl.getPixelRatio() === this.targetPixelRatio()) return;
    this._w = w;
    this._h = h;
    this.gl.setPixelRatio(this.targetPixelRatio());
    this.gl.setSize(w, h, false);
    this._onResize?.(w, h, this.gl.getPixelRatio());
  }

  get domElement() {
    return this.gl.domElement;
  }

  get size() {
    return this.gl.getSize({ width: 0, height: 0 });
  }

  onResize(callback) {
    this._onResize = callback;
    this.applySize();
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleResize, { passive: true });
    window.visualViewport?.addEventListener('resize', this.handleResize, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this._observer = new ResizeObserver(() => this.applySize());
      this._observer.observe(this.gl.domElement);
    }
    const canvas = this.gl.domElement;
    canvas.addEventListener('webglcontextlost', this._onLost, false);
    canvas.addEventListener('webglcontextrestored', this._onRestored, false);
  }

  handleResize = () => {
    this.applySize();
  };

  _onLost = (event) => {
    event.preventDefault();
    this.contextLost = true;
    this._restoreTries = 0;
    this.onContextChange?.(true);
    this._scheduleRestore();
  };

  /** Ask for the context back, a few times, backing off; the app offers a reload past that. */
  _scheduleRestore() {
    clearTimeout(this._restoreTimer);
    if (!this.contextLost || this._restoreTries >= RESTORE_TRIES) return;
    const wait = RESTORE_FIRST_MS * 2 ** this._restoreTries;
    this._restoreTries += 1;
    this._restoreTimer = setTimeout(() => {
      if (!this.contextLost) return;
      try {
        this._loseContext?.restoreContext();
      } catch {
        // Not ours to restore (the browser lost it itself): it will send
        // webglcontextrestored when it can. Keep asking meanwhile.
      }
      this._scheduleRestore();
    }, wait);
  }

  _onRestored = () => {
    clearTimeout(this._restoreTimer);
    this.contextLost = false;
    // three rebuilt its state on this event; every program, buffer and texture
    // uploads again on the next draw. Shadows have to be asked for once more.
    this.gl.shadowMap.needsUpdate = true;
    this._w = 0;
    this.applySize();
    this.onContextChange?.(false);
  };

  /** Called once per frame before rendering so the editor can drive exposure. */
  syncSettings() {
    this.gl.toneMappingExposure = settings.post.exposure;
  }

  dispose() {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this._observer?.disconnect();
    const canvas = this.gl.domElement;
    canvas.removeEventListener('webglcontextlost', this._onLost);
    canvas.removeEventListener('webglcontextrestored', this._onRestored);
    clearTimeout(this._restoreTimer);
    this.gl.dispose();
  }
}
