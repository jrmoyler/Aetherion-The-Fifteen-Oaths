// Shared ribbon lattice. Vertex programs trace the motion of a secondary material
// at the contact point. No particles, random allocation, or wall-clock time.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';

// Project the upright receiver onto the plane normal to the fragment ray.
// Only material between the camera and that body loses opacity. The rear
// silhouette, contact print and unrelated environmental reactions stay intact.
export const receiverVisibility = /* glsl */ `
  uniform vec4 uReceiver;
  float foregroundVisibility(vec3 pointView) {
    if (uReceiver.w < .5) return 1.;
    vec3 ray = isOrthographic ? vec3(0.,0.,-1.) : normalize(pointView);
    vec3 up = viewMatrix[1].xyz;
    vec3 base = (viewMatrix * vec4(uReceiver.xyz,1.)).xyz + .34 * up;
    vec3 lateral = up - ray * dot(up, ray);
    float height = clamp(dot(pointView - base, lateral) / max(.0001,dot(lateral,lateral)), 0., 1.32);
    vec3 gap = base + height * up - pointView;
    float depth = dot(gap,ray);
    float radius = length(gap - depth * ray);
    float shield = (1. - smoothstep(.265,.57,radius)) * smoothstep(0.,.15,depth);
    // Closed forms can stack many transparent faces over the same pixel.
    return mix(1., .012, shield);
  }
`;

