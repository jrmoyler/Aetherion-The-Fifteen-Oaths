/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar, k as rot, r as fxMaterial } from "./material.js";
import { r as lcg } from "./rng.js";
import { i as instancedPlane, n as instancedFromOwned } from "./instanced.js";
import "./geometry.js";
import { i as uniform, n as mountProfile, r as profileSamples, t as glslFloat } from "./profileBatch.js";
import * as T from "three";
//#region src/effects/collections/reliquary.js
const profiles = {
	0: [
		3,
		100,
		10,
		`
    float h=.76+1.36*j+.13*sin(t*1.58+j);
    float phi=x*tau+.48*t;
    vec2 polar=radial(phi);
    float arc=sin(phi+2.1*j);
    float size=.046+.033*pow(.5+.5*cos(phi*12.+j),5.);
    vec2 tube=radial(tau*y)*size;
    p=vec3(polar.x*(1.79-.23*j+tube.x),h+arc*.24+tube.y,polar.y*(1.79-.23*j+tube.x));
    ornament=pow(.5+.5*cos(phi*12.+j),15.);
  `
	],
	1: [
		12,
		36,
		9,
		`
    float curl=ang+.39*t+x*x*(1.13+.25*sin(ang+t));
    vec2 section=radial(y*tau);
    float breadth=.22*sin(pi*pow(x,.56))*(1.14-.62*x);
    vec2 reach=radial(curl)*(1.73+.24*d-.63*sin(x*pi)+x*x*.41+section.x*breadth);
    reach+=radial(curl+pi*.5)*section.y*breadth*.62;
    p=vec3(reach.x,.13+x*(3.45+1.53*a+.31*cos(t*3.47+ang)),reach.y);
    ornament=exp(-19.*abs(section.x))+.36*pow(x,3.);
  `
	],
	2: [
		3,
		90,
		8,
		`
    float phi=ang+4.18*x+t*2.93;
    float tube=.09*(.3+.7*sin(x*pi));
    vec2 section=radial(tau*y)*tube;
    vec2 reach=radial(phi)*(1.94-.54*x+.18*sin(3.*phi)+section.x);
    p=vec3(reach.x,.34+2.86*x+.23*sin(phi-1.59*t)+section.y,reach.y);
    ornament=.29+.58*pow(.5+.5*cos(15.*x+1.34*t),6.);
  `
	],
	3: [
		12,
		24,
		12,
		`
    float orbit=ang+t*.215;
    float v=.23+.77*x;
    vec2 section=radial(y*tau);
    float s=.55*pow(max(0.,sin(pi*x)),.73);
    vec2 corner=vec2(2.74*v,.113*sin(x*pi)+section.x*s*.77);
    vec2 reach=rot(orbit)*corner;
    p=vec3(reach,.27+sin(pi*x)*.52+section.y*s*.8);
    p.yz=rot(.18)*p.yz;
    p.y+=2.99;
    ornament=pow(.5+.5*cos(y*tau*4.),19.)+.74*pow(x,4.);
  `
	],
	4: [
		18,
		32,
		14,
		`
    float tier=step(10.,j);
    float phi=j*2.39996323+.38*t;
    float bloom=.5+.5*sin(t*1.97+ang*.67);
    float span=mix(2.69,1.37,tier);
    float bend=(.46+.47*bloom)*x;
    float shape=pow(max(0.,sin(pi*x)),.65);
    vec2 section=radial(y*tau);
    float fold=section.x*section.x;
    float w=shape*(.98-.37*tier)*section.x;
    float reach=.22+span*(.61+.39*bloom)*sin(bend*1.9)+shape*(section.y*.095-fold*.34);
    vec2 q=radial(phi)*reach+radial(phi+1.5708)*w;
    p=vec3(q.x,.09+(2.43+1.69*tier)*x*(1.-.41*bloom)+shape*.22+fold*.23*shape,q.y);
    p.xz+=wind*(.057*x*x);
    ornament=exp(-17.*abs(section.x))+.84*pow(fold,6.);
  `
	],
	6: [
		3,
		82,
		9,
		`
    float phi=ang+x*tau+t*.37;
    vec2 section=radial(tau*y);
    float radius=2.14+.078*section.x;
    p=vec3(radius*cos(phi),.116*section.y,radius*sin(phi));
    p.xy=rot((j-1.)*.89)*p.xy;
    p.xz=rot(t*.41)*p.xz;
    p.y+=2.19;
    ornament=step(.51,fract(phi*5.73))*(.21+.53*pow(section.x*section.x,4.));
  `
	],
	7: [
		3,
		83,
		9,
		`
    float phi=ang+x*tau+t*1.17;
    vec2 section=radial(tau*y)*(.12+.046*sin(8.*phi));
    float radius=1.89+.19*sin(t+j)+section.x;
    p=vec3(radius*cos(phi),section.y,radius*sin(phi));
    p.xy=rot(.52+j*.81+sin(t*.72)*.43)*p.xy;
    p.xz=rot(t*.51)*p.xz;
    p.y+=2.63;
    ornament=.17+.68*pow(.5+.5*cos(phi*9.),8.);
  `
	],
	9: [
		16,
		24,
		8,
		`
    float phi=j*2.39996323+t*.12;
    float reveal=smoothstep(.04+.14*a,.35+.19*a,phase);
    vec2 section=radial(y*tau);
    float weight=min(1.,x*7.)*(1.-.35*x)*(1.-smoothstep(.59,.999,x));
    float width=weight*(.4+.22*d);
    float radius=.59+.51*a+x*(1.75-.81*a);
    vec2 v=radial(phi)*(radius+width*section.x)+radial(phi+pi*.5)*width*section.y;
    p=vec3(v.x,.066+x*(2.08+2.61*d)*reveal,v.y);
    p.xz*=.71+.29*reveal;
    ornament=pow(.5+.5*cos(y*tau*8.),12.)+.53*pow(x,3.);
  `
	],
	10: [
		9,
		17,
		14,
		`
    float phi=ang+.47*t;
    float v=2.*y-1.;
    float width=(.47+.19*sqrt(y))*smoothstep(-.08,.27,y);
    float bow=sin(x*pi);
    float radius=2.19+.23*bow-.17*v*v;
    float u=2.*x-1.;
    vec2 q=radial(phi)*radius+radial(phi+1.570796)*u*width;
    p=vec3(q.x,1.96+.19*cos(phi*3.)+v*1.01+.23*bow*y*y,q.y);
    ornament=exp(-26.*abs(abs(u)-.88))+exp(-21.*abs(abs(v)-.88));
    ornament+=exp(-22.*abs(abs(u)+abs(v)*1.36-.61));
    ornament+=.68*exp(-21.*abs(u))+.9*exp(-19.*(u*u+v*v));
  `
	],
	11: [
		2,
		138,
		10,
		`
    float phi=1.64*tau*x+t*1.38+ang;
    vec2 section=radial(tau*y)*(.18*sin(x*pi));
    vec2 q=radial(phi)*(.5+1.08*sin(x*pi)+section.x);
    p=vec3(q.x,.09+x*4.68+section.y,q.y);
    ornament=.11+.55*pow(.5+.5*sin(x*39.+t*4.),8.);
  `
	],
	12: [
		28,
		24,
		9,
		`
    float side=mod(j,2.)<.5?-1.:1.;
    float k=(floor(j*.5)+.5)/14.;
    vec2 section=radial(tau*y);
    float beam=.084*pow(max(0.,sin(x*pi)),.68);
    float arc=sin(k*pi);
    p.x=(k-.5)*(4.15+x*1.72)+section.x*beam;
    p.y=2.84+side*arc*(1.02+x*(.47+.51*a))+.16*sin(x*4.1+t*.48+k*4.)*x;
    p.z=arc*(.49+.36*sin(pi*x)+section.y*beam)+x*x*(.2+.49*a);
    ornament=exp(-17.*abs(section.x))+.68*pow(x,3.);
  `
	],
	13: [
		6,
		68,
		10,
		`
    float ring=floor(j*.5);
    float corner=x*4.;
    float a0=floor(corner)*pi*.5;
    float phi=(mod(j,2.)<.5?1.:-1.)*t*.58+ang;
    vec2 section=radial(tau*y);
    float span=1.1+.53*ring+.088*section.x;
    p.xy=rot(phi)*mix(radial(a0),radial(a0+pi*.5),fract(corner))*span;
    p.z=(j-2.5)*.51+.067*section.y;
    p.yz=rot(.26*sin(.57*t+ang))*p.yz;
    p.y+=2.64;
    ornament=pow(.5+.5*cos(x*tau*12.),12.);
  `
	],
	14: [
		6,
		70,
		9,
		`
    float phi=ang+x*x*6.67+t*.67;
    vec2 section=radial(tau*y);
    float tube=(.012+.14*x)*sin(pi*x);
    vec2 q=radial(phi)*(2.21*(1.-x)+.46*sin(x*3.13)+section.x*tube);
    q+=radial(29.*x+ang+t)*.12*(1.-x);
    p=vec3(q.x,.029+2.22*x+.18*sin(t*1.8*x+ang)+tube*section.y,q.y);
    ornament=smoothstep(.59,.91,sin(17.*x-4.*t));
  `
	]
};
const ridgePattern = (family, shell) => family === 9 ? `
        float cut=fract(8.*y);
        float a=abs(cut-.5);
        ridge=.038+smoothstep(.43,.51,a)+.18*pow(x,3.);
        float muscle=sin(local.x*7.7+local.y*9.+local.z*5.+sin(x*13.7));
        float fault=exp(-abs(muscle)*11.);
        ridge+=fault*.46;
        ` : family === 4 ? `
        float leaf=cos(y*6.2831853);
        float vein=abs(fract(x*9.1-abs(leaf)*1.29)-.5);
        ridge=exp(-abs(leaf)*32.)+.41*exp(-vein*19.)+.91*pow(abs(leaf),15.);
        ` : shell ? `
        vec2 uv=2.*st-1.;
        float edge=max(abs(uv.x),abs(uv.y));
        float crest=abs(uv.x)+abs(uv.y)*.71;
        ridge=exp(-abs(edge-.91)*41.)+.29*exp(-abs(edge-.76)*47.);
        ridge+=.84*exp(-abs(crest-.53)*42.)+.36*exp(-abs(crest-.39)*42.);
        ridge+=.71*exp(-abs(uv.x)*31.)+1.12*exp(-52.*dot(uv,uv));
        ` : "";
