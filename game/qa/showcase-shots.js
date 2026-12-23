// What the showcase shoots. Plain data and small camera functions: qa/showcase.mjs reads the lists in Node, and
// qa/showcase.html runs the sets in the page. Frame of reference: the subject stands at the origin facing +Z, the lens
// is on the +Z side, angles are degrees from the lens axis with + to camera right. A hero's weapon hand is camera left.
import { OATHS } from '../../shared/oaths.js';

const day = [16, 15, 16.5, 16, 16.5, 15.5, 15.5, 15.5, 16, 16.5, 16, 16, 16.5, 16.5, 16];
export const two = (n) => String(n).padStart(2, '0');
/** Realm plates: a sanctuary court at an hour (see showcase-plates.js). */
export const PLATES = Object.fromEntries([...day.map((hour, i) => [two(i + 1), { hour }])]);

// ------------------------------------------------------------------ small tools
const rad = Math.PI / 180, clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k;
/** Lens position on a sphere round `look`. */
const orbit = (az, el, dist, look) => [look[0] + Math.sin(az * rad) * Math.cos(el * rad) * dist, look[1] + Math.sin(el * rad) * dist, look[2] + Math.cos(az * rad) * Math.cos(el * rad) * dist];
/** A move from one framing to another over the shot, eased but never at a standstill at the cut. */
const move = (seconds, from, to, ease = .35) => (t) => {
  const u = t / seconds, k = mix(u, smooth(u), ease), v = {}; for (const key in from) v[key] = mix(from[key], to[key] ?? from[key], k);
  return { eye: orbit(v.az, v.el, v.dist, v.look), look: v.look, fov: v.fov ?? 28, reach: v.reach, focus: [v.look[0], 0, v.look[2]], roll: v.roll ?? 0 };
};
const hero = (id) => { const oath = OATHS[+id.slice(0, 2) - 1], cls = id.slice(3); return { title: oath[cls].title, oath: oath.name, accent: oath.accent }; };
const SERIF = 'Caladea, "Bitstream Charter", Georgia, serif', SANS = '"Fira Sans", Carlito, "Helvetica Neue", sans-serif';
/** Lower-left name card: hero, a rule in the Oath's colour, the Oath. */
const caption = (title, sub, accent, seconds) => (pen, w, h, t) => {
  const a = Math.min(smooth((t - .15) / .4), smooth((seconds - .12 - t) / .3)); if (a <= 0) return;
  const u = h / 1080, x = 96 * u, y = h - 118 * u; pen.save(); pen.globalAlpha = a; pen.textBaseline = 'alphabetic';
  const veil = pen.createRadialGradient(x + 90 * u, y + 20 * u, 0, x + 90 * u, y + 20 * u, 460 * u); veil.addColorStop(0, 'rgba(6,8,12,.42)'); veil.addColorStop(1, 'rgba(6,8,12,0)'); pen.fillStyle = veil; pen.fillRect(0, y - 460 * u, 700 * u, 620 * u);
  pen.shadowColor = 'rgba(0,0,0,.6)'; pen.shadowBlur = 16 * u; pen.fillStyle = '#f7f2e8'; pen.font = `400 ${46 * u}px ${SERIF}`; pen.fillText(title, x, y);
  pen.fillStyle = accent; pen.fillRect(x, y + 17 * u, 64 * u * smooth((t - .2) / .6), 3 * u);
  pen.fillStyle = '#e4dfd6'; pen.font = `400 ${23 * u}px ${SANS}`; if ('letterSpacing' in pen) pen.letterSpacing = `${1.2 * u}px`; pen.fillText(sub, x, y + 54 * u); pen.restore();
};
/** The name of the game: x is its left edge, or null for the middle of the frame. */
const titles = (seconds, y, x = null, from = .35) => (pen, w, h, t) => {
  const a = Math.min(smooth((t - from) / .6), smooth((seconds - .2 - t) / .4)), u = h / 1080; if (a <= 0) return; pen.save(); pen.globalAlpha = a; pen.textAlign = x === null ? 'center' : 'left'; const at = x === null ? w / 2 : x * u;
  if (x === null) { pen.save(); pen.translate(at, y * u); pen.scale(1, .3); const veil = pen.createRadialGradient(0, 0, 0, 0, 0, 760 * u); veil.addColorStop(0, 'rgba(6,8,12,.62)'); veil.addColorStop(1, 'rgba(6,8,12,0)'); pen.fillStyle = veil; pen.fillRect(-w, -900 * u, 2 * w, 1800 * u); pen.restore(); }
  pen.shadowColor = 'rgba(0,0,0,.55)'; pen.shadowBlur = 26 * u; pen.fillStyle = '#f7f2e8'; pen.font = `400 ${104 * u}px ${SERIF}`; pen.fillText('Aetherion', at, y * u);
  pen.font = `400 ${40 * u}px ${SERIF}`; pen.fillStyle = '#e9dcc4'; pen.fillText('The Fifteen Oaths', at + (x === null ? 0 : 6 * u), (y + 60) * u); pen.restore();
};
const heroCard = (id, seconds) => { const { title, oath, accent } = hero(id); return caption(title, oath, accent, seconds); };
const path = (points) => (t) => { const [x0, z0, vx, vz] = points; return [x0 + vx * t, z0 + vz * t, Math.atan2(vx, vz)]; };

