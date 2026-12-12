import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial
} from 'three';
import { finishFor } from '../strokes/finishes.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { prefersReducedMotion } from '../../abilities/expansion-2026/ExpansionAtmosphere.js';
import { fire, frost, storm, water } from './fluidScores.js';
import { earth, crystal, wind, sound } from './solidScores.js';

// The independent sheets share a draw. A sheet can be continuous (liquid),
// edged (a fracture), or briefly articulate a pressure boundary in the air.
const media = {
  fire: [fire, '#841728', '#ff9f28', '#fff1a6',
    'float lick = sin(15.*u - 8.*v + 2.*sin(u*11.-clock*12.) - clock*21.); ridge = .5+.5*lick;'],
  frost: [frost, '#257da3', '#9be4ff', '#f6ffff',
    'float cuts = abs(fract(5.*u+1.8*v)-.5); ridge = 1.-smoothstep(.02,.1,cuts);'],
  storm: [storm, '#5331aa', '#99b5ff', '#efffff',
    'ridge = .4+.6*pow(1.-abs(v),3.);'],
  water: [water, '#096575', '#61cbd0', '#e2ffef',
    'float lens=sin(14.*u-clock*13.+2.4*sin(8.*v+u*9.+clock*8.)); ridge=1.-smoothstep(.03,.32,abs(lens));'],
  earth: [earth, '#6e4942', '#cc965d', '#ffe7aa',
    'float band=fract(4.*v+u*1.8+.26*sin(u*15.+lane)); ridge=1.-smoothstep(.035,.17,abs(band-.48));'],
  crystal: [crystal, '#59447f', '#a48de7', '#fff0ff',
    'float facet=fract(4.*u+v*1.4); ridge=.18*step(.48,facet)+.82*(1.-smoothstep(.016,.09,abs(facet-.5)));'],
  wind: [wind, '#41747c', '#aed5bd', '#fbffe4',
    'float shear=sin(7.*v+1.4*sin(u*8.-clock*11.)); ridge=pow(shear*.5+.5,5.);'],
  sound: [sound, '#916451', '#e6bc71', '#fffbdc',
    'float harmonics=cos(u*32.-clock*16.)*sin(v*8.); ridge=.3+.7*harmonics*harmonics;']
};

const spells = new Map();
for (const [element, [scores]] of Object.entries(media)) {
  Object.entries(scores).forEach(([id, [sheets]], index) => spells.set(id, { element, sheets, index }));
}

function sheetGeometry(count) {
  const positions = [], indices = [];
  const length = 28, width = 4;
  for (let lane=0; lane<count; lane++) {
    const base = positions.length/3;
    for (let row=0; row<=width; row++) {
      for (let col=0; col<=length; col++) {
        positions.push(col/length, row/width*2-1, lane);
        if (row===width || col===length) continue;
        const i=base+row*(length+1)+col;
        indices.push(i,i+1,i+length+1, i+1,i+length+2,i+length+1);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  return geometry;
}

function materialFor(spell, index) {
  const {element,accent}=spell;
  const [scores,base,lit,edge,finish]=media[element];
  const colors=element==='crystal'?finishFor(spell):[base,lit,edge];
  const programs=Object.values(scores).map(([,shape],i)=>
    (i?'else ':'')+'if(style=='+i+'){'+shape+'}').join('\n');
  return new ShaderMaterial({
    side:DoubleSide, forceSinglePass:true, transparent:true, depthWrite:false,
    uniforms:{
      age:{value:0}, reach:{value:1}, style:{value:index}, opacity:{value:1},
      glow:frame.uGlobalGlow, intensity:frame.uShaderIntensity,
      base:{value:new Color(colors[0])}, lit:{value:new Color(colors[1]).lerp(new Color(accent),.25)}, edge:{value:new Color(colors[2])}
    },
    vertexShader:`
      uniform float age,reach; uniform int style;
      varying vec3 sheet; varying float strength,clock;
      const float PI=3.14159265, TAU=6.28318531;
      float phase(float t,float a,float b){return clamp((t-a)/(b-a),0.,1.);}
      float bell(float x){return sin(PI*clamp(x,0.,1.));}
      float pulse(float x){return smoothstep(0.,.12,x)*(1.-smoothstep(.55,1.,x));}
      float side(float lane){return mod(lane,2.)*2.-1.;}
      vec2 radial(float a){return vec2(cos(a),sin(a));}
      vec3 ground(vec2 p,float y){return vec3(p.x,y,p.y);}
      void main(){
        float u=position.x,v=position.y,lane=position.z,t=age;
        vec3 p=vec3(0.); float power=1.;
        ${programs}
        sheet=position; strength=power; clock=t;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float opacity,glow,intensity; uniform vec3 base,lit,edge;
      varying vec3 sheet; varying float strength,clock;
      void main(){
        float u=sheet.x,v=sheet.y,lane=sheet.z;
        float edgeMask=1.-smoothstep(.79,1.,abs(v));
        float endMask=smoothstep(0.,.07,u)*(1.-smoothstep(.93,1.,u));
        float ridge=0.; ${finish}
        float spine=1.-smoothstep(.05,.23,abs(v));
        float lip=1.-smoothstep(.014,.12,abs(abs(v)-.71));
        float alpha=opacity*intensity*strength*edgeMask*endMask*(.25+.45*ridge+.26*spine+.28*lip);
        if(alpha<.013)discard;
        vec3 color=mix(base,lit,.32+.56*ridge+.10*lip);
        color+=edge*(.36*ridge+.50*lip+.64*spine)*glow;
        gl_FragColor=vec4(color,min(.89,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function dressRelease(spell) {
  const score=spells.get(spell.id);
  if(!score) return spell;
  return {
    ...spell,
    reliefScale: {'snowshoeprints':.46,'taluszipper':.56,'beryl-escapement':.67,'tourmaline-suture':.72,'opal-stairwell':.75}[spell.id] ?? spell.reliefScale,
    build(group) {
      const art=spell.build(group);
      const surface=new Mesh(sheetGeometry(score.sheets),materialFor(spell,score.index));
      surface.name=spell.id+' release';
      surface.frustumCulled=false;
      surface.layers.set(LAYER.VFX);
      surface.visible=false;
      group.add(surface);
      return {art,surface,reduced:false};
    },
    update(state,t,reach,strike) {
      spell.update(state.art,t,reach,strike);
      if(t===0) state.reduced=prefersReducedMotion();
      const opacity=settings.global.opacity*Math.min(1,settings.global.explosionIntensity);
      state.surface.visible=t>0 && t<1 && !state.reduced && opacity>0;
      if(!state.surface.visible) return;
      const uniforms=state.surface.material.uniforms;
      uniforms.opacity.value=opacity;
      uniforms.age.value=t;
      uniforms.reach.value=reach;
    }
  };
}