const polishPattern = (family, shell) => family === 9 ? `
        float vein=abs(sin(local.y*3.1+local.x*2.7+.3*sin(7.*local.z+local.x*9.)));
        float facet=fract(8.*y);
        float spectral=pow(.5+.5*dot(n,normalize(vec3(.71,.34,-.4))),2.);
        c=mix(c,ink*.071,clamp((1.-spectral)*.69+.14*facet,0.,1.));
        c+=mix(mid,tip,.32)*exp(-17.*vein)*.45;
        c+=tip*pow(1.-facet,21.)*(.23+.61*trace);
        c+=tip*pow(x,5.)*1.11;
        ` : family === 3 ? `
        float hot=pow(.5+.5*cos(y*6.2831853*5.+sin(x*4.)),12.);
        c=mix(c,ink*.06,.51-.37*hot);
        c+=tip*(.33*hot+exp(-26.*abs(x-.71))*.41);
        ` : shell ? `
        float polish=pow(.5+.5*sin(local.z*16.+tempo+local.y),4.);
        c=mix(c,ink*.035,.59-.11*polish);
        c+=mix(mid,tip,.73)*(.69+.49*polish)*ridge;
        ` : "";
function sculpt(group, u, family, lod = 0) {
	if (!profiles[family]) return;
	const [count, n, m, law] = profiles[family];
	const scale = [
		1,
		.77,
		.55,
		.39
	][lod] ?? 1;
	const grid = instancedPlane({
		width: 1,
		height: 1,
		segX: Math.max(8, Math.round(n * scale / 4) * 4),
		segY: family === 9 ? 8 : Math.max(5, Math.round(m * scale)),
		count
	});
	const shell = family === 10;
	const material = fxMaterial({
		uniforms: u,
		transparent: true,
		side: T.DoubleSide,
		forceSinglePass: true,
		depthWrite: !shell && family !== 4,
		blending: T.NormalBlending,
		vertexChunks: ["rot"],
		vertex: `
      uniform float tempo,launch,phase,seedPhase;
      uniform vec2 wind;
      varying vec3 space,local;
      varying vec4 band;
      const float pi=3.14159265359,tau=6.28318530718;
      vec2 radial(float a){return vec2(cos(a),sin(a));}
      void main(){
        float x=uv.x,y=uv.y,j=float(gl_InstanceID),ang=tau*j/${count}.;
        float a=fract(j*.381966+seedPhase),d=fract(j*.732051+.33*seedPhase);
        float t=tempo,ornament=0.;
        vec3 p;
        ${law}
        local=p;
        p*=vec3(launch,.32+.68*launch,launch);
        space=(modelViewMatrix*vec4(p,1.)).xyz;
        band=vec4(uv,ornament,ang);
        gl_Position=projectionMatrix*vec4(space,1.);
      }`,
		fragment: `
      uniform vec3 ink,mid,tip;
      uniform float tempo,release,style,gain,seedPhase;
      varying vec3 space,local;
      varying vec4 band;
      void main(){
        vec3 n=normalize(cross(dFdx(space),dFdy(space))+vec3(.0000001));
        vec3 viewDir=normalize(-space);
        n*=sign(dot(viewDir,n));
        float r=clamp(dot(viewDir,n),0.,1.);
        float fresnel=pow(1.-r,2.7);
        vec3 h=normalize(viewDir+vec3(-.57,.79,.22));
        float anis=pow(max(.0,dot(n,h)),26.);
        float sheen=pow(max(.0,dot(n,h)),6.);
        float key=clamp(dot(n,normalize(vec3(.39,.75,.49))),0.,1.);
        vec3 d=reflect(-viewDir,n);
        float sun=pow(.5+.5*sin(d.y*11.+d.z*3.+.54*tempo),8.);
        float gleam=smoothstep(-.41,.63,d.y);
        vec2 st=band.xy;
        float x=st.x,y=st.y;
        float lobe=sin(x*21.+tempo*2.47+band.w);
        float trace=.5+.5*sin(x*5.4-tempo*2.23+band.w);
        float m=.074+.34*key+.17*gleam+.067*lobe;
        float ridge=band.z;
        ${ridgePattern(family, shell)}
        vec3 c=mix(ink*.084,mid*.36,clamp(m,0.,1.));
        c*=.31+.64*trace;
        c+=mix(mid,tip,.22)*(fresnel*.49+.21*sheen+.18*sun);
        c+=mix(mid,tip,.61)*(1.27*anis+.12*gleam*sun+.64*ridge)*(.32+.68*trace);
        c+=tip*pow(trace,39.)*.29;
        ${polishPattern(family, shell)}
        c*=.98+.24*release;
        float alpha=(.73+.22*key+.17*fresnel)*gain;
        ${family === 4 ? "alpha*=.46+.38*ridge;" : ""}
        ${shell ? "alpha*=1.12+.16*ridge;" : ""}
        if(style>2.5)c=floor(c*4.+.39)*.25;
        if(style==1.)c*=.71;
        if(alpha<.012)discard;
        gl_FragColor=vec4(max(c,vec3(0.)),min(1.,alpha));
      }`
	});
	const obj = new T.Mesh(grid, material);
	obj.renderOrder = 6;
	obj.frustumCulled = false;
	obj.name = "Empower · sculpted shell";
	group.add(obj);
}
//#endregion
//#region src/effects/collections/relic.js
function relic(group, uniforms, lod = 0) {
	const count = lod < 2 ? 24 : 12;
	const p = [], indices = [], surface = [];
	function loft(n, m, kind, point) {
		const first = p.length / 3;
		for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
			const u = i / n, v = j / m;
			const [x, y, z, bevel = 0] = point(u, v * 2 * Math.PI, i, j);
			p.push(x, y, z);
			surface.push(u, v, kind, bevel);
			if (i === n || j === m) continue;
			const k = first + i * (m + 1) + j;
			indices.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
		}
	}
	function lathe(profile, kind) {
		loft(profile.length - 1, count, kind, (u, a, i) => {
			const [y, r] = profile[i];
			return [
				r * Math.cos(a),
				y,
				r * Math.sin(a),
				0
			];
		});
	}
	lathe([
		[.046, .01],
		[.139, .166],
		[.237, .139],
		[.292, .093],
		[.315, .096]
	], 2);
	lathe([
		[.27, .086],
		[.304, .095],
		[.463, .089],
		[.712, .082],
		[.963, .107],
		[1.08, .111]
	], 1);
	for (const [h, r] of [
		[.244, .134],
		[.312, .114],
		[.368, .111],
		[.894, .109],
		[.954, .119],
		[1.029, .146]
	]) lathe([
		[h - .032, r * .77],
		[h - .016, r],
		[h + .013, r],
		[h + .028, r * .79]
	], 2);
	loft(count * 7, 6, 2, (u, a) => {
		const phi = 2 * Math.PI * 7 * u;
		const radius = .093 + .009 * Math.cos(2 * Math.PI * u) + .009 * Math.cos(a);
		return [
			Math.cos(phi) * radius,
			.37 + .53 * u + .009 * Math.sin(a),
			Math.sin(phi) * radius
		];
	});
	const blade = [
		[1.24, .177],
		[1.49, .332],
		[1.62, .341],
		[1.73, .269],
		[2.22, .228],
		[3.89, .148],
		[4.43, .101],
		[4.86, .003]
	];
	const section = [
		[0, .68],
		[.14, .72],
		[.28, 1],
		[.46, .92],
		[.79, .49],
		[.93, .27],
		[1, 0]
	];
	const quadrant = section.length - 1;
	loft(blade.length - 1, 4 * quadrant, 0, (u, a, i, j) => {
		const part = Math.floor(j / quadrant), q = j % quadrant;
		const [x, z] = section[part % 2 ? q : quadrant - q];
		const [y, width] = blade[i];
		return [
			x * width * Math.sign(Math.cos(a)),
			y,
			z * Math.sign(Math.sin(a)) * (.12 - .06 * u) * Math.min(1, width * 24),
			x
		];
	});
	for (const sign of [-1, 1]) {
		for (const level of [0, 1]) loft(count, count / 2, 2, (u, a) => {
			const lift = level ? .81 : .39;
			const reach = level ? .7 : 1.04;
			const radius = (level ? .084 : .143) * (1 - u ** 1.3) * (.83 + .27 * Math.cos(6.7 * u));
			const b = Math.sin(a) * radius;
			return [
				sign * (reach * u - .56 * u * b),
				1.25 + .094 * level + .21 * Math.sin(Math.PI * u * 1.72) + lift * u * u + b,
				radius * Math.cos(a) + level * .087 * (1 - u),
				Math.abs(Math.sin(a))
			];
		});
		for (let j = 0; j < 3; j++) {
			const radius = [
				.36,
				.259,
				.175
			][j];
			loft(4, 16, j === 2 ? 3 : 2, (u, a) => {
				const profile = [
					.012,
					.81,
					1,
					.81,
					.012
				][Math.round(4 * u)];
				const reach = radius * profile * (.81 + .19 * Math.cos(a * 4));
				return [
					Math.cos(a) * reach,
					1.306 + Math.sin(a) * reach * 1.41,
					sign * (.09 + j * .061 + u * .104),
					profile
				];
			});
		}
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
	geo.setAttribute("finish", new T.Float32BufferAttribute(surface, 4));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	const common = `
    uniform vec3 ink,mid,tip;
    uniform float tempo,gain,launch,style,release;
    varying vec4 metal;
    varying vec3 localPos,facing,view;
  `;
	const shader = fxMaterial({
		uniforms,
		transparent: true,
		side: T.DoubleSide,
		depthWrite: true,
		forceSinglePass: true,
		vertex: common + `
      attribute vec4 finish;
      void main(){
        float phi=.67*sin(tempo*1.49+.46)+.41*(1.-launch);
        float c=cos(phi),s=sin(phi);
        mat2 turn=mat2(c,s,-s,c);
        vec3 p=position;
        p.xz=turn*p.xz;
        p.y+=.21+.068*cos(tempo*2.7);
        p*=.39+.61*launch;
        metal=finish;
        localPos=position;
        vec3 n=normal;
        n.xz=turn*n.xz;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        facing=normalMatrix*n;view=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: common + `
      float stroke(float d,float w){
        float aa=clamp(.65*fwidth(d),.001,.041);
        return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,1.4*w/aa);
      }
      void main(){
        vec3 N=normalize(facing+vec3(.00001)),V=normalize(view);
        if(dot(N,V)<0.)N=-N;
        vec3 R=reflect(-V,N);
        float horizon=smoothstep(-.19,.51,R.y);
        float rim=pow(1.-clamp(dot(N,V),.0,1.),2.);
        float key=pow(max(0.,dot(R,normalize(vec3(-.72,.42,.49)))),21.);
        float band=exp(-19.*abs(R.y+.41*R.x-.36))+.34*exp(-41.*abs(R.y+.26));
        float y=localPos.y;
        float glint=exp(-12.*abs(y-5.73*fract(tempo*.46)+.71*localPos.x));
        float reveal=launch*5.26-y;
        if(reveal<-.21)discard;
        float shine=.13+.63*horizon+.51*rim+.77*band+1.36*key;
        vec3 col;
        if(metal.z<.5){
          float x=metal.w;
          float bevel=smoothstep(.71,.91,x);
          float seam=stroke(x-.31,.026);
          float line=stroke(x,.044);
          float cycle=fract(y*2.76);
          float glyph=stroke(abs(cycle-.5)+x*1.17-.212,.031);
          float symbols=(line*.53+glyph)*smoothstep(1.69,1.96,y)*(1.-smoothstep(3.41,4.1,y));
          vec3 steel=mix(ink*.22,vec3(.51,.56,.63)+.11*mid,shine);
          col=mix(steel,ink*.06+mid*.06,1.-smoothstep(.19,.28,x));
          col+=mid*(.28+seam*1.11)+tip*(1.97*bevel+symbols*2.2+glint*1.91);
          col*=.82+.18*cos(22.*x);
        }else if(metal.z<1.5){
          col=ink*.058+vec3(.019,.011,.008)*shine;
        }else if(metal.z<2.5){
          col=mix(ink*.28,mid*.83,shine)+tip*(.4*shine*shine+glint);
        }else{
          float cuts=.5+.5*cos(50.27*metal.y);
          col=mix(mid,tip,smoothstep(.23,.76,cuts*.38+shine))*(1.24+release);
        }
        col+=tip*exp(-abs(reveal)*16.)*4.;
        if(style>2.5)col=floor(col*5.+.4)*.2;
        gl_FragColor=vec4(col,gain*smoothstep(-.2,.02,reveal));
      }`
	});
	const model = new T.Mesh(geo, shader);
	model.name = "Nasycenie · inkrustowana klinga";
	model.frustumCulled = false;
	model.renderOrder = 8;
	group.add(model);
}
//#endregion
//#region src/effects/collections/empowerBatch.js
const shared = `
    uniform vec3 ink,mid,tip;
    uniform vec2 wind;
    uniform float tempo,phase,gain,launch,style,force,element,seedPhase,release;
    const float tau=6.28318530718;
    const float pi=3.14159265359;
    varying vec4 life,coord;
    ${polar}
    ${rot}
    float random2(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float air(vec2 q){
      vec2 i=floor(q),p=fract(q);p=p*p*(3.-2.*p);
      return mix(mix(random2(i),random2(i+vec2(1.,0.)),p.x),
        mix(random2(i+vec2(.0,1.)),random2(i+vec2(1.)),p.x),p.y);
    }
    vec3 ramp(float x){
      float a=sat(x);
      return mix(mix(ink,mid,smoothstep(.02,.57,a)),tip,smoothstep(.53,1.08,a));
    }
  `;
function createEmpowerBatch({ group, uniforms, detail, rand, toon }) {
	return function draw(label, count, order, vertex, fragment, { divisions = 1, add = true, sphere = false } = {}) {
		count = Math.max(1, Math.round(count));
		const attributes = profileSamples(count, rand, 0);
		mountProfile(group, instancedFromOwned(sphere ? new T.SphereGeometry(1, Math.ceil(72 * detail), Math.ceil(48 * detail)) : new T.PlaneGeometry(2, 2, divisions, 1), count, attributes), fxMaterial({
			uniforms,
			transparent: true,
			side: sphere ? T.FrontSide : T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			blending: add && !toon ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat", "hash11_empower"],
			vertex: shared + `
        attribute vec4 jitter,samples;
        void main(){
          float t=tempo,a=jitter.x,b=jitter.y,c=jitter.z,d=jitter.w;
          float e=samples.x,f=samples.y,i=samples.z,j=samples.w;
          float u=uv.x,w=position.y;
          float delta=tau*i,point=phase;
          float zoom=length(modelViewMatrix[0].xyz);
          vec3 pos=vec3(0.);
          vec2 offset=vec2(0.);
          coord=vec4(position.xy,a,b);
          life=vec4(1.,u,w,d);
          ${vertex}
          vec4 mv=modelViewMatrix*vec4(pos,1.);
          mv.xy+=offset*zoom;
          gl_Position=projectionMatrix*mv;
        }`,
			fragment: shared + `
        float stroke(float x,float width){float aa=max(fwidth(x)*.62,.00045);return 1.-smoothstep(width-aa,width+aa,abs(x));}
        void main(){
          float t=tempo,alpha=0.;
          vec2 q=coord.xy;
          vec3 col=vec3(0.);
          ${fragment}
          alpha=sat(alpha*life.x*gain);
          if(alpha<.001)discard;
          if(style==3.){
            alpha=mix(alpha,floor(alpha*5.+.45)*.2,smoothstep(.06,.22,alpha));
            col=mix(ink,floor(col*5.+.56)*.2,.95);
          }
          if(style==1.){
            col=mix(col,vec3(dot(col,vec3(.27,.62,.11))),.23);
            col*=.67;
          }
          gl_FragColor=vec4(max(col,vec3(0.)),alpha);
        }`
		}), "Wzmocnienie · " + label, order);
	};
}
//#endregion
//#region src/effects/collections/empowerRibbons.js
const curves = [
	`float band=floor(j/3.);
    float phi=tau*x+delta+t*.48;
    p.xz=polar(phi)*(1.77-.22*band);
    p.y=.81+band*1.38+.17*sin(t*2.48+band);
    p.y+=.23*sin(phi+band*2.1);
    width=.069+.019*band;`,
	`float u0=fract(t*.61+a);
    float phi=delta+x*.84+.22*t;
    p.xz=polar(phi)*(.41+1.83*(1.-x)*(1.-x)+.18*b);
    p.y=.082+x*(3.52+1.76*d);
    p.xz+=polar(11.*x+delta+t*2.)*x*.14*force;
    width=(.42+.41*c)*pow(1.-x,.64)*(.75+.25*cos(6.52*t+delta));`,
	`float phi=delta+4.18*x+t*2.93;
    p.xz=polar(phi)*(1.93-.54*x+.18*sin(3.*phi));
    p.y=.13+2.86*x+.39*b;
    p.y+=.23*sin(phi-t*1.59);
    width=.18+.24*b;`,
	`float angle=delta+t*.21;
    p=vec3(rot(angle)*vec2(.46+1.97*x,.36*sin(x*pi)),.08*sin(x*tau));
    p.y+=2.99;
    width=.21+.08*b;`,
	null,
	`float phi=x*7.58+t*1.42+delta;
    p.xz=polar(phi)*(.46+.74*sin(x*pi));
    p.y=.16+4.62*x;
    width=.041+.052*d;`,
	`float phi=delta+x*tau+t*.37;
    p.xz=polar(phi)*2.12;
    p.y=.0;
    p.xy=rot((j-1.)*.89)*p.xy;
    p.xz=rot(t*.41)*p.xz;
    p.y+=2.19;
    width=.067;`,
	`float phi=delta+x*tau+t*1.17;
    p.xz=polar(phi)*(1.88+.23*sin(t+j));
    p.y=.0;
    p.xy=rot(j*.78+sin(t*.72)*.43)*p.xy;
    p.xz=rot(.51*t)*p.xz;
    p.y+=2.63;
    width=.053+.098*d;`,
	`float side=mod(j,2.)<.5?-1.:1.;
    float row=floor(j*.5);
    float layer=row<13.?0.:row<23.?1.:2.;
    float k=row<13.?row/12.:row<23.?(row-13.)/9.:(row-23.)/5.;
    float span=1.-.245*layer;
    float unfurl=smoothstep(.09*k,.46+.09*k,phase);
    float fall=.25+.75*unfurl;
    float edge=(1.68+2.49*pow(k,.81)+.13*d)*span;
    float plume=(.56+.61*k)*sin(x*pi);
    float arc=sin(k*pi*.89);
    float start=1.77+1.62*arc+.88*k+.24*layer;
    p.x=side*((.078+(.56+.58*k)*arc)+edge*x*fall-.52*x*x*(1.-k));
    p.y=start+plume*(.55+.28*layer)+x*(-1.38+2.43*k)*span;
    p.y-=.53*sin(pi*x)*(.56-k);
    p.y+=.46*sin(2.4*t+k*2.6+.58*layer)*x*x;
    p.z=-.49*x*x+.59*sin(k*2.31)+.17*layer+.36*cos(2.3*t)*x;
    p.z+=.45*layer*(1.-x)-.31*k;
    width=(.28+.18*k)*span*(1.-.43*x);`,
	null,
	null,
	`float phi=tau*1.64*x+t*1.38+floor(j*.5)*pi;
    p.xz=polar(phi)*(.47+1.08*sin(pi*x)+.12*mod(j,2.));
    p.y=.096+4.68*x;
    width=.21;`,
	`float signY=mod(j,2.)<.5?-1.:1.;
    p.x=(x-.5)*4.85;
    p.y=2.84+signY*sin(pi*x)*(1.08+.17*floor(j*.5));
    p.z=.39*sin(pi*x);
    width=.12+.08*b;`,
	`float v=4.*x;
    float layer=floor(j/2.)+1.;
    p.xy=rot(t*(mod(j,2.)<.5?1.:-1.)*.61+delta)*mix(polar(floor(v)*pi*.5),polar((floor(v)+1.)*pi*.5),fract(v))*(.36+.41*layer);
    p.y+=2.64;
    p.z=.13*cos(4.*tau*x)+.19*layer;
    width=.071;`,
	`float phi=delta+x*x*6.67+t*.67;
    p.xz=polar(phi)*(2.21*(1.-x)+.46*sin(x*3.13));
    p.xz+=polar(29.*x+delta+t)*.12*(1.-x);
    p.y=.029+2.22*x+.18*sin(t*1.8*x+delta);
    width=.083+.12*d;`
];
function ribbonVertex(curve, is) {
	return `
    vec3 p=vec3(0.),prevPoint=vec3(0.);
    float width=.11;
    for(int ph=0;ph<2;ph++){
      float x=ph==0?max(0.,u-.003):min(1.,u+.003);
      p=vec3(0.);
      ${curve}
      float lift=sin(pi*x);
      float drift=.024*force*p.y*p.y;
      p.xz+=wind*.017*lift*p.y;
      if(element==6.)p+=lift*vec3(sin(147.*x+j),cos(89.*x+t*17.),sin(121.*x-t*12.))*.038;
      if(element==1.)p.y+=.083*sin(14.*x-t*9.+delta)*lift;
      if(element==3.)p.xz+=.12*polar(t*1.41+4.*x+delta)*lift;
      if(style==2.)p.xz+=.24*polar(t+delta+x*4.)*lift;
      if(style==1.)p.y+=.12*sin(4.21*t+delta+6.32*x)*lift;
      p.xz*=.15+.85*launch;
      p.y*=.32+.68*launch;
      if(ph==0)prevPoint=p;
    }
    vec2 tangent=(mat3(modelViewMatrix)*(p-prevPoint)).xy;
    vec2 side=vec2(-tangent.y,tangent.x)/max(.00017,length(tangent));
    float shrink=${is(8) ? "pow(max(.0,sin(pi*u)),.37)" : is(0, 6, 7, 13) ? "1." : "pow(max(0.,sin(pi*u)),.63)"};
    if(style==2.)width*=1.53;
    if(style==3.)width*=1.47;
    pos=mix(p,prevPoint,.5);
    offset=side*w*width*shrink*launch;
    life=vec4(${is(0, 1, 2, 3, 6, 7, 11, 13, 14) ? ".39" : "1."},u,w,a);
    coord=vec4(delta,b,c,j);
  `;
}
function ribbonFragment(is) {
	return `
    float u=life.y,w=life.z,h=life.w;
    float g=abs(w);
    float hair=air(vec2(u*19.7-t*1.36,w*3.4+coord.x));
    float threads=air(vec2(u*8.46+t*1.38,w*14.37+h));
    float streak=exp(-27.*abs(fract(u-t*.51-h+.5)-.5));
    float flow=w+.098*(hair-.5)+.028*sin(21.*u+t*.91);
    float edge=1.-smoothstep(.68,1.,abs(flow));
    float core=exp(-flow*flow*26.);
    float line=stroke(flow-.49+.046*threads,.031);
    float strand=stroke(flow+.38+.09*hair,.019);
    float fine=.065/(.065+fwidth(w));
    float striation=.38+.61*threads+.24*hair;
    ${is(8) ? "core+=.69*exp(-abs(g-.71)*37.);" : ""}
    alpha=(.63*core+.34*striation+.34*streak)*edge;
    if(style==1.)alpha*=.76+.4*(hair-.53);
    if(style==2.)alpha=edge*(.38+.63*smoothstep(.36,.63,threads));
    if(style==3.)alpha=stroke(g,.84);
    else alpha+=fine*(line*.41+strand*.24)*edge;
    col=ramp(.29+.47*core+.2*hair+.26*streak)*(.79+1.31*core+.49*striation+release);
    col+=tip*(line*.47+strand*.21)*fine*(.68+.46*streak);
    if(style==3.)col=mix(mix(ink,mid,stroke(g,.67)),tip,stroke(g,.29));
    if(style==2.)col=ramp(.31+.52*threads+.32*core)*1.76;
    ${is(0, 6, 7, 11, 13) ? `
    float window=.52+.48*sin(6.28318*u+coord.x*1.41+t*1.32);
    col*=.51+.31*window;
    alpha*=.77+.22*window;
    ` : ""}
    ${is(8) ? `
    // The central shaft and barbs have different anisotropic highlights.
    // Split each vane into short groups so the tip looks like down.
    float row=floor(coord.w*.5);
    float layer=row<13.?0.:row<23.?1.:2.;
    float bend=abs(w+.06*sin(pi*u+coord.y*4.));
    float joints=u*19.-bend*(1.68-u)+.073*hair+.21*coord.y;
    float part=fract(joints)-.5;
    float gap=1.-smoothstep(.02,.031+.63*fwidth(joints),abs(part));
    float notch=smoothstep(.11,.91,bend)*gap*smoothstep(.32,.68,hair);
    float barbs=.5+.5*cos(joints*19.);
    float quill=stroke(w+.04*sin(pi*u),.031+.041*(1.-u));
    float sheen=pow(max(.0,sin(u*5.7+row*.36-t*2.39)),4.);
    float sideLight=.5+.5*sign(w);
    float outer=1.-smoothstep(.64,.99,bend+.28*notch+.071*(threads-.5));
    float gilding=stroke(bend-.72-.07*(hair-.5),.041);
    float ivory=smoothstep(.57,.98,u);
    vec3 pearl=mix(ink*.26,mid,.13+.24*sideLight+.17*threads+.087*barbs);
    pearl=mix(pearl,tip,.06+.21*sheen+.31*ivory);
    pearl*=.59+.26*hair+.39*sheen+.16*layer;
    col=pearl+tip*(1.51*quill+.96*gilding+ivory*1.07)*(.71+.5*streak+.36*sheen);
    alpha=outer*(.76+.15*sideLight+.26*sheen)*(1.-.76*notch);
    alpha+=gilding*.22;
    ` : ""}
  `;
}
function empowerRibbons(draw, { family, is, detail, toon, cinematic }) {
	const curve = curves[family];
	if (!curve) return;
	const strands = [
		9,
		14,
		7,
		16,
		13,
		3,
		3,
		5,
		58,
		12,
		10,
		4,
		4,
		8,
		15
	][family];
	const divisions = Math.max(28, Math.ceil((toon ? 65 : cinematic ? 124 : 91) * detail));
	draw("pasma", strands, 7, ribbonVertex(curve, is), ribbonFragment(is), {
		divisions,
		add: !is(8)
	});
}
//#endregion
//#region src/effects/collections/empowerSeal.js
function empowerSeal(draw, { family, is }) {
	const sides = [
		6,
		5,
		3,
		8,
		8,
		4,
		6,
		3,
		12,
		7,
		9,
		2,
		16,
		8,
		5
	][family];
	const radius = [
		2.19,
		2.62,
		2.41,
		2.99,
		2.1,
		2.15,
		2.57,
		2.38,
		2.91,
		2.94,
		2.37,
		2.22,
		2.12,
		2.23,
		2.63
	][family];
	draw("seal", 1, 3, `
    float reach=.22+.78*launch;
    pos=vec3(position.x,0.,position.y)*${glslFloat(radius)}*reach;
    pos.y=.042;
    ${is(3) ? "pos.yz=rot(-1.33)*pos.yz;pos.y+=2.99;" : ""}
    ${is(13) ? "pos.yz=rot(-1.49)*pos.yz;pos.y+=2.64;" : ""}
    ${is(12) ? "pos.yz=rot(-1.56)*pos.yz;pos.y+=2.84;" : ""}
  `, `
    float r=length(q);
    if(r>1.)discard;
    float a=atan(q.y,q.x);
    float sides=${glslFloat(sides)};
    float x=(a+.21*t)/tau*sides;
    float sector=(fract(x+.5)-.5)*tau/sides;
    vec2 square=rot(-sector)*vec2(r,0.);
    float ring=stroke(r-.89,.0041)+.67*stroke(r-.916,.0023)+.79*stroke(r-.734,.0046);
    float stars=stroke(square.x-.641,.0045);
    float gate=step(.24,fract((a-.34*t)/tau*sides));
    float orbit=stroke(r-.58,.0053)*gate;
    float cut=stroke(abs(square.y)+abs(square.x-.778)-.098,.0041);
    float tick=stroke(fract(x*9.+.5)-.5,.059)*step(.81,r)*step(r,.864);
    float halo=exp(-19.*abs(r-.79));
    float pulse=exp(-29.*abs(r-fract(t*.57)));
    float energy=(ring+orbit*.73+cut+tick*.56+stars*.59)*(1.-smoothstep(.93,.99,r));
    if(style==3.)energy=1.38*(stroke(r-.81,.019)+stroke(square.x-.64,.014)+cut);
    if(style==1.)energy*=.41;
    alpha=.76*energy+.26*halo+.14*pulse+.19*exp(-r*r*5.);
    alpha*=${is(3, 12, 13) ? ".55" : ".88"};
    col=ramp(.31+.61*energy)*(.68+energy*.63+release);
  `);
}
const honeycomb = `
        vec2 hex=q*vec2(18.,10.);
        vec2 cell=vec2(1.,1.732);
        vec2 a=mod(hex,cell)-.5*cell;
        vec2 b=mod(hex+.5*cell,cell)-.5*cell;
        vec2 v=abs(dot(a,a)<dot(b,b)?a:b);
        float h=max(dot(v,vec2(.5,.866)),v.x);
        float line=stroke(h-.469,.019);
        col=ramp(.31+.48*line+.36*rim+.17*energy)*(1.12+rim+release);
        alpha=.061+.57*line+.64*rim+.11*energy;
      `;
const iris = `
        vec2 iris=coord.zw;
        float z=length(iris);

        float dilation=.206+.028*cos(t*2.74)+.087*exp(-abs(phase-.37)*13.);
        float sensitivity=1.+.21*smoothstep(.03,.34,phase);
        vec2 pupil=iris+vec2(.064*sin(t*1.37),.038*cos(t*1.54));
        float constrict=length(pupil*vec2(1.52,.68))*sensitivity;
        float angle=atan(pupil.y,pupil.x+.00001);
        float strands=air(vec2(angle*23.+sin(13.*angle)*.83,z*2.7-t*.27));
        float twist=air(vec2(angle*54.+1.78*strands,z*4.+sin(angle*7.)*.48));
        float pigment=.32*strands+.68*twist;
        float radial=exp(-19.*abs(z-.41-.086*strands));
        float ciliary=stroke(z-.78-.049*strands,.016);
        vec3 pigmentColor=ramp(.09+.65*pigment+.17*radial)*(.34+.68*strands+.53*twist);
        col=mix(ink*.013,pigmentColor,smoothstep(dilation-.02,dilation+.016,constrict));
        col=mix(col,ink*.12,smoothstep(.68,.88,z));
        col+=mix(mid,tip,.52)*(.37*radial+.88*ciliary+.63*rim);
        col+=tip*(1.1*stroke(z-.902,.012)+.5*stroke(constrict-dilation-.041,.012));
        vec2 gleam=iris+vec2(.31+.054*sin(t*.71),-.27);
        col+=tip*2.47*exp(-76.*dot(gleam,gleam));
        col+=tip*1.38*exp(-356.*dot(gleam-vec2(.17,.13),gleam-vec2(.17,.13)));
        alpha=.989;
      `;
function vortex(detail) {
	return `
        // Analytic ray intersections within the orb. Each spiral shell
        // revolves around a separate axis behind the turbulent glass.
        vec2 eye0=coord.zw;
        float chord=sqrt(max(0.,1.-dot(eye0,eye0)));
        float transmission=1.;
        vec3 light=vec3(0.);
        for(int i=0;i<${detail > .7 ? 9 : 5};i++){
          float along=(float(i)+.5)/${detail > .7 ? "9." : "5."};
          vec3 here=vec3(eye0,chord*(1.-2.*along));
          here.xz=rot(.68*t+seedPhase)*here.xz;
          here.xy=rot(.39*t)*here.xy;
          float d=length(here);
          float theta=atan(here.y,here.x+.0001);
          float vortex=abs(here.z+.22*sin(3.*theta+9.4*d+t*2.37)*d-.037*sin(theta*17.-t));
          float shock=exp(-23.*vortex)*smoothstep(.15,.43,d)*(1.-smoothstep(.78,.96,d));
          float stellar=exp(-64.*d*d)+.43*exp(-12.*abs(d-.19));
          light+=transmission*(tip*stellar*1.38+mid*shock*.93);
          transmission*=1.-.52*shock;
        }
        col=col*(.19+.49*rim)+light*.96+tip*stroke(length(eye0)-.89,.014);
        `;
}
function glass(is, detail) {
	return `
        float r=energy*.47+fine*.32+.31*rim;
        float sheet=exp(-19.*abs(energy-.52));
        float mist=air(q*vec2(8.,4.)+fine*.61+vec2(.13*t,-.26*t));
        col=ramp(r+.15*sheet)*(.27+.91*sheet+.61*rim+.37*release+.32*mist);
        col+=tip*pow(rim,2.38)*1.13;
        ${is(7) ? vortex(detail) : ""}

        alpha=.71+.29*rim;
      `;
}
function empowerSphere(draw, { is, detail }) {
	if (!is(6, 7, 12, 14)) return;
	const radius = is(6) ? 2.09 : is(12) ? .82 : is(14) ? .47 : 1.04;
	const height = glslFloat(is(6, 14) ? 2.19 : is(12) ? 2.84 : 2.63);
	const surface = is(6) ? honeycomb : is(12) ? iris : glass(is, detail);
	draw("sfera", 1, 5, `
    pos=position*${glslFloat(radius)}*launch*(1.+.037*sin(4.3*t));
    pos.xz=rot(t*.36)*pos.xz;
    pos.y+=${height};
    vec3 n=normalize(vec3(.000001)+normalMatrix*(pos-vec3(0.,${height},0.)));
    coord=vec4(uv,n.xy);
    life=vec4(1.,n.z,a,d);
  `, `
    float rim=pow(1.-sat(life.y),1.92);
    float energy=air(q*vec2(12.,7.)-vec2(t*.67,.21*t));
    float fine=air(q*vec2(41.,26.)+energy*3.1+t*.18);
    ${surface}
  `, {
		sphere: true,
		add: false
	});
}
//#endregion
//#region src/effects/collections/empowerLight.js
function empowerLight(draw, { is, toon, detail }) {
	if (!toon) {
		const upper = is(0, 3, 5, 8, 12, 13);
		draw("diffused light", detail > .61 ? 23 : 11, 4, `
      float phi=delta+tempo*(.13+.036*d);
      float radius=(.39+b*1.41)*launch;
      float y=u*(${upper ? "5.57+1.34*d" : "2.41+1.36*d"});
      float arc=(.16+.38*c)*sin(3.14159*u);
      vec2 axis=polar(phi+.23*sin(u*3.1+t*.47+delta)*force);
      pos.y=.045+y;
      pos.xz=axis*(radius*(1.-.33*u)+arc*.69)+wind*.0091*y*y;
      pos.xz+=polar(phi+1.57)*w*(.19+.23*u+.38*d);
      life=vec4((.41+.36*sin(t*1.69+delta)+.27*c),u,w,a);
    `, `
      float h=life.y;
      float shaft=exp(-life.z*life.z*3.97)*(1.-smoothstep(.76,1.,abs(life.z)));
      float v0=air(vec2(life.z*4.3+life.w*214.,h*1.82-t*.37));
      float vapor=air(vec2(life.z*9.3+v0*1.76,h*3.46-t*.61+life.w*27.));
      float height=pow(max(0.,sin(pi*h)),.72);
      alpha=height*shaft*(.018+.12*vapor+.12*release)*smoothstep(.13,.74,v0);
      col=mix(mid,tip,smoothstep(.35,.99,v0)*.62)*(.57+.59*vapor);
    `, { divisions: detail > .61 ? 16 : 9 });
	}
	draw("light", 2, 4, `
    float h=.49+.51*launch;
    pos.y=j<.5?2.16*h:.21;
    offset=position.xy*(j<.5?vec2(2.07,2.4):vec2(2.34,.38))*h;
    life=vec4(1.,j,a,b);
  `, `
    float y=length(q);
    float field=pow(max(.0,1.-y),2.6);
    float flare=exp(-abs(q.y)*41.)*exp(-abs(q.x)*3.2);
    alpha=.19*field+.19*release*flare;
    if(style==3.)alpha*=.26;
    col=mid*(.76+release);
  `);
}
function empowerParticles(draw, { is, amount, cinematic, natural, paint, eco }) {
	const power = is(1, 2, 8, 14) ? 638 : 386;
	const factor = cinematic ? 1 : natural ? .82 : paint ? .42 : .23;
	draw("particles", power * amount * factor * (eco ? .71 : 1), 9, `
    float u0=fract(a+t*(.24+.32*d));
    float alpha=smoothstep(.0,.11,u0)*(1.-smoothstep(.72,1.,u0));
    float h=u0;
    float radius=.51+1.61*c;
    float angle=delta+u0*3.1+t*.83;
    ${is(0, 3) ? "h=1.-u0;" : ""}
    ${is(7, 14) ? "radius*=1.-u0;h=.12+u0*.39;" : ""}
    ${is(2, 11) ? "angle+=u0*5.8+t*1.68;radius=1.27+.79*b;" : ""}
    ${is(1, 8, 9) ? "radius*=.69+phase*.91;" : ""}
    pos=vec3(0.,.042+4.89*h,0.);
    pos.xz=polar(angle)*radius*launch;
    pos.xz+=wind*(.11+.4*f)*u0*u0;
    pos.xz+=polar(14.*u0+delta)*.18*force;
    float scale=.014+.052*pow(e,5.);
    scale*=style>1.5?1.71:1.;
    float tail=style<1.6?(1.+d*4.71):1.;
    ${is(4) ? "if(j<24.){tail=1.;scale=.114;}" : ""}
    offset=rot(.28*sin(delta+t))*position.xy*vec2(1.,tail)*scale;
    life=vec4(alpha,u0,j,c);
  `, `
    float r=length(q);
    float star=abs(q.x*q.y)*31.+r;
    float glint=1.-smoothstep(.31,.9,star);
    float body=length(q-vec2(0.,clamp(q.y,-.35,.2)));
    float center=.36*exp(-r*r*4.8)+.68*exp(-body*body*8.6);
    alpha=center+.46*glint;
    if(style==3.)alpha=step(abs(q.x)+abs(q.y),.69);
    if(style==2.)alpha=glint;
    ${is(4) ? "if(life.z<24.)alpha=1.-smoothstep(.12,.27,min(abs(q.x),abs(q.y)));" : ""}
    col=ramp(.39+.61*life.w+.13*glint)*1.84;
  `);
}
//#endregion
//#region src/effects/collections/empower.js
const smooth = (x) => x * x * (3 - 2 * x);
const speeds = [
	1,
	1.31,
	.84,
	.72,
	.95,
	1.19,
	1.58,
	.63
];
function empower(group, r) {
	const index = Number.isInteger(r.variant) ? r.variant : r.id - 2581;
	const family = Math.floor(index / 8), material = index % 8, is = (...n) => n.includes(family);
	const cinematic = r.style === "cinematic", natural = r.style === "natural", toon = r.style === "toon", paint = r.style === "stylized";
	const duration = Math.max(.08, r.duration || 3);
	const detail = [
		1,
		.84,
		.59,
		.41
	][r.lod] ?? 1;
	const amount = Math.max(.15, Math.min(2.2, r.density ?? 1));
	const rand = lcg((r.seed ?? r.id) ^ Math.imul(index + 19, 16199));
	const [ink, mid, tip] = r.colors.map((c) => uniform(new T.Color(c)));
	const uniforms = {
		ink,
		mid,
		tip,
		wind: uniform(new T.Vector2()),
		tempo: uniform(0),
		phase: uniform(.4),
		gain: uniform(1),
		launch: uniform(1),
		style: uniform(cinematic ? 0 : natural ? 1 : paint ? 2 : 3),
		force: uniform(r.turbulence ?? 1),
		element: uniform(material),
		seedPhase: uniform(rand() * 6.28),
		release: uniform(0)
	};
	const draw = createEmpowerBatch({
		group,
		uniforms,
		detail,
		rand,
		toon
	});
	const context = {
		family,
		is,
		detail,
		amount,
		toon,
		cinematic,
		natural,
		paint,
		eco: r.quality === "eco"
	};
	empowerSeal(draw, context);
	sculpt(group, uniforms, family, r.lod);
	empowerRibbons(draw, context);
	empowerSphere(draw, context);
	if (is(5)) relic(group, uniforms, r.lod);
	empowerLight(draw, context);
	empowerParticles(draw, context);
	const speed = speeds[material];
	return (time, wx = 0, wz = 0) => {
		const progress = Math.min(1, Math.max(0, time / duration));
		const attack = smooth(Math.min(1, progress / .27));
		const decay = smooth(Math.min(1, (1 - progress) / .23));
		const t = time;
		uniforms.tempo.value = t * speed;
		uniforms.phase.value = r.loop ? .5 + .5 * Math.sin(t * 1.54) : progress;
		uniforms.gain.value = r.loop ? 1 : smooth(Math.min(1, progress / .11)) * decay;
		uniforms.launch.value = r.loop ? 1 : attack * (.65 + .35 * decay);
		uniforms.release.value = r.loop ? .28 + .25 * Math.sin(t * 4.72) : 1.66 * Math.exp(-Math.abs(progress - .33) * 15);
		uniforms.wind.value.set(wx, wz);
		group.visible = uniforms.gain.value > 0;
	};
}
//#endregion
export { empower };
