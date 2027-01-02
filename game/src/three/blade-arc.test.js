// Every melee class, every step of every Oath's chain, on the real bodies with the real clips and the real steel: each leaves a cut.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { Group, Vector3 } from 'three';
import { OATHS } from '../../../shared/oaths.js';
import { strikeClips } from '../../../shared/signatures.js';
import { WEAPON_CLASSES } from '../../../shared/weapon-classes.js';

// What a browser has and node does not: the game's own files over fetch, and pictures nobody looks at here.
const pub = new URL('../../public/', import.meta.url), BareRequest = globalThis.Request, bareFetch = globalThis.fetch;
registerHooks({ resolve(id, c, next) { return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, c); } });
globalThis.self ??= globalThis; globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} }); globalThis.ProgressEvent ??= class {};
globalThis.Request = class extends BareRequest { constructor(u, o) { super(typeof u === 'string' && u.startsWith('/') ? 'http://local' + u : u, o); } };
globalThis.fetch = async (r, o) => { const u = typeof r === 'string' ? r : r.url; return u.startsWith('http://local/') ? new Response(await readFile(new URL(u.slice(13), pub))) : bareFetch(r, o); };
const { BodyFactory, loadModel } = await import('./models.js'), { installAnimGraph } = await import('./anim-graph.js'), { carryArsenal } = await import('./arsenal.js');
const { CUT, bladeArc, fitCut } = await import('./fx-weapon.js'), { contactTime, strikeLead } = await import('./combat-clips.js'), { ribbonRows } = await import('./fx-trail.js');

const STEEL = {
  swords: 'swords/saber', great: 'swords/greatsword', short_blades: 'short_blades/dagger', paired: 'short_blades/twin-shortblade', polearms: 'polearms/spear', heavy_impact: 'heavy_impact/war-axe',
  martial: 'martial/arm-blade', flexible: 'flexible/whip', shields: 'shields/buckler', manifested: 'manifested/ice-spear',
};
const DT = 1 / 60;

async function hero(identity, weapon) {
  const gltf = await loadModel(`/assets/characters/${identity}.glb`), root = new Group(), [, n, cls] = identity.split('-');
  const body = new BodyFactory('low').createGltf(gltf, { kind: 'player', oath: `oath-${n}`, cls, identity }, root);
  installAnimGraph(body, gltf, { kind: 'player', identity, quality: 'low', ground: () => 0 });
  body.arsenalHandle = await carryArsenal(body, `arsenal:${weapon}`, { actorRoot: root }); assert.ok(body.arsenalHandle, weapon);
  return { root, body, position: root.position };
}
/** Play `clip` as the game does and hand back the whole cut: its fit, its widest sweep in degrees and its points. */
function swing(h, clip) {
  const { animator, arsenalHandle } = h.body, frame = () => { animator.update(DT); arsenalHandle.rest?.(DT, animator); h.root.updateMatrixWorld(true); };
  for (let k = 0; k < 60; k++) frame();
  const lead = strikeLead(clip), rows = ribbonRows(64); let drawn = 0, full = null;
  const ribbon = { rows, maxPoints: 64, setColors() {}, upload(n) { drawn++; if (arc.fit && n > 1) full = { n, a: rows.a.slice(0, n * 3), b: rows.b.slice(0, n * 3) }; } };
  h.lastMove = clip; animator.playAnim(clip, lead ? { time: lead } : {});
  const arc = bladeArc({}, { weaponRibbons: { claim: () => ribbon, release() {} } }, { trailSub: 8 }, h, { key: 'frost', core: [1, 1, 1], mid: [0, 1, 1], rim: [0, 0, 1], style: 2 }, contactTime(clip) - lead);
  assert.ok(arc, `${clip}: no arc`); for (let t = 0; arc.live && t < 1.5; t += DT) { frame(); arc.update(DT, t); }
  assert.equal(arc.live, false); return { fit: arc.fit, drawn, full };
}

test('every melee class leaves one smooth cut on every step of every chain', async (t) => {
  const melee = Object.values(WEAPON_CLASSES).filter((c) => ['melee', 'sweep', 'thrust'].includes(c.basic.shape)); assert.deepEqual(melee.map((c) => c.id).sort(), Object.keys(STEEL).sort(), 'a new melee class needs its steel named here');
  for (const identity of ['oath-02-ninja', 'oath-05-sorcerer']) for (const { id, basic } of melee) {
    const h = await hero(identity, STEEL[id]), clips = [...new Set(OATHS.flatMap((o) => [...strikeClips(o.id, basic.cooldown) ?? [], ...WEAPON_CLASSES[id].clips ?? []]))].sort(), line = [];
    for (const clip of clips) {
      const { fit, drawn, full } = swing(h, clip), what = `${identity} ${id} ${clip}`;
      assert.ok(fit && full && drawn > 8, `${what}: nothing drawn`);
      const { n, b } = full, at = (k) => new Vector3().fromArray(b, k * 3).sub(h.position).sub(new Vector3(0, h.body.height * .62, 0)).sub(fit.centre); let turn = 0;
      for (let k = 1; k < n; k++) {
        if (fit.thrust) assert.ok(at(k).length() > at(k - 1).length(), `${what}: a thrust runs straight out`);
        else { const s = at(k - 1).cross(at(k)).dot(fit.n); assert.ok(s > 0, `${what}: turns back at ${k}`); turn += at(k - 1).angleTo(at(k)); assert.ok(Math.abs(at(k).dot(fit.n)) < 1e-4 && Math.abs(at(k).length() - fit.reach) < 1e-4, `${what}: leaves its circle at ${k}`); }
      }
      const deg = turn * 180 / Math.PI, jab = ['short_blades', 'martial'].includes(id) || clip === 'dash_strike' || clip === 'cast_release';
      if (!jab) assert.ok(deg > 155 && deg < 165, `${what}: ${deg}`); else assert.ok(fit.thrust || deg > 35 && deg < 90, `${what}: ${deg}`);
      assert.ok(Math.abs(fit.reach / fit.radius - CUT.over) < 1e-6 && fit.reach > .9 && fit.reach < 3.2, `${what}: reach ${fit.reach}`);
      line.push(`${clip} ${fit.thrust ? 'thrust' : `${deg.toFixed(0)}deg`} ${fit.reach.toFixed(2)}m`);
    }
    t.diagnostic(`${identity} ${id}: ${line.join(', ')}`);
  }
});

test('a cut seen along its own plane rolls open about the blade, and a cut already open is left as it was swung', () => {
  const tips = [], hilts = [], times = []; for (let i = 0; i < 9; i++) { const a = -1.2 + i * .15; tips.push(0, Math.sin(-a) * 1.3, Math.cos(a) * 1.3); hilts.push(0, Math.sin(-a) * .5, Math.cos(a) * .5); times.push((i - 8) * DT); }
  const from = (view) => fitCut(tips, hilts, times, 9, { view }), plain = from(null);
  assert.ok(Math.abs(plain.n.x) > .999, 'a cut straight down');
  for (const eye of [new Vector3(0, 2, -4), new Vector3(.5, 3, -3)]) { const f = from(eye); assert.ok(Math.abs(eye.clone().normalize().dot(f.n)) > .55, 'it opens'); assert.ok(f.x.angleTo(plain.x) < CUT.lean + 1e-6, 'and stays by the blade'); assert.ok(f.y.dot(plain.y) > .3, 'and its way'); }
  assert.ok(from(new Vector3(4, 1, 0)).n.distanceTo(plain.n) < 1e-6);
});
