// How the game treats a careless, an average and a good hand. Not a test: it measures and prints.
//   node server/test/stakes.mjs [--skill average] [--cls ninja] [--oath oath-09] [--min 60] [--seed 15015]
// One hero from the first minute, by validated client messages only: the opening campaign, then the long story.
import { player, SKILLS } from './playSaga.js';
import { QUEST_BY_ID } from '../../shared/saga/index.js';

class TimeUp extends Error {}
const DAMAGE_MS = 8000;

export function session({ skill = 'average', cls = 'ninja', oath = 'oath-09', minutes = 60, seed = 15015, difficulty = null } = {}) {
  const out = { skill, cls, oath, levels: [], falls: [], hurt: { marked: 0, strike: 0, other: 0 }, calm: 0, calmAt: null, wardens: [], bosses: [], chapters: {}, bagFull: null, quests: [], kinds: {}, idleMs: 0, worst: 0, low: 1 };
  const marks = new Map(), recent = [], seen = new Map();
  let calmFrom = 0, minute = 0, boss = null;
  const bot = player({ name: 'Traveler', oath, cls }, {
    skill, options: { seed }, watch(events, S, p) {
      for (const e of events) {
        if (e.type === 'cast' && e.src) marks.set(`${e.src}|${e.ability}`, e.telegraph ? 'marked' : 'strike');
        if (e.type === 'hit' && e.dst === p.id && e.amount > 0) {
          const kind = !e.src ? (e.ability?.startsWith('mob/') ? 'marked' : 'other') : marks.get(`${e.src}|${e.ability}`) ?? 'other';
          out.hurt[kind] += e.amount; out.worst = Math.max(out.worst, e.amount / p.mhp); if (p.hp > 0) out.low = Math.min(out.low, p.hp / p.mhp); recent.push({ t: S.t, kind, n: e.amount, by: e.ability });
        }
        if (e.type === 'death' && e.id === p.id) {
          const last = recent.filter((r) => r.t > S.t - DAMAGE_MS), sum = (k) => last.filter((r) => r.kind === k).reduce((a, r) => a + r.n, 0);
          const k = S.ents.get(e.killer);
          out.falls.push({ min: +(S.t / 60000).toFixed(1), lvl: p.lvl, by: k ? `${k.role} ${k.name} ${k.lvl}` : 'ground', move: last.at(-1)?.by, marked: Math.round(sum('marked') / (sum('marked') + sum('strike') + sum('other') || 1) * 100) });
        }
        if (e.type === 'boss' && e.op === 'intro') { boss = { id: e.id, title: e.title, at: S.t, phases: 1 }; const m = S.ents.get(e.id); if (m) seen.set(e.id, { rift: m.rift, def: m.def, script: m.script, afx: m.afx, name: m.name }); }
        if (e.type === 'boss' && e.op === 'phase' && boss?.id === e.id) boss.phases = e.phase;
        if (e.type === 'boss' && e.op === 'down') {
          const m = seen.get(e.id);
          const sig = m ? `${m.def.id}/${[...Object.keys(m.script.moves)].join(',')}/${m.afx ?? ''}` : e.title;
          if (m?.rift) out.wardens.push({ who: m.def.id, name: m.name, sig, s: Math.round(e.ms / 1000) });
          else out.bosses.push({ who: e.title, s: Math.round(e.ms / 1000), min: Math.round(S.t / 60000), phases: e.phase });
        }
      }
      while (recent.length && recent[0].t < S.t - 60000) recent.shift();
      if (p.combatUntil > S.t) calmFrom = S.t;
      else if (S.t - calmFrom > out.calm) { out.calm = S.t - calmFrom; out.calmAt = { min: Math.round(S.t / 60000), q: out.now }; }
      if (S.t >= minute * 60000) { out.levels[minute] = p.lvl; minute++; }
      if (out.bagFull == null && p.inventory.length >= 40) out.bagFull = Math.round(S.t / 60000);
      if (S.t > minutes * 60000) throw new TimeUp();
    },
  });
  const { S, p } = bot;
  if (difficulty) { bot.tick(); bot.send({ t: 'records', op: 'difficulty', value: difficulty }); }
  const chapter = () => [...p.quests.values()].find((q) => q.chapter && !q.done);
  const place = (q) => S.youState(p).quests.find((x) => x.id === q.id)?.waypoint;
  try {
    for (let q; (q = chapter());) {
      out.now = q.id; out.chapters[q.id] ??= +(S.t / 60000).toFixed(2);
      bot.dress(); bot.shop();
      const at = place(q);
      if (!at) { bot.tick(); continue; }
      if (q.kind === 'talk') {
        const npc = S.npcs.find((n) => Math.hypot(n.x - at.x, n.z - at.z) < 0.1);
        bot.go(npc, 5);
        const e = bot.dialog(npc), pickd = e?.options?.find((o) => o.id.startsWith('story-'));
        if (pickd) bot.dialog(npc, pickd.id);
      } else if (q.kind === 'kill') {
        if (Math.hypot(p.x - at.x, p.z - at.z) > 24) { bot.go(at, 20); continue; }
        if (!bot.fight((m) => m.camp?.storyEncounter === q.encounter && m.camp.oath === q.oath)) bot.tick();
      } else { bot.go(at, 6); bot.send({ t: 'interact', id: `shrine:${q.shrine}` }); bot.tick(); }
    }
    out.chapters.done = +(S.t / 60000).toFixed(2);
    out.fallsInCampaign = out.falls.length;
    for (;;) {
      const all = bot.saga().available.map((x) => QUEST_BY_ID[x.id]);
      const q = all.find((x) => x.act) ?? all.find((x) => x.realm === oath) ?? all[0];
      if (!q) { for (let i = 0; i < 40; i++) bot.tick(); continue; }
      out.now = q.id;
      const t0 = S.t;
      bot.play(q.id, () => { const a = bot.saga().available.map((x) => QUEST_BY_ID[x.id]).find((x) => x.review || x.arc); bot.play(a.id, () => { throw new Error('nested wait'); }); });
      out.quests.push({ id: q.id, s: Math.round((S.t - t0) / 1000) });
    }
  } catch (e) { if (!(e instanceof TimeUp)) out.error = `${out.now}: ${String(e.message).slice(0, 400)}`; }
  out.now = undefined;
  const min = S.t / 60000, repeats = out.wardens.filter((w, i) => i && w.who === out.wardens[i - 1].who).length;
  return { ...out, minutes: +min.toFixed(1), kills: bot.log.kills, deaths: bot.log.deaths, fightShare: +(bot.log.fighting / S.t).toFixed(2), calm: Math.round(out.calm / 1000), rifts: bot.log.clears,
    wardenKinds: new Set(out.wardens.map((w) => w.who)).size, wardenSigs: new Set(out.wardens.map((w) => w.sig)).size, wardenRepeats: repeats, gold: p.gold, spent: p.spent ?? null, bag: p.inventory.length, violations: p.violations, lowest: +bot.log.low.toFixed(2) };
}

