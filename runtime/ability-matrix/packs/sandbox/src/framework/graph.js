/**
 * Ability Framework — Ability Graph (node-based authoring).
 *
 * A pure-data node graph that compiles to an AbilityDef (see schema.js).
 * No DOM, no three.js: runs in node and in the browser alike.
 *
 *   root ──effects(flow)──▶ effect ──next──▶ effect ──▶ …
 *     ▲                       │
 *     │ config               condition ──then──▶ effect (gated)
 *   trigger / delivery / targeting / cost / cooldown / modifier / element / tag
 *
 * - `flow` edges order effects: def.effects is the topological order of the
 *   flow sub-graph, ties broken by natural node-id order (n2 < n10).
 * - `config` edges attach single-value settings and list entries to the root.
 *   List entries (modifiers, secondary elements, tags) follow node-id order.
 * - A `condition` gates every effect reachable downstream of its `then` port;
 *   it is emitted into def.extra.conditions as
 *   `{ kind, ...fields, effects: [effectIndex…] }`.
 */
import {
  DELIVERY, TARGETING, BEHAVIORS, EFFECT_OPS, CASTER_KINDS, RESOURCES, ELEMENT_IDS,
  DEFAULT_DEF, normalizeDef, validateDef, stableStringify
} from './schema.js';

export const GRAPH_FORMAT = 'collective-ability-graph@1';

/** Condition kinds a `condition` node may gate on, with the fields each emits. */
export const CONDITION_KINDS = Object.freeze(['target-has-status', 'caster-resource-above', 'random-chance']);
const CONDITION_FIELDS = Object.freeze({
  'target-has-status': ['status'],
  'caster-resource-above': ['resource', 'amount'],
  'random-chance': ['chance']
});
const EFFECT_FIELDS = ['amount', 'status', 'duration'];

/** Port value types. A connection is legal only between ports of the same type. */
export const PORT_TYPES = Object.freeze(['flow', 'config']);

const configOut = Object.freeze([{ name: 'root', type: 'config', multi: false, required: true }]);
const num = (def, extra = {}) => ({ type: 'number', default: def, min: 0, ...extra });

/**
 * Node type registry. Each entry:
 *   label, category, description,
 *   inputs/outputs: [{ name, type: 'flow'|'config', multi, required }],
 *   params: { key: { type: 'string'|'number'|'enum'|'enum-list'|'object', default, values?, min?, optional? } },
 *   singleton: at most one node of this type may attach to the root.
 */
