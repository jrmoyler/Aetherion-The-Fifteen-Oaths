// Bind-pose landmarks measured on the shipped turnaround rigs. Each row holds
// the source sheet, midpoint of the pupils (x, y, shallowest z), separation
// and eye-to-mouth height in millimetres. Leave opaque helmets, blindfolds
// and sheets without a registered portrait alone.
import { Vector3, Vector4 } from 'three';
import { portraitMotion } from './portraitMotion.js';
import { portraitAtlas } from './reference-face.js';

export const portraits = {
  'oath-01-ninja':    [90, -7, 1673,  62, 66, 64],
  'oath-01-sorcerer': [91,  2, 1398,  77, 63, 59],
  'oath-02-ninja':    [89, -8, 1571,  67, 61, 57],
  'oath-02-sorcerer': [88,  2, 1927, 127, 75, 73],
  'oath-03-ninja':    [85, -4, 1840,  88, 63, 67],
  'oath-03-sorcerer': [87,  1, 1542,  53, 66, 73],
  'oath-04-sorcerer': [86,  0, 1664, 126, 68, 73],
  'oath-05-ninja':    [82,  6, 1727, 107, 70, 64],
  'oath-05-sorcerer': [83,  0, 1581,  94, 68, 67],
  'oath-06-sorcerer': [80,  6, 1759, 120, 57, 59],
  'oath-07-sorcerer': [78,-22, 1348, 285, 73, 73],
  'oath-08-ninja':    [77,  0, 1667,  80, 81, 80],
  'oath-08-sorcerer': [76,  5, 1589,  65, 62, 57],
  'oath-09-sorcerer': [74, -2, 1724,  64, 67, 73],
  'oath-10-sorcerer': [72, -1, 1472,  83, 68, 69],
  'oath-11-sorcerer': [70,  4, 1843,  62, 72, 82],
  'oath-12-sorcerer': [67,  2, 1629,  75, 82, 71],
  'oath-13-sorcerer': [66,  3, 1653,  64, 72, 55],
  'oath-14-sorcerer': [64, -4, 1573,  88, 71, 67],
  'oath-15-sorcerer': [62,  4, 1815,  49, 68, 67],
};

// This is a second set of texture coordinates on the same skinned triangles.
// Across a broken UV island the registered plate carries the missing pigment.
// Keep the painted silhouette at hair, beard, masks and temples. Projection
// is restricted in depth to keep the portrait off the back of the head.
const pigment = /* glsl */`
  vec2 face = vPortrait.xy;
  float temple = 1. - smoothstep(.20, .315, abs(face.x));
  float forehead = 1. - smoothstep(.096, .19, face.y);
  float throat = smoothstep(portraitCrop, portraitCrop + .055, face.y);
  float skinWeight = portraitReady * temple * forehead * throat
                   * smoothstep(-.025, -.006, vPortrait.z);
  // An asymmetric fringe covers the viewer's left eye on the Theatre robe.
  skinWeight *= 1. - portraitFringe * (1. - smoothstep(-.15, -.035, face.x))
                         * smoothstep(-.165, -.055, face.y);
  // Close the upper lid over the cornea. Sample the actual brow-side
  // skin immediately above each eye, keeping eyebrow and lashes distinct.
  vec2 orbit = vec2(abs(face.x) - .148, face.y);
  float outer = smoothstep(.044,.085,abs(orbit.x));
  float lidLine = -.018 + .014*outer + orbit.x*.042;
  // Compression precedes the jaw response. Restrict the squint to the
  // opening so it never smears the temple, fringe or nose bridge.
  float pinch = portraitTension.x * (1. - outer);
  float closing = mix(.044 - .022*pinch,lidLine,portraitBlink);
  float aperture = (1.-outer) * (1.-smoothstep(.028,.052,abs(face.y)));
  float covered = aperture * smoothstep(closing-.006,closing+.005,face.y)
                          * smoothstep(.0,.27,portraitBlink);
  vec2 chartPoint = face - portraitGaze * vec2(.091,.062) * aperture;
  chartPoint.y += .32 * pinch * face.y * aperture;
  // Move the inner brow down and in, leaving the corners of the eyes fixed.
  float brow = smoothstep(.025, .063, face.y) * (1. - smoothstep(.082, .15, face.y))
             * (1. - smoothstep(.035, .112, abs(orbit.x + .042)));
  chartPoint.xy += vec2(sign(face.x) * .006, .014) * brow * portraitTension.x;
  float mouth = (1. - smoothstep(.0, .07, abs(face.y + .295)))
              * (1. - smoothstep(.045, .14, abs(face.x)));
  // A shallow opening follows the painted lip seam. Corners stay sewn.
  float seam = face.y + .295 - .004*smoothstep(.014,.09,abs(face.x));
  float part = mouth * portraitTension.y;
  chartPoint.y -= part * clamp(seam * .72, -.014, .014);
  chartPoint.y = mix(chartPoint.y,.042 + (face.y-lidLine)*.20,covered);
  vec2 tileUV = clamp(chartPoint / vec2(.8,1.) + vec2(.5,.495), .012, .988);
  vec3 pigment = texture2D(portraitMap, (portraitChart.zw + tileUV) / vec2(6.,5.)).rgb;
  float lashes = 1. - smoothstep(.001,.006,abs(face.y - closing));
  pigment *= 1. - .82*lashes*aperture*portraitBlink;
  vec2 lens = orbit / vec2(.062, .024);
  float cornea = (1. - smoothstep(.62, 1.08, dot(lens,lens))) * skinWeight * (1.-covered);
  float lip = (1. - smoothstep(.012, .044, abs(face.y+.295)))
              * (1. - smoothstep(.082, .16, abs(face.x)));
  diffuseColor.rgb = mix(diffuseColor.rgb, pigment, skinWeight * (.85+.15*covered));
  float lipGap = 1. - smoothstep(.0, .006, abs(seam)-part*.009);
  diffuseColor.rgb *= 1. - .76 * lipGap * skinWeight * smoothstep(.0,.42,part);
  metalnessFactor *= 1. - skinWeight;
  roughnessFactor = mix(roughnessFactor, .54 - .15 * lip, skinWeight);
  roughnessFactor = mix(roughnessFactor, .18, cornea);
  // The catchlight travels with the iris, behind the lid. Filter it away
  // before a subpixel highlight can sparkle on a distant face.
  vec2 pupil = vec2(face.x - sign(face.x) * .148, face.y) - portraitGaze * vec2(.091,.062);
  float resolution = max(fwidth(face.x), fwidth(face.y));
  float closeEye = (1. - smoothstep(.005, .014, resolution)) * cornea;
  float glint = 1. - smoothstep(.002, .007 + resolution * .35, length(pupil - vec2(-.009, .006)));
  float limbal = 1. - smoothstep(.002, .007, abs(length(pupil) - .021));
  diffuseColor.rgb *= 1. - .20 * limbal * closeEye;
  diffuseColor.rgb += vec3(.42, .45, .5) * glint * closeEye;
  // The tear meniscus catches a second, narrow line of sky light.
  float wetLine = 1. - smoothstep(.001,.004,abs(face.y - lidLine));
  diffuseColor.rgb += vec3(.075,.085,.09) * wetLine * closeEye * (1. - portraitBlink);
  // Subtle warm colour in cheeks, with a cooler transition under the brow.
  float cheek = 1. - smoothstep(.02, .12, length(vec2(orbit.x, face.y + .12)));
  diffuseColor.rgb *= 1. + skinWeight * (cheek * vec3(.065,-.012,-.022) - brow * .07);

`;

