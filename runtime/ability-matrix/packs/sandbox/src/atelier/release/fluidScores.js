// u runs along a sheet, v across it. lane is its zero-based index within
// this cast. All coordinates are metres in the same frame as the strike.
export const fire = {
  kilnshutters: [6,`
    float gate=floor(lane*.5)-1., delay=.15+.095*(gate+1.);
    float q=phase(t,delay,delay+.50), a=gate*.85;
    vec2 forward=vec2(sin(a),cos(a)), across=vec2(cos(a),-sin(a));
    float d=u*(.65+3.05*q), curl=bell(u)*sin(8.*u-t*14.);
    vec2 foot=vec2(gate*2.06,.62-abs(gate)*.52);
    p=ground(foot+forward*d+across*(side(lane)*(.30+.48*u)+v*(.24+.42*u)),.32+bell(u)*(.8+.64*curl)+v*.16);
    power=pulse(q);`],
  brandskipper: [6,`
    float hop=floor(lane*.5)+1., due=.06+.79*hop/3., q=phase(t,due-.016,due+.18);
    float a=mix(-1.24,1.24,u)+side(lane)*1.57;
    vec2 foot=vec2(.72*sin(TAU*hop/3.),reach*hop/3.);
    float radius=.52+q*1.55+v*.18;
    p=ground(foot+radial(a)*radius,.18+(1.-q)*bell(u)*(.85+.32*cos(a*5.))+v*.16);
    power=pulse(q);`],
  matchbook: [5,`
    float s=lane-2., start=.25+lane*.105, q=phase(t,start,start+.30);
    float x=s*.58+sin(s*.22)*1.81, y=2.70-abs(s)*.14;
    float tongue=bell(u)*(.48+.14*sin(u*12.-t*17.));
    p=vec3(x+(u*u*.68+s*.12)*q+v*tongue,y-.15+u*(.8+1.55*q)+v*.12,.18+u*u*(.62+q)+.20*sin(u*6.-q*4.)+v*tongue*.5);
    power=pulse(q);`],
  chimneycoil: [4,`
    float q=smoothstep(.05,.80,t), s=side(lane), h=max(0.,q-.23*u);
    float width=1.-smoothstep(.63,.94,q);
    float root=s*(.74+.18*floor(lane*.5))*width;
    p=vec3(1.7*sin(TAU*h)+root+s*u*.42+v*.29*bell(u),
      .43+1.12*bell(h)+.67*(1.-h)+.45*width+sin(11.*h+lane*.55)*u*.39+v*.13,
      reach*h-.35*u);
    power=smoothstep(.065,.20,t)*(1.-smoothstep(.74,.88,t));`],
  slagladle: [5,`
    float q=phase(t,.31,.82), s=side(lane), bank=(lane-2.)*.23;
    vec2 lip=vec2(.09+q*2.70,-.50);
    float splash=.58+.23*cos(t*12.+lane);
    p=ground(lip+vec2(u*(.67+splash)+v*.20*bell(u),u*bank*2.6+s*v*.22*bell(u)),
      .11+bell(u)*splash*(1.2-abs(bank))+v*.13);
    power=smoothstep(.34,.48,t)*(1.-smoothstep(.77,.94,t));`]
};