const trajectories = {
  // Released sparks cool into low, drifting ash.
  fire: `float plume = (1.-t)*(1.-t);
    q = d*(.23+r*.91+t*.36)+s*(.16*sin(9.*t+i)+t*t*.37);
    h = (.1+1.65*r)*sin(3.14*t)+t*.13;
    if (mod(i,3.)<.5) {
      q=d*(.19+r*.63)+s*.17*sin(8.*t+i);
      h=.05+t*(.92+1.3*r);
      width*=1.+3.1*plume;
    } else width*=.54+1.1*plume;
    glow = .4+1.28*(1.-t);`,
  // Frost spears burst low and settle into a flat dendritic fringe.
  frost: `float arm=floor(i/6.); float spoke=arm*1.0472;
    vec2 axis=vec2(cos(spoke),sin(spoke));
    q=axis*(.13+t*(1.08+.24*r)) + vec2(-axis.y,axis.x)*sign(sin(i*2.1))*.46*max(0.,t-.28)*mod(i,3.);
    h=.035+(1.-t)*(.16+.43*r);
    if(mod(i,3.)<.5){ h+=t*(.53+r*.84); width*=1.+2.7*(1.-t); }
    glow=1.15;`,
  // Successive branches lock to electrode nodes while a packet traverses them.
  storm: `float joint=floor(t*6.); float b=fract(t*6.);
    q=d*(.26+t*1.52)+s*.18*mix(sin(joint*4.4+i),sin((joint+1.)*4.4+i),b);
    h=.07+(1.-t)*(.35+.94*r)+abs(sin(t*9.+i))*.10;
    width *= .64; glow=2.05;`,
  // Water that collects at the seam sheds along lifted arcs then runs downhill.
  water: `q=d*(.28+t*(.76+.66*r))+s*sin(t*3.14)*(.14+.25*r);
    h=.033+max(0.,sin(3.14*t))*(.24+.73*r);
    width*=mix(.48,1.38,t); glow=.9;`,
  // A dry fault heaves chips, then widens a dark stepped scree apron.
  earth: `float shelf=floor(i/3.)*.26;
    q=vec2((r-.5)*2.25+t*.38,(fract(i*.43)-.5)*1.42)+vec2(.17,-.38)*t;
    h=.05+(.26+.38*r)*sin(3.14*t)+.07*max(0.,1.-3.*abs(t-.23));
    width*=1.65; glow=.24+.22*sin(shelf);`,
  // Distinct splinters split away from the prism, taper and refract downwards.
  crystal: `q=d*(.14+(1.-t)*.21+t*(.63+.3*r))+s*max(0.,t-.46)*.52;
    h=.06+(1.-t)*(.61+r*.9)+.12*sin(t*3.14);
    width*=1.14; glow=1.28;`,
  // Sheared laminar wisps roll up at one edge, then peel downwind.
  wind: `q=vec2((t-.5)*3.25,(r-.5)*1.28+.20*sin(t*6.+i*.32));
    h=.19+.25*r+sin(t*3.14)*(.42+.34*cos(t*8.+r*3.));
    width*=.96; glow=.76;`,
  // Paired pressure antinodes move away along parallel longitudinal lanes.
  sound: `q=vec2((t-.5)*2.75,(r-.5)*1.56);
    h=.08+(.24+.34*r)*pow(sin(t*6.283+i*.19),2.)*sin(t*3.14);
    width*=.61; glow=1.28;`,
  // Samaras peel from a vascular tip, flutter edgewise, settle near the root.
  nature: `q=d*(.37+t*.82)+s*(.29*sin(t*5.4+i*.16));
    h=.045+(1.-t)*(.42+.87*r)+.18*sin(t*8.+i)*sin(t*3.14);
    width*=1.34; glow=.62;`,
  // A ruptured membrane draws a filament from a pore before it pinches off.
  poison: `vec2 pore=vec2(fract(i*.618)-.5,fract(i*.377)-.5)*1.83;
    q=pore+s*.24*sin(t*4.+i)+d*t*.16;
    h=.08+.92*t*r+.17*sin(t*3.14); width*=1.4; glow=.71+t*.49;`,
  // Facets throw collimated spectral slivers from displaced parallel origins.
  light: `vec2 lens=vec2((r-.5)*1.72, (fract(i*.27)-.5)*.8);
    q=lens+vec2(.45,.25)*(1.+r)*t;
    h=.09+t*(.48+.98*r); width*=.60; glow=1.64;`,
  // Votive flakes fold over and come to rest at the foot of the product.
  holy: `q=d*(.27+t*(.64+r*.42))+s*.25*sin(4.*t+i*.27);
    h=.06+(1.-t)*(.57+r*.91)+.17*sin(t*4.);
    width*=1.14; glow=1.25;`,
  // Orbital ejecta run along inclined elliptical paths while the orbit opens.
  cosmic: `float theta=i*.73+t*2.7;
    float orbit=.63+r*.58+.24*t;
    q=vec2(cos(theta)*orbit,sin(theta)*orbit*.69);
    h=.71+sin(theta+.61)*(.22+.24*r)+.16*(1.-t); width*=.66;glow=1.62;`,
  // Suspended debris follows a falling arc inward, with a flat touchdown.
  gravity: `float theta=i*.61+t*2.8;
    q=vec2(cos(theta),sin(theta))*(.12+(1.-t)*1.35);
    h=.044+.64*(1.-t)*(.4+r)+.24*sin(t*3.14);width*=.74;glow=.46;`,
  // Low trailing pennants elongate, snag at midline and fray.
  shadow: `q=vec2((r-.5)*1.73,(t-.5)*2.25)+s*(sin(t*6.+i*.7)*.19);
    h=.045+.48*sin(t*3.14)*(.45+.55*r)+.11*(1.-t);width*=.98;glow=.27;`,
  // Negative seams zipper into a cut that closes along a single axis.
  void: `float split=sign(sin(i+1.));
    q=vec2((r-.5)*2.4,split*(.17+.68*(1.-t)))+vec2(.10*t,0.);
    h=.07+(1.-t)*(.38+.69*r);width*=.89;glow=.64;`,
  // Capillary branches pull into the central seam in a sequence of pulses.
  blood: `q=d*(1.-t)*1.24 + s*.19*sin(t*8.+i)*sin(t*3.14);
    h=.06+.30*sin(t*3.14)+.16*r; width*=1.05;glow=.91;`,
  // Discharged inscription strokes trace angular turns at symbol junctions.
  arcane: `float a=floor(i/4.)*.698;vec2 axis=vec2(cos(a),sin(a));
    q=axis*(.23+min(t,.55)*1.63)+vec2(-axis.y,axis.x)*max(0.,t-.55)*1.68;
    h=.14+r*.62+.18*sin(t*3.14);width*=.57;glow=1.56;`,
  // Parallax echoes split into three staggered sheets and align on expiry.
  illusion: `float pane=floor(i/12.)-1.;
    q=vec2((r-.5)*1.91+t*.21,pane*.36*(1.-t)+.43*sin(t*3.14+i*.1));
    h=.08+t*(.6+.66*r);width*=1.20;glow=.94;`,
  // Escapement teeth ride a stepped stroke; the late teeth fall back to rest.
  time: `float clock=floor(t*7.)/7.;float a=i*.71+clock*1.56;
    q=vec2(cos(a),sin(a))*(.67+.40*r);
    h=.075+(.28+.56*r)*(1.-t)+.21*fract(t*7.);width*=.82;glow=1.16;`,
  // Tangential shear sheds tapered parallel ribbons across the travel axis.
  motion: `q=vec2((t-.5)*3.12,(r-.5)*1.24+.29*t*t);
    h=.044+.18*r+.46*sin(t*3.14)*(1.-t);width*=.81;glow=1.38;`,
  // Residual packets turn square corners at adjacent vias and descend.
  tech: `float lane=floor(i/4.);
    q=vec2((lane-4.)*.23+max(0.,t-.62)*1.57,(min(t,.62)-.31)*2.1);
    h=.056+.22*(1.-smoothstep(.55,.72,t))+.085*mod(i,4.);width*=.66;glow=1.43;`,
  // Lamellar stress fragments push apart, hang briefly, then seat in the floor.
  force: `float endcap=sign(sin(i*.75+.2));
    q=vec2((r-.5)*1.95,endcap*(.22+.49*t));
    h=.04+sin(t*3.14)*(.25+.51*r);width*=1.26;glow=.72;`
};

