import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3
} from 'three';
import { frame } from '../../core/FrameUniforms.js';
import { LAYER } from '../../core/Layers.js';

/**
 * COSMIC FORMS — the cast-local hero pieces the cosmic casts add on top of
 * their existing rigs (shared engine helpers are untouched).
 *
 *   DopplerWaves   crest shells round a moving source: tight and blue-white at
 *                  the head, stretched, wider and red behind it. This is what
 *                  "redshift" is, drawn: the line is carried by its own wavefronts.
 *   StarBody       a plasma star: granulated photosphere with limb darkening
 *                  (white-hot centre, amber rim, dark sunspots), a fresnel
 *                  corona shell and a four-point diffraction flare.
 */

const NOISE = /* glsl */ `
  float ch(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float cn(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(ch(i), ch(i + vec3(1,0,0)), f.x), mix(ch(i + vec3(0,1,0)), ch(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(ch(i + vec3(0,0,1)), ch(i + vec3(1,0,1)), f.x), mix(ch(i + vec3(0,1,1)), ch(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float cfbm(vec3 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 4; i++){ v += a * cn(p); p *= 2.03; a *= 0.5; } return v; }
`;

/* ------------------------------------------------------------------ */
/* Doppler wavefronts                                                  */
/* ------------------------------------------------------------------ */

const DOPPLER_VERT = /* glsl */ `
  uniform float uRadius;
  uniform float uLength;
  uniform float uFlare;
  varying float vZ;
  varying vec3 vN;
  varying vec3 vV;
  varying float vAng;
  void main() {
    // local z 0 = tail, 1 = head. The shell flares open behind the head, like a bow wave.
    float u = 1.0 - position.z;
    float r = uRadius * (0.22 + uFlare * pow(u, 0.8));
    vec3 p = vec3(position.x * r, position.y * r, position.z * uLength);
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vN = normalize(mat3(modelMatrix) * vec3(position.x, position.y, 0.0));
    vV = normalize(cameraPosition - wp.xyz);
    vZ = position.z;
    vAng = atan(position.y, position.x);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DOPPLER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uShift;
  uniform float uPhase;
  uniform float uCrests;
  uniform float uDissolve;
  uniform vec3 uHot;
  uniform vec3 uBlue;
  uniform vec3 uBody;
  uniform vec3 uRed;
  uniform vec3 uDeep;
  varying float vZ;
  varying vec3 vN;
  varying vec3 vV;
  varying float vAng;
  void main() {
    float u = 1.0 - vZ;                       // 0 at the head
    // crest k sits at distance (k/N)^q from the head: tight at the head, stretched toward the tail
    float q = 1.0 + 0.9 * uShift + 0.45;
    float w = pow(max(u, 0.0), 1.0 / q) * uCrests - uPhase;
    float f = fract(w);
    float crest = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.1, 0.55 + 0.25 * uShift, f));
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4);
    // sparse star-dust grain riding the crests
    float grain = 0.65 + 0.35 * sin(vAng * 9.0 + w * 4.0 + uTime * 3.0);
    float redk = clamp(u * 1.15 + uShift * 0.75, 0.0, 1.0);
    vec3 col = mix(uHot, uBlue, smoothstep(0.0, 0.22, redk));
    col = mix(col, uBody, smoothstep(0.18, 0.55, redk));
    col = mix(col, uRed, smoothstep(0.5, 0.85, redk));
    col = mix(col, uDeep, smoothstep(0.85, 1.05, redk) * 0.6);
    float head = smoothstep(0.0, 0.04, u);    // no hard cap at the very tip
    float tailFade = 1.0 - smoothstep(0.8, 1.0, u);
    float a = crest * (0.25 + 0.95 * fres) * grain * head * tailFade * uOpacity;
    a *= 1.0 - uDissolve * smoothstep(0.0, 1.0, vZ + (1.0 - uDissolve) * 0.2);
    if (a < 0.004) discard;
    gl_FragColor = vec4(col * (0.9 + 1.8 * crest * (1.0 - redk)), clamp(a, 0.0, 1.0));
  }
`;

function dopplerGeometry() {
  // an open shell, unit length along +Z, unit radius; 56 around x 40 along
  const g = new CylinderGeometry(1, 1, 1, 56, 40, true);
  g.rotateX(Math.PI / 2); // axis -> Z
  g.translate(0, 0, 0.5);
  return g;
}

