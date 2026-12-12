import { forgedBlock } from '../stock.js';
import {
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3
} from 'three';

import { frame } from '../../core/FrameUniforms.js';

export const TAU = 2 * Math.PI;
export const clamp = (t) => Math.max(0, Math.min(1, t));
export const phase = (t, start, end) => clamp((t - start) / (end - start));
export const ease = (x) => x * x * (3 - 2 * x);
export const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));
// Tool marks stay fixed to the stock as each mechanism rotates. The narrow light
// sweeps are view dependent so moving parts retain a readable edge at distance.
const declareSurface = 'varying vec3 atelierPos; varying vec3 atelierNormal; varying vec3 atelierEye;\n';
function finish(shader) {
  shader.vertexShader =
    declareSurface +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
    #include <project_vertex>
    atelierPos = position;
    atelierNormal = normalize(normalMatrix * normal);
    atelierEye = -mvPosition.xyz;
  `
    );
  shader.fragmentShader = declareSurface + shader.fragmentShader;
}
function brushedFinish(shader) {
  finish(shader);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float grainPhase = dot(atelierPos, vec3(19.0, 103.0, 7.0));
    float brush = sin(grainPhase + 1.3 * sin(atelierPos.x * 17.0)) / (1.0 + fwidth(grainPhase));
    diffuseColor.rgb *= 0.96 + 0.16 * brush;
  `
    )
    .replace(
      '#include <opaque_fragment>',
      `
    float edge = pow(max(0.0, 1.0 - abs(dot(normalize(atelierNormal), normalize(atelierEye)))), 3.0);
    outgoingLight += edge * (0.075 + diffuseColor.rgb * 0.42);
    #include <opaque_fragment>
  `
    );
}
function enamelLight(shader) {
  finish(shader);
  shader.uniforms.atelierTime = frame.uTime;
  shader.uniforms.atelierGlow = frame.uGlobalGlow;
  shader.fragmentShader =
    'uniform float atelierTime; uniform float atelierGlow;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float rib = dot(atelierPos, vec3(6.0, 2.0, 4.0));
    float band = pow(max(0.0, cos(rib - atelierTime * 3.3)), 6.0);
    float facing = abs(dot(normalize(atelierEye), normalize(atelierNormal)));
    outgoingLight *= 0.64 + 0.36 * facing + atelierGlow * (0.33 + 0.48 * band);
    outgoingLight += 0.12 * band * atelierGlow;
    #include <opaque_fragment>
  `
    );
}
export function metal(color, glow = '#000000') {
  const m = new MeshStandardMaterial({
    color,
    emissive: glow,
    roughness: 0.34,
    metalness: 0.55,
    side: DoubleSide
  });
  m.onBeforeCompile = brushedFinish;
  return m;
}
export function neon(color) {
  const m = new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false });
  m.onBeforeCompile = enamelLight;
  return m;
}
export function node(parent, x = 0, y = 0, z = 0) {
  const g = new Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function put(parent, geometry, material, x, y, z) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  if (material.isMeshStandardMaterial) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  parent.add(m);
  return m;
}
export function box(g, m, x, y, z, w, h, d) {
  return put(g, forgedBlock(w, h, d), m, x, y, z);
}
export function disc(g, m, x, y, z, top, bottom, h, n = 32) {
  return put(g, new CylinderGeometry(top, bottom, h, n), m, x, y, z);
}
export function orb(g, m, x, y, z, r) {
  return put(g, new SphereGeometry(r, 16, 12), m, x, y, z);
}
export function hoop(g, m, x, y, z, r, tube, arc = TAU) {
  return put(g, new TorusGeometry(r, tube, 8, 48, arc), m, x, y, z);
}
export function rod(g, m, a, b, r = 0.07) {
  const from = new Vector3(...a),
    to = new Vector3(...b),
    v = to.clone().sub(from);
  const h = disc(g, m, 0, 0, 0, r, r, v.length(), 10);
  h.position.copy(from).lerp(to, 0.5);
  h.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), v.normalize());
  return h;
}
// XY profile with a beveled machined edge. Positive Z faces the end of the lane.
export function plate(g, m, outline, depth = 0.12) {
  const path = new Shape();
  outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return put(
    g,
    new ExtrudeGeometry(path, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 1
    }),
    m,
    0,
    0,
    0
  );
}
export function floorHoop(g, m, r, tube = 0.04) {
  const h = hoop(g, m, 0, 0.09, 0, r, tube);
  h.rotation.x = -Math.PI / 2;
  return h;
}
export function reveal(g, t, end = 0.84) {
  g.scale.setScalar(Math.max(0.001, ease(phase(t, 0, 0.1)) * (1 - ease(phase(t, end, 1)))));
}
