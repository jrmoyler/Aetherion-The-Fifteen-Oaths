/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { n as gateContact } from "./flames.js";
import { r as lcg, s as randomFloats } from "./rng.js";
import { t as babylonCatalog } from "./catalog12.js";
import { n as instancedFromOwned } from "./instanced.js";
import { a as dynamicAttribute } from "./ribbon.js";
import "./geometry.js";
import { t as framePoints } from "./framePoints.js";
import * as T from "three";
//#region src/packs/babylon/materials.js
function bindSurfaces(group, r, { mode, lod, detail }) {
	const [ink, ray, star] = r.colors.map((c) => new T.Color(c)), U = (value) => ({ value });
	const uni = {
		ink: U(ink),
		ray: U(ray),
		star: U(star),
		t: U(0),
		phase: U(0),
		mode: U(mode),
		chaos: U(r.turbulence ?? 1),
		strength: U(1),
		air: U(new T.Vector2()),
		center: U(new T.Vector3()),
		level: U(lod)
	};
	const head = `
    uniform vec3 ink,ray,star,center;
    uniform vec2 air;
    uniform float t,phase,mode,chaos,strength,level;
    float field(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                 mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
  `;
	function draw(g, v, f, z, blend = T.AdditiveBlending) {
		const material = fxMaterial({
			uniforms: uni,
			side: T.DoubleSide,
			transparent: true,
			forceSinglePass: true,
			depthWrite: false,
			blending: blend,
			chunks: [
				"sat",
				"hash21_a",
				"rotateBy"
			],
			vertex: head + v,
			fragment: head + f.replace("FINAL", "")
		});
		const m = new T.Mesh(g, material);
		m.renderOrder = z;
		m.frustumCulled = false;
		group.add(m);
		return m;
	}
	const gateGeo = new T.BufferGeometry(), streamGeo = new T.BufferGeometry();
	function dynamic(geo, key, n, size) {
		const a = dynamicAttribute(n, size);
		geo.setAttribute(key, a);
		return a.array;
	}
	const gp = dynamic(gateGeo, "position", 72, 3), guv = dynamic(gateGeo, "gateInfo", 72, 4);
	const gates = gateSurface(draw, gateGeo);
	const { streams, xyz, dir, style, cap } = streamSurface(draw, streamGeo, dynamic, detail);
	emitSparks(draw, r, mode);
	return {
		uni,
		gateGeo,
		streamGeo,
		gates,
		streams,
		gp,
		guv,
		xyz,
		dir,
		style,
		cap
	};
}
const gateFoam = `float age=sat((phase-.526)*4.1);
        vec2 st=rotateBy(q,.11*t+.19*sin(7.*d-t*2.));
        float grit=field(st*8.-.84*age);
        if(level<2.)grit=.61*grit+.39*field(st*19.+grit-.79*age);
        float r=d-.72+.18*(grit-.5);
        float upper=exp(-abs(r)*27.);
        float foam=exp(-abs(r+.13)*8.6)*smoothstep(.41,.69,grit);
        float jet=pow(abs(cos(a*16.+grit*3.)),14.);
        float f=upper+foam*(.42+.92*jet);
        vec3 col=mix(ink,ray,.52+grit*.39)+star*(.58*upper+.49*foam);
        if(mode==3.)f=step(.51,f);
        gl_FragColor=vec4(col*(.91+f),sat(f*p.w*strength)*(1.-smoothstep(.82,1.,d)));`;
const gateSky = `vec2 uv=rotateBy(q*.95+.112*eye.xy,1.9*d-.24*t-.34*sin(t*.39+d));
      vec2 neb=uv*3.1+.2*vec2(sin(t*.4),cos(t*.3));
      float warp=field(neb)+.5*field(neb*2.5)+.25*field(neb*6.2);
      if(level<2.)warp+=.12*field(neb*14.)+.0625*field(neb*31.);
      float dust=sat((warp-.63)*1.59);
      float arm=exp(-abs(uv.y+.14*sin(uv.x*3.8))*3.8);
      vec3 col=ink*(.18+.47*dust)+ray*(dust*dust*.35+.32*arm*dust)+star*(arm*pow(dust,3.)*.45);
      vec2 farUV=rotateBy(q+.18*eye.xy,t*.053)*41.;
      float seed=hash(floor(farUV)),r=length(fract(farUV)-.5);
      float stars=step(.876,seed)*exp(-r*r*87.)*(.44+.4*sin(27.*seed+2.6*t));
      if(level<2.){
        vec2 nearUV=rotateBy(q+.38*eye.xy,-t*.04)*16.;
        float v=hash(floor(nearUV));
        vec2 delta=abs(fract(nearUV)-.5);
        stars+=step(.93,v)*exp(-20.*min(delta.x,delta.y)-6.*max(delta.x,delta.y))*(1.9+sin(v*74.+t));
      }
      col+=mix(ray,star,.84)*stars*2.7;`;
