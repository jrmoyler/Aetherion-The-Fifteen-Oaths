import {
  AdditiveBlending,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial
} from 'three';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';

/**
 * LIGHT RADIANCE — the additive language of the light element.
 *
 * Light is not a gold object: it is rays, beams, lens flares and spectral
 * fans, drawn additively so that overlapping shafts brighten instead of
 * covering each other. Several light casts (Aureole, Caustic, Filament,
 * Lattice Flare, Noon Blade, Photon Well, Luxweaver, ...) keep their own
 * authored solids; this layer is what makes them read as *light* at 8 m.
 *
 * It is an immediate-mode painter. Every frame the owning cast calls
 * `begin()`, issues `ray` / `beam` / `spoke` / `flare` calls from its own
 * choreography (all dimensions derived from its settings), then `end()`. The
 * meshes are pooled instanced quads with fixed capacities; nothing is
 * allocated per frame.
 *
 *  - ray   — camera-aligned shaft, tapering toward its tip (god rays).
 *  - beam  — camera-aligned shaft with soft ends (lens-to-lens lines).
 *  - spoke — a shaft lying flat on the floor, tapering (sunburst floor).
 *  - flare — a camera-facing lens flare: white-hot core, halo, ring, cross
 *            and six-point star, anamorphic streak.
 *
 * Colour ramp per shaft: white-hot core -> pale tint -> saturated body ->
 * deep edge (tint * 0.28), HDR only in the core so bloom picks it up.
 */

const RAY_VERTEX = /* glsl */ `
  uniform float uFlat;
  uniform float uTaper;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vSeed;
  void main() {
    vec3 origin = instanceMatrix[3].xyz;
    vec3 axis = instanceMatrix[1].xyz;
    float width = length(instanceMatrix[0].xyz);
    vec3 side;
    if (uFlat > 0.5) side = cross(axis, vec3(0.0, 1.0, 0.0));
    else side = cross(axis, cameraPosition - origin);
    side = normalize(side + vec3(1e-5));
    float along = position.y + 0.5;
    float w = width * mix(1.0, 1.0 - 0.92 * along, uTaper);
    vec3 p = origin + axis * along + side * (position.x * w);
    vUv = vec2(position.x + 0.5, along);
    vTint = instanceColor;
    vSeed = fract(sin(dot(origin, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const RAY_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uTaper;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vSeed;
  void main() {
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    across = max(across, 0.0);
    float shaft = pow(across, 1.6);
    float core = pow(across, 7.0);
    float flick = 0.82 + 0.18 * sin(uTime * (7.0 + vSeed * 9.0) + vSeed * 40.0 + vUv.y * 6.0);
    float endFade = mix(smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.82, vUv.y), pow(1.0 - vUv.y, 1.15) * smoothstep(0.0, 0.03, vUv.y), uTaper);
    float lum = max(max(vTint.r, vTint.g), vTint.b);
    vec3 deep = vTint * 0.28;
    vec3 body = mix(deep, vTint, smoothstep(0.0, 0.55, across));
    vec3 col = mix(body, vec3(1.0, 0.97, 0.9) * (0.9 + 0.5 * lum), smoothstep(0.35, 0.95, core * 2.2));
    float a = (shaft * 0.85 + core) * endFade * flick * uOpacity;
    gl_FragColor = vec4(col, a);
  }
`;

const FLARE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vSeed;
  void main() {
    vec3 center = instanceMatrix[3].xyz;
    vec2 ax = instanceMatrix[0].xy;
    float size = length(ax);
    vec2 dir = ax / max(size, 1e-5);
    vec2 q = position.xy;
    vec2 rot = vec2(q.x * dir.x - q.y * dir.y, q.x * dir.y + q.y * dir.x);
    vec4 mv = viewMatrix * vec4(center, 1.0);
    mv.xy += rot * size;
    vUv = position.xy;
    vTint = instanceColor;
    vSeed = fract(sin(dot(center, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    gl_Position = projectionMatrix * mv;
  }
`;

const FLARE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vSeed;
  void main() {
    vec2 p = vUv;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float core = exp(-r * r * 26.0);
    float halo = exp(-r * 3.4) * 0.34;
    float ring = exp(-pow((r - 0.64) * 8.0, 2.0)) * 0.22;
    float cross4 = pow(abs(cos(a * 2.0)), 40.0) * exp(-r * 3.2) * 0.85;
    float star6 = pow(abs(cos(a * 3.0 + 0.5)), 60.0) * exp(-r * 4.4) * 0.5;
    float streak = exp(-abs(p.y) * 38.0) * exp(-abs(p.x) * 2.2) * 0.55;
    float pulse = 0.88 + 0.12 * sin(uTime * (3.0 + vSeed * 4.0) + vSeed * 20.0);
    float lum = max(max(vTint.r, vTint.g), vTint.b);
    vec3 tint = vTint;
    vec3 col = tint * (halo + ring + cross4 + star6 + streak) + vec3(1.0, 0.97, 0.88) * core * (1.0 + 0.6 * lum) + tint * core * 0.6;
    float edge = smoothstep(1.0, 0.82, r);
    gl_FragColor = vec4(col * edge * pulse * uOpacity, 1.0);
  }
`;

const _m = new Matrix4();
const _c = new Color();

function makeMaterial(vertex, fragment, extra = {}) {
  return new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: frame.uTime,
      uFlat: { value: 0 },
      uTaper: { value: 0 },
      uOpacity: { value: 1 },
      ...extra
    },
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide
  });
}

