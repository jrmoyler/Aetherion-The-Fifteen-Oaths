// Records as rows and lines of text. No DOM here: tested in node.
import { ACHIEVEMENTS, DIFFICULTY } from '../../../../shared/sim/records.js';

/** 72400 -> "1:12.4"; under a minute -> "48.2 s". */
export function fmtTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const tenths = Math.round(ms / 100), m = Math.floor(tenths / 600), s = (tenths % 600) / 10;
  return m ? `${m}:${s.toFixed(1).padStart(4, '0')}` : `${s.toFixed(1)} s`;
}
/** Signed difference against a best: "−3.2 s" is faster. */
export function fmtDelta(ms, best) {
  if (!Number.isFinite(ms) || !Number.isFinite(best) || best <= 0) return '';
  const d = (ms - best) / 1000;
  return `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)} s`;
}
/** Where a run stands against the best at this moment: {text, ahead} or null without a best. */
export function pace(elapsedMs, bestMs) {
  if (!Number.isFinite(bestMs) || bestMs <= 0 || !Number.isFinite(elapsedMs)) return null;
  const left = bestMs - elapsedMs;
  return left >= 0 ? { ahead: true, text: `best ${fmtTime(bestMs)} · ${fmtTime(left)} to beat it` } : { ahead: false, text: `best ${fmtTime(bestMs)} · ${fmtTime(-left)} over` };
}

export const riftRows = (records) => Object.entries(records?.rifts ?? {}).map(([tier, e]) => ({ tier: Number(tier), ms: e.ms, n: e.n, noHit: !!e.noHit })).sort((a, b) => b.tier - a.tier);
// A boss met in the story and the same boss in its lair are two fights with two clocks. The story's carries a word for it in its key.
const TOLD = /(^|[:|])(story|saga|tale|quest|chapter)(?=[:|]|$)/;
const told = (key, e) => e?.story === true || TOLD.test(key);
/** 'Story' or 'Lair' where both kinds are on the page; null where there is nothing to tell apart. */
const place = (key, e, split) => (told(key, e) ? 'Story' : split && !/^(herald|warden):/.test(key) ? 'Lair' : null);
export const bossRows = (records) => Object.entries(records?.bosses ?? {}).map(([key, e], _, all) => ({ key, place: place(key, e, all.some(([k, x]) => told(k, x))), name: e.name, ms: e.ms, n: e.n, noHit: !!e.noHit, ...(e.rank && { rank: e.rank }), herald: key.startsWith('herald:'), warden: key.startsWith('warden:') })).sort((a, b) => a.ms - b.ms);

/** Every achievement with how far along it is. */
export function achievementRows(records) {
  const r = records ?? {}, g = r.prog ?? {}, s = r.streaks ?? {};
  const have = {
    'seal-streak': s.seal?.best, 'five-bosses': new Set(Object.keys(r.bosses ?? {}).filter((k) => !/^(herald|warden):/.test(k)).map((k) => k.replace('story:', ''))).size, 'life-25': s.life?.best, dodges: g.dodges,
    'all-reactions': g.reactions?.length, 'all-classes': g.classes?.length, 'five-shrines': g.shrines, 'all-shrines': g.shrines,
  };
  return ACHIEVEMENTS.map((a) => {
    const at = r.ach?.[a.id] ?? 0;
    return { ...a, at, done: !!at, have: a.of ? Math.min(a.of, at ? a.of : have[a.id] ?? 0) : null };
  });
}

/** One line a player can paste anywhere. */
export function shareLine(hero, records, { level, oathName } = {}) {
  const r = records ?? {}, rifts = riftRows(r), bosses = bossRows(r).filter((b) => !b.warden), done = Object.keys(r.ach ?? {}).length;
  const parts = [`${hero?.name ?? 'Wayfarer'}${level ? ` (level ${level}${oathName ? `, ${oathName}` : ''})` : ''}`];
  if (rifts.length) parts.push(`tier ${rifts[0].tier} rift in ${fmtTime(rifts[0].ms)}${rifts[0].noHit ? ' untouched' : ''}`);
  if (bosses.length) parts.push(`${bosses.length} boss${bosses.length === 1 ? '' : 'es'} felled, fastest ${bosses[0].name} in ${fmtTime(bosses[0].ms)}${bosses[0].noHit ? ' untouched' : ''}`);
  if (r.streaks?.life?.best >= 10) parts.push(`${r.streaks.life.best} foes without falling`);
  parts.push(`${done}/${ACHIEVEMENTS.length} feats`);
  if (r.diff && r.diff !== 'standard') parts.push(DIFFICULTY[r.diff]?.label ?? r.diff);
  return `${parts.join(' · ')} — Aetherion: The Fifteen Oaths`;
}
