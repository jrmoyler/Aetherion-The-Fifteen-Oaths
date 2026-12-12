import {
  Group,
  Mesh,
  PlaneGeometry,
  AdditiveBlending,
  Color,
  DoubleSide,
  Vector3
} from 'three/webgpu';
import {
  Fn,
  If,
  Discard,
  float,
  vec2,
  vec3,
  vec4,
  abs,
  clamp,
  cos,
  fract,
  fwidth,
  length,
  max,
  mix,
  select,
  sin,
  smoothstep,
  step,
  uv,
  varyingProperty,
  positionGeometry,
  cameraViewMatrix,
  cameraProjectionMatrix
} from 'three/tsl';
import { fbm3, ridged } from '../shaders/tsl/noise.js';
import { safeAtan2, safePow, sq } from '../shaders/tsl/safe.js';
import { createUniformNodeMaterial } from '../materials/nodeShaderHelper.js';
import { createBoltRibbonGeometry } from '../assets/ProceduralGeometry.js';
import { LAYER } from '../core/Layers.js';
import { settings } from '../config/settings.js';
import { getColor } from '../utils/color.js';
import { saturate, Easing } from '../utils/math.js';

const TAU = 6.283185307179586;

/**
 * The footprint: one signed-distance ring evaluated in **metres**.
 *
 * `vUv` is remapped so `p` is the offset from the target point in world metres,
 * with `p.y` running along the aim heading — the quad carries the caster's yaw,
 * so the long reticle arm points downrange. Every control in `settings.zone` is
 * therefore a real measurement: the boundary stays 0.34 m thick whether the
 * footprint is 2 m or 8 m across, which is the entire point of drawing it.
 *
 * The band is split about the nominal radius by `uBias` rather than centred on
 * it, because the number the player is judging is *where the edge of the effect
 * is* — growing the band inward keeps its outer lip honest.
 */
