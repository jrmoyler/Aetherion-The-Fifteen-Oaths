import { trialFor, trialHeight, medalFor } from '@shared/ward-trials.js';
import { echoKey, readEcho, addSample } from '../core/trialEcho.js';
import { createFieldStats } from '../core/fieldStats.js';
import { createCourse } from '../three/trialCourse.js';
import { objectiveGuidance } from './questNavigation.js';
import { h, prefersReducedMotion } from './dom.js';

export const seconds = ms => (ms / 1000).toFixed(2) + 's';
const write = (node, value) => { if (node.textContent !== value) node.textContent = value; };

export function trialHud(ui) {
  const { ctx, gs, root } = ui;
  const title = h('small'), target = h('strong', { 'aria-live': 'polite' });
  const time = h('b'), cue = h('span'), fill = h('i');
  const panel = h('aside', { hidden: true, class: 'ae-clock', 'aria-label': 'District trial' },
    title, time, target, cue, fill);
  root.append(panel);
  let run, resultUntil = 0;
  const reports = new Map();
  function start(trial, visit) {
    const key = echoKey(gs.character || gs.you, trial.n);
    let record;
    try { record = readEcho(localStorage, key, visit.best); } catch { /* private storage */ }
    run = {
      n: trial.n, start: trial.startedAt, course: createCourse(ctx.scene), spec: trialFor(trial.n),
      previous: visit.best, runs: visit.runs || 0, record, key, samples: [], stats: createFieldStats(18000),
      frame: 0, index: -1
    };
    resultUntil = 0;
    panel.title = 'Time limit ' + seconds(run.spec.limit + (trial.extra || 0));
  }
  function finish(visit, now) {
    const { n, spec, previous, runs, course, stats, samples, key } = run;
    course.dispose();
    run = null;
    if (!(visit?.runs > runs && visit.last)) return;
    const best = !previous || previous > visit.best;
    if (best && samples.length >= 2) {
      try { localStorage.setItem(key, JSON.stringify({ best: visit.best, samples })); } catch { /* optional */ }
    }
    const report = stats.snapshot();
    if (report) reports.set(n, report);
    write(title, spec.name);
    write(target, medalFor(n, visit.last) + (best ? ' · Personal best' : ' · Finish'));
    write(time, seconds(visit.last));
    write(cue, previous ? (visit.last > previous ? '+' : '') + seconds(visit.last - previous) : 'First clear');
    fill.style.transform = 'scaleX(1)';
    panel.classList.remove('urgent');
    resultUntil = now + 4500;
    ui.sfx('questDone');
  }
  function update(dt) {
    const book = gs.you?.districts;
    const trial = gs.inGame && book?.trial;
    if (!run && !trial && !resultUntil) return;
    const stamp = performance.now();
    if (run && (!trial || trial.startedAt !== run.start || trial.n !== run.n))
      finish(book?.visits?.[run.n], stamp);
    if (trial && !run) start(trial, book.visits[trial.n]);
    if (resultUntil && (!gs.inGame || stamp >= resultUntil)) resultUntil = 0;
    panel.hidden = ui.anyWindow() || !(run || resultUntil);
    root.classList.toggle('is-racing', !panel.hidden);
    if (!run) return;

    const now = ctx.net.serverTime(), elapsed = now - run.start;
    const active = !panel.hidden && dt > 0 && !document.hidden && elapsed >= 0;
    if (active && run.frame) run.stats.record(stamp - run.frame);
    run.frame = active ? stamp : 0;
    const pos = gs.pos(), { spec } = run, point = spec.points[trial.index];
    if (!point) return;
    addSample(run.samples, elapsed, pos);
    run.course.update(trial, spec, now, pos, trialHeight(trial, now), prefersReducedMotion(), run.record);
    if (trial.index !== run.index) {
      if (run.index >= 0) ui.sfx('confirm');
      run.index = trial.index;
      write(title, spec.name + ' · ' + (trial.index + 1) + '/' + spec.points.length);
    }
    const guide = objectiveGuidance(pos, gs.heading(), point);
    const holding = point.hold && trial.enteredAt != null;
    const progress = holding ? Math.max(0, Math.min(1, (now - trial.enteredAt) / point.hold)) : 0;
    const left = Math.max(0, spec.limit + (trial.extra || 0) - elapsed); // extra: the longer glass (shared/sim/rescue.js)
    const direction = !guide || guide.distance <= point.radius ? (point.hold ? 'Hold here' : 'On mark') :
      (Math.abs(guide.angle) > 145 ? 'Behind' : Math.abs(guide.angle) < 25 ? 'Ahead' : guide.angle > 0 ? 'Right' : 'Left')
      + ' · ' + Math.ceil(guide.distance) + ' m';
    write(target, elapsed < 0 ? 'Stay at the gate' : point.label);
    const timer = left <= 10000 ? seconds(left) + ' left' : seconds(elapsed);
    write(time, elapsed < 0 ? String(Math.ceil(-elapsed / 1000)) : timer);
    write(cue, elapsed < 0 ? 'Get ready' : holding ? 'Hold · ' + Math.floor(progress * 100) + '%' : direction);
    panel.classList.toggle('urgent', left < 10000);
    fill.style.transform = 'scaleX(' + ((trial.index + progress) / spec.points.length) + ')';
  }
  const off = ctx.addUpdate(update, 60);
  return {
    reports,
    dispose() {
      off?.();
      run?.course.dispose();
      panel.remove();
      root.classList.remove('is-racing');
    }
  };
}
