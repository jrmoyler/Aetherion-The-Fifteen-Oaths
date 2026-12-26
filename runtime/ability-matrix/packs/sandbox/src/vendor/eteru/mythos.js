/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { i as spellSchedule } from "./flames.js";
import { r as lcg } from "./rng.js";
import { n as instancedFromOwned } from "./instanced.js";
import * as T from "three";
//#region src/shared/mythosMasks.js
const DISK = 1;
const LINE = 2;
const HEAT = 4;
const maskVertex = `
    void main(){
      float q=age(at1.xy),strength=dt(q);
      if(strength<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
      float type=at1.z;
      float radius=at0.w*(.14+.86*(1.-pow(1.-smoothstep(.0,.64,q),3.)));
      vec3 p=at0.xyz;
      if(type==13.)radius*=.8+q;
      if(type==15.)radius=at0.w*(.14+.86*(1.-pow(1.-q,3.8)));
      if(type==2.)p.y+=.24*sin(q*TAU);
      if(type==3.)p.y+=.47*sin(q*TAU);
      p.xz+=wind*.02*q;
      vec2 uv=position.xy;
      if(type==14.){
        uv=rot(at2.y)*uv;
        p.xz+=wind*.08*q;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      if(type==5.||at2.x>.5){
        p.xz+=rot(q*3.14*(.4+at2.y))*uv*radius;
        mv=modelViewMatrix*vec4(p,1.);
      }else mv.xy+=uv*radius*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      uv0=position.xy;
      vt=vec4(q,strength,type,at1.w);
    }`;
