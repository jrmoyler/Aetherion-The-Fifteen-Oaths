import {
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Float32BufferAttribute,
  MeshStandardMaterial,
  TubeGeometry,
  Vector3
} from 'three';

const TAU = Math.PI * 2;

function sculpt(v, key, create) {
  if (!v.geo[key]) {
    const geometry = create();
    geometry.computeBoundingSphere();
    v.geo[key] = geometry;
    v.resources.push(geometry);
  }
  return key;
}

function organ(v, key, points, widths) {
  return sculpt(v, key, () => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    const segments = 20,
      sides = 8;
    const geometry = new TubeGeometry(curve, segments, 1, sides, false);
    const pos = geometry.attributes.position,
      normal = geometry.attributes.normal;
    const point = new Vector3(),
      radial = new Vector3();
    for (let j = 0; j <= segments; j++) {
      const t = j / segments;
      curve.getPointAt(t, point);
      const u = t * (widths.length - 1),
        i = Math.min(Math.floor(u), widths.length - 2);
      const radius = widths[i] * (1 - (u - i)) + widths[i + 1] * (u - i);
      for (let k = 0; k <= sides; k++) {
        const ix = j * (sides + 1) + k;
        radial.fromBufferAttribute(normal, ix).multiplyScalar(radius).add(point);
        pos.setXYZ(ix, radial.x, radial.y, radial.z);
      }
    }
    geometry.computeVertexNormals();
    return geometry;
  });
}

function leaf(v) {
  return sculpt(v, 'network-folded-leaf', () => {
    const geometry = new BufferGeometry(),
      positions = [],
      colors = [],
      indices = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        w = 0.22 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.88);
      const arch = Math.sin(t * Math.PI) * 0.074;
      positions.push(-w, t * 0.69, arch, w * 0.12, t * 0.69 + 0.025, arch + 0.068, w, t * 0.69, arch - 0.032);
      const band = i % 3 === 0 ? 0.62 : 1;
      colors.push(0.25 * band, 0.64 * band, 0.31 * band, 0.83, 1, 0.55, 0.32 * band, 0.73 * band, 0.42 * band);
      if (i < 12)
        for (let j = 0; j < 2; j++) {
          const a = i * 3 + j;
          indices.push(a, a + 1, a + 3, a + 3, a + 1, a + 4);
        }
    }
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  });
}

export function buildWorldroot(v, frame) {
  const trunk = organ(
    v,
    'worldroot-trunk',
    [
      [0, 0, 0],
      [-0.14, 0.48, 0.06],
      [0.11, 0.88, 0],
      [-0.09, 1.35, -0.06],
      [0.14, 1.79, 0.03]
    ],
    [0.22, 0.19, 0.13, 0.085, 0.025]
  );
  const root = organ(
    v,
    'worldroot-buttress',
    [
      [0.02, 0.64, 0],
      [0.26, 0.28, 0.07],
      [0.57, 0.09, 0.11],
      [0.9, 0.025, 0]
    ],
    [0.15, 0.11, 0.065, 0.009]
  );
  const bough = organ(
    v,
    'worldroot-branch',
    [
      [0, 0, 0],
      [0.28, 0.1, 0.06],
      [0.52, 0.29, -0.07],
      [0.64, 0.56, 0.03]
    ],
    [0.105, 0.081, 0.053, 0.011]
  );
  const leafKey = leaf(v);
  if (!v.mat.worldrootLeaf) {
    v.mat.worldrootLeaf = new MeshStandardMaterial({
      color: 0xcbe9b0,
      vertexColors: true,
      side: DoubleSide,
      roughness: 0.61,
      metalness: 0.07
    });
    v.mat.worldrootBark = new MeshStandardMaterial({ color: 0x735444, roughness: 0.83, metalness: 0.06 });
    v.resources.push(v.mat.worldrootLeaf, v.mat.worldrootBark);
  }
  v.mesh(trunk, 'worldrootBark', frame);
  for (let i = 0; i < 4; i++) v.mesh(root, 'worldrootBark', frame).rotation.y = (i * TAU) / 4 + 0.38;
  for (let i = 0; i < 6; i++) {
    const a = i * 2.399,
      h = 0.78 + i * 0.155;
    const branch = v.mesh(bough, 'worldrootBark', frame, 0, h, 0, .73 - i * .042, 1, .76);
    branch.rotation.y = a;
    for (let n = 0; n < 2; n++) {
      const petal = v.mesh(
        leafKey,
        'worldrootLeaf',
        branch,
        0.31 + n * 0.28,
        0.16 + n * 0.26,
        n * 0.065,
        .84,
        .78 + n * .12,
        .86
      );
      // Keep the upper shoots upright, leaving daylight between crowns.
      petal.rotation.z = -(.38 + n * .14 - i * .032);
      petal.rotation.y = (n ? -0.56 : 0.83) + i * 0.085;
    }
  }
}

// Use the extruded contour itself to inset two goldsmith's lines into both broad faces.
// The cavity stays dark under flat lighting; grazing light still catches the real bevel.
export function carveEnamel(material, points, style) {
  const knots = points.map((p) => `vec2(${p[0].toFixed(4)},${p[1].toFixed(4)})`);
  const edges = knots
    .map((a, i) => `d = min(d, distanceToEdge(vInlay.xy,${a},${knots[(i + 1) % knots.length]}));`)
    .join('\n');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInlay;\nvarying vec3 vInlayNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInlay = position; vInlayNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vInlay;
varying vec3 vInlayNormal;
float distanceToEdge(vec2 pt, vec2 a, vec2 b) {
  vec2 ab=b-a;
  return length(pt-a-ab*clamp(dot(pt-a,ab)/max(dot(ab,ab),.00001),0.,1.));
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if(abs(vInlayNormal.z)>.8){
  float d=2.; ${edges}
  float aa = max(.004,fwidth(d));
  float gold = 1.-smoothstep(.008,.008+aa,abs(d-.041));
  float groove = 1.-smoothstep(.013,.013+aa,abs(d-.081));
  float brass = 1.-smoothstep(.003,.003+aa,abs(d-.105));
  float striae = .78 + .12*sin(vInlay.y*42.+1.3*sin(vInlay.x*11.)) + .1*cos(vInlay.x*16.+vInlay.y*3.);
  diffuseColor.rgb *= mix(.51,1.06,striae) * (1.-.76*groove);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74,.47,.19),gold*.82 + brass*.37);
}`
      );
  };
  material.customProgramCacheKey = () => 'network-inlay-v1-' + style;
}
