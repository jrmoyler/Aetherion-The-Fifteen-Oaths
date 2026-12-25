/**
 * Metamorphosis Lab — the Mutation Laboratory.
 *
 * Every experiment runs on the integrated runtime: a real CombatStateManager
 * (UCSM), a real Genesis ElementalWorldEngine and a real Catalyst
 * CombatWorldBridge, wired to the MutationEngine exactly as the headless
 * scenarios and the live arena are (simulation.js). Reaction products are
 * injected the legitimate way — two UCSM terrain impacts that Catalyst
 * resolves — and world state through Genesis deposits. The compatibility
 * matrix is computed at open time from the runtime registry and graph.
 *
 * Nothing in the Lab writes presets, catalog entries or storage.
 */
import { ELEMENT_IDS, ELEMENT_LABEL } from '../combat/ucsm/ontology.js';
import { FAMILIES, MICRO, MILLI } from './schema.js';
import { MUTATION_GRAPH } from './graph.js';
import { CASTABLES } from './data/castables.js';
import { createGenomeRegistry } from './genome.js';
import { createSimulation } from './simulation.js';
import { compatibilityMatrix, CODE_STATUS } from './compatibility.js';
import { SCENARIOS } from './scenarios.js';
import { PROBES, pickCastable, probeCarrier } from './probes.js';
import { createMutationStage } from './labStage.js';
import { PALETTE } from './presentation.js';
import { newMutation, refine as refineMutation, score as scoreMutation, publish as publishMutation, load as loadSaved, useDraft, probeFor, QUALITY_BAR } from './quality.js';
import { isCreationId } from './graph.js';
import './lab.css';
import { labDock } from '../ui/labDock.js';

