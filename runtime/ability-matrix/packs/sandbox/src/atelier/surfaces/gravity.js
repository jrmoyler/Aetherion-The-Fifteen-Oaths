import { surfaceFamily } from './animated.js';

export const gravitySurface=surfaceFamily('gravity',['#372b37','#a27c68','#e9c68c'],`
  float bedding=.5+.5*cos(u*37.+v*4.+2.7*sin(i+3.*u));
  float fracture=pow(bedding,12.);
  color=mix(body,middle,.16+.63*lambert)*(.72+.28*bedding)+trim*(.39*fracture+.28*rim+.37*edge);
  density=.81+.14*fracture;
`,{
  // Each crescent stays on its own detached hemisphere, preserving the open lane.
  'rochelimit':[4,`
    float s=2.*mod(i,2.)-1.,belt=floor(i/2.);
    float tear=ease(t,.24,.70),run=ease(t,.49,.89),z=L*(.07+.51*ease(t,.025,.68)+.39*run);
    float a=(u-.5)*PI*1.42,r=.74+.17*belt+.18*v;
    float x=s*(2.05*run+.67*tear+r*(.64+.36*cos(a)));
    vec3 p=vec3(x,1.53+r*sin(a)+.14*v-.45*run*run,z+(belt-.5)*.45+cos(a)*(.39+.57*tear));
    return vec4(p,gate(t,.22,.94,.09));
  `],
  'tidalterrace':[10,`
    float slab=floor(i/2.),s=2.*mod(i,2.)-1.,beat=.48+(4.-slab)*.073;
    float lift=ease(t,.03+slab*.038,.23+slab*.045),fall=ease(t,beat,beat+.09);
    float y=.17+(.92+slab*.54)*lift*(1.-fall),off=.99*sin(slab*1.64);
    float width=.23+.23*sin(PI*u),slip=pulse(t,beat+.03,beat+.24);
    vec3 p=vec3(off+s*(1.12-width*sin(PI*u)+slip*u*1.38),mix(y,.12,u)+.15*slip*(1.-v*v),
      L*(slab+1.)/5.+v*(.25+.31*u)+.19*sin(u*4.3+slab));
    return vec4(p,gate(t,.04+slab*.038,beat+.25,.06)*(.58+.42*slip));
  `],
  'inversionrain':[9,`
    float a=i*2.4,r=.7+1.76*mod(i,4.)/3.,beat=.49+.025*mod(i,5.);
    float rise=ease(t,.06+i*.009,.34+i*.008),fall=ease(t,beat,beat+.21);
    vec2 pos=radial(a)*r+radial(a+.63)*.94*ease(t,beat-.055,beat+.17);
    float h=.28+(2.05+mod(i,3.)*.58)*rise*(1.-fall);
    float theta=a+u*5.4+rise*2.-fall*4.,w=.07+.17*sin(PI*u);
    pos+=radial(theta)*(.11+w*v+.22*sin(PI*u));
    return vec4(ground(pos,mix(.10,h,u)),gate(t,.06+i*.009,beat+.23,.05)*.86);
  `],
  'masscalipers':[4,`
    float s=2.*mod(i,2.)-1.,layer=floor(i/2.),close=ease(t,.35,.61);
    float x=s*(3.02*(1.-close)+.27),width=sin(PI*u)*(.26+.19*close);
    vec3 p=vec3(x*(1.-u),.65+width*(v+.7*sin(PI*u))+.24*layer,
      (layer-.5)*.48+width*sin(3.*PI*u+i));
    return vec4(p,gate(t,.35,.82,.06)*(.45+.50*close));
  `],
  'monolithcascade':[14,`
    float slab=floor(i/2.),s=mod(i,2.)*2.-1.,spacing=L/8.;
    float w=min(2.28,L*.23),x=w*sin(slab*.98-.63),z=(slab+.57)*spacing;
    vec2 stepDir=vec2(w*sin((slab+1.)*.98-.63)-x,spacing);
    float h=min(3.02,length(stepDir)*.85),beat=.12+slab*.095;
    vec2 axis=normalize(stepDir),side=vec2(-axis.y,axis.x);
    float a=1.46*ease(t-.09*u,beat,beat+.19);
    vec2 pos=vec2(x,z)+axis*h*sin(a)+side*s*(.33+v*.17*sin(PI*u));
    return vec4(ground(pos,.17+h*cos(a)+.12*v),gate(t,beat+.02,beat+.31,.046));
  `]
});
