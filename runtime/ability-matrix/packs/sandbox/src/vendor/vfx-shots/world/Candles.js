import {
  Group,
  InstancedMesh,
  InstancedBufferAttribute,
  LatheGeometry,
  PlaneGeometry,
  PointLight,
  Vector2,
  Matrix4,
  AdditiveBlending
} from 'three/webgpu';
import {
  Fn,
  Discard,
  float,
  vec2,
  vec3,
  vec4,
  abs,
  attribute,
  clamp,
  cos,
  dot,
  exp,
  length,
  max,
  mix,
  sin,
  smoothstep,
  step,
  uv,
  varyingProperty,
  positionGeometry,
  positionLocal,
  normalLocal,
  modelWorldMatrix,
  cameraViewMatrix,
  cameraProjectionMatrix,
  cameraPosition
} from 'three/tsl';
import { safeNorm3, safePow } from '../shaders/tsl/safe.js';
import { createUniformNodeMaterial } from '../materials/nodeShaderHelper.js';
import { LAYER } from '../core/Layers.js';

/**
 * 36 floating pillar candles arranged in a full 360° ring (r 7..14 m, y 1.5..4.0 m)
 * all the way around the rune circle.
 *
 * The first 8 hero candles sit in the rear showcase camera cone, forming the
 * asymmetric constellation seen in the hero framing
 * of every shot; the next 16 populate the wide side and rear perimeter,
 * and the final 12 close the front (+Z) arc so zooming out and orbiting 360°
 * stays evenly surrounded.
 */
const CANDLE_LAYOUT = [
  // Hero back-arc visible in showcase framing (~8 candles matching 01_prism_cathedral f00)
  { x: -5.1, y: 2.32, z: -7.8, r: 1.05, h: 1.02 },  // mid-left hero
  { x: -3.1, y: 1.72, z: -10.5, r: 0.88, h: 0.86 }, // lower left-mid
  { x: -2.0, y: 3.18, z: -10.4, r: 0.96, h: 0.96 }, // upper center-left
  { x: 1.15, y: 2.36, z: -11.4, r: 0.90, h: 0.88 }, // mid center-right
  { x: 2.90, y: 1.82, z: -10.8, r: 0.90, h: 0.88 }, // lower right-mid
  { x: 3.35, y: 3.50, z: -12.4, r: 0.84, h: 0.84 }, // high distant right-mid
  { x: 5.40, y: 1.90, z: -9.8, r: 0.95, h: 0.94 },  // mid-low far-right
  { x: 5.70, y: 3.45, z: -5.9, r: 1.22, h: 1.15 },  // prominent close upper-right (iconic in 01!)

  // Wide side & rear perimeter candles completing the side/rear arc (r 7.5..14 m, behind & beside circle)
  { x: -10.4, y: 2.85, z: -4.2, r: 1.00, h: 1.00 },
  { x: 10.4, y: 2.65, z: -3.8, r: 0.98, h: 0.98 },
  { x: -10.8, y: 2.35, z: -1.2, r: 1.00, h: 0.98 },
  { x: 10.8, y: 2.75, z: -0.8, r: 0.96, h: 1.02 },
  { x: -10.6, y: 1.85, z: 1.8, r: 0.92, h: 0.90 },
  { x: 10.6, y: 1.95, z: 2.0, r: 0.94, h: 0.94 },
  { x: -11.4, y: 3.45, z: 4.2, r: 1.02, h: 1.04 },
  { x: 11.4, y: 3.25, z: 4.4, r: 1.00, h: 1.00 },
  { x: -8.8, y: 2.15, z: 5.8, r: 0.94, h: 0.94 },
  { x: 8.8, y: 2.35, z: 5.6, r: 0.96, h: 0.92 },
  { x: -12.8, y: 3.15, z: -3.6, r: 0.92, h: 0.94 },
  { x: 12.8, y: 3.30, z: -3.2, r: 0.92, h: 0.94 },
  { x: -13.2, y: 2.20, z: -0.4, r: 0.90, h: 0.90 },
  { x: 13.2, y: 2.40, z: -0.2, r: 0.90, h: 0.92 },
  { x: -12.6, y: 3.85, z: -5.2, r: 0.88, h: 0.90 },
  { x: 12.6, y: 3.70, z: -5.4, r: 0.88, h: 0.90 },

  // Front (+Z) arc candles completing the full 360° ring (~-50° to +50°, r 8.4..13.4 m)
  { x: -9.8, y: 3.40, z: 8.6, r: 0.90, h: 0.92 },
  { x: -6.4, y: 1.95, z: 7.4, r: 1.02, h: 1.00 },
  { x: -5.4, y: 2.90, z: 10.2, r: 0.96, h: 0.96 },
  { x: -3.2, y: 2.40, z: 7.8, r: 1.06, h: 1.04 },
  { x: -3.6, y: 3.65, z: 12.8, r: 0.88, h: 0.90 },
  { x: -1.4, y: 1.75, z: 10.6, r: 0.92, h: 0.90 },
  { x: 0.85, y: 2.75, z: 9.6, r: 0.98, h: 0.96 },
  { x: 2.6, y: 2.10, z: 13.1, r: 0.86, h: 0.88 },
  { x: 3.7, y: 3.35, z: 10.5, r: 0.94, h: 0.96 },
  { x: 4.5, y: 1.85, z: 7.4, r: 1.04, h: 1.02 },
  { x: 6.9, y: 2.60, z: 8.8, r: 0.96, h: 0.94 },
  { x: 9.8, y: 3.75, z: 8.9, r: 0.88, h: 0.90 }
];

