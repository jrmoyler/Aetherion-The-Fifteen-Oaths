import {
  InstancedMesh,
  InstancedBufferAttribute,
  PlaneGeometry,
  Matrix4,
  AdditiveBlending,
  DoubleSide,
  Vector3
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
  floor,
  length,
  max,
  mix,
  select,
  sin,
  smoothstep,
  uv,
  varyingProperty,
  positionGeometry,
  modelWorldMatrix,
  cameraViewMatrix,
  cameraProjectionMatrix
} from 'three/tsl';
import { settings } from '../config/settings.js';
import { curlNoise } from '../shaders/tsl/noise.js';
import { createUniformNodeMaterial } from '../materials/nodeShaderHelper.js';
import { LAYER } from '../core/Layers.js';
import { createRng } from '../utils/rng.js';

const COUNT = 2600;
const VOLUME = new Vector3(46, 14, 46);

/**
 * Ambient floating dust.
 *
 * A single instanced camera-facing quad draw call calibrated in view space to
 * match the exact WebGL `gl_PointSize` perspective pixel diameter (WebGPU locks
 * native point primitives to 1x1 px). All drift, curl, twinkle, and volume
 * wrapping happen in the vertex stage so CPU cost per frame is one uniform write.
 */
export class DustMotes {
  constructor() {
    const geometry = new PlaneGeometry(1, 1);

    const positions = new Float32Array(COUNT * 3);
    const seeds = new Float32Array(COUNT);

    const dustRng = createRng(42);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3 + 0] = (dustRng.random() - 0.5) * VOLUME.x;
      positions[i * 3 + 1] = dustRng.random() * VOLUME.y;
      positions[i * 3 + 2] = (dustRng.random() - 0.5) * VOLUME.z;
      seeds[i] = dustRng.random();
    }

    geometry.setAttribute('aPos', new InstancedBufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));

    this.material = createUniformNodeMaterial(
      {
        name: 'DustMotes',
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        fog: false
      },
      {
        uTime: 0,
        uAmount: 1,
        uSize: 20,
        uPixelRatio: 1,
        uVolume: VOLUME.clone()
      },
      (u) => {
        const vUv = varyingProperty('vec2', 'vUv');
        const vAlpha = varyingProperty('float', 'vAlpha');
        const vSeed = varyingProperty('float', 'vSeed');

        const vertexNode = Fn(() => {
          const aPos = attribute('aPos', 'vec3');
          const aSeed = attribute('aSeed', 'float');

          vUv.assign(uv());
          vSeed.assign(aSeed);

          const p = aPos.toVar();
          const vy = max(u.uVolume.y, 1e-4).toVar();

          // Slow buoyant drift with a curl-noise wobble (GLSL floor-based mod).
          const t = u.uTime.mul(float(0.05).add(aSeed.mul(0.06)));
          const driftRaw = u.uTime.mul(float(0.12).add(aSeed.mul(0.25)));
          const driftMod = driftRaw.sub(vy.mul(floor(driftRaw.div(vy))));
          const ySum = p.y.add(driftMod);
          p.y.assign(ySum.sub(vy.mul(floor(ySum.div(vy)))));
          p.addAssign(curlNoise(p.mul(0.06).add(vec3(0.0, t, 0.0))).mul(1.35));

          const worldPos = modelWorldMatrix.mul(vec4(p, 1.0));
          const mv = cameraViewMatrix.mul(worldPos).toVar();
          const dist = mv.z.negate().toVar();

          // Twinkle + distance falloff (WGSL-safe ascending smoothstep).
          const twinkle = sin(
            u.uTime.mul(float(1.1).add(aSeed.mul(2.6))).add(aSeed.mul(40.0))
          )
            .mul(0.45)
            .add(0.55);
          const farFade = float(1.0).sub(smoothstep(12.0, 90.0, dist));
          const nearFade = smoothstep(0.5, 4.0, dist);
          vAlpha.assign(twinkle.mul(farFade).mul(nearFade));

          // Calibrated view-space quad diameter matching WebGL gl_PointSize:
          // gl_PointSize = uSize * uPixelRatio * (0.35 + aSeed * 0.9) / max(dist, 1.0)
          // Projected pixel height = (worldDiam * P[1][1] / dist) * (resY / 2) == ptSize.
          const ptSize = u.uSize
            .mul(u.uPixelRatio)
            .mul(float(0.35).add(aSeed.mul(0.9)))
            .div(max(dist, 1.0));
          const projY = max(abs(cameraProjectionMatrix.element(1).y), 1e-4);
          const resY = max(u.uResolution.y, 1.0);
          const visible = select(dist.greaterThan(0.5), float(1.0), float(0.0));
          const worldDiam = ptSize.mul(2.0).mul(max(dist, 0.0)).div(resY.mul(projY)).mul(visible);

          const mvCorner = vec4(mv.xy.add(positionGeometry.xy.mul(worldDiam)), mv.z, 1.0);
          return cameraProjectionMatrix.mul(mvCorner);
        })();

        const outputNode = Fn(() => {
          const pUv = vUv.sub(0.5);
          const d = length(pUv).toVar();
          Discard(d.greaterThan(0.5));
          // smoothstep(0.5, 0.02, d) == 1 - smoothstep(0.02, 0.5, d)
          const mask = float(1.0).sub(smoothstep(0.02, 0.5, d));
          const tint = mix(vec3(1.0, 0.93, 0.78), vec3(0.78, 0.9, 1.0), vSeed);
          const a = mask.mul(vAlpha).mul(u.uAmount).mul(0.3).toVar();
          Discard(a.lessThan(0.002));
          return vec4(tint, a);
        })();

        return { vertexNode, outputNode };
      }
    );

    // Keep property name `.points` so App.js mounts, anchors, and disposes it identically.
    this.points = new InstancedMesh(geometry, this.material, COUNT);
    const identity = new Matrix4();
    for (let i = 0; i < COUNT; i++) this.points.setMatrixAt(i, identity);
    this.points.instanceMatrix.needsUpdate = true;

    this.points.frustumCulled = false;
    this.points.layers.set(LAYER.VFX);
    this.points.renderOrder = -1;
    this.points.name = 'DustMotes';
  }

  setPixelRatio(ratio) {
    this.material.uniforms.uPixelRatio.value = ratio;
  }

  update(elapsed, anchor) {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uAmount.value = settings.environment.dustAmount;
    // Keep the volume centred on the action without re-uploading positions.
    if (anchor) this.points.position.set(anchor.x, 0, anchor.z);
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
