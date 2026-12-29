// The hero forms, ground marks and skies of Oaths 09 to 15. Everything here is a thing with a body: lit, dark or saturated, so
// it holds on snow at noon, where light added to light is nothing. Several stuffs live in one mesh (colour and `aFin` per
// vertex), so a form is one draw whatever it is made of. Built once per kit, disposed with it.
//
//   F.form(name, count)   a solid (instanced when count > 0; place() and clear() as in the kit). Its u.uFade dissolves it.
//                         `brief` is for one that is over a body only for the blow: it opens less there (fight-clarity.js)
//   F.mark(kind)          a ground treatment that lies on the terrain: lay() it where it goes, then grow it with u.uGrow
//   F.sky(kind)           the air itself changed, thirty metres round: what darkens the scene behind everything that stands in it
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crescent } from '../sliver.js';

const TAU = Math.PI * 2, C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);
const NOISE = /* glsl */`
float fH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float fN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(fH(i),fH(i+vec3(1,0,0)),f.x),mix(fH(i+vec3(0,1,0)),fH(i+vec3(1,1,0)),f.x),f.y),mix(mix(fH(i+vec3(0,0,1)),fH(i+vec3(1,0,1)),f.x),mix(fH(i+vec3(0,1,1)),fH(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fB(vec3 p){ return fN(p)*.55+fN(p*2.3+7.)*.3+fN(p*5.1+3.)*.15; }
float fStar(vec3 q,float s,float few){ q*=s; vec3 i=floor(q), f=fract(q)-.5; float h=fH(i+11.); vec3 o=(vec3(fH(i+3.),fH(i+5.),fH(i+7.))-.5)*.6; return step(few,h)*(1.-smoothstep(.0,.16+.14*fH(i+1.),length(f-o))); }
vec3 fSky(vec3 d,float t){ float n=fB(d*2.6+vec3(0.,t*.02,3.)), m=fB(d*5.2-vec3(t*.03,0.,0.)); vec3 c=mix(vec3(.004,.004,.022),vec3(.07,.03,.24),smoothstep(.38,.75,n)); c+=vec3(.34,.15,.03)*smoothstep(.56,.8,m)*smoothstep(.4,.7,n); return c+vec3(1.25,1.2,1.5)*fStar(d,17.,.86)+vec3(1.4,1.05,.6)*fStar(d,9.,.93); }
`;
// kinds: 0 lacquer or stone, 1 metal, 2 a window on the night, 3 hot, 4 wet flesh, 5 a coil that lights as it charges, 6 rock with fire in its seams, 7 a painted mask, 8 leaded glass
const SKIN = /* glsl */`{
  int K=int(vFin.w+.5); float n=fB(vFp*2.4), g=fN(vFp*21.), face=abs(dot(normalize(vNormal),normalize(vViewPosition))), rim=pow(1.-face,2.6); vec3 base=diffuseColor.rgb; fMetal=vFin.x; fRough=vFin.y;
  float cut=fN(vFp*1.9)*.62+fN(vFp*6.3)*.38, gone=1.-uFade; if(gone>.002){ if(cut<gone*1.06-.03) discard; fGlow+=uEdge*(1.-smoothstep(.0,.075,cut-gone*1.06+.03))*1.5; }
  if(K==1){ float drawn=fN(vFp*vec3(38.,3.,38.)); diffuseColor.rgb=base*(.66+.34*drawn+.3*n)+.12*smoothstep(.93,.99,fN(vFp*vec3(70.,5.,70.))); fRough*=.8+.5*n; }
  else if(K==2){ diffuseColor.rgb=vec3(.004); fGlow+=fSky(normalize(vFw-cameraPosition)*1.6+vNormal*.12,uTime)+vec3(.42,.3,.95)*rim; }
  else if(K==3){ fGlow+=base*vFin.z*uHeat*(.82+.3*fN(vFp*3.+vec3(0.,-uTime*2.2,0.))); }
  else if(K==4){ float v=1.-smoothstep(.0,.055,abs(fB(vFp*1.5+4.)-.5)); diffuseColor.rgb=base*(.45+.9*n)*(1.-.45*v); fGlow+=base*(rim*.5+v*vFin.z*uHeat*.9); }
  else if(K==5){ float on=smoothstep(vFin.z+.03,vFin.z-.03,uHeat*1.06-.03); on=1.-on; fGlow+=mix(vec3(.01,.05,.06),base*1.9,on); }
  else if(K==6){ float s=abs(fB(vFp*.85+2.)-.5), c=1.-smoothstep(.0,.03,s), h=1.-smoothstep(.0,.13,s); diffuseColor.rgb=base*(.5+.75*fB(vFp*3.4))*(1.-c); fGlow+=(vec3(1.9,.72,.12)*c+vec3(.75,.1,.02)*h*h)*vFin.z*uHeat; }
  else if(K==7){ vec2 q=vLp.xy; float ax=abs(q.x), joy=vFin.z, w=.5*sqrt(max(0.,1.-pow(abs(q.y-.12)/1.02,2.2)))*(q.y<.12?1.-.42*pow((.12-q.y)/1.02,1.6):1.), lip=w-ax; if(lip<0.) discard;
    float ey=(q.y-.24-(joy>.5?1.:-1.)*.34*(ax-.2))/.085, eye=1.-smoothstep(.85,1.,length(vec2((ax-.2)/.135,ey+(joy>.5?-.7:.5)*(1.-pow((ax-.2)/.135,2.))))), bend=(joy>.5?1.:-1.)*ax*ax*3.1, mw=1.-smoothstep(.27,.29,ax), my=(q.y+(joy>.5?.44:.3)-bend)/.1, mouth=mw*(1.-smoothstep(.8,1.,abs(my)/max(.05,1.-pow(ax/.29,2.))));
    float hole=max(eye,mouth), gold=max(1.-smoothstep(.03,.036,lip),max(1.-smoothstep(.0,.012,abs(ax-.004)),0.)*step(.36,q.y)); vec2 dz=vec2(q.x+q.y*.55,q.x-q.y*.55)*3.2; float chk=mod(floor(dz.x)+floor(dz.y),2.); vec3 cream=vec3(.62,.52,.44);
    diffuseColor.rgb=mix(q.x>0.?mix(base,base*.3,chk):cream,vec3(.75,.42,.08),gold); fMetal=mix(.05,.85,gold); fRough=.3; float brow=1.-smoothstep(.018,.026,abs(q.y-.4-(joy>.5?.5:-.42)*(ax-.2)-(.2-ax)*.25)); brow*=step(ax,.36)*step(.06,ax); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.004,.02),max(hole,brow*.9)); fRough=mix(fRough,.9,hole); fGlow+=vec3(.9,.1,.55)*eye*uHeat*.35; }
  else if(K==8){ vec2 q=vLp.xy*vec2(1.5,1.); vec2 d=vec2(q.x+q.y*.62,q.x-q.y*.62)*1.35, i=floor(d), f=abs(fract(d)-.5); float lead=smoothstep(.455,.47,max(f.x,f.y)), pick=fH(vec3(i,3.)); vec3 c=pick<.4?vec3(.55,.01,.3):pick<.72?vec3(.0,.3,.34):pick<.88?vec3(.22,.03,.42):vec3(.85,.42,.08); diffuseColor.rgb=mix(c*(.7+.7*n),vec3(.03,.01,.03),lead); diffuseColor.a=mix(uAlpha,1.,lead); fRough=.12; fGlow+=c*(.35+uHeat)*(1.-lead); }
  else { diffuseColor.rgb=base*(.66+.45*n+.18*g); fGlow+=base*vFin.z*uHeat; }
}`;
function finish(inst, glass, edge) {
  const u = { uTime: { value: 0 }, uFade: { value: 1 }, uHeat: { value: 1 }, uAlpha: { value: 0.6 }, uEdge: { value: new THREE.Vector3(...edge) } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, transparent: glass, fog: false, side: glass || inst === 2 ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); const put = (src, chunk, add) => { if (!src.includes(chunk)) throw new Error(`[ultimates] ${chunk} is gone from the standard material`); return src.replace(chunk, chunk + '\n' + add); };
    s.vertexShader = 'attribute vec4 aFin;varying vec4 vFin;varying vec3 vFp,vLp,vFw;\n' + put(s.vertexShader, '#include <begin_vertex>', `
    vFin=aFin; vLp=position; vec4 fw=vec4(position,1.);
    #ifdef USE_INSTANCING
      vFp=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))+float(gl_InstanceID%13)*3.7; fw=instanceMatrix*fw;
    #else
      vFp=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
    #endif
    vFw=(modelMatrix*fw).xyz;`);
    let f = `uniform float uTime,uFade,uHeat,uAlpha;uniform vec3 uEdge;varying vec4 vFin;varying vec3 vFp,vLp,vFw;vec3 fGlow=vec3(0.);float fMetal=0.,fRough=1.;\n${NOISE}` + s.fragmentShader;
    f = put(f, '#include <color_fragment>', SKIN); f = put(f, '#include <roughnessmap_fragment>', 'roughnessFactor=clamp(fRough,.05,1.);'); f = put(f, '#include <metalnessmap_fragment>', 'metalnessFactor=fMetal;');
    s.fragmentShader = put(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance+=min(fGlow,vec3(1.95));');
  };
  m.customProgramCacheKey = () => 'ultimate-form'; return [m, u];
}