export function createReactionAccentGeometry() {
  const vertices = [];
  const indices = [];
  const lanes = 36, steps = 12;
  for (let lane=0; lane<lanes; lane++) {
    const first=vertices.length/3;
    for (let j=0;j<=steps;j++) {
      vertices.push(j/steps,-1,lane, j/steps,1,lane);
      if (j<steps) {
        const k=first+j*2;
        indices.push(k,k+1,k+2,k+1,k+3,k+2);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  return geometry;
}

const body = ELEMENT_IDS.map((element,index) => {
  const law = trajectories[element] ?? 'q=d*t; h=.08; glow=.8;';
  return (index===0?'if':'else if')+'(uDialect < '+(index+.5).toFixed(1)+'){'+law+'}';
}).join('\n');

const vertexShader = /* glsl */ `
  uniform float uAge,uStill,uRole,uEnergy,uDialect,uLink;
  varying float vContour,vAcross,vFade,vGlow,vStrand;
  varying vec3 vPointView;
  vec3 pathAt(float t,float i,float r,out float width,out float glow){
    vec2 d=vec2(cos(i*2.39996),sin(i*2.39996)), s=vec2(-d.y,d.x);
    vec2 q=vec2(0.);float h=.08;
    width=.028;glow=1.;
    ${body}
    // Constructive contacts draw material inward. Counteracts split at impact.
    if(uRole<.5) q*=.71+.29*(1.-t);
    else if(uRole<1.5) q+=s*.2*sin(t*3.14159);
    else q.y+=.26*t; // cascade paths follow the committed event bearing
    // Three existing lanes carry the reaction out of the previous region.
    if(uLink>0. && i<3.) {
      q=vec2((i-1.)*.11*sin(3.14159*t),-uLink*(1.-t));
      h=.07+(.12+.05*i)*sin(3.14159*t);
      width=.042; glow=1.18;
    }
    return vec3(q.x,max(.028,h),q.y);
  }
  void main(){
    float i=position.z, r=fract(sin(i*19.091+.37)*437.13);
    float age=mix(uAge,.42,uStill);
    // Alternating cohorts sweep the surface initially, then carry its shed
    // material through decay. A still frame retains the same phase throughout.
    float release=mod(i,3.)*.095+.028*r+(.21*step(.5,mod(i,2.)));
    float life=clamp((age-release)/(.67+.16*r),0.,1.);
    float trail=mix(.16,.55,fract(i*.38196));
    float head=mix(life,1.-life,step(.5,uRole)*step(uRole,1.5));
    if(uLink>0. && i<3.) {
      life=clamp(age*1.8,0.,1.);
      head=.24+.83*life;
      trail=.84;
    }
    float t=clamp(head+(position.x-.72)*trail,.0,1.);
    float w,g,unusedW,unusedG;
    vec3 c=pathAt(t,i,r,w,g);
    vec3 adjacent=pathAt(clamp(t+.008,0.,1.),i,r,unusedW,unusedG);
    vec4 mv=modelViewMatrix*vec4(c,1.);
    vec2 delta=(modelViewMatrix*vec4(adjacent-c,0.)).xy;
    vec2 normal=vec2(-delta.y,delta.x)/max(.0001,length(delta));
    float tip=sin(position.x*3.14159);
    mv.xy+=normal*position.y*w*(.38+.82*tip)*(.74+.35*uEnergy);
    vContour=position.x;vAcross=position.y;vGlow=g;
    vFade=smoothstep(0.,.09,life)*(1.-smoothstep(.8,1.,life))*(.38+.62*tip);
    if(uLink>0. && i>=3.) vFade*=.45;
    vStrand=r;
    vPointView=mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`;
const fragmentShader = /* glsl */ `
  uniform vec3 uBody,uHot,uDark;
  uniform float uFade;
  ${receiverVisibility}
  varying float vContour,vAcross,vFade,vGlow,vStrand;
  varying vec3 vPointView;
  void main(){
    float feather=1.-smoothstep(.58,1.,abs(vAcross));
    float alpha=feather*vFade*uFade*foregroundVisibility(vPointView);
    if(alpha<.012) discard;
    float crest=pow(max(0.,1.-abs(vAcross)),2.);
    vec3 base=mix(uDark,uBody,.32+.48*vStrand);
    vec3 color=mix(base,uHot,smoothstep(.34,.98,vContour)*.54)+uHot*crest*vGlow*.57;
    gl_FragColor=vec4(color,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createReactionAccent(geometry,u) {
  const material=new ShaderMaterial({vertexShader,fragmentShader,side:DoubleSide,
    uniforms:{uReceiver:u.uReceiver,uLink:u.uLink,uAge:u.uAge,uStill:u.uStill,uRole:u.uRole,uEnergy:u.uEnergy,
      uFade:u.uFade,uBody:u.uBody,uDark:u.uDark,uHot:u.uHot,uDialect:{value:0}},
    transparent:true,depthWrite:false,forceSinglePass:true});
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=3;
  return mesh;
}

export function setReactionAccent(mesh,element) {
  const dialect=ELEMENT_IDS.indexOf(element);
  mesh.material.uniforms.uDialect.value=dialect;
  mesh.visible=dialect>=0;
}