export const NODE_TYPES = Object.freeze({
  root: {
    label: 'Ability', category: 'core', description: 'The ability itself: identity, primary element, who may cast it.',
    inputs: [{ name: 'config', type: 'config', multi: true, required: false }],
    outputs: [{ name: 'effects', type: 'flow', multi: true, required: false }],
    params: {
      id: { type: 'string', default: '' },
      name: { type: 'string', default: '' },
      element: { type: 'enum', values: ELEMENT_IDS, default: DEFAULT_DEF.element },
      casters: { type: 'enum-list', values: CASTER_KINDS, default: [...CASTER_KINDS] },
      extra: { type: 'object', default: null, optional: true }
    }
  },
  trigger: {
    label: 'Trigger', category: 'config', singleton: true, description: 'How the cast is driven: behaviour and wind-up.',
    inputs: [], outputs: configOut,
    params: {
      behavior: { type: 'enum', values: BEHAVIORS, default: DEFAULT_DEF.behavior },
      castTime: num(DEFAULT_DEF.castTime)
    }
  },
  delivery: {
    label: 'Delivery', category: 'config', singleton: true, description: 'Shape, reach, area and persistence.',
    inputs: [], outputs: configOut,
    params: {
      delivery: { type: 'enum', values: DELIVERY, default: DEFAULT_DEF.delivery },
      range: num(DEFAULT_DEF.range),
      radius: num(DEFAULT_DEF.radius),
      duration: num(DEFAULT_DEF.duration)
    }
  },
  targeting: {
    label: 'Targeting', category: 'config', singleton: true, description: 'Which targets the cast selects.',
    inputs: [], outputs: configOut,
    params: { targeting: { type: 'enum', values: TARGETING, default: DEFAULT_DEF.targeting } }
  },
  cost: {
    label: 'Cost', category: 'config', singleton: true, description: 'Resource spent per cast.',
    inputs: [], outputs: configOut,
    params: {
      resource: { type: 'enum', values: RESOURCES, default: DEFAULT_DEF.cost.resource },
      amount: num(DEFAULT_DEF.cost.amount)
    }
  },
  cooldown: {
    label: 'Cooldown', category: 'config', singleton: true, description: 'Seconds (turns in turn mode) between casts.',
    inputs: [], outputs: configOut,
    params: { cooldown: num(DEFAULT_DEF.cooldown) }
  },
  effect: {
    label: 'Effect', category: 'flow', description: 'One effect op applied on hit; effects run in flow order.',
    inputs: [{ name: 'in', type: 'flow', multi: true, required: true }],
    outputs: [{ name: 'next', type: 'flow', multi: true, required: false }],
    params: {
      op: { type: 'enum', values: EFFECT_OPS, default: 'damage' },
      amount: num(10, { optional: true }),
      status: { type: 'string', default: null, optional: true },
      duration: num(null, { optional: true }),
      extra: { type: 'object', default: null, optional: true }
    }
  },
  condition: {
    label: 'Condition', category: 'flow', description: 'Gate: every effect downstream only applies when the condition holds.',
    inputs: [{ name: 'in', type: 'flow', multi: true, required: true }],
    outputs: [{ name: 'then', type: 'flow', multi: true, required: false }],
    params: {
      kind: { type: 'enum', values: CONDITION_KINDS, default: 'random-chance' },
      status: { type: 'string', default: null, optional: true },
      resource: { type: 'enum', values: RESOURCES, default: null, optional: true },
      amount: num(null, { optional: true }),
      chance: { type: 'number', default: 0.5, min: 0, max: 1, optional: true },
      extra: { type: 'object', default: null, optional: true }
    }
  },
  modifier: {
    label: 'Modifier', category: 'meta', description: 'One modifier instance { type, ...args } applied at compile time.',
    inputs: [], outputs: configOut,
    params: {
      type: { type: 'string', default: 'potency.scale' },
      args: { type: 'object', default: {} }
    }
  },
  element: {
    label: 'Element', category: 'meta', description: 'Adds a secondary element.',
    inputs: [], outputs: configOut,
    params: { element: { type: 'enum', values: ELEMENT_IDS, default: 'fire' } }
  },
  tag: {
    label: 'Tag', category: 'meta', description: 'Free capability tag.',
    inputs: [], outputs: configOut,
    params: { tag: { type: 'string', default: '' } }
  }
});

export const NODE_CATEGORIES = Object.freeze(['core', 'config', 'flow', 'meta']);

/** Natural id order: n2 < n10, then plain string order. */
export function compareIds(a, b) {
  const ra = String(a).match(/\d+|\D+/g) ?? [];
  const rb = String(b).match(/\d+|\D+/g) ?? [];
  for (let i = 0; i < Math.min(ra.length, rb.length); i++) {
    const x = ra[i], y = rb[i];
    const nx = /^\d/.test(x), ny = /^\d/.test(y);
    if (nx && ny) { const d = Number(x) - Number(y); if (d) return d; if (x.length !== y.length) return x.length - y.length; }
    else if (x !== y) return x < y ? -1 : 1;
  }
  return ra.length - rb.length;
}

export function getPort(type, name, dir) {
  const spec = NODE_TYPES[type];
  if (!spec) return null;
  return (dir === 'in' ? spec.inputs : spec.outputs).find((p) => p.name === name) ?? null;
}

function defaultsOf(type) {
  const out = {};
  for (const [k, p] of Object.entries(NODE_TYPES[type].params)) out[k] = structuredClone(p.default);
  return out;
}

const clone = (v) => (v === undefined ? undefined : structuredClone(v));

/** Editable node graph. Read accessors return copies; mutate only through methods. */
export class AbilityGraph {
  constructor() {
    this._nodes = new Map();
    this._edges = new Map();
    this._nextNode = 1;
    this._nextEdge = 1;
  }

  get nodes() { return [...this._nodes.values()].map(clone); }
  get edges() { return [...this._edges.values()].map(clone); }
  getNode(id) { return clone(this._nodes.get(id)) ?? null; }
  getEdge(id) { return clone(this._edges.get(id)) ?? null; }
  hasNode(id) { return this._nodes.has(id); }
  /** Edges touching a node (either end). */
  edgesOf(id) { return this.edges.filter((e) => e.from === id || e.to === id); }

