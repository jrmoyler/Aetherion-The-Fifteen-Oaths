// Earth cuts into the ground along the loaded edge. Crystal catches the light
// at its moving cleavage plane. Wind and sound reveal otherwise invisible air.
export const earth = {
  trilithon: [8,`
    float walk=smoothstep(.055,.87,t), foot=(lane+1.)/8., s=side(lane);
    float q=phase(walk,foot-.015,foot+.17);
    vec2 heel=vec2(s*1.18,reach*foot-.73);
    float a=(u-.5)*2.45+s*1.57;
    vec2 lip=heel+vec2(sin(a),cos(a))*(.63+1.23*q+.24*v);
    p=ground(lip,.12+bell(u)*bell(q)*(.48+.23*v)+.11*v);
    power=pulse(q);`],
  taluszipper: [9,`
    float move=smoothstep(.07,.84,t),q=phase(move,(lane-.45)/9.,(lane+1.62)/9.);
    float s=side(lane),z=(lane+.65)*reach/9.;
    float center=1.2*sin((lane+.65)*.59-.7);
    p=vec3(center+s*(1.90-1.52*u)+v*.19,.12+bell(q)*bell(u)*(.87+.5*v),
      z+(u-.5)*1.31+v*.27);
    power=pulse(q);`],
  cairnfall: [6,`
    float due=.59+lane*.047,q=phase(t,due,due+.20),s=side(lane);
    vec2 center=vec2(-1.35+(lane+.5)*.72,sin(lane*2.13)*1.07);
    float a=mix(-1.28,1.28,u)+lane*.22;
    p=ground(center+vec2(cos(a),sin(a))*(.42+1.31*q+v*.22),
      .11+bell(u)*(1.-q)*(.75+.16*s)+.14*v);
    power=pulse(q);`],
  mortarwheel: [3,`
    float turn=smoothstep(.18,.83,t),h=max(0.,turn-.27*u),a=h*TAU*1.72;
    float rake=(lane-1.)*.19+v*.12;
    p=ground(radial(a)*(1.58+1.18*h+rake),.11+bell(u)*(.14+.24*v)+.05*lane);
    power=smoothstep(.17,.32,t)*(1.-smoothstep(.80,.98,t));`],
  screeabacus: [6,`
    float rail=floor(lane*.5),s=side(rail),q=phase(t,.409+rail*.16,.66+rail*.16);
    float z=(rail-1.)*1.52, height=.61+rail*.34, spray=side(lane)*u;
    p=vec3(-s*(2.66+(.40+u)*q)+v*.16,height*(1.-u)+bell(u)*bell(q)*.72+v*.13,
      z+spray*(.51+.86*q));
    power=pulse(q);`]
};

export const crystal = {
  'cleavage-keel': [4,`
    float q=smoothstep(.09,.88,t),s=side(lane),h=max(0.,q-.24*u);
    float height=lane<2.?.52:1.13;
    p=vec3(s*(2.45*bell(h)+(.09+.61*u)*height)+v*.16,
      .20+height*bell(u)*(.85+.48*v)+.12*(1.-u),reach*h);
    power=smoothstep(.07,.22,t)*(1.-smoothstep(.82,.95,t));`],
  'amethyst-carillon': [6,`
    float course=floor(lane*.5),q=phase(t,.24+course*.21,.52+course*.21);
    float a=u*PI+mod(lane,2.)*PI;
    float hex=cos(PI/6.)/cos(mod(a+PI/6.,PI/3.)-PI/6.);
    float r=(.62+course*1.18+.45*q+.19*v)*hex;
    p=ground(radial(a)*r,.22+bell(q)*(.59+.27*v)+.22*cos(3.*a)*bell(q));
    power=pulse(q);`],
  'tourmaline-suture': [8,`
    float due=.12+lane*.087,prick=phase(t,due,due+.14),cinch=phase(t,.67,.91);
    float s=side(lane),x=s*1.2*(1.-.84*smoothstep(.68,.81,t));
    p=vec3(x*(1.-u)+v*.17,.13+bell(u)*(.48+.54*bell(cinch))+.12*v,
      (lane+1.)*reach/8.-u*.83);
    power=max(pulse(prick),pulse(cinch)*smoothstep(due-.05,due+.07,t));`],
  'beryl-escapement': [4,`
    float roll=smoothstep(.18,.84,t),s=side(lane),h=max(0.,roll-.25*u);
    float x=s*(3.5-6.*h),z=s*.83;
    float chip=abs(fract(5.*u+.16*lane)-.5)*2.;
    p=vec3(x,.21+bell(u)*(.4+.54*chip)+v*.21,z+(lane<2.?1.:-1.)*(.48+.52*u)+v*.20);
    power=smoothstep(.16,.30,t)*(1.-smoothstep(.77,.96,t));`],
  'opal-stairwell': [8,`
    float due=.11+.049*lane,q=smoothstep(due,due+.19,t),drop=smoothstep(.70+(7.-lane)*.016,.86+(7.-lane)*.013,t);
    float a=lane*.66+u*.63, r=1.80+.26*u+.28*v;
    p=ground(radial(a)*r,(.22+.31*lane+.23*u)*q*(1.-drop)+v*.15+.17);
    power=q*(1.-drop);`]
};

