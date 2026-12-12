import {
  CatmullRomCurve3, CircleGeometry, Color, DoubleSide, LatheGeometry, SphereGeometry, TubeGeometry, Vector2, Vector3,
  ShaderMaterial, Group
} from 'three';
import { frame } from '../../../core/FrameUniforms.js';
import { carvedWeaveMesh } from './WeaveMetalwork.js';

/**
 * HYDROSTATIC LABYRINTH — the anchor body.
 *
 * An anchor used to be a blue teardrop egg inside bronze fins, which read as a
 * crystal in a cage. It is now what the spell is named for: a bronze cistern
 * holding a rippling water surface, a short spout, and six arches of water
 * thrown up out of the spout that fall back over the rim in a skirt of
 * droplets. Water is the only thing in the form that moves — the streams
 * stream (their texture slides along the arch), the surface rings out from the
 * spout, white water gathers where the arches break at the top and where
 * they land.
 *
 *  - **cistern**    LatheGeometry bowl in the presentation's bronze.
 *  - **surface**    a disc in the bowl, ripple rings and sun glint (mode 0).
 *  - **arches**     six TubeGeometry arcs, flowing streaks, white breaking tops
 *                   and a translucent body with a deep teal absorbing core.
 *  - **crown**      a squashed water bead where the arches leave the spout.
 *
 * Nothing here is per-frame JS: the shaders read the presentation's shared
 * `terrainTime` uniform.
 */

const TAU = Math.PI * 2;
const ARCHES = 6;

const VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const COMMON = /* glsl */ `
  uniform float uTime; uniform vec3 uLight; uniform float uMode;
  uniform vec3 uDeep; uniform vec3 uBody; uniform vec3 uFoam;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y);
  }
`;

