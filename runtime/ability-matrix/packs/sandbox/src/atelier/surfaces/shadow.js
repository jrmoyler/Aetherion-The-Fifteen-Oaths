import { surfaceFamily } from './animated.js';

export const shadowSurface=surfaceFamily('shadow',['#010004','#0b0617','#6e52c0'],`
  float barbs=.5+.5*cos(27.*u-3.*abs(v)+i);
  float silver=pow(barbs,13.)*(.36+.64*abs(v));
  color=mix(body,middle,.08+.26*lambert)+trim*(.10*silver+.34*edge+.26*rim);
  density=.65+.28*barbs;
  if(variant==0 || variant==1 || variant==4){
    // Light only the moving contour and barbs; thin the smoke between them.
    vec3 thread=variant==1 ? vec3(.51,.80,.99) : vec3(.88,.48,1.);
    color+=thread*(.53*edge+.29*silver+.21*rim);
    density=.36+.43*edge+.16*barbs;
  }
  if(variant==2){
    color=mix(vec3(.012,.006,.03),vec3(.09,.05,.17),.2+.25*lambert)+vec3(.46,.30,.86)*edge*.8;
    density=.90;
  }
`,{
  // Scales loft from the moving wing edge and settle in its projected shadow.
  'gloammoth':[6,`
    float s=2.*mod(i,2.)-1.,row=floor(i/2.),p=ease(t-.095*u-.013*row,.08,.8);
    float flap=.25+.85*sin(p*23.),center=1.22*sin(p*TAU*1.25),r=.67+.31*row;
    float w=.23*sin(PI*u)*(1.-.45*u);
    vec3 pt=vec3(center+s*(r*cos(flap)+.52*u)+w*v,
      1.64+.32*sin(p*15.)+r*sin(flap)-.91*u*u+w*(1.-v*v),L*p+.28*row-.73*u);
    return vec4(pt,gate(t,.07,.92,.06)*(.88-.53*u));
  `],
  'longhound':[2,`
    float s=2.*i-1.,lag=t-.13*u,run=ease(lag,.04,.49),leap=ease(lag,.49,.81);
    float p=.57*run+.43*leap,yaw=atan(2.15*TAU*cos(TAU*p),max(L,.01)),w=.30*sin(PI*u);
    vec3 pt=vec3(2.15*sin(TAU*p)+s*(.27+w*v)*cos(yaw)-.66*sin(yaw),
      .78+.16*abs(sin(lag*36.))+1.8*sin(PI*leap)+.36*u+.30*sin(PI*u)+.24*v,L*p-.66*cos(yaw));
    return vec4(pt,gate(t,.065,.92,.06)*(.92-.50*u));
  `],
  'nightgnomon':[2,`
    float q=ease(t,.16,.8),a=q*TAU-.84-.41*u,r=.32+2.46*u;
    float wide=(.13+.43*u)*v,offset=(i-.5)*.13;
    vec2 dir=radial(a+offset),pos=dir*r+vec2(-dir.y,dir.x)*wide;
    float y=.14+(1.-u)*(1.31+.16*i)+.29*(1.-v*v)*sin(PI*u);
    return vec4(ground(pos,y),gate(t,.135,.88,.078)*(.84-.25*i));
  `],
  'cellardoor':[5,`
    float grasp=pulse(t,.25,.74),s=i-2.,a=1.05;
    float x=s*.52+.21*sin(3.9*u+i)*grasp,z=.14+.98*u+.41*sin(PI*u);
    float w=(.14+.19*sin(PI*u))*(1.-.51*u);
    vec2 pos=vec2(cos(a)*x+sin(a)*z,-sin(a)*x+cos(a)*z)+radial(-a)*v*w;
    return vec4(ground(pos,.13+grasp*(.31+1.45*sin(2.38*u))+.11*w*(1.-v*v)),gate(t,.24,.77,.075));
  `],
  'thornstitch':[10,`
    float joint=floor(i/2.),s=2.*mod(i,2.)-1.,beat=.11+joint*.125;
    float rise=ease(t,beat,beat+.075),clasp=ease(t,beat+.047,beat+.14),recoil=ease(t,beat+.148,beat+.26);
    float f=clamp(ease(t,.035,.78)*5.-joint,0.,1.);
    float xx=(mod(joint,2.)*2.-1.)*.59,origin=joint==0.?0.:-xx;
    float x=mix(origin,xx,f)+s*(1.08-.95*clasp*u+.53*recoil*u+.25*sin(PI*u));
    vec3 pt=vec3(x+v*.16*sin(PI*u),.12+rise*(1.-recoil)*u*1.31,(joint+f)*L/5.-.31*sin(PI*u)+.18*v);
    return vec4(pt,gate(t,beat,beat+.30,.043));
  `]
});
