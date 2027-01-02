// Key light, sky fill and shadows, shared by the game loop and the review stage.
//
// The sun carries two shadow maps: a sharp one around the hero and a wide one that reaches the middle distance, so
// woods and walls keep casting shadows where a single map used to end. The second map belongs to a companion light of
// zero intensity; the directional block of three's lighting chunk is patched once to blend the two for every material.
import * as THREE from 'three';
import { createShadowTracker } from './celestial-light.js';
import { patchSoftShadows, shadowRadius } from './softShadows.js';
import { patchAir } from './aerial.js';

// Medium has only 1024 texels. Keep about 21 cm per texel and fade
// the outer band while it is still detailed enough to resolve a railing.
const FAR_REACH = { medium: 108, high: 230, ultra: 280 }, NEAR_REACH = { medium: 46, high: 40, ultra: 44 };
let patched = false;
/** Blend the companion cascade in. `keyShadow` (0 shaded .. 1 lit) stays in scope for materials that need it. */
export function patchCascades() {
  if (patched) return; patched = true;
  patchSoftShadows(); patchAir();
  const chunk = THREE.ShaderChunk.lights_fragment_begin, start = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const end = chunk.indexOf('#endif', chunk.indexOf('#pragma unroll_loop_end', start)) + 6;
  if (start < 0 || end < start) { console.warn('[light] three.js lighting chunk changed; distant shadows are off'); return; }
  THREE.ShaderChunk.lights_fragment_begin = `${chunk.slice(0, start)}
float keyShadow = 1.0;
#if ( NUM_DIR_LIGHTS > 1 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS == 2 )
  {
    getDirectionalLightInfo( directionalLights[ 0 ], directLight );
    if ( receiveShadow ) {
      vec3 nearUv = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w, farUv = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
      float inNear = 1.0 - smoothstep( .40, .49, max( abs( nearUv.x - .5 ), abs( nearUv.y - .5 ) ) );
      float inFar = 1.0 - smoothstep( .42, .49, max( abs( farUv.x - .5 ), abs( farUv.y - .5 ) ) );
      float nearShadow = 1.0, farShadow = 1.0;
      // Derivatives are only defined outside the branches.
      vec2 nearPlane = receiverPlane( nearUv, .8 ), farPlane = receiverPlane( farUv, 1.6 );
      shadowPlane = nearPlane;
      if ( inNear > 0.0 ) nearShadow = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
      shadowPlane = farPlane;
      if ( inNear < 1.0 && inFar > 0.0 ) farShadow = mix( 1.0, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), inFar );
      keyShadow = mix( farShadow, nearShadow, inNear );
    }
    directLight.color *= keyShadow;
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
#else
${chunk.slice(start, end).replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(', 'keyShadow = ( directLight.visible && receiveShadow ) ? getShadow(').replace(/(vDirectionalShadowCoord\[ i \] \) : 1\.0;)/, '$1\n\t\tdirectLight.color *= keyShadow;')}
#endif${chunk.slice(end)}`;
}

export function createWorldLights(scene, quality) {
  patchCascades();
  const hemi = new THREE.HemisphereLight('#a9c4e4', '#4a3e2c', .8);
  const make = (reach, size, bias, normalBias, depth) => {
    const light = new THREE.DirectionalLight('#fff0ce', 2.3);
    light.position.set(-90, 140, 75); light.castShadow = quality.shadows;
    light.shadow.mapSize.set(size, size);
    Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: depth });
    light.shadow.bias = bias; light.shadow.normalBias = normalBias;
    light.shadow.camera.updateProjectionMatrix();
    return light;
  };
  const near = NEAR_REACH[quality.name] ?? 60, far = FAR_REACH[quality.name] ?? 0;
  const sun = make(near, quality.shadowSize, -.0003, .035, 400);
  sun.shadow.radius = shadowRadius(quality, sun.shadow.camera);
  scene.add(hemi, sun, sun.target);
  const followNear = createShadowTracker(sun);
  let distant = null, followFar = null;
  if (quality.shadows && far) {
    distant = make(far, Math.min(quality.shadowSize, 2048), -.0012, .35, 900);
    // Focus sits 430 m down the light axis. Avoid fetching entire towns
    // through the back of the map when the sun is near the horizon.
    if (quality.name === 'medium') {
      Object.assign(distant.shadow.camera, { near: 180, far: 592 });
      distant.shadow.camera.updateProjectionMatrix();
      distant.shadow.bias *= 900 / (592 - 180);
    }
    distant.shadow.radius = shadowRadius(quality, distant.shadow.camera, true);
    distant.color.setScalar(0); distant.intensity = 0; distant.shadow.autoUpdate = false;
    scene.add(distant, distant.target); followFar = createShadowTracker(distant);
  }
  // The light shafts read the same two maps (lightShafts.js).
  scene.userData.keyLights = { sun, distant };
  const ahead = new THREE.Vector3(), centre = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), lastSun = new THREE.Vector3(), sunUnit = new THREE.Vector3(), wide = new THREE.Vector3();
  const nearFocus = new THREE.Vector3(), nearSun = new THREE.Vector3();
  const nearHz = quality.name === 'ultra' && !quality.handheld ? 60 : 30;
  let nextNear = -Infinity, nextFar = -Infinity, nearLast = false;
  if (quality.shadows) sun.shadow.autoUpdate = false;
  function invalidate() {
    nextNear = nextFar = -Infinity;
    for (const light of [sun, distant]) if (light?.castShadow) {
      light.shadow.dispose();
      light.shadow.map = light.shadow.mapPass = null;
      light.shadow.needsUpdate = true;
    }
  }
  /** Follow the hero. Both maps lean toward where the camera looks: shadows behind the camera are wasted texels. */
  function track(focus, offset, camera, now = performance.now()) {
    ahead.set(0, 0, 0);
    if (camera) { camera.getWorldDirection(ahead); ahead.y = 0; if (ahead.lengthSq() > 1e-4) ahead.normalize(); }
    followNear(centre.copy(focus).addScaledVector(ahead, near * .55), offset);
    if (!quality.shadows) return;
    sunUnit.copy(offset).normalize();
    // Reuse the previous light-space projection between updates. A turn,
    // teleport or abrupt sky change immediately invalidates either cascade.
    wide.copy(focus).addScaledVector(ahead, far * .5);
    // Something has to be drawn again at once after a leap or a change of light; otherwise the two maps take turns, and
    // the one that waits keeps, for one frame, a picture that still lies where it was drawn.
    const moved = nearFocus.distanceToSquared(centre), turned = nearSun.distanceToSquared(sunUnit), leap = moved > 400 || turned > 1e-4, nearDue = now >= nextNear || moved > 1 || turned > 1e-6;
    const wantFar = distant && !(now < nextFar && wide.distanceToSquared(last) < 64 && sunUnit.distanceToSquared(lastSun) < 1e-6);
    const farDue = wantFar && (leap || !nearDue || !nearLast); nearLast = leap || (nearDue && !farDue);
    if (nearLast) {
      nextNear = now + 1000 / nearHz - 1;
      nearFocus.copy(centre); nearSun.copy(sunUnit);
      sun.shadow.needsUpdate = true;
    }
    if (!farDue) return;
    centre.copy(wide);
    nextFar = now + 399; last.copy(centre); lastSun.copy(sunUnit);
    followFar(centre, wide.copy(sunUnit).multiplyScalar(430)); distant.updateMatrixWorld(); distant.shadow.needsUpdate = true;
  }
  return { hemi, sun, distant, track, invalidate };
}