export const frost = {
  rimedial: [6,`
    float q=smoothstep(.23,.81,t), a=-1.50+q*3.15-.095*lane;
    float blade=bell(u)*(.56+.25*lane);
    p=ground(vec2(sin(a),cos(a))*(.28+u*3.22)+vec2(cos(a),-sin(a))*v*.12,
      .15+blade*(.72+.48*v)+.28*u);
    power=smoothstep(.17,.30,t)*(1.-smoothstep(.74,.92,t))*(1.-lane*.10);`],
  snowshoeprints: [10,`
    float foot=floor(lane*.5), due=.225+.145*foot, q=phase(t,due,due+.22);
    float s=side(lane), x=side(foot)*.8, z=(foot+1.)*reach/5.;
    float a=mix(-1.17,1.17,u);
    p=vec3(x+s*cos(a)*(.56+.83*q+v*.17),.16+bell(u)*bell(q)*(.74+.18*cos(u*14.))+v*.12,
      z+sin(a)*(1.03+.61*q)+q*.28);
    power=pulse(q);`],
  iceauger: [3,`
    float q=smoothstep(.14,.62,t), fall=1.-smoothstep(.76,.97,t);
    float a=u*TAU*1.55-t*8.9+lane*TAU/3.;
    float r=(1.-u)*1.12+.44+v*(.16+.22*(1.-u));
    p=ground(radial(a)*r*q, .14+(u*3.15+.20*v)*q*fall);
    power=smoothstep(.13,.33,t)*fall;`],
  coldpleat: [9,`
    float unfold=smoothstep(.15,.68,t), start=-1.2+lane*.24*unfold;
    float fall=smoothstep(.61+lane*.019,.82+lane*.016,t);
    float a=start+(.06+.13*v)*unfold, radius=.30+3.*u;
    float tooth=.56+.44*cos(lane*1.7);
    p=ground(vec2(0.,-1.12)+vec2(sin(a),cos(a))*radius,
      .14+u*(1.56+.47*cos(a)+tooth*.53)*(1.-fall)+bell(u)*.24+.13*v);
    power=smoothstep(.12,.34,t)*(1.-smoothstep(.76,.96,t));`],
  brinicles: [6,`
    float column=floor(lane*.5), due=.48+column*.105,q=phase(t,due,due+.26);
    vec2 center=radial(column*TAU/3.+.22)*1.42;
    float a=side(lane)*PI*u+.42*column;
    float r=.28+1.17*q+.24*v;
    p=ground(center+radial(a)*r,max(.075,.12+(1.-q)*(.25+.58*bell(u))+.17*v));
    power=pulse(q);`]
};

export const storm = {
  jacobslift: [4,`
    float q=phase(t,.16,.68), fork=side(lane), rise=.40+2.54*q;
    float jitter=sin(floor(u*19.)*7.65+floor(t*21.)+lane);
    float width=bell(u)*(.12+.12*floor(lane*.5));
    p=vec3((2.*u-1.)*(.45+1.1*q),rise+bell(u)*(.64+jitter*.35)+v*(.08+width),fork*width+jitter*.14);
    power=smoothstep(.12,.25,t)*(1.-smoothstep(.65,.77,t));`],
  fulgurkite: [4,`
    float q=smoothstep(.05,.87,t), h=max(0.,q-.12*u), snap=floor(t*17.);
    float x=2.2*sin(h*TAU*1.25), y=2.45+.83*bell(h);
    float fork=side(lane)*(.19+.12*floor(lane*.5));
    float zig=sin(floor(15.*u)*9.71+snap+lane)*bell(u);
    p=vec3(x+fork*(.5+1.45*u)+.25*zig+v*.105,y*(1.-u)+.35*bell(u)+v*.07,
      reach*h-.42*u+.27*zig);
    power=smoothstep(.09,.21,t)*(1.-smoothstep(.80,.94,t));`],
  rotarygap: [10,`
    float terminal=floor(lane*.5), a=terminal*TAU/5.;
    float due=.12+terminal*.142, q=phase(t,due,due+.24);
    vec2 ray=radial(a),across=vec2(-ray.y,ray.x);
    float jitter=sin(floor(u*18.)*4.7+floor(t*19.)+lane)*bell(u);
    if(mod(lane,2.)<.5){
      // The collector feeds the terminal across the air gap. At the
      // strike the charge bridges the pin in one stout, rising bow.
      float rotor=phase(t,.12,.83)*TAU;
      vec2 start=radial(rotor)*1.76;
      vec2 path=mix(start,ray*2.62,u)+across*(.25*jitter+v*.17);
      p=ground(path,mix(1.51,1.,u)+bell(u)*(.68+.42*jitter)+v*.15);
      power=pulse(q);
    }else{
      // The return path floods the ground from that same pin, then
      // fractures to one side. It persists briefly after the rotor leaves.
      float release=phase(t,due+.025,due+.30);
      float corner=max(0.,u-.53),spread=.47+1.03*release;
      vec2 path=ray*(2.62+corner*spread)+across*(u*.57+.19*jitter+corner*.70+v*.15);
      p=ground(path,max(.10,1.0-1.63*u)+bell(u)*(.22+.31*jitter)+v*.10);
      power=pulse(release);
    }`],
  stormstitch: [6,`
    float due=.08+lane*.80/6., q=phase(t,due,due+.29);
    float x0=lane<.5?0.:side(lane)*1.5, x1=side(lane+1.)*1.5;
    float run=u*smoothstep(0.,.48,q), zig=sin(floor(19.*u)*6.51+floor(t*17.))*bell(u);
    p=vec3(mix(x0,x1,run)+v*.21+.17*zig,.58+bell(run)*(1.28+.31*zig)+.10*v,reach*(lane+run)/6.);
    power=pulse(q);`],
  thunderstylus: [5,`
    if(t<.73){
      // Excite the groove immediately behind the pickup; its waveform
      // narrows as the spiral runs into the spindle.
      float lag=u*.16, readAge=max(.14,t-lag), head=t*TAU*1.43;
      float a=readAge*TAU*1.43, r=2.78*(1.-smoothstep(.14,.76,readAge))+(lane-2.)*.075;
      float tooth=abs(sin(9.*PI*u+lane*.35)),amp=(.37+.84*tooth)*bell(u);
      p=ground(radial(a)*(r+.09*v),.46+amp*(1.+v*.62)+.15*cos(head+lane)*bell(u));
      power=smoothstep(.13,.23,t)*(1.-smoothstep(.65,.73,t));
    }else{
      float q=phase(t,.71,.99), a=lane*TAU/5.+1.7*u;
      float jerk=sin(floor(18.*u)*9.11+floor(t*19.)+lane)*bell(u);
      p=ground(radial(a+.11*jerk)*(.20+u*(.44+2.28*q)+.13*v),
        .12+(1.-u)*(1.-u)*(1.2+1.65*bell(q))+bell(u)*.33*jerk+v*.12);
      power=pulse(q);
    }`]
};