  addNode(type, params = {}, { id, x = 0, y = 0 } = {}) {
    if (!NODE_TYPES[type]) throw new Error(`unknown node type "${type}"`);
    if (id == null) { do id = `n${this._nextNode++}`; while (this._nodes.has(id)); }
    else if (this._nodes.has(id)) throw new Error(`duplicate node id "${id}"`);
    this._nodes.set(id, { id, type, x, y, params: { ...defaultsOf(type), ...clone(params) } });
    return id;
  }

  removeNode(id) {
    if (!this._nodes.has(id)) throw new Error(`no node "${id}"`);
    for (const e of [...this._edges.values()]) if (e.from === id || e.to === id) this._edges.delete(e.id);
    this._nodes.delete(id);
  }

  /**
   * Connect an output port to an input port. Throws when checkConnection
   * rejects it unless `force` is set (validateGraph will then report it).
   */
  connect(fromId, fromPort, toId, toPort, { id, force = false } = {}) {
    if (!this._nodes.has(fromId) || !this._nodes.has(toId)) throw new Error(`connect: unknown node "${this._nodes.has(fromId) ? toId : fromId}"`);
    if (!force) { const why = checkConnection(this, fromId, fromPort, toId, toPort); if (why) throw new Error(`connect: ${why}`); }
    if (id == null) { do id = `e${this._nextEdge++}`; while (this._edges.has(id)); }
    else if (this._edges.has(id)) throw new Error(`duplicate edge id "${id}"`);
    this._edges.set(id, { id, from: fromId, fromPort, to: toId, toPort });
    return id;
  }

  /** disconnect(edgeId) or disconnect(fromId, fromPort, toId, toPort). Returns removed count. */
  disconnect(a, fromPort, toId, toPort) {
    if (fromPort === undefined) return this._edges.delete(a) ? 1 : 0;
    let n = 0;
    for (const e of [...this._edges.values()]) {
      if (e.from === a && e.fromPort === fromPort && e.to === toId && e.toPort === toPort) { this._edges.delete(e.id); n++; }
    }
    return n;
  }

  /** Merge a params patch (undefined resets a key to its default). `replace` swaps the whole set. */
  setParams(id, patch, { replace = false } = {}) {
    const node = this._nodes.get(id);
    if (!node) throw new Error(`no node "${id}"`);
    const defs = defaultsOf(node.type);
    const next = replace ? { ...defs } : { ...node.params };
    for (const [k, v] of Object.entries(patch)) next[k] = v === undefined ? defs[k] : clone(v);
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    node.params = next;
  }

  moveNode(id, x, y) {
    const node = this._nodes.get(id);
    if (!node) throw new Error(`no node "${id}"`);
    node.x = x; node.y = y;
  }

  toJSON() {
    return {
      format: GRAPH_FORMAT,
      nextNode: this._nextNode,
      nextEdge: this._nextEdge,
      nodes: this.nodes,
      edges: this.edges
    };
  }

  static fromJSON(json) {
    const g = new AbilityGraph();
    g._load(typeof json === 'string' ? JSON.parse(json) : json);
    return g;
  }

  /** Replace this graph's state in place (used by fromJSON and GraphHistory). */
  _load(json) {
    if (!json || json.format !== GRAPH_FORMAT) throw new Error(`expected format "${GRAPH_FORMAT}"`);
    this._nodes = new Map();
    this._edges = new Map();
    for (const n of json.nodes ?? []) {
      if (!NODE_TYPES[n.type]) throw new Error(`unknown node type "${n.type}"`);
      if (this._nodes.has(n.id)) throw new Error(`duplicate node id "${n.id}"`);
      this._nodes.set(n.id, { id: n.id, type: n.type, x: n.x ?? 0, y: n.y ?? 0, params: clone(n.params ?? {}) });
    }
    for (const e of json.edges ?? []) this._edges.set(e.id, { id: e.id, from: e.from, fromPort: e.fromPort, to: e.to, toPort: e.toPort });
    this._nextNode = json.nextNode ?? this._nodes.size + 1;
    this._nextEdge = json.nextEdge ?? this._edges.size + 1;
  }

  clone() { return AbilityGraph.fromJSON(this.toJSON()); }
}

