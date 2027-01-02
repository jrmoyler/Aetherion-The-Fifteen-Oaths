// What the war-ground window, its tracker and its prompts say. Plain data: no DOM, no clock of its own.
import { GROUNDS, GROUND_BY_ID, LIVE, PHASES, STAKES, WARS, WORKS, townsOf } from '../../../shared/wars.js';

export const SIDE_COLOR = ['#e0785a', '#5fb7bf', '#e2bd55'];
export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const PHASE_WORD = { registration: 'Signing up', muster: 'Mustering', routing: 'Mustering', assault: 'Assault', occupation: 'Hold the courtyard', contest: 'Contest', multi_front: 'Contest', settlement: 'Settled', resolution: 'Settled', reconstruction: 'Being set right' };
export const phaseWord = (phase) => PHASE_WORD[phase] ?? 'Open';
const DUTY = {
  siege: ['Break the gate or the cracked wall: strike it, or crew the trebuchet. Then stand alone in the ring by the hourglass until it has run.', 'Mend what they break and hold the ring by the hourglass. Your east door opens for you alone. The trebuchet can be broken.'],
  nodes: 'Stand alone at a post until your cloth is up. Every post you hold scores. A load from your cart to a post you hold scores 8.',
  three: 'Stand alone at a cairn until your cloth is up. Every cairn you hold scores. The one across from your camp counts double for you.',
};
const HOLD = ['Stand in the ring by the hourglass with no warden in it, until the glass has run.', 'Stand in the ring by the hourglass: while you are in it, the glass does not run for them.'];
export const dutyOf = (g, side) => (g.mode === 'siege' ? DUTY.siege[side] : DUTY[g.mode]);

/** The prompt at one thing on the ground, or null. */
export function warAction(e, you) {
  const m = you?.wars?.match, send = { t: 'interact', id: e.id };
  if (e.sub === 'board' || e.sub === 'banner') return m && !m.over ? null : { label: e.sub === 'board' ? 'Read the muster stone' : 'See who holds this ground', open: 'wars' };
  if (!m || m.f !== e.f || !LIVE.has(m.phase) || m.over || m.act) return null;
  const s = m.side, stock = m.sides[s]?.stock ?? 0, idle = (label, why) => ({ label, idle: true, why: why ?? label });
  switch (e.sub) {
    case 'engine':
      if (s === 1) return e.stage === 'broken' ? null : { label: 'Break the trebuchet', send };
      if (e.stage === 'broken') return { label: 'Set the trebuchet right', send };
      if (Object.values(m.pieces).every((p) => p.stage === 'breached')) return null;
      if (stock < 1) return idle('No stones left: bring some from a supply cart');
      return e.stage === 'loading' ? idle('The arm is coming down') : { label: `Loose a stone at ${m.aim === 'wall' ? 'the cracked wall' : 'the gate'} (${stock} left)`, send };
    case 'gate': case 'wall': {
      const p = m.pieces?.[e.sub]; if (s !== 1 || !p || p.stage === 'breached' || p.hp >= 100) return null;
      return !p.left ? idle('It has taken all the mending it can') : stock < 1 ? idle('Nothing left to mend with: bring timber from a supply cart') : { label: `Mend ${GROUND_BY_ID[e.f].pieces[e.sub].name} (${stock} left)`, send };
    }
    case 'depot': return m.load || (e.side != null && e.side !== s) ? null : e.n > 0 ? { label: 'Take a load', send } : idle('The cart is empty');
    case 'store': return e.side !== s ? null : m.load ? { label: 'Set the load down', send } : null;
    case 'node': return !m.load ? null : e.side === s ? { label: 'Deliver the load', send } : idle('Your side must hold this post first');
    default: return null;
  }
}