const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, ...(cls ? { className: cls } : {}) });
const pct = v => (v * 100).toFixed(0) + '%';
const mu = v => (v / MICRO).toFixed(2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = n => '#' + n.toString(16).padStart(6, '0');
const STATUS_LABEL = { supported: 'Supported', conditional: 'Conditional', unsupported: 'Unsupported', 'not-validated': 'Not yet validated' };
const QUICK = { fusion: 'confluence', bifurcation: 'leader-fork', transmutation: 'hollow-conversion' };

export function installMetamorphosisLab(app = {}, { registry = createGenomeRegistry(CASTABLES), live = null } = {}) {
  const graph = MUTATION_GRAPH;
  const castables = [...registry.values()].sort((a, b) => (a.uid < b.uid ? -1 : 1));
  const shell = document.createElement('dialog');
  shell.className = 'meta-lab';
  shell.setAttribute('aria-labelledby', 'meta-heading');
  shell.innerHTML = `
<header><div><small>Ability Matrix / Project Metamorphosis</small><h1 id="meta-heading">Mutation Laboratory</h1></div><button data-close aria-label="Close laboratory">Close</button></header>
<div class="ml-layout">
<section class="ml-work">
  <div class="ml-stage"></div>
  <div class="ml-transport">
    <button data-cast class="ml-primary">Cast</button><button data-play>Run</button><button data-step>Step</button><button data-step10>Step 10</button>
    <label class="ml-inline">Speed<select data-speed><option value="0.25">¼×</option><option value="0.5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label>
    <button data-replay>Replay</button><button data-reset>Reset</button>
  </div>
  <p class="ml-status" role="status"></p>
  <output class="ml-metrics"></output>
  <nav aria-label="Inspector panels">
    <button data-view="phenotype" aria-pressed="true">Phenotype</button><button data-view="eligibility">Eligibility</button><button data-view="refusals">Refusals</button>
    <button data-view="lineage">Lineage</button><button data-view="accounting">Resources</button><button data-view="changes">Before / after</button>
    <button data-view="matrix">Compatibility</button><button data-view="arena">Live arena</button>
  </nav>
  <div class="ml-inspect" tabindex="0"></div>
</section>
<section class="ml-settings" aria-label="Experiment controls">
  <fieldset class="ml-create"><legend>Create a new mutation</legend>
    <div class="ml-row"><label>Element<select data-c-element></select></label><label>Family<select data-c-family><option value="">Any family</option></select></label></div>
    <label>Name<input data-c-name maxlength="40" placeholder="Generated"></label>
    <div class="ml-row ml-create-actions"><button data-c-new>New mutation</button><button data-c-polish>Polish to the bar</button><button data-c-save class="ml-save">Add to spellbook</button></div>
    <output data-c-quality class="ml-quality">Make a mutation to score it</output><ul data-c-notes class="ml-notes"></ul>
    <small>Every mutation is scored out of 10 from real probe runs. Only ${QUALITY_BAR} or better can be saved; new mutations are polished to the bar before you see them.</small>
  </fieldset>
  <label>Scenario<select data-scenario><option value="">Custom experiment</option></select></label>
  <div class="ml-quick"><button data-quick="fusion">Fusion test</button><button data-quick="bifurcation">Bifurcation test</button><button data-quick="transmutation">Transmutation test</button></div>
  <fieldset><legend>Carrier cast</legend>
    <div class="ml-row"><label>Element<select data-element></select></label><label>Castable<select data-castable></select></label></div>
    <div class="ml-row"><label>Stability<input data-stability type="range" min="0.1" max="1" step="0.05" value="1"></label><label>Seed<input data-seed type="number" min="0" max="4294967295" step="1" value="7"></label></div>
  </fieldset>
  <fieldset><legend>Modifiers</legend>
    <div class="ml-row"><label>Family<select data-family><option value="">All 15 families</option></select></label><label>Application<select data-order><option value="simultaneous">Simultaneous</option><option value="sequential">Sequential</option></select></label></div>
    <button data-equip>Equip carrier and modifiers in arena</button>
    <div class="ml-mods" role="group" aria-label="Signature modifiers"></div>
  </fieldset>
  <fieldset><legend>Second cast (collision)</legend>
    <div class="ml-row"><label>Castable<select data-other><option value="">None</option></select></label><label>Caster<select data-owner><option value="ally">Ally</option><option value="rival">Rival</option></select></label></div>
    <div class="ml-row"><label>Resistance<input data-resistance type="range" min="0" max="1" step="0.05" value="0"></label><button data-cast-other>Cast second</button></div>
  </fieldset>
  <fieldset><legend>World and reactions</legend>
    <div class="ml-row"><label>Ground element<select data-ground></select></label><label>Moisture<input data-moisture type="range" min="-1" max="1" step="0.1" value="0"></label></div>
    <div class="ml-row"><label>Temperature<input data-temperature type="range" min="-1" max="1" step="0.1" value="0"></label><label>Charge<input data-charge type="range" min="-1" max="1" step="0.1" value="0"></label></div>
    <button data-seed-world>Deposit into Genesis</button>
    <div class="ml-row"><label>Reaction first<select data-r1></select></label><label>Second<select data-r2></select></label></div>
    <button data-react>Inject reaction through Catalyst</button>
  </fieldset>
</section></div>`;
  const find = s => shell.querySelector(s);
  const status = find('.ml-status'), metrics = find('.ml-metrics'), inspector = find('.ml-inspect'), stageHost = find('.ml-stage');
  const launcher = el('button', 'Mutation Lab', 'meta-launch');
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup', 'dialog');
  labDock().append(launcher);
  document.body.append(shell);

  const elementOptions = ELEMENT_IDS.map(e => `<option value="${e}">${ELEMENT_LABEL[e]}</option>`).join('');
  for (const s of ['[data-element]', '[data-ground]', '[data-r1]', '[data-r2]']) find(s).innerHTML = elementOptions;
  find('[data-ground]').insertAdjacentHTML('afterbegin', '<option value="">Unchanged</option>');
  find('[data-ground]').value = 'water';
  find('[data-r1]').value = 'fire'; find('[data-r2]').value = 'nature';
  for (const f of FAMILIES) find('[data-family]').add(new Option(`${f} (${graph.definitions.filter(d => d.family === f).length})`, f));
  for (const s of SCENARIOS) find('[data-scenario]').add(new Option(`Scenario · ${s.title}`, 'scenario:' + s.id));
  for (const id of Object.keys(PROBES)) find('[data-scenario]').add(new Option(`Mutation · ${graph.lookup(id).name} (${id})`, 'probe:' + id));
  for (const g of castables) find('[data-other]').add(new Option(`${g.uid} · ${g.element} ${g.delivery}`, g.uid));

  // ---------------------------------------------------------------- state
  let sim, playing = false, last = 0, frame = 0, view = 'phenotype', selected = null, disposed = false, stage = null;
  let commands = [], changes = [], prev = new Map(), seqQueue = [], seqCurrent = null, seqSince = 0, matrix = null, dtAcc = 0, refreshAt = 0;
  // Playback: a scenario (or a full probe) runs to completion first, exactly as
  // the headless runner does, while a read-only frame is copied after every
  // tick. The stage and the Before/after view then walk those frames through
  // the Lab's tick loop, so every intermediate tick is seen. The simulation is
  // never touched by the copy; at the last frame the Lab continues on it.
  let playback = null, capturing = null;
  const seed = () => clamp(Math.floor(Number(find('[data-seed]').value) || 0), 0, 0xffffffff);

  function fillCastables() {
    const element = find('[data-element]').value;
    const list = castables.filter(g => g.element === element);
    find('[data-castable]').replaceChildren(...list.map(g => new Option(`${g.uid} · ${g.delivery}${g.runtime === 'cinematic' ? ' · cinematic' : ''}`, g.uid)));
    fillModifiers();
  }
  function fillModifiers() {
    const genome = registry.get(find('[data-castable]').value);
    const family = find('[data-family]').value;
    const host = find('.ml-mods');
    const checked = new Set([...host.querySelectorAll('input:checked')].map(i => i.value));
    host.replaceChildren();
    for (const d of graph.definitions) {
      if (family && d.family !== family) continue;
      const st = genome ? graph.staticEligibility(d, genome) : { status: 'unsupported', reasons: ['no castable'] };
      const label = el('label', '', 'ml-mod ml-' + st.status);
      const input = Object.assign(document.createElement('input'), { type: 'checkbox', value: d.id, checked: checked.has(d.id) });
      input.disabled = st.status === 'unsupported';
      if (input.disabled) input.checked = false;
      label.title = `${d.consequence}\n${STATUS_LABEL[st.status]}${st.reasons.length ? ': ' + st.reasons.join('; ') : ''}\nCounterplay (${d.counterplay.mechanism}): ${d.counterplay.text}`;
      const sw = el('i'); sw.style.background = hex(PALETTE[d.element][0]);
      label.append(input, sw, el('span', d.name), el('small', `${d.kind} · ${d.family} · ${STATUS_LABEL[st.status]}`));
      host.append(label);
    }
  }
  const armed = () => [...find('.ml-mods').querySelectorAll('input:checked')].map(i => i.value);

  // ---------------------------------------------------------------- simulation
  function fresh() {
    sim = createSimulation({ genomes: registry, seed: seed() });
    commands = []; changes = []; prev = new Map(); seqQueue = []; seqCurrent = null; selected = null; playback = null; capturing = null;
    stage?.reset();
  }
  function record(op, args) {
    if (playback && op !== 'tick') endPlayback();
    commands.push({ tick: sim.engine.tick, op, args }); apply(sim, op, args);
  }

  /** A read-only copy of what the stage draws (instances, Genesis cells, UCSM bodies) and this tick's events. */
  function frameOf(s) {
    const cells = new Map();
    for (const [k, c] of s.world.cells) {
      cells.set(k, { x: c.x, z: c.z, temperature: c.temperature, moisture: c.moisture, ice: c.ice, snow: c.snow, scorch: c.scorch, burn: c.burn, charge: c.charge,
        contamination: c.contamination, saturation: c.saturation, growth: c.growth, luminance: c.luminance, dominantElement: c.dominantElement });
    }
    const entities = new Map();
    for (const [id, e] of s.manager.entities) entities.set(id, { id, teamId: e.teamId, position: [...e.position], health: e.health, maxHealth: e.maxHealth, alive: e.alive });
    return {
      tick: s.engine.tick, revision: s.world.revision, cellSize: s.world.cellSize, cells, entities,
      instances: new Map([...s.engine.instances].map(([id, i]) => [id, structuredClone(i)])),
      presentation: structuredClone(s.lastOutbox?.presentation ?? []),
      reactions: reactionsOf(s)
    };
  }
  function reactionsOf(s) {
    return (s.records ?? []).filter(r => r?.position).map(r => ({
      tick: r.tick, position: [...r.position],
      resolution: { definition: { element: r.resolution?.definition?.element ?? null }, products: (r.resolution?.products ?? []).map(p => ({ element: p.element })), consequence: { activated: r.resolution?.consequence?.activated !== false } }
    }));
  }
  function viewOf(f) {
    return {
      engine: { tick: f.tick, instances: f.instances, ports: { combat: { positionOf: id => f.entities.get(id)?.position ?? null } } },
      world: { cells: f.cells, revision: f.revision, cellSize: f.cellSize },
      manager: { entities: f.entities }
    };
  }
  function startPlayback(frames, title, at = 0) {
    playback = { frames, index: 0, title };
    stage?.reset();
    for (let i = 0; i < Math.min(at, frames.length - 1); i++) tick();
  }
  function endPlayback() { playback = null; }
  function playbackTick() {
    const before = playback.frames[playback.index];
    playback.index++;
    const f = playback.frames[playback.index];
    stage?.accept(f.presentation, { reactions: f.reactions });
    for (const e of f.presentation) {
      if (e.kind !== 'mutate' && e.kind !== 'revert') continue;
      changes.unshift({ tick: e.tick, id: e.id, mutationId: e.detail.mutationId ?? e.kind, before: before.instances.get(e.id)?.phenotype ?? null, after: f.instances.get(e.id)?.phenotype ?? null });
      if (changes.length > 30) changes.pop();
    }
    if (playback.index >= playback.frames.length - 1) {
      status.textContent = `${playback.title} · replayed tick by tick to tick ${f.tick}; continuing live`;
      playback = null;
    }
  }
  function apply(s, op, args) {
    if (op === 'arm') s.engine.arm(args.owner, args.ids);
    if (op === 'cast') {
      const id = s.cast(args.uid, { castId: args.castId, ownerId: args.owner, position: args.position, direction: args.direction });
      const inst = id && s.engine.instances.get(id);
      if (inst && args.stability !== undefined) inst.phenotype.energetic.stability = args.stability;
      if (inst && args.resistance !== undefined) inst.phenotype.energetic.resistance = args.resistance;
      return id;
    }
    if (op === 'attach') s.engine.attach(args.id, args.mod);
    if (op === 'seed') s.seedWorld(args.element, args.position, { radius: args.radius, intensity: args.intensity, adjustment: args.adjustment });
    if (op === 'scenario') { const sc = SCENARIOS.find(x => x.id === args.id); sc.run.call(sc, s, registry); }
    if (op === 'react') s.react(args.first, args.second, args.position);
    if (op === 'tick') s.tick();
    return null;
  }
  function cast() {
    const uid = find('[data-castable]').value;
    if (!uid) return;
    const mods = armed();
    const sequential = find('[data-order]').value === 'sequential';
    const castId = 'lab-' + (sim.engine.stats.spawned + 1);
    record('arm', { owner: 'caster', ids: sequential ? [] : mods });
    record('cast', { uid, castId, owner: 'caster', position: [0, 0, 0], direction: [0, 1], stability: Math.round(Number(find('[data-stability]').value) * MILLI) });
    selected = 'm:' + castId;
    seqQueue = sequential ? mods.slice() : []; seqCurrent = null;
    status.textContent = sim.engine.instances.has(selected) ? `Cast ${uid} with ${mods.length} modifier(s) · ${sequential ? 'sequential' : 'simultaneous'}` : `Cast refused · ${JSON.stringify(sim.engine.stats.refusals)}`;
    refresh();
  }
  function castOther() {
    const uid = find('[data-other]').value;
    if (!uid) { status.textContent = 'Choose a second castable first'; return; }
    const owner = find('[data-owner]').value;
    const castId = 'lab-other-' + (sim.engine.stats.spawned + 1);
    record('cast', { uid, castId, owner, position: owner === 'ally' ? [0.3, 0, 0.4] : [0, 0, 12], direction: owner === 'ally' ? [0, 1] : [0, -1], resistance: Math.round(Number(find('[data-resistance]').value) * MILLI) });
    status.textContent = `${owner} cast ${uid}`;
    refresh();
  }
  function seedWorld() {
    const element = find('[data-ground]').value || 'water';
    const adjustment = {};
    for (const k of ['moisture', 'temperature', 'charge']) { const v = Number(find(`[data-${k}]`).value); if (v) adjustment[k] = v; }
    record('seed', { element, position: [0, 0, 4], adjustment: Object.keys(adjustment).length ? adjustment : null });
    status.textContent = `Genesis: ${element} deposited at (0, 4)`;
    refresh();
  }
  function react() {
    record('react', { first: find('[data-r1]').value, second: find('[data-r2]').value, position: [0, 0, 5] });
    status.textContent = 'Two terrain impacts submitted to UCSM; Catalyst resolves them over the next ticks';
  }
  function tick() {
    if (playback) { playbackTick(); return; }
    // sequential application: the next modifier attaches once the previous resolved
    const carrier = selected && sim.engine.instances.get(selected);
    if (carrier && carrier.state !== 'terminated' && (seqQueue.length || seqCurrent)) {
      const resolved = seqCurrent && (sim.engine.log.some(l => l.mutationId === seqCurrent && l.instanceId === selected && l.tick >= seqSince) || sim.engine.tick - seqSince > 30);
      if (!seqCurrent || resolved) {
        seqCurrent = seqQueue.shift() ?? null; seqSince = sim.engine.tick;
        if (seqCurrent) record('attach', { id: selected, mod: seqCurrent });
      }
    }
    for (const inst of sim.engine.instances.values()) if (inst.state !== 'terminated') prev.set(inst.id, structuredClone(inst.phenotype));
    record('tick', {});
    const out = sim.lastOutbox;
    if (capturing) { capturing.push(frameOf(sim)); return; }
    stage?.accept(out.presentation, { reactions: reactionsOf(sim) });
    for (const e of out.presentation) {
      if (e.kind !== 'mutate' && e.kind !== 'revert') continue;
      const inst = sim.engine.instances.get(e.id);
      changes.unshift({ tick: e.tick, id: e.id, mutationId: e.detail.mutationId ?? e.kind, before: prev.get(e.id) ?? null, after: inst ? structuredClone(inst.phenotype) : null });
      if (changes.length > 30) changes.pop();
    }
    for (const id of [...prev.keys()]) if (!sim.engine.instances.has(id)) prev.delete(id);
    if (!selected || !sim.engine.instances.has(selected)) selected = [...sim.engine.instances.keys()].sort()[0] ?? null;
  }
  function step(n = 1) { for (let i = 0; i < n; i++) tick(); refresh(); return sim.engine.tick; }
  function replay() {
    const expected = sim.hashes();
    const s = createSimulation({ genomes: registry, seed: seed() });
    for (const c of commands) apply(s, c.op, c.args);
    const got = s.hashes();
    const same = JSON.stringify(got) === JSON.stringify(expected);
    status.textContent = `${same ? 'Replay matched' : 'Replay diverged'} · ${commands.length} commands · metamorphosis ${got.metamorphosis} · genesis ${got.genesis} · catalyst ${got.catalyst}`;
    return same;
  }
  // `ticks` stops a probe early so the carrier is still in flight for inspection
  function loadScenario(value, { ticks = Infinity } = {}) {
    playing = false;
    find('[data-scenario]').value = value;
    const [kind, id] = value.split(':');
    find('[data-seed]').value = 7;
    fresh();
    if (kind === 'scenario') {
      const s = SCENARIOS.find(x => x.id === id);
      // scenarios drive the simulation themselves; the Lab records the result as one
      // command and copies a read-only frame after each of the scenario's own ticks
      const frames = [frameOf(sim)];
      const realTick = sim.tick;
      sim.tick = () => { realTick(); frames.push(frameOf(sim)); };
      try { record('scenario', { id }); } finally { sim.tick = realTick; }
      const live = [...sim.engine.instances.values()].filter(i => i.state !== 'terminated').map(i => i.id).sort();
      selected = live[live.length - 1] ?? null;
      status.textContent = `Ran scenario ${s.title} for ${sim.engine.tick} ticks · replaying it tick by tick (the inspector shows the end state)`;
      if (frames.length > 1) {
        startPlayback(frames, `Scenario ${s.title}`, Number.isFinite(ticks) ? ticks : 0);
        playing = !Number.isFinite(ticks);
      }
    } else if (kind === 'probe') {
      const p = probeFor(id);
      const def = graph.lookup(id);
      if (!p || !def) throw new Error('Unknown mutation: ' + id);
      if (isCreationId(id) && ![...find('[data-scenario]').options].some(o => o.value === value))
        find('[data-scenario]').add(new Option(`★ ${def.name}`, value));
      find('[data-family]').value = '';
      find('[data-element]').value = p.carrier.element;
      fillCastables();
      const uid = probeCarrier(registry, p.carrier);
      find('[data-castable]').value = uid;
      fillModifiers();
      for (const i of find('.ml-mods').querySelectorAll('input')) i.checked = i.value === id;
      for (const w of p.world ?? []) record('seed', { element: w.element, position: w.position, radius: w.radius ?? 2.5, intensity: w.intensity ?? 1.5, adjustment: w.adjustment ?? null });
      record('arm', { owner: 'caster', ids: [id] });
      // same carrier choice as the headless probe runner, so the Lab reproduces the tested case
      record('cast', { uid, castId: 'probe', owner: 'caster', position: p.carrier.position ?? [0, 0, 0], direction: p.carrier.direction ?? [0, 1] });
      selected = 'm:probe';
      if (p.other) {
        const o = pickCastable(registry, p.other.element, p.other.deliveries);
        if (o) record('cast', { uid: o.uid, castId: 'other', owner: p.other.owner, position: p.other.position ?? [0.3, 0, 0.4], direction: p.other.direction ?? [0, 1] });
      }
      // a complete probe is captured and replayed tick by tick; a paused one (`ticks`) stays live
      const full = !Number.isFinite(ticks);
      const frames = full ? (capturing = [frameOf(sim)]) : null;
      for (let t = 1; t <= Math.min(p.ticks, ticks); t++) {
        if (p.reaction && t === p.reaction.tick) record('react', { first: p.reaction.pair[0], second: p.reaction.pair[1], position: p.reaction.position });
        tick();
      }
      capturing = null;
      if (full && frames.length > 1) { startPlayback(frames, `Probe ${def.name}`); playing = true; }
      const fired = sim.engine.log.some(l => l.mutationId === id && (l.status === 'success' || l.status === 'partial'));
      status.textContent = `Probe ${def.name}: ${fired ? 'mutated' : ticks < p.ticks ? `not yet mutated (paused at tick ${sim.engine.tick} of ${p.ticks})` : 'did not mutate'} · ${def.consequence}`;
    }
    refresh();
  }

  // ---------------------------------------------------------------- inspection
  function inspect() {
    inspector.replaceChildren();
    const e = sim.engine;
    const inst = selected && e.instances.get(selected);
    const pick = el('div', '', 'ml-pick');
    for (const i of [...e.instances.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, 24)) {
      const b = el('button', `${i.id} · g${i.lineage.generation}${i.state === 'terminated' ? ' · ended' : ''}`);
      b.setAttribute('aria-pressed', String(i.id === selected));
      b.onclick = () => { selected = i.id; inspect(); };
      pick.append(b);
    }
    if (!['matrix', 'arena', 'refusals', 'changes'].includes(view)) inspector.append(pick);
    if (view === 'phenotype') {
      if (!inst) { inspector.append(el('p', 'Cast something to inspect its live phenotype.')); return; }
      const ph = inst.phenotype;
      const rows = [
        ['Ability', `${inst.abilityUid} · cast ${inst.castId} · owner ${inst.control.ownerId} (${inst.control.teamId})`],
        ['State', `${inst.state}${inst.termination ? ' · ' + inst.termination : ''} · age ${ph.temporal.ageTicks}/${ph.temporal.lifeTicks} ticks · ${inst.control.phase}${inst.control.suppressedUntil >= e.tick ? ' · suppressed' : ''}`],
        ['Elemental', Object.entries(ph.elemental.composition).map(([k, v]) => `${k} ${pct(v / MICRO)}`).join(' · ') + ` (born ${ph.elemental.original})`],
        ['Delivery', `${ph.delivery} · topology ${ph.spatial.topology} · radius ${ph.spatial.radius} m${ph.spatial.length ? ' · length ' + ph.spatial.length + ' m' : ''}`],
        ['Kinetic', `speed ${ph.kinetic.speed} m/s · curve ${ph.kinetic.curve} · dir ${ph.kinetic.dir.map(v => v.toFixed(2)).join(', ')}`],
        ['Targeting', `${ph.targeting.mode} · ${ph.targeting.allegiance}${ph.targeting.targetId ? ' · ' + ph.targeting.targetId : ''}`],
        ['Effect', `damage ${mu(ph.effect.damage)} · heal ${mu(ph.effect.heal)} · statuses ${ph.effect.statuses.join(', ') || 'none'}${ph.effect.blocks ? ' · blocks' : ''}`],
        ['Energetic', `energy ${mu(ph.energetic.energy)} · potency ${ph.energetic.potency / MILLI} · stability ${ph.energetic.stability / MILLI} · resistance ${ph.energetic.resistance / MILLI}`],
        ['Mutations', `${inst.mutations.count} applied · ${Object.entries(inst.mutations.applied).map(([k, v]) => k + '×' + v).join(', ') || 'none'} · modifiers ${inst.modifiers?.join(', ') || 'none'}`],
        ['Authority', e.isAuthoritative(inst) ? 'this engine decides its outcome' : 'vendored cast stays authoritative (unmutated)']
      ];
      const dl = el('dl', '', 'ml-dl');
      for (const [k, v] of rows) dl.append(el('dt', k), el('dd', v));
      inspector.append(dl);
      return;
    }
    if (view === 'eligibility') {
      if (!inst) { inspector.append(el('p', 'Select an instance.')); return; }
      const genome = registry.get(inst.genomeUid) ?? sim.engine.genomeOf(inst.genomeUid);
      const list = el('ol', '', 'ml-list');
      for (const d of graph.definitions) {
        const st = graph.staticEligibility(d, genome);
        const runtime = e._lastRefusal.get(inst.id + '|' + d.id);
        const armedHere = inst.modifiers?.includes(d.id);
        if (st.status === 'unsupported' && !armedHere) continue;
        const li = el('li', '', 'ml-' + st.status);
        li.append(el('strong', `${d.name} · ${STATUS_LABEL[st.status]}${armedHere ? ' · armed' : ''}`), el('small', [...st.reasons, runtime ? 'last runtime refusal: ' + runtime : null].filter(Boolean).join(' · ') || 'no conditions'));
        list.append(li);
      }
      inspector.append(el('h2', `Eligibility for ${inst.id} (static, then runtime)`), list);
      return;
    }
    if (view === 'refusals') {
      inspector.append(el('h2', 'Refusals by reason'));
      inspector.append(el('p', Object.entries(e.stats.refusals).sort().map(([k, v]) => `${k} ${v}`).join(' · ') || 'None yet.'));
      inspector.append(el('h2', 'Outcome log'));
      const list = el('ol', '', 'ml-list');
      for (const l of e.log.slice(-40).reverse()) {
        const li = el('li', '', 'ml-out-' + l.status);
        li.append(el('strong', `T${l.tick} · ${l.mutationId ?? 'engine'} · ${l.status}${l.reason ? ' · ' + l.reason : ''}`), el('small', `${l.instanceId ?? ''} ${l.detail ?? ''}`));
        list.append(li);
      }
      inspector.append(list);
      return;
    }
    if (view === 'lineage') {
      const roots = [...e.ledger.roots.values()];
      if (!roots.length) { inspector.append(el('p', 'No lineages yet.')); return; }
      for (const r of roots) {
        const g = e.ledger.graph(r.rootId);
        const cols = el('div', '', 'ml-lineage');
        const byGen = new Map();
        for (const n of g.nodes) { if (!byGen.has(n.generation)) byGen.set(n.generation, []); byGen.get(n.generation).push(n); }
        for (const gen of [...byGen.keys()].sort((a, b) => a - b)) {
          const col = el('div'); col.append(el('small', 'Generation ' + gen));
          for (const n of byGen.get(gen)) {
            const node = el('button', '', 'ml-node' + (n.termination ? ' ended' : ''));
            node.append(el('strong', n.id), el('span', n.parents.length ? '← ' + n.parents.join(' + ') : 'root'), el('span', n.termination ? n.termination.reason ?? String(n.termination) : 'live'));
            if (n.ownershipChanges?.length) node.append(el('span', 'owner → ' + n.ownershipChanges.at(-1).to));
            node.onclick = () => { selected = n.id; selectView('phenotype'); };
            col.append(node);
          }
          cols.append(col);
        }
        inspector.append(el('h2', `${r.rootId} · ${r.abilityUid}`), cols);
      }
      return;
    }
    if (view === 'accounting') {
      const table = el('table', '', 'ml-table');
      table.innerHTML = '<thead><tr><th>Root</th><th>Energy live / cap</th><th>Absorbed</th><th>Consumed</th><th>Damage spent / cap</th><th>Descendants</th><th>Kills</th></tr></thead>';
      const body = el('tbody');
      for (const r of e.ledger.roots.values()) {
        let liveEnergy = 0;
        for (const i of e.instances.values()) if (i.state !== 'terminated' && i.lineage.roots.includes(r.rootId)) liveEnergy += i.phenotype.energetic.energy;
        const tr = el('tr');
        for (const v of [r.rootId, `${mu(liveEnergy)} / ${mu(r.energyCap)}`, mu(r.energyAbsorbed), mu(r.energyConsumed), `${mu(r.damageSpent)} / ${mu(r.damageCap)}`, r.descendants, r.kills.length]) tr.append(el('td', String(v)));
        body.append(tr);
      }
      table.append(body);
      inspector.append(el('h2', 'Lineage budgets (fixed point, 1.00 = one authored cast)'), table);
      inspector.append(el('p', `Mutation events: ${e.stats.mutations} total · ${e.stats.lastTickEvents} last tick · outcomes ${JSON.stringify(e.stats.outcomes)} · peak instances ${e.stats.peakInstances} · peak generation ${e.stats.peakDepth}`));
      return;
    }
    if (view === 'changes') {
      if (!changes.length) { inspector.append(el('p', 'Mutations appear here with the phenotype before and after.')); return; }
      for (const c of changes.slice(0, 8)) {
        const box = el('details', '', 'ml-change'); box.open = c === changes[0];
        box.append(el('summary', `T${c.tick} · ${c.id} · ${c.mutationId}`));
        const t = el('table', '', 'ml-table');
        t.innerHTML = '<thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>';
        const tb = el('tbody');
        for (const [k, a, b] of diff(c.before, c.after)) { const tr = el('tr'); tr.append(el('td', k), el('td', a), el('td', b)); tb.append(tr); }
        t.append(tb); box.append(t); inspector.append(box);
      }
      return;
    }
    if (view === 'matrix') { drawMatrix(); return; }
    if (view === 'arena') {
      inspector.append(el('h2', 'Live arena integration'));
      if (!live) { inspector.append(el('p', 'Open the Lab inside the sandbox to attach Metamorphosis to the live arena.')); return; }
      const st = live.state();
      const p = el('p', st.enabled
        ? `Attached · ${st.instances} live instances · ${st.transferred} casts handed over · ${st.mutations} mutations · ${st.lastStepMs.toFixed(3)} ms last step`
        : 'Detached. When attached, every player cast becomes a Metamorphosis instance that only takes over once it mutates; unmutated casts are untouched.');
      const b = el('button', st.enabled ? 'Detach from arena' : 'Attach to arena');
      b.onclick = () => { st.enabled ? live.disable() : live.enable(armed()); inspect(); };
      inspector.append(p, b);
      if (st.enabled) inspector.append(el('p', `Armed: ${st.armed.join(', ') || 'none — tick modifiers in the panel, then re-attach'}`));
    }
  }
  function diff(a, b) {
    const out = [];
    const walk = (x, y, path) => {
      if (typeof x === 'object' && x && typeof y === 'object' && y && !Array.isArray(x)) {
        for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], path ? path + '.' + k : k);
      } else if (JSON.stringify(x) !== JSON.stringify(y)) out.push([path, JSON.stringify(x) ?? '—', JSON.stringify(y) ?? '—']);
    };
    walk(a ?? {}, b ?? {}, '');
    return out.slice(0, 24);
  }

  // ---------------------------------------------------------------- compatibility matrix
  function drawMatrix() {
    matrix ??= compatibilityMatrix(registry, CASTABLES, graph);
    const t = matrix.summary.totals;
    inspector.append(el('h2', `${matrix.summary.castables} castables × ${matrix.modifiers.length} modifiers, computed from the runtime registry`));
    const legend = el('p', '', 'ml-legend');
    for (const [k, v] of Object.entries(t)) { const s = el('span', `${STATUS_LABEL[k]} ${v}`, 'ml-' + k); legend.append(s); }
    inspector.append(legend);
    const filter = el('div', '', 'ml-row');
    const elSel = document.createElement('select');
    elSel.innerHTML = '<option value="">All elements</option>' + ELEMENT_IDS.map(e => `<option value="${e}">${ELEMENT_LABEL[e]}</option>`).join('');
    elSel.value = matrixFilter;
    elSel.onchange = () => { matrixFilter = elSel.value; inspect(); };
    const lab = el('label', 'Castable element');
    lab.append(elSel);
    filter.append(lab);
    inspector.append(filter);
    const rows = matrix.rows.filter(r => !matrixFilter || r.element === matrixFilter);
    const cell = 7;
    const canvas = document.createElement('canvas');
    canvas.className = 'ml-matrix';
    canvas.width = matrix.modifiers.length * cell; canvas.height = rows.length * cell;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Compatibility grid of ${rows.length} castables by ${matrix.modifiers.length} modifiers. Select a cell for details.`);
    const ctx = canvas.getContext('2d');
    const colour = { S: '#7fe0a4', C: '#e7c56a', U: '#26323d', N: '#8a8fd8' };
    rows.forEach((r, y) => { for (let x = 0; x < r.codes.length; x++) { ctx.fillStyle = colour[r.codes[x]]; ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1); } });
    const detail = el('p', 'Select a cell.', 'ml-cell');
    canvas.onclick = ev => {
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor((ev.clientX - rect.left) / rect.width * matrix.modifiers.length), y = Math.floor((ev.clientY - rect.top) / rect.height * rows.length);
      const row = rows[y], def = graph.definitions[x];
      if (!row || !def) return;
      const r = graph.staticEligibility(def, registry.get(row.uid));
      detail.textContent = `${row.uid} × ${def.id}: ${STATUS_LABEL[r.status]}${r.reasons.length ? ' — ' + r.reasons.join('; ') : ''}`;
      if (r.status !== 'unsupported') {
        const b = el('button', 'Load in the Lab');
        b.onclick = () => { find('[data-element]').value = row.element; fillCastables(); find('[data-castable]').value = row.uid; fillModifiers(); for (const i of find('.ml-mods').querySelectorAll('input')) i.checked = i.value === def.id; status.textContent = `${row.uid} armed with ${def.name}`; };
        detail.append(' ', b);
      }
    };
    const wrap = el('div', '', 'ml-matrix-wrap'); wrap.append(canvas);
    inspector.append(wrap, detail);
    inspector.append(el('p', `Rows: ${rows.length}. Columns in graph order: ${matrix.modifiers.join(', ')}. Legend codes: ${Object.entries(CODE_STATUS).map(([k, v]) => k + ' ' + v).join(', ')}.`, 'ml-small'));
  }
  let matrixFilter = '';

  // ---------------------------------------------------------------- loop
  function refresh(full = true) {
    if (!shell.open) return;
    find('[data-play]').textContent = playing ? 'Pause' : 'Run';
    const e = sim.engine, m = e.metrics, info = stage?.info() ?? {};
    const shown = playback ? `Replay tick ${playback.frames[playback.index].tick} of ${e.tick}` : `Tick ${e.tick}`;
    // measured in this browser: the engine's own step timer and the renderer's counters
    metrics.textContent = `${shown} · ${e.live().length} live · ${e.stats.mutations} mutations · ${e.stats.lastTickEvents} events last tick · step ${m.lastStepMs.toFixed(3)} ms (max ${m.maxStepMs.toFixed(3)}) · ${info.calls ?? 0} draws · ${info.triangles ?? 0} tris`;
    if (full || ['phenotype', 'accounting', 'refusals', 'lineage'].includes(view)) inspect();
  }
  function selectView(v) {
    view = v;
    for (const b of shell.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
    inspect();
  }
  function loop(time) {
    if (!shell.open) return;
    const dt = last ? Math.min(0.1, (time - last) / 1000) : 0;
    last = time;
    if (playing) {
      dtAcc += dt * Number(find('[data-speed]').value) * 30;
      let n = 0;
      while (dtAcc >= 1 && n++ < 8) { dtAcc -= 1; tick(); }
      if (n >= 8) dtAcc = 0;
    }
    stage?.draw(playback ? viewOf(playback.frames[playback.index]) : sim, dt);
    if (time - refreshAt > 250) { refreshAt = time; refresh(false); }
    frame = requestAnimationFrame(loop);
  }
  function open() {
    if (disposed || shell.open) return;
    shell.showModal();
    try { stage = createMutationStage(stageHost); } catch (error) { stageHost.textContent = '3D stage unavailable · ' + error.message; }
    last = 0; refresh(); frame = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(frame); playing = false; last = 0; stage?.dispose(); stage = null; }
  function close() { if (shell.open) { shell.close(); stop(); } }

  const equip = find('[data-equip]');
  equip.hidden = !live || !app.select;
  equip.onclick = async () => {
    const uid = find('[data-castable]').value;
    const ids = armed();
    if (!ids.length) { status.textContent = 'Choose a compatible modifier first'; return; }
    if (!app.combat.enabled || app.duel?.mode === 'duel') {
      status.textContent = 'Enable combat in the practice arena first';
      return;
    }
    equip.disabled = true;
    try {
      window.matrix?.stopAuto?.();
      await app.select(uid);
      if (app.slot?.uid !== uid) throw new Error('Carrier unavailable');
      live.rearm(ids);
      if (window.parent !== window)
        window.parent.postMessage({matrix: 'carrierEquipped', uid}, location.origin);
      close();
      app.hud?.showToast(uid + ' · ' + ids.length + ' modifiers armed');
    } catch (error) { status.textContent = error.message; }
    finally { equip.disabled = false; }
  };
  // Equip a mutation (shipped or saved) on its probe's carrier in the arena.
  async function equipMutation(id) {
    const def = graph.lookup(id), p = probeFor(id);
    if (!def || !p) return { ok: false, reason: 'Unknown mutation' };
    if (!live || !app.select) return { ok: false, reason: 'Mutations are unavailable here' };
    if (!app.combat?.enabled || app.duel?.mode === 'duel') return { ok: false, reason: 'Enable combat in the practice arena first' };
    const uid = probeCarrier(registry, p.carrier);
    if (!uid) return { ok: false, reason: 'No castable can carry ' + def.name };
    window.matrix?.stopAuto?.();
    await app.select(uid);
    if (app.slot?.uid !== uid) return { ok: false, reason: 'Carrier unavailable' };
    live.rearm([id]);
    if (window.parent !== window) window.parent.postMessage({ matrix: 'carrierEquipped', uid }, location.origin);
    close();
    app.hud?.showToast(def.name + ' armed on ' + (registry.get(uid)?.label ?? uid));
    return { ok: true };
  }

  // Create: a brand-new mutation, scored and polished to the bar, then saved.
  const create = { element: find('[data-c-element]'), family: find('[data-c-family]'), name: find('[data-c-name]'),
    quality: find('[data-c-quality]'), notes: find('[data-c-notes]') };
  create.element.innerHTML = elementOptions;
  for (const f of FAMILIES) create.family.add(new Option(f.replace(/-/g, ' '), f));
  let draft = null, draftProbe = null, project = null, draftSeed = 0;
  function showQuality(card) {
    create.quality.textContent = 'Quality ' + card.score.toFixed(1) + ' / 10 · ' + (card.pass ? 'meets the bar' : 'below ' + QUALITY_BAR);
    create.quality.dataset.pass = String(card.pass);
    create.notes.replaceChildren(...card.notes.slice(0, 4).map(n => el('li', n)));
    find('[data-c-save]').disabled = !draft;
  }
  function showDraft(def, probe) {
    draft = def; draftProbe = probe;
    const registered = useDraft(def, probe);
    create.name.value = def.name;
    const value = 'probe:' + registered.id;
    const option = [...find('[data-scenario]').options].find(o => o.value === value) ?? find('[data-scenario]').appendChild(new Option('', value));
    option.textContent = '★ Draft · ' + def.name;
    loadScenario(value);
    showQuality(scoreMutation(def, probe));
  }
  find('[data-c-new]').onclick = () => {
    project = 'mutation-' + Date.now().toString(36);
    draftSeed += 1;
    const made = newMutation({ element: create.element.value, family: create.family.value || null, seed: draftSeed, name: create.name.value.trim() || null });
    const polished = refineMutation(made.definition, made.probe, { seed: draftSeed });
    showDraft(polished.definition, polished.probe);
  };
  find('[data-c-polish]').onclick = () => {
    if (!draft) return find('[data-c-new]').click();
    const result = refineMutation(draft, draftProbe, { seed: draftSeed || 1 });
    showDraft(result.definition, result.probe);
    status.textContent = result.changes.length ? 'Polished · ' + result.changes.join(' · ') : 'Already at its best';
  };
  find('[data-c-save]').onclick = () => {
    if (!draft) return;
    try {
      const { record, card } = publishMutation(draft, draftProbe, { project });
      loadSaved(record.uid);
      loadScenario('probe:' + record.uid);
      showQuality(card);
      window.dispatchEvent(new CustomEvent('matrix:creations', { detail: { uid: record.uid } }));
      status.textContent = 'Added to spellbook · ' + record.name + ' · ' + card.score.toFixed(1) + '/10';
      app.hud?.showToast?.('Added to spellbook · ' + record.name);
    } catch (error) { status.textContent = error.message; }
  };
  create.element.onchange = create.family.onchange = () => { if (draft) find('[data-c-new]').click(); };
  create.name.oninput = () => {
    if (!draft) return;
    draft = { ...draft, name: create.name.value.trim() };
    showQuality(scoreMutation(draft, draftProbe));
  };
  find('[data-c-save]').disabled = true;
  function loadCreation(uid) {
    if (!loadSaved(uid)) throw new Error('This mutation no longer meets the bar');
    loadScenario('probe:' + uid);
  }
  launcher.onclick = open;
  shell.addEventListener('close', () => { if (!shell.open) stop(); });
  shell.addEventListener('keydown', ev => ev.stopPropagation());
  shell.addEventListener('pointerdown', ev => ev.stopPropagation());
  find('[data-close]').onclick = close;
  find('[data-cast]').onclick = cast;
  find('[data-cast-other]').onclick = castOther;
  find('[data-play]').onclick = () => { playing = !playing; refresh(); };
  find('[data-step]').onclick = () => { playing = false; step(1); };
  find('[data-step10]').onclick = () => { playing = false; step(10); };
  find('[data-replay]').onclick = () => { playing = false; replay(); };
  find('[data-reset]').onclick = () => { fresh(); status.textContent = 'Arena reset'; refresh(); };
  find('[data-seed-world]').onclick = seedWorld;
  find('[data-react]').onclick = react;
  find('[data-element]').onchange = fillCastables;
  find('[data-castable]').onchange = fillModifiers;
  find('[data-family]').onchange = fillModifiers;
  find('[data-seed]').onchange = () => { fresh(); status.textContent = 'Seed applied · arena reset'; refresh(); };
  find('[data-scenario]').onchange = ev => { if (ev.target.value) loadScenario(ev.target.value); };
  for (const b of shell.querySelectorAll('[data-quick]')) b.onclick = () => loadScenario('scenario:' + QUICK[b.dataset.quick]);
  for (const b of shell.querySelectorAll('[data-view]')) b.onclick = () => selectView(b.dataset.view);
  const pauseHidden = () => { last = 0; if (document.hidden) playing = false; };
  document.addEventListener('visibilitychange', pauseHidden);

  find('[data-element]').value = 'fire';
  fillCastables();
  fresh();
  const auto = new URLSearchParams(location.search).get('mutationLab');
  if (auto) { open(); if (auto.includes(':')) loadScenario(auto); }

  return {
    open, close, step, cast, castOther, react, seedWorld, replay, loadScenario, loadCreation, equip: equipMutation,
    newMutation: () => find('[data-c-new]').click(), draft: () => draft, save: () => find('[data-c-save]').click(), reset: () => { fresh(); refresh(); }, selectView,
    state: () => ({ tick: playback ? playback.frames[playback.index].tick : sim.engine.tick, playback: playback ? { index: playback.index, of: playback.frames.length - 1 } : null, hashes: sim.hashes(), stats: structuredClone(sim.engine.stats), commands: commands.length, selected, metrics: { ...sim.engine.metrics }, stage: stage?.info() ?? null }),
    get simulation() { return sim; },
    dispose() { disposed = true; close(); document.removeEventListener('visibilitychange', pauseHidden); launcher.remove(); shell.remove(); }
  };
}
