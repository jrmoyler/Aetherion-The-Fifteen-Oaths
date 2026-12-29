// The physical cage only resolves centimetres. Add smaller creases where the
// actual skinned surface compresses, using the existing seam-free drapery atlas.
// vGd holds compliance and the simulated excursion in metres. gdRest stays
// attached to the garment even across a texture seam or a moving elbow.
import { foldHeights, foldTexture, GRADIENT, PERIOD } from './sheets/fold-chart.js';

const nap = /* glsl */`
{
  float fibre = smoothstep(.04,.62,vGd.x) * (1. - smoothstep(.08,.5,metalnessFactor));
  float edge = 1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  // Grazing fibres scatter incident light. Wet fabric loses loft.
  float loft = fibre * smoothstep(.21,.69,roughnessFactor);
  reflectedLight.indirectDiffuse += min((reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)
    * loft * edge * edge * .29, vec3(.32));
}`;

const folds = /* glsl */`
{
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 rx = dFdx(gdRest), ry = dFdy(gdRest);
  // Both areas are measured in square metres per pixel, so camera tilt and
  // zoom cancel. A stretched panel flattens while bent joints gather folds.
  float ratio = length(cross(dx,dy)) / max(1.e-10,length(cross(rx,ry)));
  float gather = 1. - smoothstep(.71,1.03,ratio);
  float room = smoothstep(.001,.024,vGd.y);
  float cloth = smoothstep(.04,.66,vGd.x) * (1. - smoothstep(.08,.5,metalnessFactor));
  float nearFold = 1. - smoothstep(.008,.027,max(length(rx),length(ry)));
  // Bias the weft along the sleeves and curve it around the rib cage.
  float sleeve = smoothstep(.15,.37,abs(gdRest.x)) * smoothstep(.82,1.22,gdRest.y);
  vec2 chart = vec2(gdRest.x + gdRest.z * (.77 + .45*gdRest.x),
                    gdRest.y + .16*gdRest.z - sleeve*.68*abs(gdRest.x)) / ${PERIOD};
  vec4 gradient = (texture2D(gdFold,chart) * 2. - 1.) * ${GRADIENT.toFixed(1)};
  vec2 ridge = gradient.rg * (.0024 + .0035*room) + gradient.ba * (.0006 + .006*gather);
  // Sample crease height alongside gradient for 12-20% fold-valley micro-AO and crisp crest lift.
  vec2 foldSample = texture2D(gdFoldH, chart).rg - .3;
  float foldH = foldSample.r * (.45 + .55*room) + foldSample.g * (.15 + .85*gather);
  float foldValley = smoothstep(.02, -.24, foldH) * nearFold * cloth;
  float foldCrest = smoothstep(.04, .34, foldH) * nearFold * cloth;
  diffuseColor.rgb *= (1. - .18 * foldValley) * (1. + .075 * foldCrest);
  roughnessFactor = clamp(roughnessFactor + .05 * foldValley - .025 * foldCrest, 0., 1.);
  // Woven twill follows the panel, including its bias on the sleeves.
  // Filter the thread pitch before even one period spans fewer than two
  // pixels. The normal, dye and specular response share the same warp.
  vec2 thread = chart * vec2(168.,212.);
  vec2 coverage = 1. - smoothstep(vec2(.18),vec2(.46),fwidth(thread));
  vec2 yarn = sin(thread*6.2831853) * coverage;
  float twill = yarn.x*yarn.y;
  float nap = cloth * smoothstep(.29,.68,roughnessFactor);
  diffuseColor.rgb *= 1. + nap*(.05*twill + .025*yarn.x);
  roughnessFactor = clamp(roughnessFactor + nap*.043*twill,0.,1.);
  ridge += nap * .041 * yarn;
  vec3 a = cross(dy,normal), b = cross(normal,dx);
  float det = dot(dx,a);
  vec3 slope = (a*dot(ridge,dFdx(chart)) + b*dot(ridge,dFdy(chart))) * sign(det) / max(abs(det),1.e-9);
  normal = normalize(normal - slope * (nearFold * cloth / max(1.,length(slope)*3.)));
}`;

export function foldLight(shader, compact) {
  // Sheet-built costumes already have their own per-panel crease gradients.
  if (!compact && !shader.fragmentShader.includes('uniform sampler2D foldGradient')) {
    shader.uniforms.gdFold = { value: foldTexture() };
    shader.uniforms.gdFoldH = { value: foldHeights() };
    shader.fragmentShader = 'uniform sampler2D gdFold; uniform sampler2D gdFoldH;\n' + shader.fragmentShader.replace(
      '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + folds);
  }
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + nap);
}
