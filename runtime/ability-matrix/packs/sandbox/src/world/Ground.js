import {
  Mesh,
  PlaneGeometry,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  DataTexture,
  RGBAFormat,
  UnsignedByteType
} from 'three';
import { settings } from '../config/settings.js';
import { getColor } from '../utils/color.js';
import { noiseGLSL } from '../shaders/lib/noise.glsl.js';
import { LAYER } from '../core/Layers.js';

/** Side length of the floor plane, metres — the texture repeat is derived from it. */
const PLANE_SIZE = 400;

/**
 * The stone maps that dress the floor: ambientCG Rock030 (CC0), a rough natural
 * rock tiling. Colour is authored sRGB; the rest are linear data.
 */
const TEXTURE_URLS = {
  map: './textures/cathedral/color.jpg',
  normalMap: './textures/cathedral/normal.jpg',
  roughnessMap: './textures/cathedral/roughness.jpg',
  aoMap: './textures/cathedral/ao.jpg'
};

/**
 * The stage floor.
 *
 * Kept perfectly flat (y = 0) on purpose: the path-drawing raycast, every
 * ability and the earth eruptions all assume a planar surface, and a flat plane
 * makes those interactions exact.
 *
 * The base is a tiled stone flagstone (see `TEXTURE_URLS`), graded toward the
 * cool stage palette so it reads as castle rock rather than a daylit courtyard.
 * On top of the sampled albedo the shader keeps the two things that make the
 * floor sit in this scene: a luminance-preserving tint toward `floorTint`, and a
 * radial light pool that keeps the stage centre readable and sinks the floor
 * into the backdrop long before the plane's edge. When the texture is switched
 * off (or has not loaded yet) the same shader falls back to the original
 * procedural stone, so nothing depends on the download succeeding.
 */
