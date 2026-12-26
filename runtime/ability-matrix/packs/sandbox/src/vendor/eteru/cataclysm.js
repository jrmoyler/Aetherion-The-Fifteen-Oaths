/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { n as cataclysmClock } from "./catalog2.js";
import { n as instancedFromOwned } from "./instanced.js";
import { t as impactBodies } from "./impactBodies.js";
import { i as seededVolume, t as contactVolume } from "./spatial.js";
import { t as framePoints } from "./framePoints.js";
import * as T from "three";
//#region src/effects/collections/cataclysmShapes.js
function sealSurface(batch) {
	return batch("Seals", 3, 92, `
    vec3 n=normalize(aFinish.xyz);
    vec3 x=normalize(cross(abs(n.y)>.96?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
    vec3 y=cross(n,x);
    vec2 p=rot(aParam.w)*position.xy*aStart.w;
    mv=modelViewMatrix*vec4(aStart.xyz+x*p.x+y*p.y,1.);
  `, `
    float r=length(q);
    if(r>1.) discard;
    float a=atan(q.y,q.x+.00001);
    float d=r-.825;
    if(modeX<.5){
      float point=.52+.48*cos(floor(a*8./tau+.5)*3.14159);
      float y=abs(fract(a*8./tau+.5)-.5);
      float graphic=step(abs(r-.74),.033)+step(.68,r)*step(r,.93-y*.61)*point;
      graphic+=step(abs(r-.55),.014)+step(abs(d),.008);
      if(s>1.5)graphic=step(.3,r)*step(r,.92-.64*y);
      col=mix(midX,lightX,step(.753,r));
      alpha=.84*graphic*step(r,.95);
    }else if(modeX<1.5){
      vec2 paint=rot(5.*r-t*.63)*q;
      float grain=fb(paint*6.8+vec2(startX,-t*.47));
      float brush=.78+.22*sin(a*3.+t*.84);
      float stroke=ink(d+(grain-.48)*.17*brush,.062*brush);
      float trace=ink(d+.131+(grain-.52)*.11,.018*brush);
      float edge=ink(d+.215-.068*sin(a*4.-1.4*t),.013);
      col=mix(midX,lightX,smoothstep(.71,.91,r))*(.77+.36*grain);
      alpha=stroke+.76*trace+edge*.79;
      if(s>1.5)alpha=pow(max(0.,1.-r),2.);
    }else{
    float k=styleX.y;
    if(s<.5){
      float count=10.+2.*mod(affinityX,4.);
      float phi=fract(a*count/tau+.5)-.5;
      float theta=(abs(phi)-.5)*tau/count;
      float teeth=step(.24,fract(a*count*3./tau));
      float radial=r*cos(theta);
      float seg=ink(d,.004)+ink(r-.781,.003)+ink(r-.708,.0025);
      seg+=ink(radial-.76,.003)+ink(radial-.49,.003);
      seg+=teeth*ink(r-.799,.006);
      float ring=ink(length(vec2(phi*.31,r-.643))-.048,.0035);
      float ray=ink(phi*.25,.003)*(step(.54,r)-step(.725,r));
      float mark=ink(abs(phi)*.33+abs(r-.635)-.091,.004);
      float center=ink(r-.28,.004)+ink(r*cos((abs(fract(a*3./tau+.5)-.5))*tau/3.)-.226,.003)*step(r,.5);
      float light=.92*seg+.74*mark+.56*ring+.71*ray+.67*center;
      float veil=halo(d,11.)+halo(r-.635,12.)*.64;
      col=midX*(.62+veil)+lightX*light*1.56;
      alpha=.11*veil+.74*light;
    }else if(s<1.5){
      float u=fb(rot(r*1.13-t*.43)*q*6.+t*.41);
      float f=fb(q*21.+u*1.83);
      d+=fluxX*(u-.5)*.084;
      float stripe=halo(d,77.)+.39*halo(d+(f-.5)*.073,48.);
      float foam=sat(.49+1.4*(f-.47))*halo(d,10.);
      #if CALDERA_DETAIL
        float shear=n2(q*58.+f*1.77+vec2(.73*t,u));
        float curl=d+.064+.086*(f-.5)+.011*(shear-.5);
        float echo=ink(curl,.0035)+.25*halo(curl,38.);
        stripe+=echo*(.23+.46*shear);
        foam*=.6+.77*shear;
      #endif
      col=midX*(.89+foam)+lightX*stripe*1.8;
      alpha=(.19*foam+stripe*.95+.11*max(0.,-d))*smoothstep(.0,.45,r);
    }else if(s<2.5){
      float n=fb(q*8.+startX);
      float f=fb(q*29.+n);
      float v=sin(a*11.+3.7*n+f*1.38);
      float cut=halo(v,24.)+halo(sin(a*23.+6.2*f),64.)*.32;
      float rift=halo(d+.17*(f-.5),54.)+.43*halo(d+.08+n*.22,67.);
      col=darkX*.46+midX*1.49*(cut+rift)+lightX*1.4*cut;
      alpha=(.28*n+cut+rift)*(1.-smoothstep(.67,.99,r));
    }else{
      float w=fb(q*4.2-t*.31);
      float glint=exp(-r*r*5.);
      col=mix(midX,lightX,glint*.64);
      alpha=glint*(.62+.44*w);
    }
    }
    alpha*=1.-smoothstep(.9,1.,r);
  `);
}
function createShapes(batch) {
	return {
		glyphs: sealSurface(batch),
		globe: batch("Cores", 5, 42, `
    mv.xy+=unit*position.xy*aStart.w*1.44;
    uvX*=1.44;
    localX=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z)/max(.001,unit);
  `, `
    float r=length(q);
    if(r>1.44)discard;
    float z=sqrt(max(0.,1.-r*r));
    vec2 p=rot(.36*t+styleX.w)*q;
    float c=fb(p*3.+vec2(startX-t*.3,z*1.47+localX.x));
    float l=fb(10.*p+vec2(z*2.7,c*1.67)-t*.41);
    float d=r-1.+.11*(c-.5)*fluxX;
    float edge=halo(d,21.);
    float zone=1.-smoothstep(-.03,.026,d);
    float white=halo(d+.062*(l-.47),71.);
    #if CALDERA_DETAIL
      vec2 uv=rot(t*.18+1.47*z)*p;
      float mist=n2(uv*16.+vec2(c*3.1,l*2.7));
      float lace=d+.04*(l-.47)+.095*(mist-.28);
      white+=.57*ink(lace,.0047)+.42*halo(lace,39.);
      edge*=.73+.52*mist;
    #endif
    vec2 f=rot(z*3.1+2.*c-t*.7)*p;
    float g=fb(f*9.+vec2(1.6*l,t*.85));
    float threads=halo(g+.46*c-.68,32.);
    vec3 coat=midX*.89*edge+lightX*(.66*white+.63*threads*edge);
    if(s<.5){
      col=darkX*.4+midX*(.43+.64*c+.67*g*g)+lightX*(2.71*exp(-r*4.7)+.75*threads)*z;
    }else if(s<1.5){
      vec3 n=normalize(vec3(q,z)+vec3(l,c,g)*.26-.13);
      float diffuse=max(0.,dot(n,normalize(vec3(-.72,.42,.3))));
      float fissure=halo(l+.36*c-.67,98.)+.33*halo(c-.53,61.);
      col=vec3(.11,.097,.083)*(.18+.82*diffuse)*(.41+g)+darkX*.08;
      col+=((1.05+styleX.y)*midX+(.15+.54*styleX.y)*lightX)*fissure;
      coat*=.65;
    }else{
      float ripples=halo(sin(27.*r+12.*c+t),4.);
      col=darkX*.031+midX*(.17*ripples*edge);
      coat+=midX*.47*halo(d,6.);
    }
    alpha=zone+sat(edge*1.5+white)*(1.-smoothstep(1.,1.41,r));
    col+=coat;
    if(modeX<.5){
      float sky=dot(vec3(p,z),vec3(-.64,.72,.24));
      vec3 cel=mix(darkX*.29,midX,step(-.16,sky));
      cel=mix(cel,lightX,step(.66,sky));
      if(s>1.5)cel=mix(darkX*.18,midX*.47,step(.6,sky));
      col=mix(cel,vec3(.006,.007,.013),step(.931,r));
      col=mix(col,lightX,step(.994,r));
      alpha=1.-smoothstep(1.02,1.04,r);
    }else if(modeX<1.5){
      float angle=atan(p.y,p.x+.0001)+r*2.7;
      float brush=sin(angle*4.+c*4.+l*.87);
      float hull=r-1.+.084*(l-.59)+.08*brush;
      float light=.48+.68*dot(vec3(p,z),vec3(-.64,.51,.2))+.18*brush;
      col=mix(darkX*.47,midX,sat(light));
      if(s>1.5)col*=.24;
      col+=lightX*(.79*ink(hull,.032)+.47*ink(brush+.13,.103));
      col+=midX*.76*ink(hull+.11,.026);
      alpha=1.-smoothstep(-.01,.04,hull);
    }else if(modeX<2.5){
      float fine=fb(p*35.+c*2.+l*.81);
      float crag=fb(p*63.+vec2(l,c)+fine*.83);
      vec3 n=normalize(vec3(q,z)+vec3(fine,crag,c)*.32-.16);
      float daylight=sat(dot(n,normalize(vec3(-.68,.7,.34))));
      vec3 soot=mix(vec3(.016,.017,.021),darkX*.39+vec3(.137,.136,.128),daylight);
      vec3 stone=soot*(.12+1.23*crag+fine*.71);
      col=col*(s<.5?.71:.46)+stone*zone*(s>1.5?.15:1.);
      alpha=max(zone,alpha*.83);
    }
  `, { blend: false }),
		flash: batch("Light crowns", 10, 144, `
    mv.xy+=unit*position.xy*aStart.w;
  `, `
    float r=length(q);
    float core=exp(-31.*r*r);
    float veil=exp(-r*3.6)*(1.-smoothstep(.75,1.,r));
    float streak=styleX.w*exp(-abs(q.y)*121.-abs(q.x)*4.7);
    col=mix(midX,lightX,sat(core+streak))*(.36+1.86*core+1.92*streak);
    alpha=.42*veil+.67*core+streak;
    #if CALDERA_DETAIL
      if(s<3.&&modeX>1.5){
        vec2 axis=q/max(.001,r);
        float corona=n2(axis*13.+startX);
        float glint=pow(corona,5.)*veil;
        col+=lightX*glint*.81;alpha+=.67*glint;
      }
    #endif
    if(s>3.){
      float a=fb(q*3.7+startX-vec2(.18*t,t*.76));
      float b=fb(q*8.+a*1.6-vec2(.24*t,.16*t));
      col=mix(vec3(.062,.065,.067),midX*.39,sat(a+b-.36));
      alpha=smoothstep(.27,.94,a+.44*b)*(1.-smoothstep(.16,1.04,r));
    }
    if(modeX<.5){
      float spikes=length(q)*.91+sqrt(abs(q.x*q.y))*3.6;
      alpha=step(spikes,.63);
      col=mix(lightX,midX,step(.42,spikes));
    }else if(modeX<1.5)alpha*=.76;
    else if(modeX<2.5&&s<3.)alpha*=.48;
  `, { noise: true })
	};
}
//#endregion
//#region src/effects/collections/cataclysmRays.js
function seedRain({ random, peak, height }, start, finish, param, hints) {
	for (let j = 0; j < start.length; j += 4) {
		start[j] = random();
		start[j + 1] = random();
		start[j + 2] = random();
		finish[j] = random();
		finish[j + 1] = random();
		finish[j + 2] = random();
		start[j + 3] = random() * .98 + .018;
		finish[j + 3] = random() ** 3;
		param[j] = param[j + 1] = param[j + 2] = 1;
		hints[j] = peak;
		hints[j + 1] = height;
	}
}
function createRays(batch, { quality, lod, cut, density, rain }) {
	const beams = batch("Tory energii", 7, 172, `
    vec3 a=aStart.xyz,b=aFinish.xyz;
    vec3 c=.5*(a+b)+aHint.xyz;
    float f=uv.x,k=aParam.x;
    vec3 pos=mix(mix(a,c,f),mix(c,b,f),f);
    vec3 v=mat3(modelViewMatrix)*mix(c-a,b-c,f);
    vec2 side=normalize(vec2(-v.y,v.x)+vec2(.0001));
    float size=aStart.w;
    float pulse=max(0.,sin(f*3.14159265));
    float N=t*3.82+aParam.w;
    float amp=fluxX*size*pulse;
    float n=sin(f*13.+N)+.6*sin(f*24.-N*1.63)+.25*sin(f*41.+2.4*N);
    float curve=amp*n*(k<.5?.24:k>2.5?.54:0.);
    if(k>2.5&&k<3.5)curve+=amp*1.32*sin(f*9.+N);
    if(k>3.5)curve=0.;
    mv=modelViewMatrix*vec4(pos,1.);
    mv.xy+=unit*side*(size*position.y+curve);
    uvX.x=f;
    localX=vec3(length(b-a),size,aHint.w);
  `, `
    float f=q.x,d=abs(q.y),phi=styleX.w;
    float weight=styleX.y;
    float cap=smoothstep(.0,.06,f)*(1.-smoothstep(.93,1.,f));
    if(s<.5){
      float g=fb(vec2(f*5.-3.2*t,d*3.7)+phi);
      float y=q.y+.33*(g-.5)*fluxX;
      float w=fb(vec2(9.*f-t*6.,q.y*11.)+g*1.7);
      float plume=halo(y,4.2)*pow(g+.36,3.);
      float stripe=halo(y,22.);
      float tendril=halo(y-.31*sin(f*16.-t*4.+g*2.7),39.);
      float cloud=.29*halo(d,2.13)*w*w;
      if(modeX>1.5&&modeX<2.5){
        tendril*=.18;
        stripe*=.61;
        plume=halo(y,2.46)*pow(w+.31,3.);
      }
      float core=stripe+.69*tendril+cloud;
      #if CALDERA_DETAIL
        if(modeX>1.5){
          float fiber=n2(vec2(f*23.-t*5.,q.y*17.+phi)+w);
          float edge=y+.53*(g-.48)-.22*sin(f*15.+phi-t*3.2);
          float twist=ink(edge,.016)*(.38+.78*fiber);
          float filigree=halo(edge+.085*(fiber-.5),31.);
          plume*=.72+.57*fiber;
          core+=.33*twist+.34*filigree;
        }
      #endif
      if(modeX<1.5){
        float panel=.18+.085*sin(f*12.-t*9.+phi)+.045*sin(f*37.+t*9.);
        cloud=ink(y+.25*sin(12.*f+t*4.),.023);
        core=ink(y,panel)+.6*cloud;plume=ink(y,panel+.11);
      }
      alpha=cap*(core+.72*plume+.08*cloud);
      col=midX*(.69+plume)+lightX*core*2.33;
    }else if(s<2.5){
      bool blade=s>1.5;
      float boundary=blade?mix(.09,.194,smoothstep(.74,.77,f)):.94;
      boundary*=smoothstep(.0,blade?.118:.57,f);
      if(blade){
        boundary+=.71*max(0.,1.-abs(f-.795)*27.);
        boundary-=.126*smoothstep(.814,.86,f);
        boundary+=.097*max(0.,1.-abs(f-.966)*29.);
      }else{
        boundary*=1.-.33*f;
        boundary*=1.-smoothstep(.94,1.,f);
      }
      if(modeX<.5)boundary*=1.+.16*step(.6,f);
      float grad=fb(vec2(f*5.7,q.y*2.7)+phi);
      float ridge=blade?.0:.26*sin(phi)*boundary;
      float outline=ink(d-boundary,.018);
      float bevel=1.-smoothstep(-.012,.012+min(.18,fwidth(q.y)),q.y-ridge);
      float sharp=halo(q.y-ridge,22.);
      float split=halo(grad-.47,39.);
      float light=bevel*.34+.21*sharp+.37*split;
      col=mix(darkX*.92,midX*1.14,light)+lightX*(.83*outline+.38*sharp+.67*pow(grad,7.));
      if(blade)col+=midX*.35+lightX*.26*bevel;
      #if CALDERA_DETAIL
        if(modeX>1.5){
          float grain=n2(vec2(f*(blade?18.:38.),q.y*(blade?47.:21.))+phi);
          float spark=halo(grad-.62+grain*.14,35.);
          col*=.81+.34*grain;
          col+=lightX*(blade?sharp*.5:.19*spark);
        }
      #endif
      if(modeX<.5)col=mix(midX*.29,lightX,step(d,boundary*.46));
      float aa=clamp(.56*fwidth(d-boundary),.014,.18);
      alpha=1.-smoothstep(boundary-aa,boundary+aa,d);
    }else if(s<3.5){
      float filament=halo(q.y,8.82);
      #if CALDERA_DETAIL
        float fork=.28*sin(23.*f+phi+t*2.)*sin(f*3.14159);
        filament+=.38*ink(q.y+fork,.023)*n2(vec2(f*22.-t*3.,phi));
      #endif
      col=midX*1.1+lightX*filament*3.86;
      alpha=(filament*1.7+.23*halo(d,3.8))*cap;
    }else{
      float w=pow(max(0.,sin(3.141593*f)),.58);
      float g=fb(vec2(f*3.-t*2.,q.y*6.)+phi);
      float edge=modeX<1.5?.036:.27;
      float v=.29+.43*g;
      float crest=halo(q.y-v*w,21.);
      col=midX*(.68+g)+lightX*(.66*crest+1.65*halo(d,6.));
      alpha=cap*(1.-smoothstep(w*v-edge,w*v+edge,d))*(.36+g);
    }
    if(modeX<.5&&(s<.5||s>2.5)){
      float shape=sin(f*3.141593)*.52+step(.71,f)*.24;
      float radius=abs(q.y-.16*sign(sin(21.*f+phi)));
      vec3 cel=mix(lightX,midX,step(shape*.47,radius));
      col=mix(cel,vec3(.014,.007,.023),step(shape,radius));
      alpha=1.-smoothstep(shape+.103,shape+.12,radius);
    }
    alpha*=1.-smoothstep(.81,1.,d);
  `, {
		parts: (quality === 2 ? [
			74,
			54,
			34,
			21
		] : [
			48,
			38,
			27,
			17
		])[lod],
		blend: !cut
	});
	batch("Shard rain", 11, Math.max(78, Math.floor(density * (cut ? 180 : quality === 2 ? 1670 : quality === 1 ? 830 : 440))), `
    float age=phaseX,peak=aHint.x;
    float delay=aStart.w*.092;
    float a=aStart.x*6.2831853;
    float speed=aStart.y;
    float vertical=aStart.z;
    float fall=max(.0,age-peak-delay);
    float flight=sat(fall/(.213+.19*speed));
    float gather=1.-smoothstep(.0,peak+.04,age+delay*.35);
    float arc=a+gather*(1.9+3.1*speed)+flight*.46;
    float spread=(1.-exp(-4.3*flight))*(.69+4.21*speed);
    float radius=gather*(1.23+4.2*speed)+spread;
    radius+=aFinish.w*(1.-flight)*(.83+1.1*(1.-gather));
    float h=aHint.y*(1.-flight)*(1.-gather)+gather*(.23+vertical*5.8)+flight*(1.-flight)*(1.+16.*vertical*vertical);
    h+=(1.-flight)*(1.-gather)*(vertical-.18)*aFinish.w*3.;
    if(affinityX==3.)h+=.88*sin(arc*2.1)*flight;
    if(affinityX==8.)arc+=.84*sin(4.*age)*flight;
    if(affinityX==10.)h+=2.2*flight;
    vec3 p=vec3(cos(arc)*radius,max(.045,h),sin(arc)*radius*.68);
    vec3 d=vec3(cos(arc),(.5-flight)*vertical*3.4,sin(arc));
    if(flight<.0001)d=vec3(-sin(arc)*radius-cos(arc),.41-vertical,cos(arc)*radius-sin(arc));
    p.xz+=windX*.055*(gather+flight);
    mv=modelViewMatrix*vec4(p,1.);
    vec2 x=normalize((mat3(modelViewMatrix)*d).xy+.0001);
    float scale=.0035+.009*aFinish.y*aFinish.y;
    float trail=(.48+gather*1.7+(1.-flight)*4.2);
    if(modeX<.5){scale*=4.68;trail*=.87;}
    if(modeX>.5&&modeX<1.5)trail*=2.6;
    if(modeX>1.5&&modeX<2.5)trail*=.55;
    mv.xy+=scale*unit*(x*position.x*trail+vec2(-x.y,x.x)*position.y);
    styleX.z=(1.-smoothstep(.22,1.,flight))*(.38+.66*aFinish.z)*(.72+.28*sin(t*9.1+a*59.));
    localX=vec3(aFinish.xyz);
  `, `
    float r=dot(q,q);
    float core=modeX<.5?step(abs(q.x)+abs(q.y),.8):exp(-4.*r);
    col=mix(midX,lightX,localX.y)*(.74+1.65*core);
    alpha=core;
  `, {
		noise: false,
		initialize: seedRain.bind(null, rain)
	});
	return { beams };
}
//#endregion
//#region src/effects/collections/cataclysmBatch.js
function createBatches(group, params, none, { fine, quality, lod, cut, density, rain }) {
	const base = `
    #define CALDERA_DETAIL ${fine ? 1 : 0}
    uniform vec3 darkX,midX,lightX;
    uniform vec2 windX;
    uniform float clockX,phaseX,startX,vitalX,fluxX,modeX,affinityX;
    const float tau=6.28318530718;
    varying vec2 uvX;
    varying vec4 styleX;
    varying vec3 localX;
  `;
	const field = `
    uniform sampler2D noiseX;
    float n2(vec2 p){
      vec2 f=fract(p);
      return texture2D(noiseX,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float fb(vec2 p){
      mat2 m=mat2(1.71,1.27,-1.27,1.71);
      float v=n2(p);p=m*p+.84;
      #if CALDERA_DETAIL
        v=.56*v+.27*n2(p);p=m*p+.74;
        return v+.17*n2(p);
      #else
        return .67*v+.33*n2(p);
      #endif
    }
    float halo(float d,float v){return exp(-abs(d)*v);}
    float ink(float d,float w){
      float a=clamp(.65*fwidth(d),.00065,.036);
      return 1.-smoothstep(w-a,w+a,abs(d));
    }
  `;
	const pools = [];
	function batch(label, order, capacity, vert, frag, { blend = true, parts = 1, extra = "", noise = true, initialize } = {}) {
		const g = instancedFromOwned(new T.PlaneGeometry(2, 2, parts, 1));
		const attrs = [
			"aStart",
			"aFinish",
			"aParam",
			"aHint"
		].map((name) => {
			const a = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
			a.setUsage(T.DynamicDrawUsage);
			g.setAttribute(name, a);
			return a;
		});
		g.instanceCount = 0;
		const m = fxMaterial({
			uniforms: params,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			blending: blend ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat", "rot"],
			vertex: base + `
        attribute vec4 aStart,aFinish,aParam,aHint;
        ${extra}
        void main(){
          styleX=aParam;
          uvX=position.xy;localX=vec3(0.);
          float t=clockX;
          vec4 mv=modelViewMatrix*vec4(aStart.xyz,1.);
          float unit=length(modelViewMatrix[0].xyz);
          ${vert}
          gl_Position=projectionMatrix*mv;
        }`,
			fragment: base + (noise ? field : "") + `
        void main(){
          vec2 q=uvX;
          float t=clockX,s=styleX.x;
          vec3 col=midX;
          float alpha=1.;
          ${frag}
          alpha*=styleX.z*vitalX;
          if(alpha<.0014)discard;
          if(modeX<.5){
            alpha=floor(alpha*5.+.68)*.2;
            col=floor(min(col,vec3(1.25))*5.+.32)/5.;
          }else if(modeX<1.5)col=min(col*1.12,vec3(1.46));
          gl_FragColor=vec4(clamp(col,vec3(0.),vec3(8.)),sat(alpha));
        }`
		});
		const obj = new T.Mesh(g, m);
		obj.name = "VFX · " + label;
		obj.frustumCulled = false;
		obj.renderOrder = order;
		group.add(obj);
		const [start, finish, param, hints] = attrs.map((a) => a.array);
		const b = {
			n: 0,
			finish() {
				obj.visible = this.n > 0;
				g.instanceCount = this.n;
				if (!this.n) return;
				for (const a of attrs) {
					a.clearUpdateRanges();
					a.addUpdateRange(0, this.n * 4);
					a.needsUpdate = true;
				}
			},
			write(p, v, width, k, phase, amp, angle = 0, aux = 0, hint = none, last = 0) {
				if (width < .001 || amp < .002 || this.n >= capacity) return;
				const i = 4 * this.n++;
				start[i] = p[0];
				start[i + 1] = p[1];
				start[i + 2] = p[2];
				start[i + 3] = width;
				finish[i] = v[0];
				finish[i + 1] = v[1];
				finish[i + 2] = v[2];
				finish[i + 3] = aux;
				param[i] = k;
				param[i + 1] = phase;
				param[i + 2] = amp;
				param[i + 3] = angle;
				hints[i] = hint[0];
				hints[i + 1] = hint[1];
				hints[i + 2] = hint[2];
				hints[i + 3] = last;
			}
		};
		if (initialize) {
			initialize(start, finish, param, hints);
			b.n = capacity;
			b.finish();
		} else pools.push(b);
		return b;
	}
	const shapes = createShapes(batch);
	const rays = createRays(batch, {
		quality,
		lod,
		cut,
		density,
		rain
	});
	return {
		pools,
		...shapes,
		...rays
	};
}
//#endregion
//#region src/effects/collections/cataclysmCelestial.js
const { sin: sin$2, cos: cos$2, max, floor: floor$1, PI: PI$2 } = Math, tau$2 = 2 * PI$2;
function collision({ flavor, ease, out, pulse, mix, shards, flare, rays, shock, impact, burst, bodies }) {
	return (p, t, w, hit) => {
		bodies.moons(p, t, hit);
		const c = [
			0,
			2.6,
			0
		], age = p - hit;
		flare(c, 2.67, pulse(p, hit, .024) * 1.5, 1);
		if (age > 0) for (let i = 0; i < 20; i++) {
			const a = i * 2.4, s = shards[i], d = out(age / .23) * (.55 + 3.26 * s[0]);
			const point = [
				(s[1] - .5) * d * .74,
				2.6 + cos$2(a) * d,
				sin$2(a) * d
			];
			rays(mix(c, point, .58), point, .027 + .11 * s[2], 1 - ease(age / .18), flavor === 2 ? 3 : 1, a);
		}
		burst(c, (p - hit) / .39, 1.36, 37);
		impact(c, (p - hit) / .43, 1.6);
		shock(c, (p - hit) / .29, 4.6, .41, [
			.18,
			.71,
			.67
		]);
	};
}
function throne({ out, origin, polar, mix, dir, flare, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		for (let i = 0; i < 5; i++) {
			const a = w(i * .046, .76 - i * .041);
			const h = 5.81 - i * .83;
			const s = (3.91 - i * .49) * out((p - i * .046) * 4.6);
			glyph([
				0,
				h,
				0
			], [
				.1 * sin$2(t + i),
				1,
				.13
			], s, a, dir * t * (i % 2 ? .6 : -.6));
			if (i > 0) rays([
				0,
				h,
				0
			], [
				0,
				h + .89,
				0
			], .37, a);
			for (let j = 0; j < 3; j++) flare(polar(t * .6 + j * tau$2 / 3 + i * .42, s * .833, h), .74, a, .38);
		}
		const top = [
			0,
			5.87,
			0
		];
		rays(top, mix(top, origin, out((p - .27) / .27)), 1.17, w(.27, .83), 0, t);
		flare([
			0,
			5.72,
			0
		], 2.42, w(.13, .74), .66);
		impact(origin, (p - hit) / .46, 1.68);
		burst(origin, (p - hit) / .41, 1.2);
	};
}
function rain({ flavor, ease, fine, origin, shift, mix, shards, flow, dir, rays, impact, burst, bodies }) {
	return (p, t, w, hit) => {
		bodies.begin(t, p);
		const num = floor$1(flow * 21);
		for (let i = 0; i < num; i++) {
			const s = shards[i], x = (p - .39 * s[0] - .01) / .279;
			if (x < 0) continue;
			const q = [
				(s[1] - .5) * 8.71,
				.075,
				(s[2] - .5) * 5.7
			];
			const size = .115 + .256 * s[3];
			if (x < 1) {
				const head = bodies.fall(i, x, s, q, dir);
				bodies.stone(head, size, t, i);
				const tail = bodies.fall(i, max(0, x - .34), s, q, dir);
				rays(head, tail, size * (flavor === 6 ? 1.39 : 1.06), .79, flavor === 2 ? 3 : 0, i, [
					.26 * sin$2(i),
					.18 * cos$2(t + i),
					.29
				]);
				if (fine) rays(head, shift(tail, .38 * sin$2(i), -.29, .25 * cos$2(i)), size * .27, .55, 0, i + 3);
			}
			impact(q, (x - 1) * 1.6, size * 1.88);
		}
		const x = ease((p - .35) / .32), a = [
			-2.67 * dir,
			6.55,
			-.86
		], b = mix(a, origin, x);
		bodies.stone(b, .93 * w(.32, .71), t, 11);
		rays(a, b, .53, w(.35, .69), 0, 2, [
			.24,
			.59,
			-.57
		]);
		impact(origin, (p - hit) / .33, 1.87);
		burst(origin, (p - hit) / .32, 1.23);
	};
}
function arsenal({ sat, ease, origin, polar, shift, dir, flare, rays, impact, burst }) {
	return (p, t, w, hit) => {
		for (let j = 0; j < 15; j++) {
			const a = tau$2 * j / 15, b = .27 + j * .014;
			const h = (1 - sat((p - b) / .124) ** 2) * (3.66 + .48 * cos$2(3 * a));
			const base = polar(a + .85 * dir * (1 - ease(p / .4)), 2.81, .048, .73);
			const sword = shift(base, 0, h, 0);
			rays(sword, shift(sword, .43 * cos$2(a), 1.87, .43 * sin$2(a)), .63, w(.009 * j, .83), 2, a);
			flare(sword, .65, w(.036, .63), .14);
			impact(base, (p - b - .124) / .23, .56);
		}
		const s = [
			0,
			4.35 * (1 - sat((p - .46) / .18) ** 2),
			0
		];
		rays(s, shift(s, 0, 4.35, 0), 1.32, w(.36, .86), 2);
		rays(s, [
			0,
			6.17,
			0
		], .59, w(.38, .69));
		impact(origin, (p - hit) / .36, 1.64);
		burst(origin, (p - hit) / .31);
	};
}
function hunger({ ease, pulse, front, shift, shards, dir, sphere, flare, rays, disc, shock, burst }) {
	return (p, t, w, hit) => {
		const c = [
			0,
			2.8,
			0
		], v = w(0, .68);
		const size = (.32 + 1.24 * ease(p / .39)) * (1 - ease((p - .52) / .13));
		sphere(c, size, 1, 2);
		for (let i = 0; i < 4; i++) disc(c, [
			.18,
			.88,
			.27 + i * .09
		], size * (1.64 + i * .41), v * .72, 1, t * .87 + i);
		for (let i = 0; i < 26; i++) {
			const s = shards[i], a = t * dir * (.36 + s[1] * .83) + i * 2.399;
			const u = 1 - ease((p - .15 * s[3]) / (.64 - .15 * s[3]));
			const rad = (2.51 + 2.48 * s[1]) * u;
			const start = shift(c, rad * cos$2(a), u * (s[2] - .5) * 4, rad * .51 * sin$2(a));
			rays(start, shift(start, .44 * sin$2(a), .69 * u, .41 * cos$2(a)), .217 * u, v, 1, a);
			if (i % 3 === 0) rays(start, c, .21, v, 4, a, [
				sin$2(a),
				1.26 * s[2],
				cos$2(a)
			]);
		}
		flare(c, 3.54, pulse(p, .65, .061) * 1.83, .77);
		burst(c, (p - hit) / .35, 1.13, 32);
		shock(c, (p - hit) / .28, 5.3, 1.19, front);
	};
}
function eclipse({ ease, front, shift, shards, dir, sphere, flare, rays, glyph, shock, burst }) {
	return (p, t, w, hit) => {
		const c = [
			0,
			3.21,
			0
		], k = w(0, .82);
		sphere(c, 1.57, k, 0);
		sphere([
			3.62 * dir * (1 - ease(p / .54)),
			3.21,
			.26
		], 1.61, k, 2);
		glyph(c, front, 2.78, k, t * .26);
		for (let j = 0; j < 24; j++) {
			const a = t * .22 + j * tau$2 / 24;
			const v = w(.015 * j, .79);
			rays(shift(c, 1.63 * cos$2(a), 1.63 * sin$2(a), 0), shift(c, (1.8 + shards[j][1]) * cos$2(a), (1.8 + shards[j][1]) * sin$2(a), .02), .096, v, 4, j);
		}
		rays([
			-5.22,
			3.21,
			.1
		], [
			5.22,
			3.21,
			.1
		], .38, w(.49, .81), 0, 1.2);
		flare(c, 2.97, w(.46, .79), 1.25);
		burst(c, (p - hit) / .4, 1.32);
		shock(c, (p - hit) / .43, 5.42, 1.24);
	};
}
function gates({ out, up, origin, mix, dir, sphere, flare, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		for (let j = 0; j < 7; j++) {
			const a = j * PI$2 / 6, pos = [
				4.26 * cos$2(a),
				1.31 + 3.68 * sin$2(a),
				-.8
			];
			const n = [
				-.4 * cos$2(a),
				-.33 * sin$2(a),
				1
			];
			const k = w(.036 * j, .79 - j * .018);
			glyph(pos, n, 1.16, k, t * dir * (j % 2 ? 1 : -1));
			sphere(pos, .31 * k, 1, 0);
			flare(pos, 1.23, k);
			const f = .29 + .04 * j;
			rays(pos, mix(pos, origin, out((p - f) / .092)), .38, w(f, .765), 0, j);
		}
		const k = w(.27, .75);
		glyph(origin, up, 3.7, k, t * .7);
		flare(origin, 2.54, k, .66);
		burst(origin, (p - hit) / .39, 1.37);
		impact(origin, (p - hit) / .38, 1.51);
	};
}
function spiral({ ease, up, front, origin, sphere, flare, rays, glyph, shock, burst }) {
	return (p, t, w, hit) => {
		const v = ease(p / hit), k = w(0, .73);
		const h = .29 + 4.06 * v, c = [
			0,
			h,
			0
		];
		for (let d of [-1, 1]) {
			let a = origin;
			for (let j = 1; j <= 16; j++) {
				const u = j / 16, theta = t * 2.8 + u * tau$2 * 1.67;
				const s = sin$2(PI$2 * u) * d * (2.15 - .67 * v);
				const b = [
					cos$2(theta) * s,
					h * u,
					sin$2(theta) * s
				];
				rays(a, b, .31, k, 4, j);
				if (j % 3 === 0) flare(b, .81, k * .66);
				a = b;
			}
		}
		sphere(c, .38 + .71 * v, k, 0);
		glyph(c, up, 1.42 + v, k, t);
		shock(c, (p - hit) / .29, 4.1, 1, front);
		burst(c, (p - hit) / .3, 1.24);
	};
}
//#endregion
//#region src/effects/collections/cataclysmGround.js
const { sin: sin$1, cos: cos$1, min, PI: PI$1 } = Math, tau$1 = 2 * PI$1;
function crown({ ease, out, up, origin, polar, shards, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		for (let i = 0; i < 23; i++) {
			const a = i * tau$1 / 23;
			const q = polar(a, 3.75, .026, .55);
			const start = .21 * shards[i][0];
			const u = out((p - start) / .25), v = ease((p - .36) / .27);
			const y = .38 + 2.63 * u + shards[i][1];
			rays(polar(a, 4.43 - 3.97 * v, y * u, .57), q, .39 + .26 * shards[i][2], w(start, .83), 1, a);
			impact(q, (p - start) / .33, .41);
		}
		const h = 4.94 * out((p - .22) / .42);
		rays([
			0,
			h,
			0
		], origin, 1.24, w(.16, .88), 1, t * .21);
		glyph([
			0,
			h * .74,
			0
		], up, 2.86, w(.29, .83), t * .24);
		burst([
			0,
			3.73,
			0
		], (p - hit) / .36, 1.16);
		impact(origin, (p - hit) / .37, 1.66);
	};
}
function bastion({ ease, out, up, front, origin, polar, sphere, flare, rays, glyph, shock, burst }) {
	return (p, t, w, hit) => {
		const v = ease((p - .23) / .42);
		for (let i = 0; i < 12; i++) {
			const a = i * tau$1 / 12;
			const q = polar(a, 3.41, .03, .69);
			const top = polar(a, 3.41 * (1 - v), out((p - .018 * i) * 4) * (5.17 - 2.24 * v), .69);
			rays(q, top, .26, w(.018 * i, .84), 0, a, [
				v * 2.21 * cos$1(a),
				v * 2.11,
				v * 2.21 * sin$1(a)
			]);
			flare(top, 1.07, w(.015 * i, .74), .19);
			if (i % 3 === 0) glyph(q, up, 1.26, w(.05, .81), t * .43);
		}
		glyph(origin, up, 4.11, w(0, .83), t * .38);
		const c = [
			0,
			2.91,
			0
		];
		sphere(c, v * .87, w(.44, .8), 2);
		burst(c, (p - hit) / .35, 1.09);
		shock(c, (p - hit) / .32, 4.64, .97, front);
	};
}
function cascade({ out, up, origin, shift, dir, sphere, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		for (let i = 0; i < 9; i++) {
			const a = i * tau$1 / 9, q = [
				(i - 4) * 1.06,
				.042,
				1.32 * sin$1(a * 2)
			];
			const start = i * .037, at = .199 + i * .04;
			glyph(q, up, 1.25, w(start, at + .18), t * dir + a);
			const top = shift(q, .18 * cos$1(a), .13 + 3.4 * out((p - at) / .11), .18 * sin$1(a));
			rays(q, top, .37, w(at, at + .19), 0, a);
			rays(top, [
				0,
				1.17,
				0
			], .12, w(.424 + i * .018, .67), 3, i);
			impact(q, (p - at) / .211, .53);
		}
		sphere([
			0,
			1.17,
			0
		], .68, w(.44, .68), 0);
		impact(origin, (p - hit) / .34, 1.49);
		burst([
			0,
			1.17,
			0
		], (p - hit) / .31);
	};
}
function hourglass({ sat, ease, origin, shift, mix, dir, sphere, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		const v = ease((p - .42) / .24), k = w(0, .72);
		const c = [
			0,
			2.71,
			0
		];
		for (let d of [-1, 1]) {
			const q = shift(c, 0, d * 2.45 * cos$1(v * PI$1), sin$1(v * PI$1) * d * 2.45);
			const normal = [
				0,
				cos$1(v * PI$1),
				sin$1(v * PI$1)
			];
			glyph(q, normal, 3.4, k, t * d);
			for (let i = 0; i < 12; i++) {
				const a = i * tau$1 / 12 + dir * t * .61;
				const edge = shift(q, 2.58 * cos$1(a), -2.58 * sin$1(a) * normal[2], 2.58 * sin$1(a) * normal[1]);
				rays(edge, c, .135, k, 4, a);
				const crystal = mix(edge, c, .52 + .42 * sin$1(p * 6 + a));
				rays(crystal, shift(crystal, .14, .38, 0), .14, k, 1, a);
			}
		}
		sphere(shift(c, 0, -2.62 * sat((p - .53) / .15) ** 2, 0), .71, w(0, .73), 1, p);
		impact(origin, (p - hit) / .32, 1.69);
		burst(origin, (p - hit) / .31);
	};
}
function barrage({ ease, up, sphere, flare, rays, disc, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		const v = ease(p / .74), k = w(0, .81);
		const satPos = [
			-3.63 + 7.26 * v,
			5.47,
			-.74
		];
		const target = [
			-4.3 + 8.56 * v,
			.04,
			1.48 * sin$1(v * PI$1 * 5)
		];
		glyph(satPos, [
			0,
			.82,
			.59
		], 1.44, k, -t);
		sphere(satPos, .47, k, 1, 1.71);
		rays(satPos, target, .54, k);
		glyph(target, up, 1.56, k, t);
		flare(target, 1.83, k, .39);
		for (let i = 0; i < 13; i++) {
			const u = i / 12, q = [
				-4.3 + 8.56 * u,
				.05,
				1.48 * sin$1(u * PI$1 * 5)
			];
			impact(q, (v - u) / .28, .58);
			if (u < v) disc(q, up, .84, w(0, .84), 2, t * .06);
		}
		const c = [
			4.21,
			.06,
			0
		];
		impact(c, (p - hit) / .3, 1.51);
		burst(c, (p - hit) / .28, 1.09);
	};
}
function braid({ ease, up, origin, polar, dir, sphere, flare, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		const v = ease(p / hit), k = w(0, .72);
		for (let i = 0; i < 3; i++) {
			let prev;
			for (let j = 0; j <= 17; j++) {
				const u = j / 17;
				const a = dir * (t * 1.26 - 2.81 * u) + i * tau$1 / 3;
				const pos = polar(a, (1.34 + 2.66 * sin$1(PI$1 * v)) * (1 - ease((v - .67) * 3.1 - u * .61)), .14 + (1 - v) * 3.73 + 1.02 * (1 + cos$1(2 * a)) * u, .72);
				if (prev) rays(prev, pos, .38 * (1 - u) + .061, k, 4, j);
				if (j === 0) {
					sphere(pos, .34, k, 0);
					flare(pos, 1.14, k);
				}
				prev = pos;
			}
		}
		glyph(origin, up, 3.46, w(.19, .74), t * .71);
		impact(origin, (p - hit) / .32, 1.58);
		burst(origin, (p - hit) / .33, 1.41);
	};
}
function awakening({ sat, ease, up, origin, polar, shift, shards, dir, sphere, rays, glyph, shock, impact, burst }) {
	return (p, t, w, hit) => {
		const v = ease(p / .42);
		for (let j = 0; j < 21; j++) {
			const a = j * 2.39996, s = shards[j];
			const y = .18 + v * (.69 + s[0] * 2.46) + 3.79 * sat((p - .48 - s[1] * .093) / .23) ** 2;
			const k = w(s[1] * .12, .73 + s[2] * .031);
			const q = polar(a + dir * .42 * t * (1 - v), 1.02 + 2.89 * s[2], y, .67);
			sphere(q, .17 + s[3] * .27, k, 1, v);
			rays(q, shift(q, 0, -min(y - .03, 1.84), 0), .14, k, 0, j);
			if (j % 4 === 0) impact([
				q[0],
				.03,
				q[2]
			], (p - s[1] * .14) / .28, .51);
		}
		glyph(origin, up, 4.46, w(.01, .84), -t * .3);
		rays(origin, [
			0,
			6.1,
			0
		], 1.17, w(.43, .88), 0);
		burst([
			0,
			3.47,
			0
		], (p - hit) / .33, 1.46);
		shock(origin, (p - hit) / .35, 4.67);
	};
}
//#endregion
//#region src/effects/collections/cataclysmFinale.js
const { sin, cos, floor, PI } = Math, tau = 2 * PI;
function judgment({ sat, front, origin, shift, flare, rays, glyph, shock, impact, burst }) {
	return (p, t, w, hit) => {
		const q = [
			0,
			.03 + 3.54 * (1 - sat((p - .31) / .24) ** 3),
			0
		], top = shift(q, 0, 5.87, 0);
		glyph([
			0,
			4.41,
			-.09
		], front, 2.79, w(0, .78), t * .23);
		rays(q, top, 2.48, w(0, .81), 2);
		rays(shift(q, 0, .4, 0), top, .23, w(0, .85), 0);
		flare(q, 1.93, w(.13, .68), .72);
		impact(origin, (p - hit) / .45, 1.55);
		rays([
			-4.72,
			.23,
			0
		], [
			4.72,
			.23,
			0
		], .54, w(.57, .74));
		burst([
			0,
			1.98,
			0
		], (p - .71) / .29, 1.36, 34);
		shock(origin, (p - .71) / .29, 5.19);
	};
}
function constellation({ ease, front, origin, shift, sphere, flare, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		const k = w(.03, .71), c = [
			0,
			2.44,
			0
		], span = 1 - ease((p - .47) / .16);
		const points = [];
		for (let i = 0; i < 11; i++) {
			const a = i * tau / 11 + t * .23;
			const q = shift(c, 4.32 * cos(a) * span, 2.27 * sin(a) * span, 1.28 * cos(3 * a) * span);
			points.push(q);
			flare(q, 1.43, w(i * .02, .68), .74);
			sphere(q, .148, w(i * .02, .67), 0);
		}
		for (let i = 0; i < 11; i++) {
			rays(points[i], points[(i + 4) % 11], .088, w(.072 + i * .021, .69), 0, i);
			if (i % 2 === 0) rays(points[i], c, .113, w(.28, .69), 3, i);
		}
		glyph(c, front, 2.16, k, t);
		rays(c, origin, .99, w(.56, .78));
		burst(c, (p - hit) / .36, 1.31);
		impact(origin, (p - hit) / .37, 1.37);
	};
}
function caldera({ out, up, origin, shift, shards, flare, rays, disc, impact, burst }) {
	return (p, t, w, hit) => {
		for (let j = 0; j < 18; j++) {
			const i = floor(j * .5), d = j % 2 ? 1 : -1, a = i * .041;
			const q = [
				d * (.84 + 2.87 * sin(i * .36)),
				.049,
				2.32 - i * .58
			];
			const k = w(a, a + .43);
			const h = (1.79 + shards[i][1] * 2.53) * out((p - a) * 7.4);
			const end = shift(q, d * .44, h, 0);
			disc(q, up, 1.58, k, 2, t * .07);
			rays(q, end, .39, k, 0, i);
			flare(end, .84, k);
			impact(q, (p - a) / .33, .46);
		}
		rays(origin, [
			0,
			6.2,
			0
		], 1.73, w(.43, .79));
		burst(origin, (p - hit) / .34, 1.57, 42);
		impact(origin, (p - hit) / .34, 1.81);
	};
}
function heart({ ease, out, pulse, shift, shards, sphere, flare, rays, disc, shock, burst }) {
	return (p, t, w, hit) => {
		const c = [
			0,
			2.91,
			0
		];
		const s = (.63 + 1.27 * ease(p / .39)) * (1 - ease((p - .39) / .17)) * (.91 + .09 * sin(t * 9.6));
		sphere(c, s, 1, 0);
		for (let i = 0; i < 3; i++) {
			const a = i * tau / 3 + t * .42;
			disc(c, [
				cos(a),
				.61,
				sin(a)
			], 1.26 * s, w(0, .59), 1, t * i);
		}
		flare(c, 3.48, pulse(p, hit, .078) * 1.36, .87);
		for (let i = 0; i < 25; i++) {
			const a = tau * i / 25, v = out((p - hit) / .34), dist = 4.72 * v;
			rays(c, shift(c, cos(a) * dist, sin(a) * dist * .69, shards[i][1] * v * 2.4), .11 + shards[i][3] * .21, w(hit, .89), 4, i, [
				sin(a) * .41,
				cos(a) * .31,
				0
			]);
		}
		burst(c, (p - hit) / .44, 1.35, 34);
		for (let j = 0; j < 3; j++) shock(c, (p - hit - j * .051) / .33, 4.22 + j * .48, 1.14, [
			.36 * j,
			.19 * j,
			1
		]);
	};
}
function apotheosis({ sat, up, front, origin, shift, mix, sphere, flare, rays, glyph, impact, burst }) {
	return (p, t, w, hit) => {
		const c = [
			0,
			3.51,
			-.66
		], k = w(0, .73);
		sphere(c, 1.54, k, 2);
		glyph(c, front, 2.66, k, t * .28);
		for (let i = 0; i < 9; i++) {
			const a = i * PI / 8, q = [
				4.34 * cos(a),
				1.16 + 4.48 * sin(a),
				-1.11
			];
			const s = w(i * .023, .66 + i * .012);
			glyph(q, front, .89, s, -t + i);
			const end = [
				q[0] * .78,
				.036,
				.13
			];
			const p0 = mix(q, end, sat((p - .19 - i * .028) / .18) ** 2);
			rays(p0, shift(p0, .4 * cos(a), 2.11, 0), .56, s, 2);
			rays(q, p0, .19, s);
			impact(end, (p - .37 - i * .028) / .26, .5);
		}
		const q = [
			0,
			1.3,
			.03
		];
		for (let d of [-1, 1]) rays([
			d * 4.85,
			5.63,
			.02
		], q, 1.01, w(.49, .78), 0, d);
		flare(q, 3.1, w(.54, .77), .79);
		glyph(origin, up, 4.02, w(.21, .88), -t * .43);
		burst(q, (p - hit) / .33, 1.4, 42);
		impact(origin, (p - hit) / .32, 1.78);
	};
}
//#endregion
//#region src/effects/collections/cataclysm.js
const sequences = [
	collision,
	throne,
	rain,
	arsenal,
	hunger,
	eclipse,
	gates,
	spiral,
	crown,
	bastion,
	cascade,
	hourglass,
	barrage,
	braid,
	awakening,
	judgment,
	constellation,
	caldera,
	heart,
	apotheosis
];
const fanAngles = [-1, 1].map((dir) => Array.from({ length: 52 }, (_, i) => {
	const angle = i * 2.39996 + dir * .06;
	return [Math.cos(angle), Math.sin(angle)];
}));
const rim = Array.from({ length: 13 }, (_, i) => {
	const angle = 2 * Math.PI * i / 13;
	return {
		angle,
		x: Math.cos(angle),
		z: Math.sin(angle)
	};
});
function cataclysm(group, r) {
	const key = r.variant ?? r.id - 1501, sequence = Math.floor(key / 12), flavor = key % 12;
	const { sin, cos, exp, max, min, floor, PI } = Math, tau = 2 * PI;
	const sat = (x) => max(0, min(1, x)), ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x)), out = (x) => 1 - (1 - sat(x)) ** 3;
	const pulse = (p, b, w) => exp(-((p - b) ** 2) / (w * w));
	const cinematic = r.style === "cinematic", cut = r.style === "toon", quality = r.quality === "eco" ? 0 : cinematic ? 2 : 1;
	const lod = max(0, min(3, r.lod | 0));
	const fine = quality > 0 && lod < 2;
	const { noise: tex, random } = seededVolume((r.seed ?? r.id) >>> 0 ^ 2904274034);
	const up = [
		0,
		1,
		0
	], front = [
		0,
		0,
		1
	], origin = [
		0,
		.036,
		0
	], none = [
		0,
		0,
		0
	];
	const { point, shift, mix, reset } = framePoints();
	const polar = (angle, radius, height, depth = 1) => point(radius * cos(angle), height, radius * sin(angle) * depth);
	const u = (value) => ({ value });
	const params = {
		clockX: u(0),
		phaseX: u(0),
		windX: u(new T.Vector2()),
		startX: u(random() * 9.7),
		vitalX: u(1),
		darkX: u(new T.Color(r.colors[0])),
		midX: u(new T.Color(r.colors[1])),
		lightX: u(new T.Color(r.colors[2])),
		noiseX: u(tex),
		fluxX: u(r.turbulence ?? 1),
		modeX: u(cut ? 0 : cinematic ? 3 : r.style === "natural" ? 2 : 1),
		affinityX: u(flavor)
	};
	const { peak, height, shards, bend } = cataclysmClock(r, random);
	const { pools, glyphs, globe, flash, beams } = createBatches(group, params, none, {
		fine,
		quality,
		lod,
		cut,
		density: r.density ?? 1,
		rain: {
			random,
			peak,
			height
		}
	});
	const toy = cut, paint = r.style === "stylized", plain = r.style === "natural";
	const styleAmp = plain ? .73 : toy ? .93 : 1;
	const flow = (quality === 2 ? 1 : .8) * (.66 + .34 * min(1.7, r.density ?? 1));
	const dir = flavor % 2 ? 1 : -1;
	const angles = fanAngles[flavor % 2 ? 1 : 0];
	const widthScale = toy ? 1.32 : paint ? 1.13 : plain ? .81 : 1;
	const sphere = (p, radius, a = 1, k = 0, heat = 1, s = 0) => globe.write(p, none, radius, k, heat, a, s);
	const flare = (p, radius, a = 1, angle = .17) => flash.write(p, none, radius, 0, 0, a, angle);
	const rays = (p, q, width, a = 1, brush = 0, phi = 0, c = none) => beams.write(p, q, width * widthScale, brush, 1, a, phi, 0, c);
	const disc = (p, normal, size, a = 1, kind = 0, spin = 0) => glyphs.write(p, normal, size, kind, 0, a, spin);
	const glyph = (p, normal, radius, a, spin) => disc(p, normal, radius, a * (plain ? .38 : 1), plain ? 1 : 0, spin);
	const ground = (radius, a = 1, p = origin) => disc(p, up, radius, a, 3);
	const shock = (p, age, radius = 3.9, a = 1, n = up) => {
		if (age <= 0 || age >= 1) return;
		disc(p, n, radius * out(age), a * (1 - age) * 1.23, 1, .65 * age);
	};
	function impact(p, x, rad = 1, level = 1) {
		if (x < 0 || x > 1) return;
		const a = level * (1 - x);
		flare(p, rad * (.59 + 2.42 * out(x * 4)), a * (.48 + den(x) * 1.27), .37);
		const floorP = point(p[0], .047, p[2]);
		ground(rad * 3, a * .75, floorP);
		shock(floorP, x * 1.1, rad * 2.8, a);
		if (rad > .71) {
			disc(floorP, up, rad * 2.6 * out(x * 6), a * .93, 2, 0);
			shock(floorP, x * 1.27 - .23, 3.7 * rad, a * .73);
		}
	}
	const den = (x) => exp(-6 * x);
	function burst(p, x, scale = 1, count = 26) {
		if (x <= 0 || x >= 1) return;
		const n = max(6, floor(count * flow));
		for (let i = 0; i < n; i++) {
			const s = shards[i % 48], angle = angles[i];
			const age = sat(x - s[1] * .047);
			const length = (1 - exp(-age * 5.4)) * scale * (1.3 + s[0] * 2.91);
			const v = angle[1] * length * (.47 + .46 * s[3]);
			const end = shift(p, angle[0] * length, v + 3.9 * age * (1 - age) * s[2], length * .77 * (s[1] * 2 - 1));
			end[1] = max(.073, end[1]);
			const start = mix(p, end, .28 + .66 * out(age * 1.23));
			rays(start, end, (.043 + s[2] * .147) * scale, (1 - age) ** 2 * (.64 + .62 * s[0]), paint ? 4 : flavor === 2 ? 3 : 0, i * 3.8);
			if (s[2] > .77) flare(end, .17 + .28 * s[1], 1 - age, .1);
		}
	}
	function reaction(center, x, t) {
		if (x <= 0 || x >= 1) return;
		const fade = (1 - x) ** 1.37;
		if (flavor === 3 || flavor === 6) for (let j = 0; j < 4; j++) shock(flavor === 3 ? center : origin, x * 1.4 - j * .092, 4.14 + j * .31, .78, flavor === 3 ? [
			cos(j),
			.25 + j * .09,
			sin(j)
		] : up);
		else if (flavor === 5) {
			const size = sin(PI * x) * 1.4;
			sphere(shift(origin, 0, 1.29, 0), size, fade, 2);
			disc(center, front, 3.2 * (1 - x), fade, 1, t);
		} else if (flavor === 8) for (let j = 0; j < 3; j++) glyph(shift(center, 0, j * .57, 0), [
			.13 * cos(t),
			1,
			.21 * sin(t)
		], 2 + x * 1.6, fade, t * dir + j * .7);
		else if (flavor === 7) disc(origin, up, 5 * out(x * 6), fade * 1.36, 2, 1.58);
		else for (let i = 0; i < rim.length; i++) {
			const s = shards[i], { angle: a, x: dx, z: dz } = rim[i], rad = 1.6 + 1.66 * s[0];
			const base = point(rad * dx, .07, rad * dz * .63);
			const rise = (.51 + 1.9 * s[1]) * sin(PI * sat((x - s[2] * .14) * 1.17));
			const end = shift(base, dx * rise * .28, rise, dz * rise * .28);
			if (flavor === 1) rays(end, base, .094 + s[3] * .28, fade, 1, a);
			else if (flavor === 2) rays(center, end, .069, fade, 3, a, [
				.21,
				.97,
				0
			]);
			else if (flavor === 9 || flavor === 4) rays(shift(base, 0, 3.2 * den(x), 0), shift(end, 0, .78, 0), .38, fade, flavor === 9 ? 2 : 0, a);
			else if (flavor === 10) rays(base, end, .164, fade, 4, a, point(sin(t + a) * .81, .47, dx));
			else {
				const pos = mix(center, end, sat(x * 3));
				rays(mix(base, pos, .44), pos, .093, fade, 4, a, point(.21 * dz, .73, .14));
				if (flavor === 0) flare(pos, .47, fade * .56);
			}
		}
	}
	const bodies = sequence === 0 || sequence === 2 ? impactBodies(group, r, flavor) : null;
	const attack = sequences[sequence]({
		flavor,
		ease,
		out,
		pulse,
		mix,
		shards,
		flare,
		rays,
		shock,
		impact,
		burst,
		bodies,
		origin,
		polar,
		dir,
		glyph,
		fine,
		shift,
		flow,
		sat,
		front,
		sphere,
		disc,
		up
	});
	const target = [
		0,
		height,
		0
	];
	const volume = contactVolume(group, r, [{
		point: target,
		at: peak,
		power: 1,
		ground: height < .57
	}], tex, { cataclysm: true });
	let p = 0, lastTime, lastX, lastZ, lastDuration;
	const w = (a, b) => ease((p - a) / .073) * (1 - ease((p - b + .083) / .083));
	return (time, wx = 0, wz = 0) => {
		if (time === lastTime && wx === lastX && wz === lastZ && lastDuration === r.duration) return;
		reset();
		const x = sat(time / (r.duration || 6));
		p = sat(x + bend * sin(x * tau));
		const t = time + params.startX.value;
		params.clockX.value = t;
		volume(p, wx, wz);
		params.phaseX.value = p;
		params.windX.value.set(wx, wz);
		params.vitalX.value = styleAmp * ease(p / .043) * (1 - ease((p - .874) / .126));
		for (const pool of pools) pool.n = 0;
		attack(p, t, w, peak);
		reaction(target, (p - peak) / (1 - peak), t);
		ground(3.21, w(0, .94) * .39);
		if (plain) {
			const k = ease((p - peak + .12) * 7.4);
			for (let j = 0; j < 12; j++) {
				const a = tau * j / 12, b = shards[j];
				const pos = polar(a, .36 + (1.46 + b[1] * 2.05) * k, .08 + (b[0] + .43) * k, .69);
				flash.write(shift(pos, wx * .116 * k, 0, wz * .116 * k), none, (.31 + 1.24 * k) * (.51 + b[2]), 4, 0, w(.03, .96) * (.16 + .51 * k));
			}
		} else if (toy) {
			const pop = sin(PI * sat((p - peak + .05) / .21));
			for (let j = 0; j < 20; j++) {
				const angle = j * tau / 20;
				const reach = pop * (3.25 + shards[j][1] * 1.42);
				const end = shift(target, reach * cos(angle), reach * sin(angle) * .76, shards[j][0] * .27);
				rays(mix(target, end, .29), end, .24 * pop, pop, 4, j);
			}
		} else if (paint) for (let j = 0; j < 8; j++) {
			const a = t * .59 + j * tau / 8;
			const start = polar(a, 3.8, .24 + shards[j][2] * .94, .72);
			const end = polar(a + 1.63, 3.44, 2.52 + shards[j][1], .72);
			rays(start, end, .34, w(.01 + j * .031, .78 + j * .018) * .61, 4, j, [
				.92 * cos(a),
				.13,
				.77 * sin(a)
			]);
		}
		for (const pool of pools) pool.finish();
		lastTime = time;
		lastX = wx;
		lastZ = wz;
		lastDuration = r.duration;
	};
}
//#endregion
export { cataclysm };
