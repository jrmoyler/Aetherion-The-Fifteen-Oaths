// The quality gate between the Foundry and the spellbook.
//
// Every Foundry creation is scored out of 10 against the castable quality
// standard (docs/castable-quality-standard.md), translated into the graph
// parameters the Foundry actually controls: a named identity, the five beats
// (anticipation, travel, impact, linger, exit), presentation, a clean balance
// report, counterplay and one systemic hook. Impact is measured, not assumed:
// the compiled spell runs in the isolated encounter simulator.
//
// `refine` raises a graph to the bar by editing only parameter literals and
// appending missing parameter nodes. It never rewires an author's graph and it
// never returns a graph that fails to compile. Nothing below QUALITY_BAR may
// enter the spellbook; see creations.js.
import { compile } from './compiler.js';
import { NODES } from './nodes.js';
import { simulate } from './runtime.js';
import { COLLECTION } from './contentCollection.js';
import { STATUS_OF } from '../combat/ucsm/ontology.js';

export const QUALITY_BAR = 8.5;

const MOBILE = new Set(['projectile', 'beam', 'tether', 'pulse']);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = n => Math.round(n * 10) / 10;
// Names the generator leaves behind ("fire burst 4643s0") and the blank graph.
export const PLACEHOLDER = /^(untitled|[a-z]+ [a-z]+ [a-z0-9]{3,})$/i;

/** Criteria, in priority order. Weights sum to 10. */
export const CRITERIA = Object.freeze([
  { key: 'impact', weight: 1.5, label: 'Impact lands' },
  { key: 'presentation', weight: 1.5, label: 'Presentation' },
  { key: 'identity', weight: 1, label: 'Identity' },
  { key: 'anticipation', weight: 1, label: 'Anticipation' },
  { key: 'travel', weight: 1, label: 'Travel or arrival' },
  { key: 'linger', weight: 1, label: 'Linger' },
  { key: 'exit', weight: 1, label: 'Exit, never a pop' },
  { key: 'balance', weight: 1, label: 'Clean balance report' },
  { key: 'counterplay', weight: 0.5, label: 'Counterplay' },
  { key: 'depth', weight: 0.5, label: 'Systemic hook' },
]);

function measure(compiled) {
  const run = scenario => {
    try {
      const r = simulate(compiled, { seed: 7, scenario });
      return { activated: r.activated, hits: r.hits, payload: (r.damage || 0) + (r.healing || 0) };
    } catch {
      return { activated: false, hits: 0, payload: 0 };
    }
  };
  return { stationary: run('stationary'), multiple: run('multiple') };
}

