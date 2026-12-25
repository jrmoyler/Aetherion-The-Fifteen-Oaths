/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar, r as fxMaterial } from "./material.js";
import { n as instancedFromOwned } from "./instanced.js";
import { t as realmShader } from "./realm.js";
import { i as seededVolume, n as sampleVolume } from "./spatial.js";
import * as T from "three";
//#region src/effects/collections/threshold.js
function threshold(mesh, lod, form) {
	const high = lod < 2;
	const depthLaw = `
    uniform float realmDepth;
    varying vec3 localPos,vEye;
    varying vec4 where;
    ${polar}
    float power2(float a){return a*a;}
  `;
	const curve = `
    vec3 profile(float phi,float rad,float dist){
      float y=sin(phi);
      float side=cos(phi)<0.?-1.:1.;
      float edge=border(y);
      float z=dist+.31*sin(y*4.44+t*.36)*wake-.09*edge*edge;
      float x=axis(y)+side*(edge*rad);
      return vec3(x,y*(1.+(rad-1.)*.37)/.36,z);
    }
    void project(vec3 p){
      localPos=p;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vEye=mv.xyz;
      gl_Position=projectionMatrix*mv;
    }
  `;
	const sides = [
		152,
		120,
		84,
		64
	][lod], stacks = [
		30,
		24,
		16,
		10
	][lod];
	const throat = mesh(new T.PlaneGeometry(1, 1, sides, stacks), depthLaw + curve + `
    void main(){
      float a=uv.x*2.*pi;
      float u=uv.y;
      float f=pow(u,1.36);
      float speed=.88+.16*sin(a*3.);
      float s=sin(a*9.+f*12.-t*.91);
      float glass=.5+.5*cos(a*7.+t*.73+u*5.);
      float r=1.006+.084*sin(pi*u)+u*(.24+.17*glass)+.09*u*s;
      float z=-f*(1.07+1.6*realmDepth)*wake*speed;
      vec3 p=profile(a,r,z);
      float twist=${[
		.37,
		.15,
		.13,
		.71,
		.13,
		1.68,
		.17,
		-.49
	][form]};
      p.xy=rot(twist*(.57+.26*sin(t*.71))*u)*p.xy;
      p.x+=u*u*wind.x*.039;
      where=vec4(u,a,glass,s);
      project(p);
    }`, depthLaw + sampleVolume + `
    uniform sampler2D atlas;
    void main(){
      float u=where.x,azimuth=where.y;
      vec3 n=normalize(cross(dFdx(vEye),dFdy(vEye))+vec3(.0000001));
      float fresnel=pow(1.-clamp(abs(dot(n,normalize(vEye))),0.,1.),2.);
      vec3 q=localPos*vec3(2.56,2.38,1.17);
      q.z+=t*1.3;
      float folds=billow(atlas,q+seed);
      float micro=slab(atlas,q*5.13+folds*3.);
      float wisp=slab(atlas,q*1.97+micro*.26+vec3(0.,-.73*t,.0));
      float arc=azimuth+.54*u+.73*(folds-.5);
      float band=.5+.5*sin(6.*arc+u*5.34+t*.82);
      float frac=fract(5.*u-t*.71+.19*sin(azimuth*7.)+.39*folds);
      float echo=exp(-19.*abs(frac-.5))*(.36+.84*wisp)*(.27+.67*band);
      float glow=exp(-abs(folds-.43)*19.)*.46+.17*fresnel;
      float vein=exp(-abs(wisp-.57)*46.)*smoothstep(.41,.84,micro);
      float dust=smoothstep(.71,.99,micro)*smoothstep(.65,.94,folds);
      vec3 glass=base*(.16+.37*folds)+accent*(.07+.29*folds+.54*echo);
      glass+=mix(accent,shine,.39+.47*band)*(.47*glow+.84*vein+echo+.3*dust);
      glass*=.48+.54*band+burst*.8;
      float a=smoothstep(.035,.46,wake)*(1.-smoothstep(.51,1.,u));
      a*=.68+.21*fresnel;
      gl_FragColor=vec4(glass,min(1.,a));END_COLOR
    }`, 4);
	throat.name = "Rift · receding throat";
	const count = [
		5,
		4,
		3,
		5,
		4,
		6,
		3,
		6
	][form];
	const flanges = instancedFromOwned(new T.PlaneGeometry(1, 1, sides, high ? 8 : 4));
	flanges.instanceCount = Math.min(count, [
		6,
		5,
		3,
		2
	][lod]);
	const surface = mesh(flanges, depthLaw + curve + `
    void main(){
      float row=float(gl_InstanceID);
      float k=row/${count}.;
      float depth=.32+realmDepth*.61;
      float s=uv.x*2.*pi;
      float v=2.*uv.y-1.;
      float flicker=.5+.5*sin(3.*s+(.72+.38*k)*t+row);
      float crest=sin(s*2.+t*.79+row*2.17);
      float z=.19+depth*(.27+1.62*k)*crest;
      float scale=.44+.45*flicker+.11*sin(7.*s+t*.72+row);
      float d=(.044+.45*k)*scale;
      ${form === 1 || form === 6 ? `
        d*=.41+.34*sin(s*4.+t);
        z+=1.2*power2(cos(s))*sin(s*7.+t*.61+row);
      ` : form === 2 ? `
        d*=.77+.47*power2(sin(s*8.+k*3.1));
        z=.53*sin(s*2.+k*5.)+.61*k;
      ` : form === 4 ? `
        d=.12+.15*row+.018*sin(s*8.+row+t);
        z=.39+.28*sin(s*2.+t*.47+row)+.28*row;
      ` : form === 5 ? `
        z+=.58*sin(s*3.+t*1.26+k*13.);
        d+=.16*crest;
      ` : form === 7 ? `
        d*=1.33+.36*sin(s*3.+k*5.);
        z+=.56*cos(7.*s+k*4.+t);
      ` : ""}
      float width=(.049+.117*k)*(.84+.53*flicker);
      float cut=s*3.+t*.71+row;
      vec3 p=profile(s,1.+d+v*width*(.72+.38*cos(cut)),z+v*width*2.7*sin(cut));
      p.z*=wake;
      p.xy+=polar(s)*(.047+.171*k)*wake;
      if(form==5.)p.xy=rot(k*.46*sin(t*.84))*p.xy;
      where=vec4(v,s,row,flicker);
      project(p);
    }`, depthLaw + sampleVolume + `
    uniform sampler2D atlas;
    void main(){
      float w=where.x,phi=where.y,row=where.z;
      vec3 q=localPos+vec3(t*.14,-t*.47,seed+row*1.67);
      float folds=billow(atlas,q*2.71);
      float haze=slab(atlas,q*vec3(4.29,5.1,2.4)+folds*2.4);
      float h=w+.29*(haze-.5);
      float aa=clamp(.65*fwidth(h),.016,.86);
      float filament=(exp(-abs(h)/(.049+aa))+.68*exp(-abs(h+.58)/(.038+aa)))*(.17/(.17+aa));
      float arc=phi*3.+t*(.3+.04*row)+row*2.8;
      float sweep=.5+.5*cos(arc+.83*folds);
      float pulse=pow(sweep,10.);
      float structure=exp(-41.*abs(haze-.51))*smoothstep(.21,.76,folds);
      float strand=.031+.13*folds+.42*filament+.19*structure;
      float gate=smoothstep(.0,.71,wake)*(.29+.78*sweep);
      float alpha=(1.-smoothstep(.59,.99,abs(w)))*gate*strand;
      float drift=smoothstep(-1.3,1.28,localPos.z);
      vec3 tint=mix(accent,shine,clamp(filament*1.24+.26*structure+.29*drift,.0,1.));
      vec3 c=tint*(.79+1.13*filament+.67*pulse+.57*burst);
      gl_FragColor=vec4(c,alpha*(.36+.74*drift));END_COLOR
    }`, 6, T.AdditiveBlending);
	surface.name = "Rift · charged rim";
}
//#endregion
//#region src/effects/collections/riftSurfaces.js
const realmView = `vec2 view=dir.xy/max(abs(dir.z),1.);
        vec2 uv=vec2(x,p.y)*.48;
        // The rim acts as a curved lens. Its two sides refract the view in
        // opposite directions while stars retain depth farther inside.
        float lens=exp(-abs(d)*8.);
        uv.x+=.018*n+sign(x)*.056*lens;
        uv.y+=.023*lens*sin(h*27.+t*2.3+seed);
        iris=otherWorld(uv,view,t,base,accent,shine);`;
