/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { O as ridge, r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { n as smooth, r as stream, t as sat } from "./math.js";
import { a as ULTIMATE_IMPACT, i as ULTIMATE_DURATION, n as level, o as ULTIMATE_WAVE_TIME, s as ultimateWave, t as finishers } from "./pack2.js";
import { t as disposeTree } from "./dispose.js";
import { i as buildGeometry } from "./ribbon.js";
import "./geometry.js";
import { n as flightPhase, r as isRanged } from "./plan2.js";
import { t as uploadPrefix } from "./uploads.js";
import { t as furrow, u as brush } from "./furrows.js";
import { n as travelGain } from "./impactMotion.js";
import * as T$1 from "three";
import { Bone, Matrix4, Vector3 } from "three";
//#region src/combat/surfaces.js
const front = new T$1.Vector3(0, 0, 1);
const vertex$1 = `
  varying vec2 p;
  void main(){
    p=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
function surface(colors, fragment, flavor = 0, solid = false) {
	return fxMaterial({
		uniforms: {
			low: { value: colors[0] },
			body: { value: colors[1] },
			edge: { value: colors[2] },
			core: { value: colors[3] },
			stamp: { value: 0 },
			gain: { value: 1 },
			flavor: { value: flavor }
		},
		vertex: vertex$1,
		fragment: `
      uniform vec3 low,body,edge,core;
      uniform float stamp,gain,flavor;
      varying vec2 p;
      ${ridge}
      ` + fragment,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"fbm3"
		],
		transparent: true,
		depthWrite: false,
		side: T$1.DoubleSide,
		forceSinglePass: true,
		blending: solid ? T$1.NormalBlending : T$1.AdditiveBlending
	});
}
const ribbonFragment = `
 void main(){
   float u=p.x,v=p.y;
   float n=fbm(vec2(u*6.-stamp*2.7,v*3.+stamp*.57));
   float filament=sin(27.*v+7.*n+4.*u);
   float erosion=n*.49+.16*filament;
   float bodyMask=smoothstep(.02,.66,v+erosion-.24);
   float hot=ridge(v-.953,74.);
   float thin=ridge(v-.81-.05*n,110.);
   float curl=0.;
   if(flavor<.5){
     bodyMask*=smoothstep(.05,.4,n+v*.53);
     curl=.3*ridge(v-.34-.23*n,14.);
   }else if(flavor<1.5){
     bodyMask*=.18;
     curl=ridge(filament-.94,8.)*.68+ridge(v-.55-.3*sin(u*5.+stamp),52.)*.75;
   }else if(flavor<2.5){
     bodyMask*=.38;
     curl=.52*ridge(v-.5,34.)+.5*ridge(v-.23,60.);
   }else if(flavor<3.5){
     bodyMask*=.55+.45*step(.45,fract(u*19.+v*4.));
     curl=.38*ridge(fract(17.*u+v*5.)-.49,32.);
   }else if(flavor<4.5){
     bodyMask=.74*smoothstep(.18,.32,v+.14*filament);
     curl=ridge(v-.29-.12*n,68.);
   }else{
     bodyMask*=.42;
     curl=.72*ridge(v-.42-.21*sin(u*9.+stamp),58.);
   }
   float fade=smoothstep(0.,.09,u)*(1.-smoothstep(.952,1.,u));
   vec3 col=mix(low,body,smoothstep(.18,.89,v));
   col=mix(col,edge,smoothstep(.78,.97,v));
   col+=hot*core*2.+thin*edge*.73+curl*edge;
   float alpha=clamp(bodyMask+hot+.66*thin+curl,0.,1.);
   gl_FragColor=vec4(col,alpha*fade*gain*(1.-smoothstep(.97,1.,v)));
 }`;
function strip(group, colors, flavor, segments = 40) {
	const pos = new T$1.BufferAttribute(new Float32Array(6 * (segments + 1)), 3).setUsage(T$1.DynamicDrawUsage);
	const uv = new T$1.BufferAttribute(new Float32Array(4 * (segments + 1)), 2);
	const triangles = [];
	for (let i = 0; i <= segments; i++) {
		const a = 2 * i;
		uv.setXY(a, i / segments, 0);
		uv.setXY(a + 1, i / segments, 1);
		if (i < segments) triangles.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
	}
	const geo = new T$1.BufferGeometry().setAttribute("position", pos).setAttribute("uv", uv).setIndex(triangles);
	const mat = surface(colors, ribbonFragment, flavor, flavor === 4);
	const mesh = new T$1.Mesh(geo, mat);
	mesh.frustumCulled = false;
	mesh.renderOrder = 5;
	mesh.visible = false;
	group.add(mesh);
	const a = new T$1.Vector3(), b = new T$1.Vector3();
	const data = pos.array;
	let lastTime;
	function same(v, i) {
		return data[i] === Math.fround(v.x) && data[i + 1] === Math.fround(v.y) && data[i + 2] === Math.fround(v.z);
	}
	function draw(t, alpha, sample) {
		mesh.visible = alpha > .001;
		if (!mesh.visible) return;
		mat.uniforms.stamp.value = t;
		mat.uniforms.gain.value = alpha;
		let changed = t !== lastTime;
		for (let i = 0; i <= segments; i++) {
			sample(i / segments, a, b, i);
			if (!changed) {
				if (same(a, i * 6) && same(b, i * 6 + 3)) continue;
				changed = true;
			}
			a.toArray(data, i * 6);
			b.toArray(data, i * 6 + 3);
		}
		if (changed) pos.needsUpdate = true;
		lastTime = t;
	}
	return {
		mesh,
		draw
	};
}
const sealFragment = `
  void main(){
    vec2 v=(p-.5)*2.;
    float d=length(v);
    if(d>1.) discard;
    float a=atan(v.y,v.x)+stamp;
    float s=6.2831853/6.;
    float hex=cos(floor(.5+a/s)*s-a)*d;
    float notches=step(.73,cos(a*42.))*smoothstep(.72,.74,d)*(1.-smoothstep(.85,.87,d));
    float inner=ridge(d-.53,98.)*.65+ridge(hex-.51,92.)*.83;
    float outer=ridge(d-.92,120.)+ridge(d-.89,105.)*.52+notches*.67;
    float flare=ridge(d-.9,14.)*.28+ridge(hex-.52,10.)*.24;
    if(flavor==1.){
      inner=0.;outer=ridge(d-.86,76.)+.47*ridge(d-.68,48.);
      flare=.32*ridge(d-.87,12.);
    }
    if(flavor==2.){
      vec2 cell=v*4.;
      vec2 r=vec2(1.,1.732);
      vec2 x=mod(cell,r)-r*.5,y=mod(cell+r*.5,r)-r*.5;
      vec2 h=abs(dot(x,x)<dot(y,y)?x:y);
      float dist=max(h.x,dot(h,vec2(.5,.866)));
      inner=ridge(dist-.5,57.)*.36;
      float wave=fract(stamp*1.65);
      flare=.22+.22*ridge(d-wave,20.);
      outer+=ridge(d-.96,75.);
    }
    float light=inner+outer;
    vec3 col=mix(body,edge,clamp(light,0.,1.))+core*pow(min(1.,light),3.)*.8;
    gl_FragColor=vec4(col,clamp(light+flare,0.,1.)*gain);
  }`;
function seal(group, colors, style = 0, part) {
	const mat = surface(colors, sealFragment, style);
	const mesh = new T$1.Mesh(new T$1.PlaneGeometry(2, 2), mat);
	if (part) mesh.userData.renderPart = part;
	mesh.visible = false;
	mesh.renderOrder = 4;
	group.add(mesh);
	return (center, normal, radius, alpha, t, width = 1) => {
		mesh.visible = alpha > .001 && radius > .001;
		if (!mesh.visible) {
			if (mat.uniforms.gain.value !== 0) {
				mesh.position.set(0, 0, 0);
				mesh.scale.setScalar(1);
				mesh.quaternion.identity();
				mat.uniforms.gain.value = mat.uniforms.stamp.value = 0;
			}
			return;
		}
		mesh.position.copy(center);
		mesh.scale.set(radius * width, radius, 1);
		mesh.quaternion.setFromUnitVectors(front, normal);
		mat.uniforms.gain.value = sat(alpha);
		mat.uniforms.stamp.value = t;
	};
}
function sparks(group, capacity) {
	const mat = new T$1.MeshBasicMaterial({
		transparent: true,
		blending: T$1.AdditiveBlending,
		depthWrite: false
	});
	const mesh = new T$1.InstancedMesh(new T$1.OctahedronGeometry(1), mat, capacity);
	mesh.instanceMatrix.setUsage(T$1.DynamicDrawUsage);
	mesh.frustumCulled = false;
	mesh.renderOrder = 8;
	mesh.count = 0;
	group.add(mesh);
	const matrix = new T$1.Matrix4(), rotation = new T$1.Quaternion(), scale = new T$1.Vector3();
	const col = new T$1.Color(), direction = new T$1.Vector3();
	function emit(p, dir, radius, length, color, power = 1) {
		if (power < .005 || radius < 1e-4 || mesh.count >= capacity) return;
		rotation.setFromUnitVectors(front, direction.copy(dir).normalize());
		matrix.compose(p, rotation, scale.set(radius, radius, length));
		mesh.setMatrixAt(mesh.count, matrix);
		mesh.setColorAt(mesh.count++, col.copy(color).multiplyScalar(power));
	}
	return {
		emit,
		clear() {
			mesh.count = 0;
		},
		flush() {
			mesh.visible = mesh.count > 0;
			if (!mesh.count) return;
			uploadPrefix(mesh.instanceMatrix, mesh.count);
			uploadPrefix(mesh.instanceColor, mesh.count);
		}
	};
}
//#endregion
//#region src/combat/wingSkeleton.js
const pi = Math.PI;
function wingStroke({ open, rise, hang }, style, side = 0) {
	const butterfly = style === "butterfly", flutter = style === "flutter";
	const delay = side * .008;
	const time = open - 1 + rise;
	const pulse = (u, start, width) => Math.sin(pi * sat((u - start) / width)) ** 2;
	const launch = (lag) => {
		const u = time - lag - delay;
		return smooth((u + .135) / .37) * (1 - smooth((u - .235) / .51));
	};
	const hover = (lag) => {
		const u = hang - lag - delay;
		const width = flutter ? .38 : butterfly ? .43 : .44;
		return pulse(u, 0, width) + pulse(u, .45, width);
	};
	const rest = (.67 * smooth((open - .25) / .54) - .32 * smooth(rise / .65)) * (1 - smooth((hang - .87) / .13));
	const power = flutter ? 1.22 : butterfly ? .96 : 1.37;
	const wave = (delay, lag) => rest - 1.66 * launch(delay) - power * hover(lag);
	const recover = .66 * launch(.135) + .54 * hover(.105);
	const clap = butterfly ? smooth(open / .9) * (1 - launch(.06)) * (1 - hover(.05)) * (1 - smooth((hang - .8) / .2)) : 0;
	return {
		top: wave(0, 0),
		fore: wave(.075, .036),
		tip: wave(.156, .077),
		recover,
		clap
	};
}
function wingSkeleton(mesh, side) {
	const chain = [];
	function joint(name, x, y, z) {
		const bone = new Bone();
		bone.name = "wing-" + side + "-" + name;
		const parent = chain.at(-1), origin = new Vector3(x, y, z);
		bone.position.copy(origin);
		if (parent) bone.position.sub(parent.origin);
		(parent?.bone ?? mesh).add(bone);
		chain.push({
			bone,
			origin,
			bind: new Matrix4().makeTranslation(-x, -y, -z),
			pose: new Matrix4(),
			delta: new Matrix4()
		});
		return bone;
	}
	const scapula = joint("scapula", 0, 0, 0);
	const shoulder = joint("humerus", .16, .09, -.08);
	const elbow = joint("radius-ulna", .67, .62, -.25);
	const wrist = joint("carpus", 1.14, 1.02, -.39);
	const palm = joint("metacarpus", 1.55, 1.24, -.52);
	const fingers = joint("primaries", 2.03, 1.35, -.67);
	const q = new Vector3();
	function pose(clock, style, hand) {
		const { open, fold, burst, land, incidence } = clock;
		const butterfly = style === "butterfly", flutter = style === "flutter";
		const close = (1 - smooth(open / .74)) * .53 + .47 * smooth((land - .32) / .68);
		const tuck = fold * (butterfly ? .79 : flutter ? .92 : 1);
		const { top, fore, tip, recover, clap } = wingStroke(clock, style, hand);
		scapula.rotation.set(incidence + .13 * fore, .12 * recover + .18 * close, .095 * top - .07 * tuck);
		shoulder.rotation.set(.1 * top - .34 * tuck, .24 * recover + .33 * tuck + .42 * close, .16 + .36 * top - .25 * recover - .4 * tuck - .16 * close + .23 * burst, "ZXY");
		elbow.rotation.set(-.22 * fore + .41 * tuck, -.56 * recover - .54 * tuck, -.23 - .66 * recover + .23 * fore - .42 * tuck - .38 * close, "ZXY");
		wrist.rotation.set(.19 * tip - .38 * tuck, .56 * recover + .46 * tuck, .17 + .76 * recover + .34 * (fore - top) - .76 * tuck + .2 * burst, "ZXY");
		palm.rotation.set(.23 * tip + .19 * tuck, .31 * recover + .23 * tuck, -.16 + .34 * tip - .38 * recover - .26 * tuck - .35 * burst);
		fingers.rotation.set(.23 * tip, .17 * recover, .2 * (tip - fore) - .18 * recover);
		if (butterfly) {
			shoulder.rotation.y += .37 * clap;
			shoulder.rotation.z += .13 * clap;
			elbow.rotation.x += .39 * (fore - tip);
			wrist.rotation.y += .24 * clap;
		}
		let previous = null;
		for (const j of chain) {
			j.bone.updateMatrix();
			if (previous) j.pose.multiplyMatrices(previous, j.bone.matrix);
			else j.pose.copy(j.bone.matrix);
			previous = j.pose;
			j.delta.multiplyMatrices(j.pose, j.bind);
		}
		return tip - fore;
	}
	function skin(v, u, direction = false) {
		const s = sat(u) * 5, i = Math.min(4, Math.floor(s));
		const a = chain[i].delta, b = chain[i + 1].delta;
		q.copy(v);
		if (direction) {
			v.transformDirection(a);
			q.transformDirection(b);
		} else {
			v.applyMatrix4(a);
			q.applyMatrix4(b);
		}
		return v.lerp(q, s - i);
	}
	return {
		pose,
		skin
	};
}
//#endregion
//#region src/combat/angelWings.js
function vane(compact) {
	const n = compact ? 10 : 17, xyz = [], uv = [], indices = [];
	const cross = [
		-1,
		-.51,
		0,
		.47,
		1
	];
	for (let i = 0; i <= n; i++) {
		const u = i / n, wide = Math.pow(Math.sin(Math.PI * Math.pow(u, .82)), .68) * (.93 + .19 * u);
		for (const [j, v] of cross.entries()) {
			const x = v * wide * (v < 0 ? .85 : 1.04) + .35 * u * u;
			xyz.push(x, u, .06 * u * u - .033 * Math.abs(v) * wide - .056 * u * v * wide);
			uv.push((v + 1) * .5, u);
			if (i && j) {
				const k = xyz.length / 3 - 1;
				indices.push(k - 6, k - 5, k, k - 6, k, k - 1);
			}
		}
	}
	const geo = new T$1.BufferGeometry();
	geo.setAttribute("position", new T$1.Float32BufferAttribute(xyz, 3));
	geo.setAttribute("uv", new T$1.Float32BufferAttribute(uv, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	return geo;
}
function plumage(colors) {
	return fxMaterial({
		side: T$1.DoubleSide,
		depthWrite: true,
		transparent: false,
		uniforms: {
			uGold: { value: colors[1] },
			uIvory: { value: colors[3] },
			uFlash: { value: 0 },
			uT: { value: 0 },
			uBend: { value: 0 }
		},
		vertex: `
      uniform float uBend;
      varying vec2 vUv;
      varying vec3 vInfo;
      varying float vLight;
      void main(){
        vUv=uv;
        vInfo=instanceColor;
        float flex=uBend*(.35+.65*instanceColor.r)*(1.-.6*instanceColor.g);
        vec3 vane=position;
        vane.z+=flex*uv.y*uv.y;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(vane,1.);
        vec3 N=normalize(normalMatrix*mat3(instanceMatrix)*(normal-vec3(0.,2.*uv.y*flex*normal.z,0.)));
        vLight=abs(dot(N,normalize(vec3(.29,.72,1.))));
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: `
      uniform vec3 uGold,uIvory;
      uniform float uFlash,uT;
      varying vec2 vUv;
      varying vec3 vInfo;
      varying float vLight;
      void main(){
        float y=vUv.y,x=abs(vUv.x*2.-1.);
        float arc=y-x*(.17+.04*y)-x*x*.026;
        float phase=arc*(25.+14.*vInfo.b);
        float barb=sin(phase*6.28318);
        float cut=fract(phase*.37+vInfo.b);
        float notch=smoothstep(.88,.96,cut)*(1.-smoothstep(.96,1.,cut));
        if(x>.985-.18*notch*smoothstep(.15,.55,y))discard;
        float groove=1.-smoothstep(.01,.055+.04*(1.-y),x);
        float light=.55+.28*vLight+.15*barb*(1.-smoothstep(.15,.75,fwidth(phase)));
        float base=smoothstep(.02,.74,y);
        vec3 warm=mix(vec3(.33,.145,.045),uGold,.42);
        vec3 pearl=mix(vec3(.75,.85,1.),uIvory,.6);
        vec3 tint=mix(warm,pearl,clamp(.12+.88*base+.18*vInfo.g,0.,1.));
        float shade=mix(.41,1.,smoothstep(.09,.89,y));
        vec3 c=tint*light*(.58+.51*vInfo.b+.13*vInfo.g)*shade;
        float trim=smoothstep(.84,.99,x)+smoothstep(.83,1.,y);
        c+=uGold*(.17+.24*vInfo.b)*trim+vec3(1.,.84,.53)*groove*.35;
        float pulse=exp(-19.*abs(y+.84*vInfo.r-fract(uT*.85)*2.1));
        c+=mix(uGold,uIvory,.65)*(uFlash*(.14+.68*base)+pulse*.27);
        #ifdef BURNING_VANES
          float flicker=.41+.25*sin(27.*y-uT*12.+vInfo.b*30.)+.18*sin(67.*y+vInfo.r*12.-uT*3.);
          vec3 coal=mix(vec3(.027,.001,.005),uGold*.21,base*light);
          c=coal+vec3(1.,.129,.006)*(groove+.32*trim+.46*barb*base*base)*(.56+.72*flicker);
          c+=mix(uGold,uIvory,base)*(.43+1.24*flicker)*(pow(y,4.)+trim*.68+pulse*.41+uFlash*.42);
        #endif
        gl_FragColor=vec4(c,1.);
      }`
	});
}
const clampPhase = (t, a, b) => sat((t - a) / Math.max(1e-5, b - a));
const arc = (t) => Math.sin(Math.PI * t);
const stretch = {
	quick: .78,
	normal: .93,
	heavy: 1.09,
	ultimate: 1.27
};
function featherLayout(compact) {
	const feathers = [];
	const counts = compact ? [
		15,
		13,
		10
	] : [
		21,
		21,
		17,
		14
	];
	const lengths = [
		1,
		.72,
		.44,
		.25
	], widths = [
		.158,
		.17,
		.159,
		.147
	];
	for (const [row, n] of counts.entries()) {
		const reach = lengths[row], edge = row * .071;
		const width = widths[row] * (compact ? 1.34 : 1), rank = row / (counts.length - 1);
		for (let i = 0; i < n; i++) {
			const s = (i + row * .16) / (n - 1 + row * .32);
			const seed = (i * .618034 + row * .297) % 1;
			const rootWeight = .13 + .63 * s;
			const boneX = .14 + 1.53 * s, boneY = .06 + 1.09 * Math.sin(s * 1.45) + .11 * s;
			const rootZ = -.12 - .43 * s - .055 * row;
			const tipX = .65 + 3.06 * Math.sin(s * 1.48) - .25 * Math.pow(s, 5);
			const tipY = -.55 + 1.39 * s + .25 * s * s + 1.5 * Math.pow(s, 4);
			feathers.push({
				s,
				rank,
				seed,
				rootWeight,
				tipWeight: rootWeight + .24 * reach * smooth(s),
				rootX: boneX,
				rootY: boneY + edge,
				rootZ,
				tipX: boneX + (tipX - boneX) * reach,
				tipY: boneY + (tipY - boneY) * reach + edge + (row ? .035 : 0),
				tipZ: rootZ - (.13 + .5 * s) * reach - .095 * seed,
				lag: .09 * s + .03 * rank,
				flex: 1.12 - rank * .43,
				width: width * (1 - .23 * s)
			});
		}
	}
	return feathers;
}
const layouts = [];
function bindAngelWings(group, colors, compact, options) {
	const geo = vane(compact), material = plumage(colors);
	const index = compact ? 1 : 0;
	const feathers = layouts[index] ??= featherLayout(compact);
	const tint = new T$1.Color();
	const roots = ["left", "right"].map((side, i) => {
		const g = new T$1.Group();
		g.name = "angel-wing-" + side;
		const mesh = new T$1.InstancedMesh(geo, material, feathers.length);
		mesh.instanceMatrix.setUsage(T$1.DynamicDrawUsage);
		mesh.name = "angel-flight-feathers-" + side;
		mesh.frustumCulled = false;
		mesh.scale.x = i ? -1 : 1;
		feathers.forEach(({ s, rank, seed }, j) => mesh.setColorAt(j, tint.setRGB(s, rank, seed)));
		g.add(mesh);
		group.add(g);
		return g;
	});
	const rigs = roots.map((root) => wingSkeleton(root.children[0], root.name.slice(11)));
	const a = new T$1.Vector3(), b = new T$1.Vector3(), x = new T$1.Vector3(), y = new T$1.Vector3(), z = new T$1.Vector3();
	const normal = new T$1.Vector3(), matrix = new T$1.Matrix4(), rotation = new T$1.Quaternion(), inverse = new T$1.Matrix4();
	const clock = {
		open: 0,
		rise: 0,
		hang: 0,
		dive: 0,
		land: 0,
		fold: 0,
		burst: 0,
		fade: 0,
		incidence: 0
	};
	let lastTime, lastScale, lastStyle;
	function placeFeathers(t, scale, beatDown) {
		const { open, fade } = clock;
		for (let i = 0; i < feathers.length; i++) {
			const f = feathers[i];
			const { s, seed, lag, rootWeight, tipWeight } = f;
			const spread = smooth((open - lag) / .71);
			const appear = smooth((open - lag) / .38) * fade;
			const wave = .07 * Math.sin(7 * t - s * 3 + seed * .5) * spread + .05 * Math.sin(12 * t - 4 * s) * beatDown;
			const tipY = f.tipY + wave * f.flex, tipZ = f.tipZ + .14 * beatDown;
			const size = scale * appear, thick = Math.max(1e-4, f.width * scale * appear);
			for (let k = 0; k < 2; k++) {
				const rig = rigs[k];
				a.set(f.rootX, f.rootY, f.rootZ);
				b.set(f.tipX, tipY, tipZ);
				rig.skin(a, rootWeight).multiplyScalar(size);
				rig.skin(b, tipWeight).multiplyScalar(size);
				y.subVectors(b, a);
				const extent = y.length(), length = Math.max(2e-4, extent);
				y.divideScalar(extent || 1);
				rig.skin(normal.set(0, .12 * seed, 1), tipWeight, true);
				x.crossVectors(y, normal).normalize();
				z.crossVectors(x, y);
				matrix.makeBasis(x.multiplyScalar(thick), y.multiplyScalar(length), z.multiplyScalar(length * .75)).setPosition(a);
				roots[k].children[0].setMatrixAt(i, matrix);
			}
		}
		for (let k = 0; k < 2; k++) roots[k].children[0].instanceMatrix.needsUpdate = true;
	}
	function update(t, beat, back, power) {
		const { wingSpan = 1, wingMotion: style = "falcon", wingPitch = 29 } = options;
		const flight = beat.angel;
		const open = clampPhase(t, beat.start + (beat.ready - beat.start) * .62, flight.lift);
		const rise = clampPhase(t, flight.lift, flight.hover);
		const hang = clampPhase(t, flight.hover, beat.release);
		const dive = flightPhase(flight, t);
		const land = clampPhase(t, flight.contact, beat.end);
		const fold = smooth((hang - .91) * 2.7 + dive * 3.35) * (1 - smooth((dive - .77) / .23));
		const burst = arc(smooth(land / .32)), fade = 1 - smooth((land - .45) / .55);
		const pulse = arc(smooth((open - .27) / .7)) * .36 + arc(rise) * .19 + burst * .42;
		material.uniforms.uFlash.value = pulse;
		material.uniforms.uT.value = t;
		group.getWorldQuaternion(rotation).invert().multiply(back.quaternion);
		inverse.copy(group.matrixWorld).invert();
		const incidence = wingPitch * Math.PI / 180 * smooth((open - .5) / .5) * (1 - smooth(dive / .25));
		const beatDown = arc(smooth(rise / .57)), scale = stretch[power] * wingSpan;
		const reuse = t === lastTime && scale === lastScale && style === lastStyle && clock.open === open && clock.rise === rise && clock.hang === hang && clock.dive === dive && clock.land === land && clock.incidence === incidence;
		clock.open = open;
		clock.rise = rise;
		clock.hang = hang;
		clock.dive = dive;
		clock.land = land;
		clock.fold = fold;
		clock.burst = burst;
		clock.fade = fade;
		clock.incidence = incidence;
		const visible = open > .001 && fade > .001;
		for (let k = 0; k < 2; k++) {
			const root = roots[k];
			root.position.copy(k ? back.right : back.left).applyMatrix4(inverse);
			root.quaternion.copy(rotation);
			root.visible = visible;
			if (!visible || reuse) continue;
			const bend = rigs[k].pose(clock, style, k);
			if (!k) material.uniforms.uBend.value = .32 * bend + .11 * burst;
		}
		if (visible && !reuse) placeFeathers(t, scale, beatDown);
		lastTime = t;
		lastScale = scale;
		lastStyle = style;
		return clock;
	}
	return {
		roots,
		update
	};
}
//#endregion
//#region src/combat/angelHalos.js
const haloHeights = [
	3,
	4,
	5,
	10
];
const radii = [
	1.06,
	1.53,
	2.1,
	3.35
];
function createAngelHalos(group, colors, compact) {
	const material = fxMaterial({
		transparent: true,
		blending: T$1.AdditiveBlending,
		depthWrite: false,
		forceSinglePass: true,
		side: T$1.DoubleSide,
		uniforms: {
			gold: { value: colors[1] },
			pearl: { value: colors[3] },
			clock: { value: 0 }
		},
		vertex: `varying vec2 xy;
      varying vec3 info;
      void main(){
        xy=position.xy;info=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
		fragment: `uniform float clock;
      uniform vec3 gold,pearl;
      varying vec2 xy;
      varying vec3 info;
      void main(){
        float r=length(xy),theta=atan(xy.y,xy.x);
        float rate=clock*info.y;
        float a=theta+rate,b=theta-rate*.75;
        float aa=clamp(fwidth(r),.0015,.067);
        float outer=exp(-abs(r-.962)/(aa+.005));
        float inner=exp(-abs(r-.747)/(aa+.003));
        float line=exp(-abs(r-.894)/(aa+.002));
        float teeth=pow(max(0.,cos(b*64.)),8.)*smoothstep(.796,.83,r)*(1.-smoothstep(.866,.91,r));
        float glyph=abs(sin(a*6.))*.28+abs(r-.851);
        float diamond=exp(-abs(glyph-.093)/(aa+.007));
        float knot=pow(max(0.,cos(a*12.)),15.)*exp(-abs(r-.852)/.078);
        float light=outer+.47*inner+.39*line+.54*teeth+.92*diamond+.51*knot;
        float sheen=.12+pow(max(0.,cos(3.*b)),8.)*.9+info.z;
        vec3 tint=mix(gold,pearl,min(1.,.22+.51*outer+.46*diamond+.33*sheen));
        gl_FragColor=vec4(tint*(1.+sheen),clamp(info.x*light,0.,1.));
      }`
	});
	const mesh = new T$1.InstancedMesh(new T$1.RingGeometry(.69, 1, compact ? 72 : 128), material, haloHeights.length);
	mesh.name = "Angelic target halos";
	mesh.frustumCulled = false;
	mesh.renderOrder = 5;
	const info = new T$1.Color(0, 0, 0);
	for (let i = 0; i < haloHeights.length; i++) mesh.setColorAt(i, info);
	mesh.instanceColor.setUsage(T$1.DynamicDrawUsage);
	mesh.instanceMatrix.setUsage(T$1.DynamicDrawUsage);
	const frame = new T$1.Object3D();
	frame.rotation.x = -Math.PI * .5;
	group.add(mesh);
	return (time, angel, point, power, enabled) => {
		mesh.count = 0;
		const age = (time - angel.contact) / angel.flight;
		const front = Math.max(0, age * 9.8);
		material.uniforms.clock.value = time;
		for (let i = 0; enabled && i < haloHeights.length; i++) {
			const height = haloHeights[i], arrival = height / 9.8;
			const open = smooth((age - arrival + .24) / .28);
			const close = smooth((age - 1.1 - i * .1) / .58);
			if (open <= .001 || close >= .999) continue;
			const pulse = Math.exp(-Math.abs(age - arrival) * 11);
			const radius = radii[i] * (.73 + .24 * power) * (.22 + .78 * open) * (1 + .17 * pulse + .23 * close);
			frame.position.set(point.x, Math.min(height, front), point.z);
			frame.scale.setScalar(radius);
			frame.updateMatrix();
			mesh.setMatrixAt(mesh.count, frame.matrix);
			mesh.setColorAt(mesh.count++, info.setRGB(open * (1 - close) * .84, (i % 2 ? 1 : -1) * (.46 + i * .115), pulse + 1 - open));
		}
		mesh.visible = mesh.count > 0;
		if (!mesh.visible) return;
		uploadPrefix(mesh.instanceMatrix, mesh.count);
		uploadPrefix(mesh.instanceColor, mesh.count);
	};
}
//#endregion
//#region src/packs/ultimates/angel.js
const guardY = 2.97;
const beat = {
	start: 0,
	ready: .12,
	release: .82,
	end: 2.08,
	angel: {
		lift: .37,
		hover: .63,
		launch: .82,
		contact: 1,
		flight: .18
	}
};
const haloNormal = new T$1.Vector3(0, .27, 1).normalize();
const origin$1 = new T$1.Vector3();
function relic() {
	const positions = [], colors = [];
	const sun = [
		2.5,
		1.8,
		.92
	], gold = [
		1.32,
		.56,
		.091
	], bronze = [
		.38,
		.115,
		.023
	];
	const edge = [
		.62,
		1.91,
		3.5
	], silver = [
		.18,
		.34,
		.81
	], blue = [
		.09,
		.24,
		.68
	];
	function part(rows, alongX, left, right) {
		let prev;
		for (const [x, y, z, w, d] of rows) {
			const cross = alongX ? [0, w] : [w, 0];
			const section = [
				[
					x - cross[0],
					y - cross[1],
					z
				],
				[
					x,
					y,
					z + d
				],
				[
					x + cross[0],
					y + cross[1],
					z
				],
				[
					x,
					y,
					z - d
				]
			];
			if (prev) for (let k = 0; k < 4; k++) {
				const next = (k + 1) % 4;
				positions.push(...prev[k], ...section[k], ...section[next], ...prev[k], ...section[next], ...prev[next]);
				const color = k % 2 ? left : right;
				for (let i = 0; i < 6; i++) colors.push(...color);
			}
			prev = section;
		}
	}
	part([
		[
			0,
			0,
			0,
			0,
			0
		],
		[
			0,
			.54,
			0,
			.19,
			.085
		],
		[
			0,
			2.39,
			0,
			.28,
			.14
		],
		[
			0,
			2.74,
			0,
			.42,
			.18
		],
		[
			0,
			guardY,
			0,
			.26,
			.12
		]
	], false, edge, silver);
	part([
		[
			0,
			.32,
			.073,
			0,
			0
		],
		[
			0,
			2.42,
			.155,
			.066,
			.028
		],
		[
			0,
			guardY,
			.21,
			0,
			0
		]
	], false, sun, gold);
	for (const s of [-1, 1]) {
		part([
			[
				0,
				guardY,
				0,
				.17,
				.16
			],
			[
				s * .52,
				3.08,
				0,
				.085,
				.081
			],
			[
				s * .97,
				3.36,
				0,
				.13,
				.076
			],
			[
				s * 1.35,
				3.5,
				0,
				0,
				0
			]
		], true, gold, sun);
		part([
			[
				0,
				guardY,
				.01,
				.17,
				.17
			],
			[
				s * .77,
				2.78,
				0,
				.059,
				.073
			],
			[
				s * 1.17,
				2.74,
				0,
				.091,
				.058
			],
			[
				s * 1.36,
				2.59,
				0,
				0,
				0
			]
		], true, bronze, gold);
		part([
			[
				s * .21,
				1.61,
				.043,
				0,
				0
			],
			[
				s * .32,
				2.48,
				.052,
				.059,
				.063
			],
			[
				s * .58,
				2.9,
				.05,
				0,
				0
			]
		], false, gold, sun);
	}
	part([
		[
			0,
			guardY,
			0,
			.12,
			.1
		],
		[
			0,
			3.67,
			0,
			.076,
			.069
		],
		[
			0,
			3.86,
			0,
			.17,
			.11
		],
		[
			0,
			4.14,
			0,
			0,
			0
		]
	], false, bronze, gold);
	part([
		[
			0,
			2.34,
			.12,
			0,
			0
		],
		[
			0,
			guardY,
			.18,
			.34,
			.19
		],
		[
			0,
			3.44,
			.12,
			0,
			0
		]
	], false, gold, sun);
	part([
		[
			0,
			2.61,
			.282,
			0,
			0
		],
		[
			0,
			guardY,
			.375,
			.145,
			.071
		],
		[
			0,
			3.24,
			.28,
			0,
			0
		]
	], false, blue, edge);
	const geometry = buildGeometry({
		position: [positions, 3],
		color: [colors, 3]
	});
	const mesh = new T$1.Mesh(geometry, new T$1.MeshBasicMaterial({
		side: T$1.DoubleSide,
		vertexColors: true,
		fog: false
	}));
	mesh.name = "Angel Strike sword";
	return mesh;
}
function angelStrike(stage, colors, emit) {
	const sword = relic();
	const rig = new T$1.Group();
	rig.add(sword);
	stage.add(rig);
	const options = {
		wingSpan: 1,
		wingPitch: 6,
		wingMotion: "falcon"
	};
	const back = {
		left: new T$1.Vector3(),
		right: new T$1.Vector3(),
		quaternion: new T$1.Quaternion()
	};
	const wings = bindAngelWings(rig, colors, true, options);
	const halo = seal(rig, colors);
	const center = new T$1.Vector3(0, guardY, -.45);
	const rings = createAngelHalos(stage, colors, true);
	const ascent = {
		contact: 0,
		flight: .61
	};
	const p = new T$1.Vector3(), v = new T$1.Vector3();
	function feathers(t, lod, power, density) {
		if (t < 0 || t >= 1.43) return;
		const count = Math.floor((16 + lod * 20) * density);
		for (let i = 0; i < count; i++) {
			const u = sat((t - .18 * (i * .37 % 1)) / 1.18);
			if (!u || u === 1) continue;
			const side = i % 2 ? 1 : -1;
			const reach = (.22 + i * .721 % 1) * 3.6 * (1 + .18 * power);
			const arc = Math.sin(3 * u + i * 1.3);
			p.set(side * (reach + 1.23 * u) + .36 * arc, (2.86 + .5 * reach) * (1 - u) + .28, (i * .411 % 1 - .5) * 3 + arc * .6);
			v.set(side * .78 + arc, -.36, Math.cos(u * 6 + i));
			emit(p, v, .045, .18, colors[i % 4 ? 3 : 2], Math.sin(u * Math.PI) * 1.6);
		}
	}
	return (cast, lod, power, density) => {
		const t = cast.age - cast.impact;
		const clock = cast.age / cast.impact;
		const reveal = smooth(clock / .34);
		const plunge = sat((clock - beat.release) / beat.angel.flight);
		const fade = 1 - smooth((t - .63) / .54);
		const rise = (1.68 + .46 * smooth(clock / .72)) * (1 - plunge ** 3);
		const size = (.94 + .14 * power) * reveal;
		rig.visible = size * fade > .001;
		if (rig.visible) {
			rig.position.set(0, rise - .58 * smooth(t / .093), -.56 * (1 - plunge ** 3));
			rig.rotation.y = (1 - reveal) * 1.54;
			rig.scale.setScalar(size);
			sword.scale.set(fade, fade, fade);
			rig.updateWorldMatrix(true, false);
			rig.getWorldQuaternion(back.quaternion);
			back.left.set(.14, guardY * fade, -.09).applyMatrix4(rig.matrixWorld);
			back.right.set(-.14, guardY * fade, -.09).applyMatrix4(rig.matrixWorld);
			options.wingSpan = .94 + .15 * power;
			wings.update(clock, beat, back, "ultimate");
			for (let i = 0; i < 2; i++) {
				const fan = wings.roots[i];
				const opening = 1 - smooth((clock - .36) / .12);
				fan.rotateZ((i ? 1 : -1) * (.36 + .05 * opening - .29 * plunge));
				fan.scale.set(1, .66 - .11 * opening + .21 * plunge, .76);
			}
			center.y = guardY * fade;
			halo(center, haloNormal, 1.28 + .28 * power, .83 * reveal * fade, clock * .9);
		}
		rings(t, ascent, origin$1, 1 + power * .4, lod > 0);
		feathers(t, lod, power, density);
	};
}
//#endregion
//#region src/combat/furrows.js
const pathLength = (e) => Math.hypot(e.end.x - e.origin.x, e.end.z - e.origin.z);
const radiusAt = (e, u) => (.87 + .28 * e.radius) * (.55 + .45 * smooth(u / .19));
function furrowFlight(group, c, colors, missedTail) {
	const node = new T$1.Group();
	node.name = "Crescent Furrows";
	group.add(node);
	const frame = brush(node, {
		colors: colors.slice(0, 3),
		seed: c.seed,
		lod: c.compact ? 2 : 0,
		density: Math.min(1, 5 / c.shots)
	}, "line rock box");
	const hide = () => {
		node.visible = false;
	};
	function update(t, e) {
		const age = t - e.launch, after = t - e.contact;
		const miss = e.defense === "evade", tail = miss ? missedTail : .13;
		if (age < 0 || after > tail + .42) {
			hide();
			return;
		}
		const u = flightPhase(e, t);
		const length = pathLength(e);
		const travel = miss ? Math.max(after, 0) * 12 * Math.hypot(e.heading.x, e.heading.z) : 0;
		const power = smooth(age / .055) * (1 - smooth(after / tail));
		const trail = 1 - smooth((after - tail) / .42);
		node.visible = true;
		node.position.copy(e.origin).setY(0);
		node.rotation.y = -Math.atan2(e.heading.z, e.heading.x);
		const r = radiusAt(e, u);
		frame.begin(.1 + .8 * u, 0, 0);
		furrow(frame, 0, 0, length + travel, 0, e.fan * 1.35, u, r, e.fan * .58, u * Math.max(1, Math.round(e.flight / .65)) % 1, age, power, trail, e.seed & 2047);
		frame.end();
	}
	return {
		update,
		hide
	};
}
new T$1.Vector3(0, 1, 0);
new T$1.Vector3();
const palette = {
	ferrule: 16760677,
	fletching: 7987199,
	point: 15003647,
	glow: 5275792,
	shaft: 5320996,
	iron: 3159362,
	silver: 13228531,
	bronze: 16167252,
	wood: 6895398,
	cord: 16770732
};
const steel = (color) => new T$1.MeshStandardMaterial({
	color,
	metalness: .48,
	roughness: .36
});
function add(parent, name, geometry, material, position) {
	const mesh = new T$1.Mesh(geometry, material);
	mesh.name = name;
	if (position) mesh.position.fromArray(position);
	parent.add(mesh);
	return mesh;
}
function rod(parent, name, material, radius, start, end) {
	const shaft = add(parent, name, new T$1.CylinderGeometry(radius, radius, end - start, 8), material, [
		0,
		0,
		(start + end) / 2
	]);
	shaft.rotation.x = Math.PI / 2;
	return shaft;
}
const lengthOf = (type) => type === "crossbow" ? .56 : .78;
function projectileMesh(group, type, colors = []) {
	const bolt = type === "crossbow", length = lengthOf(type);
	const dart = new T$1.Group();
	dart.name = bolt ? "bolt" : "arrow";
	group.add(dart);
	const bronze = steel(palette.ferrule), fletching = new T$1.MeshBasicMaterial({
		color: colors[2] ?? palette.fletching,
		side: T$1.DoubleSide
	});
	const point = steel(palette.point);
	point.emissive.set(colors[1] ?? palette.glow).multiplyScalar(.48);
	const size = bolt ? .091 : .116;
	rod(dart, "shaft", steel(palette.shaft), bolt ? .013 : .011, -length, -size * .65);
	rod(dart, "ferrule", bronze, .023, -size - .045, -size * .71);
	rod(dart, "nock", bronze, .021, -length, -length + .04);
	const head = add(dart, "broadhead", new T$1.ConeGeometry(bolt ? .034 : .047, size, 4), point, [
		0,
		0,
		-size * .5
	]);
	head.rotation.x = Math.PI / 2;
	if (!bolt) head.scale.z = .38;
	const quill = new T$1.Shape();
	quill.moveTo(0, .01);
	quill.lineTo(.048, .019);
	quill.lineTo(.17, .064);
	quill.lineTo(.145, .013);
	quill.closePath();
	const fin = new T$1.ShapeGeometry(quill).rotateY(-Math.PI / 2);
	for (let i = 0; i < 3; i++) {
		const feather = add(dart, "fletching", fin, fletching, [
			0,
			0,
			-length + .026
		]);
		feather.rotation.z = i * Math.PI * 2 / 3;
		feather.scale.set(1, bolt ? .61 : .74, bolt ? .63 : .81);
	}
	return dart;
}
//#endregion
//#region vendor/nixie-fx.js
/*! nixie-fx 0.1.25 | (c) 2026 Avetis Zakharyan | MIT, see nixie-fx.LICENSE.txt */
function y(e, t, i) {
	return {
		mode: "constant",
		value: e,
		min: e,
		max: e,
		curve: [{
			x: 0,
			y: e
		}, {
			x: 1,
			y: e
		}],
		curveB: [{
			x: 0,
			y: e
		}, {
			x: 1,
			y: e
		}],
		editorMin: t,
		editorMax: i
	};
}
function v(e, t, i, a) {
	return {
		mode: "curve",
		value: e,
		min: Math.min(e, t),
		max: Math.max(e, t),
		curve: [{
			x: 0,
			y: e
		}, {
			x: 1,
			y: t
		}],
		curveB: [{
			x: 0,
			y: e
		}, {
			x: 1,
			y: t
		}],
		editorMin: i,
		editorMax: a
	};
}
function J(e, t) {
	return {
		mode: "blend",
		colorStops: [{
			position: 0,
			color: [
				e[0],
				e[1],
				e[2]
			]
		}, {
			position: 1,
			color: [
				t[0],
				t[1],
				t[2]
			]
		}],
		alphaStops: [{
			position: 0,
			alpha: e[3]
		}, {
			position: 1,
			alpha: t[3]
		}]
	};
}
var oe = [
	"velocity",
	"velocityOverLifetime",
	"limitVelocityOverLifetime",
	"inheritVelocity",
	"color",
	"size",
	"rotation",
	"lifetimeByEmitterSpeed",
	"forceOverLifetime",
	"colorBySpeed",
	"sizeBySpeed",
	"rotationBySpeed",
	"externalForces",
	"noise",
	"collision",
	"triggers",
	"subEmitters",
	"textureSheetAnimation",
	"lights",
	"trails",
	"customData"
];
var _e = {
	velocity: "full",
	velocityOverLifetime: "full",
	limitVelocityOverLifetime: "partial",
	inheritVelocity: "partial",
	color: "full",
	size: "full",
	rotation: "full",
	lifetimeByEmitterSpeed: "full",
	forceOverLifetime: "partial",
	colorBySpeed: "partial",
	sizeBySpeed: "partial",
	rotationBySpeed: "partial",
	externalForces: "partial",
	noise: "partial",
	collision: "partial",
	triggers: "partial",
	subEmitters: "partial",
	textureSheetAnimation: "partial",
	lights: "partial",
	trails: "partial",
	customData: "partial"
};
oe.filter((e) => _e[e] === "partial");
var it = /* @__PURE__ */ new Set([
	"velocity",
	"color",
	"size",
	"rotation"
]);
function Ve() {
	return Oe((e) => it.has(e));
}
function Fe() {
	return Oe(() => !1);
}
function ae() {
	return {
		velocityOverLifetime: {
			space: "local",
			linear: {
				x: y(0, -32, 32),
				y: y(0, -32, 32),
				z: y(0, -32, 32)
			},
			orbital: {
				x: y(0, -32, 32),
				y: y(0, -32, 32),
				z: y(0, -32, 32)
			},
			orbitalOffset: {
				x: y(0, -32, 32),
				y: y(0, -32, 32),
				z: y(0, -32, 32)
			},
			radial: y(0, -32, 32),
			speedModifier: y(1, 0, 4),
			axisRandom: "shared"
		},
		limitVelocityOverLifetime: {
			separateAxes: !1,
			speed: v(16, 16, 0, 120),
			x: v(16, 16, 0, 120),
			y: v(16, 16, 0, 120),
			z: v(16, 16, 0, 120),
			dampen: .5,
			drag: y(0, 0, 12),
			multiplyBySize: !1,
			space: "local"
		},
		inheritVelocity: {
			mode: "initial",
			multiplier: v(0, 0, -4, 4)
		},
		lifetimeByEmitterSpeed: {
			speedRange: {
				min: 0,
				max: 16
			},
			multiplier: v(1, 1, 0, 3)
		},
		forceOverLifetime: {
			force: [
				0,
				0,
				0
			],
			randomized: [
				0,
				0,
				0
			],
			multiplier: y(1, -10, 10)
		},
		colorBySpeed: {
			speedRange: {
				min: 0,
				max: 16
			},
			gradient: J([
				1,
				1,
				1,
				1
			], [
				1,
				.65,
				.2,
				1
			]),
			blend: 0
		},
		sizeBySpeed: {
			speedRange: {
				min: 0,
				max: 16
			},
			multiplier: v(1, 1, 0, 4),
			blend: 1
		},
		rotationBySpeed: {
			speedRange: {
				min: 0,
				max: 16
			},
			angularVelocity: v(0, 0, -24, 24),
			blend: 1
		},
		externalForces: {
			wind: [
				0,
				0,
				0
			],
			gravityMultiplier: y(1, -4, 4),
			drag: y(0, 0, 12),
			vortexStrength: 0
		},
		noise: {
			mode: "sine",
			strength: y(0, 0, 8),
			frequency: 1.5,
			speed: 1,
			scroll: [
				1,
				0,
				0
			],
			octaves: 2,
			damping: .5
		},
		collision: {
			mode: "none",
			planeY: 0,
			radius: 0,
			bounce: .35,
			dampen: .45,
			killBelow: 20
		},
		triggers: {
			birthEvent: "",
			deathEvent: "",
			normalizedTime: 1,
			oneShot: !0
		},
		subEmitters: {
			birth: ee(),
			collision: ee(),
			death: ee()
		},
		textureSheetAnimation: {
			tiles: [1, 1],
			startFrame: 0,
			endFrame: 255,
			frameOverTime: v(0, 0, 0, 64),
			cycles: 1,
			randomStartFrame: !1
		},
		lights: {
			color: [
				1,
				.85,
				.55
			],
			intensity: y(0, 0, 5),
			radius: y(1, 0, 32),
			additive: !0
		},
		trails: {
			model: "nixie",
			material: null,
			depthTest: !0,
			depthWrite: !1,
			mode: "particleHistory",
			ratio: 1,
			lifetime: y(.5, 0, 8),
			length: y(0, 0, 12),
			width: y(1, .01, 4),
			widthOverTrail: y(1, 0, 1),
			color: null,
			colorOverLifetime: J([
				1,
				1,
				1,
				1
			], [
				1,
				1,
				1,
				1
			]),
			colorOverTrail: J([
				1,
				1,
				1,
				1
			], [
				1,
				1,
				1,
				1
			]),
			inheritColor: !0,
			textureMode: "stretch",
			texture: null,
			minVertexDistance: .02,
			worldSpace: !0,
			sizeAffectsWidth: !0,
			sizeAffectsLifetime: !1,
			dieWithParticles: !0
		},
		customData: {
			label: "",
			channels: nt()
		}
	};
}
function nt() {
	return [
		y(0, -1, 1),
		y(0, -1, 1),
		y(0, -1, 1),
		y(0, -1, 1)
	];
}
function Oe(e) {
	return oe.reduce((t, i) => (t[i] = e(i), t), {});
}
function ee() {
	return {
		effectFile: "",
		probability: 1,
		inheritColor: !0,
		inheritSize: !0
	};
}
var V = 1e5;
Number.POSITIVE_INFINITY;
var T = 1e3;
var we = 1;
function be(e, t, i = V) {
	return {
		...e,
		y: b(e.y * t, -i, i),
		...typeof e.slope == "number" ? { slope: b(e.slope * t, -T, T) } : {},
		...typeof e.slopeIn == "number" ? { slopeIn: b(e.slopeIn * t, -T, T) } : {},
		...typeof e.slopeOut == "number" ? { slopeOut: b(e.slopeOut * t, -T, T) } : {}
	};
}
function dt(e, t = V) {
	if (!ht(e)) return;
	let i = {
		x: B(Ce(e.x, 0), 0, 1),
		y: b(Ce(e.y, 0), -t, t)
	}, a = te(e.slope), o = te(e.slopeIn), n = te(e.slopeOut), r = Re(e.weightIn), s = Re(e.weightOut);
	return a !== void 0 && (i.slope = a), o !== void 0 && (i.slopeIn = o), n !== void 0 && (i.slopeOut = n), r !== void 0 && (i.weightIn = r), s !== void 0 && (i.weightOut = s), i;
}
function te(e) {
	return typeof e == "number" && Number.isFinite(e) ? b(e, -T, T) : void 0;
}
function Re(e) {
	return typeof e == "number" && Number.isFinite(e) ? b(e, 0, we) : void 0;
}
function re(e, t, i = V) {
	let o = (Array.isArray(e) && e.length > 0 ? e : t).map((n) => dt(n, i)).filter((n) => !!n).sort((n, r) => n.x - r.x);
	if (o.length === 0) return [{
		x: 0,
		y: 0
	}, {
		x: 1,
		y: 0
	}];
	if (o.length === 1) {
		let n = o[0];
		return [{
			...n,
			x: 0
		}, {
			...n,
			x: 1
		}];
	}
	return o[0].x = 0, o[o.length - 1].x = 1, o;
}
function Ce(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function b(e, t, i) {
	return B(Number.isFinite(e) ? e : t, t, i);
}
function B(e, t, i) {
	return Math.min(i, Math.max(t, e));
}
function ht(e) {
	return typeof e == "object" && e !== null && !Array.isArray(e);
}
var se = 8;
var P = Math.PI * 2;
var Mt = Ve();
var xt = Fe();
({ ...Mt }), m(80, 0, 3e3), m(0, 0, 1e3), m(.35, 0, 24), m(0, -360, 360), C(.45, .85, .02, 30), ce(), m(1, 0, 24), m(1, 0, 24), m(1, 0, 24), m(1, 0, 24), C(0, P, -P, P), m(0, -P, P), m(0, -P, P), C(0, P, -P, P), C(-9, 9, -24, 24), m(0, -24, 24), m(0, -24, 24), C(-9, 9, -24, 24), m(0, 0, 80), m(4.8, -80, 80), m(.05, 0, 12), _(.28, .05, .001, 24), _(.28, .05, .001, 24), _(.28, .08, .001, 24), _(.28, .08, .001, 24), _(.28, .08, .001, 24), N([
	.75,
	1,
	.48,
	.95
], [
	.35,
	.75,
	.28,
	0
]), ae(), { ...xt }, m(24, 0, 3e3), m(0, 0, 1e3), m(0, 0, 24), m(0, -360, 360), m(1, .02, 30), ce(), m(1, 0, 24), m(1, 0, 24), m(1, 0, 24), m(1, 0, 24), m(0, -P, P), m(0, -P, P), m(0, -P, P), m(0, -P, P), m(0, -24, 24), m(0, -24, 24), m(0, -24, 24), m(0, -24, 24), m(0, 0, 80), m(0, -80, 80), m(0, 0, 12), m(.28, .001, 24), m(.28, .001, 24), m(.28, .001, 24), m(.28, .001, 24), m(.28, .001, 24), N([
	1,
	1,
	1,
	1
], [
	1,
	1,
	1,
	1
]), ae();
function m(e, t, i) {
	return X({
		mode: "constant",
		value: e
	}, e, t, i);
}
function C(e, t, i, a) {
	return X({
		mode: "random",
		min: e,
		max: t,
		value: (e + t) * .5
	}, (e + t) * .5, i, a);
}
function _(e, t, i, a) {
	return X({
		mode: "curve",
		value: e,
		min: Math.min(e, t),
		max: Math.max(e, t),
		curve: [{
			x: 0,
			y: e
		}, {
			x: 1,
			y: t
		}]
	}, e, i, a);
}
function N(e, t) {
	return Xe({
		mode: "blend",
		colorStops: [{
			position: 0,
			color: [
				e[0],
				e[1],
				e[2]
			]
		}, {
			position: 1,
			color: [
				t[0],
				t[1],
				t[2]
			]
		}],
		alphaStops: [{
			position: 0,
			alpha: e[3]
		}, {
			position: 1,
			alpha: t[3]
		}]
	}, e, t);
}
function ce() {
	let e = [
		1,
		1,
		1,
		1
	];
	return {
		mode: "constant",
		color: [...e],
		colorB: [...e],
		gradient: N([...e], [...e]),
		gradientB: N([...e], [...e]),
		alpha: m(1, 0, 1),
		intensity: m(1, 0, 16)
	};
}
function X(e, t, i, a, o, n = V) {
	let r = W(e) ? e : {}, s = Math.min(i, a), l = Math.max(i, a), d = s < 0 ? 0 : s, u = Number.isFinite(n) && n > 0 ? n : V, f = I(E(r.editorMin, d), -u, u), h = I(E(r.editorMax, l), -u, u), x = Math.max(f + 1e-6, h), c = Pt(r.mode), M = I(E(e, E(r.value, t)), -u, u), g = I(E(r.min, M), -u, u), S = I(E(r.max, M), -u, u), L = re(r.curve, o ?? [{
		x: 0,
		y: M
	}, {
		x: 1,
		y: M
	}], u), F = re(r.curveB, o ?? [{
		x: 0,
		y: g
	}, {
		x: 1,
		y: S
	}], u), O = I(E(r.multiplier, 1), -u, u), U = r.multiplier === 1, A = (c === "curve" || c === "randomCurve") && !U && !(h === 1) ? Et(L, F, c, O, f, u) : {
		curve: L,
		curveB: F,
		multiplier: O,
		editorMin: f,
		editorMax: x
	}, w = St(r.xAxis);
	return {
		mode: c,
		value: M,
		min: Math.min(g, S),
		max: Math.max(g, S),
		curve: A.curve,
		curveB: A.curveB,
		editorMin: A.editorMin,
		editorMax: A.editorMax,
		...A.multiplier !== 1 ? { multiplier: A.multiplier } : {},
		...w !== "lifetime" ? { xAxis: w } : {}
	};
}
function Xe(e, t, i) {
	let a = W(e) ? e : {};
	return {
		mode: a.mode === "fixed" ? "fixed" : "blend",
		colorStops: At(a.colorStops, t, i),
		alphaStops: vt(a.alphaStops, t, i)
	};
}
function Pt(e) {
	return e === "random" || e === "curve" || e === "randomCurve" ? e : "constant";
}
function St(e) {
	return e === "loopAge" ? "loopAge" : "lifetime";
}
function Et(e, t, i, a, o, n = V) {
	let r = i === "randomCurve" ? [...e, ...t] : e, s = Infinity, l = -Infinity;
	for (let c of r) s = Math.min(s, c.y), l = Math.max(l, c.y);
	if (!Number.isFinite(s) || !Number.isFinite(l)) return {
		curve: e,
		curveB: t,
		multiplier: a,
		editorMin: 0,
		editorMax: 1
	};
	let d = 1, u = 0, f = 1;
	s >= 0 ? d = Math.max(1, l) : l <= 0 ? d = -Math.max(1, Math.abs(s)) : (d = Math.max(1, Math.abs(s), Math.abs(l)), u = -1), u = Math.min(u, o / Math.abs(d || 1));
	let h = I(a * d, -n, n), x = Math.abs(d) > 1e-6 && d !== 1;
	return {
		curve: x ? e.map((c) => be(c, 1 / d, n)) : e,
		curveB: x && i === "randomCurve" ? t.map((c) => be(c, 1 / d, n)) : t,
		multiplier: h,
		editorMin: u,
		editorMax: f
	};
}
function At(e, t, i) {
	let a = [{
		position: 0,
		color: [
			t[0],
			t[1],
			t[2]
		]
	}, {
		position: 1,
		color: [
			i[0],
			i[1],
			i[2]
		]
	}], n = (Array.isArray(e) && e.length > 0 ? e : a).map((r) => {
		if (W(r)) return {
			position: R(E(r.position, 0), 0, 1),
			color: Tt(r.color, a[0].color, 0, 1)
		};
	}).filter((r) => !!r).sort((r, s) => r.position - s.position).slice(0, se);
	return n.length === 0 ? a : n;
}
function vt(e, t, i) {
	let a = [{
		position: 0,
		alpha: t[3]
	}, {
		position: 1,
		alpha: i[3]
	}], n = (Array.isArray(e) && e.length > 0 ? e : a).map((r) => {
		if (W(r)) return {
			position: R(E(r.position, 0), 0, 1),
			alpha: R(E(r.alpha, 1), 0, 1)
		};
	}).filter((r) => !!r).sort((r, s) => r.position - s.position).slice(0, se);
	return n.length === 0 ? a : n;
}
function Tt(e, t, i, a) {
	return Array.isArray(e) ? [
		R(E(e[0], t[0]), i, a),
		R(E(e[1], t[1]), i, a),
		R(E(e[2], t[2]), i, a)
	] : [...t];
}
function E(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function I(e, t, i) {
	return R(Number.isFinite(e) ? e : t, t, i);
}
function R(e, t, i) {
	return Math.min(i, Math.max(t, e));
}
function W(e) {
	return typeof e == "object" && e !== null && !Array.isArray(e);
}
function It(e) {
	let t = e | 0;
	return t = Math.imul(t ^ t >>> 16, 73244475), t = Math.imul(t ^ t >>> 16, 73244475), (t ^ t >>> 16) >>> 0;
}
function le(e) {
	return e * e * e * (e * (e * 6 - 15) + 10);
}
function p(e, t, i) {
	return e + (t - e) * i;
}
function We(e, t, i, a) {
	return It(Math.imul(e | 0, 522133279) ^ Math.imul(t | 0, 2246822507) ^ Math.imul(i | 0, 668265263) ^ Math.imul(a | 0, 3266489909) | 0) / 4294967296;
}
var ue = .4;
function me(e) {
	let t = e * (e - 1);
	return 30 * t * t;
}
var bt = [
	0,
	0,
	0
];
function D(e, t, i, a, o) {
	let n = We(e, t, i, a) * Math.PI * 2, r = We(e, t, i, a ^ 2654435769 | 0) * 2 - 1, s = Math.sqrt(Math.max(0, 1 - r * r));
	o[0] = Math.cos(n) * s, o[1] = Math.sin(n) * s, o[2] = r;
}
function q(e, t, i, a, o) {
	let n = Math.floor(e), r = Math.floor(t), s = Math.floor(i), l = e - n, d = t - r, u = i - s, f = le(l), h = le(d), x = le(u), c = bt;
	D(n, r, s, a, c);
	let M = c[0], g = c[1], S = c[2], L = M * l + g * d + S * u;
	D(n + 1, r, s, a, c);
	let F = c[0], O = c[1], U = c[2], G = F * (l - 1) + O * d + U * u;
	D(n, r + 1, s, a, c);
	let Z = c[0], A = c[1], w = c[2], H = Z * l + A * (d - 1) + w * u;
	D(n + 1, r + 1, s, a, c);
	let de = c[0], fe = c[1], pe = c[2], j = de * (l - 1) + fe * (d - 1) + pe * u;
	D(n, r, s + 1, a, c);
	let he = c[0], ye = c[1], Me = c[2], $ = he * l + ye * d + Me * (u - 1);
	D(n + 1, r, s + 1, a, c);
	let xe = c[0], ge = c[1], Pe = c[2], K = xe * (l - 1) + ge * d + Pe * (u - 1);
	D(n, r + 1, s + 1, a, c);
	let Se = c[0], Ee = c[1], Ae = c[2], k = Se * l + Ee * (d - 1) + Ae * (u - 1);
	D(n + 1, r + 1, s + 1, a, c);
	let ve = c[0], Te = c[1], De = c[2], Q = ve * (l - 1) + Te * (d - 1) + De * (u - 1), $e = p(p(p(M, F, f), p(Z, de, f), h), p(p(he, xe, f), p(Se, ve, f), h), x), Ke = p(p(p(g, O, f), p(A, fe, f), h), p(p(ye, ge, f), p(Ee, Te, f), h), x), ke = p(p(p(S, U, f), p(w, pe, f), h), p(p(Me, Pe, f), p(Ae, De, f), h), x), Qe = p(p(G - L, j - H, h), p(K - $, Q - k, h), x), Je = p(p(H - L, j - G, f), p(k - $, Q - K, f), x), et = p(p($ - L, K - G, f), p(k - H, Q - j, f), h);
	o[0] = ($e + me(l) * Qe) * 1.155, o[1] = (Ke + me(d) * Je) * 1.155, o[2] = (ke + me(u) * et) * 1.155;
}
var Rt = [
	0,
	0,
	0
];
function qe(e, t, i, a, o) {
	let n = a | 0, r = a ^ 1374496523 | 0, s = a ^ 625341585 | 0, l = Rt;
	q(e, t, i, n, l);
	let d = l[1], u = l[2];
	q(e, t, i, r, l);
	let f = l[0], h = l[2];
	q(e, t, i, s, l);
	let x = l[0];
	o[0] = (l[1] - h) * ue, o[1] = (u - x) * ue, o[2] = (f - d) * ue;
}
var Ze = {
	position: [
		0,
		0,
		0
	],
	velocity: [
		0,
		0,
		0
	],
	scratchA: [
		0,
		0,
		0
	],
	scratchB: [
		0,
		0,
		0
	]
};
Ze.position, Ze.velocity;
function He(e, t) {
	return je(e, t) * 2 - 1;
}
function je(e, t) {
	let i = Math.sin(e * 127.1 + t * 311.7) * 43758.5453123;
	return i - Math.floor(i);
}
//#endregion
//#region src/combat/volume.js
const axis = new T$1.Vector3(0, 0, 1);
const flow = [
	0,
	0,
	0
];
function eddy(point, t, seed, strength) {
	if (strength <= 0) return;
	qe(point.x * .86, point.y * .86 - t * 1.35, point.z * .86, seed, flow);
	point.x += flow[0] * strength;
	point.y += flow[1] * strength;
	point.z += flow[2] * strength;
}
const vertex = `
 varying vec3 eye,entry;
 void main(){
   eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
   entry=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragment = `
 varying vec3 eye,entry;
 uniform mat4 projectionMatrix,modelViewMatrix;
 uniform float stamp,opacity,form,phase,element,variation;
 uniform vec3 low,body,edge,core;
 float joinField(float a,float b,float k){
   float h=clamp(.5+.5*(b-a)/k,0.,1.);
   return mix(b,a,h)-k*h*(1.-h);
 }
 float field(vec3 p,float w){
   // Local Z follows the physical emission vector. Form zero is also the
   // molten seed at the center of the other shapes.
   float a=stamp*4.+variation;
   float d;
   if(form<.5){
     float q=1.-phase;
     d=length(p)-(.27+.2*phase);
     for(int i=0;i<3;i++){
       float phi=a+float(i)*2.0944;
       vec3 l=vec3(cos(phi),sin(phi),.54*sin(2.*phi+a))*(.29+q*.36);
       d=joinField(d,length(p-l)-(.135+.06*sin(phi+a)),.24);
     }
   }else if(form<1.5){
     float x=p.x;
     float f=max(0.,1.-1.21*x*x);
     float cut=p.z-.56+1.05*x*x;
     d=length(vec2(p.y*.82,cut))-.37*f;
     d=max(d,abs(x)-.93);
     d=joinField(d,length(p-vec3(0.,0.,.5))-.31,.14);
   }else if(form<2.5){
     float u=p.z*8.-stamp*15.;
     vec2 spin=vec2(cos(u),sin(u))*(.22+.1*sin(u*.4));
     d=length(p.xy)-.27-.057*cos(u+stamp);
     d=joinField(d,length(p.xy-spin)-.115,.15);
     d=joinField(d,length(p.xy+spin)-.115,.15);
   }else if(form<3.5){
     vec3 q=p;
     q.z-=.12*phase;
     float radius=length(q);
     d=abs(radius-(.29+.33*phase))-.19*(1.-phase*.82);
     d=joinField(d,radius-.42*(1.-phase),.22);
     d=joinField(d,length(vec2(length(p.xy)-.69,p.z))-.042,.12);
   }else{
     float tip=max(0.,1.-abs(p.z));
     d=length(p.xy)-.28*tip;
     d=joinField(d,length(p-vec3(0.,0.,-.18))-.28,.12);
   }
   return d+w;
 }
 void main(){
   vec3 dir=normalize(entry-eye);
   vec3 side=(sign(dir)-entry)/(dir+vec3(.000001));
   float span=min(side.x,min(side.y,side.z));
   if(span<=0.)discard;
   const int N=VOLUME_STEPS;
   float stepSize=span/float(N);
   vec3 delta=dir*stepSize;
   vec3 p=entry+.5*delta;
   float clock=stamp*2.35+variation;
   vec3 acc=vec3(0.);
   float alpha=0.;
   float depth=-1.;
   for(int i=0;i<N;i++){
     vec3 q=p*6.+vec3(.21,-1.,-.7)*clock;
     float turbulence=dot(sin(q),cos(q.zxy+sin(q.yzx*1.9)))*.052;
     float thread=dot(sin(q*3.13),cos(q.yzx*2.75))*.034;
     float d=field(p,turbulence+thread);
     float hot=clamp(.42-d*2.18+turbulence*2.6,.0,1.);
     float mass=1.-smoothstep(-.06,.22,d);
     float filament=exp(-abs(d-.026)*44.);
     if(element>2.5&&element<3.5)hot=floor(hot*5.+.5)/5.;
     if(element>.5&&element<1.5)mass*=.32;
     float bound=max(abs(p.x),abs(p.y));
     if(form<1.5||form>2.5)bound=max(bound,abs(p.z));
     float feather=1.-smoothstep(.77,1.,bound);
     float a=feather*clamp(stepSize*(mass*2.35+filament*3.),0.,1.);
     if(a>.045&&depth<0.)depth=float(i);
     vec3 col=mix(low,body,smoothstep(.03,.61,hot));
     col=mix(col,edge,smoothstep(.52,.92,hot)*.92);
     col+=core*(filament*.76+pow(hot,6.)*.87);
     if(element>3.5&&element<4.5)col=mix(low,edge,filament*.89)+body*hot*.44;
     acc+=(1.-alpha)*a*col;
     alpha+=(1.-alpha)*a;
     if(alpha>.986)break;
     p+=delta;
   }
   if(alpha<.014)discard;
   vec4 clip=projectionMatrix*modelViewMatrix*vec4(entry+delta*(.5+max(0.,depth)),1.);
   gl_FragDepth=.5+.5*clip.z/clip.w;
   gl_FragColor=vec4(acc/max(.001,alpha),alpha*opacity);
 }`;
function volume(group, colors, flavor, compact = false) {
	const u = {
		stamp: { value: 0 },
		opacity: { value: 0 },
		form: { value: 0 },
		phase: { value: 0 },
		element: { value: flavor },
		variation: { value: 0 },
		low: { value: colors[0] },
		body: { value: colors[1] },
		edge: { value: colors[2] },
		core: { value: colors[3] }
	};
	const mat = fxMaterial({
		vertex,
		fragment,
		defines: { VOLUME_STEPS: compact ? 13 : 24 },
		uniforms: u,
		transparent: true,
		depthWrite: false
	});
	const mesh = new T$1.Mesh(new T$1.BoxGeometry(2, 2, 2), mat);
	mesh.visible = false;
	mesh.name = "Energy volume";
	mesh.renderOrder = 3;
	group.add(mesh);
	const matrix = new T$1.Matrix4(), side = new T$1.Vector3(), normal = new T$1.Vector3();
	return (pos, dir, x, y, z, t, gain, form, phase, seed, across) => {
		mesh.visible = !!pos && gain > .005 && Math.min(x, y, z) > 5e-4;
		if (!mesh.visible) return;
		mesh.position.copy(pos);
		if (across) {
			normal.crossVectors(dir, across).normalize();
			side.crossVectors(normal, dir).normalize();
			mesh.quaternion.setFromRotationMatrix(matrix.makeBasis(side, normal, dir));
		} else mesh.quaternion.setFromUnitVectors(axis, dir);
		mesh.scale.set(x, y, z);
		u.stamp.value = t;
		u.opacity.value = gain;
		u.form.value = form;
		u.phase.value = phase;
		u.variation.value = He(seed, 315) * 3.14;
	};
}
//#endregion
//#region src/combat/bladeFlight.js
const up$3 = new T$1.Vector3(0, 1, 0);
function waveRenderer(c, colors, emit, { strips, body, crossing, point, dir, lateral, segments, project }) {
	const normal = new T$1.Vector3(), v = new T$1.Vector3(), seam = new T$1.Vector3(), spray = new T$1.Vector3(), arc = new T$1.Vector3();
	const shape = c.wave, rift = shape === "rift";
	const tapers = Float64Array.from({ length: segments + 1 }, (_, i) => {
		const x = i / segments * 2 - 1;
		return Math.max(0, 1 - x * x) ** .63;
	});
	const ripple = new Float64Array(segments + 1);
	return function wave(t, e, b, size, gain, u) {
		const radius = size * (rift ? 1.86 : 1.55) * (.42 + .58 * smooth(u / .25));
		for (let i = 0; i < strips.length; i++) {
			const secondary = i % 2;
			if (!secondary) {
				const crossTilt = b?.crossTilt ?? .83;
				const tilt = (e.variant === "spiral" ? u * Math.PI * 2 : 0) + (rift ? Math.PI * .5 : shape === "cross" ? i < 2 ? crossTilt : -crossTilt : b.tilt) + e.roll * .7;
				lateral.copy(e.side).multiplyScalar(Math.cos(tilt)).addScaledVector(up$3, Math.sin(tilt)).normalize();
				normal.crossVectors(lateral, e.heading).normalize();
				const cloud = i === 0 ? body : crossing;
				v.copy(point).addScaledVector(dir, -.48 * radius);
				cloud(v, dir, radius * 1.08, radius * (rift ? .59 : .43), radius * .81, t, gain * .87, 1, u, e.seed, lateral);
				if (Math.abs(lateral.y) * radius > point.y && t > e.launch && t < e.contact) {
					let x = -point.y / (radius * lateral.y);
					const bend = rift ? .48 : .73;
					x += dir.y * bend * x * x / lateral.y;
					seam.copy(point).addScaledVector(lateral, x * radius).addScaledVector(dir, -radius * bend * x * x);
					project?.(x, 0, 0, null, seam);
					seam.y = .035;
					const random = stream(e.seed, 71 + i);
					for (let j = 0; j < (c.compact ? 16 : 52); j++) {
						const life = (t * 4.3 + random()) % 1;
						spray.copy(dir).multiplyScalar(-.5 - random()).addScaledVector(e.side, (random() - .5) * .88);
						spray.y = .15 + random() * .78;
						v.copy(seam).addScaledVector(spray, life * size);
						v.y = Math.max(.034, v.y - .72 * life * life);
						spray.y -= life;
						emit(v, spray, .012 * size, .086 * size * (1 - life), colors[j % 2 ? 2 : 4], 2 * gain * (1 - life));
					}
				}
			}
			strips[i].draw(t + e.roll, gain * (secondary ? .66 : 1), (f, a, z, j) => {
				const x = f * 2 - 1, taper = tapers[j];
				if (!secondary) ripple[j] = .09 * Math.sin(x * 4 + t * 8) * taper;
				const curve = radius * ((rift ? .48 : .73) * x * x + secondary * .18);
				arc.copy(point).addScaledVector(lateral, x * radius).addScaledVector(dir, -curve);
				arc.addScaledVector(normal, radius * (ripple[j] + secondary * .12));
				z.copy(arc);
				a.copy(arc).addScaledVector(dir, -radius * taper * (secondary ? .13 : rift ? 1.02 : .68));
				project?.(x, taper, secondary, a, z);
			});
		}
	};
}
//#endregion
//#region src/combat/flight.js
const up$2 = new T$1.Vector3(0, 1, 0);
const forward = new T$1.Vector3(0, 0, 1);
const missedTail = .34;
function missilePoint(e, type, t, out) {
	return missileAt(e, type, t, out, flightPhase(e, t));
}
function missileAt(e, type, t, out, u) {
	const k = Math.sin(Math.PI * u);
	const bend = type === "volley" ? 1.2 : type === "orb" ? .52 : 0;
	out.lerpVectors(e.origin, e.end, u);
	out.y += k * bend * (.47 + e.curve);
	out.addScaledVector(e.side, bend * e.curve * Math.sin(Math.PI * 2 * u));
	if (e.variant === "furrows") out.addScaledVector(e.side, e.fan * 1.35 * k);
	if (e.variant === "lob") out.y += 3.07 * 4 * u * (1 - u);
	if (e.variant === "spiral") {
		const a = 3.75 * Math.PI * u + e.roll;
		out.addScaledVector(e.side, Math.cos(a) * k * 1.14);
		out.y += Math.sin(a) * k * .8 + .38 * k;
	}
	if (e.variant === "sway") out.addScaledVector(e.side, 1.35 * Math.sin(u * 2 * Math.PI));
	if (e.defense === "evade" && t > e.contact) out.addScaledVector(e.heading, (t - e.contact) * 12);
	return out;
}
function sphereMaterial(colors, seed) {
	return fxMaterial({
		uniforms: {
			uTime: { value: 0 },
			uSeed: { value: seed },
			base: { value: colors[0] },
			mid: { value: colors[1] },
			rim: { value: colors[2] },
			hot: { value: colors[3] }
		},
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"fbm3"
		],
		vertex: `
      uniform float uTime,uSeed;
      varying vec3 local;
      varying float facing;
      void main(){
        local=normal;
        float a=uTime*7.+uSeed;
        vec3 q=position*(1.+.055*sin(a+normal.y*7.)*sin(normal.z*9.+a*.65)+.037*cos(normal.x*13.-a));
        vec4 mv=modelViewMatrix*vec4(q,1.);
        facing=max(0.,dot(normalMatrix*normal,normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: `
      uniform float uTime,uSeed;
      uniform vec3 base,mid,rim,hot;
      varying vec3 local;
      varying float facing;
      void main(){
        vec2 q=vec2(local.x+.28*local.z,local.y+.58*local.z);
        float heat=fbm(q*2.7+vec2(uSeed,uTime*1.55));
        float lava=fbm(q*4.8+vec2(heat*2.7-uTime,heat*2.-uTime*.43));
        float vein=pow(max(0.,1.-abs(lava-.46)*7.),2.);
        vec3 col=mix(base,mid,smoothstep(.15,.55,lava));
        col=mix(col,rim,smoothstep(.39,.8,lava)+.18*vein);
        col+=hot*(.7*vein+.67*pow(1.-clamp(facing,0.,1.),2.));
        gl_FragColor=vec4(col,1.);
      }`
	});
}
function coreMesh(group, orb, colors, seed) {
	const color = colors[2];
	const geo = orb ? new T$1.IcosahedronGeometry(1, 4) : new T$1.OctahedronGeometry(1);
	const mesh = new T$1.Mesh(geo, orb ? sphereMaterial(colors, seed) : new T$1.MeshStandardMaterial({
		color,
		emissive: color,
		emissiveIntensity: 1.75,
		roughness: .18,
		metalness: .18,
		flatShading: true
	}));
	if (!orb) {
		mesh.material.color = color;
		mesh.material.emissive = color;
	}
	group.add(mesh);
	return mesh;
}
const profiles = [
	16,
	36,
	72
].map((segments) => Array.from({ length: segments + 1 }, (_, i) => {
	const f = i / segments, arc = Math.sin(f * Math.PI);
	return {
		arc,
		arrow: arc ** .62,
		taper: f ** .58
	};
}));
const fletching = Array.from({ length: 38 }, (_, i) => [Math.sin(i * 2.39996), Math.cos(i * 2.39996)]);
function flightRenderer(group, c, colors, flavor, emit) {
	if (c.variant === "furrows") return furrowFlight(group, c, colors, missedTail);
	const type = c.type, beam = type === "beam", wave = type === "wave", orb = type === "orb";
	const ranged = isRanged(type), bolt = type === "crossbow";
	const head = ranged ? projectileMesh(group, type, colors) : orb || type === "volley" ? coreMesh(group, orb, colors, c.seed % 149) : null;
	const halo = seal(group, colors, orb ? 1 : 0);
	const profile = profiles[beam && c.fineBeam ? 2 : c.compact ? 0 : 1], segments = profile.length - 1;
	const strips = Array.from({ length: orb && c.externalTrail ? 0 : wave && c.wave === "cross" ? 4 : 2 }, () => strip(group, colors, flavor, segments));
	const body = volume(group, colors, flavor, c.compact);
	const crossing = wave && c.wave === "cross" ? volume(group, colors, flavor, c.compact) : null;
	const point = new T$1.Vector3(), start = new T$1.Vector3(), v = new T$1.Vector3(), dir = new T$1.Vector3(), edge = new T$1.Vector3();
	const lateral = new T$1.Vector3(), arc = new T$1.Vector3(), right = new T$1.Vector3();
	const end = new T$1.Vector3(), spray = new T$1.Vector3();
	const waveFlight = wave ? waveRenderer(c, colors, emit, {
		strips,
		body,
		crossing,
		point,
		dir,
		lateral,
		segments
	}) : null;
	const path = beam || wave ? null : new Float64Array(3 * (segments + 1));
	function sampleTrail(e, t, f, length, index, j) {
		if (index) arc.fromArray(path, 3 * j);
		else missilePoint(e, type, Math.max(e.launch, t - (1 - f) * length), arc).toArray(path, 3 * j);
	}
	function hide() {
		body();
		crossing?.();
		if (head) head.visible = false;
		halo(null, null, 0, 0, 0);
		for (const strip of strips) strip.mesh.visible = false;
	}
	function update(t, e, b, muzzle) {
		const age = t - e.launch, after = t - e.contact;
		const missed = e.defense === "evade";
		const appear = type === "volley" ? e.launch - b.release + Math.min(.53, b.release - b.ready) - .19 * e.index / c.shots : orb ? .46 : .012;
		const tail = missed ? missedTail : beam ? e.hold : ranged ? .16 : .12;
		if (age < -appear || after >= tail) {
			hide();
			return;
		}
		const pulse = c.variant === "pulse";
		const spiral = c.variant === "vortex";
		const cycle = e.pulsePhase === void 0 ? Math.max(0, age) * Math.PI * 6 : e.pulsePhase * Math.PI * 2;
		const size = e.radius * (e.variant === "pillar" ? 2.08 : pulse ? .65 + .64 * (.5 + .5 * Math.cos(cycle)) ** 3 : spiral ? 1.31 : 1);
		const gain = smooth((age + appear) / (type === "volley" ? .38 : appear)) * (1 - smooth(after / tail));
		const u = flightPhase(e, t);
		missileAt(e, type, t, point, u);
		dir.copy(e.heading);
		if (orb && age < 0) point.copy(muzzle);
		if (type === "volley" && age < 0) {
			const k = smooth((age + appear) / .39);
			point.lerpVectors(muzzle, e.origin, k);
			point.y += .32 * Math.sin(k * Math.PI);
			if (k < 1) for (let i = 0; i < 10; i++) {
				const f = i * .1, reach = k * (1 - .64 * f);
				v.lerpVectors(muzzle, e.origin, reach);
				v.y += .32 * Math.sin(reach * Math.PI);
				eddy(v, t, e.seed, .07 * f);
				emit(v, dir, .018, .062, colors[2], (1 - f) * Math.sin(Math.PI * k));
			}
		}
		const pillar = e.variant === "pillar";
		start.copy(beam && !pillar ? muzzle : e.origin);
		end.copy(e.end);
		if (missed && beam && after > 0) end.addScaledVector(e.heading, 3.8 * smooth(after / .13));
		if (beam) point.lerpVectors(start, end, u);
		if ((!wave || e.variant === "sway" || e.variant === "spiral") && !beam && age >= 0) {
			missilePoint(e, type, t + .005, v).sub(point);
			if (v.lengthSq() > 1e-8) dir.copy(v).normalize();
		}
		const charging = sat((age + appear) / (type === "volley" ? .38 : appear));
		if (ranged) {
			if (age < 0) {
				hide();
				return;
			}
			dir.lerp(e.heading, 1 - smooth(age / .08)).normalize();
			return arrowFlight(t, e, after, gain, size);
		}
		if (head) {
			head.visible = true;
			head.position.copy(point);
			head.quaternion.setFromUnitVectors(forward, dir);
			head.rotateZ(t * (orb ? 4 : 1.6) + e.roll);
			if (orb) head.material.uniforms.uTime.value = t;
			const r = (orb ? .32 : .074) * size * (.07 + .93 * charging) * gain;
			head.scale.set(r, r, r * (orb ? 1.1 : 4.7));
			halo(orb ? point : e.origin, e.heading, (orb ? .76 : .38) * size, gain * (orb ? .6 : 1 - smooth(age / .15)), t * 1.35 + e.roll);
			if (orb) for (let i = 0; i < 32; i++) {
				const a = t * 7 + i * 2.39996, f = (t * 1.15 + i * .618) % 1;
				v.copy(point).addScaledVector(e.side, Math.cos(a) * r * (.8 + f)).addScaledVector(up$2, Math.sin(a) * r * (.74 + f));
				v.addScaledVector(dir, -f * r * 2);
				emit(v, dir, r * .045, r * (.28 + f * .23), colors[i % 2 ? 1 : 3], (1 - f) * 2.1);
			}
		} else if (wave) halo(e.origin, dir, size * (.52 + age * 2.7), gain * (1 - smooth(age / .29)), t);
		else halo(start, dir, (pillar ? 1.24 : .44) * size, gain * .83, t * 2);
		if (wave) waveFlight(t, e, b, size, gain, u);
		else {
			if (beam) {
				v.lerpVectors(start, point, .5);
				dir.subVectors(point, start);
				const half = dir.length() * .5;
				body(v, dir.normalize(), size * .57, size * .57, half, t, gain, 2, u, e.seed);
			} else if (orb) {
				const r = size * gain * (.56 + .47 * charging);
				v.copy(point).addScaledVector(dir, -.25 * r);
				body(v, dir, r, r, 1.42 * r, t, .79 * gain, 0, charging, e.seed);
			} else {
				const r = .39 * size * gain;
				body(point, dir, r, r, .79 * size * gain, t, gain * .85, 4, u, e.seed);
			}
			if (pillar) right.set(1, 0, 0);
			else right.crossVectors(dir, up$2).normalize();
			for (let index = 0; index < strips.length; index++) {
				const thick = (beam ? .224 : orb ? .31 : .087) * size * (index ? .77 : 1);
				strips[index].draw(t, gain * (index ? .77 : 1), (f, a, z, j) => {
					if (beam) {
						arc.lerpVectors(start, point, f);
						const a0 = spiral ? t * 17 + f * 27 + index * Math.PI : t * 13 + f * 16 + e.roll;
						const d = thick * (spiral ? 1.83 : .48) * profile[j].arc;
						arc.addScaledVector(up$2, Math.sin(a0) * d).addScaledVector(right, Math.cos(a0) * d);
					} else sampleTrail(e, t, f, orb ? .31 : .18, index, j);
					const width = thick * (beam ? .73 + .25 * Math.sin(f * 13 + t * 21) : profile[j].taper);
					edge.copy(index ? right : up$2).multiplyScalar(width);
					z.copy(arc).add(edge);
					a.copy(arc).addScaledVector(edge, -1);
				});
			}
		}
		if (beam && (pulse || spiral)) for (let j = 0; j < 90; j++) {
			const f = j / 90, angle = f * 28 - t * 15;
			const r = size * (spiral ? .48 : .32) * Math.sin(f * Math.PI);
			v.lerpVectors(start, point, f).addScaledVector(right, Math.cos(angle) * r).addScaledVector(up$2, Math.sin(angle) * r);
			emit(v, dir, .014 * size, .084, colors[2], gain * 1.7);
		}
		if (age >= 0) {
			const random = stream(e.seed, 14);
			for (let j = 0; j < (c.compact ? beam ? 12 : 5 : beam ? 36 : 14); j++) {
				const f = (t * 1.8 + random()) % 1;
				const delta = (random() - .5) * size;
				if (beam) v.lerpVectors(start, point, f).addScaledVector(up$2, delta * .73);
				else v.copy(point).addScaledVector(dir, -f * 1.65).addScaledVector(wave ? lateral : up$2, delta * (wave ? 2.45 : .61));
				v.addScaledVector(e.side, (random() - .5) * .49);
				eddy(v, t, e.seed, .13 * size);
				emit(v, dir, .006 + .011 * random(), .035 + random() * .16, colors[j % 2 ? 2 : 4], gain * 1.9 * (1 - f));
			}
		}
	}
	function arrowFlight(t, e, after, gain, size) {
		const age = t - e.launch, rail = c.variant === "pierce";
		const visible = e.defense === "evade" || after <= 0;
		head.visible = visible;
		head.position.copy(point);
		head.quaternion.setFromUnitVectors(forward, dir);
		head.scale.set(1 + .36 * (size - 1), 1 + .36 * (size - 1), 1);
		right.crossVectors(dir, up$2).normalize();
		const strength = gain * (visible ? 1 : 1 - smooth(after / .14));
		halo(e.origin, e.heading, (.23 + age * 2.7) * size, (1 - smooth(age / .23)) * gain, t * 3);
		const length = bolt ? rail ? .22 : .083 : .32;
		for (let i = 0; i < strips.length; i++) strips[i].draw(t, strength * (i ? .72 : 1), (f, a, z, j) => {
			sampleTrail(e, t, f, length, i, j);
			const phase = f * 11 + e.roll + t * 6 + i * Math.PI;
			const reach = bolt ? 0 : profile[j].arc * .18 * size;
			arc.addScaledVector(up$2, Math.cos(phase) * reach).addScaledVector(right, Math.sin(phase) * reach);
			const w = (bolt ? rail ? .095 : .041 : .072) * profile[j].arrow * size;
			edge.copy(i ? right : up$2).multiplyScalar(w);
			a.copy(arc).sub(edge);
			z.copy(arc).add(edge);
		});
		if (rail && visible) body(v.lerpVectors(e.origin, point, .5), dir, .23, .23, e.origin.distanceTo(point) * .5, t, gain * .8, 2, 1, e.seed);
		else body();
		const random = stream(e.seed, 71);
		for (let i = 0; i < fletching.length; i++) {
			const f = random();
			spray.copy(up$2).multiplyScalar(fletching[i][0]).addScaledVector(e.side, fletching[i][1]);
			if (bolt) {
				v.copy(e.origin).addScaledVector(spray, (.11 + .42 * f) * sat(age * 7)).addScaledVector(e.heading, f * age * 6);
				emit(v, e.heading, .009, .13 * size, colors[3], gain * (1 - smooth(age / .18)) * 2);
			} else {
				missilePoint(e, type, Math.max(e.launch, t - length * f), v);
				v.addScaledVector(spray, .28 * f);
				eddy(v, t, e.seed, .13 * f);
				emit(v, spray, .012, .06 * size, colors[2], strength * (1 - f));
			}
		}
	}
	return {
		update,
		hide
	};
}
//#endregion
//#region src/packs/ultimates/pillar.js
const up$1 = new T$1.Vector3(0, 1, 0);
const side = new T$1.Vector3(1, 0, 0);
const origin = new T$1.Vector3(0, .01, 0);
const ascent = {
	contact: 0,
	flight: .39
};
function helix(stage, colors, i) {
	const ribbon = strip(stage, colors, 1, 38);
	let time, height, radius;
	function pose(f, a, b) {
		const phi = 2.4 * i + 8.37 * f - time * 5.8;
		const width = radius * (.54 + .38 * f + .19 * Math.sin(f * 6 + time * 11));
		const dx = Math.cos(phi), dz = Math.sin(phi);
		const y = height * f;
		a.set(dx * width, y, dz * width);
		b.set(dx * width * .91, y + .34 * Math.sin(f * Math.PI), dz * width * .91);
	}
	return (t, length, size, gain) => {
		time = t;
		height = length;
		radius = size;
		ribbon.draw(t, gain, pose);
	};
}
function dawnPillar(stage, colors, emit) {
	const pillar = flightRenderer(stage, {
		type: "beam",
		variant: "pillar",
		compact: true
	}, colors, 0, emit);
	const core = volume(stage, colors, 1, true);
	const halos = createAngelHalos(stage, colors, true);
	const spirals = Array.from({ length: 4 }, (_, i) => helix(stage, colors, i));
	const e = {
		launch: 0,
		contact: .21,
		flight: .21,
		hold: .86,
		variant: "pillar",
		origin,
		end: new T$1.Vector3(0, 17, 0),
		heading: up$1,
		side,
		curve: 0,
		roll: 0,
		radius: 1,
		seed: 1
	};
	const p = new T$1.Vector3(), v = new T$1.Vector3();
	return (cast, lod, power, density) => {
		const t = cast.age - cast.impact;
		const charge = smooth(cast.age / cast.impact);
		const fade = 1 - smooth((t - .52) / .67);
		const lift = sat(t / e.flight);
		const size = 1.48 + .65 * power;
		e.radius = size * (.81 + .21 * Math.exp(-Math.abs(t) * 4) + .04 * Math.sin(t * 21));
		e.seed = cast.seed;
		pillar.update(t, e, null, origin);
		halos(t, ascent, origin, size, lod > 0);
		const crest = charge * (1 - smooth((t - e.contact) / e.hold));
		const swell = (.46 + .76 * charge - .26 * lift) * size;
		if (t < 0) p.set(0, .39 + 4.42 * smooth(cast.age / (cast.impact * .63)) * (1 - smooth(1 + t / .33)), 0);
		else missilePoint(e, "beam", t, p).addScaledVector(up$1, .38 * (1 - lift));
		core(p, up$1, swell, swell, swell, cast.age, crest, 0, charge, cast.seed);
		if (t > 0 && crest > 0) for (let i = 0; i < 8; i++) {
			const a = i * Math.PI / 8;
			v.set(Math.cos(a), Math.sin(a), 0);
			const strength = crest * lift;
			emit(p, v, .068 * strength, (i % 4 ? 1.12 : i ? 1.8 : 3.26) * strength, colors[3], 1.7 * strength);
		}
		const height = 5.1 * smooth(cast.age / (cast.impact * .63)) + lift * 7.5;
		for (let i = 0; i < spirals.length; i++) {
			const gain = i < 2 + lod ? charge * fade : 0;
			spirals[i](t, height, size * (.78 + lift + .34 * power), gain);
		}
		const count = Math.floor((54 + lod * 66) * (1 + .45 * power) * density);
		for (let i = 0; i < count; i++) {
			const u = (i * .414214 + cast.age * .93) % 1;
			const a = i * 2.39996 + u * 1.78;
			const r = size * (.59 + i * .48 % 1) * (1.36 - charge * .71 + lift * .62);
			const dx = Math.cos(a), dz = Math.sin(a);
			p.set(dx * r, height * u, dz * r);
			v.set(-.48 * dz, 1, .48 * dx);
			const length = (.16 + .86 * lift) * Math.sin(u * Math.PI);
			emit(p, v, .016 + .014 * (i % 3), length, colors[i % 4 ? 2 : 4], 2 * length * charge * fade);
		}
	};
}
//#endregion
//#region src/combat/angelImpactDust.js
const tau = Math.PI * 2;
function fractures(root, uniforms, compact) {
	const vertices = [], coords = [], triangles = [];
	const random = stream(3621, 11);
	function fissure(start, angle, length, width, count) {
		const path = [start];
		for (let i = 1; i <= count; i++) {
			const turn = angle + (random() - .5) * 1.5;
			const step = length / count * (.55 + random() * .9);
			const [x, z] = path.at(-1);
			path.push([x + step * Math.cos(turn), z + step * Math.sin(turn)]);
		}
		for (let i = 0; i < path.length; i++) {
			const [x, z] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(count, i + 1)];
			const dx = b[0] - a[0], dz = b[1] - a[1];
			const w = width * (.72 + random() * .5) * (1 - .94 * i / count) / Math.max(1e-4, Math.hypot(dx, dz));
			const n = vertices.length / 3, reach = Math.hypot(x, z);
			vertices.push(x - dz * w, 0, z + dx * w, x + dz * w, 0, z - dx * w);
			coords.push(-1, reach, 1, reach);
			if (i) triangles.push(n - 2, n - 1, n, n - 1, n + 1, n);
		}
		return path;
	}
	const count = compact ? 10 : 17;
	for (let i = 0; i < count; i++) {
		const a = tau * (i + .58 * random()) / count;
		const path = fissure([.21 * Math.cos(a), .21 * Math.sin(a)], a, .38 + .39 * random(), .013, 11);
		for (const j of [3, 6]) fissure(path[j], a + (j === 3 ? -.79 : .68), .14 + random() * .1, .0065, 5);
	}
	const geo = new T$1.BufferGeometry().setIndex(triangles);
	geo.setAttribute("position", new T$1.Float32BufferAttribute(vertices, 3));
	geo.setAttribute("uv", new T$1.Float32BufferAttribute(coords, 2));
	const mat = fxMaterial({
		uniforms,
		transparent: true,
		side: T$1.DoubleSide,
		depthWrite: false,
		forceSinglePass: true,
		vertex: `varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
		fragment: `uniform float phase,front;
      uniform vec3 amber,hot;
      varying vec2 v;
      void main(){
        float exposed=1.-smoothstep(front-.07,front+.02,v.y);
        float heat=1.-smoothstep(.26,.87,phase);
        float glow=exp(-abs(v.x)*4.3)*(1.12-.63*v.y)*heat;
        float burst=exp(-abs(v.y-front+.085)*14.);
        vec3 col=vec3(.023,.013,.008)+amber*glow*1.7+hot*glow*burst*1.8;
        float fade=(1.-smoothstep(.71,1.,phase))*exposed;
        gl_FragColor=vec4(col,fade*(1.-smoothstep(.69,1.,abs(v.x))));
      }`
	});
	const mesh = new T$1.Mesh(geo, mat);
	mesh.name = "Forked ground fissures";
	mesh.renderOrder = 2;
	mesh.position.y = .006;
	root.add(mesh);
	return mesh;
}
function dustBank(root, uniforms, capacity) {
	const random = stream(3621, 12);
	const seeds = new Float32Array(capacity * 4);
	for (let i = 0; i < capacity; i++) seeds.set([
		i * 2.39996,
		random(),
		random(),
		random()
	], i * 4);
	const geo = new T$1.InstancedBufferGeometry();
	geo.setAttribute("position", new T$1.Float32BufferAttribute([
		-.5,
		-.5,
		0,
		.5,
		-.5,
		0,
		-.5,
		.5,
		0,
		.5,
		.5,
		0
	], 3));
	geo.setAttribute("seed", new T$1.InstancedBufferAttribute(seeds, 4));
	geo.setIndex([
		0,
		1,
		2,
		2,
		1,
		3
	]);
	const mat = fxMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		fragmentChunks: ["hash21_a", "noise2d"],
		vertex: `attribute vec4 seed;
      uniform float phase,reach;
      varying vec2 cloudUv;
      varying vec2 life;
      void main(){
        float t=clamp((phase-.026-.17*seed.y)/(.66+.19*seed.w),0.,1.);
        float wave=1.-pow(1.-t,4.);
        float r=reach*(.16+wave*(.31+.46*seed.z));
        float a=seed.x+.11*t;
        float size=reach*(.11+.18*seed.y)*(.24+1.12*sqrt(t));
        vec3 p=vec3(cos(a)*r,.06+size*(.07+.45*t*seed.w),sin(a)*r);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=position.xy*vec2(1.39,.86)*size;
        gl_Position=projectionMatrix*mv;
        cloudUv=position.xy*2.;
        life=vec2(t,seed.z);
      }`,
		fragment: `varying vec2 cloudUv;
      varying vec2 life;
      uniform vec3 amber;
      void main(){
        float t=life.x;
        vec2 q=cloudUv;
        float n=noise(q*3.1+life.y*39.-vec2(0.,2.8*t));
        n+=.46*noise(q*7.+life.y*21.+t);
        n+=.23*noise(q*14.+life.y*45.-t*2.);
        float density=1.-smoothstep(.18,.95,dot(q,q)+.55-.61*n);
        float alpha=density*smoothstep(.0,.11,t)*(1.-smoothstep(.27,1.,t));
        vec3 warm=mix(vec3(.092,.063,.048),vec3(.51,.37,.22),clamp(n*.7+.11*q.y,0.,1.));
        warm+=amber*exp(-7.*t)*(.35+n);
        gl_FragColor=vec4(warm,.49*alpha);
      }`
	});
	const mesh = new T$1.Mesh(geo, mat);
	mesh.name = "Expanding dust bank";
	mesh.renderOrder = 4;
	mesh.frustumCulled = false;
	root.add(mesh);
	return mesh;
}
function stones(root, uniforms, capacity) {
	const random = stream(3621, 13);
	const fragments = Array.from({ length: capacity }, (_, i) => {
		const a = i * 2.39996 + random() * .43;
		return {
			x: Math.cos(a),
			z: Math.sin(a),
			radius: .15 + .21 * random(),
			range: .21 + .64 * random(),
			height: .41 + .59 * random(),
			width: .55 + .83 * random(),
			tilt: random() * tau,
			spin: (random() - .5) * 16,
			size: i % 5 === 0 ? .033 + .018 * random() : .008 + .017 * random()
		};
	});
	const geometry = new T$1.IcosahedronGeometry(1, 0);
	const material = new T$1.MeshStandardMaterial({
		roughness: .97,
		flatShading: true
	});
	const mesh = new T$1.InstancedMesh(geometry, material, capacity);
	mesh.name = "Ejected basalt";
	mesh.instanceMatrix.setUsage(T$1.DynamicDrawUsage);
	mesh.frustumCulled = false;
	const pose = new T$1.Object3D(), tone = new T$1.Color();
	fragments.forEach((f, i) => mesh.setColorAt(i, tone.setRGB(.19, .132, .093).multiplyScalar(.64 + .36 * f.width)));
	root.add(mesh);
	return function sample(phase, reach, duration, fraction) {
		mesh.visible = phase > 0 && phase < .97;
		if (!mesh.visible) return;
		mesh.count = Math.ceil(capacity * fraction);
		material.emissive.copy(uniforms.amber.value).multiplyScalar(.28 * Math.exp(-phase * 8));
		for (let i = 0; i < mesh.count; i++) {
			const f = fragments[i];
			const t = Math.max(0, (phase - .26 * f.radius) * duration);
			const flight = duration * .72 * f.height;
			const air = Math.min(t, flight), ground = t - air;
			const bounce = Math.max(0, ground * (flight * .16 - ground));
			const y = 7.6 * (air * (flight - air) + bounce);
			const dist = reach * (f.radius + f.range * (air + .1 * (1 - Math.exp(-ground * 8))));
			const size = reach * f.size * smooth(t / .032) * (1 - smooth((phase - .72) / .25));
			pose.position.set(f.x * dist, y + size * .28, f.z * dist);
			pose.rotation.set(f.tilt + f.spin * air, f.tilt * .34 + air * 4, 1.3 * f.tilt - f.spin * (air + .13 * ground));
			pose.scale.set(size * f.width, size * .44, size * 1.22);
			pose.updateMatrix();
			mesh.setMatrixAt(i, pose.matrix);
		}
		uploadPrefix(mesh.instanceMatrix, mesh.count);
	};
}
function createAngelDebris(root, uniforms, compact) {
	const cracks = fractures(root, uniforms, compact);
	const budget = compact ? 23 : 51;
	const dust = dustBank(root, uniforms, budget);
	const scatter = stones(root, uniforms, compact ? 37 : 94);
	return (phase, reach, duration, fraction) => {
		cracks.visible = phase > 0;
		cracks.scale.set(reach, 1, reach);
		dust.visible = phase > .026;
		dust.geometry.instanceCount = Math.ceil(budget * fraction);
		scatter(phase, reach, duration, fraction);
	};
}
//#endregion
//#region src/packs/ultimates/impact.js
const up = new T$1.Vector3(0, 1, 0);
const center = new T$1.Vector3(0, .039, 0);
function waveMesh(parent, u) {
	const mat = fxMaterial({
		uniforms: u,
		transparent: true,
		blending: T$1.AdditiveBlending,
		depthWrite: false,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"ridge"
		],
		vertex: `
      varying vec2 xz;
      void main(){
        xz=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
		fragment: `
      varying vec2 xz;
      uniform float phase,glow;
      uniform vec3 amber,gold,hot;
      void main(){
        float r=length(xz),d=1.-r;
        vec2 dir=xz/r;
        float detail=noise(dir*49.+phase*6.)-.5;
        float ripple=noise(dir*14.-phase*4.)+.39*detail;
        float crest=ridge(d,85.)+.54*ridge(d-.023,190.);
        float foam=ridge(d-.07-.055*ripple,31.)*(.46+.47*detail);
        float heat=exp(-abs(d)*10.)*smoothstep(.0,.56,ripple);
        float taper=smoothstep(.71,.81,r)*(1.-smoothstep(1.,1.05,r));
        gl_FragColor=vec4((hot*crest+gold*foam+amber*heat)*glow,taper);
      }`
	});
	const geometry = new T$1.RingGeometry(.71, 1.05, 144).rotateX(-Math.PI / 2);
	const mesh = new T$1.Mesh(geometry, mat);
	mesh.name = "Ultimate pressure crest";
	mesh.position.y = .083;
	mesh.renderOrder = 5;
	parent.add(mesh);
	return mesh;
}
function chargeAndEject(emit, extent, density) {
	const p = new T$1.Vector3(), v = new T$1.Vector3();
	return function sample(cast, lod, power, colors) {
		const t = cast.age - cast.impact;
		const gathering = t < 0;
		const count = Math.floor((64 + lod * 78) * (1 + .45 * power) * density);
		const spin = cast.seed * .17;
		const swirl = cast.turbulence ?? 1;
		for (let i = 0; i < count; i++) {
			const jitter = i * .414214 % 1;
			const u = gathering ? sat((cast.age / cast.impact - jitter * .48) / .54) : sat((t - .05 * jitter) / (.56 + .87 * jitter));
			if (u <= 0 || u >= 1) continue;
			const arc = gathering ? u * (2 + jitter) * swirl : (swirl - 1) * u * (jitter - .5) * 3;
			const a = i * 2.39996 + spin + arc;
			const dx = Math.cos(a), dz = Math.sin(a);
			const g = 1 - u;
			const r = extent * (gathering ? .039 + g * g * (.63 + .32 * jitter) : (.35 + .68 * (i * .7531 % 1)) * (1 - g * g));
			const lift = .12 + (i * .429 % 1) ** 4;
			p.set(dx * r, .1 + lift * u * (gathering ? 1.26 : 9.75 * g), dz * r);
			if (gathering) v.set(-dx - dz * swirl, .18, -dz + dx * swirl);
			else v.set(dx, lift * (1 - 2 * u), dz);
			const fade = Math.sin(Math.PI * u) ** .58;
			const w = (.013 + .016 * jitter) * fade;
			emit(p, v, w, (gathering ? .28 : .58) * g + .035, colors[i % 6 === 0 ? 4 : i % 3 ? 2 : 3], fade * (1.6 + power));
		}
		if (t < 0 || t > .28) return;
		const flash = Math.exp(-14 * t);
		p.set(0, .46, 0);
		for (let i = 0; i < 16; i++) {
			const a = i * Math.PI / 8;
			v.set(Math.cos(a), Math.sin(a), 0);
			emit(p, v, .14 * flash, (i % 4 ? .64 : 3.64) * flash, colors[3], 2.1 * flash);
		}
	};
}
function impactField(root, emit, extent, density) {
	const colors = Array.from({ length: 4 }, () => new T$1.Color());
	const u = {
		phase: { value: 0 },
		glow: { value: 0 },
		reach: { value: extent },
		front: { value: 0 },
		amber: { value: colors[1] },
		gold: { value: colors[2] },
		hot: { value: colors[3] }
	};
	const debrisRoot = new T$1.Group();
	root.add(debrisRoot);
	const debris = createAngelDebris(debrisRoot, u, true);
	debrisRoot.getObjectByName("Expanding dust bank")?.translateY(.37);
	const crest = waveMesh(root, u);
	const circle = seal(root, colors);
	const spray = chargeAndEject(emit, extent, density);
	return (cast, lod, power, tones, front) => {
		for (let i = 0; i < colors.length; i++) colors[i].copy(tones[i]);
		const t = cast.age - cast.impact;
		const duration = cast.duration - cast.impact;
		const phase = sat(t / duration);
		const wind = smooth(cast.age / cast.impact);
		const inward = 1 - smooth(1 + t / .31);
		circle(center, up, extent * (.1 + .52 * wind) * inward, .87 * smooth(wind * 4) * inward, wind * 2.7);
		u.phase.value = phase;
		u.front.value = front;
		u.glow.value = (1.19 + .57 * power) * (1 - smooth((t - ULTIMATE_WAVE_TIME) / .3));
		crest.visible = front > 0 && u.glow.value > .001;
		crest.scale.setScalar(extent * front);
		debrisRoot.visible = t > 0 && lod > 0;
		if (debrisRoot.visible) debris(phase, extent, duration, lod === 2 ? 1 : .5);
		spray(cast, lod, power, tones);
	};
}
//#endregion
//#region src/packs/ultimates/stage.js
const extent = 8;
const principal = {
	angel: angelStrike,
	pillar: dawnPillar
};
function createUltimateStage(parent, spells, particleDensity = 1) {
	const root = new T$1.Group();
	root.name = "Ultimate";
	root.visible = false;
	root.rotation.y = Math.PI / 4;
	parent.add(root);
	const density = Number.isFinite(particleDensity) ? Math.min(2, Math.max(.06, particleDensity)) : 1;
	const particles = sparks(root, Math.ceil(640 * Math.max(1, density)));
	const field = impactField(root, particles.emit, extent, density);
	const entries = /* @__PURE__ */ new Map();
	for (const { key: id, tones, build = principal[id] } of spells) {
		const colors = tones.map((hex) => new T$1.Color(hex));
		const stage = new T$1.Group();
		stage.name = id;
		stage.visible = false;
		root.add(stage);
		entries.set(id, {
			stage,
			colors,
			sample: build(stage, colors, particles.emit, extent)
		});
	}
	let active = null, disposed = false;
	function sync(cast, lod = 2) {
		if (disposed) return;
		const next = cast && cast.age >= 0 && cast.age < cast.duration && cast.radius > 0 ? entries.get(cast.id) : null;
		if (active !== next && active) active.stage.visible = false;
		active = next;
		root.visible = !!active;
		if (!active) return;
		root.position.set(cast.x, 0, cast.z);
		root.scale.setScalar(cast.radius / extent);
		active.stage.visible = true;
		const power = sat((cast.level - 1) * .25);
		particles.clear();
		field(cast, lod, power, active.colors, ultimateWave(cast) / cast.radius);
		active.sample(cast, lod, power, density);
		particles.flush();
	}
	function dispose() {
		if (disposed) return;
		disposed = true;
		entries.clear();
		disposeTree(root);
	}
	return {
		sync,
		reset: () => sync(null),
		dispose
	};
}
//#endregion
//#region src/packs/ultimates/runtime.js
const spell = (s) => finishers[s.variant] ?? finishers[0];
const contact = ULTIMATE_IMPACT / ULTIMATE_DURATION;
const reach = (level) => 2.86 + .16 * level;
function render(group, r) {
	const { key, tones } = spell(r);
	const stage = createUltimateStage(group, [{
		key,
		tones: [...r.colors, ...tones.slice(3)]
	}], r.density);
	const level$1 = r.ultimateLevel ?? level.default;
	const cast = {
		id: key,
		x: 0,
		z: 0,
		level: level$1,
		seed: r.seed,
		radius: reach(level$1),
		age: 0,
		turbulence: r.turbulence,
		impact: ULTIMATE_IMPACT,
		duration: ULTIMATE_DURATION
	};
	const lod = Math.max(0, Math.min(r.quality === "eco" ? 1 : 2, 2 - (r.lod ?? 0)));
	const scale = ULTIMATE_DURATION / (r.duration || 2.65);
	function sample(t) {
		cast.age = t * scale;
		stage.sync(cast, lod);
	}
	sample.dispose = stage.dispose;
	return sample;
}
function frame(s, p) {
	const rising = spell(s).key === "pillar";
	const travel = s.viewMode === "normal" ? 0 : Math.min(1, travelGain(s));
	const u = smooth((p - contact + .04) / (rising ? .125 : .2));
	const angle = Math.PI / 4 + (.16 - .29 * u) * travel;
	const gather = (1 - u) * travel;
	const elevation = rising ? .31 + .05 * gather : .51 - .23 * gather;
	const y = rising ? 3.24 - 1.78 * gather : 1.37 + .53 * gather;
	const framing = reach(s.ultimateLevel ?? level.default) / reach(level.default);
	const distance = (rising ? 14.1 - 5.15 * gather : 11.2 - 2.78 * gather) * Math.max(1, framing, s.girth ?? 1, s.stretch ?? 1);
	const radius = distance * Math.cos(elevation);
	return {
		eye: [
			radius * Math.sin(angle),
			y + distance * Math.sin(elevation),
			radius * Math.cos(angle)
		],
		aim: [
			0,
			y,
			0
		],
		lens: 42,
		bank: 0,
		rush: 0,
		half: distance * Math.tan(21 * Math.PI / 180),
		fitAspect: 1.2
	};
}
var runtime_default = definePackRuntime({
	key: "ultimates",
	kinds: [defineRuntime({
		kind: "ultimates",
		render,
		camera: {
			story: true,
			rail: true,
			frame,
			overview: (s) => frame({
				...s,
				viewMode: "normal"
			}, 0),
			shots: (s) => s.phases ?? [[0, "Establish"]],
			cuts: () => []
		},
		loopRestart: true
	})]
});
//#endregion
export { runtime_default as default };