// ---- building: every part is tagged with what it is made of, then they are one mesh
/** [colour, metal, roughness, glow, kind] */
const part = (g, [c, metal = 0, rough = 0.6, glow = 0, kind = 0]) => {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, col = new Float32Array(n * 3), fin = new Float32Array(n * 4); if (q !== g) g.dispose();
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
  C.set(c); for (let i = 0; i < n; i++) { col.set([C.r, C.g, C.b], i * 3); fin.set([metal, rough, glow, kind], i * 4); }
  q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setAttribute('aFin', new THREE.BufferAttribute(fin, 4)); return q;
};
const join = (...p) => { const all = p.flat(), g = mergeGeometries(all); all.forEach((q) => q.dispose()); return g; };
const turn = (points, seg, tag) => part(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg), tag);
/** A flat outline given thickness and a knocked-off edge, centred in depth. */
const plate = (points, depth, bevel, tag, holes = []) => {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return part(new THREE.ExtrudeGeometry(sh, { depth: Math.max(1e-3, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 6, steps: 1 }).translate(0, 0, -depth / 2 + bevel), tag);
};
const pipe = (points, r, seg, sides, tag) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => V(...q))), seg, r, sides), tag);
/** A flat hoop round the y axis: inner and outer radius, height. */
const hoop = (r0, r1, h, seg, tag) => turn([[r0, -h / 2], [r1 - 0.12 * (r1 - r0), -h / 2], [r1, -h * 0.3], [r1, h * 0.3], [r1 - 0.12 * (r1 - r0), h / 2], [r0, h / 2], [r0, -h / 2]], seg, tag);
const ringOf = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n * TAU)).flat();
const circle = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * TAU) * r, Math.sin(a0 + i / n * TAU) * r]);
/** A blade from y = 0 to y = L: hollow-ground flats and a hot or bright line down the fuller. */
function edge(L, w, t, tag, line = null) {
  const st = [[0, 0.82], [0.12, 1], [0.62, 0.8], [0.86, 0.62], [1, 0.001]], sec = (y, k) => [[-w * k, y, 0], [-w * k * 0.42, y, t * k], [0, y, t * k * 0.7], [w * k * 0.42, y, t * k], [w * k, y, 0], [w * k * 0.42, y, -t * k], [0, y, -t * k * 0.7], [-w * k * 0.42, y, -t * k]], pos = [];
  for (let i = 0; i < st.length - 1; i++) { const a = sec(st[i][0] * L, st[i][1]), b = sec(st[i + 1][0] * L, st[i + 1][1]); for (let j = 0; j < 8; j++) { const n = (j + 1) % 8; pos.push(...a[j], ...a[n], ...b[n], ...a[j], ...b[n], ...b[j]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const out = [part(g, tag)];
  if (line) for (const s of [1, -1]) out.push(plate([[-w * 0.13, L * 0.05], [w * 0.13, L * 0.05], [w * 0.1, L * 0.6], [0, L * 0.84], [-w * 0.1, L * 0.6]], t * 0.5, 0, line).translate(0, 0, s * t * 0.72));
  return out;
}
/** A greatsword, pommel at 0, point at 1. */
const sword = (blade, line, fit, grip, w = 0.075) => [...edge(0.74, w, 0.02, blade, line).map((q) => q.translate(0, 0.26, 0)),
  plate([[-0.21, 0.2], [-0.17, 0.235], [-0.06, 0.245], [0, 0.225], [0.06, 0.245], [0.17, 0.235], [0.21, 0.2], [0.19, 0.275], [0.07, 0.285], [0, 0.305], [-0.07, 0.285], [-0.19, 0.275]], 0.06, 0.012, fit), turn([[0.018, 0.06], [0.024, 0.1], [0.018, 0.14], [0.023, 0.18], [0.02, 0.24]], 8, grip), turn([[0, 0], [0.028, 0.006], [0.042, 0.03], [0.03, 0.058], [0.016, 0.07]], 8, fit)];
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lump = (x, y, z) => Math.sin(x * 2.1 + 1.3) * Math.sin(y * 2.7 + 0.4) * Math.sin(z * 2.3 + 2.2);
const push = (g, fn) => { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { fn(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
/** Smooth normals for a displaced icosphere, whose corners are not shared. */
const smooth = (g) => { const p = g.attributes.position, n = g.attributes.normal, at = new Map(), key = (i) => `${Math.round(p.getX(i) * 2048)},${Math.round(p.getY(i) * 2048)},${Math.round(p.getZ(i) * 2048)}`; for (let i = 0; i < p.count; i++) { const k = key(i), s = at.get(k) ?? at.set(k, [0, 0, 0]).get(k); s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); } for (let i = 0; i < p.count; i++) { const s = at.get(key(i)), l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); } return g; };
/** A solid of the kit, recoloured. */
const tagged = (g, tag) => part(g.clone(), tag);

const GOLD = ['#e8a51c', 0.72, 0.26, 0.1], HOT = ['#ffe6a0', 0, 0.4, 1.25, 3], BRASS = ['#d08c30', 0.5, 0.3, 0.06], SILVER = ['#c9ccd6', 0.8, 0.28, 0.08], EBONY = ['#08070b', 0.15, 0.3], NIGHT = ['#05030c', 0, 0.2, 0, 2], IRON = ['#2a1013', 0.75, 0.42], BONE = ['#d9cbb0', 0, 0.55], IVORY = ['#efe4cc', 0, 0.3, 0.05], BLUE = ['#0b2f86', 0.3, 0.16, 0.12], GUN = ['#5d6874', 0.35, 0.4], ORANGE = ['#f0640c', 0.1, 0.42, 0.2], WHITE = ['#dfe6ea', 0.1, 0.3], CYAN = ['#22e4ee', 0, 0.3, 1.3, 3];
const MAKE = {
  // 09 light: a sun whose rays are swords; the wavy sun of noon; an hour stone; the blade of noon; a sworn sword
  dawn: () => join(turn([[0, 0.34], [0.5, 0.31], [0.95, 0.2], [1.2, 0.02], [1.2, -0.12], [0, -0.16]], 28, GOLD).rotateX(Math.PI / 2), hoop(1.34, 1.62, 0.26, 40, ['#7a2f0c', 0.5, 0.3]).rotateX(Math.PI / 2), hoop(1.7, 1.86, 0.34, 40, GOLD).rotateX(Math.PI / 2), turn([[0, 0.42], [0.4, 0.38], [0.52, 0.3]], 20, HOT).rotateX(Math.PI / 2),
    ringOf(12, (i, a) => part(new THREE.OctahedronGeometry(0.16), [`hsl(${i * 30},85%,45%)`, 0.1, 0.1, 0.5]).translate(0, 1.48, 0.12).rotateZ(a)),
    ringOf(12, (i, a) => [...edge(3.5, 0.32, 0.11, GOLD, HOT), plate([[-0.62, 0.12], [-0.5, 0.02], [0.5, 0.02], [0.62, 0.12], [0.5, 0.26], [0.1, 0.22], [-0.1, 0.22], [-0.5, 0.26]], 0.2, 0.04, ['#7a2f0c', 0.6, 0.3])].map((q) => q.translate(0, 1.8, 0).rotateZ(a))), ringOf(12, (i, a) => edge(1.7, 0.16, 0.06, ['#c26a12', 0.75, 0.3]).map((q) => q.translate(0, 1.8, 0).rotateZ(a + TAU / 24)))),
  noon: () => join(turn([[0, 0.3], [0.6, 0.27], [1.05, 0.12], [1.15, 0], [1.15, -0.1], [0, -0.14]], 32, HOT).rotateX(Math.PI / 2), hoop(1.15, 1.38, 0.3, 36, GOLD).rotateX(Math.PI / 2), ringOf(16, (i, a) => { const L = i % 2 ? 0.75 : 1.25, l = [], r = []; for (let k = 0; k <= 6; k++) { const t = k / 6, x = Math.sin(t * 6.3) * 0.1 * (i % 2 ? 0 : 1), w = 0.2 * (1 - t) + 0.004; l.push([x - w, 1.36 + t * L]); r.unshift([x + w, 1.36 + t * L]); } return plate([...r, ...l].reverse(), 0.13, 0.02, i % 2 ? ['#b8480e', 0.6, 0.3, 0.1] : GOLD).rotateZ(a); })),
  hour: () => join(part(new THREE.CylinderGeometry(0.34, 0.52, 3.3, 4, 3).toNonIndexed().rotateY(Math.PI / 4).translate(0, 1.95, 0), ['#5a2f12', 0.25, 0.4]), part(new THREE.CylinderGeometry(0.001, 0.345, 0.55, 4).toNonIndexed().rotateY(Math.PI / 4).translate(0, 3.87, 0), HOT), turn([[0.8, 0], [0.8, 0.12], [0.62, 0.2], [0.56, 0.36], [0, 0.36]], 4, GOLD).rotateY(Math.PI / 4), ...[1.1, 1.85, 2.6].map((y) => hoop(0.3, 0.63 - y * 0.05, 0.1, 4, GOLD).rotateY(Math.PI / 4).translate(0, y, 0)), plate([[-0.05, 0.6], [0.05, 0.6], [0.05, 3.2], [-0.05, 3.2]], 1.02, 0, HOT).scale(1, 1, 0.8)),
  ray: () => join(sword(GOLD, HOT, ['#7a2f0c', 0.6, 0.3], ['#3a1606', 0.1, 0.7])),
  noonblade: () => join(...edge(1, 0.085, 0.022, GOLD, HOT), part(new THREE.OctahedronGeometry(0.075).scale(1, 0.8, 0.45), HOT), hoop(0.075, 0.1, 0.03, 20, GOLD).rotateX(Math.PI / 2), plate([[-0.17, -0.03], [-0.1, 0.01], [0.1, 0.01], [0.17, -0.03], [0.12, 0.05], [0.05, 0.075], [-0.05, 0.075], [-0.12, 0.05]], 0.03, 0.006, ['#7a2f0c', 0.6, 0.3])).rotateY(Math.PI / 2).rotateX(Math.PI / 2),
  // 10 cosmic: a stone with fire in its seams; the instruments that predicted it; a captured moon
  star: () => { const pits = Array.from({ length: 16 }, (_, i) => { const y = 1 - 2 * hash(i * 1.7), a = hash(i * 3.3) * TAU, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r, 0.16 + 0.26 * hash(i * 5.9)]; }); return part(smooth(push(new THREE.IcosahedronGeometry(1, 9), (v) => { let k = 1 + 0.1 * lump(v.x * 1.3, v.y * 1.3, v.z * 1.3) + 0.045 * lump(v.x * 3.7, v.y * 3.7, v.z * 3.7); for (const [x, y, z, w] of pits) { const d = Math.hypot(v.x - x, v.y - y, v.z - z) / w; if (d < 1.25) k += d < 1 ? -0.17 * w * (1 - d * d) * 2 + 0.03 : 0.12 * w * (1.25 - d); } v.multiplyScalar(k); })), ['#54489a', 0.1, 0.7, 1.15, 6]); },
  moon: () => part(smooth(push(new THREE.IcosahedronGeometry(1, 3), (v) => v.multiplyScalar(1 + 0.16 * lump(v.x * 1.8, v.y * 1.8, v.z * 1.8) + 0.05 * lump(v.x * 5, v.y * 5, v.z * 5)))), ['#4a3a78', 0.1, 0.7, 0.75, 6]),
  shard: (kit) => tagged(kit.geo.spike, NIGHT),
  sphere: () => join(hoop(0.965, 1.02, 0.09, 72, BRASS), ringOf(24, (i, a) => plate([[-0.012, 0.9], [0.012, 0.9], [0.006, 0.97], [-0.006, 0.97]], 0.03, 0, BRASS).rotateX(Math.PI / 2).rotateY(a)), hoop(0.9, 0.94, 0.06, 64, ['#d9a544', 0.85, 0.22]).rotateX(1.15), hoop(0.83, 0.87, 0.05, 60, BRASS).rotateX(1.15).rotateY(1.3), ringOf(3, (i, a) => part(new THREE.IcosahedronGeometry(0.055, 2), HOT).translate(0.99, 0, 0).rotateY(a))),
  dial: () => join(hoop(0.9, 1, 0.045, 72, BRASS), hoop(0.7, 0.735, 0.04, 64, ['#d9a544', 0.85, 0.22]), ringOf(36, (i, a) => plate([[-0.007, 0.735], [0.007, 0.735], [0.007, i % 3 ? 0.79 : 0.88], [-0.007, i % 3 ? 0.79 : 0.88]], 0.03, 0, i % 3 ? BRASS : HOT).rotateX(Math.PI / 2).rotateY(a)), ringOf(4, (i, a) => plate([[-0.07, 0.68], [0, 0.34], [0.07, 0.68], [0, 0.6]], 0.05, 0.008, ['#f0b030', 0.6, 0.25, 0.5]).rotateX(Math.PI / 2).rotateY(a))),
  // 11 shadow: one who was never here; the cut; a knife left standing; the seats, the gavel and its block
  reaper: (kit) => { const g = tagged(kit.geo.duelist, ['#030305', 0.1, 0.42]), n = 632 * 3, at = g.attributes.position.count - n; C.set('#d6dae6'); for (let i = at; i < at + n; i++) { g.attributes.color.setXYZ(i, C.r, C.g, C.b); g.attributes.aFin.setXYZW(i, 0.7, 0.2, 0.2, 1); } return g; },
  cut: () => { const g = part(crescent(1, 0.36, 3.5, 40).toNonIndexed(), ['#040307', 0.1, 0.25]), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getY(i)) > 0.99) { g.attributes.color.setXYZ(i, 1, 1, 1); g.attributes.aFin.setXYZW(i, 0, 0.3, 0.9, 0); } g.computeVertexNormals(); return g; },
  knife: () => join(sword(EBONY, SILVER, SILVER, ['#17131d', 0, 0.8], 0.06)),
  throne: () => join(plate([[-0.62, 0], [0.62, 0], [0.62, 3.2], [0.5, 3.9], [0.22, 4.5], [0, 5.2], [-0.22, 4.5], [-0.5, 3.9], [-0.62, 3.2]], 0.24, 0.05, EBONY, [[[-0.24, 2.9], [0.24, 2.9], [0.2, 3.5], [0, 4.1], [-0.2, 3.5]]]).translate(0, 0, -0.4), plate([[-0.42, 1.35], [0.42, 1.35], [0.42, 2.7], [-0.42, 2.7]], 0.06, 0.01, ['#3b3f4c', 0.1, 0.6]).translate(0, 0, -0.27), plate([[-0.72, -0.62], [0.72, -0.62], [0.62, 0.62], [-0.62, 0.62]], 0.26, 0.05, EBONY).rotateX(Math.PI / 2).translate(0, 1.05, 0.12), plate([[-0.6, -0.5], [0.6, -0.5], [0.6, 0.5], [-0.6, 0.5]], 0.95, 0.03, EBONY).rotateX(Math.PI / 2).translate(0, 0.46, 0.08),
    ...[-1, 1].flatMap((s) => [plate([[-0.35, 1.1], [0.55, 1.1], [0.62, 1.75], [0.5, 1.85], [-0.35, 1.72]], 0.16, 0.03, EBONY).rotateY(-Math.PI / 2).translate(s * 0.64, 0, 0.1), turn([[0.001, 5.0], [0.05, 4.5], [0.1, 4.28], [0.05, 4.1], [0.09, 3.95], [0.09, 0], [0, 0]], 8, SILVER).translate(s * 0.64, 0, -0.4)]), turn([[0, 5.95], [0.06, 5.5], [0.14, 5.32], [0.05, 5.16], [0, 5.1]], 8, SILVER).translate(0, 0, -0.4)),
  gavel: () => join(turn([[0, -2.1], [0.9, -2.1], [1.16, -2.0], [1.16, -1.5], [0.98, -1.36], [0.9, -0.9], [0.86, 0], [0.9, 0.9], [0.98, 1.36], [1.16, 1.5], [1.16, 2.0], [0.9, 2.1], [0, 2.1]], 24, EBONY).rotateX(Math.PI / 2), ...[-1.62, -0.72, 0.72, 1.62].map((z) => hoop(0.8, Math.abs(z) > 1 ? 1.24 : 0.99, 0.2, 24, SILVER).rotateX(Math.PI / 2).translate(0, 0, z)), turn([[0.24, 0.7], [0.3, 1.1], [0.22, 1.5], [0.2, 3.4], [0.27, 5.2], [0.31, 6.4], [0.24, 7.0], [0.34, 7.2], [0.2, 7.6], [0, 7.66]], 12, EBONY).rotateZ(-Math.PI / 2), ...[1.2, 5.0, 6.7].map((x) => hoop(0.1, 0.38, 0.16, 12, SILVER).rotateZ(Math.PI / 2).translate(x, 0, 0))),
  block: () => join(turn([[0, 0], [2.5, 0], [2.5, 0.22], [2.1, 0.34], [2.0, 0.62], [1.7, 0.74], [0, 0.74]], 32, EBONY), hoop(2.0, 2.58, 0.12, 32, SILVER).translate(0, 0.16, 0), hoop(1.5, 1.76, 0.1, 32, SILVER).translate(0, 0.72, 0)),
  // 12 blood: a balance whose column is a blade; its pans; a heart; what grows from what was spilt
  column: () => join(...edge(5.6, 0.62, 0.2, IRON, ['#ff1a2c', 0, 0.3, 0.8, 3]).map((q) => q.rotateX(Math.PI).translate(0, 5.6, 0)), turn([[0.2, 5.3], [0.52, 5.5], [0.3, 5.75], [0.22, 6.5], [0.36, 6.7], [0.2, 6.95], [0.3, 7.25], [0.14, 7.6], [0, 7.8]], 12, ['#7c0d1c', 0.75, 0.24]), hoop(0.3, 0.62, 0.2, 14, BONE).translate(0, 5.55, 0)),
  beam: () => join(plate([[-3.9, 0.12], [-3.6, -0.16], [-1.6, -0.02], [0, -0.42], [1.6, -0.02], [3.6, -0.16], [3.9, 0.12], [3.55, 0.36], [1.5, 0.34], [0, 0.55], [-1.5, 0.34], [-3.55, 0.36]], 0.44, 0.08, ['#7c0d1c', 0.7, 0.28]), ...[-1, 1].map((s) => hoop(0.16, 0.34, 0.3, 12, BONE).rotateX(Math.PI / 2).translate(s * 3.62, 0.08, 0)), hoop(0.2, 0.5, 0.62, 16, BONE).rotateX(Math.PI / 2)),
  pan: () => join(turn([[0, -3.1], [0.7, -3.02], [1.25, -2.72], [1.42, -2.42], [1.5, -2.42], [1.34, -2.8], [0.74, -3.14], [0, -3.22]], 22, ['#7c0d1c', 0.7, 0.28]), turn([[0, -2.5], [1.0, -2.52], [1.33, -2.56]], 22, ['#b3061a', 0.1, 0.08, 0.5, 4]), ringOf(3, (i, a) => pipe([[0, 0, 0], [Math.sin(a) * 0.75, -1.25, Math.cos(a) * 0.75], [Math.sin(a) * 1.42, -2.42, Math.cos(a) * 1.42]], 0.045, 3, 5, BONE))),
  heart: () => { const FLESH = ['#8e0716', 0, 0.2, 0.9, 4], DARK = ['#4a0410', 0, 0.22, 0.6, 4]; return join(part(smooth(push(new THREE.IcosahedronGeometry(1, 8), (v) => { const y = v.y, side = v.x; v.x *= 0.98 - 0.42 * Math.max(0, -y) ** 1.4 + 0.12 * Math.max(0, y); v.z *= 0.8 - 0.26 * Math.max(0, -y); v.y *= 1.22; v.x += 0.34 * Math.max(0, -y) ** 1.6; const groove = Math.exp(-(((side + 0.15 + y * 0.25) * 5.5) ** 2)) * (v.z > 0 ? 1 : 0.6); v.multiplyScalar(1 - 0.1 * groove + 0.05 * lump(v.x * 2.4, v.y * 2.4, v.z * 2.4)); })), FLESH),
    pipe([[-0.1, 0.7, 0], [-0.16, 1.35, 0], [0.2, 1.75, -0.08], [0.62, 1.5, -0.2], [0.66, 0.95, -0.42]], 0.25, 16, 10, ['#c21226', 0, 0.2, 0.6, 4]), pipe([[0.24, 0.75, 0.3], [0.1, 1.2, 0.28], [-0.3, 1.45, 0.05], [-0.85, 1.42, -0.1]], 0.2, 12, 9, DARK), pipe([[-0.62, 0.5, 0], [-0.72, 1.1, 0], [-0.7, 1.75, 0]], 0.17, 6, 9, DARK), pipe([[0, 1.65, -0.06], [-0.02, 2.05, -0.06]], 0.1, 2, 8, ['#c21226', 0, 0.2, 0.6, 4]), pipe([[0.3, 1.68, -0.1], [0.36, 2.02, -0.12]], 0.09, 2, 8, ['#c21226', 0, 0.2, 0.6, 4]),
    hoop(0.98, 1.09, 0.17, 40, ['#d8a23a', 0.85, 0.25]).scale(0.98, 1, 0.86).rotateZ(0.5).translate(0.04, 0.02, 0), ringOf(10, (i, a) => edge(0.26, 0.055, 0.04, ['#d8a23a', 0.85, 0.25]).map((q) => q.rotateX(Math.PI / 2).translate(0, 0, 0.9).rotateY(a).scale(1.04, 1, 0.94).rotateZ(0.5)))); },
  thorn: (kit) => tagged(kit.geo.spike, ['#8a0414', 0.05, 0.14, 0.7, 4]),
  // 13 arcane: comedy and tragedy; an understudy in motley; a folding screen
  joy: () => mask(1), woe: () => mask(0),
  player: (kit) => { const g = tagged(kit.geo.duelist, ['#0a6a70', 0.1, 0.3, 0.12]), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, blade = i >= p.count - 1896; C.set(blade ? '#f0c050' : (Math.floor(x * 3.1 + y * 2.2) + Math.floor(x * 3.1 - y * 2.2 + 40)) & 1 ? '#0a7f86' : '#c0125e'); for (let k = i; k < i + 3; k++) { g.attributes.color.setXYZ(k, C.r, C.g, C.b); if (blade) g.attributes.aFin.setXYZW(k, 0.7, 0.25, 0.2, 1); } } return g; },
  frame: () => { const arch = (w, h, top) => [[-w, 0], [w, 0], [w, h], [w * 0.8, h + top * 0.42], [w * 0.36, h + top * 0.7], [0, h + top], [-w * 0.36, h + top * 0.7], [-w * 0.8, h + top * 0.42], [-w, h]]; const G = ['#d9921c', 0.8, 0.26, 0.08]; return join(plate(arch(1.6, 4.6, 1.5), 0.3, 0.05, G, [arch(1.36, 4.5, 1.25).map(([x, y]) => [x, y + 0.28])]), plate([[-1.4, 1.35], [1.4, 1.35], [1.4, 1.5], [-1.4, 1.5]], 0.2, 0.03, G), ...[-1, 1].map((s) => turn([[0, 5.5], [0.07, 5.2], [0.17, 5.02], [0.08, 4.86], [0.14, 4.7], [0.14, 0], [0, 0]], 8, ['#7d0f4c', 0.3, 0.25]).translate(s * 1.62, 0, 0)), turn([[0, 6.75], [0.08, 6.4], [0.2, 6.22], [0.07, 6.04], [0, 6]], 8, G)); },
  pane: () => plate([[-1.38, 0.26], [1.38, 0.26], [1.38, 4.75], [1.1, 5.3], [0.5, 5.62], [0, 5.98], [-0.5, 5.62], [-1.1, 5.3], [-1.38, 4.75]], 0.05, 0, ['#ffffff', 0, 0.1, 0, 8]),
  // 14 time: a sand-glass, its bulbs, a great clock, its hands, a wheel
  glass: () => join(...[0, 1].map((f) => { const t = [turn([[0, 0], [1.02, 0], [1.1, 0.05], [1.1, 0.13], [0.98, 0.2], [0.9, 0.3], [0, 0.3]], 12, BRASS), hoop(0.9, 1.0, 0.07, 28, BLUE).translate(0, 0.28, 0)]; return f ? t.map((q) => q.rotateX(Math.PI).translate(0, 4, 0)) : t; }).flat(), ringOf(4, (i, a) => turn([[0.07, 0.2], [0.12, 0.42], [0.06, 0.6], [0.05, 1.7], [0.1, 1.9], [0.12, 2], [0.1, 2.1], [0.05, 2.3], [0.06, 3.4], [0.12, 3.58], [0.07, 3.8]], 8, ['#d9a544', 0.85, 0.22]).translate(Math.sin(a + 0.785) * 0.88, 0, Math.cos(a + 0.785) * 0.88)), hoop(0.1, 0.2, 0.14, 14, BLUE).translate(0, 2, 0),
    turn([[0, 1.32], [0.3, 1.1], [0.56, 0.86], [0.64, 0.6], [0.5, 0.36], [0, 0.32]], 20, ['#e88a14', 0.1, 0.8, 0.3]), turn([[0, 2.05], [0.14, 2.2], [0.4, 2.52], [0.5, 2.72], [0.3, 2.66], [0, 2.56]], 20, ['#e88a14', 0.1, 0.8, 0.3]), turn([[0.022, 1.2], [0.022, 2.1]], 6, ['#ffb84a', 0, 0.6, 0.8, 3])),
  bulb: () => part(new THREE.LatheGeometry([[0.4, 0.3], [0.62, 0.45], [0.72, 0.75], [0.66, 1.15], [0.42, 1.6], [0.12, 1.92], [0.09, 2], [0.12, 2.08], [0.42, 2.4], [0.66, 2.85], [0.72, 3.25], [0.62, 3.55], [0.4, 3.7]].map(([x, y]) => new THREE.Vector2(x, y)), 24), ['#7fb4e8', 0, 0.06, 0.2, 4]),
  clock: () => { const teeth = []; for (let i = 0; i < 30; i++) for (const [d, r] of [[0, 1], [0.12, 1.085], [0.42, 1.085], [0.54, 1]]) { const a = (i + d) / 30 * TAU; teeth.push([Math.cos(a) * r, Math.sin(a) * r]); } return join(plate(teeth, 0.09, 0.012, BRASS, [circle(40, 0.9)]), plate(circle(48, 0.92), 0.07, 0.008, IVORY, [circle(40, 0.64)]), hoop(0.6, 0.655, 0.12, 48, ['#d9a544', 0.85, 0.22]).rotateX(Math.PI / 2),
    ringOf(12, (i, a) => (i % 3 ? [0] : [-0.045, 0.045]).map((x) => plate([[x - 0.017, 0.69], [x + 0.017, 0.69], [x + 0.022, 0.87], [x - 0.022, 0.87]], 0.12, 0.006, BLUE).rotateZ(a))), ringOf(6, (i, a) => plate([[-0.022, 0.1], [0.022, 0.1], [0.05, 0.36], [0.012, 0.62], [-0.012, 0.62], [-0.05, 0.36]], 0.05, 0.008, BRASS).rotateZ(a + 0.26)), hoop(0.06, 0.14, 0.13, 20, BRASS).rotateX(Math.PI / 2)); },
  hand: () => join(plate([[-0.03, -0.18], [0.03, -0.18], [0.022, 0.28], [0.085, 0.4], [0.03, 0.5], [0, 0.88], [-0.03, 0.5], [-0.085, 0.4], [-0.022, 0.28]], 0.035, 0.006, BLUE), turn([[0, -0.05], [0.055, -0.04], [0.055, 0.03], [0, 0.05]], 14, ['#d9a544', 0.85, 0.22]).rotateX(Math.PI / 2)),
  wheel: () => { const teeth = []; for (let i = 0; i < 14; i++) for (const [d, r] of [[0, 0.82], [0.12, 1], [0.42, 1], [0.54, 0.82]]) { const a = (i + d) / 14 * TAU; teeth.push([Math.cos(a) * r, Math.sin(a) * r]); } return join(plate(teeth, 0.2, 0.03, BRASS, [0, 1, 2, 3].map((q) => circle(8, 0.2, 0).map(([x, y]) => [x + Math.cos(q * 1.571) * 0.42, y + Math.sin(q * 1.571) * 0.42]))), hoop(0.06, 0.17, 0.34, 14, BLUE).rotateX(Math.PI / 2)); },
  // 15 tech: a drop hammer, a slab it threw, a rail gun and the gates it blows open
  hammer: () => join(plate([[-0.7, -1], [0.7, -1], [1, -0.7], [1, 0.7], [0.7, 1], [-0.7, 1], [-1, 0.7], [-1, -0.7]], 1.1, 0.07, GUN).rotateX(Math.PI / 2).translate(0, 0.75, 0), plate([[-0.66, -0.94], [0.66, -0.94], [0.94, -0.66], [0.94, 0.66], [0.66, 0.94], [-0.66, 0.94], [-0.94, 0.66], [-0.94, -0.66]], 0.24, 0.04, ['#ff7a1e', 0, 0.5, 1.2, 3]).rotateX(Math.PI / 2).translate(0, 0.12, 0), plate([[-0.72, -1.02], [0.72, -1.02], [1.02, -0.72], [1.02, 0.72], [0.72, 1.02], [-0.72, 1.02], [-1.02, 0.72], [-1.02, -0.72]], 0.2, 0.03, ORANGE).rotateX(Math.PI / 2).translate(0, 1.08, 0),
    ringOf(8, (i, a) => plate([[-0.09, 0.42], [0.09, 0.42], [0.2, 0.92], [0.02, 0.92]], 0.07, 0.01, i % 2 ? ORANGE : ['#101216', 0.4, 0.5]).translate(0, 0, 0.99).rotateY(a)), turn([[0.86, 1.28], [0.8, 1.5], [0.56, 1.72], [0.5, 2.0], [0.36, 2.06], [0.34, 9]], 16, GUN), ...[2.5, 3.6, 4.7, 5.8].map((y) => hoop(0.3, 0.46, 0.18, 16, ORANGE).translate(0, y, 0)), ringOf(3, (i, a) => [turn([[0.09, 1.2], [0.09, 3.6], [0.13, 3.62], [0.13, 9]], 8, SILVER).translate(Math.sin(a) * 0.64, 0, Math.cos(a) * 0.64)])),
  slab: (kit) => tagged(kit.geo.slab, ['#3d3a3c', 0.05, 0.85, 0.5, 6]),
  cannon: () => join(...[-1, 1].flatMap((s) => [plate([[-0.3, 0], [0.34, 0.6], [0.34, 7.6], [0.12, 8.6], [-0.3, 8.6]].map(([y, z]) => [z, y]), 0.42, 0.07, GUN).rotateY(-Math.PI / 2).translate(s * 0.72, 0, 0), plate([[0.7, -0.5], [2.5, -0.62], [2.8, 0.02], [2.5, 0.62], [0.9, 0.62], [0.4, 0.1]], 0.2, 0.05, WHITE).rotateY(-Math.PI / 2).translate(s * 1.02, 0.04, 0), plate([[3.2, -0.44], [5.4, -0.44], [5.8, 0], [5.4, 0.46], [3.4, 0.46], [3.0, 0]], 0.18, 0.05, WHITE).rotateY(-Math.PI / 2).translate(s * 1.0, 0.04, 0), plate([[0.6, -0.05], [7.9, -0.05], [7.9, 0.05], [0.6, 0.05]], 0.06, 0, CYAN).rotateY(-Math.PI / 2).translate(s * 0.49, 0.1, 0)]), ...[0, 1, 2, 3, 4, 5].map((i) => hoop(0.98, 1.2, 0.34, 24, ['#22e4ee', 0, 0.3, (i + 0.5) / 6, 5]).rotateX(Math.PI / 2).translate(0, 0, 1.2 + i * 1.18)), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [-1, 1].map((q) => hoop(0.94, 1.3, 0.1, 18, GUN).rotateX(Math.PI / 2).translate(0, 0, 1.2 + i * 1.18 + q * 0.26))),
    turn([[0, -1.3], [0.5, -1.3], [0.8, -1.05], [0.95, -0.5], [0.95, 0.35], [0.7, 0.6], [0, 0.6]], 18, GUN).rotateX(Math.PI / 2), hoop(0.7, 1.12, 0.26, 18, ORANGE).rotateX(Math.PI / 2).translate(0, 0, -0.2), plate([[-1.2, 0.8], [0.4, 0.8], [0.9, 1.5], [0.2, 1.9], [-0.9, 1.75]], 0.24, 0.05, WHITE).rotateY(-Math.PI / 2)),
  bolt: () => join(turn([[0, 0], [0.5, 0.004], [0.62, 0.03], [0.5, 0.08], [0.46, 0.9], [0.3, 0.965], [0, 1]], 12, CYAN).rotateX(Math.PI / 2), ringOf(3, (i, a) => plate([[0.42, 0.01], [1.15, 0], [0.86, 0.1], [0.74, 0.86], [0.42, 0.95]], 0.16, 0, ['#063a52', 0.3, 0.3, 0.2]).rotateY(-Math.PI / 2).rotateZ(a)), ...[0.16, 0.36, 0.56, 0.76].map((z) => turn([[0.5, -0.006], [1.0, -0.003], [1.0, 0.003], [0.5, 0.006], [0.5, -0.006]], 14, WHITE).rotateX(Math.PI / 2).translate(0, 0, z))),
  gate: () => join(hoop(0.86, 1.02, 0.3, 40, GUN).rotateX(Math.PI / 2), hoop(0.82, 0.87, 0.16, 40, CYAN).rotateX(Math.PI / 2), ringOf(6, (i, a) => plate([[-0.16, 0.98], [0.16, 0.98], [0.1, 1.2], [-0.1, 1.2]], 0.36, 0.04, i % 2 ? WHITE : GUN).rotateZ(a))),
};
function mask(joy) { const g = new THREE.PlaneGeometry(1.06, 2.1, 12, 14); push(g, (v) => { v.z = 0.3 - v.x * v.x * 1.15 - v.y * v.y * 0.14 + 0.2 * Math.exp(-(v.x * v.x * 90 + (v.y - 0.02) ** 2 * 14)); }); return part(g, ['#b80f5a', 0.05, 0.3, joy, 7]); }

