import {
  Mesh,
  PlaneGeometry,
  AdditiveBlending,
  Color,
  DoubleSide
} from 'three/webgpu';
import {
  Fn,
  Discard,
  float,
  vec2,
  vec3,
  vec4,
  abs,
  clamp,
  cos,
  dot,
  fwidth,
  length,
  max,
  min,
  mix,
  sign,
  sin,
  smoothstep,
  step,
  uv
} from 'three/tsl';
import { fbm3, voronoi2 } from '../shaders/tsl/noise.js';
import { safeAtan2, safePow, safeSqrt } from '../shaders/tsl/safe.js';
import { createUniformNodeMaterial } from '../materials/nodeShaderHelper.js';
import { LAYER } from '../core/Layers.js';
import { settings } from '../config/settings.js';
import { getColor } from '../utils/color.js';

const TAU = 6.28318530718;

const sdBox = /*@__PURE__*/ Fn(([p_in, b_in]) => {
  const d = abs(vec2(p_in)).sub(vec2(b_in));
  return length(max(d, 0.0)).add(min(max(d.x, d.y), 0.0));
});

/* iq's exact triangle SDF — needed because the head is a wide, shallow wedge
   where a cheap half-plane intersection leaves visible corner artefacts. */
const sdTriangle = /*@__PURE__*/ Fn(([p_in, p0_in, p1_in, p2_in]) => {
  const p = vec2(p_in);
  const p0 = vec2(p0_in);
  const p1 = vec2(p1_in);
  const p2 = vec2(p2_in);

  const e0 = p1.sub(p0).toVar();
  const e1 = p2.sub(p1).toVar();
  const e2 = p0.sub(p2).toVar();
  const v0 = p.sub(p0).toVar();
  const v1 = p.sub(p1).toVar();
  const v2 = p.sub(p2).toVar();

  const pq0 = v0.sub(e0.mul(clamp(dot(v0, e0).div(max(dot(e0, e0), 1e-8)), 0.0, 1.0)));
  const pq1 = v1.sub(e1.mul(clamp(dot(v1, e1).div(max(dot(e1, e1), 1e-8)), 0.0, 1.0)));
  const pq2 = v2.sub(e2.mul(clamp(dot(v2, e2).div(max(dot(e2, e2), 1e-8)), 0.0, 1.0)));

  const s = sign(e0.x.mul(e2.y).sub(e0.y.mul(e2.x))).toVar();
  const d0 = vec2(dot(pq0, pq0), s.mul(v0.x.mul(e0.y).sub(v0.y.mul(e0.x))));
  const d1 = vec2(dot(pq1, pq1), s.mul(v1.x.mul(e1.y).sub(v1.y.mul(e1.x))));
  const d2 = vec2(dot(pq2, pq2), s.mul(v2.x.mul(e2.y).sub(v2.y.mul(e2.x))));
  const d = min(min(d0, d1), d2);
  return safeSqrt(d.x).negate().mul(sign(d.y));
});

/**
 * Build the AimIndicator TSL node graph.
 *
 * The whole indicator is one signed-distance field evaluated in metres:
 * `vUv` is remapped so `p.y` is distance from the caster along the aim line
 * and `p.x` is lateral offset, both in world metres. Every control in
 * `settings.aim` is therefore a real measurement rather than a UV fraction.
 */
