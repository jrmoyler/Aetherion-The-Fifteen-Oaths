// Retain the herd's original instances, per-animal gait, colour multipliers and
// simulation. The offline sculpt is a refinement of the same bind geometry.
import { MeshDepthMaterial, RGBADepthPacking, Vector2 } from 'three';
import { withCreatureSkin } from './creatureSkin.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let models;
export function loadHerdDetail() {
  return models ??= new GLTFLoader().loadAsync('./assets/herds.glb').then(g => g.scene, error => {
    models = undefined;
    throw error;
  });
}

const step = /* glsl */`
  float weight = 1. - smoothstep(.17,.95,position.y);
  float phase = herdStep.x + (position.x * position.z > 0. ? .0 : 3.141593);
  float stride = herdStep.y * weight;
  transformed.z += sin(phase)*stride*.21;
  transformed.y += max(.0,cos(phase))*stride*.09 + abs(sin(phase))*herdStep.y*.014;
`;

// The lifted tundra animation moved whole bodies through space. Integrate
// stride from travel, so a stationary animal can stop partway through a cycle.
export function animateCaribou(member) {
  const mesh = member.m, uniform = { value: new Vector2(member.ph, 0) };
  mesh.material = mesh.material.clone();
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.herdStep = uniform;
    shader.vertexShader = 'uniform vec2 herdStep;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n' + step);
  };
  mesh.material.customProgramCacheKey = () => 'caribou-travel-1';
  member.walk = distance => {
    uniform.value.x = (uniform.value.x + distance * 4.76) % (Math.PI * 2);
    uniform.value.y = Math.min(1, uniform.value.y + distance * 12);
  };
}

// Keep the contact shadows under the actual hoof and lowered muzzle.
export function herdShadow(mesh) {
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = mesh.material.onBeforeCompile;
  depth.customProgramCacheKey = mesh.material.customProgramCacheKey;
  mesh.customDepthMaterial = depth;
}

// Preserve markings at grazing distance. A coarse vertex palette alone turns
// the stripes into patches and leaves the giraffe without its reticulation.
const markings = {
  cow: `float pied = smoothstep(-.05,.05,crNoise(p*vec3(1.62,1.19,1.13)+.16*tuft));
        pigment = mix(vec3(.062,.045,.038),vec3(.77,.73,.68),pied);`,
  zebra: `float turn = .54*sin(p.y*6.+p.z*2.1);
          float s = mix(p.y*43.,(p.z+turn*.36+.07*tuft)*29.,smoothstep(.52,.84,p.y));
          pigment = vec3(mix(.032,.76,smoothstep(-.2,.22,sin(s))));`,
  giraffe: `vec3 cells = crCell(p*3.4+.16*tuft);
            pigment = mix(vec3(.89,.74,.56),vec3(.38,.126,.029)*(.74+cells.z*.49),
                           smoothstep(.036,.094,cells.y-cells.x)*smoothstep(.78,1.8,p.y));`,
};

function hide(material, name, height, wet) {
  withCreatureSkin(material, 'fur', { box: [0,height], grain: name === 'sheep' ? .55 : 1.4,
    long: name === 'sheep' ? .91 : .34, creature: {id:name}, wet });
  if (!markings[name]) return;
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      {
        vec3 p = vCrP, pigment;
        float tuft = crNoise(p*8.7) + .22*crNoise(p*47.);
        ${markings[name]}
        float coat = smoothstep(.039,.12,max(diffuseColor.r,diffuseColor.g));
        diffuseColor.rgb = mix(diffuseColor.rgb,pigment,.85*coat);
      }`);
  };
  material.customProgramCacheKey = () => key + '|pelt-' + name;
}

export function refineHerd(library, animals, wet) {
  const refined = new Map();
  for (const [mesh, name] of animals) {
    const original = mesh.geometry;
    const source = library.getObjectByName(name)?.geometry;
    if (!source?.attributes.color || !source.attributes.normal) continue;
    if (!refined.has(original)) {
      const geometry = source.clone();
      if (original.attributes.aLeg) geometry.setAttribute('aLeg', original.attributes.aLeg);
      geometry.userData.herd = name;
      refined.set(original, geometry);
      original.dispose();
    }
    mesh.geometry = refined.get(original);
    if (mesh.isInstancedMesh) mesh.boundingSphere = mesh.boundingBox = null;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    hide(mesh.material, name, mesh.geometry.boundingBox.max.y, wet);
    // Blender exports RGBA colours. Re-evaluate the vertex colour shader.
    mesh.material.needsUpdate = true;
  }
}