class Pool {
  constructor(geometry, material, capacity, order) {
    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.mesh.instanceColor.setUsage(DynamicDrawUsage);
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.capacity = capacity;
    this.n = 0;
  }

  push(color, intensity) {
    if (this.n >= this.capacity) return -1;
    const i = this.n++;
    const a = this.mesh.instanceColor.array;
    a[i * 3] = color.r * intensity;
    a[i * 3 + 1] = color.g * intensity;
    a[i * 3 + 2] = color.b * intensity;
    return i;
  }

  finish() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

export class LightRadiance {
  constructor(group, { rays = 48, beams = 24, spokes = 48, flares = 16 } = {}) {
    const strip = new PlaneGeometry(1, 1, 1, 1);
    const quad = new PlaneGeometry(2, 2, 1, 1);
    this.materials = [
      makeMaterial(RAY_VERTEX, RAY_FRAGMENT, { uFlat: { value: 0 }, uTaper: { value: 1 } }),
      makeMaterial(RAY_VERTEX, RAY_FRAGMENT, { uFlat: { value: 0 }, uTaper: { value: 0 } }),
      makeMaterial(RAY_VERTEX, RAY_FRAGMENT, { uFlat: { value: 1 }, uTaper: { value: 1 } }),
      makeMaterial(FLARE_VERTEX, FLARE_FRAGMENT)
    ];
    this.geometries = [strip, quad];
    this.rays = new Pool(strip, this.materials[0], rays, 30);
    this.beams = new Pool(strip, this.materials[1], beams, 31);
    this.spokes = new Pool(strip, this.materials[2], spokes, 29);
    this.flares = new Pool(quad, this.materials[3], flares, 33);
    this.pools = [this.spokes, this.rays, this.beams, this.flares];
    for (const p of this.pools) group.add(p.mesh);
    this.opacity = 1;
  }

  /** Global scale on every shaft and flare (the cast's opacity / glow). */
  setOpacity(v) {
    this.opacity = v;
    for (const m of this.materials) m.uniforms.uOpacity.value = v;
  }

  begin() {
    for (const p of this.pools) p.n = 0;
  }

  end() {
    for (const p of this.pools) p.finish();
  }

  hide() {
    for (const p of this.pools) {
      p.n = 0;
      p.mesh.count = 0;
      p.mesh.visible = false;
    }
  }

  _shaft(pool, ax, ay, az, bx, by, bz, width, color, intensity) {
    if (width <= 0 || intensity <= 0) return;
    const i = pool.push(_c.set(color), intensity);
    if (i < 0) return;
    // column 0 carries the width, column 1 the axis, column 3 the origin.
    _m.set(width, bx - ax, 0, ax, 0, by - ay, 0, ay, 0, bz - az, 1, az, 0, 0, 0, 1);
    pool.mesh.setMatrixAt(i, _m);
  }

  /** A camera-aligned god ray from A toward B that tapers to a point. */
  ray(ax, ay, az, bx, by, bz, width, color, intensity = 1) {
    this._shaft(this.rays, ax, ay, az, bx, by, bz, width, color, intensity);
  }

  /** A camera-aligned beam with soft ends. */
  beam(ax, ay, az, bx, by, bz, width, color, intensity = 1) {
    this._shaft(this.beams, ax, ay, az, bx, by, bz, width, color, intensity);
  }

  /** A tapering shaft lying on the floor (the caller supplies y). */
  spoke(ax, ay, az, bx, by, bz, width, color, intensity = 1) {
    this._shaft(this.spokes, ax, ay, az, bx, by, bz, width, color, intensity);
  }

  /** A lens flare `size` metres across (half-width), turned by `rot` radians. */
  flare(x, y, z, size, color, intensity = 1, rot = 0) {
    if (size <= 0 || intensity <= 0) return;
    const i = this.flares.push(_c.set(color), intensity);
    if (i < 0) return;
    const cs = Math.cos(rot) * size;
    const sn = Math.sin(rot) * size;
    _m.set(cs, -sn, 0, x, sn, cs, 0, y, 0, 0, 1, z, 0, 0, 0, 1);
    this.flares.mesh.setMatrixAt(i, _m);
  }

  dispose() {
    for (const p of this.pools) {
      p.mesh.parent?.remove(p.mesh);
      p.mesh.dispose();
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}

/**
 * Bind a radiance painter to a cast. The cast calls `update` from its pose
 * (after its state is written), `hide` from onSpawn / onDestroy and `dispose`
 * from dispose. `c.radiance` (0..2) is the live gain slider.
 */
export function attachRadiance(cast, paint) {
  const r = new LightRadiance(cast.group);
  return {
    r,
    update(st, c, g) {
      const gain = c.radiance ?? 1;
      if (gain <= 0.001 || !cast.isActive) {
        r.hide();
        return;
      }
      r.setOpacity(g.opacity * gain);
      r.begin();
      paint(r, cast, st, c, g);
      r.end();
    },
    hide() {
      r.hide();
    },
    dispose() {
      r.dispose();
    }
  };
}