export const water = {
  scooptide: [4,`
    float s=side(lane), tilt=sin(phase(t,.07,.89)*TAU)*.72, spill=max(0.,-s*sin(tilt));
    float x=s*2.26*cos(tilt), y=1.68+s*1.55*sin(tilt);
    p=vec3(x+s*(.36+1.2*u),max(.08,(y+.15)*(1.-u*u))+v*.07,
      (lane<2.?-.18:.18)+v*(.21+.35*u)+sin(u*8.-t*12.)*.09);
    power=smoothstep(.04,.40,spill)*(1.-smoothstep(.78,.90,t));`],
  nautiluswake: [4,`
    float q=smoothstep(.07,.86,t), h=max(0.,q-.25*u), s=side(lane);
    float spread=.48+2.24*u, swell=.68+.27*cos(u*9.-t*9.+lane);
    p=vec3(s*(spread+v*.25),.13+bell(u)*swell*(.66+.42*v)+floor(lane*.5)*.24,
      reach*h-.86*u+v*.22);
    power=smoothstep(.07,.20,t)*(1.-smoothstep(.78,.95,t));`],
  upwellingsteps: [4,`
    float x=side(lane)*.69, z=reach*(lane+1.)/4.;
    float q=phase(t,.40+(3.-lane)*.087,.70+(3.-lane)*.087);
    float y=.51+lane*.65, w=1.02-.23*u;
    p=vec3(x*(1.-u)+v*w,max(.13,y*(1.-u*u)+.22*bell(u)),z-u*(.38+reach*.16*q));
    power=pulse(q);`],
  raincomb: [7,`
    float sweep=smoothstep(.18,.83,t), a=-.95+1.74*sweep;
    float across=(lane-3.)*.72, bend=.52*bell(u)+.72*u;
    vec2 along=vec2(cos(a),-sin(a)),normal=vec2(sin(a),cos(a));
    vec2 rail=vec2(-1.45+2.9*sweep,-.99+1.98*sweep);
    p=ground(rail+along*(across+.21*v)+normal*(bend+.38*v*u),
      .22+(2.15+across*across*.08)*(1.-u)+.14*bell(u)*sin(t*12.+lane));
    power=smoothstep(.15,.31,t)*(1.-smoothstep(.75,.93,t));`],
  beadchain: [4,`
    float due=.13+.67*lane/4., q=phase(t,due,due+.28), h=u*smoothstep(0.,.58,q);
    float x0=1.72*sin(lane*2.1), x1=1.72*sin((lane+1.)*2.1);
    float twisted=u*TAU-t*9.;
    p=vec3(mix(x0,x1,h)+v*.26*cos(twisted),.48+1.14*bell(h)+v*.22*sin(twisted),
      reach*(lane+h)/4.);
    power=pulse(q);`]
};
