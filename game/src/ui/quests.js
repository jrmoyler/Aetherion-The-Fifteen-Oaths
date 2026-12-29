// Quest tracker fed by `quest` events and PlayerState.quests.
import { OATH_BY_ID } from '@shared/oaths.js';
import { witnessRecord } from './witnessRecord.js';
import { h, esc } from './dom.js';
import { ICONS } from './icons.js';
import { questMarker } from './kiln-markers.js';
import { kilnIcon } from './painted-icons.js';
import { objectiveGuidance, trackedObjective } from './questNavigation.js';
import { questTransition } from './hud-feedback.js';

const badge = q => h('span', { class: 'ae-task-badge', html: kilnIcon(questMarker(q)) });

export function createQuests(ui) {
  const { gs } = ui;
  const count = h('span', { class: 'n ae-num' }, '0');
  const head = h('button', { class: 'ae-quests__head', type: 'button', 'aria-expanded': 'false', html: `${ICONS.quest}<span>Covenant Tasks</span>` }, count);
  const list = h('div', { role: 'list' });
  const destination = h('span');
  const bearing = h('span', { class: 'ae-objective__bearing' });
  const objective = h('div', { class: 'ae-objective', hidden: true }, h('small', null, 'TRACKED OBJECTIVE'), destination, bearing);
  const el = h('div', { class: 'ae-quests is-collapsed', hidden: true }, head, objective, list);
  head.addEventListener('click', () => {
    const c = el.classList.toggle('is-collapsed');
    head.setAttribute('aria-expanded', c ? 'false' : 'true'); ui.sfx('click');
  });
  const journalClose = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close journal', html: ICONS.close });
  journalClose.addEventListener('click', () => ui.closeWindow('journal'));
  const journalObjective = h('section', { class: 'ae-journal__objective' });
  // Named afresh each time the page is unfolded: the device and the bindings may have changed.
  const controlWords = h('p'), controls = h('details', { class: 'ae-journal__controls' }, h('summary', null, 'Controls'), controlWords);
  const wordControls = () => { const on = ui.controls.device(), say = (text) => ui.controls.fill(text, on, 'no key');
    controlWords.textContent = on === 'touch'
      ? 'Move with the left stick and drag the world to look. Target selects an enemy. Hold Attack for repeated strikes. Tap Dodge to evade. When an interaction appears, tap its prompt.'
      : on === 'gamepad'
        ? say('The left stick moves and the right stick looks; push the left stick all the way to sprint. {targetNearest} targets the nearest foe and {target} the next. {slot0} attacks, {slot1}, {slot2}, {slot3} and {slot4} cast techniques, {slot5} casts your signature technique, and {ult} unleashes your Oath Ultimate once it is charged. {dodge} dodges, {interact} interacts. {covenant} opens your covenant, {wilds} your craft and {camp} your camps.')
        : say('{forward} {left} {back} {right} move, {sprint} sprints and dragging with the right mouse button turns the camera. {target} targets, {slot0} attacks, {slot1} to {slot4} cast techniques, {slot5} casts your signature technique, {ult} unleashes your Oath Ultimate once it is charged, {dodge} dodges and {interact} interacts. {covenant} opens your covenant, {wilds} your craft and {camp} your camps.'); };
  wordControls(); controls.addEventListener('toggle', wordControls);
  const record = h('section', { class: 'ae-witness-record', hidden: true });
  const journalTasks = h('div');
  const journal = h('div', { class: 'ae-window ae-panel ae-journal', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Story journal' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, 'Journal'), journalClose),
    h('div', { class: 'ae-journal__body ae-scroll' }, record, journalObjective, controls, journalTasks));
  const els = new Map();
  let tracked = null, elapsed = 0, journalSignature = '';
  ui.ctx.addUpdate?.((dt) => {
    if (!gs.inGame || !tracked) return;
    elapsed += dt; if (elapsed < .2) return; elapsed = 0;
    const guidance = objectiveGuidance(gs.pos(), gs.heading(), tracked.waypoint);
    bearing.textContent = guidance?.label || '';
  }, 61);

  function render(q) {
    let row = els.get(q.id);
    if (!row) {
      row = { el: h('div', { class: 'ae-quest', role: 'listitem' }) };
      els.set(q.id, row); list.append(row.el);
    }
    const goal = Number(q.goal) || 0; const prog = Math.min(goal || Infinity, Number(q.progress) || 0);
    row.el.classList.toggle('is-done', !!q.done);
    row.el.innerHTML = `<div class="qt"><span class="ae-task-badge">${kilnIcon(questMarker(q))}</span>${esc(q.title || 'Task')}</div>${q.text ? `<div class="qx">${esc(q.text)}</div>` : ''}
      ${goal ? `<div class="qp"><div class="ae-bar ae-bar--xp"><div class="ae-bar__fill" style="transform:scaleX(${(prog / goal).toFixed(3)})"></div></div><span class="ae-num">${prog} / ${goal}</span></div>` : ''}`;
  }

  // Progress ticks flash the row so a kill reads as advancing the task.
  function pulse(id) {
    const row = els.get(id)?.el; if (!row) return;
    row.classList.remove('is-advanced'); void row.offsetWidth; row.classList.add('is-advanced');
  }

  function refresh() {
    for (const q of gs.quests.values()) render(q);
    for (const [id, row] of els) if (!gs.quests.has(id)) { row.el.remove(); els.delete(id); }
    tracked = trackedObjective(gs.quests);
    if (!journal.hidden) renderJournal();
    objective.hidden = !tracked;
    destination.textContent = tracked ? (tracked.waypoint.label || tracked.title) : '';
    count.textContent = String([...gs.quests.values()].filter((q) => !q.done).length);
    el.hidden = gs.quests.size === 0 || !!tracked?.chapter;
  }

  function renderJournal() {
    const other = [...gs.quests.values()].filter(q => !q.done && q.id !== tracked?.id);
    const { wardDecision, campaignStep, campaignComplete, oath } = gs.you || {};
    const signature = JSON.stringify([wardDecision, campaignStep, campaignComplete, oath, tracked?.id, tracked?.objective, tracked?.text, questMarker(tracked), other.map(q => [q.id, q.title, q.text, questMarker(q)])]);
    if (signature === journalSignature) return;
    journalSignature = signature;
    const entry = witnessRecord(gs.you);
    record.hidden = !entry;
    if (entry) {
      const home = OATH_BY_ID[oath];
      const cell = (home?.index || 1) - 1;
      const art = h('div', { class: 'ae-dossier__landscape', 'aria-hidden': 'true' });
      art.style.backgroundPosition = (cell % 3) * 50 + '% ' + Math.floor(cell / 3) * 25 + '%';
      record.replaceChildren(art, h('small', { class: 'ae-story-objective__chapter' }, entry.kicker),
        h('h3', null, entry.title), h('p', null, entry.body));
    }
    const realm = OATH_BY_ID[oath || gs.character?.oath], banner = h('div', { class: 'ae-journal__banner', 'aria-hidden': 'true' });
    banner.style.backgroundImage = `url("${new URL(`./ui/realm/${(realm?.id ?? 'oath-09').slice(5)}.webp`, document.baseURI).href}")`;
    const pips = tracked?.storyTotal ? h('div', { class: 'ae-journal__pips', role: 'img', 'aria-label': `Step ${tracked.storyStep} of ${tracked.storyTotal}` },
      Array.from({ length: tracked.storyTotal }, (_, i) => h('i', { class: i + 1 < tracked.storyStep ? 'is-done' : i + 1 === tracked.storyStep ? 'is-now' : '' }))) : null;
    journalObjective.replaceChildren(...[
      banner, pips,
      h('small', { class: 'ae-story-objective__chapter' }, tracked?.storyTotal ? `${tracked.chapter} · ${tracked.storyStep} of ${tracked.storyTotal}` : tracked?.chapter || 'Current objective'),
      h('h3', null, badge(tracked), tracked?.objective || tracked?.waypoint?.label || tracked?.title || 'Explore the realms'),
      tracked?.text ? h('p', null, tracked.text) : campaignComplete
        ? h('p', null, 'Visit a warden for a bounty, hunt a regional guardian or travel to another attuned shrine.') : null,
      tracked?.waypoint || campaignComplete ? h('button', { type: 'button', class: 'ae-btn', onclick: () => ui.openWindow('map') }, tracked ? 'View destination on map' : 'Open world map') : null,
    ].filter(Boolean));
    journalTasks.replaceChildren(...other.map(q => h('section', { class: 'ae-quest' },
      h('h3', null, badge(q), q.title), h('p', null, q.text))));
  }

  return {
    el, journal, refresh, journalTasks, journalBody: journalTasks.parentElement,
    upsert(q) {
      if (!q?.id) return;
      const prev = gs.quests.get(q.id);
      const change = questTransition(prev, q);
      gs.quests.set(q.id, { ...prev, ...q });
      refresh();
      const moment = (o) => (ui.notify?.celebrate ? ui.notify.celebrate(o) : ui.toast(`${o.kicker}: ${o.title}`, 'good'));
      if (q.chapter) {
        if (change === 'chapterDone' && q.chapter === 'No Single Witness') {
          moment({ kind: 'chapter', kicker: 'Opening campaign complete · Oathbound', title: q.title,
            sub: 'The ward is sealed. Your home story continues in the journal.', oath: OATH_BY_ID[gs.you?.oath] });
        } else if (change === 'chapterDone' && q.chapter === 'A Second Witness') {
          moment({ kind: 'chapter', kicker: 'Act I complete', title: q.title,
            sub: 'Travel home from the map to show the seal to your Oathkeeper.', oath: OATH_BY_ID[gs.you?.oath] });
        } else if (change === 'chapterDone') moment({ kind: 'chapter', kicker: 'Chapter complete', title: q.chapter, sub: q.objective || q.title || '' });
        else if (change === 'done') moment({ kind: 'quest', kicker: `${q.chapter} · ${q.storyStep ?? ''}${q.storyTotal ? ` of ${q.storyTotal}` : ''}`.replace(/ · $/, ''), title: q.objective || q.title || 'Objective complete', sub: 'Objective complete' });
        else if (change === 'step' || change === 'new') ui.sfx('quest');
        if (q.done && !prev?.done) { gs.quests.delete(q.id); refresh(); }
        if (change === 'progress') pulse(q.id);
        return;
      }
      if (change === 'new') { ui.toast(`New task: ${q.title}`, 'info'); ui.sfx('quest'); }
      else if (change === 'done') {
        moment({ kind: 'quest', kicker: 'Task complete', title: q.title || 'Task', sub: q.text || '' });
        setTimeout(() => { const cur = gs.quests.get(q.id); if (cur?.done) { gs.quests.delete(q.id); refresh(); } }, 12000);
      } else if (change === 'progress') pulse(q.id);
    },
  };
}
