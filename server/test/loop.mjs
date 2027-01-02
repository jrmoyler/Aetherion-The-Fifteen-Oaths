// One sitting of the small loop, played by a walking hero through the real simulation: bring something back, make something of
// it, see the place change, go out again. Prints when each link closed and how long it took.
//   node server/test/loop.mjs [--oath oath-09] [--cls ninja] [--json]
// Nobody reads or looks about here: a person takes about twice as long between links as the hero does.
import { pathToFileURL } from 'node:url';
import { GAME_ANIMALS, RECIPES, STRUCTURES, nodeGives, structureCost } from '../../shared/crafting.js';
import * as camp from '../../shared/sim/camp.js';
import * as wilds from '../../shared/sim/wilds.js';
import { useOf } from '../../game/src/ui/nextStep.js';
import { player } from './playSaga.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function playLoop({ oath = 'oath-09', cls = 'ninja', limit = 30 } = {}) {
  const T = player({ name: 'Loop', oath, cls, token: 'ef'.repeat(16) }), { p } = T, S = T.sim._S, links = [], t0 = S.t;
  const minutes = () => (S.t - t0) / 60000, late = () => minutes() > limit;
  const close = (link, shows) => links.push({ link, at: +minutes().toFixed(2), took: +(minutes() - (links.at(-1)?.at ?? 0)).toFixed(2), level: p.lvl, shows });
  const wait = (s) => { for (let i = 0; i < s * 20; i++) T.tick(); };
  const unused = new Set(), seen = () => { for (const m of Object.keys(p.wilds.materials)) if (p.wilds.materials[m] && !useOf(m, { wilds: { materials: p.wilds.materials, xp: p.wilds.xp }, camp: { camps: p.camp.camps.map((c) => ({ ...c, mine: true })) } }, p.lvl)) unused.add(m); };
  /** Everything in `cost`, from nodes for what grows and from game for what runs. */
  function bring(cost) {
    for (let guard = 0; guard < 400 && !late(); guard++) {
      const short = Object.entries(cost).find(([m, n]) => wilds.count(p, m) < n); if (!short) return true;
      const [m] = short, hunted = ['hide', 'bone', 'meat'].includes(m);
      const from = hunted ? S.wilds.carcasses.filter((c) => c.credit.has(p.id)) : S.wilds.nodes.filter((n) => n.uses > 0 && nodeGives(n.pub.sub, n.oath)[m]);
      const at = from.sort((a, b) => far(a, p) - far(b, p))[0];
      if (at) { T.go(at, 2.5); T.send({ t: 'interact', id: at.id }); wait(0.9); seen(); continue; }
      const beast = S.mobs.filter((b) => b.alive && GAME_ANIMALS[b.def?.id]).sort((a, b) => far(a, p) - far(b, p))[0];
      if (!beast) return false;
      T.go(beast, 14); for (let i = 0; i < 900 && beast.alive && p.alive; i++) { T.fight((b) => b === beast); T.tick(); } wait(0.5);
    }
    return false;
  }
  const craft = (id) => { T.send({ t: 'wilds', op: 'craft', kind: id, n: 1 }); wait(0.5); };
  const atCamp = () => { T.go(p.camp.camps[0], 3); for (let i = 0; i < 400 && p.combatUntil > S.t; i++) T.tick(); };
  function raise(id) { const rec = p.camp.camps[0]; if (!bring(structureCost(id, rec.oath))) return false; atCamp(); T.send({ t: 'camp', op: 'upgrade', id: rec.id, kind: id }); wait(0.4); return rec.parts.includes(id); }

  if (bring(RECIPES['camp-kit'].in)) { close('gather for a kit', 'nodes struck, pouch fills'); craft('camp-kit'); }
  const here = { x: p.x, z: p.z };
  for (let i = 0; i < 400 && !p.camp.camps.length; i++) { const r = 3 + i * 0.5, x = here.x + Math.sin(i * 2.4) * r, z = here.z + Math.cos(i * 2.4) * r; if (camp.groundRefusal(S, x, z)) continue; T.go({ x, z }, 2); wait(5); T.send({ t: 'camp', op: 'place', x, z }); wait(0.4); }
  if (!p.camp.camps.length) return { links, unused: [...unused], minutes: minutes() };
  close('pitch the camp', 'bedroll, line, pack');
  for (const id of ['fire', 'shelter', 'rack']) { if (!raise(id)) return { links, unused: [...unused], minutes: minutes(), stuck: id }; close(`raise the ${STRUCTURES[id].name}`, 'a new piece stands'); }
  if (bring({ hide: 4, ...RECIPES['field-head'].in, leather: 0 })) { atCamp(); craft('leather'); craft('leather'); close('hides to leather', 'nothing but a count'); }
  if (raise('bench')) close(`raise the ${STRUCTURES.bench.name}`, 'a new piece stands');
  while (!late() && wilds.count(p, 'leather') < RECIPES['field-head'].in.leather) { if (!bring({ hide: 2 })) break; atCamp(); craft('leather'); }
  const bag = new Set(p.inventory.map((i) => i.id)); craft('field-head'); if (bring(RECIPES['field-head'].in)) { atCamp(); craft('field-head'); }
  const made = p.inventory.find((i) => i.slot === 'head' && !bag.has(i.id));
  if (made) { T.send({ t: 'equip', item: made.id }); wait(0.3); close('first gear of your own making', 'worn on the head'); }
  for (const id of ['banner', 'lanterns', 'garden']) if (p.lvl >= STRUCTURES[id].lvl && raise(id)) close(`raise the ${STRUCTURES[id].name}`, 'opened by level');
  return { links, unused: [...unused], minutes: +minutes().toFixed(1) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const r = playLoop({ oath: arg('oath', 'oath-09'), cls: arg('cls', 'ninja') });
  if (process.argv.includes('--json')) console.log(JSON.stringify(r));
  else { console.log('  at   took  lvl  link'); for (const l of r.links) console.log(`${l.at.toFixed(1).padStart(5)} ${l.took.toFixed(1).padStart(5)} ${String(l.level).padStart(4)}  ${l.link} (${l.shows})`); console.log(`${r.minutes} min${r.stuck ? `, stuck at ${r.stuck}` : ''}. Gathered with no use: ${r.unused.join(', ') || 'nothing'}.`); }
}
