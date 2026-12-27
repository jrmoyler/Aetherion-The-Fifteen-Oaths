// Records: personal bests, streaks, feats and this world's leaderboard. Opens on the Records key (P by default),
// from the Menu on every device, and from the line under a rift or boss result.
import { h } from '../dom.js';
import { ICONS } from '../icons.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { ACHIEVEMENTS, DIFFICULTY } from '@shared/sim/records.js';
import { achievementRows, bossRows, fmtTime, riftRows, shareLine } from './recordsView.js';

export function createRecordsScreen(ui) {
  const { ctx, gs } = ui;
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close Records', html: ICONS.close });
  const sub = h('span', { class: 'ae-tb-sub' });
  const body = h('div', { class: 'cn-records__body ae-scroll' });
  const win = h('div', { class: 'ae-window ae-panel cn-records', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Records' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, 'Records'), sub, close), body);
  close.onclick = () => ui.closeWindow('records');
  let board = null, asked = 0, copied = 0;

  const tag = (text) => h('span', { class: 'cn-tag' }, text);
  const sec = (title, note, ...nodes) => h('section', { class: 'cn-sec' }, h('h3', null, title, note ? h('small', null, note) : null), ...nodes);
  const table = (heads, rows) => h('table', { class: 'cn-table' }, h('thead', null, h('tr', null, ...heads.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, ...rows));

  function draw() {
    const r = gs.you?.records ?? {}, hero = gs.character;
    const line = shareLine(hero, r, { level: gs.level, oathName: OATH_BY_ID[hero?.oath]?.name });
    const copy = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, performance.now() - copied < 2500 ? 'Copied' : 'Copy');
    copy.onclick = async () => {
      ui.sfx('click');
      try { await navigator.clipboard.writeText(line); copied = performance.now(); copy.textContent = 'Copied'; }
      catch { const sel = getSelection(), range = document.createRange(); range.selectNodeContents(said); sel.removeAllRanges(); sel.addRange(range); copy.textContent = 'Selected — copy it'; }
    };
    const said = h('p', null, line);
    const rifts = riftRows(r), bosses = bossRows(r), s = r.streaks ?? {}, feats = achievementRows(r), done = feats.filter((f) => f.done).length;
    const diff = DIFFICULTY[r.diff ?? 'standard'];
    sub.textContent = `${diff?.label ?? 'Standard'} difficulty · ${done}/${ACHIEVEMENTS.length} feats`;
    const streak = (label, e, note) => h('div', { class: 'cn-streak' }, h('b', null, String(e?.best ?? 0)), h('span', null, label), h('small', null, `now ${e?.cur ?? 0} · ${note}`));
    const others = (board ?? []).filter((b) => !b.me).length;
    body.replaceChildren(
      h('div', { class: 'cn-share' }, said, copy),
      sec('Fracture Rifts', 'best seal of each tier',
        rifts.length ? table(['Tier', 'Best time', 'Sealed', ''], rifts.map((x) => h('tr', null, h('td', null, `Tier ${x.tier}`), h('td', { class: 't' }, fmtTime(x.ms)), h('td', null, `${x.n}×`), h('td', null, x.noHit ? tag('Untouched') : null))))
          : h('p', { class: 'cn-empty' }, 'No rift sealed yet. Violet diamonds on the minimap are Fracture Rifts: walk into one and clear three waves before the timer ends. Your time is kept here.')),
      sec('Bosses', 'fastest kill, from the first blow',
        bosses.length ? table(['Boss', 'Best time', 'Felled', ''], bosses.map((x) => h('tr', null, h('td', null, x.name, x.herald ? tag('Herald') : x.warden ? tag('Rift') : x.place ? tag(x.place) : null), h('td', { class: 't' }, fmtTime(x.ms)), h('td', null, `${x.n}×`), h('td', null, x.rank ? tag(`Style ${x.rank}`) : null, x.noHit ? tag('Untouched') : null))))
          : h('p', { class: 'cn-empty' }, 'No boss felled yet. Each realm keeps one, and Heralds walk the land during world events: the map marks them.')),
      sec('Streaks', 'best ever, and where you stand now',
        h('div', { class: 'cn-streaks' }, streak('foes without falling', s.life, 'ends when you fall'), streak('rifts sealed in a row', s.seal, 'ends when a rift collapses'), streak('bosses without falling', s.hunt, 'ends when you fall'))),
      sec('Feats', `${done} of ${ACHIEVEMENTS.length}`,
        h('div', { class: 'cn-feats' }, ...feats.map((f) => h('div', { class: `cn-feat${f.done ? ' is-done' : ''}` }, h('strong', null, f.name), h('p', null, f.text), f.shards ? h('p', null, f.done ? `Paid ${f.shards} Weave Shards` : `Pays ${f.shards} Weave Shards`) : null,
          f.of && !f.done ? h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': f.of, 'aria-valuenow': f.have, 'aria-label': `${f.have} of ${f.of}` }, h('i', { style: { width: `${(f.have / f.of) * 100}%` } })) : null,
          f.of && !f.done ? h('p', null, `${f.have} / ${f.of}`) : null)))),
      sec('This world', board ? (others ? `${board.length} wayfarers` : 'you are alone here') : 'asking the realm…',
        !board ? h('p', { class: 'cn-empty' }, ctx.net?.connected === false ? 'Not connected. The standings return with the world.' : 'Waiting for the standings.')
          : table(['', 'Wayfarer', 'Deepest rift', 'Bosses', 'Untouched', 'Feats', 'Streak'], board.map((b, i) => h('tr', { class: b.me ? 'is-me' : null },
            h('td', null, String(i + 1)), h('td', null, `${b.name}${b.me ? ' (you)' : ''}`), h('td', { class: 't' }, b.top ? `T${b.top} · ${fmtTime(b.topMs)}` : '—'),
            h('td', null, String(b.bosses)), h('td', null, String(b.flawless)), h('td', null, String(b.ach)), h('td', null, String(b.streak))))),
        board && !others ? h('p', { class: 'cn-empty' }, 'Standings compare everyone in the same world. Host one from the title screen and they fill with your friends.') : null),
    );
  }
  function ask() {
    if (performance.now() - asked < 1500) return;
    asked = performance.now();
    if (ctx.net?.send?.({ t: 'records', op: 'board' }) === false) { board = board ?? null; }
  }
  ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'records' && Array.isArray(e.board)) { board = e.board; if (!win.hidden) draw(); } });
  ctx.bus.on('net:you', () => { if (!win.hidden) queueMicrotask(draw); });
  return { win, onOpen() { draw(); ask(); }, draw };
}
