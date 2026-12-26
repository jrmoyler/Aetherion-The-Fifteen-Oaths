// Engraving follows local construction coordinates, so turning an artifact also
// turns its grain, strata or inscription. Standard lighting and shadow hooks
// remain intact.
const surface = {
  lithicMomentum: 'float cut=abs(sin(9.*p.y+1.7*sin(6.*p.x)+2.4*p.z)); float vein=1.-smoothstep(.05,.17,cut);',
  diamondRemembrance:
    'float cut=abs(fract((p.y+.43*p.x-.6*p.z)*3.)-.5); float vein=(1.-smoothstep(.01,.055,cut))*.75;',
  antiphase: 'float cut=abs(sin(p.y*28.+p.z*3.)); float vein=1.-smoothstep(.05,.22,cut);',
  daybreakExposure:
    'float cut=abs(sin((p.x+.22*p.y)*32.)); float vein=(1.-smoothstep(.07,.23,cut))*smoothstep(.2,1.2,p.y);',
  absolution: 'float cut=abs(sin(p.y*16.+sin(atan(p.z,p.x)*12.))); float vein=(1.-smoothstep(.05,.23,cut));',
  lagrangeTrap: 'float cut=abs(sin((p.x+p.z-p.y)*15.)); float vein=1.-smoothstep(.03,.24,cut);',
  spatialExcision: 'float cut=abs(p.x+.12*sin(p.y*6.)+.07*sin(p.y*13.)); float vein=1.-smoothstep(.025,.095,cut);',
  paradoxAudience: 'float cut=abs(abs(p.x)-.22-.09*sin(p.y*7.)); float vein=1.-smoothstep(.02,.06,cut);',
  inertiaVerdict: `
    // Broad copper serrations on the jaws, with a narrow highlight at each cut.
    float cut = abs(sin((p.y - p.x) * 12.0));
    float vein = 0.46 * (1.0 - smoothstep(0.12, 0.58, cut))
               + 0.54 * (1.0 - smoothstep(0.04, 0.22, cut));
  `,
};
export function finishMaterial(id, material, accent, tier) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.matrixAccent = { value: accent };
    shader.vertexShader =
      'varying vec3 matrixLocal;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n matrixLocal=position;');
    shader.fragmentShader = 'varying vec3 matrixLocal; uniform vec3 matrixAccent;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 p=matrixLocal;
      ${surface[id]}
      float grain=fract(sin(dot(floor(p*56.),vec3(12.99,78.23,33.17)))*43758.54);
      diffuseColor.rgb*=.73+.26*grain;
      diffuseColor.rgb=mix(diffuseColor.rgb,matrixAccent,vein*.78);
    `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      totalEmissiveRadiance*=.75+.25*grain;
      totalEmissiveRadiance+=matrixAccent*(vein*${tier === 2 ? '.13' : '.58'});
    `,
      );
  };
  material.customProgramCacheKey = () => id + '-engraving-' + tier;
}

export const engravings = [
  // Wheel track: paired tread rails, spaced cross-bars, fractured outer edge.
  'float rails=line(abs(p.x)-.25,.023);float joins=line(fract(p.y*6.)-.5,.045)*step(abs(p.x),.28);float motif=rails+joins;',
  // Crystal facets from concentric opposing triangular planes.
  'float facets=abs(mod(a+1.047,2.094)-1.047);float motif=line(r*cos(facets)-.43,.015)+line(r*cos(abs(mod(a,2.094)-1.047))-.54,.012);',
  'float motif=line(p.y-.22*sin(12.*p.x-uTime*4.),.022)+line(p.y+.22*sin(12.*p.x-uTime*4.),.022);',
  'float motif=line(abs(sin(12.*a))*.36,.019)*smoothstep(.32,.65,r)+line(r-.32,.018);',
  'float motif=line(r-.37-.12*cos(6.*a),.012)+line(r-.52-.13*cos(6.*a),.018);',
  'float motif=line(length(vec2(p.x*1.7,p.y))-.64,.018)+line(length(vec2(p.x,p.y*1.7))-.64,.018);',
  'float motif=line(p.y+.035*sin(p.x*19.)+.051*sin(p.x*12.),.026)+line(abs(p.y)-.23+.045*sin(p.x*16.),.011);',
  'float motif=0.;for(int i=0;i<3;i++){float theta=float(i)*2.094;motif+=line(length(p-.39*vec2(cos(theta),sin(theta)))-.24,.016);}',
  'float motif=line(abs(p.x)-.39,.023)+line(fract((p.y+abs(p.x)*.72)*3.-uTime*.48)-.52,.048)*step(abs(p.x),.41);',
];