/** The tracker: {title, left, line, rows:[{name, text, share, color, mine}], note} or null outside a match. */
export function trackerView(w, now) {
  const m = w?.match ?? w?.watch;
  if (!m) {
    const r = w?.grounds?.find((g) => g.phase === 'registration' && g.seats.some((s) => s.me)); if (!r) return null;
    const g = GROUND_BY_ID[r.id], me = r.seats.find((s) => s.me);
    return { title: g.name, phase: phaseWord('registration'), left: clock(r.until - now), line: `The muster leaves in a moment. You stand with the ${g.sides[me.side]}.`, rows: [], note: me.ready ? 'Waiting for the others' : null };
  }
  const g = GROUND_BY_ID[m.f], rows = [], row = (i, text, share) => rows.push({ name: g.sides[i], text, share, color: SIDE_COLOR[i], mine: i === m.side });
  if (m.pieces) {
    if (m.phase === 'occupation') row(0, `${Math.floor(m.hold)} of ${m.need} s`, m.hold / m.need);
    else for (const k of ['gate', 'wall']) rows.push({ name: k === 'gate' ? 'Gate' : 'Cracked wall', text: m.pieces[k].stage === 'breached' ? 'down' : `${m.pieces[k].hp}%`, share: m.pieces[k].hp / 100, color: SIDE_COLOR[1] });
  } else m.sides.forEach((s, i) => row(i, `${s.score}`, Math.min(1, s.score / g.goal)));
  const on = m.side == null, s = m.sides[m.side], bits = [];
  if (on) bits.push(`Standing: ${m.sides.map((q) => `${q.up} of ${q.all}`).join(', ')}`);
  else if (LIVE.has(m.phase)) {
    if (m.load) bits.push(g.stores ? 'You carry a load: bring it to your store' : 'You carry a load: bring it to a post you hold');
    if (s.stock != null && !m.load) bits.push(`${m.side === 0 ? 'Stones' : 'Repairs'} left: ${s.stock}`);
    if (m.fallback) bits.push('Your camp is beset: you rise at the second one');
    if (m.shield) bits.push('Sheltered until you strike');
    if (m.eyes) bits.push(`${m.eyes} looking on`);
  }
  const line = m.result ? resultLine(g, m) : m.phase === 'reconstruction' ? 'You are free to go.' : on ? 'You are looking on. Nobody here can touch you, nor you them.' : m.phase === 'occupation' ? HOLD[m.side] : dutyOf(g, m.side);
  return { title: g.name, phase: phaseWord(m.phase), left: m.until > now ? clock(m.until - now) : m.phase === 'occupation' ? 'Overtime' : '0:00', line, rows, note: bits.join('. ') || null };
}
export const resultLine = (g, m) => { const r = m.result ?? m; return r.winner < 0 ? 'Nobody won the ground.' : `The ${g.sides[r.winner]} won${r.winner === m.side ? '. Your side' : ''}.`; };