function buildZoneDiscNodes(u) {
  const outputNode = Fn(() => {
    /* ---- uv → metres, measured from the target; +y is downrange ---- */
    const vUv = uv();
    const p = vec2(vUv.x.sub(0.5), float(0.5).sub(vUv.y)).mul(u.uQuadSize).toVar();
    const d = length(p).toVar();

    const outer = u.uRadius.add(u.uBoundary.mul(u.uBias)).toVar();
    const inner = max(0.01, u.uRadius.sub(u.uBoundary.mul(float(1.0).sub(u.uBias)))).toVar();

    // Evaluate fwidth in uniform control flow (before Discard) and clamp >= 1e-5
    // so WGSL smoothstep edges are always strictly ordered.
    const aa = max(fwidth(d).add(u.uSoftness), 1e-5).toVar();
    Discard(d.greaterThan(outer.add(aa.mul(3.0))));

    /* ---- the band that *is* the footprint ---- */
    const band = float(1.0)
      .sub(smoothstep(outer.sub(aa), outer.add(aa), d))
      .mul(smoothstep(inner.sub(aa), inner.add(aa), d));
    // A hard liner on the inside lip: the band alone reads soft at a distance,
    // and the inside lip is the line the player is actually measuring against.
    const liner = float(1.0).sub(smoothstep(u.uLiner, u.uLiner.add(aa), abs(d.sub(inner))));

    const interior = float(1.0).sub(smoothstep(inner.sub(aa), inner.add(aa), d)).toVar();
    const radial = clamp(d.div(inner), 0.0, 1.0).toVar();

    /* ---- the wash inside it ---- */
    // Weighted to the rim: a flat disc reads as a decal lying on the floor, a
    // rim-weighted one reads as a volume standing inside the boundary.
    const wash = safePow(radial, u.uFillFalloff).toVar();
    const n = fbm3(vec3(p.mul(u.uNoiseScale), u.uTime.mul(0.2)))
      .mul(0.5)
      .add(0.5);
    wash.mulAssign(mix(1.0, n, u.uNoise));

    // Contour rings travelling outward — the read that says "this is a field
    // with a size", not a puddle.
    const ringPhase = radial.mul(u.uRings).sub(u.uTime.mul(u.uRingSpeed));
    const ringLo = float(1.0).sub(max(u.uRingWidth, 1e-5));
    const ring = smoothstep(ringLo, 1.0, cos(ringPhase.mul(TAU)).mul(0.5).add(0.5)).mul(
      step(1e-5, u.uRingWidth)
    );

    // Filaments crawling over the interior, sampled in the *plane* and domain
    // warped. Sampling on atan() would hand every radius along a bearing the
    // same value and draw dead-straight spokes — a firework, not a field.
    const warp = fbm3(vec3(p.mul(0.4), u.uTime.mul(0.15).add(3.1))).mul(0.6);
    const fil = ridged(vec3(p.mul(u.uCrawlScale).add(warp), u.uTime.mul(u.uCrawlSpeed)), 4);
    const veins = smoothstep(0.68, 0.95, fil);

    wash.addAssign(ring.mul(0.4));
    wash.addAssign(veins.mul(u.uCrawl).mul(radial.mul(0.7).add(0.3)));

    /* ---- furniture ---- */
    const ang = safeAtan2(p.y, p.x).div(TAU).add(0.5).toVar();

    // Ticks stepping around the boundary. Deliberate radial marks, so this is
    // the one place an angular function is the right tool.
    const tickPhase = fract(ang.mul(u.uTicks).add(u.uTime.mul(u.uTickSpin).mul(u.uTicks)));
    const tickInnerMask = smoothstep(inner.sub(max(u.uTickLength, 1e-5)), inner, d).mul(
      step(1e-5, u.uTickLength)
    );
    const tickOuterMask = float(1.0).sub(smoothstep(inner, max(outer, inner.add(1e-5)), d));
    const tick = float(1.0)
      .sub(smoothstep(u.uTickWidth, u.uTickWidth.add(0.06), tickPhase))
      .mul(tickInnerMask)
      .mul(tickOuterMask);

    // A slow sweep, trailing rather than symmetric, so it reads as rotating.
    // The second term feathers the wrap point: without it the tail meets the
    // head at full brightness and the sweep reads as a hard wedge.
    const sweepPhase = fract(ang.sub(u.uTime.mul(u.uSweepSpeed))).toVar();
    const sp2 = sq(float(1.0).sub(sweepPhase));
    const sp6 = sp2.mul(sp2).mul(sp2);
    const sweep = sp6.mul(smoothstep(0.0, 0.05, sweepPhase)).mul(u.uSweep).mul(interior);

    const core = float(1.0)
      .sub(smoothstep(0.0, max(u.uCoreSize, 1e-5), d))
      .mul(step(1e-5, u.uCoreSize))
      .mul(u.uCore);
    const coreRing = float(1.0)
      .sub(smoothstep(0.02, 0.045, abs(d.sub(u.uCoreSize.mul(0.8)))))
      .mul(u.uCore)
      .mul(0.8);

    // Four arms out of the core, the downrange one longer: with the quad yawed
    // onto the aim, that arm is the heading.
    const isDownrange = step(0.0, p.y).mul(step(abs(p.x), abs(p.y)));
    const armLength = u.uCrosshairLength.mul(mix(1.0, 1.8, isDownrange)).toVar();
    const armCross = max(
      float(1.0).sub(smoothstep(0.02, 0.05, abs(p.x))),
      float(1.0).sub(smoothstep(0.02, 0.05, abs(p.y)))
    );
    const armLo = armLength.mul(0.25);
    const armHi = max(armLength, armLo.add(1e-5));
    const armOuter = float(1.0).sub(smoothstep(armLo, armHi, d)).mul(step(1e-5, armLength));
    const coreLo = u.uCoreSize.mul(0.5);
    const coreHi = max(u.uCoreSize, coreLo.add(1e-5));
    const armInner = smoothstep(coreLo, coreHi, d);
    const arms = armCross.mul(armOuter).mul(armInner).mul(u.uCrosshair);

    /* ---- assemble ---- */
    const breathe = u.uPulse.mul(sin(u.uTime.mul(u.uPulseSpeed).mul(TAU))).add(1.0).toVar();
    const fill = interior.mul(wash).mul(u.uFill).mul(breathe).toVar();
    const lines = liner
      .mul(1.3)
      .add(tick)
      .add(core)
      .add(coreRing)
      .add(arms)
      .add(sweep)
      .mul(breathe)
      .toVar();
    const edge = band.mul(u.uBoundaryGlow).mul(breathe).toVar();

    const alpha = clamp(fill.add(lines).add(edge), 0.0, 1.0)
      .mul(u.uOpacity)
      .mul(u.uReveal)
      .toVar();
    Discard(alpha.lessThan(0.004));

    // The band is drawn halfway between the two colours rather than in the core
    // white the rest of the furniture uses. At the glow it needs to read as the
    // thickest thing on screen it would otherwise clip flat, and the ability
    // loses the one cue that says which cast this circle belongs to.
    const baseColor = u.uColorEdge
      .mul(fill)
      .add(u.uColorCore.mul(lines))
      .add(mix(u.uColorEdge, u.uColorCore, 0.5).mul(edge));
    const color = mix(baseColor, u.uColorInvalid.mul(fill.add(lines).add(edge)), u.uInvalid);

    return vec4(color.mul(u.uGlobalGlow), alpha);
  })();

  return { outputNode };
}