/**
 * Why a connection would be illegal, or null when it is fine. Checks nodes,
 * port direction, port type, self-loops, duplicates and single-input ports.
 */
export function checkConnection(graph, fromId, fromPort, toId, toPort) {
  const from = graph.getNode(fromId), to = graph.getNode(toId);
  if (!from) return `unknown node "${fromId}"`;
  if (!to) return `unknown node "${toId}"`;
  if (fromId === toId) return 'cannot connect a node to itself';
  const out = getPort(from.type, fromPort, 'out');
  if (!out) return `${from.type} has no output port "${fromPort}"`;
  const inp = getPort(to.type, toPort, 'in');
  if (!inp) return `${to.type} has no input port "${toPort}"`;
  if (out.type !== inp.type) return `port type mismatch: ${out.type} → ${inp.type}`;
  const edges = graph.edges;
  if (edges.some((e) => e.from === fromId && e.fromPort === fromPort && e.to === toId && e.toPort === toPort)) return 'already connected';
  if (!out.multi && edges.some((e) => e.from === fromId && e.fromPort === fromPort)) return `output "${fromPort}" of ${fromId} accepts one connection`;
  if (!inp.multi && edges.some((e) => e.to === toId && e.toPort === toPort)) return `input "${toPort}" of ${toId} accepts one connection`;
  if (out.type === 'flow' && reachable(graph, toId).has(fromId)) return 'would create a cycle';
  return null;
}

function isFlowEdge(e, nodes) {
  const a = nodes.get(e.from), b = nodes.get(e.to);
  if (!a || !b) return false;
  return getPort(a.type, e.fromPort, 'out')?.type === 'flow' && getPort(b.type, e.toPort, 'in')?.type === 'flow';
}

function nodeMap(graph) { return new Map(graph.nodes.map((n) => [n.id, n])); }

/** Node ids reachable from `id` along flow edges (excluding `id` unless on a cycle). */
function reachable(graph, id) {
  const nodes = nodeMap(graph);
  const flow = graph.edges.filter((e) => isFlowEdge(e, nodes));
  const seen = new Set();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    for (const e of flow) if (e.from === cur && !seen.has(e.to)) { seen.add(e.to); stack.push(e.to); }
  }
  return seen;
}

/** Topological order of flow nodes (root, effect, condition); ties by node id. Cycle leftovers appended by id. */
function flowOrder(graph) {
  const nodes = nodeMap(graph);
  const ids = [...nodes.values()].filter((n) => ['root', 'effect', 'condition'].includes(n.type)).map((n) => n.id);
  const flow = graph.edges.filter((e) => isFlowEdge(e, nodes));
  const indeg = new Map(ids.map((id) => [id, 0]));
  for (const e of flow) indeg.set(e.to, indeg.get(e.to) + 1);
  const ready = ids.filter((id) => indeg.get(id) === 0);
  const order = [];
  while (ready.length) {
    ready.sort(compareIds);
    const id = ready.shift();
    order.push(id);
    for (const e of flow) if (e.from === id) { indeg.set(e.to, indeg.get(e.to) - 1); if (indeg.get(e.to) === 0) ready.push(e.to); }
  }
  const leftover = ids.filter((id) => !order.includes(id)).sort(compareIds);
  return { order: [...order, ...leftover], cyclic: leftover };
}

function checkParam(spec, v) {
  if (v === null || v === undefined) return spec.optional || spec.default === null ? null : 'is required';
  switch (spec.type) {
    case 'string': return typeof v === 'string' ? null : 'must be a string';
    case 'number':
      if (!Number.isFinite(v)) return 'must be a finite number';
      if (spec.min != null && v < spec.min) return `must be >= ${spec.min}`;
      if (spec.max != null && v > spec.max) return `must be <= ${spec.max}`;
      return null;
    case 'enum': return spec.values.includes(v) ? null : `must be one of ${spec.values.join('|')}`;
    case 'enum-list':
      if (!Array.isArray(v)) return 'must be an array';
      return v.every((x) => spec.values.includes(x)) ? null : `entries must be one of ${spec.values.join('|')}`;
    case 'object': return typeof v === 'object' && !Array.isArray(v) ? null : 'must be an object';
    default: return null;
  }
}

