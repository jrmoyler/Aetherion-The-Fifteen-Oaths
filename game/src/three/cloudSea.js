// The sea of clouds. From the high ground of the alpine, glacial and cliff realms, and under the wing above it, the
// lowland is gone: one unbroken floor of cloud to the horizon, with the peaks that are taller than it standing through.
//
// It is one sheet, not a flock of clouds: a grid round the eye, pushed up into billows by a baked field of them, lit from
// the side by the sun or moon that is there, with the long shadow each billow throws on the next. It thins where the land
// comes near its top, so a slope sinks into it instead of being cut off, and it stands back from whoever walks above it.
//
// From below there is no sheet at all: nobody in a valley loses ground, sky or foe to it. Going through is a breath of
// white, and the sheet is put up, or taken down, behind that.
import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, RedFormat, RepeatWrapping, ShaderMaterial, Sphere, Vector2, Vector3, Vector4 } from 'three';
import { heightAt } from '../../../shared/terrain.js';
import { AIR_PARS, AIR_UNIFORMS } from './aerial.js';

/** Height of the cloud tops, and how deep the hollows between them go. Metres. */
export const DECK = 130, SWELL = 58;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * How closed the sheet is. It fills the valleys by night, lies thick under a low sun, and burns off toward noon, when
 * the lowland may be looked at. A wet front closes it at any hour. `high`: the sun's height as a share of its noon.
 */
export const seaCover = (high, wet = 0) => Math.max(1 - smooth(.56, .84, high), smooth(.3, .6, wet));

/** The white of going through it: a second from first wisp to last for a flier, a thin breath for somebody on foot. */
export function whiteOf(t, { flying = true, still = false } = {}) {
  const rise = still ? .5 : .2, hold = still ? .3 : .35, fall = still ? 1 : .55;
  return (flying ? 1 : .45) * (still ? .6 : 1) * (t < 0 ? 0 : t < rise ? smooth(0, rise, t) : 1 - smooth(rise + hold, rise + hold + fall, t));
}

// ---------- the billows: tileable, r height, gb slope. Round heaps of uneven size that lean into one another with sharp
// seams between; smaller heaps sit on the big ones, most on their crowns, as on the top of a real one.
const N = 256;
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Height of the tallest heap here, 0..1, `n` heaps across the tile. */
function heap(u, v, n, s) {
  const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let top = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = ((xi + i) % n + n) % n, cy = ((yi + j) % n + n) % n, a = xi + i + .15 + .7 * hash(cx, cy, s) - x, b = yi + j + .15 + .7 * hash(cx, cy, s + 7) - y, size = hash(cx, cy, s + 13), wide = .7 + .35 * size;
    top += (Math.max(0, 1 - (a * a + b * b) / (wide * wide)) ** .72 * (.55 + .45 * size)) ** 9;
  }
  return Math.min(1, top ** (1 / 9)); // nearly the tallest: vapour has no edge where two heaps meet
}
export function billowAt(u, v) {
  // Bent a little, or the seams would be straight lines; but hardly, for a sheared heap is a streak.
  const a = 6.283185307, x = u + .009 * Math.sin(a * (v * 4 + .3)), y = v + .009 * Math.sin(a * (u * 3 + .7)); u = x; v = y;
  let h = .68 * heap(u, v, 5, 1); const on = () => .35 + .65 * Math.min(1, h / .6);
  h += .21 * heap(u, v, 12, 2) * on(); h += .08 * heap(u, v, 27, 3) * on(); h += .03 * heap(u, v, 58, 4) * on(); return clamp(h);
}
function* paintBillows() {
  const field = new Float32Array(N * N), data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) field[y * N + x] = billowAt(x / N, y / N); if (y % 4 === 3) yield; }
  let low = 1, high = 0; for (const h of field) { low = Math.min(low, h); high = Math.max(high, h); }
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - low) / (high - low);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (i, j) => field[((y + j + N) % N) * N + (x + i + N) % N], i = (y * N + x) * 4;
    data[i] = 255 * field[y * N + x]; data[i + 1] = clamp(127.5 + (at(1, 0) - at(-1, 0)) * 640, 0, 255); data[i + 2] = clamp(127.5 + (at(0, 1) - at(0, -1)) * 640, 0, 255); data[i + 3] = 255;
  }
  const t = new DataTexture(data, N, N); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Slope stored per texel: 1/640 of the height range over two texels. */
const SLOPE = N / (2 * 640 / 127.5);

// ---------- the land under it, coarse, round whoever looks: where the sheet has to thin
const SPAN = 2880, CELLS = 144;
function* surveyLand(cx, cz) {
  const data = new Uint16Array(CELLS * CELLS), step = SPAN / CELLS;
  for (let j = 0; j < CELLS; j++) { for (let i = 0; i < CELLS; i++) data[j * CELLS + i] = DataUtils.toHalfFloat(heightAt(cx + (i + .5 - CELLS / 2) * step, cz + (j + .5 - CELLS / 2) * step)); yield; }
  const t = new DataTexture(data, CELLS, CELLS, RedFormat, HalfFloatType); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
}