const FRAG = /* glsl */ `
  ${COMMON}
  void main() {
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    float fres = pow(1.0 - abs(dot(N, V)), 2.4);
    float sun = pow(max(dot(N, normalize(V + uLight)), 0.0), 70.0);
    vec3 col; float alpha;
    if (uMode < 0.5) {
      // the basin surface: rings spreading from the spout, wind-chop on top
      vec2 p = vUv - 0.5;
      float r = length(p) * 2.0;
      float ring = pow(0.5 + 0.5 * cos(r * 34.0 - uTime * 5.5 + vn(p * 9.0 + uTime * 0.4) * 2.0), 5.0);
      float chop = vn(p * 22.0 + vec2(uTime * 0.9, -uTime * 0.6));
      vec3 n2 = normalize(N + vec3(chop - 0.5, 0.0, ring * 0.35 - 0.1) * 0.5);
      float glint = pow(max(dot(n2, normalize(V + uLight)), 0.0), 60.0);
      col = mix(uDeep, uBody, 0.2 + 0.5 * ring * (1.0 - r) + 0.25 * fres);
      col += uFoam * (ring * 0.25 * smoothstep(0.1, 0.5, r) + glint * 1.4 + smoothstep(0.84, 1.0, r) * 0.5);
      alpha = 0.94;
    } else {
      // a stream: uv.x runs down the arch, uv.y round it
      float s = vUv.x;
      float flow = vn(vec2(s * 26.0 - uTime * 6.0, vUv.y * 5.0));
      float streak = smoothstep(0.55, 0.9, flow);
      float apex = smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.2, 0.4, s));
      float land = smoothstep(0.82, 1.0, s);
      float breaking = vn(vec2(s * 40.0 - uTime * 9.0, vUv.y * 11.0));
      float white = clamp(apex * 0.6 + land * 0.9, 0.0, 1.0) * smoothstep(0.35, 0.8, breaking);
      col = mix(uDeep, uBody, 0.3 + 0.55 * (1.0 - abs(dot(N, V))));
      col += uFoam * (streak * 0.42 + sun * 1.5 + fres * 0.35);
      col = mix(col, uFoam, white * 0.85);
      alpha = clamp(0.62 + 0.3 * fres + white * 0.3, 0.0, 0.95) * (1.0 - smoothstep(0.93, 1.0, s) * 0.55);
    }
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function waterMaterial(clock, mode) {
  return new ShaderMaterial({
    uniforms: {
      uTime: clock,
      uMode: { value: mode },
      uLight: frame.uLightDir,
      uDeep: { value: new Color('#04283f') },
      uBody: { value: new Color('#1a8cbc') },
      uFoam: { value: new Color('#e6fbff') }
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: mode < 0.5,
    side: DoubleSide
  });
}

/** One arch's centreline: up out of the spout, over the top, down past the rim. */
function archCurve(index) {
  const a = (index / ARCHES) * TAU + (index % 2 ? 0.26 : 0);
  const tall = index % 2 ? 1 : 0.78;
  const reach = index % 2 ? 0.74 : 0.5;
  const c = Math.cos(a), s = Math.sin(a);
  const pts = [
    [0.0, 0.98, 0.0],
    [0.06 * reach * c, 1.2 + 0.4 * tall, 0.06 * reach * s],
    [0.36 * reach * c, 1.5 + 0.36 * tall, 0.36 * reach * s],
    [0.72 * reach * c, 1.34 + 0.22 * tall, 0.72 * reach * s],
    [1.02 * reach * c, 0.9, 1.02 * reach * s],
    [1.2 * reach * c, 0.46, 1.2 * reach * s]
  ].map(([x, y, z]) => new Vector3(x, y, z));
  return new CatmullRomCurve3(pts);
}

function ensureParts(v) {
  if (v.geo.hydroBowl) return;
  const bowl = new LatheGeometry(
    [[0.06, 0.1], [0.34, 0.14], [0.58, 0.3], [0.7, 0.52], [0.74, 0.58], [0.69, 0.6], [0.64, 0.54], [0.5, 0.38], [0.2, 0.26], [0.1, 0.3]]
      .map(([x, y]) => new Vector2(x, y)),
    28
  );
  bowl.computeVertexNormals();
  const surface = new CircleGeometry(0.67, 40);
  surface.rotateX(-Math.PI / 2);
  const spout = new LatheGeometry(
    [[0.1, 0.2], [0.13, 0.5], [0.09, 0.76], [0.17, 0.86], [0.2, 0.98], [0.12, 1.02], [0.06, 0.98]].map(([x, y]) => new Vector2(x, y)),
    20
  );
  spout.computeVertexNormals();
  const bead = new SphereGeometry(0.2, 18, 12);
  v.geo.hydroBowl = bowl;
  v.geo.hydroSurface = surface;
  v.geo.hydroSpout = spout;
  v.geo.hydroBead = bead;
  v.resources.push(bowl, surface, spout, bead);
  for (let i = 0; i < ARCHES; i++) {
    const tube = new TubeGeometry(archCurve(i), 26, i % 2 ? 0.066 : 0.052, 8, false);
    v.geo['hydroArch' + i] = tube;
    v.resources.push(tube);
  }
  v.mat.hydroSurface = waterMaterial(v.terrainTime, 0);
  v.mat.hydroStream = waterMaterial(v.terrainTime, 1);
  v.resources.push(v.mat.hydroSurface, v.mat.hydroStream);
}

/** Build the anchor body into group `g`. The caller has already placed the base and ring. */
export function buildHydrostaticFountain(v, g) {
  ensureParts(v);
  const body = new Group();
  body.name = 'hydrostatic-fountain';
  g.add(body);
  v.mesh('hydroBowl', 'bronze', body, 0, 0, 0, 1, 1, 1);
  const surface = v.mesh('hydroSurface', 'hydroSurface', body, 0, 0.5, 0, 1, 1, 1);
  surface.castShadow = false;
  v.mesh('hydroSpout', 'bronze', body, 0, 0, 0, 1, 1, 1);
  // Three cast spillways stand in the cistern like the overflow pipes of a
  // real fountain; the arches pass between them.
  for (let i = 0; i < 3; i++) {
    const pipe = carvedWeaveMesh(v, 'water', 'bronze', body, 0, 0.05, 0, 0.52, 0.52, 0.52);
    pipe.rotation.y = (i * TAU) / 3 + 0.5;
  }
  for (let i = 0; i < ARCHES; i++) {
    const arch = v.mesh('hydroArch' + i, 'hydroStream', body, 0, 0, 0, 1, 1, 1);
    arch.castShadow = false;
    arch.receiveShadow = false;
  }
  const bead = v.mesh('hydroBead', 'hydroStream', body, 0, 1.06, 0, 1, 0.62, 1);
  bead.castShadow = false;
  // drops that slide down each long arch's far leg and land in the basin
  for (let i = 1; i < ARCHES; i += 2) {
    const a = (i / ARCHES) * TAU + 0.26;
    const c = Math.cos(a), s = Math.sin(a);
    const drop = v.mesh('sphere', 'water', body, 0.74 * 0.9 * c, 1.1, 0.74 * 0.9 * s, 0.05, 0.085, 0.05);
    drop.userData.weaveSlide = {
      a: [0.74 * 0.95 * c, 1.12, 0.74 * 0.95 * s],
      b: [0.74 * 1.22 * c, 0.46, 0.74 * 1.22 * s],
      phase: i / ARCHES, speed: 1.1
    };
  }
  return body;
}