const starField = (lod) => `vec2 st=vec2(x,p.y*.68)*.59;
        vec2 offset=dir.xy/(.1+abs(dir.z));
        float r=length(st);
        float a=atan(st.y,st.x);
        vec2 lens=rot(.23*sin(t*.71)-1.4*r)*st/(r+.32);
        float whirl=field(3.9*lens+seed+t*.097)+.31*field(st*14.-t*.21);
        float cloud=pow(max(0.,whirl-.26),3.);
        iris=mix(base*.28,accent*.61,min(1.,cloud*2.3))*(.25+.75*smoothstep(.04,.67,r));
        iris+=shine*.51*pow(max(0.,whirl-.32),6.);
        // Several depth slices slide against the viewer, creating a distant star field.
        float depthTime=t*(.046+.002*detail);
        float spinTime=t*.068;
        vec2 shift=.34*offset;
        for(int i=0;i<${[
	5,
	4,
	3,
	2
][lod]};i++){
          float fi=float(i);
          float z=fract(fi*.2+depthTime);
          vec2 uv=rot(.5*z+spinTime)*st*(8.+29.*(1.-z))+shift*(1.-z)+fi*146.;
          float v=hash(floor(uv));
          float dotShape=length(fract(uv)-.5);
          iris+=mix(accent,shine,v)*step(.84,v)*smoothstep(.0,.32,z)*(1.-smoothstep(.73,1.,z))*exp(-dotShape*(20.+30.*v))*(2.+v*2.);
        }
        float drift=sin(a*4.+log(r+.05)*7.+whirl*7.+t*1.9);
        iris+=accent*.32*pow(max(0.,drift),7.)*cloud;
        iris+=shine*.16*exp(-49.*abs(r-.16+.04*whirl));`;