// ------------------------------------------------------------------ stills
/** Per hero: what the default framing or light does not suit. */
const POSE = Object.fromEntries(['01-ninja', '01-sorcerer', '03-ninja', '03-sorcerer', '05-ninja', '05-sorcerer', '10-ninja', '12-ninja'].map((id) => [id, { light: { keyPower: 4.2, ambient: 1.05 } }]));
// The Folded Theatre's court has a white field with a black border: these two stand with the plain paving behind them.
POSE['13-ninja'] = POSE['13-sorcerer'] = { turn: 180 };
const LIGHT = { key: [-36, 40], keyPower: 3.2, rim: [152, 30], rimPower: 1.8, fill: .35, ambient: .8 };
export const HEROES = OATHS.flatMap((o) => ['ninja', 'sorcerer'].map((cls) => `${o.id.slice(5)}-${cls}`));
const portrait = (id, view) => ({
  seconds: 1 / 30, settle: 2.6, size: view === 'face' ? [1080, 1080] : [1080, 1440], render: { ss: 1.5 },
  async set(s) {
    const pose = POSE[id] ?? {}; await s.realm(id.slice(0, 2), { turn: pose.turn ?? 0, blur: view === 'face' ? 1.1 : .7, light: { ...LIGHT, ...pose.light } });
    const a = await s.hero(`oath-${id}`, { ry: (pose.ry ?? 0) * rad }), h = a.body.height;
    return { camera: () => {
      const head = a.body.groom?.anchor.children[0] ?? a.body.sockets.head, p = head.getWorldPosition(new s.THREE.Vector3());
      if (view === 'face') { const look = [p.x, p.y - .045, p.z]; return { eye: orbit(pose.face ?? -24, 2, 1.55, look), look, fov: 22, reach: 1.2, centre: [p.x, p.y, p.z], focus: [0, 0, 0] }; }
      const look = [pose.x ?? 0, h * .5 + (pose.y ?? .02), 0]; return { eye: orbit(pose.az ?? -24, 4, pose.dist ?? h * 2.85, look), look, fov: 24, reach: 1.7, focus: [0, 0, 0] };
    } };
  },
});
export const STILLS = Object.fromEntries(HEROES.flatMap((id) => [[`full-${id}`, portrait(id, 'full')], [`face-${id}`, portrait(id, 'face')]]));

// ------------------------------------------------------------------ spells: caster left and nearer, target right and deeper
const DUEL = { caster: [-3.1, 1.5], target: [3, -1.7] };
/** Opens on the caster's front three-quarter, then swings wide as the spell leaves the hand. */
const spell = ({ who, plate, id, foe, seconds = 2.8, at = .4, from, to, swing = [.3, 1], light, turn = 0, foeScale, clip, title, sub, delay }) => ({
  seconds, settle: 1.6, spell: true,
  async set(s) {
    const [cx, cz] = DUEL.caster, [tx, tz] = DUEL.target, ry = Math.atan2(tx - cx, tz - cz);
    await s.realm(plate, { turn, blur: .5, light: { key: [40, 36], keyPower: 2.4, rim: [-150, 28], rimPower: 1.8, fill: .3, ambient: .9, ...light } }); await s.magic();
    const a = await s.hero(`oath-${who}`, { at: DUEL.caster, ry }), b = await s.creature(foe, { at: DUEL.target, ry: ry + Math.PI, scale: foeScale });
    a.body.animator.combatHold = 99;
    const { ABILITY_BY_ID } = await import('@shared/abilities.js'), h = hero(who);
    const A = { az: 40, el: 4, dist: 4.9, look: [-2.3, 1.1, 1], fov: 32, reach: 5.6, ...from }, B = { az: 4, el: 8, dist: 11, look: [-.2, 1.25, -.3], ...to };
    const wide = move(seconds, { ...A, ...B }, { ...B, az: B.az - 7, dist: B.dist * .95 }), near = move(seconds, A, { ...A, az: A.az - 6 });
    return { events: [{ at, run: () => s.castSpell(id, a, b, { clip, delay }) }], overlay: caption(title ?? ABILITY_BY_ID[id].name, sub ?? `${h.title}, ${h.oath}`, h.accent, seconds),
      camera: (t) => { const k = smooth((t - swing[0]) / swing[1]), n = near(t), w = wide(t); return { eye: mix(n.eye, w.eye, k), look: mix(n.look, w.look, k), fov: mix(n.fov, w.fov, k), reach: 5.6, centre: [0, 1, 0], focus: [0, 0, 0] }; } };
  },
});