const checks = {
  identity(d) {
    const named = typeof d.name === 'string' && d.name.trim().length >= 3 && d.name.length <= 40 && !PLACEHOLDER.test(d.name.trim());
    const described = (d.description ?? '').trim().length >= 12;
    const colored = /^#[0-9a-f]{6}$/i.test(d.color) && d.color.toLowerCase() !== NODES.color.default;
    return [(named ? 0.5 : 0) + (described ? 0.25 : 0) + (colored ? 0.25 : 0),
      [!named && 'Give it a name of its own', !described && 'Describe what it does', !colored && 'Pick its colour'].filter(Boolean)];
  },
  anticipation(d) {
    const windup = d.telegraph + d.charge + d.delay;
    const score = windup >= 8 && windup <= 60 ? 1 : windup >= 4 && windup <= 90 ? 0.5 : 0;
    return [score, score < 1 ? [windup < 8 ? `Wind-up of ${windup} ticks is too sudden (8–60)` : `Wind-up of ${windup} ticks drags (8–60)`] : []];
  },
  travel(d) {
    if (MOBILE.has(d.delivery)) {
      const speed = d.speed >= 10 && d.speed <= 45, reach = d.range >= 6;
      return [(speed ? 0.5 : 0) + (reach ? 0.5 : 0), [!speed && `Travel speed ${round1(d.speed)} m/s is unreadable (10–45)`, !reach && 'Range under 6 m hides the travel'].filter(Boolean)];
    }
    const arrives = d.delay >= 3 || d.charge >= 6 || d.activation === 'charge', size = d.radius >= 1.5;
    return [(arrives ? 0.5 : 0) + (size ? 0.5 : 0), [!arrives && 'A placed cast needs an arrival beat', !size && 'Radius under 1.5 m will not read at play distance'].filter(Boolean)];
  },
  impact(d, m) {
    const lands = m.stationary.activated && m.stationary.hits > 0 && m.stationary.payload > 0;
    const crowd = m.multiple.activated && m.multiple.hits > 0;
    const weight = m.stationary.payload >= 0.15;
    return [(lands ? 0.6 : 0) + (crowd ? 0.2 : 0) + (weight ? 0.2 : 0),
      [!lands && 'It does not land on a standing target', !crowd && 'It does not land in a crowd', !weight && 'The payload is too light to feel'].filter(Boolean)];
  },
  linger(d) {
    const lasts = d.duration >= 45;
    const does = d.repeat > 1 || d.deposit > 0 || !!d.status || d.children > 0 || d.afterglow > 0;
    return [(lasts ? 0.5 : 0) + (does ? 0.5 : 0), [!lasts && 'It is gone before it can be read (45+ ticks)', !does && 'Nothing stays behind after impact'].filter(Boolean)];
  },
  exit(d) {
    const fades = d.afterglow >= 6, settles = d.recovery >= 8;
    return [(fades ? 0.6 : 0) + (settles ? 0.4 : 0), [!fades && 'Add an afterglow so it fades instead of popping', !settles && 'Add a recovery beat'].filter(Boolean)];
  },
  presentation(d) {
    const parts = {
      particles: d.particles >= 64, scale: d.scale >= 1, glow: d.glow >= 0.8, trail: d.trail >= 0.6,
      preset: d.preset?.split('-')[0] === d.element, curve: d.curve !== 'linear' || !!d.timeline,
    };
    const missing = Object.entries(parts).filter(([, ok]) => !ok).map(([k]) => k);
    return [(6 - missing.length) / 6, missing.length ? ['Presentation is thin: ' + missing.join(', ')] : []];
  },
  balance(d, m, compiled) {
    const n = compiled.warnings.length;
    return [n === 0 ? 1 : n === 1 ? 0.5 : 0, compiled.warnings.slice(0, 3)];
  },
  counterplay(d) {
    const window = d.interruptible || d.telegraph + d.recovery >= 12, cost = d.cooldown >= 30 && d.energy >= 8;
    return [(window ? 0.5 : 0) + (cost ? 0.5 : 0), [!window && 'No window to answer it', !cost && 'Too cheap or too frequent'].filter(Boolean)];
  },
  depth(d) {
    const hook = !!(d.status || d.reaction || d.modifier || d.children > 0 || d.deposit > 0 || d.homing || d.piercing);
    return [hook ? 1 : 0, hook ? [] : ['Add a status, reaction, deposit or child']];
  },
};

/**
 * Score a graph (or a compiled artifact) out of 10. A graph that does not
 * compile scores 0 with the compiler's reason.
 */
export function score(input) {
  let compiled;
  try {
    compiled = input?.definition && input?.hash ? input : compile(input);
  } catch (error) {
    return { score: 0, pass: false, criteria: [], notes: [error.message], compiled: null };
  }
  const d = compiled.definition, m = measure(compiled);
  let total = 0;
  const criteria = CRITERIA.map(({ key, weight, label }) => {
    const [fraction, notes] = checks[key](d, m, compiled);
    const points = Math.round(fraction * weight * 100) / 100;
    total += points;
    return { key, label, points, weight, notes };
  });
  total = Math.round(total * 100) / 100;
  return { score: total, pass: total >= QUALITY_BAR, criteria, notes: criteria.flatMap(c => c.notes), compiled };
}

/* ---------------- refinement ---------------- */

