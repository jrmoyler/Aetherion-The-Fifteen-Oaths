// Realm plates for the showcase: the shipped world, looked at once from the middle of a sanctuary court.
// A plate is a cube of the surroundings plus a sharp plan of the paving, both scene-linear at half scale (so
// highlights up to 2.0 survive 8 bits), and the light they were taken in. Heroes are then lit and filmed against it
// for the price of a sky box: the world itself takes many seconds a frame on a software renderer.
import * as THREE from 'three';
import * as stage from './world-stage.js';
import { SANCTUARY_LAYOUT } from '@shared/sanctuary-layout.js';

export const EYE = 1.5, PLAN = 9; // metres above the court; half width of the paving plan
let ctx, court;
const convert = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){vec3 c=clamp(texture2D(map,vUv).rgb*.5,0.,1.);gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)),1.);}' });

export async function open({ oath, tier = 'medium', hour = 16, along = 0, side = 0 }) {
  await stage.open({ tier, oath, width: 64, height: 64 }); ctx = window.ctx;
  const { spawn, shrine } = SANCTUARY_LAYOUT[oath], dx = shrine.x - spawn.x, dz = shrine.z - spawn.z, far = Math.hypot(dx, dz), ux = dx / far, uz = dz / far;
  const x = spawn.x + ux * along + uz * side, z = spawn.z + uz * along - ux * side;
  await stage.shot({ eye: [x, 60, z], look: [x + ux, 60, z + uz], hour, png: false, abs: true });
  const y = ctx.collision.groundAt(x, z, spawn.y + 1) ?? spawn.y;
  court = { x, y, z, ahead: Math.atan2(ux, uz) };
  const { sun, hemi, track } = ctx.render, offset = sun.position.clone().sub(sun.target.position);
  track(new THREE.Vector3(x, y, z), offset); ctx.scene.updateMatrixWorld(); ctx.renderer.shadowMap.needsUpdate = true;
  const grade = ctx.postprocessing.grade, plain = (v) => v?.isColor || v?.isVector3 ? v.toArray() : Array.isArray(v) ? [...v] : v;
  return { oath, hour, eye: EYE, plan: PLAN, ahead: court.ahead, exposure: ctx.renderer.toneMappingExposure,
    sun: { dir: offset.normalize().toArray(), color: sun.color.toArray(), intensity: sun.intensity },
    hemi: { sky: hemi.color.toArray(), ground: hemi.groundColor.toArray(), intensity: hemi.intensity },
    grade: Object.fromEntries(['contrast', 'saturation', 'vignette', 'shadowTint', 'lightTint', 'split'].map((k) => [k, plain(grade?.[k]?.value)])) };
}
const FACES = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, -1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]];
/** One face (0..5: +x -x +y -y +z -z in world axes, seen from inside, unmirrored) or 'plan'. Returns a webp data URL. */
export function shoot(face, size) {
  const { renderer, scene, camera: main } = ctx; let camera;
  if (face === 'plan') {
    camera = new THREE.OrthographicCamera(-PLAN, PLAN, PLAN, -PLAN, 30, 45); camera.up.set(0, 0, -1);
    camera.position.set(court.x, court.y + 32.4, court.z); camera.lookAt(court.x, court.y, court.z);
  } else {
    const f = FACES[face]; camera = new THREE.PerspectiveCamera(90, 1, .3, 4000); camera.up.set(f[3], f[4], f[5]);
    camera.position.set(court.x, court.y + EYE, court.z); camera.lookAt(court.x + f[0], court.y + EYE + f[1], court.z + f[2]);
  }
  camera.layers.mask = main.layers.mask; camera.updateMatrixWorld();
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4 });
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.setSize(size, size, false); convert.uniforms.map.value = target.texture;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), convert); quad.frustumCulled = false;
  renderer.render(new THREE.Scene().add(quad), camera); const url = renderer.domElement.toDataURL('image/webp', .94);
  ctx.renderer.shadowMap.autoUpdate = false; // the light does not move between the faces
  target.dispose(); return url;
}