/**
 * Structural + semantic problems: `[{ code, message, nodeId?, edgeId? }]`, empty when valid.
 * Codes: root-count, unknown-node, bad-port, port-mismatch, multi-connection,
 * cycle, dangling, duplicate-config, unknown-param, bad-param, def.
 */
export function validateGraph(graph) {
  const problems = [];
  const add = (code, message, ref = {}) => problems.push({ code, message, ...ref });
  const nodes = nodeMap(graph);
  const edges = graph.edges;

  const roots = [...nodes.values()].filter((n) => n.type === 'root');
  if (roots.length !== 1) add('root-count', `graph must have exactly one root (found ${roots.length})`);

  for (const n of nodes.values()) {
    const spec = NODE_TYPES[n.type];
    for (const [k, v] of Object.entries(n.params)) {
      const p = spec.params[k];
      if (!p) { add('unknown-param', `${n.id}: unknown param "${k}" for ${n.type}`, { nodeId: n.id }); continue; }
      const why = checkParam(p, v);
      if (why) add('bad-param', `${n.id}.${k} ${why}`, { nodeId: n.id });
    }
  }

  const portUse = new Map();
  for (const e of edges) {
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if (!a || !b) { add('unknown-node', `edge ${e.id} references a missing node`, { edgeId: e.id }); continue; }
    const out = getPort(a.type, e.fromPort, 'out'), inp = getPort(b.type, e.toPort, 'in');
    if (!out) { add('bad-port', `edge ${e.id}: ${a.type} has no output "${e.fromPort}"`, { edgeId: e.id }); continue; }
    if (!inp) { add('bad-port', `edge ${e.id}: ${b.type} has no input "${e.toPort}"`, { edgeId: e.id }); continue; }
    if (out.type !== inp.type) add('port-mismatch', `edge ${e.id}: ${out.type} output → ${inp.type} input`, { edgeId: e.id });
    for (const [key, spec] of [[`${e.from}>${e.fromPort}`, out], [`${e.to}<${e.toPort}`, inp]]) {
      const c = (portUse.get(key) ?? 0) + 1;
      portUse.set(key, c);
      if (!spec.multi && c === 2) add('multi-connection', `port ${key} accepts one connection`, { edgeId: e.id });
    }
  }

  const { cyclic } = flowOrder(graph);
  if (cyclic.length) add('cycle', `flow cycle through ${cyclic.join(', ')}`, { nodeId: cyclic[0] });

  for (const n of nodes.values()) {
    const spec = NODE_TYPES[n.type];
    for (const p of spec.inputs) if (p.required && !portUse.has(`${n.id}<${p.name}`)) add('dangling', `${n.id}: required input "${p.name}" is not connected`, { nodeId: n.id });
    for (const p of spec.outputs) if (p.required && !portUse.has(`${n.id}>${p.name}`)) add('dangling', `${n.id}: required output "${p.name}" is not connected`, { nodeId: n.id });
  }

  if (roots.length === 1) {
    const counts = {};
    for (const e of edges) {
      if (e.to !== roots[0].id) continue;
      const t = nodes.get(e.from)?.type;
      if (t && NODE_TYPES[t].singleton) counts[t] = (counts[t] ?? 0) + 1;
    }
    for (const [t, c] of Object.entries(counts)) if (c > 1) add('duplicate-config', `root has ${c} ${t} nodes attached (max 1)`, { nodeId: roots[0].id });
    for (const msg of validateDef(graphToDef(graph))) add('def', msg);
  }
  return problems;
}

const pick = (obj, keys) => { const o = {}; for (const k of keys) if (obj[k] != null) o[k] = clone(obj[k]); return o; };