function gateSurface(draw, gateGeo) {
	return draw(gateGeo, `
    attribute vec4 gateInfo; varying vec4 p; varying vec3 eye;
    void main(){
      p=gateInfo;
      vec4 mv=modelViewMatrix*vec4(position,1.);
      eye=normalize(-mv.xyz)*mat3(modelViewMatrix);
      gl_Position=projectionMatrix*mv;
    }
  `, `
    varying vec4 p;varying vec3 eye;
    void main(){
      vec2 q=p.xy;
      float type=p.z;
      float d=length(q),a=atan(q.y,q.x+.00001);
      if(type==5.){
        ${gateFoam}
      }else{
      if(type==1.)d=max(abs(q.x),abs(q.y))+.21*min(abs(q.x),abs(q.y));
      else if(type==2.)d=abs(q.x)+abs(q.y);
      else if(type==3.)d=length(vec2(q.x,q.y+.12*sin(5.*q.x+t)+.071*sin(14.*q.x-t*2.)));
      else if(type==4.)d+=.12*cos(a*7.+t*.67);
      float rimNoise=field(q*8.+t*.43)-.5;
      d+=rimNoise*(.036+.052*chaos);
      if(d>1.17)discard;
      ${gateSky}
      float edge=abs(d-.88);
      float aa=max(.002,.49*fwidth(d));
      float line=exp(-edge/(.009+aa))+.52*exp(-abs(d-.98)/(.006+aa));
      if(level<2.&&mode<2.){
        float swirl=field(rotateBy(q,t*.37+d*2.)*31.);
        float peel=abs(d-.925-.029*sin(12.*a+2.*t)-.071*(swirl-.5));
        line+=.44*exp(-peel/(.003+aa))*(.48+swirl);
      }
      float fire=exp(-edge*7.7)*(.29+.94*field(q*22.-t*1.9));
      float bright=pow(abs(sin(a*12.+t*1.4+d*3.)),14.);
      if(mode==3.){
        col=floor(col*8.)/8.;
        line=step(edge,.032);
        fire=step(.43,fire)*.36;
      }
      col+=ray*fire*1.6+star*line*(1.28+bright*1.44);
      if(mode==2.)col+=ray*.18*(.5+.5*cos(d*51.-6.*t));
      else if(mode==1.)col*=.77;
      gl_FragColor=vec4(col,(1.-smoothstep(.97,1.15,d))*p.w*strength);
      } FINAL
    }
  `, 4, T.NormalBlending);
}
function streamSurface(draw, streamGeo, dynamic, detail) {
	const cap = detail ? 5632 : 3072;
	const xyz = dynamic(streamGeo, "position", cap * 2, 3), dir = dynamic(streamGeo, "flow", cap * 2, 3), style = dynamic(streamGeo, "paint", cap * 2, 4);
	const ids = new Uint16Array(cap * 6);
	for (let i = 0; i < cap - 1; i++) {
		const j = i * 2, at = 6 * i;
		ids[at] = j;
		ids[at + 1] = j + 1;
		ids[at + 2] = j + 2;
		ids[at + 3] = j + 2;
		ids[at + 4] = j + 1;
		ids[at + 5] = j + 3;
	}
	streamGeo.setIndex(new T.BufferAttribute(ids, 1));
	return {
		streams: draw(streamGeo, `
    attribute vec3 flow;
    attribute vec4 paint;
    varying vec4 shape;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vec2 d=(mat3(modelViewMatrix)*flow).xy;
      vec2 side=vec2(-d.y,d.x)/max(.00001,length(d));
      float w=paint.y*(mode==1.?.79:mode==2.?1.21:1.);
      mv.xy+=side*w*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      shape=paint;
    }
  `, `
    varying vec4 shape;
    void main(){
      float u=shape.z,y=shape.x;
      float d=abs(y),f=shape.w;
      float power=abs(f);
      float spark=0.;
      if(f<0.){
        d=length(vec2(y,u*2.-1.));
        spark=exp(-18.*d)*3.;
        d*=1.24;
      }else if(power>1.5){
        float n=field(vec2(u*19.-t*3.,y*5.+t))-.5;
        d=abs(y+.18*chaos*n);
        float band=sin(55.*u-18.*t+14.*n+y*19.);
        float aa=sat(1.-fwidth(band)*.57);
        spark=exp(-abs(band)*4.8)*.55*aa+exp(-d*19.)*1.52;
        if(level<2.&&mode<2.){
          float curl=field(vec2(31.*u-t*5.,y*3.6+n*2.));
          float skin=abs(y+.13*n+.18*(curl-.5));
          float thread=abs(skin-.37-.082*sin(u*26.+t*7.));
          spark+=exp(-thread*35.)*(.44+.51*curl);
          d=mix(d,skin,.6);
        }
        d=max(.0,d+n*.078);
        power*=.49;
      }
      float core=exp(-d*6.8);
      if(f>0.&&level<2.&&mode<2.){
        float stream=field(vec2(u*15.-4.7*t,y*3.27));
        d=abs(d+.13*(stream-.5));
        power*=.78+.34*stream;
        spark+=.14*stream*exp(-abs(.55-d)*16.);
      }
      float glow=pow(max(0.,1.-d),2.);
      float flicker=.88+.093*sin(46.*u-4.1*t+.93*sin(32.*u+3.*t));
      vec3 c=mix(ray,star,sat(core+spark*.59))*(1.31+core*2.+spark);
      if(mode==1.)c=mix(c,ray,.52);
      if(mode==2.)glow*=.76+.24*cos(d*15.+u*2.);
      if(mode==3.){glow=step(d,.37);c=mix(ray,star,step(d,.13));}
      gl_FragColor=vec4(c,sat(glow*power*flicker*strength));FINAL
    }
  `, 9),
		xyz,
		dir,
		style,
		cap
	};
}
function emitSparks(draw, r, mode) {
	const sparks = instancedFromOwned(new T.PlaneGeometry(2, 2));
	const count = Math.max(32, Math.round((r.density ?? 1) * (mode === 0 ? 635 : mode === 3 ? 126 : 342)));
	sparks.instanceCount = count;
	sparks.setAttribute("particle", new T.InstancedBufferAttribute(randomFloats(4 * count, lcg(r.seed ?? r.id)), 4));
	draw(sparks, `
    attribute vec4 particle;
    varying vec4 light;
    void main(){
      float x=particle.x,y=particle.y,z=particle.z,w=particle.w;
      float a=6.283*y;
      float age=fract(x+.143*t);
      vec3 p,v;
      if(z<.65){
        age=sat((phase-.526-.082*x)/(.32+.19*z));
        v=vec3(cos(a)*(.6+3.*w),1.2+5.*x,sin(a)*(.6+3.*w));
        p=center+v*age;
        float ground=p.y-age*age*5.7;
        p.y=max(0.,ground)+.14*max(0.,-ground)*exp(-abs(ground));
        v.y-=11.4*age;
        if(ground<0.)v.y*=-.14;
      }else{
        a+=2.*age+t*.32;
        float rad=(1.-age)*3.95;
        p=vec3(rad*cos(a),.13+4.8*age,rad*sin(a));
        v=vec3(-sin(a),1.41,cos(a));
      }
      p.xz+=.12*air*age*age+.063*chaos*sin(p.yx*4.+t);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 dir=(mat3(modelViewMatrix)*v).xy;dir/=max(.001,length(dir));
      float size=(mode==3.?.021:.005)+.023*w*w;
      mv.xy+=(dir*position.y*(2.5+3.*z)+position.x*vec2(-dir.y,dir.x))*size*length(modelViewMatrix[0].xyz);
      light=vec4(position.xy,clamp(sin(age*3.14159),0.,1.),w);
      gl_Position=projectionMatrix*mv;
    }
  `, `
    varying vec4 light;
    void main(){
      float d=abs(light.x)+light.y*light.y;
      if(mode<2.)d=mix(d,length(vec2(light.x,light.y*.82)),.43);
      float a=mode==3.?step(d,.86):exp(-3.3*d);
      gl_FragColor=vec4(mix(ray,star,light.w)*3.5,a*light.z*strength);FINAL
    }
  `, 11);
}
//#endregion
//#region src/packs/babylon/cast.js
const { sin: S$2, cos: C$2, PI: pi$2 } = Math, tau$2 = 2 * pi$2;
function bindCast(ctx) {
	const { frame, scene, steps, add, polar, each, both, down, portal, path, line, arc, rune, links, shard, floor, up, left, right } = ctx;
	return function cast(g, b) {
		const { t } = frame;
		let A = up, B = floor;
		const z = 1 - .42 * b, d = t * .41;
		switch (scene.source) {
			case "sun":
				portal(A, 1.56 * g, 1.56 * g, {
					type: 0,
					spin: 0,
					tilt: .53
				});
				rune(A, 1.71 * g, d, .53);
				each(16, (a, i) => shard(polar(A, 1.57 * g, a + d, .53), polar(A, (i % 2 ? 2.16 : 1.88) * g, a + d, .53), .046));
				break;
			case "fault":
				A = [
					-.32,
					3.86,
					-.65
				];
				B = [
					1.29,
					.17,
					.42
				];
				portal(A, g * 3.47, g * .85 * z, {
					type: 3,
					spin: .18
				});
				both((i) => path(steps, .073, 1.02, (v) => add(A, (v - .5) * 7.8 * g, ((v - .5) * 1.45 + .91 * i * S$2(v * pi$2) + .23 * S$2(v * 27 + t)) * g), .84));
				break;
			case "twins":
				A = left;
				B = right;
				both((i) => {
					const p = i < 0 ? A : B;
					portal(p, 1.25 * g, 1.25 * g, {
						type: 0,
						spin: 0,
						tilt: .14 * i
					});
					rune(p, 1.33 * g, d * i, .14 * i);
					arc(p, 1.62 * g, d * i, 4.31, .11, {
						tilt: .14 * i,
						bright: .88,
						fade: .84
					});
				});
				break;
			case "tidal":
				A = [
					-2.76,
					.46,
					0
				];
				B = [
					2.76,
					.46,
					0
				];
				both((i) => {
					const p = i < 0 ? A : B;
					portal(p, 1.67 * g, 1.61 * g, {
						type: 0,
						spin: 0,
						tilt: 1.24
					});
					each(3, (a, j) => arc(add(p, 0, j * .14), g * (1.9 - j * .24), a + t * i, 4, .082, {
						tilt: 1.26,
						bright: .94,
						fade: .87
					}));
				});
				break;
			case "iris":
				A = [
					0,
					3.62,
					-.52
				];
				portal(A, g * 2.15, 1.43 * g * z, {
					type: 0,
					spin: 0,
					tilt: .1
				});
				both((i) => path(steps, .154, 1, (v) => add(A, (v - .5) * 5.82 * g, i * g * S$2(v * pi$2) * 1.49 * z), .87));
				portal(add(A, .25 * S$2(t), 0, .21), .34 * g, 1.27 * g * z, { type: 2 });
				break;
			case "locks":
				A = [
					0,
					3.69,
					-.38
				];
				portal(A, g * 1.58, g * 1.58, {
					type: 1,
					spin: pi$2 / 4
				});
				rune(A, g * 1.73, d);
				both((i) => {
					const p = add(A, i * 1.44 * g, 0, .12);
					links(add(A, i * 4.44 * g, 1.56, .16), p, .9 * (1 - b));
					shard(p, add(p, i * .45, .67), .11);
				});
				break;
			case "lily":
				A = [
					0,
					3.6,
					-.61
				];
				portal(A, 1.66 * g, 1.66 * g, { type: 4 });
				each(7, (a, i) => path(Math.floor(steps * .55), .072, .96, (f) => polar(A, g * (.76 + 1.6 * S$2(f * pi$2)), a + .59 * (f - .5) + d * .67, .12), .65));
				break;
			case "abyss":
				A = [
					0,
					3.62,
					-.75
				];
				portal(A, g * 1.86, g * 1.86);
				each(5, (a) => path(steps, .125, .79, (f) => polar(A, g * (1.67 + f * 1.42), a + f * 2.74 - t, .25 * S$2(5 * f)), .94));
				break;
			case "kite":
				A = [
					-1.6,
					3.55,
					-.39
				];
				B = [
					1.71,
					.26,
					.45
				];
				portal(A, 1.93 * g, 2.21 * g, { type: 2 });
				each(4, (a, i) => {
					const p = polar(A, g * (i % 2 ? 2.13 : 1.87), a);
					line(p, polar(A, g * (i % 2 ? 1.87 : 2.13), a + down), .068);
					shard(p, polar(A, g * 2.46, a), .08);
				});
				break;
			case "furnace":
				A = [
					0,
					3.82,
					-.56
				];
				for (let i = 3; i >= 0; i--) {
					const p = add(A, 0, i * .53);
					const R = g * (1.16 + i * .23 - .19 * S$2(t * 2 + i));
					if (i === 0) portal(p, R, R, {
						type: 0,
						spin: 0,
						tilt: 1.08
					});
					arc(p, R, 0, tau$2, .14, { tilt: 1.08 });
					arc(p, R * 1.13, d * (i % 2 ? 1 : -1), 4.4, .046, { tilt: 1.08 });
				}
				break;
			case "spire":
				A = [
					-2.2,
					4.66,
					-.34
				];
				B = [
					1.6,
					.14,
					.12
				];
				portal(A, g, g, { type: 2 });
				both((i) => {
					line(add(A, i * 1.04 * g, -4.55), A, .097);
					for (let j = 1; j <= 4; j++) shard(add(A, i * .23 * j * g, -j), add(A, i * .41 * j * g, -j + .66), .092);
				});
				break;
			case "steps":
				A = [
					-1.9,
					4.31,
					-.62
				];
				B = [
					1.64,
					.21,
					.13
				];
				portal(A, g * 1.13, g * 1.13, { type: 1 });
				for (let i = 0; i < 7; i++) {
					const p = add(A, 0, -.96 - .47 * i, i * .16);
					each(4, (a) => line(polar(p, (1.27 + i * .31) * g, a + .69, down), polar(p, (1.27 + i * .31) * g, a + .69 + down, down), .065));
				}
				break;
			case "roots":
				A = [
					-2.44,
					1.68,
					-.35
				];
				B = [
					1.58,
					.22,
					.46
				];
				portal(A, 1.16 * g, 1.32 * g, { type: 4 });
				each(9, (a, i) => path(22, .081, .88, (f) => add(A, (.45 + 1.35 * f) * C$2(a) * g + .089 * S$2(f * 9 + i + t), -1.62 * f, 1.35 * S$2(a) * f), .61));
				break;
			case "moon":
				A = [
					1.22,
					3.77,
					-.7
				];
				B = [
					-1.26,
					.51,
					.28
				];
				portal(A, 1.9 * g, 1.9 * g);
				both((i) => arc(add(A, i * .34, 0, .12), g * 1.71, .63 + d * i, 3.91, .28, {
					tilt: .26,
					bright: .92,
					fade: 1
				}));
				break;
			case "eclipse":
				A = [
					0,
					3.58,
					-.8
				];
				portal(A, 1.92 * g, 1.92 * g);
				portal(add(A, .46 * C$2(d), .21, .16), 1.53 * g, 1.53 * g);
				each(4, (a, i) => arc(A, g * (2.08 + i * .1), a - d, 2.4, .11, {
					tilt: .17,
					bright: .85,
					fade: .96
				}));
				path(28, .086, .78, (v) => add(A, (v - .5) * 8.73 * g), 1);
				break;
			case "horns":
				portal(A, 1.27 * g, 1.27 * g, {
					type: 1,
					spin: .785
				});
				both((i) => {
					for (let j = 0; j < 3; j++) path(32, .11 - j * .025, .93, (f) => add(A, i * g * (.37 + (2.56 + j * .22) * f), 1.46 * f - 1.57 * S$2(f * pi$2), .47 * f), .86);
				});
				break;
			case "pendulum":
				A = [
					1.71 * S$2(d * 2),
					3.35 + .53 * Math.abs(C$2(d * 2)),
					-.38
				];
				links([
					0,
					5.97,
					-.53
				], A, .16);
				portal(A, 1.19 * g, 1.22 * g, {
					type: 2,
					spin: d
				});
				rune(A, 1.24 * g, d);
				B = [
					-.83 * A[0],
					.22,
					.44
				];
				break;
			case "basin":
				A = [
					0,
					4.21,
					-.59
				];
				portal(A, 2.84 * g, 2.84 * g, {
					type: 0,
					spin: 0,
					tilt: 1.2
				});
				for (let i = 0; i < 5; i++) arc(add(A, 0, .26 * i), g * (2.91 - .17 * i), 0, tau$2, .052, { tilt: 1.2 });
				break;
			case "pylons":
				A = [
					-2.52,
					3.94,
					-.5
				];
				B = [
					2.52,
					1.19,
					.28
				];
				both((i) => {
					const p = add(floor, i * 2.52);
					shard(p, add(p, 0, 5.22 * g), .46);
					portal(i < 0 ? A : B, g * 1.11, g * 1.11, { type: 2 });
					for (let j = 0; j < 4; j++) arc(add(p, 0, .63 + 1.19 * j), g * .71, d, 5.5, .072, { tilt: down });
				});
				break;
			case "wheel":
				A = [
					1.38,
					3.45,
					-.41
				];
				B = [
					-1.76,
					.18,
					.64
				];
				portal(A, 1.42 * g, 1.42 * g);
				rune(A, 2.12 * g, d);
				each(12, (a) => line(polar(A, 1.24 * g, d + a), polar(A, 2.1 * g, d + a + .13), .089));
				break;
		}
		return [A, B];
	};
}
//#endregion
//#region src/packs/babylon/launch.js
const { sin: S$1, cos: C$1, PI: pi$1, min } = Math, tau$1 = 2 * pi$1;
function bindLaunch(ctx) {
	const { frame, scene, detail, steps, u, add, between, polar, each, both, down, portal, path, line, flare, arc, rayBeam, links, shard } = ctx;
	return function launch(a, b, g, z) {
		const { t, h, wx, wz } = frame;
		if (z < .002) return;
		const end = between(a, b, g), at = (v) => between(a, b, v * g);
		const w = .41 * z;
		flare(a, .48 + z * .91, 1.22);
		switch (scene.flight) {
			case "lance":
				rayBeam(a, end, w * 1.41);
				both((i) => path(steps, .09, .89, (v) => add(at(v), i * v * .58 * z, .12 * S$1(v * 12 + t), .24 * C$1(v * 8)), .78));
				break;
			case "braid":
				both((i) => path(steps, w * .68, 2.1, (f) => add(at(f), i * .7 * S$1(f * 10 - 3 * t) * S$1(f * pi$1), 0, i * .7 * C$1(f * 10 - 3 * t) * S$1(f * pi$1)), .47));
				for (let i = 1; i < 5; i++) arc(at(i / 5), .67 * S$1(pi$1 * i / 5), i + t, 4.19, .042, { tilt: down });
				break;
			case "zig": {
				const q = Math.floor(t * 13) + .91 * u(t * 13 % 1, .52, 1);
				const bolt = (v, j) => add(at(v), S$1(v * pi$1) * S$1(v * 67 + q + j) * .38, S$1(v * pi$1) * C$1(v * 39 - q + j) * .31, .2 * S$1(v * 117 + q));
				path(detail ? 78 : 39, w * .37, 2.12, (v) => bolt(v, 0));
				path(27, w * 1.47, .43, (v) => bolt(v, 0));
				if (detail) for (let i = 0; i < 5; i++) path(12, .054, .78, (v) => add(bolt((i + .5 + v * .63) / 6, 0), v * .56 * S$1(i + q), v * .78 * C$1(2 * i + q)), .73);
				break;
			}
			case "arch":
				each(5, (s, i) => path(steps, w * (i ? .19 : .82), i ? .83 : 1.9, (v) => {
					const f = v * g, e = S$1(f * pi$1);
					return add(at(v), .32 * e * C$1(s + t), e * (2.5 + .51 * S$1(s + t)), e * S$1(s + t));
				}, .37));
				break;
			case "bite":
				both((i) => {
					const p = add(at(.48), 1.29 * i, .57);
					shard(a, p, w * .63);
					shard(p, end, w * .85);
					path(steps, w * .53, .86, (v) => add(at(v), i * 1.38 * S$1(v * pi$1), .57 * S$1(v * pi$1)), .83);
				});
				break;
			case "chain":
				links(a, end, .23 + .24 * S$1(t * 3), .207);
				both((i) => line(add(a, i * .3), end, .074 * z, .64));
				shard(at(.77), end, .24);
				break;
			case "flute":
				rayBeam(a, end, w * .61);
				for (let i = 0; i < 9; i++) {
					const v = (i + t * 3) % 9 / 9;
					arc(at(v), (.31 + v * 1.11) * z, 0, tau$1, .022 + .087 * v, {
						tilt: 1.21,
						bright: .89
					});
				}
				break;
			case "spiral":
				each(3, (s) => path(steps, w * .48, 1.8, (f) => polar(at(f), z * (1.29 - .99 * f), s + f * 10 - t * 2.7, 1.31), .83));
				break;
			case "arc": {
				const angle = Math.atan2(end[1] - a[1], end[0] - a[0]);
				const p = polar(end, -1.62, angle);
				for (let i = 0; i < 4; i++) arc(p, 1.62 - i * .15, angle - 1.42, 2.84, i ? .045 : w, {
					tilt: .24,
					bright: i ? .9 : 1.93,
					fade: 1
				});
				both((i) => line(a, polar(p, 1.62, angle + i * 1.41), .066 * z, .69));
				break;
			}
			case "drill":
				rayBeam(a, end, w);
				each(3, (s) => path(steps, w * .42, 2.05, (v) => polar(at(v), z * (1 - v) * 1.53, s + v * 18 - t * 4, 1.31), .42));
				break;
			case "refract": {
				const p = at(.32);
				rayBeam(a, p, w);
				each(6, (s) => {
					const f = polar(at(.71), 1.24 * z, s + t, .72);
					line(p, f, .11 * z, 1.03);
					line(f, end, .15 * z, 1.21);
					flare(f, .62 * z);
				});
				break;
			}
			case "rake":
				for (let i = 0; i < 7; i++) {
					const f = S$1(h * 15 - .13 * i);
					const p = add(end, 1.78 * f, .01, .77 * C$1(h * 15 - .13 * i));
					if (!i) rayBeam(a, p, w * .82);
					else line(a, p, .09 * z, .83 - i * .09);
					flare(p, .49 * z);
				}
				break;
			case "vein":
				path(steps, w * .63, 1.89, (f) => add(at(f), .29 * S$1(f * 9 + t) * S$1(f * pi$1), .33 * S$1(f * 12) * S$1(f * pi$1)), .61);
				for (let i = 0; i < 8; i++) {
					const d = (i + .5) / 9, p = add(at(d), .29 * S$1(d * 9 + t) * S$1(d * pi$1), .33 * S$1(d * 12) * S$1(d * pi$1));
					path(18, .052 * z, .91, (v) => add(p, v * .84 * S$1(i * 4), v * 1.27 + .11 * S$1(v * 10), v * .34), .75);
				}
				break;
			case "orbit":
				each(3, (s, i) => {
					const atAngle = (f) => polar(at(f), 1.33 * S$1(f * pi$1), s + 7 * f + t * 1.86, .99);
					path(steps, w * .27, .92, atAngle, .53);
					const p = atAngle(.24 + .54 * (.5 + .5 * S$1(t + s)));
					portal(p, .27 * z, .27 * z);
					flare(p, .62 * z);
				});
				break;
			case "cut":
				path(steps, w * .63, 1.86, (v) => add(at(v), .53 * S$1(v * pi$1), 0, .41 * S$1(v * pi$1)), .81);
				for (let i = 0; i < 5; i++) {
					const p = at(.14 + .17 * i), f = (-.63 + .23 * S$1(i)) * (i % 2 ? 1 : -1);
					path(22, w * (i === 2 ? .76 : .27), 1.22, (v) => polar(p, z * (2 * v - 1) * (2.66 - .37 * i), f + .19 * (v - .5)), .98);
				}
				break;
			case "spear":
				shard(a, end, w * .91);
				both((i) => {
					shard(at(.74), add(at(.51), .64 * i), w * .26);
					line(add(at(.36), .17 * i), end, .045 * z, .89);
				});
				arc(at(.74), .67 * z, t, tau$1, .087, { tilt: 1.15 });
				break;
			case "pendulum": {
				const p = add(end, 1.39 * S$1(t * 2.7), .71 * (1 - C$1(t * 2.7)));
				links(a, p, .18);
				portal(p, .49 * z, .49 * z, {
					type: 2,
					spin: t
				});
				arc(a, Math.hypot(p[0] - a[0], p[1] - a[1]), -2.42, 1.88, w * .38, {
					tilt: .15,
					bright: .95,
					fade: .97
				});
				break;
			}
			case "rain":
				for (let i = 0; i < (detail ? 51 : 26); i++) {
					const v = (t * .63 + i * .174) % 1, x = S$1(i * 52) * 1.81, y = C$1(i * 41) * 1.33;
					line(add(at(v), x, 0, y), add(at(min(1, v + .17)), x + .046 * wx, 0, y + .045 * wz), (.034 + .036 * (i % 3)) * z, .93);
				}
				break;
			case "ribbon":
				for (let i = -6; i <= 6; i++) path(steps, .042 * z, .71, (v) => add(at(v), (.47 * i / 6 + 1.12 * S$1(v * 8 - t * 2)) * S$1(pi$1 * v), .092 * i * S$1(pi$1 * v) * S$1(v * 5), .66 * C$1(v * 8 - t * 2)), .82);
				break;
		}
		flare(end, 1.28 * z, 1.07);
	};
}
//#endregion
//#region src/packs/babylon/finish.js
const { sin: S, cos: C, PI: pi } = Math, tau = 2 * pi;
function bindFinish(ctx) {
	const { frame, scene, steps, add, polar, each, both, down, portal, path, line, flare, arc, rune, shard } = ctx;
	return function finish(p, g, b) {
		const { t, wx, wz } = frame;
		if (g < .003) return;
		const R = g * (1 + b * .72), at = add(p, 0, .071);
		flare(p, 1.64 * g, .91);
		switch (scene.impact) {
			case "crater":
				for (let i = 0; i < 4; i++) arc(at, (2.21 - .35 * i) * R, t + i, 5.6, .15 - i * .029, {
					tilt: down,
					bright: .83,
					fade: .43
				});
				each(14, (a) => line(polar(at, 1.72 * R, a, down), polar(at, 2.61 * R, a + .083, down), .068 * g));
				break;
			case "petals":
				each(11, (a, i) => path(27, .077 * g, .87, (f) => polar(add(at, 0, .65 * g * S(f * pi)), R * 2.27 * S(f * pi), a + .59 * (f - .5) + .37 * t, 1.1), .83));
				break;
			case "fence":
				for (let i = -7; i <= 7; i++) {
					const x = i * .34 * R;
					path(13, .081 * g, .91, (v) => add(at, x + .092 * S(v * 37 + i + t * 20), v * (1.26 + .73 * S(i + t)) * g, .23 * S(i * 3)), .54);
				}
				break;
			case "wave":
				for (let i = 0; i < 6; i++) path(steps, .093 * g, .8, (f) => polar(add(at, 0, .093 * S(f * 31 + t * 3)), R * (.81 + .41 * i + .19 * S(f * 12 + t)), tau * f, down), .49);
				break;
			case "cuts":
				for (let i = -2; i <= 2; i++) path(17, .133 * g, 1.74, (v) => add(at, (i * .79 + 1.47 * (v - .5)) * R, .07 + v * 1.36 * g, (v - .5) * 1.26), .96);
				break;
			case "prison":
				each(9, (a) => path(23, .088 * g, .95, (v) => polar(add(at, 0, v * 2.26 * g), R * 1.41 * (1 - .83 * v ** 3), a + v * .54, down), .31));
				rune(at, 1.54 * R, t, down);
				break;
			case "well":
				portal(at, R * 1.73, R * 1.73, {
					type: 0,
					spin: 0,
					tilt: 1.39
				});
				each(5, (a) => path(steps, .139 * g, 1, (v) => polar(at, (2.57 - 2.28 * v) * R, a + v * 4.11 - t, 1.42), .91));
				break;
			case "wings":
				both((i) => {
					for (let j = 0; j < 9; j++) shard(at, add(at, i * R * (1.31 + j * .15), g * (2.63 - .23 * j), .34 * C(j)), .087 * g);
				});
				break;
			case "lava":
				each(10, (a, j) => path(21, .12 * g, 1, (v) => polar(at, 2.36 * v * R, a + .12 * S(v * 24 + j), down), .62));
				break;
			case "shard":
				each(12, (a, j) => {
					const p = polar(at, R * .57, a, down);
					shard(p, polar(add(at, 0, (1.98 + .78 * S(j * 13)) * g), 1.4 * R, a + .26, down), .15 * g);
				});
				break;
			case "wall":
				for (let i = -4; i <= 4; i++) {
					const x = .53 * i * R, h = (1.74 + .48 * S(i * 4)) * g;
					both((s) => line(add(at, x + .19 * s * R), add(at, x + .19 * s * R, h), .081 * g));
					line(add(at, x - .19 * R, h), add(at, x + .19 * R, h), .083 * g);
				}
				break;
			case "tree":
				for (let i = 0; i < 8; i++) {
					const p = add(at, 0, (1.59 - .14 * i) * g), z = (i % 2 ? 1 : -1) * R;
					const v = add(p, z * (.64 + .13 * i), .76 * g, .47 * C(i));
					shard(at, p, .096 * g);
					shard(p, v, .061 * g);
					both((s) => line(v, add(v, .37 * s * R, .51 * g), .045 * g));
				}
				break;
			case "halo":
				rune(add(at, 0, 1.37 * g), R * 1.53, t * .66, .9);
				each(3, (a) => arc(add(at, 0, 1.37 * g), R * 1.83, a + t, 1.86, .13, {
					tilt: .9,
					bright: .95,
					fade: .82
				}));
				break;
			case "rift":
				portal(add(at, 0, 1.09 * g, .42), 2.71 * R, .94 * g, {
					type: 3,
					spin: -.17
				});
				both((i) => path(steps, .089 * g, .91, (v) => add(at, 5.95 * R * (v - .5), g * (1.04 - (v - .5) + i * S(pi * v) * .97 + .19 * C(v * 23 + t)), .44), .84));
				break;
			case "cross":
				each(4, (a) => shard(at, polar(at, 2.46 * R, a + pi * .24, 1.31), .19 * g));
				arc(at, 1.14 * R, t, tau, .062, { tilt: 1.31 });
				break;
			case "net":
				each(9, (a) => line(at, polar(at, 2.03 * R, a, down), .043 * g));
				for (let i = 1; i < 5; i++) each(9, (a) => line(polar(at, .51 * i * R, a, down), polar(at, .51 * i * R, a + tau / 9, down), .036 * g));
				break;
			case "crown":
				rune(at, 1.49 * R, t, down);
				each(10, (a, i) => {
					const p = polar(at, 1.43 * R, a, down), b = polar(add(at, 0, g * (i % 2 ? 1.32 : 1.91)), 1.71 * R, a, down);
					shard(p, b, .21 * g);
					flare(b, .32 * g);
				});
				break;
			case "veil":
				for (let i = -12; i <= 12; i++) path(28, .057 * g, .63, (f) => add(at, .194 * i * R + .18 * S(8 * f + t + i * .34) + .054 * wx * f * f, g * f * 2.57, .54 * C(i * .39) + .052 * wz * f * f), .76);
				break;
		}
	};
}
//#endregion
//#region src/packs/babylon/index.js
function babylon(group, r) {
	const { sin: S, cos: C, abs: A, PI: pi, min, max } = Math, tau = 2 * pi;
	const k = r.variant % 100, scene = r.source && r.flight && r.impact ? r : babylonCatalog()[k];
	const mode = {
		natural: 1,
		stylized: 2,
		toon: 3
	}[r.style] || 0, lod = min(3, max(0, r.lod | 0));
	const detail = lod < 2 && r.quality !== "eco", steps = [
		detail ? r.quality === "ultra" ? 108 : 84 : 42,
		62,
		42,
		27
	][lod], u = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
	const { uni, gateGeo, streamGeo, gates, streams, gp, guv, xyz, dir, style, cap } = bindSurfaces(group, r, {
		mode,
		lod,
		detail
	});
	let t = 0, h = 0, n = 0, m = 0, wx = 0, wz = 0;
	const { shift: add, mix: between, reset } = framePoints();
	function polar(p, radius, angle, tilt = 0) {
		const height = radius * S(angle);
		return add(p, radius * C(angle), height * C(tilt), height * S(tilt));
	}
	const each = (count, fn) => {
		for (let i = 0; i < count; i++) fn(i * tau / count, i, i / count);
	};
	const both = (fn) => {
		fn(-1);
		fn(1);
	};
	const down = pi / 2;
	function portal(p, W, H, { type = 0, spin = 0, tilt = 0, opacity = 1 } = {}) {
		if (n >= 72 || W < .002 || H < .002 || opacity < .005) return;
		const cs = C(spin), sn = S(spin), a = C(tilt), b = S(tilt);
		for (let i = 0; i < 6; i++) {
			const x = i === 0 || i >= 4 ? -1.21 : 1.21, y = i < 2 || i === 5 ? -1.21 : 1.21;
			const dx = x * W, dy = y * H, z = dx * sn + dy * cs;
			gp[3 * n] = p[0] + dx * cs - dy * sn;
			gp[3 * n + 1] = p[1] + z * a;
			gp[3 * n + 2] = p[2] + z * b;
			guv[4 * n] = x;
			guv[4 * n + 1] = y;
			guv[4 * n + 2] = type;
			guv[4 * n + 3] = opacity;
			n++;
		}
	}
	function writePair(a, p, b, f, weight, energy) {
		const v = 6 * m, c = 8 * m;
		xyz[v] = xyz[v + 3] = p[0];
		xyz[v + 1] = xyz[v + 4] = p[1];
		xyz[v + 2] = xyz[v + 5] = p[2];
		dir[v] = dir[v + 3] = b[0] - a[0];
		dir[v + 1] = dir[v + 4] = b[1] - a[1];
		dir[v + 2] = dir[v + 5] = b[2] - a[2];
		style[c] = -1;
		style[c + 1] = -weight;
		style[c + 4] = 1;
		style[c + 5] = weight;
		style[c + 2] = style[c + 6] = f;
		style[c + 3] = style[c + 7] = energy;
		m++;
	}
	function path(N, width, energy, fn, fade = 0) {
		if (m + N + 4 >= cap || width < 2e-4 || A(energy) < .005) return;
		let a = fn(0), p = a;
		for (let i = 0; i <= N; i++) {
			const b = i === N ? p : fn((i + 1) / N), f = i / N, w = (1 - fade + fade * 4 * f * (1 - f)) * width;
			if (!i) writePair(a, p, b, f, 0, energy);
			writePair(a, p, b, f, w, energy);
			if (i === N) writePair(a, p, b, f, 0, energy);
			a = p;
			p = b;
		}
	}
	const line = (a, b, w = .045, e = .88) => path(1, w, e, (f) => f ? b : a);
	const flare = (p, R, f = .87) => path(1, R, -f, (v) => add(p, 0, (2 * v - 1) * R));
	function arc(p, R, angle = 0, len = tau, w = .048, { tilt = 0, bright = .92, fade = 0 } = {}) {
		const up = C(tilt), depth = S(tilt);
		path(max(6, Math.ceil(steps * A(len) / tau)), w, bright, (v) => {
			const a = angle + len * v, height = R * S(a);
			return add(p, R * C(a), height * up, height * depth);
		}, fade);
	}
	function rune(p, R, angle = 0, tilt = 0) {
		const plane = { tilt };
		arc(p, R, 0, tau, .041, plane);
		arc(p, R * .91, 0, tau, .019, plane);
		const N = detail ? 36 : 18;
		each(N, (a, i) => {
			const f = a + angle;
			if (i % 3 === 0) {
				const outer = polar(p, R * 1.14, f, tilt);
				line(polar(p, R * .92, f, tilt), outer, .054);
				flare(outer, .16);
				arc(p, R * 1.064, f + .06, 3 * tau / N - .12, .022, plane);
			} else line(polar(p, R * .94, f, tilt), polar(p, R * 1.039, f + .031, tilt), .023);
		});
	}
	function rayBeam(a, b, W = .36) {
		line(a, b, W * 1.91, .24);
		line(a, b, W, 2.1);
		if (detail) both((s) => path(39, W * .127, .86, (f) => add(between(a, b, f), s * W * (.48 + .38 * S(13 * f + t * 4)) * S(pi * f), 0, W * .3 * C(10 * f - t)), .89));
	}
	function links(a, b, sag = .51, R = .15) {
		const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), N = max(3, Math.floor(L / (R * 1.51)));
		const at = (v) => add(between(a, b, v), 0, -sag * S(v * pi), .11 * S(v * tau) * C(t));
		path(N, .25, .25, at);
		for (let i = 0; i < N; i++) {
			const d = at(i / N), e = at((i + 1) / N), p = between(d, e, .5), ang = Math.atan2(e[1] - d[1], e[0] - d[0]);
			const cosine = C(ang), sine = S(ang);
			path(detail ? 12 : 7, .039, .93, (g) => {
				const w = S(tau * g) * R * (i % 2 ? .42 : .73), l = C(tau * g) * R * 1.18;
				return add(p, cosine * l - sine * w, sine * l + cosine * w, S(tau * g) * R * (i % 2 ? .72 : .24));
			});
		}
	}
	function shard(a, b, wide = .21) {
		const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), h = between(a, b, .36);
		line(a, b, wide * 1.68, .74);
		both((i) => {
			const g = polar(h, wide * i, angle + down);
			line(a, g, .042);
			line(g, b, .042);
		});
	}
	const floor = [
		0,
		.092,
		0
	], up = [
		0,
		4.36,
		-.62
	], left = [
		-2.85,
		3.98,
		-.4
	], right = [
		2.6,
		.83,
		.5
	];
	const frame = {
		t,
		h,
		wx,
		wz
	};
	const ctx = {
		frame,
		scene,
		steps,
		detail,
		u,
		add,
		between,
		polar,
		each,
		both,
		down,
		portal,
		path,
		line,
		flare,
		arc,
		rune,
		rayBeam,
		links,
		shard,
		floor,
		up,
		left,
		right
	};
	const cast = bindCast(ctx);
	const launch = bindLaunch(ctx);
	const finish = bindFinish(ctx);
	const gateBuffers = Object.values(gateGeo.attributes), streamBuffers = Object.values(streamGeo.attributes);
	const hasShock = [
		"crater",
		"wall",
		"lava",
		"wave",
		"cuts",
		"shard",
		"cross",
		"prison",
		"fence"
	].includes(scene.impact);
	function upload(buffers, count) {
		for (const attr of buffers) {
			attr.clearUpdateRanges();
			if (count > 0) {
				attr.addUpdateRange(0, count * attr.itemSize);
				attr.needsUpdate = true;
			}
		}
	}
	let initialized = false;
	return (time, windX = 0, windZ = 0) => {
		if (initialized && time === t && windX === wx && windZ === wz) return;
		reset();
		t = time;
		h = min(1, max(0, time / r.duration));
		wx = windX;
		wz = windZ;
		m = n = 0;
		frame.t = t;
		frame.h = h;
		frame.wx = wx;
		frame.wz = wz;
		uni.t.value = t;
		uni.phase.value = h;
		uni.air.value.set(wx, wz);
		uni.strength.value = u(h, 0, .12) * (1 - u(h, .82, 1));
		const b = u(h, .49, .79), g = u(h, .01, .26) * (1 - .79 * u(h, .67, .95));
		const [a, p] = cast(g, b);
		uni.center.value.set(...p);
		launch(a, p, u(h, .29, gateContact), u(h, .17, .37) * (1 - u(h, .64, .82)));
		finish(p, u(h, .49, .65), u(h, .59, .9));
		if (hasShock) {
			const shock = (delay) => {
				const age = (h - gateContact + .024 - delay) / .245;
				if (age <= 0 || age >= 1) return;
				const reach = (delay ? 3.5 : 4.7) * (1 - (1 - age) ** 3);
				portal(add(p, 0, .066), reach, reach, {
					type: 5,
					spin: .17 * t,
					tilt: down,
					opacity: u(age, 0, .1) * (1 - u(age, .12, .95)) * (delay ? .61 : 1)
				});
			};
			shock(0);
			if (scene.impact === "wall" || scene.impact === "crater") shock(.1);
		}
		gateGeo.setDrawRange(0, n);
		streamGeo.setDrawRange(0, max(0, m - 1) * 6);
		gates.visible = n > 0;
		streams.visible = m > 0;
		upload(gateBuffers, n);
		upload(streamBuffers, m * 2);
		initialized = true;
	};
}
//#endregion
//#region src/packs/babylon/runtime.js
var runtime_default = definePackRuntime({
	key: "babylon",
	kinds: [defineRuntime({
		kind: "babylon",
		render: babylon,
		camera: {
			rig: "formation",
			shot: "rise"
		}
	})]
});
//#endregion
export { runtime_default as default };
