/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar, N as unit, O as ridge, T as hash21_b, a as atlasFieldNoise, d as fbmVortex, h as n2, n as bindDrawUniforms, o as classicMist, r as fxMaterial, s as classicNoise, y as classicHash21 } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { c as classicHash } from "./engine.js";
import { t as chainDelay } from "./flames.js";
import { c as rewindableLcg, i as lcgBytes, r as lcg, s as randomFloats } from "./rng.js";
import { n as wetLens, t as current } from "./current.js";
import { n as smooth$1 } from "./math.js";
import { i as contacts } from "./cameraFrames.js";
import { t as air } from "./battleCamera.js";
import { i as instancedPlane, n as instancedFromOwned, r as instancedGrid } from "./instanced.js";
import { n as sculpt, t as roughBody } from "./sculpt.js";
import { t as fractureBed } from "./fractureBed.js";
import { o as seededArray } from "./ribbon.js";
import "./geometry.js";
import { t as tracks } from "./tracks.js";
import { t as hearth } from "./hearth.js";
import { n as legacyAureole } from "./aureole.js";
import { drawNature } from "./nature.js";
import { portalFlat } from "./portal.js";
import { t as realmShader } from "./realm.js";
import { t as impactBodies } from "./impactBodies.js";
import { a as volumeBytes$1, o as volumeMap, r as voxelNoise, t as contactVolume } from "./spatial.js";
import { t as createActor } from "./rig.js";
import { t as uploadPrefix } from "./uploads.js";
import * as T from "three";
import { InstancedBufferAttribute } from "three";
//#region src/effects/particleVariants.js
const particlePresets = {
	highFog: [91, 92],
	splitFog: [92],
	driftingSmoke: [
		125,
		126,
		232,
		460
	],
	forkedSmoke: [126],
	gustyWeather: [
		53,
		58,
		59
	],
	groundSnow: [59],
	darkSnow: [69, 785],
	compactSpray: [642],
	broadDroplets: [61],
	longDroplets: [492],
	fineFlakes: [60],
	drizzle: [51],
	foregroundRain: [55],
	lowWind: [115, 146],
	flankingWind: [134],
	risingLeaves: [
		103,
		574,
		11
	],
	fallingLeaves: [
		104,
		94,
		143,
		236
	],
	pointedLeaves: [104, 94],
	squareLeaves: [
		133,
		118,
		137
	],
	slenderLeaves: [144, 117],
	stillStars: [150],
	descendingMotes: [90, 950],
	compactMotes: [994],
	sinuousFlight: [592],
	flutteringWings: [112],
	smallFlameBase: [205],
	leftFlame: [
		405,
		420,
		233
	],
	compactFlame: [205, 201],
	twinFlame: [435],
	invertHeat: [424],
	lowSparks: [37, 289],
	tripleBurst: [418],
	spiralShards: [
		120,
		584,
		643
	],
	lateralShards: [
		635,
		452,
		391
	],
	rainbowShards: [219],
	raisedRings: [42],
	risingRings: [966],
	tallEmberSpiral: [412],
	slantedSplash: [
		301,
		302,
		309,
		310
	],
	narrowFalls: [
		152,
		175,
		186,
		187,
		189,
		190,
		640
	],
	splitFalls: [155],
	archedFalls: [179],
	radialFountain: [171],
	sideFountain: [172],
	movingFountain: [956],
	steepFountain: [200],
	muddySplash: [4],
	angledSplash: [6],
	sideSplash: [162],
	elevatedSplash: [606],
	splitWave: [198]
};
const membership = (ids) => ids.map((id) => "code==" + id + ".").join("||");
const particleConditions = Object.freeze({
	walkDust: "code<27.",
	...Object.fromEntries(Object.entries(particlePresets).map(([name, ids]) => [name, membership(ids)]))
});
//#endregion
//#region src/effects/classic/particleAir.js
function stepsParticles({ film, emit, cloud }) {
	emit(6, `
      r=fract(t*.36-j/6.);
      float foot=mod(j,2.)-.5;
      flatOnGround=true;sz=vec2(.25,.42);angle=-1.05+foot*.25;
      p=vec3((j-2.5)*.61+foot*.22,.05,(2.5-j)*.37+foot*.5);
      alpha=fade(r)*.95;
    `, `
      float toe=length((q-vec2(0.,-.36))*vec2(1.17,1.8));
      float heel=length((q-vec2(0.,.57))*vec2(1.45,2.7));
      float sole=min(toe,heel);
      ${film ? `
      float grit=n2(q*73.+k*8.)*.55+.45*n2(q*12.);
      float lugs=step(.54,fract((q.y-.32*abs(q.x)) *8.));
      float shape=edge(.79+grit*.19,sole);
      float rim=edge(.96+grit*.16,sole)-shape;
      float pressure=shape*(.55+.45*grit)*(1.-.56*lugs);
      col=palette(.17+grit*.23)*(.09+rim*.98+grit*.23)+tip*rim*.22;
      alpha*=min(1.,pressure+rim*.61);
      ` : `
      float groove=step(.49,fract((q.y+abs(q.x)*.18)*3.));
      col=palette(.09+.4*groove+.34*smoothstep(.77,1.,sole)+.2*(1.-r));
      alpha*=edge(.94,sole);
      `}
    `, 3, 1, true);
	emit(42, `
      float boot=mod(j,6.);
      r=fract(t*.36-boot/6.-a*.033);
      float foot=mod(boot,2.)-.5;
      p=vec3((boot-2.5)*.61+foot*.22,.05+.85*r,(2.5-boot)*.37+foot*.5);
      p.xz+=polar(c*tau)*(.15+.45*r)+wind*.21*r;
      sz=vec2(.12+.18*r);angle=t*.68+b*tau;
      alpha=fade(r)*max(0.,.62-1.1*r);
    `, cloud);
}
function dustParticles({ emit, cloud }, { dusty = false, fog = false } = {}) {
	const motion = dusty ? `
      float walk=${particleConditions.walkDust}?1.:0.;
      float phase=floor(c*4.);
      r=fract(t*(walk==1.?.59:.75)-phase*.25*walk-a*.18);
      p.xz=polar(tau*b)*(.13+(1.-pow(1.-r,3.))*(.36+1.76*d)*(1.-.52*walk));
      p.xz+=vec2(.77,-.44)*(phase-1.5)*walk;
      p.xz+=wind*.14*r*r;
      p.y=.08+r*(.4+.87*f)+.17*bell(r);
      sz=vec2(.19+.71*r)*(.65+.64*e);
      alpha=fade(r)*(1.-.52*r)*.73;
    ` : fog ? `
      r=fract(a+t*(.096+.072*e));
      vec2 dir=normalize(wind+vec2(.0001));
      p.xz=polar(c*tau)*sqrt(f)*(3.+e*2.)+(r-.5)*wind*.64;
      p.xz+=polar(b*tau+t*.55)*.34*turb;
      p.y=.18+b*.84+.16*sin(c*8.+t);
      if(${particleConditions.highFog}){p.y+=3.8;if(${particleConditions.splitFog})p.x+=sign(p.x)*2.5*(1.+sin(t));}
      sz=vec2(1.6+1.3*d,.63+.64*d);
      alpha=fade(r)*(.28+.26*e);
    ` : `
      r=fract(a+t*(.18+.18*e));
      p.xz=polar(b*tau+t*.25)*(.08+.39*f+r*.59);
      p.xz+=wind*.47*r*r+polar(d*tau+r*8.-time*.72)*(.32*r+.08)*turb;
      p.y=.14+r*(3.46+1.24*c);
      if(${particleConditions.driftingSmoke}){
        p.y=1.3+r*.78+.23*sin(t+c*tau);
        p.x+=3.86*r-1.74;
        if(${particleConditions.forkedSmoke})p.z+=sign(f-.5)*.38;
      }
      sz=vec2(.21+r*(.68+1.08*b))*(1.-.32*extra);
      angle=t*(d-.5)+c*tau;
      alpha=fade(r)*(.86-.46*r);
    `;
	emit(dusty ? 66 : fog ? 38 : 46, motion, cloud, 4);
	if (dusty) emit(115, motion + `
      sz=vec2(.01+.036*f,.018+.058*d);
      p.y*=bell(r)*(1.+f);angle=d*tau+9.*r;alpha=fade(r);
    `, `alpha*=edge(.94,abs(q.x)+abs(q.y));`, 7);
}
function rainParticles({ recipe, emit, drop, ring }, { snow = false } = {}) {
	const hail = !!recipe.hailFall;
	const size = snow ? recipe.lightSnow ? 520 : 1110 : recipe.drizzleRain ? 710 : 1780;
	const fall = `
      float speed=${snow && !hail ? ".123+b*.108" : ".94+b*.6"};
      r=fract(a+t*speed);
      p.xz=vec2((c-.5)*19.,(d-.5)*15.);
      vec2 drift=wind*.96;
      if(${particleConditions.gustyWeather})drift+=vec2(3.8,1.);
      p.xz+=drift*(r-.5);
      p.y=9.*(1.-r)+.06;
      alpha=.54+.42*e;h=.55+.45*f;
    `;
	if (snow && !hail) emit(size, fall + `
        p.xz+=polar(t*1.78+c*tau)*(.13+.38*d)*turb;
        if(${particleConditions.groundSnow})p.y*=.19;
        angle=a*tau+t*d;sz=vec2(.026+.056*e*e)*(mode==2.?1.45:1.);
      `, `
        float a=abs(mod(atan(q.y,q.x)+tau/12.,tau/6.)-tau/12.);
        vec2 ray=l*polar(a);
        float trunk=length(ray-vec2(min(.81,ray.x),0.))-.081;
        vec2 limb=ray-vec2(.43,0.);
        vec2 axis=vec2(.78,.626);
        float branch=length(limb-axis*clamp(dot(limb,axis),0.,.31))-.056;
        float crystal=edge(0.,min(trunk,branch));
        col=mix(col,tip,crystal);
        alpha*=mode==0.?1.-smoothstep(.23,1.,l):sat(crystal+.36*(1.-l));
      `);
	else if (hail) emit(520, fall + `
        if(r>.79)p.y=.07+bell((r-.79)/.21)*.58*e;
        else p.y=9.*(1.-r/.79)+.07;
        sz=vec2(${particleConditions.fineFlakes}?.03+.036*e:.078+.084*e);
      `, drop);
	else {
		emit(size, fall + `
        vec3 dir=mat3(modelViewMatrix)*vec3(-drift.x,9.,-drift.y);
        angle=-atan(dir.x,dir.y);
        sz=vec2(.008+.011*b,.089+.21*e);
        if(${particleConditions.drizzle})sz*=.61;
        if(${particleConditions.foregroundRain}){sz=vec2(.073,.124)*(.5+e);p.z=4.;}
      `, recipe.lensRain ? drop : `
        float shaft=length(vec2(q.x,q.y-clamp(q.y,-.71,.66)))-.33*(1.18-.64*q.y);
        col=mix(col,tip,edge(.14,length(q-vec2(0.,-.59))));
        alpha*=edge(.0,shaft)*(.69-.31*q.y);
      `, 7);
		emit(Math.floor(size / 4), fall + `
        r=fract(a+t*speed+.42)/.42;
        alpha*=r>1.?0.:fade(r);
        p.y=.047;p.xz+=drift*(1.-fract(a+t*speed));
        sz=vec2(.07+.22*r);flatOnGround=true;
      `, ring, 3);
	}
}
function windParticles({ recipe, film, emit, glow, cloud }, { wind = false } = {}) {
	const gust = `
      vec2 dir=length(wind)>.001?normalize(wind):vec2(1.,0.);
      vec2 side=vec2(-dir.y,dir.x);
      float speed=.23+.036*length(wind)+.12*d;
      r=fract(a+speed*t);
      float u=(r-.5)*8.;
    `;
	if (wind || recipe.windLeaves) emit(wind ? 13 : 5, gust + `
        u+=(v-.5)*4.;
        float curl=smoothstep(-1.6,1.6,u)*tau;
        float amp=.24+.39*e;
        float thick=${film ? "(.044+.089*b)" : "(.014+.052*b)"}*w*bell(v);
        float puff=sin(1.48*u+6.*c+t)*.36;
        p.y=.72+b*3.1+(puff+amp*(1.-cos(curl)))*turb+thick;
        p.xz=dir*(u+sin(curl)*amp*turb)+side*((e-.5)*4.+.39*sin(u*.98+c*tau)-thick*.6);
        if(${particleConditions.lowWind})p.y*=.37;
        if(${particleConditions.flankingWind}){p.x=sign(e-.5)*(3.+e);p.z=u;p.y=.55+b*4.+thick;}
        sz=vec2(0.);alpha=fade(r)*(.49+.38*c)*pow(bell(v),.46);
        h=.46+.53*v;
      `, film ? `
        float a=n2(vec2(q.x*4.-time*2.35,k*47.));
        float w=q.y+.46*(a-.5);
        float n=n2(vec2(q.x*4.-time*3.1,w*7.+k*23.))*.65+.35*n2(vec2(q.x*9.-time*5.1,w*19.));
        col=mix(col,tip,.2+.46*n);
        alpha*=pow(max(.0,1.-abs(q.y)),1.6)*(.09+.4*n*n)+.16*exp(-abs(w)*56.)*a;
      ` : `alpha*=edge(.99,abs(q.y));col=mix(col,tip,.45+.37*q.y);`, 5, 60);
	if (film) emit(wind ? 75 : 29, gust + `
      vec2 d2=dir*(u+.3*turb*sin(c*12.+t*2.))+side*(c-.5)*8.;
      p=vec3(d2.x,.22+(1.5+e*2.)*b+turb*.13*sin(t+u*1.7),d2.y);
      sz=vec2(1.46,.29)*(.43+.65*a);
      angle=.13*sin(3.*t+b*18.);
      h=.24+.6*e;alpha=fade(r)*.089;
    `, cloud, 4);
	emit(wind ? 82 : 110, gust + `
      float spinAngle=t*(1.3+b)+c*tau;
      p.xz=dir*u+side*((e-.5)*5.2+.67*turb*cos(spinAngle));
      p.y=.37+b*4.+.4*sin(u*1.5+f*tau)*turb;
      if(${particleConditions.risingLeaves}){
        p.xz=polar(tau*c+r*7.)*(.46+e*1.64)+wind*.17*r;
        p.y=.16+4.*r+.21*sin(spinAngle);
      }
      if(${particleConditions.fallingLeaves})p.y=4.8*(1.-r)+.32*sin(spinAngle);
      angle=t*(1.8+c*3.)+b*tau;
      sz=vec2(.064+.084*f,.036+.05*f)*vec2(1.,.31+.69*abs(cos(spinAngle)));
      alpha=fade(r);h=b;
    ` + (wind ? film ? "sz*=.18;" : "sz*=.29;" : film ? "sz*=.77;" : ""), wind ? glow : film ? `
      float vein=q.y-.19*q.x*q.x;
      float xx=q.x;
      float grain=n2(q*32.+k*94.);
      float dist=abs(vein)*.92+xx*xx+grain*.11+.049*sin(xx*21.+vein);
      vec3 albedo=palette(.11+h*.53+.17*smoothstep(-.19,.06,vein));
      float grooves=fract(5.*(xx-abs(vein)*.58));
      float rib=(1.-smoothstep(.0,.13,grooves))*smoothstep(.0,.2,abs(vein));
      float spine=1.-smoothstep(.006,.065,abs(vein));
      float lit=.24+.42*grain+.21*sin(time*2.+k*11.)+.26*(1.-abs(xx));
      col=albedo*lit+tip*(rib*.11+spine*.24+.05*grain);
      if(${particleConditions.pointedLeaves}){dist=l+.31*max(0.,q.x-3.*abs(q.y));col=palette(.33+.5*h+.17*q.x)*lit;}
      if(${particleConditions.squareLeaves})dist=max(abs(q.x),abs(vein))+.1*grain;
      if(${particleConditions.slenderLeaves})dist=abs(vein)*2.1+q.x*q.x;
      alpha*=edge(.94,dist);
    ` : `
      float bend=q.y-.19*q.x*q.x;
      float dist=abs(bend)*.98+q.x*q.x;
      col=palette(.06+h*.71+step(0.,bend)*.2);
      if(${particleConditions.pointedLeaves}){
        dist=l+.21*max(0.,q.x-3.*abs(q.y));col=palette(.23+.6*h+.23*q.x);
      }else if(${particleConditions.squareLeaves})dist=max(abs(q.x),abs(bend));
      else if(${particleConditions.slenderLeaves})dist=abs(bend)*2.1+q.x*q.x;
      else col=mix(col,tip,.55*edge(.06,abs(bend)));
      alpha*=edge(.93,dist);
    `, 8);
}
function motesParticles({ recipe, film, emit, glow, star, ember }, { bugs = false, stars = false } = {}) {
	const drift = `
      r=fract(a+t*(.16+.14*e));
      vec2 orbit=polar(c*tau+t*(.51+.7*b));
      p.xz=orbit*(.5+2.35*d)+wind*.17*(r-.5)+polar(r*11.+b*tau)*.3*turb;
      p.y=.17+r*(2.49+2.2*f);
      if(${particleConditions.stillStars}){p.xz=polar(b*tau)*c*2.9;p.y=4.*a;r=a;}
      if(${particleConditions.descendingMotes})p.y=4.86-p.y;
      if(${particleConditions.compactMotes}){p.xz*=.17;p.y*=.56;}
      h=.31+.55*e;
      alpha=fade(r)*(.69+.31*sin(c*tau+t*(2.7+3.*e)));
    `;
	if (bugs) {
		emit(recipe.butterflies ? 29 : 82, drift + `
        p.y=.62+2.5*d+.46*sin(t*1.92+a*tau);
        p.xz+=polar(5.*t+6.*e)*(.099+.21*turb);
        if(${particleConditions.sinuousFlight})p.xz=vec2((r-.5)*5.,.66*sin(r*7.)+.4*c);
        if(${particleConditions.flutteringWings}){angle=sin(a+t*3.)*.52;sz=vec2(.19*(.48+.52*abs(cos(12.*t+b*tau))),.16);}
        else sz=vec2(.09+.2*f);
      `, recipe.butterflies ? `
        float wing=length((abs(q)-vec2(.48,.37))*vec2(2.42,1.87));
        ${film ? `
        wing+=.058*sin(24.*q.y)+.08*n2(q*19.);
        col*=.52+.19*cos(atan(abs(q.y),abs(q.x))*53.);
        ` : ""}
        float body=edge(.09,abs(q.x)+q.y*q.y*.21);
        col=mix(col,base,max(body,step(.74,wing)));
        col=mix(col,tip,edge(.16,length(abs(q)-vec2(.58,.55))));
        alpha*=sat(body+edge(.97,wing));
      ` : `
        float g=max(0.,1.-l);
        col=mix(col,tip,smoothstep(.48,.88,g));
        ${film ? `
        float flick=.71+.29*sin(time*5.27+k*61.);
        col=col*(1.+4.*exp(-l*23.))*flick;
        alpha*=edge(.056,l)+g*g*g*.37;
        ` : `alpha*=edge(.17,l)+g*g*.91;`}
      `, 9);
		if (!recipe.butterflies) emit(28, drift + `
          p.y=.62+2.5*d+.46*sin(t*1.92+a*tau);
          sz=vec2(.42+.35*f);alpha*=.18;
        `, glow, 6);
	} else if (film) {
		emit(stars ? 82 : 234, drift + `
          angle=.23*cos(a*79.)+.072*sin(t*.4);
          sz=vec2(.066+d*d*d*.32)*(.25+.75*alpha);
          ${stars ? "" : "sz*=.41;"}
          if(${particleConditions.stillStars})angle=0.;
        `, `
          float center=exp(-31.*l);
          float diffraction=exp(-abs(q.y)*155.)*.49+exp(-abs(q.x)*127.)*.26;
          float n=pow(max(0.,1.-l),4.);
          col=mix(mid,tip,smoothstep(.03,.94,center))*(1.71+center*3.);
          alpha*=edge(.045,l)+n*.16+diffraction*sqrt(n);
        `, 9);
		emit(36, drift + `
          angle=.2*t;sz=vec2(.45+b*.33);alpha*=.13;
        `, glow, 6);
	} else {
		emit(stars ? 78 : 184, drift + (stars ? `
        angle=.28*sin(t*2.+b*tau);sz=vec2(.16+.27*d*d)*(.33+.67*alpha);
      ` : `sz=vec2(.037+.086*d*d);`), stars ? star : ember, 8);
		if (!stars) emit(18, drift + `sz=vec2(.14+.08*d);angle=.19*sin(t*1.34+c);`, star, 9);
	}
}
//#endregion
//#region src/effects/classic/particleWater.js
function rippleParticles({ recipe, mod, emit, ring, ripples, surface }) {
	if (!mod && recipe.surfaceRipple) surface();
	if (recipe.raindropRipples) emit(96, `
      r=fract(a+t*(1.+f));flatOnGround=true;p.xz=polar(c*tau)*sqrt(b)*2.;
      p.y=.06;sz=vec2(.08+r*.45);alpha=fade(r);
    `, ring, 3);
	else ripples();
}
function splashParticles({ recipe, mod, coarse, emit, drop, bubbles, foamBand, ripples }) {
	ripples(3);
	if (!!recipe.bubbleSplash) emit(92, `
        r=fract(a+t*(.19+.23*d));
        p.xz=polar(b*tau)*(.26+f*1.36)+wind*r*r*.22+polar(r*11.+c*tau)*.18*turb;
        p.y=r*(2.8+1.9*e);sz=vec2(.035+b*b*.25)*(.49+r);
        alpha=fade(r);
      `, `
        float rim=smoothstep(.65,.94,l);
        float light=edge(.113,length(q-vec2(-.26,.59)));
        col=mix(palette(h*.49+.2),tip,rim*.9+light);
        alpha*=edge(.98,l)*(.26+.69*rim+light);
      `);
	else {
		if (!mod) emit(1, `
        r=fract(t*.79);
        float theta=tau*v, top=.5+.5*w;
        float petal=.5+.5*cos(11.*theta+.88*sin(5.*theta)+.94*r);
        float teeth=petal*petal*(.61+.39*sin(7.*theta+1.7*r));
        float crown=bell(sat(r*1.22));
        float reach=.13+1.73*pow(r,.66)+top*(.16+.42*crown+.37*teeth);
        p.xz=polar(theta)*reach+wind*.14*r*r;
        p.y=.049+top*crown*(.89+.31*petal+teeth*1.57+.21*sin(theta*4.+3.*r));
        sz=vec2(0.);
        h=.18+.49*top+.072*sin(13.*theta+8.*r);
        alpha=fade(r)*crown;
      `, `
        float y=.5+.5*q.y;
        float bend=.04*sin(23.*q.x+5.*r)+.038*sin(47.*q.x-8.*r);
        float x=q.x*9.+.12*sin(7.*y);
        vec2 cell=vec2(fract(x)-.5,2.38*(y-.43-bend));
        float erosion=.075+.15*smoothstep(.22,.71,r)+.082*cos(7.*floor(x));
        float dist=length(cell)-erosion;
        float lip=.95-y+bend;
        float highlight=edge(.055,abs(lip-.034))+.69*edge(.044,abs(dist-.04));
        float striation=edge(.047,abs(cell.x-.21+.086*sin(8.*y)));
        col=mix(palette(h),tip,sat(highlight+striation*.44));
        alpha*=edge(0.,-lip)*(1.-edge(0.,dist))*(.44+.3*y+.27*highlight);
      `, 5, 144, true);
		if (!coarse && !mod) emit(91, `
        r=fract(t*.79-.12*a);
        float theta=tau*c;
        p.xz=polar(theta)*(.38+2.56*r+.27*d)+wind*.14*r*r;
        p.y=.09+bell(r)*(.15+.45*e);
        sz=vec2(.052+.19*b,.041+.11*b);
        h=.7+.3*f;alpha=fade(r)*.89;
      `, bubbles, 7);
		emit(216, `
        r=fract(t*.79-a*.137);
        float velocity=.64+1.87*c;
        float height=.43+2.27*e;
        p.xz=polar(tau*b)*(.22+velocity*r)+wind*.17*r*r;
        p.y=.05+bell(r)*height;
        if(${particleConditions.slantedSplash}){p.y+=1.2*(1.-r);p.x+=r*1.6;}
        vec2 outflow=polar(tau*b)*velocity+wind*.34*r;
        vec3 dir=mat3(modelViewMatrix)*vec3(outflow.x,height*(4.-8.*r),outflow.y);
        angle=-atan(dir.x,dir.y+.00001);
        float radius=.018+.087*f*f;
        sz=vec2(radius,radius*(1.12+.31*length(dir.xy)));
        alpha=fade(r);
      `, drop, 8);
		emit(19, `
        r=fract(t*.79-a*.08);
        float z=max(.0,r-v*.31);
        float sp=.9+1.45*c;
        p.xz=polar(b*tau)*(.13+sp*z)+wind*.17*z*z;
        p.y=.035+bell(z)*(.89+1.67*e);
        p.xz+=polar(b*tau+1.571)*w*(.05+.19*d)*sin(3.14159*v)*(1.-r);
        sz=vec2(0.);h=.37+.46*v;alpha=fade(r)*.89;
      `, foamBand, 5, 16);
	}
}
function waterfallParticles({ emit, bubbles, droplets }) {
	const curtain = `
      float narrow=${particleConditions.narrowFalls}? .28:1.;
      float xx=(b-.5)*3.1;
      p.xz=vec2(xx*narrow,.45*(c-.5))+vec2(.05*sin(t*3.+xx*2.),.38*sqrt(r));
      p.y=.04+(1.-r)*4.68;
      p.xz+=wind*r*r*.053;
      if(${particleConditions.splitFalls}&&r>.48)p.x+=sign(xx)*(r-.48)*.7;
    `;
	emit(34, `
      r=v;
    ` + curtain + `
      p.x+=w*(.094+.11*e)*narrow+.038*cos(7.*r+t*2.3+c*14.)*turb;
      sz=vec2(0.);h=.21+.41*a+.14*v;alpha=.84;
    `, `
      float n=n2(vec2(q.y*1.4+k*83.,r*3.15-time*3.74));
      col=palette(h+.26*(n-.5)+.22*smoothstep(.81,.99,abs(q.y)));
      alpha*=smoothstep(.0,.08,r);
    `, 4, 18);
	emit(304, `
      r=fract(t*(1.08+.43*d)+a);
      r=r*(.34+.66*r);
    ` + curtain + `
      angle=.04*wind.x*r;sz=vec2(.013+.026*d,.08+.56*e*r);
      h=.67+.33*f;alpha=fade(r)*.81;
    `, `alpha*=edge(.98,abs(q.x)+q.y*q.y);`, 6);
	emit(58, `
      r=fract(a+t*(.53+.61*e));
      p.xz=vec2((c-.5)*3.,.34+(b-.5)*.8)+polar(d*tau)*.56*r+wind*.13*r;
      p.y=.07+.58*r;sz=vec2(.14+.36*r);h=.62+.35*f;alpha=fade(r)*.78;
    `, bubbles, 7);
	droplets(111);
}
function fountainParticles({ emit, drop, foamBand, droplets }) {
	const arc = `
      float azimuth=(${particleConditions.radialFountain}?floor(b*8.)/8.:b)*tau;
      float height=${particleConditions.radialFountain}?2.47:(2.64+1.91*c);
      float span=${particleConditions.radialFountain}?2.05:.36+1.48*d;
      if(${particleConditions.sideFountain}){height=.82;span=1.65;azimuth=.51;}
      if(${particleConditions.movingFountain}){height+=.52*cos(3.*t+b);span=1.88;}
      p.y=.05+bell(r)*height;
      p.xz=polar(azimuth)*(r*span)+wind*.21*r*r;
      if(${particleConditions.movingFountain}) p.xz+=polar(floor(e*5.)*tau/5.)*1.29;
      p.xz+=polar(e*tau+r*7.)*.044*turb;
    `;
	emit(25, `
      r=v;
    ` + arc + `
      p.xz+=polar(azimuth+1.57)*w*(.03+.09*a)*(1.-v*.56);
      sz=vec2(0.);h=.36+.23*b+.19*sin(33.*v-14.*t);alpha=.72;
    `, foamBand + `alpha*=1.-smoothstep(.61,.99,r);`, 4, 38);
	emit(231, `
      r=fract(a+t*(.64+.32*c));
    ` + arc + `
      p.xz+=polar(f*tau)*r*.35;
      vec2 motion=polar(azimuth)*span+wind*.42*r;
      vec3 velocity=mat3(modelViewMatrix)*vec3(motion.x,height*(4.-8.*r),motion.y);
      angle=-atan(velocity.x,velocity.y+.00001);
      sz=vec2(.025+.051*c,.034+.11*d*abs(2.*r-1.));h=.55+.4*f;alpha=fade(r);
    `, drop, 7);
	droplets(73);
}
function waveParticles({ recipe, coarse, emit, drop, bubbles }) {
	if (!!recipe.riverWave) {
		emit(34, `
        p=vec3((v-.5)*5.1,.12+.04*sin(v*13.-4.*t+2.*i),(i-.5)*2.33+.13*w);
        p.z+=.35*sin(5.*v+t*.45)+wind.y*.045*v;
        sz=vec2(0.);alpha=fade(v);h=.13+b*.36;
      `, `
        float n=n2(vec2(q.x*4.-time*2.1,k*81.+q.y*.5));
        col=palette(h+.19*n+.42*smoothstep(.72,.93,n));
      `, 4, 35);
		emit(93, `
        r=fract(a+.86*t);p=vec3((r-.5)*5.1,.18+.06*sin(r*13.-4.*t+2.*c),(c-.5)*2.33);
        p.z+=.35*sin(5.*r+t*.45)+wind.y*.045*r;
        sz=vec2(.09+.21*d,.019+.04*b);flatOnGround=true;alpha=fade(r);h=.66+.28*e;
      `, `alpha*=edge(.88,l);`, 5);
	} else {
		const crest = `
        float z=p.z;
        float water=1.+.11*sin(z*3.+t*3.)+.06*sin(z*7.-t*4.)*turb;
        float curl=smoothstep(.57,1.,u);
        p.x=(r-.5)*4.41-.94*sin(u*4.32)+.64*curl+.09*wind.x+.08*sin(z*5.+t*4.)*curl;
        p.y=.06+water*(1.-cos(u*3.87))*1.42-.59*curl*curl;
      `;
		emit(16, `
        r=fract(t*.47);
        float u=v;
        p.z=(i-.5)*4.76+w*.17;
      ` + crest + `
        sz=vec2(0.);h=.14+.46*v+.12*a;alpha=fade(r)*.89;
      `, `
        float u=.5+.5*q.x;
        float n=n2(vec2(q.x*5.-3.*time,k*10.+q.y*.6));
        float vein=q.y+.17*sin(11.*u+4.*time+k*9.)+.36*(n-.5);
        float glint=edge(.062,abs(vein-.32))+.55*edge(.046,abs(vein+.48));
        float crest=smoothstep(.66,.93,u+.27*(n-.5));
        float flecks=edge(.19,length(vec2(fract(u*12.-1.8*time)-.5,vein-.35)));
        col=palette(h*.7+.21*n+.16*glint+.42*crest)+tip*flecks*crest;
        alpha*=smoothstep(0.,.09,u);
      `, 5, 39);
		if (!coarse) emit(56, `
        r=fract(t*.47);
        float u=.72+.22*c;
        p.z=(i-.5)*4.77;
      ` + crest + `
        p.y+=.14+.09*sin(8.*t+14.*i);
        sz=vec2(.14+.21*e,.11+.15*b);
        angle=.36*sin(3.*t+i*6.);alpha=fade(r)*.78;
      `, bubbles, 6);
		emit(191, `
        r=fract(t*.47);
        float u=.69+.19*f;
        p.z=(c-.5)*4.84;
      ` + crest + `
        float v2=fract(a+1.65*t);
        float height=.26+.76*e;
        p.x+=v2*(1.15+d);p.y+=bell(v2)*height-v2*v2*2.08;
        p.xz+=wind*.18*v2*v2;
        vec3 velocity=mat3(modelViewMatrix)*vec3(1.15+d,height*(4.-8.*v2)-4.16*v2,.0);
        angle=-atan(velocity.x,velocity.y+.00001);
        sz=vec2(.017+.071*b*b,.026+.145*b*abs(2.*v2-1.));alpha=fade(v2)*fade(r);h=.62+.38*f;
      `, drop, 7);
	}
}
//#endregion
//#region src/effects/classic/particleFire.js
function flameParticles({ recipe, mod, emit, glow, embers }) {
	const jet = !!recipe.flameJet, candle = !!recipe.candleFlame;
	emit(1, `
      flatOnGround=true;p.y=.049;
      sz=vec2(${particleConditions.smallFlameBase}?.84:2.08)*(1.+.037*sin(t*11.));h=.51;
      if(${particleConditions.leftFlame})p.x=-1.52;
    `, glow, 2, 1, true);
	const firePath = `
      p.xz=polar(tau*c)*(.79-.59*r)*e+wind*.29*r*r;
      p.xz+=polar(2.6*t+a*tau+6.*r)*(.03+.19*r)*turb;
      p.y=.11+r*(1.85+1.93*b);
      float span=(1.-r*.78)*(.33+.47*d);
      angle=atan(-.21*wind.x*r+.19*sin(4.*r+t*3.+e*13.),1.);
      if(${particleConditions.compactFlame}){p.xz*=.38;span*=.59;p.y*=.77;}
      if(${particleConditions.twinFlame})p.x+=sign(f-.5)*.81;
      if(${particleConditions.leftFlame}){
        p=vec3(r*4.58-2.2,1.43+p.x*(.21+1.45*r),p.z);
        angle-=1.571;span*=.67+1.18*r;
      }
      sz=vec2(span,span*1.98);
    `;
	emit(candle ? 10 : 29, `
      r=fract(a+t*(.74+.48*b));
    ` + firePath + `
      alpha=fade(r)*.89;
    `, `
      float y=.5+.5*q.y;
      vec2 xy=vec2(q.x*1.84+k*61.,y*3.48-2.7*time);
      float n=.66*n2(xy)+.34*n2(xy*2.35+time*.33)-.5;
      float swish=.14*sin(6.*y+time*4.9+k*7.)*y;
      float width=abs(q.x+swish)+.11*y;
      float d=width+.82*q.y*q.y+.37*y+n*.52;
      float heat=sat(1.-.7*d-.5*r);
      if(mode==2.)heat=floor(heat*4.)*.33;
      col=${particleConditions.invertHeat}?palette(1.-heat):palette(heat);
      alpha*=mode==0.?sat((1.-d)*1.62):edge(.92,d);
    `, 6);
	emit(candle ? 6 : 15, `
      r=fract(a+t*(.85+.22*b));
    ` + firePath + `
      p.y*=.71;p.z+=.13;sz*=.69;alpha=fade(r);
    `, `
      float x=q.x+.21*sin(time*6.+q.y*4.+k*23.);
      float dist=abs(x)*1.13+q.y*q.y*.83+.34*q.y;
      col=palette(.93-.36*r-.17*dist);
      alpha*=mode==0.?sat(1.-dist):edge(.69,dist);
    `, 7);
	if (!mod && !jet && !candle) embers(51);
}
function sparksParticles({ recipe, mod, emit, glow, ember, embers }) {
	if (mod || recipe.risingSparks) embers(mod ? 183 : 225);
	else {
		emit(220, `
        r=fract(a+t*(.84+.52*e));
        vec2 direction=polar(b*tau);
        float speed=1.38+1.69*d, elevation=1.4+1.6*c;
        p.xz=direction*r*speed+wind*.15*r*r;
        p.y=1.14*(1.-r)+bell(r)*elevation;
        if(${particleConditions.lowSparks}){p.y*=.46;p.x+=1.36*r;}
        vec3 dir=mat3(modelViewMatrix)*vec3(direction.x*speed,elevation*(4.-8.*r)-1.14,direction.y*speed);
        angle=-atan(dir.x,dir.y);
        sz=vec2(.047+.038*f,.09+.052*length(dir.xy))*(1.-r*.68);
        h=.53+.42*b;alpha=fade(r);
      `, ember, 9);
		emit(1, `
        p.y=${particleConditions.lowSparks}?.53:1.13;
        sz=vec2(1.05,.92)*(.89+.099*cos(21.*t));h=.72;
      `, glow, 8, 1, true);
	}
}
function burstParticles({ emit, star, cloud }) {
	const blast = `
      float pulse=fract(.67*t);
      float stepId=${particleConditions.tripleBurst}?floor(c*3.):0.;
      r=fract(pulse-.15*stepId-.084*b);
      float reach=1.-pow(1.-r,3.);
      vec2 dir=polar(a*tau);
      float height=1.36;
      float speed=1.13+1.83*d;
      p.xz=dir*speed*reach+wind*.23*r*r;
      if(${particleConditions.tripleBurst})p.x+=1.76*(stepId-1.);
      p.y=height*(1.-r)+bell(r)*(.22+2.54*e);
      alpha=fade(r);
    `;
	emit(178, blast + `
      vec3 velocity=mat3(modelViewMatrix)*vec3(dir.x*speed,2.4*e-.42-r*1.43,dir.y*speed);
      angle=-atan(velocity.x,velocity.y);
      sz=vec2(.063+.084*b,.17+(1.-r)*.83*f)*(1.-.63*r);
      h=.78-.43*r+.25*d;
    `, `
      float dist=abs(q.x)+abs(q.y)*.86;
      col=mix(col,tip,edge(.34,dist));
      alpha*=edge(.81,dist);
    `, 8);
	emit(26, blast + `
      p.xz*=.59;p.y*=.88;sz=vec2(.29+.74*r);angle=a*tau+t;
      alpha*=1.-r;h=.81-.67*r;
    `, cloud, 5);
	emit(1, `
      r=fract(.67*t);p.y=1.37;sz=vec2(.36+2.6*pow(r,.43));
      h=.88;alpha=max(0.,1.-1.4*r);angle=r*1.4;
    `, star, 10, 1, true);
}
function shardsParticles({ film, emit }) {
	emit(94, `
      r=fract(.64*t-.14*b);
      float az=tau*a, width=.042+.138*d*d, height=width*(1.38+1.28*f);
      ${film ? "width*=.24+.78*f*f;height*=.39+.81*e*e;" : ""}
      vec2 dir=polar(az);
      float fall=min(r/.78,1.);
      p.xz=dir*(.26+2.41*c)*pow(r,.71)+wind*.12*r*r;
      p.y=1.2*(1.-fall)+bell(fall)*(.48+2.34*e)+.11;
      if(r>.78)p.y+=bell((r-.78)/.22)*.39*e;
      if(${particleConditions.spiralShards}){
        r=fract(a+t*.19);
        p.xz=polar(t*1.27+tau*d)*(.33+1.69*b)+wind*.1*r;
        p.y=.28+4.18*r;
      }
      if(${particleConditions.lateralShards}){
        height*=1.71;
        p.x=(r-.5)*5.7;p.y=1.61+(e-.5)*2.8*r;
      }
      float phi=v*tau+r*7.+c*tau;
      vec3 point=vec3(cos(phi)*width,0.,sin(phi)*width);
      if(w>0.)point=vec3(0.,height,0.);
      point.xy=spin(r*8.+az)*point.xy;
      point.yz=spin(4.*r+d*tau)*point.yz;
      p+=point;h=.24+.39*b+.2*cos(phi)+.1*w;sz=vec2(0.);
      alpha=fade(r);
    `, `
      ${film ? `
      vec3 norm=normalize(cross(dFdx(vec3(q,h)),dFdy(vec3(q,h)))+vec3(.00001));
      float noise=n2(q*28.+k*79.);
      float streak=abs(sin(h*17.+time*2.41));
      float edgeF=pow(streak,34.)*pow(abs(norm.z),6.);
      col=palette(.23+.56*h)*(.16+.48*noise+.23*abs(norm.y))+tip*(.08+edgeF*1.54);
      ` : `col=palette(h+.18*step(.5,q.y));`}
      if(${particleConditions.rainbowShards})col=.53+.47*cos(k*tau+vec3(0.,2.1,4.2));
    `, 7, 5);
	emit(72, `
      r=fract(.64*t-.12*b);
      p.xz=polar(tau*a)*(1.+1.86*e)*r+wind*.11*r;
      p.y=1.17*(1.-r)+bell(r)*(.13+1.97*c);
      sz=vec2(.023+.05*b);h=.73+.26*f;alpha=fade(r);angle=a*tau+6.*r;
    `, `alpha*=edge(.91,abs(q.x)+abs(q.y));`, 8);
}
//#endregion
//#region src/effects/particleData.js
function particleSeeds(count, random) {
	const variation = new Float32Array(count * 4), offsets = new Float32Array(count * 4);
	for (let i = 0, j = 0; i < count; i++, j += 4) {
		variation[j] = random();
		variation[j + 1] = random();
		variation[j + 2] = random();
		variation[j + 3] = random();
		offsets[j] = random();
		offsets[j + 1] = random();
		offsets[j + 2] = (i + .5) / count;
		offsets[j + 3] = i;
	}
	return [variation, offsets];
}
function noiseTexture(random, size, scale = 256) {
	const bytes = new Uint8Array(size * size);
	for (let i = 0; i < bytes.length; i++) bytes[i] = random() * scale;
	const texture = new T.DataTexture(bytes, size, size, T.RedFormat);
	texture.wrapS = texture.wrapT = T.RepeatWrapping;
	texture.magFilter = texture.minFilter = T.LinearFilter;
	texture.needsUpdate = true;
	return texture;
}
//#endregion
//#region src/effects/classic/particleEmitter.js
const header$1 = `
    uniform float time,code,turb,mode,extra;
    uniform vec2 wind;
    uniform vec3 base,mid,tip;
    varying vec4 info;
    varying vec2 coord;
    const float tau=6.28318530718;
    float bell(float a){return max(0.,4.*a*(1.-a));}
    float fade(float a){return smoothstep(0.,.09,a)*(1.-smoothstep(.68,1.,a));}
    ${polar}
    vec3 palette(float h){return mix(mix(base,mid,sat(2.*h)),tip,sat(2.*h-1.));}
  `;
function strip(segments) {
	const geometry = new T.InstancedBufferGeometry();
	const position = new T.Float32BufferAttribute(6 * (segments + 1), 3);
	const index = new (2 * (segments + 1) > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute)(6 * segments, 1), ids = index.array;
	for (let j = 0; j <= segments; j++) {
		const i = j * 2, x = 2 * j / segments - 1;
		position.setXYZ(i, x, -1, 0);
		position.setXYZ(i + 1, x, 1, 0);
		if (j === segments) break;
		const q = j * 6;
		ids[q] = i;
		ids[q + 1] = i + 2;
		ids[q + 2] = i + 1;
		ids[q + 3] = i + 1;
		ids[q + 4] = i + 2;
		ids[q + 5] = i + 3;
	}
	geometry.setAttribute("position", position);
	geometry.setIndex(index);
	return geometry;
}
function particleEmitter(group, u, { kind, density, mod, smoothness, extraCount, random }) {
	let texRefs = 0, atlas;
	return function emit(count, move, shade, order = 6, segments = 1, fixed = false) {
		const n = fixed ? count : Math.max(1, Math.round(count * extraCount * density * (mod ? .44 : 1)));
		if (segments > 12) segments = Math.max(9, Math.ceil(segments * smoothness));
		const geometry = strip(segments);
		const [rand, rand2] = particleSeeds(n, random);
		geometry.setAttribute("randoms", new T.InstancedBufferAttribute(rand, 4));
		geometry.setAttribute("offsets", new T.InstancedBufferAttribute(rand2, 4));
		geometry.instanceCount = n;
		const textured = shade.includes("n2(");
		if (textured && !atlas) {
			atlas = noiseTexture(random, 128);
			atlas.userData.shared = true;
			u.grain.value = atlas;
		}
		const material = fxMaterial({
			uniforms: u,
			side: T.DoubleSide,
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			forceSinglePass: true,
			chunks: ["sat", "spin"],
			vertex: header$1 + `
        attribute vec4 randoms,offsets;
        void main(){
          float t=time, a=randoms.x,b=randoms.y,c=randoms.z,d=randoms.w;
          float e=offsets.x,f=offsets.y,i=offsets.z,j=offsets.w;
          float r=fract(a+t*.5), h=c, alpha=1., angle=0.;
          float v=(position.x+1.)*.5, w=position.y;
          vec3 p=vec3(0.);
          vec2 sz=vec2(.1);
          coord=position.xy;
          bool flatOnGround=false;
          ${move}
          info=vec4(r,h,alpha,e);
          vec2 q=spin(angle)*(position.xy*sz);
          if(flatOnGround) p.xz+=q;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          if(!flatOnGround) mv.xy+=q*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*mv;
        }`,
			fragment: header$1 + (textured ? `
        uniform sampler2D grain;
        float n2(vec2 xy){
          vec2 u=fract(xy);
          return texture2D(grain,(floor(xy)+.5+u*u*(3.-2.*u))/128.).r;
        }` : "") + `
        float edge(float x,float dist){
          float aa=max(.008,.66*fwidth(dist));
          return 1.-smoothstep(x-aa,x+aa,dist);
        }
        void main(){
          vec2 q=coord;
          float r=info.x,h=info.y,k=info.w,alpha=info.z,l=length(q);
          vec3 col=palette(h);
          ${shade}
          if(alpha<.003)discard;
          gl_FragColor=vec4(col,sat(alpha));
        }`
		});
		if (textured) {
			texRefs++;
			material.addEventListener("dispose", function releaseGrain() {
				material.removeEventListener("dispose", releaseGrain);
				if (--texRefs === 0) atlas.dispose();
			});
		}
		const mesh = new T.Mesh(geometry, material);
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		mesh.name = "VFX · " + kind;
		group.add(mesh);
	};
}
//#endregion
//#region src/effects/classic/particles.js
const recipes = new Map(Object.entries({
	steps: stepsParticles,
	dust: (ctx) => dustParticles(ctx, { dusty: true }),
	smoke: dustParticles,
	mist: (ctx) => dustParticles(ctx, { fog: true }),
	rain: rainParticles,
	snow: (ctx) => rainParticles(ctx, { snow: true }),
	wind: (ctx) => windParticles(ctx, { wind: true }),
	leaves: windParticles,
	motes: motesParticles,
	fireflies: (ctx) => motesParticles(ctx, { bugs: true }),
	stars: (ctx) => motesParticles(ctx, { stars: true }),
	ripple: rippleParticles,
	splash: splashParticles,
	waterfall: waterfallParticles,
	fountain: fountainParticles,
	wave: waveParticles,
	flame: flameParticles,
	sparks: sparksParticles,
	burst: burstParticles,
	shards: shardsParticles
}));
const filmDensity = new Map(Object.entries({
	wind: 2.55,
	motes: 2.55,
	fireflies: 2.55,
	stars: 2.55,
	shards: 2.55,
	leaves: 1.65
}));
function particles(group, recipe) {
	const { kind, id = 1, seed = 1, colors, style = "stylized", density = 1, turbulence = 1, mod = false } = recipe;
	const film = style === "cinematic";
	const coarse = recipe.quality === "eco" || recipe.lod >= 2;
	const smoothness = [
		1,
		.84,
		.62,
		.44
	][recipe.lod] ?? 1;
	const boost = film && filmDensity.get(kind);
	const extraCount = boost ? recipe.quality === "eco" ? 1.3 : boost : 1;
	const u = {
		time: { value: 0 },
		wind: { value: new T.Vector2() },
		code: { value: id },
		turb: { value: turbulence },
		mode: { value: film || style === "natural" ? 0 : style === "toon" ? 2 : 1 },
		extra: { value: mod ? 1 : 0 },
		base: { value: new T.Color(colors[0]) },
		mid: { value: new T.Color(colors[1]) },
		tip: { value: new T.Color(colors[2]) },
		grain: { value: null }
	};
	const emit = particleEmitter(group, u, {
		kind,
		density,
		mod,
		smoothness,
		extraCount,
		random: lcg(((seed | 0) ^ Math.imul(id, 456791)) >>> 0)
	});
	const ripples = (count = 5) => emit(count, `
    r=fract(t*.61+i);
    flatOnGround=true;
    float rad=.1+2.35*pow(r,.74);
    sz=vec2(rad);
    p.y=.047+.01*e;
    p.xz+=wind*r*.038;
    alpha=fade(r)*(.95-.32*extra);
    if(${particleConditions.raisedRings})p.y=1.6;
    if(${particleConditions.risingRings})p.y+=1.8*r;
  `, ring, 3);
	const surface = () => emit(1, `
    flatOnGround=true;p.y=.028;sz=vec2(2.42);
  `, `
    vec2 uv=q*3.1+wind*.07*time;
    float n=n2(uv+time*.34)+.5*n2(uv*2.1-time*.51);
    float rad=l+.12*n;
    float wave=.5+.5*sin(n*14.+rad*19.-time*2.);
    float foam=smoothstep(.90,.99,wave);
    col=palette(.14+.24*wave+.34*foam+.16*n);
    alpha*=edge(.98,rad)*(.74+.22*foam);
  `, 1, 1, true);
	const droplets = (count = 130) => emit(count, `
    r=fract(t*(.8+.51*b)+a);
    p.xz=polar(tau*c)*(.21+r*(.7+1.6*d))+wind*r*r*.12;
    p.y=.06+bell(r)*(.13+.8*e);
    sz=vec2(.022+.044*f,.039+.055*f);
    vec2 outflow=polar(tau*c)*(.7+1.6*d)+wind*.24*r;
    vec3 velocity=mat3(modelViewMatrix)*vec3(outflow.x,(4.-8.*r)*(.13+.8*e),outflow.y);
    angle=-atan(velocity.x,velocity.y+.00001);
    alpha=fade(r);h=.52+.47*b;
  `, drop$1, 8);
	const embers = (count = 136) => emit(count, `
    r=fract(a+t*(.4+.42*b));
    float high=r*(2.5+2.1*e);
    float turn=tau*(c+r*(.29+e*.24));
    float rad=(.2+1.2*f)*(.48+r);
    if(${particleConditions.tallEmberSpiral}){
      turn=tau*(a+c+r*1.14);
      rad=(.44+d*.68)*(1.+r*1.63);
      high=r*5.25;
    }
    p.xz=polar(turn)*rad+(wind*.24*r*r)+polar(t*2.+b*tau)*.09*turb;
    p.y=.04+high;
    angle=atan((.72*sin(turn)-wind.x*.16),1.);
    sz=vec2(.027+.057*d,.046+.1*d)*(1.-r*.58);
    h=.5+.5*f;alpha=fade(r)*(.83+.17*cos(t*13.+c*17.));
  `, ember, 10);
	recipes.get(kind)?.({
		recipe,
		film,
		mod,
		coarse,
		emit,
		glow,
		star,
		drop: drop$1,
		ember,
		bubbles,
		foamBand,
		cloud,
		ring,
		ripples,
		surface,
		droplets,
		embers
	});
	return (t, wx = 0, wz = 0) => {
		u.time.value = t;
		u.wind.value.set(wx, wz);
	};
}
const glow = `
    float g=max(0.,1.-l);
    col=mix(col,tip,smoothstep(.35,.91,g));
    alpha*=g*g;
  `;
const star = `
    float glint=abs(q.x*q.y)*46.+l;
    float core=edge(.94,glint);
    float glow=max(0.,1.-l);
    col=mix(col,tip,core);
    alpha*=core+glow*glow*(mode==2.?.15:.85);
  `;
const drop$1 = `
    float stretch=sat(.21+.74*k+.28*abs(2.*r-1.));
    vec2 p=q*vec2(1.,.94);
    float head=length(p-vec2(0.,.19))-.65;
    float tail=length(p-vec2(0.,clamp(p.y,-.79*stretch,.17)))-(.43+.4*p.y)*stretch;
    float d=min(head,tail)-.16*pow(sat(1.-abs(head-tail)/.64),2.);
    float f=sat(1.+d*1.63);
    float caustic=edge(.123,abs(d+.14))*(.36+.6*sat(.28-p.y));
    float spec=edge(.13,length((p-vec2(-.28,.45))*vec2(1.13,.77)));
    float rim=edge(.052,abs(d+.038));
    if(mode==2.){
      col=mix(base,mid,step(.03,p.y-f*.18));
      col=mix(col,tip,sat(caustic*.8+spec+rim*.58));
      alpha*=.96;
    }else{
      col=mix(base,mid,.39+.47*sat(.46+p.y-.58*f));
      col=mix(col,palette(h),.29)+tip*(.4*f*f+caustic*.75+1.57*spec+.32*rim);
      alpha*=.58+.39*f+spec;
    }
    alpha*=edge(0.,d);
  `;
const ember = `
    float g=max(0.,1.-l);
    float d=length(vec2(q.x,q.y-clamp(q.y,-.45,.42)))-(.17+.088*q.y);
    float core=edge(.01,d);
    col=mix(mid,palette(.65+.4*h),core)*(.84+.76*edge(-.07,d));
    alpha*=.72*g*g+core;
  `;
const bubbles = `
    vec2 z=vec2(q.x*1.64,q.y*1.47);
    float a=length(z-vec2(.33,.22))-.74;
    float b=length(z-vec2(-.51,.06))-.61;
    float c=length(z-vec2(.07,-.39))-.65;
    float field=min(a,min(b,c));
    float rims=min(abs(a+.08),min(abs(b+.08),abs(c+.08)));
    float glint=edge(.085,rims);
    col=mix(mid,tip,sat(.34+.6*q.y+glint*.71));
    alpha*=edge(.0,field)*(.36+.51*glint+.14*sat(q.y+.5));
  `;
const foamBand = `
    float across=abs(q.y);
    float ripple=.11*sin(14.*q.x-7.*time+k*19.)+.043*sin(35.*q.x+k*13.);
    float distanceToLip=across-.78-ripple;
    float reflected=edge(.08,abs(distanceToLip+.13));
    float fillet=edge(.07,abs(q.y-.31-ripple));
    col=mix(palette(h*.68),tip,sat(reflected+fillet*.49+across*.23));
    alpha*=edge(0.,distanceToLip);
  `;
const cloud = `
    vec2 u=q*2.7+vec2(k*77.,-time*.43);
    float n=n2(u)*.53+n2(u*2.3+time*.36)*.3+n2(u*4.9)*.17;
    float dist=l-(n-.5)*.49;
    float z=sat(1.-dist+.16*q.y);
    col=mix(palette(h*.68),tip,(.1+.52*n)*z);
    if(mode==2.){
      alpha*=edge(.77,dist)*.89;
      col=palette(h*.44+step(.52,z)*.28+step(.69,z)*.17);
    }else{
      alpha*=mode==1.?smoothstep(.02,.49,1.-dist)*(.42+.66*n):sat((1.-l)*1.6*n+.48*n-.29)*edge(1.,l);
    }
  `;
const ring = `
    float a=atan(q.y,q.x);
    float wave=sin(a*5.+time*2.7+k*17.)+.43*sin(a*13.-time*2.);
    float d=l-.84-(.011+.009*turb)*wave;
    float mainRing=edge(.024,abs(d));
    float broken=edge(.009,abs(d+.109+.021*wave))*smoothstep(-.64,.18,wave);
    float wake=edge(.007,abs(d-.058))*(.48+.38*sin(17.*a+time*3.));
    float bead=length(vec2(fract(a*7.63944)-.5,d*9.+.39));
    float foam=edge(.21,bead)*smoothstep(-.38,.73,wave);
    col=mix(mid,tip,sat(.27+.26*cos(a*3.+r*tau)+foam+.43*mainRing));
    alpha*=mainRing+.83*broken+wake+foam+.21*max(0.,1.-l);
  `;
//#endregion
//#region src/effects/classic/magicVolumes.js
const { sin: sin$11, cos: cos$9, PI: PI$11 } = Math;
function createVolumes({ recipe, seed, shape, tau, hash, clamp, root, cinematic, lod, detail, push, u, draw, opacity, ribbons }) {
	function core(parent, radius = 1, opts = {}) {
		const { shield = 0, black = 0, hex = 0 } = opts;
		const rocky = cinematic && !!recipe.rockyCore;
		const slices = detail ? cinematic ? 68 : 48 : lod === 3 ? 20 : 32;
		const geo = rocky ? new T.IcosahedronGeometry(radius, [
			12,
			9,
			6,
			4
		][lod] ?? 9) : new T.SphereGeometry(radius, slices, Math.floor(slices * .625));
		if (rocky) {
			const attr = geo.attributes.position;
			for (let j = 0; j < attr.count; ++j) {
				const x = attr.getX(j), y = attr.getY(j), z = attr.getZ(j);
				const rock = 1 + .088 * sin$11(x * 11 + seed) * sin$11(y * 14 - z * 3) + .069 * cos$9(y * 7 - x + z * 24) + .041 * sin$11(61 * y + x * 53 - z * 26);
				attr.setXYZ(j, x * rock, y * rock, z * rock);
			}
			geo.computeVertexNormals();
		}
		const orb = draw(geo, `
      vec3 v=normalize(vp);
      float edge=pow(1.-sat(dot(normalize(vn),normalize(ve))),1.45);
      float a1=atan(v.x,v.z+.00001);
      vec2 coord=vec2(a1*2.+tm,v.y*6.-tm*.4);
      float spirals=mist(rot(tm*.22+v.y*2.)*v.xz*4.5+v.y+vec2(tm*.21,v.y-tm*.28));
      float veins=.5+.5*sin(v.y*14.+a1*3.+turb*spirals*9.-tm*2.);
      float glint=pow(max(0.,dot(normalize(vn),normalize(vec3(-.32,.56,1.)))),40.);
      float pattern=0.;
      if(hex>.5){
        const vec2 S=vec2(1.,1.73205);
        vec2 grid=vec2(uv0.x*30.,uv0.y*15.);
        vec2 x=mod(grid,S)-S*.5;
        vec2 y=mod(grid+S*.5,S)-S*.5;
        vec2 g=abs(dot(x,x)<dot(y,y)?x:y);
        float dist=max(g.x,dot(g,vec2(.5,.866025)));
        pattern=ink(dist-.49,.016);
      }
      if(shield>.5) {
        float ring=exp(-28.*abs(length(v-vec3(.26,.26,.93))-fract(tm*.41)*2.));
        float scan=pow(.5+.5*sin(v.y*3.-tm*2.5),12.);
        float detail=pattern*(.3+.3*spirals+.42*scan);
        col=hue(.22+edge*.78+detail*.69+scan*.21+ring*.8+glint);
        a=.18+.69*edge+detail+.14*spirals+glint*.5+ring*.73+.05*veins;
      } else {
        float color=(.21+spirals*.56+.15*veins+.58*glint)*(1.-black);
        col=mix(hue(color),c0*.065,black)+c2*pow(edge,3.);
        col+=c1*edge*1.1;
      }
${cinematic ? `
      vec2 sheet=v.xy*3.1+v.z*vec2(1.63,-1.37);
      float cloud=vapor(sheet*1.8-vec2(tm*.14,tm*.27));
      float striation=vapor(sheet*4.+cloud*2.7+tm*.41);
      float filigrain=noise2d(sheet*41.);
      float discharge=vein((sheet+.39*cloud)*4.3+tm*.16,28.);
      if(shield>.5){
        float arc=length(v-vec3(.26,.26,.93));
        float surge=abs(arc+.13*(cloud-.5)-fract(tm*.41)*2.);
        float front=exp(-surge*18.);
        float blast=pow(sat(1.-surge),8.)*discharge;
        float crackle=discharge*pow(sat(cloud*1.46),3.)*striation;
        float grain=step(.73,filigrain)*striation*edge;
        float mesh=pattern*(.09+.59*cloud*cloud+.79*front+.24*edge);
        float glancing=pow(edge,.63)*(.4+.47*cloud);
        float sparkle=pow(edge,4.)*2.;
        float charge=sat(mesh+.19*front+.57*blast+glancing+.48*crackle+.38*grain);
        col=plasma(.11+.83*charge+.23*edge+.25*discharge+.64*blast)+c2*(sparkle+.34*glint);
        a=.042+.49*mesh+.17*cloud*striation+.86*glancing+glint*.43+.33*crackle+.56*front+.42*blast;
      }else if(rock>.5){
        vec2 st=(vp.xy+vec2(.73,.45)*vp.z)*4.1;
        float coarse=vapor(st);
        float slag=vapor(st*3.3+coarse*2.2);
        float pit=vein(st*1.33+slag,28.);
        vec3 N=normalize(cross(dFdx(ve),dFdy(ve)));
        float diffuse=.09+max(0.,dot(N,normalize(vec3(-.5,.9,.8))));
        float temperature=smoothstep(.34,.8,coarse+.12*slag);
        float cracks=pit*smoothstep(.25,.65,coarse);
        float emission=sat(temperature*.91+cracks*.76+edge*.54)*.98;
        vec3 mineral=mix(vec3(.021,.017,.014),c0*.16,coarse)*diffuse*(.17+.91*slag);
        col=mineral+plasma(emission+.18)*emission*(.07+hotStone*1.63);
      }else if(nova>.5){
        float shell=pow(edge,1.32);
        float filament=vein(sheet*2.6+tm*.28+striation,21.);
        float impact=cloud*striation*1.47+.63*filament*striation;
        col=plasma(impact+.29+.45*shell);
        a=(.092+.18*cloud+.62*shell+.71*filament*striation)*smoothstep(.17,.57,cloud+.21*filament);
      }else{
        float whorl=vapor(rot(2.4*cloud+tm*.33)*sheet*1.78+vec2(.51,tm*.37));
        float plume=vapor(sheet*2.2+1.6*whorl+vec2(-tm*.28,.16));
        float fold=exp(-abs(plume-.57)*23.);
        float corona=sat(whorl*.53+striation*.33+fold*.35+.45*edge);
        col=mix(plasma(.21+corona),c0*.024+vec3(.003),black);
        col+=plasma(.57+edge*.41)*pow(edge,2.)*(.54+.71*cloud);
        a=black>.1?1.:sat(.51+plume+.4*discharge-edge*.31);
      }
` : ""}
    `, {
			parent,
			order: 2,
			vertex: "",
			attrs: "",
			extra: {
				shield: u(shield),
				hex: u(hex),
				black: u(black),
				rock: u(rocky ? 1 : 0),
				hotStone: u(recipe.hotStone ? 1 : 0),
				nova: u(shape.shock ? 1 : 0)
			}
		});
		orb.material.side = T.FrontSide;
		return orb;
	}
	function swirl(parent, radius = 1.5, count = 3, tilt = .42) {
		ribbons(count, 54, (i, f, t, wx, wz, set) => {
			const phi = i * tau / count + t * (1.9 + .3 * hash(i)) - f * 4.7;
			const r = radius * (1 + (cinematic ? .04 : .12) * sin$11(2 * phi + t * .7 + i * 2.1));
			const a = cos$9(phi) * r, b = sin$11(phi) * r, ang = tilt * sin$11(3.84 * i + .37 * t + 2);
			set(a, b * sin$11(ang) + .15 * sin$11(t * 2 + i * 4.1), b * cos$9(ang), (.08 + .07 * hash(i)) * sin$11(PI$11 * f) * (cinematic ? .37 : 1), cinematic ? .52 : .9);
		}, 1, 1, parent);
	}
	function pillar(parent = root, width = 1.2, height = 5.75, weight = 1) {
		const ray = draw(new T.CylinderGeometry(width * .77, width, height, 48, 1, true), `
      float up=uv0.y;
      float face=abs(dot(normalize(vn),normalize(ve)));
      float v=.5+.5*cos(tau*uv0.x*19.+up*.17*turb*sin(tm*.7));
      float bands=pow(v,8.)*(.44+.56*sin(tau*uv0.x*5.-tm*1.4));
      float pulse=.5+.5*sin(up*6.-tm*2.);
      float rays=pow(face,6.);
      float core=pow(face,24.);
      col=hue(.21+.31*rays+.38*core+.28*bands+.1*pulse);
      a=(.14+rays*.34+core*.55+bands*.29+pulse*.11)
        *smoothstep(.06,.68,face)*(1.-smoothstep(.62,1.,up));
${cinematic ? `
      float n=vapor(vec2(uv0.x*95.+variation+sin(up*7.-tm)*.5,up*3.6-tm*.48));
      float thread=vapor(vec2(uv0.x*188.+6.*n,up*1.6-tm*.68));
      float ribbon=pow(thread,3.)*4.;
      float charge=.23*n+.54*ribbon+.63*core;
      a*=.68*(.21+1.31*thread)*smoothstep(.28,.71,n)+.18*core;
      col=plasma(charge+.2*up);
` : ""}
    `, {
			parent,
			order: 3
		});
		ray.material.side = T.FrontSide;
		ray.position.y = height / 2;
		push((t, wx, wz) => {
			const w = 1 + .07 * sin$11(t * 3.1) + .035 * sin$11(8 * t);
			ray.scale.set(w, 1, w);
			ray.rotation.y = t * .27;
			const rx = .003 * wz, rz = -.003 * wx;
			ray.rotation.x = rx;
			ray.rotation.z = rz;
			ray.position.x = -rz * height * .5;
			ray.position.z = rx * height * .5;
			opacity(ray, weight);
		});
		return ray;
	}
	function pressure(at, x, y, z, size, duration = .43) {
		const ground = shape.groundCrack && y < 1 || shape.fall;
		const lens = draw(new T.PlaneGeometry(size, size), `
      float age=contactAge;
      float theta=atan(p.y,p.x+.00001);
      float noiseS=mist(6.6*p+vec2(age*1.6,variation));
      float front=r-.82*sqrt(age)+.094*(noiseS-.51);
      float edge=ink(front,.018+.017*noiseS);
      float fine=ink(front+.061+.015*noiseS,.007);
      float shell=exp(-abs(front)*8.);
      float rays=pow(.5+.5*cos(theta*27.+noiseS*8.6),13.);
      float core=exp(-5.4*r)*pow(1.-age,3.)*2.7;
      float cloud=.37*shell*(noiseS+.71*rays);
      a=(edge*.54+fine*.36+cloud+core)*(1.-age)*(1.-smoothstep(.74,1.,r));
      col=hue(.47+.41*edge+.25*rays+.56*core);
      ${cinematic ? `
      float debris=vein(p*13.4+noiseS*2.1,19.)*shell;
      a+=debris*.45*(1.-age)*(1.-smoothstep(.74,1.,r));
      col=plasma(.38+.41*edge+.38*debris+.4*cloud+.41*core);
      ` : ""}
    `, {
			parent: root,
			order: 6,
			vertex: ground ? "" : `
      mv=modelViewMatrix*vec4(0.,0.,0.,1.);
      mv.xy+=position.xy*length(modelViewMatrix[0].xyz);
    `,
			attrs: "",
			extra: { contactAge: u(0) }
		});
		lens.material.blending = T.AdditiveBlending;
		lens.position.set(x, ground ? .063 : y, z);
		if (ground) lens.rotation.x = -PI$11 * .5;
		if (shape.slashPressure) opacity(lens, recipe.softSlashPressure ? .26 : .53);
		lens.frustumCulled = false;
		push((t) => {
			const age = (t - at * (recipe.duration || 1)) / duration;
			lens.visible = age >= 0 && age < 1;
			lens.material.uniforms.contactAge.value = clamp(age);
		});
	}
	return {
		core,
		swirl,
		pillar,
		pressure
	};
}
//#endregion
//#region src/effects/classic/magicStrokes.js
function createStrokes({ recipe, style, density, mod, shape, hash, root, cinematic, lod, detail, push, u, draw }) {
	function ribbons(n, count, motion, weight = 1, skin = 0, parent = root) {
		const path = typeof motion === "function" ? motion : motion.sample;
		const prepare = motion.prepare;
		if (!shape.fixedKnots && count >= 20) count = Math.max(14, Math.ceil(count * (detail ? cinematic && lod === 0 ? 1.57 : 1.12 : lod === 3 ? .48 : .73)));
		const len = (count + 1) * n * 2, pos = new Float32Array(len * 3), tangent = new Float32Array(len * 3);
		const uv = new Float32Array(len * 2), data = new Float32Array(len * 2), indices = [];
		const geometry = new T.BufferGeometry();
		for (let i = 0, l = 0; i < n; i++) for (let j = 0; j <= count; j++, l += 2) {
			uv[2 * l] = uv[2 * l + 2] = j / count;
			uv[2 * l + 3] = 1;
			if (j < count) indices.push(l, l + 1, l + 2, l + 1, l + 3, l + 2);
		}
		geometry.setIndex(indices);
		const attr = (name, array, k) => geometry.setAttribute(name, new T.BufferAttribute(array, k).setUsage(T.DynamicDrawUsage));
		attr("position", pos, 3);
		attr("normal", tangent, 3);
		attr("uv", uv, 2);
		attr("stroke", data, 2);
		const strip = draw(geometry, `
      float d=abs(p.y);
      float pixel=clamp(.53*fwidth(p.y),.011,.23);
      float hard=mix(.14,.28,mode);
      float shine=1.-smoothstep(hard-pixel*.43,hard+.12+pixel*.41,d);
      float rim=1.-smoothstep(.25,.65,d);
      float glow=pow(max(0.,1.-d),1.6);
      float flick=.08*sin(tm*6.-uv0.x*32.);
      col=hue(.21+.48*rim+.37*shine+flick);
      a=shine*.71+rim*.28+glow*.92;
      if(skin>.5 && skin<1.5){
        float v=.33+.43*uv0.y+.1*sin(tm*3.-p.x*8.);
        col=hue(v+.32*ink(uv0.y-.845,.043));
        a=(1.-smoothstep(.8,1.,d))*(.12+uv0.y+.29*mode);
      }else if(skin>1.5){
        col=mix(c0*.24,hue(1.-d*2.),shine);
        a=1.-smoothstep(.68,.92,d);
      }
${cinematic ? `
      vec2 along=vec2(uv0.x*6.-tm*2.7+variation,uv0.y*4.);
      float roll=vapor(along+vec2(.26*tm,1.3));
      float fiber=vapor(vec2(uv0.x*11.-tm*5.,uv0.y*19.+roll*3.1*turb));
      float bias=.88+.16*sin(uv0.x*8.+tm*5.)+.16*roll;
      float abrasion=pow(sat(1.-roll),2.);
      float off=p.y+(roll-.5)*.21*turb;
      float width=clamp(fwidth(off)*.58,.012,.22);
      ${detail ? `
      float gust=noise2d(vec2(uv0.x*27.-tm*6.+variation,uv0.y*11.+fiber*1.21));
      float silk=ink(off-.27-.14*(roll-.5)-.08*(gust-.5),width+.014);
      float rimGrain=exp(-abs(fiber*.71+gust*.29-.51)*34.);
      ` : "float gust=roll,silk=0.,rimGrain=0.;"}
      float hair=ink(off,width+.021);
      float vein1=ink(off+(.25-.11*roll),width+.012);
      float vein2=ink(off-(.41+.085*roll),width);
      float tail=pow(sat(1.-d),1.5);
      float wash=sat(1.4*tail-.4+fiber*.8)*smoothstep(.25,.68,roll);
      if(skin<.5){
        float filaments=ink(fiber-.54,.021)*tail;
        float energy=hair*.81+.21*vein1+.14*vein2+.76*exp(-abs(off)*9.)+.51*wash+.39*filaments;
        energy+=.22*silk*gust+.33*rimGrain*tail;
        a=energy*bias*(1.-smoothstep(.75,1.,d));
        col=plasma(.17+.65*energy+.31*hair+.19*fiber);
      }else if(skin<1.5){
        float spine=off-.59;
        float rimLit=ink(spine,.025+width);
        float tendril=ink(spine+.113+.03*roll,width)*.75;
        float fold=ink(spine+.67+.1*roll,width)*.34*smoothstep(.26,.65,fiber);
        float padding=smoothstep(-1.,.51,off)*(1.-smoothstep(.62,1.,off));
        float soot=smoothstep(.12,.94,fiber)*padding;
        float pulse2=exp(-abs(spine)*9.);
        float flow=exp(-abs(fiber-.57)*46.)*padding;
        float arc=ink(spine+.26+.072*gust+.09*fiber,width)*(.28+.73*gust);
        float heat=.32*wash+.22*flow+.39*soot+.59*pulse2+rimLit+.27*tendril+.22*fold;
        heat+=.3*arc+.19*rimGrain*padding;
        col=plasma(.91*heat*bias+.15+.09*roll);
        a=(.26*wash+soot+.61*pulse2+.39*flow+rimLit+.6*tendril+fold+.37*arc)
           *(.72+.49*roll)*(1.-smoothstep(.79,1.,d));
      }else{
        float split=abs(off)+.31*(fiber-.53);
        float depth=1.-smoothstep(.03,.61,split);
        float lava=exp(-split*split*70.)*smoothstep(.21,.57,roll);
        float heat=exp(-abs(split-.41)*22.)*.61*roll;
        col=mix(vec3(.006,.004,.003),plasma(.41*roll+.9*lava+.66*heat),sat(lava+.58*heat));
        a=sat(depth+heat+.28*wash)*(1.-smoothstep(.72,.93,d));
      }
` : ""}
${!cinematic && style !== "toon" ? `
      float twine=noise2d(vec2(uv0.x*13.-tm*4.+variation,p.y*5.));
      float peel=ink(p.y+.32+.1*(twine-.5),.016+pixel);
      float braid=ink(p.y-.52+.17*(twine-.5),.021+pixel);
      col+=c2*(.22*peel+.14*braid)*(.37+twine);
      a*=.83+.28*twine;
` : ""}
    `, {
			parent,
			order: 4,
			vertex: `
      vec2 delta=(modelViewMatrix*vec4(normal,0.)).xy;
      vec2 side=vec2(-delta.y,delta.x)/max(.00001,length(delta));
      mv.xy+=side*stroke.x*length(modelViewMatrix[0].xyz);
      vis=stroke.y;
    `,
			attrs: "attribute vec2 stroke;",
			extra: { skin: u(skin) }
		});
		strip.frustumCulled = false;
		let offset, refreshStroke;
		function write(x, y, z, width, value = 1) {
			pos[offset * 3] = pos[offset * 3 + 3] = x;
			pos[offset * 3 + 1] = pos[offset * 3 + 4] = y;
			pos[offset * 3 + 2] = pos[offset * 3 + 5] = z;
			if (!refreshStroke) return;
			data[offset * 2] = -(data[offset * 2 + 2] = width * weight * (cinematic ? skin === 1 ? 1.21 : 1.55 : 1));
			data[offset * 2 + 1] = data[offset * 2 + 3] = value;
		}
		push((t, wx, wz) => {
			const change = prepare ? prepare(t, wx, wz) : "full";
			if (!change) return;
			refreshStroke = change === "full";
			offset = 0;
			for (let i = 0; i < n; i++) for (let j = 0; j <= count; j++, offset += 2) path(i, j / count, t, wx, wz, write, j);
			for (let i = 0, k = 0; i < n; ++i) for (let j = 0; j <= count; j++, k += 6) {
				const a = j ? k - 6 : k, b = j === count ? k : k + 6;
				for (let c = 0; c < 3; c++) tangent[k + c] = tangent[k + c + 3] = pos[b + c] - pos[a + c];
			}
			geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
			if (refreshStroke) geometry.attributes.stroke.needsUpdate = true;
		});
		const cinders = shape.cinders;
		if (cinders && (!shape.wingOnly || recipe.wingStyle)) suspension(parent, cinders.style, cinders.count, strip);
		return strip;
	}
	function suspension(parent, styleCode, count, strip = null) {
		if (!cinematic || mod) return;
		const total = Math.max(32, Math.round(count * density));
		const geometry = instancedFromOwned(new T.PlaneGeometry(1, 1));
		geometry.instanceCount = total;
		const flash = new Float32Array(total * 4), origin = new Float32Array(total * 4);
		for (let i = 0; i < flash.length; i++) flash[i] = hash(i + 526);
		geometry.setAttribute("flash", new T.InstancedBufferAttribute(flash, 4));
		geometry.setAttribute("birth", new T.InstancedBufferAttribute(origin, 4).setUsage(T.DynamicDrawUsage));
		const embers = draw(geometry, `
      float z=exp(-14.*p.x*p.x*(1.-.33*p.y)-3.*p.y*p.y);
      float heart=exp(-57.*p.x*p.x-8.*p.y*p.y);
      float flicker=.86+.14*sin(tm*13.+uv0.y*7.+vp.x*18.);
      a=(z*.92+heart*.85)*flicker*(1.-smoothstep(.76,1.,r));
      col=plasma(.37+.39*z+.56*heart+.11*vis);
    `, {
			parent,
			order: 6,
			vertex: `
      float phase=fract(tm*(.41+flash.w*.38)+flash.x);
      float ang=6.283185*(flash.y+tm*.041);
      float size=.009+pow(flash.z,3.)*.039;
      float flashRate=sin(phase*3.141592);
      vec3 direction=vec3(cos(ang),flash.z-.32,sin(ang));
      vec3 loc=birth.xyz;
      if(profile<.5){
        float rr=.51+flash.w*1.69;
        loc=vec3(cos(ang)*rr,.06+4.12*phase,sin(ang)*rr);
        loc.xz+=wind*.14*phase*phase+vec2(sin(phase*19.+variation),cos(phase*13.+variation))*.11;
        direction.y=1.79;
        vis=flashRate*flashRate*(.42+.5*sin(tm*5.+flash.x*198.));
      }else if(profile<1.5){
        float elev=flash.w*2.-1.;
        float radius=2.14+.16*sin(phase*13.8);
        loc=radius*vec3(sqrt(max(.0,1.-elev*elev))*cos(ang),elev,sqrt(max(.0,1.-elev*elev))*sin(ang));
        loc.xz+=wind*.013*phase;
        vis=flashRate*flashRate;
      }else{
        float age=phase*phase;
        float space=profile<2.5?1.32:.79;
        loc+=direction*(.017+age*space);
        loc.xz+=.043*wind*age;
        loc.y+=age*(.57-.92*phase);
        vis=birth.w*(1.-age)*(.36+.85*flash.w);
      }
      vec2 lateral=(modelViewMatrix*vec4(direction,0.)).xy;
      lateral/=max(.0001,length(lateral));
      vec2 front=vec2(-lateral.y,lateral.x);
      float lengthAxis=profile<1.5?1.28:(1.6+4.8*flash.w);
      mv=modelViewMatrix*vec4(loc,1.);
      mv.xy+=(front*position.x+lateral*position.y*lengthAxis)*size*length(modelViewMatrix[0].xyz)*2.;
    `,
			attrs: "attribute vec4 flash,birth;uniform float profile;",
			extra: { profile: u(styleCode) }
		});
		embers.frustumCulled = false;
		embers.material.blending = T.AdditiveBlending;
		if (strip) {
			const attrs = strip.geometry.attributes;
			const pos = attrs.position.array, d = attrs.stroke.array, knots = attrs.position.count / 2;
			push(() => {
				for (let i = 0; i < total; i++) {
					const k = Math.floor(flash[i * 4 + 1] * knots);
					origin[i * 4] = pos[k * 6];
					origin[i * 4 + 1] = pos[k * 6 + 1];
					origin[i * 4 + 2] = pos[k * 6 + 2];
					origin[i * 4 + 3] = d[k * 4 + 1];
				}
				geometry.attributes.birth.needsUpdate = true;
			});
		}
	}
	return {
		ribbons,
		suspension
	};
}
//#endregion
//#region src/effects/classic/magicEmblems.js
const { cos: cos$8, min: min$4, sqrt: sqrt$3, PI: PI$10 } = Math;
function createEmblems({ recipe, seed, ease, wrap, root, cinematic, push, u, draw, opacity, plane }) {
	function glint(parent, x, y, z, size, flare = 0) {
		const obj = draw(new T.PlaneGeometry(size, size), `
      float core=exp(-19.*r*r);
      float halo=pow(max(0.,1.-r),2.);
      float spark=power*halo/(.15+abs(p.x*p.y)*530.);
      col=mix(c1,c2,sat(core+spark));
      a=halo*.74+spark;
${cinematic ? `
      float iris=exp(-6.*r);
      float slit=max(.006,.43*fwidth(p.y));
      float streak=exp(-abs(p.y)/slit-abs(p.x)*4.)*min(1.,.009/slit);
      float lobe=exp(-abs(p.x)*200.-abs(p.y)*8.);
      float star=(streak+.14*lobe)*power;
      a=(.61*iris+star*.75)*(1.-smoothstep(.76,1.,r));
      col=plasma(.59+.56*exp(-r*30.)+.71*star);
` : ""}
    `, {
			parent,
			order: 5,
			vertex: `
      mv=modelViewMatrix*vec4(0.,0.,0.,1.);
      mv.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
    `,
			attrs: "",
			extra: { power: u(flare) }
		});
		obj.material.blending = T.AdditiveBlending;
		obj.position.set(x, y, z);
		return obj;
	}
	function pool(size = 5, level = .05, parent = root) {
		const glow = plane(size, `
      col=hue(1.-r);
      a=pow(max(0.,1.-r*r),2.)*.62;
${cinematic ? `
      a*=.57*(.37+vapor(p*4.+tm*.05));
      col=mix(c0,c1,.8);
` : ""}
    `, parent, 0);
		glow.rotation.x = -PI$10 / 2;
		glow.position.y = level;
		glow.material.blending = T.AdditiveBlending;
		return glow;
	}
	function waves(n = 2, radius = 2.44, period = 1.84, reverse = false, parent = root) {
		for (let i = 0; i < n; ++i) {
			const o = plane(2 * radius, `
        float off=r-.86+.02*turb*sin(uv0.y*16.+tm*4.)*sin(uv0.x*22.-tm*2.);
        float core=ink(off,.012+.008*mode);
        float edge=ink(off+.1,.004);
        float light=exp(-abs(off)*16.);
        a=core+edge*.68+light*.85+.25*(1.-smoothstep(-.4,.0,off))*smoothstep(-.8,-.4,off);
        col=hue(light*.64+core*.52+edge*.44);
${cinematic ? `
        vec2 st=p*6.+variation+tm*.31;
        float vort=vapor(st);
        float n=vapor(st*1.6+1.62*vort);
        float ring=off*.93 + (n-.53)*.165*turb;
        float foam=exp(-abs(ring)*49.);
        float ridges=vein(st*2.7+vort,17.)*exp(-abs(ring)*8.);
        float fault=ink(ring,.0045);
        float streak=ink(ring+.041+.012*n,.002)*smoothstep(.33,.74,n);
        float grit=exp(-abs(ring)*8.)*smoothstep(.38,.66,vort);
        a=(.46*foam+.65*fault+ridges*.51+.33*grit+.29*streak)*(1.-smoothstep(.92,1.,r));
        col=plasma(.18+foam*.44+fault*.58+.35*streak+.42*ridges);
` : ""}
      `, parent, 2);
			o.rotation.x = -PI$10 / 2;
			o.position.y = .065 + .006 * i;
			push((t) => {
				const f = wrap(t, period, i / n + .135), b = reverse ? 1 - f : f;
				o.scale.setScalar(.05 + .96 * sqrt$3(b));
				opacity(o, ease(f * 9) * (1 - ease((f - .62) / .38)));
			});
		}
	}
	function seal(parent = root, size = 4.4, centre = true, dir = 1, period = 0) {
		const o = draw(new T.PlaneGeometry(size, size), `
      float th=atan(p.y,p.x+.00001)/tau+.5;
      float lobes=n;
      float phi=fract(th*lobes+.5)-.5;
      float major=ink(r-.931,.009)+ink(r-.89,.0035)+ink(r-.731,.009);
      float ticks=ink(fract(th*lobes*12.+.5)-.5,.105)*step(.936,r)*step(r,.96);
      float dec=ink(abs(phi)*.34+abs(r-.937)-.033,.006);
      float q=floor(th*lobes*3.);
      vec2 v=vec2(fract(th*lobes*3.)-.5,(r-.811)*7.);
      float poly=ink(v.x,.044)*step(abs(v.y),.36);
      float rune=step(.24,hsh(vec2(q,variation))) * ink(abs(v.x)-abs(v.y)*.9,.05);
      float mark=step(.32,hsh(vec2(variation,q))) * ink(v.x-v.y-.22,.055);
      float text=step(abs(v.x),.28)*step(abs(v.y),.34)*sat(poly+rune+mark);
      float star=0.;
      if(center>.5) {
        float aa=cos(phi*tau/lobes)*r,bb=cos((.5-abs(phi))*tau/lobes)*r;
        star=ink(aa-.49,.007)+ink(bb-.49,.007)+ink(r-.28,.008)
             +ink(abs(phi)*.36+abs(r-.291)-.068,.006)+ink(r-.206,.005);
        vec2 diamond=abs(rot(tm*.6)*p);
        star+=ink(diamond.x+diamond.y-.15,.012)+step(diamond.x+diamond.y,.08);
      }
      float s=sat(major+ticks+dec+text+star);
      a=s+.25*exp(-abs(r-.84)*6.)*(1.-smoothstep(.93,.998,r))+.18*center*(1.-smoothstep(.65,.78,r));
      col=hue(.23+.6*s+.15*sin(tm*2.+th*tau*3.)+.16*text);
      if(grow>0.) a*=1.-smoothstep(grow,grow+.03,th);
${cinematic ? `
      float etch=vapor(p*13.+variation);
      float patina=noise2d(p*166.);
      float thread=ink(r-.697,.0017)+ink(r-.666,.0028)*step(.3,fract(th*133.));
      float pitch=fract(th*lobes*6.);
      float point=ink(length(vec2((pitch-.5)*.11,r-.682))-.015,.002);
      float thorn=ink(abs(phi)*.33-r+.31,.003)*step(.18,r)*step(r,.693);
      float fringe=exp(-abs(r-.876)*22.)*vapor(rot(.14*tm)*p*8.);
      float detail=(thread+point+.73*thorn*center)*step(th,grow<0.?1.:grow);
      float pulse1=.63+.28*sin(th*tau*4.-tm*2.4+r*17.)+.34*etch;
      float gleam=smoothstep(.64,.92,patina)*s;
      a=(a+detail+fringe*.44)*(.41+.57*etch+.24*patina)*pulse1;
      col=plasma(.17+(.56+.1*patina)*max(s,detail)*pulse1+.39*gleam+.14*etch);
` : ""}
    `, {
			parent,
			order: 3,
			vertex: "",
			attrs: "",
			extra: {
				n: u(recipe.sealLobes ?? 5 + seed % 4),
				center: u(centre ? 1 : 0),
				grow: u(-1)
			}
		});
		o.rotation.x = -PI$10 / 2;
		o.position.y = .083;
		push((t) => {
			o.rotation.z = t * .34 * dir;
			if (period) o.material.uniforms.grow.value = .004 + min$4(1.02, wrap(t, period) * 1.7);
			opacity(o, .87 + .13 * cos$8(3 * t));
		});
		return o;
	}
	return {
		glint,
		pool,
		waves,
		seal
	};
}
//#endregion
//#region src/effects/classic/magicMaterials.js
function createMagicDraw({ root, cinematic, detail, u, base }) {
	const shared = `
    varying vec2 uv0;
    varying vec3 vp, vn, ve;
    varying float vis;
    uniform vec3 c0,c1,c2;
    uniform float tm,mode,turb,variation,alpha;
    uniform vec2 wind;
  `;
	const functions = `
    ${classicHash21}
    ${classicNoise}
    ${classicMist}
    float ink(float v,float width){
      float a=max(fwidth(v)*.65,.0001);
      return 1.-smoothstep(max(.0,width-a),width+a,abs(v));
    }
    vec3 hue(float v){
      float k=mix(sat(v),floor(4.*sat(v)+.15)*.25,mode*mode);
      vec3 palette=mix(mix(c0,c1,smoothstep(.03,.54,k)),c2,smoothstep(.5,.96,k));
      if(mode<.1)palette=mix(palette,vec3(dot(palette,vec3(.2126,.7152,.0722))),.21);
      return palette;
    }
    const float tau=6.28318530718;
${cinematic ? `
    // A rotated, ridged fractal for the erosion of luminous boundaries.
    float vapor(vec2 st){
      mat2 m=mat2(1.619,1.203,-1.203,1.619);
      float f=noise2d(st)*.49;
      st=m*st+11.47;
      f+=noise2d(st)*.266;
      ${detail ? `st=m*st+14.712;
      f+=noise2d(st)*.14;
      st=m*st+15.327;
      f+=noise2d(st)*.069;
      return f+noise2d(m*st)*.035;` : "return f*1.14+.069;"}
    }
    float vein(vec2 p,float width){
      float d=abs(vapor(p)-.5);
      return exp(-d*width);
    }
    vec3 plasma(float heat){
      vec3 e=mix(c0*.33,c1,smoothstep(.07,.53,heat));
      e=mix(e,c2,smoothstep(.48,1.,heat));
      float spike=smoothstep(.87,1.14,heat);
      return mix(e,vec3(.98),spike*.38)*(.51+2.9*max(0.,heat-.48)+spike*1.14);
    }
` : ""}
  `;
	function draw(geo, fragment, { parent = root, order = 2, vertex = "", attrs = "", extra = {} } = {}) {
		const mat = fxMaterial({
			uniforms: {
				...base,
				alpha: u(1),
				...extra
			},
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			toneMapped: false,
			forceSinglePass: true,
			chunks: ["sat", "rot"],
			vertex: shared + attrs + `
      void main(){
        vis=1.;
        uv0=uv;
        vp=position;
        vn=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(vp,1.);
        #ifdef USE_INSTANCING
          mv=modelViewMatrix*instanceMatrix*vec4(vp,1.);
          vn=normalMatrix*mat3(instanceMatrix)*normal;
        #endif
        ` + vertex + `
        ve=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
			fragment: shared + Object.keys(extra).map((name) => "uniform float " + name + ";").join("") + functions + `
      void main(){
        vec2 p=uv0*2.-1.;
        float r=length(p);
        vec3 col=c1;
        float a=1.;
        ` + fragment + `
        float opacity=sat(a*vis*alpha);
        if(opacity<.003) discard;
        gl_FragColor=vec4(col,opacity);
        #include <tonemapping_fragment>
      }`
		});
		const mesh = new T.Mesh(geo, mat);
		mesh.renderOrder = order;
		parent.add(mesh);
		return mesh;
	}
	return draw;
}
//#endregion
//#region src/effects/classic/swept.js
const sweep = `
  float light,unused;
  float u=uv.x;
  vec4 crossPoint=evaluatePath(tm,u,light);
  vec3 start=evaluatePath(tm,max(0.,u-.0017),unused).xyz;
  vec3 endPoint=evaluatePath(tm,min(1.,u+.0017),unused).xyz;
  vec3 tangent=normalize(endPoint-start+vec3(.000001));
  vec3 lift=vec3(-sin(strand.x),cos(strand.x),.0);
  if(loopArc>.5)lift=vec3(0.,1.,0.);
  if(crescent>.5||whip>.5||storm>.5||thrust>.5)lift=vec3(0.,.0,1.);
  vec3 across=normalize(cross(tangent,lift)+vec3(.000001));
  vec3 lateral=normalize(cross(across,tangent)+vec3(.000001));
  float twist=.27*cos(tm*3.1+strand.w*3.+4.*u)+.17*strand.w;
  vec2 bevel=vec2(cos(twist),sin(twist));
  vec3 n=bevel.x*across+bevel.y*lateral;
  vec3 b=bevel.x*lateral-bevel.y*across;
  float theta=TAU_*uv.y;
  vec2 section=vec2(cos(theta),sin(theta));
  float radius=crossPoint.w*(.79+.31*sin(u*PI_));
  float torque=.24+.37*pow(max(0.,sin(u*PI_)),.71);
  float blade=section.x-.53+.11*sin(tm*3.1+23.*u)*turb;
  float spine=section.y*torque*(1.-.52*abs(section.x));
  vec3 position3=crossPoint.xyz+radius*(n*blade+b*spine);
  mv=modelViewMatrix*vec4(position3,1.);
  vn=normalMatrix*normalize(n*section.x*torque+b*section.y);
  vp=vec3(section,strand.w);
  vis=light;
`;
const cutSurface = `
  float u=uv0.x;
  float phase=variation+.76*vp.z;
  float w=vp.x;
  float flow=mist(vec2(u*7.7-tm*1.72,phase+2.7*w));
  float ridges=mist(vec2(u*12.61-tm*3.87,phase+13.69*w+flow));
  float along=sin(3.14159265*u);
  float scallop=(flow-.49)*.54+(ridges-.47)*.34;
  float width=clamp(.65*fwidth(w),.016,.53);
  float weld=abs(w+.48+.6*scallop);
  float hair=exp(-weld/(.022+width))*(.053/(.053+width));
  float streak=abs(w-.051+.43*scallop);
  hair+=.79*exp(-streak/(.019+width))*(.036/(.036+width));
  float edge=smoothstep(.72,.989,w);
  float erosion=smoothstep(-1.,-.39,w+scallop);
  float facing=clamp(abs(dot(normalize(vn),normalize(ve))),0.,1.);
  float fresnel=pow(1.-facing,2.4);
  float locus=exp(-20.*abs(u-.231-.069*sin(3.*tm)));
  float spectral=.6*pow(max(0.,w),6.)+.49*hair+.13*locus;
  vec3 shade=mix(c0*.19,c1,.21+.17*flow);
  col=mix(shade,mix(c1,c2,.68),clamp(.22*fresnel+.25*ridges+spectral,0.,1.));
  col+=c2*(hair*.73+edge*(.47+.71*flow)+.39*fresnel);
  col*=.67+.55*flow;
  a=(.31+.47*flow+.33*hair)*erosion*smoothstep(.025,.31,along);
  a*=.34+.87*pow(max(0.,u),.23);
  if(mode>.65){
    a*=.66;
    col=floor(col*5.+.41)*.2;
  }
`;
//#endregion
//#region src/effects/classic/filaments.js
const prelude = `
  attribute vec4 strand,loomId;
  const float PI_ = 3.14159265359;
  const float TAU_ = 6.28318530718;
  ${unit}
  float bell(float v){return max(0.,sin(PI_*unit(v)));}
  float fade(float t,float t0,float t1,float t2,float t3){
    return smoothstep(t0,t1,t)*(1.-smoothstep(t2,t3,t));
  }
`;
const threadShape = `
  float light,unused;
  vec4 v=evaluatePath(tm,uv.x,light);
  float stepX=uv.x<.998?.001:-.001;
  vec3 dir=evaluatePath(tm,uv.x+stepX,unused).xyz-v.xyz;
  vec3 forward=mat3(modelViewMatrix)*dir*sign(stepX);
  mv=modelViewMatrix*vec4(v.xyz,1.);
  // Perspective differential, including the z component of the stroke.
  vec2 slope=forward.xy+forward.z*mv.xy/max(.025,-mv.z);
  vec2 side=vec2(-slope.y,slope.x)/max(.000001,length(slope));
  mv.xy+=side*(2.*uv.y-1.)*v.w*length(modelViewMatrix[0].xyz);
  vis=light;
  vp=vec3(strand.xy,strand.w);
`;
const wakeShape = `
  attribute vec4 grain;
  uniform float wakeAge,wakeSpeed;
`;
const sprayMotion = `
  float age=fract(grain.z+tm/(wakeAge*(.64+.82*grain.x)));
  float seconds=age*wakeAge*(.64+.82*grain.x);
  float light;
  vec4 src=evaluatePath(tm-seconds,.025+.92*grain.w,light);
  float angle=TAU_*grain.y;
  vec3 dir=vec3(cos(angle),1.85*(grain.x-.39),sin(angle));
  float power=wakeSpeed*(.21+1.79*grain.w);
  vec3 kick=power*dir;
  vec3 buoyancy=vec3(.11*wind.x,-.77*power,.11*wind.y);
  vec3 loc=src.xyz+dir*src.w*(grain.z-.21)+seconds*(kick+buoyancy*seconds);
  vec3 speed=mat3(modelViewMatrix)*(kick+2.*buoyancy*seconds);
  vec2 axis=speed.xy/max(.0001,length(speed.xy));
  float width=(.016+.043*grain.x*grain.x)*(.73+.38*grain.y);
  float height=width*(1.1+min(5.,1.24*length(speed.xy)));
  mv=modelViewMatrix*vec4(loc,1.);
  mv.xy+=(vec2(-axis.y,axis.x)*width*position.x+axis*height*position.y)*2.*length(modelViewMatrix[0].xyz);
  vis=light*fade(age,.0,.051,.23,1.)*smoothstep(.0,.11,loc.y+1.9);
  vp=grain.xyz;
`;
const spark = `
  float d=length(vec2(p.x*1.65,p.y));
  float radius=.17+.12*mode;
  float heart=1.-smoothstep(radius-.13,radius+.07+fwidth(d)*.48,d);
  float blush=exp(-5.*d*d);
  a=(.82*heart+.9*blush)*(1.-smoothstep(.67,.98,r))*(.62+.38*sin(vp.z*178.+tm*5.));
  col=mix(c1,c2,sat(.23+vp.x*.39+heart*.65))*(1.62+heart*2.7);
`;
function filament(detail) {
	return `
    float t=uv0.x;
    float shift=variation+vp.x*2.87;
    vec2 adv=vec2(t*6.28-tm*2.1+shift,p.y*1.62);
    float sweep=mist(adv*.73+vec2(.24*tm,4.));
    float flow=mist(adv*vec2(1.7,4.2)+vec2(-tm,.94*sweep));
    float ripple=${detail ? "mist(adv*vec2(3.1,8.2)+vec2(-1.72*tm,2.1*flow))" : "flow"};
    float q=.61*sweep+.29*flow+.1*ripple;
    float bend=(q-.5)*turb*.48;
    float w=p.y+bend;
    float d=abs(w+.08);
    float aa=clamp(.65*fwidth(w),.011,.38);
    float hot=exp(-d*d/(.014+.039*aa));
    float blade=ink(w-.065,.019+.65*aa);
    float thread=ink(w+.38+.12*(sweep-.5),.011+.24*aa);
    float wisp=ink(w-.38+.21*(flow-.5),.013+.31*aa);
    float fibers=exp(-abs(ripple-.52)*22.)*smoothstep(.19,.62,flow);
    float envelope=1.-smoothstep(.49,1.,abs(p.y));
    float veil=exp(-3.3*w*w)*(.21+.76*flow+.34*ripple);
    float luminous=.76*hot+.74*blade+.47*thread+.27*wisp+.57*fibers*veil;
    float scatter=.69*veil+1.1*luminous;
    float along=.7+.51*sweep+.27*sin(t*21.-tm*5.1+shift);
    float cutout=mix(1.,smoothstep(.16,.71,flow+.26*hot+.19*ripple),.7);
    float edgeLight=clamp(luminous+.41*veil,0.,1.);
    vec3 dye=mix(c0*.42,c1,.14+.77*edgeLight);
    vec3 tip=mix(c2,vec3(1.),.24*smoothstep(1.13,1.9,luminous));
    col=mix(dye,tip,smoothstep(.35,1.47,luminous))*(.49+1.55*luminous);
    a=scatter*envelope*along*cutout;
    float cell=smoothstep(.41-aa,.49+aa,scatter);
    float line=smoothstep(1.23-aa,1.31+aa,scatter);
    col=mix(col,mix(c1,c2,line+.12*hot)*1.21,.87*mode);
    a=mix(a,(cell*.76+line*.33)*envelope,.84*mode);
  `;
}
function createFilaments({ draw, recipe, hash, detail, root }) {
	const { density = 1, mod = false, lod = 0 } = recipe;
	return ({ parent = root, count, path, data, specs = {}, knots = 70, spray = 300, age = .53, speed = 1.38, order = 4, solids = 0 }) => {
		const uniforms = Object.fromEntries(Object.entries(specs).map(([k, value]) => [k, { value }]));
		const attrs = Object.keys(specs).map((key) => "uniform float " + key + ";").join("\n") + prelude + path;
		const base = Array.from({ length: count }, (_, i) => data(i));
		const instance = (n, samples, flecks, sides = 1) => {
			const geo = instancedFromOwned(new T.PlaneGeometry(1, 1, samples, sides));
			geo.instanceCount = n;
			const strand = new Float32Array(4 * n), loom = new Float32Array(4 * n), grain = flecks && new Float32Array(4 * n);
			for (let j = 0; j < n; j++) {
				const row = base[j % count];
				strand.set(row.slice(0, 4), 4 * j);
				if (row.length > 4) loom.set(row.slice(4), 4 * j);
				if (flecks) for (let k = 0; k < 4; k++) grain[j * 4 + k] = hash(9019 + 4 * j + k);
			}
			geo.setAttribute("strand", new T.InstancedBufferAttribute(strand, 4));
			if (base[0].length > 4) geo.setAttribute("loomId", new T.InstancedBufferAttribute(loom, 4));
			if (flecks) geo.setAttribute("grain", new T.InstancedBufferAttribute(grain, 4));
			return geo;
		};
		const samples = Math.max(14, Math.round(knots * (detail ? lod === 0 ? 1 : .79 : lod === 3 ? .34 : .53)));
		if (solids > 0 && !mod) {
			const wave = draw(instance(solids, samples, false, detail ? 14 : 7), cutSurface, {
				parent,
				order: order - 1,
				vertex: sweep,
				attrs,
				extra: uniforms
			});
			wave.frustumCulled = false;
			wave.name = "Edge · profiled wake";
		}
		const source = draw(instance(count, samples, false), filament(detail), {
			parent,
			order,
			vertex: threadShape,
			attrs,
			extra: uniforms
		});
		source.frustumCulled = false;
		source.name = "Strands";
		if (!mod && spray && lod !== 3) {
			const wake = draw(instance(Math.max(18, Math.round(spray * density * (detail ? 1 : .52))), 1, true), spark, {
				parent,
				order: order + 2,
				vertex: sprayMotion,
				attrs: attrs + wakeShape,
				extra: {
					...uniforms,
					wakeAge: { value: age },
					wakeSpeed: { value: speed }
				}
			});
			wake.material.blending = T.AdditiveBlending;
			wake.frustumCulled = false;
			wake.name = "Wake";
		}
		return source;
	};
}
//#endregion
//#region src/effects/classic/sigils.js
function coronet({ draw, glint, pool, push, root, child, opacity, filaments, suspension, recipe }) {
	const { sin, cos, PI } = Math, halo = !!recipe.haloCoronet;
	const crown = child(), plate = child(crown);
	const central = draw(new T.PlaneGeometry(5.42, 5.42), `
    float az=atan(p.y,p.x+.00001);
    float phi=az/tau+.5;
    float parallax=.011*sin(az*7.+tm);
    float err=mist(vec2(az*3.-tm,r*13.)+variation);
    float slices=fract(phi*72.+.5)-.5;
    float dial=ink(r-.652,.007)+.83*ink(r-.691,.0024)+.47*ink(r-.619,.003);
    float engrave=ink(slices,.059)*smoothstep(.698,.71,r)*(1.-smoothstep(.74,.746,r));
    float lobe=fract(phi*12.+.5)-.5;
    float jewel=abs(lobe)*.32+abs(r-.725);
    float diamond=ink(jewel-.037,.004)+.81*(1.-smoothstep(.009,.013,jewel));
    float arch=length(vec2(lobe*.43,r-.545));
    float lattice=ink(arch-.132,.003)*smoothstep(.54,.65,r);
    float t=.5+.5*cos(phi*12.*tau);
    float flame=exp(-abs(lobe)*13.)*exp(-abs(r-.732)*(12.-4.*t));
    float shaft=ink(lobe*.3,.0028)*smoothstep(.73,.79,r)*(1.-smoothstep(.79,.871+.08*cos(4.*az),r));
    float dust=mist(vec2(az*16.,r*3.-tm*.44));
    float aura=exp(-abs(r-.662+parallax)*9.)*(.46+.47*err)*(.2+1.24*dust*dust);
    float pulse=pow(.5+.5*cos(az*3.-tm*2.7),15.);
    float planeLit=.28+.38*err+.71*pulse;
    float metal=.59*dial+.23*engrave+diamond*.58+.32*lattice+.21*shaft;
    float filigree=metal*(.69+.67*planeLit)+.18*flame;
    float thermal=filigree+.37*aura+.072*flame;
    col=mix(c0*.33,c1,.23+.61*sat(thermal));
    col=mix(col,c2,smoothstep(.22,.96,thermal))*(.42+.86*thermal);
    a=(.92*filigree+.45*aura+.29*flame)*(1.-smoothstep(.81,.985,r));
  `, {
		parent: plate,
		order: 4
	});
	central.material.blending = T.AdditiveBlending;
	const orbit = draw(new T.PlaneGeometry(5.16, 5.16), `
    float ang=atan(p.y,p.x+.00001);
    float petal=cos(ang*6.);
    float theta=cos(ang*3.+tm*.67);
    float sweep=smoothstep(-.26,.4,theta);
    float spine=ink(r-.901,.004)+.43*ink(r-.873,.0019);
    float scallop=ink(r-.864-.029*petal,.0032);
    float inner=ink(r-.531,.0033)+.58*ink(r-.502,.0019);
    float soft=exp(-abs(r-.897)*44.);
    float pin=abs(fract(ang/tau*18.+.5)-.5);
    float key=ink(abs(r-.531)+pin*.17-.027,.004);
    float halo=.38*exp(-abs(r-.548)*11.)*pow(.5+.5*petal,6.);
    float trace=spine+.35*scallop+.29*soft;
    float heat=trace*sweep+inner*(1.-sweep)+key+halo;
    col=mix(c1,c2,sat(heat+.17))*1.12;
    a=.69*heat*(1.-smoothstep(.922,.99,r));
  `, {
		parent: plate,
		order: 3
	});
	orbit.position.z = -.29;
	orbit.material.blending = T.AdditiveBlending;
	const n = halo ? 14 : 12;
	filaments({
		parent: plate,
		path: `
    vec4 evaluatePath(float t,float v,out float light){
      float a=strand.x+t*.56+(.74*v-.24);
      float crest=pow(bell(v),.7);
      float radius=(halo>.5?1.86:1.75)+.25*strand.z+.23*v;
      float elevation=halo>.5?.34*sin(3.*a+t*1.6)+.42*v:(.21+.53*strand.y)*crest*1.93;
      vec3 pos=vec3(radius*cos(a),radius*sin(a),elevation);
      if(halo<.5)pos.z+=.13*wind.y*v*v;
      float thickness=halo>.5?.032+.024*strand.z:.15;
      light=.53+.34*sin(t*2.4+strand.x*4.);
      return vec4(pos,thickness*crest);
    }
  `,
		count: n,
		knots: 32,
		spray: 360,
		age: .89,
		speed: .52,
		data: (i) => [
			i * 2 * PI / n,
			i % 3 * .5,
			sin(i * 3.2),
			0
		],
		specs: { halo: +halo }
	});
	const light = glint(plate, 0, 0, .03, 4.71, .26);
	const floor = pool(5.78, .056);
	if (halo) {
		const lens = draw(new T.PlaneGeometry(3.21, 4.89), `
      float cutoff=1.-smoothstep(.79,1.,r);
      float falloff=exp(-abs(p.x)*2.8);
      float rays=mist(vec2(p.x*24.+.14*sin(p.y+tm),p.y-tm*.27)+variation);
      float beam=pow(sat(rays*1.16),3.)*falloff*cutoff;
      col=mix(c0,c1,.19+.76*rays);
      a=.34*beam;
    `, {
			parent: crown,
			order: 2
		});
		lens.material.blending = T.AdditiveBlending;
		lens.position.y = -1;
		suspension(root, 0, 310);
	}
	push((t) => {
		crown.position.y = (halo ? 2.74 : 2.08) + .12 * sin(t * 1.31);
		plate.rotation.x = (halo ? -.36 : -PI * .49) + .11 * sin(t * .71);
		plate.rotation.y = halo ? .27 * sin(t * .72) : 0;
		central.rotation.z = .19 * t;
		orbit.rotation.z = -.31 * t;
		orbit.rotation.x = .18 * sin(t * 1.72);
		opacity(floor, .71 + .14 * sin(t * 1.71));
		opacity(light, .35 + .23 * sin(t * 1.96));
	});
}
function telegraph({ draw, filaments, root, push, recipe }) {
	const lane = draw(new T.PlaneGeometry(3.84, 8.36), `
    vec2 g=p*vec2(1.92,4.18);
    vec2 q=abs(g)-vec2(.879,2.93);
    float d=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.14;
    float w=clamp(fwidth(d),.004,.12);
    float line=ink(d,.019+.14*w);
    float track=ink(d+.132,.006+.11*w);
    float field=1.-smoothstep(-.27,.0,d);
    float misty=mist(vec2(g.x*4.2,g.y*1.6+tm*.91));
    float index=g.y*1.11-tm*1.84;
    vec2 shaft=vec2(abs(g.x),fract(index+.5)-.5);
    float sd=shaft.y+.53*shaft.x-.22;
    float arrow=ink(sd,.051)*(1.-smoothstep(.47,.59,shaft.x));
    float tip=ink(sd+.156,.018)*(1.-smoothstep(.29,.49,shaft.x));
    float fire=exp(-abs(sd)*7.4)*(1.-smoothstep(.34,.61,shaft.x));
    float trackMarks=ink(fract(g.y*5.)-.5,.066)*ink(abs(g.x)-.927,.022);
    float phase=fract(tm*.56);
    float front=exp(-abs((.5+.16*g.y)-phase)*14.);
    float edge=exp(-abs(d)*6.)*(.5+.8*misty);
    float spill=exp(-abs(d)*3.)*misty;
    float light=line+.31*track+.58*trackMarks+.34*edge;
    float body=(.44*arrow+.36*tip+.31*fire+.26*front)*(.78+.51*front);
    float heat=light+.43*spill+field*body;
    col=mix(c0*.66,c1,.12+.73*sat(heat));
    col=mix(col,c2,.64*smoothstep(.42,1.39,heat))*(.67+.94*heat);
    a=(.29*field+.47*misty*field+heat)*(1.-smoothstep(.78,.97,max(abs(p.x),abs(p.y))));
  `, {
		parent: root,
		order: 2
	});
	lane.rotation.x = -Math.PI * .5;
	lane.position.y = .069;
	const rim = draw(new T.PlaneGeometry(1, 1), `
    float w=exp(-abs(p.y+1.)*1.9);
    float n=mist(vec2(p.x*27.-tm*1.9,p.y*1.8-tm));
    col=mix(c0*.61,c1,n);
    a=.73*w*n*(1.-smoothstep(.76,1.,abs(p.x)));
  `, {
		parent: root,
		order: 3
	});
	rim.scale.set(6.6, 1.23, 1);
	rim.position.set(1.009, .67, 0);
	rim.rotation.y = -Math.PI * .5;
	const other = new T.Mesh(rim.geometry, rim.material).copy(rim);
	other.position.x = -1.009;
	root.add(other);
	filaments({
		parent: root,
		path: `
    vec4 evaluatePath(float t,float u,out float light){
      float q=fract(t*.79+strand.y);
      float f=q-u*.23;
      float drift=.13*sin(3.3*f+4.*strand.z+t*2.);
      vec3 pos=vec3(strand.x*(1.027+drift),.14+.24*bell(q)*strand.z,5.83*(.5-f));
      light=.61*bell(q)*smoothstep(.0,.11,f);
      return vec4(pos,.048*bell(u));
    }`,
		count: 12,
		knots: 23,
		spray: 215,
		age: .54,
		speed: .74,
		data: (i) => [
			i % 2 === 0 ? 1 : -1,
			i / 12,
			Math.sin(i * 7.9) * .5 + .5,
			0
		]
	});
	push((t) => {
		lane.scale.x = .22 + .78 * T.MathUtils.smoothstep(t / (recipe.duration || 2), 0, .21);
		rim.position.x = lane.scale.x * 1.009;
		other.position.x = -rim.position.x;
	});
}
function inscription({ draw, parent, recipe, hash, heal = false, up = false }) {
	const n = Math.max(5, Math.round((heal ? 11 : up ? 15 : 19) * (.37 + .63 * (recipe.density || 1))));
	const glyphs = instancedFromOwned(new T.PlaneGeometry(1, 1));
	const parameters = new Float32Array(n * 4);
	glyphs.instanceCount = n;
	for (let i = 0; i < n; i++) parameters.set([
		i / n,
		hash(i + 412),
		hash(i + 19),
		hash(i + 54)
	], i * 4);
	glyphs.setAttribute("signature", new T.InstancedBufferAttribute(parameters, 4));
	const pattern = draw(glyphs, `
    vec2 g=abs(p);
    float phase=vp.x;
    float variant=floor(7.*vp.y);
    float feather=max(.032,.72*fwidth(p.y));
    float thin=.034+.023*mode;
    float body=ink(g.x,thin)*(1.-smoothstep(.51,.57,g.y));
    float limb=ink(p.y-.047*variant+.61*g.x,thin)*(1.-smoothstep(.37,.45,g.x));
    float loop=ink(.76*g.x+abs(p.y-.17)-.29,thin);
    float base=ink(.84*g.x+abs(p.y+.34)-.17,thin);
    float gem=ink(length(vec2(p.x,p.y-.57))-.084,thin);
    float prong=ink(.84*g.x+abs(p.y)-.42,thin)*(1.-smoothstep(.09,.18,abs(p.y)));
    float radial=ink(r-.696,.021);
    float power=step(.51,vp.z);
    float rune=body;
    if(variant<1.5)rune+=limb+base+.41*radial;
    else if(variant<3.5)rune+=loop+base+.34*radial;
    else if(variant<4.5)rune+=prong+gem;
    else rune+=loop+.41*gem+.81*prong;
    if(isHeal>.5){
      float d=min(max(g.x-.132,g.y-.49),max(g.x-.49,g.y-.132));
      rune=1.-smoothstep(-feather,feather,d);
      rune+=.51*ink(r-.68,.021)*power;
    }
    float halo=exp(-r*r*5.);
    float beat=.63+.37*sin(phase*6.28+tm*2.9);
    col=mix(c1,c2,sat(.25+beat*.38+.33*rune))*(.81+.69*beat);
    a=(.61*sat(rune)+.29*halo)*(1.-smoothstep(.73,.96,r));
  `, {
		parent,
		order: 5,
		vertex: `
    float age=fract(signature.x+tm*(isHeal>.5?.47:.21));
    float angle=6.283185*signature.x+tm*.52;
    float radius=raised>.5?2.54:1.97;
    float wave=.78+.22*sin(4.*angle+tm*1.3);
    float rise=raised>.5?.24+.31*sin(3.*angle-tm):.53+.12*sin(2.*angle+tm*.61);
    float size=raised>.5?.63:.54;
    if(isHeal>.5){
      float lift=age*age*(3.-2.*age);
      radius=.73+.63*signature.z+.33*lift;
      rise=.13+4.38*lift;
      angle+=.47*sin(age*4.73+signature.z*6.28);
      size=.51+.36*signature.y;
      vis=sin(3.14159*age);
    }
    vec3 loc=vec3(cos(angle)*radius,rise,sin(angle)*radius);
    vec3 side=vec3(-sin(angle),0.,cos(angle));
    vec3 upwards=vec3(.0,1.,.0);
    if(isHeal>.5){
      loc.xz+=wind*(.11*age*age);
      side=vec3(cos(angle*.36),0.,sin(angle*.36));
    }
    if(raised>.5)upwards=vec3(cos(angle),0.,sin(angle));
    loc+=size*(position.x*side+position.y*upwards);
    vis*=wave;
    vp=signature.xyz;
    mv=modelViewMatrix*vec4(loc,1.);
  `,
		attrs: "attribute vec4 signature;uniform float isHeal,raised;",
		extra: {
			isHeal: { value: +heal },
			raised: { value: +up }
		}
	});
	pattern.frustumCulled = false;
	pattern.material.blending = T.AdditiveBlending;
	return pattern;
}
//#endregion
//#region src/effects/classic/wings.js
function spanFeathers({ recipe, draw, root, detail, hash, filaments }) {
	const n = 9 + Math.round(Math.min(9, recipe.density * 5));
	const rows = detail ? 3 : 2;
	const quills = instancedFromOwned(new T.PlaneGeometry(1, 1, detail ? 24 : 12, detail ? 6 : 3));
	quills.instanceCount = n * 2 * rows;
	const seed = new Float32Array(quills.instanceCount * 4);
	for (let i = 0; i < quills.instanceCount; i++) {
		const layer = Math.floor(i / (n * 2));
		seed.set([
			Math.floor(i / n) % 2 === 0 ? 1 : -1,
			i % n / (n - 1),
			layer,
			hash(i % n + 72 * layer)
		], 4 * i);
	}
	quills.setAttribute("quill", new T.InstancedBufferAttribute(seed, 4));
	const boots = recipe.wingStyle === "boots";
	const span = boots ? .61 : 1;
	const y = boots ? .84 : 2.13;
	const state = recipe.wingStyle === "electric" ? 1 : recipe.wingStyle === "fire" || recipe.wingStyle === "phoenix" ? 2 : 0;
	const crown = draw(quills, `
    float v=uv0.x;
    float w=abs(p.y);
    float side=p.y<0.?-1.:1.;
    float flow=v-.14*w+.03*vp.x;
    float fine=mist(vec2(flow*18.,w*.81+variation));
    float layer=mist(vec2(flow*8.-tm*1.72,p.y*1.46+tm*.22));
    float trunk=exp(-19.*w)*smoothstep(.0,.13,v);
    float veins=sin(173.*flow+fine*4.6);
    float barb=pow(.5+.5*veins,7.);
    float edge=.76+.12*layer+.059*(fine-.5)-.071*barb;
    float erosion=temper>.5?.14:.05;
    edge+=erosion*(layer-.51)*v*2.;
    float limit=max(.05,.5*fwidth(p.y));
    float feather=1.-smoothstep(edge-.09-limit,edge+limit,w);
    float fringe=exp(-18.*abs(w-edge));
    float sheen=pow(.5+.5*cos(flow*6.9-tm*3.2+vp.x*2.7),5.);
    float glow=trunk*.59+barb*.18+sheen*.18+fringe*.51;
    if(temper>1.5){
      glow+=.52*exp(-abs(layer-.57)*21.)*v;
    }else if(temper>.5){
      float spark=ink(p.y+.41*(fine-.5),.026);
      glow+=spark*.46;
    }
    float light=sat(.13+.48*v+.21*layer+.08*side+.14*vp.y);
    col=mix(c0*.31,c1,.21+.67*light)*(.34+.41*light);
    col=mix(col,c2,.48*smoothstep(.43,1.08,light));
    col+=c2*glow*(.68+.72*v);
    a=feather*(.53+.31*layer+.16*sheen)+.31*glow;
    a*=smoothstep(.0,.057,v)*(1.-smoothstep(.87,1.,w));
  `, {
		parent: root,
		order: 4,
		vertex: `
    float s=quill.y;
    float row=quill.z;
    float v=uv.x;
    float skew=uv.y*2.-1.;
    float spread=1.-row*.27;
    float pulse=sin(tm*2.28-.83*s);
    float rise=s+.08*quill.w;
    float beat=pulse*(.24+.19*s);
    vec3 shaft=vec3(.11+1.92*s,1.47*s+.61*sin(s*3.14),.22*row);
    vec3 tip=vec3(1.+2.07*s+.74*sin(s*2.24),-1.46+3.41*pow(s,1.59)+.22*quill.w,.15*row-.42*s);
    vec3 slope=(tip-shaft)*spread;
    float arch=(.17+.16*s)*spread;
    vec3 loc=shaft+slope*v;
    loc.y+=arch*sin(3.14159*v)+.21*row;
    float along=.24+.91*s+.16*v;
    loc.y+=beat*along;
    float width=(.164+.126*s)*pow(max(0.,sin(v*3.14159)),.64)*spread;
    vec2 side=normalize(vec2(-slope.y-3.14159*arch*cos(v*3.14159),slope.x));
    loc.xy+=side*skew*width;
    loc.z+=width*(.69-.59*abs(skew))+.031*sin(v*9.+tm*4.+quill.w);
    loc.z+=.47*sin(2.28*tm-1.57*s-.67*v)*along;
    loc.x*=quill.x;
    loc*=wingSpan;
    loc.y+=axisY;
    loc.xz+=.061*wind*v*v*wingSpan;
    vp=vec3(s,row,quill.w);
    mv=modelViewMatrix*vec4(loc,1.);
  `,
		attrs: "attribute vec4 quill; uniform float wingSpan,axisY;",
		extra: {
			wingSpan: { value: span },
			axisY: { value: y },
			temper: { value: state }
		}
	});
	crown.frustumCulled = false;
	filaments({
		parent: root,
		count: detail ? 16 : 8,
		knots: 56,
		age: .89,
		speed: .58,
		spray: 440,
		path: `
      vec4 evaluatePath(float t,float v,out float light) {
        float s=strand.y;
        float h=bell(v);
        float beat=sin(t*2.28-.83*v)*(.12+.36*v);
        float span=.02+v*(2.61+.84*s);
        float y=1.57*h+v*(2.17*s-.11)+beat+.12*strand.z;
        float z=.51*sin(t*2.28-1.57*v)+.23*s+.41;
        vec3 p=vec3(strand.x*span,y,z)*wingSpan;
        p.y+=axisY;
        p.xz+=.051*wind*v*v;
        light=.25+.36*strand.w;
        return vec4(p,wingSpan*(.034+.044*s)*h);
      }
    `,
		specs: {
			wingSpan: span,
			axisY: y
		},
		data: (i) => [
			i % 2 === 0 ? 1 : -1,
			hash(Math.floor(i / 2) + 61),
			hash(i + 8),
			hash(i + 51)
		],
		order: 5
	});
}
//#endregion
//#region src/effects/classic/nova.js
const accretion = `
  vec4 evaluatePath(float t,float v,out float light) {
    float q=t/period;
    if(looping>.5)q=fract(q);
    float feed=smoothstep(.03,contact,q);
    float pulse=smoothstep(contact-.18,contact,q);
    float fall=1.-smoothstep(contact,contact+.13,q);
    float jitter=strand.w-.5;
    float phase=fract(strand.z+t*(.214+.36*strand.y));
    float orbit=2.23*phase+strand.x+1.91*t;
    float r=(.57+.77*strand.y+.61*feed+v*(.69+.58*strand.w))*(1.-.84*pulse);
    r+=.051*sin(t*4.2+strand.x+v*5.)*turb;
    float az=orbit-(1.4+2.7*strand.z)*v;
    float tilt=-.26+.65*jitter+.14*sin(t+strand.x);
    vec3 loc=vec3(cos(az)*r,sin(az)*r*sin(tilt),sin(az)*r*cos(tilt));
    loc.y+=.21*jitter+v*.11*sin(az*3.+t);
    loc.xz+=.033*wind*v*v;
    float w=(.051+.18*pow(strand.w,3.))*pow(bell(v),.62);
    float build=.45+.55*feed;
    light=(.37+.39*strand.w)*build*fall*bell(phase)*smoothstep(.0,.11,q);
    return vec4(loc,w*build);
  }
`;
const burst = `
  vec4 evaluatePath(float t,float v,out float light) {
    float q=t/period;
    if(looping>.5)q=fract(q);
    float age=inward>.5?unit((contact-q)/contact):unit((q-contact)/(1.-contact));
    float shell=unit(age*(1.51+.46*strand.w)-v*.47);
    float distanceFromCore=(2.6+1.54*strand.z)*sqrt(shell);
    float azimuth=strand.x+v*(.49*strand.w-.21)*(inward>.5?2.36:.77);
    float altitude=.91*(strand.y-.43)+.83*strand.w-.39;
    float extent=cos(altitude)*distanceFromCore;
    float y=sin(altitude)*distanceFromCore;
    vec3 loc=vec3(cos(azimuth)*extent,y,sin(azimuth)*extent);
    loc.xz+=wind*(.11*age*age);
    loc.y-=.53*age*age;
    float w=(.037+.147*strand.w*strand.w)*pow(bell(v),.63);
    light=fade(shell,.0,.064,.54,1.)*fade(age,.0,.064,.64,1.)*(.46+.47*strand.z)*step(0.,q);
    return vec4(loc,w);
  }
`;
const membrane = `
  float phase=progress;
  float angle=atan(p.y,p.x+.00001);
  vec2 dir=vec2(cos(angle),sin(angle));
  float eddy=mist(dir*6.37+vec2(tm*.57,variation));
  float cloud=mist(p*7.31+eddy*2.7+phase*.64);
  float foam=mist(p*19.+cloud*2.38+variation+phase*.43);
  float front=.87*sqrt(phase);
  float ring=r-front+(eddy-.53)*.162+(cloud-.51)*.12+(foam-.51)*.074;
  float hot=exp(-abs(ring)*28.);
  float light=ink(ring,.006+.006*cloud);
  float ejecta=mist(dir*39.+vec2(1.6*cloud,r*2.-phase*2.1));
  float shaft=smoothstep(.56,.92,ejecta)*(1.-smoothstep(-.28,.51,ring));
  float dust=exp(-abs(ring)*5.)*cloud*(.39+foam);
  float phaseOut=pow(1.-phase,.59)*(1.-smoothstep(.74,.97,r));
  float central=exp(-r*5.)*pow(1.-phase,3.)*3.3;
  float power=.67*hot+.43*shaft+.26*eddy+central+.46*light;
  a=(.39*dust+hot*cloud+.67*shaft+central+.43*light)*phaseOut;
  col=mix(c0*.33,c1,smoothstep(.14,.66,power));
  col=mix(col,c2,smoothstep(.41,1.3,power))*(.36+1.57*power);
`;
function stellarVolume(samples) {
	return `
    // The local view ray traverses a sphere; thickness controls both
    // absorption and the depth of its turbulent shell. The camera may
    // freely orbit or turn off the cinematic framing.
    vec3 start=normalize(vp);
    vec3 dir=-normalize(vn);
    vec3 eyeRay=normalize(ve);
    float depth=max(.0,dot(-dir,eyeRay));
    vec3 ray=normalize(eyeRay*mat3(viewMatrix));
    float span=2.*depth;
    float absorb=1.,ion=0.,gas=0.;
    const int count=${samples};
    for(int j=0;j<count;j++){
      float stepDepth=(float(j)+.5)/float(count);
      vec3 loc=start-ray*span*stepDepth;
      vec2 uv=loc.xy+loc.z*vec2(.55,-.84);
      float d=length(loc);
      vec2 g=rot(1.32*d+.19*tm)*uv;
      float pressure=mist(g*2.6+vec2(variation+tm*.45,loc.z));
      float eddy=mist(g*6.81+pressure*2.04+tm*.14);
      float zone=(d-.52)+(pressure-.51)*.46+(eddy-.5)*.24;
      float warm=exp(-abs(zone)*11.);
      float conflagration=exp(-abs(eddy-.56)*24.)*smoothstep(.27,.73,pressure);
      float density=(warm*.73+conflagration*.69+.38*pressure)*span/float(count);
      gas+=absorb*density;
      ion+=absorb*density*(warm*.56+conflagration*.97+.23*eddy);
      absorb*=exp(-density*2.2);
    }
    float corona=exp(-abs(depth-.34)*7.);
    float hearth=pow(depth,18.)*(1.-reverseField);
    vec2 skin=rot(.36*tm)*start.xy+start.z*vec2(.73,.41);
    float plasmaFold=mist(skin*3.1+vec2(.39*tm,variation));
    float whirl=mist(skin*7.61+plasmaFold*2.83+tm*.24);
    float region=exp(-abs(whirl-.51)*21.)*plasmaFold;
    float heat=sat(gas*1.04+ion*1.06+corona*.32+hearth*.33+contactFlash*.44+region*.54);
    vec3 cloud=mix(c0*.29,c1,smoothstep(.13,.74,heat));
    cloud=mix(cloud,c2,smoothstep(.63,1.,heat));
    vec3 heart=mix(c0*.018,cloud,smoothstep(.13,.85,1.-depth));
    col=mix(cloud,heart,.96*reverseField)*(.24+1.02*heat+1.68*contactFlash+.36*region);
    a=sat(.09+gas*1.43+.4*corona+.71*hearth+.62*reverseField)*smoothstep(.01,.38,depth);
  `;
}
function stellarShock({ shape, recipe, draw, glint, child, pool, push, root, filaments, detail, opacity, hash }) {
	const { inward = false } = shape;
	const { density = 1, duration = 2.13, loop = false } = recipe;
	const contact = inward ? .787 : .8;
	const core = child(), centre = 1.94;
	core.position.y = centre;
	const specs = {
		contact,
		period: duration,
		looping: +loop,
		inward: +inward
	};
	const sparks = Math.max(9, Math.round((detail ? 30 : 19) * density));
	filaments({
		parent: core,
		path: accretion,
		count: sparks,
		knots: 72,
		specs,
		spray: 560,
		age: .43,
		speed: .82,
		data: (i) => [
			i * 2.399963,
			hash(i + 57),
			hash(i + 204),
			hash(i + 31)
		]
	});
	filaments({
		parent: core,
		path: burst,
		count: sparks * 2,
		knots: 33,
		specs,
		spray: 590,
		age: .21,
		speed: 2.76,
		data: (i) => [
			i * 2.399963,
			hash(i + 78),
			hash(i + 91),
			hash(i + 130)
		]
	});
	const phase = { value: 0 }, flash = { value: 0 };
	const screen = draw(new T.PlaneGeometry(9.54, 9.54), membrane, {
		parent: core,
		order: 3,
		vertex: `
    mv=modelViewMatrix*vec4(0.,0.,0.,1.);
    mv.xy+=position.xy*length(modelViewMatrix[0].xyz);
  `,
		attrs: "",
		extra: { progress: phase }
	});
	screen.material.blending = T.AdditiveBlending;
	const ground = draw(new T.PlaneGeometry(10.3, 10.3), membrane, {
		parent: root,
		order: 1,
		vertex: "",
		attrs: "",
		extra: { progress: phase }
	});
	ground.rotation.x = -Math.PI * .5;
	ground.position.y = .069;
	ground.material.blending = T.AdditiveBlending;
	const orb = draw(new T.SphereGeometry(1, detail ? 68 : 32, detail ? 39 : 18), stellarVolume(detail ? 8 : 4), {
		parent: core,
		order: 3,
		vertex: "",
		attrs: "",
		extra: {
			contactFlash: flash,
			reverseField: { value: +inward }
		}
	});
	orb.material.side = T.FrontSide;
	const star = glint(core, 0, 0, .03, 6.65, 1.29);
	const base = pool(6.7, .044);
	const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
	push((t) => {
		const f = loop ? t / duration % 1 : t / duration;
		const age = T.MathUtils.clamp((f - contact) / (1 - contact), 0, 1);
		const feeding = smooth(f, .03, .69);
		const pulse = smooth(f, contact - .17, contact);
		const relax = 1 - smooth(age, .16, .89);
		const contraction = 1 - pulse * .89;
		phase.value = inward ? Math.max(0, 1 - f / contact) : age;
		const outward = pulse * relax;
		const glow = Math.exp(-Math.abs(f - contact) * 36);
		const diameter = .33 + .85 * feeding + .074 * Math.sin(t * 7);
		orb.scale.setScalar(Math.max(.01, diameter * contraction + Math.sqrt(age) * (inward ? .6 : 4.34)));
		opacity(orb, (.41 + .55 * feeding) * relax * (1 - .79 * age));
		flash.value = glow;
		opacity(star, .13 + .14 * feeding + .79 * glow + .26 * outward);
		opacity(base, .26 + .36 * feeding + .45 * glow);
		const wave = inward ? 1 - smooth(f, contact - .12, contact) : smooth(f, contact, contact + .017);
		screen.visible = ground.visible = wave > .006;
		opacity(screen, wave * .78);
		opacity(ground, wave * .59);
	});
}
//#endregion
//#region src/effects/classic/magicCircles.js
const { sin: sin$10, PI: PI$9, cos: cos$7, pow: pow$5 } = Math;
function portal(ctx) {
	const { ease, wrap, push, child, opacity, plane, pool, seal, swirl, recipe } = ctx;
	const slit = !!recipe.slitGate, flat = !!recipe.horizontalGate;
	const gate = child();
	gate.position.y = flat ? .17 : 2.17;
	gate.rotation.x = flat ? -PI$9 / 2 : -.12;
	gate.scale.x = slit ? .36 : flat ? 1 : .79;
	const aperture = plane(4.5, `
      vec2 v=p;
      float m=mist(rot(tm*.6)*p*3.1+vec2(tm*.14,.0));
      float dist=r+.056*(m-.5)*turb;
      float k=atan(p.y,p.x+.00001);
      vec2 q=rot(4.*r+tm*.56+1.25*m*turb)*v;
      float waves=mist(vec2(q.x*4.,q.y*3.)+vec2(0.,tm*.53));
      float wisps=sin(k*4.+dist*22.+tm*3.+turb*waves*9.)*.5+.5;
      float rift=smoothstep(.0,.85,dist);
      float halo=exp(-19.*abs(dist-.767));
      float peak=ink(dist-.765,.008);
      float filaments=pow(wisps,4.)*waves;
      float sh=hsh(floor(q*64.));
      float dots=step(.987,sh)*ink(length(fract(q*64.)-.5),.09);
      col=hue(.14+waves*.42+filaments*.29+rift*.13+halo*.38+peak*.38);
      col=mix(c0*.08,col,smoothstep(.03,.78,dist));
      col+=c2*(dots*.93+peak*.6);
      a=(1.-smoothstep(.72,.79,dist))+.7*halo*(1.-smoothstep(.9,1.,r));
    `, gate, 1);
	const rim = seal(gate, 4.59, false, -1);
	rim.rotation.set(0, 0, 0);
	rim.position.set(0, 0, .01);
	if (slit) rim.visible = false;
	const ring = child(gate);
	ring.rotation.x = PI$9 / 2;
	swirl(ring, 1.9, slit ? 3 : 5, .16);
	push((t, wx, wz) => {
		const f = wrap(t, 3.8, .24);
		const expand = recipe.pulseGate ? ease(f * 3.8) * (1 - ease((f - .72) * 4)) : .97 + .015 * sin$10(3 * t);
		gate.scale.set((slit ? .36 : flat ? 1 : .79) * expand, expand, expand);
		gate.rotation.z = .026 * wx * sin$10(.74 * t) + .019 * wz;
		if (recipe.flickerGate) opacity(aperture, .86 + .13 * sin$10(t * 19));
	});
	pool(5);
}
function orb$1(ctx) {
	const { shape, tau, ease, wrap, push, child, opacity, plane, glint, pool, seal, suspension, core, swirl, recipe } = ctx;
	const dark = !!recipe.darkOrb, { eclipse = false } = shape;
	const assembly = child();
	const radius = eclipse ? 1.52 : dark ? 1.05 : recipe.wideOrb ? 1.45 : 1.04;
	const o = core(assembly, radius, {
		black: dark || recipe.eclipseCore ? 1 : 0,
		shield: recipe.fluidOrb ? 1 : 0
	});
	if (recipe.eyeOrb) {
		const gaze = child(assembly);
		const pupil = plane(1.43, `
        float s=atan(p.y,p.x+.0001);
        float iris=.4+.2*cos(s*44.+2.*tm)+.12*sin(s*65.)+.13*cos(16.*r);
        float slit=length(p*vec2(2.5,1.));
        float highlight=length(p-vec2(-.18,.27));
        col=mix(c0*.06,hue(iris+.24),smoothstep(.42,.48,slit));
        col+=c2*(1.-smoothstep(.07,.1,highlight));
        a=1.-smoothstep(.74,.88,r);
      `, gaze, 5);
		pupil.position.z = radius;
		push((t) => {
			gaze.rotation.set(-.31 + .12 * sin$10(t), .27 * sin$10(t * 1.6), .04 * cos$7(t));
		});
	}
	const halo = glint(assembly, 0, 0, 0, radius * 4.8);
	halo.renderOrder = 1;
	if (eclipse || dark) {
		const accretion = plane(radius * 3.8, `
        float k=atan(p.y,p.x+.00001);
        float turbulence=mist(8.*rot(r*4.+tm*.24)*p+vec2(.0,tm*.88));
        float w=sin(k*41.+tm*3.+r*7.+turbulence*6.)*.5+.5;
        float line=exp(-abs(r-.548)*26.);
        col=hue(line*.94+turbulence*.5);
        a=step(.48,r)*sat(line+pow(w,3.)*turbulence*.72+
            .18)* (1.-smoothstep(.57,.84+.16*turbulence,r));
      `, assembly, 1);
		accretion.rotation.x = -.31;
		if (dark && !eclipse) {
			const disk = child(assembly);
			disk.rotation.z = .28;
			swirl(disk, 1.7, 8, .13);
		}
	} else {
		swirl(assembly, radius * 1.41, recipe.swirlArms ?? 3, .88);
		const orbitRing = seal(assembly, radius * 3.2, false, -1);
		orbitRing.rotation.x = .42;
		suspension(assembly, 0, 120);
		const stars = recipe.orbitStars ? 5 : 2;
		for (let i = 0; i < stars; i++) {
			const s = child(assembly);
			core(s, .12 + i * .02);
			glint(s, 0, 0, 0, 1.3, .24);
			push((t) => {
				const a = t * (1.9 + .3 * (i % 2)) + i * tau / stars;
				s.position.set(1.69 * cos$7(a), .75 * sin$10(a * 2), 1.69 * sin$10(a));
			});
		}
	}
	push((t, wx, wz) => {
		assembly.position.set(.03 * wx * cos$7(.81 * t), 2.34 + .16 * sin$10(.7 * t + 1), .03 * wz * sin$10(.74 * t));
		o.rotation.y = .53 * t;
		assembly.rotation.z = .11 * sin$10(.4 * t);
		opacity(halo, .68 + .23 * sin$10(t * 2.7));
		assembly.scale.setScalar(1 + .033 * sin$10(t * 3));
		if (recipe.stoneOrb) {
			const k = wrap(t, 3.8, .4);
			assembly.position.set((k - .5) * 5.92, radius + .03, 0);
			assembly.rotation.z = -k * tau;
			assembly.scale.setScalar((recipe.growingOrb ? .44 + .86 * k : 1) * ease(k * 7) * (1 - ease((k - .85) * 7)));
		}
	});
	pool();
}
function shield(ctx) {
	const { tau, wrap, root, push, child, opacity, pool, seal, suspension, core, swirl, recipe } = ctx;
	const hex = !!recipe.hexShield;
	const disc = !!recipe.discShield, dome = !!recipe.domeShield;
	const holder = child(), copies = recipe.shieldCopies ?? 1;
	holder.position.y = dome ? .45 : 1.94;
	const r = copies > 1 ? 1.1 : dome ? 2.36 : 2.03;
	for (let i = 0; i < copies; i++) {
		const field = child(holder);
		core(field, r, {
			shield: 1,
			hex: hex ? 1 : 0
		});
		core(field, r * 1.045, {
			shield: 1,
			hex: hex ? 0 : 1
		});
		if (disc) {
			const ring = seal(field, r * 2, true);
			ring.rotation.x = 0;
			ring.position.set(0, 0, r + .01);
			field.scale.z = .16;
			const a = tau * i / copies;
			field.rotation.y = a;
			if (copies > 1) field.position.set(1.52 * sin$10(a), 0, 1.52 * cos$7(a));
		}
	}
	if (!disc) {
		swirl(holder, r * 1.03, 3, .68);
		suspension(holder, 1, 390);
	} else suspension(holder, 1, 160);
	if (recipe.clockIcon) icon(ctx, "clock");
	pool();
	const ring = seal(root, dome ? 4.95 : 3.64, false);
	push((t, wx, wz) => {
		const shift = wrap(t, 3, .16);
		const size = recipe.dismissShield ? pow$5(1 - shift, 1.6) + .02 : 1;
		holder.scale.setScalar(size);
		holder.rotation.y = copies > 1 ? .57 * t : 0;
		opacity(ring, .66 + .25 * sin$10(2 * t));
		ring.scale.setScalar(1 + .035 * sin$10(2.4 * t));
	});
}
function beam(ctx) {
	const { shape, density, mod, tau, hash, root, push, child, draw, opacity, glint, pool, waves, ribbons, pillar, recipe } = ctx;
	if (shape.laser) {
		const prism = !!recipe.prismLaser, n = prism ? 5 : 3;
		ribbons(n, 42, (i, u, t, wx, wz, set) => {
			const a = u * 12 - t * 8 + tau * i / n;
			const r = i === 0 ? 0 : prism ? (i - 2.5) * u : .25 * sin$10(PI$9 * u);
			set((u - .5) * 5.8, 2.1 + (u - .5) * .8 + (prism ? r : r * sin$10(a)) + .012 * wx * sin$10(9 * u + t), r * cos$7(a) * .5 + wz * .047 * sin$10(u * PI$9), (i === 0 ? .44 : .102) * (1 + .12 * sin$10(34 * u + 6 * t)), .95);
		});
		glint(root, -2.74, 1.72, 0, 3.7, 1);
		glint(root, 2.8, 2.5, 0, 2.8, .7);
		return;
	}
	const loot = !!recipe.lootBeam;
	if (!mod && recipe.sunbeamRays) {
		const rays = recipe.sunbeamRays;
		for (let j = 0; j < rays; ++j) {
			const sun = child(), tilt = .64 + (recipe.reverseRayTilt ? -.28 : .16) * hash(j);
			sun.position.set((j / (rays - 1) - .5) * 3.76, 0, hash(j + 5) * 2 - 1);
			const b = pillar(sun, .32 + hash(j + 8) * .67, 7.85, .49);
			push((t, wx, wz) => {
				sun.rotation.z = tilt + .026 * sin$10(t * .71 + j) + .011 * wx;
				sun.rotation.x = .021 * wz;
				opacity(b, .33 + .17 * sin$10(t * .73 + j));
			});
		}
		pool();
		return;
	}
	const n = !!recipe.multiBeam ? 6 : 1;
	for (let i = 0; i < n; ++i) {
		const c = child();
		if (i) c.position.set(1.9 * cos$7(i * tau / (n - 1)), 0, 1.9 * sin$10(i * tau / (n - 1)));
		pillar(c, i ? .46 : loot ? .39 : 1.1, 5.7, mod ? .67 : 1);
		if (!i && !mod) glint(c, 0, .33, 0, 3.8, .61);
	}
	pool(4.87);
	if (mod) return;
	if (loot) {
		const token = draw(new T.OctahedronGeometry(.27), `
        col=hue(.61+normalize(vn).x*.36+.12*sin(4.*tm));
      `, {
			parent: root,
			order: 5
		});
		token.scale.y = 1.36;
		token.material.depthWrite = true;
		push((t) => {
			token.rotation.y = t * 1.6;
			token.position.y = 1.03 + .16 * sin$10(2 * t);
		});
	}
	const m = 3 + Math.round(4 * density);
	ribbons(m, 42, (i, u, t, wx, wz, set) => {
		const a = t * (1.1 + hash(i) * .67) + i * tau / m + u * 5.2;
		const width = (loot ? .31 : 1) * (.51 + hash(i) * .72);
		set(width * cos$7(a) + wx * .022 * u, .04 + 5.25 * u, width * sin$10(a) + wz * .022 * u, .05 + .06 * hash(i + 1), sin$10(PI$9 * u) * .8);
	}, 1, 1);
	if (!loot) waves(2, 2.43);
}
function ritual(ctx) {
	const { shape, seed, density, mod, hash, root, detail, push, child, draw, filaments, opacity, glint, pool, seal, suspension, pillar, recipe } = ctx;
	if (!mod && recipe.coronetSigil) {
		coronet({
			draw,
			glint,
			pool,
			push,
			root,
			child,
			opacity,
			filaments,
			suspension,
			recipe
		});
		return;
	}
	const { heal = false, runes = false } = shape;
	const up = !mod && !!recipe.uprightSigil;
	const style = child();
	if (up) {
		style.rotation.x = 1.27;
		style.position.y = 2.24;
	}
	const emblem = recipe.sigilEmblem ?? "";
	const glyph = seal(style, mod ? 4.36 : 4.7, !emblem && (runes || heal), 1, recipe.runeGrow ? 3.7 : 0);
	if (mod) return;
	if (emblem) icon(ctx, emblem);
	if (runes || heal) inscription({
		draw,
		parent: style,
		recipe,
		hash,
		heal,
		up
	});
	suspension(root, 0, 350);
	pool(5.36);
	if (up) {
		glint(style, 0, 0, 0, 3.44, .37);
		const g = seal(style, recipe.wideInnerSeal ? 3.7 : 2.85, false, -1);
		g.position.y = .23;
		push((t, wx, wz) => {
			style.rotation.z = wx * .018;
			style.position.y = 2.28 + .11 * cos$7(t * 1.9) + wz * .011;
		});
	}
	if (!up) {
		pillar(root, 1.84, 3.8, .37);
		const m = Math.max(2, Math.round((runes ? 3 : 6) * density));
		const down = !!recipe.descendingSigil;
		const profile = runes ? 0 : heal ? 1 : seed % 4 + 2;
		filaments({
			parent: root,
			count: m,
			path: `
          vec4 evaluatePath(float t,float v,out float light) {
            float phase=fract(strand.x+t*(.24+.17*strand.w));
            float height=descending>.5?1.-phase:phase;
            float theta=TAU_*strand.x+t*1.28-v*3.64;
            float r=1.16+.47*strand.z+.17*sin(t+v*6.);
            float h=.13+3.69*height-.75*(v-.5)*(1.-2.*descending);
            if(profile>1.5 && profile<2.5){
              r*=.7+.35*bell(v);h=.21+3.61*v;
              theta+=2.72*sin(phase*TAU_);
            }else if(profile>2.5 && profile<3.5){
              r+=.33*sin(v*4.7+strand.y+t);
              h=.23+3.63*bell(v)*(.53+.47*strand.z);
            }else if(profile>3.5 && profile<4.5){
              h=.14+4.*v;
              r*=.57+.56*bell(1.-v);
              theta=TAU_*strand.x+t*.62+1.57*bell(v);
            }else if(profile>4.5){
              h=.39+1.73*bell(v)+1.2*phase;
              r+=.37*sin(v*6.+t);
              theta+=3.8*phase;
            }
            vec3 loc=vec3(r*cos(theta),h,r*sin(theta));
            loc.xz+=.033*wind*h;
            float width=(.083+.098*strand.w)*bell(v);
            light=.79*bell(phase)*smoothstep(.0,.21,h);
            return vec4(loc,width);
          }`,
			data: (i) => [
				i / m,
				hash(127 + i),
				hash(83 + i),
				hash(113 + i)
			],
			specs: {
				descending: +down,
				profile
			},
			knots: 56,
			spray: detail ? 137 : 0,
			age: .72,
			speed: .51
		});
	}
	push((t) => {
		glyph.scale.setScalar(.97 + .026 * sin$10(t * 1.7));
	});
}
function icon(ctx, name) {
	const { root, cinematic, push, plane, glint } = ctx;
	const code = {
		skull: `
        vec2 q=vec2(abs(p.x),p.y);
        float face=max(length((q-vec2(.0,.17))*vec2(1.,1.09))-.77,-q.y-.41);
        float jaw=max(q.x-.46,abs(q.y+.5)-.28);
        float teeth=max(q.y+.59,abs(fract(q.x*4.+.55)-.5)-.07);
        float hole=length(rot(.4)*(q-vec2(.32,.08))*vec2(.87,1.1))-.19;
        float nose=q.x+abs(q.y+.27)*.62-.104;
        float empty=min(teeth,min(hole,nose));
        float d=min(face,jaw);
        col=mix(c0*.18,hue(.73+.19*q.y),smoothstep(-.02,.0,empty));
        col=mix(c0*.38,col,1.-smoothstep(-.03,.0,d));
        a=1.-smoothstep(.032,.048,d);
      `,
		heart: `
        vec2 q=p*1.16;
        float d=length(vec2(q.x,q.y+.24-.72*sqrt(abs(q.x))))-.84;
        col=hue(.37-d*.83+.17*q.y);
        a=1.-smoothstep(-.01,.01,d);
      `,
		clock: `
        float ang=atan(p.x,p.y+.00001);
        float speed=1.+.25*variation;
        float longHand=max(abs((rot(tm*speed)*p).x)-.023,abs((rot(tm*speed)*p).y-.31)-.32);
        float shortHand=max(abs((rot(.144*tm*speed+2.)*p).x)-.04,abs((rot(.144*tm*speed+2.)*p).y-.23)-.23);
        float ticks=ink(fract(ang*12./tau+.5)-.5,.043)*step(.69,r)*step(r,.81);
        float lines=ink(r-.89,.018)+ticks+1.-smoothstep(-.005,.008,min(shortHand,longHand));
        col=hue(.09+.79*lines);a=lines+.41*step(r,.92);
      `,
		mark: `
        float circle=ink(r-.7,.04)+ink(r-.18,.032);
        float mark=step(.49,r)*step(r,.97)*ink(min(abs(p.x),abs(p.y)),.0625);
        a=sat(circle+mark)+.28*step(r,.68);col=hue(.12+.86*(circle+mark));
      `,
		shield: `
        vec2 q=vec2(abs(p.x),p.y);
        float s=max(max(q.x-.66,q.y-.85+.39*q.x),-q.y-.85+.84*q.x*q.x);
        float seam=abs(p.x-.12*sin(7.*p.y));
        col=mix(hue(.64+.17*s+.22*p.y),c2,ink(s+.13,.038));
        a=step(s,.0)*smoothstep(.018,.05,seam);
      `,
		cross: `
        float d=min(max(abs(p.x)-.13,abs(p.y)-.91),max(abs(p.y-.18)-.14,abs(p.x)-.67));
        col=hue(.7-.26*d+.16*sin(4.*tm));
        a=1.-smoothstep(.0,.019,d);
      `
	}[name];
	const item = plane(name === "clock" ? 3.74 : 2.63, cinematic ? code + `
      float erosion=vapor(uv0*19.+vec2(tm*.24,1.));
      float detail=vein(p*8.+erosion,28.);
      a*=.61*erosion+.31*detail+.28;
      col=mix(col,plasma(.71+detail*.32),.58*detail)*(.27+.84*erosion+.22*detail);
    ` : code, root, 6);
	item.rotation.x = -.31;
	push((t, wx, wz) => {
		item.position.set(wx * .025, 2.24 + .095 * sin$10(t * 2.7), .24 + wz * .032);
		item.scale.setScalar(name === "heart" ? 1 + .19 * pow$5(.5 + .5 * sin$10(6.7 * t), 6) : 1 + .02 * sin$10(t * 2.3));
	});
	if (name === "heart") glint(root, 0, 2.24, 0, 4, .27);
}
function wings(ctx) {
	const { hash, root, detail, push, draw, filaments, glint, pool, seal, ribbons, recipe } = ctx;
	const phoenix = recipe.wingStyle === "phoenix";
	spanFeathers({
		recipe,
		draw,
		root,
		detail,
		hash,
		filaments
	});
	if (phoenix) ribbons(7, 28, (i, f, t, wx, wz, set) => {
		const a = t * 3.8 + i * 1.81 + f * 5.2;
		set((i - 3) * .33 * f + wx * .1 * f, 2.38 - 2.27 * f, .33 * sin$10(a) * f + wz * .21 * f, .19 * sin$10(PI$9 * f));
	}, 1, 1);
	if (recipe.wingStyle !== "boots") {
		glint(root, 0, 2.18, 0, 4.32, .42);
		const crown = seal(root, 1.56, false);
		push((t) => {
			crown.position.y = 3.12 + .09 * sin$10(2.4 * t);
		});
	}
	pool();
}
function shock(ctx) {
	stellarShock(ctx);
	if (ctx.recipe.clockIcon) icon(ctx, "clock");
}
//#endregion
//#region src/effects/classic/trajectories.js
const slashPath = `
  vec4 evaluatePath(float t,float u,out float light) {
    float q=t/period;
    float phase=q-strand.y+.271;
    if(looping>.5)phase=fract(phase);
    float v=strand.z;
    float history=unit(u*(.97+.16*strand.w)+.024*v);
    float sweep=smoothstep(.0,.56,phase);
    float retention=fade(phase,.035,.23,.54,1.08);
    float cut=(-.82+sweep*1.68-history*.91)*PI_;
    float side=sin(v*4.8+.088)*.11*v;
    float orbit=2.58+side-.088*v;
    float offset=sin(u*PI_)*(.074+.036*v);
    float along=sin(cut)*orbit;
    float z=cos(cut)*orbit;
    float raise=side+heightStep*strand.x;
    float angle=strand.x;
    if(thrust>.5){
      along=6.28*(sweep-.5)-u*2.83;
      raise+=.09*sin(u*6.);
      z=.49*sin(t*5.+u);
    }
    if(whip>.5){
      along=(sweep-.49)*2.1+2.67-5.73*u;
      z=.67*sin(u*10.-t*5.);
      raise+=1.17*sin(u*8.15-t*6.6)*sin(2.84*u);
    }
    if(storm>.5){
      along=(sweep-.49)*3.3+2.9-5.8*u;
      z=1.2+1.6*strand.w+sin(u*PI_)*.55;
      raise+=sin(angle*22.)*.93;
    }
    // A convex wave front receding in depth after the primary cut.
    if(crescent>.5){
      float a=(.5-u)*2.73;
      along=sin(a)*2.36;
      raise+=cos(a)*2.53-1.6;
      z=3.-5.4*smoothstep(.32,1.,phase);
    }
    if(claws>.5)raise+=(loomId.x-1.)*.47;
    float x=along*cos(angle)-raise*sin(angle);
    float y=along*sin(angle)+raise*cos(angle);
    if(loopArc>.5){
      x=along;
      y=.27*sin(cut*2.)+side;
    }
    float soften=history*history;
    vec3 loc=vec3(x,y,z);
    loc.y+=offset*sin(6.7*u+v*1.77+t*7.)+.06*wind.y*soften;
    loc.xz+=.066*wind*soften;
    float dilation=unit(sin(PI_*u));
    float size=v<.5?.6:(.056+.029*strand.w);
    float d=size*thickness*pow(dilation,.67)*(.53+.81*retention);
    float develop=smoothstep(.04,.19,phase-u*.087);
    float pulse=exp(-abs((phase-.36)-u*.25)*8.);
    light=(v<.5?1.:.63)*retention*develop*(.83+.31*pulse);
    return vec4(loc,d);
  }
`;
const flightPath = `
  vec4 evaluatePath(float t,float u,out float light){
    float p=t/period;
    float clock=p+.47+strand.x;
    if(recycle>.5)clock=fract(clock);
    else if(rebound>.5){
      clock=p<.19666667?p/.59:p<.86333333?.33333333+(p-.19666667)*.5:.66666667+(p-.86333333)/.41;
    }else{
      float r=unit(p/contact);
      clock=(r*.82+.18*r*r)*distanceAtHit+max(p-contact,0.)*1.3;
    }
    float f=clock-u*tailLife;
    float h=sin(PI_*f)*strand.y;
    if(rebound>.5)h=abs(sin(1.5*TAU_*f))*(2.99-.89*f)-.9;
    vec3 pos=vec3((f-.5)*6.92,1.31+strand.z+h+.018*wind.x*f,.41*sin(TAU_*f)+wind.y*f*.11+strand.z*.55);
    if(gravity>.5)pos=vec3(strand.z+(f-.9)*lean+wind.x*f*.091,
      strand.y*(1.-f),wind.y*f*.105+strand.w);
    if(circle>.5)pos=vec3(strand.z,strand.y*(1.-f),strand.w);
    float braid=loomId.x;
    float w=loomId.y;
    if(shaft>.5 && gravity<.5){
      // An arrow's laminar core follows its shaft. Turbulence develops
      // behind the nock, leaving the fletching and engraved tip readable.
      float tip=sin(PI_*clock)*strand.y;
      float slope=PI_*cos(PI_*clock)*strand.y;
      float taper=1.-smoothstep(.19,.42,u*tailLife);
      pos.y=mix(pos.y,1.31+strand.z+tip+(f-clock)*slope+.018*wind.x*clock,taper);
      pos.z=mix(pos.z,.41*sin(TAU_*clock)+(f-clock)*.41*TAU_*cos(TAU_*clock)+wind.y*clock*.11+strand.z*.55,taper);
    }
    float phi=6.28*loomId.z+t*5.-u*10.+sin(3.8*u+w*8.+t);
    float twist=braid<.5?0.:tipSize*(.27+.54*w)*bell(u)*(.58+.33*sin(8.*u+3.*t+w));
    if(shaft>.5)twist*=.027+.53*smoothstep(.22,.39,clock-f);
    pos+=vec3(gravity,1.-gravity,0.)*twist*sin(phi)+vec3(0.,0.,twist*cos(phi));
    pos.xz+=.057*wind*u*u;
    float width=tipSize*(braid<.5?bodyWidth:.066+.063*w)*(1.-u*.98);
    float shape=smoothstep(.0,.11,f)*(1.-smoothstep(.85,1.,f));
    if(recycle>.5)shape*=1.-smoothstep(.86,1.,clock);
    if(recycle<.5 && rebound<.5)shape*=1.-smoothstep(contact,contact+.31,p);
    if(recycle<.5)shape*=step(.0,p);
    light=shape*(braid<.5?.96:.61)*smoothstep(.0,.06,u);
    if(shaft>.5)light*=.11+.69*smoothstep(.19,.32,clock-f);

    return vec4(pos,width);
  }
`;
const streamPath = `
  vec4 evaluatePath(float t,float u,out float light){
    float speed=.61+strand.y*.43;
    float orbit=strand.x+t*speed*2.3+u*(8.1+strand.w);
    float k=1.37*bell(u)*arched;
    float amp=(strand.z<.5?.41:1.);
    float curl=turb*amp*(.4*sin(orbit)+.14*sin(orbit*2.+t));
    float path=reversePath>.5?1.-u:u;
    vec3 p=vec3((path-.5)*6.45,1.97+k+.56*sin(u*5.74+t*.73)+curl,
      cos(orbit)*.49*amp+.64*cos(PI_*u+t*.66));
    p.xz+=wind*(.11*u*u);
    if(grounded>.5){
      p=vec3(.69*cos(u*5.74+t*.39)+cos(orbit)*.49,
        .38+.24*sin(orbit),6.78*(u-.5)+wind.y*.09*u);
      p.x+=.029*wind.x*u;
    }
    float pulse=fract(t*speed*.89+strand.w*.5);
    float moving=exp(-abs(pulse-path)*14.);
    float glow=.52+.19*sin(8.*u-3.*t+strand.x)+.45*moving;
    if(looping<.5){
      float front=t/period;
      glow*=fade(front-u*.39,-.06,.08,.51,.73);
    }
    light=glow;
    return vec4(p,bell(u)*(strand.z<.5?.59:.08+.05*strand.y)*(.74+.71*moving));
  }
`;
//#endregion
//#region src/effects/classic/munition.js
function fletchedArrow(draw, parent, recipe, detail) {
	const pos = [], uv = [], indices = [];
	const { PI, cos, sin } = Math;
	const bolt = !!recipe.crossbowBolt;
	const n = detail ? 16 : 9;
	const heavy = !!recipe.heavyShaft;
	const gauge = heavy ? 1.31 : recipe.slenderShaft ? .66 : 1;
	const shaft = bolt ? .81 : heavy ? 1.11 : 1;
	function section(rows, sides, material, ellipse = 1) {
		const base = pos.length / 3;
		rows.forEach(([x, r, t], j) => {
			for (let i = 0; i < sides; i++) {
				const angle = i * 2 * PI / sides;
				const k = base + j * sides + i, next = base + j * sides + (i + 1) % sides;
				pos.push(x < -.06 ? x * shaft : x, r * gauge * cos(angle), r * gauge * ellipse * sin(angle));
				uv.push(material, t);
				if (j) indices.push(k - sides, next - sides, k, k, next - sides, next);
			}
		});
	}
	section([
		[
			-2.15,
			.011,
			.1
		],
		[
			-2.12,
			.059,
			.7
		],
		[
			-2.02,
			.049,
			.4
		],
		[
			-1.98,
			.039,
			.2
		],
		[
			-.07,
			.041,
			.3
		],
		[
			.011,
			.036,
			.6
		]
	], n, 0);
	[
		-2.04,
		-1.47,
		-1.41,
		-.41,
		-.35,
		-.28,
		-.22
	].forEach((x, i) => {
		const w = i === 0 ? .077 : .055;
		section([
			[
				x - .021,
				w * .67,
				0
			],
			[
				x - .017,
				w,
				1
			],
			[
				x + .017,
				w,
				1
			],
			[
				x + .021,
				w * .67,
				0
			]
		], n, 1);
	});
	section([
		[
			-.17,
			.04,
			0
		],
		[
			-.095,
			.072,
			.16
		],
		[
			-.038,
			.082,
			.56
		],
		[
			.397,
			.006,
			1
		]
	], n, 2);
	section([
		[
			bolt ? -.107 : -.193,
			.012,
			.63
		],
		[
			-.144,
			.058,
			.69
		],
		[
			-.018,
			.179,
			.86
		],
		[
			.063,
			.161,
			.76
		],
		[
			.198,
			.113,
			.9
		],
		[
			.414,
			.003,
			1
		]
	], 8, 2, .37);
	for (let i = 0; i < 3; i++) {
		const steps = detail ? 15 : 6;
		const base = pos.length / 3;
		for (let j = 0; j <= steps; j++) {
			const v = j / steps, x = -2.103 + .618 * v, angle = i * PI * 2 / 3 - .54 * v;
			const crest = .36 + .63 * sin(v ** .75 * PI), tail = 1 - v ** 4;
			const rib = .043 + .079 * crest * tail, edge = .043 + .158 * crest * tail;
			const c = cos(angle), s = sin(angle);
			pos.push(x * shaft, .043 * c, .043 * s, x * shaft, rib * cos(angle + .17), rib * sin(angle + .17), x * shaft, edge * c, edge * s);
			uv.push(3, v, 3.5, v, 4, v);
			if (j) {
				const k = base + j * 3;
				indices.push(k, k - 2, k + 1, k, k - 3, k - 2, k + 1, k - 1, k + 2, k + 1, k - 2, k - 1);
			}
		}
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	const item = draw(geo, `
    vec3 n=normalize(vn);
    vec3 view=normalize(ve);
    n*=sign(dot(view,n));
    float face=sat(dot(n,normalize(vec3(-.29,.83,.57))));
    float rim=1.-sat(dot(n,view));
    vec3 reflection=reflect(-view,n);
    float ridge=pow(sat(1.-abs(reflection.y-.35)*.8),6.);
    float edge=pow(rim,2.);
    float grain=noise2d(vp.xy*vec2(12.,185.));
    float hot=pow(sat(1.-abs(vp.x-.1*sin(tm*8.))),14.);
    if(uv0.x<.5){
      col=mix(vec3(.015,.007,.004),c0,.44+.29*grain)*(.46+.41*face);
      col+=c2*(.11*ridge+.13*edge);
    }else if(uv0.x<2.5){
      float bright=.19+.36*face+ridge*.54+edge*.51+pow(uv0.y,7.);
      float line=ink(abs(vp.y)-.07+.17*vp.x,.009);
      col=mix(.14*c0,.66*c1,bright)+c2*(.23*hot+line*.51+.19*ridge+.55*edge);
    }else{
      float w=uv0.x-3.;
      float barbs=ink(fract(uv0.y*19.-w*2.9)-.5,.056);
      float stripe=ink(uv0.y-.32,.047);
      col=mix(c0*.47,c2,.48*stripe+.17*barbs+.34*w);
      col+=c2*(pow(w,8.)+.31*ridge);
      a=(1.-smoothstep(.88,1.,w))*(.78+.22*barbs);
    }
  `, {
		parent,
		order: 5
	});
	item.material.depthWrite = true;
	return item;
}
function forgedWeapon(draw, parent, recipe, detail, hammer = false) {
	const vertices = [], uv = [], indices = [];
	const { PI, abs, sin, cos, sign } = Math;
	const dagger = !!recipe.daggerBlade;
	const polished = detail ? 16 : 10;
	function profile(rows, material, n = polished, power = 1, across = false) {
		const base = vertices.length / 3;
		rows.forEach(([s, width, rise, offset = 0, bow = 0], j) => {
			for (let i = 0; i < n; i++) {
				const angle = (i + .5) * 2 * PI / n;
				const norm = (x) => sign(x) * abs(x) ** power;
				const x = s;
				const y = offset + width * norm(cos(angle)) + bow * sin(angle) ** 2;
				const z = rise * norm(sin(angle));
				if (across) vertices.push(y, x, z);
				else vertices.push(x, y, z);
				uv.push(material, j / (rows.length - 1));
				if (j) {
					const k = base + j * n + i, l = base + j * n + (i + 1) % n;
					indices.push(k - n, l - n, k, k, l - n, l);
				}
			}
		});
	}
	profile([
		[
			-2.49,
			.004,
			.004
		],
		[
			-2.37,
			.142,
			.133
		],
		[
			-2.28,
			.116,
			.104
		],
		[
			-2.23,
			.071,
			.068
		],
		[
			-1.71,
			.078,
			.073
		],
		[
			-1.59,
			.099,
			.085
		]
	], 0);
	const ferrule = (x, r, w) => profile([
		[
			x - w,
			r * .71,
			r * .71
		],
		[
			x - w * .72,
			r,
			r
		],
		[
			x + w * .72,
			r,
			r
		],
		[
			x + w,
			r * .71,
			r * .71
		]
	], 1);
	ferrule(-2.39, .133, .022);
	ferrule(-2.24, .098, .039);
	ferrule(-1.86, .104, .047);
	for (let i = 0; i < 6; i++) ferrule(-2.19 + i * .054, .084, .013);
	if (hammer) {
		profile([
			[
				-1.71,
				.081,
				.081
			],
			[
				-.83,
				.112,
				.112
			],
			[
				-.57,
				.196,
				.181
			],
			[
				-.39,
				.08,
				.08
			]
		], 0);
		for (let i = 0; i < 4; i++) ferrule(-1.68 + .21 * i, .116, .031);
		const head = (rows, material) => profile(rows.map(([k, a, b]) => [
			k,
			a,
			b,
			-.31
		]), material, polished, .38, true);
		head([
			[
				-1.12,
				.31,
				.32
			],
			[
				-1.06,
				.39,
				.39
			],
			[
				-.86,
				.37,
				.37
			],
			[
				-.67,
				.31,
				.31
			],
			[
				-.44,
				.34,
				.34
			],
			[
				-.33,
				.39,
				.36
			],
			[
				.33,
				.39,
				.36
			],
			[
				.44,
				.34,
				.34
			],
			[
				.67,
				.31,
				.31
			],
			[
				.86,
				.37,
				.37
			],
			[
				1.06,
				.39,
				.39
			],
			[
				1.12,
				.31,
				.32
			]
		], 4);
		for (const dir of [-1, 1]) {
			const strip = (y, r, material, w = .039) => head([
				[
					dir * (y - w),
					r * .91,
					r * .91
				],
				[
					dir * (y - .63 * w),
					r,
					r
				],
				[
					dir * (y + .63 * w),
					r,
					r
				],
				[
					dir * (y + w),
					r * .91,
					r * .91
				]
			], material);
			strip(.49, .389, 1, .072);
			strip(.61, .359, 1);
			strip(.79, .398, 1, .072);
			strip(.98, .409, 1, .037);
			head([
				[
					dir * 1.04,
					.39,
					.39
				],
				[
					dir * 1.08,
					.44,
					.44
				],
				[
					dir * 1.16,
					.44,
					.44
				],
				[
					dir * 1.21,
					.39,
					.39
				],
				[
					dir * 1.213,
					.004,
					.004
				]
			], 2);
		}
		profile([
			[
				-.78,
				.036,
				.038
			],
			[
				-.53,
				.29,
				.45
			],
			[
				-.32,
				.42,
				.49
			],
			[
				-.11,
				.29,
				.45
			],
			[
				.17,
				.036,
				.038
			]
		], 1, polished, .72);
		profile([
			[
				-.57,
				.007,
				.32
			],
			[
				-.29,
				.29,
				.63
			],
			[
				-.02,
				.007,
				.32
			]
		], 3, 8);
	} else {
		const tip = dagger ? -.22 : .37;
		profile([
			[
				-1.73,
				.09,
				.04
			],
			[
				-1.58,
				.229,
				.079
			],
			[
				-1.39,
				.261,
				.086
			],
			[
				-1.22,
				.177,
				.081
			],
			[
				-1.06,
				.181,
				.079
			],
			[
				-.59,
				.161,
				.064
			],
			[
				-.36,
				.138,
				.059
			],
			[
				tip - .09,
				.041,
				.016
			],
			[
				tip,
				.004,
				.004
			]
		], 2, 12, .73);
		profile([
			[
				-1.62,
				.054,
				.072
			],
			[
				-1.39,
				.086,
				.092
			],
			[
				-1.16,
				.046,
				.09
			],
			[
				-.47,
				.026,
				.067
			],
			[
				tip - .14,
				.001,
				.018
			]
		], 4, 8, .78);
		for (const side of [-1, 1]) {
			const span = dagger ? .67 : 1;
			const sweep = (rows, material) => profile(rows.map(([d, w, h, x]) => [
				side * d * span,
				w,
				h,
				x
			]), material, detail ? 12 : 8, .74, true);
			sweep([
				[
					0,
					.151,
					.137,
					-1.62
				],
				[
					.14,
					.136,
					.11,
					-1.63
				],
				[
					.28,
					.084,
					.08,
					-1.68
				],
				[
					.39,
					.063,
					.071,
					-1.691
				],
				[
					.52,
					.083,
					.061,
					-1.638
				],
				[
					.64,
					.071,
					.051,
					-1.54
				],
				[
					.735,
					.051,
					.035,
					-1.43
				],
				[
					.823,
					.003,
					.003,
					-1.34
				]
			], 1);
			sweep([
				[
					.11,
					.103,
					.057,
					-1.61
				],
				[
					.23,
					.058,
					.068,
					-1.57
				],
				[
					.31,
					.044,
					.058,
					-1.49
				],
				[
					.38,
					.023,
					.042,
					-1.42
				],
				[
					.43,
					.004,
					.01,
					-1.27
				]
			], 2);
			sweep([
				[
					.43,
					.064,
					.068,
					-1.68
				],
				[
					.46,
					.079,
					.089,
					-1.67
				],
				[
					.51,
					.086,
					.069,
					-1.65
				]
			], 3);
		}
		profile([
			[
				-1.93,
				.017,
				.041
			],
			[
				-1.77,
				.165,
				.161
			],
			[
				-1.65,
				.228,
				.186
			],
			[
				-1.55,
				.18,
				.179
			],
			[
				-1.39,
				.096,
				.112
			],
			[
				-1.21,
				.003,
				.074
			]
		], 1, 12);
		profile([
			[
				-1.82,
				.017,
				.08
			],
			[
				-1.64,
				.118,
				.24
			],
			[
				-1.44,
				.015,
				.085
			]
		], 3, 8);
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
	geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	const item = draw(geo, `
    vec3 n=normalize(vn);
    vec3 view=normalize(ve);
    n*=sign(dot(view,n));
    float face=sat(dot(n,normalize(vec3(-.43,.71,.67))));
    float rim=1.-sat(dot(n,view));
    vec3 env=reflect(-view,n);
    float ridge=pow(sat(1.-abs(env.y-.48)*.74),5.);
    float streak=pow(sat(.5+.5*cos(vp.x*4.12-tm*5.+vp.y*1.67)),12.);
    float grain=noise2d(vp.xy*vec2(8.,126.));
    float metal=.17+.47*face+.41*ridge+.19*grain;
    float bevel=pow(rim,2.1)*(.73+.24*grain);
    float shine=.19*streak+.51*bevel+.39*ridge;
    vec3 steel=mix(vec3(.019,.024,.037),c1,.42)*metal+c2*shine;
    if(uv0.x<.5){
      float leather=.21*ink(fract(vp.x*19.+vp.y*2.)-.5,.094);
      col=mix(vec3(.013,.007,.004),c0,.23+.24*grain)*metal+c2*(.12*shine+leather);
    }else if(uv0.x<1.5){
      col=mix(c1,vec3(.69,.46,.17),.33)*metal*.79+c2*(shine+.17);
    }else if(uv0.x<2.5){
      float distanceToEdge=abs(vp.y)-(.17-.044*(vp.x+1.));
      float line=ink(distanceToEdge,.014)*smoothstep(-1.35,-1.21,vp.x);
      float tip=pow(uv0.y,9.);
      col=steel+c2*(.51*line+.39*tip+.24*streak);
    }else if(uv0.x<3.5){
      float flare=pow(sat(.5+.5*cos(tm*3.1)),3.);
      col=mix(c0,c2,.41+.49*ridge)*(.97+face+1.56*flare);
    }else{
      float w=abs(fract(vp.x*7.+.5)-.5);
      float detail=ink(.21*w+abs(vp.y)-.039,.014);
      float glint=pow(.5+.5*sin(vp.x*6.-tm*5.),3.);
      col=steel*.33+c2*detail*(.28+1.17*glint);
    }
  `, {
		parent,
		order: 5
	});
	item.material.depthWrite = true;
	return item;
}
//#endregion
//#region src/effects/classic/magicTrails.js
const { sin: sin$9, cos: cos$6, pow: pow$4, PI: PI$8, abs: abs$2, max: max$6, sqrt: sqrt$2 } = Math;
function fractures(ctx) {
	const { shape, colors, seed, density, mod, tau, hash, ease, wrap, root, cinematic, detail, push, child, opacity, plane, glint, waves, ribbons, suspension, recipe } = ctx;
	const { quake = false } = shape, vertical = !!recipe.verticalCrack;
	const g = child();
	if (vertical) {
		g.rotation.x = PI$8 * .41;
		g.position.y = 2.36;
	}
	const n = recipe.twinCrack ? 2 : 5 + seed % 4;
	ribbons(2 * n, 14, (i, u, t, wx, wz, set, j) => {
		const branch = i >= n, s = i % n;
		const cycle = wrap(t, 3.66, .25), f = ease(cycle * 4);
		const a = s * tau / n + .5 * hash(s + 7), r = branch ? .43 + .57 * u : u;
		const split = branch ? .57 * u : 0;
		const twirl = (hash((branch && j ? i : s) * 65 + ((branch ? 6 : 0) + j)) - .5) * .55 * sin$9(r * PI$8);
		const d = (1.72 + .65 * hash(s)) * r;
		const thickness = (1 - r) * (.088 + .065 * hash(i)) * (branch ? .65 : 1);
		set(d * cos$6(a + split + twirl), .041 + .01 * sin$9(t + 2 * s), d * sin$9(a + split + twirl), thickness, ease((f - r) * 9) * (1 - ease((cycle - .8) * 5)));
	}, 1, 2, g);
	if (cinematic) {
		const nicks = plane(5.73, `
        float open=smoothstep(.07,.38,fract(tm/3.66+.25));
        float keep=1.-smoothstep(.84,1.,fract(tm/3.66+.25));
        float m=vapor(p*9.+variation);
        float split=vein(p*6.2+1.25*m,45.);
        float rough=vein(p*17.+.5*m,57.);
        float grains=noise2d(p*129.);
        float fault=(split+.47*rough)*smoothstep(.21,.56,m);
        a=(fault+.29*m)*keep*(1.-smoothstep(.022,.94*open+.06,r));
        col=mix(vec3(.01,.008,.006),plasma(.35+.37*m+grains*.26),max(.01,fault));
      `, g, 1);
		nicks.rotation.x = -PI$8 / 2;
		nicks.position.y = .02;
		if (!mod) suspension(g, 0, 175);
	} else if (!mod) suspension(g, 0, 90);
	const spark = glint(g, 0, .14, 0, 2.8, .7);
	push((t) => {
		opacity(spark, .35 + .55 * ease(wrap(t, 3.66, .25) * 4) * (1 - ease((wrap(t, 3.66, .25) - .72) * 4)));
	});
	if (!mod && !vertical && quake) waves(2, 2.48, 2.36);
	if (quake) {
		const n = Math.max(9, Math.round((cinematic ? 115 : 40) * density)), geo = new T.DodecahedronGeometry(1, cinematic && detail ? 1 : 0);
		if (cinematic) {
			const attr = geo.attributes.position;
			for (let i = 0; i < attr.count; i++) {
				const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
				const warp = .86 + .19 * sin$9(7.31 * x - 4.3 * y + 6.84 * z);
				attr.setXYZ(i, x * warp, y * warp, z * warp);
			}
			geo.computeVertexNormals();
		}
		const rocks = new T.InstancedMesh(geo, new T.MeshStandardMaterial({
			color: colors[0],
			flatShading: true,
			roughness: .83
		}), n);
		const dummy = new T.Object3D();
		for (let i = 0; i < n; ++i) rocks.setColorAt(i, new T.Color(colors[0]).lerp(new T.Color(colors[2]), hash(i) * .5));
		rocks.material.color.set(16777215);
		rocks.frustumCulled = false;
		root.add(rocks);
		push((t, wx, wz) => {
			for (let i = 0; i < n; ++i) {
				const a = tau * i / n + t * .06, r = .51 + hash(i) * 1.52, f = wrap(t, 1.73, hash(i + 22)), h = 4 * f * (1 - f);
				const s = cinematic ? .019 + .38 * pow$4(hash(i + 4), 4) : .11 + .29 * hash(i + 4);
				dummy.position.set(r * cos$6(a) + wx * .029 * h, h * (1.22 + 1.94 * hash(i + 5)) - .31, r * sin$9(a) + wz * .029 * h);
				dummy.rotation.set(i + t, f * 3, 2 * t + i);
				dummy.scale.set(s * .8, s, s * .86);
				dummy.updateMatrix();
				rocks.setMatrixAt(i, dummy.matrix);
			}
			rocks.instanceMatrix.needsUpdate = true;
		});
	}
}
function lightning(ctx) {
	const { turbulence, mod, tau, hash, root, detail, opacity, glint, waves, ribbons, recipe } = ctx;
	const horizontal = !!recipe.horizontalLightning, ground = !!recipe.groundLightning;
	const n = mod ? 1 : recipe.quadLightning ? 4 : 2;
	const main = n * (mod ? 3 : 6), stride = detail ? 32 : 16, knots = stride + 1;
	const points = new Float32Array(n * knots * 3);
	const trunkOffset = new Float64Array(n * knots * 2);
	const origins = new Uint16Array(main * knots), branchData = new Float64Array(main * knots * 5);
	const zig = (a, k, t) => hash(a * 169 + k * 253 + t * 31) - .5;
	const shock = glint(root, horizontal ? 2.36 : 0, ground ? .14 : horizontal ? 2.06 : .31, 0, 3.8, .78);
	let lastTime, lastX, lastZ, lastStep;
	function discharge(step) {
		opacity(shock, .36 + .56 * hash(step + 8));
		for (let i = 0; i < main; i++) {
			const trunk = i % n, branch = i >= n, seed = hash(i + step);
			const first = trunk * knots, origin = 2 + Math.floor(seed * (stride - 5));
			const angle = i * 2.7 + step, c = cos$6(angle), s = sin$9(angle);
			for (let j = 0; j < knots; j++) {
				const f = j / stride, arc = sin$9(PI$8 * f), index = i * knots + j;
				if (!branch) {
					const weight = arc * turbulence;
					trunkOffset[index * 2] = (zig(i, j, step) * .83 + .44 * sin$9(9 * f + step + i)) * weight;
					trunkOffset[index * 2 + 1] = (zig(i + 2, j, step) * .94 + .34 * cos$6(9 * f + step + i)) * weight;
				}
				origins[index] = (first + (branch ? origin : j)) * 3;
				const k = branch ? f * (.65 + 1.36 * seed) : 0, offset = index * 5;
				branchData[offset] = c * k + (branch ? .5 * zig(i, j, step) * turbulence * arc : 0);
				branchData[offset + 1] = ground ? 0 : k * .66;
				branchData[offset + 2] = s * k + (branch ? .7 * zig(i + 8, j, step) * turbulence * arc : 0);
				branchData[offset + 3] = (branch ? .073 * (1 - f) : trunk === 0 ? .207 : .126) * (.88 + .43 * hash(j + step + 2));
				branchData[offset + 4] = (.58 + .39 * seed) * (branch ? 1 - f * .65 : 1);
			}
		}
	}
	function prepare(t, wx, wz) {
		if (t === lastTime && wx === lastX && wz === lastZ) return;
		const step = Math.floor(t * 7), changed = step !== lastStep;
		if (changed) discharge(step);
		lastStep = step;
		lastTime = t;
		lastX = wx;
		lastZ = wz;
		for (let i = 0, v = 0, k = 0; i < n; ++i) {
			const phi = tau * i / n + sin$9(t * .72), c = cos$6(phi), s = sin$9(phi);
			for (let j = 0; j < knots; ++j) {
				const f = j / stride, dx = trunkOffset[k++], dz = trunkOffset[k++];
				const spread = (i === 0 ? 0 : 1.55) * (recipe.evenLightningSpread ? 1 : f);
				points[v++] = horizontal ? 5.4 * (f - .5) : dx + spread * c + wx * .046 * f;
				points[v++] = ground ? .12 + .06 * abs$2(dx) : horizontal ? 2.12 + dx + .36 * i : 5.63 * f;
				points[v++] = spread * s + dz + wz * .052 * f + (ground ? 5.1 * (f - .5) : 0);
			}
		}
		return changed ? "full" : "positions";
	}
	function sample(i, _f, _t, _wx, _wz, set, j) {
		const index = i * knots + j, p = origins[index], b = index * 5;
		set(points[p] + branchData[b], points[p + 1] - branchData[b + 1], points[p + 2] + branchData[b + 2], branchData[b + 3], branchData[b + 4]);
	}
	ribbons(main, stride, {
		prepare,
		sample
	}, mod ? .69 : 1);
	if (!horizontal && !mod) waves(2, 2.52, 1.94);
}
function cuts$1(ctx) {
	const { hash, ease, wrap, root, attach, cinematic, detail, push, child, filaments, opacity, glint, recipe } = ctx;
	const x = !!recipe.crossSlash || !!recipe.flurrySlash, claws = !!recipe.clawSlash, jabs = !!recipe.jabSlash;
	const ring = !!recipe.ringSlash, vertical = !!recipe.verticalSlash;
	const n = recipe.flurrySlash ? 16 : claws || recipe.tripleJab ? 3 : x ? 2 : 1;
	const period = recipe.slowSlash ? 1.74 : 1.28 + hash(22) * .39;
	const pivot = child();
	pivot.position.y = 2.27;
	pivot.rotation.x = ring ? .12 : claws ? .09 : .26;
	const tracking = n === 1 && !recipe.noSlashTrack ? attach() : null;
	const scale = recipe.wideSlash ? 1.22 : claws ? .61 : recipe.flurrySlash ? .39 : 1;
	const whip = !!recipe.whipSlash;
	const loopArc = ring || !!recipe.loopSlash;
	const angle = (j) => recipe.flurrySlash ? j * 1.168 : vertical ? 1.39 : claws ? .84 : x ? j ? -.76 : .76 : whip ? .14 : .39 + hash(15) * .27;
	filaments({
		parent: pivot,
		path: slashPath,
		count: (recipe.flurrySlash ? 2 : detail ? 5 : 3) * n,
		knots: detail ? 94 : 60,
		solids: n,
		spray: recipe.flurrySlash ? 860 : 495,
		age: .61,
		speed: whip ? 1.14 : 2.26,
		data: (i) => {
			const j = i % n, band = Math.floor(i / n);
			return [
				angle(j),
				recipe.flurrySlash ? .164 * (j % 5) + .011 * Math.floor(j / 5) : claws ? .04 * j : .164 * j,
				band,
				hash(i + 76),
				j,
				0,
				0,
				0
			];
		},
		specs: {
			period,
			looping: +!!recipe.loop,
			thrust: +jabs,
			claws: +claws,
			loopArc: +loopArc,
			whip: +whip,
			storm: +!!recipe.flurrySlash,
			crescent: +!!recipe.crescentSlash,
			thickness: scale,
			heightStep: 0
		}
	});
	if (tracking) {
		const theta = angle(0), tip = new T.Vector3();
		const position = (f, u, t, to) => {
			const travel = ease(f / .56);
			const sweep = (-.82 + travel * 1.68 - u * .91) * PI$8;
			let x = sin$9(sweep) * 2.58, z = cos$6(sweep) * 2.58, y = 0;
			if (jabs) {
				x = 6.28 * (travel - .5) - u * 2.83;
				y = .09 * sin$9(u * 6);
				z = .49 * sin$9(t * 5 + u);
			}
			if (whip) {
				x = (travel - .49) * 2.1 + 2.67 - 5.73 * u;
				z = .67 * sin$9(u * 10 - t * 5);
				y = 1.17 * sin$9(u * 8.15 - t * 6.6) * sin$9(2.84 * u);
			}
			if (recipe.crescentSlash) {
				x = sin$9((.5 - u) * 2.73) * 2.36;
				y = cos$6((.5 - u) * 2.73) * 2.53 - 1.6;
				z = 3 - 5.4 * ease((f - .32) / .68);
			}
			if (loopArc) to.set(x, .27 * sin$9(sweep * 2), z);
			else to.set(x * cos$6(theta) - y * sin$9(theta), x * sin$9(theta) + y * cos$6(theta), z);
			to.applyQuaternion(pivot.quaternion).add(pivot.position);
		};
		push((t) => {
			const f = recipe.loop ? wrap(t, period, .271) : t / period + .271;
			position(f, 0, t, tracking.point);
			position(f, .01, t, tip);
			tracking.back.copy(tip).sub(tracking.point).normalize();
			tracking.strength = ease((f - .035) / .195) * (1 - ease((f - .54) / .54)) * .76;
		});
	}
	const burst = glint(pivot, 0, 0, .2, 3.72, .69);
	if (cinematic && tracking) {
		const edge = glint(root, 0, 0, 0, 2.1, 1.3);
		push((t) => {
			edge.position.copy(tracking.point);
			opacity(edge, tracking.strength * (.82 + .17 * sin$9(t * 16.1)));
		});
	}
	push((t) => {
		opacity(burst, pow$4(sin$9(PI$8 * wrap(t, period, .12)), 8));
	});
}
function armament(ctx, parent, hammer = false) {
	const { detail, draw, recipe } = ctx;
	return forgedWeapon(draw, parent, recipe, detail, hammer);
}
function projectiles(ctx) {
	const { shape, style, density, mod, tau, fract, hash, clamp, ease, wrap, root, attach, cinematic, detail, push, child, draw, filaments, opacity, glint, waves, ribbons, core, recipe, group } = ctx;
	const sword = !!recipe.swordProjectile;
	const { fall = false } = shape, arrow = !!recipe.arrowProjectile;
	const many = !!recipe.showerProjectiles;
	const m = many ? Math.max(3, Math.round(9 * density)) : recipe.projectileCount ?? 1;
	const period = fall ? 1.39 + hash(23) : 2.32 + hash(47) * .44;
	const size = sword ? many ? .53 : recipe.largeSword ? 1.21 : .91 : (many ? .37 : 1) * (arrow ? 1.05 : recipe.largeBoulder ? .82 : .57);
	const targets = Array.from({ length: m }, () => new T.Object3D());
	const carrier = targets[0], parts = [];
	let arrowBody = null;
	if (sword) armament(ctx, carrier, !!recipe.hammerWeapon);
	else if (arrow) arrowBody = fletchedArrow(draw, carrier, recipe, detail);
	else {
		const o = core(carrier, recipe.slimCore ? .57 : .87, { black: recipe.darkCore ? 1 : 0 });
		if (recipe.elongatedCore) o.scale.x = 1.84;
	}
	if (m > 1) for (const obj of [...carrier.children]) {
		obj.updateMatrix();
		const mesh = new T.InstancedMesh(obj.geometry, obj.material, m);
		mesh.renderOrder = obj.renderOrder;
		mesh.frustumCulled = false;
		mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
		root.add(mesh);
		carrier.remove(obj);
		parts.push({
			mesh,
			local: obj.matrix
		});
	}
	root.add(carrier);
	const star = glint(carrier, arrow ? .33 : 0, 0, 0, arrow ? 1.38 : 3.58, arrow ? .23 : .51);
	const tracking = m === 1 ? attach() : null;
	const soloFlight = tracking && shape.flightAnchor && !mod;
	if (soloFlight) carrier.name = "Flight anchor";
	const bounce = !!recipe.reboundPath, lead = recipe.heavyTripleMeteor ? -3.8 : recipe.steepMeteor ? 2.36 : recipe.flatProjectile || sword ? .08 : 1.95;
	const local = new T.Matrix4();
	function path(i, f, wx, wz, to) {
		if (fall) {
			const spread = many ? hash(i) * 3.9 - 1.95 : 0;
			const length = 6.1 + hash(i + 4) * .68;
			to.set(spread + (f - .9) * lead + wx * f * .091, length * (1 - f), wz * f * .105 + (many ? 3.4 * hash(i + 93) - 1.7 : 0));
			if (recipe.ringMeteor) to.set(1.75 * cos$6(i * tau / m), length * (1 - f), 1.75 * sin$9(i * tau / m));
		} else {
			const h = bounce ? abs$2(sin$9(tau * f * 1.5)) * (2.99 - .89 * f) - .9 : sin$9(PI$8 * f) * (1.12 + .55 * hash(i + 7));
			const offset = m > 1 ? (hash(i + 8) - .5) * 2.21 : 0;
			to.set((f - .5) * 6.92, 1.31 + offset + h + .018 * wx * f, .41 * sin$9(tau * f) + wz * f * .11 + offset * .55);
		}
	}
	const p1 = new T.Vector3();
	const recycle = !!(recipe.loop || m > 1 || mod);
	const contact = fall ? .41 : recipe.earlyContact ? .42 : .79;
	const distanceAtHit = fall ? .88 : .89;
	const phase = (i, t) => {
		if (recycle) return wrap(t, period, .47 + i * (recipe.ringMeteor ? .021 : .61803));
		const p = t / period;
		if (bounce) return p < .19666667 ? p / .59 : p < .86333333 ? 1 / 3 + (p - .19666667) * .5 : 2 / 3 + (p - .86333333) / .41;
		const r = clamp(p / contact);
		return (r * .82 + .18 * r * r) * distanceAtHit + max$6(p - contact, 0) * 1.3;
	};
	const flight = new T.Vector3(1, 0, 0);
	let handoff = 0, authoredScale = 0;
	if (arrowBody && soloFlight && !recycle) {
		arrowBody.geometry.computeBoundingBox();
		const { min: tail, max: tip } = arrowBody.geometry.boundingBox;
		const length = .96 / (tip.x - tail.x);
		group.userData.setArrowRelease = (active) => {
			const weight = active ? handoff : 0;
			carrier.scale.setScalar(authoredScale + length * weight);
			arrowBody.position.x = -tip.x * weight;
			star.position.x = .33 * (1 - weight);
		};
	}
	push((t, wx, wz) => {
		for (let i = 0; i < m; i++) {
			const f = phase(i, t);
			path(i, f, wx, wz, targets[i].position);
			path(i, f + .001, wx, wz, p1);
			p1.sub(targets[i].position);
			targets[i].quaternion.setFromUnitVectors(flight, p1.normalize());
			targets[i].scale.setScalar(size * (.001 + ease(f * 7) * (1 - ease((f - .83) * 5.99))));
			if (arrowBody && soloFlight && !recycle) {
				handoff = 1 - ease(f * 7);
				authoredScale = carrier.scale.x;
				arrowBody.position.x = 0;
				star.position.x = .33;
			}
			if (tracking) {
				tracking.point.copy(targets[i].position);
				tracking.back.copy(p1).normalize().negate();
				tracking.strength = targets[i].scale.x * (arrow ? .85 : 1.55);
			}
			if (m > 1) {
				targets[i].updateMatrix();
				for (const part of parts) part.mesh.setMatrixAt(i, local.multiplyMatrices(targets[i].matrix, part.local));
			}
		}
		for (const part of parts) part.mesh.instanceMatrix.needsUpdate = true;
		opacity(star, .84 + .11 * sin$9(t * 11));
	});
	filaments({
		path: flightPath,
		count: m * (detail ? many ? 4 : 7 : 3),
		spray: many ? 550 : 330,
		age: fall ? .43 : .76,
		speed: fall ? 2.36 : .83,
		knots: 52,
		specs: {
			period,
			gravity: +fall,
			lean: lead,
			tipSize: size,
			bodyWidth: arrow ? .21 : sword ? .39 : .89,
			circle: +!!recipe.ringMeteor,
			contact,
			recycle: +recycle,
			rebound: +bounce,
			distanceAtHit,
			tailLife: arrow ? .58 : .54,
			shaft: +arrow
		},
		data: (i) => {
			const j = i % m, k = Math.floor(i / m);
			const h = fall ? 6.1 + hash(j + 4) * .68 : 1.12 + .55 * hash(j + 7);
			const off = fall ? many ? hash(j) * 3.9 - 1.95 : 0 : m > 1 ? (hash(j + 8) - .5) * 2.21 : 0;
			const x = recipe.ringMeteor ? 1.75 * cos$6(j * tau / m) : off;
			const z = recipe.ringMeteor ? 1.75 * sin$9(j * tau / m) : many ? 3.4 * hash(j + 93) - 1.7 : 0;
			return [
				j * (recipe.ringMeteor ? .021 : .61803),
				h,
				x,
				z,
				k,
				hash(i + 3),
				hash(i + 6),
				0
			];
		}
	});
	if ((cinematic || style === "natural") && fall && m === 1) {
		const blast = child(), flare = glint(blast, 0, .36, 0, 6.7, 1.17);
		waves(2, 2.9, period, false, blast);
		const burst = ribbons(Math.round(31 * density), 14, (i, q, t, wx, wz, set) => {
			const u = recycle ? fract(phase(0, t) + .12) : clamp(t / period - contact);
			const travel = clamp(2.72 * u - .26 * q);
			const theta = hash(i + 19) * tau;
			const r = (.69 + hash(i + 41) * 1.69) * sqrt$2(travel);
			const h = .07 + travel * (1 - travel) * (1.37 + hash(i + 67) * 5.3);
			set(cos$6(theta) * r + wx * .041 * travel, h, sin$9(theta) * r + wz * .041 * travel, .105 * (1 - q) * sin$9(PI$8 * travel), 1 - travel);
		}, 1, 0, blast);
		push((t, wx, wz) => {
			const f = recycle ? fract(phase(0, t) + .12) : clamp(t / period - contact);
			path(0, .92, wx, wz, blast.position);
			blast.position.y = .02;
			blast.visible = (recycle || t / period >= contact) && f < .57;
			burst.visible = f < .48;
			opacity(flare, pow$4(1 - f, 9) * 1.33);
			const wave = blast.children[1], second = blast.children[2];
			for (let i = 0; i < 2; ++i) {
				const q = clamp(f * 1.8 - i * .158);
				(i ? second : wave).scale.setScalar(.03 + sqrt$2(q));
				opacity(i ? second : wave, sin$9(PI$8 * q));
			}
		});
	} else if (fall && !many) waves(1, 2.65, period);
}
function trail(ctx) {
	const { density, tau, hash, root, attach, push, child, draw, filaments, opacity, glint, pool, recipe } = ctx;
	if (recipe.slashTrail) {
		cuts$1(ctx);
		return;
	}
	if (recipe.projectileTrail) {
		projectiles(ctx);
		return;
	}
	if (recipe.weaponTrail) {
		const grip = child();
		armament(ctx, grip);
		const tracking = attach();
		filaments({
			parent: grip,
			path: `
          vec4 evaluatePath(float t,float v,out float light) {
            float q=fract(t*.47+strand.y);
            float a=strand.x+v*5.87+q*6.28;
            float radius=.17+.12*bell(v)+.051*sin(7.*v-t+strand.x);
            vec3 p=vec3(-1.56+1.87*v,radius*cos(a),radius*sin(a));
            light=bell(q)*(.43+.41*strand.w);
            return vec4(p,bell(v)*.09);
          }`,
			count: 8,
			data: (i) => [
				i * tau / 8,
				hash(i + 1),
				hash(i + 3),
				hash(i + 66)
			],
			spray: 190,
			age: .78,
			speed: .42,
			knots: 40
		});
		const tip = glint(grip, .37, 0, 0, 1.43, .57);
		push((t) => {
			grip.position.set(.9, 3.8 + .14 * sin$9(t * 1.6), .21);
			grip.rotation.z = .93;
			grip.rotation.x = .38 * sin$9(1.7 * t);
			grip.scale.setScalar(1.56);
			tracking.point.set(-1.17, 0, 0).applyQuaternion(grip.quaternion).add(grip.position);
			tracking.back.set(1, 0, 0).applyQuaternion(grip.quaternion);
			tracking.strength = .72;
			opacity(tip, .39 + .28 * sin$9(3.21 * t));
		});
		pool(4.01);
		return;
	}
	if (recipe.telegraphTrail) {
		telegraph({
			draw,
			filaments,
			root,
			push,
			recipe
		});
		return;
	}
	const arc = !!recipe.archedTrail;
	const floor = !!recipe.groundedTrail;
	const n = Math.max(2, Math.round(5 * density));
	filaments({
		path: streamPath,
		count: n,
		knots: 78,
		spray: 218,
		age: .85,
		speed: .58,
		data: (i) => [
			i * tau / n,
			hash(i + 177),
			i,
			hash(i + 12)
		],
		specs: {
			period: recipe.duration || 2,
			looping: +!!recipe.loop,
			grounded: +floor,
			arched: +arc,
			reversePath: +!!recipe.reverseTrail
		}
	});
}
//#endregion
//#region src/effects/classic/growthGeometry.js
const { sin: sin$8, cos: cos$5, pow: pow$3, PI: PI$7, abs: abs$1, max: max$5, sqrt: sqrt$1 } = Math;
const heights = [
	0,
	.084,
	.162,
	.52,
	.694,
	.754,
	.802,
	.953,
	1
];
const widths = [
	.82,
	.97,
	1,
	.952,
	.9,
	.855,
	.711,
	.207,
	.007
];
const blade = Array.from({ length: 11 }, (_, l) => {
	const along = l / 10;
	return {
		along,
		size: pow$3(max$5(0, sin$8(PI$7 * along)), .87) * (.27 + .029 * (l % 2)),
		lift: .44 * sin$8(along * 2.7)
	};
});
function buffers(vertices, triangles) {
	const position = new T.Float32BufferAttribute(3 * vertices, 3);
	const uv = new T.Float32BufferAttribute(2 * vertices, 2);
	const index = new (vertices > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute)(triangles * 3, 1);
	let vertex = 0, face = 0;
	function put(x, y, z, u, v) {
		position.setXYZ(vertex, x, y, z);
		uv.setXY(vertex++, u, v);
	}
	function triangle(a, b, c) {
		index.array[face++] = a;
		index.array[face++] = b;
		index.array[face++] = c;
	}
	function surface() {
		const geo = new T.BufferGeometry();
		geo.setIndex(index);
		geo.setAttribute("position", position);
		geo.setAttribute("uv", uv);
		geo.computeVertexNormals();
		return geo;
	}
	return {
		put,
		triangle,
		surface
	};
}
function stem(ctx, spec, i) {
	const { cinematic, tau, hash, rnd } = ctx;
	const { vines, wall, roots, blossom, prison, spire, count } = spec;
	const point = new T.Vector3();
	const a = i * 2.39996;
	const r = (wall ? .33 : 1.55) * sqrt$1(i / count), h = i === 0 && !wall ? 4.18 : (wall ? 2.45 : .95) + rnd() * (wall ? .85 : 2.33);
	const width = (vines ? .14 : wall ? .36 : i ? .43 : .78) * (.76 + .46 * rnd()) * (cinematic ? vines ? .76 : wall ? 1.18 : .82 : 1);
	const sway = cinematic ? hash(i * 147 + 31) - .5 : 0;
	const f = wall ? 4.2 * (i / (count - 1) - .5) : cos$5(a) * r;
	const z = sin$8(a) * r;
	const path = (v, off, R) => {
		if (blossom) {
			const radial = (i / count) ** .75;
			const ribbon = pow$3(max$5(1e-5, sin$8(PI$7 * v)), .74);
			const breadth = (.43 + .4 * radial) * ribbon;
			const turn = a + .29 * v;
			const lateral = breadth * cos$5(off);
			const bulge = sin$8(off) * breadth * .29 + .19 * ribbon * abs$1(cos$5(off));
			const spread = (.12 + 2.63 * radial) * v ** 1.41 + bulge;
			const rise = .16 + (4.5 - 2.67 * radial) * v + .61 * sin$8(PI$7 * v) * (1 - 1.8 * radial) + .17 * bulge;
			return point.set(spread * cos$5(turn) - lateral * sin$8(turn), rise, spread * sin$8(turn) + lateral * cos$5(turn));
		}
		if (prison) {
			const ring = 1.89 + .31 * sin$8(PI$7 * v) - .71 * v * v * v;
			const yaw = i * tau / count + .11 * sin$8(PI$7 * v);
			return point.set(ring * cos$5(yaw) + R * cos$5(off), h * v - .012, ring * sin$8(yaw) + R * sin$8(off));
		}
		if (spire) {
			const high = i === 0;
			const spread = high ? 0 : .88 + v * .63;
			const radius = R * (high ? 1.27 : .66);
			return point.set(spread * cos$5(a) + radius * cos$5(off), v * h * (high ? 1.1 : .51) - .012, spread * sin$8(a) + radius * sin$8(off));
		}
		const coil = roots ? 2.4 : 5.86;
		const x = f + (vines ? (.43 + .14 * i / count) * (cos$5(a + v * coil) - cos$5(a)) : f * .41 * v);
		const y = z + (vines ? .5 * (sin$8(a + v * coil) - sin$8(a + 1)) : z * .5 * v);
		const bend = cinematic ? vines ? .15 * sin$8(v * 10 + a) * sin$8(2.95 * v) : sway * v * .71 : 0;
		const wobble = cinematic ? 1 + .117 * sin$8(off * 2 + a) : 1;
		return point.set(x + bend + cos$5(off) * R * wobble, h * v - .012, y + sin$8(off) * R * wobble + bend * .51);
	};
	return {
		path,
		a,
		width
	};
}
function stemRings(ctx, spec, stem, i, base, { put, triangle }) {
	const { tau, cinematic, hash } = ctx;
	const { vines, blossom, energy, molten, count, steps, sides } = spec;
	const { a, width, path } = stem, profile = !(blossom || vines || energy || molten);
	for (let j = 0; j <= steps; j++) {
		const v = profile ? heights[j] : j / steps;
		const radius = width * (molten || energy ? 1 - .86 * v ** 2 : vines ? 1 - v * v : blossom ? 0 : widths[j]);
		const start = base + j * sides, beveled = cinematic && profile && j > 0 && j < 8;
		for (let l = 0; l < sides; l++) {
			const ang = tau * l / sides + a;
			const p = path(v + (beveled ? .031 * (hash(i * 235 + j * 21 + l * 3) - .5) : 0), ang, radius);
			put(p.x, p.y, p.z, i / count, v);
			if (!j) continue;
			const first = start + l, next = start + (l + 1) % sides;
			triangle(first - sides, first, next);
			triangle(next, next - sides, first - sides);
		}
	}
}
function detailedLeaves({ hash }, { leafCount }, { path, a }, i, base, { put, triangle }) {
	for (let j = 0; j < leafCount; j++) {
		const v = .1 + .82 * hash(j * 7 + i * 83), ang = a + 2.39996 * j;
		const root = path(v, ang, 0), c = cos$5(ang), s = sin$8(ang);
		const length = (.29 + hash(i + j * 97) * .37) * (leafCount === 10 ? .72 : 1);
		const droop = hash(i + 92 * j) * .68 - .14;
		for (let l = 0; l < blade.length; l++) {
			const { along, size, lift } = blade[l], k = base + (j * blade.length + l) * 3;
			const horiz = along + .033 * sin$8(ang * 3 + along * 6), rise = lift + along * droop;
			const x = horiz * c, z = horiz * s, edge = root.y + length * (rise - size * .39);
			put(root.x + length * (x + size * s), edge, root.z + length * (z - size * c), 1.5, along);
			put(root.x + length * x, root.y + length * rise, root.z + length * z, 2, along);
			put(root.x + length * (x - size * s), edge, root.z + length * (z + size * c), 2.5, along);
			if (l > 0) {
				triangle(k - 3, k, k - 2);
				triangle(k - 2, k, k + 1);
				triangle(k - 2, k + 1, k - 1);
				triangle(k - 1, k + 1, k + 2);
			}
		}
	}
}
function simpleLeaves({ rnd }, { count, leafCount }, { path, a }, i, base, { put, triangle }) {
	function tip(p, v) {
		put(p.x, p.y, p.z, i / count, v);
	}
	for (let j = 0; j < leafCount; j++) {
		const u = .19 + .78 * rnd(), ang = a + 2.42 * j, s = .34 + rnd() * .29, k = base + j * 4;
		tip(path(u, ang, 0), .3);
		tip(path(u + .06, ang - .58, s * .57), .61);
		tip(path(u + .1, ang, s), .97);
		tip(path(u + .036, ang + .66, s * .55), .46);
		triangle(k, k + 1, k + 3);
		triangle(k + 3, k + 1, k + 2);
	}
}
function growthGeometry(ctx, shape) {
	const { vines, count, sides, blossom, molten, energy } = shape;
	const { detail, cinematic, recipe } = ctx;
	const steps = blossom ? detail ? 31 : 16 : molten || energy ? 24 : vines ? cinematic ? 39 : 24 : 8;
	const leafCount = !vines ? 0 : cinematic ? recipe.sparseLeaves ? 10 : 29 : 12;
	const rings = (steps + 1) * sides, stride = rings + leafCount * (cinematic ? 3 * blade.length : 4);
	const triangles = 2 * steps * sides + leafCount * (cinematic ? 4 * (blade.length - 1) : 2);
	const buffer = buffers(count * stride, count * triangles), spec = {
		...shape,
		steps,
		leafCount
	};
	const leaves = cinematic ? detailedLeaves : simpleLeaves;
	for (let i = 0; i < count; i++) {
		const branch = stem(ctx, spec, i), base = stride * i;
		stemRings(ctx, spec, branch, i, base, buffer);
		if (vines) leaves(ctx, spec, branch, i, base + rings, buffer);
	}
	return buffer.surface();
}
//#endregion
//#region src/effects/classic/magicGrowth.js
const { PI: PI$6, sin: sin$7 } = Math;
function growth(ctx) {
	const { shape, density, mod, ease, root, cinematic, detail, push, u, draw, opacity, plane, glint, pool, suspension, recipe } = ctx;
	const { vines = false, wall = false } = shape, roots = !!recipe.rootVines;
	const blossom = !!recipe.blossomGrowth && !mod;
	const prison = !!recipe.prisonGrowth && !mod;
	const spire = !!recipe.spireGrowth && !mod;
	const count = blossom ? Math.max(14, Math.round(13 + 11 * density)) : Math.max(5, Math.round((vines ? 7 : wall ? 17 : 14) * (.43 + .61 * density)));
	const sides = blossom ? detail ? 16 : 10 : detail ? vines ? 12 : 14 : 8;
	const molten = cinematic && wall && !!recipe.moltenWall;
	const energy = cinematic && wall && !!recipe.energyWall;
	const hardened = cinematic && !!recipe.hardenedGrowth;
	const form = draw(growthGeometry(ctx, {
		vines,
		wall,
		roots,
		blossom,
		prison,
		spire,
		count,
		sides,
		molten,
		energy
	}), `
      vec3 face=normalize(cross(dFdx(ve),dFdy(ve)));
      vec3 smoothN=normalize(vn);
      face=normalize(mix(face,sign(dot(face,smoothN))*smoothN,${blossom ? ".84" : vines ? ".56" : ".42"}));
      float facet=dot(face,normalize(vec3(-.44,.63,.61)));
      float ray=pow(max(0.,facet),12.);
      float stripe=sin(vp.y*4.-tm*2.6+uv0.x)*.5+.5;
      float seam=pow(stripe,11.)*.18;
      float luma=.13+uv0.y*.5+facet*.23+seam+.065*sin(uv0.x*27.);
      col=hue(luma)+c2*ray*.43;
      col+=c2*.17*pow(1.-abs(dot(face,normalize(ve))),6.);
${cinematic ? `
      vec2 stone=vec2(vp.x+.66*vp.z,vp.y-.34*vp.z);
      float noiseStone=vapor(stone*5.);
      float sediment=vapor(vec2(vp.x+vp.z*.64,vp.y*.19)*27.);
      float grain=noise2d(stone*159.);
      float edge=pow(1.-sat(abs(dot(face,normalize(ve)))),3.);
      if(vine>.5){
        float bark=vein(stone*vec2(19.,2.8)+noiseStone,15.);
        if(uv0.x>1.){
          vec2 uv=vec2((uv0.x-2.)*2.,uv0.y);
          float center=ink(uv.x,.044);
          float veinlets=ink(fract(uv.y*9.-abs(uv.x)*.62+noiseStone*.08)-.5,.041);
          float top=sat(.36*facet+.34*noiseStone+.41*uv.y);
          vec3 diffuse=mix(c0*.33,c1,top);
          col=diffuse*(.14+.62*sat(facet)+.14*grain);
          col+=c2*(.04*veinlets+.16*center+.15*edge)*top;
        }else{
          col=mix(vec3(.021,.013,.008),c0,.14+.43*sediment)*(.62+.37*facet);
          col+=plasma(.59)*bark*.28*seam;
        }
      }else if(molten>.5||energy>.5){
        float coil=vapor(stone*vec2(3.1,1.9)-vec2(.21,tm*2.4));
        float jets=vapor(stone*vec2(8.,3.2)+2.3*coil-vec2(.31,tm*4.6));
        float hot=sat(.74-uv0.y*.72+.29*coil+.71*(jets-.55));
        col=plasma(hot+.1*jets);
        a=smoothstep(.11,.68,hot)*(.57+.41*jets)*(1.-smoothstep(.72,1.,uv0.y));
      }else if(hardened>.5){
        float fissure=vein(stone*2.+.47*noiseStone,43.);
        vec3 base=mix(c0*.53,c1*.39,sediment);
        col=base*sat(.28+.4*facet+.36*noiseStone)*(.4+.56*grain);
        col+=plasma(.56)*fissure*.28*stripe+c2*pow(max(facet,0.),22.)*.28;
      }else{
        // Grazing light and internal faults use different normal frames.
        vec3 reflection=reflect(-normalize(ve),face);
        vec3 planeLight=normalize(vec3(-.2,.89,.26));
        float highlight=pow(sat(dot(normalize(planeLight+normalize(ve)),face)),42.);
        float caustic=vein(stone*2.58+.21*reflection.xy+.26*noiseStone,51.);
        float crack=vein((stone+.21*reflection.xy)*vec2(9.,6.)+.51*noiseStone,68.);
        float bubble=pow(grain,21.)*smoothstep(.45,.86,sediment);
        float sub=pow(sat(.12+.46*uv0.y+.4*sediment+.19*noiseStone),2.);
        vec3 refraction=mix(c0*.32,c1,sat(.16+.51*sub+.23*reflection.y));
        vec3 reflectance=mix(vec3(.027,.038,.045),c2,smoothstep(.0,.42,reflection.y));
        col=mix(refraction*(.39+sub),reflectance,.16+.49*edge);
        col+=c2*(bubble*.28+pow(edge,3.)*1.41+caustic*.44+crack*.27+highlight*1.43);
        col+=c1*seam*(sediment+noiseStone)*.61;
        // An internal layer behind the surface normal. View-dependent
        // parallax prevents the faults looking painted onto the facet.
        vec2 shift=reflection.xy*.32*(1.-edge);
        float strata=mist(stone*1.77+shift*2.7+.13*noiseStone);
        float sheet=exp(-abs(strata-.54)*38.);
        float layer=mist(stone*4.32-shift+vec2(.13*strata,tm*.067));
        float taper=smoothstep(.03,.61,uv0.y);
        float sparkle=smoothstep(.68,.91,layer);
        col*=.52+.42*strata+.23*taper;
        col+=c1*(.32*sheet+.67*sparkle+.16*seam)*taper;
        col+=c2*.43*pow(sat(uv0.y),6.);
        ${blossom ? `
          float sheen=pow(.5+.5*cos(uv0.y*11.-tm*2.7+uv0.x*5.),7.);
          float basal=.54*(1.-smoothstep(.07,.53,uv0.y));
          vec3 gel=mix(c0*.33,c1,.21+.56*uv0.y);
          col=mix(col,gel*(.38+.63*layer),.39);
          col+=c2*(basal+.22*sheen*strata+.73*pow(edge,3.3));
        ` : ""}
      }
` : ""}
    `, {
		parent: root,
		order: 2,
		vertex: `
      float cycle=fract(tm*.18+.24);
      float open=smoothstep(.04,.31,cycle-uv.x*.102)*(1.-smoothstep(.76,1.,cycle));
      ${cinematic ? `
        open=smoothstep(.015,.23,cycle-min(1.,uv.x)*.061)*(1.-smoothstep(.84,1.,cycle));
        if(uv.x>1.)vp.xz+=.031*(uv.y*uv.y)*sin(uv.y*4.+tm*4.+position.yx);
      ` : ""}
      ${cinematic ? `
        if(molten>.5||energy>.5){
          float amp=position.y*.29;
          float lift=sin(uv.x*73.9-tm*2.7);
          vp.y*=.87+.22*lift;
          vp.x+=.12*amp*sin(uv.y*8.+uv.x*84.-tm*6.)+.18*amp*sin(uv.y*5.-tm*3.);
          vp.z+=.13*amp*cos(uv.y*12.+uv.x*21.-tm*5.);
          vp.xz+=wind*amp*amp*.18;
          open=.91+.19*sin(tm*3.1+uv.x*14.);
        }
      ` : ""}
      ${blossom ? `
        float unfurl=smoothstep(.03,.47,tm*bloomRate+.15*uv.x);
        vp.xz*=.23+.77*unfurl;
        vp.y+=.49*(1.-unfurl)*uv.y;
        open=smoothstep(-.02,.16,tm*bloomRate-.09*uv.x);
        open*=1.-smoothstep(.75,1.,tm*bloomRate);
      ` : ""}
      vp.y*=open;
      vp.xz+=wind*vp.y*vp.y*(.0017+vine*.006);
      vp.xz+=turb*vine*.17*sin(vp.y*1.41+position.xz+tm)*vp.y;
      vis=smoothstep(.02,.19,open);
      mv=modelViewMatrix*vec4(vp,1.);
    `,
		attrs: "uniform float vine,molten,energy;" + (blossom ? "uniform float bloomRate;" : ""),
		extra: {
			vine: u(vines ? 1 : 0),
			molten: u(molten ? 1 : 0),
			energy: u(energy ? 1 : 0),
			hardened: u(hardened ? 1 : 0)
		}
	});
	if (blossom) {
		const duration = Math.fround(+(recipe.duration || 5).toFixed(5));
		bindDrawUniforms(form.material, { bloomRate: u(Math.fround(1 / duration)) });
	}
	form.material.depthWrite = !(energy || molten);
	if (blossom || prison || spire) {
		const rays = plane(blossom ? 5.9 : prison ? 6.1 : 4.7, `
        float phi=atan(p.y,p.x+.0001);
        float radial=pow(abs(cos(phi*8.+r*.59)),24.);
        float veins=mist(p*6.+variation+tm*.13);
        float tendril=exp(-abs(r-.67-.12*veins)*29.)*veins;
        float light=(.5*radial+.76*tendril)*smoothstep(.24,.53,r);
        col=mix(c1,c2,sat(.16+.51*veins+.42*light));
        a=(.51*light+.18*veins)*(1.-smoothstep(.67,.97,r));
      `, root, 1);
		rays.rotation.x = -PI$6 * .5;
		rays.position.y = .054;
		rays.material.blending = T.AdditiveBlending;
		if (blossom) {
			const heart = glint(root, 0, 2.88, .18, 3.35, .53);
			push((t) => opacity(heart, .48 * ease(t * .93) * (.54 + .46 * sin$7(t * 3.21))));
		}
	}
	if (cinematic) {
		suspension(root, 0, vines ? 195 : 325);
		const light = glint(root, 0, .49, 0, 4.2, .34);
		push((t) => opacity(light, .32 + .15 * sin$7(t * 4.6)));
	}
	pool(4.47);
}
//#endregion
//#region src/effects/classic/magicForms.js
const { sin: sin$6, cos: cos$4, pow: pow$2, PI: PI$5 } = Math;
function links(ctx) {
	const { colors, density, root, push, pool } = ctx;
	const n = 28 + Math.round(10 * density);
	const geo = new T.TorusGeometry(.098, .027, 6, 13), mat = new T.MeshBasicMaterial({ color: colors[1] });
	const mesh = new T.InstancedMesh(geo, mat, n), dummy = new T.Object3D();
	mesh.frustumCulled = false;
	root.add(mesh);
	const c = new T.Color(colors[2]), b = new T.Color(colors[1]);
	mesh.setColorAt(0, c);
	mat.color.set(16777215);
	function at(u, t, wx, wz, to) {
		const a = u * 9.17 + t * 1.18;
		return to.set(1.51 * cos$4(a) + wx * .061 * u, .58 + 3.1 * u + .27 * sin$6(a + 1.23), 1.51 * sin$6(a) + wz * .086 * u);
	}
	const q = new T.Vector3(), v = new T.Vector3();
	const shade = new T.Color();
	push((t, wx, wz) => {
		for (let j = 0; j < n; ++j) {
			const f = j / n;
			at(f, t, wx, wz, dummy.position);
			at(f + 1 / n, t, wx, wz, q);
			v.copy(q).sub(dummy.position);
			dummy.lookAt(q);
			dummy.rotateY(PI$5 / 2);
			if (j % 2) dummy.rotateX(PI$5 / 2);
			dummy.scale.set(v.length() * 6.85, 1.21, 1.07);
			dummy.updateMatrix();
			mesh.setMatrixAt(j, dummy.matrix);
			mesh.setColorAt(j, shade.copy(b).lerp(c, pow$2(.5 + .5 * sin$6(j * .64 - t * 3.1), 4)));
		}
		mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
	});
	pool();
}
function fabric(ctx) {
	const { shape, mod, root, cinematic, u, draw, suspension, recipe } = ctx;
	const { flag = false, rainbow = false, sheets = 1 } = shape;
	const count = rainbow && recipe.doubleRainbow ? 2 : sheets;
	if (flag) {
		const pole = new T.Mesh(new T.CylinderGeometry(.051, .086, 4.76, 9), new T.MeshStandardMaterial({ color: 6832158 }));
		pole.position.set(-1.59, 2.38, 0);
		root.add(pole);
		const knob = new T.Mesh(new T.OctahedronGeometry(.15), new T.MeshStandardMaterial({ color: 16767352 }));
		knob.position.set(-1.59, 4.77, 0);
		root.add(knob);
	}
	for (let i = 0; i < count; i++) {
		const o = draw(new T.PlaneGeometry(1, 1, 86, 18), `
        float x=uv0.x, y=uv0.y;
        if(fabricMode<.5){
          float v=.21+.13*cos(p.x*11.+tm*4.)+.24*y;
          float edge=step(.94,abs(p.y))+step(.964,abs(p.x));
          vec2 b=p*vec2(1.33,1.);
          float emblem=ink(abs(b.x)+abs(b.y)-.54,.034)+ink(length(b)-.29,.025);
          col=hue(v+.62*sat(edge+emblem));
          a=1.;
          if(torn>.1) a*=step(x,.94+.15*noise2d(vec2(y*31.,variation)));
${cinematic ? `
          float grime=vapor(p*4.+variation);
          float grain=noise2d(uv0*187.);
          float warp=vapor(vec2(x*19.,y*3.1)+variation);
          float relief=.61+.34*sin(p.x*11.+tm*4.+warp);
          float braid=ink(abs(p.y)-.876,.009)*step(.46,fract(x*120.));
          float edgeFade=1.-smoothstep(.74,.97,x);
          col=mix(c0*.17,c1*.77,sat(.3+grime-.41*warp))*relief*(.56+.38*grain);
          col+=c2*(.57*emblem+.13*sat(edge)+.49*braid)*(.32+.68*warp);
          a*=step(.28,warp+edgeFade);
` : ""}
        }else if(fabricMode<1.5){
          vec3 rainbow=.5+.5*cos((y*.81+vec3(.21,-.12,-.45))*tau);
          col=mix(pow(rainbow,vec3(2.2)),c1,.19)+.05;
          a=(1.-pow(abs(p.y),7.))*.81*smoothstep(.0,.13,x)*smoothstep(.0,.13,1.-x);
${cinematic ? `
          float grain=vapor(vec2(x*15.,y*3.)+vec2(tm*.15,0.));
          a*=pow(1.-abs(p.y),1.23)*(.22+.53*grain);
          col=mix(col,vec3(.78),.18);
` : ""}
        }else{
          float wave=mist(vec2(x*17.+tm,y*1.3));
          float veil=pow(1.-y,1.8);
          float lines=pow(noise2d(vec2(x*155.,tm*1.6)),4.);
          col=hue(.12+.37*veil+.6*wave+.15*cos(x*8.));
          a=(.58+.29*wave+.52*lines)*veil*smoothstep(.0,.05,y)*(1.-pow(abs(p.x),5.));
${cinematic ? `
          float glow=vapor(vec2(x*48.+.48*y+tm*.085,y*2.1+tm*.21));
          float particle=noise2d(vec2(x*244.+wave,tm*.37));
          float curtain=pow(glow*particle,1.61);
          float body=exp(-abs(y-.16+.18*glow)*7.);
          col=plasma(.21+.31*wave+.36*curtain+.15*veil+.22*body);
          a*=(.15+.81*curtain+.53*body);
` : ""}
        }
      `, {
			parent: root,
			order: 2 + i,
			vertex: `
        float f=uv.x;
        if(fabricMode<.5){
          float s=sin(11.*f-tm*(2.+.55*length(wind))+uv.y*.7);
          vp.x=-1.59+f*3.47;
          vp.y=2.53+2.01*uv.y+(.16*s-.08)*f;
          vp.z=(wind.y*.09+.39*s)*f;
${cinematic ? `
          vp.y+=.087*sin(uv.y*9.+f*4.-tm*5.)*f-.37*f*f/(1.+.43*length(wind));
          vp.z+=.076*cos(uv.y*6.+f*24.-tm*6.)*f+.131*sin(uv.y*7.+f*16.-tm*3.1)*f;
` : ""}
        }else if(fabricMode<1.5){
          float theta=(1.-f)*3.14159265;
          float rad=2.35+uv.y*.91+offset*.98;
          vp=vec3(rad*cos(theta),rad*sin(theta)+.16,.22*offset+.11*cos(tm*.7+f*5.));
        }else{
          float theta=f*8.+offset*1.31+tm*.52;
          vp.x=position.x*7.15+wind.x*.16*uv.y;
          vp.y=.53+offset*.51+.58*sin(theta)+3.6*uv.y;
          vp.z=1.28*cos(theta)+.35*sin(2.4*theta)-offset*.48+wind.y*.14*uv.y;
        }
        mv=modelViewMatrix*vec4(vp,1.);
      `,
			attrs: "uniform float fabricMode,offset,torn;",
			extra: {
				fabricMode: u(flag ? 0 : rainbow ? 1 : 2),
				offset: u(i),
				torn: u(recipe.tornFlag ? 1 : 0)
			}
		});
		o.frustumCulled = false;
	}
	if (!mod) suspension(root, 0, flag ? 70 : 110);
}
function web(ctx) {
	const { mod, hash, root, cinematic, detail, push, child, u, draw, filaments, plane, suspension, pillar, recipe } = ctx;
	if (recipe.chainLinks) {
		links(ctx);
		return;
	}
	if (recipe.causticWeb) {
		const floor = plane(7.86, `
        // The circular mask is exactly zero outside r=1. Keep neighbouring
        // derivative lanes live for the final antialiased edge.
        if(r>1.+2.*fwidth(r))discard;
        vec2 st=p*5.31+wind*.017;
        float z=mist(st*.71+tm*.24);
        st+=.21*turb*vec2(sin(st.y*2.7+tm*1.1),cos(st.x*1.8-tm*.87));
        st+=.23*vec2(z,mist(st.yx*.97+tm*.16));
        vec2 lattice=floor(st),cell=fract(st);
        float nearCell=8.,nextCell=8.;
        for(int x=-1;x<=1;x++){
          for(int y=-1;y<=1;y++){
            vec2 k=vec2(float(x),float(y));
            float a0=hsh(k+lattice);
            float a1=hsh(k+lattice+vec2(27.5,2.7));
            vec2 warp=.5+.38*sin(tau*vec2(a0,a1)+vec2(.71,-.58)*tm);
            float d=length(k-cell+warp);
            nextCell=min(nextCell,max(nearCell,d));
            nearCell=min(nearCell,d);
          }
        }
        float d=nextCell-nearCell;
        float soft=clamp(.42*fwidth(d),.017,.19);
        float caustic=1.-smoothstep(.0,.058+soft,d);
        vec2 axis=rot(tm*.046)*st;
        float secondary=mist(axis*1.46+tm*.13);
        float light=exp(-d*7.)*(.44+.63*secondary)+.56*caustic;
        float ripple=ink(secondary-.49,.017);
        float shine=light*(.67+.12*z+.43*ripple)+.29*ripple;
        a=(.14+.26*z+.61*shine)*(1.-smoothstep(.51,1.,r));
        col=mix(c0*.26,c1,sat(.27+.77*shine));
        col=mix(col,c2,sat(.69*shine))* (.41+1.23*shine);
      `, root, 2);
		floor.rotation.x = -PI$5 / 2;
		floor.position.y = .059;
		const rays = pillar(root, 2.46, 4.14, .11);
		rays.material.blending = T.AdditiveBlending;
		return;
	}
	if (recipe.starMapWeb) {
		const orbit = child();
		const stars = [
			[
				-2.63,
				1.27,
				.1
			],
			[
				-1.88,
				.18,
				.61
			],
			[
				-1.22,
				.58,
				.97
			],
			[
				-.51,
				.13,
				.69
			],
			[
				.26,
				.72,
				.23
			],
			[
				1.14,
				1.71,
				-.37
			],
			[
				1.72,
				.89,
				-.62
			],
			[
				2.65,
				.43,
				-.29
			],
			[
				.94,
				-.44,
				-.16
			],
			[
				1.59,
				-1.47,
				.36
			],
			[
				.21,
				-.93,
				.36
			],
			[
				-1.01,
				-1.68,
				.67
			],
			[
				-1.48,
				-.64,
				.18
			]
		];
		const links = [
			[0, 1],
			[1, 2],
			[2, 3],
			[3, 4],
			[4, 5],
			[5, 6],
			[4, 6],
			[6, 7],
			[6, 8],
			[8, 9],
			[8, 10],
			[3, 10],
			[10, 11],
			[11, 12],
			[12, 1]
		];
		filaments({
			parent: orbit,
			count: links.length,
			path: `
          vec4 evaluatePath(float t,float v,out float light){
            vec3 loc=mix(strand.xyz,loomId.xyz,v);
            float hot=exp(-abs(fract(t*.27+strand.w)-v)*14.);
            light=.31+.64*hot;
            return vec4(loc,.024+.021*hot);
          }`,
			data: (i) => [
				...stars[links[i][0]],
				hash(i),
				...stars[links[i][1]],
				0
			],
			knots: 11,
			spray: detail ? 177 : 0,
			speed: .47,
			age: 1.13
		});
		const cloud = plane(7.72, `
        float az=atan(p.y,p.x+.0001);
        float arms=sin(az*3.+r*13.-tm*.39);
        vec2 q=rot(r*1.41-.19*tm)*p;
        float s=mist(q*4.86+variation+.12*tm);
        float grain=mist(q*18.6+s*2.1);
        float veil=pow(sat(.47*s+.41*grain+.31*arms),3.);
        float arc=ink(r-.713,.0021)+ink(r-.749,.0017);
        float gauge=ink(fract(az*21.)-.5,.067)*smoothstep(.69,.71,r)*(1.-smoothstep(.73,.74,r));
        float radial=pow(sat(.5+.5*arms),2.);
        float ring=arc*radial+.46*gauge;
        col=mix(c0*.34,c1,.21+.68*grain)+c2*ring*.36;
        a=(.72*veil+.74*ring+.13*grain)*(1.-smoothstep(.54,.91,r));
      `, orbit, 2);
		cloud.position.z = -1.38;
		cloud.material.blending = T.AdditiveBlending;
		const points = instancedFromOwned(new T.PlaneGeometry(1, 1));
		points.instanceCount = stars.length;
		points.setAttribute("starLocation", new T.InstancedBufferAttribute(new Float32Array(stars.flat()), 3));
		const lights = draw(points, `
        float hot=exp(-156.*r*r);
        float halo=exp(-8.*r);
        float u=exp(-84.*abs(p.x)-4.5*abs(p.y));
        float v=exp(-116.*abs(p.y)-3.6*abs(p.x));
        float light=hot+halo+.57*u+.74*v;
        col=mix(c1,c2,sat(.13+1.21*light))*(.62+1.83*light);
        a=light*(1.-smoothstep(.66,.93,r));
      `, {
			parent: orbit,
			order: 5,
			vertex: `
        float pulse=.5+.5*sin(tm*2.3+starLocation.x*3.93);
        mv=modelViewMatrix*vec4(starLocation,1.);
        mv.xy+=position.xy*(.91+.91*pulse)*length(modelViewMatrix[0].xyz);
      `,
			attrs: "attribute vec3 starLocation;"
		});
		lights.material.blending = T.AdditiveBlending;
		lights.frustumCulled = false;
		orbit.position.y = 2.48;
		push((t) => {
			orbit.rotation.y = .35 * sin$6(.54 * t);
		});
		return;
	}
	const trap = !!recipe.netTrap;
	const cloth = draw(new T.PlaneGeometry(4.6, 4.6, 45, 45), `
      float phi=atan(p.y,p.x+.00001)*1.909859;
      float d=(fract(phi+.5)-.5);
      float lines=ink(d*max(.1,r),.008);
      float silk=ink(fract(r*9.-d*d+.5)-.5,.037);
      if(net>.1){
        vec2 mesh=fract(p*5.)-.5;
        silk=ink(mesh.x,.04);
        lines=ink(mesh.y,.04);
      }
      float glitter=pow(.5+.5*sin(p.x*4.+p.y*6.-tm*2.),9.);
      a=sat(lines+silk)*(.62+.37*glitter)*(1.-smoothstep(.93,1.,r));
      col=hue(.65+.35*glitter);
${cinematic ? `
      float highlights=pow(vapor(p*11.-tm*.09),9.);
      float beads=length(vec2(d*.35,fract(r*9.+.5)-.5));
      float pearl=exp(-beads*26.)*smoothstep(.24,.74,glitter);
      float dew=exp(-beads*72.)*smoothstep(.52,.89,glitter);
      float cut=smoothstep(.03,.13,r)*(1.-smoothstep(.83,.97,r));
      a*=.47+.41*mist(p*3.4+.12*tm)+.56*highlights;
      a+=cut*(.72*pearl+.51*dew);
      col=plasma(.32+.41*glitter+highlights+.43*pearl+dew);
` : ""}
    `, {
		parent: root,
		order: 2,
		vertex: `
      vp.z+=.24*sin(tm*2.+position.x*2.)*cos(position.y*2.+tm)+.021*wind.y;
      vp.x+=.056*wind.x*uv.y;
      mv=modelViewMatrix*vec4(vp,1.);
    `,
		attrs: "",
		extra: { net: u(trap ? 1 : 0) }
	});
	cloth.position.y = 2.34;
	cloth.rotation.x = -.19;
	cloth.rotation.z = trap ? .72 : .09;
	if (!mod) suspension(root, 0, 85);
}
//#endregion
//#region src/effects/classic/magicShapes.js
const orbShape = (ctx) => ctx.recipe.heartOrb ? icon(ctx, "heart") : orb$1(ctx);
const rite = (ctx) => !ctx.mod && ctx.recipe.wingStyle ? wings(ctx) : ritual(ctx);
const streak = (ctx) => ctx.recipe.wingStyle === "boots" ? wings(ctx) : trail(ctx);
const standard = {
	style: 3,
	count: 360
};
const heavy = {
	style: 2,
	count: 360
};
const strike = (x, y, z, size) => ({ recipe }, pressure) => {
	if (recipe.strikeAt != null) pressure(recipe.strikeAt, x, y, z, size);
};
function slashContact({ recipe }, pressure) {
	if (recipe.noSlashPressure) return;
	pressure(.096, .05, 2.21, 2.11, 2.78, .26);
	if (recipe.crossSlash) pressure(.26, 0, 2.17, 2.11, 2.5, .24);
	if (recipe.flurrySlash) {
		pressure(.424, 0, 2.45, 2.11, 3.17, .23);
		pressure(.752, 0, 2.24, 2.11, 3.81, .26);
	}
}
function projectileContact({ recipe, hash }, pressure) {
	if (recipe.earlyContact) pressure(.42, 2.7, 1.31 + Math.sin(Math.PI * .89) * (1.12 + .55 * hash(7)), -.26, 3.43);
	if (recipe.reboundPath) {
		pressure(2 / 3 - .47, 1.15, .41, -.35, 2.54, .29);
		pressure(.8633333333333333, -1.15, .41, .35, 2.18, .24);
	}
}
function meteorContact({ recipe, cinematic, hash, fract }, pressure) {
	if (recipe.ringMeteor) pressure(.326, 0, .37, 0, 5.72, .49);
	else if (recipe.tripleMeteor) for (let i = 0; i < 3; i++) pressure(fract(.41 - i * .61803), recipe.heavyTripleMeteor ? hash(i) * 3.9 - 1.95 : 0, .51, 0, 2.85, .29);
	else if (!cinematic) pressure(.41, 0, .42, 0, 4.51);
}
function fractureContact({ recipe, shape }, pressure) {
	if (shape.quake || !recipe.quietCrack) pressure(.803, 0, recipe.verticalCrack ? 2.36 : .16, 0, shape.quake ? 4.35 : 2.86);
}
const shapes = new Map(Object.entries({
	orb: {
		build: orbShape,
		contact: strike(0, 2.35, .31, 4.76)
	},
	eclipse: {
		build: orbShape,
		eclipse: true
	},
	shield: { build: shield },
	portal: {
		build: portal,
		contact: strike(0, 2.26, 0, 4.21)
	},
	runes: {
		build: rite,
		runes: true
	},
	aura: {
		build: rite,
		cinders: standard,
		wingOnly: true
	},
	heal: {
		build: rite,
		heal: true
	},
	beam: {
		build: beam,
		contact: strike(0, .25, 0, 4.53)
	},
	laser: {
		build: beam,
		laser: true,
		contact: strike(2.8, 2.5, 0, 3.39)
	},
	nova: {
		build: shock,
		shock: true,
		cinders: heavy
	},
	implosion: {
		build: shock,
		shock: true,
		inward: true,
		cinders: standard
	},
	bolt: {
		build: lightning,
		fixedKnots: true
	},
	slash: {
		build: cuts$1,
		contact: slashContact,
		slashPressure: true,
		cinders: standard
	},
	projectile: {
		build: projectiles,
		flightAnchor: true,
		contact: projectileContact,
		cinders: standard
	},
	meteor: {
		build: projectiles,
		fall: true,
		contact: meteorContact,
		cinders: heavy
	},
	trail: {
		build: streak,
		cinders: {
			style: 3,
			count: 165
		}
	},
	vines: {
		build: growth,
		vines: true
	},
	crystals: { build: growth },
	wall: {
		build: growth,
		wall: true
	},
	quake: {
		build: fractures,
		quake: true,
		fixedKnots: true,
		contact: fractureContact,
		groundCrack: true
	},
	crack: {
		build: fractures,
		fixedKnots: true,
		contact: fractureContact,
		groundCrack: true
	},
	rainbow: {
		build: fabric,
		rainbow: true
	},
	aurora: {
		build: fabric,
		sheets: 3
	},
	flag: {
		build: fabric,
		flag: true
	},
	web: { build: web }
}));
const magicShape = (kind) => shapes.get(kind);
//#endregion
//#region src/effects/classic/magic.js
/**
* Non-particle layers. Every animation can be evaluated at any absolute time.
* Volumes and decals share palette uniforms. Streaks are one indexed mesh per
* emitter, expanded perpendicular to their tangent in camera space.
*/
function magic(group, recipe) {
	const { kind, colors, style = "stylized", seed = 1, density = 1, turbulence = 1, mod = false } = recipe;
	const shape = magicShape(kind);
	const { min, max, PI } = Math, tau = 2 * PI;
	const fract = (x) => x - Math.floor(x), hash = (x) => classicHash(seed, x);
	let stream = 0;
	const rnd = () => hash(++stream), clamp = (x) => max(0, min(1, x));
	const ease = (x) => {
		x = clamp(x);
		return x * x * (3 - 2 * x);
	};
	const wrap = (t, period = 1, offset = 0) => fract(t / period + offset);
	const root = new T.Group();
	group.add(root);
	let anchor = null;
	const attach = () => anchor = {
		point: new T.Vector3(),
		back: new T.Vector3(0, 1, 0),
		strength: 1
	};
	const cinematic = style === "cinematic", lod = recipe.lod || 0, detail = lod < 2 && recipe.quality !== "eco";
	const action = [], toon = style === "toon" ? 1 : style === "natural" || cinematic ? 0 : .44;
	const push = (f) => action.push(f), child = (parent = root) => {
		const a = new T.Group();
		parent.add(a);
		return a;
	};
	const u = (value) => ({ value });
	const base = {
		c0: u(new T.Color(colors[0])),
		c1: u(new T.Color(colors[1])),
		c2: u(new T.Color(colors[2])),
		tm: u(0),
		mode: u(toon),
		turb: u(turbulence),
		wind: u(new T.Vector2()),
		variation: u(rnd() * 8 + 1)
	};
	const draw = createMagicDraw({
		root,
		cinematic,
		detail,
		u,
		base
	});
	const filaments = createFilaments({
		draw,
		recipe,
		hash,
		detail,
		root
	});
	const opacity = (obj, x) => obj.material.uniforms.alpha.value = x;
	const plane = (size, frag, parent, order) => draw(new T.PlaneGeometry(size, size), frag, {
		parent,
		order
	});
	const { glint, pool, waves, seal } = createEmblems({
		recipe,
		seed,
		ease,
		wrap,
		root,
		cinematic,
		push,
		u,
		draw,
		opacity,
		plane
	});
	const { ribbons, suspension } = createStrokes({
		recipe,
		style,
		density,
		mod,
		shape,
		hash,
		root,
		cinematic,
		lod,
		detail,
		push,
		u,
		draw
	});
	const { core, swirl, pillar, pressure } = createVolumes({
		recipe,
		seed,
		shape,
		tau,
		hash,
		clamp,
		root,
		cinematic,
		lod,
		detail,
		push,
		u,
		draw,
		opacity,
		ribbons
	});
	const context = {
		shape,
		colors,
		style,
		seed,
		density,
		turbulence,
		mod,
		tau,
		fract,
		hash,
		rnd,
		clamp,
		ease,
		wrap,
		root,
		attach,
		cinematic,
		detail,
		push,
		child,
		u,
		draw,
		filaments,
		opacity,
		plane,
		glint,
		pool,
		waves,
		seal,
		ribbons,
		suspension,
		core,
		swirl,
		pillar,
		recipe,
		group
	};
	shape?.build(context);
	if (!mod && !recipe.loop && recipe.shieldMode !== "still") shape?.contact?.(context, pressure);
	const update = (t, wx = 0, wz = 0) => {
		base.tm.value = t;
		base.wind.value.set(wx, wz);
		for (let j = 0; j < action.length; j++) action[j](t, wx, wz);
	};
	if (anchor) update.bindLayer = (type, node) => {
		const ratio = {
			flame: .57,
			smoke: .56,
			sparks: .61,
			motes: .64,
			stars: .57,
			bolt: .41
		}[type];
		if (!ratio) return;
		const up = new T.Vector3(0, 1, 0);
		push(() => {
			node.position.copy(anchor.point);
			node.quaternion.setFromUnitVectors(up, anchor.back);
			node.scale.setScalar(Math.max(.001, ratio * anchor.strength));
		});
	};
	return update;
}
//#endregion
//#region src/effects/classic/vortex.js
const axisGLSL = `
uniform float clock, chaos;
uniform vec2 drift;
const float TAU=6.28318530718;
vec2 axis(float h) {
  return drift*h*h*.11 + (vec2(sin(h*6.-clock*1.65),cos(h*7.-clock*1.45))*h*.32
            +vec2(sin(h*12.+clock),cos(h*10.+clock))*.093)*chaos;
}
float widthAt(float h) {
  #ifdef WHIRLPOOL
  return .24+2.2*h+.51*h*h+.058*chaos*sin(19.*h+clock*2.7);
  #endif
  return .295+.82*h+.51*h*h+.69*exp(-h*17.)+chaos*(.075*sin(h*16.-clock*3.)+.036*cos(h*21.+clock*2.7));
}
vec3 xyz(float a,float h,float r) {
  vec2 p=axis(h)+vec2(cos(a),sin(a))*r;
  #ifdef WHIRLPOOL
  float lip=smoothstep(.72,1.1,h);
  float y=2.28*(1.-exp(-3.3*h))-.62*lip;
  y+=chaos*h*(.18*sin(4.*a+clock*3.-8.*h)+.059*cos(11.*a+2.*clock));
  return vec3(p.x,max(.03,y),p.y);
  #else
  return vec3(p.x,h*5.18,p.y);
  #endif
}
`;
const noiseGLSL = `${hash21_b}\n${n2}\n${fbmVortex}\n`;
const paletteGLSL = `
uniform vec3 deep,mid,hot;
uniform float style;
vec3 ramp(float x){
 x=clamp(x,0.,1.);
 if(style>1.5) x=floor(x*4.99)*.25;
 else if(style>.5) x=mix(x,floor(x*7.99)/7.,.45);
 vec3 c=mix(deep*.73,mid,smoothstep(.15,.55,x));
 return mix(c,hot*1.2,smoothstep(.49,1.,x));
}`;
function vortex(group, r) {
	const rand = lcg(r.seed);
	const basin = !!r.basinVortex;
	const water = !!r.waterVortex;
	const detail = [
		1,
		.82,
		.59,
		.39
	][r.lod] ?? 1;
	const defines = {};
	if (basin) defines.WHIRLPOOL = 1;
	if (water) defines.SEA_SPRAY = 1;
	if (detail < .6) defines.LOW_DETAIL = 1;
	const tone = r.style === "natural" ? 0 : r.style === "toon" ? 2 : 1;
	const u = {
		clock: { value: 0 },
		chaos: { value: r.turbulence },
		drift: { value: new T.Vector2() },
		style: { value: tone },
		deep: { value: new T.Color(r.colors[0]) },
		mid: { value: new T.Color(r.colors[1]) },
		hot: { value: new T.Color(r.colors[2]) },
		level: { value: r.density }
	};
	function add(geo, vert, frag, order, params = {}) {
		const material = fxMaterial({
			uniforms: u,
			defines,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			vertex: axisGLSL + vert,
			fragment: paletteGLSL + frag.replace(/END/g, ""),
			...params
		});
		const mesh = new T.Mesh(geo, material);
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		group.add(mesh);
		return mesh;
	}
	heatPool(add, basin);
	layers$1(add, basin, detail);
	streamers(add, r, detail, rand);
	flecks(add, r, rand);
	spray$1(add, r, water, detail, rand);
	fringe(add);
	const start = rand() * 19;
	return (time, wx, wz) => {
		u.clock.value = time + start;
		u.drift.value.set(wx, wz);
	};
}
function heatPool(add, basin) {
	for (let i = 0; i < 2; i++) {
		const span = basin ? 7.22 : 5.15;
		const pool = add(new T.PlaneGeometry(span, span), `
      varying vec2 coord;
      void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `, `varying vec2 coord;uniform float clock;
      void main(){float d=length(coord);
        float light=1.-smoothstep(.15,.96,d);
        vec3 col=mix(deep,mid,light);
        float a=light*(.67+.12*sin(clock*4.-d*11.))+.18*(1.-smoothstep(.0,.06,abs(d-.74)));
        float angle=atan(coord.y,coord.x);
        float lane=angle*5.+clock*3.1-d*18.+.37*sin(7.*angle-clock*2.);
        float arc=abs(sin(lane*.5));
        float strands=(1.-smoothstep(.0,.11+fwidth(arc),arc))*smoothstep(.1,.52,d)*(1.-smoothstep(.74,.97,d));
        col=mix(col,hot,strands*.76);
        a+=strands*.78;
        gl_FragColor=vec4(col,a*${i ? "1." : "0.68"});END}`, 1 + i, { blending: i ? T.AdditiveBlending : T.NormalBlending });
		pool.rotation.x = -Math.PI * .5;
		pool.position.y = .019;
	}
}
function layers$1(add, basin, detail) {
	for (let layer = 0; layer < 2; layer++) {
		const inside = layer === 0;
		add(new T.PlaneGeometry(1, 1, Math.ceil(detail * 88), Math.ceil(detail * 69)), `
    varying vec3 v;
    void main(){
      float a=uv.x*TAU;
      float h=uv.y;
      float w=a+clock*2.3-h*9.;
      float rip=(.095*sin(3.*w+h*4.)+.053*sin(5.*w+clock)+.045*sin(a*7.+clock*4.-h*15.))*chaos;
      float radius=widthAt(h)*(${inside ? ".79" : "1.0"}+rip);
      h+=sin(2.*a-clock*3.-13.*h)*.019*h*chaos;
      v=vec3(cos(a),sin(a),h);
      vec3 pos=xyz(a,h,radius);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`, noiseGLSL + `
    varying vec3 v; uniform float clock,chaos,level;
    void main(){
      float h=max(.0,v.z);
      float a=atan(v.y,v.x);
      float phase=a+clock*2.12-h*8.15+${inside ? "2.1" : "0."};
      vec2 uv=vec2(phase*1.4323945,h*6.-clock*1.22);
      float noise=fbm(vec2(cos(phase)*2.6+h*4.1,sin(phase)*2.6-h*7.+clock*1.65));
      #ifdef LOW_DETAIL
      float eddy=noise;
      #else
      float eddy=fbm(vec2(cos(phase*2.)*4.-h*8.,sin(phase*2.)*3.+clock*2.1));
      #endif
      float distort=(noise-.5)*chaos;
      float turn=phase*3.+distort*4.4+.68*sin(h*15.-clock*1.9);
      float twist=.5+.5*cos(turn);
      float wave=sin(turn*2.+eddy*4.);
      float trail=.63*twist+.27*noise+.15*eddy+.10*wave;
      float density=${inside ? "0.83" : "0.29"}+.19*level+trail*.62-h*.34;
      float edge=.65+noise*.44+.105*sin(a*5.+clock*3.-h*11.)+.056*wave-${inside ? ".037" : ".0"};
      float top=edge-h;
      #ifdef WHIRLPOOL
      density+=.42;
      top+=.07;
      #endif
      float opacity=min(top*3.4,density-.55);
      float blur=style<.5?.24:(style>1.5?.006:.041);
      float alpha=smoothstep(-blur,blur,opacity);
      if(alpha<.006) discard;
      float value=${inside ? ".29" : "-.14"}+trail*.84+distort*.31+.17*(1.-h)-.36*h;
      value+=.26*exp(-h*13.)+.24*(1.-smoothstep(.0,.096,opacity));
      if(style<.5) value+=.33*(eddy-.5);
      float ridges=abs(sin(turn+eddy*2.));
      float sheen=1.-smoothstep(.0,.074+fwidth(ridges),ridges);
      vec3 color=ramp(value+sheen*.11);
      #ifdef SEA_SPRAY
      float bubbles=length(fract(vec2(phase*6.3661977+h*4.,h*13.-clock*1.7)+noise*.38)-.5);
      float froth=1.-smoothstep(.014,.104+fwidth(bubbles),abs(bubbles-.31));
      float lip=1.-smoothstep(.0,.136,top);
      color=mix(color,hot,clamp(froth*(.11+.78*lip)+.24*sheen+.58*lip,0.,1.));
      #endif
      gl_FragColor=vec4(color,alpha*${inside ? ".995" : ".95"}); END
    }`, inside ? 4 : 5, { side: basin ? T.DoubleSide : T.BackSide });
	}
}
function streamers(add, r, detail, rand) {
	const n = Math.max(0, Math.floor(10 + 27 * r.density) || 0), segments = Math.max(16, Math.ceil(48 * detail));
	const stride = 2 * (segments + 1), count = n * stride;
	const geo = new T.BufferGeometry();
	const position = new T.Float32BufferAttribute(count * 3, 3);
	const first = new T.Float32BufferAttribute(count * 4, 4), second = new T.Float32BufferAttribute(count * 4, 4);
	const index = new (count > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute)(6 * n * segments, 1);
	let at = 0;
	for (let k = 0; k < n; k++) {
		const base = k * stride, ring = k < 6, flying = k % 4 === 0;
		const a = rand() * Math.PI * 2, h = ring ? .012 + rand() * .082 : rand(), w = (.025 + rand() ** 2 * .24) * (flying ? .56 : 1), d = rand();
		const length = 1.3 + rand() * 3.2, lift = ring ? .1 : .095 + rand() * .18, speed = 1.7 + rand() * 1.7, value = rand();
		const type = ring ? 2 : flying ? 1 : 0;
		for (let i = 0; i <= segments; i++) {
			const j = base + i * 2;
			position.setXYZ(j, i / segments, -1, type);
			position.setXYZ(j + 1, i / segments, 1, type);
			first.setXYZW(j, a, h, w, d);
			first.setXYZW(j + 1, a, h, w, d);
			second.setXYZW(j, length, lift, speed, value);
			second.setXYZW(j + 1, length, lift, speed, value);
			if (i < segments) {
				const ids = index.array;
				ids[at++] = j;
				ids[at++] = j + 1;
				ids[at++] = j + 2;
				ids[at++] = j + 2;
				ids[at++] = j + 1;
				ids[at++] = j + 3;
			}
		}
	}
	geo.setAttribute("position", position);
	geo.setAttribute("a1", first);
	geo.setAttribute("a2", second);
	geo.setIndex(index);
	add(geo, `
    attribute vec4 a1,a2;
    varying vec4 v;
    void main(){
      float s=position.x;
      bool ring=position.z>1.5;
      float age=ring?a1.y:fract(a1.y+clock*(.205+a1.w*.1));
      float fade=ring?1.:smoothstep(0.,.1,age)*(1.-smoothstep(.82,1.,age));
      float h=ring?age+.027*s:age*.80+s*a2.y;
      float a=a1.x-clock*a2.z+s*a2.x;
      float wide=a1.z*pow(max(0.,sin(3.141593*s)),.82)*fade;
      h+=.016*sin(a*3.+clock*4.)*chaos+(ring?.025:.16)*wide*position.y;
      float radius=ring?(.55+a1.w*1.48-.3*s):(widthAt(h)+.07+a1.w*a1.w*.43);
      #ifdef WHIRLPOOL
      if(position.z==1.) radius+=.17+.12*sin(a+clock*4.);
      #else
      if(position.z==1.) radius+=.57+.27*sin(a+clock*4.);
      #endif
      radius+=position.y*wide*(ring?.9:.47);
      vec3 p=xyz(a,h,radius);
      v=vec4(s,position.y,fade,a2.w);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`, `
    varying vec4 v;
    void main(){
      float x=-.15+.91*v.w+.22*v.y+.26*v.x;
      float f=v.x, y=v.y+.15*sin(f*15.+v.w*37.)+.047*cos(f*29.);
      float ribbon=abs(y)-.71;
      float lace=abs(y-.78+.12*sin(11.*f))-.042;
      float stroke=min(ribbon,lace);
      float aa=max(.041,.61*fwidth(stroke));
      float alpha=smoothstep(.0,.56,v.z)*(1.-smoothstep(-aa,aa,stroke));
      float rim=1.-smoothstep(.01,.092+aa,abs(ribbon+.152));
      float cut=1.-smoothstep(.01,.109+aa,abs(y+.33));
      vec3 color=mix(ramp(x-.18*cut),hot,rim*.68);
      gl_FragColor=vec4(color,alpha); END
    }`, 7);
}
function flecks(add, r, rand) {
	const flecks = Math.max(40, Math.floor(230 * r.density));
	const bits = instancedFromOwned(new T.OctahedronGeometry(1, 0));
	const props = new Float32Array(flecks * 4);
	for (let i = 0; i < props.length; i++) props[i] = rand();
	bits.setAttribute("props", new T.InstancedBufferAttribute(props, 4));
	bits.instanceCount = flecks;
	add(bits, `
    attribute vec4 props;
    varying float shade;
    void main(){
      float h=fract(props.x+clock*(.13+.28*props.y));
      float a=TAU*props.z-clock*(1.9+2.6*props.x)+6.*h;
      float rr=widthAt(h)+props.w*1.42+.04;
      float k=.015+.046*pow(props.y,3.);
      bool dark=props.z<.18;
      if(dark) k*=1.6;
      k*=smoothstep(.0,.09,h)*(1.-smoothstep(.83,1.,h));
      vec3 p=xyz(a,h,rr);
      vec3 vert=position*k;
      p+=vec3(cos(a)*vert.x+sin(a)*vert.z*1.6,vert.y+vert.z*.42,sin(a)*vert.x-cos(a)*vert.z*1.6);
      shade=dark?(-.1-.2*normal.y):(.32+.68*props.y+.2*sin(clock*4.+a));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`, `varying float shade;
      void main(){gl_FragColor=vec4(shade<0.?deep*.1+vec3(-shade*.13):ramp(shade),1.);END}`, 9);
}
function spray$1(add, r, water, detail, rand) {
	if (water || detail > .58) {
		const count = Math.max(24, Math.round((water ? 318 : 146) * r.density));
		const spray = instancedFromOwned(new T.PlaneGeometry(2, 2));
		spray.setAttribute("jet", new T.InstancedBufferAttribute(randomFloats(count * 4, rand), 4));
		spray.instanceCount = count;
		add(spray, `
      attribute vec4 jet;
      varying vec2 q;
      varying float opacity;
      void main(){
        float t=fract(jet.x+clock*(.45+.37*jet.y));
        float a=jet.z*TAU-clock*1.91+t*2.51;
        float h=jet.w*.82+.07;
        #ifdef WHIRLPOOL
        h=.44+jet.w*.46;
        #endif
        float span=widthAt(h)+.46*t;
        vec3 p=xyz(a,h,span);
        vec3 origin=p;
        vec3 next=xyz(a+.025,h,span+.0046);
        float launch=.45+1.23*jet.y;
        p.y+=launch*(4.*t*(1.-t)-.43*t);
        vec3 tangent=next-origin;
        tangent.y+=launch*(3.57-8.*t)*.01;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 dir=normalize((modelViewMatrix*vec4(tangent,0.)).xy+vec2(.0001));
        float radius=(.012+.041*jet.x*jet.x)*length(modelViewMatrix[0].xyz);
        vec2 side=vec2(-dir.y,dir.x);
        mv.xy+=radius*(position.x*side+position.y*dir*(1.12+2.2*abs(.5-t)));
        q=position.xy;
        opacity=smoothstep(.0,.16,t)*(1.-smoothstep(.58,1.,t));
        gl_Position=projectionMatrix*mv;
      }`, `
      varying vec2 q;
      varying float opacity;
      void main(){
      #ifdef SEA_SPRAY
        float d=length(q-vec2(0.,clamp(q.y,-.32,.19)))-.54-.21*q.y;
        float light=1.-smoothstep(.03,.24,length(q-vec2(-.21,.38)));
        vec3 color=mix(mid,hot,.54+.39*q.y)+hot*light*1.74;
      #else
        float d=abs(q.x)+.31*abs(q.y)-.28;
        vec3 color=mix(mid,hot,.71)*1.44;
      #endif
        float gg=max(.02,.53*fwidth(d));
        gl_FragColor=vec4(color,opacity*(1.-smoothstep(-gg,gg,d)));END
      }`, 10);
	}
}
function fringe(add) {
	const glows = instancedFromOwned(new T.PlaneGeometry(1, 1));
	glows.setAttribute("rank", new T.InstancedBufferAttribute(new Float32Array([
		0,
		.14,
		.29,
		.45,
		.6,
		.77,
		.88
	]), 1));
	glows.instanceCount = 7;
	add(glows, `
    attribute float rank; varying vec2 coord; varying float h;
    void main(){
      h=rank;
      vec4 mv=modelViewMatrix*vec4(xyz(.0,h,.0),1.);
      mv.xy+=vec2(position.x*1.35,position.y)*(.9+min(1.63,widthAt(h))*3.35)*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      coord=uv-.5;
    }`, `
    varying vec2 coord; varying float h;
    void main(){float f=max(0.,1.-length(coord)*2.);gl_FragColor=vec4(mix(mid,deep,.39),(.26-.14*h)*f*f);END}
    `, 8, { blending: T.AdditiveBlending });
}
//#endregion
//#region src/effects/classic/skyfall.js
const { sin: sin$5, cos: cos$3, PI: PI$4, max: max$4, min: min$3 } = Math;
const smooth = T.MathUtils.smoothstep;
const fract = (x) => x - Math.floor(x);
function skyfall(group, r) {
	const { start, batch, fine, glow, shade } = sculpt(group, r);
	const ice = r.skyfallStyle === "ice", star = r.skyfallStyle === "star", rock = r.skyfallStyle === "rock";
	const spread = !!r.meteorSpread;
	const n = spread ? max$4(4, Math.round((star ? 17 : 11) * min$3(1, r.density))) : 1;
	const bed = fractureBed(group, r);
	const core = batch(roughBody(ice ? 1 : fine ? 6 : 2, r.seed, rock ? .26 : .18), ice ? "jewel" : star ? "plasma" : "basalt", n);
	const splinters = batch(roughBody(0, r.seed, .28), ice ? "jewel" : rock ? "dark" : "basalt", n * 28);
	const sparks = batch(new T.OctahedronGeometry(1), "light", fine ? 920 : 290);
	const ember = batch(roughBody(0, r.seed, .21), "plasma", fine ? 390 : 142);
	const num = fine ? Math.floor(765 / n) : Math.floor(260 / n);
	const rand = (i) => fract(sin$5(i * 12.33 + r.seed * 37.711) * 6712.815);
	const wind = r.reverseSlant ? -4.21 : r.siegeArc ? 3.7 : star ? 4.7 : ice ? -1.35 : rock ? .62 : 2.4;
	const routes = Array.from({ length: n }, (_, i) => {
		const a = rand(i) * 2 * PI$4, k = rand(i + 41);
		return {
			x: i === 0 ? 0 : star ? (k - .5) * 8 : cos$3(a) * (1 + 2.6 * k),
			z: i === 0 ? 0 : sin$5(a) * 2.1,
			radius: spread ? (star ? .067 : .143) + rand(i + 14) * .23 : r.giantMeteor ? .96 : ice ? .71 : .8,
			slant: wind + (spread ? (rand(i + 25) - .5) * (r.wideSlant ? 5.7 : 1.6) : 0),
			a,
			hit: i === 0 ? .41 : r.tripleMeteor && i < 3 ? [
				.41,
				.174,
				.792
			][i] : .18 + .63 * rand(i * 3 + 17)
		};
	});
	return (time, wx, wz) => {
		const p = fract(time / r.duration);
		start(time, p);
		core.begin();
		splinters.begin();
		sparks.begin();
		ember.begin();
		bed((p - .41) * r.duration, p, 0, 0, spread ? .53 : 1.22);
		for (let i = 0; i < n; i++) {
			const { x, z, a, radius, hit, slant } = routes[i];
			const age = p - hit, u = 1 + age / (spread ? .36 : .41);
			if (u <= 0 || age > .35) continue;
			const v = min$3(1, u), f = 1 - v ** (star ? 1.1 : 1.73), m = sin$5(v * PI$4);
			const h = 5.81 + .62 * sin$5(a), side = r.wavyFall ? sin$5(v * 6 + a) * 2 : rock ? -.4 : ice ? .26 : 1.05;
			const radiusNow = radius * smooth(u, 0, .136) * (1 - smooth(age, 0, .072));
			const px = x - f * slant + side * m + .025 * wx * m;
			const py = radiusNow * .77 + h * f + (r.siegeArc ? 1.24 * m : 0);
			const pz = z + f * (1 + sin$5(a) * 2) + .32 * m * cos$3(a) + wz * .05 * m;
			const tilt = Math.atan2(slant, h);
			core.add(px, py, pz, radiusNow, radiusNow * (r.glacialSpike ? 2.45 : ice ? 1.38 : 1), radiusNow, ice ? .22 : time * 2.7, a + time, ice ? tilt : time);
			shade.add(x, .055, z, radius * 6 * smooth(v, .39, 1), radius * 4, 1, -PI$4 / 2);
			glow.add(px, py, pz - .27, radiusNow * (rock ? 1.6 : 4.7));
			if (age >= 0) {
				const blast = 1 - smooth(age, 0, .27);
				glow.add(x, .21, z, radius * 8 * blast, 2.1 * radius * blast, 1);
			}
			for (let j = 0; j < num; j++) {
				const w = j * 2.39996 + a, k = fract(73.117 * sin$5(j * 36.743 + a));
				const b = fract(time * (rock ? 1.24 : 2.3) + k * 17);
				if (age > 0) {
					const q = age / .35, d = radius * (.37 + (3.3 + 2.7 * k) * q);
					const y = radius * max$4(.01, q * (4 + 9 * fract(w) - 12 * q));
					const s = .027 * (1 - q) * (.57 + k);
					sparks.add(x + d * cos$3(w), y, z + d * sin$5(w), s, s * (1 + 3 * k), s, j, w, w);
					continue;
				}
				const rad = radiusNow * (.68 + .37 * sin$5(w * 11) + .54 * b);
				const phi = w + time * 2.1 + sin$5(11 * b + 3 * w) * .39 * r.turbulence;
				const lag = b * (star ? 3.4 : rock ? 1.34 : ice ? 2.82 : 4.32);
				const tx = px - lag * slant / h + cos$3(phi) * rad + b * .06 * wx;
				const ty = py + lag + radiusNow * .43 * sin$5(phi * 4);
				const tz = pz + sin$5(phi) * rad + b * .06 * wz;
				const width = (1 - b) * (.013 + .022 * k) * (spread ? .65 : 1);
				sparks.add(tx, ty, tz, width, width * (2 + 8 * k), width, .12 * sin$5(w), 0, tilt + .098 * sin$5(phi));
				if (j % 3 === 0 && !rock) {
					const size = (.083 + .132 * k) * (1 - b) * radiusNow;
					ember.add(tx, ty, tz, size, size * (ice ? 5.16 : 3.17), size, .1 * cos$3(w), 0, tilt + .145 * sin$5(w + time));
				}
				if (j < 26 && !star) {
					const s = radiusNow * (.07 + k * .14);
					splinters.add(px + cos$3(w) * radiusNow, py + (k - .22) * radiusNow * 1.74, pz + sin$5(w) * radiusNow, s, s * (ice ? 4.6 : 1.32), s, time, w, tilt + .43 * sin$5(w));
				}
			}
		}
	};
}
//#endregion
//#region src/effects/classic/airflow.js
function streamlines(g, r, u) {
	const lanes = r.streamLanes ?? 2;
	const mesh = instancedPlane({
		width: 1,
		height: 1,
		segX: [
			150,
			111,
			76,
			45
		][r.lod],
		segY: 1,
		count: lanes * Math.max(2, Math.round((r.density ?? 1) * 8))
	});
	const material = fxMaterial({
		uniforms: u,
		transparent: true,
		side: T.DoubleSide,
		forceSinglePass: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		vertex: `
      uniform float tm,seed,chaos,period,steady;
      uniform vec2 breeze;
      varying vec3 ribbon;
      varying float wet;
      const float tau=6.2831853;
      const float lanes=${lanes}.;
      vec3 streamline(float a,float i,float t,vec2 dir){
        float lane=mod(i,lanes),band=floor(i/lanes);
        float b=t*1.51+lane*(tau/lanes)+seed;
        float face=.82*sin(a*7.9-b*.51)+.38*cos(a*13.8+t*1.37);
        float phi=a*${r.speedLines ? "2.1" : "8.8"}-b+face*.41;
        float curl=sin(phi+face*.48);
        float bunch=sin(3.1415926*a);
        float rad=(.48+1.12*bunch)*(.82+.21*sin(b+1.31))+band*.046;
        float ripple=sin(19.*a+.46*band-1.6*t)*chaos;
        float x=(a-.5)*11.8+.28*cos(phi)*bunch;
        float y=${r.lowAirflow ? "1.36" : "2.45"}+rad*curl+face*.53+.17*ripple+.055*band;
        float z=rad*cos(phi)+.61*sin(a*4.3-b)+ripple*.16;
        vec2 XZ=mat2(dir.x,dir.y,-dir.y,dir.x)*vec2(x,z);
        return vec3(XZ.x,max(.13,y),XZ.y);
      }
      void main(){
        float i=float(gl_InstanceID),band=floor(i/lanes),n=fract(i*.618+seed);
        float speed=length(breeze);
        vec2 dir=speed>.1?normalize(breeze):vec2(1.,0.);
        float time=tm*(.61+.083*speed);
        float a=uv.x,p=tm/period;
        float flow=steady>.5?fract(.26*time+n*.46+seed):p*1.34-.18;
        float crest=abs(a-flow);
        if(steady>.5)crest=min(crest,1.-crest);
        float width=exp(-19.*crest*crest);
        vec3 h=streamline(a,i,time,dir);
        vec4 v=modelViewMatrix*vec4(h,1.);
        vec2 tangent=(modelViewMatrix*vec4(streamline(a+.002,i,time,dir)-h,0.)).xy;
        float radius=band<.5?.24+.25*width:.032+.047*n;
        v.xy+=normalize(vec2(-tangent.y,tangent.x)+vec2(.00001))*radius*position.y*2.;
        ribbon=vec3(a,position.y*2.,band);
        wet=pow(max(0.,sin(3.141593*a)),1.6)*(.25+.75*width);
        if(steady<.5)wet*=1.-smoothstep(.15,.43,crest);
        gl_Position=projectionMatrix*v;
      }`,
		fragment: `
      varying vec3 ribbon;
      varying float wet;
      uniform vec3 lo,mid,hi;
      uniform float tm;
      void main(){
        float u=ribbon.x,v=ribbon.y;
        float h=abs(v+.068*sin(u*54.-4.*tm));
        float w=max(.025,.68*fwidth(v));
        float bound=1.-smoothstep(.71,1.,abs(v));
        float powder=exp(-4.3*h*h);
        float spine=.054/max(w,.054)*(1.-smoothstep(.0,.062+w,h));
        float thread=abs(v-.32*sin(u*12.7-tm*1.3));
        float edge=.024/max(w,.024)*(1.-smoothstep(.0,.034+w,thread));
        float light=powder*.125+spine*.92+edge*.49;
        if(ribbon.z>.5)light=(powder*.14+spine*.62)/(1.+.21*ribbon.z);
        vec3 c=mix(mix(lo,mid,.71),hi,smoothstep(.03,.61,light));
        gl_FragColor=vec4(c*1.4,min(1.,bound*light*wet));
      }`
	});
	const obj = new T.Mesh(mesh, material);
	obj.name = "Advected streamlines";
	obj.frustumCulled = false;
	obj.renderOrder = 5;
	g.add(obj);
}
function airflow(g, r) {
	const val = (value) => ({ value });
	const [lo, mid, hi] = r.colors.map((c) => new T.Color(c));
	const u = {
		tm: val(0),
		seed: val(r.seed % 71 * .031),
		chaos: val(r.turbulence ?? 1),
		period: val(r.duration),
		steady: val(+r.loop),
		lo: val(lo),
		mid: val(mid),
		hi: val(hi),
		breeze: val(new T.Vector2())
	};
	streamlines(g, r, u);
	const dust = instancedPlane({ count: Math.max(16, Math.floor(870 * (r.density ?? 1))) });
	const o = new T.Mesh(dust, fxMaterial({
		uniforms: u,
		blending: T.AdditiveBlending,
		transparent: true,
		depthWrite: false,
		vertex: `
      uniform float tm,seed,chaos,period,steady;
      uniform vec2 breeze;
      varying vec3 q;
      float rnd(float n){return fract(sin(mod(n*473.01,733.14))*9437.687);}
      void main(){
        float i=float(gl_InstanceID)+seed*31.,a=rnd(i),b=rnd(i+5.73),c=rnd(i+73.2);
        float speed=length(breeze);
        float t=tm*(.12+speed*.019);
        float u=steady>.5?fract(t*(1.+c)+a):tm/period*1.24-.24*a;
        float rad=(.11+2.01*b)*(.74+.26*sin(4.1*t+a*7.3));
        float phi=a*14.1+u*7.3-seed*2.7-t*1.91+b;
        vec2 dir=speed>.1?normalize(breeze):vec2(1.,0.);
        vec2 p=mat2(dir.x,dir.y,-dir.y,dir.x)*vec2((u-.5)*11.,rad*cos(phi));
        float y=2.38+rad*sin(phi)+.71*chaos*cos(phi*.43+b);
        vec4 v=modelViewMatrix*vec4(p.x,max(.07,y),p.y,1.);
        v.xy+=mat2(dir.x,-dir.y,dir.y,dir.x)*(position.xy*vec2(.035+.088*b,.022+.019*c));
        q=vec3(position.xy,(.25+.7*c)*smoothstep(0.,.26,u)*(1.-smoothstep(.69,1.,u)));
        gl_Position=projectionMatrix*v;
      }`,
		fragment: `
      uniform vec3 mid,hi;
      varying vec3 q;
      void main(){
        float d=dot(q.xy,q.xy);
        gl_FragColor=vec4(mix(mid,hi,.57),exp(-5.3*d)*q.z);
      }`
	}));
	o.name = "Entrained grains";
	o.frustumCulled = false;
	o.renderOrder = 6;
	g.add(o);
	return (t, x, z) => {
		u.tm.value = t;
		u.breeze.value.set(x, z);
	};
}
//#endregion
//#region src/effects/classic/restoration.js
const upgrades = new Map(Object.entries({
	meteor: (r) => r.classicMeteor ? null : skyfall,
	wind: () => airflow,
	steps: (r) => r.trackVariant == null ? null : renderTrack,
	vortex: (r) => r.waterVortex ? renderWhirlpool : null,
	flame: (r) => r.classicFlame ? null : renderHearth,
	shield: (r) => r.aureoleWard ? legacyAureole : null
}));
function renderTrack(group, recipe) {
	return tracks(group, {
		...recipe,
		variant: recipe.trackVariant
	});
}
function renderWhirlpool(group, recipe) {
	return current(group, {
		...recipe,
		variant: 2
	});
}
function renderHearth(group, recipe) {
	return hearth(group, recipe, true);
}
function updatedRecipe(recipe) {
	return recipe.mod ? null : upgrades.get(recipe.kind)?.(recipe) ?? null;
}
//#endregion
//#region src/effects/classic/camera.js
const { sin: sin$4, PI: PI$3, max: max$3, min: min$2, abs } = Math, tau$4 = 2 * PI$3;
const clip = (u) => min$2(1, max$3(0, u));
const ease = (t, a, b) => {
	const u = clip((t - a) / (b - a));
	return u * u * (3 - 2 * u);
};
function meteorMove(_state, frame, phase, _travel, _gate, _sign, reach) {
	const overhead = (1 - ease(phase, .16, .51)) * reach;
	frame.aim += 1.38 * overhead;
	frame.zoom -= .12 * overhead;
}
function arrowNoise(seed, sample) {
	const value = sin$4(68.138 * sample + seed * .671) * 31337.375;
	return value - Math.floor(value);
}
function arrowAnchor(s, subject, seconds, target) {
	if (!subject.parent || subject.name !== "Flight anchor") return subject.getWorldPosition(target);
	const seed = s.seed ?? s.id;
	const clock = seconds / (2.32 + arrowNoise(seed, 47) * .44);
	const bounce = !!s.reboundPath;
	const hit = s.earlyContact ? .42 : .79;
	const u = clip(clock / hit);
	const f = bounce ? clock < .19666667 ? clock / .59 : clock < .86333333 ? 1 / 3 + (clock - .19666667) * .5 : 2 / 3 + (clock - .86333333) / .41 : (u * .82 + .18 * u * u) * .89 + max$3(clock - hit, 0) * 1.3;
	const [wx, wz] = air(s, seconds / ((s.rate ?? 1) * (s.energy ?? 1)));
	const height = bounce ? abs(sin$4(tau$4 * f * 1.5)) * (2.99 - .89 * f) - .9 : sin$4(PI$3 * f) * (1.12 + .55 * arrowNoise(seed, 7));
	target.set((f - .5) * 6.92, 1.31 + height + .018 * wx * f, .41 * sin$4(tau$4 * f) + wz * f * .11);
	return subject.parent.localToWorld(target);
}
//#endregion
//#region src/effects/cinema/infernoNoise.js
function octave(next, d, amp, n, density, ridge) {
	const samples = new Float32Array(d ** 3);
	for (let i = 0; i < samples.length; i++) samples[i] = next() - .5;
	const lo = new Uint8Array(n), hi = new Uint8Array(n), weight = new Float64Array(n);
	for (let i = 0; i < n; i++) {
		const x = i * d / n, l = Math.floor(x), a = x - l;
		lo[i] = l;
		hi[i] = (l + 1) % d;
		weight[i] = a * a * (3 - 2 * a);
	}
	function slice(rows, z) {
		for (let y = 0; y < d; y++) {
			const base = (z * d + y) * d;
			for (let x = 0; x < n; x++) {
				const f = weight[x];
				rows[y * n + x] = samples[base + lo[x]] * (1 - f) + samples[base + hi[x]] * f;
			}
		}
	}
	let front = new Float64Array(d * n), back = new Float64Array(d * n), plane = 0, j = 0;
	slice(front, 0);
	slice(back, 1);
	for (let z = 0; z < n; z++) {
		if (plane !== lo[z]) {
			const tmp = front;
			front = back;
			back = tmp;
			plane = lo[z];
			slice(back, hi[z]);
		}
		const tz = weight[z];
		for (let y = 0; y < n; y++) {
			const a = lo[y] * n, b = hi[y] * n, ty = weight[y];
			for (let x = 0; x < n; x++) {
				const near = (1 - ty) * front[a + x] + ty * front[b + x];
				const far = (1 - ty) * back[a + x] + ty * back[b + x];
				const h = near * (1 - tz) + far * tz;
				density[j] += h * amp;
				ridge[j++] += Math.abs(h) * amp;
			}
		}
	}
}
let volumeBytes;
function turbulenceTexture() {
	const n = 96, count = n * n * n;
	if (!volumeBytes) {
		const next = lcg(4718593);
		const density = new Float32Array(count), ridge = new Float32Array(count);
		for (let d = 4, amp = 1.16; d <= 64; d *= 2, amp *= .57) octave(next, d, amp, n, density, ridge);
		const packed = volumeBytes = new Uint8Array(count * 2);
		for (let j = 0; j < count; j++) {
			packed[j * 2] = Math.max(0, Math.min(255, 128 + density[j] * 220));
			packed[j * 2 + 1] = Math.min(255, ridge[j] * 380);
		}
	}
	const f = new T.Data3DTexture(volumeBytes, n, n, n);
	f.format = T.RGFormat;
	f.minFilter = f.magFilter = T.LinearFilter;
	f.wrapS = f.wrapT = f.wrapR = T.RepeatWrapping;
	f.unpackAlignment = 1;
	f.needsUpdate = true;
	return f;
}
//#endregion
//#region src/effects/cinema/infernoVolume.js
const intersectFunnel = `vec3 rd=normalize(back-eye);
      vec3 origin=eye-vec3(0.,halfBox.y,0.);
      vec3 inv=sign(rd+1.e-7)/max(abs(rd),vec3(.000001));
      vec3 a=(-halfBox-origin)*inv,b=(halfBox-origin)*inv;
      vec3 front=min(a,b),rear=max(a,b);
      float nearT=max(0.,max(front.x,max(front.y,front.z)));
      float endT=min(rear.x,min(rear.y,rear.z));
      if(endT<=nearT)discard;
      // Bound the visible range before marching. This keeps fine structure
      // close to the ground even when the wind bends the top far off axis.
      bool compact=funnel<2.;
      float den=dot(rd.xz,rd.xz);
      if(den>.035){
        float at=-dot(eye.xz,rd.xz)/den;
        float centerHeight=clamp((eye.y+rd.y*at)/funnel,0.,1.);
        float approx=min(1.,centerHeight+.47*abs(rd.y)+.07);
        float extent=compact?3.1:radius(approx)*1.84+.4+.115*length(breeze)*approx*approx;
        float halfSpan=extent/sqrt(den);
        nearT=max(nearT,at-halfSpan);
        endT=min(endT,at+halfSpan);
      }
      if(endT<=nearT)discard;`;
const flameDensity = (s, eco) => `// Flame envelope, two separated helical tubes and the low toroidal
        // roll all share a single extinction/emission integration pass.
        float body=radial-.83-.34*curl-turb*.93;
        float lead=length(cell-vec2(1.05+warp*.34,.28*curl))-${s.dragonVortex ? ".39" : ".229"}-.12*fine.y;
        ${eco ? "float satellite=lead;" : `
        float lee=length(cell+vec2(.73+.32*curl,1.01+warp*.61))-.125-.13*fine.x;
        float satellite=softUnion(lead,lee,.16);`}
        float rolling=length(vec2(len-.91-warp*.24,p.y-.16-.17*curl))-.16;
        float field=softUnion(body,satellite,.31);
        field=softUnion(field,rolling*1.69,.17);
        float sheet=exp(-abs(field+.026+.18*fizz.x)*8.6);
        float core=-field;
        float hot=core+.14*large.y+.15*fine.y+.1*fizz.y+.16*sheet;
        float fray=h+.17*turb-.05*curl;
        float cap=1.-smoothstep(.76,1.,fray);
        float metal=1.-smoothstep(.26,.9,h);

        float collar=exp(-h*22.);
        float ashes=smoothstep(.31,.83,fray)*smoothstep(-.72,.18,core)*(.89+.91*large.y);
        float fireFront=smoothstep(-.34,.4,hot)*smoothstep(-.48,.57,core+.14);
        float edgeFall=1.-smoothstep(.9,1.,h);
        float matter=(fireFront*(1.-.33*h)+ashes*.55+sheet*.12)*cap*edgeFall;
        if(matter<.002)continue;`;
const scatterLight = (s, hero, water) => `float oxygen=clamp(.40+.42*hot+.21*large.y+.24*fine.x+.16*fizz.x+.03*collar-.115*h,0.,1.);
        float tongue=clamp(.53+.5*hot+.19*curl+.15*fine.y+.027*collar-h*.37,0.,1.);
        float fuel=mix(oxygen,tongue,.62);
        float bod=clamp(fuel*1.04+.095*metal-.03*collar-.055,0.,1.);
        float charred=smoothstep(.06,.41,bod);
        vec3 col=mix(soot,shadowHue*.48,charred);
        col+=warm*pow(bod,2.)*1.08+brightHue*pow(bod,3.7)*2.34+coreHue*pow(bod,8.1)*2.95;
        col*=.18+.82*(1.-smoothstep(.53,1.0,fray));
        col=mix(col,soot*(1.+large.y),smoothstep(.47,.99,fray)*smoothstep(.10,.68,.67-bod));
        // A short up-light probe approximates self-shadow. Reuse the
        // coarser density when the emitter is too distant for penumbrae.
        vec3 normal=normalize(vec3(lateral.x,.26+.36*fine.y,lateral.y));
        float incident=.48+.49*dot(normal,keyLight);
        ${hero ? `
        float cover=texture(flowTex,loc*.32+phase+vec3(-.073,.081,.047)).r;
        float occlusion=1.-.61*smoothstep(.35,.91,cover+.23*core);
        ` : "float occlusion=.82-.21*large.x;"}
        float lightWrap=.19+incident*occlusion+.17*backlit;
        float rib=sheet*(.52+.46*fine.y+.29*fizz.x);
        vec3 scatter=mix(soot,scatterHue,clamp(.42+fine.x*.41+.83*turb+.24*curl+.22*radial,0.,1.));
        scatter=scatter*lightWrap+coreHue*rib*(.15+.47*incident);
        ${water ? "scatter+=coreHue*pow(max(0.,fizz.y+.38),3.)*sheet*.88;" : ""}
        ${s.stormVortex ? "scatter+=coreHue*exp(-abs(fine.x+.05)*72.)*sheet*(1.+5.*pow(pulse,11.));" : ""}
        // Below the flame cap, thin hot reaction fronts wrap around pockets
        // of soot. Warm light leaks into the overhanging cooler vortices.
        col*=.67+.27*occlusion;
        col+=brightHue*sheet*(.14+.59*metal)*lightPulse;
        col+=coreHue*pow(bod,5.)*rib*.77;
        col+=warm*ashes*incident*occlusion*.27;
        col=mix(scatter,col,fire);`;
function funnelVolume(part, { s, water, eco, hero, dust }) {
	part(new T.BoxGeometry(2, 2, 2), `
    varying vec3 eye,back,halfBox;
    void main(){
      halfBox=vec3(3.2+.11*abs(breeze.x),funnel*.5,3.2+.11*abs(breeze.y));
      eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
      back=position*halfBox+vec3(0.,halfBox.y,0.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(back,1.);
    }`, `
    precision highp sampler3D;
    varying vec3 eye,back,halfBox;
    uniform sampler3D flowTex;
    uniform float quality;
    float randPixel(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    // Signed distances are expressed in local funnel radii. A polynomial
    // union avoids hard seams where independent circulation cells meet.
    float softUnion(float a,float b,float k){
      float h=max(k-abs(a-b),0.)/k;
      return min(a,b)-.25*k*h*h;
    }
    void main(){
      ${intersectFunnel}
      float dt=(endT-nearT)/quality;
      float dist=nearT+dt*randPixel(gl_FragCoord.xy);
      vec3 light=vec3(0.);
      float through=1.;
      float t=clock;
      float fire=smoothstep(.15,.83,burn);
      vec3 warm=mix(shadowHue,brightHue,.26);
      vec3 soot=mix(shadowHue*.16+vec3(.032,.036,.042),vec3(.016,.012,.011),fire);
      float scatterExt=3.1*pow(max(weight,.1),.68);
      float pulse=.5+.5*sin(clock*2.7+phase);
      vec3 keyLight=normalize(vec3(-.69,.67,.26));
      float backlit=pow(max(0.,dot(-rd,keyLight)),4.);
      float warpScale=.52+.71*chaos;
      float fineScale=.32+.68*chaos;
      float lightPulse=.71+pulse*.29;
      vec3 scatterHue=brightHue*.79+coreHue*.17;
      float attenuation=-dt*scatterExt;
      for(int i=0;i<82;i++){
        if(dist>endT||through<.012)break;
        vec3 p=eye+rd*dist;dist+=dt;
        float h=clamp(p.y/funnel,0.,1.);
        vec2 lateral=p.xz-axis(h);
        float len=length(lateral);
        float span=compact?2.33*pow(.08+h,.58):radius(h);
        if(len>span*2.05+.19)continue;
        float radial=len/span;
        float angle=h*${s.dragonVortex ? "13.5" : water ? "8.2" : dust ? "9.5" : "10.6"}-t*2.35+.31*sin(h*9.13-t*2.18);
        vec2 twisted=swing(angle)*lateral;
        // The large eddy drags the fine field with it. Differential rotation
        // folds the illuminated shell back into the cooler outer smoke.
        vec3 loc=vec3(twisted.x,p.y*.68-t*.81,twisted.y);
        vec2 large=texture(flowTex,loc*.32+phase).rg-.5;
        float warp=large.x*warpScale;
        vec2 shear=swing(.43*radial+warp*.9+angle*.22)*twisted;
        vec3 q=vec3(shear.x,p.y*.63-.78*t,shear.y)+vec3(large.x,large.y,-large.x)*.31*chaos;
        vec2 fine=texture(flowTex,q*vec3(1.48,.61,1.64)+phase).rg-.5;
        vec2 fizz=${eco ? "fine*.44" : "texture(flowTex,q*3.79+fine.y*.11-vec3(0.,.61*t,0.)).rg-.5"};
        float turb=warp+(.54*fine.x+.21*fizz.x)*fineScale;
        float curl=sin(atan(twisted.y,twisted.x+.00001)*3.+turb*2.3+1.25*radial+h*2.1);
        vec2 cell=twisted/span+vec2(fine.y,fine.x)*.21*chaos;
        ${flameDensity(s, eco)}

        ${scatterLight(s, hero, water)}
        float trans=exp(attenuation*matter);
        light+=through*(1.-trans)*col;
        through*=trans;
      }
      float alpha=1.-through;
      if(alpha<.005)discard;
      gl_FragColor=vec4(max(light/alpha,vec3(0.)),alpha);
      END_COLOR
    }`, 4, {
		side: T.BackSide,
		depthTest: false
	});
}
//#endregion
//#region src/effects/cinema/inferno.js
const flowField = `
uniform float clock, chaos, weight, funnel, burn, phase;
uniform vec2 breeze;
uniform vec3 shadowHue, brightHue, coreHue;
const float TAU=6.28318530718;
vec2 axis(float h){
  return .108*breeze*h*h+chaos*h*vec2(.237*sin(h*7.1-clock*1.86)+.085*cos(h*12.6+clock*2.7),.26*cos(h*8.6-clock*1.65));
}
float radius(float h){
  return .335+.69*h+.49*h*h+.67*exp(-h*17.)+.029*chaos*sin(clock*3.4-h*15.);
}
mat2 swing(float x){float c=cos(x),s=sin(x);return mat2(c,s,-s,c);}
`;
function inferno(group, s) {
	const water = !!s.waterVortex, down = !!s.basinVortex;
	const fire = !!s.fireVortex, magic = !fire && !s.plainVortex;
	const lod = s.lod ?? 0, eco = lod >= 2 || s.quality === "eco", hero = lod === 0 && !eco;
	const dust = !!s.dustVortex, petals = !!s.petalVortex;
	const rnd = lcg(s.seed);
	const v = (value) => ({ value });
	const u = {
		clock: v(0),
		phase: v(rnd() * 53),
		chaos: v(s.turbulence ?? 1),
		breeze: v(new T.Vector2()),
		weight: v(s.density ?? 1),
		shadowHue: v(new T.Color(s.colors[0])),
		brightHue: v(new T.Color(s.colors[1])),
		coreHue: v(new T.Color(s.colors[2])),
		flowTex: v(turbulenceTexture()),
		burn: v(fire ? 1 : magic ? .63 : water ? .06 : 0),
		funnel: v(down ? 1.54 : 5.94),
		quality: v(s.lod === 3 ? 19 : s.lod === 2 ? 27 : s.lod === 1 ? 40 : s.quality === "eco" ? 36 : s.quality === "ultra" ? 82 : 58)
	};
	function part(geometry, vert, frag, order, options = {}) {
		const material = fxMaterial({
			uniforms: u,
			transparent: true,
			depthWrite: false,
			forceSinglePass: true,
			vertex: flowField + vert,
			fragment: flowField + frag.replace(/END_COLOR/g, ""),
			...options
		});
		const m = new T.Mesh(geometry, material);
		m.frustumCulled = false;
		m.renderOrder = order;
		group.add(m);
		return m;
	}
	const settings = {
		s,
		water,
		fire,
		eco,
		hero,
		dust,
		petals,
		rnd
	};
	funnelVolume(part, settings);
	contact(part);
	embers(part, settings);
	sheets(part, settings);
	return (time, wx = 0, wz = 0) => {
		u.clock.value = (down ? -1 : 1) * time * (fire ? .91 : .73) + u.phase.value;
		u.breeze.value.set(wx, wz);
	};
}
function contact(part) {
	const floor = part(new T.PlaneGeometry(5.62, 5.62), `
    varying vec2 uv0;
    void main(){uv0=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `, `
    precision highp sampler3D;
    uniform sampler3D flowTex; varying vec2 uv0;
    void main(){
      float r=length(uv0);
      vec2 uv=swing(clock*.29+r*1.3)*uv0;
      vec2 f=texture(flowTex,vec3(uv*1.63,clock*.13)).rg;
      float grains=texture(flowTex,vec3(uv0*7.4,phase)).r;
      float ring=exp(-6.*abs(r-.55+.24*(f.x-.5)));
      float factor=clamp((.88+f.x*.42-r)*.77,0.,1.);
      float coals=smoothstep(.54,.91,grains*.5+f.y*.51)*ring;
      float a0=atan(uv.y,uv.x+.0001);
      float grooves=abs(sin(a0*6.+8.9*r+2.7*f.x+.47*grains));
      float wake=exp(-grooves*9.2)*ring*(.51+.45*f.y);
      coals+=wake*.47;
      vec3 col=shadowHue*factor*.29+brightHue*(factor*factor+coals*2.)+coreHue*coals*coals*1.46;
      float a=clamp(.56*factor+.55*ring+coals+.31*wake,0.,1.)*(1.-smoothstep(.71,1.,r));
      gl_FragColor=vec4(col,a*(.35+.64*burn));
      END_COLOR
    }`, 2, {
		side: T.DoubleSide,
		blending: T.AdditiveBlending
	});
	floor.rotation.x = -Math.PI * .5;
	floor.position.y = .024;
}
function embers(part, { s, water, fire, eco, dust, petals, rnd }) {
	const n = Math.max(16, Math.floor((fire ? 1360 : 650) * (s.density ?? 1) * (eco ? .45 : 1)));
	const attrs = new Float32Array(n * 4);
	for (let i = 0; i < attrs.length; i++) attrs[i] = rnd();
	part(instancedPlane({
		count: n,
		attributes: { seed4: [attrs, 4] }
	}), `
    attribute vec4 seed4;
    varying vec2 vUV;
    varying vec4 mote;
    vec3 stream(float age,vec4 s,float kind){
      float a=s.x*TAU+age*(9.6+s.w*4.)-clock*.97;
      float b=.22+.78*s.w+.48*sin(6.7*age+s.y*TAU)*chaos;
      float h=age*(.32+.74*s.z);
      float r=radius(h)*(.93+s.z*.63)+b*.92+age*s.w*.39;
      if(kind>.5){
        // Rolling fragments thrown from the base curve back under gravity.
        h=max(0.,h-.57*age*age);
        r=.51+age*(1.74+1.24*s.x)+b*.39;
        a-=age*6.4;
      }
      if(funnel<2.)r=2.*sqrt(max(age,0.))*s.z+.12;
      vec2 xz=axis(h)+r*vec2(cos(a),sin(a))+.15*breeze*age*age;
      return vec3(xz.x,h*funnel+.12*sin(2.*a)*age,xz.y);
    }
    void main(){
      float speed=.20+seed4.x*.38;
      float age=fract(seed4.y+clock*speed);
      float ash=step(${petals ? ".57" : dust ? ".73" : ".91"},seed4.w);
      vec3 p=stream(age,seed4,ash);
      vec3 prev=stream(age-.004*speed,seed4,ash);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 path=(modelViewMatrix*vec4(p-prev,0.)).xy;
      vec2 normal=normalize(path+vec2(.0001));
      float flake=cos(clock*5.2+seed4.x*27.);
      if(ash>.5)normal=swing(clock*3.7+seed4.y*9.)*normal;
      float w=(.0058+.008*seed4.x*seed4.x)*(1.+ash*${petals ? "4." : "1.42"})*length(modelViewMatrix[0].xyz);
      float trail=length(path)*(.62+seed4.y*1.56)*(1.-ash);
      mv.xy+=vec2(normal.y,-normal.x)*position.x*w*(1.-ash*.49*abs(flake))+normal*position.y*(w+trail);
      gl_Position=projectionMatrix*mv;
      vUV=position.xy;
      float energy=seed4.z*.53+.47*(1.-age);
      float behind=smoothstep(-1.3,1.1,(modelViewMatrix*vec4(p.x,0.,p.z,0.)).z);
      float fade=smoothstep(.0,.061,age)*(1.-smoothstep(.58,.99,age))*(.71+.28*sin(clock*10.+seed4.x*161.));
      mote=vec4(energy,fade*(.41+.59*behind)*smoothstep(.0,.12,p.y),ash,flake);
    }`, `
    varying vec2 vUV;
    varying vec4 mote;
    void main(){
      vec2 p=vUV;
      float tip=length(vec2(p.x,p.y-.32));
      float d=length(vec2(p.x*(1.-p.y*.35),p.y));
      float alpha=(1.-smoothstep(.08,1.,d))*(.62+.51*exp(-tip*4.));
      vec3 color=mix(shadowHue,brightHue,mote.x)*2.65+coreHue*pow(mote.x,3.)*1.8;
      if(mote.z>.5){
        float edge=abs(p.x+.21*p.y)+abs(p.y-.13*p.x)*.71;
        alpha=1.-smoothstep(.48,.92,edge);
        color=${petals ? "mix(shadowHue,coreHue,.58+.36*mote.w)" : dust ? "mix(shadowHue*.14,brightHue*.51,mote.x)" : water ? "coreHue*.82" : "shadowHue*.061+brightHue*.35*smoothstep(.35,.91,edge)"};
      }
      gl_FragColor=vec4(color,alpha*mote.y*1.17);
      END_COLOR
    }`, 13, { side: T.DoubleSide });
}
function sheets(part, { s, water, eco, hero, dust, rnd }) {
	if (!eco) {
		const count = Math.max(4, Math.min(46, Math.round((hero ? 27 : 16) * (s.density ?? 1))));
		const trail = instancedFromOwned(new T.PlaneGeometry(1, 1, hero ? 42 : 25, 1));
		const random4 = new Float32Array(count * 4);
		for (let i = 0; i < random4.length; i++) random4[i] = rnd();
		trail.setAttribute("eddy", new T.InstancedBufferAttribute(random4, 4));
		trail.instanceCount = count;
		part(trail, `
      attribute vec4 eddy;
      varying vec4 st; varying vec2 trailState;
      vec3 drift(float u,float life){
        float h=life*(.64+.47*eddy.y)+(u-.5)*(.11+.26*eddy.z);
        float a=eddy.x*TAU+h*${s.dragonVortex ? "-13.5" : water ? "-8.2" : dust ? "-9.5" : "-10.6"}+clock*2.35;
        float hook=sin(5.*u+eddy.z*TAU+clock*.87);
        a+=.29*hook-.36*u*u-.17*chaos*sin(3.*u+clock+eddy.w*TAU);
        float r=radius(max(h,0.))*(1.12+.32*eddy.w)+.13+.56*eddy.y+.14*hook;
        if(funnel<2.)r=2.15*sqrt(max(0.,h))+.47*eddy.w;
        vec2 lateral=axis(h)+r*vec2(cos(a),sin(a));
        return vec3(lateral.x,h*funnel+.12*hook,lateral.y);
      }
      void main(){
        float u=uv.x;
        float life=fract(eddy.w+clock*(.13+.13*eddy.x));
        vec3 p=drift(u,life),delta=drift(u+.003,life)-p;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 tangent=(modelViewMatrix*vec4(delta,0.)).xy;
        vec2 side=normalize(vec2(-tangent.y,tangent.x)+vec2(.0001));
        float nearSide=(modelViewMatrix*vec4(p.x,0.,p.z,0.)).z;
        float width=.036+.146*eddy.z;
        mv.xy+=side*position.y*2.*width*sin(u*3.141592)*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
        float front=smoothstep(-1.3,.18,nearSide);
        float vis=smoothstep(.02,.21,life)*(1.-smoothstep(.68,.98,life));
        vis*=smoothstep(.04,.31,p.y)*(1.-smoothstep(.78*funnel,funnel,p.y));
        st=vec4(u,position.y*2.,vis*(.11+.89*front),eddy.x);
        trailState=vec2(eddy.y,eddy.z);
      }`, `
      precision highp sampler3D;
      uniform sampler3D flowTex;
      varying vec4 st; varying vec2 trailState;
      void main(){
        if(st.z<.006)discard;
        float u=st.x;
        vec2 f=texture(flowTex,vec3(u*.79-clock*.28,st.y*.094+st.w,trailState.x+clock*.16)).rg;
        float d=abs(st.y+.51*(f.x-.5)+.063*sin(u*33.+clock*3.));
        float haze=pow(max(0.,1.-d),2.);
        float vein=exp(-19.*d);
        float split=exp(-abs(d-.41+.29*f.x)*31.)*f.y;
        float taper=sin(u*3.141592);
        float a=(.45*haze+.76*vein+.59*split)*taper*st.z*(.31+.93*f.x);
        vec3 color=mix(shadowHue,brightHue,.44+.5*f.y)+coreHue*(.47+vein+.33*split);
        gl_FragColor=vec4(color*(.8+.41*burn),a*${s.style === "natural" ? ".45" : "1."});
        END_COLOR
      }`, 9, {
			side: T.DoubleSide,
			blending: T.AdditiveBlending
		});
	}
}
//#endregion
//#region src/effects/cinema/hydroWeather.js
function weather(ctx, snow) {
	const { recipe, mod, density, stream, hot, draw, drop, mist, pool, rings } = ctx;
	const hail = !!recipe.hailFall || !!recipe.pelletRain, drip = !!recipe.dripFall;
	const n = drip ? 1 : snow ? recipe.lightSnow ? 4200 : 8400 : hail ? 1400 : recipe.drizzleRain ? 7400 : 14200;
	const factor = density * (mod ? .41 : 1);
	if (!mod && !snow && (!hot || drip)) pool(drip ? 2.54 : 4.7, drip ? .79 : .58, true);
	const flow = `
      vec2 gust=breeze*.57;
      if(${particleConditions.gustyWeather})gust+=vec2(3.2,.25);
      float speed=${snow ? ".112+.132*d" : hail ? ".81+.43*b" : drip ? "1." : "1.12+.92*b"};
      float age=fract(a+t*speed);
      vec2 ground=(vec2(b,c)-.5)*vec2(22.,20.);
    `;
	if (snow) {
		draw("drifting flakes", {
			order: 10,
			count: n * factor,
			columns: 1,
			rows: 1
		}, flow + `
        p.xz=ground+gust*(age-.5)*3.1;
        p.xz+=polar(b*tau+t*(1.7+d))*(.13+.44*e)*detail;
        p.x+=.22*sin(3.7*age+b*14.+t*.73)*detail;
        p.y=.018+10.*(1.-age);
        if(${particleConditions.groundSnow})p.y*=.18;
        velocity=vec3(gust.x*.62+cos(t*3.+c*tau),-1.6-d*1.7,gust.y*.51);
        float nearBlur=smoothstep(-4.8,-1.6,(modelViewMatrix*vec4(p,1.)).z);
        float width=.007+.022*pow(e,2.6);
        size=vec2(width,width*(1.05+.095*length(gust)))*(1.+nearBlur*4.);
        size.x*=.57+.43*abs(sin(t*(4.+f*4.)+b*tau));
        pInfo=vec4(nearBlur,e,c,life(age)*(.47+.51*e)*(1.-.59*nearBlur));
      `, `
        float r=length(q);
        float b=pInfo.x;
        float sparkle=.72+.27*sin(pInfo.y*77.+t*3.);
        col=mix(tint*.62,light,.46+pInfo.z*.44)*sparkle;
        if(${particleConditions.darkSnow}) col*=.24;
        alpha*=(1.-smoothstep(.21*(1.-b),1.,r));
      `);
		if (!mod && recipe.blizzardMist) mist(95, 5.3, 1.4, "pInfo.w*=.66;");
		return;
	}
	const impactSeed = stream.key;
	if (!mod && !drip && !hot) draw("landing impacts", {
		order: 3,
		count: 760 * factor,
		columns: 1,
		rows: 1
	}, flow + `
      float age2=age/.43;
      if(age2>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      p.xz=ground*.59+q*(.026+.30*age2);
      p.y=.057;
      pInfo=vec4(age2,b,f,.71*life(age2));
    `, `
      float d=length(q)-.7;
      float rim=exp(-132.*d*d)+.53*exp(-136.*(d+.23)*(d+.23));
      col=mix(tint*.23,light,.71);
      alpha*=rim*(.45+.49*q.y);
    `);
	stream.key = impactSeed;
	draw("wind-driven rain", {
		order: 9,
		count: drip ? 1 : n * factor,
		columns: 1,
		rows: 1
	}, flow + `
      float z=age;
      if(j<floor(2200.*coverage*mix(1.,.41,extra)+.5))ground*=.59;
      p.xz=ground+gust*(age-1.)/speed;
      p.y=11.*(1.-age)+.012;
      if(extra>.5&&${particleConditions.compactSpray}){p.xz*=.17;p.y*=.54;}
      velocity=vec3(gust.x,-11.*speed,gust.y);
      float strength=.48+.51*f;
      float w=.0044+.0048*e;
      float l=.062+.17*f;
      ${recipe.drizzleRain ? "l*=.48;strength*=.62;" : ""}
      ${recipe.needleRain ? "l*=2.6;w*=2.4;" : ""}
      ${hail ? `
        z=min(1.,age/.73);p.y=10.*(1.-z)+.025;
        if(age>.73){
          float rebound=(age-.73)/.27;
          p.y+=bell(rebound)*(.14+.69*c);
          p.xz+=polar(a*tau)*rebound*.37;
        }
        w=(${particleConditions.broadDroplets}?.043:.019)*(.61+f);l=w*(1.+step(.73,age)*.19);
        if(${particleConditions.longDroplets})l*=5.;
      ` : ""}
      ${drip ? `
        age=fract(t);
        p.xz=gust*.054*(age-1.);p.y=5.1*(1.-age*age)+.04;
        w=.054;l=.064+.1*age;
      ` : ""}
      size=vec2(w,l);
      pInfo=vec4(age,b,c,strength*smoothstep(.0,.08,age));
    `, hail || drip ? drop : `
      float d=abs(q.x+.08*(1.-q.y*q.y));
      float w=sat(1.2-d*1.7);
      float trail=(1.-q.y*q.y)*(.63+.36*q.y);
      col=mix(tint*.54,light,.42+.45*pInfo.y);
      col=mix(col,tint*1.7+light*pInfo.z,hot);
      alpha*=w*trail*.81;
    `);
	if (!mod && !hot) {
		stream.key = impactSeed;
		if (drip) rings(1, 2.9, "age=fract(t);radius=.12+age*2.65;");
		draw("rebounding spray", {
			order: 7,
			count: drip ? 156 : 2200 * factor,
			columns: 1,
			rows: 1
		}, flow + `
        float z=age/.24;
        ${drip ? "z=fract(t-.12*a)/.43;ground=vec2(0.);" : ""}
        vec2 bounce=polar(b*32.)*(.06+c*.18);
        p.xz=ground*.59+bounce*z;
        p.y=.032+bell(z)*(.028+.19*e);
        velocity=vec3(bounce.x,.34*(.5-z),bounce.y);
        size=vec2(.006+.004*d,.014+.021*f)*${drip ? "1.8" : "1."};
        pInfo.w=life(z)*.86;
      `, drop);
	}
	if (!mod && recipe.lensRain) draw("lens refraction", {
		order: 12,
		count: 73,
		columns: 1,
		rows: 1
	}, `
        float z=fract(a+t*(.086+.12*b));
        vec4 lens=vec4((vec2(b,1.-z)-.5)*vec2(2.55,1.66)+.014*polar(t*1.6+c),-2.,1.);
        p=(inverse(modelViewMatrix)*lens).xyz;
        size=vec2(.027,.041)*(.34+c);
        pInfo.w=life(z);
      `, `
        float r=length(q);
        col=light*(.28+1.3*exp(-20.*dot(q-vec2(-.12,-.52),q-vec2(-.12,-.52))));
        alpha*=.63*exp(-60.*(r-.69)*(r-.69))+.08*edge(r,.65);
      `);
}
//#endregion
//#region src/effects/cinema/hydroCascade.js
function escarpment(ctx, width, height) {
	const { level, draw } = ctx;
	draw("basalt and river stones", {
		order: 0,
		count: [
			80,
			64,
			49,
			32
		][level],
		columns: 26,
		rows: 18
	}, `
      const float W=uWidth,H=uHeight;
      float side=mod(j,2.)<.5?-1.:1.;
      vec3 center,extent;
      if(j<1.){
        center=vec3(0.,H*.44,-1.92);
        extent=vec3(W*1.14,H*.54,1.21);
      }else if(j<9.){
        float row=floor((j-1.)*.5);
        float h=H*(1.019-.173*row+.117*c-.084*sin(a*7.+row));
        center=vec3(side*(W*(.89+.12*a)+.46+.47*row),h*.43,-1.45+.53*row);
        extent=vec3(.59+.33*d,h*.58,1.18+.41*e);
      }else if(j<19.){
        center=vec3((a-.5)*W*1.9,H*(.14+.59*b),-.72);
        extent=vec3(.48+.45*c,.32+.77*d,.23+.41*e);
        if(${particleConditions.splitFalls}&&j<13.){
          center=vec3(side*.81,2.23,-.33);extent=vec3(1.13,.77,1.11);
        }
      }else if(j<31.){
        float offset=floor((j-19.)*.5)*.51;
        center=vec3(side*(W+.83+1.33*a),.12+.36*d,-.48+offset);
        extent=vec3(.58+c*.69,.47+b*.86,.57+e*.72);
      }else{
        float bank=a*2.7;
        center=vec3(side*(W+.14+bank),.14*e,1.34+.5*bank+2.01*(b-.5));
        extent=vec3(.14+c*.53,.12+b*.31,.22+d*.36);
      }
      float angle=tau*u,latitude=q.y*1.570796;
      vec3 local=vec3(cos(angle)*cos(latitude),sin(latitude),sin(angle)*cos(latitude));
      // Rounded edges on slate strata, independent of the time sample.
      local=sign(local)*pow(abs(local),vec3(.56+.19*c,.49,.59));
      float splits=V(local.xy*vec2(2.4,4.)+local.z+vec2(j*21.1,a));
      float flake=N(local.yx*vec2(19.,3.7)+local.z+f*62.);
      local*=.97+.19*(splits-.5)+.058*(flake-.5);
      local.x+=local.y*(.24*d-.12);
      local.y+=local.x*(.13*e-.08);
      p=center+local*extent;
      pInfo=vec4(local.y,j,splits,1.);
    `, `
      vec3 normal=facet(vec3(0.));
      vec2 uv=vec2(vWorld.x+vWorld.z*.53,vWorld.y-.17*vWorld.x+.14*vWorld.z);
      uv+=.16*vec2(FB(uv*1.73+8.1),FB(uv*1.92+74.9));
      float rock=V(uv*vec2(3.2,5.9)+pInfo.y*2.1);
      float strata=FB(uv*vec2(6.7,22.4)+rock*1.2);
      float grit=N(uv*vec2(31.,46.));
      float chisel=smoothstep(.22,.74,rock*.56+grit*.17+strata*.27);
      float up=sat(normal.y*.78+.32);
      float moss=smoothstep(.53,.81,rock+.32*up-.09*abs(vWorld.y))*(1.-hot);
      float direct=sat(dot(normal,normalize(vec3(-.64,.57,.53))));
      float ao=smoothstep(-.06,.86,vWorld.y)*(.63+.37*sat(pInfo.x+.37));
      vec3 slate=mix(vec3(.016,.023,.032),vec3(.15,.16,.17),chisel*(.43+.4*strata));
      slate=mix(slate,vec3(.031,.047,.029),moss);
      vec3 eye=normalize(cameraPosition-vWorld);
      vec3 halfV=normalize(eye+vec3(-.47,.72,.54));
      float sheen=pow(sat(dot(normal,halfV)),19.)*strata*.15;
      float shadow=.49+.47*smoothstep(.22,.91,pInfo.z);
      float wet=sat(1.4-abs(vWorld.x)*.34);
      col=(slate*(.29+direct*.6+.56*up)+sheen*wet)*sunColor*(.29+.79*ao)*shadow;
      col+=wet*tint*.014*(.34+strata)+hot*wet*tint*.18;
      col+=pearl()*.013*smoothstep(.49,.91,grit)*up*up*(.21+strata);
      col+=hot*mix(tint,light,.41)*.32*wet*exp(-48.*abs(strata+.37*rock-.94));
    `, {
		solid: true,
		geometry: {
			uWidth: width,
			uHeight: height
		}
	});
}
function cascade(ctx) {
	const { recipe, mod, density, level, dimension, draw, drop, mist, pool } = ctx;
	const width = recipe.cascadeWidth ?? 1.88;
	const height = recipe.shortCascade ? 3.82 : 4.83;
	const narrow = width < .48;
	const mountain = !mod && !!recipe.mountainFalls;
	if (mountain) escarpment(ctx, width, height);
	const geometry = {
		uWidth: width,
		uHeight: height
	};
	const source = `
      vec3 sheet(float u,float f,float offset,float t){
        float x=u*uWidth;
        float edgeNoise=.07*sin(x*7.+t*.75)+.034*sin(x*16.-t);
        float y=uHeight*(1.-f*f)+edgeNoise*(1.-f);
        float dist=f*(.93+.26*sin(x*4.8+.42*t))+.19*f*f;
        float speed=sin(x*15.+t*.42)+.48*cos(28.*x+.9*t);
        vec2 lateral=vec2(x,-.61+dist+speed*.039+offset);
        lateral+=f*f*(vec2(.09*sin(x*4.+t),speed*.085)*detail+breeze*.068);
        ${mountain ? `
          // A shallow headrace turns into an accelerating fall. Most flow
          // enters at the centre, then splits around protruding shale.
          float lip=smoothstep(.0,.24,f);
          float forks=.67*sin(x*3.47)+.32*sin(x*6.37+1.64);
          float shift=-.29+.25*forks;
          lateral.x=x*(.88+.27*f*f)+shift*(1.-.84*f)+.17*forks*f;
          lateral.x+=breeze.x*.052*f*f+.037*speed*f*detail;
          lateral.y=-1.42+1.41*lip+1.03*f+.27*forks+.11*speed+offset;
          lateral.y+=breeze.y*.056*f*f+detail*.082*sin(x*9.+f*12.-t*3.);
          y=uHeight*(1.-f*f)+(.17*forks+edgeNoise)*(1.-f);
          if(${particleConditions.splitFalls}){
            lateral.y+=.36*smoothstep(.45,.65,f);
            lateral.x+=.38* sin(2.91*x)*smoothstep(.52,.78,f);
          }
        ` : ""}
        if(${particleConditions.archedFalls})lateral=polar(u*3.14159)*(1.3+dist*.43+offset);
        return vec3(lateral.x,y,lateral.y);
      }`;
	pool(Math.max(width + 1.85, 2.85), .84);
	draw("turbulent curtain", {
		order: 5,
		count: level === 3 ? 1 : 2,
		columns: narrow ? 26 : 96,
		rows: 54
	}, `
      float x=q.x;
      float z=1.-v;
      p=sheet(x,z,j*.085,t);
      vec2 m=vec2(x*uWidth*4.+j*4.,(z-t*.75)*4.);
      float bulge=V(m);
      p.z+=(bulge-.5)*(.17+.18*z);
      p.x+=(FB(m+19.)-.5)*.11*z;
      p.y+=.065*(bulge-.5);
      flow=vec2(x*uWidth,z);
      pInfo=vec4(u,z,j,1.);
    `, `
      float z=pInfo.y;
      float x=flow.x+6.8*pInfo.z;
      float now=z-t*.80;
      vec2 base=vec2(x*4.4,now*2.7);
      float chop=FB(base+vec2(.0,.27*t));
      float warp=(FB(base*.62)-.5)*(.108+.254*z*z)*detail;
      float stream=x+warp;
      float lush=V(vec2(stream*8.6,now*2.3));
      float threads=FB(vec2(stream*37.,now*3.8));
      float silk=N(vec2(stream*117.,now*6.));
      float column=V(vec2(stream*3.6,.47*t+z*2.));
      float current=FB(vec2(stream*10.,now*11.));
      float foam=smoothstep(.22,.77,.44*threads+.14*silk+.24*lush+.18*current+.27*z*z*z-.16);
      float reflectance=.47*threads+.23*silk+.3*lush;
      vec3 normal=facet(vec3((threads-.5)*1.6,(silk-.5)*.3,(chop-.5)*.6));
      float impact=smoothstep(.77,1.,z+warp*.18);
      float net=suds(vec2(stream*12.,now*19.),foam*.76+impact*.31);
      col=material(normal,1.-column,net,reflectance);
      col*=.52+.71*chop+.39*lush;
      col+=pearl()*.25*pow(sat(threads+.09*silk),4.);
      float outline=abs(q.x)+.28*(lush-.46)+z*.15*(chop-.5);
      float band=smoothstep(.21,.57,column*.68+.32*threads);
      alpha*=band*(1.-smoothstep(.76,1.,outline))*smoothstep(.0,.155,z+warp*.37);
      alpha*=.81+.16*foam;
      ${mountain ? `
        float split=abs(q.x+.12*sin(5.*q.x+.22*t)-.066*warp);
        float lip=.22+.12*sin(q.x*4.+.3)+.082*(chop-.5);
        float core=(1.-smoothstep(.53,.91,split-.27*z*z+.14*(lush-.5)));
        float inlet=smoothstep(.015,.19,z+lip*.22+warp*.13);
        float cleft=sin(flow.x*8.15+1.7*warp)+.59*cos(flow.x*12.3+.39*t);
        float thin=smoothstep(-1.28,-.43,cleft+.55*(lush-.5)+z*z*.64);
        float wisps=smoothstep(.27,.73,lush*.49+threads*.31+chop*.2);
        float plume=smoothstep(.48,.97,z+.35*(current-.54));
        float crown=(1.-smoothstep(.02,.17,abs(z-lip)))*wisps;
        float scatter=.27*wisps+.23*crown+.27*plume+.095*silk;
        alpha*=inlet*core*(.075+.92*thin)*(.79+.33*plume);
        col*=vec3(.87,.86,.81)*(.65+.53*wisps);
        col+=pearl()*scatter*mix(.12,.43,smoothstep(.25,.68,column))*(1.-hot);
      ` : ""}
    `, {
		defs: source,
		geometry
	});
	draw("accelerating spray", {
		order: 6,
		count: (narrow ? 970 : 3900) * density,
		columns: 1,
		rows: 1
	}, `
      float z=fract(a+t*(.72+.29*c));
      float x=(b-.5)*2.;
      p=sheet(x,z,.13+(d-.5)*(.28+z*z*.81),t);
      p.x+=.45*(e-.5)*z*z;
      p.y+=.086*(b-.5);
      float radius=(.003+.011*f*f);
      velocity=vec3(.18*breeze.x*z,-.24-8.*z,1.+.18*breeze.y);
      size=vec2(radius,.021+.11*z*(.37+f));
      pInfo=vec4(z,c,b,life(z)*(.22+.58*e));
      ${mountain ? `
        float jet=(.46+.54*smoothstep(-1.24,.33,sin(x*8.15)+.43*cos(x*12.3)));
        pInfo.w*=jet*(1.-smoothstep(.6,.98,abs(x)-z*z*.19))*smoothstep(.05,.34,z);
        size.y*=.59;
      ` : ""}
    `, `
      float w=exp(-4.3*q.x*q.x)*max(0.,1.-q.y*q.y);
      col=mix(pearl()*.62,light,.53+.27*pInfo.y);
      alpha*=w;
    `, {
		defs: source,
		geometry
	});
	draw("impact jets", {
		order: 7,
		count: (narrow ? 800 : 2050) * density,
		columns: 1,
		rows: 1
	}, `
      float age=fract(a+t*(.96+.83*d));
      vec2 dir0=polar(b*tau*7.);
      float depth=(.61+2.*f)*age;
      p=sheet(c*1.98-.99,1.,.04,t);
      p.xz+=dir0*depth*.68+age*age*breeze*.1;
      p.y=.077+bell(age)*(.14+.94*e*e);
      velocity=vec3(dir0.x,(1.-2.*age)*e*4.,dir0.y);
      size=vec2(.005+.013*b*b,.009+.04*abs(1.-2.*age)*e);
      pInfo.w=.92*life(age);
    `, drop, {
		defs: source,
		geometry
	});
	if (mountain) {
		draw("foam undercut", {
			order: 6,
			count: 1,
			columns: 71,
			rows: 27
		}, `
        p=sheet(q.x,1.,.04,t);
        p.z+=q.y*1.19;
        vec2 p0=vec2(p.x*3.2,p.z*4.8-t*2.2);
        float billow=V(p0);
        p.y=.078+bell(v)*bell(u)*(.14+.53*billow);
        flow=p0;
      `, `
        float fluff=V(flow*1.36);
        float fleck=FB(flow*4.72+fluff);
        float mask=length(q*vec2(.93,1.03))+.16*(fleck-.5);
        col=mix(material(facet(vec3(fluff-.5,.02,fleck-.5)),.31,.54,fluff),pearl(),.38*fleck);
        alpha*=smoothstep(.17,.71,.55*fluff+.45*fleck)*(1.-smoothstep(.54,.96,mask));
      `, {
			defs: source,
			geometry
		});
		mist(36, .69, 1.73, "p.z+=1.46;p.x+=(a-.5)*uSpread;pInfo.w*=.51;", { uSpread: dimension(width * 1.49) });
		mist(24, .37, 1.14, "p.z+=.79;p.x+=(a-.5)*uSpread;p.y+=1.17+1.31*d;pInfo.w*=.23;", { uSpread: dimension(width * 1.81) });
		mist(17, .53, .54, "p.y+=uLevel-.25;p.x+=(a-.5)*uSpread;pInfo.w*=.21;", {
			uLevel: dimension(height),
			uSpread: dimension(width * 1.24)
		});
	}
	mist(narrow ? 21 : 53, .87, 1.3, "p.z+=.59;p.x+=(a-.5)*uSpread;", { uSpread: dimension(width * 1.6) });
}
//#endregion
//#region src/effects/cinema/hydroJets.js
function fountain(ctx) {
	const { recipe, density, level, draw, drop, mist, pool } = ctx;
	const garden = !!recipe.gardenFountain, low = !!recipe.lowFountain;
	const span = garden ? 2.27 : low ? 1.42 : 1.22;
	const H = low ? 2.27 : garden ? 3.77 : 4.59;
	const jets = garden ? 10 : 17;
	const geometry = {
		uPeak: H,
		uSpan: span,
		uJets: jets
	};
	const jet = `
      vec3 pour(float index,float z,float dispersion,float scale,float t){
        float angle=index*tau;
        float phase=index*13.+t*1.91;
        vec2 dir=polar(angle+t*.055);
        float gain=.73+.18*cos(index*31.4)+.09*sin(phase);
        float peak=uPeak*gain*scale;
        if(index<.001)peak=uPeak+.19*cos(2.7*t);
        float reach=index<.001?.06:uSpan*(1.+.13*cos(3.*phase*.11));
        float scatter=.27*dispersion*z;
        vec2 lateral=dir*(reach*(.041+z)+scatter)+breeze*z*z*.107;
        float ch=sin(z*22.-t*9.+index*32.)*.48+.26*cos(index*77.+z*28.-t*16.);
        float distortion=.054*ch*detail;
        lateral+=vec2(distortion,.037*sin(phase-19.*z));
        if(${particleConditions.sideFountain})lateral.x+=z*1.34;
        if(${particleConditions.steepFountain})peak*=1.32;
        float y=.051+bell(z)*peak;
        if(${particleConditions.steepFountain})y=z*peak*1.48;
        return vec3(lateral.x,y,lateral.y);
      }`;
	pool(3.43, .9);
	draw("refractive jets", {
		order: 4,
		count: jets,
		columns: level < 2 ? 11 : 7,
		rows: 96
	}, `
      float row=j/uJets;
      float age=v;
      p=pour(row,age,0.,1.,t);
      vec3 forward=normalize(pour(row,age+.002,0.,1.,t)-pour(row,age-.002,0.,1.,t)+1.e-6);
      vec3 side=normalize(cross(forward,vec3(.413,.021,.904)));
      vec3 up=cross(forward,side);
      float arc=u*tau;
      float w=(j<.5?.083:.048)*(1.-.41*v);
      float scatter=(N(vec2(sin(arc)*5.+row*82.,(age-t*.67)*22.))-.5)*.37;
      p+=(side*cos(arc)+up*sin(arc))*w*(1.+scatter+.56*bell(age));
      flow=vec2(u,age-t*.67);
      pInfo=vec4(row,age,scatter,1.);
    `, `
      float age=pInfo.y;
      float n=FB(flow*vec2(4.,33.));
      float fine=N(flow*vec2(18.,111.));
      vec3 normal=facet(vec3(n-.5,fine-.5,.12)*.77);
      float foam=smoothstep(.42,.79,.66*n+.25*fine+.23*age);
      col=material(normal,.24+.19*n,suds(flow*vec2(4.,54.),foam*.72),n);
      alpha*=.77*smoothstep(.0,.23,n-.5*age*age+.2);
    `, {
		defs: jet,
		geometry
	});
	draw("ballistic beads", {
		order: 7,
		count: (garden ? 4400 : 6500) * density,
		columns: 1,
		rows: 1
	}, `
      float row=floor(b*uJets)/uJets;
      float age=fract(a+t*(.46+.33*c));
      float dispersion=(f-.5)*3.;
      float scale=.93+.14*e;
      if(d<.28){row=c;dispersion*=2.6;scale=.18+.86*e;}
      p=pour(row,age,dispersion,scale,t);
      p.xz+=polar(d*tau)*(.017+.28*c*bell(age)*detail);
      vec3 next=pour(row,age+.002,dispersion,scale,t);
      vec3 prev=pour(row,age,dispersion,scale,t);
      velocity=(next-prev)*500.;
      float width=.004+.012*c*c;
      size=vec2(width,width+.006*length(velocity)*f);
      pInfo=vec4(age,d,e,life(age)*(.39+.61*e));
    `, drop, {
		defs: jet,
		geometry
	});
	if (!recipe.reverseGravityFountain) draw("jet landing", {
		order: 8,
		count: 1280 * density,
		columns: 1,
		rows: 1
	}, `
        float row=floor(b*uJets)/uJets;
        float age=fract(a+t*(1.9+.74*e));
        vec2 lateral=polar(f*tau);
        p=pour(row,1.,.0,1.,t);
        p.xz+=lateral*(.035+age*(.12+.35*d))+breeze*.033*age;
        p.y+=bell(age)*(.044+.28*c*c);
        velocity=vec3(lateral.x,1.32*(1.-2.*age),lateral.y);
        size=vec2(.004+.008*d,.007+.015*abs(1.-2.*age)*e);
        pInfo.w=.78*life(age);
      `, drop, {
		defs: jet,
		geometry
	});
	mist(49, 1.16, 1.25, "p.y+=.63*bell(age);pInfo.w*=.67;");
}
function splash(ctx) {
	const { recipe, mod, density, level, detailed, stream, dimension, draw, drop, mist, pool, rings } = ctx;
	const slash = !!recipe.slashSplash;
	const high = !!recipe.highSplash;
	const clay = !!recipe.claySplash;
	const syrup = !!recipe.viscousSplash;
	const lift = high ? 4.21 : slash ? 1.03 : recipe.lowSplash ? 1.84 : 2.73;
	const dimensions = { uLift: dimension(lift) };
	const path = `
      float cycle(float t){return phaseClock;}
      float ridge(float g){
        return .46+.14*sin(9.*g+1.8)+.18*cos(14.*g)+.11*sin(23.*g+3.)+.067*cos(g*31.);
      }
      vec3 arc(float g,float z,float k,float f,float t){
        float peak=uLift*(.36+.5*k+.14*sin(g*11.+2.7));
        float r=.17+(1.42+1.66*f)*z;
        // Slender lobes retain their momentum as the surrounding film drains.
        float lobe=pow(sat(.48+.48*cos(g*${high ? "6." : "5."}+.3*sin(7.*g)+azimuth)),4.);
        float broken=.11*sin(13.*g+2.)+.071*cos(17.*g+1.);
        peak*=.63+.71*lobe+.23*k+broken;
        r*=1.+.47*lobe+.34*broken+.13*sin(g*3.)+.26*bell(z);
        ${clay ? "r*=1.24;peak*=1.18;" : ""}
        vec2 lateral=polar(g)*r+z*z*breeze*.104;
        float y=.051+bell(z)*peak;
        ${slash ? "lateral.x+=2.2*z-1.; lateral.y*=.32; y+=1.38*(1.-z);" : ""}
        if(${particleConditions.muddySplash})lateral+=z*vec2(.72,.19);
        if(${particleConditions.angledSplash})lateral+=z*vec2(1.09,-.64);
        if(${particleConditions.sideSplash})lateral.x+=.66*z;
        if(${particleConditions.elevatedSplash})y+=1.2*(1.-z);
        return vec3(lateral.x,y,lateral.y);
      }`;
	pool(3.43, slash ? .46 : clay ? .92 : .81);
	if (!mod && !slash && !syrup) rings(3, 3.54, "age=sat((phaseClock-.31*i)*1.18);radius=.08+age*3.89;");
	draw("impact crown", {
		order: 5,
		count: 1,
		columns: 198,
		rows: 26
	}, `
      float age=cycle(t);
      float g=u*tau;
      float burst=ridge(g);
      float z=age*(.91+.14*burst);
      p=arc(g,z,burst,.52+.2*cos(g*8.),t);
      float uplift=.091*sin(g*5.+v*9.-t*3.)+.08*(N(vec2(p.x*5.,v*7.-t*3.))-.5);
      p.y=.068+(p.y-.068)*(v+.083*bell(v))+uplift*v;
      p.xz*=.56+.51*v-.119*bell(v)+.072*sin(g*17.+v*4.);
      p.xz+=polar(g)*(.14*sin(v*1.81)+.13*cos(v*5.7+3.2*burst))*bell(age);
      p.xz+=polar(g)*.042*sin(37.*g+v*5.)*detail;
      pInfo=vec4(age,v,burst,life(age)*(1.-smoothstep(.41,.78,age)));
      flow=vec2(u*46.,v*3.-t*3.);
    `, `
      float n=FB(flow);
      float f=V(flow*2.7);
      float r=smoothstep(.86,1.,pInfo.y);
      float stress=n*.66+.34*f+.1*r-.23*pInfo.x*pInfo.y;
      float holes=smoothstep(.241,.391,stress);
      float tear=1.-smoothstep(.006,.061,abs(stress-.32));
      float rib=pow(sat(.47+.57*cos(flow.x*3.23+n*3.41)),6.);
      float froth=suds(flow*vec2(1.34,4.15)+n,.49*r+.53*tear+.19*rib+.24*smoothstep(.51,.76,n));
      vec3 normal=facet(vec3(n-.5,f-.5,(n-f))*.85);
      col=material(normal,.18+.39*rib,froth,n);
      col+=pearl()*(.13*tear+.24*r+.33*pow(sat(rib*f),3.));
      float air=smoothstep(.01,.13,1.-pInfo.y+.16*(n-.37));
      alpha*=holes*(.47+.47*air);
      ${syrup ? `
        col=mix(deep*.61,tint*.86,sat(n*.64+.42*r+.31*tear));
        col+=light*.43*(.28*tear+.19*r+.73*pow(sat(rib*f),3.));
      ` : `
        float sheen=pow(sat(.47+.54*sin(13.*f+flow.x*.82)),9.);
        col+=pearl()*(.28*sheen*r+.41*tear+.19*sheen*rib);
      `}
    `, {
		defs: path,
		dimensions
	});
	draw("fragmentation", {
		order: 6,
		count: Math.round(63 * density),
		columns: 1,
		rows: 30
	}, `
      float g=tau*b;
      float age=cycle(t);
      float z=sat(age*(.82+.65*f)-v*(.18+.24*e));
      p=arc(g,z,d,c,t);
      vec3 dv=arc(g,z+.003,d,c,t)-p;
      vec3 tangent=normalize(cross(dv,vec3(.01,.01,1.))+.00001);
      p+=tangent*q.x*(.014+.068*e)*bell(v)*(1.12-age);
      flow=vec2(v*7.,c*57.);
      pInfo=vec4(age,v,f,life(z)*(.47+.46*d)*fadeOut(age));
    `, `
      float n=FB(flow-vec2(t*6.,0.));
      col=material(facet(vec3(n-.5,.2,.11)),.35,.2+.65*n,n);
      alpha*=sat(1.-abs(q.x)*.91)*smoothstep(.16,.58,n+.15-pInfo.x*.46);
      ${syrup ? "col=mix(deep*.34,tint*.85,n)+light*.24*pow(n,5.);" : ""}
    `, {
		defs: path,
		dimensions
	});
	if (!mod && !slash && !syrup && level < 3) draw("cavity rebound", {
		order: 6,
		count: 1,
		columns: 29,
		rows: 25
	}, `
      float z=sat((cycle(t)-.19)*1.51);
      float g=u*tau;
      float rise=bell(z);
      float column=uColumn*rise;
      float radius=(.16+.63*pow(1.-v,3.)+.12*v*v)*(.81+.19*sin(7.*g+v*5.-t*3.));
      float jet=N(vec2(5.*cos(g)+v*3.,v*12.-z*8.));
      p.xz=polar(g)*radius*(.37+.63*rise)+breeze*.087*v*v*z;
      p.y=.054+v*column*(.96+.12*ridge(g))+.16*v*(jet-.5);
      flow=vec2(u*19.,v*8.-z*8.);
      pInfo=vec4(z,v,jet,life(z));
    `, `
      float stream=V(flow);
      float top=smoothstep(.68,1.,pInfo.y);
      float crack=smoothstep(.12,.43,stream+.14*(1.-top)-.16*pInfo.x);
      float foam=suds(flow*1.63,.18+.41*top+.28*(1.-crack));
      col=material(facet(vec3(stream-.5,pInfo.z-.5,.04)),.34,foam,stream);
      alpha*=crack*.89;
    `, {
		defs: path,
		dimensions,
		geometry: { uColumn: lift * .72 }
	});
	if (clay) draw("clay flecks", {
		order: 8,
		count: 472 * density,
		columns: 1,
		rows: 1
	}, `
        float z=sat((cycle(t)-.23*a)*(.96+.76*e));
        float landed=smoothstep(.961,1.,z);
        p=arc(tau*b,z,.39+.8*d,c,t);
        velocity=arc(tau*b,z+.011,.39+.8*d,c,t)-p;
        p.xz+=vec2(.28*(f-.5),.44*(e-.5));
        p.y+=.12*bell(z)*sin(f*tau);
        float w=.017+.073*f*f;
        size=vec2(w*(1.+.87*landed),w*(1.+.62*c-.71*landed));
        velocity=mix(velocity,vec3(0.,1.,0.),landed);
        pInfo=vec4(z,d,f,smoothstep(.0,.13,z)*fadeOut(cycle(t)));
      `, `
        float theta=atan(q.y,q.x+.0001)+pInfo.x*11.+pInfo.y*6.;
        float d=length(q)-.71+.091*sin(theta*5.)+.056*cos(theta*3.);
        float aa=clamp(fwidth(d)*.68,.041,.49);
        float roll=exp(-19.*dot(q-vec2(-.19,.34),q-vec2(-.19,.34)));
        col=mix(deep*.37,tint*.91,sat(.44+.51*q.y+.27*pInfo.y))+.51*roll*light;
        alpha*=1.-smoothstep(-aa,aa,d);
      `, {
		defs: path,
		dimensions
	});
	const emissionSeed = stream.key;
	draw("separating droplets", {
		order: 8,
		count: (slash ? 1240 : 3600) * density,
		columns: 1,
		rows: 1
	}, `
      float age=cycle(t);
      float z=(age-a*.21)*(.91+.72*e);
      float g=b*tau;
      p=arc(g,z,d,c,t);
      velocity=(arc(g,z+.001,d,c,t)-p)*1000.;
      p+=vec3(c-.5,e-.5,f-.5)*(.051+.14*z);
      float w=.0041+.021*pow(f,4.)+.015*pow(f,22.);
      p.xz+=breeze*.053*z*z;
      size=vec2(w,w+.0036*length(velocity)*b);
      pInfo=vec4(z,c,b,life(z)*fadeOut(age)*(.49+.51*f));
    `, drop + (syrup ? "col=mix(deep*.47,tint, .36+.42*pInfo.y)+light*(gleam*.53+.21*rim);" : ""), {
		defs: path,
		dimensions
	});
	if (detailed && !slash && !mod && !syrup) {
		const afterSpray = stream.key;
		stream.key = emissionSeed;
		draw("droplet wakes", {
			order: 7,
			count: 168 * density,
			columns: 1,
			rows: 1
		}, `
        float z=(cycle(t)-a*.21)*(.91+.72*e);
        float flight=(z-1.)*3.7;
        if(flight<=0.||flight>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        p=arc(b*tau,1.,d,c,t);
        p.xz+=vec2(c-.5,f-.5)*.191+breeze*.053;
        p.xz+=q*(.043+.36*flight);
        p.y=.078;
        pInfo=vec4(flight,b,c,.87*life(flight)*fadeOut(cycle(t)));
      `, `
        float d=length(q)-.75;
        float ring=exp(-116.*d*d)+.38*exp(-86.*(d+.3)*(d+.3));
        col=mix(tint*.16,pearl(),sat(.54+q.y*.63))*sunColor;
        alpha*=ring;
      `, {
			defs: path,
			dimensions
		});
		stream.key = afterSpray;
	}
	if (!slash && !syrup) mist(32, 1.4, 1.31, "pInfo.w*=life(phaseClock)*smoothstep(.075,.29,phaseClock);");
}
//#endregion
//#region src/effects/cinema/hydroWaves.js
function waves(ctx) {
	const { recipe, density, draw, drop, mist, pool } = ctx;
	const river = !!recipe.riverWave || !!recipe.magmaRiver;
	const tsunami = !!recipe.epicWave;
	const tall = river ? .17 : tsunami ? 3.5 : recipe.waveHeight ?? 2.47;
	const W = river ? 2.36 : 3.98;
	const geometry = {
		uTall: tall,
		uWidth: W,
		uCrest: W * 1.73
	};
	const wave = `
      vec3 sea(float x,float s,float t) {
        float height=uTall;
        float rise=smoothstep(.11,.84,s);
        float shape=.91+.065*cos(x*2.47-.53*t)+.043*sin(x*5.2+t*1.1);
        float ridge=smoothstep(.69,1.,s);
        float chop=N(vec2(x*4.3,s*13.-1.4*t))-.5;
        float curl=sin(clamp((s-.58)*7.5,0.,3.15));
        // The plunging lip crosses x=0 on phase .68. Its front travels
        // from the negative bank to the positive bank across one cycle.
        float phase=fract(phaseClock-.037*x+1.);
        float swell=.765+.235*cos(tau*(phase-.49));
        float plunge=smoothstep(.49,.68,phase)*(1.-smoothstep(.68,.95,phase));
        float bend=.07*sin(t+x*3.)+.047*cos(t*1.4-x*5.);
        float z=3.72-5.02*s+ridge*2.77+swell*.38+chop*.16*ridge;
        float falls=.18+.807*plunge;
        z+=rise*(.42*sin(tau*(phase-.38))+.62*plunge);
        float face=height*shape*swell*rise*(.56+.51*curl);
        float bank=1.-smoothstep(.46,1.04,abs(x)/uWidth);
        float y=.049+bank*face*(1.-falls*smoothstep(.81,.985,s));
        y+=.13*rise*chop*detail+.054*sin(20.*s-2.7*t)*smoothstep(.0,.3,s);
        z+=bend*rise+sin(x*1.46+t)*.36;
        ${river ? `
          z=(.5-s)*7.6;
          y=.11+.035*sin(s*36.-t*3.)+.1*chop+.027*cos(x*5.+t);
          x+=.33*sin(t*.4+z*.76);
        ` : ""}
        vec2 shear=breeze*(.118*ridge*ridge+.017*rise);
        x+=shear.x;
        z+=shear.y;
        y+=ridge*.054*detail*sin(8.7*x-2.6*t+.6*chop);
        if(${particleConditions.splitWave}) {x=sign(x)*(.72+abs(x)*.95); y+=1.33*exp(-abs(x)*.91);}
        return vec3(x,y,z);
      }`;
	pool(4.36, .74);
	draw("breaking crest", {
		order: 4,
		count: 1,
		columns: 108,
		rows: 83
	}, `
      p=sea(q.x*uWidth,v,t);
      flow=vec2(p.x*1.95,v*12.2-t*2.88);
      float front=fract(phaseClock-.037*p.x+1.);
      pInfo=vec4(v,q.x,smoothstep(.47,.68,front)*(1.-smoothstep(.68,.92,front)),1.);
    `, `
      float s=pInfo.x;
      float warp=FB(flow*.53+1.);
      vec2 m=flow+vec2(warp-.5,.11)*.69-breeze*t*.029;
      float n=V(m*2.4);
      float wash=V(m*4.6+warp*2.);
      float micro=N(m*29.3);
      float fine=FB(m*12.7-warp);
      vec2 ripple=vec2(n-.51,wash-.5)*.51+(fine-.5)*.18;
      vec3 normal=facet(vec3(ripple.x,(fine-.5)*.18,ripple.y));
      float white=V(m*1.84+wash);
      float line=smoothstep(.76,.97,s+(wash-.51)*.34);
      float fold=smoothstep(.61,.76,s+.22*warp);
      float broken=smoothstep(.42,.69,n*.38+wash*.38+fine*.18+micro*.06);
      float foam=sat(.87*line+.41*broken+smoothstep(.61,.79,white+(n-.45)*.26)+.24*fold-.27);
      ${river ? "foam=.75*broken+smoothstep(.62,.84,white);" : ""}
      float ledge=abs(s-.823+.041*(n-.5)+.063*(wash-.5));
      float crest=(1.-smoothstep(.004,.053,ledge))*(.38+.51*fine);
      float sheet=suds(vec2(m.x*8.,m.y*3.67)+ripple+vec2(.18,-.21)*t,foam*.74+crest*.45+.29*pInfo.z*line);
      col=material(normal,.58-.33*n+.32*(1.-s),sheet,.37*n+.44*wash+.19*micro);
      col*=.57+.59*white;
      if(clearWater>.5){
        float depth=smoothstep(.1,.77,s);
        vec3 shallow=vec3(.024,.146,.168)*(.46+1.01*wash);
        col=mix(col,shallow,(1.-foam)*.42*depth);
        col+=pearl()*.095*pow(sat(.66+wash-.41*micro),5.)*foam;
      }
      col+=tint*.18*smoothstep(.54,.74,white)*fold;
      float mask=abs(pInfo.y)+.24*(warp-.5)+.1*(n-.5);
      alpha*=smoothstep(.0,.16,s)*smoothstep(.0,.055,1.-s+(wash-.5)*.09)*(1.-smoothstep(.64,1.,mask));
      alpha*=.89+.08*foam;
    `, {
		defs: wave,
		geometry
	});
	draw("wind-borne spindrift", {
		order: 7,
		count: (river ? 1100 : 4100) * density,
		columns: 1,
		rows: 1
	}, `
      float z=fract(a+t*(.81+.69*e));
      float x=(b-.5)*uCrest;
      float s=${river ? ".08+.87*c" : ".73+.13*c"};
      p=sea(x,s,t);
      p.z+=z*(.13+1.25*d);
      p.xz+=z*z*breeze*.18+polar(c*tau)*z*.21;
      p.y+=bell(z)*(.074+${river ? ".16" : ".85"}*d)-z*z*${river ? ".06" : "1.22"};
      velocity=vec3(.21*breeze.x*z,1.-2.*z,1.15*d);
      float w=.004+.012*f*f;
      size=vec2(w,w+.016*e);
      pInfo=vec4(z,d,e,life(z)*(1.-smoothstep(.3,.5,abs(b-.5))));
    `, drop, {
		defs: wave,
		geometry
	});
	if (!river) mist(63, 1.16, 1.28, `
      float x=(a-.5)*5.8;
      float front=fract(phaseClock-.037*x+1.);
      float overturn=smoothstep(.47,.68,front)*(1.-smoothstep(.68,.93,front));
      p.x+=x;p.z+=1.65+.65*overturn;
      p.y+=.13+.28*overturn;pInfo.w*=.42+.91*overturn;`);
}
function ripple(ctx) {
	const { recipe, mod, density, draw, drop, pool, rings } = ctx;
	if (!mod) pool(3.48, .93);
	if (mod && recipe.sourceKind === "rain") rings(137 * density, .36, "origin=vec2(c-.5,d-.5)*7.1;force=.32;");
	else if (mod && recipe.sourceKind === "waterfall") rings(17, 1.6, "origin=vec2(2.42*(c-.5),.44+.4*b);force=.32;");
	else rings(mod ? 3 : 6, mod ? 2.62 : 3.47, mod ? "force=.43;" : "age=fract(t*.61-i);radius=.069+age*3.75;force=.76;");
	if (!mod && recipe.rippleRebound) draw("droplet rebound", {
		order: 7,
		count: 465 * density,
		columns: 1,
		rows: 1
	}, `
        float z=fract(t*1.22-.061*b);
        vec2 off=polar(d*tau);
        p.xz=off*z*(.32+.81*b)+breeze*.014*z;
        p.y=.06+bell(z)*(.07+.51*c*c);
        velocity=vec3(off.x*.45,1.-2.*z,off.y*.45);
        size=vec2(.007+.009*e,.016+.018*f);
        pInfo.w=life(z);
      `, drop);
}
//#endregion
//#region src/core/geometry/instanceBands.js
function instanceBands(mesh, attribute, low, high) {
	const source = mesh.geometry, n = source.instanceCount;
	if (n < 2) return;
	if (!mesh.parent) throw Error("Attach the mesh before splitting its instance bands");
	const rank = source.getAttribute(attribute);
	const indices = Array.from({ length: n }, (_, i) => i);
	indices.sort((a, b) => rank.getX(a) - rank.getX(b));
	const split = Math.floor(n / 2), lower = new Uint8Array(n);
	for (let i = 0; i < split; i++) lower[indices[i]] = 1;
	let lo = 0, hi = split;
	for (let i = 0; i < n; i++) indices[lower[i] ? lo++ : hi++] = i;
	const upper = mesh.clone(false);
	upper.geometry = source.clone();
	upper.material = mesh.material.clone();
	upper.material.uniforms = { ...mesh.material.uniforms };
	mesh.name = low;
	upper.name = high;
	const attributes = Object.entries(source.attributes);
	function copyBand(geometry, start, end) {
		geometry.instanceCount = end - start;
		for (const [name, attr] of attributes) {
			if (!attr.isInstancedBufferAttribute) continue;
			const stride = attr.itemSize;
			const data = new attr.array.constructor((end - start) * stride);
			let offset = 0;
			for (let j = start; j < end; j++) {
				const from = indices[j] * stride;
				for (let k = 0; k < stride; k++) data[offset++] = attr.array[from + k];
			}
			geometry.setAttribute(name, new InstancedBufferAttribute(data, stride, attr.normalized));
		}
	}
	copyBand(source, 0, split);
	copyBand(upper.geometry, split, n);
	mesh.parent.add(upper);
}
//#endregion
//#region src/effects/cinema/hydroDraw.js
function hydroDraw(group, uniforms, { recipe, lod, detailed, stream, rand }) {
	const header = `
    uniform float phaseClock,azimuth,seconds,detail,code,extra,hot,clearWater,coverage;
    uniform sampler2D atlas;
    uniform vec3 deep,tint,light,sunColor;
    varying float elongation;
    uniform vec2 breeze;
    varying vec3 vWorld;
    varying vec2 uv0,flow;
    varying vec4 pInfo;
    const float tau=6.28318530718;
    float bell(float x){return max(0.,x*(1.-x)*4.);}
    ${polar}
    ${atlasFieldNoise(detailed, true)}
    float FB(vec2 m){
      ${detailed ? "return .56*N(m)+.29*N(m*2.08+32.)+.15*N(m*4.29+78.);" : "return .67*N(m)+.33*N(m*2.08+32.);"}
    }
    float life(float t){return smoothstep(0.,.04,t)*(1.-smoothstep(.72,1.,t));}
    float fadeOut(float t){return 1.-smoothstep(.75,1.,t);}
    vec3 pearl(){
      vec3 neutral=mix(vec3(.82,.93,1.),light,.29);
      return mix(mix(tint,light,.61),neutral,clearWater*.92);
    }
  `;
	const shade = `
    // Jittered bubble rims in flowing cells with derivative filtering.
    float suds(vec2 coord,float amount){
      ${detailed ? `
        float seed=N(floor(coord)+17.);
        vec2 local=fract(coord)-.5+.19*vec2(seed-.5,fract(9.73*seed)-.5);
        float d=length(local)-mix(.11,.39,seed);
        float aa=clamp(.65*fwidth(d),.016,.26);
        float film=1.-smoothstep(.021,.042+aa,abs(d));
        float skin=smoothstep(-aa,aa,d);
        return amount*mix(1.,.34+.5*skin+.59*film,1.-smoothstep(.14,.46,aa));` : "return amount;"}
    }
    vec3 material(vec3 norm,float thickness,float bubbles,float grain) {
      vec3 cam=normalize(cameraPosition-vWorld);
      vec3 n=dot(norm,cam)<0.?-norm:norm;
      float cosine=sat(dot(n,cam));
      float fresnel=.02037+.97963*pow(1.-cosine,5.);
      vec3 reflection=reflect(-cam,n);
      vec3 transmitted=refract(-cam,n,.7502);
      vec3 key=normalize(vec3(-.44,.68,.59));
      float lit=.32+.49*sat(dot(n,key))+.24*sat(n.y);
      float keyDot=sat(dot(reflection,key));
      float rimKey=sat(dot(reflection,normalize(vec3(.54,.42,-.75))));
      float glare=pow(keyDot,142.)+pow(rimKey,210.)*.74;
      // Sky, mountain silhouette, low sun and reflected ground.
      float ridge=.081+.066*sin(reflection.x*16.+reflection.z*6.)+.042*(grain-.5);
      float horizon=smoothstep(ridge-.052,ridge+.063,reflection.y);
      vec3 sky=mix(vec3(.019,.046,.069),mix(vec3(.63,.82,1.),vec3(.075,.24,.49),sat(reflection.y)),horizon);
      sky+=vec3(.95,.74,.57)*pow(keyDot,14.)+vec3(.65,.83,1.)*pow(rimKey,22.);
      // Project a refracted ray through the local layer and integrate
      // wavelength-dependent attenuation. Short paths retain the caustic.
      float path=(.23+sat(thickness)*1.3)/max(.4,-dot(transmitted,n));
      vec3 ray=vWorld+transmitted*path;
      vec2 floorUV=ray.xz+ray.y*vec2(.34,.85)-breeze*seconds*.022;
      float rays=sin(floorUV.x*9.1+floorUV.y*5.2+seconds*1.41)+cos(floorUV.y*11.7-seconds*1.72+grain*3.1);
      float focus=exp(-7.3*abs(rays));
      vec3 pigment=mix(tint,vec3(.003,.32,.35)+tint*.14,clearWater*.7);
      vec3 transmittance=exp(-(vec3(2.18,1.48,1.26)-pigment*.88)*path);
      vec3 bed=(vec3(.15,.24,.27)+.56*pigment)*(.52+.51*grain+.79*focus);
      vec3 through=mix(deep*.24+pigment*.17,bed,transmittance);
      through+=pigment*(.05+.26*pow(sat(dot(-transmitted,key)*.5+.53),4.))*(.32+.68*grain);
      vec3 col=mix(through*(.29+1.24*lit),sky,.07+.9*fresnel);
      vec3 white=pearl()*(.56+.61*lit)*(.63+.52*grain);
      col=mix(col,white,sat(bubbles));
      col+=vec3(3.2,2.95,2.73)*glare*(1.-sat(bubbles));
      col*=mix(vec3(1.),sunColor,.83);
      vec3 lava=mix(deep*.24,tint*1.63,smoothstep(.22,.62,grain))*1.33;
      lava+=light*2.4*pow(sat(grain+bubbles*.58),5.);
      return mix(col,lava,hot);
    }
    vec3 facet(vec3 rip){
      vec3 n=cross(dFdx(vWorld),dFdy(vWorld));
      return normalize(n*inversesqrt(max(dot(n,n),1e-18))+rip+vec3(.00001));
    }
  `;
	const edge = `
    float edge(float x,float y){float w=max(fwidth(x)*.68,.003);return 1.-smoothstep(y-w,y+w,x);}
  `;
	return function draw(label, { order, count: n, columns: xSeg, rows: ySeg }, motion, paint, { defs = "", solid = false, dimensions, geometry } = {}) {
		const fixed = geometry ? Object.entries(geometry).map(([name, value]) => "#define " + name + " " + value.toFixed(3) + "\n").join("") : "";
		const declaration = dimensions ? "uniform float " + Object.keys(dimensions).join(",") + ";" : "";
		const surface = /\b(?:material|suds|facet)\s*\(/.test(paint);
		const count = Math.max(1, Math.round(n));
		if (xSeg > 16) xSeg = Math.max(9, Math.round(xSeg * lod));
		if (ySeg > 16) ySeg = Math.max(8, Math.round(ySeg * lod));
		const geo = instancedGrid(xSeg, ySeg);
		const nextKey = Math.imul(stream.key ^ 2654435769, 2246822507) >>> 0;
		const [A, B] = particleSeeds(count, rand);
		stream.key = nextKey;
		geo.setAttribute("variationA", new T.InstancedBufferAttribute(A, 4));
		geo.setAttribute("variationB", new T.InstancedBufferAttribute(B, 4));
		geo.instanceCount = count;
		const mat = fxMaterial({
			name: "Hydro · " + label,
			uniforms,
			transparent: !solid,
			side: T.DoubleSide,
			depthWrite: solid,
			toneMapped: false,
			forceSinglePass: true,
			chunks: ["sat"],
			vertex: header + fixed + declaration + defs + `
      attribute vec4 variationA,variationB;
      void main(){
        float a=variationA.x,b=variationA.y,c=variationA.z,d=variationA.w;
        float e=variationB.x,f=variationB.y,i=variationB.z,j=variationB.w;
        float t=seconds,u=position.x,v=position.y;
        vec2 q=position.xy*2.-1.;
        vec3 p=vec3(0.);
        uv0=q;flow=position.xy;
        pInfo=vec4(a,b,c,1.);
        vec2 size=vec2(0.);
        vec3 velocity=vec3(0.,1.,0.);
        ${motion}
        elongation=sat(1.-size.x/max(size.y,.0001));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 dir=(modelViewMatrix*vec4(velocity,0.)).xy;
        dir/=max(length(dir),.00001);
        mv.xy+=mat2(dir.y,-dir.x,dir.x,dir.y)*(q*size)*length(modelViewMatrix[0].xyz);
        vWorld=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*mv;
      }`,
			fragment: header + declaration + (surface ? shade : "") + (paint.includes("edge(") ? edge : "") + `
      void main(){
        float t=seconds;
        vec2 q=uv0;
        float alpha=pInfo.w;
        vec3 col=pearl();
        ${paint}
        if(alpha<.002) discard;
        gl_FragColor=vec4(max(col,vec3(0.)),sat(alpha));
      }`
		});
		if (dimensions) bindDrawUniforms(mat, dimensions);
		const mesh = new T.Mesh(geo, mat);
		mesh.name = "Hydro · " + label;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		if (recipe.splitParts && label === "drifting flakes") instanceBands(mesh, "variationB", "Fine snow", "Large flakes");
	};
}
//#endregion
//#region src/effects/cinema/hydro.js
const weatherEffects = new Map(Object.entries({
	rain: (ctx) => weather(ctx, false),
	snow: (ctx) => weather(ctx, true),
	waterfall: cascade,
	splash,
	fountain,
	wave: waves,
	ripple
}));
function hydro(group, recipe) {
	const { kind, id, seed, colors, density: amount = 1, turbulence = 1, mod = false, quality = "auto" } = recipe;
	const density = amount * (quality === "eco" ? .72 : quality === "ultra" ? 1.22 : 1);
	const level = Math.min(3, Math.max(0, recipe.lod | 0));
	const lod = (quality === "eco" ? .78 : quality === "ultra" ? 1.21 : 1) * [
		1,
		.86,
		.75,
		.56
	][level];
	const detailed = quality !== "eco" && level < 2;
	const illumination = {
		day: [
			1.06,
			1.05,
			1
		],
		night: [
			.27,
			.48,
			.83
		],
		dusk: [
			1.14,
			.79,
			.69
		],
		studio: [
			.85,
			.94,
			1
		]
	}[recipe.mood] || [
		1,
		1,
		1
	];
	const stream = rewindableLcg(Math.imul(id + 17, 2654435761) ^ (seed | 0));
	const rand = stream.next;
	const noise = noiseTexture(rand, 256, 255);
	const hot = !!recipe.moltenFluid;
	const clear = !!recipe.clearWater;
	const un = (v) => ({ value: v });
	const uniforms = {
		phaseClock: un(0),
		azimuth: un((seed ?? id) * .71 % (Math.PI * 2)),
		sunColor: un(new T.Vector3(...illumination)),
		seconds: un(0),
		breeze: un(new T.Vector2()),
		atlas: un(noise),
		detail: un(turbulence),
		deep: un(new T.Color(colors[0])),
		tint: un(new T.Color(colors[1])),
		light: un(new T.Color(colors[2])),
		hot: un(hot ? 1 : 0),
		clearWater: un(clear ? 1 : 0),
		code: un(id),
		extra: un(mod ? 1 : 0),
		coverage: un(density)
	};
	const dimension = (value) => un(+value.toFixed(3));
	const draw = hydroDraw(group, uniforms, {
		recipe,
		lod,
		detailed,
		stream,
		rand
	});
	function mist(n, radius, height, source = "", extra = {}) {
		draw("skimming spray", {
			order: 8,
			count: n * density,
			columns: 1,
			rows: 1
		}, `
      float age=fract(a+t*(.57+.32*c));
      vec2 dir0=polar(tau*b);
      p.xz=dir0*(.33+age*(.78+e))*uRadius+breeze*age*age*.24;
      p.y=.12+age*(.23+1.24*f)*uHeight;
      size=vec2(.4+.98*age,.46+.73*age)*(.65+.57*d);
      p.xz+=.18*polar(tau*c+.39*t)*bell(age)*detail;
      pInfo.w=.38*life(age)*(.49+.51*f)*inversesqrt(max(1.,coverage));
      velocity.xy=polar(b*tau+t*(d-.5));
      flow=vec2(b,d);
      ${source}
    `, vapor, { dimensions: {
			uRadius: dimension(radius),
			uHeight: dimension(height),
			...extra
		} });
	}
	function pool(extent, focus, drizzle = false) {
		draw("runoff & reflections", {
			order: 1,
			count: 1,
			columns: 56,
			rows: 56
		}, `
      p.xz=q*uExtent;
      flow=p.xz;
      float r=length(p.xz);
      p.y=.042+.04*sin(r*15.-t*6.)*exp(-r*.53)+.013*cos(p.x*7.+p.z*3.-t*1.9);
      p.y+=.012*(V(p.xz*4.+.72*t)-.5);
    `, `
      float r=length(q);
      vec2 m=flow*vec2(2.1,4.8)-breeze*t*.042;
      float d=length(flow);
      float sc=FB(m*.43+4.)-.5;
      float rim=r+sc*.31+.062*N(m*2.);
      vec2 front=normalize(flow+.001)*sin(d*16.-t*6.+1.9*sc);
      float rough=V(m+front*.17+vec2(.33,-.74)*t);
      float wet=FB(m*4.-vec2(.14,.28)*t);
      vec2 warp=vec2(rough-.5,wet-.5)*vec2(.21,.33);
      vec3 up=normalize(vec3(warp.x+.057*front.x,1.,warp.y+.116*front.y));
      float foam=smoothstep(.55,.82,.39*rough+.61*wet+.17*exp(-d*d*.46));
      float strand=abs(rim-.825+.061*(wet-.5));
      float edgeFoam=(1.-smoothstep(.0,.076,strand))*(.36+.72*rough);
      float inside=1.-smoothstep(.74,.97,rim);
      float froth=suds(flow*9.7+.17*front+warp+vec2(.42,.18)*t,.66*foam+edgeFoam);
      col=material(up,.32+.44*inside,${drizzle ? ".11" : "1."}*froth,rough);
      col+=pearl()*.083*smoothstep(.42,.64,wet)*(1.-smoothstep(.64,.74,wet));
      col*=mix(vec3(1.),vec3(.59,.71,.76),clearWater*(1.-sat(froth)));
      if(${particleConditions.muddySplash}){
        col=mix(deep*.24,tint*.42,sat(.16+.51*wet+.25*rough));
        col+=light*.15*pow(sat(rough+.24*foam),5.);
        inside*=.52+.46*rough;
      }
      alpha*=inside*${focus.toFixed(3)};
    `, { geometry: { uExtent: extent } });
	}
	function rings(count, reach, source = "") {
		draw("capillary waves", {
			order: 3,
			count,
			columns: 1,
			rows: 1
		}, `
      float age=fract(a+t*(.58+.21*b));
      float radius=(.18+age*uReach);
      vec2 origin=vec2(0.);
      float force=.94;
      ${source}
      p.xz=origin+q*radius;
      p.y=.059+.004*b;
      pInfo=vec4(age,b,c,force*life(age));
    `, `
      float r=length(q);
      vec2 m=(vWorld.xz-breeze*t*.024);
      float n=FB(7.5*m)-.5;
      float age=pInfo.x;
      float wav=r+.018*n*detail;
      float center=wav-.77;
      float taper=exp(-106.*center*center);
      float w=sin(center*64.+n*.42);
      float breakage=.34+.65*FB(m*4.+.11*t);
      float hi=smoothstep(-.14,.86,w)*taper;
      float spec=pow(sat(hi*1.3),2.);
      float lens=pow(sat(.47+.57*w),2.);
      col=mix(tint*.054,pearl(),lens)*sunColor;
      col+=light*.53*spec*breakage;
      alpha*=breakage*(.28*taper+hi*.67);
    `, { dimensions: { uReach: dimension(reach) } });
	}
	weatherEffects.get(kind)?.({
		recipe,
		mod,
		density,
		stream,
		hot,
		draw,
		drop,
		mist,
		pool,
		rings,
		level,
		dimension,
		detailed
	});
	return (time, wx = 0, wz = 0) => {
		uniforms.seconds.value = time;
		const age = time / (recipe.duration || 4);
		uniforms.phaseClock.value = recipe.loop ? age % 1 : Math.min(1, age);
		uniforms.breeze.value.set(wx, wz);
	};
}
const drop = `
    // Signed distance to an elongated droplet with a tapering tail.
    float stretch=elongation;
    vec2 local=q;
    local.x+=stretch*(pInfo.y-.5)*.24*(1.-q.y*q.y);
    local.y-=.075*stretch;
    local.x*=1.+stretch*(.21-.48*local.y);
    float sdf=length(local)-(.845-.041*stretch);
    float aa=clamp(fwidth(sdf)*.59,.035,.68);
    float coverageMask=1.-smoothstep(-aa,aa,sdf);
    vec2 lens=local*1.16;
    float height=sqrt(max(0.,1.-dot(lens,lens)));
    float rim=pow(1.-height,2.4);
    vec2 glint=lens-vec2(-.29,.35);
    vec2 caustic=lens-vec2(.28,-.43);
    float gleam=exp(-dot(glint,glint)*16.)+exp(-dot(caustic,caustic)*9.)*.58;
    vec3 lensColor=mix(tint*.24,pearl(),.25+.42*pInfo.y+.31*rim);
    lensColor+=pearl()*(gleam*2.65+.54*rim+.09*stretch);
    col=mix(lensColor*mix(sunColor,vec3(1.),.43),tint*1.53+light*(.67*pInfo.z+gleam),hot);
    alpha*=coverageMask*(.57+.29*height+.35*rim+.22*gleam);
  `;
const vapor = `
    float r2=dot(q,q);
    if(r2>=1.||alpha<.004)discard;
    vec2 m=q*vec2(1.7,2.1)+flow*37.-vec2(.13,.41)*t;
    float curl=FB(m*1.51+vec2(.29*t,12.));
    float vapor=V(m+vec2(curl,1.-curl)*1.8);
    float body=smoothstep(.18,.84,vapor+.17-.52*r2);
    float edgeLight=pow(sat(.47+curl-.51*vapor),4.);
    col=mix(pearl()*.51,light,.39*vapor+.38*edgeLight);
    col=mix(col,tint*.74,hot);
    col*=mix(sunColor,vec3(1.),.37+.63*hot);
    alpha*=body*sat(1.-r2)*.61;
  `;
//#endregion
//#region src/effects/cinema/stormBolt.js
const { sin: sin$3, cos: cos$2, sqrt, min: min$1, max: max$2, floor, exp, PI: PI$2 } = Math, tau$3 = 2 * PI$2;
function leaders({ group, recipe, seed, density, turbulence, mod, natural, lod, detail, rand, steps, mesh }, mode, parent = group) {
	const extra = mode === "filaments" || mode === "rim" || mod;
	const radial = mode === "filaments", rim = mode === "rim", skipping = mode === "skip";
	const mainCount = rim ? 6 : radial ? 5 : mode === "fork" ? 3 : 1;
	const major = rim || radial ? lod > 1 ? 16 : 32 : lod > 1 ? 64 : 128;
	const forks = Math.floor((extra ? 4 : mode === "fork" ? 8 : 18) * (.6 + density * .51) * (natural ? .59 : 1) * (lod > 1 ? .49 : 1));
	const twig = lod > 1 ? 1 : extra ? 2 : natural ? 3 : 4;
	const capacity = mainCount * (major + 1 + forks * (33 + twig * 13) + 12) * (detail ? 2 : 1);
	const geo = new T.BufferGeometry();
	const coords = new Float32Array(capacity * 6), tangents = new Float32Array(capacity * 6), props = new Float32Array(capacity * 8);
	const ix = capacity > 32767 ? new Uint32Array(capacity * 6) : new Uint16Array(capacity * 6);
	const attrs = [
		[
			"position",
			coords,
			3
		],
		[
			"axisL",
			tangents,
			3
		],
		[
			"strengthL",
			props,
			4
		]
	];
	for (const [name, arr, sz] of attrs) geo.setAttribute(name, new T.BufferAttribute(arr, sz).setUsage(T.DynamicDrawUsage));
	geo.setIndex(new T.BufferAttribute(ix, 1).setUsage(T.DynamicDrawUsage));
	mesh(parent, geo, `
      attribute vec3 axisL;
      attribute vec4 strengthL;
      void main(){
        vec3 v=position;
        float z=salt+strengthL.w+clockS*11.;
        v.x+=disorder*.009*sin(z+v.y*6.1+v.x*3.2);
        v.z+=disorder*.014*cos(z+v.y*4.8);
        v.xz+=breeze*.022*max(v.y,0.);
        vec4 mv=modelViewMatrix*vec4(v,1.);
        vec2 tangent=normalize((mat3(modelViewMatrix)*axisL).xy+vec2(.0001));
        vec2 norm=vec2(-tangent.y,tangent.x);
        float spread=abs(strengthL.x);
        mv.xy+=norm*length(modelViewMatrix[0].xyz)*strengthL.x;
        gl_Position=projectionMatrix*mv;
        q=vec2(sign(strengthL.x),strengthL.y);
        dataS=vec3(spread,strengthL.z,strengthL.w);
      }`, `
        float aa=clamp(.065+.49*fwidth(q.x),.1,.61);
        float x=abs(q.x);
        float phaseT=q.y*67.-clockS*11.+dataS.z;
        float flicker=sin(phaseT)*.63+.37*cos(phaseT*2.37);
        float vein=abs(q.x-(.29+.082*flicker)*sin(q.y*13.+dataS.z));
        float peel=exp(-vein/(.027+.48*aa))*max(.0,flicker)*.47;
        float fil=exp(-x*16.);
        float glow=exp(-x*4.1);
        float head=exp(-x*x/(aa*aa));
        float v=(.30*glow+1.15*head+.26*fil+peel)*(1.-smoothstep(.78,1.,x));
        float kink=.87+.13*sin(q.y*13.+t*13.4+dataS.z);
        col=(tint*.9+high*.1)*(.68+glow*1.3)+mix(high,vec3(1.),.52)*(head*3.71+fil)+tint*peel*3.;
        alpha=v*dataS.y*kink*powerS*min(1.0,.62*sqrt(.18/aa)+.36);
      `, { order: 8 });
	let last = -1, indexed = false, idx, num, rng;
	const amp = .48 + .68 * turbulence;
	const offset = () => rng() * 2 - 1;
	const allocate = (n) => Array.from({ length: n + 1 }, () => [
		0,
		0,
		0
	]);
	const trunk = allocate(major), branch = allocate(32), tip = allocate(8);
	const refined = detail ? allocate(2 * max$2(major, 32)) : null;
	const tree = (a, b, points, jitter) => {
		const n = points.length - 1;
		points[0] = a;
		points[n] = b;
		for (let step = n / 2; step >= 1; step /= 2) {
			for (let i = step; i < n; i += step * 2) {
				const l = points[i - step], r = points[i + step];
				const p = points[i];
				p[0] = (l[0] + r[0]) * .5 + offset() * jitter;
				p[1] = (l[1] + r[1]) * .5 + offset() * jitter * .72;
				p[2] = (l[2] + r[2]) * .5 + offset() * jitter;
			}
			jitter *= .593;
		}
		return points;
	};
	function profile(points, fade) {
		const n = refined && points.length > 12 ? 2 * points.length - 1 : points.length;
		return Array.from({ length: n }, (_, i) => {
			const age = i / (n - 1), k = fade ? 1 - age * .92 : 1 - .24 * cos$2(tau$3 * age);
			return {
				age,
				k,
				radius: sqrt(k)
			};
		});
	}
	const trunkProfile = profile(trunk, radial), forkProfile = profile(branch, true), tipProfile = profile(tip, true);
	const emit = (source, width, weight, shape, phase) => {
		const points = refined && source.length > 12 ? refined : source;
		const length = points === source ? source.length : source.length * 2 - 1;
		if (points !== source) {
			points[0] = source[0];
			for (let i = 1; i < source.length; i++) {
				const a = source[max$2(0, i - 2)], b = source[i - 1], c = source[i], d = source[min$1(source.length - 1, i + 1)];
				const mid = points[2 * i - 1];
				mid[0] = (9 * (b[0] + c[0]) - a[0] - d[0]) * .0625;
				mid[1] = (9 * (b[1] + c[1]) - a[1] - d[1]) * .0625;
				mid[2] = (9 * (b[2] + c[2]) - a[2] - d[2]) * .0625;
				points[2 * i] = c;
			}
		}
		for (let i = 0; i < length; i++) {
			const p = points[i], prev = points[max$2(0, i - 1)], next = points[min$1(length - 1, i + 1)];
			const { age, k, radius } = shape[i];
			const mid = points !== source && i % 2 === 1;
			const thick = .011 + (.77 + .39 * (mid ? .5 : rng())) * width * radius * (natural ? .72 : 1);
			const alpha = weight * k * (.75 + .47 * (mid ? .5 : rng()));
			if (i > 0 && !indexed) {
				const s = num * 2 - 2;
				ix[idx++] = s;
				ix[idx++] = s + 1;
				ix[idx++] = s + 2;
				ix[idx++] = s + 2;
				ix[idx++] = s + 1;
				ix[idx++] = s + 3;
			}
			const pos = 6 * num, at = 8 * num;
			coords[pos] = coords[pos + 3] = p[0];
			coords[pos + 1] = coords[pos + 4] = p[1];
			coords[pos + 2] = coords[pos + 5] = p[2];
			tangents[pos] = tangents[pos + 3] = next[0] - prev[0];
			tangents[pos + 1] = tangents[pos + 4] = next[1] - prev[1];
			tangents[pos + 2] = tangents[pos + 5] = next[2] - prev[2];
			props[at] = -thick;
			props[at + 4] = thick;
			props[at + 1] = props[at + 5] = age;
			props[at + 2] = props[at + 6] = alpha;
			props[at + 3] = props[at + 7] = phase;
			num++;
		}
	};
	const target = [
		0,
		0,
		0
	], leaf = [
		0,
		0,
		0
	];
	function emitBranches(main, width, phase) {
		for (let j = 0; j < forks; j++) {
			const p = main[1 + floor(rng() * (major - 1))];
			const h = (.46 + .88 * rng()) * (rim ? .19 : radial ? .42 : 1.68);
			const b = tau$3 * rng();
			target[0] = p[0] + h * cos$2(b);
			target[1] = p[1] + h * (skipping ? offset() : -.28 - .94 * rng());
			target[2] = p[2] + h * sin$3(b);
			if (!rim && !radial) target[1] = max$2(.013, target[1]);
			const child = tree(p, target, branch, .182 * h * amp);
			emit(child, width * (.31 + .32 * rng()), .37 + .53 * rng(), forkProfile, phase);
			for (let minor = 0; minor < twig; minor++) {
				const start = child[2 + floor(26 * rng())];
				leaf[0] = start[0] + h * .42 * offset();
				leaf[1] = start[1] - h * .49 * rng();
				leaf[2] = start[2] + h * .28 * offset();
				if (!rim && !radial) leaf[1] = max$2(.013, leaf[1]);
				emit(tree(start, leaf, tip, .068 * h * amp), width * .27, .18 + .44 * rng(), tipProfile, phase);
			}
		}
	}
	const buffers = Object.values(geo.attributes);
	function bake(frame) {
		idx = 0;
		num = 0;
		for (let i = 0; i < mainCount; i++) {
			rng = rand(Math.imul(frame, 7919) + Math.imul(seed, 6907) + Math.imul(i, 2857) >>> 0);
			let A = [
				offset() * .57,
				8.35,
				.2
			], B = [
				0,
				.03,
				0
			], width = .136, rough = .59;
			const a = tau$3 * (i + rng()) / mainCount;
			if (radial) {
				const r = .86 + .44 * rng(), y = .83 * offset();
				A = [
					cos$2(a) * r,
					y,
					sin$3(a) * r
				];
				B = [
					cos$2(a + .32) * 2.16,
					y + offset() * .9,
					sin$3(a + .32) * 2.16
				];
				rough = .18;
				width = .057;
			} else if (rim) {
				const u = a + .39 + .64 * rng();
				A = [
					cos$2(a),
					sin$3(a),
					.04
				];
				B = [
					cos$2(u),
					sin$3(u),
					.04
				];
				rough = .079;
				width = .027;
			} else if (skipping) {
				A = [
					-3.68,
					2.1,
					0
				];
				B = [
					3.68,
					2.1,
					0
				];
				rough = .64;
				width = .102;
			} else if (mode === "fork") {
				A = [
					sin$3(a) * 4.4,
					6.6,
					cos$2(a) * 4.4
				];
				B = recipe.ringedBolt ? [
					cos$2(a) * 1.6,
					.01,
					sin$3(a) * 1.6
				] : [
					0,
					.03,
					0
				];
				width = .087;
			} else if (mode === "body") {
				A = [
					.04,
					3.8,
					0
				];
				B = [
					0,
					.12,
					0
				];
				width = .067;
				rough = .43;
			} else if (recipe.smoothBolt) rough = .27;
			if (extra && !rim && !radial) width *= .56;
			const main = tree(A, B, trunk, rough * amp);
			const phase = rng() * tau$3;
			emit(main, width, extra ? .72 : 1.04, trunkProfile, phase);
			emitBranches(main, width, phase);
		}
		for (const a of buffers) {
			a.clearUpdateRanges();
			a.addUpdateRange(0, num * 2 * a.itemSize);
			a.needsUpdate = true;
		}
		if (!indexed) {
			geo.index.clearUpdateRanges();
			geo.index.addUpdateRange(0, idx);
			geo.index.needsUpdate = true;
			geo.setDrawRange(0, idx);
			indexed = true;
		}
	}
	steps.push((t) => {
		const frame = floor(t * (rim ? 7.1 : radial ? 5.8 : 3.85) + seed * .013);
		if (last !== frame) {
			bake(frame);
			last = frame;
		}
	});
}
function discharge$1(ctx) {
	const { group, recipe, seed, mod, steps, base, assembly, flare, contact, motes } = ctx;
	const horizontal = !!recipe.horizontalBolt || !!recipe.horizontalArc;
	const around = !!recipe.aroundBolt;
	const target = around ? assembly() : group;
	if (around) target.position.y = 2.26;
	leaders(ctx, around ? "filaments" : horizontal ? "skip" : recipe.forkBolt ? "fork" : mod || recipe.bodyBolt ? "body" : "stroke", target);
	if (!horizontal && !around) {
		contact(3.75, mod ? .52 : 1.32);
		flare(0, .15, 0, 3.25, {
			intensity: mod ? .5 : 1.93,
			streak: .74
		});
		if (!mod) motes(group, "hit", 320, 2.85);
	} else if (horizontal) {
		flare(-3.61, 2.1, 0, 2.12, {
			intensity: 1,
			streak: .55
		});
		flare(3.61, 2.1, 0, 2.13, {
			intensity: 1.14,
			streak: .55
		});
	}
	steps.push((t) => {
		const age = ((t * 3.85 + seed * .013) % 1 + 1) % 1;
		const k = .48 + .35 * exp(-age * 5) + .35 * exp(-Math.abs(age - .37) * 23) + .12 * cos$2(t * 5.7);
		base.powerS.value = (mod ? .72 : 1.04) * k;
	});
}
//#endregion
//#region src/effects/cinema/stormPortal.js
const { sin: sin$2, cos: cos$1, min, PI: PI$1 } = Math;
function aperture(ctx) {
	const { recipe, natural, lod, detail, smooth, steps, uniform, base, mesh, assembly, flare, contact, motes } = ctx;
	const horizontal = !!recipe.horizontalGate, slit = !!recipe.slitGate;
	const hole = !!recipe.voidGate;
	const gate = assembly();
	const baseWidth = slit ? .355 : horizontal ? 2.36 : 1.72;
	const baseHeight = horizontal ? 2.36 : 2.28;
	gate.position.y = horizontal ? .09 : 2.28;
	gate.rotation.x = horizontal ? -PI$1 * .5 : -.04;
	if (recipe.tiltedGate) gate.rotation.z = -.42;
	mesh(gate, new T.PlaneGeometry(3.52, 3.52), `
      void main(){
        q=position.xy;
        mat3 m=mat3(modelViewMatrix);
        vec3 eye=normalize(-modelViewMatrix[3].xyz);
        dataS=vec3(dot(eye,normalize(m[0])),dot(eye,normalize(m[1])),dot(eye,normalize(m[2])));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `, `
      float r=length(q);
      if(r>1.75)discard;
      vec2 p=q;
      float instability=.5+.5*disorder;
      p.x+=fracture*.2*(fb(vec2(q.y*4.,t*.74))-.5);
      p-=dataS.xy*(.27*max(.0,1.-r));
      p.x-=breeze.x*.006*q.y;
      float d=length(p);

      vec2 offset=vec2(salt,-t*.54);
      vec2 root=turn(1.7*d-.42*t)*p;
      if(softS>.5){
        root=turn(.39*d-.13*t)*p;
        root-=breeze*.009*d;
        d+=.36*(fb(root*2.9+offset*.38)-.5);
      }
      float broad=fb(root*2.7+offset*.57);
      vec2 shear=turn(3.4*d-.49*t-.96*broad)*p;
      float rag=fb(shear*7.9+offset);
      float spall=fb(shear*27.+broad*5.+offset);
      float ring=d-1.+(.135*(broad-.5)+.095*(rag-.5)+.038*(spall-.5))*instability;
      vec3 hot=mix(tint,high,.4);
      float px=clamp(.54*fwidth(ring),.009,.071);
      float edge=exp(-abs(ring)/max(.0156,px))*min(1.,.018/px);
      float shine=ridge(ring,9.);
      float s=rag*.67+spall*.33;
      float lace=ridge(ring+.04*(rag-.5)+.022*(spall-.5),163.);
      float thread=ridge(ring-.22*(rag-.51)+.058*(spall-.5),104.);
      float filament=lace+.59*thread+.38*ridge(ring+.18*(broad-.44)-.32*(rag-.5),142.);
      float pulses=(.45+.94*smoothstep(.22,.74,spall))*(1.-.68*softS);
      float burning=(.15+1.85*pow(rag,3.))*shine;
      float glow=(.29+1.46*smoothstep(.29,.83,s))*ridge(ring,4.7);
      vec3 edgeLight=(tint*2.3+low*.39)*burning+tint*.36*glow;
      edgeLight+=hot*edge*pulses*1.35+high*filament*3.62*pulses;
      ${detail ? `
      // Refracted inner seam. Angular transport moves the caustic separately
      // from the slower sheath and the distant image inside the aperture.
      float caustic=fb(turn(t*.51-d*1.42)*p*vec2(24.,18.)+spall*1.67);
      float crest=ring+.068+.063*(caustic-.5);
      float causticRim=exp(-abs(crest)/px)*sat(.95-2.*abs(rag-.47));
      edgeLight+=high*causticRim*(.57+spall*.64)+tint*ridge(crest,21.)*.41;
      ` : ""}
      vec3 vapor=(low*.63+tint*.47)*pow(sat(1.42*(s-.17)),2.)*ridge(ring,2.1);
      vec3 interior=low*.011;
      if(ring<.09&&realmCode>.5){
        vec2 view=dataS.xy/max(.33,abs(dataS.z));
        vec2 uv=q*vec2(.89,1.12)+.018*(rag-.5);
        interior=otherWorld(uv,view,t,low,tint,high);
      }else if(ring<.09){
        float dist=log(d+.065);
        vec2 warp=turn(2.42*dist-.6*t+1.12*rag)*p/(.39+d*.73);
        float fine=fb(warp*10.4+offset*.74+spall*.25);
        float fold=fb(warp*5.7+fine*.91+turn(1.18*t)*vec2(.6,.0));
        float ridges=pow(1.-abs(2.*fold-1.),8.);
        float layer=pow(.5+.5*cos(dist*24.-t*3.+rag*10.+fine*7.),2.);
        float flux=.08+.67*pow(fold,2.)+.21*layer+.16*ridges;
        float mist=fb(warp*26.-t*.31);
        float stars=smoothstep(.78,.97,sample2(warp*173.));
        interior+=(low*.6+tint*.32)*flux*flux;
        interior+=(tint*.34+high*.085)*flux*mist*layer*layer;
        interior+=high*stars*pow(mist,4.);
        interior*=smoothstep(.0,.56,d);
        interior*=1.-voidGate*.92;
        interior+=mirrorGate*mix(tint,high,fold)*(.13+.3*p.y+.4*flux);
      }
      float thickness=sat((s-.33)*3.1+1.64*glow);
      float edgeFall=smoothstep(.12,.67,ring);
      col=interior+powerS*(edgeLight+vapor*thickness+high*.073*ridge(ring+.2,6.)*s*s);
      alpha=max(1.-smoothstep(-.02,.08,ring),sat(thickness*ridge(max(.0,ring),3.7)+filament+glow))*(1.-edgeFall);
      if(softS>.5){
        float layer=fb(root*5.7+rag*1.14-vec2(.073*t,t*.41));
        float mist=pow(sat(.12+layer+spall*.33),2.);
        vec3 vaporColor=mix(low*.27,tint*1.42,mist);
        col=col*.51+vaporColor*mist*ridge(ring,3.27);
        alpha=max(.71*alpha,1.-smoothstep(-.62,.54,ring-.21*mist));
      }
    `, {
		order: 4,
		noisy: true,
		add: false,
		params: {
			realmCode: uniform(recipe.realm ?? (hole ? 3 : 2)),
			realmDepth: uniform(recipe.depth ?? 1),
			fracture: uniform(+slit),
			voidGate: uniform(+hole),
			mirrorGate: uniform(+!!recipe.mirrorGate)
		},
		functions: "uniform float fracture,voidGate,mirrorGate;" + realmShader(lod)
	});
	if (!horizontal && !natural && !recipe.noRimGate) leaders(ctx, "rim", gate);
	motes(gate, "gate", slit ? 360 : 800, 1);
	if (!horizontal) {
		if (!natural && lod < 2) for (const a of [
			.12,
			2.62,
			4.83,
			5.67
		]) flare(cos$1(a), sin$2(a), .038, .78, {
			intensity: .74,
			streak: .28,
			parent: gate
		});
		flare(0, .14, .08, 2.32, {
			intensity: 1.51,
			streak: .64
		});
	}
	contact(3.5, .79);
	steps.push((t, wx, wz) => {
		const u = (t * .284 + .19) % 1;
		const k = recipe.pulseGate ? .02 + .98 * smooth(4.4 * u) * (1 - smooth((u - .76) * 4.15)) : 1 + .014 * sin$2(t * 2.37);
		gate.scale.set((recipe.aperture ?? 1) * baseWidth * k, baseHeight * (slit ? .49 + .51 * k : k), min(baseWidth, baseHeight));
		gate.rotation.y = horizontal ? 0 : .095 * sin$2(t * .71);
		gate.rotation.z = (recipe.tiltedGate ? -.42 : 0) + wx * .006;
		base.powerS.value = (recipe.flickerGate ? .82 + .29 * sin$2(t * 13.4) : 1) * (.92 + .104 * sin$2(t * 3.73));
	});
}
//#endregion
//#region src/effects/cinema/stormOrb.js
const { sin: sin$1, cos, max: max$1, pow: pow$1, PI } = Math, tau$2 = 2 * PI;
function sphere(ctx) {
	const { recipe, natural, detail, smooth, steps, uniform, base, mesh, assembly, flare, contact, motes } = ctx;
	const dark = !!recipe.darkOrb, fluid = !!recipe.fluidOrb, stone = !!recipe.stoneOrb, fire = !!recipe.fireOrb;
	const many = !!recipe.orbitMoons;
	const r = dark ? 1.26 : fluid ? 1.6 : stone ? 1.39 : recipe.smallOrb ? .55 : 1.12;
	const center = assembly();
	center.position.y = stone ? r : 2.43;
	const expand = dark && recipe.blackHoleOrb ? 2.82 : 1.77;
	mesh(center, new T.PlaneGeometry(expand * 2, expand * 2), `
      void main(){
        q=position.xy;
        vec4 mv=modelViewMatrix[3];
        mv.xy+=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz))*position.xy;
        dataS=normalize(vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z));
        gl_Position=projectionMatrix*mv;
      }`, `
      float r=length(q);
      if(r>limit)discard;
      vec2 p=q;

      if(heartS>0.)p.y-=.53*sqrt(abs(p.x));
      vec2 uv=turn(t*.43)*p*vec2(1.,1.-.33*heartS);
      float z=sqrt(max(0.,1.-min(r*r,1.)));
      vec3 n=vec3(uv,z);
      vec3 angle=vec3(dataS.xy*.52,0.);
      vec3 f=n*2.17+angle+vec3(salt,t*.44,-t*.84);
      float a=clouds(f);
      float b=clouds(f*2.11+a*1.7+vec3(0.,-.63*t,.18*t));
      float warp=(a-.51)*.17+(b-.46)*.056;
      float d=length(p)-1.+warp*disorder;
      float inner=1.-smoothstep(-.042,.045,d);
      float shell=ridge(d,34.);
      float fringe=ridge(d,7.5);
      vec3 hot=mix(tint,high,.53);
      vec3 fieldColor=low*.13;
      float rim=pow(1.-z,2.);
      float tendrils=.0;
      if(d<.4){
        vec2 swirl=turn(2.*z+2.6*b+.46*t)*p;
        float wisps=fb(swirl*6.2+vec2(.0,t*.32));
        float c=fb(swirl*13.3+vec2(-1.6*t,a*3.5));
        float streak=abs(a*1.17+.28*b+.32*wisps-.85);
        float web=ridge(streak,47.)+ridge(c+.31*b-.65,52.)*.3;
        float corona=shell*(.52+.83*c)+.62*fringe*wisps;
        float stormy=sat(.49*a+.42*b+.29*wisps);
        ${detail ? `
        float shellNoise=sample3(f*7.37+vec3(wisps*2.2,b*2.36,t));
        float ridged=ridge(shellNoise*.27+.73*wisps-.49,42.);
        web+=.32*ridged;
        corona+=.48*ridged*fringe;
        ` : ""}
        tendrils=web*fringe;
        vec3 plasma=low*.5*stormy+tint*(stormy*stormy+.21*web*web);
        plasma+=high*.16*web*web*wisps+tint*.29*wisps*wisps;
        vec3 core=high*exp(-r*4.2)*(1.1+2.35*stormy);
        fieldColor=plasma+core;
        if(fluid>.5||stone>.5){
          vec3 normalS=normalize(vec3(p,z)+vec3(a,b,c)*.23-.13);
          vec3 spec=normalize(vec3(-.43,.57,.67));
          float lens=pow(max(0.,dot(normalS,spec)),73.);
          float horizon=smoothstep(-.12,.03,normalS.y+b*.21-.1);
          float lines=ridge(b+.19*c-.62,43.);
          fieldColor=mix(low*.27,tint*.37,horizon)*(.17+.86*stormy);
          fieldColor+=high*(1.68*lens+.45*rim+.31*lines*lines);
          if(stone>.5){
            float rough=fb(p*58.+vec2(a,b)*3.);
            float facing=sat(dot(normalS,spec));
            fieldColor=mix(low,tint,sat(rough*1.3-.18))*(.13+facing*.88)*(.54+b-.53*lines);
          }
        }
        if(dark>.5)fieldColor=low*.03;
        if(eye>.5){
          float rad=length(p*vec2(2.8,.87));
          float iris=fb(vec2(atan(p.y,p.x+.0001)*29.,r*3.+t*.67));
          fieldColor=mix(vec3(.002),tint*iris+high*pow(iris,5.),smoothstep(.53,.59,rad));
        }
        float roughness=1.-.91*stone-.54*fluid;
        fieldColor*=inner;
        fieldColor+=hot*1.36*corona*roughness+high*1.47*web*fringe*roughness;
        fieldColor+=mix(tint,high,.32)*1.46*ridge(d-.1*(c-.57),88.)*roughness;
      }
      if(softS>.5&&dark<.5&&eye<.5){
        vec3 normalS=normalize(vec3(p,z)+vec3(a,b,a)*.22-.14);
        float diffuse=sat(dot(normalS,normalize(vec3(-.57,.79,.32))));
        float grain=fb(14.*uv+2.6*b+.38*t);
        vec3 body=mix(low,tint,sat(.14+grain*diffuse*1.23));
        fieldColor=mix(fieldColor,body*inner*(.29+1.6*grain),.51);
        fieldColor+=hot*pow(diffuse,42.)*.52;
      }
      col=fieldColor*powerS;
      alpha=max(inner*(1.-.39*fluid),sat(shell+fringe+tendrils));
      if(blackHole>.5){
        vec2 v=turn(-.21)*p;
        v.y+=.21*exp(-3.*abs(v.x))+.035*b;
        v.y+=.27*exp(-2.*abs(r-1.));
        float u=length(v*vec2(.62,2.83));
        float flow=fb(vec2(u*15.-t*1.3,atan(v.y,v.x+.0001)*1.75+t*.57));
        float disk=pow(flow+.13,3.)*ridge(.98-u,2.25)*smoothstep(.42,.9,r);
        disk+=ridge(v.y-.03*flow,36.)*(.34+.42*flow);
        vec3 diskC=mix(tint,high,sat(disk*.95));
        col+=diskC*disk*3.1+high*.61*pow(disk,3.);
        alpha=max(alpha,sat(disk*2.));
      }
      alpha*=1.-smoothstep(limit-.26,limit,r);
    `, {
		add: false,
		noisy: true,
		params: {
			dark: uniform(+dark),
			fluid: uniform(+fluid),
			stone: uniform(+stone),
			heartS: uniform(+!!recipe.heartOrb),
			eye: uniform(+!!recipe.eyeOrb),
			blackHole: uniform(+!!recipe.blackHoleOrb),
			limit: uniform(expand)
		},
		functions: "uniform float dark,fluid,stone,heartS,eye,blackHole,limit;"
	});
	if (!stone) {
		motes(center, "corona", fire ? 456 : 335, 1);
		if (!fluid && !dark && !natural) flare(0, 0, 0, 2.74, {
			intensity: .65,
			streak: .59,
			parent: center
		});
		if (fire && !recipe.noOrbFilaments) leaders(ctx, "filaments", center);
	}
	const moons = [];
	if (many) {
		const orbit = assembly();
		for (let j = 0; j < 5; j++) moons.push(flare(0, 0, 0, 1.42, {
			intensity: 1.5,
			streak: .29,
			parent: orbit
		}));
	}
	contact(2.7, .62);
	steps.push((t, wx, wz) => {
		const age = t * .41 % 1;
		const size = recipe.collapsingOrb ? .16 + .84 * (1 - smooth(age * 1.18)) : recipe.growingOrb ? .51 + .46 * age : recipe.heartOrb ? .95 + .14 * pow$1(max$1(0, sin$1(t * 6)), 4) : 1 + .026 * sin$1(2.7 * t);
		center.scale.setScalar(r * size);
		center.position.y = stone ? r * size : 2.32 + .14 * sin$1(t * 1.1);
		center.position.x = stone ? (age - .5) * 5.3 : wx * .029;
		center.position.z = wz * .028;
		base.powerS.value = recipe.flickerOrb ? .66 + .27 * sin$1(t * 8.6) : .96 + .054 * sin$1(t * 3.46);
	});
	moons.forEach((w, j) => steps.push((t) => {
		const angle = t * 1.36 + tau$2 * j / 5;
		const a = recipe.fastOrb ? (t * .43 + j / 5) % 1 : 1;
		w.position.set(2 * cos(angle) * a, center.position.y + sin$1(angle * 2.5 + .43 * t) * .92, sin$1(angle) * 2 * a);
	}));
}
//#endregion
//#region src/effects/cinema/stormBeams.js
const { sin, pow } = Math;
function lances(ctx) {
	const { group, recipe, mod, laser, detail, steps, uniform, base, mesh, assembly, flare, contact, motes } = ctx;
	const ambient = !laser && !!recipe.ambientBeam;
	const light = !!recipe.slenderBeam;
	const split = !!recipe.prismLaser, cols = recipe.beamColumns ?? (ambient ? 4 : split ? 3 : 1);
	const width = ambient ? 1.39 : mod ? .98 : laser ? light ? .4 : recipe.wideLaser ? 1.34 : .84 : light ? .59 : cols > 1 ? .91 : 1.52;
	for (let i = 0; i < cols; i++) {
		const ofs = i - .5 * (cols - 1), axis = new T.Vector3(), begin = new T.Vector3(), end = new T.Vector3();
		if (laser) {
			begin.set(-3.48, 2.1, 0);
			end.set(3.48, 2.12 + ofs * 1.52, .04);
			if (recipe.twinBeam) begin.y += ofs * .74;
			if (recipe.highStrike) end.y += 1.84;
			if (recipe.lowLaserEnd) end.y = .21;
		} else {
			begin.set(1.33 * ofs, .01, cols === 1 ? 0 : 1.14 * sin(i * .94));
			end.copy(begin);
			end.y = ambient ? 10 : 8;
			if (ambient) end.x -= 2.38;
		}
		const root = assembly();
		const origin = begin.clone();
		axis.copy(end).sub(begin);
		const rayTint = split ? [
			new T.Color("#ff3d38"),
			new T.Color("#45f897"),
			new T.Color("#9787ff")
		][i] : base.tint.value;
		mesh(root, new T.PlaneGeometry(2, 2, 1, detail ? 36 : 14), `
        uniform vec3 startS,beamS;
        uniform float radius,bandS,runS;
        void main(){
          float f=uv.y;
          vec3 center=startS+beamS*f;
          center.xz+=breeze*.009*sin(f*tau*.5)*disorder;
          center.y+=runS*sin(f*3.14159)*.084*sin(clockS*2.7+bandS);
          vec3 direction=mat3(modelViewMatrix)*beamS;
          vec2 n=normalize(vec2(-direction.y,direction.x)+vec2(.0001));
          vec4 mv=modelViewMatrix*vec4(center,1.);
          mv.xy+=n*position.x*radius*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*mv;
          q=vec2(position.x,f);
          dataS=vec3(bandS,runS,1.);
        }`, `
          float u=q.x,h=q.y;
          float y=h*6.96;
          float tm=t*(1.4+dataS.x*.016);
          vec2 trail=vec2(u*4.6,y*.71-2.18*tm);
          float broad=fb(trail+salt+dataS.x);
          float dist=fb(2.2*trail+vec2(tm,broad*1.65));
          float fine=fb(vec2(u*42.,y*4.-tm*16.)+2.6*broad+dataS.x);
          float diff=fb(vec2(u*14.+dist*1.4,y*1.61-tm*5.2));
          float flux=.21+.54*broad+.28*fine;
          float deviation=(broad-.5)*.24*disorder;
          float x=u+deviation+.018*(fine-.5)*disorder;
          float p=tm*3.57-y*3.+dataS.x+diff*.96;
          float a=sin(p)*.17,b=sin(p*1.46+.47)*.33;
          float aa=clamp(.51*fwidth(x),.008,.12);
          float strand=ridge(x-a,53.)+ridge(x-b+.11*dist,83.)*.75+ridge(x+.47*sin(p*.85+dist),103.)*.29;
          float flareS=ridge(x,4.4)*flux;
          float hotFilament=exp(-abs(x)/max(.023,aa))*min(1.,.031/aa);
          ${detail ? `
          float weft=sample2(vec2(u*71.+diff*1.43,y*9.3-12.1*tm));
          float fringe=abs(abs(x)-.27-.13*(weft-.5)-.067*dist);
          strand+=exp(-fringe/(.012+aa))*(.21+.53*weft);
          ` : ""}
          float edge=pow(diff+.19,5.)*ridge(x,1.88);
          float m=pow(sat(1.27*fine),6.);
          float light=ridge(x,11.52)*(.61+1.26*m);
          float bed=ridge(x,4.06)*pow(broad+.28,3.);
          float shell=bed+light+strand*.5+edge;
          col=hueS*(light*1.63+edge*1.37+strand*1.53+flareS*.98);
          col+=high*(2.88*hotFilament+strand*1.19+pow(m,2.)*bed);
          col+=low*shell*.73;
          alpha=sat((.38*bed+light+strand+edge+flareS)*powerS);
          if(softS>.5){
            float vol=pow(sat(broad+.29),2.)*ridge(x,3.21);
            float penumbra=ridge(x,6.)*sat(.28+diff);
            col=hueS*(.48+vol*1.46)+high*(.21*vol+.83*penumbra+hotFilament);
            alpha=sat(.77*vol+penumbra*.64+hotFilament*.47);
          }
          if(shade>.5){
            col=mix(col,low*.08,ridge(x,9.));
            alpha=max(alpha,ridge(x,13.));
          }
          if(ambientS>.5){
            float variation=fb(vec2((u+.031*sin(.37*t))*13.+dataS.x,h*.4+.19*t));
            float shaft=sat(.3+variation+.8*(fine-.62))*pow(sat(1.-abs(u)),1.44);
            col=hueS*mix(.78,1.4,broad)+high*variation*.66;
            alpha=shaft*.31*powerS*smoothstep(-.05,.46,h);
          }
          float ends=dataS.y>.5?smoothstep(0.,.04,h)*(1.-smoothstep(.96,1.,h)):1.-smoothstep(.76,1.,h);
          alpha*=ends*strength*(1.-smoothstep(.66,1.,abs(u)));
        `, {
			order: 6,
			noisy: true,
			add: !recipe.voidLaser,
			params: {
				hueS: uniform(rayTint),
				startS: uniform(origin),
				beamS: uniform(axis),
				radius: uniform(width),
				bandS: uniform(i * 3.8),
				runS: uniform(+laser),
				ambientS: uniform(+ambient),
				shade: uniform(+!!recipe.voidLaser),
				strength: uniform(mod ? .25 : cols >= 2 ? .81 : 1)
			},
			functions: "uniform vec3 hueS; uniform float ambientS,strength,shade;"
		});
		if (!ambient && !mod) {
			flare(...begin.toArray(), laser ? 1.94 : 2.41, {
				intensity: 1.26,
				streak: .4
			});
			if (laser) flare(...end.toArray(), 2.26, {
				intensity: 1.72,
				streak: .54
			});
		}
	}
	if (!laser && !mod) {
		contact(3.5, ambient ? .45 : 1.12);
		motes(group, "pillar", ambient ? 360 : 830, ambient ? 3.5 : light ? .67 : 1.61);
		if (!ambient && !light) motes(group, "hit", 230, 1.9);
	}
	steps.push((t) => {
		base.powerS.value = (.93 + .064 * sin(7 * t) + .076 * sin(3.6 * t)) * (recipe.pulsingBeam ? .46 + .74 * pow(.5 + .5 * sin(t * 3.1), 2) : 1);
	});
}
//#endregion
//#region src/effects/cinema/stormMotes.js
const { max } = Math;
function bindMotes({ density, mod, rnd, uniform, mesh }) {
	return function motes(parent, mode, count, radius) {
		const n = max(32, Math.round(count * density * (mod ? .44 : 1)));
		const rand4 = new Float32Array(4 * n);
		for (let i = 0; i < rand4.length; i++) rand4[i] = rnd();
		const g = instancedPlane({
			count: n,
			attributes: { serial: [rand4, 4] }
		});
		const flight = {
			gate: `
        float a=b*tau+clockS*(.27+c*.23)+u*u*1.74;
        float r=radius*(.37+1.53*pow(1.-u,2.)+.07*sin(8.*u+12.*c));
        vec2 o=vec2(cos(a),sin(a));
        center=vec3(o*r,(c-.5)*1.25*(1.-u)-u*.3);
        tangent=vec3(vec2(-o.y,o.x)*r*u*1.47-.95*o,0.);
        center.x+=breeze.x*.034*(1.-u);
        speed=.095+.47*d+.67*u;
      `,
			corona: `
        float a=b*tau+clockS*(.35+c*.31)+u*1.37;
        float y=c*2.-1.,rw=sqrt(max(.0,1.-y*y));
        float r=radius*(1.12+.18*d+.96*u*u);
        vec3 o=vec3(cos(a)*rw,y,sin(a)*rw);
        center=o*r;
        tangent=vec3(-o.z,.06,o.x)*2.1+o*u;
        speed=.27+.59*d;
        center.xz+=breeze*.043*u;
      `,
			pillar: `
        float a=b*tau+clockS*.43+u*1.7;
        float r=radius*(.13+.97*pow(c,2.));
        center=vec3(cos(a)*r,u*6.7,sin(a)*r);
        center.xz+=breeze*.096*u;
        tangent=vec3(-.2*r*sin(a),1.75,.2*r*cos(a));
        speed=.12+1.27*d;
      `,
			hit: `
        float a=b*tau;
        float f=1.-exp(-3.3*u);
        float r=radius*(.05+c*.96)*f;
        center=vec3(cos(a)*r,.01+4.*u*(1.-u)*(.09+1.3*d*d),sin(a)*r);
        center.xz+=breeze*.022*u;
        tangent=vec3(cos(a)*(.32+c),(.5-u)*3.,sin(a)*(.32+c));
        speed=.12+.81*c+2.6*(1.-f);
      `
		}[mode];
		mesh(parent, g, `
      attribute vec4 serial;
      uniform float radius;
      void main(){
        float b=serial.x,c=serial.y,d=serial.z;
        float u=fract(serial.w+clockS*(.21+.53*d)*${mode === "hit" ? "1.95" : "1."});
        vec3 center,tangent;
        float speed;
        ${flight}
        vec4 mv=modelViewMatrix*vec4(center,1.);
        vec3 dir=mat3(modelViewMatrix)*tangent;
        vec2 x=normalize(dir.xy+vec2(.0001)),perp=vec2(-x.y,x.x);
        float s=max(.001,length(modelViewMatrix[0].xyz));
        float szR=fract(37.61*b+1.6*c+27.1*d);
        float size=(.0046+.0091*pow(szR,3.))*(1.-.19*softS);
        speed*=1.-.58*softS;
        mv.xy+=s*(position.x*x*size*(1.+speed*6.7)+position.y*perp*size);
        gl_Position=projectionMatrix*mv;
        q=position.xy;
        dataS=vec3(smoothstep(0.,.09,u)*(1.-smoothstep(.43,1.,u)),szR,d);
      }`, `
        vec2 st=q*vec2(1.,1.-.33*q.x);
        float core=exp(-dot(st,st)*8.6);
        float v=(.33*exp(-dot(q,q)*3.3)+.77*core)*(1.-smoothstep(.7,1.,length(q)));
        col=mix(tint,high,sat(.14+dataS.y+.37*v))*(.67+2.1*v);
        alpha=v*dataS.x*(.94+dataS.z)*powerS;
      `, {
			order: 10,
			params: { radius: uniform(radius) }
		});
	};
}
//#endregion
//#region src/effects/cinema/storm.js
function orb(ctx) {
	const { group, recipe, mod, steps, base } = ctx;
	if (!recipe.twinOrbBodies || mod) return sphere(ctx);
	const bodies = impactBodies(group, recipe, 2);
	steps.push((t) => bodies.moons(base.castS.value, t, .48));
}
const stormShapes = new Map(Object.entries({
	bolt: {
		build: discharge$1,
		pulse: true
	},
	portal: { build: aperture },
	orb: { build: orb },
	laser: {
		build: lances,
		laser: true
	},
	beam: { build: lances }
}));
function storm(group, recipe) {
	const { kind, seed = 1, density = 1, turbulence = 1, colors, mod = false } = recipe;
	const shape = stormShapes.get(kind) ?? stormShapes.get("beam");
	const laser = !!shape.laser;
	const { max, min, PI } = Math;
	const natural = recipe.style === "natural";
	const lod = recipe.lod || 0, detail = lod < 2 && recipe.quality !== "eco";
	const sat = (x) => min(1, max(0, x)), smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
	const rand = (n = seed) => lcg(n);
	const rnd = rand(seed ^ 82455319);
	const steps = [], uniform = (value) => ({ value });
	const base = {
		low: uniform(new T.Color(colors[0])),
		tint: uniform(new T.Color(colors[1])),
		high: uniform(new T.Color(colors[2])),
		clockS: uniform(0),
		castS: uniform(0),
		breeze: uniform(new T.Vector2()),
		powerS: uniform(1),
		disorder: uniform(turbulence),
		fieldS: uniform(null),
		salt: uniform(rnd() * 58),
		softS: uniform(+natural)
	};
	const header = `
    uniform vec3 low,tint,high;
    uniform vec2 breeze;
    uniform float clockS,castS,powerS,disorder,salt,softS;
    const float tau=6.28318530718;
    varying vec2 q;
    varying vec3 dataS;
  `;
	const field = `
    uniform sampler2D fieldS;
    float sample2(vec2 p){
      vec2 f=fract(p);
      return texture2D(fieldS,(floor(p)+.5+f*f*(3.-2.*f))/256.).r;
    }
    float sample3(vec3 p){
      float z=fract(p.z);
      vec2 q=p.xy+floor(p.z)*vec2(37.,113.);
      return mix(sample2(q),sample2(q+vec2(37.,113.)),z*z*(3.-2.*z));
    }
    float fb(vec2 p){
      mat2 m=mat2(1.69,1.25,-1.25,1.69);
      float v=.52*sample2(p);
      p=m*p+.73;v+=.26*sample2(p);
      ${detail ? `p=m*p+.47;v+=.13*sample2(p);
      p=m*p+.79;v+=.065*sample2(p);
      return v+.012;` : "return v*1.14+.052;"}
    }
    float clouds(vec3 x){
      const mat3 m=mat3(.00,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
      float s=.51*sample3(x);x=m*x*2.08;
      s+=.265*sample3(x);x=m*x*2.11;
      ${detail ? "s+=.143*sample3(x);x=m*x*2.05;return s+.082*sample3(x);" : "return s*1.18+.043;"}
    }
    ${ridge}
  `;
	const plane = `
    void main(){
      q=position.xy;dataS=vec3(0.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
	const face = `
    void main(){
      q=position.xy;dataS=vec3(0.);
      vec4 mv=modelViewMatrix[3];
      mv.xy+=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz))*position.xy;
      gl_Position=projectionMatrix*mv;
    }`;
	function mesh(parent, geo, vert, frag, { order = 4, add = true, noisy = false, params = {}, attributes = "", functions = "" } = {}) {
		if (noisy) base.fieldS.value ??= noiseTexture(rnd, 256);
		const mat = fxMaterial({
			uniforms: {
				...base,
				...params
			},
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			blending: add ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat", "turn"],
			vertex: header + attributes + vert,
			fragment: header + (noisy ? field : "") + functions + `
        void main(){
          float t=clockS;
          vec3 col=tint;
          float alpha=1.;
          ${frag}
          if(alpha<.001)discard;
          gl_FragColor=vec4(max(vec3(.0),col),sat(alpha));
        }`
		});
		const obj = new T.Mesh(geo, mat);
		obj.frustumCulled = false;
		obj.renderOrder = order;
		parent.add(obj);
		return obj;
	}
	function assembly(parent = group) {
		const g = new T.Group();
		parent.add(g);
		return g;
	}
	function flare(x, y, z, scale, { intensity = 1, streak = .25, parent = group } = {}) {
		const glint = mesh(parent, new T.PlaneGeometry(2, 2), face, `
      float r=length(q);
      float width=exp(-r*r*14.);
      float point=exp(-r*22.);
      float slitAA=max(.006,.43*fwidth(q.y));
      float flareS=exp(-abs(q.y)/slitAA-abs(q.x)*4.)*min(1.,.009/slitAA);
      float halo=exp(-abs(r-.21)*57.)*(.44+.42*sin(t*4.3+r*16.));
      float corona=exp(-r*4.8);
      float v=corona*.45+point*.8+(flareS*slit+halo*.12)*(1.-softS);
      col=mix(tint,high,sat(point*3.+flareS*.4))*(.36+1.15*width+point*3.);
      alpha=v*powerS*strength*(1.-smoothstep(.76,1.,r))*(1.-.49*softS);
    `, {
			order: 8,
			params: {
				strength: uniform(intensity),
				slit: uniform(streak)
			},
			functions: "uniform float strength,slit;"
		});
		glint.position.set(x, y, z);
		glint.scale.setScalar(scale);
		return glint;
	}
	function contact(radius = 2.6, intensity = .65) {
		const pulse = shape.pulse && !mod;
		const spot = mesh(group, new T.PlaneGeometry(2, 2), plane, `
      float r=length(q),n=fb(q*9.+salt);
      float v=exp(-4.05*r)*(.63+.84*n)*(1.-smoothstep(.68,1.,r));
      col=mix(tint,high,exp(-r*7.))*(.53+v*1.9);
      alpha=v*powerS*strength;
      ${pulse ? `
      float cycle=fract(clockS*3.85+dischargeOffset);
      float d=r-.53*sqrt(cycle)+.046*(n-.5);
      float surge=ridge(d,101.)*(1.-cycle);
      float spokes=sin(atan(q.y,q.x+.0001)*15.+n*9.+cycle);
      float mark=exp(-abs(spokes)*19.)*ridge(d,4.1);
      alpha+=powerS*strength*(surge*.63+.32*mark);
      col+=high*(surge+.41*mark);` : ""}
    `, {
			order: 1,
			noisy: true,
			params: { strength: uniform(intensity) },
			functions: "uniform float strength;" + (pulse ? "uniform float dischargeOffset;" : "")
		});
		if (pulse) bindDrawUniforms(spot.material, { dischargeOffset: uniform(+(seed * .013).toFixed(6)) });
		spot.rotation.x = -PI / 2;
		spot.position.y = .018;
		spot.scale.setScalar(radius);
		return spot;
	}
	const motes = bindMotes({
		density,
		mod,
		rnd,
		uniform,
		mesh
	});
	shape.build({
		group,
		recipe,
		seed,
		density,
		turbulence,
		mod,
		natural,
		lod,
		detail,
		rand,
		steps,
		base,
		mesh,
		assembly,
		flare,
		contact,
		motes,
		smooth,
		uniform,
		laser
	});
	const strike = recipe.strikeAt ?? null;
	if (!mod && !recipe.loop && strike !== null) {
		const lens = mesh(group, new T.PlaneGeometry(2, 2), face, `
      float age=(castS-contactTime)*4.8;
      if(age<0.||age>=1.)discard;
      float r=length(q),a=atan(q.y,q.x+.0001);
      float n=fb(q*6.+t*.81);
      float d=r-.81*sqrt(age)+.08*(n-.51);
      float ring=ridge(d,49.)+.41*ridge(d+.073,78.);
      float rays=pow(.5+.5*cos(a*31.+n*12.7),13.)*ridge(d,6.);
      float core=exp(-r*4.6)*(1.-age)*2.1;
      float flare=exp(-abs(q.y)*58.-abs(q.x)*3.7);
      col=high*(1.75*core+.96*flare+.63*ring)+tint*(.94+.56*rays);
      alpha=(core+.61*ring+.59*rays+.44*flare)*(1.-age)*(1.-smoothstep(.79,1.,r));
    `, {
			order: 9,
			noisy: true,
			params: { contactTime: uniform(strike) },
			functions: "uniform float contactTime;"
		});
		lens.position.set(laser ? 3.48 : 0, recipe.highStrike ? 3.96 : laser ? 2.12 : recipe.groundStrike ? .22 : 2.33, .24);
		lens.scale.setScalar(laser ? 1.61 : 2.46);
		steps.push(() => {
			const u = base.castS.value - strike;
			lens.visible = u >= 0 && u < .21;
		});
	}
	return (t, wx = 0, wz = 0) => {
		base.castS.value = t / (recipe.duration || 1);
		if (natural) t *= .81;
		base.clockS.value = t;
		base.breeze.value.set(wx, wz);
		for (let i = 0; i < steps.length; i++) steps[i](t, wx, wz);
	};
}
//#endregion
//#region src/effects/cinema/combustionDraw.js
let cached;
function thermalLattice() {
	return volumeMap((cached ??= volumeBytes$1(347)).slice());
}
const header = `
    uniform vec3 shade,tint,bright;
    uniform float detail,seconds,turbulence,extra,period,ember,ident,origin;
    uniform vec2 air;
    varying vec2 uv0;
    varying float localEvent;
    varying vec4 life,patchData;
    const float tau=6.28318530718;
    ${polar}
    mat2 rot(float a){vec2 z=polar(a);return mat2(z.x,z.y,-z.y,z.x);}
    float ageAt(float t){return fract(t/period)*period;}
    float pulse(float t){return .91+.053*sin(t*12.7)+.043*sin(25.3*t)+.03*sin(5.1*t);}
    vec3 temp(float heat){
      float a=sat(heat);
      vec3 cool=mix(shade*.28,tint*1.19,smoothstep(.02,.74,a));
      vec3 warm=mix(cool,bright*vec3(2.4,1.53,.76),smoothstep(.72,1.09,a));
      vec3 palette=mix(cool,bright*1.76,smoothstep(.64,1.09,a));
      return mix(palette,warm,ember)*(1.+2.65*max(0.,heat-.75));
    }
  `;
const noise = `
    uniform sampler2D lattice;
    float n(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 c=texture2D(lattice,(i.xy+f.xy+i.z*vec2(37.,17.)+.5)/256.).rg;
      return mix(c.x,c.y,f.z);
    }
    const mat3 twist=mat3(.00,.8,.60,-.8,.36,-.48,-.60,-.48,.64);
    float field(vec3 p){
      float f=n(p)*.485;
      p=twist*p*2.08+13.81;
      f+=n(p)*.257;
      if(detail>=3.)return .5+(f-.371)*1.12;
      p=twist*p*2.06+7.13;
      f+=n(p)*.138;
      if(detail>=2.)return .5+(f-.44)*1.06;
      p=twist*p*2.04+31.7;
      f+=n(p)*.077;
      p=twist*p*2.03+12.6;
      return f+n(p)*.043;
    }
  `;
function combustionDraw(group, uniforms, { recipe, kind, mist, chain, lod, random }) {
	return function draw(count, order, vs, fs, { add = false, textured = true, segments = 1 } = {}) {
		if (textured && !uniforms.lattice) uniforms.lattice = { value: thermalLattice() };
		const rows = segments === 1 ? 1 : Math.max(9, Math.ceil(segments * [
			1.69,
			1.25,
			.84,
			.56
		][Math.min(3, lod)]));
		const budget = count > 5 && lod >= 2 ? .68 : 1;
		const num = chain ? 3 * Math.max(1, Math.round(count * budget * .48)) : Math.max(1, Math.round(count * budget));
		const [a, b] = particleSeeds(num, random);
		const g = instancedPlane({
			segY: rows,
			count: num,
			attributes: {
				jitter: [a, 4],
				params: [b, 4]
			}
		});
		const mat = fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			blending: add ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat"],
			vertex: header + `
        attribute vec4 jitter,params;
        vec4 mv(vec3 p){return modelViewMatrix*vec4(p,1.);}
        float scaleOf(){return length(modelViewMatrix[0].xyz);}
        void main(){
          float t=seconds,evt=ageAt(t),a=jitter.x,b=jitter.y,c=jitter.z,d=jitter.w;
          float e=params.x,f=params.y,i=params.z,j=params.w;
          ${chain ? `
            float lane=mod(j,3.);
            float local=evt-period*lane*${chainDelay};
            evt=max(0.,local);
          ` : ""}
          localEvent=evt;
          vec3 pos=vec3(0.);
          uv0=position.xy;life=vec4(0.);patchData=jitter;
          vec2 offset=vec2(0.);
          ${vs}
          ${chain ? `
            pos.x+=1.76*(lane-1.);
            if(local<0.)life.x=0.;
            else life.x*=smoothstep(.0,.026,local);
          ` : ""}
          if(life.x<.0009){gl_Position=vec4(3.,3.,3.,1.);return;}
          vec4 view=mv(pos);
          view.xy+=offset*scaleOf();
          gl_Position=projectionMatrix*view;
        }`,
			fragment: header + (textured ? noise : "") + `
        void main(){
          float t=seconds,evt=localEvent;
          vec2 q=uv0;
          float fade=life.x,age=life.y,s=life.z,h=life.w;
          float alpha=0.;
          vec3 col=vec3(0.);
          ${fs}
          if(alpha<.001)discard;
          gl_FragColor=vec4(max(col,vec3(0.)),sat(alpha));
        }`
		});
		const mesh = new T.Mesh(g, mat);
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		mesh.name = "Thermal transport · " + kind;
		group.add(mesh);
		if (recipe.splitParts && mist) instanceBands(mesh, "params", "Low mist", "High mist");
	};
}
//#endregion
//#region src/effects/cinema/combustionFlames.js
function flameRibbons({ recipe, density, mod, blast, jet, candle, torch, draw }) {
	const thin = candle || torch;
	const height = mod ? blast ? 3.72 : 2.45 : candle ? 2.25 : torch ? 3.3 : jet ? 5.8 : recipe.flameHeight ?? 4.7;
	const spread = mod ? blast ? 1.38 : .39 : candle ? .03 : torch ? .19 : recipe.wideFlame ? 1.48 : jet ? .12 : .87;
	const width = mod ? blast ? 1.17 : .54 : candle ? .32 : torch ? .57 : jet ? 1.35 : 1.04;
	const f = (x) => Number(x).toFixed(3);
	const vent = jet ? `
      pos.x=-2.94+g*extent;
      pos.y=1.52+pos.y*.09+g*g*.91;
      pos.yz+=vec2(.21*sin(g*18.-t*9.),.23*cos(g*15.-t*7.))*g*turbulence;
      vec3 along=vec3(1.,.04+g*.26,.08);
      radius*=.23+1.39*g;
    ` : `
      pos.y=.024+g*extent;
      vec3 along=vec3(air.x*.042*g,1.,air.y*.042*g);
    `;
	draw((thin ? 2.4 : mod ? 2.8 : 5.7) * Math.pow(density, .57) + 1, 7, `
      float g=uv.y;
      float time=t*(${candle ? ".49" : "1."});
      float angle=tau*fract(j*.381966+origin);
      float root=pow(i,.77);
      float lift=1.-root*.54;
      float extent=${f(height)}*lift*(.94+.08*b+.047*sin(time*4.+angle));
      float phase=angle+g*6.-time*6.7;
      pos.xz=polar(angle)*(${f(spread)}*root*(1.-.33*g));
      ${recipe.twinFlame ? "pos.x+=mod(j,2.)<.5?-.79:.79;" : ""}
      float radius=(.64+.44*c)*${f(width)}*(.78+.54*g);
      float stride=radius*g*(.33+.36*g)*turbulence;
      pos.xz+=stride*(.64*polar(phase)+.32*polar(time*3.6+angle+g*12.));
      pos.xz+=air*extent*g*g*(${candle ? ".025" : ".056"});
      ${vent}
      vec3 tangent=mat3(modelViewMatrix)*along;
      vec2 side=vec2(tangent.y,-tangent.x)/max(.18*scaleOf(),length(tangent.xy));
      offset=position.x*side*radius;
      if(length(side)<.95)offset.y+=position.x*radius*(1.-length(side));
      life=vec4(1.-.18*i,g,137.*d+a*17.,.12+.87*e);
    `, `
      float x=q.x,y=age;
      float tm=t*(.84+.32*h)*${candle ? ".55" : "1."};
      vec3 p=vec3(2.4*x,3.8*y-tm*3.45,s+tm*.92);
      float tease=.49+.47*turbulence;
      vec3 bend=vec3(n(p*.88),n(p*.94+8.1),n(p*.68+21.4))-.5;
      p+=bend*tease;
      float curls=field(p*1.4);
      float lace=n(p*5.7+bend*3.3);
      float fine=.5;
      if(detail<2.){
        float footprint=max(fwidth(p.x),fwidth(p.y));
        fine=mix(n(p*15.3+s),.5,smoothstep(.03,.13,footprint));
        // Secondary advection tears the outer sheet into translucent tendrils.
        vec3 micro=twist*p*4.38+vec3(lace*1.6,-tm*.81,bend.x*3.1);
        curls+=(n(micro)-.5)*.117;
        lace=mix(lace,n(micro*1.76+curls),.23);
      }
      float lean=x+(.32+.45*y)*(curls-.49)*tease+.11*bend.x;
      float root=1.-smoothstep(.0,.32,y);
      float pillar=abs(lean)*(.91+.42*y);
      float taper=.64+.11*sin(y*5.4)-.66*y-.09*root;
      float ridges=(curls-.49)*(.86+.18*y)+bend.x*.22+.052*(lace-.5);
      float body=taper-pillar+ridges*tease;
      float rim=1.-smoothstep(.018,.28,abs(body));
      float shreds=smoothstep(.47,.86,lace+fine*.12);
      float tongues=smoothstep(-.13,.22,body+.06*(fine-.5));
      float heat=.61+.34*body-.46*y+.28*(curls-.5)+.22*rim+.18*shreds-.13*root;
      heat+=.048*sin(3.1*tm+s)+.36*(1.-smoothstep(.0,.57,y))*(1.-abs(x));
      float airGap=.32+.68*smoothstep(.16,.62,curls+.08*(fine-.5)+.2*root);
      float veil=exp(-abs(body-.018)*9.4)*smoothstep(.34,.79,lace+.14*(fine-.5));
      float original=smoothstep(-.19,.15,body)*(.22+.58*airGap)+rim*shreds*.23+veil*.153;
      heat+=veil*(.12+.11*y)-.081*(1.-airGap);
      alpha=original*fade*(1.-smoothstep(.73,.995,abs(x)))*(1.-smoothstep(.66,1.,y));
      alpha*=smoothstep(.0,${blast ? ".136" : ".057"},y+(.11*curls-.057)*smoothstep(.0,.027,y));
      ${blast ? "alpha*=1.-smoothstep(.58,2.1,evt);" : ""}
      col=temp(heat)*pulse(tm)*(.74+.39*tongues);
      col+=tint*veil*(.41+.34*shreds)+bright*.22*exp(-16.*abs(body+.012))*shreds;
      ${recipe.darkFlame ? "col=mix(shade*.18,col*1.65,rim*rim);alpha=sat(alpha*1.58);" : ""}
    `, { segments: 24 });
	if (!mod && !jet && !thin && !recipe.twinFlame) draw(1, 3, `
        pos=vec3(position.x*1.96,.019,position.y*1.54);
      `, `
        float d=length(q);
        if(d>1.)discard;
        vec3 p=vec3(q*9.,origin);
        float emberBed=field(p);
        float fissure=pow(1.-abs(2.*n(p*4.9+emberBed)-1.),4.);
        float bed=(emberBed+.56*fissure)*(.82+.18*n(p*1.8+t*1.21));
        alpha=(1.-smoothstep(.34,.95,d+.43*(emberBed-.5)))*.92;
        col=temp(max(.0,bed-.15))*bed*.72+shade*.027;
      `);
}
function sparkTrails({ recipe, density, mod, sourceKind, dust, sparks, burst, blast, jet, storm, physical, draw }) {
	const column = sourceKind === "vortex";
	const smith = !mod && sparks && !!recipe.strikeSparks;
	const ambient = mod && !column && !blast && !jet;
	const n = burst ? 570 : column ? 815 : storm ? 1320 : dust ? 236 : smith ? 692 : mod ? 317 : 612;
	const path = column ? `
      float spin=tau*b+time*(1.9+1.6*e)+u*4.;
      float r=.36+.94*u+.51*u*u+.94*pow(c,1.3)+.58*(1.-u)*e;
      pos.xz=polar(spin)*r;
      pos.xz+=polar(spin*1.04-1.6*time)*(.13+.21*u)*turbulence;
      pos.xz+=air*u*u*(.13+.34*e);
      pos.y=.14+u*(4.88+1.26*f);
    ` : jet ? `
      pos=vec3(-2.87+u*6.1,1.54+u*u*1.31,0.);
      pos.yz+=polar(angle)*u*(.21+1.36*c);
      pos.xz+=air*u*u*.38;
    ` : storm ? `
      pos.xz=vec2(16.*(u-.5),8.*(e-.5))+air*(u-.5);
      pos.y=.17+b*b*4.73+sin(9.*u+d*9.)*.13*turbulence;
    ` : blast || smith || dust ? `
      float power=${dust ? "1.99" : smith ? "3.83" : "4.04"};
      float travel=(1.-exp(-u*3.79))*power;
      pos.xz=polar(angle)*travel*(.23+.82*c);
      pos.xz+=air*u*u*.22;
      pos.y=${dust ? ".13" : ".61"}+travel*(.32+.81*e)-power*u*u*2.08;
      ${smith ? "pos.x+=.66*travel;pos.x-=1.52;pos.y+=.46;" : ""}
      ${recipe.elevatedDust ? "pos.y+=2.66;" : ""}
      if(pos.y<0.)pos.y=-.17*pos.y*exp(-abs(pos.y));
    ` : `

      pos.xz=polar(angle+.93*u)*(.29+pow(c,.85)*(.68+u*1.36));
      pos.xz+=.18*polar(u*8.34+time*2.4+angle)*turbulence;
      pos.xz+=air*(u*u)*(.26+.41*e);
      pos.y=.04+u*(3.52+1.66*f);
      ${ambient ? "pos*=.88;" : ""}
    `;
	draw(n * density, 11, `
      float angle=tau*b,rate=.34+.41*d;
      ${smith ? "rate=.95+.54*d;" : ""}
      ${jet ? "rate+=.68;" : ""}
      float cycle=fract(a+t*rate),exposure=.018+.022*pow(f,2.);
      ${blast ? "cycle=(evt-a*.19)/(1.11+.95*d);rate=1./(1.11+.95*d);" : ""}
      ${dust && !storm ? "cycle=(fract(t*.57)-a*.04)*1.58;rate=.9;" : ""}
      ${smith ? "cycle=fract(t*1.29-a*.053)*(.92+.64*d);rate=1.29*(.92+.64*d);" : ""}
      float alive=smoothstep(.0,.072,cycle)*(1.-smoothstep(.59,1.,cycle));
      vec3 p0=vec3(.0);
      for(int k=0;k<2;k++){
        float lag=k==0?exposure:0.;
        float u=sat(cycle-lag*rate),time=t-lag;
        ${path}
        if(k==0)p0=pos;
      }
      vec2 delta=(mv(pos).xy-mv(p0).xy)/scaleOf();
      float speed=length(delta);
      vec2 along=speed>.0001?delta/speed:vec2(0.,1.);
      float size=(.008+.017*pow(d,4.))*(.67+.4*e);
      float trail=.5*speed*(.11+.89*c)*${dust ? ".37" : "1."};
      pos=mix(p0,pos,.5);
      offset=along*position.x*(trail+size*1.75)+vec2(-along.y,along.x)*position.y*size*2.1;
      life=vec4(alive,cycle,trail/size,1.41*d);
      patchData.x=.54+.46*sin(angle*41.+t*7.+c*23.);
    `, `
      float lead=(abs(q.x)*(s+1.75)-s)*.76;
      float r=length(vec2(max(.0,lead),q.y*2.1));
      float taper=.64+.36*q.x;
      float pin=exp(-r*r*5.61);
      float trail=exp(-r*r*1.38);
      trail*=.84+.16*smoothstep(-.63,.88,q.x);
      float flicker=.54+.48*patchData.x;
      float intensity=flicker*taper*(.51+.57*h);
      alpha=fade*intensity*(pin+.49*trail);
      col=temp(.62+.39*(1.-age)+.12*q.x+.21*pin)*(1.02+.72*intensity);
      ${dust || physical ? "col=mix(shade*.44,tint*.83,patchData.x);alpha*=1.24;" : ""}
    `, {
		textured: false,
		add: !dust && !physical
	});
}
//#endregion
//#region src/effects/cinema/combustionSmoke.js
function bindBillows({ density, blast, draw }) {
	return function billows(type, count, move, opacity) {
		const puff = type === "detonation", fog = type === "mist", dusting = type === "dust";
		draw(Math.max(4, count * Math.sqrt(density)), puff ? 6 : 4, `
      float cycle=fract(i+t*.224);
      float angle=tau*(c+origin);
      float rad=.5,fall=1.;
      vec2 skew=vec2(1.);
      ${move}
      float roll=(c-.5)*2.1*cycle*turbulence;
      float shapeNoise=.9+.26*e;
      offset=position.xy*rad*skew*shapeNoise;
      life=vec4(fall,cycle,173.*c+61.*b,roll);
      patchData=vec4(a,b,pos.y,rad*skew.y*shapeNoise);
    `, `
      if(fade<.003||dot(q,q)>1.)discard;
      float localY=patchData.z+q.y*patchData.w;
      vec2 uv=rot(h)*q;
      float phase=(.46+.33*patchData.x)*t;
      vec3 p=vec3(uv*2.74,s+phase*.57);
      p.y-=phase*.6;
      float wobble=.84+.64*turbulence;
      vec3 roll=vec3(n(p*.88),n(p*.94+15.2),n(p*.69+7.13))-.48;
      p+=roll*wobble;
      float f=field(p*1.52);
      float l=length(uv+roll.xy*.37);
      float edge=.65-l+.81*(f-.5)+.19*roll.z;
      float a=smoothstep(-.19,.47,edge)*(1.-smoothstep(.76,1.,length(q)));
      float volume=a*(.6+.77*f);
      float scatter=.0;
      if(detail<2.){
        // Two additional samples along the light vector estimate local optical
        // depth. Gradients below give the near side its smaller self-shadow.
        vec3 incident=vec3(-.25,.37,.11);
        vec3 sampleAt=p*1.52;
        float extinction=.64*n(sampleAt+incident)+.36*n(sampleAt+incident*2.7);
        float shell=1.-smoothstep(.036,.4,abs(edge));
        float wisp=n(sampleAt*3.92+roll*2.19);
        scatter=sat(.49+1.66*(f-extinction)+.53*(wisp-.5));
        volume*=.93+.26*shell*wisp+.1*scatter;
      }
      vec3 normal=normalize(vec3(q+roll.xy*.72,sqrt(max(.0,1.-dot(q,q)))));
      vec2 grad=clamp(vec2(dFdx(f),dFdy(f))*min(49.,.32/max(.001,fwidth(q.x))),-.75,.75);
      float light=sat(.49+dot(normal,vec3(-.44,.63,-.16))+dot(grad,vec2(.26,-.36))-.21*a);
      float rim=1.-abs(normal.z);
      float direct=.22+.53*light+.28*rim+.26*f;
      if(detail<2.)direct*=.68+.54*scatter+.12*rim;
      volume=1.-exp(-1.39*volume);

      alpha=volume*fade*${opacity.toFixed(3)}*(1.+.093*min(detail,3.));
      alpha*=smoothstep(-.03,.095,localY);
      ${puff ? `
        float core=.81-1.53*age+1.26*(f-.51)-.76*l+.38*roll.y;
        float fire=smoothstep(-.026,.22,core);
        vec3 soot=mix(tint*.16,vec3(.029,.024,.021),ember);
        vec3 cloud=soot*direct+vec3(.083,.065,.044)*light*(.28+rim+age);
        float heat=.34+.84*core+.21*light+.46*(f-.5);
        col=mix(cloud,temp(heat)*(.69+.44*direct),fire);
        col+=tint*(.31+.69*scatter)*exp(-abs(core-.04)*11.)*1.53;
        col+=tint*.12*pow(max(0.,1.-age),3.)*rim;
      ` : fog ? `
        col=(tint*.67+bright*.15)*(.52+.61*direct);
        alpha*=.63+.58*f;
      ` : dusting ? `
        col=mix(shade,tint,.22+.38*light)*(.54+.55*direct);
        col+=bright*.081*pow(light,3.);
      ` : `
        vec3 ash=mix(shade*.79+tint*.36,vec3(.025,.02,.018),ember);
        vec3 silver=mix(bright,vec3(.52,.56,.64),ember);
        col=ash*(.21+.54*direct)+silver*.23*(.08+light*light+rim*.64)*(.59+.51*f);
        col+=silver*.14*scatter*rim*(.7+light);
        float embers=ember*exp(-max(0.,localY)*.89);
        col+=tint*embers*(.19+light*.23+rim*.17)*pulse(t);
        ${blast ? "col+=tint*exp(-3.48*evt)*direct;" : ""}
      `}
    `);
	};
}
function smokeMotion({ recipe, mod, sourceKind, smoke, mist, blast, jet, narrow, billows }) {
	if (smoke || mist) {
		let motion = `
      rad=(.51+cycle*1.12)*(.86+.5*d);
      pos.y=.089+5.1*cycle;
      pos.xz=polar(angle)*(.095+.45*cycle)*e;
      pos.xz+=polar(2.4*t-7.6*cycle)*.23*turbulence*cycle;
      pos.xz+=air*cycle*cycle*.56;
      fall=smoothstep(.0,.048,cycle)*(1.-smoothstep(.51,1.,cycle));
    `;
		if (narrow) motion = `
      rad=(.09+.54*cycle)*(.69+.5*d);
      pos.y=.25+cycle*4.29;
      pos.xz=polar(angle)*.1*f+air*cycle*cycle*.34;
      pos.xz+=polar(2.6*t-10.4*cycle)*.25*cycle*turbulence;
      fall=smoothstep(.0,.065,cycle)*(1.-smoothstep(.46,1.,cycle));
    `;
		if (mod && sourceKind === "flame") motion += `
      pos.y=.91+pos.y*.91;
      pos.xz*=1.34;
      rad*=1.14;
      fall*=smoothstep(.07,.31,cycle);
    `;
		if (mod && sourceKind === "projectile") motion += `
      pos*=.72; rad*=.58;fall*=.8;
    `;
		if (recipe.highSmoke) motion = `
      rad=1.84+c;
      pos=vec3((d-.5)*10.,3.41+e*1.12,(f-.5)*4.);
      pos.xz+=air*(cycle-.5)*.8;
      skew=vec2(1.37,.78);
      fall=sin(cycle*3.14159);
    `;
		if (mist && !recipe.risingMist) motion = `
      cycle=fract(a+t*(.112+.034*e));
      pos=vec3((d-.5)*9.,.23+.46*e+.37*cycle,(f-.5)*6.8);
      pos.xz+=air*(cycle-.5)*1.44;
      rad=1.05+1.6*cycle;
      skew=vec2(1.68,.46);
      fall=smoothstep(.0,.19,cycle)*(1.-smoothstep(.69,1.,cycle));
    `;
		if (recipe.horizontalSmoke || jet) motion = `
      rad=(.14+1.11*cycle)*(.84+.52*d);
      pos=vec3(-2.56+cycle*5.2,1.68+cycle*.6,0.);
      pos.yz+=polar(angle)*cycle*.76*e;
      pos.xz+=air*cycle*cycle*.41;
      fall=smoothstep(.0,.09,cycle)*(1.-smoothstep(.43,1.,cycle));
    `;
		if (mod && sourceKind === "dust") motion = `
      rad=.31+cycle*.66;
      pos.xz=polar(angle)*cycle*1.64+air*cycle*.27;
      pos.y=.1+.72*cycle;
      fall=sin(cycle*3.14159);
    `;
		if (blast) motion = `
      cycle=evt/period;
      float expansion=1.-exp(-cycle*7.);
      rad=.43+expansion*(.71+.91*e);
      pos.xz=polar(angle)*(.41+.91*e)*expansion+air*cycle*cycle*.59;
      pos.y=.23+expansion*(.49+1.33*f)+cycle*2.36;
      fall=smoothstep(.0,.16,cycle)*(1.-smoothstep(.4,.99,cycle));
    `;
		billows(mist ? "mist" : "smoke", mod ? 13 : mist ? 19 : narrow ? 32 : 22, motion, mod ? .48 : mist ? .34 : narrow ? .68 : .84);
	}
}
function dustMotion({ recipe, dust, burst, blast, storm, low, billows }) {
	if (dust || burst) billows("dust", storm ? 24 : low ? 26 : 19, storm ? `
      pos=vec3((d-.5)*11.,.11+e*e*4.,(f-.5)*5.);
      pos.x+=4.*(cycle-.5);
      pos.xz+=air*(cycle-.5)*2.;
      rad=1.19+1.54*cycle;
      skew=vec2(1.36,.71);
      fall=sin(cycle*3.14159);
    ` : `
      cycle=${blast ? "evt/period" : "fract(t*.57)"};
      cycle=max(.0,cycle-.08*b);
      float expansion=1.-exp(-cycle*5.);
      float range=${blast ? "3.47" : low ? "1.63" : "2.52"};
      rad=(.23+expansion*.92)*(.67+.65*f);
      pos.xz=polar(angle)*range*(.4+.73*d)*expansion;
      pos.xz+=air*cycle*cycle*.28;
      pos.y=.09+cycle*(.31+.8*e);
      ${low && !blast ? `
        float eddy=sin(3.*angle+2.3*expansion);
        rad*=.58+.24*e;
        pos.y+=.32*expansion*(.6+eddy);
        pos.xz+=polar(angle)*expansion*(.63*eddy+.21*e);
        pos.x+=cycle*.67;
      ` : ""}
      ${recipe.fallingDust ? "pos.y=4.83-4.52*cycle;" : ""}
      skew=vec2(1.24,.66);
      fall=smoothstep(.0,.053,cycle)*(1.-smoothstep(.24,.91,cycle));
    `, blast ? .47 : low ? .61 : .79);
}
//#endregion
//#region src/effects/cinema/combustionBurst.js
function burstFront({ recipe, density, burst, chain, lod, physical, luminous, draw, billows }) {
	if (burst) {
		draw(1, 8, `
      pos.y=.81;
      offset=position.xy*(3.25+evt*1.48);
      life.x=exp(-evt*7.9);
    `, `
      float d=length(q);
      float ray=exp(-abs(q.y)*71.-abs(q.x)*4.);
      float optics=exp(-d*6.37)+.19*ray;
      col=bright*5.4;
      alpha=fade*optics*(1.-smoothstep(.31,.94,d));
    `, {
			add: true,
			textured: false
		});
		if (!physical) billows("detonation", 17, `
      cycle=max(0.,evt-.051*a)/(period*(.62+.31*c));
      float k=1.-exp(-cycle*9.);
      pos.xz=polar(angle)*k*(.28+1.56*b)+air*.47*cycle*cycle;
      pos.y=.41+k*(.31+1.76*(1.-b)+.77*e)+cycle*1.67;
      rad=.29+(1.27+.54*b)*k;
      fall=1.-smoothstep(.28,.92,cycle);
    `, 1.15);
	}
	if (burst && lod < 3 && recipe.heavyBurst) draw(1, 5, `
      float cycle=sat(evt/(period*.39));
      float radius=(1.-pow(1.-cycle,3.6))*${chain ? "2.64" : "4.29"};
      pos=vec3(position.x*radius,.061,position.y*radius);
      pos.xz+=air*cycle*cycle*.083;
      life=vec4(smoothstep(.0,.054,cycle)*(1.-smoothstep(.16,.97,cycle)),cycle,origin,.0);
    `, `
      float d=length(q);
      if(d>1.)discard;
      vec3 p=vec3(q*4.71,s-age*2.17);
      float grains=field(p);
      float r=d-.74+.17*(grains-.5);
      float front=exp(-abs(r)*36.);
      float trail=exp(-abs(r+.13)*8.71)*smoothstep(.23,.71,grains);
      col=mix(shade*.75+tint*.36,temp(.47+.41*front),front*(1.-age));
      alpha=(.57*front+.46*trail)*fade*(1.-smoothstep(.84,1.,d));
    `);
	if (burst && recipe.heavyBurst) {
		draw(21 * Math.sqrt(density), 7, `
      float cycle=sat((evt-a*.072)*(.94+.38*b));
      float u=uv.y,front=1.-exp(-cycle*6.7);
      float stretch=front*(.16+.84*u);
      float dist=stretch*(2.24+2.35*d);
      vec3 direction=normalize(vec3(cos(c*tau),.24+1.52*e,sin(c*tau)));
      pos=vec3(0.,.47,0.)+direction*dist;
      pos.y-=dist*dist*.058*cycle;
      pos.xz+=air*cycle*cycle*.17;
      pos.xz+=polar(tau*d+u*5.7+cycle)*stretch*.097*turbulence;
      vec2 sp=(mat3(modelViewMatrix)*direction).xy;
      vec2 side=vec2(-sp.y,sp.x)/max(.15,length(sp));
      offset=side*position.x*(.08+.18*f)*(.49+.52*sin(u*3.14159))*(1.14-.76*u+cycle*.38);
      life=vec4((1.-smoothstep(.24,.98,cycle))*smoothstep(.0,.07,cycle),cycle,71.*a+origin,u);
    `, `
      if(fade<.003)discard;
      vec3 p=vec3(q.x*1.17,h*12.7-age*5.3,s);
      float grit=field(p);
      float edge=.13+grit*.71-abs(q.x+.52*(grit-.5));
      float a=smoothstep(-.1,.37,edge)*smoothstep(.01,.29,h)*(1.-smoothstep(.89,1.,h));
      float temperature=(1.-age)*.67+grit*.45-.3*abs(q.x);
      float fire=smoothstep(.22,.91,h)*(1.-smoothstep(.19,.62,age));
      col=mix(vec3(.026,.022,.021)*(grit+.5),temp(temperature),fire);
      alpha=a*fade*(.51+.39*grit);
    `, { segments: 13 });
		if (luminous) draw(1, 2, `
        float spread=1.-exp(-evt*5.4);
        pos=vec3(position.x*3.14*spread,.016,position.y*3.14*spread);
        life.x=(1.-smoothstep(min(1.62,.79*period),period,evt))*smoothstep(.0,.16,evt);
      `, `
        float r=length(q);
        if(r>1.)discard;
        vec3 p=vec3(q*8.15,origin);
        float crags=field(p);
        float ash=pow(max(0.,1.-r),.64);
        float heat=1.-smoothstep(.0,1.81,evt);
        float seam=pow(1.-abs(n(p*3.36)*2.-1.),13.);
        float coals=pow(crags,3.)*heat*(.41+4.54*seam);
        col=vec3(.014,.009,.006)*crags+tint*coals;
        alpha=fade*(1.-smoothstep(.37,.88,r+.47*(crags-.5)));
      `);
	}
}
//#endregion
//#region src/effects/cinema/combustion.js
const emitters = new Map(Object.entries({
	flame: { flame: true },
	smoke: { smoke: true },
	mist: { mist: true },
	dust: { dust: true },
	sparks: { sparks: true },
	burst: { burst: true }
}));
function combustion(group, recipe) {
	const { kind, id, seed = id, colors, density = 1, turbulence = 1, mod = false, sourceKind = kind } = recipe;
	const { flame = false, smoke = false, mist = false, dust = false, sparks = false, burst = false } = emitters.get(kind) ?? {};
	const blast = sourceKind === "burst";
	const chain = blast && !!recipe.chainBurst;
	const lod = recipe.quality === "eco" ? Math.max(2, recipe.lod | 0) : Math.max(0, recipe.lod | 0);
	const jet = !!recipe.flameJet, candle = !!recipe.candleFlame, torch = !!recipe.torchFlame, narrow = !!recipe.narrowSmoke;
	const storm = !!recipe.sandstorm, low = !!recipe.groundDust;
	const physical = !!recipe.physicalBurst;
	const tints = colors.map((v) => new T.Color(v));
	const luminous = tints[1].r > tints[1].b * 1.7 && tints[1].r > .62 && !physical && !dust;
	const uniforms = {
		detail: { value: lod },
		seconds: { value: 0 },
		air: { value: new T.Vector2() },
		turbulence: { value: turbulence },
		shade: { value: tints[0] },
		tint: { value: tints[1] },
		bright: { value: tints[2] },
		extra: { value: mod ? 1 : 0 },
		period: { value: recipe.gunshotBurst ? 1.7 : recipe.chainBurst ? 1.48 : 2.86 },
		ember: { value: luminous ? 1 : 0 },
		ident: { value: id },
		origin: { value: seed % 32749 * .0123 }
	};
	const setup = {
		recipe,
		density,
		mod,
		sourceKind,
		blast,
		jet,
		candle,
		torch,
		narrow,
		storm,
		low,
		physical,
		chain,
		lod,
		luminous,
		draw: combustionDraw(group, uniforms, {
			recipe,
			kind,
			mist,
			chain,
			lod,
			random: lcg((seed ^ Math.imul(id, 2246822519)) >>> 0)
		}),
		dust,
		sparks,
		burst,
		mist,
		smoke
	};
	if (flame) flameRibbons(setup);
	if (smoke || mist || dust || burst) {
		setup.billows = bindBillows(setup);
		smokeMotion(setup);
		dustMotion(setup);
		if (burst) burstFront(setup);
	}
	if (sparks || burst || dust) sparkTrails(setup);
	return (time, wx = 0, wz = 0) => {
		uniforms.seconds.value = time;
		uniforms.air.value.set(wx, wz);
	};
}
//#endregion
//#region src/shared/atmosphere.js
const profiles = /* @__PURE__ */ new Map();
function register(kinds, profile) {
	for (const kind of kinds.split(" ")) profiles.set(kind, profile);
}
register("aura heal vines crystals runes empower vault biome celestia grimoire ritual", 0);
register("dust ripple wave splash fountain waterfall burst quake crack cataclysm tide frontier", 1);
register("trail slash blade spirit gesture breath duel", 2);
register("orb implosion nova portal rift elemental curse psyche fracture", 3);
register("bolt beam laser wall vortex flame plumes smoke pyre umbra tempest", 4);
register("shards sparks web mythos prism babylon conflux", 5);
register("wind", 6);
function supportsAtmosphere(s) {
	return !s.mod && s.main !== false && s.shieldMode !== "still" && profiles.has(s.kind);
}
//#endregion
//#region src/effects/cinema/atmosphere.js
let lattice;
function noiseMap() {
	const n = 128;
	if (!lattice) {
		lattice = new Uint8Array(n * n * 2);
		const byte = lcgBytes(381047);
		for (let i = 0; i < lattice.length; i += 2) lattice[i] = byte();
		for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) lattice[2 * (x + n * y) + 1] = lattice[2 * ((x + 23 & 127) + n * (y + 13 & 127))];
	}
	const texture = new T.DataTexture(lattice, n, n, T.RGFormat);
	texture.magFilter = texture.minFilter = T.LinearFilter;
	texture.wrapS = texture.wrapT = T.RepeatWrapping;
	texture.needsUpdate = true;
	return texture;
}
const base = `
  uniform float seconds,gain,depthScale,curl,profile,spread,extent,pitch,seed,drift;
  uniform vec3 rise;
  uniform vec3 ink,hue,fire;
  uniform vec2 air,thrust;
  uniform vec2 reaction;
  varying vec4 source;
  uniform sampler2D lattice;
  float noise3(vec3 p){
    vec3 g=floor(p),w=fract(p);
    w=w*w*(3.-2.*w);
    vec2 uv0=(g.xy+w.xy+g.z*vec2(23.,13.)+.5)/128.;
    vec2 k=texture2D(lattice,uv0).rg;
    return mix(k.r,k.g,w.z);
  }
`;
const curves = `
  attribute vec4 strand;
  const float tau=6.28318530718;
  // r controls radius. s is a position on a continuous path, never a
  // sprite's screen coordinate. Each pass samples the same field.
  vec3 advect(float s){
    float a=strand.x*tau+seed;
    float k=strand.y,d=strand.z;
    float sweep=seconds*drift;
    float side=strand.w>.5?1.:-1.;
    float twist=sin(a+s*4.67+sweep*1.72)*curl;
    float launch=reaction.x;
    float r=spread*(.43+.64*d);
    float y=(s-.5)*extent;
    vec3 p;
    if(profile<.5){
      // Shafts in a shallow conical fan, with two independently revolving
      // layers in front of and behind the emitter.
      a+=sweep*.47+(.3+.59*pitch)*s+.178*twist;
      r*=.38+1.08*s+.09*twist;
      p=vec3(r*cos(a),.18+extent*s*(.58+.47*k),r*sin(a));
    }else if(profile<1.5){
      a+=sweep*.56+s*(1.12+.55*k)+.1*twist;
      r*=.71+.36*k+.48*launch;
      p=vec3(cos(a)*r,.2+extent*(.16+.63*k)+.14*twist,r*sin(a));
    }else if(profile<2.5){
      // Inclined arcs are aligned with the last real cut.
      float angle=(s-.5)*1.32+a+sweep*.94;
      float tilt=pitch+.21*twist+thrust.y*.49;
      float edge=r*(.86+.25*launch);
      vec2 plane=vec2(edge*cos(angle),.54*edge*sin(angle)+.48*side);
      p=vec3(plane.x*cos(tilt)-plane.y*sin(tilt),extent+dot(plane,vec2(sin(tilt),cos(tilt))),
        edge*.86*sin(angle)+.73*side);
    }else if(profile<3.5){
      a+=sweep*side+(s-.5)*2.21;
      r*=.78+.23*cos(2.*a+sweep)+.16*twist+.24*launch;
      float tilt=pitch+.87*side;
      p=vec3(r*cos(a),extent+r*sin(a)*cos(tilt),r*sin(a)*sin(tilt)+side*.38);
    }else if(profile<4.5){
      a+=s*1.76+sweep+.23*twist;
      r*=(.62+.69*s)*(1.+launch*.36);
      p=vec3(r*cos(a),rise.x+extent*s*(.63+.59*k),r*sin(a));
      p.xz+=s*s*rise.y*air;
      p.x+=s*rise.z;
    }else if(profile>5.5){
      vec2 dir=length(air)>.06?normalize(air):vec2(1.,0.);
      float phi=a+s*8.6-sweep;
      vec2 xz=mat2(dir.x,dir.y,-dir.y,dir.x)*vec2((s-.5)*8.9,cos(phi)*r*.69);
      p=vec3(xz.x,2.4+.62*r*sin(phi)+.23*twist,xz.y);
    }else{
      float yaw=a+sweep*.41;
      float ray=r*(.1+1.32*s+.29*launch);
      p=vec3(cos(yaw)*ray,extent+sin(yaw)*ray*.79+twist*.18,(k-.5)*(1.+3.81*s));
    }
    p.xz+=air*min(1.13,s*s)*.061;
    p.z*=depthScale;
    p.xy+=thrust*launch*.43;
    p.y=max(.048,p.y);
    return p;
  }
`;
const fogVertex = base + curves + `
  varying vec3 eye,entry;
  varying vec4 horizon;
  void main(){
    float u=.33+.36*strand.y+.13*sin(seconds*.93+strand.x*tau);
    vec3 center=advect(u);
    vec3 delta=advect(u+.085)-advect(u-.085);
    vec3 axis=normalize(delta+vec3(.00001,.00001,.0));
    vec3 wing=normalize(cross(axis,abs(axis.z)>.94?vec3(0.,1.,0.):vec3(0.,0.,1.)));
    vec3 back=cross(wing,axis);
    float width=(.286+.52*strand.z)*(.68+.106*spread);
    if(profile>3.5&&profile<4.5)width*=min(.78,.28+.36*spread);
    float span=clamp(length(delta)*1.84,.49,2.52);
    if(profile>.5&&profile<1.5)span*=1.34;
    vec3 radius=vec3(width,span,width*(.49+.51*depthScale));
    mat3 basis=mat3(wing,axis,back);
    vec3 viewer=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    eye=transpose(basis)*(viewer-center)/radius;
    entry=position;
    vec3 surface=center+basis*(radius*entry);
    horizon=vec4(vec3(wing.y,axis.y,back.y)*radius,center.y);
    source=vec4(strand.x,strand.y,center.z,strand.w);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
  }`;
const fogFragment = base + `
  varying vec3 eye,entry;
  varying vec4 horizon;
  void main(){
    vec3 ray=normalize(entry-eye);
    // entry is close to the origin and maintains precision for distant cameras.
    vec3 middle=entry-ray*dot(ray,entry);
    float d2=dot(middle,middle);
    if(d2>=1.)discard;
    float halfChord=sqrt(1.-d2);
    float height=dot(horizon.xyz,middle)+horizon.w;
    float ground=smoothstep(-.04,.24,height);
    vec3 p=middle*vec3(1.55,2.29,1.55)+vec3(5.*source.y,-seconds*.56,51.*source.x+seconds*.18);
    float k=noise3(p);
    float haze=noise3(p+ray*.68*halfChord);
    float eddy=noise3(p*2.39+vec3(k,0.,haze)*curl);
    float field=.31*k+.32*haze+.37*eddy;
    float slope=.68+.61*(k-haze);
    float fog=smoothstep(.15,.83,field)*halfChord*(1.-d2);
    float edge=exp(-abs(field-.55)*26.)*halfChord*(1.-d2);
    float shade=clamp(.24+slope*.48+.26*source.w,0.,1.);
    vec3 paint=mix(ink,hue,.34+.43*shade);
    vec3 light=mix(paint,fire,.1+.17*shade);
    float nearSide=smoothstep(-.5,2.,source.z);
    float alpha=(.176*fog+.055*edge)*ground*gain*(1.-.39*nearSide);
    vec3 c=light*(.57+.63*slope)+hue*reaction.y*.27;
    gl_FragColor=vec4(c,clamp(alpha,0.,.39));
  }`;
const arcVertex = base + curves + `
  varying vec2 st;
  void main(){
    st=vec2(uv.x,uv.y*2.-1.);
    vec3 point=advect(uv.x);
    vec3 tangent=advect(uv.x+.012)-advect(uv.x-.012);
    vec4 projected=modelViewMatrix*vec4(point,1.);
    vec2 axis=(modelViewMatrix*vec4(tangent,.0)).xy;
    vec2 side=vec2(-axis.y,axis.x)/max(.0001,length(axis));
    float size=.14+.26*strand.z+.17*reaction.x;
    projected.xy+=st.y*side*size*length(modelViewMatrix[0].xyz);
    source=vec4(strand.x,strand.y,point.z,smoothstep(.02,.24,point.y));
    gl_Position=projectionMatrix*projected;
  }`;
const arcFragment = base + `
  varying vec2 st;
  void main(){
    float u=st.x;
    float wave=sin(u*3.141592);
    float textureFlow=noise3(vec3(6.*u-seconds*drift*2.,16.*source.x,source.y*8.+seconds*.41));
    float dist=abs(st.y+.39*(textureFlow-.5)*curl);
    float edge=max(.024,.62*fwidth(dist));
    float contour=(1.-smoothstep(.0,.046+edge,dist))*min(1.,.049/edge);
    float glow=exp(-dist*5.7);
    float thread=contour*textureFlow+glow*.23;
    float flare=smoothstep(.19,.81,textureFlow);
    float tap=source.w*gain*wave*wave*(.31+.69*flare)*(1.-smoothstep(.63,1.,abs(st.y)));
    float alpha=tap*thread*(.31+.32*reaction.y);
    gl_FragColor=vec4(mix(hue,fire,.48*contour+.15),min(.68,alpha));
  }`;
const subdued = { weak: true };
const dense = { intensity: 1.39 };
const wide = {
	...dense,
	spread: 1.28
};
const atmosphereSettings = new Map(Object.entries({
	flame: {
		weak: true,
		noRays: true,
		rise: .22
	},
	smoke: {
		weak: true,
		noRays: true,
		rise: .43
	},
	plumes: {
		weak: true,
		noRays: true,
		chimney: true
	},
	dust: {
		weak: true,
		noRays: true
	},
	wind: subdued,
	sparks: subdued,
	waterfall: { noRays: true },
	burst: { noRays: true },
	splash: { noRays: true },
	vault: {
		intensity: .48,
		orbit: true
	},
	curse: dense,
	rift: dense,
	psyche: dense,
	elemental: dense,
	pyre: wide,
	umbra: wide
}));
function atmosphere(group, r) {
	if (!supportsAtmosphere(r) || r.volume === 0) return null;
	const lod = Math.min(3, Math.max(r.quality === "eco" ? 2 : 0, r.lod | 0));
	const profile = profiles.get(r.kind), slot = (value) => ({ value });
	const air = atmosphereSettings.get(r.kind) ?? {};
	const rand = lcg((r.seed ?? r.id ?? 0) >>> 0);
	const k = rand(), sign = rand() > .5 ? 1 : -1;
	const [ink, hue, fire] = r.colors.map((c) => slot(new T.Color(c)));
	const scale = r.scaleTag === "small" ? .71 : r.scaleTag === "epic" ? 1.09 : 1;
	let spread = ([
		2.24,
		2.87,
		2.48,
		2.63,
		1.42,
		3.21,
		2.31
	][profile] + .51 * (k - .5)) * scale;
	let extent = [
		5.33,
		.81,
		2.27,
		2.53,
		4.61,
		2.36,
		2.4
	][profile];
	const rise = new T.Vector3(.09, 0, 0);
	const plume = air.chimney ? Math.floor(r.variant / 8) : -1;
	if (plume >= 0) {
		rise.set(plume === 0 ? 1.08 : plume === 3 ? .73 : .24, plume === 3 ? .1 : .67, plume === 3 ? -3.47 : 0);
		spread = plume === 0 || plume === 3 ? .47 : plume === 4 ? .23 : .77;
		extent = plume === 3 ? 3.46 : 4.62;
	}
	if (air.rise !== void 0) {
		spread = r.candleFlame ? .18 : .61 * scale;
		extent = r.candleFlame ? 3.84 : 4.64;
		rise.y = air.rise;
	}
	if (air.spread) spread *= air.spread;
	const u = {
		seconds: slot(0),
		rise: slot(rise),
		gain: slot(1),
		depthScale: slot(r.parallax ?? 1),
		curl: slot(r.turbulence ?? 1),
		profile: slot(profile),
		spread: slot(spread),
		extent: slot(extent),
		pitch: slot(sign * (.27 + .79 * k)),
		seed: slot(k * 6.283),
		drift: slot(sign * (.43 + .44 * rand())),
		ink,
		hue,
		fire,
		lattice: slot(noiseMap()),
		reaction: slot(new T.Vector2()),
		air: slot(new T.Vector2()),
		thrust: slot(new T.Vector2())
	};
	const objects = [];
	const total = [
		11,
		8,
		6,
		4
	][lod];
	const data = randomFloats(total * 4, rand);
	for (let i = 0; i < total; i++) data[4 * i] = (i + .38 * data[4 * i]) / total;
	function mount(geo, vertexShader, fragmentShader, name, trail = false) {
		const geometry = instancedFromOwned(geo, total, { strand: [data, 4] });
		const material = fxMaterial({
			uniforms: u,
			transparent: true,
			depthWrite: false,
			forceSinglePass: true,
			side: trail ? T.DoubleSide : T.FrontSide,
			blending: T.AdditiveBlending,
			vertex: vertexShader,
			fragment: fragmentShader
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.name = name;
		mesh.renderOrder = trail ? 7 : 1;
		mesh.frustumCulled = false;
		group.add(mesh);
		objects.push(mesh);
	}
	mount(new T.BoxGeometry(2, 2, 2), fogVertex, fogFragment, "Refracted air");
	if (lod < 2 && !air.noRays) mount(new T.PlaneGeometry(1, 1, lod === 0 ? 37 : 24, 1), arcVertex, arcFragment, "Glancing rays", true);
	const events = contacts(r);
	const intensity = air.weak ? r.candleFlame ? .18 : .52 : air.intensity ?? 1;
	const strength = (r.volume ?? 1) * intensity * (r.style === "natural" ? .66 : r.style === "toon" ? .63 : r.look === "ink" ? 1.13 : 1);
	const duration = r.duration || 3, ramp = T.MathUtils.smoothstep;
	return (time, wx = 0, wz = 0) => {
		const phase = r.loop ? time / duration % 1 : Math.min(1, time / duration);
		const power = r.loop ? 1 : ramp(phase, .024, .22) * (1 - ramp(phase, .72, .993));
		let pushed = 0, flash = 0, dirX = 0, dirY = 0;
		for (const ev of events) {
			const t = (phase - ev.at) * duration;
			if (t < 0 || t > 1.3) continue;
			const impulse = Math.exp(-2.87 * t) * ev.power;
			pushed += impulse * 8.6 * t;
			flash += impulse;
			dirX += impulse * (ev.x || 0);
			dirY += impulse * (ev.y || 0);
		}
		u.seconds.value = r.loop && air.orbit ? 1.31 * Math.sin(phase * Math.PI * 2) : time;
		u.reaction.value.set(Math.min(1, pushed), Math.min(1, flash));
		u.thrust.value.set(dirX, dirY);
		u.air.value.set(wx, wz);
		u.gain.value = power * strength * (1 + .47 * Math.min(1, flash));
		for (const mesh of objects) mesh.visible = u.gain.value > .003;
	};
}
//#endregion
//#region src/effects/cinema/transport.js
const fields = new Map(Object.entries({
	vault: {
		flow: [
			.39,
			.4,
			2.4,
			4.6,
			.79
		],
		oneShot: true
	},
	spirit: [
		.79,
		-.41,
		1.81,
		5.75,
		.71
	],
	biome: [
		.38,
		.86,
		2.64,
		4.4,
		.95
	],
	frontier: [
		.41,
		-.49,
		2.61,
		2.4,
		1.3
	],
	celestia: [
		.72,
		.35,
		3.62,
		5.8,
		.77
	],
	mythos: [
		.52,
		.62,
		2.62,
		5.3,
		.77
	],
	gesture: [
		.36,
		-.65,
		2.45,
		3.85,
		1.04
	],
	grimoire: [
		.67,
		-.29,
		2.41,
		4.4,
		.7
	],
	curse: [
		-.23,
		-1.08,
		2.31,
		5.18,
		1.07
	],
	pyre: [
		1.49,
		.72,
		2.54,
		5.4,
		1.33
	],
	prism: [
		.69,
		.75,
		2.86,
		5.11,
		1.2
	],
	breath: [
		.48,
		.68,
		2.61,
		3.79,
		.92
	],
	tempest: [
		-.86,
		-.52,
		2.45,
		4.6,
		.72
	],
	psyche: [
		-.41,
		.86,
		2.46,
		4.13,
		1.2
	],
	umbra: [
		1.07,
		-.63,
		2.59,
		4.41,
		1
	],
	ritual: [
		.94,
		.83,
		2.61,
		6.1,
		.96
	],
	duel: [
		.83,
		-.56,
		2.62,
		4.1,
		.82
	],
	babylon: [
		-.52,
		.46,
		3.45,
		5.9,
		.95
	],
	dust: {
		flow: [
			.18,
			.34,
			1.35,
			1.35,
			.61
		],
		soil: true
	}
}).map(([name, value]) => [name, Array.isArray(value) ? { flow: value } : value]));
const dice = lcg;
const prefix = `
  uniform vec3 lowTint,tint,hot;
  uniform float seconds,phase,swirl,age,strike,weight,style,soil;
  uniform vec2 breeze,thrust;
  uniform vec4 flow;
  varying vec2 plane;
  varying vec4 power;
`;
const particle = prefix + `
  attribute vec4 pick;
  vec3 advect(float t){
    float a=pick.x*6.28318,b=pick.y,c=pick.z,h=pick.w;
    float time=t*flow.x;
    float theta=a+flow.y*t*(.46+c)+.26*swirl*sin(2.4*b+1.24*t+c*5.2);
    float v=fract(b+time*(.14+.089*h));
    float rad=flow.z*(.25+.95*c+.12*swirl*sin(6.28318*v+time+a));
    float height=.08+flow.w*v;
    float offset=age+t-seconds;
    float kick=1.-exp(-max(0.,offset)*(1.61+2.*h));
    float push=kick*weight;
    if(soil>.5){
      float delay=b*.15;
      float life=clamp(phase*1.52-delay,0.,1.);
      float range=pow(life,.76)*(.5+2.35*pick.z);
      rad=range*(1.+.39*cos(a*3.+1.7));
      theta=a+.15*t;
      height=.09+(1.-life)*life*5.5*b*(.27+c);
    }else{
      float spin=smoothstep(.15,.43,phase)*(1.-smoothstep(.42,.88,phase));
      rad*=1.-.33*swirl*spin*(1.-c)+.32*push;
      height+=1.2*push*(.3+h)*sin(a+b*4.);
    }
    vec2 xz=vec2(cos(theta),sin(theta))*rad;
    xz+=.12*breeze*(v-.31);
    xz.y+=soil>.5?0.:1.71*(h-.33);
    vec3 loc=vec3(xz.x,height,xz.y);
    loc.xy+=thrust*push*1.09;
    return loc;
  }
  void main(){
    vec3 p=advect(seconds);
    vec4 local=modelViewMatrix*vec4(p,1.);
    vec2 dv=(modelViewMatrix*vec4(p-advect(seconds-.018),0.)).xy;
    float speed=length(dv);
    vec2 d=normalize(dv+vec2(.0001));
    float blur=smoothstep(.64,3.84,abs(p.z));
    float scale=.014+.023*pick.w+.102*blur+.012*strike;
    if(soil>.5)scale*=.87;
    vec2 size=vec2(scale+min(.098,speed*.86),scale);
    local.xy+=mat2(d.x,d.y,-d.y,d.x)*(position.xy*size);
    gl_Position=projectionMatrix*local;
    float v=fract(pick.y+seconds*flow.x*(.14+.089*pick.w));
    float fade=smoothstep(0.,.18,v)*(1.-smoothstep(.74,1.,v));
    float pulse=.14+.72*pow(.5+.5*cos(seconds*4.+pick.z*25.),3.);
    if(soil>.5){
      float life=phase*1.52-.15*pick.y;
      fade=smoothstep(.0,.11,life)*(1.-smoothstep(.59,.98,life));
      pulse=.38+.49*pick.w;
    }
    plane=position.xy;
    power=vec4((pulse+.55*strike)*fade*smoothstep(.04,.18,p.y),blur,pick.z,pick.w);
  }`;
const paint = prefix + `
  void main(){
    vec2 q=plane;
    float r=length(q);
    float aa=min(.42,.54*fwidth(r));
    float spot=1.-smoothstep(.075,.29+aa,r);
    float lens=exp(-4.*r*r)*.16+.054*exp(-abs(r-.58)*12.);
    float shape=mix(spot+.16*exp(-6.*r*r),lens,power.y);
    float glint=exp(-14.*abs(q.x*q.y)-r*2.)*smoothstep(.82,.98,power.w);
    vec3 c=mix(tint,hot,power.z*.88)*(1.+strike*.37);
    c=mix(c,lowTint,.47*power.y);
    float alpha=(shape+.41*glint)*power.x*style;
    gl_FragColor=vec4(c*1.27,min(1.,alpha));
  }`;
function transport(node, r) {
	const field = fields.get(r.kind), soil = !!field?.soil;
	if (field?.oneShot && r.loop) return;
	if (r.mod || !field || r.lod > 1 || r.quality === "eco" || soil && !r.groundDust || r.shieldMode === "still") return;
	const rand = dice(r.seed ?? r.id), ev = contacts(r);
	const impacts = ev.filter((h) => [
		"blast",
		"quake",
		"splash"
	].includes(h.type) && h.power > .3).map((h) => ({
		point: h.point || [
			0,
			h.type === "blast" ? 1.68 : .14,
			0
		],
		at: h.at,
		power: h.power * .86,
		ground: h.type !== "blast"
	}));
	const volume = impacts.length && r.lod === 0 && !soil ? contactVolume(node, r, impacts, voxelNoise(rand)) : null;
	const count = Math.max(16, Math.round((r.density ?? 1) * (soil ? 560 : 498) * (r.style === "natural" ? .76 : 1)));
	const geo = instancedPlane({
		count,
		attributes: { pick: [seededArray(count, 4, rand), 4] }
	});
	const u = (value) => ({ value }), c = r.colors.map((hex) => u(new T.Color(hex)));
	const uniforms = {
		seconds: u(0),
		phase: u(0),
		age: u(-1),
		strike: u(0),
		weight: u(0),
		swirl: u(r.turbulence ?? 1),
		lowTint: c[0],
		tint: c[1],
		hot: c[2],
		thrust: u(new T.Vector2()),
		breeze: u(new T.Vector2()),
		style: u(r.style === "natural" ? .69 : 1),
		flow: u(new T.Vector4(...field.flow)),
		soil: u(+soil)
	};
	const mesh = new T.Mesh(geo, fxMaterial({
		uniforms,
		transparent: true,
		blending: T.AdditiveBlending,
		depthWrite: false,
		vertex: particle,
		fragment: paint
	}));
	mesh.renderOrder = 8;
	mesh.name = "Drift · secondary transport";
	mesh.frustumCulled = false;
	node.add(mesh);
	const ramp = T.MathUtils.smoothstep;
	return (t, x, z) => {
		const phase = t / r.duration;
		uniforms.breeze.value.set(x, z);
		uniforms.phase.value = r.loop ? .31 : phase;
		uniforms.seconds.value = t;
		uniforms.style.value = (r.style === "natural" ? .68 : 1) * (r.loop ? 1 : ramp(phase, 0, .135) * (1 - ramp(phase, .78, 1)));
		let hit, age = 0;
		for (const entry of ev) if (entry.at <= phase) hit = entry;
		if (hit) age = (phase - hit.at) * r.duration;
		uniforms.age.value = hit ? age : -1;
		uniforms.strike.value = hit ? hit.power * Math.exp(-age * 4.3) : 0;
		uniforms.weight.value = hit ? field.flow[4] * hit.power : 0;
		uniforms.thrust.value.set(hit?.x ?? 0, hit?.y ?? 0);
		volume?.(phase, x, z);
	};
}
//#endregion
//#region src/reactions/cutsPlane.js
const forward = new T.Vector3(0, 0, 1);
function contactFrame(receiver, event, point, orientation) {
	const { opponent, field, plate, wall } = receiver;
	if (field) {
		point.copy(event.end);
		orientation.setFromUnitVectors(forward, point.clone().sub(field.center).normalize());
	} else if (plate) {
		plate.getWorldQuaternion(orientation);
		plate.localToWorld(point.set(0, .04, .13));
	} else if (wall) {
		point.copy(wall.root.position);
		orientation.copy(wall.root.quaternion);
	} else {
		point.copy(opponent.ward);
		orientation.setFromUnitVectors(forward, opponent.front);
	}
}
function followSurface(receiver, hit, t, mesh) {
	const { event, broken } = hit, { opponent, field, wall, plate } = receiver;
	const age = t - event.contact;
	if (field || broken) {
		mesh.position.copy(hit.point);
		mesh.quaternion.copy(hit.rotation);
	} else contactFrame(receiver, event, mesh.position, mesh.quaternion);
	if (broken) return 1 - smooth$1((age - event.hold) / .095);
	if (field || plate) return 1;
	if (wall) return Number(wall.root.visible && wall.panel.visible);
	return opponent.defending ? opponent.guardWeight : 0;
}
function surfaceMesh(group, receiver, name, uniforms, fragment, compact) {
	const { wall, field, radius, plate, solo } = receiver;
	const cells = wall?.panel.geometry.attributes;
	const segments = field ? compact ? 7 : 16 : 1;
	const geometry = cells ? instancedPlane({
		count: cells.aCentre.count,
		attributes: {
			aCentre: cells.aCentre,
			aContact: cells.aContact
		}
	}) : new T.PlaneGeometry(2, 2, segments, segments);
	const span = wall ? wall.panel.material.uniforms.uCell.value : radius;
	const material = fxMaterial({
		uniforms: {
			...uniforms,
			span: { value: span },
			sphere: { value: field?.radius ?? 0 }
		},
		side: T.DoubleSide,
		transparent: true,
		forceSinglePass: true,
		depthWrite: false,
		vertex: `
      uniform float span,sphere;
      varying vec2 coord,patchXY;
      varying float height;
      ${cells ? "attribute vec2 aCentre;attribute vec3 aContact;" : ""}
      void main(){
        patchXY=position.xy;
        coord=patchXY*span;
        float z=.012;
        ${cells ? "coord+=aCentre;z=span*(.031-.065*aContact.z);" : ""}
        vec3 p=vec3(coord,z);
        if(sphere>0.)p=normalize(vec3(coord,sphere))*(sphere+.018)-vec3(0.,0.,sphere);
        height=(modelMatrix*vec4(p,1.)).y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"fbm3"
		],
		fragment: `
      uniform float span;
      varying vec2 coord,patchXY;
      varying float height;
      ${fragment}
      void main(){
        vec2 a=abs(patchXY);
        ${cells ? "if(max(a.x,dot(a,vec2(.5,.866025)))>.84)discard;" : ""}
        ${plate ? "if(patchXY.y>.78||patchXY.y<-.86||a.x>.64-.54*pow(max(0.,.26-patchXY.y),2.))discard;" : ""}
        ${!cells && !plate && !solo ? "if(length(a)>1.||height<.01)discard;" : ""}
        gl_FragColor=shade(coord);
      }
    `
	});
	const mesh = new T.Mesh(geometry, material);
	mesh.name = name;
	mesh.renderOrder = 10;
	mesh.frustumCulled = false;
	group.add(mesh);
	return mesh;
}
//#endregion
//#region src/reactions/cuts.js
function crossing(previous, line, length) {
	if (!previous) return line.centre.clone();
	const delta = previous.centre.clone().sub(line.centre);
	const determinant = line.direction.cross(previous.direction);
	if (Math.abs(determinant) < 1e-4) return line.centre.clone();
	const t = delta.cross(previous.direction) / determinant;
	const s = delta.cross(line.direction) / determinant;
	return Math.max(Math.abs(t), Math.abs(s)) < length ? line.centre.clone().addScaledVector(line.direction, t) : line.centre.clone();
}
const etching = `
  uniform vec4 lineA,lineB;
  uniform vec3 hot,body;
  uniform float age,priorAge,gain,halfLength,steel;
  vec3 groove(vec2 p,vec4 stroke,float clock){
    if(clock<0.)return vec3(0.);
    vec2 d=(p-stroke.xy)/halfLength;
    float x=dot(d,stroke.zw);
    float y=dot(d,vec2(-stroke.w,stroke.z));
    float tooth=noise(vec2(78.*x,62.))-.5;
    y+=tooth*.008;
    float reach=mix(-.27,1.04,smoothstep(0.,.072,clock));
    float alive=(1.-smoothstep(.85,1.,abs(x)))*(1.-smoothstep(reach-.21,reach,x));
    float width=.024*(1.15-.74*x*x);
    float aa=clamp(fwidth(y),.004,.068);
    float edge=1.-smoothstep(width*.18,width*.73+aa,abs(y-width*1.1));
    float channel=1.-smoothstep(width,width+aa,abs(y));
    float glow=exp(-6.*clock);
    float plume=exp(-9.*abs(y))*glow;
    float flash=exp(-11.*abs(x-reach+.18)-13.*abs(y)-9.*clock);
    return vec3(channel,edge*(.44+1.18*glow),plume+1.85*flash)*alive;
  }
  vec4 shade(vec2 p){
    vec3 cut=max(groove(p,lineA,age),groove(p,lineB,priorAge));
    vec3 col=vec3(.004,.008,.018)+hot*cut.y*(1.22-.39*steel)+body*cut.z*1.94;
    return vec4(col,gain*min(1.,cut.x+.95*cut.y+1.6*cut.z));
  }
`;
function sparks(group, colors, seed, compact, steel) {
	const n = compact ? 4 : steel ? 67 : 42;
	const next = lcg(seed);
	const geo = instancedPlane({
		count: n,
		attributes: { seed4: [randomFloats(4 * n, next), 4] }
	});
	const uniforms = {
		hot: { value: colors[2] },
		body: { value: colors[1] },
		age: { value: 0 },
		direction: { value: new T.Vector2() },
		breaking: { value: 0 },
		scale: { value: 1 }
	};
	const mat = fxMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		side: T.DoubleSide,
		forceSinglePass: true,
		vertex: `
      attribute vec4 seed4;
      uniform float age,scale,breaking;
      uniform vec2 direction;
      varying vec2 uv0;
      varying float chip,alpha;
      void main(){
        chip=mod(float(gl_InstanceID),4.)<.1?1.:0.;
        vec4 r=seed4;
        float dt=max(0.,age-.032*r.w);
        float speed=(3.3+6.6*r.x)*(1.-.52*chip);
        float spread=(r.y-.5)*(1.26+chip*2.5);
        vec2 travel=direction*cos(spread)+vec2(-direction.y,direction.x)*sin(spread);
        vec3 velocity=vec3(travel,.12+1.08*r.z)*speed;
        float lifetime=(.26+.32*r.z)*mix(1.,1.4,chip);
        alpha=smoothstep(.0,.013,dt)*(1.-smoothstep(lifetime*.3,lifetime,dt))*mix(1.,breaking,chip);
        vec3 p=velocity*dt*(1.-.42*dt);
        p.y-=5.8*dt*dt;
        vec4 mv=modelViewMatrix*vec4(p*scale,1.);
        vec3 v=velocity*(1.-.84*dt)-vec3(0.,11.6*dt,0.);
        vec2 axis=normalize((modelViewMatrix*vec4(v,0.)).xy+vec2(.0001));
        if(chip>.5)axis=vec2(cos(dt*14.+r.w),sin(dt*14.+r.w));
        float w=mix(.008+.012*r.y,.039+.076*r.y,chip);
        float len=mix((.04+.18*r.x)*(1.-.71*dt),.12+.07*r.z,chip);
        mv.xy+=scale*(axis*position.x*len+vec2(-axis.y,axis.x)*position.y*w);
        uv0=position.xy;
        gl_Position=projectionMatrix*mv;
      }
    `,
		fragment: `
      uniform vec3 hot,body;
      varying vec2 uv0;
      varying float chip,alpha;
      void main(){
        float fac=(1.-smoothstep(.16,1.,abs(uv0.y)))*smoothstep(-1.,.62,uv0.x);
        if(chip>.5)fac=(1.-step(.92,abs(uv0.x)+abs(uv0.y)))*(.38+.55*step(.0,uv0.x+uv0.y));
        vec3 color=mix(body,hot,clamp(.65+.45*uv0.x-.34*chip,0.,1.));
        gl_FragColor=vec4(color*mix(2.42,1.31,chip),fac*alpha);
      }
    `
	});
	const mesh = new T.Mesh(geo, mat);
	mesh.name = "Tangential parry sparks";
	mesh.frustumCulled = false;
	mesh.renderOrder = 11;
	group.add(mesh);
	return (hit, t, scale) => {
		mesh.visible = !!hit && t - hit.event.contact < .85;
		if (!mesh.visible) return;
		uniforms.age.value = t - hit.event.contact;
		uniforms.scale.value = scale;
		uniforms.breaking.value = Number(hit.broken);
		uniforms.direction.value.copy(hit.line.direction);
		mesh.position.copy(hit.origin);
		mesh.quaternion.copy(hit.rotation);
	};
}
function cuts(group, receiver, colors, compact, steel) {
	const { hits, radius, solo } = receiver;
	const length = radius * .86;
	const uniforms = {
		hot: { value: colors[2] },
		body: { value: colors[1] },
		gain: { value: 0 },
		steel: { value: Number(steel) },
		age: { value: -1 },
		priorAge: { value: -1 },
		lineA: { value: new T.Vector4() },
		lineB: { value: new T.Vector4() },
		halfLength: { value: length }
	};
	const mesh = surfaceMesh(group, receiver, "Etched guard", uniforms, etching, compact);
	const emit = sparks(group, colors, hits[0].event.seed, compact, steel);
	for (const [i, hit] of hits.entries()) {
		const { centre, direction } = hit.line;
		hit.stroke = new T.Vector4(centre.x, centre.y, direction.x, direction.y);
		let prev = hits[i - 1]?.line;
		if (receiver.field) prev = null;
		const p = hit.broken ? crossing(prev, hit.line, length) : centre;
		hit.origin = new T.Vector3(p.x, p.y, .03).applyQuaternion(hit.rotation).add(hit.point);
	}
	return (t) => {
		const i = hits.findLastIndex((h) => h.event.contact <= t);
		const hit = hits[i], prev = receiver.field ? null : hits[i - 1];
		emit(hit, t, solo ? 1.48 : 1);
		mesh.visible = !!hit;
		if (!hit) return;
		const age = t - hit.event.contact;
		const gain = solo ? 1 : followSurface(receiver, hit, t, mesh);
		mesh.visible = gain > .001;
		uniforms.age.value = age;
		uniforms.gain.value = gain;
		uniforms.lineA.value.copy(hit.stroke);
		uniforms.priorAge.value = prev ? t - prev.event.contact : -1;
		if (prev) uniforms.lineB.value.copy(prev.stroke);
	};
}
function cutsSolo(group, r) {
	const compact = r.lod >= 2, steel = r.guardSurface === "steel";
	const root = new T.Group();
	root.name = "Parry study";
	root.position.y = 2.48;
	root.rotation.set(-.06, .36, -.09);
	group.add(root);
	const radius = 2.08;
	const colors = r.colors.map((c) => new T.Color(c));
	const hits = [.46, .8].map((at, i) => ({
		event: {
			contact: at * r.duration,
			seed: r.seed
		},
		point: new T.Vector3(),
		rotation: new T.Quaternion(),
		broken: !steel && i === 1,
		line: {
			centre: new T.Vector2(),
			direction: new T.Vector2(i ? -.88 : .82, i ? .48 : .57).normalize()
		}
	}));
	const etch = cuts(root, {
		radius,
		solo: true,
		hits
	}, colors, compact, steel);
	const uniforms = {
		clock: { value: 0 },
		age: { value: -1 },
		steel: { value: Number(steel) },
		hot: { value: colors[2] },
		body: { value: colors[0] },
		alpha: { value: 1 }
	};
	const mat = fxMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		forceSinglePass: true,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"fbm3"
		],
		vertex: `
      varying vec2 q;
      void main(){
        q=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
		fragment: `
      varying vec2 q;
      uniform vec3 body,hot;
      uniform float steel,age,alpha,clock;
      void main(){
        float r=length(q)/2.08,theta=atan(q.y,q.x);
        float b=abs(fract(theta*1.90986+.5)-.5);
        float edge=r*cos(b*.5236);
        float inside=1.-smoothstep(.966,.975,edge);
        float flare=age<0.?0.:exp(-8.*age);
        float ring=exp(-abs(r-.3-age*2.8)*63.)*step(0.,age)*flare;
        float glint=pow(.5+.5*cos(theta*3.+clock*2.),9.);
        float bright=exp(-abs(edge-.958)*92.)*(.54+glint*2.);
        float rune=step(.49,fract(theta*9.5493))*exp(-abs(edge-.848)*90.);
        float petal=abs(r-(.42+.18*cos(theta*12.)));
        float petals=exp(-petal*93.)*(1.-steel)*.63;
        float bands=bright+rune+exp(-abs(edge-.782)*170.)*.65+petals;
        float brush=noise(vec2(r*212.,theta*4.));
        vec3 metal=vec3(.15,.23,.32)*(.35+glint+.31*brush);
        vec3 glass=vec3(.013,.109,.19)*(.4+2.*b+.35*glint);
        vec3 base=mix(glass,metal,steel)+body*pow(r,3.)*.28;
        vec3 col=inside*(base+body*bands*.55)+hot*(bright+.36*rune+2.35*ring);
        col+=hot*(flare*exp(-5.*r)*3.+.16*petals);
        float strength=inside*mix(.48+.69*b,.96,steel)+bright+ring;
        gl_FragColor=vec4(col,alpha*min(1.,strength));
      }
    `
	});
	const disk = new T.Mesh(new T.PlaneGeometry(7.5, 7.5), mat);
	disk.name = "Parry receiver";
	disk.renderOrder = 4;
	root.add(disk);
	const rim = new T.Mesh(new T.TorusGeometry(radius, .066, compact ? 3 : 7, 12), new T.MeshBasicMaterial({
		color: steel ? "#8b9baf" : "#eab16d",
		transparent: true,
		depthWrite: false
	}));
	rim.position.z = -.064;
	rim.name = "Parry bevel";
	rim.renderOrder = 3;
	root.add(rim);
	return (t) => {
		const last = hits.findLast((h) => h.event.contact <= t);
		const age = last ? t - last.event.contact : -1;
		uniforms.clock.value = t;
		uniforms.age.value = age;
		uniforms.alpha.value = smooth$1(t / .25) * (1 - smooth$1((t / r.duration - .87) / .13));
		rim.material.opacity = .85 * uniforms.alpha.value;
		root.rotation.y = .36 + .14 * Math.sin(t * 1.68) + (last ? .12 * Math.exp(-10 * age) * Math.sin(28 * age) : 0);
		etch(t);
	};
}
//#endregion
//#region src/reactions/frostWave.js
const wave = `
  uniform float t,start,origin,seed;
  float arrival(vec2 q){
    float d=distance(vec2((q.x-origin)*.129,q.y*.16),vec2(0.,.119));
    return start+d*(1.+.093*sin(q.x*24.+q.y*16.)+.035*cos(q.y*47.-q.x*51.));
  }
  float stopped(float now,float contact){
    float gap=max(.026-abs(now-contact),0.);
    return min(now,contact)-gap*gap/.104;
  }
  vec3 swell(vec2 q,float phase){
    float x=q.x,v=q.y;
    float rim=sin(x*14.+phase*21.+seed)+.44*sin(33.*x-phase*26.)+.21*sin(x*74.-phase*11.);
    float rise=smoothstep(.02,.39,phase);
    float taper=pow(max(0.,1.-x*x),.62);
    float radius=(.27+1.79*taper+.15*sin(x*6.+1.3)+rim*.067)*(.24+.76*rise);
    float roll=v*(1.79+3.03*smoothstep(.05,.81,phase)+.17*rim+.25*x);
    float bias=.46*sin(2.42*x+phase*3.14)+.13*rim*v;
    float y=.081+radius*(1.-cos(roll))+.11*v*rim;
    float z=-1.52+4.05*phase-radius*sin(roll)+bias+.31*x*x;
    vec3 p=vec3(x*4.68+.21*sin(roll+x*2.)*v,y,z);
    p.xz=mat2(.91,.4146,-.4146,.91)*p.xz;
    return p;
  }
`;
const iceSurface = (compact) => `
  uniform vec3 base,blue,white;
  vec3 crystal(vec2 xy,float facing){
    vec2 cell=floor(xy),sub=fract(xy);
    float first=10.,second=10.,tone=0.;
    vec2 local=vec2(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 b=vec2(float(i),float(j));
      float phase=hash(cell+b);
      vec2 seed=vec2(phase,hash(cell+b+94.));
      vec2 d=b+.16+.68*seed-sub;
      float r=dot(d,d);
      if(r<first){second=first;first=r;local=d;tone=phase;}
      else second=min(second,r);
    }
    float seam=sqrt(second)-sqrt(first);
    float width=clamp(.65*fwidth(seam),.018,.074);
    float line=1.-smoothstep(.0,.032+width,abs(seam-.068));
    float inner=1.-smoothstep(.0,.032+width,seam);
    float split=.5+.5*sign(local.x+.41*local.y-.05);
    float facet=.06+.48*tone+.16*split+.32*abs(local.y);
    vec3 col=mix(base*.088,blue*.45,clamp(facet,0.,1.));
    col=mix(col,white,.14*facet+.23*pow(facing,2.));
    col+=white*(line*.42+.43*step(.93,tone)*split);
    col*=1.-.85*inner;
    ${compact ? "" : `
      float trapped=1.-smoothstep(.0,.038,length(local));
      float grain=noise(xy*6.6);
      float filigree=exp(-abs(local.x+.27*local.y+.028*grain)*120.);
      col+=white*(trapped+filigree*.25+smoothstep(.69,.94,grain)*.2);
    `}
    return col;
  }
`;
function sheet(compact) {
	return {
		vertex: `
      ${wave}
      varying vec2 q;
      varying vec3 eye;
      varying float localTime,age;
      void main(){
        q=vec2(uv.x*2.-1.,uv.y);
        float contact=arrival(q);
        age=t-contact;
        localTime=stopped(t,contact);
        vec4 mv=modelViewMatrix*vec4(swell(q,localTime),1.);
        eye=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }
    `,
		fragment: `
      varying vec2 q;
      varying vec3 eye;
      varying float localTime,age;
      uniform float gain;
      ${iceSurface(compact)}
      void main(){
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        float fres=1.-abs(dot(n,normalize(eye)));
        float sky=clamp(.65+n.y*.33+n.x*.17,0.,1.);
        float lip=smoothstep(.79,.99,q.y);
        vec2 st=q*vec2(14.,8.);
        float band=fbm(vec2(st.x*2.7,st.y*.62-localTime*6.));
        float lace=fbm(st*2.65+vec2(band,localTime*-16.));
        float foam=smoothstep(.62,.85,lace*.71+lip*.48+band*.37);
        float glint=pow(max(0.,dot(n,normalize(vec3(-.2,.64,.74)))),28.);
        vec3 col=mix(base*.14,blue*.68,clamp(.11+fres*.47+sky*.14+.31*band,0.,1.));
        col+=white*(.74*glint+.26*pow(fres,2.)+.84*foam+.18*lip);
        float frost=smoothstep(-.012,.013,age+.011*(lace-.4));
        float line=exp(-90.*abs(age+.011*(lace-.4)));
        vec3 glass=crystal(st*vec2(.77,1.15)+.15*band,sky*.48+fres*.52);
        col=mix(col,glass,frost)+white*(.99*line+.32*smoothstep(.966,.999,q.y));
        float fade=smoothstep(.0,.055,q.y)*(1.-smoothstep(.93,1.,abs(q.x)));
        float opacity=mix(.55+.35*foam+.15*sky,.94,frost);
        gl_FragColor=vec4(col,gain*fade*min(1.,opacity+line));
      }
    `
	};
}
function spray(n, seed) {
	const next = lcg(seed);
	return {
		geometry: instancedPlane({
			count: n,
			attributes: { seed4: [randomFloats(4 * n, next), 4] }
		}),
		vertex: `
      ${wave}
      attribute vec4 seed4;
      varying vec2 disc;
      varying float alpha;
      void main(){
        vec2 q=vec2(seed4.x*1.93-.965,.92+seed4.w*.08);
        float contact=arrival(q);
        float cycle=fract(seed4.y+8.8*t);
        float dt=cycle*.42;
        float startTime=t-cycle/8.8;
        vec3 p=swell(q,min(startTime,contact));
        p+=dt*vec3(q.x*1.74,1.47+seed4.z*2.16-4.905*dt,2.86*seed4.w);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=position.xy*(.008+.032*seed4.z)*vec2(.79,1.37);
        gl_Position=projectionMatrix*mv;
        alpha=smoothstep(.11,.29,t)*smoothstep(0.,.09,cycle)*(1.-smoothstep(.48,1.,cycle));
        alpha*=1.-smoothstep(-.02,.0,startTime-contact);
        disc=position.xy;
      }
    `,
		fragment: `
      varying vec2 disc;
      varying float alpha;
      uniform vec3 white;
      uniform float gain;
      void main(){
        gl_FragColor=vec4(white*1.72,gain*alpha*(1.-smoothstep(.23,1.,length(disc))));
      }
    `
	};
}
const wash = {
	vertex: `
    varying vec2 p;
    void main(){
      p=position.xy;
      vec2 xz=mat2(.91,.4146,-.4146,.91)*p*vec2(5.58,4.35);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(xz.x,.048,xz.y,1.);
    }
  `,
	fragment: `
    varying vec2 p;
    uniform float t,gain;
    uniform vec3 blue,white;
    void main(){
      float r=length(p);
      float rip=fbm(p*vec2(16.,28.)-vec2(0.,t*5.));
      float edge=1.-smoothstep(.61,.97,r+.17*(rip-.54));
      float rings=pow(.5+.5*cos(r*62.+rip*6.-t*22.),7.);
      float trail=exp(-4.2*abs(p.y-.05));
      gl_FragColor=vec4(blue*.28+white*(rings*.33+.14*rip),gain*edge*(.23+.6*trail));
    }
  `
};
function waveStudy(group, r) {
	const compact = r.lod >= 2;
	const uniforms = {
		base: { value: new T.Color(r.colors[0]) },
		blue: { value: new T.Color(r.colors[1]) },
		white: { value: new T.Color(r.colors[2]) },
		gain: { value: 0 },
		t: { value: 0 },
		start: { value: r.freezeAt ?? .5 },
		origin: { value: r.freezeX ?? -.35 },
		seed: { value: (r.seed ?? 0) * .021 % 6.28 }
	};
	function draw(name, geometry, shader, order) {
		const material = fxMaterial({
			uniforms,
			fragmentChunks: [
				"hash21_a",
				"noise2d",
				"fbm3"
			],
			vertex: shader.vertex,
			fragment: shader.fragment,
			transparent: true,
			depthWrite: false,
			forceSinglePass: true,
			side: T.DoubleSide
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.frustumCulled = false;
		mesh.name = name;
		mesh.renderOrder = order;
		group.add(mesh);
	}
	draw("Foam wash", new T.PlaneGeometry(2, 2), wash, 2);
	draw("Frozen crest", new T.PlaneGeometry(2, 2, compact ? 72 : 164, compact ? 40 : 96), sheet(compact), 4);
	const mist = spray(compact ? 80 : 720, r.seed);
	draw("Airborne foam", mist.geometry, mist, 6);
	return (t) => {
		const f = t / r.duration;
		uniforms.t.value = f;
		uniforms.gain.value = smooth$1(f / .124) * (1 - smooth$1((f - .91) / .09));
	};
}
//#endregion
//#region src/reactions/frost.js
const frostSolo = waveStudy;
//#endregion
//#region src/reactions/dissolveSurface.js
const edge = (p, axis) => p.dot(axis) + .043 * Math.sin(13 * p.x + 7 * p.y - 9 * p.z) + .022 * Math.sin(19 * p.z - 27 * p.y) + .014 * Math.sin(34 * p.x - 17 * p.z + 8 * p.y);
const cutShader = `
  varying vec3 vSurface;
  uniform vec4 uCutPlane;
  uniform vec3 uCutHue;
  float cutEdge(vec3 p){
    return dot(uCutPlane.xyz,p)+.043*sin(13.*p.x+7.*p.y-9.*p.z)
      +.022*sin(19.*p.z-27.*p.y)+.014*sin(34.*p.x-17.*p.z+8.*p.y);
  }
`;
function triangles(root) {
	const inv = new T.Matrix4().copy(root.matrixWorld).invert(), matrix = new T.Matrix4();
	const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
	const batches = [];
	let total = 0;
	root.traverseVisible((mesh) => {
		if (!mesh.isMesh || mesh.material.side === T.BackSide || mesh.name.startsWith("dummy_shadow")) return;
		const { index, attributes: { position } } = mesh.geometry;
		const count = Math.floor((index ?? position).count / 3);
		const cumulative = new Float64Array(count);
		matrix.multiplyMatrices(inv, mesh.matrixWorld);
		const read = (out, i) => out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
		for (let i = 0; i < count; i++) {
			read(a, 3 * i);
			read(b, 3 * i + 1);
			read(c, 3 * i + 2);
			total += b.sub(a).cross(c.sub(a)).length();
			cumulative[i] = total;
		}
		if (count) batches.push({
			mesh,
			cumulative,
			total
		});
	});
	return {
		batches,
		total
	};
}
function batchAt(batches, area) {
	let lo = 0, hi = batches.length - 1;
	while (lo < hi) {
		const mid = lo + hi >> 1;
		if (batches[mid].total > area) hi = mid;
		else lo = mid + 1;
	}
	return batches[lo];
}
function sampleSurface(root, count, seed) {
	root.updateWorldMatrix(true, true);
	const { batches, total } = triangles(root);
	const random = lcg(seed);
	const grouped = /* @__PURE__ */ new Map();
	for (let i = 0; i < count; i++) {
		const area = random() * total;
		const { mesh, cumulative } = batchAt(batches, area);
		let lo = 0, hi = cumulative.length - 1;
		while (lo < hi) {
			const mid = lo + hi >> 1;
			if (cumulative[mid] > area) hi = mid;
			else lo = mid + 1;
		}
		const idx = mesh.geometry.index;
		const at = (k) => idx ? idx.getX(3 * lo + k) : 3 * lo + k;
		const s = Math.sqrt(random()), v = random() * s;
		if (!grouped.has(mesh)) grouped.set(mesh, []);
		grouped.get(mesh).push({
			i,
			a: at(0),
			b: at(1),
			c: at(2),
			u: 1 - s,
			v,
			w: s - v
		});
	}
	return grouped;
}
function limits(root, axis) {
	const inv = new T.Matrix4().copy(root.matrixWorld).invert(), m = new T.Matrix4(), v = new T.Vector3();
	let low = Infinity, high = -Infinity;
	root.traverseVisible((mesh) => {
		if (!mesh.isMesh || mesh.name.startsWith("dummy_shadow")) return;
		m.multiplyMatrices(inv, mesh.matrixWorld);
		const a = mesh.geometry.attributes.position;
		for (let i = 0; i < a.count; i++) {
			const d = v.fromBufferAttribute(a, i).applyMatrix4(m).dot(axis);
			low = Math.min(low, d);
			high = Math.max(high, d);
		}
	});
	return [low - .13, high + .13];
}
function bakeCut(rig, samples, count, pose) {
	const root = rig.group, inv = new T.Matrix4(), matrix = new T.Matrix4();
	const local = new T.Vector3();
	const prior = new Float64Array(count * 3);
	const previous = new Float32Array(count);
	const anchors = new Float32Array(count * 8);
	const planes = [], steps = 6;
	const axis = new T.Vector3();
	const groups = Array.from(samples, ([mesh, points]) => ({
		mesh,
		points: points.slice(),
		left: 0
	}));
	function cross(group, side, begin, step, threshold) {
		const { mesh, points } = group;
		const position = mesh.geometry.attributes.position;
		matrix.multiplyMatrices(inv, mesh.matrixWorld);
		let slot = 0;
		while (slot < group.left) {
			const sample = points[slot];
			const { i, u, v, w, a, b, c } = sample;
			const offset = 3 * i;
			local.set(position.getX(a) * u + position.getX(b) * v + position.getX(c) * w, position.getY(a) * u + position.getY(b) * v + position.getY(c) * w, position.getZ(a) * u + position.getZ(b) * v + position.getZ(c) * w).applyMatrix4(matrix);
			const gap = (edge(local, axis) - threshold) * (side ? -1 : 1);
			local.applyMatrix4(root.matrix);
			if (step && (gap >= 0 || step === steps)) {
				const k = (side * count + i) * 4;
				const ratio = gap <= 0 ? 1 : T.MathUtils.clamp(-previous[i] / (gap - previous[i]), 0, 1);
				const x = prior[offset], y = prior[offset + 1], z = prior[offset + 2];
				anchors[k] = x + (local.x - x) * ratio;
				anchors[k + 1] = y + (local.y - y) * ratio;
				anchors[k + 2] = z + (local.z - z) * ratio;
				anchors[k + 3] = begin + .28 * (step - 1 + ratio) / steps;
				points[slot] = points[--group.left];
				points[group.left] = sample;
			} else {
				prior[offset] = local.x;
				prior[offset + 1] = local.y;
				prior[offset + 2] = local.z;
				previous[i] = gap;
				slot++;
			}
		}
	}
	for (const side of [0, 1]) {
		const begin = side ? .58 : .14;
		pose(begin + .14);
		root.updateWorldMatrix(true, true);
		inv.copy(root.matrixWorld).invert();
		axis.setFromMatrixPosition(rig.sockets.weapon_tip.matrixWorld).applyMatrix4(inv);
		axis.y -= .91;
		if (axis.length() < .05) axis.set(-.35, 1, .3);
		axis.normalize();
		const [low, high] = limits(root, axis);
		const plane = new T.Vector4(axis.x, axis.y, axis.z, 0);
		const planeAt = (u) => plane.setW(T.MathUtils.lerp(low, high, side ? u : 1 - u));
		for (const group of groups) group.left = group.points.length;
		for (let j = 0; j <= steps; j++) {
			const f = j / steps;
			pose(begin + .28 * f);
			root.updateWorldMatrix(true, true);
			inv.copy(root.matrixWorld).invert();
			const threshold = planeAt(f).w;
			for (const group of groups) if (group.left) cross(group, side, begin, j, threshold);
		}
		planes.push(planeAt);
	}
	return {
		anchors,
		planes
	};
}
//#endregion
//#region src/reactions/dissolve.js
const { clamp: clamp$3 } = T.MathUtils;
function surfaceMask(root, extras, hue) {
	const uCutPlane = { value: new T.Vector4(0, 0, 0, 10) }, uToActor = { value: new T.Matrix4() };
	const materials = /* @__PURE__ */ new Set(), shadows = /* @__PURE__ */ new Set();
	const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
	const distance = new T.MeshDistanceMaterial();
	function attach(mesh) {
		if (!mesh.isMesh) return;
		if (mesh.name.startsWith("dummy_shadow")) shadows.add(mesh.material);
		else materials.add(mesh.material);
		if (mesh.castShadow) {
			mesh.customDepthMaterial = depth;
			mesh.customDistanceMaterial = distance;
		}
	}
	root.traverse(attach);
	extras.forEach(attach);
	const owner = root.getObjectByName("dummy_torso").material;
	function releaseShadows() {
		owner.removeEventListener("dispose", releaseShadows);
		depth.dispose();
		distance.dispose();
	}
	owner.addEventListener("dispose", releaseShadows);
	for (const mat of [
		...materials,
		depth,
		distance
	]) {
		const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
		mat.customProgramCacheKey = () => key + "-surface-cut";
		mat.onBeforeCompile = function(shader, renderer) {
			before.call(this, shader, renderer);
			Object.assign(shader.uniforms, {
				uCutPlane,
				uToActor,
				uCutHue: { value: hue }
			});
			shader.vertexShader = "uniform mat4 uToActor; varying vec3 vSurface;\n" + shader.vertexShader.replace("#include <project_vertex>", `
          #include <project_vertex>
          vSurface=(uToActor*modelMatrix*vec4(transformed,1.)).xyz;
        `);
			shader.fragmentShader = cutShader + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `
          #include <clipping_planes_fragment>
          float cutGap=uCutPlane.w-cutEdge(vSurface);
          if(cutGap<0.)discard;
        `).replace("#include <tonemapping_fragment>", `
          float lip=1.-smoothstep(.013,.031,cutGap);
          float seam=1.-smoothstep(.026,.085,cutGap);
          gl_FragColor.rgb*=1.-.86*seam;
          gl_FragColor.rgb+=uCutHue*(2.6*lip+.42*exp(-19.*cutGap))+
            vec3(1.,.92,.76)*(1.-smoothstep(.002,.012,cutGap));
          #include <tonemapping_fragment>
        `);
		};
	}
	return (u, planes) => {
		const side = u >= .5 ? 1 : 0;
		const f = clamp$3((u - (side ? .58 : .14)) / .28, 0, 1);
		if (u <= .14 || u >= .86) {
			uCutPlane.value.set(0, 0, 0, 10);
			return;
		}
		root.updateWorldMatrix(true, false);
		uToActor.value.copy(root.matrixWorld).invert();
		uCutPlane.value.copy(planes[side](f));
		const visibility = side ? f : 1 - f;
		for (const mat of shadows) mat.opacity *= visibility;
		for (const mesh of extras) mesh.visible = visibility > 0;
	};
}
function flakes(group, count, seed, hue, compact) {
	const anchor = new T.InstancedBufferAttribute(new Float32Array(count * 8), 4);
	const spin = new T.InstancedBufferAttribute(new Float32Array(count * 8), 4);
	const random = lcg(seed ^ 353261);
	for (let i = 0; i < count; i++) {
		const a = 6.28318 * random(), speed = random(), size = random();
		spin.setXYZW(i, a, speed, size, 1);
		spin.setXYZW(i + count, a, speed, size, -1);
	}
	const g = instancedPlane({
		count: 2 * count,
		attributes: {
			anchor,
			spin
		}
	});
	const uniforms = {
		hue: { value: hue },
		phase: { value: 0 },
		trails: { value: compact ? 0 : 1 }
	};
	const mat = fxMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		vertex: `
      attribute vec4 anchor,spin;
      uniform float phase,trails;
      varying vec2 uvFlake;
      varying float energy,turn;
      void main(){
        float age=(phase-anchor.w)*spin.w;
        float life=.18+.23*spin.y;
        float f=clamp(age/life,0.,1.);
        float arc=spin.x+f*(1.9+spin.z*1.6);
        float radius=f*(.32+.94*spin.y);
        float rise=f*(.34+1.23*spin.z)*clamp(.65*(2.76-anchor.y),.16,1.)-.19*f*f;
        vec3 p=anchor.xyz+vec3(radius*cos(arc),rise,radius*sin(arc));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float angle=spin.x+f*5.7;
        float s=sin(angle),c=cos(angle);
        turn=abs(sin(spin.x+f*12.));
        uvFlake=position.xy;
        float size=(.013+.038*spin.z*spin.z)*length(modelMatrix[0].xyz);
        energy=step(0.,age)*(1.-smoothstep(.04,.98,f))*(.45+.55*turn);
        vec2 stretch=vec2(.51+.49*turn,1.24+trails*1.53*sin(f*3.14159));
        mv.xy+=mat2(c,s,-s,c)*(position.xy*stretch)*size;
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: `
      uniform vec3 hue;
      varying vec2 uvFlake;
      varying float energy,turn;
      void main(){
        float d=abs(uvFlake.x)+abs(uvFlake.y);
        float glint=1.-smoothstep(.07,.55,d);
        vec3 tint=hue*(1.24+turn)+vec3(.95,.74,.45)*glint;
        gl_FragColor=vec4(tint,energy*(glint+.58*exp(-3.*dot(uvFlake,uvFlake))));
      }`
	});
	const mesh = new T.Mesh(g, mat);
	mesh.name = "Surface flakes";
	mesh.frustumCulled = false;
	mesh.renderOrder = 8;
	group.add(mesh);
	let current;
	return (u, cut) => {
		mesh.visible = u > .14 && u < .86;
		if (!mesh.visible) return;
		if (current !== cut) {
			current = cut;
			anchor.array.set(cut.anchors);
			anchor.needsUpdate = true;
		}
		uniforms.phase.value = u;
	};
}
function transfer(group, count, hue) {
	const strands = 7;
	const origin = new T.InstancedBufferAttribute(new Float32Array(strands * 4), 4);
	const target = new T.InstancedBufferAttribute(new Float32Array(strands * 4), 4);
	const phase = { value: 0 };
	const geometry = instancedPlane({
		count: strands,
		segX: 48,
		attributes: {
			origin,
			target
		}
	});
	const material = fxMaterial({
		uniforms: {
			phase,
			hue: { value: hue }
		},
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		forceSinglePass: true,
		blending: T.AdditiveBlending,
		vertex: `
      attribute vec4 origin,target;
      uniform float phase;
      varying vec2 uvLine;
      varying float alive;
      vec3 path(float u,float n){
        float a=u*4.9+n*2.39996;
        float radius=sin(3.141593*u)*(.61+.056*n);
        vec3 p=mix(origin.xyz,target.xyz,u);
        p+=radius*vec3(sin(a),.73+.54*cos(a),cos(a));
        return (modelViewMatrix*vec4(p,1.)).xyz;
      }
      void main(){
        float n=float(gl_InstanceID);
        float age=(phase-origin.w)/(target.w-origin.w);
        alive=smoothstep(0.,.11,age)*(1.-smoothstep(.88,1.,age));
        float u=clamp(1.42*age-.42*(1.-uv.x),0.,1.);
        vec3 p=path(u,n);
        vec2 d=path(u+.01,n).xy-p.xy;
        vec2 axis=normalize(vec2(-d.y,d.x)+vec2(.000001,0.));
        float width=(.018-.00125*n)*length(modelMatrix[0].xyz);
        p.xy+=axis*(width*position.y);
        gl_Position=projectionMatrix*vec4(p,1.);
        uvLine=vec2(uv.x,position.y);
      }`,
		fragment: `
      uniform vec3 hue;
      varying vec2 uvLine;
      varying float alive;
      void main(){
        float center=1.-abs(uvLine.y);
        float tip=smoothstep(.72,.93,uvLine.x);
        float fade=uvLine.x*(1.-smoothstep(.94,1.,uvLine.x));
        gl_FragColor=vec4(hue*(1.+tip)+vec3(.86,.64,.34)*tip,alive*fade*center*center);
      }`
	});
	const mesh = new T.Mesh(geometry, material);
	mesh.name = "Portal threads";
	mesh.frustumCulled = false;
	mesh.renderOrder = 7;
	group.add(mesh);
	let current;
	return (u, cut) => {
		mesh.visible = u > .14 && u < .86;
		phase.value = u;
		if (!mesh.visible || current === cut) return;
		current = cut;
		for (let i = 0; i < strands; i++) {
			const start = Math.floor(i * count / strands) * 4;
			origin.array.set(cut.anchors.subarray(start, start + 4), i * 4);
			const end = start + count * 4;
			target.array.set(cut.anchors.subarray(end, end + 4), i * 4);
		}
		origin.needsUpdate = true;
		target.needsUpdate = true;
	};
}
function createCut(group, rig, extras, poses, { seed, hue, compact }) {
	const count = compact ? 64 : 384;
	poses[0](.28);
	const samples = sampleSurface(rig.group, count, seed);
	const cuts = poses.map((pose) => bakeCut(rig, samples, count, pose));
	const mask = surfaceMask(rig.group, extras, hue);
	const emit = flakes(group, count, seed, hue, compact);
	const bridge = compact ? null : transfer(group, count, hue);
	return (u, i) => {
		const cut = cuts[i];
		mask(u, cut.planes);
		emit(u, cut);
		bridge?.(u, cut);
	};
}
function dissolveSolo(group, r) {
	const holder = new T.Group();
	holder.scale.setScalar(2.42);
	group.add(holder);
	const rig = createActor({
		as: "Dissolve subject",
		rotation: [
			0,
			-.56,
			0
		],
		rig: {
			weapon: "katana",
			cloak: true,
			style: "archmage_dusk",
			motions: [{
				clip: "idle_ready",
				at: [0, 1]
			}]
		}
	});
	holder.add(rig.group);
	const pose = (u) => {
		rig.update(u * r.duration, r.duration);
		rig.group.visible = u < .42 || u > .58;
	};
	const cut = createCut(holder, rig, [], [pose], {
		seed: r.seed,
		hue: new T.Color(r.colors[0]),
		compact: r.lod >= 2
	});
	return (t) => {
		const u = clamp$3(t / r.duration, 0, 1);
		pose(u);
		cut(u, 0);
	};
}
//#endregion
//#region src/reactions/conductionField.js
const N = 32;
const start = 516;
const limit = N * N;
const clamp$2 = T.MathUtils.clamp;
function rainField(layout, seed) {
	const wet = new Float32Array(limit);
	const phase = seed % 1231 * .063;
	const gap = layout === "split", channel = layout === "strip";
	for (let i = 0; i < limit; i++) {
		const x = i % N - 16, z = (i >> 5) - 16;
		const noise = .78 * Math.sin(x * 1.14 + z * .44 + phase) + .58 * Math.cos(z * 1.5 - x * .71) + .47 * Math.sin(x * 2 + z * 2.08);
		let d = 14.6 - Math.hypot(x, z * 1.24);
		if (channel) d = Math.min(d, 4.7 - Math.abs(z - 3.1 * Math.sin(x * .26)));
		if (gap) d = Math.min(d, Math.abs(x) - 2.9);
		if (layout === "island") d = Math.min(d, Math.hypot(x * 1.05, z) - 5.6);
		wet[i] = layout === "dry" ? 0 : clamp$2(.5 + (d + noise) * .34, 0, 1);
	}
	return wet;
}
function routeThroughWater(wet) {
	if (wet[start] < .5) return [];
	const cost = new Float32Array(limit).fill(Infinity), previous = new Int32Array(limit).fill(-1);
	const queue = /* @__PURE__ */ new Set([start]);
	cost[start] = 0;
	let end = start, best = Infinity;
	for (let iter = 0; iter < limit && queue.size; iter++) {
		let i = -1;
		for (const k of queue) if (i < 0 || cost[k] < cost[i]) i = k;
		queue.delete(i);
		const x = i % N, z = i >> 5, distance = Math.hypot(28 - x, 16 - z);
		if (distance < best) {
			best = distance;
			end = i;
		}
		if (!distance) break;
		for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
			if (x + dx < 0 || x + dx >= N || z + dz < 0 || z + dz >= N) continue;
			const k = i + dx + dz * N;
			if (wet[k] < .5 || wet[i + dx] < .5 || wet[i + dz * N] < .5) continue;
			const next = cost[i] + (dz && dx ? 1.414 : 1) * (1 + 5 * (1 - wet[k]));
			if (next >= cost[k]) continue;
			previous[k] = i;
			cost[k] = next;
			queue.add(k);
		}
	}
	const route = [];
	for (let i = end; i >= 0 && route.length < limit; i = previous[i]) route.push([i % N, i >> 5]);
	return route.reverse();
}
function channels(route, wet, seed, compact) {
	const rng = lcg(seed ^ 989);
	const main = route.map(([x, z], i) => {
		const swing = i && i < route.length - 1 ? .69 : 0;
		return [
			x + swing * (rng() - .5),
			z + swing * (rng() - .5),
			i / (route.length - 1),
			1
		];
	});
	const paths = [main];
	for (let i = 0; i < (compact ? 1 : 10); i++) {
		const k = clamp$2(Math.round((.23 + i * .38196 % .62) * (main.length - 1)), 0, main.length - 1);
		const branch = [main[k]];
		const a = 1.13 + Math.PI * i + .45 * Math.sin(k);
		for (let j = 1; j <= 7; j++) {
			const b = a + 1.6 * (rng() - .5);
			const [x, z, u] = branch.at(-1), px = x + Math.cos(b), pz = z + Math.sin(b);
			if ((wet[Math.round(pz) * N + Math.round(px)] ?? 0) < .58) break;
			branch.push([
				px,
				pz,
				u + .024,
				.73 - j * .068
			]);
		}
		paths.push(branch);
	}
	return paths;
}
function conductionMap(layout, seed, compact) {
	const wet = rainField(layout, seed), route = routeThroughWater(wet);
	const size = compact ? 128 : 256, step = size / N;
	const data = new Uint8Array(size * size * 4);
	for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
		const u = clamp$2(x / step - .5, 0, 30.99), v = clamp$2(z / step - .5, 0, 30.99), k = (v | 0) * N + (u | 0);
		const a = u % 1, b = v % 1;
		const value = (wet[k] * (1 - a) + wet[k + 1] * a) * (1 - b) + (wet[k + N] * (1 - a) + wet[k + N + 1] * a) * b;
		data[(z * size + x) * 4] = Math.round(255 * value);
	}
	if (route.length > 1) for (const path of channels(route, wet, seed, compact)) for (let j = 1; j < path.length; j++) {
		const [x, z, s] = path[j - 1], [u, v, e, w] = path[j];
		const dx = u - x, dz = v - z;
		for (let y0 = Math.floor((z - 3) * step); y0 <= (z + 4) * step; y0++) for (let x0 = Math.floor((x - 3) * step); x0 <= (x + 4) * step; x0++) {
			if (y0 < 0 || x0 < 0 || x0 >= size || y0 >= size) continue;
			const a = (x0 + .5) / step - .5 - x, b = (y0 + .5) / step - .5 - z;
			const t = clamp$2((a * dx + b * dz) / Math.max(.001, dx * dx + dz * dz), 0, 1);
			const strength = Math.round(255 * (1 - Math.hypot(a - dx * t, b - dz * t) / 2.3));
			const at = (y0 * size + x0) * 4;
			if (strength <= data[at + 1]) continue;
			data[at + 1] = strength;
			data[at + 2] = Math.min(255, Math.round((s + (e - s) * t) * 225));
			data[at + 3] = Math.round(w * 255);
		}
	}
	const tex = new T.DataTexture(data, size, size);
	tex.magFilter = tex.minFilter = T.LinearFilter;
	tex.needsUpdate = true;
	return {
		tex,
		route
	};
}
//#endregion
//#region src/reactions/conduction.js
const U = (value) => ({ value });
const source = new T.Vector2(4.5 / 32, 16.5 / 32);
const palette = `
  uniform vec3 deep,arc,hot;
  uniform float age,opacity,clock;
`;
function layer(root, name, geometry, shader, order) {
	const mesh = new T.Mesh(geometry, fxMaterial({
		transparent: true,
		depthWrite: false,
		forceSinglePass: true,
		side: T.DoubleSide,
		...shader
	}));
	mesh.frustumCulled = false;
	mesh.renderOrder = order;
	mesh.name = name;
	root.add(mesh);
	return mesh;
}
function puddle(root, uniforms, compact) {
	layer(root, "Conductive waterline", new T.PlaneGeometry(1, 1), {
		uniforms,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"tau"
		],
		vertex: `
      varying vec2 p;
      uniform vec2 source,span;
      void main(){
        p=uv;
        vec2 ground=(p-source)*span;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,0.,ground.y,1.);
      }`,
		fragment: palette + `
      uniform vec2 source,span;
      uniform sampler2D field;
      varying vec2 p;
      void main(){
        vec4 m=texture2D(field,p);
        float w=clock*TAU;
        float g=noise(p*57.+.4*vec2(cos(w),sin(w)));
        float wet=m.r+.19*(g-.5);
        float border=smoothstep(.35,.55,wet);
        if(border<.005)discard;
        float rim=exp(-abs(wet-.56)*16.);
        float d=length((p-source)*span);
        float flow=noise(p*vec2(13.,43.)+vec2(.34*sin(w),.45*cos(w)));
        float ridge=smoothstep(.72,.99,flow+.08*g);
        vec2 cell=p*vec2(10.,7.);
        float drop=fract(2.*clock+hash(floor(cell)));
        float circles=exp(-63.*abs(length(fract(cell)-.5)-.43*drop))*sin(drop*3.14159);
        vec3 col=vec3(.003,.011,.024)+deep*(.034+.14*flow)+arc*(.024*flow+.052*ridge);
        col+=hot*(ridge*.12+.21*rim+.26*circles);
        float pulse=max(0.,age);
        float front=age*3.24;
        float alive=smoothstep(m.b-.06,m.b+.03,front)*(1.-smoothstep(.33,.9,age));
        float voltage=.76+.24*cos(clock*106.81+m.b*12.);
        float spark=alive*(voltage+1.6*exp(-abs(m.b-front)*18.)+1.27*exp(-abs(m.b+front-1.83)*24.));
        float wire=pow(m.g,18.);
        float spec=pow(m.g,3.);
        float ripple=abs(d-.11-6.1*pulse+.035*g);
        float wave=(exp(-ripple*32.)+.37*exp(-abs(ripple-.19)*38.))*step(0.,age)*(1.-smoothstep(.13,.74,age));
        float hit=exp(-d*3.1-9.*abs(age))*(1.+3.*step(0.,age));
        col+=deep*(wave+.2*hit+spec*alive)*1.5;
        col+=arc*(.32*wave+hit+spark*m.a*(spec*.96+wire*1.1));
        col+=hot*(spark*m.a*wire*3.9+rim*(wave+.36*hit)+.23*hit);
        ${compact ? "" : "col+=arc*spec*spark*ridge*.64+hot*pow(m.g,45.)*spark*m.a;"}
        gl_FragColor=vec4(col,border*opacity*.94);
      }`
	}, 2);
}
function leader(root, uniforms, seed, height, compact, solo) {
	const rng = lcg(seed), pos = [], index = [], attrs = [];
	function trace(from, to, steps, spread, weight, phase) {
		const points = [];
		for (let i = 0; i <= steps; i++) {
			const u = i / steps, x = Math.sin(Math.PI * u), p = from.clone().lerp(to, u);
			p.x += x * spread * (Math.sin(u * 11 + phase) * .72 + rng() - .5);
			p.z += x * spread * (Math.cos(u * 15 + phase) * .57 + rng() - .5);
			const n = pos.length / 3;
			for (const side of [-1, 1]) {
				pos.push(p.x, p.y, p.z);
				attrs.push(side, weight * (1 - .58 * u), p.y / height, x * spread);
			}
			if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
			points.push(p);
		}
		return points;
	}
	const main = trace(new T.Vector3(), new T.Vector3(solo ? height * .26 : 0, height, solo ? .1 : 0), 40, height * .118, 1, rng() * 6);
	for (let i = 0; i < (compact ? 2 : 9); i++) {
		const p = main[4 + Math.floor(rng() * 32)];
		trace(p, p.clone().add(new T.Vector3((i % 2 ? .21 : -.21) * height, .08 * height, (rng() - .5) * height * .2)), 13, height * .045, .46, rng() * 6);
	}
	const geo = new T.BufferGeometry().setIndex(index);
	geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	geo.setAttribute("branch", new T.Float32BufferAttribute(attrs, 4));
	return layer(root, "Rain leader", geo, {
		uniforms,
		blending: T.AdditiveBlending,
		vertex: palette + `
      attribute vec4 branch;
      varying vec3 v;
      void main(){
        vec3 a=position;
        a.x+=sin(clock*144.5+branch.z*7.)*branch.w*.45;
        vec4 eye=modelViewMatrix*vec4(a,1.);
        eye.x+=branch.x*.22*branch.y;
        v=branch.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
		fragment: palette + `
      varying vec3 v;
      void main(){
        float x=abs(v.x);
        float front=smoothstep(-.108,-.075,age+.074*v.z);
        float back=1.-smoothstep(.115,.47,age);
        float rise=exp(-9.*abs(v.z-7.6*age));
        float flash=(.82+.18*cos(clock*131.))*(.36+1.6*exp(-abs(age)*11.)+rise);
        float core=1.-smoothstep(.06,.17+min(.46,fwidth(v.x)*.45),x);
        gl_FragColor=vec4(hot*core*2.35+arc*exp(-x*3.65),opacity*flash*front*back*v.y);
      }`
	}, 8);
}
function skips(root, uniforms, route, seed) {
	if (route.length < 3) return;
	const rng = lcg(seed ^ 912), pos = [], index = [], attributes = [], span = uniforms.span.value;
	for (let k = 0; k < 8; k++) {
		const first = Math.floor((k + .22 * rng()) * (route.length - 1) / 8);
		const last = Math.min(route.length - 1, first + 2 + Math.floor(rng() * 4));
		const height = span.y * (.024 + .076 * rng());
		for (let i = 0; i <= 12; i++) {
			const u = i / 12, q = first + (last - first) * u, j = Math.floor(q);
			const a = route[j], b = route[Math.min(route.length - 1, j + 1)];
			const x = (a[0] - 4 + (b[0] - a[0]) * (q - j)) * span.x / 32;
			const z = (a[1] - 16 + (b[1] - a[1]) * (q - j)) * span.y / 32;
			const y = height * Math.sin(Math.PI * u) * (.75 + .4 * rng());
			const n = pos.length / 3;
			const phase = q / (route.length - 1);
			pos.push(x, y + .01, z, x, y + .01, z);
			attributes.push(-1, phase, k, 1, phase, k);
			if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
		}
	}
	const g = new T.BufferGeometry().setIndex(index);
	g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	g.setAttribute("trail", new T.Float32BufferAttribute(attributes, 3));
	return layer(root, "Surface streamers", g, {
		uniforms,
		blending: T.AdditiveBlending,
		vertex: palette + `
      attribute vec3 trail;
      varying vec3 path;
      void main(){
        vec3 p=position;
        p.y*=1.+.21*sin(age*34.+trail.z);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.y+=.052*trail.x;
        path=trail;
        gl_Position=projectionMatrix*eye;
      }`,
		fragment: palette + `
      varying vec3 path;
      void main(){
        float d=abs(path.x);
        float light=age*3.45-path.y;
        float transmit=smoothstep(-.05,.03,light)*(1.-smoothstep(.09,.54,light));
        float reverse=exp(-6.*abs(path.y+age*3.45-2.));
        float spark=.81+.19*cos(age*41.+path.z);
        gl_FragColor=vec4(mix(arc,hot,exp(-8.*d)),(transmit+reverse)*spark*opacity*exp(-3.4*d));
      }`
	}, 7);
}
function droplets(root, uniforms, seed, compact) {
	const n = compact ? 33 : 135, rng = lcg(seed ^ 712), drops = [];
	for (let i = 0; i < n; i++) drops.push(rng(), rng(), rng(), rng());
	layer(root, "Rain and corona", instancedPlane({
		count: n,
		attributes: { drop: [drops, 4] }
	}), {
		uniforms,
		blending: T.AdditiveBlending,
		vertex: palette + `
      uniform vec2 span,source;
      attribute vec4 drop;
      varying vec2 q;
      varying float strength;
      void main(){
        float f=fract(clock*3.+drop.z);
        vec2 xy=(drop.xy-source)*span;
        vec3 point=vec3(xy.x+(f-1.)*.22,3.8*(1.-f),xy.y);
        vec2 size=vec2(.009,.17)*(.5+drop.w);
        strength=.39*f*f;
        if(drop.w<.46){
          float a=drop.x*6.283185,u=max(0.,age-drop.z*.048);
          point=vec3(cos(a)*u*(1.+3.*drop.z),max(0.,u*(1.+4.*drop.y-10.*u)),sin(a)*u*2.);
          size=vec2(.021,.055)*(.5+drop.y);
          strength=step(.01,point.y)*exp(-4.*u)*2.;
        }
        vec4 eye=modelViewMatrix*vec4(point,1.);
        q=position.xy;
        eye.xy+=q*size;
        gl_Position=projectionMatrix*eye;
      }`,
		fragment: palette + `
      varying vec2 q;
      varying float strength;
      void main(){gl_FragColor=vec4(mix(arc,hot,.68),strength*opacity*max(0.,1.-dot(q,q)));}
    `
	}, 9);
}
function discharge(group, map, colors, { seed, compact, event, origin }) {
	const root = new T.Group(), solo = !event;
	root.name = solo ? "Charged puddle" : "Ground current " + event.id;
	const uniforms = {
		age: U(0),
		opacity: U(1),
		clock: U(0),
		deep: U(colors[0]),
		arc: U(colors[1]),
		hot: U(colors[2]),
		source: U(source),
		span: U(solo ? new T.Vector2(8.9, 6.7) : new T.Vector2(4.85, 2.38)),
		field: U(map?.tex)
	};
	group.add(root);
	if (solo) root.position.set(-3.18, .025, -.09);
	else {
		root.position.set(event.end.x, .03, event.end.z);
		root.rotation.y = Math.atan2(event.end.z - origin[2], origin[0] - event.end.x);
	}
	if (map) puddle(root, uniforms, compact);
	const corona = map && !compact && skips(root, uniforms, map.route, seed);
	const bolt = leader(root, uniforms, seed, solo ? 4.7 : Math.max(.2, event.end.y - .03), compact, solo);
	if (solo || !compact) droplets(root, uniforms, seed, compact);
	return (age, clock) => {
		const fade = solo ? 1 : T.MathUtils.smoothstep(age, -.55, -.13) * (1 - T.MathUtils.smoothstep(age, .46, .88));
		root.visible = fade > .001;
		bolt.visible = age >= (solo ? -.18 : 0) && age < .47;
		if (corona) corona.visible = age >= 0 && age < .86;
		uniforms.age.value = age;
		uniforms.clock.value = clock;
		uniforms.opacity.value = fade;
	};
}
function conductionSolo(group, r) {
	const compact = r.lod >= 2, layout = r.wetPath ?? "island";
	const step = discharge(group, layout === "dry" ? null : conductionMap(layout, r.seed, compact), r.colors.map((c) => new T.Color(c)), {
		seed: r.seed,
		compact
	});
	return (t) => {
		const clock = t / r.duration % 1;
		step((clock - .34) * r.duration, clock);
	};
}
//#endregion
//#region src/reactions/drain.js
const tau$1 = 2 * Math.PI;
const { smoothstep, clamp: clamp$1 } = T.MathUtils;
const fade$1 = (x, a, b) => smoothstep(x, a, b);
const vec = () => new T.Vector3();
const shape = Array.from({ length: 73 }, (_, i) => Math.sin(i / 72 * Math.PI));
function pulse(group, color, compact) {
	const gain = { value: 0 }, age = { value: 0 };
	const material = fxMaterial({
		uniforms: {
			tint: { value: color },
			gain,
			age
		},
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		vertex: `varying vec2 xy;
      void main(){
        xy=uv*2.-1.;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        mv.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: `varying vec2 xy;
      uniform float gain,age;
      uniform vec3 tint;
      void main(){
        float r=length(xy),a=atan(xy.y,xy.x);
        float star=pow(abs(cos(a*3.+age*.72)),18.)*exp(-r*6.);
        float rim=exp(-abs(r-.33-.22*age)*83.)*(.45+.4*cos(a*14.-age*3.));
        float w=exp(-r*r*5.)*.26+star*1.1+rim*.83;
        gl_FragColor=vec4((tint*w+vec3(1.,.91,.73)*exp(-r*r*55.))*gain,1.);
      }`
	});
	const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
	mesh.name = "Return pulse";
	mesh.renderOrder = 10;
	group.add(mesh);
	return (pos, radius, strength, phase) => {
		mesh.visible = strength > .008;
		if (!mesh.visible) return;
		mesh.position.copy(pos);
		mesh.scale.setScalar(radius * (compact ? .87 : 1));
		gain.value = strength;
		age.value = phase;
	};
}
function conduit(group, color, compact, solo, profile) {
	const paths = compact ? 1 : profile ? 2 + Math.round(3 * (profile.density - .62)) : 3, steps = compact ? 24 : 72;
	const positions = new T.BufferAttribute(new Float32Array(paths * (steps + 1) * 6), 3).setUsage(T.DynamicDrawUsage);
	const uv = new T.BufferAttribute(new Float32Array(paths * (steps + 1) * 4), 2);
	const geo = new T.BufferGeometry(), indices = [];
	for (let k = 0; k < paths; k++) for (let j = 0; j <= steps; j++) {
		const b = (k * (steps + 1) + j) * 2;
		uv.setXY(b, j / steps, 2 * k);
		uv.setXY(b + 1, j / steps, 2 * k + 1);
		if (j < steps) indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
	}
	geo.setAttribute("position", positions).setAttribute("uv", uv).setIndex(indices);
	const phase = { value: 0 }, clock = { value: 0 }, gain = { value: 0 };
	const material = fxMaterial({
		uniforms: {
			phase,
			clock,
			gain,
			tint: { value: color }
		},
		side: T.DoubleSide,
		forceSinglePass: true,
		transparent: true,
		depthWrite: false,
		blending: T.NormalBlending,
		vertex: `varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
		fragment: `varying vec2 coord;
      uniform vec3 tint;
      uniform float phase,clock,gain;
      void main(){
        float u=coord.x,v=mod(coord.y,2.)*2.-1.;
        float core=1.-step(1.5,coord.y);
        float line=exp(-abs(v-.14*sin(23.*u-clock*3.))*15.);
        float w=exp(-pow(abs(u-phase)*17.,2.));
        float tail=exp(-abs(u-phase+.053)*10.)*smoothstep(-.03,.03,phase-u);
        float border=exp(-abs(abs(v)-.74)*24.);
        float crossfall=smoothstep(.03,.52,1.-abs(v));
        float grain=.53+.47*sin(90.*u-clock*15.+v*3.);
        vec3 c=tint*(.17+.84*line+border*(.7+grain)+w*2.+tail*.8);
        c+=vec3(.88,1.,1.)*(line+.24*grain)*w*3.;
        float alpha=(.45+.22*core+.3*line+.54*w+.42*border)*crossfall*gain;
        gl_FragColor=vec4(c,clamp(alpha,0.,1.));
      }`
	});
	const ribbon = new T.Mesh(geo, material);
	ribbon.frustumCulled = false;
	ribbon.renderOrder = 8;
	ribbon.name = "Returning current";
	group.add(ribbon);
	const samples = Array.from({ length: 73 }, vec), distances = /* @__PURE__ */ new Float32Array(73);
	const side = vec(), rise = vec(), direction = vec(), mid = vec(), point = vec(), width = vec();
	const object = new T.Object3D(), rand = lcg(profile?.seed ?? 2291);
	const wisps = Array.from({ length: compact ? 0 : solo ? 54 : 15 }, () => [
		rand(),
		rand() * tau$1,
		rand()
	]);
	const sparks = compact ? null : new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({
		color: 16777215,
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending
	}), wisps.length);
	if (sparks) {
		sparks.frustumCulled = false;
		sparks.renderOrder = 9;
		group.add(sparks);
	}
	const head = pulse(group, color, compact);
	function sample(u, out) {
		const d = distances[72] * clamp$1(u, 0, 1);
		let lo = 1, hi = 72;
		while (lo < hi) {
			const mid = lo + hi >> 1;
			if (distances[mid] < d) lo = mid + 1;
			else hi = mid;
		}
		return out.lerpVectors(samples[hi - 1], samples[hi], (d - distances[hi - 1]) / Math.max(1e-6, distances[hi] - distances[hi - 1]));
	}
	return (t, start, end, progress, opacity, offset) => {
		const active = opacity > .003;
		ribbon.visible = active;
		if (sparks) sparks.visible = active;
		if (!active) {
			head(start, 0, 0, 0);
			return;
		}
		phase.value = progress;
		clock.value = t;
		gain.value = opacity;
		direction.subVectors(end, start).normalize();
		side.set(0, 1, 0).cross(direction);
		if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
		side.normalize();
		rise.crossVectors(direction, side).normalize();
		for (let i = 0; i <= 72; i++) {
			const u = i / 72, w = shape[i];
			const at = samples[i].lerpVectors(start, end, u);
			at.addScaledVector(rise, w * (offset + .18 * Math.sin(t * 2 - u * tau$1)));
			at.addScaledVector(side, w * .42 * (profile?.depth ?? 1) * Math.sin(t * 2 + u * tau$1 + (profile?.spin ?? 0)));
			if (i) distances[i] = distances[i - 1] + at.distanceTo(samples[i - 1]);
		}
		for (let j = 0; j <= steps; j++) {
			const u = j / steps, w = shape[compact ? 3 * j : j], a = u * 11 - t * 2.7;
			const focus = Math.exp(-((u - progress) ** 2) * 210);
			sample(u, mid);
			for (let k = 0; k < paths; k++) {
				const angle = profile ? a * profile.turbulence + tau$1 * k / Math.max(1, paths - 1) : a + Math.PI * k;
				const drift = Math.sin(angle);
				point.copy(mid);
				if (k) point.addScaledVector(side, w * .42 * Math.cos(angle)).addScaledVector(rise, w * .38 * drift);
				const radius = (k ? .042 : .112) * (solo ? 1 : .76) * (.55 + .55 * w + focus * 1.25);
				width.copy(rise).addScaledVector(side, .62 * drift).normalize().multiplyScalar(radius);
				const b = (k * (steps + 1) + j) * 2;
				point.sub(width).toArray(positions.array, 3 * b);
				point.addScaledVector(width, 2).toArray(positions.array, 3 * b + 3);
			}
		}
		positions.needsUpdate = true;
		const strength = fade$1(progress, -.04, .06) * (1 - fade$1(progress, .94, 1.06)) * opacity;
		head(sample(progress, point), solo ? .96 : .61, 2.1 * strength, progress);
		if (!sparks) return;
		object.quaternion.setFromUnitVectors(width.set(0, 0, 1), direction);
		for (let i = 0; i < wisps.length; i++) {
			const [q, a, f] = wisps[i];
			const u = clamp$1(progress - q * .37, 0, 1), rad = q * (solo ? .54 : .3), angle = a + q * 7 + t * 4;
			sample(u, object.position).addScaledVector(side, rad * Math.sin(angle)).addScaledVector(rise, rad * Math.cos(angle));
			object.scale.setScalar(strength * (1 - q) * (.013 + f * .044));
			object.scale.z *= 2.6;
			object.updateMatrix();
			sparks.setMatrixAt(i, object.matrix);
		}
		sparks.material.color.copy(color).multiplyScalar(2.8);
		sparks.instanceMatrix.needsUpdate = true;
	};
}
function vessel(group, color, compact) {
	const shell = new T.Group();
	group.add(shell);
	const amount = { value: 0 };
	const mat = fxMaterial({
		uniforms: {
			tint: { value: color },
			amount
		},
		vertex: `varying vec3 nv,viewRay,local;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        nv=normalMatrix*normal;viewRay=-mv.xyz;local=position;
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: `uniform float amount;uniform vec3 tint;
      varying vec3 nv,viewRay,local;
      void main(){
        float edge=pow(1.-abs(dot(normalize(nv),normalize(viewRay))),2.);
        float level=local.y-.07*sin(8.*local.x+4.*local.z)-(amount-.5)*1.02;
        float seam=exp(-abs(level)*50.);
        float fluid=1.-smoothstep(-.03,.03,level);
        vec3 col=tint*(.08+edge*2.+seam*1.7+fluid*(.5+.78*amount));
        gl_FragColor=vec4(col+vec3(.44,.8,.99)*(edge*edge+seam),1.);
      }`
	});
	const orb = new T.Mesh(new T.IcosahedronGeometry(.55, compact ? 1 : 3), mat);
	shell.add(orb);
	const rim = new T.MeshBasicMaterial({
		transparent: true,
		opacity: .83,
		depthWrite: false,
		blending: T.AdditiveBlending
	});
	const rings = Array.from({ length: compact ? 1 : 3 }, (_, i) => {
		const ring = new T.Mesh(new T.TorusGeometry(.74 + i * .137, .014, 5, compact ? 32 : 84, 5.3), rim);
		shell.add(ring);
		return ring;
	});
	return (position, f, angle) => {
		shell.position.copy(position);
		amount.value = f;
		orb.rotation.y = angle;
		rim.color.copy(color).multiplyScalar(.7 + f * .8);
		rings.forEach((ring, i) => ring.rotation.set(.63 * Math.cos(angle + i * 1.8), .9 * Math.sin(angle + i), i * 1.8 + angle));
	};
}
function drainSolo(group, r) {
	const compact = r.lod >= 2, water = new T.Color(r.colors[1]), ice = new T.Color(r.colors[2]);
	const left = vessel(group, water, compact), right = vessel(group, ice, compact);
	const giver = pulse(group, ice, compact), receiver = pulse(group, water, compact);
	const variant = r.variationProfile;
	const flow = conduit(group, ice, compact, true, variant && {
		...variant,
		seed: r.seed
	});
	const a = vec(), b = vec();
	return (t) => {
		const p = t / r.duration % 1, angle = p * tau$1;
		a.set(3.1 + .36 * Math.sin(angle), 2.65 + .54 * Math.cos(angle), .47 * Math.sin(angle));
		b.set(-3.1 + .27 * Math.cos(angle), 1.9 + .48 * Math.sin(angle), -.6 * Math.cos(angle));
		const age = (p * 2 % 1 - .18) * r.duration * .5;
		const duration = 6.6 / (r.transferSpeed ?? 12), u = age / duration;
		const restore = fade$1(age, 1.08, 1.58);
		const send = fade$1(age, -.08, .04) * (1 - restore), arrive = fade$1(age, duration - .03, duration + .08) * (1 - restore);
		right(a, .9 - .76 * send, angle);
		left(b, .13 + .78 * arrive, -angle);
		giver(a, 1.84, .5 + 1.24 * (1 - send), 1 - send);
		receiver(b, 1.96, .28 + 1.71 * arrive, arrive);
		flow(t, a, b, u, .53 + .46 * send, 1.1 * (variant?.density ?? 1));
	};
}
//#endregion
//#region src/reactions/bloom.js
const tau = 2 * Math.PI;
const { smoothstep: fade, clamp } = T.MathUtils;
const v = () => new T.Vector3();
function growthSites(events, soil, compact) {
	const sites = [], links = [], skips = /* @__PURE__ */ new Set(), joined = /* @__PURE__ */ new Set();
	const accepted = (e) => e.defense === "hit" && e.damage > 0 && !e.groupWard && !e.barrier;
	for (const e of events) if (!accepted(e)) skips.add(e.id);
	function interrupted(a, b) {
		const lo = Math.min(a, b), hi = Math.max(a, b);
		for (const id of skips) if (id > lo && id < hi) return true;
		return false;
	}
	let prev;
	for (const e of events.slice().sort((a, b) => a.contact - b.contact || a.id - b.id)) {
		if (!accepted(e)) {
			prev = null;
			continue;
		}
		const p = new T.Vector3(e.end.x, .034, e.end.z);
		let site = sites.find((s) => s.p.distanceToSquared(p) < .12);
		if (!site) {
			const soilWet = soil === "meadow" || soil === "mixed" && Math.sin(p.x * 1.73 + p.z * 2.35) > .05;
			site = {
				p,
				start: e.contact,
				seed: e.seed,
				soilWet,
				hits: [],
				index: sites.length
			};
			sites.push(site);
		}
		site.hits.push(e.contact);
		if (prev && prev.beat === e.beat && site !== prev.site && site.soilWet && prev.site.soilWet && site.p.distanceTo(prev.site.p) < 4.2 && !interrupted(e.id, prev.id)) {
			const a = site.index, b = prev.site.index;
			const key = Math.min(a, b) * events.length + Math.max(a, b);
			if (!joined.has(key)) {
				joined.add(key);
				links.push({
					a: prev.site,
					b: site,
					start: e.contact
				});
			}
		}
		prev = {
			site,
			id: e.id,
			beat: e.beat
		};
	}
	const middle = sites.slice(1, -1).sort((a, b) => b.hits.length - a.hits.length)[0];
	for (const s of sites) s.grow = s.soilWet && (!compact || s === sites[0] || s === middle || s === sites.at(-1));
	return {
		sites,
		links: links.filter((l) => l.a.grow && l.b.grow)
	};
}
function petals(compact) {
	const geo = new T.PlaneGeometry(1, 1, compact ? 2 : 6, compact ? 4 : 10);
	const { position, uv } = geo.attributes;
	for (let i = 0; i < position.count; i++) {
		const u = uv.getX(i) * 2 - 1, w = uv.getY(i);
		const width = Math.pow(Math.max(2e-5, Math.sin(Math.PI * w)), .73) * (.68 + .5 * w);
		position.setXYZ(i, u * width, w, .28 * Math.sin(w * 4.1) + .14 * u * u * width);
	}
	return geo;
}
function garden(group, arrangement, compact, scale, solo, palette) {
	const { sites, links } = arrangement;
	if (!sites.length) return () => {};
	const herb = fxMaterial({
		side: T.DoubleSide,
		vertex: `varying vec2 q;
      varying vec3 dye,world;
      void main(){
        q=uv;dye=instanceColor;
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
		fragment: `varying vec2 q;
      varying vec3 dye,world;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float side=abs(q.x*2.-1.);
        float vein=exp(-side*36.);
        float rim=smoothstep(.83,1.,side);
        float fine=pow(max(0.,cos(q.y*48.-side*4.)),12.)*.12;
        float mixLight=.38+.51*abs(dot(n,normalize(vec3(.4,.8,-.4))));
        vec3 c=dye*(mixLight*(.59+.83*q.y)+.65*vein+fine+rim*.82);
        gl_FragColor=vec4(c+vec3(.17,.18,.06)*smoothstep(.76,1.,q.y),1.);
      }`
	});
	const plants = [];
	for (const s of sites) {
		const side = s.index % 2 ? -1 : 1;
		plants.push({
			...s,
			bend: solo ? 0 : side * .72
		});
		if (!solo && !compact && s.grow) for (let i = 1; i < Math.min(s.hits.length, 3); i++) plants.push({
			...s,
			start: s.hits[i],
			hits: s.hits.slice(i),
			seed: s.seed + i * 1249,
			bend: i === 1 ? -.82 * side : .42,
			secondary: i
		});
	}
	const flowerCount = plants.filter((s) => s.grow).length;
	function pool(name, geo, mat, capacity) {
		const mesh = new T.InstancedMesh(geo, mat, Math.max(1, capacity));
		mesh.name = name;
		mesh.count = 0;
		mesh.frustumCulled = false;
		mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
		group.add(mesh);
		return mesh;
	}
	const leaves = pool("Folded calyx and petals", petals(compact), herb, flowerCount * (compact ? 9 : 30));
	const stems = pool("Vine joints", new T.CylinderGeometry(.76, 1, 1, compact ? 4 : 7), new T.MeshBasicMaterial(), links.length * 12 + flowerCount * 5);
	const pollen = pool("Seed and pollen", new T.OctahedronGeometry(1), new T.MeshBasicMaterial({
		transparent: true,
		blending: T.AdditiveBlending,
		depthWrite: false
	}), plants.length + flowerCount * (compact ? 1 : 19));
	const pools = [
		leaves,
		stems,
		pollen
	];
	const dummy = new T.Object3D(), axis = new T.Vector3(0, 1, 0), dir = v(), tip = v(), base = v(), a = v(), b = v(), c = v();
	const tint = new T.Color(), gold = new T.Color("#ffbf43"), mint = new T.Color("#8dffab").lerp(palette[1], .38);
	const pine = new T.Color("#11825a").lerp(palette[0], .35), petal = new T.Color("#ff9c8b").lerp(palette[2], .18);
	const leafCount = compact ? 3 : 7, outer = compact ? 6 : 11, count = compact ? 6 : 18;
	for (const s of plants) {
		const random = lcg(s.seed);
		s.angle = random() * tau;
		s.height = (.55 + random() * .54) * scale * (s.secondary ? .72 : 1);
		s.outerTint = .17 + .19 * Math.sin(s.angle);
		s.leaves = Array.from({ length: leafCount }, (_, i) => ({
			tilt: 1.2 - .32 * Math.sin(i * 2.13),
			spin: s.angle + 2.39996 * i,
			length: .43 + .2 * Math.sin(i + s.angle),
			weight: .14 + .38 * i / leafCount
		}));
		s.petals = Array.from({ length: count }, (_, i) => s.angle + i * tau / (i >= outer ? 7 : outer));
		s.dust = Array.from({ length: compact ? 0 : 16 }, () => [
			random(),
			random() * tau,
			random()
		]);
	}
	function place(mesh, p, x, y, z, color) {
		dummy.position.copy(p);
		dummy.scale.set(x, y, z);
		dummy.updateMatrix();
		mesh.setMatrixAt(mesh.count, dummy.matrix);
		mesh.setColorAt(mesh.count++, color);
	}
	function stem(u, end, r, amount) {
		dir.subVectors(end, u);
		const len = dir.length();
		if (len < .001 || amount < .001) return;
		dummy.quaternion.setFromUnitVectors(axis, dir.normalize());
		place(stems, c.lerpVectors(u, end, .5), r, len, r, tint.copy(pine).lerp(mint, amount * .65));
	}
	function root(l, t) {
		const advance = fade(t - l.start, .025, .5), n = compact ? 5 : 12;
		if (!advance) return;
		a.copy(l.a.p);
		for (let i = 1; i <= n; i++) {
			const u = i / n * advance, w = Math.sin(u * Math.PI);
			b.lerpVectors(l.a.p, l.b.p, u);
			b.y += .13 * scale * w * (.8 + .4 * Math.sin(u * 11));
			b.z += .13 * scale * w * Math.sin(10 * u);
			stem(a, b, .016 * scale, advance);
			a.copy(b);
		}
	}
	function plant(s, t, wx, wz) {
		const age = t - s.start;
		if (age < 0) return;
		let recent = age, pulses = 0;
		for (const time of s.hits) if (time <= t) {
			recent = t - time;
			pulses++;
		}
		const pulse = 1 - fade(recent, 0, .37);
		const fadeOut = solo ? 1 - fade(t, 4.55, 5.46) : 1 - fade(recent, 1.3, 2.1);
		if (!fadeOut) return;
		dummy.quaternion.identity();
		const rad = (.046 + .082 * pulse) * scale * fadeOut;
		place(pollen, s.p, rad, rad * 1.34, rad, tint.copy(gold).multiplyScalar(1.7 + pulse * 3));
		if (!s.grow) return;
		const k = solo ? age * .69 : age;
		const g = fade(k, .07, .63) * fadeOut;
		if (g < .002) return;
		const r = scale * g, angle = s.angle;
		const lift = s.height * g * (1 + .04 * Math.min(pulses, 4));
		const lean = .13 * Math.sin(angle + t * 2.3) + .036 * clamp(wx, -6, 6);
		base.copy(s.p);
		for (let i = 1; i <= 4; i++) {
			const u = i * .25;
			tip.copy(s.p);
			tip.x += lift * (.145 * Math.sin(u * 5 + angle) * u + lean * u * u) + s.bend * g * fade(u, 0, .8);
			tip.z += lift * (.1 * Math.sin(angle + u * 3) * u + .028 * clamp(wz, -6, 6) * u * u) + (s.secondary === 2 ? .77 : 0) * g * u;
			tip.y += lift * u;
			stem(base, tip, .023 * r, g);
			base.copy(tip);
		}
		const open = fade(k, .29, .88), pale = fade(k, .42, .8);
		for (let i = 0; i < leafCount; i++) {
			const { tilt, spin, length, weight } = s.leaves[i];
			dummy.rotation.set(tilt + lean * .23, spin, 0, "YXZ");
			b.lerpVectors(s.p, tip, .03 + .36 * i / leafCount);
			place(leaves, b, .13 * r, length * r, .36 * r, tint.copy(pine).lerp(mint, weight));
		}
		for (let i = 0; i < count; i++) {
			const inner = i >= outer, spin = s.petals[i];
			dummy.rotation.set(.16 + open * (inner ? .73 : 1.21) + .05 * Math.cos(spin + t * 3), spin, 0, "YXZ");
			const w = r * (inner ? .74 : 1) * (.35 + open * .65);
			if (i === 0 || i === outer) tint.copy(mint).lerp(petal, pale * (inner ? .97 : s.outerTint)).multiplyScalar(.57 + .57 * open + .24 * pulse);
			place(leaves, tip, w * (compact ? .13 : .11), w * .39, w * .24, tint);
		}
		const heart = (.068 + .037 * open) * r;
		place(pollen, tip, heart, heart * 1.34, heart, tint.copy(gold).multiplyScalar(2.4 + 1.6 * open));
		for (let i = 0; !compact && i < 3; i++) {
			const u = (k - .97 - .085 * i) / 1.21;
			if (u <= 0 || u >= 1) continue;
			const spin = angle + u * 4 + i * tau / 3, rise = Math.sin(u * Math.PI);
			b.copy(tip);
			b.x += r * ((.35 + .47 * u) * Math.cos(spin) + .095 * wx * u);
			b.z += r * ((.35 + .32 * u) * Math.sin(spin) + .095 * wz * u);
			b.y = Math.max(.045, b.y + rise * .24 * r - u * u * lift);
			dummy.rotation.set(1.3 + Math.sin(spin), spin, 2.1 * u, "YXZ");
			place(leaves, b, .06 * r * rise, .21 * r * rise, .16 * r * rise, petal);
		}
		for (const [f, spin, phase] of s.dust) {
			const u = (k - .42 - phase * .42) / 1.31;
			if (u <= 0 || u >= 1) continue;
			const width = (.18 + .45 * f) * r * (.5 + u);
			b.copy(tip);
			b.x += width * Math.cos(spin + u * 3) + .08 * wx * u * r;
			b.z += width * Math.sin(spin + u * 3) + .08 * wz * u * r;
			b.y += r * (1.9 * u * (1 - u) + u * f * .56);
			const z = (.009 + .022 * f) * Math.sin(u * Math.PI) * r;
			place(pollen, b, z, z * 1.9, z, tint.copy(mint).lerp(gold, phase).multiplyScalar(2.1));
		}
	}
	let lastTime, lastX, lastZ;
	return (t, wx = 1, wz = 0) => {
		if (t === lastTime && wx === lastX && wz === lastZ) return;
		lastTime = t;
		lastX = wx;
		lastZ = wz;
		for (const m of pools) m.count = 0;
		for (const l of links) if (solo ? t < 5.4 : t - l.start < 1.6) root(l, t);
		for (const s of plants) plant(s, t, wx, wz);
		for (const m of pools) {
			m.visible = m.count > 0;
			if (!m.visible) continue;
			uploadPrefix(m.instanceMatrix, m.count);
			uploadPrefix(m.instanceColor, m.count);
		}
	};
}
function bloomSolo(group, r) {
	const grow = garden(group, growthSites([
		[-3.4, .15],
		[-1.85, -.91],
		[0, .32],
		[1.73, -.84],
		[3.25, .25]
	].map(([x, z], i) => ({
		id: i,
		beat: 0,
		defense: "hit",
		damage: 1,
		end: {
			x,
			z
		},
		contact: .16 + .37 * i,
		seed: r.seed + 613 * i
	})), r.soil ?? "meadow", r.lod >= 2), r.lod >= 2, 2.04, true, r.colors.map((c) => new T.Color(c)));
	return (t, wx, wz) => grow(t / r.duration * 5.55, wx, wz);
}
//#endregion
//#region src/effects/classic/runtime.js
const rows = [[`dust splash ripple steps shards leaves sparks motes quake trail wind wave waterfall mist burst rain snow
  smoke vortex bolt beam rainbow aurora meteor projectile eclipse stars crack fireflies web fountain flame flag
  crystals slash aura runes orb vines implosion nova shield laser wall heal portal`, {}]];
const set = (kinds, fields) => rows.push([kinds, fields]);
set("dust steps splash ripple smoke rain snow mist wind leaves motes fireflies waterfall fountain wave flame sparks burst shards stars", { basic: particles });
set("vortex", {
	basic: vortex,
	detailed: inferno
});
set("flame smoke burst dust sparks mist", { detailed: combustion });
set("splash ripple rain snow waterfall fountain wave", { detailed: hydro });
set("bolt portal laser beam orb", { detailed: storm });
set("portal", { detailedWhen: (config) => config.realm });
set("splash ripple fountain wave waterfall", { wetLens });
set("meteor wind steps vortex flame shield", { upgrade: updatedRecipe });
const reactions = /* @__PURE__ */ new Map([
	["cuts", cutsSolo],
	["freeze", frostSolo],
	["conduct", conductionSolo],
	["dissolve", dissolveSolo],
	["drain", drainSolo],
	["bloom", bloomSolo]
]);
set("nova wave ripple motes trail vines", { upgrade: (r) => r.mod || r.subject === "cloud" ? null : reactions.get(r.surfaceResponse) });
set("steps", { loopRestart: true });
set("dust", { camera: { rig: "dust" } });
set("splash ripple", { camera: { rig: "surface" } });
set("steps", { camera: { rig: "trail" } });
set("shards crystals", { camera: { rig: "crystal" } });
set("leaves wind flag", { camera: { rig: "wind" } });
set("sparks motes stars fireflies", { camera: { rig: "particles" } });
set("quake crack", { camera: { rig: "ground" } });
set("trail slash", { camera: { rig: "edge" } });
set("wave", { camera: { rig: "sea" } });
set("waterfall", { camera: { rig: "cascade" } });
set("mist rain snow", { camera: { rig: "weather" } });
set("burst nova", { camera: { rig: "blast" } });
set("smoke", { camera: { rig: "smoke" } });
set("vortex", { camera: { rig: "vortex" } });
set("bolt beam laser", { camera: { rig: "beam" } });
set("rainbow aurora eclipse", { camera: { rig: "sky" } });
set("meteor", { camera: { rig: "meteor" } });
set("projectile", { camera: { rig: "flight" } });
set("web shield wall", { camera: { rig: "field" } });
set("fountain", { camera: { rig: "jet" } });
set("flame", { camera: { rig: "flame" } });
set("aura heal", { camera: { rig: "aura" } });
set("runes", { camera: { rig: "sigil" } });
set("orb implosion", { camera: { rig: "orbit" } });
set("vines", { camera: { rig: "growth" } });
set("portal", { camera: { rig: "portal" } });
set("waterfall meteor", { camera: { slope: -1 } });
set("fountain smoke", { camera: { slope: 1 } });
set("trail", { camera: { centre: -.79 } });
set("meteor", { camera: { move: meteorMove } });
set("projectile", { camera: {
	follow: arrowAnchor,
	anchor: "Flight anchor"
} });
set("shield rain snow motes smoke mist wave", { camera: { calm: true } });
set("smoke vortex flame burst mist dust rain snow wind leaves steps fountain waterfall splash ripple wave", { flat: drawNature });
set("portal", {
	flat: portalFlat,
	covers: ["runes"]
});
set("flame meteor", { look: {
	hot: true,
	fiery: true
} });
set("burst", { look: {
	fiery: true,
	light: 19
} });
set("bolt", { look: { light: 16 } });
set("portal orb", { look: { light: 12 } });
set("smoke dust leaves rain snow splash mist wind motes ripple shards waterfall steps wave vortex", { look: { light: 1.8 } });
set("vortex", { look: { glow: 8.1 } });
set("steps", { look: { close: true } });
const plain = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
function merge(a, b) {
	const out = { ...a };
	for (const [k, v] of Object.entries(b)) out[k] = plain(v) && plain(a[k]) ? {
		...a[k],
		...v
	} : v;
	return out;
}
const table = /* @__PURE__ */ new Map();
for (const [kinds, fields] of rows) for (const kind of kinds.trim().split(/\s+/)) table.set(kind, merge(table.get(kind) ?? { kind }, fields));
const layers = [{
	key: "transport",
	build: transport
}, {
	key: "volume",
	build: atmosphere,
	main: true,
	supports: supportsAtmosphere
}];
var runtime_default = definePackRuntime({
	key: "classic",
	kinds: [...table.values()].map(defineRuntime),
	layers,
	fallback: defineRuntime({
		kind: "*",
		basic: magic
	})
});
//#endregion
export { runtime_default as default };