/** Compile a graph to a normalized AbilityDef. Deterministic for a given graph state. */
export function graphToDef(graph) {
  const nodes = nodeMap(graph);
  const roots = [...nodes.values()].filter((n) => n.type === 'root').sort((a, b) => compareIds(a.id, b.id));
  if (!roots.length) throw new Error('graphToDef: graph has no root node');
  const root = roots[0];
  const edges = graph.edges;
  const nodesByType = (type) => {
    const ids = edges.filter((e) => e.to === root.id && e.toPort === 'config' && nodes.get(e.from)?.type === type && e.fromPort === 'root').map((e) => e.from);
    return [...new Set(ids)].sort(compareIds).map((id) => nodes.get(id).params);
  };
  const one = (type) => nodesByType(type)[0];

  const rp = root.params;
  const def = {
    id: rp.id ?? '',
    name: rp.name ?? '',
    element: rp.element,
    casters: clone(rp.casters),
    extra: clone(rp.extra ?? {})
  };
  const trig = one('trigger');
  if (trig) { def.behavior = trig.behavior; def.castTime = trig.castTime; }
  const del = one('delivery');
  if (del) { def.delivery = del.delivery; def.range = del.range; def.radius = del.radius; def.duration = del.duration; }
  const tgt = one('targeting');
  if (tgt) def.targeting = tgt.targeting;
  const cost = one('cost');
  if (cost) def.cost = { resource: cost.resource, amount: cost.amount };
  const cd = one('cooldown');
  if (cd) def.cooldown = cd.cooldown;
  def.elements = nodesByType('element').map((p) => p.element);
  def.tags = nodesByType('tag').map((p) => p.tag);
  def.modifiers = nodesByType('modifier').map((p) => ({ ...(p.type != null ? { type: p.type } : {}), ...clone(p.args ?? {}) }));

  // Effects in flow order; conditions gate everything reachable downstream.
  const { order } = flowOrder(graph);
  const effectIds = order.filter((id) => nodes.get(id).type === 'effect');
  const index = new Map(effectIds.map((id, i) => [id, i]));
  def.effects = effectIds.map((id) => {
    const p = nodes.get(id).params;
    return { ...clone(p.extra ?? {}), op: p.op, ...pick(p, EFFECT_FIELDS) };
  });
  const conds = [...nodes.values()].filter((n) => n.type === 'condition').sort((a, b) => compareIds(a.id, b.id));
  if (conds.length) {
    def.extra.conditions = conds.map((n) => {
      const p = n.params;
      const gated = [...reachable(graph, n.id)].filter((id) => index.has(id)).map((id) => index.get(id)).sort((a, b) => a - b);
      return { ...clone(p.extra ?? {}), kind: p.kind, ...pick(p, CONDITION_FIELDS[p.kind] ?? []), effects: gated };
    });
  }
  return normalizeDef(def);
}

/** Column layout constants (px) used by defToGraph/autoLayout and the SVG renderer. */
export const LAYOUT = Object.freeze({ colWidth: 240, rowHeight: 110, nodeWidth: 180 });

/**
 * Lay out nodes in columns: config nodes (col 0), root (col 1), flow nodes by
 * longest-path depth from the root (col 2+). Rows follow node-id order.
 */
export function autoLayout(graph) {
  const nodes = nodeMap(graph);
  const { order } = flowOrder(graph);
  const flow = graph.edges.filter((e) => isFlowEdge(e, nodes));
  const depth = new Map();
  for (const id of order) {
    const preds = flow.filter((e) => e.to === id).map((e) => depth.get(e.from)).filter((d) => d != null);
    depth.set(id, nodes.get(id).type === 'root' ? 1 : (preds.length ? Math.max(...preds) + 1 : 2));
  }
  const cols = new Map();
  for (const n of [...nodes.values()].sort((a, b) => compareIds(a.id, b.id))) {
    const col = depth.get(n.id) ?? 0;
    if (!cols.has(col)) cols.set(col, []);
    cols.get(col).push(n.id);
  }
  for (const [col, ids] of cols) ids.forEach((id, row) => graph.moveNode(id, col * LAYOUT.colWidth, row * LAYOUT.rowHeight));
  return graph;
}

function validConditions(list, effectCount) {
  if (!Array.isArray(list)) return false;
  return list.every((c) => c && typeof c === 'object' && !Array.isArray(c) && CONDITION_KINDS.includes(c.kind)
    && Array.isArray(c.effects)
    && c.effects.every((i, k) => Number.isInteger(i) && i >= 0 && i < effectCount && (k === 0 || i > c.effects[k - 1]))
    && CONDITION_FIELDS[c.kind].every((f) => c[f] !== null));
}

const restOf = (obj, drop) => {
  const r = {};
  for (const [k, v] of Object.entries(obj)) if (!drop.includes(k)) r[k] = clone(v);
  return Object.keys(r).length ? r : null;
};

/**
 * Build a graph from an AbilityDef, auto-laid-out. Round-trip guarantee:
 * graphToDef(defToGraph(d)) deep-equals normalizeDef(d).
 * extra.conditions in the graphToDef shape become condition nodes; any other
 * shape stays opaque in root.extra.
 */