// Physical scale detail only perceptible at conversational range. Attenuate
// at the pixel limit. A gentle corneal bulge catches the existing world light.
const detail = /* glsl */`
  {
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
    float pixel = max(length(dx), length(dy));
    vec3 cell = floor(vPortrait * vec3(170.,170.,730.));
    cell = fract(cell * vec3(.1031,.1030,.0973));
    cell += dot(cell, cell.yzx + 33.33);
    float pore = smoothstep(.68, .98, fract((cell.x + cell.y) * cell.z));
    float closeUp = (1. - smoothstep(.00036, .001, pixel)) * (skinWeight - cornea);
    float height = .0016 * cornea - .00005 * pore * closeUp;
    vec3 u = cross(dy, normal), v = cross(normal, dx);
    float det = dot(dx, u);
    vec3 slope = (u*dFdx(height) + v*dFdy(height)) * sign(det) / max(abs(det),1.e-9);
    normal = normalize(normal - slope / max(1., length(slope)*2.));
    diffuseColor.rgb *= 1. - .065 * pore * closeUp;
  }
`;

export function fitPortrait(material, key, animator) {
  if (!portraits[key]) return;
  const [sheet, x, y, z, width, height] = portraits[key], index = sheet - 62;
  const previous = material.onBeforeCompile, program = material.customProgramCacheKey.bind(material);
  const sampler = { value: null }, ready = { value: 0 };
  const blink = {value:0};
  const eyes = portraitMotion(index * .37, [], []);
  if (animator) animator.poseFace = (dt, graph) => { blink.value = eyes.pose(dt, graph) ?? blink.value; };
  const origin = new Vector3(x,y,z).multiplyScalar(.001);
  // Matches tools/characters/bake_portrait_atlas.py.
  const chart = new Vector4(296 / width, 295 / height, index % 6, 4 - Math.floor(index / 6));
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      portraitOrigin: { value: origin }, portraitChart: { value: chart },
      portraitTension: { value: eyes.tension }, portraitBlink: blink, portraitGaze: {value:eyes.gaze},
      portraitMap: sampler, portraitReady: ready,
      portraitCrop: { value: [90,82,77].includes(sheet) ? -.067 : -.436 },
      portraitFringe: { value: sheet === 66 ? 1 : 0 },
    });
    const coords = 'varying vec3 vPortrait; uniform vec4 portraitChart; uniform vec2 portraitTension; uniform float portraitCrop, portraitReady;\n';
    shader.vertexShader = coords + 'uniform vec3 portraitOrigin;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      vPortrait = (position - portraitOrigin) * vec3(portraitChart.xy, 1.);
      // Lower and retract the jaw as the lips part. The
      // deformation precedes skinning and fades at the chin/neck boundary.
      float jaw = (1. - smoothstep(-.39,-.28,vPortrait.y))
                * smoothstep(-.56,-.45,vPortrait.y)
                * (1. - smoothstep(.13,.31,abs(vPortrait.x)))
                * smoothstep(-.058,-.004,vPortrait.z)
                * (1. - step(-.1,portraitCrop)) * portraitReady;
      transformed.yz -= vec2(.006,.0018) * jaw * portraitTension.y;`);
    shader.fragmentShader = coords + `
      uniform sampler2D portraitMap;
      uniform vec2 portraitGaze; uniform float portraitBlink;
      uniform float portraitFringe;
    ` + shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + pigment)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + detail);
  };
  material.customProgramCacheKey = () => program() + '|portrait-3';
  material.needsUpdate = true;
  // The material can compile before a distant actor is close enough to
  // start streaming. Binding the sampler later keeps that program live.
  return async () => {
    if (typeof document === 'undefined') return false;
    const atlas = portraitAtlas();
    sampler.value = atlas.texture;
    const ok = await atlas.loaded;
    ready.value = ok ? 1 : 0;
    return ok;
  };
}
