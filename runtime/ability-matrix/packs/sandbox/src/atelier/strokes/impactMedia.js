// Density inside a shallow local volume. p is measured in half-widths around
// the contact, with the ground at y=0; q is turbulent and r is horizontal radius.
export const impactMedia = {
  fire: `float tower=1.-p.y*.72; float w=length(q.xz+vec2(.18*sin(5.*p.y-4.*age),0));
    return cloud(tower*.68-w-.16*p.y+.23*noise3(q*4.-rise));`,
  frost: `float spires=pow(max(0.,cos(7.*angle+1.7*r)),3.);
    float lip=.27+.92*spires; return crust(r-.56+.22*p.y,.12)*(1.-smoothstep(lip-.2,lip,p.y));`,
  storm: `float branch=abs(q.x+.34*sin(p.y*7.+floor(age*9.)+p.z*4.));
    return exp(-14.*branch)*exp(-3.8*abs(q.z))*(1.-smoothstep(.62,1.48,p.y));`,
  water: `float lip=.25+.62*pow(.5+.5*sin(6.*angle+1.3),2.);
    return crust(r-.32-.41*p.y-.065*sin(7.*angle),.16)*(1.-smoothstep(lip,lip+.19,p.y));`,
  earth: `float ridge=.23+.54*max(0.,cos(angle*5.+r*2.)); return cloud(.9-r)
    *(1.-smoothstep(ridge-.16,ridge+.08,p.y+.16*noise3(p*5.))); `,
  crystal: `vec2 cell=fract(p.xz*2.+.5)-.5;float facet=max(abs(cell.x),abs(cell.x*.5+cell.y*.87));
    float height=.25+.84*noise3(vec3(floor(p.xz*2.+.5),.3));return cloud(.45-facet-p.y*.21)*(1.-smoothstep(height-.18,height,p.y))*(1.-smoothstep(.63,1.,r));`,
  wind: `float curl=angle+3.*p.y-2.*age;
    return crust(r-.57-.17*sin(curl*2.),.14)*pow(.5+.5*cos(3.*curl),2.)*(1.-smoothstep(.43,1.3,p.y));`,
  sound: `float wave=.24+.20*sin(10.*r-5.*age); return crust(p.y-wave,.10)
    *(.25+.75*pow(.5+.5*cos(19.*r-5.*age),3.))*(1.-smoothstep(.68,1.,r));`,
  nature: `float leaf=pow(.5+.5*cos(5.*angle+1.5*p.y),2.);
    return crust(r-.23-.52*p.y,.18)*leaf*(1.-smoothstep(.34+.62*leaf,1.2,p.y));`,
  poison: `float gas=noise3(3.8*q-rise);return cloud(.72-r-.38*p.y+.32*gas)
    *(.22+.78*smoothstep(.21,.74,gas));`,
  light: `float ray=pow(.5+.5*cos(8.*angle),7.);
    return (.15+.85*ray)*crust(p.y-.82*r,.16)*(1.-smoothstep(.62,1.,r));`,
  holy: `float vault=1.-p.y*.65; return crust(r-vault*.54,.1)
    *(.23+.77*pow(.5+.5*cos(6.*angle),4.))*(1.-smoothstep(.76,1.4,p.y));`,
  cosmic: `float arm=angle+6.*r-age*2.;return crust(p.y-.27-.2*p.x,.18)
    *(.17+.83*pow(.5+.5*cos(arm*2.),3.))*(1.-smoothstep(.64,1.,r));`,
  gravity: `float bend=.17+.86*exp(-4.*r);return crust(p.y-bend,.11)
    *(.3+.7*pow(.5+.5*cos(r*27.),2.))*(1.-smoothstep(.7,1.,r));`,
  shadow: `float fold=.36*sin(4.*p.y+4.*p.z-age*3.);
    return cloud(.66-abs(q.x+fold)-.51*abs(q.z)-.35*p.y)*(.45+.55*noise3(q*6.));`,
  void: `float shell=length(vec3(p.x,(p.y-.36)*1.3,p.z));
    return crust(shell-.53,.13)*(.26+.74*pow(1.-abs(p.y-.36),3.));`,
  blood: `float jets=pow(.5+.5*cos(5.*angle+1.7*p.y),3.);
    return crust(r-.24-.38*p.y,.19)*(.18+.82*jets)*(1.-smoothstep(.24+.7*jets,1.24,p.y));`,
  arcane: `float plane=max(abs(p.x)*.87+abs(p.z)*.5,abs(p.z));
    return crust(plane-.66+.31*p.y,.09)*(.34+.66*pow(.5+.5*cos(19.*p.y-2.*age),2.))*(1.-smoothstep(.6,1.19,p.y));`,
  illusion: `float fold=.38*sin(p.y*4.+p.z*3.-age*2.);
    return crust(abs(p.x-fold)-.26,.10)*(1.-smoothstep(.35,.85,abs(p.z)))*(1.-smoothstep(.54,1.3,p.y));`,
  time: `float clockface=abs(p.y-.32-.4*p.z);
    return exp(-9.*clockface)*crust(r-.62,.2)*(.35+.65*pow(.5+.5*cos(12.*angle),4.));`,
  motion: `float rail=p.x-.32*sin(4.*p.z-2.*age);
    return crust(abs(rail)-.34,.12)*crust(p.y-.26-.22*p.z,.16)*(1.-smoothstep(.6,1.,abs(p.z)));`,
  tech: `vec2 cell=abs(fract(p.xz*3.)-.5);
    float pins=1.-smoothstep(.1,.29,max(cell.x,cell.y));
    return pins*(1.-smoothstep(.25,.33+.64*noise3(vec3(floor(p.xz*3.),.2)),p.y))*(1.-smoothstep(.62,.95,r));`,
  force: `float cone=.16+.69*r;return crust(p.y-cone,.12)*(.3+.7*pow(.5+.5*cos(r*24.-4.*age),3.))*(1.-smoothstep(.68,1.,r));`
};
