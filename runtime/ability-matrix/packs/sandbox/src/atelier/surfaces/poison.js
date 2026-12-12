import { surfaceFamily } from './animated.js';

export const poisonSurface=surfaceFamily('poison',['#403349','#91a746','#f2ed85'],`
  float foam=pow(max(0.,sin(30.*u+4.*sin(v*5.+i)-t*9.)),5.);
  float slick=.5+.5*sin(v*6.+u*14.-t*5.);
  color=mix(body,middle,.26+.50*lambert+.17*slick)+trim*(.42*foam+.48*rim+.14*edge);
  if(variant==3 && i>=2.) {
    float stripe=smoothstep(.1,.85,sin(u*24.+v*2.3+i*1.17));
    color=mix(vec3(.15,.042,.20),vec3(.79,.17,.12),.29+.55*lambert);
    color=mix(color,vec3(.97,.66,.37),stripe*.43+.44*edge);
  }
  if(variant==4 && i>=9.) color=mix(vec3(.18,.026,.036),vec3(.77,.25,.085),lambert)+trim*.29*edge;
  density=.57+.31*foam+.09*edge;
`,{
  'gall-retort':[9,`
    float pod=floor(i/3.),leg=mod(i,3.),start=.15+pod*.16;
    float f=phase(t-.115*u,start,start+.29),a=leg*TAU/3.+3.*u;
    float r=(.08+.31*u)*sin(PI*f),endX=pod==0.?-.86:pod==1.?.95:0.;
    float width=.12*v*sin(PI*u);
    vec3 p=vec3(mix(-.48,endX,f)+(r+width)*cos(a),
      1.72*(1.-f)+1.85*sin(PI*f)+.14+(r+width)*sin(a),mix(1.55,L*(pod+1.)/3.,f));
    return vec4(p,gate(t,start,start+.40,.025)*(.97-.52*u));
  `],
  'adder-fan':[5,`
    float beat=.13+i*.075,f=ease(t,beat,beat+.18);
    float end=-1.14+(.19+i*.53)*f+.25*ease(t,.59,.83);
    float a=end-.45*u*f,r=.43+2.52*u+v*.32*sin(PI*u);
    vec3 p=vec3(r*sin(a),.75+.23*i/4.+.40*sin(PI*u)-.43*abs(v)*u,
      r*cos(a)*.93-.78);
    // The authored enamel fangs carry this cast now; the swept ribbon stays compiled but unseen.
    return vec4(p,0.);
  `],
  'vesper-pomander':[6,`
    float bowl=floor(i/2.),s=mod(i,2.)*2.-1.,beat=.08+.36*bowl;
    float rise=phase(t,beat,beat+.31),a=s*(u*5.6-t*3.)+bowl;
    float r=.17+(.64+.24*v)*sin(PI*u)*rise,side=bowl==1.?-1.:1.;
    vec2 pos=vec2(side*1.74,0.)+radial(a)*r;
    return vec4(ground(pos,.10+u*2.16*rise+.08*v),gate(t,beat-.02,beat+.39,.04)*(.93-.52*u));
  `],
  'slug-script':[4,`
    float head=ease(t,.045,.78),s=2.*mod(i,2.)-1.,path=u*head;
    if(i>=2.){
      float yaw=atan(1.62*TAU*cos(TAU*head),max(L,.01));
      // Two fleshy, rippling mantle folds frame the pale rhinophores.
      float taper=sin(PI*u),frill=sin(7.*PI*u-t*9.);
      float x=s*(.19+.34*taper+(.22+.10*frill)*taper*v);
      float z=(u-.49)*1.88;
      float height=.23+.34*taper+.23*(1.-v*v)*taper+.15*frill*v*taper;
      return vec4(1.62*sin(TAU*head)+x*cos(yaw)+z*sin(yaw),height,L*head-x*sin(yaw)+z*cos(yaw),
        gate(t,.01,.88,.055));
    }
    float boil=pulse(t,.74,.95)*(.5+.5*cos(PI*path*16.));
    float w=(.26+.51*boil)*sin(PI*u)*(.74+.26*cos(24.*path));
    vec3 p=vec3(1.62*sin(TAU*path)+s*(.15+w*(v*.5+.5)),.094+.15*(1.-v*v)+boil*(.57+.14*v),L*path);
    return vec4(p,gate(t,.04,.98,.05));
  `],
  'bitter-capsule':[15,`
    if(i>=9.){
      float rib=i-9.,s=2.*mod(rib,2.)-1.,split=ease(t,.38,.67),fall=ease(t,.05,.31);
      float angle=(floor(rib*.5)-1.)*.67,r=.43*sin(PI*u);
      float lateral=.33*s*sin(PI*u)*cos(angle),h=2.03*u;
      float turn=-s*1.05*split;
      return vec4(s*.52*split+lateral*cos(turn)-h*sin(turn)+v*.13*sin(PI*u),
        (1.-fall)*2.28+.13+lateral*sin(turn)+h*cos(turn),r*sin(angle)+v*.06,
        0.*gate(t,.28,.85,.07)*split); // the authored spined halves carry the shell
    }
    float beat=.40+i*.027,f=phase(t-.12*u,beat,beat+.28);
    float a=i*TAU/9.+.85*f,r=.2+2.55*f;
    vec2 dir=radial(a),position=dir*r+vec2(-dir.y,dir.x)*(.04+.16*u)*v;
    return vec4(ground(position,1.2*(1.-f)+.98*sin(PI*f)+.13+.13*u*(1.-v*v)),
      gate(t,beat,beat+.39,.035)*(.96-.61*u));
  `]
});
