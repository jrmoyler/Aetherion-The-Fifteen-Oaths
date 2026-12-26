/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as setFrameMotion, t as orbitFrame } from "./cameraFrames.js";
import { a as sparks, i as ground, n as fuel, r as field, t as hearth } from "./hearth.js";
import { n as studyShots, r as drawKiln, t as studyLight } from "./lenses.js";
import * as T from "three";
//#region src/packs/kiln/camera.js
const { min, max, sin: sin$1, cos: cos$1, PI: PI$1 } = Math;
const tau = 2 * PI$1;
const ramp = (t, a, b) => min(1, max(0, (t - a) / (b - a)));
const ease = (t, a, b) => {
	const u = ramp(t, a, b);
	return u * u * (3 - 2 * u);
};
const lerp = (a, b, t) => a + (b - a) * t;
function frame(s, p) {
	const prof = s.shotProfile ?? {};
	const fire = Boolean(prof.fire);
	const centre = prof.centre ?? 2.4;
	const flat = Boolean(prof.flat);
	const wide = Boolean(prof.wide);
	const q = sin$1(p * PI$1) ** 2;
	const aim = centre + sin$1(p * tau) * (fire ? .17 : .09);
	const height = flat ? .61 + .36 * q : fire ? .19 - .082 * q : .38 - .23 * q;
	const distance = (wide ? 14.05 : 12.41) - q * (fire ? 1.36 : 1.59);
	const angle = s.loop ? .46 * sin$1(tau * p) : lerp(-.52, .62, ease(p, 0, 1));
	const hit = (prof.hit ?? 0) * ease(p, .48, .64) * (1 - ease(p, .64, .78));
	return setFrameMotion(orbitFrame(aim, height, distance - hit * 2.7, angle, 37.5), .015 * sin$1(tau * p), hit * .35);
}
function lamp(s, p) {
	const prof = s.shotProfile ?? {};
	const t = p * s.duration;
	return studyLight(s, p, prof.lightY ?? 1.08, (prof.lightPower ?? 16) * (1 + .086 * sin$1(t * 9.74) + .069 * cos$1(t * 7.19)));
}
const kilnCamera = {
	story: true,
	study: true,
	rail: true,
	shots: studyShots,
	frame,
	light: lamp
};
const glass = [`
  varying vec3 eye,point;
  void main(){
    point=position;
    eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`, `
  varying vec3 eye,point;
  uniform float offset,opacity;
  vec3 skin(vec3 p,float t,float depth){
    float lat=p.y;
    p.xz=spin(.39*t+.73*lat+.13*sin(t+6.*lat)+offset)*p.xz;
    p.xz-=.056*gust*lat;
    vec3 loc=p*vec3(3.43,1.67,3.43);
    loc.y-=t*1.08;
    loc.x+=jitter;
    vec2 a=flow(loc*.91+vec3(0.,.39*t,0.))-.5;
    vec2 b=flow(loc*1.85+vec3(a.x,.057*t,a.y)*1.78)-.5;
    loc.xz+=(a*1.21+b*.36)*(.52+.53*swirl);
    vec2 c=flow(loc*2.7+vec3(b.x,.04*t,b.y)*1.23)-.5;
    vec2 d=flow(loc*5.6+vec3(c.y,.37*t,c.x)*1.14)-.5;
    vec2 fine=flow(loc*13.9+vec3(d.x,.71*t,d.y)*1.71)-.5;
    float contour=a.y+.47*b.x+.23*c.x+.102*d.y+.05*fine.x;
    float weight=1.-smoothstep(.0,.075,abs(contour-.027));
    float crack=1.-smoothstep(.0,.033,abs(.74*c.y+.39*b.y+d.x*.31-.094));
    float gate=smoothstep(-.079,.33,a.x+.56*b.y+.17*c.x);
    float ribbon=smoothstep(.15,.43,a.x+.66*b.y+.13*d.x);
    float lower=1.-smoothstep(-.93,.16,lat);
    float vein=weight*gate+crack*sq(gate)*.59;
    float filament=1.-smoothstep(.002,.031,abs(contour+.17*c.y+.07*fine.y));
    vein+=.97*filament*gate;
    float glint=smoothstep(.4,.68,gate)*smoothstep(.12,.48,b.y+.49*c.y+.26*d.x);
    float plasma=.29*ribbon+vein+.22*glint+.08*gate;
    vec3 color=ash*(.072+.39*gate+.17*ribbon)+fire*(.87*plasma+2.35*vein+glint*1.4);
    color+=core*(.48*sq(vein)+.73*glint);
    return color*(.43+.58*lower+.29*depth);
  }
  void main(){
    vec3 dir=normalize(point-eye);
    vec3 foot=eye-dot(eye,dir)*dir;
    float edge=1.-dot(foot,foot);
    float aa=max(.009,fwidth(edge)*1.08);
    float coverage=smoothstep(-aa,aa,edge);
    vec3 n=normalize(foot-dir*sqrt(max(edge,0.)));
    float facing=sat(dot(n,-dir));
    vec3 through=refract(dir,n,.78);
    vec3 farSide=n-2.*through*dot(through,n);
    float rim=1.-facing;
    float burn=mode==0.?smoothstep(.872,.974,phase):0.;
    float d=flow(4.*n+vec3(jitter,-seconds*.48,0.)).x;
    float erode=1.-smoothstep(.09+.79*d,.21+.79*d,burn);
    float t=.69*seconds;
    vec3 frontColor=skin(n,t,1.);
    vec3 innerColor=skin(farSide,t*.71,0.);
    float base=1.-smoothstep(-.71,.19,n.y);
    float occult=mode==1.?1.:mode==5.?.71:0.;
    float innerMask=.12+.54*smoothstep(-.34,.73,n.y)+.41*rim;
    float glassy=mode==0.?.53:1.;
    vec3 color=vec3(.003,.002,.006)+ash*.012;
    color+=(frontColor*(.16+.96*rim+.52*base)+innerColor*innerMask)*(1.-.94*occult);
    // Warm sky reflection across the curved top, and a narrow Fresnel lip.
    float crescent=smoothstep(.14,.94,n.y+.39*n.x);
    color+=fire*sq(rim)*(.16+.65*crescent+.51*base);
    color+=core*pow(rim,4.)*(.08+.17*crescent);
    color+=fire*sq(crescent)*(.066+.29*rim)*(1.-occult);
    color+=ash*(.62+.97*base)*sq(rim);
    color*=glassy;
    color+=flash*(core*.41+1.23*fire)*(.23+.75*rim+base);
    color+=burn*(1.-erode)*3.1*fire;
    float alpha=mix(.931,.996,occult)+.047*rim-.048*crescent;
    gl_FragColor=vec4(tone(color),coverage*opacity*erode*alpha);
    FINISH
  }
`];
const flares = [`
  attribute vec4 lot;
  varying vec2 patchUV;
  varying vec3 flicker;
  uniform float offset,opacity;
  void main(){
    float u=.5+.5*position.x,v=position.y;
    float t=.63*seconds;
    float life=fract(t*(.37+.7*lot.x)+lot.y);
    float bloom=sin(3.141593*life);
    float bend=sin(3.141593*u);
    float longitude=TAU*lot.z-.29*t+offset;
    float lat=mode==0.?-.77+.43*lot.x:-1.17+1.68*lot.x;
    float height=(mode==0.?.37:mode==1.?.98:.52)*(.21+.83*lot.w);
    float arc=mode==0.?.47+.28*lot.y:.42+.32*lot.y;
    lat+=u*arc+bend*(.092+.18*lot.y);
    longitude+=u*(.21+.53*lot.x)+v*(.028+.099*lot.w)*bend;
    float flare=sin(13.*u+12.*life+lot.z*17.)+.44*sin(25.*u-9.*life);
    float radius=.993+bend*height*(.45+.55*bloom)+.031*flare*bend*swirl;
    vec3 pos=vec3(polar(longitude)*cos(lat),sin(lat)).xzy*radius;
    if(mode==0.){
      // Narrow incandescent tongues lick the near side of the glass.
      radius-=.087*bend;
      pos=vec3(polar(longitude)*cos(lat),sin(lat)).xzy*radius;
    }
    if(mode==5.){
      float a=longitude+2.*u;
      vec2 dir=polar(a);
      float r=1.02+.83*lot.x+v*(.028+.064*lot.z)*bend;
      pos=vec3(r*dir.x,.075*(lot.w-.5)+.011*flare,dir.y*r);
      pos.xy=spin(.25+.16*cycle)*pos.xy;
    }
    vec3 eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    vec3 view=normalize(eye-pos);
    float side=dot(view,pos);
    float visible=smoothstep(.936,1.035,length(pos-view*min(side,0.)));
    patchUV=vec2(u,v);
    flicker=vec3(bloom*visible*opacity*(mode==0.?.79:1.),lot.y,t);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }
`, `
  varying vec2 patchUV;
  varying vec3 flicker;
  void main(){
    float u=patchUV.x,v=patchUV.y;
    vec3 rolled=vec3(4.4*u-3.1*flicker.z,1.93*v,flicker.y*109.);
    vec2 n=flow(rolled);
    vec2 m=flow(rolled*3.1+n.x*1.62);
    float thread=abs(v+.94*(n.x-.5)+.42*(m.y-.5));
    float w=exp2(-17.*thread);
    float glow=exp2(-2.61*thread);
    float weight=(1.-v*v)*sin(u*3.141593)*(.24+.77*n.y);
    vec3 c=ash*glow+fire*(1.36*glow+2.48*w)+core*(1.82*w+.078*m.x);
    gl_FragColor=vec4(c,weight*flicker.x);
    FINISH
  }
`];
const halo = [`
  varying vec2 q;
  void main(){
    q=position.xy;
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    center.xy+=position.xy*length(modelViewMatrix[0].xyz)*1.95;
    gl_Position=projectionMatrix*center;
  }
`, `
  varying vec2 q;
  uniform float opacity;
  void main(){
    float r=length(q);
    float aura=exp2(-13.*abs(r-.52))+.17*exp2(-8.*sq(r));
    vec3 c=mix(ash,fire,.33+.5*flash);
    gl_FragColor=vec4(c,aura*(.21+.37*flash)*opacity*(1.-smoothstep(.83,1.,r)));
    FINISH
  }
`];
const dust = [`
  attribute vec4 lot;
  varying vec2 q;
  varying vec3 life;
  void main(){
    float age=fract(lot.x+seconds*(.18+.26*lot.w));
    float turn=TAU*lot.y+.37*age;
    vec2 foot=polar(turn)*(1.47+age*(1.29+1.31*lot.z)+.91*flash);
    foot+=gust*age*age*1.58;
    vec3 p=vec3(foot.x,.29+age*age*(.57+.75*lot.w),foot.y);
    vec4 center=modelViewMatrix*vec4(p,1.);
    float size=.55+age*.71+.31*lot.y;
    center.xy+=spin(turn+1.33*age)*position.xy*length(modelViewMatrix[0].xyz)*size;
    gl_Position=projectionMatrix*center;
    q=position.xy;
    life=vec3(sin(3.141593*age)*fade,lot.z,age);
  }
`, `
  varying vec2 q;
  varying vec3 life;
  void main(){
    vec3 loc=vec3(q*2.71,life.y*83.+life.z);
    vec2 d=flow(loc),m=flow(loc*2.51+d.y);
    float cloud=smoothstep(.05,.81,d.x+.39*m.x-.14);
    float alpha=(1.-smoothstep(.0,.95,dot(q,q)))*life.x*cloud;
    vec3 c=vec3(.008,.006,.013)+ash*.031+fire*flash*.57;
    gl_FragColor=vec4(c,.71*alpha);
    FINISH
  }
`];
//#endregion
//#region src/packs/kiln/index.js
const smooth = T.MathUtils.smoothstep;
const { sin, cos, PI } = Math;
function place(out, variant, i, p, t) {
	const cycle = cos(2 * PI * p);
	if (variant === 0) {
		const growth = .46 + .54 * smooth(p, 0, .067) + .061 * Math.exp(-((p - .067) ** 2) / 59e-5);
		return out.set(0, 1.85 * growth, 0, 2.45 * growth);
	}
	if (variant === 1) return out.set(0, 3.04 - .37 * cycle, 0, 1.87);
	if (variant === 2) {
		const angle = (i ? PI : 0) + t * .78 + p * p * 4.68;
		const radius = 2.89 - .99 * smooth(p, .62, .94);
		return out.set(cos(angle) * radius, 2.83 + sin(angle) * 1.12, sin(angle) * radius * .62, i ? 1.13 : 1.45);
	}
	if (variant === 3) {
		const fall = smooth(p, .31, .64), shrink = smooth(p, .55, .644);
		return out.set(0, 3.67 - 3.23 * fall, 0, 1.34 + .87 * smooth(p, 0, .31) - 2.11 * shrink);
	}
	if (variant === 4) {
		const birth = p - .14 * i;
		return out.set((i - 1) * 2.71 + .28 * sin(t * 1.6 + i), .64 + smooth(birth, 0, .56) * (i === 1 ? 3.15 : 2.08), .5 * cos(t + i), i === 1 ? 1.12 : .9);
	}
	return out.set(0, 2.94, 0, 1.91);
}
function kiln(group, r) {
	if (r.variant >= 6) return hearth(group, r);
	const { uniforms, layer, copies, lod, update, density, variant } = field(r, r.variant);
	const count = variant === 2 ? 2 : variant === 4 ? 3 : 1;
	const nearby = variant === 0 || variant === 3;
	const roots = [];
	const seg = [
		64,
		48,
		36,
		24
	][lod];
	const amount = Math.max(9, Math.ceil((variant === 5 ? 139 : variant === 0 ? 91 : 72) * density / Math.sqrt(count)));
	const plane = new T.PlaneGeometry(2, 2);
	const shell = new T.SphereGeometry(1.05, seg, seg * .5);
	const loops = copies(amount, seg * .5, 2);
	const embers = count > 1 ? copies(Math.ceil(323 * density)) : null;
	for (let i = 0; i < count; i++) {
		const root = new T.Group();
		group.add(root);
		const controls = {
			offset: { value: i * 7.9 },
			opacity: { value: 1 }
		};
		const body = new T.Vector4();
		roots.push({
			root,
			body,
			controls
		});
		layer(root, "Backscatter", plane, halo, 1, {
			uniforms: controls,
			add: true
		});
		layer(root, "Flowing obsidian", shell, glass, 3, { uniforms: controls });
		layer(root, "Coronal loops", loops, flares, 4, {
			uniforms: controls,
			two: true,
			add: true
		});
		if (count > 1) layer(group, "Orbiting embers", embers, sparks, 5, {
			uniforms: {
				body: { value: body },
				fade: controls.opacity
			},
			add: true
		});
	}
	if (count === 1) layer(group, "Radiant embers", copies(Math.ceil(827 * density)), sparks, 5, { add: true });
	layer(group, "Molten scar", plane, ground, 0, { two: true }).scale.set(4.86, 1, 4.86);
	if (variant === 0) fuel(group, layer, r, lod);
	if (nearby) layer(group, "Carbon plume", copies(14 + Math.round(43 * density)), dust, 2);
	return (t, wx = 0, wz = 0) => {
		const p = update(t, wx, wz);
		const alpha = r.loop ? 1 : smooth(p, 0, .026) * (1 - smooth(p, .9, .998));
		uniforms.fade.value = variant === 3 ? alpha * smooth(p, .53, .65) : alpha;
		for (let i = 0; i < count; i++) {
			const { root, body, controls } = roots[i];
			place(body, variant, i, p, t);
			const birth = variant === 4 ? p - .14 * i : p;
			const grown = variant === 0 || r.loop ? 1 : .14 + .86 * smooth(birth, 0, .15);
			const death = variant === 3 ? 1 - smooth(p, .634, .72) : 1;
			body.w *= grown;
			root.position.set(body.x, body.y, body.z);
			root.scale.setScalar(body.w);
			controls.opacity.value = alpha * death * (variant === 4 ? smooth(birth, 0, .07) : 1);
			root.visible = controls.opacity.value > .001;
			if (!i) uniforms.body.value.copy(body);
		}
	};
}
//#endregion
//#region src/packs/kiln/runtime.js
var runtime_default = definePackRuntime({
	key: "kiln",
	kinds: [defineRuntime({
		kind: "kiln",
		render: kiln,
		flat: drawKiln,
		camera: kilnCamera,
		loopRestart: true
	})]
});
//#endregion
export { runtime_default as default };