/** Rings round the eye, each a little wider than the last, so that billows are as fine near by as they need to be. */
export function seaGrid(low) {
  const around = low ? 72 : 200, rings = low ? 48 : 128, reach = 3900, first = 2.5, grow = Math.pow(reach / first, 1 / (rings - 1));
  const at = new Float32Array((rings * around + 1) * 3), index = []; let r = first;
  for (let k = 0; k < rings; k++, r *= grow) for (let i = 0; i < around; i++) { const a = (i + (k % 2) * .5) / around * Math.PI * 2, o = (1 + k * around + i) * 3; at[o] = Math.cos(a) * r; at[o + 2] = Math.sin(a) * r; }
  for (let i = 0; i < around; i++) index.push(0, 1 + (i + 1) % around, 1 + i);
  for (let k = 0; k < rings - 1; k++) for (let i = 0; i < around; i++) { const a = 1 + k * around + i, b = 1 + k * around + (i + 1) % around, c = a + around, d = b + around; if (k % 2) index.push(a, b, d, a, d, c); else index.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(at, 3)); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(), 1e5); return g;
}

/** How much of the height each of the three sizes has: heaps of 200, 75 and 26 m, with theirs on them. */
const PART = [.56, .31, .13];
const FIELD = /* glsl */`
  uniform sampler2D uBillow; uniform vec2 uDrift;
  const vec3 TILE = vec3(1. / 1010., 1. / 370., 1. / 131.);
  vec2 P1(vec2 p) { return (p + uDrift) * TILE.x; }
  vec2 P2(vec2 p) { return (mat2(.8, .6, -.6, .8) * p + uDrift * 1.3) * TILE.y; }
  vec2 P3(vec2 p) { return (mat2(.28, -.96, .96, .28) * p + uDrift * 1.9) * TILE.z; }
`;
const VERTEX = /* glsl */`
  ${FIELD}
  varying vec3 vAt; varying float vRise;
  void main() {
    vec3 w = vec3(position.x + cameraPosition.x, ${DECK.toFixed(1)}, position.z + cameraPosition.z);
    // Read the field as coarsely as the grid is here, or it would shimmer between the vertices.
    float cell = max(length(position.xz) * .05, 1.5), a = textureLod(uBillow, P1(w.xz), log2(cell * ${(N / 1010).toFixed(4)})).r, b = textureLod(uBillow, P2(w.xz), log2(cell * ${(N / 370).toFixed(4)})).r, c = textureLod(uBillow, P3(w.xz), log2(cell * ${(N / 131).toFixed(4)})).r;
    vRise = a * ${PART[0]} + b * ${PART[1]} + c * ${PART[2]}; w.y -= (1. - vRise) * ${SWELL.toFixed(1)};
    vAt = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }`;