export function defToGraph(input) {
  const def = normalizeDef(input);
  const g = new AbilityGraph();
  const extra = clone(def.extra);
  const convert = 'conditions' in extra && validConditions(extra.conditions, def.effects.length);
  const conditions = convert ? extra.conditions : [];
  if (convert) delete extra.conditions;

  const root = g.addNode('root', { id: def.id, name: def.name, element: def.element, casters: def.casters, extra });
  const attach = (type, params) => g.connect(g.addNode(type, params), 'root', root, 'config', { force: true });
  attach('trigger', { behavior: def.behavior, castTime: def.castTime });
  attach('delivery', { delivery: def.delivery, range: def.range, radius: def.radius, duration: def.duration });
  attach('targeting', { targeting: def.targeting });
  attach('cost', { resource: def.cost?.resource, amount: def.cost?.amount });
  attach('cooldown', { cooldown: def.cooldown });
  for (const element of def.elements ?? []) attach('element', { element });
  for (const tag of def.tags ?? []) attach('tag', { tag });
  for (const m of def.modifiers ?? []) attach('modifier', { type: m?.type ?? null, args: restOf(m ?? {}, ['type']) ?? {} });

  // Conditions get lower ids than effects so the id tie-break keeps effect order.
  const condIds = conditions.map((c) => {
    const params = { kind: c.kind, status: null, resource: null, amount: null, chance: null, extra: restOf(c, ['kind', 'effects', ...CONDITION_FIELDS[c.kind]]) };
    for (const f of CONDITION_FIELDS[c.kind]) params[f] = c[f] ?? null;
    const id = g.addNode('condition', params);
    g.connect(root, 'effects', id, 'in', { force: true });
    return id;
  });
  def.effects.forEach((fx, i) => {
    const id = g.addNode('effect', {
      op: fx.op, amount: fx.amount ?? null, status: fx.status ?? null, duration: fx.duration ?? null,
      extra: restOf(fx, ['op', ...EFFECT_FIELDS])
    });
    const gates = condIds.filter((_, c) => conditions[c].effects.includes(i));
    if (gates.length) for (const c of gates) g.connect(c, 'then', id, 'in', { force: true });
    else g.connect(root, 'effects', id, 'in', { force: true });
  });
  return autoLayout(g);
}

/**
 * Undo/redo wrapper. Every mutation goes through do(); each do() is one undo
 * step (snapshot-based, so composite functions undo atomically).
 *   history.do('addNode', 'effect', { op: 'heal' })
 *   history.do((g) => { const a = g.addNode(...); g.connect(...); return a; })
 */
export class GraphHistory {
  constructor(graph = new AbilityGraph(), { limit = 200 } = {}) {
    this.graph = graph;
    this.limit = limit;
    this._undo = [];
    this._redo = [];
  }

  do(op, ...args) {
    const before = this.graph.toJSON();
    let result;
    try {
      result = typeof op === 'function' ? op(this.graph) : this.graph[op](...args);
    } catch (err) {
      this.graph._load(before);
      throw err;
    }
    const after = this.graph.toJSON();
    if (stableStringify(before) !== stableStringify(after)) {
      this._undo.push({ before, after, label: typeof op === 'string' ? op : (op.name || 'batch') });
      if (this._undo.length > this.limit) this._undo.shift();
      this._redo = [];
    }
    return result;
  }

  undo() {
    const step = this._undo.pop();
    if (!step) return false;
    this.graph._load(step.before);
    this._redo.push(step);
    return true;
  }

  redo() {
    const step = this._redo.pop();
    if (!step) return false;
    this.graph._load(step.after);
    this._undo.push(step);
    return true;
  }

  get canUndo() { return this._undo.length > 0; }
  get canRedo() { return this._redo.length > 0; }
  clear() { this._undo = []; this._redo = []; }

  addNode(...a) { return this.do('addNode', ...a); }
  removeNode(...a) { return this.do('removeNode', ...a); }
  connect(...a) { return this.do('connect', ...a); }
  disconnect(...a) { return this.do('disconnect', ...a); }
  setParams(...a) { return this.do('setParams', ...a); }
  moveNode(...a) { return this.do('moveNode', ...a); }
}
