/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { n as prismScore, t as prismCatalog } from "./catalog9.js";
import { t as frontier } from "./frontier.js";
import * as T from "three";
//#region src/packs/prism/facets.js
function prismFacets(fine) {
	const { sin, cos, PI, max, min, hypot } = Math, tau = PI * 2;
	const positions = [], bary = [], stage = [], pivots = [];
	const tri = (p, q, z, { pivot, start, life, role }, shade) => {
		for (const v of [
			p,
			q,
			z
		]) {
			positions.push(...v);
			pivots.push(...pivot);
			stage.push(start, life, role, shade);
		}
		bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
	};
	const add = (a, b, k = 1) => [
		a[0] + b[0] * k,
		a[1] + b[1] * k,
		a[2] + b[2] * k
	];
	const cross = (a, b) => [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0]
	];
	const unit = (a) => {
		const length = max(1e-6, hypot(...a));
		return a.map((x) => x / length);
	};
	const frame = (p, q) => {
		const axis = unit(add(q, p, -1));
		const across = unit(cross(axis, Math.abs(axis[2]) < .9 ? [
			0,
			0,
			1
		] : [
			0,
			1,
			0
		]));
		return [across, cross(across, axis)];
	};
	function foil(t, p, q, w, life, role = 0) {
		const d = add(q, p, -1), [u, v] = frame(p, q);
		const at = (k, x, z) => add(add(add(p, d, k), u, x * w), v, z * w);
		const base = at(.017, 0, .33), ridge = at(.39, 0, .97), end = at(1.11, 0, 0);
		const plate = {
			pivot: p,
			start: t,
			life,
			role
		};
		for (const s of [-1, 1]) {
			const root = at(.072, .72 * s, .43), lip = at(.21, 1.19 * s, .21), tip = at(.73, .58 * s, .18);
			const inner = at(.48, .22 * s, .91);
			const face = (a, b, c, shade) => tri(a, b, c, plate, shade);
			face(base, root, ridge, s > 0 ? .16 : .37);
			face(root, lip, ridge, s > 0 ? .61 : .24);
			face(lip, ridge, inner, .22);
			face(lip, inner, tip, s > 0 ? .43 : .87);
			face(inner, tip, end, s > 0 ? .77 : .32);
			face(ridge, inner, end, .91);
			if (!fine) continue;
			const outer = at(.42, 1.08 * s, .01), tail = at(.84, .72 * s, .11);
			face(outer, tail, at(.59, .78 * s, .35), s > 0 ? .78 : .49);
			face(lip, outer, at(.23, 1.48 * s, -.32), .39);
			face(outer, at(.23, 1.48 * s, -.32), tail, .17);
			const back = at(.36, 0, -.96);
			face(root, back, lip, .32);
			face(lip, back, tip, .51);
			face(tip, back, end, .66);
		}
	}
	function node(t, p, w, life = 23) {
		const n = fine ? 8 : 6, plate = {
			pivot: p,
			start: t,
			life,
			role: 1
		};
		const at = (i, k, z) => add(p, [
			cos(i * tau / n) * k,
			sin(i * tau / n) * k,
			z
		], w);
		for (let i = 0; i < n; i++) {
			const face = (a, b, c, tone) => tri(a, b, c, plate, tone);
			const x = at(i, .76, .07), y = at(i + 1, .76, .07), k = at(i + .5, 1.1, .23);
			face(x, y, k, i % 2 ? .28 : .66);
			face(at(i, .61, .27), at(i + 1, .61, .27), at(0, 0, .83), i % 2 ? .87 : .42);
			face(x, y, at(0, 0, -.76), i % 2 ? .27 : .62);
			if (fine) {
				const edge = at(i + .5, i % 2 ? 1.31 : 1.55, -.16);
				face(x, k, edge, .17);
				face(y, k, edge, .72);
			}
		}
	}
	function track(t, p, q, w = .12, dt = 13) {
		const d = add(q, p, -1), len = hypot(...d);
		if (len < .65) return;
		const [u, v] = frame(p, q);
		const width = min(.46, max(.16, w * 1.67));
		const n = max(1, Math.floor(len / (fine ? .63 : 1.23)));
		const at = (f, x, z) => add(add(add(p, d, f), u, x * width), v, z * width);
		for (let i = 0; i < n; i++) {
			const f = (i + .45) / n, o = at(f, 0, 0), dir = i % 2 ? 1 : -1;
			const plate = {
				pivot: o,
				start: t + dt * f,
				life: 23,
				role: 2
			};
			for (const s of [-1, 1]) {
				const a = at(f - .27 / n, .84 * s, -.21), b = at(f + .35 / n, .77 * s, .03);
				const c = at(f - .04 / n, 1.43 * s, .46 * dir), k = at(f - .27 / n, 1.47 * s, .06);
				tri(a, b, c, plate, dir * s > 0 ? .31 : .78);
				tri(a, k, c, plate, .19);
				if (fine) tri(k, c, at(f + .27 / n, 1.49 * s, .13), plate, .57);
			}
		}
	}
	function finish() {
		if (!positions.length) return null;
		const geometry = new T.BufferGeometry();
		for (const [name, data, size] of [
			[
				"position",
				positions,
				3
			],
			[
				"bary",
				bary,
				3
			],
			[
				"pivot",
				pivots,
				3
			],
			[
				"clockFace",
				stage,
				4
			]
		]) geometry.setAttribute(name, new T.Float32BufferAttribute(data, size));
		return geometry;
	}
	return {
		foil,
		node,
		track,
		frame,
		add,
		finish
	};
}
//#endregion
//#region src/packs/prism/index.js
function prism(group, r) {
	const fine = (r.lod ?? 0) < 2 && r.quality !== "eco";
	const { sin, PI } = Math, tau = PI * 2;
	const { foil, node, track, frame, add, finish } = prismFacets(fine);
	const first = group.children.length;
	const update = frontier(group, r, (idx, tools) => {
		const script = r.script || prismCatalog()[idx].script;
		const api = { ...tools };
		const collect = (name, action) => {
			api[name] = (...args) => {
				action(...args);
				return tools[name](...args);
			};
		};
		collect("rock", (t, p, v, w = .43, life = 49) => foil(t, p, add(p, v), w, life));
		collect("line", (t, p, q, w = .12, dt = 13) => {
			track(t, p, q, w, dt);
			if (dt <= 8) node(t + dt, q, Math.min(.46, .19 + w), 20);
		});
		collect("zap", (t, p, q, m = 1) => {
			const [u, v] = frame(p, q), d = add(q, p, -1);
			const count = fine ? 7 : 4;
			for (let j = 0; j < count; j++) {
				const f = j / count, s = j % 2 ? 1 : -1;
				const base = add(p, d, f), end = add(p, d, f + .94 / count);
				foil(t + 10 * f, add(base, u, .21 * s * m), add(add(end, u, -.21 * s * m), v, .3 * m), .104 * m, 21, 2);
			}
			node(t + 10, q, .31 * m);
		});
		collect("path", (t, dt, w, fn) => {
			const n = fine ? 10 : 5;
			for (let i = 0; i < n; i++) {
				const f = i / n, p = fn(f), q = fn(f + .85 / n);
				foil(t + dt * f, p, q, w * .69, 21, 2);
			}
		});
		collect("hit", (t, p = tools.G, m = 1) => {
			const count = fine ? 9 : 5;
			for (let i = 0; i < count; i++) {
				const a = i * tau / count;
				const base = tools.face(p, a, .29 * m, .04);
				const end = tools.face(p, a + .18, (i % 2 ? 1.06 : 1.44) * m, .59 * sin(a * 3));
				foil(t, base, end, .122 * m, 19, 3);
			}
		});
		collect("spiral", (t, p, q, r1, r2, turns = 1.7, dt = 30, w = .11, kind = 0, start = 0) => {
			const N = fine ? 18 : 8;
			const at = (f) => tools.ring(tools.mix(p, q, f), start + tau * turns * f, r1 + (r2 - r1) * f);
			for (let i = 0; i < N; i += 2) foil(t + i / N * dt, at(i / N), at((i + 1) / N), w * .93, 24, 2);
		});
		collect("wall", (t, o, R, n, angle) => {
			for (let j = 0; j < n; j++) node(t + j, tools.face(o, tau * j / n + angle, R, -.21), .34);
		});
		if (idx === 24) {
			const U = [
				-2.86,
				4.35,
				-.3
			], V = [
				2.86,
				4.35,
				-.3
			];
			const route = [
				tools.A,
				tools.H,
				tools.B,
				tools.L,
				V
			];
			for (let j = 0; j < 4; j++) {
				const p = route[j], q = route[j + 1];
				const [u, v] = frame(p, q), a = tools.mix(p, q, .32), b = tools.mix(p, q, .68);
				foil(11 + j * 6, add(p, v, .24), add(a, u, .43), .23, 26);
				foil(13 + j * 6, add(a, u, .43), add(b, u, -.34), .16, 26);
				foil(15 + j * 6, add(b, u, -.34), add(q, v, .24), .21, 26);
			}
			node(31, U, .51, 25);
			node(36, V, .51, 25);
			node(42, tools.C, .62, 21);
			const bend = [
				tools.G,
				[
					-.98,
					.61,
					.59
				],
				[
					.83,
					1.08,
					.32
				],
				[
					-.65,
					1.58,
					.44
				],
				tools.C
			];
			for (let j = 0; j < 4; j++) {
				const a = bend[j], b = bend[j + 1];
				foil(42 + 2.25 * j, a, b, .23, 26, 2);
				node(42 + 2.25 * j, a, .18, 21);
			}
			for (let j = -2; j <= 2; j++) {
				const end = tools.plus(tools.H, 1.42 * j, 0);
				foil(51, tools.C, end, .18, 24, 2);
				node(63, end, .25, 17);
			}
		}
		prismScore(script, api);
	}, { prism: true });
	const geometry = finish();
	if (!geometry) return update;
	const uniforms = group.children[first].material.uniforms;
	const material = fxMaterial({
		uniforms,
		side: T.DoubleSide,
		transparent: true,
		depthWrite: true,
		forceSinglePass: true,
		vertex: `
      attribute vec3 pivot,bary;
      attribute vec4 clockFace;
      uniform float phase,time;
      uniform vec2 gust;
      varying vec3 uvw,local;
      varying vec4 info;
      void main(){
        float f=clamp((phase-clockFace.x)/clockFace.y,0.,1.);
        float role=clockFace.z;
        float start=role<.5?.29:role>2.5?.24:.13;
        float reveal=smoothstep(0.,start,f)*(1.-smoothstep(.71,1.,f));
        vec3 p=pivot+(position-pivot)*reveal;
        if(role>2.5){
          p+=normalize(position-pivot+vec3(.001))*f*f*.85;
          p.xz+=gust*.021*f*f;
        }
        uvw=bary;local=p;
        info=vec4(clockFace.w,role,f,reveal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        if(reveal<.001)gl_Position=vec4(3.,3.,1.,1.);
      }
    `,
		fragment: `
      uniform vec3 dusk,accent,tip;
      uniform float time,phase,mode;
      varying vec3 uvw,local;
      varying vec4 info;
      void main(){
        vec3 d=uvw/max(fwidth(uvw),vec3(.00001));
        float distanceEdge=min(d.x,min(d.y,d.z));
        float edge=1.-smoothstep(.14,1.03,distanceEdge);
        vec3 normal=normalize(cross(dFdx(local),dFdy(local))+vec3(1e-7));
        float light=dot(normal,normalize(vec3(-.32,.68,.69)))*.5+.5;
        float tone=.69*info.x+.31*light;
        float cell=floor(tone*5.)*.25;
        vec3 enamel=mix(dusk,accent,.086+.76*cell);
        vec3 facets=mix(enamel,tip,.84*smoothstep(.57,.85,tone));
        float lead=pow(max(0.,1.-info.z),3.);
        float flash=exp(-abs(uvw.z+.37*uvw.x+info.z*2.-1.03)*27.);
        float stripe=step(.51,info.x)*smoothstep(.53,.87,uvw.z);
        vec3 col=facets*(.63+.51*cell)+tip*(.58*flash+.43*stripe+.36*lead);
        vec3 rim=mix(dusk*.57,tip*1.32,smoothstep(.47,.67,info.x));
        col=mix(col,rim,edge*.84);
        ${fine ? `
        float notch=abs(uvw.z+.25*uvw.y-.58);
        float foil=1.-smoothstep(.004,.023+fwidth(notch),notch);
        col+=tip*foil*.32*step(.49,info.x);
        ` : ""}
        if(mode==0.)col=mix(col,vec3(dot(col,vec3(.27,.62,.11))),.21)*.79;
        if(mode==3.)col=mix(floor(col*4.+.39)*.25,dusk*.21,step(.66,edge));
        float fade=smoothstep(.0,.16,info.w)*(1.-smoothstep(86.,100.,phase));
        if(fade<.005)discard;
        gl_FragColor=vec4(col,fade*(info.y>1.5?.85:.96));
      }
    `
	});
	const mesh = new T.Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.renderOrder = 4;
	mesh.name = "Prism · folded optics";
	group.add(mesh);
	return update;
}
//#endregion
//#region src/packs/prism/runtime.js
var runtime_default = definePackRuntime({
	key: "prism",
	kinds: [defineRuntime({
		kind: "prism",
		render: prism,
		camera: { rig: "crystal" }
	})]
});
//#endregion
export { runtime_default as default };