export class Ground {
  constructor(environment) {
    this.environment = environment;

    this.material = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: settings.environment.floorRoughness,
      metalness: 0.0,
      dithering: true
    });
    this.material.normalScale = new Vector2(
      settings.environment.floorNormalScale,
      settings.environment.floorNormalScale
    );

    /** The four stone maps, filled in by `loadTextures`. Null until then. */
    this.textures = null;
    this._textured = false;

    this._neutralStateTex = new DataTexture(new Uint8Array([128, 0, 0, 0]), 1, 1, RGBAFormat, UnsignedByteType);
    this._neutralStateTex.needsUpdate = true;
    this._neutralDetailTex = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, RGBAFormat, UnsignedByteType);
    this._neutralDetailTex.needsUpdate = true;
    this._worldOverlay = null;

    this.uniforms = {
      uFloorColor: { value: getColor(settings.environment.floorColor).clone() },
      uFloorTint: { value: getColor(settings.environment.floorTint).clone() },
      uTexTint: { value: settings.environment.floorTexTint },
      uSheen: { value: settings.environment.floorSheen },
      uPool: { value: settings.environment.floorPool },
      uTime: { value: 0 },
      // Caster xz. The ring is centred here, not on the world origin.
      uFocus: { value: new Vector2(0, 0) },
      // Project Genesis spatial elemental state mirror & debug overlay.
      uWorldState: { value: this._neutralStateTex },
      uWorldResidue: { value: this._neutralDetailTex },
      uWorldDetail: { value: this._neutralDetailTex },
      uWorldOrigin: { value: new Vector2(0, 0) },
      uWorldExtent: { value: 24.0 },
      uWorldStrength: { value: 0.0 },
      uWorldDebugMode: { value: 0.0 },
      uWorldDebugOpacity: { value: 0.72 },
      uWorldCellSize: { value: 1.5 }
    };

    environment.registerShadowCasterWithPatch(this.material, (shader) => {
      shader.uniforms.uFloorColor = this.uniforms.uFloorColor;
      shader.uniforms.uFloorTint = this.uniforms.uFloorTint;
      shader.uniforms.uTexTint = this.uniforms.uTexTint;
      shader.uniforms.uSheen = this.uniforms.uSheen;
      shader.uniforms.uPool = this.uniforms.uPool;
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uFocus = this.uniforms.uFocus;
      shader.uniforms.uWorldState = this.uniforms.uWorldState;
      shader.uniforms.uWorldResidue = this.uniforms.uWorldResidue;
      shader.uniforms.uWorldDetail = this.uniforms.uWorldDetail;
      shader.uniforms.uWorldOrigin = this.uniforms.uWorldOrigin;
      shader.uniforms.uWorldExtent = this.uniforms.uWorldExtent;
      shader.uniforms.uWorldStrength = this.uniforms.uWorldStrength;
      shader.uniforms.uWorldDebugMode = this.uniforms.uWorldDebugMode;
      shader.uniforms.uWorldDebugOpacity = this.uniforms.uWorldDebugOpacity;
      shader.uniforms.uWorldCellSize = this.uniforms.uWorldCellSize;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vGroundWorld;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vGroundWorld;
           uniform vec3 uFloorColor;
           uniform vec3 uFloorTint;
           uniform float uTexTint;
           uniform float uSheen;
           uniform float uPool;
           uniform float uTime;
           uniform vec2 uFocus;
           uniform sampler2D uWorldState;
           uniform sampler2D uWorldDetail;
           uniform sampler2D uWorldResidue;
           uniform vec2 uWorldOrigin;
           uniform float uWorldExtent;
           uniform float uWorldStrength;
           uniform float uWorldDebugMode;
           uniform float uWorldDebugOpacity;
           uniform float uWorldCellSize;
           ${noiseGLSL}
           vec3 genesisHeatRamp(float t) {
             vec3 cold = vec3(0.12, 0.56, 0.98);
             vec3 neutral = vec3(0.09, 0.13, 0.19);
             vec3 warm = vec3(0.95, 0.42, 0.08);
             vec3 hot = vec3(1.0, 0.92, 0.62);
             if (t < 0.5) return mix(cold, neutral, smoothstep(0.0, 0.5, t));
             if (t < 0.8) return mix(neutral, warm, smoothstep(0.5, 0.8, t));
             return mix(warm, hot, smoothstep(0.8, 1.0, t));
           }`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           vec4 gWorldState = vec4(0.5, 0.0, 0.0, 0.0);
           vec4 gWorldDetail = vec4(0.0);
           float gWorldMask = 0.0;
           vec3 gWorldEmissive = vec3(0.0);
           {
             vec3 wp = vGroundWorld;

             #ifdef USE_MAP
               // The stone albedo is already in diffuseColor. Grade it toward the
               // stage's cool floor tint without dragging its brightness down:
               // normalising the tint to unit luminance shifts the hue and leaves
               // the value to the light pool below.
               vec3 tint = uFloorTint;
               float tl = max(1e-4, dot(tint, vec3(0.299, 0.587, 0.114)));
               vec3 graded = diffuseColor.rgb * (tint / tl);
               diffuseColor.rgb = mix(diffuseColor.rgb, graded, clamp(uTexTint, 0.0, 1.0));
             #else
               // No texture: the original procedural dark stone. Broad, smooth
               // variation with a warmer wash drifting through it — anything
               // higher frequency reads as gravel and fights the clean look.
               float macro = fbm3(wp * 0.018);
               float tintMask = smoothstep(-0.5, 0.6, macro);
               vec3 base = mix(uFloorColor, uFloorTint, tintMask * 0.5);
               base *= 1.0 + fbm3(wp * 0.09 + 11.0) * 0.05;
               base *= 1.0 + (snoise01(wp * 0.7) - 0.5) * 0.06;
               diffuseColor.rgb *= base;
             #endif

             // Radial light pool: the stage centre stays readable and the floor
             // sinks toward the backdrop long before the plane's edge. Shared by
             // both paths, because it is what welds the floor into the scene.
             float dist = length(wp.xz);
             float pool = mix(1.0, smoothstep(40.0, 5.0, dist), clamp(uPool, 0.0, 1.0));
             diffuseColor.rgb *= mix(0.18, 1.0, pool);

             // Casting inlay, in the same block so the stone map and the
             // procedural fallback both get it. Centred on the caster. A
             // hairline ring in the 6–11 m band, a short crosshair at the
             // focus, and a slow sheen from the noise already in this shader.
             // Nothing here moves the floor by more than ~8% of its luminance,
             // so fire and lightning stay the brightest things on the stone.
             vec2 focus = wp.xz - uFocus;
             float rad = length(focus);
             // ~2px in the action area, clamped so a grazing pixel cannot
             // fatten the line into a band. Shaped with smoothstep, not a step.
             float aa = clamp(fwidth(rad), 0.01, 0.035);
             float ringD = abs(rad - 7.5);
             float ring = 1.0 - smoothstep(aa * 0.25, aa * 1.35, ringD);
             float seat = 1.0 - smoothstep(aa * 1.35, aa * 4.5, ringD);

             vec2 q = abs(focus);
             float armX = smoothstep(0.62, 0.82, q.x) * (1.0 - smoothstep(1.45, 1.7, q.x));
             float armZ = smoothstep(0.62, 0.82, q.y) * (1.0 - smoothstep(1.45, 1.7, q.y));
             float tickX = (1.0 - smoothstep(aa * 0.25, aa * 1.35, q.y)) * armX;
             float tickZ = (1.0 - smoothstep(aa * 0.25, aa * 1.35, q.x)) * armZ;
             float crosshair = max(tickX, tickZ);

             float drift = fbm3(vec3(focus * 0.05, uTime * 0.04));
             float wash = snoise01(vec3(focus.yx * 0.02 + 4.0, uTime * 0.02));
             // fbm3 is about ±0.85, snoise01 is 0..1. Together they stay ~±4%.
             float sheen = drift * 0.045 + (wash - 0.5) * 0.03;
             sheen *= 0.65 + 0.35 * (1.0 - smoothstep(6.0, 11.0, rad));

             float mark = max(ring, crosshair * 0.75);
             diffuseColor.rgb *= 1.0 + clamp(sheen, -0.04, 0.04);
             diffuseColor.rgb *= 1.0 - seat * 0.028;
             diffuseColor.rgb += diffuseColor.rgb * vec3(0.70, 0.80, 0.95) * mark * 0.065;

             // Project Genesis persistent spatial world state rendering.
             if (uWorldStrength > 0.001 || uWorldDebugMode > 0.5) {
               vec2 wuv = (wp.xz - uWorldOrigin) / (2.0 * max(1.0, uWorldExtent)) + 0.5;
               vec2 edge = smoothstep(0.0, 0.06, wuv) * (1.0 - smoothstep(0.94, 1.0, wuv));
               gWorldMask = edge.x * edge.y;
               if (gWorldMask > 0.001) {
                 gWorldState = texture2D(uWorldState, clamp(wuv, 0.0, 1.0));
                 gWorldDetail = texture2D(uWorldDetail, clamp(wuv, 0.0, 1.0));

                 float s = gWorldMask * clamp(uWorldStrength, 0.0, 1.5);
                 float wet = clamp(gWorldState.g * s, 0.0, 1.0);
                 float elec = clamp(gWorldState.b * s, 0.0, 1.0);
                 float contam = clamp(gWorldState.a * s, 0.0, 1.0);
                 float scorch = clamp(gWorldDetail.r * s, 0.0, 1.0);
                 float ice = clamp(gWorldDetail.g * s, 0.0, 1.0);
                 float burn = clamp(gWorldDetail.b * s, 0.0, 1.0);
                 float hot = clamp((gWorldState.r - 0.53) * 2.15 * s, 0.0, 1.0);

                 // Natural physical floor responses when overlay is off (and underneath heatmaps).
                 float grain = snoise01(wp * 0.75 + vec3(3.1, 0.0, 7.4));
                 float edgeWarp = (snoise01(wp * 0.32 + vec3(5.2, 0.0, 1.9)) - 0.5) * 0.24;
                 float cracks = smoothstep(0.42, 0.76, snoise01(wp * 0.55 + vec3(0.0, 0.0, uTime * 0.18)));

                 float wetMask = smoothstep(0.06, 0.75, wet + edgeWarp * step(0.05, wet));
                 float scorchMask = smoothstep(0.06, 0.72, scorch + edgeWarp * step(0.05, scorch));
                 float iceMask = smoothstep(0.06, 0.74, ice + edgeWarp * step(0.05, ice));
                 float contamMask = smoothstep(0.06, 0.74, contam + edgeWarp * step(0.05, contam));

                 // Wet darkened stone with subtle deep-slate cool hue.
                 diffuseColor.rgb *= mix(1.0, 0.52, wetMask * 0.85);
                 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.88, 1.08), wetMask * 0.35);

                 // Scorched soot & charred seams.
                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.04, 0.038), scorchMask * 0.78);

                 // Preserve the darker stone between narrow veins of rime.
                 // Reuse the stationary grain so the glaze never crawls.
                 float rime = 1.0 - smoothstep(0.015, 0.085, abs(grain - 0.51));
                 float frostPattern = mix(0.32, 0.7, grain) + 0.28 * rime;
                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.60, 0.81), iceMask * frostPattern * 0.46);

                 // Divide after texture filtering so mixing follows each substance's
                 // local share, even beside pristine stone or another residue.
                 vec4 residue = texture2D(uWorldResidue, clamp(wuv, 0.0, 1.0)) / max(gWorldState.a, 1.0 / 255.0);
                 diffuseColor.rgb = mix(diffuseColor.rgb, residue.rgb, contamMask * mix(0.45, 0.95, cracks) * 0.72);
                 gWorldEmissive += residue.rgb * residue.a * contamMask * cracks;

                 // Live ember cracks & hot stone glow.
                 float ember = smoothstep(0.08, 0.82, max(burn, hot * 0.65) + edgeWarp * 0.7 * step(0.05, max(burn, hot))) * mix(0.42, 1.0, cracks);
                 gWorldEmissive += vec3(1.15, 0.34, 0.06) * ember * 0.72;

                 // Electric conductivity surge filaments.
                 // Trace connected paths rather than isolated bright spots.
                 float field = snoise01(vec3(wp.xz * 0.95, uTime * 1.8));
                 float arcNoise = 1.0 - smoothstep(0.012, 0.072, abs(field - 0.5));
                 gWorldEmissive += vec3(0.24, 0.72, 1.15) * elec * (0.09 + 0.47 * arcNoise);

                 // Calibrated debug heatmap overlay modes (1..6).
                 if (uWorldDebugMode > 0.5) {
                   int dm = int(uWorldDebugMode + 0.5);
                   vec3 hcol = vec3(0.09, 0.13, 0.19);
                   float hsig = 0.0;
                   if (dm == 1) {
                     vec3 tCol = genesisHeatRamp(gWorldState.r);
                     float tAmt = abs(gWorldState.r - 0.5) * 2.0;
                     hcol = mix(hcol, tCol, clamp(tAmt * 1.15, 0.0, 1.0));
                     hcol = mix(hcol, vec3(0.14, 0.62, 0.96), gWorldState.g * 0.75);
                     hcol = mix(hcol, vec3(0.32, 0.94, 1.0), gWorldState.b * 0.85);
                     hcol = mix(hcol, vec3(0.45, 0.92, 0.24), gWorldState.a * 0.85);
                     hsig = max(max(tAmt, gWorldState.g), max(gWorldState.b, gWorldState.a));
                   } else if (dm == 2) {
                     hcol = genesisHeatRamp(gWorldState.r);
                     hsig = abs(gWorldState.r - 0.5) * 2.0;
                   } else if (dm == 3) {
                     hcol = mix(vec3(0.08, 0.11, 0.16), vec3(0.10, 0.68, 0.98), gWorldState.g);
                     hsig = gWorldState.g;
                   } else if (dm == 4) {
                     hcol = mix(vec3(0.08, 0.10, 0.18), vec3(0.36, 0.94, 1.0), gWorldState.b);
                     hsig = gWorldState.b;
                   } else if (dm == 5) {
                     hcol = mix(vec3(0.09, 0.11, 0.15), vec3(0.46, 0.95, 0.20), gWorldState.a);
                     hsig = gWorldState.a;
                   } else if (dm == 6) {
                     hcol = mix(vec3(0.09, 0.11, 0.18), vec3(0.92, 0.68, 0.26), gWorldDetail.a);
                     hsig = gWorldDetail.a;
                   }

                   // Crisp cell gridlines aligned to spatial grid coordinates.
                   vec2 gcoord = abs(fract(wp.xz / max(0.25, uWorldCellSize) - 0.5) - 0.5) / max(1e-4, fwidth(wp.xz.x / max(0.25, uWorldCellSize)));
                   float gline = 1.0 - min(min(gcoord.x, gcoord.y), 1.0);
                   hcol = mix(hcol, vec3(0.85, 0.91, 0.98), clamp(gline, 0.0, 1.0) * 0.22);

                   float alpha = clamp(uWorldDebugOpacity, 0.0, 1.0) * gWorldMask * mix(0.45, 1.0, clamp(hsig * 1.4, 0.0, 1.0));
                   diffuseColor.rgb = mix(diffuseColor.rgb, hcol, alpha);
                   gWorldEmissive = mix(gWorldEmissive, hcol * 0.42, alpha);
                 }
               }
             }
           }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           {
             // Break the sheen up: broad patches of smoother stone catch the key
             // light and the elemental glows, the rest stays matte. Rides on top
             // of the roughness map when one is present.
             float polish = smoothstep(0.3, 0.85, fbm3(vGroundWorld * 0.06 + 3.0) * 0.5 + 0.5);
             roughnessFactor *= mix(1.0, 0.45, polish * clamp(uSheen, 0.0, 1.0));
             if (gWorldMask > 0.001 && uWorldStrength > 0.001) {
               float s = gWorldMask * clamp(uWorldStrength, 0.0, 1.5);
               float slick = clamp(max(gWorldState.g * 0.88, gWorldDetail.g * 0.95) * s, 0.0, 1.0);
               float soot = clamp(gWorldDetail.r * s, 0.0, 1.0);
               roughnessFactor = mix(roughnessFactor, 0.14, slick * 0.78);
               roughnessFactor = mix(roughnessFactor, 0.96, soot * 0.45);
             }
           }`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           totalEmissiveRadiance += gWorldEmissive;`
        );
    });

    this.mesh = new Mesh(new PlaneGeometry(PLANE_SIZE, PLANE_SIZE, 1, 1), this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.name = 'Ground';
    this.mesh.layers.set(LAYER.WORLD);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();

    this.group = this.mesh;
  }

  /**
   * Load the stone maps and attach them. Called during boot so the maps are in
   * place before the shader is compiled — no first-cast recompile — but the
   * ground renders fine (procedural fallback) if this is skipped or fails.
   *
   * @param {import('../loaders/AssetLoader.js').AssetLoader} assets
   */
  async loadTextures(assets) {
    const entries = await Promise.all(
      Object.entries(TEXTURE_URLS).map(async ([slot, url]) => [slot, await assets.loadTexture(url)])
    );

    const maxAniso = this.environment.renderer?.gl.capabilities.getMaxAnisotropy?.() ?? 1;
    const textures = {};
    for (const [slot, texture] of entries) {
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
      texture.anisotropy = maxAniso;
      // TextureLoader assumes linear data; only the colour map is authored sRGB.
      if (slot === 'map') texture.colorSpace = SRGBColorSpace;
      textures[slot] = texture;
    }

    this.textures = textures;
    this._applyTiling();
    this._setTextured(settings.environment.floorTexture);
  }

  /**
   * Point every map at the same tiling, derived from metres-per-tile. Only the
   * repeat is touched — that feeds the texture's UV matrix (auto-updated each
   * render), so there is no image re-upload and this is safe to call per frame.
   */
  _applyTiling() {
    if (!this.textures) return;
    const repeat = PLANE_SIZE / Math.max(0.1, settings.environment.floorTextureScale);
    if (repeat === this._repeat) return;
    this._repeat = repeat;
    for (const texture of Object.values(this.textures)) texture.repeat.set(repeat, repeat);
  }

  /** Attach or detach the stone maps. Flipping this recompiles once (USE_MAP). */
  _setTextured(on) {
    if (!this.textures || on === this._textured) return;
    for (const slot of Object.keys(TEXTURE_URLS)) {
      this.material[slot] = on ? this.textures[slot] : null;
    }
    this.material.needsUpdate = true;
    this._textured = on;
  }

  attachWorldState(overlay) {
    this._worldOverlay = overlay ?? null;
    if (overlay) {
      this.uniforms.uWorldState.value = overlay.stateTexture;
      this.uniforms.uWorldResidue.value = overlay.residueTexture ?? this._neutralDetailTex;
      this.uniforms.uWorldDetail.value = overlay.detailTexture;
      this.uniforms.uWorldExtent.value = overlay.extent;
      this.uniforms.uWorldCellSize.value = overlay.engine.cellSize;
    } else {
      this.uniforms.uWorldState.value = this._neutralStateTex;
      this.uniforms.uWorldResidue.value = this._neutralDetailTex;
      this.uniforms.uWorldDetail.value = this._neutralDetailTex;
      this.uniforms.uWorldStrength.value = 0;
      this.uniforms.uWorldDebugMode.value = 0;
    }
  }

  update(elapsed, focus) {
    const env = settings.environment;
    this.uniforms.uTime.value = elapsed;
    this.uniforms.uFloorColor.value.copy(getColor(env.floorColor));
    this.uniforms.uFloorTint.value.copy(getColor(env.floorTint));
    this.uniforms.uTexTint.value = env.floorTexTint;
    this.uniforms.uSheen.value = env.floorSheen;
    this.uniforms.uPool.value = env.floorPool;
    // No per-frame allocation: write into the uniform's existing vector.
    const x = focus && Number.isFinite(focus.x) ? focus.x : 0;
    const z = focus && Number.isFinite(focus.z) ? focus.z : 0;
    this.uniforms.uFocus.value.set(x, z);
    if (this._worldOverlay) {
      this._worldOverlay.sync(x, z);
      this.uniforms.uWorldOrigin.value.copy(this._worldOverlay.origin);
      this.uniforms.uWorldExtent.value = this._worldOverlay.extent;
      this.uniforms.uWorldStrength.value = this._worldOverlay.enabled ? this._worldOverlay.strength : 0;
      this.uniforms.uWorldDebugMode.value = this._worldOverlay.modeCode;
      this.uniforms.uWorldDebugOpacity.value = this._worldOverlay.debugOpacity;
      this.uniforms.uWorldCellSize.value = this._worldOverlay.engine.cellSize;
    }
    this.material.roughness = env.floorRoughness;
    this.material.normalScale.set(env.floorNormalScale, env.floorNormalScale);

    if (this.textures) {
      this._applyTiling();
      this._setTextured(env.floorTexture);
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this._neutralStateTex.dispose();
    this._neutralDetailTex.dispose();
    if (this.textures) {
      for (const texture of Object.values(this.textures)) texture.dispose();
    }
  }
}
