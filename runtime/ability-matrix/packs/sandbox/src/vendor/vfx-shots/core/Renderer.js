import {
  WebGPURenderer,
  PCFShadowMap,
  ACESFilmicToneMapping,
  SRGBColorSpace,
  Vector2
} from 'three/webgpu';
import { settings } from '../config/settings.js';

/**
 * Thin wrapper around WebGPURenderer that owns async GPU initialization,
 * hardware-WebGPU verification, canvas sizing, pixel-ratio budgeting and
 * render-quality knobs the rest of the app never touches.
 */
export class Renderer {
  constructor(canvas) {
    this.gl = new WebGPURenderer({
      canvas,
      alpha: false,
      antialias: false,
      samples: 0,
      powerPreference: 'high-performance'
    });

    this._renderScale = 1.0;
    this._initialized = false;
    this._onResize = null;
    this._onUncapturedError = null;
    this.adapterInfo = null;

    this.gl.setPixelRatio(this.targetPixelRatio());
    this.gl.setSize(window.innerWidth, window.innerHeight, false);

    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;

    // Tone mapping & output colour space (read by RenderPipeline / renderOutput).
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = settings.post.exposure;
    this.gl.outputColorSpace = SRGBColorSpace;

    this.gl.info.autoReset = false;
  }

  /**
   * Initialize the WebGPU device, assert the real WebGPU hardware backend
   * (rejecting WebGL2 or software fallback adapters), and wire uncaptured
   * GPU validation errors into `window.__gpuErrors`.
   */
  async init() {
    if (this._initialized) return;

    window.__gpuErrors = window.__gpuErrors ?? [];
    try {
      await this.gl.init();
    } catch (err) {
      window.__rendererBackend = 'init-failed';
      throw err;
    }

    if (!this.gl.backend?.isWebGPUBackend) {
      window.__rendererBackend = this.gl.backend?.isWebGLBackend ? 'webgl' : 'unknown';
      throw new Error('WebGPU backend required; WebGL2 fallback is not permitted.');
    }

    const device = this.gl.backend.device;
    const rawInfo = device?.adapterInfo ?? this.gl.backend.adapter?.info ?? null;
    if (rawInfo) {
      this.adapterInfo = {
        vendor: rawInfo.vendor || '',
        architecture: rawInfo.architecture || '',
        device: rawInfo.device || '',
        description: rawInfo.description || '',
        isFallbackAdapter: Boolean(rawInfo.isFallbackAdapter)
      };
      if (this.adapterInfo.isFallbackAdapter) {
        window.__rendererBackend = 'webgpu-fallback';
        throw new Error('Hardware WebGPU adapter required; software fallback adapter is not permitted.');
      }
      console.log('[WebGPU] adapter', this.adapterInfo);
    }

    this._onUncapturedError = (event) => {
      const msg = event?.error?.message ?? String(event?.error ?? 'Unknown WebGPU error');
      (window.__gpuErrors ??= []).push(msg);
      console.error('[WebGPU]', msg);
    };
    device?.addEventListener?.('uncapturederror', this._onUncapturedError);

    window.__rendererBackend = 'webgpu';

    this.gl.setPixelRatio(this.targetPixelRatio());
    this.gl.setSize(window.innerWidth, window.innerHeight, false);
    this._initialized = true;
  }

  getMaxAnisotropy() {
    return this.gl.getMaxAnisotropy?.() ?? 8;
  }

  /** Cap the pixel ratio: 4K + heavy transparency is not worth the fill rate. */
  targetPixelRatio() {
    return Math.min(window.devicePixelRatio || 1, 1.75) * this._renderScale;
  }

  get renderScale() {
    return this._renderScale;
  }

  /**
   * Adjust internal render scale (0.6..1.0) without altering CSS canvas layout,
   * resizing the drawing buffer and all dependent render targets cleanly.
   */
  setRenderScale(scale) {
    const clamped = Math.max(0.6, Math.min(1.0, scale));
    if (Math.abs(clamped - this._renderScale) < 1e-4) return false;
    this._renderScale = clamped;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = this.targetPixelRatio();
    this.gl.setPixelRatio(pr);
    this.gl.setSize(w, h, false);
    this._onResize?.(w, h, pr);
    return true;
  }

  get domElement() {
    return this.gl.domElement;
  }

  get size() {
    return this.gl.getSize(new Vector2());
  }

  onResize(callback) {
    this._onResize = callback;
    window.addEventListener('resize', this.handleResize, { passive: true });
  }

  handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.gl.setPixelRatio(this.targetPixelRatio());
    this.gl.setSize(w, h, false);
    this._onResize?.(w, h, this.gl.getPixelRatio());
  };

  /** Called once per frame before rendering so the editor can drive exposure. */
  syncSettings() {
    this.gl.toneMappingExposure = settings.post.exposure;
  }

  dispose() {
    window.removeEventListener('resize', this.handleResize);
    if (this._onUncapturedError) {
      this.gl.backend?.device?.removeEventListener?.('uncapturederror', this._onUncapturedError);
      this._onUncapturedError = null;
    }
    this.gl.dispose();
  }
}