function buildAimNodes(u) {
  const outputNode = Fn(() => {
    /* ---- uv → metres, measured from the caster ---- */
    const vUv = uv();
    const p = vec2(
      vUv.x.sub(0.5).mul(u.uQuadWidth),
      float(1.0).sub(vUv.y).mul(u.uQuadLength).sub(u.uQuadBack)
    ).toVar();

    const length_ = max(u.uLength, u.uStart.add(0.05)).toVar();
    const headLen = min(u.uHeadLength, length_.sub(u.uStart)).toVar();
    const headBase = length_.sub(headLen).toVar();

    /* ---- silhouette ---- */
    const shaft = sdBox(
      p.sub(vec2(0.0, u.uStart.add(headBase).mul(0.5))),
      vec2(u.uShaftWidth, max(0.001, headBase.sub(u.uStart).mul(0.5)))
    );
    const head = sdTriangle(
      p,
      vec2(u.uHeadWidth.negate(), headBase),
      vec2(u.uHeadWidth, headBase),
      vec2(0.0, length_)
    );
    const d = min(shaft, head).sub(u.uRound).toVar();

    // fwidth evaluated in uniform control flow (before any Discard) and
    // clamped >= 1e-5 so WGSL smoothstep edges never coincide.
    const aa = max(fwidth(d).add(u.uSoftness), 1e-5).toVar();
    const body = float(1.0).sub(smoothstep(aa.negate(), aa, d));
    const outline = float(1.0).sub(smoothstep(u.uEdge, u.uEdge.add(aa), abs(d)));

    /* ---- interior wash ---- */
    // Brighter toward the rim: a flat fill reads as a decal, a rim-weighted one
    // reads as a volume of light lying on the floor.
    const depth = clamp(d.negate().div(max(u.uShaftWidth, 0.05)), 0.0, 1.0);
    const interior = safePow(float(1.0).sub(depth), u.uFillFalloff).toVar();

    // Chevrons running toward the tip. Skewing the phase by |x| turns the flat
    // bands into arrowheads that all point the same way the cast does.
    const phase = p.y.sub(abs(p.x).mul(0.55)).sub(u.uTime.mul(u.uScrollSpeed)).mul(u.uStripes);
    const bandRaw = cos(phase.mul(TAU)).mul(0.5).add(0.5);
    const band = safePow(bandRaw, mix(1.0, 9.0, u.uStripeSharp));

    const frost = fbm3(vec3(p.mul(u.uNoiseScale), u.uTime.mul(u.uNoiseSpeed)))
      .mul(0.5)
      .add(0.5);
    const cell = voronoi2(p.mul(u.uCrystalScale).add(13.7));
    const plates = float(1.0).sub(smoothstep(0.0, 0.32, cell.x));

    const wash = interior.toVar();
    wash.mulAssign(mix(1.0, band, u.uStripeDepth));
    wash.mulAssign(mix(1.0, frost, u.uNoise));
    wash.addAssign(plates.mul(u.uCrystals).mul(0.35).mul(interior));
    wash.mulAssign(u.uPulse.mul(sin(u.uTime.mul(u.uPulseSpeed).mul(TAU))).add(1.0));

    /* ---- furniture ---- */
    const radius = length(p).toVar();
    const ring = float(1.0)
      .sub(smoothstep(0.0, max(u.uBaseRingWidth, 1e-5), abs(radius.sub(u.uBaseRing))))
      .mul(step(1e-5, u.uBaseRingWidth));

    // A cap arc at maximum reach, clipped to the width of the head so it reads
    // as a range marker instead of a full circle.
    const arcLo = u.uHeadWidth.mul(1.1);
    const arcHi = max(u.uHeadWidth.mul(2.2), arcLo.add(1e-5));
    const arc = float(1.0)
      .sub(smoothstep(0.0, 0.05, abs(radius.sub(length_))))
      .mul(float(1.0).sub(smoothstep(arcLo, arcHi, abs(p.x))))
      .mul(u.uRangeArc);

    // A six-fold frost rosette pinned to the impact point.
    const q = p.sub(vec2(0.0, length_)).toVar();
    const qr = length(q).toVar();
    const qa = safeAtan2(q.y, q.x).add(u.uTime.mul(u.uTipSpin).mul(TAU));
    const spokes = smoothstep(0.86, 1.0, abs(cos(qa.mul(3.0))))
      .mul(float(1.0).sub(smoothstep(0.0, max(u.uTipGlyphSize, 1e-5), qr)))
      .mul(step(1e-5, u.uTipGlyphSize));
    const glyphRing = float(1.0).sub(
      smoothstep(0.0, 0.045, abs(qr.sub(u.uTipGlyphSize.mul(0.5))))
    );
    const glyph = max(spokes, glyphRing).mul(u.uTipGlyph);

    /* ---- the sweep-out when the cast is armed ---- */
    const front = u.uReveal.mul(length_.add(u.uTipGlyphSize)).toVar();
    const sweep = float(1.0).sub(smoothstep(front.sub(0.15), front.add(0.25), p.y));
    const sweepEdge = float(1.0)
      .sub(smoothstep(0.0, 0.35, abs(p.y.sub(front))))
      .mul(step(u.uReveal, 0.999))
      .toVar();

    /* ---- assemble ---- */
    const fill = body.mul(wash).mul(u.uFill).toVar();
    const lines = outline.mul(u.uEdgeGlow).add(ring).add(arc).add(glyph).toVar();

    const alpha = clamp(fill.add(lines).add(sweepEdge.mul(0.6)), 0.0, 1.0)
      .mul(sweep)
      .mul(u.uOpacity)
      .toVar();
    Discard(alpha.lessThan(0.004));

    const baseColor = u.uColorEdge.mul(fill).add(u.uColorCore.mul(lines.add(sweepEdge)));
    const color = mix(baseColor, u.uColorInvalid.mul(fill.add(lines).add(sweepEdge)), u.uInvalid);

    return vec4(color.mul(u.uGlobalGlow), alpha);
  })();

  return { outputNode };
}

/**
 * The ground arrow drawn while a cast is armed.
 *
 * One quad, one shader, no textures. The quad is re-sized and re-oriented every
 * frame from the live `settings.aim` block and the current aim, so dragging any
 * slider in the editor reshapes the arrow under the cursor immediately.
 */
export class AimIndicator {
  constructor() {
    // Unit space: x ∈ [-0.5, 0.5], z ∈ [0, 1], facing up. Local +Z is the aim
    // direction, so orienting the arrow is a single yaw.
    this.geometry = new PlaneGeometry(1, 1, 1, 1)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, 0.5);

