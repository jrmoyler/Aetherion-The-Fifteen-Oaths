import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { LAYER } from '../../core/Layers.js';
import { settings } from '../../config/settings.js';
import { frame } from '../../core/FrameUniforms.js';
import { noiseGLSL } from '../../shaders/lib/noise.glsl.js';
import { finishFor } from './finishes.js';

// Persistent elemental ground field anchored under each Atelier cast's contact
// footprint: dark grounded bed, warped fbm elemental veins/cracks/rime, and an
// expanding shockwave ring on every strike, cleanly dissolving on exit.
export class AtelierGroundField {
  constructor(group, spell) {
    const [crust, face, tip] = finishFor(spell);
    this.baseRadius = Math.max(2.1, (spell.radius ?? 2.4) * 1.12);
    this.isZone = spell.cast === 'zone';
    const geo = new PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(geo, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uPulse: { value: 0 },
        uPulseAge: { value: 1 },
        uGlow: frame.uGlobalGlow,
        uDeep: { value: new Color(crust).multiplyScalar(0.32) },
        uBody: { value: new Color(face) },
        uCore: { value: new Color(tip) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        ${noiseGLSL}
        varying vec2 vUv;
        uniform float uTime, uAlpha, uPulse, uPulseAge, uGlow;
        uniform vec3 uDeep, uBody, uCore;
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x);
          float n1 = fbm3(vec3(vUv * 3.1, uTime * 0.42));
          float n2 = fbm3(vec3(vUv * 6.2 + vec2(n1 * 0.7, -n1 * 0.6), uTime * 0.6));
          float bed = smoothstep(1.0, 0.28, r + n1 * 0.16);
          float veins = smoothstep(0.54, 0.84, abs(n2 * 2.0 - 1.0)) * smoothstep(0.95, 0.12, r);
          float spokes = pow(max(0.0, 0.5 + 0.5 * cos(ang * 6.0 + n1 * 2.4 - uTime * 0.8)), 4.0) * smoothstep(0.92, 0.2, r) * 0.42;
          float drRim = r - 0.80 + n1 * 0.05;
          float rim = exp(-20.0 * drRim * drRim) * (0.55 + 0.45 * n2);
          float waveR = 0.08 + uPulseAge * 0.88;
          float drWave = r - waveR;
          float shock = uPulse * exp(-34.0 * drWave * drWave) * (1.0 - smoothstep(0.65, 1.0, uPulseAge));
          float energy = clamp(veins * 0.72 + spokes + rim * 0.68 + shock * 1.45, 0.0, 1.6);
          vec3 col = mix(uDeep, uBody, smoothstep(0.08, 0.56, energy));
          col = mix(col, uCore, smoothstep(0.55, 1.2, energy + uPulse * 0.25));
          col = clamp(col * (1.0 + uGlow * 0.36 * smoothstep(0.45, 1.2, energy)), vec3(0.0), vec3(6.0));
          float alpha = uAlpha * clamp(bed * 0.58 + energy * 0.56, 0.0, 0.9) * smoothstep(1.0, 0.72, r + n1 * 0.08);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    group.add(this.mesh);
    this.reset();
  }

  reset() {
    this.mesh.visible = false;
    this.mesh.position.set(0, 0.032, 0);
    this.mesh.scale.setScalar(this.baseRadius);
    this.lastStrike = -Infinity;
    this.struck = false;
    this.pulse = 0;
  }

  strike(age, x, z, r) {
    if (settings.global.explosionIntensity <= 0) return;
    this.struck = true;
    this.lastStrike = age;
    this.pulse = 1;
    const rad = Math.max(this.baseRadius * 0.85, Math.min(4.6, r * 1.45));
    this.mesh.position.set(x, 0.032, z);
    this.mesh.scale.setScalar(rad);
  }

  update(age, t, length, reduced) {
    const show = this.struck || t > 0.04;
    this.mesh.visible = show && settings.global.opacity > 0.01;
    if (!this.mesh.visible) return;
    if (!this.struck) {
      const z = this.isZone ? 0 : Math.min(length, length * Math.min(1, t * 1.25));
      this.mesh.position.set(0, 0.032, z);
      const grow = 0.45 + 0.55 * Math.min(1, t * 3.5);
      this.mesh.scale.setScalar(this.baseRadius * grow);
    }
    const u = this.mesh.material.uniforms;
    const fadeIn = Math.min(1, t * 6.0);
    const fadeOut = Math.max(0, Math.min(1, (1 - t) * 5.5));
    const pulseAge = this.struck ? Math.min(1, Math.max(0, (age - this.lastStrike) / 0.65)) : 1;
    this.pulse = Math.max(0, 1 - pulseAge);
    u.uTime.value = reduced ? 0 : age;
    u.uPulse.value = this.pulse;
    u.uPulseAge.value = pulseAge;
    u.uAlpha.value = fadeIn * fadeOut * settings.global.opacity * (this.struck ? 0.94 : 0.62);
  }
}