const isMain = process.argv[1]?.endsWith('stakes.mjs');
if (isMain) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
  const skills = arg('skill', Object.keys(SKILLS).join(',')).split(','), oaths = arg('oath', 'oath-09').split(','), classes = arg('cls', 'ninja,sorcerer').split(',');
  for (const skill of skills) for (const oath of oaths) for (const cls of classes) {
    const r = session({ skill, cls, oath, minutes: +arg('min', 40), seed: +arg('seed', 15015), difficulty: arg('difficulty', null) });
    if (process.argv.includes('--json')) { console.log(JSON.stringify(r)); continue; }
    const h = r.hurt.marked + r.hurt.strike + r.hurt.other || 1;
    console.log(`${skill} ${oath} ${cls}: ${r.minutes} min, falls ${r.deaths} (${(r.deaths / r.minutes * 60).toFixed(1)}/h, first 10 min ${r.falls.filter((f) => f.min < 10).length}), kills ${r.kills}, fighting ${Math.round(r.fightShare * 100)}%, longest calm ${r.calm}s ${r.calmAt?.q ?? ''}, lvl@10/20/30/40 ${[10, 20, 30, 40].map((m) => r.levels[m] ?? '-').join('/')}, campaign ${r.chapters.done ?? '-'} min, hurt marked ${Math.round(r.hurt.marked / h * 100)}% strike ${Math.round(r.hurt.strike / h * 100)}%, rifts ${r.rifts} wardens ${r.wardenKinds}k/${r.wardenSigs}s/${r.wardenRepeats} repeats, bag ${r.bag} full@${r.bagFull ?? '-'}, gold ${r.gold}, worst blow ${Math.round(r.worst * 100)}%, lowest ${Math.round(r.low * 100)}%, corr ${r.violations}${r.error ? ` ERROR ${r.error}` : ''}`);
    for (const f of r.falls) console.log(`   fell ${f.min}m L${f.lvl} to ${f.by} (${f.move}); ${f.marked}% marked`);
    for (const b of r.bosses) console.log(`   boss ${b.who} ${b.s}s at ${b.min}m, reached phase ${b.phases}`);
  }
}