const cases = [
	[
		"sun",
		DISK,
		`if(key<.5){
        float sphere=1.-smoothstep(.53,.61,d+.09*(b-.5));
        float flares=exp(-abs(d-.54+.19*(b-.5))*6.)*(.44+f);
        v=sphere*(.31+.46*b+.56*glow)+flares*.34;
        m=sphere+flares;hot=1.36*glow+flares*.44;
      }`
	],
	[
		"void",
		DISK,
		`if(key<1.5){
        float event=.34+.048*sin(t*3.);
        vec2 uv=rot(1.65/(d+.16)-t)*p;
        float disk=silk(vec2(uv.x*2.,uv.y*13.));
        float curve=exp(-8.*abs(d-event));
        m=curve+disk*glow*.91;hot=.51*band(d-event,.015);
        v=curve*(.34+.43*disk)+.21*disk;
        opaque=1.-smoothstep(event-.025,event,d);
      }`
	],
	[
		"clock",
		LINE,
		`if(key<2.5){
        float marks=band(sin(a*30.),.14)*step(.699,d)*step(d,.764);
        vec2 h=rot(t*3.73)*p,g=rot(t*.73)*p;
        float hands=band(h.x,.009)*step(.0,h.y)*step(h.y,.64)+band(g.x,.02)*step(.0,g.y)*step(g.y,.42);
        m=marks+band(d-.79,.009)+band(d-.65,.003)+hands;
        v=.36+.36*m;hot=.42*hands+.14*marks;
      }`
	],
	[
		"pearl",
		LINE,
		`if(key<3.5){
        float rim=exp(-abs(d-.52)*23.);
        v=.18+.74*glow+.56*rim;
        m=smoothstep(.0,.26,.68-d)+rim;
        hot=pow(max(0.,1.-length(p-vec2(-.21,.26))),18.)*2.;
      }`
	],
	[
		"veil",
		DISK,
		`if(key<4.5){
        m=1.9*pow(max(.0,b*1.12-.12),1.5)*(1.-d);
        v=b*.62+.25*f;
        hot=.42*pow(hash(floor(p*81.)),132.);
      }`
	],
	[
		"seal",
		LINE,
		`if(key<5.5||key>11.5&&key<12.5){
        float s=a+t*inscription.y;
        float rings=band(d-.81,.006)+band(d-.72,.003)+band(d-.57,.012)+band(d-.39,.004);
        vec2 tile=vec2(fract(s*5.73)-.5,(d-.655)*16.);
        float runes=band(abs(tile.x)+.31*abs(tile.y)-.23,.037)*step(abs(tile.y),.7);
        float star=band(d-(.3+.14*cos(s*inscription.x)),.007);
        float bars=band(sin(6.*s),.024)*step(.44,d)*step(d,.81);
        m=rings+runes+star+bars;
        if(key==12.){
          float arc=a-t*.61;
          float span=fract(arc*3.82)-.5;
          float code=floor(arc*3.82)+inscription.z;
          vec2 letter=vec2(span,(d-.897)*5.8);
          float serif=band(abs(letter.x+.22)+.38*letter.y,.049);
          float base=band(letter.y-.21*sin(code*7.),.041)*step(abs(letter.x),.24);
          float diagonal=band(letter.y+sin(7.*code)*letter.x,.044)*step(abs(letter.x),.23);
          m+=(serif+base+diagonal)*step(abs(letter.y),.29)*step(abs(letter.x),.34);
          if(lod<2.){
            float polarAngle=a+t*inscription.y*.73;
            float center=cos(polarAngle*inscription.x);
            float art=band(d-(.237+.162*center),.004)*step(.15,d);
            float orbit=exp(-abs(d-.873)*44.)*pow(max(0.,cos(polarAngle*3.)),14.);
            m+=.72*art+.51*orbit;
          }
          m+=band(d-.959,.002)+band(d-.982,.004)*step(.3,cos(arc*24.));
        }
        v=.32+.57*m;hot=m*.49;
      }`
	],
	[
		"gate",
		DISK,
		`if(key<6.5){
        float depth=1./(.23+d);
        float tunnel=pow(max(.0,sin(8.*depth+chrono*5.+.36*b)),13.);
        float r=pow(.5+.5*cos(a*9.+depth*.38-chrono*.69),6.);
        v=.17+(.42*r+.56*tunnel)*d;
        m=(.46+.34*tunnel+.32*r)*(1.-smoothstep(.54,.91,d));
        hot=.57*band(d-.72,.012);
        opaque=.63*(1.-smoothstep(.01,.67,d));
      }`
	],
	[
		"eye",
		DISK,
		`if(key<7.5){
        float lid=length(p*vec2(1.,2.52))+.26*abs(p.x*p.y);
        v=.4+.5*smoothstep(.04,.31,d)+.2*b;
        m=band(lid-.85,.019)+band(d-.27,.021)+.56*(1.-smoothstep(.18,.28,d));
        opaque=1.-smoothstep(.07,.1,abs(p.x)+p.y*p.y);
        hot=1.4*band(d-.26,.006);
      }`
	],
	[
		"heal",
		DISK,
		`if(key<8.5){
        float c=min(max(abs(p.x)-.12,abs(p.y)-.52),max(abs(p.y)-.12,abs(p.x)-.5));
        m=1.-smoothstep(.0,.027,c)+.29*exp(-abs(c)*7.);
        v=.33+.43*b+.41*glow;
        hot=band(c,.009)*1.13;
      }`
	],
	[
		"star",
		LINE,
		`if(key<9.5){
        float ray=exp(-abs(p.x*p.y)*101.)*(1.-d);
        v=.5+.46*ray;m=.4*glow+ray;hot=2.1*pow(glow,2.)+ray;
      }`
	],
	[
		"lune",
		DISK,
		`if(key<10.5){
        float moon=max(d-.71,.636-length(p-vec2(.28,.11)));
        m=1.-smoothstep(.0,.032,moon);
        v=.26+.43*b+.37*d;hot=.94*band(moon,.009);
      }`
	],
	[
		"glyph",
		LINE,
		`if(key<11.5){
        vec2 u=rot(-t*.51)*p;
        float a0=abs(max(abs(u.x),abs(u.y))-.46);
        float b0=abs(abs(p.x)+abs(p.y)-.67);
        m=band(a0,.009)+band(b0,.011)+band(d-.72,.005)+band(d-.31,.016);
        m+=step(.44,d)*step(d,.66)*band(sin(a*8.+t),.054);
        v=.36+.38*m;hot=.54*m;
      }`
	],
	[
		"script",
		LINE,
		""
	],
	[
		"detonate",
		HEAT,
		`if(key<13.5){
        vec2 fil=rot(.36*b-.19*f)*p;
        float soot=silk(fil*(11.7-q*5.2)+f*.87+vec2(0.,-q*2.6));
        float breaking=lod<2.?n(fil*34.68+vec2(soot*2.,-q*5.3)):.5;
        float d0=d+.42*(b-.5)+.21*(f-.5)+.15*(soot-.5)+.081*(breaking-.5);
        float shell=exp(-abs(d0-.71*q-.13)*13.);
        float embers=smoothstep(.35,.68,soot+.4*f-.17);
        v=.1+.68*pow(max(.0,1.-d0),1.33)+.24*embers;
        m=(1.-smoothstep(.39,.91,d0))*(.65+.5*f);
        opaque=smoothstep(.33,.86,q)*smoothstep(.43,.69,soot+.17*f)*(1.-smoothstep(.53,.89,d0));
        hot=(.37+1.17*embers)*shell+(.36+.72*(1.-q))*glow;
      }else{
        vec2 plume=vec2(p.x*3.1,p.y*1.6-t*2.);
        float heat=silk(plume+vec2(f*.26,0.));
        float tongues=silk(plume*vec2(4.,1.4)+heat*.67);
        if(lod<2.){
          float curls=n(plume*vec2(8.7,2.1)+vec2(tongues,heat)*2.8);
          tongues+=.24*(curls-.5);
          heat+=.12*(tongues-.5);
        }
        float w=abs(p.x+(heat-.5)*.81)+.42*(p.y+.39)-.33*(tongues-.5);
        m=(1.-smoothstep(.36,.64,w))*(1.-smoothstep(.66,.95,d));
        v=(.18+.48*heat+.32*tongues)*(1.-.67*w);
        hot=smoothstep(.43,.88,v)*.41*m;
        m*=.49+.54*heat;
        glow*=.19;
      }`
	]
];
const glyphOps = Object.freeze(cases.map(([name]) => name));
const impact = `      if(key>14.5){
        float flow=silk(p*8.6+vec2(t*.67,k*87.));
        float r=d+.15*(flow-.5);
        float shock=exp(-abs(r-.76)*29.);
        float halo=exp(-abs(d-.68)*6.8);
        float dust=smoothstep(.28,.65,flow)*halo;
        float scatter=.27+.61*pow(abs(sin(a*12.+flow+t*.53)),8.);
        float hot=shock*(.47+flow)+.41*dust+scatter*band(r-.61,.014);
        vec3 col=grade(.27+.39*hot+.19*flow);
        gl_FragColor=vec4(col*(.66+.85*hot),vt.y*sat(hot+dust*.28)*(1.-smoothstep(.55,1.,q))*(1.-smoothstep(.76,1.,d)));
      }else{
`;
const fields = `      vec2 st=rot(.36*t)*p;
      float b=silk(3.7*st+vec2(t*.28,jitter));
      float f=silk(17.*p+vec2(-.61*t,k*93.));
`;
function fragment$1(active) {
	const branches = cases.filter(([, family, body]) => active & family && body).map(([, , body]) => body).join("else ");
	return `
    void main(){
      vec2 p=uv0;
      float q=vt.x,t=chrono,d=length(p),a=atan(p.y,p.x+.00001),key=vt.z,k=vt.w;
      if(d>1.)discard;
${active & HEAT ? impact : ""}${active & 5 ? fields : ""}      float v=.0,m=.0,hot=.0,opaque=.0;
      float glow=pow(1.-d,2.);
      ${branches}
      vec3 col=grade(v+.22*hot)*(.87+hot)+light*hot*.6;
      float alpha=sat(m+.14*glow+hot)*vt.y;
      if(style>2.5)alpha=smoothstep(.2,.22,alpha);
      gl_FragColor=vec4(mix(col,dark*.06,opaque),sat(alpha+opaque*vt.y));
      ${active & HEAT ? "}" : ""}
    }`;
}
const variants = [];
function maskFragment(items) {
	let active = 0;
	for (let i = 6; i < items.length; i += 12) {
		const key = items[i];
		active |= key >= 14 ? HEAT : cases[key][1];
	}
	return variants[active] ??= fragment$1(active);
}
//#endregion
//#region src/shared/mythosScore.js
const { sin, cos, pow, PI, abs, max, min } = Math, tau = 2 * PI;
const polar = (a, s, y, z = s) => [
	cos(a) * s,
	y,
	sin(a) * z
];
const stoneOps = [
	"core",
	"field",
	"teeth",
	"hail",
	"gear",
	"rupture",
	"halo",
	"bladeRain"
];
const dustOps = [
	"rain",
	"pyre",
	"soul",
	"dust",
	"wave",
	"blast",
	"fog",
	"embers"
];
const strokes = /* @__PURE__ */ new Map([
	["bird", [
		30,
		.128,
		.16,
		(u, i, a, h) => {
			const k = i / 30, arc = sin(u * PI);
			return [
				h * (.12 + u * (3.92 - 2.23 * k)),
				1.78 + u * (3.76 - 4.9 * k) + arc * .69,
				.51 * sin(a + u * 3) - .47 * u
			];
		}
	]],
	["ark", [
		18,
		.05,
		.43,
		(u, i, a) => polar(a + .3 * sin(PI * u), 3.12 * cos(u * 1.57), .11 + 4.43 * sin(u * 1.57))
	]],
	["lotus", [
		16,
		.147,
		1.6,
		(u, i, a) => polar(a + .22 * sin(tau * u), (1.72 + i % 2 * .8) * sin(PI * u), .3 + 2.88 * u + .47 * sin(PI * u))
	]],
	["shell", [
		5,
		.12,
		.17,
		(u, i, a) => [
			2.62 * u * cos(13 * u + .28 * i),
			2.3 + 2.25 * u * sin(13 * u + .28 * i),
			.6 * sin(a) + u * .8
		]
	]],
	["cross", [
		4,
		.13,
		0,
		(u, i, a) => [
			cos(a + .57) * 4.4 * (u - .5) * 2,
			2.54 + sin(a + .57) * (u - .5) * 5.5,
			.4 * cos(PI * i)
		]
	]],
	["stream", [
		12,
		.087,
		.09,
		(u, i, a) => [
			(u - .5) * 8,
			1.5 + sin(u * 7.7 + .3 * i) * .79 + .41 * cos(a),
			sin(9 * u + a) * 1.13
		]
	]],
	["roots", [
		19,
		.083,
		.15,
		(u, i, a) => polar(a + sin(7 * u + i) * .175, 3.41 * (1 - u), .087 + .08 * abs(sin(22 * u)) + .58 * pow(u, 7))
	]],
	["helix", [
		6,
		.127,
		2,
		(u, i, a, h) => polar(h * PI * .5 + 14 * u + .076 * i, .63 + 1.18 * sin(u * PI), .12 + 5.25 * u)
	]],
	["sweep", [
		5,
		.19,
		.28,
		(u, i, a) => [
			8 * (u - .5),
			1.41 + .34 * i + sin(PI * u) * .82,
			1 - 7 * (u - .5) ** 2
		]
	]],
	["arch", [
		6,
		.082,
		.14,
		(u, i, a) => [
			(2.04 + .154 * i) * cos(u * PI),
			.12 + (3.91 + i * .224) * sin(u * PI),
			.41 * sin(a)
		]
	]],
	["launch", [
		14,
		.078,
		.48,
		(u, i, a) => polar(a + .84 * u, (.23 + .6 * (i % 3)) * pow(1 - u, 2) + .07 * u, .11 + 5.74 * u)
	]],
	["shower", [
		15,
		.079,
		.01,
		(u, i, a) => [
			4.3 * cos(a) * (.65 + .35 * u) + 1.4 * (1 - u),
			.07 + (5 + .8 * sin(a * 3)) * (1 - u),
			1.4 * sin(a)
		]
	]],
	["grid", [
		14,
		.026,
		.55,
		(u, i, a, h) => [
			h === 1 ? i / 2 - 3 : 6 * u - 3,
			.29 + 4.54 * (h === 1 ? u : (i - 1) / 12),
			.37 * sin(6 * u + a)
		]
	]],
	["rays", [
		29,
		.065,
		.09,
		(u, i, a) => [
			(.31 + u * 3.86) * cos(a),
			2.63 + (.21 + u * 2.35) * sin(a),
			.8 * sin(3 * a) * u
		]
	]],
	["lace", [
		4,
		.108,
		1.18,
		(u, i, a) => [
			2.36 * sin(3 * tau * u + a * .15),
			2.43 + 2.15 * sin(2 * tau * u),
			1.12 * cos(5 * tau * u + a)
		]
	]],
	["cage", [
		15,
		.068,
		-1.37,
		(u, i, a) => polar(a + u * 1.33, .21 + sin(PI * u) * 2.12, .06 + 4.93 * u)
	]],
	["snake", [
		7,
		.138,
		.37,
		(u, i, a) => [
			2.27 * sin(u * 9) + .36 * cos(a),
			.15 + u * 4.97 + .19 * sin(a),
			1.51 * cos(u * 9) + .33 * sin(a)
		]
	]],
	["shock", [
		4,
		.137,
		-.91,
		(u, i, a) => polar(u * tau, 1.48 + i * .63, .16 + .15 * i + .09 * sin(u * 33 + i))
	]],
	["flame", [
		20,
		.134,
		.79,
		(u, i, a) => polar(a + .44 * sin(9 * u + a), (.43 + .49 * (i % 4)) * (1 - u * .8), .07 + u * (2.5 + 2.31 * sin(a * 5) ** 2))
	]],
	["spokes", [
		22,
		.066,
		1.22,
		(u, i, a) => polar(a, .32 + 3.26 * u, .17 + .36 * (i % 3) + .28 * u)
	]],
	["horizon", [
		32,
		.153,
		.47,
		(u, i, a) => [
			i * .21 - 3.25,
			.25 + u * (3.21 + sin(i * .28)),
			1.29 * cos(i * .24) + .17 * sin(u * 5)
		]
	]],
	["arms", [
		10,
		.099,
		2.8,
		(u, i, a) => polar(a + 6.2 * u, .23 + 3.45 * u, 2.27 + u * sin(a) * 1.26 + .53 * cos(u * 6))
	]],
	["bolt", [
		9,
		.04,
		.64,
		(u, i, a) => polar(a + .4 * sin(71 * u + a), 2.85 * (1 - u) ** 2 + .33 * sin(u * 55 + i), 5.87 - 5.73 * u)
	]],
	["cannon", [
		11,
		.122,
		.01,
		(u, i, a) => [
			(.18 + .36 * sin(u * 9)) * sin(a + u * 9),
			2.79 + .23 * cos(a + u * 7) - .85 * u,
			-4.76 + 8.37 * u
		]
	]],
	["sword", [
		8,
		.103,
		.38,
		(u, i, a, h) => i < 6 ? [
			h * (.18 + .12 * (i % 3)) * abs(sin(PI * u)) ** .52,
			.23 + 5.12 * u,
			.22 * cos(a)
		] : [
			h * 1.36 * u,
			4.27 - .4 * u,
			.03
		]
	]],
	["feather", [
		22,
		.079,
		-.4,
		(u, i, a) => [
			3.4 * cos(a) + .72 * sin(u * 5 + a),
			4.4 - 3.93 * u + .31 * sin(a),
			1.49 * sin(a + u * .44)
		]
	]],
	["snow", [
		18,
		.093,
		.23,
		(u, i, a, h) => {
			const angle = tau * Math.floor(i / 3) / 6 + .14, branch = i % 3, rad = branch ? 1.19 + .57 * u : 2.33 * u;
			const s = (branch - 1.5) * u * (branch ? 1.36 : 0);
			return [
				cos(angle) * rad + sin(angle) * s,
				2.56 + sin(angle) * rad - cos(angle) * s,
				0
			];
		}
	]],
	["scale", [
		9,
		.069,
		.29,
		(u, i, a, h) => i === 0 ? [
			0,
			.17 + 4.96 * u,
			0
		] : i < 3 ? [
			h * 2.56 * u,
			4.54 - h * .31 * u,
			0
		] : i < 7 ? [
			h * (2.56 + .82 * cos(a * 3) * u),
			4.54 - h * .31 - 3 * u,
			0
		] : [
			2.56 * h + cos(u * tau) * 1.01,
			1.54 - h * .31 - .41 * sin(PI * u) ** 2,
			sin(u * tau)
		]
	]],
	["portal", [
		8,
		.061,
		.17,
		(u, i) => [
			(1.55 + i * .129) * cos(u * tau),
			2.51 + (1.38 + i * .149) * sin(u * tau),
			-1.4 + i * .357
		]
	]],
	["harp", [
		16,
		.034,
		.44,
		(u, i, a) => [
			(i - 7.5) * .28 + .18 * sin(u * 12 + a),
			.22 + u * (3.78 + 1.3 * sin(a)),
			.52 * sin(a)
		]
	]],
	["orbit", [
		5,
		.055,
		1.33,
		(u, i, a) => [
			2.61 * cos(tau * u),
			2.51 + sin(a) * sin(tau * u) * 2.12,
			2.13 * cos(a) * sin(tau * u)
		]
	]],
	["scythe", [
		3,
		.19,
		.11,
		(u, i, a) => [
			2.92 * cos(u * 4.16 - .46),
			2.44 + 2.22 * sin(u * 4.16 - .46) + i * .12,
			1.22 * sin(PI * u)
		]
	]],
	["fan", [
		14,
		.083,
		.34,
		(u, i, a) => [
			(i - 6.5) * .6 * u,
			.24 + u * (3.55 + 1.76 * sin(i * .238)),
			sin(a) * u
		]
	]],
	["coil", [
		4,
		.081,
		2.4,
		(u, i, a) => polar(a + 13 * u, .2 + 3.14 * u, .14 + .64 * (1 - u))
	]],
	["jet", [
		18,
		.129,
		.15,
		(u, i, a, h) => [
			h * (.46 + 2.99 * u) + .31 * cos(3 * a + 9 * u),
			4.09 - 3.85 * u + .44 * sin(9 * u + a) * u,
			.72 * sin(a) + u * .82
		]
	]],
	["whip", [
		5,
		.19,
		-.12,
		(u, i, a) => [
			(u - .5) * 8,
			2.55 + sin(11 * u + i * .22) * 1.44,
			.69 * cos(15 * u + a) + u
		]
	]],
	["ink", [
		4,
		.25,
		.22,
		(u, i, a) => [
			3.28 * sin(6.7 * u + .14 * i) * cos(3 * u),
			2.57 + 2.18 * cos(9 * u + .06 * i),
			1.31 * sin(11 * u + a * .06)
		]
	]],
	["inferno", [
		24,
		.181,
		-2.36,
		(u, i, a) => polar(a + u * 5.7 + .31 * sin(u * 13 + i), (.4 + i % 5 * .42) * (.91 + .42 * sin(9 * u + a)), .07 + u * (5.17 + 1.1 * cos(4 * a)))
	]],
	["vortex", [
		16,
		.116,
		1.22,
		(u, i, a) => [
			2.26 * cos(a + 2.39 * u) * (1 + .26 * u),
			2.66 + 2.02 * sin(a + 2.39 * u) * (1 + .21 * u),
			.6 * sin(6 * u + a)
		]
	]],
	["pump", [
		15,
		.115,
		-.32,
		(u, i, a) => polar(a + sin(22 * u) * .047, 2.1 - .39 * cos(3 * a), .16 + u * (4.15 + 1.38 * cos(3 * a)))
	]],
	["wavefront", [
		16,
		.13,
		.14,
		(u, i, a) => [
			3.28 * cos(a),
			.19 + u * (3.74 + .84 * cos(2 * a)),
			sin(a) + 2.71 * sin(3.91 * u - .29)
		]
	]],
	["burst", [
		29,
		.145,
		.83,
		(u, i, a) => polar(a + .38 * u, .14 + u * (2.83 + .77 * sin(7 * a)), .21 + (1.51 + sin(a * 8) * .68) * u * (8 - 7.58 * u))
	]],
	["prongs", [
		6,
		.25,
		-.2,
		(u, i, a, h) => [
			h * (.6 + .54 * (i % 3) + sin(PI * u) * 1.58),
			4.58 - u * 4.32,
			.5 - 2 * u + 2 * sin(3.56 * u)
		]
	]],
	["blaze", [
		26,
		.13,
		.91,
		(u, i, a) => polar(a + .41 * sin(4.6 * u), .38 + 2.96 * pow(u, 2), 4.44 - 4.37 * u + .3 * sin(6 * u + a))
	]],
	["firewall", [
		26,
		.16,
		.29,
		(u, i, a) => [
			.27 * i - 3.45 + .22 * sin(12 * u + 2 * a),
			.15 + u * (2.79 + 2.4 * sin(5 * a) ** 2),
			sin(a + u * 2)
		]
	]],
	["meteor", [
		12,
		.11,
		.08,
		(u, i, a) => [
			4.13 * (1 - u) + .59 * cos(9 * u + a),
			5.72 - 5.31 * u,
			-2.67 + 2.9 * u + .58 * sin(a + 9 * u)
		]
	]],
	["pyramid", [
		12,
		.068,
		.59,
		(u, i, a) => polar(PI * .5 * (i % 4), 3.14 * (1 - u), .21 + u * (4.71 - .51 * Math.floor(i / 4)))
	]],
	["crown", [
		14,
		.1,
		-.77,
		(u, i, a) => polar(a + u * tau / 14, 1.8 + 1.33 * sin(PI * u), 2.13 + (1.36 + i % 2 * .87) * sin(PI * u))
	]],
	["lacework", [
		10,
		.071,
		.04,
		(u, i, a) => [
			2.45 * sin(PI * u) * cos(a + .55 * sin(6.28 * u)),
			2.67 + 2.45 * sin(PI * u) * sin(a + .55 * sin(6.28 * u)),
			.37 * cos(u * tau)
		]
	]],
	["starseal", [
		7,
		.083,
		.05,
		(u, i, a) => [
			2.43 * (cos(a) * (1 - u) + cos(a + tau * 3 / 7) * u),
			2.67 + 2.43 * (sin(a) * (1 - u) + sin(a + tau * 3 / 7) * u),
			.04
		]
	]],
	["orrery", [
		7,
		.073,
		-1.37,
		(u, i, a) => [
			3 * cos(u * tau) * cos(a) - sin(a) * sin(u * tau),
			2.61 + 2.17 * sin(u * tau),
			3 * cos(u * tau) * sin(a) + cos(a) * sin(u * tau)
		]
	]],
	["thorn", [
		24,
		.116,
		1.34,
		(u, i, a) => polar(a + .36 * sin(u * PI), 2.68 - .71 * u * u, .05 + (.7 + u) * (2.18 + 1.12 * (i % 2)) * u)
	]],
	["sigils", [
		24,
		.055,
		.87,
		(u, i, a) => polar(a + .19 * (u - .5), 2.32 + .34 * sin(9.42 * u), 1.47 + .84 * cos(6.28 * u) + 1.61 * (i % 2))
	]],
	["rings", [
		7,
		.063,
		-.42,
		(u, i, a) => polar(tau * u, 1.43 + 1.29 * sin(PI * i / 6), .17 + i * .7)
	]],
	["spire", [
		8,
		.095,
		1.2,
		(u, i, a) => polar(a + 1.71 * u, .28 + 2.18 * abs(2 * u - 1) ** 4, .09 + u * 5.82)
	]]
]);
function compileScore(score, { kind, style, eco, pathSegments, density, random }) {
	const stars = [], stones = [], masks = [], points = [], dirs = [], uvs = [], states = [], indices = [];
	const schedules = spellSchedule(kind);
	const pen = (tick, count, width, spin, path) => {
		const [start, span] = schedules[tick];
		const N = pathSegments, weight = style === 3 ? 1.26 : style === 2 ? 1.18 : style === 1 ? .79 : 1;
		for (let i = 0; i < count; i++) {
			const sign = i % 2 === 0 ? 1 : -1, offset = random(), a = tau * i / count;
			let front = path(0, i, a, sign), back = front;
			const nstars = Math.ceil((9 + 58 * min(1, width * 6)) * density);
			const v0 = points.length / 3, first = start + offset * .035 * span;
			for (let j = 0; j <= N; j++) {
				const f = j / N, next = j === N ? front : path((j + 1) / N, i, a, sign);
				for (let side = -1; side <= 1; side += 2) {
					points.push(...front);
					dirs.push(next[0] - back[0], next[1] - back[1], next[2] - back[2]);
					uvs.push(f, side, width * weight, offset);
					states.push(first, span - .035 * span, spin, tick);
				}
				if (j < N) {
					const k = v0 + j * 2;
					indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
				}
				back = front;
				front = next;
			}
			for (let j = 0; j < nstars; j++) {
				const x = random(), p = path(x, i, a, sign);
				stars.push(...p, .008 + .028 * random() ** 3, first, span, spin, x, random(), random(), random(), 0);
			}
		}
	};
	function cue(key, stage) {
		const [start, span] = schedules[stage];
		const impactAge = {
			bolt: .39,
			meteor: .39,
			bladeRain: .5,
			detonate: .13,
			shock: .19,
			teeth: .13
		}[key];
		if (impactAge) {
			const size = key === "detonate" ? 4.87 : key === "bolt" ? 2.46 : 3.47;
			const delay = impactAge - .038;
			masks.push(0, .078, 0, size, start + delay * span, span * .48, 15, random(), 1, -.4, 0, 0);
		}
		const type = glyphOps.indexOf(key), rock = stoneOps.indexOf(key), dust = dustOps.indexOf(key);
		if ([
			"flame",
			"inferno",
			"firewall",
			"blaze",
			"jet"
		].includes(key)) {
			const plume = (x, y, size, tilt) => masks.push(x, y, -.55, size, start, span, 14, random(), 0, tilt, 0, 0);
			if (key === "jet") {
				plume(-1.88, 2.18, 2.51, -.67);
				plume(1.88, 2.18, 2.51, .67);
			} else if (key === "firewall") {
				plume(-1.81, 1.88, 2.12, .15);
				plume(1.81, 1.88, 2.12, -.15);
				if (!eco) plume(0, 2.1, 2.37, 0);
			} else plume(0, 2.29, key === "inferno" ? 3.26 : 2.52, 0);
		}
		if (type !== -1) {
			const size = [
				1.49,
				1.84,
				2.1,
				1.11,
				2.7,
				3.8,
				2.41,
				2,
				1.95,
				2.5,
				2,
				2.15,
				2.5,
				3.15
			][type];
			const y = type === 5 ? .08 : type === 8 ? 1.89 : type === 4 ? 3.11 : type === 13 ? 2.16 : 2.55;
			masks.push(0, y, -.46, size, start, span, type, random(), 0, 1, 1, 0);
			if (type === 13) for (let i = 0; i < 268 * density; i++) {
				const a = tau * random(), d = .61 + .73 * random();
				stars.push(d * cos(a), 1.81, d * sin(a), .024 + .036 * random(), start, span, 0, random(), random(), random(), random(), 6);
			}
			if (type === 12) for (let k = 0; k < 3; k++) masks.push(0, .15 + 1.58 * k, -.05, size * (.76 + k * .12), start + span * k * .052, span * (1 - k * .052), 12, random(), 1, -1 + k, 2, k);
			if (type === 0 || type === 1 || type === 2 || type === 6 || type === 12) for (let i = 0; i < 155 * density; i++) {
				const a = random() * tau, d = size * (.55 + .47 * random());
				stars.push(cos(a) * d, y + sin(a) * d, .23, .015 + .02 * random(), start, span, 0, random(), random(), random(), random(), type === 1 ? 9 : 0);
			}
			return;
		}
		if (rock !== -1) {
			const count = rock === 0 ? 1 : max(6, Math.round([
				1,
				15,
				24,
				46,
				16,
				112,
				25,
				11
			][rock] * (rock === 4 ? 1 : density)));
			for (let i = 0; i < count; i++) {
				const a = tau * i / count, sz = random();
				stones.push(a, sz, random(), random(), start, span, rock, i / count, random(), random(), random(), random());
			}
			return;
		}
		if (dust !== -1) {
			const count = [
				440,
				580,
				511,
				306,
				620,
				702,
				58,
				760
			][dust];
			for (let i = 0; i < count * density; i++) {
				const a = random() * tau, d = random(), b = random();
				stars.push(cos(a) * d, dust === 5 ? 1.68 : 0, sin(a) * d, dust === 6 ? .75 : .016 + .043 * b * b, start, span, 0, random(), random(), random(), b, dust + 1);
			}
			return;
		}
		const stroke = strokes.get(key);
		if (!stroke) throw Error("Unknown mythos cue " + key);
		pen(stage, ...stroke);
	}
	score.split(" ").forEach((beat, k) => beat.split("+").forEach((op) => cue(op, k)));
	return {
		stars,
		stones,
		masks,
		points,
		dirs,
		uvs,
		states,
		indices
	};
}
//#endregion
//#region src/shared/mythosShaders.js
const base = `
    uniform float lod,chrono,phase,turb,style,jitter,culture;
    uniform vec2 wind;
    uniform vec3 dark,tint,light,inscription;
    varying vec4 vt;
    varying vec2 uv0;
    const float TAU=6.28318530718;
    float age(vec2 s){return sat((phase-s.x)/s.y);}
    float dt(float x){return smoothstep(.0,.13,x)*(1.-smoothstep(.59,1.,x));}
  `;
