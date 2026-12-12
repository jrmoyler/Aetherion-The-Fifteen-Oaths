/**
 * The WebGPU layer: where the two VFX Shots packs draw.
 *
 * The VFX Shots repos (achrefelouafi/VFXPlaygroundGen2ThreeJS and
 * VFXPlayground2Gen2ThreeJS) are written for `WebGPURenderer` and TSL node
 * materials. The sandbox renders with `WebGLRenderer` and GLSL, and a node
 * material cannot be drawn by a WebGL renderer (nor a raw ShaderMaterial by a
 * WebGPU one). Porting twenty spells across that line would change how they
 * look, which is exactly what the matrix never does, so they are hosted
 * verbatim on a second renderer instead:
 *
 *   - one `WebGPURenderer` (WebGL2 backend wherever WebGPU is missing) draws
 *     into a transparent canvas stacked exactly over the sandbox canvas;
 *   - its camera is the sandbox camera, copied every frame after the rig and
 *     the shake have moved it, so both canvases see the same world;
 *   - the shared bodies — the caster, every target dummy and the floor — are
 *     mirrored into it as depth-only proxies that share their geometry and
 *     skeletons, so a spell passes behind a body and stays out of the floor
 *     just as it does in its own repo;
 *   - the sandbox's lights, sun, rim, fog and HDR are mirrored in too, so a
 *     chrome hydra or a glass cathedral is lit by the same arena.
 *
 * The packs' own pipeline (depth prepass → scene → bloom → ACES) is kept, minus
 * the parts that belong to their own arena (planar floor reflection, colour
 * grade, vignette, screen distortion): the sandbox grades its own frame. The
 * layer is cleared to transparent and composited by the browser with
 * premultiplied alpha, so additive light adds onto the sandbox frame and solid
 * meshes cover it.
 *
 * One layer is shared by both packs; it renders once per sandbox frame.
 */
import {
  WebGPURenderer,
  RenderPipeline,
  RenderTarget,
  DepthTexture,
  NodeMaterial,
  MeshBasicNodeMaterial,
  Scene,
  PerspectiveCamera,
  AmbientLight,
  HemisphereLight,
  DirectionalLight,
  Object3D,
  Mesh,
  SkinnedMesh,
  PlaneGeometry,
  Fog,
  Vector2,
  ACESFilmicToneMapping,
  SRGBColorSpace,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  Color,
  AdditiveBlending,
  CustomBlending,
  AddEquation,
  SrcAlphaFactor,
  OneFactor,
  ZeroFactor
} from 'three/webgpu';
import { pass, vec4, uniform, renderOutput, clamp, positionView } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

/** The packs' render layers (core/Layers.js in both repos). */
const LAYER_WORLD = 0;
const LAYER_VFX = 1;

const BLOOM_MAX_WIDTH = 960;
const BLOOM_MAX_HEIGHT = 540;

let shared = null;

/**
 * The one layer, made on first use.
 * @param {object} host the sandbox's vendor host (App#_vendorHost)
 * @returns {Promise<GpuLayer>}
 */
export function getGpuLayer(host) {
  if (!shared) {
    const layer = new GpuLayer(host);
    shared = layer.init().then(() => layer);
  }
  return shared;
}

