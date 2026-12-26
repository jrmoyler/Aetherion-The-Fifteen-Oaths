import { surfaceFamily } from './animated.js';

export const lightSurface=surfaceFamily('light',['#916742','#ffd76b','#dcf9ff'],`
  float fringe=pow(.5+.5*cos(v*13.+u*4.-t*3.),4.);
  vec3 diffract=.55+.45*cos(vec3(.4,2.5,4.4)+i*.83+v*3.);
  color=mix(middle*.63,trim,.23+.77*edge)+diffract*(.29+.51*fringe)+body*.19*rim;
  density=.16+.24*fringe+.26*edge;
  if(variant==0){
    float ray=.5+.5*cos(7.*v+2.*u+i);
    color=mix(vec3(.97,.21,.025),vec3(1.6,1.22,.62),(.42+.57*ray)*(1.-u*.49));
    density=(.34+.37*ray)*(1.-.35*u);
    if(i>=9.){
      float r=v*.5+.5,theta=u*TAU;
      float lattice=.5+.5*cos(theta*6.-t*2.4+i+.5*r);
      float transmission=.69+.24*lattice+.13*cos(r*19.-lattice);
      color=mix(vec3(1.25,.61,.14),vec3(.93,.30,.035),r);
      density=(1.-smoothstep(.12,1.,r))*.78*transmission;
    }
  }
  if(variant==2 && i>=5.){
    color=mix(vec3(.10,.47,.56),vec3(.85,1.15,1.13),.34*fringe+.54*edge+.26*u);
    density=.85;
  }
`,{
  'lanterncrossing':[12,`
    bool groundPool=i>=9.;
    float lamp=groundPool?i-9.:floor(i/3.),flute=mod(i,3.),a=lamp*TAU/3.;
    float start=.06+lamp*.095,d=ease(t,start,.77+lamp*.045),beat=.34+lamp*.15;
    vec2 center=radial(a)*(2.85-3.9*d)+vec2(.26*sin(t*5.+lamp),0.);
    float h=.67+1.58*d+.53*sin(PI*d)-.72*(.23+.77*ease(t,start,start+.18));
    float glow=pulse(t,beat,beat+.19),theta=flute*TAU/3.+v*.76+u*.16;
    if(groundPool){
      float radius=(.5+.5*v)*(.68+.83*d+.73*glow);
      return vec4(ground(center+radial(u*TAU)*radius,.064+.006*lamp),
        gate(t,start,.98,.065)*(.61+.39*glow));
    }
    float radius=mix(.22,.82+.55*glow,u);
    return vec4(ground(center+radial(theta)*radius,mix(h,.095,u)),gate(t,start,.95,.07)*(.36+.64*glow));
  `],
  'luxweaver':[12,`
    float row=floor(i/2.),s=mod(row,2.)*2.-1.,warp=mod(i,2.);
    float p=clamp(ease(t,.05,.82)*6.-row,0.,1.),f=u*p;
    float x=s*1.72*(1.-2.*f)*(1.-2.*warp);
    vec3 pt=vec3(x,.32+.24*sin(PI*f)+.061*v+.11*(2.*warp-1.)*sin(TAU*f),L*(row+f)/6.+.069*v);
    return vec4(pt,gate(t,.035,.94,.06)*.69*smoothstep(0.,.09,p));
  `],
  'needlecamera':[15,`
    float gather=ease(t,.015,.29),fan=ease(t,.31,.73),a=i*TAU/5.+.25;
    if(i>=5.){
      bool image=i>=10.;
      float blade=mod(i,5.),ratio=image?fan:1.,r=.14+.93*u;
      float theta=blade*TAU/5.+.23+(1.-u)*1.22+v*(.37+.20*sin(PI*u));
      vec2 petal=radial(theta)*r*ratio;
      vec2 center=image?vec2(2.65*fan,1.25+.54*fan):vec2(0.,1.37);
      vec2 plane=center+petal*(image?-1.:.51);
      float z=image?L*(.32+.68*fan):L*.32-.32;
      return vec4(plane,z+.16*sin(PI*u)*(1.-v*v),image?gate(t,.31,.89,.08):gate(t,.005,.76,.07));
    }
    bool behind=u<.39;float f=behind?u/.39:(u-.39)/.61;
    float z=behind?mix(.38,L*.32,f*gather):L*(.32+.68*f*fan);
    float width=behind?1.-f:f*fan,r=width*(.92+.20*v);
    vec3 pos=vec3((behind?0.:2.65*f*fan)+r*cos(a),1.37+(behind?0.:.42*f*fan)+r*sin(a)+v*.12*width,z);
    return vec4(pos,gate(t,.02,.90,.06)*(behind?1.-ease(t,.32,.53):ease(t,.30,.46)));
  `],
  'heliograph':[4,`
    float p=ease(t,.17,.81)*4.,tip=clamp(p-i,0.,1.);
    vec2 base=i==0.?vec2(0.):i==1.?vec2(-1.8,.23):i==2.?vec2(1.7,.49):vec2(-.7,.72);
    vec2 end=i==0.?vec2(-1.8,.23):i==1.?vec2(1.7,.49):i==2.?vec2(-.7,.72):vec2(0.,1.);
    float f=u*tip,w=(.06+.43*pow(sin(PI*f),2.))*v;
    vec2 pos=mix(base,end,f);
    return vec4(pos.x+w*.71,1.45+w,pos.y*L,gate(p,i-.01,i+1.52,.14)*smoothstep(0.,.11,tip));
  `],
  'chromafold':[7,`
    float a=i-3.,fan=ease(t,.275,.80),q=fan*u;
    float fold=.16*sin(PI*u)*v;
    return vec4(a*1.16*q+v*(.07+.15*q),1.2+q*(.30-.17*abs(a))+.21*sin(PI*u)+fold,
      L*(.32+.68*q*(1.-.047*abs(a))),gate(t,.275,.94,.05));
  `]
});