function activeIds(graph) {
  // A node is active when it reaches the output through any wire.
  const out = graph.nodes.find(n => n.type === 'output');
  const seen = new Set();
  const stack = out ? [out.id] : [];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of graph.edges) if (e.to === id) stack.push(e.from);
  }
  return seen;
}
function nodeOf(graph, type) {
  const live = activeIds(graph);
  return graph.nodes.find(n => n.type === type && live.has(n.id));
}
function rawValue(graph, type) {
  const n = nodeOf(graph, type);
  return n ? n.value : NODES[type].default;
}
function legal(type, value) {
  const spec = NODES[type];
  if (typeof spec.default !== 'number') return value;
  let v = clamp(value, spec.min, spec.max);
  if (spec.integer) v = Math.round(v);
  return v;
}
/** Set a parameter literal, adding a node wired to the output if missing. */
function setParam(graph, type, value) {
  value = legal(type, value);
  const n = nodeOf(graph, type);
  if (n) {
    if (graph.edges.some(e => e.to === n.id && e.in === 'value')) return false; // data-driven: leave it
    n.value = value;
    return true;
  }
  if (graph.nodes.some(x => x.type === 'fragment')) {
    // A fragment may already assign this type; appending would be ambiguous.
    const frag = Object.values(graph.fragments ?? {}).some(f => f.nodes.some(x => x.type === type));
    if (frag) return false;
  }
  const out = graph.nodes.find(x => x.type === 'output');
  if (!out) return false;
  const ids = new Set(graph.nodes.map(x => x.id));
  let id = type;
  while (ids.has(id)) id = 'q-' + id;
  graph.nodes.push({ id, type, value });
  graph.edges.push({ from: id, to: out.id, out: 'next', in: 'exec' });
  return true;
}

export const ADJECTIVE = {
  fire: ['Cinder', 'Kiln', 'Pyre'], frost: ['Rime', 'Glacial', 'Hoar'], storm: ['Thunder', 'Arc', 'Squall'],
  water: ['Tidal', 'Brine', 'Undertow'], earth: ['Basalt', 'Tectonic', 'Loam'], crystal: ['Prism', 'Facet', 'Geode'],
  wind: ['Gale', 'Zephyr', 'Updraft'], sound: ['Resonant', 'Echo', 'Chorus'], nature: ['Bramble', 'Verdant', 'Rootbound'],
  poison: ['Venom', 'Blight', 'Miasma'], light: ['Radiant', 'Lumen', 'Dawn'], holy: ['Sanctum', 'Seraph', 'Halo'],
  cosmic: ['Astral', 'Nebular', 'Starfall'], gravity: ['Graven', 'Singular', 'Tidelock'], shadow: ['Umbral', 'Dusk', 'Shade'],
  void: ['Hollow', 'Null', 'Abyssal'], blood: ['Sanguine', 'Crimson', 'Vein'], arcane: ['Runic', 'Arcane', 'Sigil'],
  illusion: ['Mirage', 'Phantasm', 'Veil'], time: ['Chrono', 'Hourglass', 'Epoch'], motion: ['Kinetic', 'Vector', 'Surge'],
  tech: ['Circuit', 'Servo', 'Lattice'], force: ['Impact', 'Bastion', 'Ram'],
};
const NOUN = {
  projectile: ['Lance', 'Bolt', 'Comet'], beam: ['Ray', 'Spear', 'Lancet'], pulse: ['Wave', 'Pulse', 'Ripple'],
  field: ['Expanse', 'Ground', 'Mire'], tether: ['Chain', 'Thread', 'Leash'], construct: ['Spire', 'Bulwark', 'Engine'],
  summon: ['Warden', 'Familiar', 'Herald'], aura: ['Mantle', 'Crown', 'Aegis'],
};
function pick(list, seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return list[(h >>> 0) % list.length];
}
function describe(d) {
  const verb = d.healing > 0 && !d.damage ? 'mends' : 'strikes';
  const who = d.target === 'ally' ? 'an ally' : d.target === 'self' ? 'the caster' : d.targets > 1 ? `up to ${d.targets} foes` : 'a foe';
  const extra = [d.status && `leaves ${d.status}`, d.deposit > 0 && `stains the ground with ${d.element}`,
    d.children > 0 && `splits into ${d.children} more`, d.reaction && 'sparks a reaction'].filter(Boolean);
  return `A ${d.element} ${d.delivery} that ${verb} ${who}${d.repeat > 1 ? ` ${d.repeat} times` : ''}` +
    (extra.length ? `, then ${extra.join(' and ')}` : '') + '.';
}