const walkOn = ({ who, plate, seconds, turn = 0, from, to, speed = 1.5, heading = 0, start = [0, 0], light, blur = .6, follow = 1, title }) => ({
  seconds, settle: 2.4,
  async set(s) {
    await s.realm(plate, { turn, blur, light: { ...LIGHT, ...light } }); const vx = Math.sin(heading * rad) * speed, vz = Math.cos(heading * rad) * speed;
    const a = await s.hero(`oath-${who}`); a.path = path([start[0], start[1], vx, vz]);
    const cam = move(seconds, from, to); return { camera: (t) => { const x = start[0] + vx * t * follow, z = start[1] + vz * t * follow, c = cam(t); return { ...c, eye: [c.eye[0] + x, c.eye[1], c.eye[2] + z], look: [c.look[0] + x, c.look[1], c.look[2] + z], focus: [start[0] + vx * t, 0, start[1] + vz * t] }; }, overlay: title ?? heroCard(who, seconds) };
  },
});
const close = ({ who, plate, seconds = 2, turn = 0, from, to, light, ry = 0, glance, play, at = 'head' }) => ({
  seconds, settle: 2.6,
  async set(s) {
    await s.realm(plate, { turn, blur: 1.2, bright: .8, light: { ...LIGHT, keyPower: 3.6, ambient: 1, ...light } }); const a = await s.hero(`oath-${who}`, { ry: ry * rad });
    if (glance) { a.body.animator.lookAt = new s.THREE.Vector3(...glance[0]); s.tick(() => { const k = smooth((s.time - .3) / 1); a.body.animator.lookAt.set(...mix(glance[0], glance[1], k)); }); }
    // The lens is set on where the subject rests, then left alone: breathing should move the hero, not the camera.
    let rest; return { events: play ? [{ at: play[0], run: () => a.body.animator.playAnim(play[1], play[2]) }] : [], overlay: heroCard(who, seconds), camera: (t) => {
      if (!rest) { const node = at === 'head' ? a.body.groom?.anchor.children[0] ?? a.body.sockets.head : a.body.sockets[at] ?? a.body.sockets.chest, p = node.getWorldPosition(new s.THREE.Vector3()); rest = [p.x, p.y, p.z]; }
      const add = (v) => ({ ...v, look: v.look.map((x, i) => x + rest[i]) }), c = move(seconds, add(from), add({ ...from, ...to }))(t); return { ...c, reach: 1.3, centre: rest, focus: [0, 0, 0] }; } };
  },
});