export class DopplerWaves {
  constructor() {
    this.geometry = dopplerGeometry();
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      toneMapped: false,
      vertexShader: DOPPLER_VERT,
      fragmentShader: DOPPLER_FRAG,
      uniforms: {
        uTime: frame.uTime,
        uRadius: { value: 0.8 },
        uLength: { value: 6 },
        uFlare: { value: 1.6 },
        uOpacity: { value: 1 },
        uShift: { value: 0 },
        uPhase: { value: 0 },
        uCrests: { value: 11 },
        uDissolve: { value: 0 },
        uHot: { value: new Color('#ffffff') },
        uBlue: { value: new Color('#9fd0ff') },
        uBody: { value: new Color('#b04dff') },
        uRed: { value: new Color('#ff3b24') },
        uDeep: { value: new Color('#3a0510') }
      }
    });
    this.mesh = new Mesh(this.geometry, this.material);
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.renderOrder = 11;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /**
   * @param {{tail: Vector3, quaternion: import('three').Quaternion, length: number, radius: number,
   *          flare: number, crests: number, phase: number, shift: number, opacity: number, dissolve: number,
   *          colors?: object}} s
   */
  update(s) {
    const on = s.opacity > 0.003 && s.length > 0.2;
    this.mesh.visible = on;
    if (!on) return;
    this.mesh.position.copy(s.tail);
    this.mesh.quaternion.copy(s.quaternion);
    const u = this.material.uniforms;
    u.uLength.value = s.length;
    u.uRadius.value = s.radius;
    u.uFlare.value = s.flare;
    u.uCrests.value = s.crests;
    u.uPhase.value = s.phase;
    u.uShift.value = s.shift;
    u.uOpacity.value = s.opacity;
    u.uDissolve.value = s.dissolve ?? 0;
    if (s.colors) {
      u.uHot.value.set(s.colors.hot);
      u.uBlue.value.set(s.colors.blue);
      u.uBody.value.set(s.colors.body);
      u.uRed.value.set(s.colors.red);
      u.uDeep.value.set(s.colors.deep);
    }
  }

  hide() {
    this.mesh.visible = false;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* Star body                                                           */
/* ------------------------------------------------------------------ */

const STAR_VERT = /* glsl */ `
  uniform float uPulse;
  uniform float uWobble;
  uniform float uTime;
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vV;
  ${NOISE}
  void main() {
    vec3 n = normal;
    float bump = cn(n * 3.0 + uTime * 0.4) * uWobble;
    vec3 p = position * (1.0 + bump + uPulse);
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vP = n;
    vN = normalize(mat3(modelMatrix) * n);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STAR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uHeat;
  uniform float uDissolve;
  uniform vec3 uHot;
  uniform vec3 uBody;
  uniform vec3 uRim;
  uniform vec3 uDeep;
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vV;
  ${NOISE}
  void main() {
    float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);   // 1 at disc centre
    // granulation: boiling cells, a slower sunspot field on top
    float g = cfbm(vP * 5.0 + vec3(0.0, uTime * 0.35, 0.0));
    float cells = cfbm(vP * 14.0 - uTime * 0.6);
    float spots = smoothstep(0.62, 0.8, cfbm(vP * 2.2 + 4.0 + uTime * 0.05));
    float t = clamp(mu * 0.75 + (g - 0.5) * 0.9 + (cells - 0.5) * 0.35, 0.0, 1.0) * uHeat;
    vec3 col = mix(uDeep, uRim, smoothstep(0.05, 0.4, t));
    col = mix(col, uBody, smoothstep(0.35, 0.65, t));
    col = mix(col, uHot, smoothstep(0.62, 0.95, t));
    col *= 1.0 - spots * 0.85;
    col *= 0.55 + 0.9 * pow(mu, 0.6);
    float a = uOpacity * (1.0 - uDissolve * smoothstep(0.2, 0.8, cells));
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * (1.0 + 1.2 * pow(mu, 3.0) * uHeat), a);
  }
`;

const CORONA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uBody;
  uniform vec3 uHot;
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vV;
  ${NOISE}
  void main() {
    float mu = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
    float halo = pow(mu, 2.6);
    float flick = 0.6 + 0.8 * cfbm(vP * 4.0 + vec3(uTime * 0.7, 0.0, -uTime * 0.5));
    float a = halo * flick * uOpacity * 0.9;
    if (a < 0.004) discard;
    gl_FragColor = vec4(mix(uBody, uHot, halo * 0.6) * 1.3, clamp(a, 0.0, 1.0));
  }
`;

const FLARE_VERT = /* glsl */ `
  uniform float uSize;
  uniform vec2 uResolution;
  void main() {
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uSize * uResolution.y * 1.07 / max(-mv.z, 0.5), 2.0, 420.0);
  }
`;

const FLARE_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uHot;
  uniform vec3 uBody;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = length(q);
    float core = exp(-d * d * 14.0);
    float halo = exp(-d * 4.0) * 0.4;
    float sp = exp(-abs(q.x) * 26.0) * exp(-abs(q.y) * 1.9) + exp(-abs(q.y) * 26.0) * exp(-abs(q.x) * 1.9);
    // two fainter diagonal spikes, turning slowly
    float c = cos(0.7854 + uTime * 0.15), s = sin(0.7854 + uTime * 0.15);
    vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    float sp2 = (exp(-abs(r.x) * 30.0) * exp(-abs(r.y) * 3.2) + exp(-abs(r.y) * 30.0) * exp(-abs(r.x) * 3.2)) * 0.5;
    float edge = smoothstep(1.0, 0.55, max(abs(q.x), abs(q.y)));
    float a = (core + halo + sp + sp2) * uOpacity * edge * smoothstep(1.0, 0.7, d + 0.0 * sp);
    a = max(a, (sp + sp2) * uOpacity * edge);
    if (a < 0.004) discard;
    gl_FragColor = vec4(mix(uBody, uHot, clamp(core * 1.5, 0.0, 1.0)) * (0.9 + core), clamp(a, 0.0, 1.0));
  }
`;