// ---- ground: a polar sheet laid over the terrain, dark in the body so that it is a hole in the snow and not a tint on it
const MARK_F = /* glsl */`uniform float uTime,uGrow,uFade,uA,uB,uSeed,uR;uniform int uKind;varying vec2 vP;
${NOISE}
void main(){ float r=length(vP), a=atan(vP.y,vP.x); if(r>1.) discard; vec2 q=vP/max(r,1e-4), m=vP*uR; float t=uTime, sh=uKind==1?fN(vec3(q*3.4,uSeed))*.32+pow(fN(vec3(q*9.,uSeed+4.)),2.)*.2:uKind==2?fN(vec3(q*2.2,uSeed))*.3+pow(fN(vec3(q*7.,uSeed+2.)),3.)*.35:uKind==3||uKind==4?.02:fN(vec3(q*6.,uSeed))*.13;
  float rim=min(.98-sh,uGrow), d=rim-r, body=smoothstep(0.,uKind==3||uKind==4?.012:.03,d); vec3 c=vec3(0.); float al=.93;
  if(uKind==0){ float w=a*2.+5.5*log(r+.05)+t*2.6; float arm=pow(.5+.5*sin(w),3.)*smoothstep(.95,.2,r), fil=fN(vec3(q*4.+w*.12,r*9.)); c=fSky(vec3(m*.13,2.+uSeed),t)*1.1+uA*(vec3(1.35,.62,.12)*arm*(.35+fil)+vec3(.35,.2,.95)*pow(.5+.5*sin(w+1.8),4.)*.5); c+=vec3(1.5,.7,.16)*(1.-smoothstep(.0,.022,abs(d-.02))); }
  else if(uKind==1){ float s=fB(vec3(m*.45+q*sin(t*.4+r*5.)*.5,t*.12)), v=1.-smoothstep(.0,.02,abs(s-.5)); c=vec3(.006,.006,.009)+vec3(.5,.53,.62)*v*.42*(1.-r*.6)+vec3(.12,.12,.15)*(1.-smoothstep(.0,.03,d)); if(uA>.5){ float g=max(1.-smoothstep(.0,.012,abs(r-.62)),max(1.-smoothstep(.0,.008,abs(r-.55)),smoothstep(.485,.49,abs(fract(a*9./6.2832)-.5))*step(.62,r)*step(r,.8))); c+=vec3(.6,.63,.7)*g; } al=.96; }
  else if(uKind==2){ vec2 e=vec2(.05,0.); float h=fB(vec3(m*.7,t*.1)); vec2 g=vec2(fB(vec3((m+e.xy*4.)*.7,t*.1))-h,fB(vec3((m+e.yx*4.)*.7,t*.1))-h)*9.; float gl=pow(max(0.,1.-length(g-vec2(.45,.3))),6.), v=1.-smoothstep(.0,.035,abs(fB(vec3(q*2.6+m*.25,uSeed))-.5)); float beat=1.-smoothstep(.0,.09,abs(r-uB)); c=mix(vec3(.075,.001,.005),vec3(.24,.004,.014),h)+vec3(.95,.03,.05)*v*(.16+beat*1.1)+vec3(1.,.55,.5)*gl*.55+vec3(.9,.03,.05)*beat*.35; al=.95; }
  else if(uKind==3){ vec2 h=vec2(m.x+m.y*.58,m.x-m.y*.58)*.62, i=floor(h), f=abs(fract(h)-.5); float ck=mod(i.x+i.y,2.), ln=smoothstep(.455,.48,max(f.x,f.y)); vec3 A=vec3(.4,.008,.16), B=vec3(.0,.13,.15); c=mix(A,B,ck)*(.7+.6*fB(vec3(m,1.))); c=mix(c,vec3(.72,.4,.07),max(ln*.9,max(1.-smoothstep(.02,.028,abs(r-.93)),1.-smoothstep(.006,.012,abs(r-.86))))); c*=.75+.55*(1.-smoothstep(.0,.5,abs(r-uB))); }
  else if(uKind==4){ float h=a*12./6.2832, mn=a*60./6.2832, nu=step(abs(fract(h+.5)-.5),mod(floor(h+.5),3.)==0.?.12:.05)*step(.7,r)*step(r,.86), tk=step(abs(fract(mn+.5)-.5),.1)*step(.885,r)*step(r,.93), sw=mod(uB-a,6.2832)/6.2832; c=mix(vec3(.004,.02,.1),vec3(.01,.05,.2),fB(vec3(m*.6,2.))); c=mix(c,vec3(.78,.68,.48),max(nu,tk)); c=mix(c,vec3(.6,.32,.06),max(step(.945,r),max(step(abs(r-.66),.012),step(abs(r-.3),.008)))); c+=vec3(.95,.5,.1)*pow(1.-sw,9.)*step(r,.66)*.85; }
  else if(uKind==5){ float ray=smoothstep(.40,.5,abs(fract(a*uB/6.2832)-.5)), f=fB(vec3(m*.55,uSeed)), v=1.-smoothstep(.0,.022,abs(f-.5)); c=mix(vec3(.09,.03,.008),vec3(.2,.075,.014),f); c+=vec3(1.5,.86,.22)*v*(1.1-r)+vec3(.62,.32,.05)*ray*step(.18,r)*(1.-r*.4)+vec3(1.3,.7,.15)*(1.-smoothstep(.0,.02,abs(d-.02))); float s=uA-abs(atan(vP.x,vP.y)); body*=smoothstep(0.,.05,s); c+=vec3(1.6,.95,.3)*(1.-smoothstep(.0,.05,s))*step(s,.05); }
  else { float f=fB(vec3(m*.8,uSeed)), v=1.-smoothstep(.0,.045,abs(f-.5)); vec3 hot=mix(vec3(1.9,.55,.06),vec3(.1,1.3,1.5),uB); c=mix(vec3(.018,.018,.022),vec3(.07,.068,.075),fB(vec3(m*2.,4.)))+hot*v*uA*(1.15-r)+hot*.5*uA*(1.-smoothstep(.0,.35,r))*f; }
  gl_FragColor=vec4(min(c,vec3(1.95)),al*body*uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const MARK_V = 'attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const MARKS = { cosmic: 0, shadow: 1, blood: 2, arcane: 3, time: 4, light: 5, tech: 6 };

// ---- sky: a shell round the fight, painted on its inside
const SKY_V = 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SKY_F = /* glsl */`uniform float uTime,uFade,uGrow;uniform int uKind;varying vec3 vD;
${NOISE}
void main(){ vec3 d=normalize(vD), c; float al=.93, y=d.y, open=smoothstep(uGrow*1.5-.35,uGrow*1.5-.1,y+.3*fB(d*3.)); if(uKind>0) open=1.-smoothstep(uGrow*1.4-.25,uGrow*1.4,y+.22*fB(d*3.4+vec3(0.,uTime*.2,0.))); else open=1.-open;
  if(uKind==0) c=fSky(d*1.5,uTime)+vec3(.2,.07,.3)*pow(1.-clamp(y,0.,1.),7.)*.6;
  else if(uKind==1){ float n=fB(vec3(d.xz*3./(.3+abs(y)),uTime*.12)); c=mix(vec3(.012,.012,.017),vec3(.1,.105,.125),smoothstep(.35,.8,n)); al=.9; }
  else if(uKind==2){ float n=fB(vec3(d.x*3.,y*5.-uTime*.12,d.z*3.)); c=mix(vec3(.05,.002,.008),vec3(.36,.012,.02),smoothstep(.3,.8,n)*(1.-y*.7)); al=.86; }
  else if(uKind==4){ float r=length(d.xz/(.55+max(y,0.))), a=atan(d.z,d.x)+uTime*.05, w=smoothstep(.93,.97,abs(fract(r*3.)-.5)*2.), k=smoothstep(.9,.95,abs(fract(a*60./6.2832)-.5)*2.)*step(.5,fract(r*3.)); c=mix(vec3(.5,.33,.16),vec3(.16,.09,.045),clamp(y*1.3+.3*fB(d*5.)-.1,0.,1.))*(1.-.45*max(w,k)); }
  else if(uKind==5){ float n=fB(vec3(d.x*4.,y*4.-uTime*.25,d.z*4.)); c=mix(vec3(.016,.017,.021),vec3(.085,.08,.085),n)+vec3(1.1,.32,.03)*pow(clamp(1.-y*2.4,0.,1.),3.)*smoothstep(.3,.75,n); }
  else if(uKind==6){ vec2 q=vec2(atan(d.z,d.x)*24./6.2832,y*9.), f=abs(fract(q)-.5); float ln=smoothstep(.47,.49,max(f.x,f.y)), sweep=pow(fract(y*.8-uTime*.35),8.); c=mix(vec3(.02,.07,.09),vec3(.004,.014,.024),y)+vec3(.05,.62,.68)*ln*(.3+sweep); }
  else if(uKind==7){ float a=atan(d.z,d.x), fold=.5+.5*sin(a*46.+1.6*sin(a*13.)+y*2.); c=mix(vec3(.035,.002,.02),vec3(.2,.01,.075),fold*fold)*(1.1-.6*y); float hem=smoothstep(.52,.54,y+.05*abs(sin(a*7.))); c=mix(c,mix(vec3(.5,.26,.05),vec3(.012,.03,.035),smoothstep(.0,.06,y+.05*abs(sin(a*7.))-.54)),hem); }
  else c=mix(vec3(1.15,.46,.09),vec3(.05,.045,.16),smoothstep(-.02,.42,y+.08*fB(d*6.)))*.8, al=.9;
  gl_FragColor=vec4(c,al*uFade*open*smoothstep(-.16,-.02,y));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SKIES = { night: 0, ink: 1, blood: 2, dusk: 3, sepia: 4, forge: 5, grid: 6, curtain: 7 };

// ---- the hole: a body of nothing, the light bent round it, and what is falling in, one draw
const HOLE_V = /* glsl */`attribute float aPart;uniform float uTime;varying vec3 vQ,vN2;varying float vPart;
void main(){ vQ=position; vPart=aPart; vec4 v; if(aPart>1.5){ float s=length(modelMatrix[0].xyz); v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xyz+=vec3(position.xy,0.)*s; } else v=modelViewMatrix*vec4(position,1.); vN2=normalize(normalMatrix*normal); gl_Position=projectionMatrix*v; }`;
const HOLE_F = /* glsl */`uniform float uTime,uFade,uHeat;varying vec3 vQ,vN2;varying float vPart;
${NOISE}
void main(){ vec3 c; if(vPart<.5) c=vec3(.0008,.0004,.002)+vec3(.24,.1,.7)*pow(1.-abs(vN2.z),7.);
  else { float r=vPart<1.5?length(vQ.xz):length(vQ.xy), a=vPart<1.5?atan(vQ.z,vQ.x):atan(vQ.y,vQ.x), u=vPart<1.5?(r-1.32)/1.55:(r-1.02)/.24; vec2 q=vec2(cos(a+uTime*(vPart<1.5?2.4/r:1.)),sin(a+uTime*(vPart<1.5?2.4/r:1.)));
    float band=fN(vec3(q*1.6,r*11.))*.6+fN(vec3(q*3.4,r*24.))*.4, gap=smoothstep(.0,.05,abs(u-.56)-.028); if(vPart<1.5&&band*gap<.2+.62*smoothstep(.62,1.,u)) discard; if(vPart>1.5&&band<smoothstep(.45,1.,u)*.8) discard;
    vec3 hot=mix(vec3(1.95,1.62,1.05),vec3(1.7,.66,.1),smoothstep(.0,.3,u)); hot=mix(hot,vec3(.5,.13,.5),smoothstep(.35,.75,u)); hot=mix(hot,vec3(.12,.06,.42),smoothstep(.75,1.,u)); c=hot*(.45+.85*band)*uHeat; if(vPart>1.5) c=mix(vec3(1.9,1.55,.95),vec3(1.5,.5,.08),u)*uHeat; }
  if(fH(floor(vQ*26.))>uFade) discard; gl_FragColor=vec4(min(c,vec3(1.95)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const pose = new THREE.Object3D(); pose.rotation.order = 'YXZ';
/** The forms of one kit. */
export function formsB(kit) {
  if (kit.geo.formsB) return kit.geo.formsB;
  const geos = new Map(), mats = [], low = kit.tier.detail === 0;
  const geometry = (name, make) => { let g = geos.get(name); if (!g) geos.set(name, (g = make())); return g; };
  const layer = (mesh, u, tris, o) => { mats.push(mesh.material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = o.order ?? 0; return { mesh, u, tris, points: 0, lit: !!o.lit, ...o.extra }; };
  const shader = (vs, fs, u, o) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, ...o });
  const F = {
    form(name, count = 0, { edge: rim = [1.2, 0.6, 0.15], glass = false, brief = false } = {}) {
      const g = geometry(name, () => MAKE[name](kit)), [m, u] = finish(name === 'joy' || name === 'woe' ? 2 : 0, glass, rim), tri = g.attributes.position.count / 3;
      m.userData.fightBrief = brief; if (!count) return layer(new THREE.Mesh(g, m), u, tri, { lit: true, order: glass ? 5 : 0 });
      const mesh = new THREE.InstancedMesh(g, m, count), l = layer(mesh, u, tri * count, { lit: true, order: glass ? 5 : 0 });
      l.place = (i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => { pose.position.set(x, y, z); pose.rotation.set(rx, ry, rz); pose.scale.set(sx, sy, sz); pose.updateMatrix(); mesh.setMatrixAt(i, pose.matrix); mesh.instanceMatrix.needsUpdate = true; };
      l.clear = () => { for (let i = 0; i < count; i++) l.place(i, 0, -90, 0, 0, 0.001); }; l.clear(); return l;
    },
    /** lay(show, x, z, r, yaw, long): put it on the terrain, `long` times as far along yaw as across. */
    mark(kind) {
      const R = low ? 7 : 12, A = low ? 28 : 48, ap = [0, 0], idx = []; for (let i = 1; i <= R; i++) for (let j = 0; j < A; j++) { const a = j / A * TAU, r = i / R; ap.push(Math.cos(a) * r * 1.01, Math.sin(a) * r * 1.01); const n = (j + 1) % A; if (i === 1) idx.push(0, 1 + n, 1 + j); else { const p = 1 + (i - 2) * A, q = 1 + (i - 1) * A; idx.push(p + j, p + n, q + j, p + n, q + n, q + j); } }
      const g = new THREE.BufferGeometry(), pos = new Float32Array(ap.length / 2 * 3), at = new THREE.BufferAttribute(pos, 3); g.setAttribute('position', at); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1e4); geos.set(g, g);
      const u = { uTime: { value: 0 }, uGrow: { value: 1 }, uFade: { value: 1 }, uA: { value: 0 }, uB: { value: -1 }, uSeed: { value: 1 }, uR: { value: 8 }, uKind: { value: MARKS[kind] } };
      const l = layer(new THREE.Mesh(g, shader(MARK_V, MARK_F, u, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 })), u, idx.length / 3, { order: 1 }); l.mesh.material.userData.fightGround = true;
      l.lay = (s, x, z, r, yaw = 0, long = 1) => { const y0 = s.ground(x, z), c = Math.cos(yaw), n = Math.sin(yaw); for (let i = 0; i < pos.length / 3; i++) { const px = ap[i * 2] * r, pz = ap[i * 2 + 1] * r * long, wx = px * c + pz * n, wz = -px * n + pz * c; pos[i * 3] = wx; pos[i * 3 + 1] = s.ground(x + wx, z + wz) - y0 + 0.05 + 0.05 * long; pos[i * 3 + 2] = wz; } at.needsUpdate = true; u.uR.value = r; u.uSeed.value = Math.abs(x * 0.7 + z * 0.3) % 7; l.mesh.visible = true; l.used = true; l.leaving = false; l.gen = (l.gen ?? 0) + 1; l.mesh.position.set(x, y0, z); u.uFade.value = 1; return l; };
      return l;
    },
    sky(kind) { const g = geometry('sky', () => new THREE.SphereGeometry(30, 28, 12, 0, TAU, 0, Math.PI * 0.56)), u = { uTime: { value: 0 }, uGrow: { value: 1 }, uFade: { value: 1 }, uKind: { value: SKIES[kind] } }; return layer(new THREE.Mesh(g, shader(SKY_V, SKY_F, u, { transparent: true, depthWrite: false, side: THREE.BackSide })), u, g.index.count / 3, { order: -1 }); },
    hole() {
      const g = geometry('hole', () => { const tag = (q, n) => { const o = q.toNonIndexed(); o.deleteAttribute('uv'); o.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(o.attributes.position.count).fill(n), 1)); q.dispose(); return o; }; return mergeGeometries([tag(new THREE.SphereGeometry(1, 32, 20), 0), tag(new THREE.RingGeometry(1.32, 2.87, 72, 1).rotateX(-Math.PI / 2), 1), tag(new THREE.RingGeometry(1.02, 1.26, 56, 1), 2)]); });
      const u = { uTime: { value: 0 }, uFade: { value: 1 }, uHeat: { value: 1 } }; return layer(new THREE.Mesh(g, shader(HOLE_V, HOLE_F, u, { side: THREE.DoubleSide })), u, g.attributes.position.count / 3, {});
    },
    dispose() { for (const g of geos.values()) g.dispose(); for (const m of mats) m.dispose(); geos.clear(); mats.length = 0; },
  };
  return (kit.geo.formsB = F);
}

// ---- moves the shows share
/** The air closes in over d seconds and opens again when `hold` is up (< 0: until told, thinning after the first second so the country beyond can be read). */
export function hush(s, l, x, z, { d = 0.3, hold = -1, open = 0.8 } = {}) { if (!l) return; s.at(l, x, z, -1); s.go(l.u.uGrow, 1, d, 0, 'out', 0.25); if (hold >= 0) s.out(l, open, d + hold); else s.go(l.u.uFade, 0.66, 1.2, d + 0.7, 'io', 1); }
/** A mark spreads from the middle; one already lying there widens from the size it has. */
export function spread(s, l, x, z, r, d = 0.3, yaw = 0, long = 1, delay = 0) { if (!l) return; if (delay > 0) return s.wait(delay, () => spread(s, l, x, z, r, d, yaw, long)); const p = l.mesh.position, from = l.mesh.visible && !l.leaving && Math.hypot(p.x - x, p.z - z) < r * 0.6 ? Math.min(1, l.u.uR.value * l.u.uGrow.value / r) : 0.05; l.lay(s, x, z, r, yaw, long); s.drop(l.u.uFade); s.drop(l.u.uGrow); s.go(l.u.uGrow, 1, d, 0, 'out', from); }
/** A solid takes shape out of nothing. */
export function form(s, l, d = 0.16, delay = 0) { l.mesh.visible = true; l.used = true; l.leaving = false; l.gen = (l.gen ?? 0) + 1; s.go(l.u.uFade, 1, d, delay, 'lin', 0); }
/** The way the caster faces, from the event or where they stand to what they aim at. */
export function facing(s, e, out) { const c = s.where(null, s.v) ? s.v : e; out.x = c.x; out.z = c.z; out.dx = e.dx ?? 0; out.dz = e.dz ?? 1; const l = Math.hypot(out.dx, out.dz); if (l < 0.1) { out.dx = 0; out.dz = 1; } else { out.dx /= l; out.dz /= l; } out.yaw = Math.atan2(out.dx, out.dz); return out; }
/** Throw n instances out of (x, z) on arcs; they land in a ragged ring and lie there. */
export function fling(s, l, n, x, z, { r = 5, up = 5, size = 0.8, d = 0.7, sink = 0.3, flat = 1, spin = 5 } = {}) {
  s.at(l, x, z); l.u.uFade.value = 1; const y0 = s.ground(x, z);
  s.run((v) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, far = (r * (0.55 + 0.45 * hash(i * 3.1)) + 0.6) * v, w = size * (0.6 + 0.7 * hash(i * 7.3)), X = Math.sin(a) * far, Z = Math.cos(a) * far, g = v > 0.98 ? s.ground(x + X, z + Z) - y0 : 0; l.place(i, X, g - w * sink + up * (0.6 + 0.6 * hash(i * 5.7)) * 4 * v * (1 - v), Z, a + v * spin, w, w * flat, w, v * spin * (0.6 + hash(i)), 0.5 * (hash(i * 9.1) - 0.5)); } }, 0.02, 1, d, 0, 'lin');
}
