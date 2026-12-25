// What polished things reflect: the sky that is actually overhead. A small dome (zenith, haze at the horizon, the glow on
// the sun's side, the painted clouds, the ground below) is filtered into the scene's environment map. The sun's own disc
// is left out on purpose: it already lights everything as the key light, and a second one in the map burns paving white.
import * as THREE from 'three';

export function createSkyEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer), stage = new THREE.Scene(), c = () => ({ value: new THREE.Color() });
  const uniforms = { uTop: c(), uHaze: c(), uGround: c(), uGlow: c(), uSun: { value: new THREE.Vector3(0, 1, 0) }, uClouds: { value: null }, uCloudy: { value: 0 } };
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`uniform vec3 uTop, uHaze, uGround, uGlow, uSun; uniform sampler2D uClouds; uniform float uCloudy; varying vec3 vWay;
      void main() { vec3 d = normalize(vWay); float up = d.y, toSun = max(0., dot(d, uSun));
        vec3 sky = mix(uHaze, uTop, pow(clamp(up, 0., 1.), .45)) + uGlow * (.35 * pow(toSun, 3.) + 1.1 * pow(toSun, 24.));
        if (uCloudy > 0. && up > .02) { vec4 cloud = textureLod(uClouds, vec2(atan(d.z, d.x) / 6.2831853, sqrt(asin(min(1., up)) / 1.5708)), 0.); sky = sky * (1. - cloud.a) + cloud.rgb * 1.15; }
        gl_FragColor = vec4(mix(uGround, sky, smoothstep(-.06, .03, up)), 1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), material); stage.add(dome);
  const sun = new THREE.Vector3(), haze = new THREE.Color(); let target = null, wait = 0, clouds = null;
  return {
    /** Refiltered when the light has moved on: a couple of degrees of sun, or a new realm's or front's air. */
    update(dt, { direction, hemi, key, fog, cloudTexture }) {
      wait -= dt; const drift = Math.abs(haze.r - fog.r) + Math.abs(haze.g - fog.g) + Math.abs(haze.b - fog.b);
      const jumped = !target || direction.distanceToSquared(sun) > .02 || drift > .35;
      if (!jumped && (wait > 0 || (direction.distanceToSquared(sun) < 9e-4 && drift < .04 && Boolean(clouds) === Boolean(cloudTexture)))) return false;
      wait = 2; sun.copy(direction); haze.copy(fog); clouds = cloudTexture;
      const day = Math.max(0, Math.min(1, direction.y * 4 + .4));
      uniforms.uSun.value.copy(direction); uniforms.uTop.value.copy(hemi.color).multiplyScalar(.6 + .4 * day); uniforms.uHaze.value.copy(fog); uniforms.uGround.value.copy(hemi.groundColor).multiplyScalar(.3 + .32 * day);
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