/** Everything the window shows for one ground. */
export function groundView(id, w, { now = 0, pos = null, materials = {}, level = 1 } = {}) {
  const g = GROUND_BY_ID[id] ?? GROUNDS[0], s = w?.grounds?.find((x) => x.id === g.id) ?? { seats: [] }, me = s.seats.find((x) => x.me) ?? null, mine = w?.match?.f === g.id ? w.match : null, eye = !w?.match && w?.watch?.f === g.id, elsewhere = w?.grounds?.some((x) => x.id !== g.id && x.seats.some((q) => q.me));
  const running = !!s.phase && s.phase !== 'registration', closing = running && !LIVE.has(s.phase) && !['muster', 'routing'].includes(s.phase);
  const state = mine ? (mine.over ? 'over' : 'in') : eye ? 'watch' : me ? 'signed' : s.rest || closing ? 'rest' : running ? 'late' : 'open';
  const why = level < WARS.level ? `Opens at level ${WARS.level}` : elsewhere ? 'You are signed up at another ground' : state === 'rest' ? 'Being set right' : null;
  return {
    id: g.id, name: g.name, title: g.title, what: g.what, tie: g.tie, state, why, me, practice: s.practice, ready: !!me?.ready,
    far: pos ? Math.round(Math.hypot(g.x - pos.x, g.z - pos.z)) : null,
    when: state === 'rest' ? (s.rest ? `Open again in ${clock(s.rest - now)}` : 'Open again shortly') : s.phase ? `${phaseWord(s.phase)}, ${clock(s.until - now)}` : 'Open',
    sides: g.sides.map((name, n) => ({ n, name, color: SIDE_COLOR[n], duty: g.mode === 'siege' ? dutyOf(g, n) : null, people: s.seats.filter((q) => q.side === n).map((q) => (q.me ? 'You' : q.name)), places: g.team, full: s.seats.filter((q) => q.side === n && !q.me).length >= g.team, mine: me?.side === n })),
    duty: g.mode === 'siege' ? null : dutyOf(g, 0),
    canWatch: running && !closing && !mine && !eye && !me && !elsewhere && level >= WARS.level,
    work: s.lease ? { now: WORKS.find((k) => k.id === s.lease.work) ?? WORKS[0], pick: s.lease.pick ? WORKS : null } : null,
    lease: s.lease ? { text: `${s.lease.mine ? 'You hold' : `${s.lease.holder} hold${/ more$/.test(s.lease.holder) ? '' : 's'}`} this ground for another ${hours(s.lease.until - now)}.`, mine: s.lease.mine } : null,
    stakes: [STAKES.win.replace('both towns beside it sell', `${townsOf(g)} sell`), STAKES.lose, STAKES.leave], pay: w?.full === false ? 'You have had your full reward for today. Further matches pay a third.' : null,
    pledge: g.stock && state === 'open' ? g.sides.map((_, n) => { const kind = n === 0 ? 'stone' : 'timber', have = Math.floor((materials[kind] ?? 0) / WARS.perPledge); return { kind, max: Math.min(WARS.pledgeMax, have), per: WARS.perPledge }; }) : null,
    length: Math.round(g.contestMs / 60000), step: s.phase ? PHASES[g.mode].indexOf(s.phase) : -1,
  };
}
const day = (ms) => { const n = Math.floor(ms / 864e5); return ms < 3600e3 ? 'Just now' : ms < 864e5 ? `${Math.floor(ms / 3600e3)} h ago` : n === 1 ? 'Yesterday' : `${n} days ago`; };
/** The book: what was fought, who held what, and one hero's own record. To be read; it pays nothing. */
export function bookView(b, now) {
  if (!b) return null; const me = b.me, left = Math.max(1, Math.ceil((b.ends - now) / 864e5)), of = (won, fought) => `${won} won of ${fought}`;
  return {
    season: `This season ends in ${left === 1 ? 'a day' : `${left} days`}. Nothing is lost when it does, and nothing is paid for it.`,
    mine: me.fought ? [['Standing', `${me.standing}`], ['This season', of(me.season.won, me.season.fought)], ['In all', `${of(me.won, me.fought)}${me.drawn ? `, ${me.drawn} drawn` : ''}`], ...GROUNDS.filter((g) => me.by[g.id]?.[0]).map((g) => [g.name, of(me.by[g.id][1], me.by[g.id][0])]), ['Most done in one match', `${me.best}`]] : null,
    past: b.past.map((r) => { const g = GROUND_BY_ID[r.f]; return { when: day(now - r.at), ground: g.name, what: r.winner < 0 ? 'Nobody won' : `The ${g.sides[r.winner]} won${r.holder ? `: ${r.holder}` : ''}` }; }),
    seasons: b.seasons.map((s) => ({ name: s.n === b.season ? 'This season' : s.n === b.season - 1 ? 'Last season' : 'The season before', rows: GROUNDS.filter((g) => s.f[g.id]).map((g) => { const r = s.f[g.id], top = Object.entries(r.by).sort((x, y) => y[1] - x[1])[0]; return [g.name, `${r.m} ${r.m === 1 ? 'match' : 'matches'}${top ? `. Won most by ${top[0]} (${top[1]})` : ''}`]; }) })),
  };
}
const hours = (ms) => { const n = Math.ceil(ms / 3600e3); return n <= 1 ? 'hour' : `${n} hours`; };
