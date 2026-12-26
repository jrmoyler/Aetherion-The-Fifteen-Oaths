import { drawCast } from './liveRender.js';
import { fixtures, attachFoundry, liveCatalog, registerCreation } from './live.js';
import { load as loadCreation } from './creations.js';
import { createSupportTarget } from './supportTarget.js';
import './liveBar.css';

export function installLiveBar(app, launcher) {
  const manager = app.combat.manager;
  const live = attachFoundry(manager, {
    available: () =>
      app.combat.enabled &&
      !app.paused &&
      app.character.root.visible &&
      !app._summonOut() &&
      !app.locomotion.dashing &&
      app.dummies.group.visible &&
      app.duel?.mode !== 'duel',
  });
  const views = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const bar = document.createElement('section');
  bar.setAttribute('aria-label', 'Foundry live');
  bar.id = 'foundry-live';
  launcher.setAttribute('aria-controls', bar.id);
  launcher.setAttribute('aria-expanded', 'true');
  function toggle() {
    bar.hidden = !bar.hidden;
    launcher.setAttribute('aria-expanded', String(!bar.hidden));
    if (bar.hidden) launcher.focus();
    else picker.focus();
  }
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', 'Foundry ability');
  const info = document.createElement('div');
  const actions = document.createElement('div');
  const support = createSupportTarget(app);
  const shortcuts = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Quick casts';
  shortcuts.append(summary);
  bar.append(status, picker, info, actions, shortcuts);
  const byId = new Map(liveCatalog.map(d => [d.uid, d]));
  for (const d of liveCatalog)
    picker.add(new Option(d.name + ' · ' + d.element, d.uid));
  let message = liveCatalog.length + ' abilities';
  function button(parent, label, press) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = press;
    parent.append(b);
    return b;
  }
  function cast() {
    const d = byId.get(picker.value);
    const result = live.cast(d.uid);
    message = result.ok ? d.name : result.reason === 'target'
      ? d.target === 'ally' ? 'Deploy an ally in range' : 'Move closer to a target'
      : result.reason;
  }
  const trigger = button(actions, 'Cast', cast);
  button(actions, 'Cancel casts', () => {
    live.cancel();
    message = 'Cancelled';
  });
  button(actions, 'Hide', toggle);
  const deploy = button(actions, 'Deploy ally', () => {
    message = support.deploy() ? 'Ally deployed' : 'Unavailable';
  });
  // Spellbook creations are compiled and joined on first use.
  function known(uid) {
    if (byId.has(uid)) return true;
    const found = loadCreation(uid);
    if (!found) return false;
    const d = registerCreation(found.compiled);
    byId.set(uid, d);
    picker.add(new Option('★ ' + d.name + ' · ' + d.element, uid));
    return true;
  }
  function select(uid) {
    if (!known(uid)) {
      message = 'That creation is no longer in the spellbook';
      return false;
    }
    picker.value = uid;
    const d = byId.get(uid);
    info.textContent = [d.delivery, d.target, d.range + ' m', d.energy + ' energy'].join(' · ');
    trigger.title = 'Cast ' + d.name;
    deploy.hidden = d.target !== 'ally';
    return true;
  }
  picker.onchange = () => select(picker.value);
  select(fixtures[0]);
  for (const uid of fixtures)
    button(shortcuts, byId.get(uid).name, () => { select(uid); cast(); });
  bar.addEventListener('keydown', e => {
    if (e.key === 'Escape') toggle();
    e.stopPropagation();
  });
  document.body.append(bar);
  return {
    toggle,
    show(uid) {
      if (!select(uid)) return false;
      if (bar.hidden) toggle();
      else picker.focus();
      return true;
    },
    /** Select and cast in one step (the main spellbook's card click). */
    cast(uid) {
      if (!select(uid)) return { ok: false, reason: message };
      if (bar.hidden) toggle();
      cast();
      return { ok: message === byId.get(uid).name, reason: message };
    },
    trace: live.trace,
    commands: live.commands,
    update() {
      const states = live.view();
      for (const [id, v] of views)
        if (!states.some((s) => s.id === id)) {
          v.dispose();
          views.delete(id);
        }
      for (const s of states) {
        if (!views.has(s.id)) views.set(s.id, drawCast(app, s));
        views.get(s.id).update(s, reduced.matches);
      }
      const hp = support.update();
      if (bar.hidden) return;
      const line =
        'Foundry · ' +
        Math.floor(manager.mechanics.actor('caster').energy) +
        ' energy · ' +
        (app.duel?.mode === 'duel' ? 'Practice only' : message) +
        (hp && !deploy.hidden ? ' · ally ' + hp : '');
      if (status.textContent !== line) status.textContent = line;
    },
    dispose() {
      support.dispose();
      live.dispose();
      for (const v of views.values()) v.dispose();
      views.clear();
      bar.remove();
    },
  };
}