/**
 * The reach ring, drawn on the bolt's ribbon strip bent into a circle.
 *
 * A quad big enough to hold a 20 m range would be 40 m across and shade a
 * screenful of discarded fragments for one thin line; a strip costs the ring
 * itself and nothing else. `(t, side)` arrives as "how far around" and "which
 * lip", and comes out as a world position — same contract as every other
 * parametric mesh in the project.
 */
function buildReachRingNodes(u) {
  const vAngle = varyingProperty('float', 'vAngle');
  const vSide = varyingProperty('float', 'vSide');

  const vertexNode = Fn(() => {
    const t = positionGeometry.x;
    const side = positionGeometry.y;
    vAngle.assign(t);
    vSide.assign(side);

    const a = t.add(u.uTime.mul(u.uSpin)).mul(TAU);
    const dir = vec3(sin(a), 0.0, cos(a));
    const world = u.uCentre.add(dir.mul(u.uRadius.add(side.mul(u.uWidth))));

    return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(world, 1.0)));
  })();

  const outputNode = Fn(() => {
    const profileBase = float(1.0).sub(clamp(abs(vSide), 0.0, 1.0)).toVar();
    const profile = select(profileBase.greaterThan(0.0), safePow(profileBase, 1.6), float(0.0)).toVar();

    // The dash pattern is welded to the strip's own parameter, and the vertex
    // shader is what rotates the strip — so the dashes creep with the ring
    // rather than sitting still in the world while it turns under them.
    const dash = float(1.0).toVar();
    If(u.uDashes.greaterThan(0.5), () => {
      const phase = fract(vAngle.mul(u.uDashes));
      const dashLo = float(1.0).sub(u.uDashGap);
      dash.assign(float(1.0).sub(smoothstep(dashLo, dashLo.add(0.12), phase)));
    });

    // The lead marker is pinned to a *world* bearing, so it has to undo the
    // spin the vertex shader applied. Shortest way round, 0..0.5.
    const world = fract(vAngle.add(u.uTime.mul(u.uSpin)));
    const delta = abs(fract(world.sub(u.uLead).add(0.5)).sub(0.5));
    const lead = float(1.0).sub(smoothstep(0.0, 0.12, delta)).mul(u.uLeadStrength).toVar();

    const alpha = profile
      .mul(dash.mul(u.uIntensity).add(lead))
      .mul(u.uReveal)
      .mul(u.uOpacity)
      .toVar();
    Discard(alpha.lessThan(0.004));

    const baseColor = mix(u.uColorEdge, u.uColorCore, clamp(lead.add(profile.mul(0.4)), 0.0, 1.0));
    const color = mix(baseColor, u.uColorInvalid, u.uInvalid);

    return vec4(color.mul(u.uGlobalGlow), clamp(alpha, 0.0, 1.0));
  })();

  return { vertexNode, outputNode };
}

/**
 * The ground circle drawn while a **far cast** is armed.
 *
 * Two parametric meshes and no textures: the footprint at the cursor, and the
 * reach ring at the caster's feet. Both are rebuilt from the live
 * `settings.zone` block every frame, so dragging any slider reshapes the circle
 * under the cursor immediately — and dragging the ability's own `zoneRadius`
 * resizes the promise the indicator is making.
 *
 * The footprint snaps out past its radius and settles back when the cast is
 * armed. That overshoot is the whole personality of the indicator: a circle
 * that grows linearly reads as a UI element, one that slams out reads as
 * something the caster did.
 */