/** A plasma star at unit radius (scale it to metres). */
export class StarBody {
  constructor() {
    this.geometry = new IcosahedronGeometry(1, 5);
    this.surface = new ShaderMaterial({
      transparent: true,
      depthWrite: true,
      toneMapped: false,
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: {
        uTime: frame.uTime,
        uPulse: { value: 0 },
        uWobble: { value: 0.03 },
        uOpacity: { value: 1 },
        uHeat: { value: 1 },
        uDissolve: { value: 0 },
        uHot: { value: new Color('#fffbe8') },
        uBody: { value: new Color('#ffb347') },
        uRim: { value: new Color('#e0561c') },
        uDeep: { value: new Color('#4a0d08') }
      }
    });
    this.corona = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: BackSide,
      toneMapped: false,
      vertexShader: STAR_VERT,
      fragmentShader: CORONA_FRAG,
      uniforms: {
        uTime: frame.uTime,
        uPulse: { value: 0 },
        uWobble: { value: 0.0 },
        uOpacity: { value: 1 },
        uHot: { value: new Color('#fff1c4') },
        uBody: { value: new Color('#ff8a3c') }
      }
    });
    this.flareMaterial = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      vertexShader: FLARE_VERT,
      fragmentShader: FLARE_FRAG,
      uniforms: {
        uTime: frame.uTime,
        uResolution: frame.uResolution,
        uSize: { value: 2 },
        uOpacity: { value: 1 },
        uHot: { value: new Color('#ffffff') },
        uBody: { value: new Color('#ffc46b') }
      }
    });
    this.surfaceMesh = new Mesh(this.geometry, this.surface);
    this.surfaceMesh.layers.set(LAYER.VFX);
    this.surfaceMesh.renderOrder = 13;
    this.coronaMesh = new Mesh(this.geometry, this.corona);
    this.coronaMesh.layers.set(LAYER.VFX);
    this.coronaMesh.renderOrder = 14;
    this.coronaMesh.scale.setScalar(1.5);
    const flareGeo = new BufferGeometry();
    flareGeo.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3));
    this.flareGeometry = flareGeo;
    this.flare = new Points(flareGeo, this.flareMaterial);
    this.flare.layers.set(LAYER.VFX);
    this.flare.renderOrder = 15;
    this.flare.frustumCulled = false;
    this.surfaceMesh.frustumCulled = false;
    this.coronaMesh.frustumCulled = false;
    this.objects = [this.surfaceMesh, this.coronaMesh, this.flare];
    this.hide();
  }

  /**
   * @param {{position: Vector3, radius: number, opacity: number, heat?: number, pulse?: number,
   *          corona?: number, flare?: number, dissolve?: number, colors?: object}} s
   */
  update(s) {
    const on = s.opacity > 0.003 && s.radius > 0.01;
    for (const o of this.objects) o.visible = on;
    if (!on) return;
    for (const o of this.objects) o.position.copy(s.position);
    this.surfaceMesh.scale.setScalar(s.radius);
    this.coronaMesh.scale.setScalar(s.radius * 1.55);
    this.flareMaterial.uniforms.uSize.value = s.radius * 6.5;
    this.surface.uniforms.uOpacity.value = Math.min(1, s.opacity);
    this.surface.uniforms.uHeat.value = s.heat ?? 1;
    this.surface.uniforms.uPulse.value = s.pulse ?? 0;
    this.surface.uniforms.uDissolve.value = s.dissolve ?? 0;
    this.corona.uniforms.uPulse.value = s.pulse ?? 0;
    this.corona.uniforms.uOpacity.value = s.opacity * (s.corona ?? 1);
    this.flareMaterial.uniforms.uOpacity.value = s.opacity * (s.flare ?? 1);
    if (s.colors) {
      this.surface.uniforms.uHot.value.set(s.colors.hot);
      this.surface.uniforms.uBody.value.set(s.colors.body);
      this.surface.uniforms.uRim.value.set(s.colors.rim);
      this.surface.uniforms.uDeep.value.set(s.colors.deep);
      this.corona.uniforms.uHot.value.set(s.colors.hot);
      this.corona.uniforms.uBody.value.set(s.colors.rim);
      this.flareMaterial.uniforms.uHot.value.set(s.colors.hot);
      this.flareMaterial.uniforms.uBody.value.set(s.colors.body);
    }
  }

  addTo(group) {
    for (const o of this.objects) group.add(o);
  }

  hide() {
    for (const o of this.objects) o.visible = false;
  }

  dispose() {
    this.geometry.dispose();
    this.flareGeometry.dispose();
    this.surface.dispose();
    this.corona.dispose();
    this.flareMaterial.dispose();
  }
}

export const _scratch = new Vector3();
