// What polished things reflect: the sky that is actually overhead. A small dome (zenith, haze at the horizon, the glow on
// the sun's side, the painted clouds, a broken line of trees or hills in the realm's own colour, the ground running away
// underfoot) is filtered into the scene's environment map. The sun's own disc
// is left out on purpose: it already lights everything as the key light, and a second one in the map burns paving white.
import * as THREE from 'three';
import { horizon } from './weathering.js';

export function createSkyEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer), stage = new THREE.Scene(), c = () => ({ value: new THREE.Color() });
  const uniforms = { uTop: c(), uHaze: c(), uGround: c(), uGlow: c(), uSun: { value: new THREE.Vector3(0, 1, 0) }, uClouds: { value: null }, uCloudy: { value: 0 }, uGrowth: c(), uRidge: { value: .1 } };
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`uniform vec3 uTop, uHaze, uGround, uGlow, uSun; uniform sampler2D uClouds; uniform float uCloudy, uRidge; uniform vec3 uGrowth; varying vec3 vWay;
      void main() { vec3 d = normalize(vWay); float up = d.y, toSun = max(0., dot(d, uSun));
        vec3 sky = mix(uHaze, uTop, pow(clamp(up, 0., 1.), .45)) + uGlow * (.35 * pow(toSun, 3.) + 1.1 * pow(toSun, 24.));
        if (uCloudy > 0. && up > .02) { vec4 cloud = textureLod(uClouds, vec2(atan(d.z, d.x) / 6.2831853, sqrt(asin(min(1., up)) / 1.5708)), 0.); sky = sky * (1. - cloud.a) + cloud.rgb * 1.15; }
        // The land: dark at the feet of whatever reflects it, paler and hazier towards the horizon, in broad patches.
        float round = atan(d.z, d.x), away = exp(min(0., up) * 5.), patches = .5 + .5 * sin(round * 5. + up * 9.) * sin(round * 3. - up * 14. + 1.7);
        vec3 land = mix(uGround * (.62 + .5 * patches), mix(uGround, uGrowth, .55), away * .7) * (1.1 + 1.1 * away); land = mix(land, uHaze * .8, smoothstep(.6, 1., away) * .3);
        // What stands on the horizon. All whole turns, so the ring closes; the far side from the sun is the lit one.
        float line = uRidge * (.5 + .28 * sin(round * 3. + .6) + .2 * sin(round * 7. + 2.) + .14 * sin(round * 16. + 4.) + .1 * sin(round * 29.)), lit = .5 - .5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4));
        vec3 stand = mix(uGrowth * (.55 + .75 * lit), uHaze, .24);
        vec3 seen = mix(land, stand, smoothstep(-.03, 0., up)); gl_FragColor = vec4(mix(seen, sky, smoothstep(line - .025, line + .025, up)), 1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), material); stage.add(dome);
  const sun = new THREE.Vector3(), haze = new THREE.Color(); let target = null, wait = 0, clouds = null, ridge = -1, growth = -1;
  return {
    /** Refiltered when the light has moved on: a couple of degrees of sun, or a new realm's or front's air. */
    update(dt, { direction, hemi, key, fog, cloudTexture }) {
      wait -= dt; const drift = Math.abs(haze.r - fog.r) + Math.abs(haze.g - fog.g) + Math.abs(haze.b - fog.b);
      const moved = Math.abs(ridge - horizon.ridge) > .02 || Math.abs(growth - horizon.growth[0]) > .02;   // another realm stands round us
      const jumped = !target || direction.distanceToSquared(sun) > .02 || drift > .35;
      if (!jumped && (wait > 0 || (direction.distanceToSquared(sun) < 9e-4 && drift < .04 && !moved && Boolean(clouds) === Boolean(cloudTexture)))) return false;
      wait = 2; sun.copy(direction); haze.copy(fog); clouds = cloudTexture; ridge = horizon.ridge; growth = horizon.growth[0];
      const day = Math.max(0, Math.min(1, direction.y * 4 + .4));
      uniforms.uSun.value.copy(direction); uniforms.uTop.value.copy(hemi.color).multiplyScalar(.6 + .4 * day); uniforms.uHaze.value.copy(fog); uniforms.uGround.value.copy(hemi.groundColor).multiplyScalar(.3 + .32 * day);
      // Trees and hills take the same light as the ground does.
      uniforms.uRidge.value = ridge; uniforms.uGrowth.value.setRGB(...horizon.growth).multiplyScalar(.5 + 1.1 * day).lerp(uniforms.uGround.value, .25);
      uniforms.uGlow.value.copy(key.color).multiplyScalar(.9 * day); uniforms.uClouds.value = cloudTexture ?? null; uniforms.uCloudy.value = cloudTexture ? 1 : 0;
      const keep = { target: renderer.getRenderTarget(), shadow: renderer.shadowMap.autoUpdate }; renderer.shadowMap.autoUpdate = false;
      const next = pmrem.fromScene(stage, 0, .1, 100, { size: 128 }); renderer.setRenderTarget(keep.target); renderer.shadowMap.autoUpdate = keep.shadow;
      scene.environment = next.texture; target?.dispose(); target = next; return true;
    },
    /** The filtered map went with the old graphics context. */
    reset() { target?.dispose(); target = null; wait = 0; },
    dispose() { if (scene.environment === target?.texture) scene.environment = null; target?.dispose(); pmrem.dispose(); material.dispose(); dome.geometry.dispose(); },
  };
}