export const wind = {
  'swallowtail-tack': [4,`
    float move=phase(t,.08,.83),h=max(0.,move-.20*u),leg=min(3.,floor(h*4.));
    float from=leg<.5?0.:leg<1.5?-2.3:leg<2.5?2.3:-1.25;
    float to=leg<.5?-2.3:leg<1.5?2.3:leg<2.5?-1.25:0.;
    float x=mix(from,to,smoothstep(0.,1.,h*4.-leg));
    p=vec3(x+side(lane)*(.31+.57*u)+v*.22,1.18+.65*bell(h)-.89*phase(t,.75,.88)+.19*sin(9.*u+lane)+v*.20,reach*h-.16*u);
    power=smoothstep(.08,.19,t)*(1.-smoothstep(.75,.90,t));`],
  'sirocco-bellows': [6,`
    float beat=floor(lane*.5),due=.15+beat*.19,q=phase(t,due,due+.40),s=side(lane);
    float a=mix(.14,1.48,u),r=.64+1.90*q;
    p=vec3(s*sin(a)*r,.17+cos(a)*r*(.86+.13*v),reach*q-.55*u*u+v*(.31+.21*q));
    power=pulse(q);`],
  'eyewall-iris': [7,`
    float close=smoothstep(.15,.8,t),a=lane*TAU/7.+close*1.95+.82*u;
    float r=3.35*(1.-close)+.16+.90*u+v*.20;
    p=ground(radial(a)*r,.16+bell(u)*(.82+.48*v)+.37*u*close);
    power=smoothstep(.09,.23,t)*(1.-smoothstep(.78,.93,t));`],
  'leeward-ladder': [5,`
    float rise=smoothstep(.05+lane*.072,.23+lane*.072,t),drop=smoothstep(.55+(4.-lane)*.07,.70+(4.-lane)*.07,t);
    float x=(2.*u-1.)*1.48, z=reach*(lane+1.)/5.;
    p=vec3(x,.19+(.42+lane*.62)*rise*(1.-drop)+bell(u)*.31+v*.13,
      z+.43*bell(u)+v*(.29+.20*drop));
    power=rise*(1.-drop);`],
  'dustwing-migration': [8,`
    float q=phase(t,lane*.016,.87),h=max(0.,q-.20*u);
    float a=lane*TAU/8.+h*3.3,r=.15+3.1*bell(h)+v*.16;
    p=ground(radial(a)*r,.57+1.03*bell(h)+bell(u)*.34*sin(7.*h+lane)+v*.19);
    power=.46*smoothstep(.03,.17,q)*(1.-smoothstep(.86,1.,q));`]
};

export const sound = {
  'hammered-interval': [4,`
    float due=.19+lane*.16,q=phase(t,due,due+.31),w=2.7-lane*.30;
    float from=side(lane),front=abs((2.*u-1.)-from)*.5;
    float beat=exp(-6.*abs(front-q));
    p=vec3((2.*u-1.)*w,.74+v*(.17+beat*.85)+beat*.75*sin(12.*u-9.*q),
      -1.2+lane*.8+v*.23);
    power=pulse(q)*(.41+.59*beat);`],
  'bent-note': [4,`
    float q=phase(t,.18,.84),h=max(0.,q-.23*u),a=lane*PI/2.+u*2.6;
    float r=(.21+.69*u+.16*v)*bell(q);
    p=vec3(3.08*bell(h)*bell(h)+cos(a)*r,1.09+sin(a)*r+.17*v,reach*h);
    power=smoothstep(.16,.28,t)*(1.-smoothstep(.78,.94,t));`],
  'pedal-reeds': [5,`
    float order=lane<.5?0.:lane<1.5?2.:lane<2.5?1.:lane<3.5?4.:3.;
    float due=.15+order*.145,q=phase(t,due,due+.26);
    float a=u*TAU,r=.26+.82*q+.16*v;
    p=vec3(side(lane)*.65+cos(a)*r,1.22+1.62*q+.29*cos(2.*a)*bell(q)+.22*v,
      (lane+1.)*reach/5.+sin(a)*r);
    power=pulse(q);`],
  'skin-and-rim': [3,`
    float due=lane<.5?.24:.49+(lane-1.)*.17,q=phase(t,due,due+.25);
    float r=lane<.5?.30+.91*q:1.05+2.05*q;
    float a=u*TAU,wave=sin((lane+3.)*a-t*11.)*bell(q);
    float lift=lane<.5?1.20+1.15*bell(q):.44+.55*bell(q);
    p=ground(radial(a)*(r+.26*v),lift+.38*wave+v*(.18+.42*bell(q)));
    power=pulse(q);`],
  'rest-scissors': [8,`
    float pass=floor(lane*.25),leaf=mod(lane,4.),s=side(leaf);
    float due=pass<.5?.285:.715,q=phase(t,due,due+.245),echo=step(1.5,leaf);
    float travel=smoothstep(.10,.90,q),d=(2.*u-1.)*(1.63+.69*travel);
    // Two curtains of pressure separate at the cutting plane. Their
    // broken crests travel apart, opening a quiet strip down the middle.
    float envelope=bell(u),a=s*(.68-.51*travel)+pass*.16;
    vec2 blade=vec2(sin(a),cos(a)),across=vec2(cos(a),-sin(a));
    float offset=s*travel*(.70+1.14*envelope+.40*echo);
    float crest=(.28+.86*envelope+.35*cos(3.*PI*u+pass))*bell(q);
    p=ground(blade*d+across*(offset+v*(.19+.17*envelope))+vec2(0.,-.55),
      .24+crest*(1.+echo*.52)+v*(.15+.49*envelope*bell(q)));
    power=pulse(q)*(1.-echo*.29);`]
};
