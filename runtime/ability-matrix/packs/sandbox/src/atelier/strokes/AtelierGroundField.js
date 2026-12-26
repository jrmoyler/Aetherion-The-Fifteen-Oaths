import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { LAYER } from '../../core/Layers.js';
import { settings } from '../../config/settings.js';
import { frame } from '../../core/FrameUniforms.js';
import { noiseGLSL } from '../../shaders/lib/noise.glsl.js';
import { finishFor } from './finishes.js';

// Family, repeat count and signed travel rate. A shared program keeps the
// ground response inexpensive when switching between elements.
const imprint = {
  fire: [0, 7, 2.1], blood: [0, 5, 0.7], poison: [0, 9, 0.45],
  frost: [1, 6, 0], crystal: [1, 8, 0], earth: [1, 5, 0], storm: [1, 4, 1.7],
  water: [2, 3, 3.1], sound: [2, 5, 4.5], gravity: [2, 3, -3.5],
  wind: [3, 2, 2.6], cosmic: [3, 3, 1.2], void: [3, 2, -1.8], shadow: [3, 5, -0.7],
  nature: [4, 5, 0], light: [4, 8, 0.7], holy: [4, 4, 0.35], illusion: [4, 3, -1.2],
  tech: [5, 4, 2.6], motion: [5, 3, 4.3], force: [5, 2, 3.4],
  time: [6, 12, 1], arcane: [6, 7, -0.65]
};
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
      side: DoubleSide, forceSinglePass: true,
      uniforms: {
        uTime: { value: 0 },
        uImprint: { value: imprint[spell.element] },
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
        uniform vec3 uDeep, uBody, uCore, uImprint;
        float trace(float d, float width) {
          return 1.0 - smoothstep(width * 0.25, width, abs(d));
        }
        float printMask(vec2 p, float r, float a, float n) {
          float kind = uImprint.x, count = uImprint.y, travel = uTime * uImprint.z;
          if (kind < 0.5) { // Scalloped molten or liquid edge
            return trace(r - 0.55 + 0.15*n + 0.07*sin(count*a + travel), 0.085);
          }
          if (kind < 1.5) { // Branching fault lines, still until the next hit
            float fault = sin(a * count + n * (1.5 + uImprint.z));
            return trace(fault*r, 0.08) * smoothstep(0.14, 0.4, r);
          }
          if (kind < 2.5) { // Compression fronts
            return smoothstep(0.58, 1.0, cos(r*count*6.283 - travel + n*0.45));
          }
          if (kind < 3.5) { // Curled wakes, leaving the center open
            return smoothstep(0.35, 1.0, cos(a*count - r*9.0 + travel + n)) * smoothstep(0.18, 0.47, r);
          }
          if (kind < 4.5) { // Veined leaves and radial windows
            return trace(r - 0.45 - 0.23*cos(a*count + travel), 0.068);
          }
          if (kind < 5.5) { // Parallel grooves carrying a travelling highlight
            return trace(fract(p.x*count + 0.5) - 0.5, 0.14) * (0.6 + 0.4*cos(p.y*9.0 + travel));
          }
          float ticks = smoothstep(0.35, 0.9, cos(a*count));
          return trace(r - 0.62, 0.05 + ticks*0.115) * (0.7 + 0.3*cos(a - travel));
        }
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x + 0.00001);
          float n1 = snoise(vec3(vUv * 3.1, uTime * 0.22));
          float n2 = snoise(vec3(vUv * 6.2 + vec2(n1 * 0.7, -n1 * 0.6), uTime * 0.32));
          float bed = 1.0 - smoothstep(0.28, 1.0, r + n1 * 0.16);
          float veins = smoothstep(0.54, 0.84, abs(n2)) * bed;
          float pattern = printMask(vUv, r, ang, n1);
          float shock = uPulse * trace(r - (0.08 + uPulseAge * 0.88), 0.115);
          float energy = clamp(veins * 0.45 + pattern * 0.76 + shock, 0.0, 1.45);
          vec3 col = mix(uDeep, uBody, smoothstep(0.08, 0.56, energy));
          col = mix(col, uCore, smoothstep(0.55, 1.2, energy + uPulse * 0.25));
          col = clamp(col * (1.0 + uGlow * 0.36 * smoothstep(0.45, 1.2, energy)), vec3(0.0), vec3(6.0));
          float alpha = uAlpha * clamp(bed * 0.58 + energy * 0.56, 0.0, 0.9) * (1.0 - smoothstep(0.72, 1.0, r + n1 * 0.08));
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
    // Sustained hit tests can run at 60 Hz. Let a pulse travel instead
    // of pinning the bright core to its first frame until contact ends.
    if (age - this.lastStrike >= 0.65) this.lastStrike = age;
    this.struck = true;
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
    this.pulse = reduced ? 0 : Math.max(0, 1 - pulseAge);
    u.uTime.value = reduced ? 0 : age;
    u.uPulse.value = this.pulse;
    u.uPulseAge.value = reduced ? 1 : pulseAge;
    u.uAlpha.value = fadeIn * fadeOut * settings.global.opacity * (this.struck ? 0.48 : 0.28);
  }
}
