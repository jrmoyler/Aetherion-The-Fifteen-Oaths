/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as lcg, s as randomFloats } from "./rng.js";
import { i as instancedPlane, n as instancedFromOwned } from "./instanced.js";
import { t as biome } from "./biome.js";
import * as T from "three";
//#region src/packs/duel/weapons.js
function forgedPair(arms, detail) {
	const pos = [], tags = [], indices = [];
	function weapon(form, side) {
		const curved = form === "s" || form === "k", heavy = form === "h" || form === "a";
		const hilt = form === "d" ? -.91 : form === "l" || form === "b" ? -1.49 : -1.35;
		const handle = form === "p" || form === "t" || heavy ? -2.64 : hilt - .7;
		function solid(part, ...cuts) {
			const offset = pos.length / 3;
			for (let i = 0; i < cuts.length; i++) {
				const [x, y, w, z] = cuts[i];
				for (let j = 0; j < 4; j++) {
					pos.push(x, y + (j === 0 ? w : j === 2 ? -w : 0), j === 1 ? z : j === 3 ? -z : 0);
					tags.push(side, part, j);
					if (!i) continue;
					const a = offset + i * 4 + j, b = offset + i * 4 + (j + 1) % 4;
					indices.push(a - 4, b - 4, a, a, b - 4, b);
				}
			}
		}
		solid(1, [
			handle - .14,
			0,
			.001,
			.001
		], [
			handle,
			0,
			.126,
			.126
		], [
			handle + .14,
			0,
			.06,
			.06
		], [
			hilt,
			0,
			.06,
			.06
		]);
		if (detail) for (let i = 0; i < 6; i++) {
			const x = handle + .12 + i * .077;
			solid(2, [
				x,
				0,
				.064,
				.064
			], [
				x + .033,
				0,
				.074,
				.074
			], [
				x + .052,
				0,
				.064,
				.064
			]);
		}
		if (!heavy) {
			const width = form === "d" ? .23 : form === "r" ? .37 : .43;
			solid(2, [
				hilt - .14,
				0,
				.001,
				.001
			], [
				hilt - .031,
				0,
				width * .71,
				.136
			], [
				hilt + .072,
				0,
				width,
				.074
			], [
				hilt + .16,
				0,
				.09,
				.062
			]);
			for (const d of [-1, 1]) solid(3, [
				hilt,
				.014 * d,
				.01,
				.09
			], [
				hilt + .04,
				d * width * .7,
				.067,
				.111
			], [
				hilt + .26,
				d * width * 1.14,
				.001,
				.001
			]);
		}
		if (form === "a") {
			solid(2, [
				hilt,
				0,
				.067,
				.067
			], [
				-.62,
				0,
				.071,
				.071
			], [
				-.2,
				0,
				.12,
				.099
			], [
				.48,
				0,
				.072,
				.088
			]);
			solid(0, [
				-.89,
				0,
				.001,
				.001
			], [
				-.47,
				0,
				.71,
				.094
			], [
				-.13,
				0,
				.83,
				.138
			], [
				.14,
				0,
				.63,
				.11
			], [
				.37,
				0,
				.08,
				.019
			]);
			solid(3, [
				-.46,
				0,
				.001,
				.149
			], [
				-.16,
				0,
				.52,
				.16
			], [
				.09,
				0,
				.002,
				.131
			]);
		} else if (form === "h") {
			solid(2, [
				hilt,
				0,
				.057,
				.066
			], [
				-.52,
				0,
				.073,
				.085
			], [
				-.16,
				0,
				.22,
				.11
			]);
			solid(0, [
				-.78,
				0,
				.49,
				.136
			], [
				-.66,
				0,
				.66,
				.28
			], [
				.11,
				0,
				.69,
				.28
			], [
				.28,
				0,
				.47,
				.136
			]);
			solid(3, [
				-.51,
				0,
				.57,
				.304
			], [
				-.39,
				0,
				.64,
				.325
			], [
				-.33,
				0,
				.67,
				.324
			]);
		} else {
			const width = {
				d: .12,
				r: .066,
				s: .14,
				k: .16,
				l: .16,
				p: .167,
				t: .101,
				f: .125,
				b: .263
			}[form];
			const tip = form === "p" ? .94 : form === "d" ? .37 : .68;
			const coords = [], groove = [], steps = form === "f" ? detail ? 52 : 26 : curved ? detail ? 24 : 14 : 9;
			for (let i = 0; i <= steps; i++) {
				const u = i / steps, x = hilt + (tip - hilt) * u;
				const y = curved ? (form === "k" ? .32 : .19) * u * (u - .56) * 3 : form === "f" ? .076 * Math.sin(u * 19) : 0;
				let w = width * (.96 - .19 * u) * Math.min(1, 5 * (1 - u));
				if (form === "p") w *= .37 + .79 * Math.sin(Math.PI * u * u);
				if (form === "b") w *= 1 + .17 * Math.sin(u * 21);
				if (form === "k") w *= .68 + u * .85;
				const z = w * .43 + .008;
				coords.push([
					x,
					y,
					w,
					z
				]);
				groove.push([
					x,
					y,
					w * .18,
					z + .019
				]);
			}
			solid(0, ...coords);
			solid(3, ...groove);
			if (form === "t") for (const d of [-1, 1]) solid(0, [
				-.98,
				0,
				.038,
				.047
			], [
				-.57,
				.29 * d,
				.093,
				.053
			], [
				.13,
				.34 * d,
				.072,
				.049
			], [
				.58,
				.29 * d,
				.001,
				.001
			]);
			if (form === "k") solid(3, [
				.15,
				.22,
				.056,
				.042
			], [
				.45,
				.42,
				.094,
				.069
			], [
				.51,
				.05,
				.001,
				.001
			]);
		}
	}
	weapon(arms[0], 1);
	weapon(arms[1], -1);
	const geometry = new T.BufferGeometry();
	geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	geometry.setAttribute("traits", new T.Float32BufferAttribute(tags, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return geometry;
}
//#endregion
//#region src/packs/duel/clash.js
function clash(group, r, uniforms, detail) {
	if (!r.loop && (r.lod | 0) < 3) {
		const count = Math.max(16, Math.round((r.density ?? 1) * (detail ? 129 : 68)));
		const cloud = instancedPlane({
			count,
			attributes: { jitter: [randomFloats(count * 3, lcg(r.seed ?? r.id)), 3] }
		});
		const sparks = fxMaterial({
			uniforms,
			transparent: true,
			depthWrite: false,
			blending: T.AdditiveBlending,
			vertex: `
        uniform float phase,angle;
        uniform vec2 drift;
        attribute vec3 jitter;
        varying vec4 v;
        void main(){
          float t=(phase-.444)*${r.duration.toFixed(5)};
          float age=(t-.055*jitter.z)/(.21+.41*jitter.y);
          if(age<0.||age>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float a=angle+6.2831853*jitter.x;
          vec3 force=vec3(cos(a),sin(a),jitter.z-.5)*(.48+1.93*jitter.y);
          vec3 p=vec3(0.,2.46,.57)+force*(age*1.74-.74*age*age);
          p.y-=1.11*age*age;
          p.xz+=drift*.055*age*age;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          vec3 vel=force*(1.74-1.48*age)-vec3(0.,2.22*age,0.);
          vec2 dir=normalize((mat3(modelViewMatrix)*vel).xy+.00001);
          vec2 size=vec2(.007+.015*jitter.x,.016+.16*jitter.z*(1.-age));
          mv.xy+=mat2(dir.y,-dir.x,dir.x,dir.y)*(position.xy*size)*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*mv;
          v=vec4(position.xy,jitter.x,1.-smoothstep(.22,1.,age));
        }`,
			fragment: `
        uniform vec3 first,second;
        varying vec4 v;
        void main(){
          float d=length(v.xy);
          float a=1.-smoothstep(.08,.98,d);
          vec3 col=mix(first,second,v.z)+vec3(1.,.86,.49)*exp(-3.1*d);
          gl_FragColor=vec4(2.36*col,a*v.w);
        }`
		});
		const contact = new T.Mesh(cloud, sparks);
		contact.name = "Duel · collision sparks";
		contact.frustumCulled = false;
		contact.renderOrder = 10;
		group.add(contact);
	}
	if (r.variant === 24 || r.variant === 68) {
		const forge = r.variant === 24;
		function batch(g, n, vert, frag, solid = false) {
			const shape = instancedFromOwned(g, n, { layer: [Float32Array.from({ length: n }, (_, i) => i), 1] });
			const base = `
        uniform float phase,angle,style;
        uniform vec2 drift;
        uniform vec3 first,second;
        varying vec4 v;
      `;
			const m = new T.Mesh(shape, fxMaterial({
				uniforms,
				transparent: true,
				side: T.DoubleSide,
				forceSinglePass: true,
				depthWrite: solid,
				blending: solid ? T.NormalBlending : T.AdditiveBlending,
				chunks: ["hash11_duel"],
				vertex: base + "attribute float layer;" + vert,
				fragment: base + frag.replace("DONE", "")
			}));
			m.frustumCulled = false;
			m.renderOrder = solid ? 8 : 9;
			group.add(m);
		}
		if (forge) {
			batch(new T.LatheGeometry([
				[0, -.61],
				[.22, -.57],
				[.23, .29],
				[.51, .3],
				[.58, .44],
				[.49, .62],
				[.16, .71],
				[0, .71]
			].map((v) => new T.Vector2(...v)), 8), detail ? 36 : 20, `
        varying float cap;
        void main(){
          float t=clamp((phase-.417-.053*hash(layer))/.394,0.,1.);
          float a=layer*2.39+.34*hash(layer+.31);
          float rad=(1.-pow(1.-t,2.))*(1.72+2.14*hash(layer+.41));
          vec3 p=vec3(cos(a)*rad,2.46+sin(a)*rad+1.46*t-2.71*t*t,.51+1.7*t*sin(layer*37.));
          p.xz+=drift*.18*t*t;
          vec3 b=position*(.096+.196*hash(layer+.33))*sin(t*3.14159);
          float twist=a+t*7.;
          b.xy=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*b.xy;
          b.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*b.xz;
          vec4 mv=modelViewMatrix*vec4(p+b,1.);
          cap=position.y;
          v=vec4(mv.xyz,1.-smoothstep(.59,1.,t));
          gl_Position=projectionMatrix*mv;
        }`, `
        varying float cap;
        void main(){
          vec3 n=normalize(cross(dFdx(v.xyz),dFdy(v.xyz)));
          float key=clamp(dot(n,normalize(vec3(-.6,.57,.53))),0.,1.);
          vec3 pigment=cap>.28?vec3(.94,.49,.15):vec3(.49,.61,.82);
          vec3 col=pigment*(.24+.84*key)+pow(key,13.)*1.35;
          if(cap>.43&&cap<.52)col+=vec3(.86,.21,.03);
          gl_FragColor=vec4(col,v.w);DONE
        }`, true);
			batch(new T.PlaneGeometry(2, 2, detail ? 74 : 36, 1), 10, `
        void main(){
          float f=uv.x;
          float t=clamp((phase-.419-.009*layer)/.32,0.,1.);
          float a=layer*2.39+f*2.79+t*1.81;
          float r=(1.-pow(1.-t,2.))*(1.91+.91*hash(layer))+.078*sin(14.*f+layer);
          r+=position.y*(.023+.082*hash(layer+1.));
          vec3 p=vec3(cos(a)*r,2.46+sin(a)*r,.63+.51*sin(a));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          v=vec4(uv.x,position.y,hash(layer),sin(t*3.14159));
        }`, `
        void main(){
          float glow=pow(max(0.,1.-abs(v.y)),1.6);
          gl_FragColor=vec4(mix(vec3(1.,.26,.04),vec3(1.,.84,.43),glow)*1.76,glow*v.w*sin(v.x*3.14));DONE
        }`);
		} else batch(new T.PlaneGeometry(2, 2, detail ? 96 : 44, 1), detail ? 18 : 11, `
        vec2 endpoint(float side,float x){
          float recoil=smoothstep(.51,.91,phase);
          float spring=sin(76.*max(0.,phase-.444))*exp(-19.*abs(phase-.444));
          float attack=smoothstep(.04,.44,phase);
          float angle0=angle+(side<0.?2.08:0.)+side*(.92*(1.-attack+.36*recoil)-.09*exp(-abs(phase-.444)*31.)-.45*recoil);
          return vec2(0.,2.46+.33*recoil)+vec2(cos(angle0),sin(angle0))*(x-1.51*(1.-attack)-1.08*recoil-.18*spring);
        }
        void main(){
          float f=uv.x,k=hash(layer);
          float rise=sin(f*3.14159);
          float signY=mod(layer,2.)<.5?1.:-1.;
          float end=signY>0.?.94:-2.57;
          vec2 p=mix(endpoint(-1.,end),endpoint(1.,end),f);
          float noise=hash(floor(phase*39.)+floor(f*36.)+layer*81.);
          p.y+=signY*rise*(.79+1.62*k+.15*sin(7.*f+layer+phase*24.));
          p.xy+=.32*rise*vec2(cos(47.*f+layer+phase*8.),noise-.5);
          p.x+=position.y*(.022+.063*k)+drift.x*.032*rise;
          vec3 pt=vec3(p,.64+rise*sin(f*6.+layer)*.51);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
          v=vec4(f,position.y,k,smoothstep(.23,.45,phase)*(1.-smoothstep(.66,.86,phase)));
        }`, `
        void main(){
          float edge=pow(max(0.,1.-abs(v.y)),1.35);
          float surge=pow(.5+.5*cos(v.x*27.-phase*71.),5.);
          vec3 c=mix(vec3(.12,.45,1.),vec3(.71,.34,1.),v.z)+.68*surge;
          gl_FragColor=vec4(c*1.61,edge*v.w*(.53+.47*surge));DONE
        }`);
	}
}
//#endregion
//#region src/packs/duel/index.js
function duel(group, r) {
	const step = biome(group, r, { mode: 2 });
	const detail = (r.lod | 0) < 2;
	const geometry = forgedPair(r.arms || "ll", detail);
	const uniforms = {
		phase: { value: 0 },
		angle: { value: (r.tilt || 0) * Math.PI / 180 },
		hold: { value: r.loop ? 1 : 0 },
		drift: { value: new T.Vector2() },
		first: { value: new T.Color(r.colors[1]) },
		second: { value: new T.Color(r.colors[0]) },
		style: { value: [
			"cinematic",
			"natural",
			"stylized",
			"toon"
		].indexOf(r.style) }
	};
	const material = fxMaterial({
		uniforms,
		transparent: true,
		side: T.DoubleSide,
		forceSinglePass: true,
		depthWrite: false,
		vertex: `
      uniform float phase,angle,hold;
      attribute vec3 traits;
      varying vec3 n,tag;
      varying vec4 edge;
      void main(){
        float cycle=sin(phase*6.283185);
        float t=hold>.5?.452+.062*cycle:phase;
        float attack=smoothstep(.04,.44,t);
        float recoil=smoothstep(.51,.91,t);
        float s=traits.x;
        float delta=t-.444;
        float hit=exp(-abs(delta)*31.);
        float spring=sin(76.*max(0.,delta))*exp(-19.*abs(delta));
        float sweep=1.-attack+.36*recoil;
        float theta=angle+(s<0.?2.08:0.)+s*(.92*sweep-.09*hit-.45*recoil);
        mat2 turn=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
        vec3 p=position;
        p.x-=1.51*(1.-attack)+1.08*recoil+.18*spring;
        p.xy=turn*p.xy;
        p.z+=.39+s*(.136-.086*hit)+.1*(1.-attack);
        p.y+=2.46+.33*recoil;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        n=normalMatrix*vec3(turn*normal.xy,normal.z);
        tag=traits;
        float alpha=smoothstep(.015,.23,t)*(1.-smoothstep(.59,.87,t));
        edge=vec4(position.x,position.y,alpha,hit);
      }`,
		fragment: `
      uniform vec3 first,second;
      uniform float phase,style;
      varying vec3 n,tag;
      varying vec4 edge;
      void main(){
        if(edge.z<.004)discard;
        vec3 pigment=tag.x>0.?first:second;
        vec3 normal=n/max(length(n),.00001);
        float side=abs(dot(normal,normalize(vec3(.2,.8,.55))));
        float gleam=pow(side,16.);
        float horizon=reflect(vec3(0.,0.,-1.),normal).y;
        float metal=smoothstep(-.17,.094,horizon);
        float bevel=pow(max(0.,1.-abs(normal.z)),2.6);
        float polish=.5+.5*sin(edge.x*76.+sin(edge.x*18.+tag.x*5.)*2.7);
        float stripe=exp(-26.*abs(edge.x+2.55-5.*phase));
        float strike=edge.w*exp(-abs(edge.x)*6.);
        float flame=.73+.24*sin(edge.x*8.-phase*35.);
        vec3 color=mix(vec3(.025,.038,.055),pigment,.18+.61*side);
        color+=vec3(.086,.11,.14)*side+vec3(gleam*.83);
        color*=.63+.59*metal+.059*polish;
        color+=vec3(.56,.71,.87)*bevel+vec3(.73,.97,1.)*exp(-31.*abs(horizon-.064));
        if(tag.y>.5)color=vec3(.057,.032,.031)+.063*side;
        if(tag.y>1.5)color=vec3(.83,.44,.16)*(.31+side)+gleam;
        if(tag.y>2.5)color=pigment*(flame*2.56)+vec3(.09,.13,.17);
        color+=vec3(1.,.96,.79)*(1.73*stripe+3.16*strike);
        if(style>1.5)color=floor(color*4.)*.25;
        gl_FragColor=vec4(color,edge.z);
      }`
	});
	const mesh = new T.Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.renderOrder = 7;
	mesh.name = "Duel · forged pair";
	group.add(mesh);
	clash(group, r, uniforms, detail);
	return (time, wx = 0, wz = 0) => {
		step(time, wx, wz);
		uniforms.drift.value.set(wx, wz);
		uniforms.phase.value = r.loop ? time / r.duration % 1 : time / r.duration;
	};
}
//#endregion
//#region src/packs/duel/runtime.js
var runtime_default = definePackRuntime({
	key: "duel",
	kinds: [defineRuntime({
		kind: "duel",
		render: duel,
		camera: { rig: "elemental" }
	})]
});
//#endregion
export { runtime_default as default };
