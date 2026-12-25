// Object-space cuts remain attached to moving props. Fade unresolved engraving
// into the base finish instead of letting fine highlights sparkle at distance.
const cuts = {
  alloy: 'p.y*84. + p.z*5. + 1.3*sin(9.*p.x + p.z*4.)',
  stone: 'p.y*28. + 2.4*sin(p.x*5.+p.z*3.) + .7*sin(13.*p.z-p.x*8.)',
  gem: 'dot(p,vec3(19.,31.,-13.)) + 4.*abs(sin(p.x*6.+p.z*4.))',
};

export function finishSurface(material, kind) {
  material.customProgramCacheKey = () => 'surface-cut-v2-' + kind;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCutPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvCutPos = position;');
    shader.fragmentShader = 'varying vec3 vCutPos;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      {
        vec3 p = vCutPos;
        float phase = ${cuts[kind]};
        float resolveCut = 1. - smoothstep(.65, 3., fwidth(phase));
        float seam = smoothstep(.52,.98,cos(phase))*resolveCut;
        float lip = smoothstep(.65,.99,cos(phase-.98))*resolveCut;
        // Broad planes remain readable after the engraved lines minify.
        float plane = .5 + .5*sin(phase*.16 + p.x*1.7);
        float relief = plane * (1. - smoothstep(.8, 3., fwidth(phase*.16)));
        diffuseColor.rgb *= .91 + .18*relief - seam*.34 + lip*.19;
        roughnessFactor = clamp(roughnessFactor + seam*.23 - lip*.14,.09,1.);
        totalEmissiveRadiance *= 1. - seam*.38 + lip*.15;
      }`);
  };
}