function aperture(mesh, r, lod, projected = false) {
	mesh(new T.PlaneGeometry(7.7, 6.34, [
		36,
		27,
		19,
		12
	][lod], [
		58,
		41,
		27,
		16
	][lod]), `
    varying vec2 coord;varying vec3 dir;
    void main(){
      vec3 p=position;
      float h=p.y*.36;
      float aperture=border(h);
      float voidDepth=smoothstep(.03,1.1,aperture-abs(p.x-axis(h)));
      ${projected ? "p.z=0.;" : "p.z=.31*sin(p.y*1.6+t*.36)*wake-.09*p.x*p.x-.68*voidDepth*wake;"}
      coord=p.xy;
      dir=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`, `
    varying vec2 coord;varying vec3 dir;
    ${projected ? "uniform sampler2D beyond; uniform vec2 pixels; uniform float realmCode;" : realmShader(r.lod)}
    float field(vec2 p){
      float a=0.;float gain=.49;
      mat2 turn=rot(.68);
      for(int i=0;i<${[
		5,
		4,
		3,
		3
	][lod]};i++){
        a+=gain*noise(p);
        p=turn*p*2.13+.73;
        gain*=.51;
      }
      return a;
    }
    void main(){
      vec2 p=coord;
      float h=p.y*.36;
      if(wake<=.001||abs(h)>1.294)discard;
      float edge=border(h);
      float x=p.x-axis(h);
      if(abs(x)>edge+.88+.23*amp)discard;
      float n=field(vec2(h*16.,seed+t*.81))-.5;
      float rough=step(styl,2.1)*.77+.09;
      float pixel=max(.0006,length(fwidth(p)));
      float fineGrain=(noise(p*54.+t)-.5)*(1.-smoothstep(.007,.032,pixel));
      float d=abs(x)-edge+rough*amp*(.31*n+.036*fineGrain);
      d=max(d,(abs(h)-1.)*3.);
      float aa=clamp(.63*fwidth(d),.0025,.052);
      if(d>.88)discard;
      vec3 iris=vec3(0.);
      if(d<.05){
        if(realmCode>.5){
          ${projected ? "iris=texture2D(beyond,gl_FragCoord.xy/pixels).rgb;" : realmView}
        }else{
          ${starField(lod)}
        }
      }
      float flare=exp(-abs(d)*22.)+.13*exp(-abs(d)*5.);
      // A concave lip redirects oblique views toward the inner return.
      vec2 parallax=clamp(dir.xy/max(.53,abs(dir.z)),vec2(-1.7),vec2(1.7));
      float sideDepth=smoothstep(.05,.81,abs(h))+abs(n)*.42;
      float lip=abs(x-.24*parallax.x)-edge*.87+.065*sideDepth;
      float recess=smoothstep(-.19,.07,lip)*smoothstep(.0,.11,-d)${projected ? "*smoothstep(-.18,0.,d)" : ""};
      iris=mix(iris,base*.087+.51*accent*pow(.24+abs(n),2.),.81*recess);
      iris+=shine*(.17+.77*abs(n))*exp(-abs(lip+.073)*57.)*recess;
      float intensity=clamp(.65+n*1.25,0.,1.4);
      float wires=smoothstep(.0,.65,abs(x))*exp(-abs(d-.085-.59*n)/(.009+aa))*(.012/(.012+aa));
      float edgeLight=exp(-abs(d)/(.0095+.74*aa))*(.018/(.018+aa));
      #if RIFT_DETAIL
        // Fine detached arcs travel along the fracture rather than flashing
        // independently. Their coverage falls away when viewed edge-on.
        if(styl<2.5&&abs(d)<.53){
          float drift=sign(x)*1.3*t+h*13.+seed;
          float curl=noise(vec2(drift,h*3.+t*.73));
          float split=abs(d-.13-.13*n+.065*sin(drift*2.+curl*4.));
          float silk=exp(-split/(.005+aa))*(.014/(.014+aa));
          wires+=silk*smoothstep(.19,.62,curl);
          flare+=.24*exp(-abs(d+.091+.056*(curl-.5))*31.)*curl;
        }
      #endif
      vec3 c=iris+accent*intensity*flare*4.4+shine*(edgeLight*4.1+wires*1.8);
      float glint=${projected ? "exp(-22.*abs(d+.08))*(.34+.31*sin(9.*h+5.*t+5.*n))" : "exp(-abs(p.y-.38*sin(seed+phase*6.)-.07)*42.)*exp(-abs(p.x)*1.25)"};
      c+=burst*shine*glint*3.6;
      c+=accent*.27*exp(-abs(d)*3.9)*intensity;
      float alpha=max(1.-smoothstep(-aa,.052+aa,d),min(1.,.56*exp(-4.*abs(d))+wires))+burst*glint;
      if(styl==3.){c=floor(c*4.)*.25+step(abs(d),.032)*shine;alpha=step(.24,alpha);}
      else if(styl==2.)c=mix(c,floor(c*8.)*.125,.54);
      else if(styl==1.)c=mix(c,vec3(dot(c,vec3(.22,.62,.16))),.26)*.72;
      gl_FragColor=vec4(c,clamp(alpha*smoothstep(0.,.26,wake),0.,1.)); END_COLOR
    }`, 5);
}
function curtains(mesh, lod, fine, rnd) {
	const n = [
		16,
		12,
		8,
		6
	][lod];
	const geo = instancedFromOwned(new T.PlaneGeometry(2, 2, fine ? 6 : 3, [
		112,
		87,
		63,
		38
	][lod]));
	const attrs = new Float32Array(4 * n);
	for (let i = 0; i < n; i++) {
		const at = 4 * i;
		attrs[at] = i % 2 ? 1 : -1;
		attrs[at + 1] = Math.floor(i / 2) / (n * .5);
		attrs[at + 2] = rnd();
		attrs[at + 3] = rnd();
	}
	geo.setAttribute("fold", new T.InstancedBufferAttribute(attrs, 4));
	geo.instanceCount = n;
	mesh(geo, `
      attribute vec4 fold;
      varying vec3 samplePoint;
      varying vec4 ribbon;
      void main(){
        float stripe=fold.y,side=fold.x;
        float speed=.91+fold.z*.56;
        float progress=t*speed+stripe*6.283+fold.w;
        float y=position.y;
        float turn=progress+side*y*(3.74+1.23*fold.w);
        float envelope=max(.0,1.-y*y);
        float arc=.49+.46*sin(turn+.21*seed);
        float fan=(.14+stripe*1.36)*(.17+.86*arc);
        float lobe=sin(turn*1.7+stripe*11.);
        float d=fan+position.x*(.082+stripe*.31)+.088*lobe;
        float glimmer=noise(vec2(19.8*y+seed,progress+fold.w*4.));
        d+=.21*(glimmer-.5)*amp;
        float edge=border(y);
        float x=axis(y)+side*(edge+d*envelope*wake);
        float z=.31*sin(y*4.44+t*.36)*wake-.09*edge*edge;
        z+=envelope*(.24+stripe*1.92*cos(turn+.42*position.x)+.051*position.x);
        vec3 p=vec3(x,y/.36,z);
        ribbon=vec4(position.x,y,stripe,progress);
        samplePoint=p+vec3(3.21*fold.w,side*t*.71,seed);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`, `
      ${sampleVolume}
      uniform sampler2D atlas;
      varying vec3 samplePoint;
      varying vec4 ribbon;
      void main(){
        float x=ribbon.x,y=ribbon.y,stripe=ribbon.z;
        float mass=billow(atlas,samplePoint*vec3(2.84,1.93,2.52));
        float flutter=slab(atlas,samplePoint*8.46+mass*.91);
        float d=x+.38*(mass-.5)+.19*(flutter-.5);
        float blur=clamp(.65*fwidth(d),.013,.44);
        float pulse=sin(y*11.+ribbon.w*2.+3.7*mass)*.5+.5;
        float twine=abs(d-.43+.17*sin(y*18.+ribbon.w+flutter));
        float hair=(exp(-twine/(.034+blur))+.61*exp(-abs(d+.49)/(.062+blur)))*(.074/(.074+blur));
        float spine=exp(-abs(d)/(.049+blur))*(.088/(.088+blur));
        float veil=exp(-3.9*d*d)*(.12+.37*mass);
        float fade=(1.-smoothstep(.58,.98,abs(y)))*(1.-smoothstep(.71,.99,abs(x)));
        fade*=smoothstep(.0,.42,wake)*(.29+.81*pulse)*(.47+.49*flutter);
        float alpha=fade*(.88*hair+spine+veil*.48)*(1.-.33*stripe);
        vec3 color=mix(accent,shine,clamp(.17+.79*spine+.79*hair+.21*flutter,0.,1.));
        color*=1.33+1.73*hair+.68*burst;
        gl_FragColor=vec4(color,clamp(alpha,0.,1.)); END_COLOR
      }`, 7, T.AdditiveBlending);
}
function spill(mesh, group) {
	const spill = mesh(new T.PlaneGeometry(2, 2), `
      varying vec2 uv0;
      void main(){
        uv0=position.xy;
        vec3 p=vec3(position.x*4.67,.031,position.y*3.48);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`, `
      varying vec2 uv0;
      void main(){
        vec2 st=uv0;
        float reach=.41+.28*abs(sin(tilt));
        st.x*=.56/reach;
        float dust=noise(st*vec2(11.,23.)+seed);
        float ripple=noise(st*vec2(28.,93.)+2.41*dust+vec2(.0,.21*t));
        float d=length(st)+.076*(dust-.5);
        float ring=exp(-abs(d-.57-.041*sin(3.56*t)-.049*ripple)*72.);
        float centre=exp(-abs(st.x+.073*(dust-.5))*9.-abs(st.y)*3.1);
        float fade=(1.-smoothstep(.43,.94,length(uv0)))*smoothstep(.0,.49,wake);
        float energy=.51*centre+.21*ring+.32*exp(-d*3.);
        vec3 spill=mix(accent,shine,ripple*ripple*.92);
        gl_FragColor=vec4(spill*(.74+.61*burst),energy*fade*(.43+.82*ripple)); END_COLOR
      }`, 2, T.AdditiveBlending);
	group.add(spill);
}
//#endregion
//#region src/effects/collections/rift.js
function rift(group, r, view = null) {
	const v = Math.floor(r.variant / 10), b = r.variant % 10;
	const loop = v === 4 || v === 6;
	const toon = r.style === "toon", paint = r.style === "stylized", natural = r.style === "natural";
	const lod = Math.max(0, Math.min(3, r.lod | 0)), fine = lod < 2 && r.quality !== "eco";
	const root = new T.Group();
	group.add(root);
	root.position.y = 2.74;
	root.rotation.z = [
		-.15,
		-.83,
		1.57,
		.14,
		0,
		.51,
		-.08,
		-.26
	][v];
	const u = (x) => ({ value: x });
	const m = {
		realmCode: u(r.realm ?? 1),
		realmDepth: u(r.depth ?? 1),
		t: u(0),
		phase: u(0),
		wake: u(0),
		burst: u(0),
		seed: u((r.seed ?? r.id ?? 0) % 71 * 1.13),
		wind: u(new T.Vector2()),
		base: u(new T.Color(r.colors[0])),
		accent: u(new T.Color(r.colors[1])),
		shine: u(new T.Color(r.colors[2])),
		styl: u(toon ? 3 : paint ? 2 : natural ? 1 : 0),
		amp: u(r.turbulence ?? 1),
		wide: u((r.aperture ?? 1) * [
			1.64,
			.86,
			1.41,
			1.24,
			1.85,
			1.12,
			.66,
			1.55
		][v]),
		tilt: u(root.rotation.z),
		form: u(v),
		detail: u(b)
	};
	const { noise, random: rnd } = seededVolume(r.seed ?? r.id);
	m.atlas = u(noise);
	let palette = r.colors;
	if (view) {
		m.beyond = u(view.texture);
		m.pixels = u(view.pixels);
	}
	const shared = `
    #define RIFT_DETAIL ${fine ? 1 : 0}
    uniform float t,phase,wake,burst,seed,styl,amp,wide,form,detail,tilt;
    uniform vec3 base,accent,shine;
    uniform vec2 wind;
    const float pi=3.14159265;
    float axis(float h){
      return (.12*sin(4.5*h+t*.72)+.23*(noise(vec2(h*3.1,t*.26+seed))-.5)+.095*(noise(vec2(h*14.,seed))-.5))*amp
        +.013*wind.x*h*h;
    }
    float border(float h){
      float slope=1.-abs(h);
      float profile=max(0.,slope)*(1.+.26*sin(h*5.+t*.73)*amp);
      if(form==2.)profile=1.-h*h;
      if(form==4.)profile=1.-pow(abs(h),3.);
      if(form==5.)profile*=.43+.64*abs(sin(h*6.+t));
      return pow(max(0.,profile),.68)*wide*wake;
    }
  `;
	function mesh(geo, vs, fs, order, blend = T.NormalBlending) {
		const material = fxMaterial({
			uniforms: m,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			chunks: [
				"hash21_b",
				"noise2d",
				"rot"
			],
			vertex: shared + vs,
			fragment: shared + fs.replace(/END_COLOR/g, ""),
			blending: blend
		});
		const part = new T.Mesh(geo, material);
		part.renderOrder = order;
		part.frustumCulled = false;
		root.add(part);
		return part;
	}
	aperture(mesh, r, lod, !!view);
	threshold(mesh, lod, v);
	curtains(mesh, lod, fine, rnd);
	spill(mesh, group);
	function shards(bulk) {
		const n = Math.max(1, Math.floor((bulk ? 74 : 1250) * (r.density ?? 1) * (r.quality === "eco" ? .49 : 1)));
		const geo = instancedFromOwned(bulk ? new T.OctahedronGeometry(1) : new T.PlaneGeometry(2, 2));
		const props = new Float32Array(4 * n);
		for (let i = 0; i < props.length; i++) props[i] = rnd();
		geo.setAttribute("props", new T.InstancedBufferAttribute(props, 4));
		geo.instanceCount = n;
		mesh(geo, `
      attribute vec4 props;
      varying vec3 uvw; varying float opacity,intensity;
      void main(){
        float age=fract(props.x+t*(.15+.12*props.z));
        float y=(props.y-.5)*1.93+(age-.5)*.49;
        float side=sign(props.w-.5);
        float expansion=max(0.,sin(age*pi));
        float x=border(y)*side+axis(y);
        float lift=expansion*(.11+1.6*props.z+.21*wind.x*side);
        float z=(sin(props.y*129.+t*2.)+.057*wind.y)*expansion;
        float orbit=age*3.42+props.y*7.11;
        lift+=.52*props.w*expansion;
        z+=1.46*cos(orbit)*expansion*props.z;
        vec3 p=vec3(x+side*lift*wake,2.67*y,z);
        float size=${bulk ? ".043+.19*props.z*props.w" : ".006+.015*props.z"};
        vec3 vert=position*vec3(.44+.39*props.y,${bulk ? "1.02+.65*props.z" : "3.8"},.34)*size*expansion*wake;
        vert.x+=(props.y-.5)*.49*vert.y;
        vert.xy=rot(t*(1.+props.x)+props.z*96.)*vert.xy;
        vert.yz=rot(t*3.4+props.w*20.)*vert.yz;
        opacity=expansion*smoothstep(.0,.34,wake);
        intensity=props.x+normal.y*.26+.12*sin(t*4.+props.w*80.);
        uvw=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vert,1.);
      }`, `
      varying vec3 uvw;varying float opacity,intensity;
      void main(){
        float split=abs(max(max(abs(uvw.z),abs(uvw.x)),abs(uvw.y)));
        float glimmer=pow(max(.0,sin(intensity*19.+t)),21.);
        vec3 c=${bulk ? "mix(base*.14,accent*.26,clamp(intensity,0.,1.))+shine*(glimmer*.88+.32*smoothstep(.67,.87,split))" : "mix(accent,shine,clamp(intensity,0.,1.))*2.2"};
        ${bulk && fine ? `
          vec3 q=abs(uvw);
          float seam=min(q.x,min(q.y,q.z));
          float aa=clamp(fwidth(seam),.007,.16);
          float facet=(1.-smoothstep(.0,.05+aa,seam))*(.04/(.04+aa));
          float glint=exp(-19.*abs(uvw.y+uvw.z*.34+sin(t*2.6+intensity*4.)));
          c+=mix(accent,shine,.4)*(facet+.48*glint);
        ` : ""}
        gl_FragColor=vec4(c,opacity*${bulk ? "1." : "(1.-smoothstep(.1,1.,length(uvw.xy)))"});END_COLOR
      }`, bulk ? 8 : 9, bulk ? T.NormalBlending : T.AdditiveBlending);
	}
	shards(true);
	shards(false);
	const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
	return (time, wx = 0, wz = 0, opening) => {
		const phase = time / r.duration, t = time;
		const reveal = loop ? 1 : smooth(phase, .022, .28) * (1 - smooth(phase, .75, .995));
		m.t.value = t;
		m.wind.value.set(wx, wz);
		m.phase.value = phase;
		m.wake.value = reveal * (.935 + .065 * Math.sin(t * 2.6) + (v === 3 ? .27 * Math.sin(phase * 27) : 0));
		m.burst.value = loop ? .3 : Math.exp(-Math.abs(phase - .255) * 30) + Math.exp(-Math.abs(phase - .83) * 28);
		if (view) {
			if (view.colors && view.colors !== palette) {
				palette = view.colors;
				m.base.value.set(palette[0]);
				m.accent.value.set(palette[1]);
				m.shine.value.set(palette[2]);
			}
			m.wake.value = opening;
			m.burst.value = opening * (1 - opening) * 2.65;
			root.rotation.y = 0;
		} else root.rotation.y = .27 * Math.sin(t * .66) + .07 * wx;
	};
}
//#endregion
export { rift };
