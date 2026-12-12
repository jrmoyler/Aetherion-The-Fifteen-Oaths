import { surfaceFamily } from './animated.js';

export const holySurface=surfaceFamily('holy',['#a8741f','#f7d487','#fffbe6'],`
  float tessera=pow(.5+.5*cos(27.*u+3.*abs(v)+i),9.);
  float inset=exp(-abs(abs(v)-.53)*15.);
  color=mix(body,middle,.26+.63*lambert)+trim*(.18*inset+.44*edge+.25*rim+.15*tessera);
  if(variant==1 && i>=6.){
    float pane=floor((u+.12*abs(v))*5.);
    float lead=1.-smoothstep(.02,.10,abs(fract((u+.12*abs(v))*5.)-.5));
    color=mix(vec3(.029,.12,.16),vec3(.13,.57,.53),.23+.57*abs(sin(pane*2.3+i)));
    color=mix(color,vec3(.80,.40,.16),smoothstep(.59,.65,abs(v)));
    color=mix(color,vec3(.105,.068,.067),clamp(lead+exp(-abs(v)*38.),0.,1.));
  }
  density=.52+.30*inset+.10*edge;
  if(variant==3){
    float running=pow(.5+.5*cos(u*17.-t*17.),4.);
    color=mix(vec3(.055,.40,.40),vec3(.78,1.03,.85),.27*running+.4*edge+.24*lambert);
    if(i>=6.) color=mix(vec3(.09,.35,.50),vec3(.83,.96,.75),lambert*.76+.19*edge);
    density=i>=6.?.96:.51+.35*running;
  }
`,{
  'pilgrimstairs':[10,`
    float stair=floor(i/2.),s=2.*mod(i,2.)-1.,start=.07+stair*.135,light=pulse(t,start,start+.31);
    float x=.79*sin(stair*.99-.75),z=(stair+1.)*L/5.;
    float h=.15+stair*.21+.51*pulse(t,start,start+.24);
    float r=(.17+.57*u)*sin(PI*u),a=2.4*u+v*.86;
    vec3 p=vec3(x+s*(.98+r*cos(a)),h+.5+u*1.36*light+.13*v*(1.-u),z+r*sin(a));
    return vec4(p,gate(t,start,start+.38,.05));
  `],
  'mercydoors':[10,`
    float open=ease(t,.1,.36)*(1.-ease(t,.55,.67)),lane=i-2.5;
    if(i>=6.){
      float s=2.*mod(i,2.)-1.,face=2.*floor((i-6.)*.5)-1.;
      float a=s*open*1.35,h=3.04*ease(t,0.,.18);
      float w=.43*(1.-.80*ease(u,.74,1.));
      float local=v*w,center=s*1.48-s*cos(a)*.74;
      float z=-abs(sin(a))*.74+face*.16;
      return vec4(center+local*cos(a),.40+u*h*.64,z+local*sin(a),gate(t,.10,.97,.06));
    }
    float aperture=1.38*open;
    float x=lane*.36*open+(.19+.38*u)*v;
    float y=(2.76-.32*abs(lane))*(1.-u)+.15*u+.12*sin(PI*u);
    return vec4(x*(1.+.89*u),y,.16+u*(1.22+1.51*open),gate(t,.12,.76,.09)*open*(.67+.22*aperture));
  `],
  'livingrubric':[8,`
    float letter=floor(i/2.),turn=mod(i,2.)*2.-1.,beat=.24+letter*.13;
    float height=pulse(t,beat,beat+.29),a=turn*(.23+u*4.8)+.44*letter;
    vec2 pos=vec2(0.,L*(letter+1.)/4.-.5)+radial(a)*(.33+.54*u+.11*v);
    return vec4(ground(pos,.22+height*(.26+1.9*u)+.17*v*sin(PI*u)),gate(t,beat,beat+.31,.046));
  `],
  'vesperscales':[14,`
    if(i>=6.){
      float pan=floor((i-6.)/4.),facet=mod(i-6.,4.),s=pan*2.-1.;
      float start=mix(.10,.43,pan),transfer=ease(t,start,start+.21);
      float swing=.49*pulse(t,.17,.51)-.58*pulse(t,.48,.85);
      float x=s*2.*cos(swing),panY=3.26+s*2.*sin(swing)-1.35;
      float origin=pan==0.?0.:-2.*cos(swing);
      float h=pan==0.?3.26:3.26-2.*sin(swing)-1.35;
      float y=mix(h,panY,transfer)+sin(PI*transfer)*(pan==0.?.54:1.81);
      float r=(1.-abs(2.*u-1.))*.47,theta=(facet+.5+.5*v)*TAU/4.+transfer*2.;
      return vec4(mix(origin,x,transfer)+r*cos(theta),y+(u-.5)*.88,.08+r*sin(theta),
        gate(t,start-.035,pan==0.?.49:.92,.055));
    }
    float pan=floor(i/3.),s=2.*pan-1.,rib=mod(i,3.);
    float swing=.49*pulse(t,.17,.51)-.58*pulse(t,.48,.85),x=s*2.*cos(swing);
    float h=3.26+s*2.*sin(swing)-1.79,beat=mix(.24,.56,pan);
    float pour=pulse(t,beat,beat+.29),a=rib*TAU/3.+v*.61+u*.34;
    float r=mix(.53,1.15,u);
    return vec4(ground(vec2(x,0.)+radial(a)*r,mix(h,.10,u)),gate(t,beat,beat+.32,.045)*(.50+.48*pour));
  `],
  'brimminggrail':[6,`
    float f=ease(t,.57,.86),a=(i+u)*TAU/6.,r=.18+3.14*f;
    r+=(.08+.27*f)*v+.11*sin(5.*a+4.*f)*f;
    vec2 pos=vec2(1.89,.74)+radial(a)*r;
    float crest=(1.-v*v)*(.11+.41*sin(PI*f))+.16*(.5+.5*cos(9.*a-f*4.))*f;
    return vec4(ground(pos,.085+crest),gate(t,.565,.95,.056));
  `]
});