// Each fixer proposes edits for one criterion from the compiled definition.
// Edits that fail to compile are rolled back; the next fixer still runs.
const fixers = {
  identity(g, d) {
    if (PLACEHOLDER.test(d.name.trim()) || d.name.trim().length < 3 || d.name.length > 40)
      setParam(g, 'name', `${pick(ADJECTIVE[d.element] ?? ['Bound'], d.uid)} ${pick(NOUN[d.delivery] ?? ['Rite'], d.uid + d.role)}`);
    if ((d.description ?? '').trim().length < 12) setParam(g, 'description', describe(d));
    if (d.color.toLowerCase() === NODES.color.default) setParam(g, 'color', COLLECTION[d.element]?.[0] ?? '#e9b75b');
  },
  anticipation(g, d) {
    const windup = d.telegraph + d.charge + d.delay;
    if (windup < 8) setParam(g, 'telegraph', rawValue(g, 'telegraph') + (10 - windup));
    else if (windup > 60) {
      let over = windup - 40;
      for (const type of ['delay', 'charge', 'startup', 'telegraph']) {
        const v = rawValue(g, type), cut = Math.min(v, over);
        if (cut > 0) { setParam(g, type, v - cut); over -= cut; }
      }
    }
  },
  travel(g, d) {
    if (MOBILE.has(d.delivery)) {
      if (d.speed < 10 || d.speed > 45) {
        if (rawValue(g, 'travelTicks')) setParam(g, 'travelTicks', 0);
        if (rawValue(g, 'brakeTicks')) setParam(g, 'brakeTicks', 0);
        setParam(g, 'velocityGain', 1);
        setParam(g, 'speed', clamp(d.speed, 14, 36));
      }
      if (d.range < 6) setParam(g, 'range', 10);
    } else {
      if (!(d.delay >= 3 || d.charge >= 6 || d.activation === 'charge')) setParam(g, 'delay', 4);
      if (d.radius < 1.5) {
        if (rawValue(g, 'diameter')) setParam(g, 'diameter', 3.2);
        else if (rawValue(g, 'coverage')) setParam(g, 'coverage', 8);
        else setParam(g, 'radius', 1.6);
      }
    }
  },
  impact(g, d, m) {
    if (!(m.stationary.hits > 0)) {
      // Conditions that let a cast fizzle on bare ground.
      for (const type of ['threshold', 'minMoisture']) if (rawValue(g, type)) setParam(g, type, 0);
      if (rawValue(g, 'requireElement')) setParam(g, 'requireElement', null);
      if (d.range < 8) setParam(g, 'range', 10);
      if (d.radius < 1.2) setParam(g, 'radius', 1.4);
      if (d.accuracy < 0.8) setParam(g, 'accuracy', 0.9);
      // Reservations that leave the caster unable to pay for a release.
      if (d.reserve > 0) setParam(g, 'reserve', 0);
      if (d.stamina > 40) setParam(g, 'stamina', 20);
      // An event trigger waits for something the caster never supplies.
      if (d.activation === 'event') setParam(g, 'activation', 'charge');
      // A pulse clock slower than the cast's life never ticks.
      if (d.interval * Math.max(1, d.repeat - 1) >= d.duration * 0.8) {
        if (rawValue(g, 'frequency')) setParam(g, 'frequency', 0);
        if (rawValue(g, 'sequenceEnd')) setParam(g, 'sequenceEnd', 0);
        setParam(g, 'interval', Math.max(6, Math.floor(d.duration / (d.repeat + 1))));
      }
    }
    if (m.stationary.payload < 0.15) {
      const hits = d.targets * d.repeat;
      const type = d.healing > 0 && !d.damage ? 'healing' : 'damage';
      const ceiling = Math.min(d.budget, type === 'healing' ? d.healLimit : d.burstLimit) / hits;
      const target = Math.min(ceiling * 0.9, Math.max(0.2, d[type] * 1.5));
      const gain = type === 'damage' ? d.amplification * (1 - d.infusion) * (1 - d.lifeshare) : 1;
      setParam(g, type, Math.round((target / gain) * 100) / 100);
    }
  },
  linger(g, d) {
    if (d.duration < 45) setParam(g, 'duration', rawValue(g, 'duration') + (60 - d.duration));
    if (!(d.repeat > 1 || d.deposit > 0 || d.status || d.children > 0 || d.afterglow > 0)) setParam(g, 'afterglow', 12);
  },
  exit(g, d) {
    if (d.afterglow < 6 && d.duration + (12 - d.afterglow) <= d.lifetimeLimit) setParam(g, 'afterglow', 12);
    if (d.recovery < 8) setParam(g, 'recovery', 10);
  },
  presentation(g, d) {
    if (d.particles < 64) setParam(g, 'particles', Math.min(96, d.particleLimit));
    if (d.scale < 1) setParam(g, 'scale', 1.2);
    if (d.glow < 0.8) setParam(g, 'glow', 1);
    if (d.trail < 0.6) setParam(g, 'trail', 0.9);
    if (d.preset?.split('-')[0] !== d.element) setParam(g, 'preset', d.element + '-crest');
    if (d.curve === 'linear' && !d.timeline) setParam(g, 'curve', 'ease');
  },
  balance(g, d, m, compiled) {
    const { estimates: e, policy } = compiled.balance;
    const fit = (value, limit) => Math.min(1, (limit / value) * 0.95);
    for (const w of compiled.warnings) {
      if (w.startsWith('Unused node ')) {
        const id = w.slice('Unused node '.length);
        g.nodes = g.nodes.filter(n => n.id !== id);
        g.edges = g.edges.filter(e2 => e2.from !== id && e2.to !== id);
      } else if (w.startsWith('burst')) {
        const type = d.damage ? 'damage' : 'healing';
        setParam(g, type, Math.floor(rawValue(g, type) * fit(e.burst, policy.burst) * 100) / 100);
      } else if (w.startsWith('sustain')) setParam(g, 'cooldown', Math.ceil(rawValue(g, 'cooldown') / fit(e.sustain, policy.sustain)));
      else if (w.startsWith('support')) setParam(g, 'healing', Math.floor(rawValue(g, 'healing') * fit(e.support, policy.support) * 100) / 100);
      else if (w.startsWith('area')) {
        const radius = Math.sqrt((policy.area * 0.9) / Math.PI);
        if (rawValue(g, 'diameter')) setParam(g, 'diameter', 2 * radius);
        else if (rawValue(g, 'coverage')) setParam(g, 'coverage', policy.area * 0.9);
        else setParam(g, 'radius', radius);
      } else if (w.startsWith('Channel')) {
        setParam(g, 'channelCost', rawValue(g, 'channelCost') - 1);
        setParam(g, 'interval', rawValue(g, 'interval') + 4);
      } else if (w.startsWith('No interruption')) setParam(g, 'interruptible', true);
      else if (w.startsWith('Low-cost mutation')) setParam(g, 'energy', Math.max(10, rawValue(g, 'energy')));
    }
  },
  counterplay(g, d) {
    if (!(d.interruptible || d.telegraph + d.recovery >= 12)) setParam(g, 'interruptible', true);
    if (d.cooldown < 30) setParam(g, 'cooldown', 36);
    if (d.energy < 8) setParam(g, 'energy', 10);
  },
  depth(g, d) {
    if (d.damage > 0 && STATUS_OF[d.element] && d.repeat * 60 <= d.maxControl) {
      setParam(g, 'status', STATUS_OF[d.element]);
      if (rawValue(g, 'statusTicks') < 30) setParam(g, 'statusTicks', 60);
    } else setParam(g, 'deposit', 0.2);
  },
};

/**
 * Raise a graph to QUALITY_BAR. Returns the best graph found (a copy) with its
 * score and the list of changes. Only compiling graphs are ever returned; an
 * uncompilable input comes back unchanged with pass:false.
 */
export function refine(graph, { bar = QUALITY_BAR, rounds = 6 } = {}) {
  let best = structuredClone(graph);
  let result = score(best);
  const changes = [];
  if (!result.compiled) return { graph: best, ...result, changes };
  for (let round = 0; round < rounds && result.score < 10; round++) {
    let improved = false;
    for (const criterion of result.criteria) {
      if (criterion.points >= criterion.weight) continue;
      const candidate = structuredClone(best);
      try {
        fixers[criterion.key](candidate, result.compiled.definition, measure(result.compiled), result.compiled);
      } catch { continue; }
      const next = score(candidate);
      if (next.compiled && next.score > result.score) {
        changes.push({ criterion: criterion.label, from: result.score, to: next.score });
        best = candidate;
        result = next;
        improved = true;
      }
    }
    if (!improved || result.score >= 10) break;
    if (result.score >= bar && round >= 1) break;
  }
  return { graph: best, ...result, changes };
}