const FRAGMENT = /* glsl */`
  ${FIELD} ${AIR_PARS}
  uniform sampler2D uLand; uniform vec2 uLandAt; uniform vec4 uWalker; uniform vec3 uSun, uTop, uShade, uGlow, fogColor; uniform float fogDensity, uCover, uShow;
  varying vec3 vAt; varying float vRise;
  void main() {
    vec2 p = vAt.xz; vec3 way = vAt - cameraPosition; float away = length(way); way /= away;
    vec4 a = texture2D(uBillow, P1(p)), b = texture2D(uBillow, P2(p)), c = texture2D(uBillow, P3(p));
    // What is small is let go with distance: drawn flat by the low angle it would be streaks, and cloud has none.
    float fine = smoothstep(520., 90., away), mid = mix(.25, 1., smoothstep(2200., 500., away)), rise = mix(a.r * ${PART[0]} + b.r * ${PART[1]} + c.r * ${PART[2]}, vRise, .5);
    // --- where it is thin: over land that nearly reaches it, round somebody on foot, and everywhere as it burns off
    vec2 q = (p - uLandAt) / ${SPAN.toFixed(1)} + .5; float inside = step(max(abs(q.x - .5), abs(q.y - .5)), .5);
    float over = vAt.y - texture2D(uLand, q).r, rag = (b.r - .5) * 16. + (c.r - .5) * 12.;
    float thick = mix(1., smoothstep(-2., 26., over + rag), inside);
    thick *= mix(1., smoothstep(uWalker.z, uWalker.z * 2.1, distance(p, uWalker.xy) + rag * 2.), uWalker.w);
    float closed = smoothstep(0., .2, rise + uCover * 1.25 - 1.02);
    float alpha = thick * closed * uShow; if (alpha < .015) discard;
    // --- light: slopes of all three sizes, and the shadow of the billows between here and a low sun
    const vec3 UNIT = vec3(${[1010, 370, 131].map((t, i) => (SWELL * PART[i] * SLOPE / t).toFixed(5)).join(', ')});
    vec2 sa = (a.gb - .5) * 2. * UNIT.x, sb = (b.gb - .5) * 2. * mat2(.8, .6, -.6, .8) * UNIT.y * mid, sc = (c.gb - .5) * 2. * mat2(.28, -.96, .96, .28) * UNIT.z * fine * .7;
    vec3 n = normalize(vec3(-(sa.x + sb.x + sc.x), .7, -(sa.y + sb.y + sc.y)));
    float lit = smoothstep(-.3, .8, dot(n, uSun)), open = 1.;
    #ifdef SHADOWED
      vec2 along = uSun.xz / max(length(uSun.xz), .01); float climb = max(uSun.y / max(length(uSun.xz), .01), .09), from = rise * ${SWELL.toFixed(1)};
      for (int i = 1; i <= 5; i ++) { float s = float(i * i) * 8.; vec2 o = p + along * s; float h = (textureLod(uBillow, P1(o), 2.).r * ${PART[0]} + textureLod(uBillow, P2(o), 2.).r * ${PART[1]} + .05) * ${SWELL.toFixed(1)}; open = min(open, 1. - smoothstep(0., 16., h - from - climb * s) * .8); }
    #endif
    lit *= open;
    // Light goes in and comes out again: seams stay blue, crowns glow, and toward the sun every thin edge burns.
    float deep = smoothstep(.16, .74, rise) * (.55 + .45 * smoothstep(.15, .6, b.r)), toward = pow(max(0., dot(way, uSun)), 5.);
    vec3 colour = mix(uShade * (.6 + .5 * deep), uTop, lit * (.55 + .45 * deep));
    colour += uGlow * toward * (.12 + .5 * lit) * (1. - .5 * deep);
    colour += uShade * .22 * pow(1. - max(0., dot(-way, n)), 3.);
    float air = fogDensity * away * airShare(cameraPosition.y, vAt.y) * 1.15, far = max(1. - exp(-air * air), smoothstep(2500., 3800., away));
    colour = mix(colour, airTone(way, far, fogColor), far);
    gl_FragColor = vec4(min(colour, vec3(1.25)), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createCloudSea(ctx) {
  const low = ctx.quality?.name === 'low', group = new Group(); group.name = 'Sea of clouds'; group.visible = false; ctx.scene.add(group);
  const uniforms = { ...AIR_UNIFORMS, uBillow: { value: null }, uDrift: { value: new Vector2() }, uLand: { value: null }, uLandAt: { value: new Vector2() }, uWalker: { value: new Vector4(0, 0, 34, 0) }, uSun: { value: new Vector3(0, 1, 0) },
    uTop: { value: new Color() }, uShade: { value: new Color() }, uGlow: { value: new Color() }, fogColor: { value: new Color() }, fogDensity: { value: .002 }, uCover: { value: 1 }, uShow: { value: 0 } };
  const material = new ShaderMaterial({ name: 'sea of clouds', defines: low ? {} : { SHADOWED: 1 }, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true });
  // Drawn before every other see-through thing and written into the depth, so that spells and dust stay in front of it.
  const sheet = new Mesh(seaGrid(low), material); sheet.name = 'Cloud floor'; sheet.frustumCulled = false; sheet.renderOrder = -1; group.add(sheet);
  const veilAt = new BufferGeometry(); veilAt.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); veilAt.boundingSphere = new Sphere(new Vector3(), 1e5);
  const veilMat = new ShaderMaterial({ name: 'inside the cloud', uniforms: { uColour: { value: new Color() }, uWhite: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform vec3 uColour; uniform float uWhite; void main() { gl_FragColor = vec4(uColour, uWhite);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const veil = new Mesh(veilAt, veilMat); veil.name = 'White of the cloud'; veil.frustumCulled = false; veil.renderOrder = 900; veil.visible = false; group.add(veil);

  const pink = new Color('#ffb9ae'), noon = new Color('#fff6ec'), blue = new Color('#6f93cf'), nightTop = new Color('#7f9fd6'), nightDeep = new Color('#121d3c'), moon = new Vector3(), tmp = new Color();
  let painting = null, survey = null, surveyAt = null, above = null, crossed = -9, flew = true, shown = 0, clock = 0, warmed = false, disposed = false, last = null;
  const reduced = () => !!ctx.actors?.orbit?.reducedMotion;
  /** Nothing is made before somebody climbs: then a few rows a frame. */
  function prepare(x, z, all) {
    if (!uniforms.uBillow.value) { painting ??= paintBillows(); do { const s = painting.next(); if (s.done) { uniforms.uBillow.value = s.value; painting = null; break; } } while (all); }
    const far = !uniforms.uLand.value || Math.hypot(x - uniforms.uLandAt.value.x, z - uniforms.uLandAt.value.y) > SPAN * .22;
    if (far && !survey) { surveyAt = [Math.round(x / 20) * 20, Math.round(z / 20) * 20]; survey = surveyLand(...surveyAt); }
    if (survey) for (let i = 0; i < (all ? CELLS + 1 : 2); i++) { const s = survey.next(); if (s.done) { uniforms.uLand.value?.dispose(); uniforms.uLand.value = s.value; uniforms.uLandAt.value.set(...surveyAt); survey = null; break; } }
    return !!uniforms.uBillow.value && !!uniforms.uLand.value;
  }
  return {
    group, uniforms,
    get above() { return !!above; }, get white() { return veilMat.uniforms.uWhite.value; },
    /** `direction` to the sun, `high` its share of noon, `golden`, `night` 0..1, `wet` 0..1. `all` leaves nothing for later frames (stills). */
    update(dt, sky, all = false) {
      last = sky; const { direction, high, golden, night, wet, wind } = sky;
      const eye = ctx.camera.position, body = ctx.actors?.player?.position ?? eye;
      if (disposed || (eye.y < DECK - 45 && shown <= 0 && !above)) { group.visible = false; if (eye.y < DECK - 45) above = false; return; }
      if (!prepare(eye.x, eye.z, all)) return;
      if (!warmed) { warmed = true; group.visible = true; ctx.render.warm?.(group); }
      clock += dt; const cover = seaCover(high, wet), ground = heightAt(body.x, body.z), flying = body.y - ground > 4 && body !== eye;
      const was = above; if (above === null || all) above = eye.y > DECK + 1; else if (!above && eye.y > DECK + 2.5) above = true; else if (above && eye.y < DECK + .5) above = false;
      if (was !== null && was !== above && !all && cover > .25 && clock - crossed > 1.2) { crossed = clock; flew = flying; }
      // Behind the white the sheet is changed at once; on foot, where it is only a breath, it comes up and goes softly.
      const t = clock - crossed, white = whiteOf(t, { flying: flew, still: reduced() }) * smooth(.2, .7, cover), goal = above ? 1 : 0;
      if (all || (flew && t > .2 && t < .6)) shown = goal; else if (!(flew && t <= .2)) shown += clamp(goal - shown, -dt / 1.4, dt / 1.4);
      const look = shown > .004 && cover > .02; sheet.visible = look; veil.visible = white > .004; group.visible = look || veil.visible; if (!group.visible) return;
      const u = uniforms, fog = ctx.scene.fog; u.uShow.value = shown; u.uCover.value = cover;
      u.uDrift.value.x -= (wind?.x ?? 1) * dt * .6; u.uDrift.value.y -= (wind?.z ?? .4) * dt * .6;
      // Under the wing it is whole; whoever stands on a slope above it keeps the ground round their feet.
      const lift = body.y - Math.max(ground, DECK - SWELL); u.uWalker.value.set(body.x, body.z, 34, body === eye ? 0 : 1 - smooth(6, 30, lift));
      if (direction.y > -.06) u.uSun.value.copy(direction).setY(Math.max(direction.y, .16)).normalize(); else u.uSun.value.copy(moon.set(-direction.x, Math.max(.35, -direction.y), -direction.z)).normalize();
      const day = 1 - night, dusk = Math.max(golden, .25 * day);
      u.uTop.value.copy(noon).lerp(pink, dusk * .72).multiplyScalar(.98 - golden * .06).lerp(tmp.copy(nightTop).multiplyScalar(.34), night);
      u.uShade.value.copy(blue).multiplyScalar(.8 - golden * .18).lerp(nightDeep, night);
      u.uGlow.value.set('#ffc08c').multiplyScalar(.8 * day * (1 - wet * .8)).lerp(tmp.set('#54689c').multiplyScalar(.3), night);
      tmp.setRGB(.6, .63, .68).multiplyScalar(.25 + .75 * day); u.uTop.value.lerp(tmp, wet * .6);
      if (fog) { u.fogColor.value.copy(fog.color); u.fogDensity.value = Math.min(fog.density, .0026); }
      veilMat.uniforms.uWhite.value = white * .97; veilMat.uniforms.uColour.value.copy(u.uTop.value).lerp(tmp.set('#ffffff'), .5 * day).multiplyScalar(.96);
    },
    /** Everything at once, as it will be when it has settled: for a still picture. */
    settle() { if (last) this.update(0, last, true); },
    dispose() { disposed = true; group.removeFromParent(); for (const m of [sheet, veil]) { m.geometry.dispose(); m.material.dispose(); } uniforms.uBillow.value?.dispose(); uniforms.uLand.value?.dispose(); },
  };
}