export class ZoneIndicator {
  constructor() {
    this.group = new Group();
    this.group.name = 'ZoneIndicator';
    this.group.matrixAutoUpdate = false;

    /* ---- the footprint ---- */
    // Unit square in the ground plane, centred: local +Z is the aim heading, so
    // placing it is a yaw and a scale.
    this.discGeometry = new PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2);
    this.discMaterial = createUniformNodeMaterial(
      {
        name: 'ZoneFootprint',
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: AdditiveBlending,
        side: DoubleSide
      },
      {
        uQuadSize: 12,
        uRadius: 4.4,
        uBoundary: 0.34,
        uBias: 0.35,
        uBoundaryGlow: 2.4,
        uLiner: 0.05,
        uSoftness: 0.05,
        uFill: 0.18,
        uFillFalloff: 1.5,
        uRings: 2,
        uRingWidth: 0.05,
        uRingSpeed: 0.35,
        uCrawl: 0.6,
        uCrawlScale: 1.3,
        uCrawlSpeed: 0.45,
        uNoise: 0.4,
        uNoiseScale: 1.2,
        uTicks: 24,
        uTickLength: 0.42,
        uTickWidth: 0.2,
        uTickSpin: 0.06,
        uSweep: 0.55,
        uSweepSpeed: 0.4,
        uCore: 0.85,
        uCoreSize: 0.4,
        uCrosshair: 0.5,
        uCrosshairLength: 1.1,
        uPulse: 0.22,
        uPulseSpeed: 2,
        uReveal: 0,
        uInvalid: 0,
        uOpacity: 1,
        uColorCore: new Color(0.92, 0.97, 1),
        uColorEdge: new Color(0.49, 0.42, 1),
        uColorInvalid: new Color(1, 0.41, 0.36)
      },
      buildZoneDiscNodes
    );

    this.disc = new Mesh(this.discGeometry, this.discMaterial);
    this.disc.name = 'ZoneFootprint';
    this.disc.layers.set(LAYER.VFX);
    this.disc.renderOrder = 5; // under the VFX, over the floor
    this.disc.frustumCulled = false;

    /* ---- the reach ring ---- */
    this.reachGeometry = createBoltRibbonGeometry(settings.zone.reachSegments + 1, 1);
    this.reachMaterial = createUniformNodeMaterial(
      {
        name: 'ZoneReachRing',
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: AdditiveBlending,
        side: DoubleSide
      },
      {
        uCentre: new Vector3(),
        uRadius: 20,
        uWidth: 0.05,
        uSpin: 0.03,
        uDashes: 64,
        uDashGap: 0.42,
        uLead: 0,
        uLeadStrength: 0.9,
        uIntensity: 0.7,
        uReveal: 0,
        uInvalid: 0,
        uOpacity: 1,
        uColorCore: new Color(0.92, 0.97, 1),
        uColorEdge: new Color(0.49, 0.42, 1),
        uColorInvalid: new Color(1, 0.41, 0.36)
      },
      buildReachRingNodes
    );

    this.reach = new Mesh(this.reachGeometry, this.reachMaterial);
    this.reach.name = 'ZoneReachRing';
    this.reach.layers.set(LAYER.VFX);
    this.reach.renderOrder = 5;
    this.reach.frustumCulled = false;