const BASE_RADIUS = 0.11;
const BASE_HEIGHT = 0.42;

/** Sculpted pillar candle LatheGeometry (origin at bottom center, y = 0..BASE_HEIGHT). */
function buildWaxGeometry() {
  const r = BASE_RADIUS;
  const h = BASE_HEIGHT;
  const pts = [
    new Vector2(0.001, 0.0),
    new Vector2(r * 0.98, 0.0),
    new Vector2(r * 1.02, h * 0.08),
    new Vector2(r * 1.0, h * 0.55),
    new Vector2(r * 0.98, h * 0.88),
    new Vector2(r * 1.03, h * 0.96),
    new Vector2(r * 0.94, h * 1.0),
    new Vector2(r * 0.62, h * 0.93),
    new Vector2(r * 0.14, h * 0.90),
    new Vector2(0.001, h * 0.90)
  ];
  const geo = new LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 36 instanced floating wax pillar candles with flickering HDR flame billboards
 * and 3 pooled warm point lights casting subtle golden bounce on the distant floor.
 */
export class Candles {
  constructor() {
    this.group = new Group();
    this.group.name = 'FloatingCandles';

    const count = CANDLE_LAYOUT.length;
    const phases = new Float32Array(count);
    const anchors = new Float32Array(count * 3);
    const scales = new Float32Array(count);

    /* ---- 1. Instanced wax pillars (1 draw call) ---- */
    const waxGeo = buildWaxGeometry();
    this.waxMaterial = createUniformNodeMaterial(
      {
        name: 'CandleWax',
        fog: false
      },
      {
        uTime: 0
      },
      (u) => {
        const vLocalY = varyingProperty('float', 'vLocalY');
        const vNormalW = varyingProperty('vec3', 'vNormalW');
        const vViewDir = varyingProperty('vec3', 'vViewDir');
        const vFlicker = varyingProperty('float', 'vFlicker');

        const positionNode = Fn(() => {
          const aPhase = attribute('aPhase', 'float');
          vLocalY.assign(clamp(positionGeometry.y.div(BASE_HEIGHT), 0.0, 1.0));
          const bob = sin(u.uTime.mul(0.85).add(aPhase.mul(6.2831))).mul(0.035);
          vFlicker.assign(
            sin(u.uTime.mul(7.2).add(aPhase.mul(31.0)))
              .mul(cos(u.uTime.mul(4.3).add(aPhase.mul(17.0))))
              .mul(0.10)
              .add(0.90)
          );

          // On InstancedMesh, setupPosition() already applied instanceMatrix to
          // positionLocal and normalLocal before positionNode executes.
          const displacedLocal = positionLocal.add(vec3(0.0, bob, 0.0)).toVar();
          const worldPos = modelWorldMatrix.mul(vec4(displacedLocal, 1.0)).xyz;
          vNormalW.assign(safeNorm3(modelWorldMatrix.mul(vec4(normalLocal, 0.0)).xyz));
          vViewDir.assign(safeNorm3(cameraPosition.sub(worldPos)));

          return displacedLocal;
        })();

        const outputNode = Fn(() => {
          const N = safeNorm3(vNormalW);
          const V = safeNorm3(vViewDir);
          const ndv = clamp(dot(N, V), 0.0, 1.0).toVar();

          // Warm creamy wax shading on lower body, glowing warm amber near the flame
          const shadowWax = vec3(0.09, 0.08, 0.09);
          const bodyWax = vec3(0.38, 0.30, 0.22);
          const lit = safePow(ndv, 0.75).mul(0.70).add(0.30);
          const col = mix(shadowWax, bodyWax, lit.mul(vLocalY.mul(0.58).add(0.42))).toVar();

          // Subsurface warm amber translucency glowing down through the upper wax from the flame
          const sss = safePow(smoothstep(0.20, 1.0, vLocalY), 1.75).mul(vFlicker).toVar();
          const warmWax = vec3(0.88, 0.48, 0.16);
          col.addAssign(warmWax.mul(sss).mul(ndv.mul(0.34).add(0.46)));

          // Warm melted wax rim right beneath the wick
          const topRim = smoothstep(0.85, 1.0, vLocalY).mul(vFlicker);
          col.addAssign(vec3(0.92, 0.58, 0.22).mul(topRim).mul(0.45));

          // Slight cool moonlight rim on the side edges
          const fres = safePow(float(1.0).sub(ndv), 2.5);
          col.addAssign(vec3(0.08, 0.13, 0.22).mul(fres).mul(float(1.0).sub(sss.mul(0.7))));

          return vec4(col, 1.0);
        })();

        return { positionNode, outputNode };
      }
    );

    this.waxMesh = new InstancedMesh(waxGeo, this.waxMaterial, count);
    this.waxMesh.layers.set(LAYER.WORLD);
    this.waxMesh.castShadow = false;
    this.waxMesh.receiveShadow = false;
    this.waxMesh.frustumCulled = false;

    const mat4 = new Matrix4();
    for (let i = 0; i < count; i++) {
      const c = CANDLE_LAYOUT[i];
      // Deterministic phase so f00 captures are 100% reproducible
      const phase = ((i * 0.61803398875) % 1.0);
      phases[i] = phase;

      mat4.makeScale(c.r, c.h, c.r);
      mat4.setPosition(c.x, c.y, c.z);
      this.waxMesh.setMatrixAt(i, mat4);

      anchors[i * 3 + 0] = c.x;
      anchors[i * 3 + 1] = c.y + BASE_HEIGHT * c.h * 0.98;
      anchors[i * 3 + 2] = c.z;
      scales[i] = (c.r + c.h) * 0.5;
    }
    this.waxMesh.instanceMatrix.needsUpdate = true;
    waxGeo.setAttribute('aPhase', new InstancedBufferAttribute(phases, 1));
    this.group.add(this.waxMesh);

    /* ---- 2. Instanced flickering HDR flame billboards (1 draw call) ---- */
    const flameGeo = new PlaneGeometry(1, 1);
    flameGeo.setAttribute('aAnchor', new InstancedBufferAttribute(anchors, 3));
    flameGeo.setAttribute('aScale', new InstancedBufferAttribute(scales, 1));
    flameGeo.setAttribute('aPhase', new InstancedBufferAttribute(phases, 1));

    this.flameMaterial = createUniformNodeMaterial(
      {
        name: 'CandleFlame',
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        fog: false
      },
      {
        uTime: 0
      },
      (u) => {
        const vUv = varyingProperty('vec2', 'vUv');
        const vFlicker = varyingProperty('float', 'vFlicker');
        const vPhase = varyingProperty('float', 'vPhase');

        const vertexNode = Fn(() => {
          const aAnchor = attribute('aAnchor', 'vec3');
          const aScale = attribute('aScale', 'float');
          const aPhase = attribute('aPhase', 'float');
          const vertUv = uv();

          vUv.assign(vertUv);
          vPhase.assign(aPhase);

          const bob = sin(u.uTime.mul(0.85).add(aPhase.mul(6.2831))).mul(0.035);
          const sway = sin(u.uTime.mul(5.8).add(aPhase.mul(23.0))).mul(0.012);
          const flicker = float(0.88)
            .add(sin(u.uTime.mul(8.5).add(aPhase.mul(37.0))).mul(0.12))
            .add(sin(u.uTime.mul(14.3).add(aPhase.mul(13.0))).mul(0.06))
            .toVar();
          vFlicker.assign(flicker);

          const center = vec3(aAnchor.x, aAnchor.y.add(bob), aAnchor.z);

          // Camera-facing spherical billboard using view matrix right/up basis
          const col0 = cameraViewMatrix.element(0);
          const col1 = cameraViewMatrix.element(1);
          const col2 = cameraViewMatrix.element(2);
          const right = vec3(col0.x, col1.x, col2.x);
          const up = vec3(col0.y, col1.y, col2.y);

          const quadW = aScale.mul(0.44);
          const quadH = aScale.mul(0.56).mul(flicker.mul(0.06).add(0.94));

          const pos = center
            .add(
              right.mul(
                positionGeometry.x.mul(quadW).add(sway.mul(smoothstep(0.3, 1.0, vertUv.y)))
              )
            )
            .add(up.mul(positionGeometry.y.add(0.18).mul(quadH)));

          return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(pos, 1.0));
        })();

        const outputNode = Fn(() => {
          // Center the teardrop flame inside the larger glow billboard
          const p = vUv.sub(vec2(0.5, 0.36)).mul(vec2(2.6, 2.2)).toVar();

          // Subtle organic flame tip wave
          const tipWobble = sin(u.uTime.mul(9.0).add(vPhase.mul(19.0)).add(p.y.mul(5.0)))
            .mul(0.045)
            .mul(smoothstep(0.0, 0.8, p.y));
          p.x.subAssign(tipWobble);

          // Teardrop SDF: rounded belly near y=0, tapering smoothly to a crisp point at y=+0.55
          const h = clamp(p.y.add(0.22).div(0.82), 0.0, 1.0).toVar();
          const width = mix(0.24, 0.015, safePow(h, 0.82)).mul(
            sin(safePow(h, 0.55).mul(3.14159))
          );
          const xDist = abs(p.x).div(max(width, 0.008)).toVar();
          const yMask = step(-0.22, p.y).mul(step(p.y, 0.62)).toVar();

          // WGSL-safe ascending smoothsteps (smoothstep(a, b, x) == 1 - smoothstep(b, a, x) for a > b)
          const flameShape = float(1.0)
            .sub(smoothstep(0.12, 1.15, xDist))
            .mul(smoothstep(0.0, 0.16, h))
            .mul(float(1.0).sub(smoothstep(0.68, 1.0, h)))
            .mul(yMask)
            .toVar();
          const coreShape = float(1.0)
            .sub(smoothstep(0.0, 0.62, xDist))
            .mul(smoothstep(0.05, 0.26, h))
            .mul(float(1.0).sub(smoothstep(0.32, 0.82, h)))
            .mul(yMask)
            .toVar();

          // Soft radial golden bloom halo centered on the flame belly
          const dGlow = length(vUv.sub(vec2(0.5, 0.42)).mul(vec2(2.1, 1.9))).toVar();
          const halo = exp(dGlow.mul(dGlow).mul(-4.2))
            .mul(0.62)
            .add(exp(dGlow.mul(-2.6)).mul(0.22))
            .toVar();

          // HDR emission values (> 1.0 triggers bloom cleanly without blooming the arena)
          const outerCol = vec3(1.9, 0.68, 0.14);
          const midCol = vec3(2.8, 1.75, 0.55);
          const coreCol = vec3(3.6, 3.25, 2.15);
          const haloCol = vec3(1.15, 0.52, 0.12);

          const col = haloCol.mul(halo).toVar();
          col.addAssign(mix(outerCol, midCol, smoothstep(0.1, 0.7, flameShape)).mul(flameShape));
          col.addAssign(coreCol.mul(coreShape));

          // Tiny subtle blue base right at the wick
          const wickD = p.sub(vec2(0.0, -0.14));
          const wickBlue = exp(dot(wickD, wickD).mul(-90.0));
          col.addAssign(vec3(0.25, 0.45, 1.1).mul(wickBlue).mul(0.4));

          col.mulAssign(vFlicker);
          const alpha = clamp(halo.add(flameShape), 0.0, 1.0).toVar();
          Discard(alpha.lessThan(0.004));
          return vec4(col, alpha);
        })();

        return { vertexNode, outputNode };
      }
    );

    this.flameMesh = new InstancedMesh(flameGeo, this.flameMaterial, count);
    this.flameMesh.layers.set(LAYER.VFX);
    this.flameMesh.renderOrder = 2;
    this.flameMesh.frustumCulled = false;

    const identity = new Matrix4();
    for (let i = 0; i < count; i++) this.flameMesh.setMatrixAt(i, identity);
    this.flameMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.flameMesh);

    /* ---- 3. Three pooled warm ambient point lights for subtle distant floor kiss ---- */
    this.lights = [];
    const lightConfigs = [
      { x: -6.4, y: 2.9, z: -11.5, base: 1.25, dist: 14, phase: 0.2 },
      { x: 0.6, y: 2.8, z: -12.8, base: 1.05, dist: 14, phase: 2.1 },
      { x: 6.4, y: 3.2, z: -10.8, base: 1.35, dist: 14, phase: 4.4 }
    ];
    for (const lc of lightConfigs) {
      const light = new PointLight(0xffa44d, lc.base, lc.dist, 2);
      light.position.set(lc.x, lc.y, lc.z);
      light.castShadow = false;
      this.group.add(light);
      this.lights.push({ light, base: lc.base, phase: lc.phase });
    }
  }

  update(elapsed) {
    this.waxMaterial.uniforms.uTime.value = elapsed;
    this.flameMaterial.uniforms.uTime.value = elapsed;

    for (let i = 0; i < this.lights.length; i++) {
      const entry = this.lights[i];
      const flicker =
        0.92 +
        0.05 * Math.sin(elapsed * 6.5 + entry.phase) +
        0.03 * Math.sin(elapsed * 11.3 + entry.phase * 2.1);
      entry.light.intensity = entry.base * flicker;
    }
  }

  dispose() {
    this.waxMesh.geometry.dispose();
    this.waxMaterial.dispose();
    this.flameMesh.geometry.dispose();
    this.flameMaterial.dispose();
    for (const entry of this.lights) entry.light.parent?.remove(entry.light);
    this.lights.length = 0;
  }
}