export class GpuLayer {
  constructor(host) {
    this.host = host;
    this.settings = host.settings;
    const base = host.canvas;

    /* ---- the canvas, stacked over the sandbox's ---- */
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'gpu-layer';
    this.canvas.dataset.layer = 'vfx-shots';
    const s = this.canvas.style;
    s.position = 'fixed';
    s.pointerEvents = 'none';
    s.left = '0px';
    s.top = '0px';
    s.display = 'block';
    base.insertAdjacentElement('afterend', this.canvas);

    const params = new URLSearchParams(window.location.search);
    const backend = params.get('shotBackend');
    this.gl = new WebGPURenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      // WebGPU where the browser has it; `?shotBackend=webgl` forces the WebGL2 backend.
      forceWebGL: backend === 'webgl' || backend === 'webgl2'
    });
    this.gl.setClearColor(0x000000, 0);
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.shadowMap.enabled = false;

    /* ---- the world the spells live in ---- */
    this.scene = new Scene();
    this.scene.name = 'VfxShotsLayer';
    this.camera = new PerspectiveCamera();
    this.camera.matrixAutoUpdate = false;
    this.camera.matrixWorldAutoUpdate = false;
    this.camera.layers.enable(LAYER_WORLD);
    this.camera.layers.enable(LAYER_VFX);

    // The sandbox's lights, mirrored (see _syncLights).
    this.ambient = new AmbientLight(0xffffff, 0);
    this.hemi = new HemisphereLight(0xffffff, 0x000000, 0);
    this.sun = new DirectionalLight(0xffffff, 0);
    this.sunTarget = new Object3D();
    this.sun.target = this.sunTarget;
    this.rim = new DirectionalLight(0xffffff, 0);
    this.rimTarget = new Object3D();
    this.rim.target = this.rimTarget;
    this.scene.add(this.ambient, this.hemi, this.sun, this.sunTarget, this.rim, this.rimTarget);
    this.fog = new Fog(0x000000, 10, 100);

    /* ---- occluders: floor and bodies, depth only ---- */
    this.depthOnly = new MeshBasicNodeMaterial({ name: 'ShotLayerOccluder' });
    this.depthOnly.colorWrite = false;
    this.depthOnly.depthWrite = true;
    this.floor = new Mesh(new PlaneGeometry(600, 600), this.depthOnly);
    this.floor.name = 'ShotLayerFloor';
    this.floor.rotation.x = -Math.PI / 2;
    // A hair under the floor so the packs' own decals (a few mm up) never fight it.
    this.floor.position.y = -0.003;
    this.floor.renderOrder = -100;
    this.floor.layers.set(LAYER_WORLD);
    this.scene.add(this.floor);

    /** host mesh → its depth-only proxy in this scene (always opaque) */
    this._proxies = new Map();
    /** host mesh → its status-skin overlay, drawn on top of the depth proxy */
    this._overlays = new Map();
    this._seen = new Set();
    /** host mesh (or dummy) → the material its proxy draws with, if not depth-only */
    this.skinOf = new WeakMap();
    /** Every hosted pack's `frame` (core/FrameUniforms.js). */
    this.frames = new Set();
    /** Per-frame hooks a pack runs just before the draw (pre-passes). */
    this.beforeRender = new Set();

    this._dirty = false;
    this._size = new Vector2();
    this._ready = false;
    this._hostLights = new Map(); // originating light pool → owned sandbox handles
  }

  async init() {
    await this.gl.init();
    this._buildPipeline();
    this._loadEnvironment();
    this._ready = true;
  }

  /** The sandbox HDR, the same file the arena is lit by. */
  _loadEnvironment() {
    const equirect = this.host.environment?.equirect;
    if (!equirect) return;
    // Shared texture object: each renderer uploads its own copy.
    if (!equirect.mapping || equirect.mapping < EquirectangularReflectionMapping) equirect.mapping = EquirectangularReflectionMapping;
    this.scene.environment = equirect;
    this.equirect = equirect;
    for (const frame of this.frames) if (frame.uEnvMap) frame.uEnvMap.value = equirect;
  }

  _buildPipeline() {
    const { w, h, pr } = this._targetSize();
    this.gl.setPixelRatio(pr);
    this.gl.setSize(w, h, false);
    const pw = Math.max(2, Math.floor(w * pr));
    const ph = Math.max(2, Math.floor(h * pr));
    const halfW = Math.max(2, Math.floor(pw / 2));
    const halfH = Math.max(2, Math.floor(ph / 2));

    /* ---- 1. depth prepass (WORLD layer) → every pack's uSceneDepth ---- */
    const depthTexture = new DepthTexture(halfW, halfH);
    depthTexture.isRenderTargetTexture = true;
    depthTexture.name = 'ShotLayerSceneDepth';
    this.depthTarget = new RenderTarget(halfW, halfH, { depthBuffer: true, depthTexture, samples: 0 });
    this.depthTarget.texture.generateMipmaps = false;
    this.depthTexture = depthTexture;
    this.depthMaterial = new NodeMaterial();
    this.depthMaterial.name = 'ShotLayerDepthPrepass';
    this.depthMaterial.colorWrite = false;
    this.depthMaterial.fog = false;
    this.depthMaterial.lights = false;
    this.depthMaterial.fragmentNode = vec4(0.0);

    /* ---- 1b. the same, as linear eye distance (VFX Shots 2's convention) ---- */
    this.linearTarget = new RenderTarget(halfW, halfH, {
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    this.linearTarget.texture.generateMipmaps = false;
    this.linearMaterial = new MeshBasicNodeMaterial({ fog: false });
    this.linearMaterial.name = 'ShotLayerLinearDepthPrepass';
    this.linearMaterial.fragmentNode = vec4(positionView.z.negate(), 0.0, 0.0, 1.0);
    this._farClear = new Color(1000, 0, 0);

    /* ---- 2. scene → bloom → ACES + sRGB, alpha kept ---- */
    this.pipeline = new RenderPipeline(this.gl);
    this.pipeline.outputColorTransform = false;
    this.scenePass = pass(this.scene, this.camera, { samples: 0 });
    const sceneColor = this.scenePass.getTextureNode('output');
    this.bloomNode = bloom(sceneColor, 0.9, 0.4, 0.85);
    this._uBloom = uniform(1.0);
    const glow = this.bloomNode.rgb.mul(this._uBloom);
    // renderOutput unpremultiplies, tone maps, then premultiplies. Passing a
    // zero-coverage emissive pixel into it erases the light completely. Map
    // the accumulated radiance as opaque, then reconstruct valid premultiplied
    // coverage for browser source-over. The brightest channel is the minimum
    // coverage that can carry this colour without clamping or a black fringe.
    const display = renderOutput(vec4(sceneColor.rgb.add(glow), 1.0)).rgb;
    const emissiveCoverage = display.r.max(display.g).max(display.b);
    const coverage = clamp(sceneColor.a.max(emissiveCoverage), 0.0, 1.0);
    this.pipeline.outputNode = vec4(display, coverage);
    this.pipeline.needsUpdate = true;
    this._resizeBloom(pw, ph);
    this._applied = { w, h, pr };
  }

  _resizeBloom(pw, ph) {
    const cap = Math.min(BLOOM_MAX_WIDTH / Math.max(1, pw), BLOOM_MAX_HEIGHT / Math.max(1, ph));
    this.bloomNode.setResolutionScale(Math.min(0.5, 0.5 * cap));
  }

  /** CSS size and pixel ratio of the sandbox canvas. */
  _targetSize() {
    const base = this.host.canvas;
    const w = Math.max(2, base.clientWidth || base.width || 2);
    const h = Math.max(2, base.clientHeight || base.height || 2);
    const hostGl = this.host.renderer?.gl;
    const pr = hostGl?.getPixelRatio?.() ?? window.devicePixelRatio ?? 1;
    return { w, h, pr };
  }

  /** Keep the canvas glued to the sandbox canvas, and the targets its size. */
  _syncSize() {
    const base = this.host.canvas;
    const s = this.canvas.style;
    const rect = base.getBoundingClientRect();
    const left = `${rect.left}px`;
    const top = `${rect.top}px`;
    if (s.left !== left) s.left = left;
    if (s.top !== top) s.top = top;
    const { w, h, pr } = this._targetSize();
    if (s.width !== `${w}px`) s.width = `${w}px`;
    if (s.height !== `${h}px`) s.height = `${h}px`;
    const a = this._applied;
    if (a.w === w && a.h === h && a.pr === pr) return;
    this.gl.setPixelRatio(pr);
    this.gl.setSize(w, h, false);
    const pw = Math.max(2, Math.floor(w * pr));
    const ph = Math.max(2, Math.floor(h * pr));
    this.depthTarget.setSize(Math.max(2, Math.floor(pw / 2)), Math.max(2, Math.floor(ph / 2)));
    this.linearTarget.setSize(Math.max(2, Math.floor(pw / 2)), Math.max(2, Math.floor(ph / 2)));
    this._resizeBloom(pw, ph);
    this._applied = { w, h, pr };
  }

  /**
   * Register a pack's frame uniforms; the layer writes depth, size, camera and
   * HDR into them. The two packs read scene depth differently: VFX Shots
   * samples a hardware DepthTexture, VFX Shots 2 a HalfFloat target holding
   * linear eye distance in metres (`depth: 'linear'`).
   */
  addFrame(frame, { depth = 'hardware' } = {}) {
    this.frames.add(frame);
    this._depthKind ??= new WeakMap();
    this._depthKind.set(frame, depth);
    if (this.equirect && frame.uEnvMap) frame.uEnvMap.value = this.equirect;
  }

  /** A pack asks for a draw this frame (called from its update). */
  markFrame() {
    this._dirty = true;
  }

  /* ------------------------------------------------------------------ */
  /* mirrors                                                             */
  /* ------------------------------------------------------------------ */

  _syncCamera() {
    const src = this.host.camera;
    const cam = this.camera;
    src.updateMatrixWorld();
    cam.fov = src.fov;
    cam.aspect = src.aspect;
    cam.near = src.near;
    cam.far = src.far;
    cam.zoom = src.zoom;
    cam.matrix.copy(src.matrixWorld);
    cam.matrixWorld.copy(src.matrixWorld);
    cam.matrixWorldInverse.copy(src.matrixWorldInverse);
    cam.projectionMatrix.copy(src.projectionMatrix);
    cam.projectionMatrixInverse.copy(src.projectionMatrixInverse);
    cam.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale);
  }

  _syncLights() {
    const env = this.host.environment;
    if (!env) return;
    const copyLight = (to, from) => {
      if (!from) return;
      to.color.copy(from.color);
      to.intensity = from.intensity;
      if (from.groundColor && to.groundColor) to.groundColor.copy(from.groundColor);
      to.position.copy(from.position);
      to.visible = from.visible;
    };
    copyLight(this.ambient, env.ambient);
    copyLight(this.hemi, env.hemi);
    copyLight(this.sun, env.sun);
    copyLight(this.rim, env.rim);
    if (env.sun?.target) this.sunTarget.position.copy(env.sun.target.position);
    if (env.rim?.target) this.rimTarget.position.copy(env.rim.target.position);
    const hostScene = this.host.scene;
    this.scene.environmentIntensity = hostScene.environmentIntensity ?? 1;
    if (hostScene.fog) {
      this.fog.color.copy(hostScene.fog.color);
      this.fog.near = hostScene.fog.near;
      this.fog.far = hostScene.fog.far;
      this.scene.fog = this.fog;
    } else {
      this.scene.fog = null;
    }
    if (!this.equirect && env.equirect) this._loadEnvironment();
  }

  /**
   * The bodies every spell must pass behind: the caster and every target.
   * Proxies share geometry and skeleton with the sandbox meshes, so a body
   * mid-fall occludes exactly where it is drawn.
   */
  _syncBodies() {
    this._seen.clear();
    const roots = [];
    if (this.host.character?.root) roots.push(this.host.character.root);
    for (const slot of this.host.dummies?.slots ?? []) if (slot.dummy?.root) roots.push(slot.dummy.root);
    // Raised mechanic terrain hides a shot behind it, as the flat floor does.
    roots.push(...(this.host.terrain?.() ?? []));
    for (const root of roots) {
      if (!visibleInScene(root)) continue;
      root.traverseVisible((node) => {
        if (!node.isMesh || node.isInstancedMesh) return;
        const material = Array.isArray(node.material) ? node.material[0] : node.material;
        if (!material || material.transparent || material.colorWrite === false) return;
        this._mirror(node);
      });
    }
    this._dropUnseen();
  }

  /** Remove proxies of bodies gone from view, and overlays of undressed bodies. */
  _dropUnseen() {
    for (const map of [this._proxies, this._overlays]) {
      for (const [mesh, proxy] of map) {
        if (this._seen.has(mesh) && (map === this._proxies || this.skinOf.has(mesh))) continue;
        this.scene.remove(proxy);
        map.delete(mesh);
      }
    }
  }

  /**
   * Mirror one body mesh. Its depth-only proxy is always there and always
   * opaque, so it lays the body's depth before any opaque spell mesh draws.
   * A body a shot has dressed also gets a status-skin overlay on top: that
   * material is transparent (drawn after the opaque queue), so it can only
   * colour the body, never be what hides spell geometry behind it.
   */
  _mirror(mesh) {
    this._seen.add(mesh);
    const proxy = this._proxyFor(this._proxies, mesh, this.depthOnly, -100, 'ShotLayerProxy');
    const skin = this.skinOf.get(mesh);
    if (skin) this._proxyFor(this._overlays, mesh, skin, -50, 'ShotLayerSkin');
    return proxy;
  }

  _proxyFor(map, mesh, material, renderOrder, prefix) {
    let proxy = map.get(mesh);
    if (!proxy) {
      if (mesh.isSkinnedMesh) {
        proxy = new SkinnedMesh(mesh.geometry, material);
        proxy.bindMode = mesh.bindMode;
        proxy.bind(mesh.skeleton, mesh.bindMatrix);
      } else {
        proxy = new Mesh(mesh.geometry, material);
      }
      proxy.name = `${prefix}_${mesh.name}`;
      proxy.matrixAutoUpdate = false;
      proxy.frustumCulled = false;
      proxy.layers.set(LAYER_WORLD);
      proxy.userData.source = mesh;
      map.set(mesh, proxy);
      this.scene.add(proxy);
    }
    if (proxy.geometry !== mesh.geometry) proxy.geometry = mesh.geometry;
    proxy.matrix.copy(mesh.matrixWorld);
    if (mesh.isSkinnedMesh) {
      if (proxy.skeleton !== mesh.skeleton) proxy.bind(mesh.skeleton, mesh.bindMatrix);
      proxy.bindMatrix.copy(mesh.bindMatrix);
    }
    if (proxy.material !== material) proxy.material = material;
    proxy.renderOrder = renderOrder;
    return proxy;
  }

  /**
   * Light the sandbox with the packs' light pools: every pack light that is
   * on borrows an entry of the sandbox pool for the frame, so the floor and
   * the dummies glow with the spell as they do in its own arena.
   */
  mirrorLights(pool) {
    const hostPool = this.host.lights;
    if (!hostPool) return;
    let used = this._hostLights.get(pool);
    for (const entry of pool.lights) {
      const light = entry.light;
      let target = used?.get(entry);
      if (light.intensity <= 0.01) {
        if (target) {
          hostPool.release(target);
          used.delete(entry);
        }
        continue;
      }
      if (!target) {
        target = hostPool.acquire();
        if (!target) continue;
        if (!used) this._hostLights.set(pool, used = new Map());
        used.set(entry, target);
      }
      target.light.position.copy(light.position);
      target.light.color.copy(light.color);
      target.light.intensity = light.intensity;
      target.target = light.intensity;
      target.light.distance = light.distance;
    }
    if (used?.size === 0) this._hostLights.delete(pool);
  }

  releaseLights(pool) {
    const used = this._hostLights.get(pool);
    if (!used) return;
    for (const target of used.values()) this.host.lights?.release(target);
    this._hostLights.delete(pool);
  }

  /* ------------------------------------------------------------------ */
  /* draw                                                                */
  /* ------------------------------------------------------------------ */

  /** Draw once per sandbox frame, after the sandbox has drawn. */
  render(force = false) {
    if (!this._ready) return;
    if (!this._dirty && !force) return;
    this._dirty = false;

    this._syncSize();
    this._syncCamera();
    this._syncLights();
    this._syncBodies();

    const { pr } = this._applied;
    const size = this.gl.getSize(this._size);
    for (const frame of this.frames) {
      frame.uSceneDepth.value = this._depthKind?.get(frame) === 'linear' ? this.linearTarget.texture : this.depthTexture;
      frame.uResolution.value.set(Math.floor(size.x * pr), Math.floor(size.y * pr));
      frame.uCameraNear.value = this.camera.near;
      frame.uCameraFar.value = this.camera.far;
    }
    const bloomStrength = this.settings?.post?.bloomStrength;
    this.bloomNode.strength.value = Number.isFinite(bloomStrength) ? Math.max(0, bloomStrength * 3) : 0.9;

    this._layerSafeBlending();
    for (const hook of this.beforeRender) hook(this.gl, this.camera);
    this._renderDepth();
    this.pipeline.render();
  }

  /**
   * Additive light must not add coverage.
   *
   * In the packs' own opaque canvas the alpha an additive particle writes is
   * never seen. Here the layer is composited over the sandbox with its alpha,
   * so an additive sprite that also accumulates alpha would darken the sandbox
   * behind its own glow. Each additive material is given the same colour
   * equation with an alpha that leaves the target alone — colour identical,
   * coverage untouched. Normal-blended and opaque materials keep theirs.
   */
  _layerSafeBlending() {
    const done = (this._safe ??= new WeakSet());
    this.scene.traverse((node) => {
      const list = Array.isArray(node.material) ? node.material : node.material ? [node.material] : null;
      if (!list) return;
      for (const material of list) {
        if (done.has(material)) continue;
        done.add(material);
        if (material.blending !== AdditiveBlending) continue;
        material.blending = CustomBlending;
        material.blendEquation = AddEquation;
        material.blendSrc = material.premultipliedAlpha ? OneFactor : SrcAlphaFactor;
        material.blendDst = OneFactor;
        material.blendEquationAlpha = AddEquation;
        material.blendSrcAlpha = ZeroFactor;
        material.blendDstAlpha = OneFactor;
        material.needsUpdate = true;
      }
    });
  }

  _renderDepth() {
    const gl = this.gl;
    const scene = this.scene;
    const camera = this.camera;
    const mask = camera.layers.mask;
    const fog = scene.fog;
    scene.overrideMaterial = this.depthMaterial;
    scene.fog = null;
    camera.layers.set(LAYER_WORLD);
    gl.setRenderTarget(this.depthTarget);
    gl.render(scene, camera);
    scene.overrideMaterial = this.linearMaterial;
    gl.setRenderTarget(this.linearTarget);
    gl.setClearColor(this._farClear, 1);
    gl.clear();
    gl.render(scene, camera);
    gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(null);
    scene.overrideMaterial = null;
    scene.fog = fog;
    camera.layers.mask = mask;
  }

  /** Transparent until something is drawn again. */
  clearCanvas() {
    if (!this._ready) return;
    this.gl.setRenderTarget(null);
    this.gl.clear();
  }
}

function visibleInScene(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