    this.group.add(this.disc, this.reach);
    this.group.visible = false;
  }

  get object3D() {
    return this.group;
  }

  /**
   * Place and re-shape the circle.
   *
   * @param {THREE.Vector3} origin  the caster's feet
   * @param {number} yaw            heading of the aim, radians about +Y
   * @param {number} distance       how far out the target point is, metres
   * @param {number} radius         the ability's footprint, metres
   * @param {number} range          the ability's maximum reach, metres
   * @param {number} reveal         0..1 snap-out
   * @param {boolean} valid         false tints the circle to `colorInvalid`
   */
  update(origin, yaw, distance, radius, range, reveal, valid) {
    const z = settings.zone;
    const opacity = z.opacity * settings.global.opacity;
    const invalid = valid ? 0 : 1;

    /* ---- the snap-out ---- */
    // Two curves multiplied: a grow that settles at 1, and a bump that peaks
    // late and dies at exactly 1 so the circle overshoots its own radius on the
    // way out and pulls back onto it. A linear grow reads as a UI element.
    const t = saturate(reveal);
    const bump = Math.sin(Math.PI * Math.pow(t, 1.7));
    const snapped = radius * Easing.outCubic(t) * (1 + (z.snap - 1) * bump);

    /* ---- the footprint ---- */
    const quadSize = (radius * Math.max(1, z.snap) + z.boundary + 0.6) * 2;
    const u = this.discMaterial.uniforms;

    u.uQuadSize.value = quadSize;
    u.uRadius.value = Math.max(0.05, snapped);
    u.uBoundary.value = z.boundary;
    u.uBias.value = z.boundaryBias;
    u.uBoundaryGlow.value = z.boundaryGlow;
    u.uLiner.value = z.liner;
    u.uSoftness.value = z.softness;
    u.uFill.value = z.fill;
    u.uFillFalloff.value = z.fillFalloff;
    u.uRings.value = z.rings;
    u.uRingWidth.value = z.ringWidth;
    u.uRingSpeed.value = z.ringSpeed;
    u.uCrawl.value = z.crawl;
    u.uCrawlScale.value = z.crawlScale;
    u.uCrawlSpeed.value = z.crawlSpeed;
    u.uNoise.value = z.noise;
    u.uNoiseScale.value = z.noiseScale;
    u.uTicks.value = Math.max(0, Math.round(z.ticks));
    u.uTickLength.value = z.tickLength;
    u.uTickWidth.value = z.tickWidth;
    u.uTickSpin.value = z.tickSpin;
    u.uSweep.value = z.sweep;
    u.uSweepSpeed.value = z.sweepSpeed;
    u.uCore.value = z.core;
    u.uCoreSize.value = z.coreSize;
    u.uCrosshair.value = z.crosshair;
    u.uCrosshairLength.value = z.crosshairLength;
    u.uPulse.value = z.pulse;
    u.uPulseSpeed.value = z.pulseSpeed;
    u.uReveal.value = t;
    u.uInvalid.value = invalid;
    u.uOpacity.value = opacity;
    u.uColorCore.value.copy(getColor(z.colorCore));
    u.uColorEdge.value.copy(getColor(z.colorEdge));
    u.uColorInvalid.value.copy(getColor(z.colorInvalid));

    this.disc.position.set(
      origin.x + Math.sin(yaw) * distance,
      z.height,
      origin.z + Math.cos(yaw) * distance
    );
    this.disc.rotation.set(0, yaw, 0);
    this.disc.scale.set(quadSize, 1, quadSize);

    /* ---- the reach ring ---- */
    const r = this.reachMaterial.uniforms;
    r.uCentre.value.set(origin.x, z.height, origin.z);
    r.uRadius.value = Math.max(0.2, range);
    r.uWidth.value = z.reachWidth;
    r.uSpin.value = z.reachSpin;
    r.uDashes.value = Math.max(0, Math.round(z.reachDashes));
    r.uDashGap.value = z.reachDashGap;
    // The strip's `t` runs from +Z anticlockwise, which is how the vertex
    // shader lays it out — so the cursor's bearing is just its yaw over a turn.
    r.uLead.value = ((yaw / (Math.PI * 2)) % 1 + 1) % 1;
    r.uLeadStrength.value = z.reachLead;
    r.uIntensity.value = z.reach;
    r.uReveal.value = t;
    r.uInvalid.value = invalid;
    r.uOpacity.value = opacity;
    r.uColorCore.value.copy(getColor(z.colorCore));
    r.uColorEdge.value.copy(getColor(z.colorEdge));
    r.uColorInvalid.value.copy(getColor(z.colorInvalid));

    this.reach.visible = z.reach > 0.001;
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  dispose() {
    this.discGeometry.dispose();
    this.discMaterial.dispose();
    this.reachGeometry.dispose();
    this.reachMaterial.dispose();
  }
}
