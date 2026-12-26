// The volumetric clouds, marched into a panorama instead of onto the screen.
//
// Marching forty steps with three light samples each for every pixel of every frame (and again for reflections) costs
// more than the rest of the sky and forest together, and still leaves grain because no step budget is ever enough.
// Clouds move slowly: a narrow slice of the sky is marched each frame with half again as many steps, and finished
// panoramas cross-fade into each other. The dome then only has to look the answer up.
import * as THREE from 'three';

const SIZE = { low: [1024, 224, 16], medium: [1536, 320, 24], high: [2560, 512, 32], ultra: [3584, 704, 32] };
const DIRECTION = 'vec3 rd; { float el = vUv.y * vUv.y * 1.5708, az = vUv.x * 6.2831853; rd = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); }';

export function createCloudPanorama(renderer, cloudMat, tier) {
  const [w, h, slices] = SIZE[tier] ?? SIZE.high;
  const make = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  let [work, shown, before] = [make(), make(), make()], slice = 0, ready = false, disposed = false;
  const eye = { value: new THREE.Vector3() }, steps = { value: 0 }, source = cloudMat.fragmentShader;
  const march = source.replace('varying vec3 vDir;', 'varying vec2 vUv; uniform vec3 uEye;').replace('vec3 rd = normalize(vDir);', DIRECTION).replaceAll('cameraPosition', 'uEye')
    .replace('uniform int uSteps;', 'uniform int uMarch;').replaceAll('uSteps', 'uMarch').replace('for (int i=0;i<40;i++)', 'for (int i=0;i<72;i++)').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  if (!march.includes('vUv.y * vUv.y')) throw new Error('cloud-panorama: cloud shader changed');
  const painter = new THREE.ShaderMaterial({ uniforms: { ...cloudMat.uniforms, uEye: eye, uMarch: steps }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: march, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const stage = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), painter); quad.frustumCulled = false; stage.add(quad);

  const uniforms = { uShown: { value: null }, uBefore: { value: null }, uFade: { value: 1 }, uTexel: { value: new THREE.Vector2(1 / w, 1 / h) }, uEye: { value: new THREE.Vector3() }, uWind: cloudMat.uniforms.uWind ?? { value: new THREE.Vector2() }, uDeck: { value: 1500 } };
  const lookup = new THREE.ShaderMaterial({ defines: tier === 'low' ? {} : { FRAY: 1 }, uniforms, side: THREE.BackSide, transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, vertexShader: cloudMat.vertexShader,
    fragmentShader: /* glsl */`uniform sampler2D uShown, uBefore; uniform float uFade; uniform vec2 uTexel, uWind; uniform vec3 uEye; uniform float uDeck; varying vec3 vDir;
      float lattice(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
      float billow(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return 1. - abs(2. * mix(mix(lattice(i), lattice(i + vec2(1., 0.)), f.x), mix(lattice(i + vec2(0., 1.)), lattice(i + 1.), f.x), f.y) - 1.); }
      // The march is dithered with a pattern whose three-by-three average is smooth: a tent filter resolves it.
      vec4 tent(sampler2D t, vec2 p) { vec4 s = vec4(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += textureLod(t, p + vec2(i, j) * uTexel * .85, 0.) * (i == 0 ? .5 : .25) * (j == 0 ? .5 : .25); return s; }
      void main() { vec3 d = normalize(vDir); if (d.y <= 0.) discard; vec2 p = vec2(atan(d.z, d.x) / 6.2831853, sqrt(asin(min(1., d.y)) / 1.5708)); p.y = clamp(p.y, uTexel.y, 1. - uTexel.y);
        vec4 c = mix(tent(uBefore, p), tent(uShown, p), uFade);
        #ifdef FRAY
          // The panorama is far coarser than the screen, so its edges come up soft. Real vapour is ragged at every scale:
          // finer billows than the march can hold are bitten out of the thin parts, on the cloud's own deck and in its own wind.
          vec2 q = (uEye.xz + d.xz / (d.y + .4) * uDeck + uWind) / 210.; float near = smoothstep(.09, .34, d.y), n = 0., a = .5; vec2 span = fwidth(q); float wide = max(span.x, span.y);
          // On a flat deck they would be drawn out toward the horizon like brush strokes; bent down with the sky they stay round.
          // Billows narrower than a pixel or two (the deck is seen edge-on far away) would smear into brush strokes: leave them out.
          for (int i = 0; i < 4; i++) { n += a * mix(.52, billow(q), 1. - smoothstep(.18, .5, wide)); wide *= 2.; q = mat2(1.6, 1.2, -1.2, 1.6) * q + 7.3; a *= .55; }
          float thin = c.a * (1. - c.a) * 4., bite = (n - .52) * near, cut = clamp(c.a + bite * thin * 1.15, 0., 1.);
          c.rgb *= cut / max(c.a, .004) * (1. + bite * .32 * smoothstep(.35, .95, c.a)); c.a = cut;
        #endif
        // The lowest clouds sink into the haze that the sea and the far land end in.
        gl_FragColor = c * smoothstep(.0, .06, d.y); }` });

  function paint(from, to) {
    const target = renderer.getRenderTarget(), auto = renderer.autoClear, shadow = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    work.scissorTest = true; work.scissor.set(from, 0, to - from, h); renderer.setRenderTarget(work); renderer.render(stage, camera);
    renderer.setRenderTarget(target); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadow;
  }
  function publish() { [before, shown, work] = [shown, work, before]; uniforms.uShown.value = shown.texture; uniforms.uBefore.value = before.texture; slice = 0; }
  const sunThen = new THREE.Vector3(), eyeThen = new THREE.Vector3();
  function whole() { paint(0, w); publish(); uniforms.uBefore.value = shown.texture; uniforms.uFade.value = 1; ready = true; }
  return {
    material: lookup,
    /** One slice a frame. Only a jump (first frame, teleport, a clock set by hand) is worth a whole sky at once. */
    update(position, sun, count) {
      if (disposed) return; uniforms.uEye.value.copy(position); if (cloudMat.uniforms.uBase) uniforms.uDeck.value = Math.max(300, cloudMat.uniforms.uBase.value - position.y);
      const jumped = !ready || sun.distanceToSquared(sunThen) > .02 || position.distanceToSquared(eyeThen) > 90000; sunThen.copy(sun); eyeThen.copy(position);
      if (slice === 0 || jumped) { eye.value.copy(position); steps.value = Math.min(72, Math.round(count * 1.5)); }
      if (jumped) return whole();
      paint(Math.round(w * slice / slices), Math.round(w * (slice + 1) / slices)); uniforms.uFade.value = (slice + 1) / slices;
      if (++slice === slices) { publish(); uniforms.uFade.value = 0; }
    },
    repaint: whole, reset() { ready = false; slice = 0; }, get texture() { return ready ? shown.texture : null; },
    dispose() { disposed = true; for (const t of [work, shown, before]) t.dispose(); painter.dispose(); lookup.dispose(); quad.geometry.dispose(); },
  };
}