// ------------------------------------------------------------------ the film, in cut order
export const SHOTS = {
  open: { ...walkOn({ who: '01-ninja', plate: '01', seconds: 3.4, speed: 1.45, start: [0, -3], follow: .72, light: { key: [-40, 30], keyPower: 3.6, rimPower: 3, rimColor: '#ffb27a' },
    from: { az: -8, el: 1, dist: 6.2, look: [-.75, 1.05, 0], fov: 30 }, to: { az: -16, el: 0, dist: 5, look: [-.75, 1.1, 0] },
    title: titles(3.4, 500, 118) }), fade: (t) => smooth(t / .5) },
  'walk-rime': walkOn({ who: '02-sorcerer', plate: '02', seconds: 2.4, speed: 1.5, heading: -24, start: [1.2, -2], from: { az: -10, el: 3, dist: 4.9, look: [-.35, 1, 0], fov: 28 }, to: { az: 8, el: 2, dist: 4.1, look: [-.3, 1.02, 0] } }),
  'run-storm': walkOn({ who: '03-ninja', plate: '03', seconds: 2, speed: 6, heading: 62, start: [-6.5, -2.4], from: { az: 12, el: 3, dist: 5, look: [.1, .98, 0], fov: 30 }, to: { az: 30, el: 2, dist: 4.5, look: [.1, 1, 0] } }),
  'face-daybreak': close({ who: '09-sorcerer', plate: '09', from: { az: -26, el: 2, dist: 1.3, look: [-.1, -.035, 0], fov: 24 }, to: { az: -14, dist: 1.16 }, glance: [[-1.2, 1.6, 3], [0, 1.6, 3]] }),
  'face-escapement': close({ who: '14-sorcerer', plate: '14', from: { az: 22, el: 1, dist: 1.25, look: [-.1, -.03, 0], fov: 24 }, to: { az: 12, dist: 1.14 }, glance: [[1.6, 1.6, 3], [.4, 1.65, 3]] }),
  'face-sanguine': close({ who: '12-sorcerer', plate: '12', from: { az: -30, el: 3, dist: 1.35, look: [-.1, -.035, 0], fov: 24 }, to: { az: -18, dist: 1.2 }, glance: [[-2, 1.5, 3], [-.6, 1.6, 3]] }),
  'hand-tidal': close({ who: '04-ninja', plate: '04', seconds: 2, at: 'hand.R', from: { az: -40, el: 8, dist: 1.25, look: [.1, .02, 0], fov: 26 }, to: { az: -16, el: 1, dist: 1.5, look: [.1, .55, 0] } }),
  'combo-court': { seconds: 3, settle: 2, async set(s) {
    await s.realm('11', { blur: .6, light: { ...LIGHT, key: [-44, 38] } }); const a = await s.hero('oath-11-ninja', { ry: -.35 }), an = a.body.animator; an.combatHold = 99;
    return { events: [[.3, 1], [.86, 2], [1.42, 3], [2.05, 4]].map(([at, n]) => ({ at, run: () => a.playAnim(`attack_${n}`) })), overlay: heroCard('11-ninja', 3), camera: move(3, { az: -30, el: 3, dist: 4.5, look: [-.1, 1.05, .25], fov: 30, reach: 2.4 }, { az: 4, el: 2, dist: 4.2, look: [-.1, 1.08, .4] }) };
  } },
  'spell-phoenix': spell({ who: '01-sorcerer', plate: '01', id: 'handcast/phoenix', foe: 'slag-golem', foeScale: .8, seconds: 3.4, title: 'Kiln Sorcerer', sub: 'Kiln Oath' }),
  'spell-glacier': spell({ who: '02-ninja', plate: '02', id: 'linear/glacier', foe: 'frost-golem', foeScale: .8, seconds: 2.8 }),
  'spell-ion': spell({ who: '03-sorcerer', plate: '03', id: 'matrix-new/ionstorm', foe: 'relay-construct', seconds: 2.6 }),
  'spell-kraken': spell({ who: '04-sorcerer', plate: '04', id: 'linear-ext/kraken', foe: 'tideshell-skitterer', seconds: 2.8 }),
  'spell-geode': spell({ who: '05-sorcerer', plate: '05', id: 'matrix-new/crystallineheart', foe: 'shale-boar', seconds: 3 }),
  'spell-astral': spell({ who: '10-sorcerer', plate: '10', id: 'collective/graviton', foe: 'orbit-golem', seconds: 2.8 }),
  'spell-slash': spell({ who: '11-sorcerer', plate: '11', id: 'handcast/voidslash', foe: 'faceless-sentinel', seconds: 2.1 }),
  town: { seconds: 2.8, settle: 1.5, async set(s) {
    await s.realm('06', { blur: .5, light: LIGHT });
    const skin = [0x884b36, 0xb66c49, 0xd49168, 0xeeb382, 0x6a4035, 0xc5895b], hair = [0x3c2824, 0x211c22, 0xc48c53, 0xa54b28, 0xbcaca4, 0x3c2824], dye = [0x943c3c, 0x32695e, 0x3e6385, 0xab632f, 0x674a78, 0x657143];
    const folk = [['minstrel', -1.5, .2, .55], ['baker', -.45, -.35, -.35], ['scribe', .75, .1, -.5], ['courier', 3.6, -1.1, -1.75, 1.35], ['porter', -3.9, -1.9, 1.45, .9], ['pilgrim', 1.75, -.9, -.8]]
      .map(([job, x, z, yaw, walk], i) => ({ job, x, z, yaw, walk, skin: skin[i], hair: hair[i], coat: dye[i], lining: dye[(i + 2) % 6], beard: i === 4, greeting: i === 1 ? 2.6 : 0 }));
    await s.townsfolk(folk); return { overlay: caption('Townsfolk', 'Reed Resonance', '#e8f2ff', 2.8), camera: move(2.8, { az: -10, el: 4, dist: 6.2, look: [-.2, .98, 0], fov: 30, reach: 4.5 }, { az: 8, el: 3, dist: 5.5, look: [.2, 1, 0] }) };
  } },
  'beast-drake': beast({ model: 'cinder-drake', plate: '01', play: [.5, 'attack'], light: { key: [-30, 40], keyPower: 6, rimPower: 6, rimColor: '#ffb27a', fill: 1.2, ambient: 1.8 }, from: { az: -36, el: 5, dist: 10.6, look: [-.3, 1.75, 0] }, to: { az: -22, el: 3, dist: 10 }, title: ['Cinder Drake', 'Kiln Oath', '#ff7a2a'] }),
  'beast-stag': beast({ model: 'gilded-stag', plate: '09', walk: 1.1, heading: -48, from: { az: -4, el: 3, dist: 6.4, look: [0, 1.15, 0] }, to: { az: 10, el: 2, dist: 5.8 }, title: ['Gilded Stag', 'Oath of Daybreak', '#ffe08a'] }),
  'beast-treant': beast({ model: 'root-treant', plate: '07', play: [.5, 'attack'], from: { az: -26, el: 2, dist: 9.6, look: [0, 1.75, 0] }, to: { az: -12, el: 0, dist: 9 }, title: ['Root Treant', 'Graft Sanctuary', '#ffc04a'] }),
  finale: { seconds: 4.6, settle: 2.4, async set(s) {
    await s.realm('09', { blur: .6, light: { ...LIGHT, keyPower: 3.6 } }); s.uniforms.sharp.value.set(6, 8.8);
    const row = [['09-sorcerer', 0, .5], ['01-ninja', -1.05, .1], ['04-sorcerer', 1.05, .1], ['11-ninja', -2.1, -.45], ['07-ninja', 2.1, -.45], ['12-sorcerer', -3.15, -1.1], ['02-ninja', 3.15, -1.1], ['05-sorcerer', -4.2, -1.8], ['03-ninja', 4.2, -1.8]];
    for (const [id, x, z] of row) await s.hero(`oath-${id}`, { at: [x, z], ry: -x * .09 });
    return { overlay: titles(4.6, 940, null, 2.2), camera: move(4.6, { az: -9, el: 1, dist: 5, look: [0, 1.15, 0], fov: 34, reach: 5.6 }, { az: 3, el: 4, dist: 9, look: [0, .9, 0] }), fade: (t) => smooth((4.6 - t) / .7) };
  } },
};
function beast({ model, plate, seconds = 2, play, walk, heading = 0, from, to, title, turn = 0, light }) {
  return { seconds, settle: 2, async set(s) {
    await s.realm(plate, { turn, blur: .7, light: { ...LIGHT, ...light } }); const a = await s.creature(model), h = heading * rad, v = walk ?? 0;
    if (walk) a.path = path([-Math.sin(h) * v * seconds / 2, -Math.cos(h) * v * seconds / 2, Math.sin(h) * v, Math.cos(h) * v]);
    return { events: play ? [{ at: play[0], run: () => a.body.animator.playAnim(play[1]) }] : [], overlay: caption(...title, seconds), camera: move(seconds, { fov: 30, reach: 3.2, ...from }, { ...from, ...to }) };
  } };
}
/** Cut order; `ui:` clips come from qa/showcase-ui.mjs. */
export const CUT = ['open', 'walk-rime', 'run-storm', 'face-daybreak', 'face-escapement', 'face-sanguine', 'hand-tidal', 'combo-court', 'spell-phoenix', 'spell-glacier', 'spell-ion', 'spell-kraken', 'town', 'beast-drake', 'beast-stag', 'beast-treant', 'spell-geode', 'spell-astral', 'spell-slash', 'ui:covenant', 'ui:field', 'finale'];