    this.material = createUniformNodeMaterial(
      {
        name: 'AimIndicator',
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: AdditiveBlending,
        side: DoubleSide
      },
      {
        uQuadLength: 10,
        uQuadWidth: 6,
        uQuadBack: 1,
        uLength: 8,
        uStart: 0.9,
        uShaftWidth: 0.42,
        uHeadLength: 2.6,
        uHeadWidth: 1.35,
        uRound: 0.12,
        uEdge: 0.09,
        uEdgeGlow: 2.6,
        uSoftness: 0.06,
        uFill: 0.3,
        uFillFalloff: 1.1,
        uStripes: 0.55,
        uStripeSharp: 0.62,
        uStripeDepth: 0.55,
        uScrollSpeed: 2.4,
        uPulse: 0.28,
        uPulseSpeed: 2.2,
        uNoise: 0.45,
        uNoiseScale: 1.6,
        uNoiseSpeed: 0.35,
        uCrystals: 0.55,
        uCrystalScale: 2.4,
        uBaseRing: 0.62,
        uBaseRingWidth: 0.06,
        uTipGlyph: 0.9,
        uTipGlyphSize: 1.15,
        uTipSpin: 0.45,
        uRangeArc: 0.55,
        uReveal: 0,
        uInvalid: 0,
        uOpacity: 1,
        uColorCore: new Color(0.92, 0.98, 1),
        uColorEdge: new Color(0.24, 0.7, 1),
        uColorInvalid: new Color(1, 0.41, 0.36)
      },
      buildAimNodes
    );

    this.mesh = new Mesh(this.geometry, this.material);
    this.mesh.name = 'AimIndicator';
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.renderOrder = 5; // under the VFX, over the floor
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get object3D() {
    return this.mesh;
  }

  /**
   * Place and re-shape the arrow.
   *
   * @param {THREE.Vector3} origin  the caster's feet
   * @param {number} yaw            heading of the aim line, radians about +Y
   * @param {number} distance       cast distance, metres
   * @param {number} reveal         0..1 sweep-out
   * @param {boolean} valid         false tints the arrow to `colorInvalid`
   */
  update(origin, yaw, distance, reveal, valid) {
    const a = settings.aim;
    const u = this.material.uniforms;

    // The quad has to hold the widest thing the shader draws, plus the ring that
    // sits *behind* the caster and the rosette that sits *past* the tip.
    const back = Math.max(a.baseRing, 0.2) + 0.4;
    const forward = distance + Math.max(a.tipGlyphSize, 0.3) + 0.5;
    const halfWidth =
      Math.max(a.headWidth, a.shaftWidth, a.baseRing, a.tipGlyphSize) + a.edge + a.round + 0.5;

    const quadLength = back + forward;
    const quadWidth = halfWidth * 2;

    u.uQuadLength.value = quadLength;
    u.uQuadWidth.value = quadWidth;
    u.uQuadBack.value = back;
    u.uLength.value = distance;
    u.uStart.value = a.startOffset;
    u.uShaftWidth.value = a.shaftWidth;
    u.uHeadLength.value = a.headLength;
    u.uHeadWidth.value = a.headWidth;
    u.uRound.value = a.round;
    u.uEdge.value = a.edge;
    u.uEdgeGlow.value = a.edgeGlow;
    u.uSoftness.value = a.softness;
    u.uFill.value = a.fill;
    u.uFillFalloff.value = a.fillFalloff;
    u.uStripes.value = a.stripes;
    u.uStripeSharp.value = a.stripeSharp;
    u.uStripeDepth.value = a.stripeDepth;
    u.uScrollSpeed.value = a.scrollSpeed;
    u.uPulse.value = a.pulse;
    u.uPulseSpeed.value = a.pulseSpeed;
    u.uNoise.value = a.noise;
    u.uNoiseScale.value = a.noiseScale;
    u.uNoiseSpeed.value = a.noiseSpeed;
    u.uCrystals.value = a.crystals;
    u.uCrystalScale.value = a.crystalScale;
    u.uBaseRing.value = a.baseRing;
    u.uBaseRingWidth.value = a.baseRingWidth;
    u.uTipGlyph.value = a.tipGlyph;
    u.uTipGlyphSize.value = a.tipGlyphSize;
    u.uTipSpin.value = a.tipSpin;
    u.uRangeArc.value = a.rangeArc;
    u.uReveal.value = reveal;
    u.uInvalid.value = valid ? 0 : 1;
    u.uOpacity.value = a.opacity * settings.global.opacity;
    u.uColorCore.value.copy(getColor(a.colorCore));
    u.uColorEdge.value.copy(getColor(a.colorEdge));
    u.uColorInvalid.value.copy(getColor(a.colorInvalid));

    // Slide the quad back so the base ring is not clipped by its own near edge.
    this.mesh.position.set(
      origin.x - Math.sin(yaw) * back,
      a.height,
      origin.z - Math.cos(yaw) * back
    );
    this.mesh.rotation.set(0, yaw, 0);
    this.mesh.scale.set(quadWidth, 1, quadLength);
  }

  setVisible(visible) {
    this.mesh.visible = visible;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
