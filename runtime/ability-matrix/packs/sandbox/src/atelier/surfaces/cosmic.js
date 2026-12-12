import { surfaceFamily } from './animated.js';

export const cosmicSurface=surfaceFamily('cosmic',['#302750','#8e86d6','#aedcf4'],`
  float dust=.5+.5*sin(u*76.+4.*sin(u*13.+v*7.)+i*2.);
  float cluster=pow(dust,11.)*pow(.5+.5*cos(v*21.-u*7.),4.);
  vec3 nebula=mix(middle,trim,.5+.48*sin(u*7.+v*2.+i*1.7));
  color=mix(body,nebula,.19+.5*lambert+.15*dust)+trim*(.86*cluster+.27*edge+.23*rim);
  density=.50+.28*dust+.14*edge;
  if(variant==1){
    color=mix(vec3(.27,.43,.93),vec3(1.26,1.11,.76),.24+.51*edge+.25*cluster);
    density=.80+.17*dust;
  }
  if(variant==4 && i>=8.){
    color=mix(vec3(.16,.40,.73),vec3(1.04,.94,.87),.28+.57*edge+.13*dust);
    density=.48+.41*edge;
  }
`,{
  'spectralbinary':[4,`
    float side=floor(i/2.),arm=mod(i,2.),q=ease(t,.08,.69),f=max(0.,q-.26*u);
    float a=f*8.+side*PI+.19*arm*u,r=2.65*(1.-f)+v*(.09+.22*u);
    vec2 pos=radial(a)*r;pos.y*=.74;
    float nova=ease(t,.65,.89);
    pos+=radial(a-u*1.2)*nova*(1.+1.32*u);
    return vec4(ground(pos,1.35+.35*sin(a)+v*.15+.60*nova*sin(PI*u+side)),gate(t,.06,.93,.055)*(.93-.46*u));
  `],
  'ladleofstars':[15,`
    if(i>=3.){
      float pour=floor((i-3.)/4.),lobe=mod(i-3.,4.);
      float beat=.39+pour*.125+.22,p=phase(t,beat,beat+.17),a=lobe*TAU/4.+v*.57;
      float r=.10+u*(.50+.47*p);
      vec2 target=vec2(-1.57+pour*1.25,.67-pour*.54);
      return vec4(ground(target+radial(a)*r,.12+sin(PI*u)*(.24+.60*sin(PI*p))+.10*u),
        gate(t,beat,beat+.23,.045));
    }
    float beat=.39+i*.125,f=phase(t-.17*u,beat,beat+.27);
    vec2 pos=mix(vec2(.04,-.42),vec2(-1.57+i*1.25,.67-i*.54),f);
    float twist=u*5.1+i, width=.18+.46*sin(PI*u);
    pos+=vec2(cos(twist),sin(twist))*(width*v+.10*sin(PI*u));
    float y=1.09+1.18*sin(PI*f)-.97*f+.17*v*cos(twist);
    return vec4(ground(pos,y),gate(t,beat,beat+.42,.046)*(.95-.40*u));
  `],
  'galaxywheel':[4,`
    float arm=mod(i,2.),band=floor(i/2.),f=ease(t,.1,.8);
    float a=t*11.+arm*PI+u*3.075+band*.33,r=.16+1.89*u;
    r+=(.07+.31*sin(PI*u))*v;
    vec3 p=vec3(r*cos(a),1.65+r*.65*sin(a)+.12*v,L*f+r*.70*sin(a));
    return vec4(p,gate(t,.06,.92,.08)*(.86-.25*band));
  `],
  'heliopausesail':[2,`
    float s=i*2.-1.,f=ease(t-.13*u,.08,.83);
    float a=TAU*f,bank=.52*cos(a),x=2.4*sin(a),width=(.12+.29*u)*v;
    float bow=sin(PI*u)*(.64+.21*sin(4.*a+i));
    vec3 p=vec3(x+s*(1.35*cos(bank)+bow+width),1.50+s*1.35*sin(bank)+.28*v-.47*u,
      L*f+.13-1.25*u);
    return vec4(p,gate(t,.07,.94,.065)*(.88-.56*u));
  `],
  'violettransit':[20,`
    float x=-3.35+6.7*ease(t,.12,.83),align=max(0.,1.-abs(x)/2.45);
    if(i>=8. && i<16.){
      float foot=(i-8.)*TAU/8.+.24,theta=foot+u*.55;
      float loop=sin(PI*u)*(.28+.59*align),r=1.31+loop+v*(.062+.12*loop);
      return vec4(r*cos(theta),2.65+r*sin(theta),.16+.25*sin(PI*u),
        gate(t,.18,.84,.07)*(.24+.74*align));
    }
    if(i>=16.){
      float quadrant=i-16.,a=(quadrant+u)*PI*.5;
      float r=(.43+.61*align)+v*.14;
      return vec4(x*.89+cos(a)*r,.10+.14*(1.-v*v),1.24+sin(a)*r*.83,
        align*gate(t,.23,.77,.08));
    }
    float a=(i+(.5+.5*v))*TAU/8.,r=mix(.84,.38+.56*align,u);
    vec2 center=mix(vec2(x,.69),vec2(x*.89,1.24),u);
    vec3 p=vec3(center.x+r*cos(a),mix(2.55+r*sin(a),.096,u),center.y+u*r*sin(a));
    return vec4(p,gate(t,.19,.80,.09)*align*(.38+.48*align));
  `]
});
