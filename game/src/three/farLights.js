// Fires and lanterns from a long way off. A flame two hundred metres away is thinner than a pixel and was simply not
// there by night; to the eye it is the one thing that is. Every lit place gets a small firm point of its own warm
// colour, never smaller than the eye can hold, from where its real light ends out to where the air takes it. One draw,
// hidden by what stands in front, steadier than bloom and no halo.
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial, Sphere, Vector3 } from 'three';

const VERTEX = /* glsl */`
  attribute vec3 tint; attribute float seed; uniform float uTime, uTall, uNight, uAir, uNear, uCalm; varying vec4 vGlow; varying float vWide;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.); float d = length(eye.xyz), air = uAir * .55 * d;
    float flick = 1. - uCalm * (.16 + .16 * sin(uTime * 7.3 + seed * 40.) + .1 * sin(uTime * 17. + seed * 91.));
    vGlow = vec4(tint * flick, uNight * smoothstep(uNear, uNear * 2., d) * exp(-air * air));
    // Brought a step nearer, or the lamp's own glass and the logs of the fire would stand in front of it.
    eye.xyz *= 1. - min(.3, 1.4 / d); gl_Position = projectionMatrix * eye; gl_PointSize = clamp(uTall * .62 / d, uTall * .005, uTall * .012) * (.85 + .45 * seed); vWide = gl_PointSize;
    if (vGlow.a < .02) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const FRAGMENT = /* glsl */`
  varying vec4 vGlow; varying float vWide;
  // The edge is one pixel wide whatever the size: at two or three pixels a soft disc would be nothing but edge.
  void main() { float d = length(gl_PointCoord - .5), a = vGlow.a * clamp((.5 - d) * vWide + .5, 0., 1.); if (a < .02) discard;
    gl_FragColor = vec4(vGlow.rgb * (1.3 - .5 * smoothstep(0., .4, d)), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** `near`: metres at which the real lamp is still doing the work. */
export function createFarLights({ near = 34, name = 'Lights seen from afar' } = {}) {
  const uniforms = { uTime: { value: 0 }, uTall: { value: 720 }, uNight: { value: 0 }, uAir: { value: .002 }, uNear: { value: near }, uCalm: { value: 1 } };
  const material = new ShaderMaterial({ name, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
  const geometry = new BufferGeometry(); geometry.boundingSphere = new Sphere(new Vector3(), 1e5);
  const points = new Points(geometry, material); points.name = name; points.frustumCulled = false; points.visible = false; points.renderOrder = 2; points.raycast = () => {};
  points.onBeforeRender = (renderer, scene) => { const target = renderer.getRenderTarget?.(); uniforms.uTall.value = target?.height ?? renderer.domElement?.height ?? 720; uniforms.uAir.value = scene.fog?.density ?? .002; material.uniformsNeedUpdate = true; };
  let room = 0, count = 0; const c = new Color();
  return {
    points, get count() { return count; },
    /** `each` { x, y, z, color, warmth? }. Called when the list changes, not every frame. */
    set(list) {
      count = list.length;
      if (count > room) {
        room = Math.ceil(count * 1.5) + 8;
        for (const [key, n] of [['position', 3], ['tint', 3], ['seed', 1]]) { const a = new BufferAttribute(new Float32Array(room * n), n); a.setUsage(DynamicDrawUsage); geometry.setAttribute(key, a); }
      }
      if (!room) return; const { position, tint, seed } = geometry.attributes;
      list.forEach((l, i) => { position.setXYZ(i, l.x, l.y, l.z); c.set(l.color); const k = 1.15 / Math.max(c.r, c.g, c.b, .01); tint.setXYZ(i, c.r * k, c.g * k, c.b * k); seed.setX(i, Math.abs(Math.sin(l.x * 12.9 + l.z * 78.2)) % 1); });
      for (const a of [position, tint, seed]) a.needsUpdate = true; geometry.setDrawRange(0, count);
    },
    update(dt, night, calm = false) { uniforms.uTime.value += dt; uniforms.uNight.value = night; uniforms.uCalm.value = calm ? .15 : 1; points.visible = night > .03 && count > 0; },
    dispose() { points.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

/** A living flame's strength around 1, `reach` how far it strays. */
export const flicker = (t, seed = 0, reach = 1) => 1 + reach * (.085 * Math.sin(t * 9.1 + seed) + .06 * Math.sin(t * 15.7 + seed * 2.3) + .045 * Math.sin(t * 27 + seed * 5.1));