const fragment = `
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    float silk(vec2 p){
      float a=n(p);
      if(lod>=3.)return a;
      float b=n(mat2(1.74,1.43,-1.43,1.74)*p+.45);
      if(lod>=2.)return .64*a+.36*b;
      return .51*a+.31*b+.18*n(5.41*p+1.);
    }
    float band(float d,float w){float f=clamp(fwidth(d)*.69,.0005,.021);return 1.-smoothstep(w-f,w+f,abs(d));}
    vec3 grade(float x){
      x=sat(x);
      if(style>2.5)x=floor(x*3.99)/3.;
      vec3 col=mix(mix(dark,tint,smoothstep(.03,.52,x)),light,smoothstep(.51,1.,x));
      return col * (style==0.?1.45:style==1.?.84:1.04);
    }
  `;
const ribbon = {
	vertex: `
      attribute vec4 ribbon,schedule;
      attribute vec3 neighbour;
      void main(){
        float q=age(schedule.xy),u=ribbon.x,k=ribbon.w;
        float hit=dt(q);
        if(hit<.0001){gl_Position=vec4(3.,3.,3.,1.);return;}
        float tip=smoothstep(.0,.48,q)*1.12;
        float tail=smoothstep(.51,1.,q);
        float extent=smoothstep(-.05,.08,tip-u)*smoothstep(-.045,.14,u-tail);
        vec3 p=position;
        float rotation=schedule.z*(q-.43);
        p.xz=rot(rotation)*p.xz;
        p.xz*=.67+.33*smoothstep(.0,.42,q);
        p.xz+=wind*(.018*q+.021*q*q)*p.y*.45;
        vec3 dp=neighbour;
        dp.xz=rot(rotation)*dp.xz*(.67+.33*smoothstep(.0,.42,q));
        dp.xz+=wind*(.018*q+.021*q*q)*dp.y*.45;
        float flutter=.033*turb*sin(21.*u-chrono*4.+k*TAU)*sin(3.14*u);
        p.xz+=vec2(flutter,-flutter*.62);
        if(culture==1.){
          p.y+=.24*turb*sin(7.*u+chrono*6.8+k)*smoothstep(.0,.4,q);
          p.x+=turb*.087*sin(33.*u-chrono*7.+k*24.);
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 tangent=(modelViewMatrix*vec4(dp,0.)).xy;
        vec2 across=vec2(-tangent.y,tangent.x)/max(.0001,length(tangent));
        float halfWidth=ribbon.z*(.33+.67*sqrt(max(.0,sin(u*3.14))))*sqrt(extent);
        mv.xy+=across*ribbon.y*halfWidth*length(modelViewMatrix[0].xyz)*1.62;
        gl_Position=projectionMatrix*mv;
        uv0=ribbon.xy;
        vt=vec4(q,hit*extent,k,schedule.w);
      }`,
	fragment: `
      void main(){
        vec2 p=uv0;
        float u=p.x;
        float d=abs(p.y);
        float k=vt.z;
        float grain=silk(vec2(u*19.-chrono*2.9,p.y*2.+k*91.));
        // A hot, displaced plasma filament lies inside a wider translucent sheath.
        float bend=.21*(grain-.5);
        float filament=band(p.y+bend,.041);
        float lightLeak=0.;
        if(lod<2.&&style<2.){
          float ion=n(vec2(u*45.-chrono*5.7,p.y*5.+k*34.8));
          float edge=abs(p.y+1.23*bend+.14*(ion-.5));
          float curl=.39+.21*sin(15.*u+4.1*chrono+k*23.);
          lightLeak=band(edge-curl,.013)*(.19+.58*ion)*grain;
          d=mix(d,edge,.49+.22*d);
        }
        float stroke=1.-smoothstep(.01,.91,d);
        float crown=pow(.5+.5*cos(u*13.+k*21.-chrono*5.81),4.);
        float f=pow(stroke,2.)*(.46+.43*grain)+filament*.66;
        if(culture==1.){
          float tongue=silk(vec2(u*6.-chrono*2.15,p.y*3.+k*59.));
          f=sat(f*1.03+smoothstep(.43,.64,tongue)*(.81-.87*d));
          filament*=.45;
        }
        if(style==1.)f*=.18+grain;
        if(style==2.)f=step(d,.53)*(.38+.45*stroke)+.24*filament;
        if(style==3.)f=step(d,.58)*(.55+.45*step(d,.24));
        vec3 col=grade(f+.22*grain+.13*crown)*(.56+.63*crown+filament);
        if(culture==1.&&style<2.){
          col=grade(.61*f+.14*grain+.13*crown)*(.56+.66*crown+filament);
        }
        col+=light*lightLeak*1.57;
        if(style==3.)col=mix(dark,col,step(d,.49));
        float alpha=vt.y*sat(.74*f+.24*stroke+.49*lightLeak)*(1.-smoothstep(.77,1.,abs(p.y)));
        if(style==3.)alpha=vt.y*step(d,.58);
        gl_FragColor=vec4(col,alpha);
      }`
};
const crystal = {
	vertex: `
    void main(){
      float q=age(at1.xy),strength=dt(q);
      if(strength<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
      float a=at0.x,b=at0.y,c=at0.z,d=at0.w,key=at1.z,h=at1.w;
      vec3 p=vec3(.0),size=vec3(.24,.83,.24);
      float az=.0,elevation=.0;
      if(key<.5){
        p.y=1.9+.72*sin(3.14*q);
        size=vec3(.81,1.94,.72);az=q*TAU;elevation=.18*cos(chrono*2.);
      }else if(key<1.5){
        float rr=1.33+b*1.72;
        p=vec3(cos(a)*rr,.5+.74*c+.93*sin(q*3.14),sin(a)*rr);
        size*=.78+d*.51;az=a+q*1.11;elevation=.35*sin(a);
      }else if(key<2.5){
        float rr=1.4+1.66*b;
        p=vec3(cos(a)*rr,.1,sin(a)*rr);
        size=vec3(.34,1.04+2.35*d,.38);
        az=-a;elevation=.48;
      }else if(key<3.5){
        p=vec3(3.8*cos(a)+.11*wind.x*q,5.95-6.4*pow(q,1.32)+1.4*b,1.66*sin(a));
        size=vec3(.053,.43,.06)*(.48+c);
        az=chrono*2.;elevation=-.3;
      }else if(key<4.5){
        float u=a+3.1*q;
        p=vec3(cos(u)*1.8,2.4+sin(u)*1.8,.14);
        size=vec3(.19,.62,.22);elevation=u-1.57;
      }else if(key<5.5){
        float rr=4.*q*(.35+c);
        p=vec3(cos(a)*rr,2.05+q*6.57*(b-.18)-4.85*q*q,sin(a)*rr);
        p.xz+=wind*.19*q*q;
        size=vec3(.083,.218,.14)*(.31+d);
        elevation=q*(6.+5.1*b);az=q*8.;
      }else if(key<6.5){
        float u=a+q*4.85;
        p=vec3(2.74*cos(u),2.37+.65*sin(3.*u),1.87*sin(u));
        size=vec3(.12,.29,.135)*(.42+c);az=u*2.;elevation=.4+b;
      }else{
        p=vec3(cos(a)*2.19,5.1-4.24*smoothstep(.15,.55,q),sin(a)*2.19);
        size=vec3(.1,1.4,.09);az=a;
      }
      vec3 v=position*size*(.32+.68*strength);
      v.xy=rot(elevation)*v.xy;v.xz=rot(az)*v.xz;
      vec3 norm=normal;
      norm.xy=rot(elevation)*norm.xy;norm.xz=rot(az)*norm.xz;
      float lux=dot(norm,normalize(vec3(.32,.68,.71)))*.5+.5;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+v,1.);
      uv0=position.xy;vt=vec4(lux,strength,position.z,d);
    }`,
	fragment: `
    void main(){
      float d=max(abs(vt.z),max(abs(uv0.x),abs(uv0.y)));
      float v=.23+.38*vt.x+.27*d+.18*sin(vt.w*TAU);
      float sparkle=pow(sat(vt.x),14.)*1.9;
      if(lod<2.&&style<2.){
        float strata=sin(21.*uv0.y+13.*vt.z+7.*vt.w+4.2*vt.x);
        v+=.064*strata+.077*silk(uv0*7.2);
        sparkle+=.56*pow(max(0.,strata),16.)*sat(vt.x);
      }
      float fissure=band(silk(uv0*4.3+vt.w*43.)-.5,.011);
      vec3 c=grade(v)*(v+.28*smoothstep(.84,1.,d))+light*(sparkle+.24*fissure);
      gl_FragColor=vec4(c,vt.y*.93);
    }`
};
const spark = {
	vertex: `
    void main(){
      float q=age(at1.xy),strength=dt(q);
      if(strength<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
      vec3 p=at0.xyz;
      float a=at2.x,b=at2.y,c=at2.z,d=at1.w,key=at2.w;
      float stepTime=sat((q-.3*d)/.67);
      float u=stepTime;
      vec2 rs=vec2(1.);
      vec2 radial=vec2(cos(TAU*a),sin(TAU*a));
      if(key<.5||key==9.){
        p.xz=rot(at1.z*(q-.43))*p.xz;
        p.xz+=radial*u*(.11+.53*c);
        p.y+=u*(b-.26)*.96;
        if(key>7.5)p=mix(p,vec3(0.,2.52,.11),smoothstep(.0,.91,u));
        rs=vec2(.67,1.43);
      }else if(key<1.5){
        p.xz*=4.;p.y=5.81*(1.-u)+.09;
        rs=vec2(.43,3.8);
      }else if(key==8.){
        p.xz=rot(1.76*u)*p.xz*(2.33-.96*u);
        p.y=.19+u*(2.31+3.46*b);
        rs=vec2(.68,3.98);
      }else if(key<2.5){
        p.xz*=1.53+u;
        p.y=.12+u*(1.22+4.16*b);
        rs=vec2(.46,2.42);
      }else if(key<3.5){
        p.xz=rot(q*4.72)*p.xz*(2.84-u*1.75);
        p.y=.07+u*5.44;rs=vec2(.75,1.7);
      }else if(key<4.5){
        p.xz*=1.+3.*u;p.y=.08+.84*b+u*.58;
      }else if(key<5.5){
        p.xz*=1.+3.6*u;p.y=.18+u*(2.9+5.*b)*(1.-u);
        rs=vec2(.69,1.46);
      }else if(key<6.5){
        p.xz*=.3+4.*u;p.y+=6.94*u*(b-.17)-4.85*u*u;
        rs=vec2(.59,2.51);
      }else{
        p.xz*=3.62;p.y=.23+u*(.33+.94*b);rs=vec2(1.63,.69);
      }
      p.xz+=wind*(.26*u*u)*(.4+b);
      p.xz+=.15*turb*vec2(cos(b*42.+u*8.),sin(a*67.+u*6.));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      rs*=at0.w*(style>2.5?1.36:1.)*length(modelViewMatrix[0].xyz);
      mv.xy+=rot((a-.5)*(key==6.?TAU:1.04))*position.xy*rs;
      gl_Position=projectionMatrix*mv;
      uv0=position.xy;
      vt=vec4(q,strength*dt(u),key,c);
    }`,
	fragment: `
    void main(){
      float d=length(uv0),k=vt.w;
      float inner=exp(-5.*d);
      float alpha=sat(inner*1.33+.32*(1.-smoothstep(.0,1.,d)));
      vec3 c=grade(.34+.27*k+.42*inner)*(1.+2.8*inner);
      if(vt.z==7.){
        float grain=silk(uv0*2.7+vec2(k*81.,chrono*.26));
        float rim=sat(1.-d+.37*(grain-.5));
        float glint=sat((.38+.53*grain)+.22*uv0.y-.13*uv0.x);
        c=grade(.12+.57*glint);alpha=.21*grain*rim*rim*(1.-smoothstep(.72,1.,d));
      }else if(style==3.)alpha=step(abs(uv0.x)+abs(uv0.y),.77);
      gl_FragColor=vec4(c,vt.y*alpha);
    }`
};
//#endregion
//#region src/shared/mythos.js
const plane = () => new T.PlaneGeometry(2, 2);
function shardGeometry(lod, style) {
	if (lod >= 2 || style >= 2) return new T.OctahedronGeometry(1);
	const source = new T.LatheGeometry([
		[0, -1],
		[.71, -.58],
		[.99, -.39],
		[.84, .47],
		[.69, .55],
		[0, 1]
	].map(([x, y]) => new T.Vector2(x, y)), lod === 0 ? 8 : 6);
	const geo = source.toNonIndexed();
	source.dispose();
	geo.computeVertexNormals();
	return geo;
}
function mythos(group, r, { fallback, culture = 0 } = {}) {
	const { max, min } = Math;
	const style = [
		"cinematic",
		"natural",
		"stylized",
		"toon"
	].indexOf(r.style), eco = r.quality === "eco";
	const { variant = 0, score = fallback()[variant].score } = r;
	const random = lcg(r.seed || r.id);
	const density = max(.1, min(1.7, r.density ?? 1)) * (eco ? .67 : 1);
	const lod = min(3, max(eco ? 2 : 0, r.lod | 0));
	const pathSegments = [
		r.quality === "ultra" ? 116 : 86,
		65,
		41,
		26
	][lod];
	const um = (v) => ({ value: v });
	const uniforms = {
		inscription: um(new T.Vector3(...r.inscription || [
			5,
			.36,
			0
		])),
		lod: um(lod),
		chrono: um(0),
		phase: um(0),
		wind: um(new T.Vector2()),
		turb: um(r.turbulence ?? 1),
		dark: um(new T.Color(r.colors[0])),
		tint: um(new T.Color(r.colors[1])),
		light: um(new T.Color(r.colors[2])),
		style: um(style),
		jitter: um(random() * 68),
		culture: um(culture)
	};
	function mesh(geo, vert, fs, order, add = true) {
		const material = fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			chunks: [
				"sat",
				"rot",
				"hash21_b"
			],
			vertex: base + vert,
			fragment: base + fragment + fs,
			blending: add && style !== 3 ? T.AdditiveBlending : T.NormalBlending,
			depthWrite: false,
			forceSinglePass: true
		});
		const part = new T.Mesh(geo, material);
		part.frustumCulled = false;
		part.renderOrder = order;
		group.add(part);
	}
	function many(create, items, vert, fs, order, add = true) {
		if (!items.length) return;
		const count = items.length / 12;
		const at0 = new Float32Array(count * 4), at1 = new Float32Array(count * 4), at2 = new Float32Array(count * 4);
		for (let i = 0, j = 0; i < items.length; i += 12, j += 4) for (let k = 0; k < 4; k++) {
			at0[j + k] = items[i + k];
			at1[j + k] = items[i + k + 4];
			at2[j + k] = items[i + k + 8];
		}
		mesh(instancedFromOwned(create(), count, {
			at0: [at0, 4],
			at1: [at1, 4],
			at2: [at2, 4]
		}), "attribute vec4 at0,at1,at2;\n" + vert, fs, order, add);
	}
	const { stars, stones, masks, points, dirs, uvs, states, indices } = compileScore(score, {
		kind: r.kind,
		style,
		eco,
		pathSegments,
		density,
		random
	});
	if (points.length) {
		const geo = new T.BufferGeometry();
		geo.setIndex(indices);
		for (const [name, arr, dim] of [
			[
				"position",
				points,
				3
			],
			[
				"neighbour",
				dirs,
				3
			],
			[
				"ribbon",
				uvs,
				4
			],
			[
				"schedule",
				states,
				4
			]
		]) geo.setAttribute(name, new T.Float32BufferAttribute(arr, dim));
		mesh(geo, ribbon.vertex, ribbon.fragment, 9);
	}
	if (masks.length) many(plane, masks, maskVertex, maskFragment(masks), 4, false);
	many(() => shardGeometry(lod, style), stones, crystal.vertex, crystal.fragment, 6, false);
	many(plane, stars, spark.vertex, spark.fragment, 11);
	return (time, wx = 0, wz = 0) => {
		const t = time;
		uniforms.chrono.value = t;
		uniforms.phase.value = Math.max(0, Math.min(1, t / r.duration));
		uniforms.wind.value.set(wx, wz);
	};
}
//#endregion
export { mythos as t };
