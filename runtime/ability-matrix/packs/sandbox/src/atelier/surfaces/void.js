import { surfaceFamily } from './animated.js';

export const voidSurface=surfaceFamily('void',['#171730','#554979','#97e6d5'],`
  float strata=fract(11.*u+1.3*abs(v)+.43*sin(4.*u-t*2.));
  float cut=1.-smoothstep(.025,.095,abs(strata-.48));
  color=mix(body,middle,.17+.45*lambert)+trim*(.15*cut+.48*edge+.28*rim);
  density=.68+.22*edge;
`,{
  'oubliette-reel':[2,`
    float s=2.*i-1.,f=ease(t,.12,.72),path=u*f;
    float z=-2.62+5.3*path,zig=.73*(2.*abs(2.*fract(path*2.5)-1.)-1.);
    float split=pulse(t,.24,.95),lift=sin(PI*u)*split;
    float x=zig+s*((.5+.5*v)*(.46+.31*lift));
    float pitch=.30+.12*sin(t*5.);
    vec2 pos=vec2(cos(.48)*x+sin(.48)*z*cos(pitch),cos(.48)*z*cos(pitch)-sin(.48)*x);
    float h=.28+(z+2.62)*sin(pitch)+lift*(.50+.47*v);
    return vec4(ground(pos,h),gate(t,.12,.96,.06));
  `],
  // Cross-section follows the two jambs and the roof of each doorway. The
  // throat opens as the coach enters, folds shut as it exits, and leaves the
  // middle hollow so the passenger can be read through the receding frames.
  'missing-carriage':[14,`
    float portal=floor(i/2.),s=2.*mod(i,2.)-1.,local=t-portal*.077;
    float stand=ease(local,0.,.1)*(1.-ease(local,.28,.43));
    float fold=ease(local,.19,.35),crossSection=(v*.5+.5);
    float h=min(1.,crossSection/.71)*2.40;
    float shoulder=1.-.76*smoothstep(.71,1.,crossSection);
    float depth=L/7.*(.16+.76*ease(local,.07,.20)),radius=1.-.37*sin(PI*u);
    float x=s*shoulder*(1.02-.83*ease(local,.27,.39))*radius;
    float y=.08+h*stand*radius*(1.-.43*fold);
    float z=L*(portal+1.)/7.-u*depth-h*fold*.39;
    return vec4(x,y,z,gate(local,.035,.41,.047)*(.83-.42*u));
  `],
  'negative-keel':[2,`
    float s=2.*i-1.,f=ease(t-.12*u,.09,.77),a=PI*.88*sin(PI*f);
    float x=.72*sin(f*TAU),h=1.03+1.22*sin(PI*f);
    float width=s*(.73+.72*u+.21*v),rise=.13+.72*sin(PI*u)-.69*u;
    vec3 p=vec3(x+width*cos(a)-rise*sin(a),h+width*sin(a)+rise*cos(a),
      L*f-1.07-1.52*u+.19*v);
    return vec4(p,gate(t,.105,.91,.065)*(.88-.49*u));
  `],
  'hollow-spindle':[4,`
    float signAngle=mod(i,2.)*PI,layer=floor(i/2.),sweep=ease(t-.11*u,.17,.86);
    float a=sweep*TAU*1.45+signAngle,r=2.44+(.15+.34*u)*v-.41*u;
    vec2 pos=vec2(cos(a),-sin(a))*r;
    float y=1.43+.35*layer+.29*sin(a)*cos(a)+.25*v*(1.-u)+.20*sin(PI*u);
    return vec4(ground(pos,y),gate(t,.17,.91,.06)*(.91-.49*u));
  `],
  'blank-monument':[4,`
    float a=i*PI*.5+.25,opening=ease(t,.08,.39),collapse=ease(t,.43+i*.024,.60+i*.024);
    float r=(1.57-.99*u)*(1.-.69*collapse),w=(1.47-.73*u)*v;
    vec2 pos=radial(a)*r+vec2(-sin(a),cos(a))*w;
    float h=.13+opening*(1.-collapse)*(.25+1.82*(1.-u))+.12*(1.-v*v);
    return vec4(ground(pos,h),gate(t,.08,.81,.085));
  `]
});
