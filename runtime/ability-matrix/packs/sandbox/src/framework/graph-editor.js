/**
 * Ability Framework — headless Ability Graph editor model + SVG renderer.
 *
 * No DOM dependency: a page wires pointer events to GraphEditorModel and
 * puts renderGraphSVG(graph) into innerHTML. All mutations go through a
 * GraphHistory so every edit is undoable.
 */
import {
  AbilityGraph, GraphHistory, NODE_TYPES, NODE_CATEGORIES, LAYOUT, checkConnection, getPort, compareIds
} from './graph.js';

const HEADER = 24, PORT_ROW = 18, FOOTER = 20;

/** Palette: NODE_TYPES grouped by category, in NODE_CATEGORIES order. */
export function paletteGroups() {
  return NODE_CATEGORIES.map((category) => ({
    category,
    types: Object.entries(NODE_TYPES).filter(([, s]) => s.category === category)
      .map(([type, s]) => ({ type, label: s.label, description: s.description }))
  })).filter((g) => g.types.length);
}

/** Short human label summarising a node's params (also used in the SVG). */
export function nodeLabel(node) {
  const p = node.params ?? {};
  switch (node.type) {
    case 'root': return `${p.name || p.id || 'ability'} (${p.element})`;
    case 'trigger': return `${p.behavior}${p.castTime ? ` ${p.castTime}s` : ''}`;
    case 'delivery': return `${p.delivery} r${p.range}${p.radius ? ` ⌀${p.radius}` : ''}`;
    case 'targeting': return p.targeting;
    case 'cost': return `${p.amount} ${p.resource}`;
    case 'cooldown': return `cd ${p.cooldown}s`;
    case 'effect': return [p.op, p.amount, p.status, p.duration != null ? `${p.duration}s` : null].filter((v) => v != null && v !== '').join(' ');
    case 'condition':
      if (p.kind === 'target-has-status') return `if target ${p.status ?? '?'}`;
      if (p.kind === 'caster-resource-above') return `if ${p.resource ?? '?'} > ${p.amount ?? 0}`;
      return `if chance ${p.chance ?? '?'}`;
    case 'modifier': return p.type ?? 'modifier';
    case 'element': return `+${p.element}`;
    case 'tag': return `#${p.tag}`;
    default: return node.type;
  }
}

/** Pixel geometry of a node box and its ports. */
export function nodeGeometry(node) {
  const spec = NODE_TYPES[node.type];
  const rows = Math.max(spec.inputs.length, spec.outputs.length, 1);
  const w = LAYOUT.nodeWidth, h = HEADER + rows * PORT_ROW + FOOTER;
  const port = (list, i, right) => ({ name: list[i].name, type: list[i].type, x: node.x + (right ? w : 0), y: node.y + HEADER + i * PORT_ROW + PORT_ROW / 2 });
  return {
    x: node.x, y: node.y, w, h,
    inputs: spec.inputs.map((_, i) => port(spec.inputs, i, false)),
    outputs: spec.outputs.map((_, i) => port(spec.outputs, i, true))
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const COLORS = { core: '#f5c542', config: '#5aa9e6', flow: '#e66a5a', meta: '#9b7be6' };
const EDGE_COLORS = { flow: '#e66a5a', config: '#5aa9e6' };

/**
 * Render a graph as a standalone SVG string: node boxes (header = type label,
 * footer = nodeLabel), port dots, bezier edges. `selected` highlights node ids.
 */
export function renderGraphSVG(graph, { selected = [], padding = 20 } = {}) {
  const nodes = graph.nodes.sort((a, b) => compareIds(a.id, b.id));
  const geo = new Map(nodes.map((n) => [n.id, nodeGeometry(n)]));
  let minX = 0, minY = 0, maxX = 0, maxY = 0;
  for (const g of geo.values()) {
    minX = Math.min(minX, g.x); minY = Math.min(minY, g.y);
    maxX = Math.max(maxX, g.x + g.w); maxY = Math.max(maxY, g.y + g.h);
  }
  const vb = [minX - padding, minY - padding, maxX - minX + 2 * padding, maxY - minY + 2 * padding];
  const sel = new Set(selected);
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vb[2]}" height="${vb[3]}" font-family="sans-serif" font-size="12">`];

  out.push('<g class="edges">');
  for (const e of graph.edges) {
    const a = geo.get(e.from)?.outputs.find((p) => p.name === e.fromPort);
    const b = geo.get(e.to)?.inputs.find((p) => p.name === e.toPort);
    if (!a || !b) continue;
    const dx = Math.max(40, Math.abs(b.x - a.x) / 2);
    const d = `M${a.x} ${a.y} C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`;
    const bad = a.type !== b.type;
    out.push(`<path data-edge="${esc(e.id)}" class="edge ${esc(a.type)}" d="${d}" fill="none" stroke="${bad ? '#ff00ff' : EDGE_COLORS[a.type]}" stroke-width="2"${bad ? ' stroke-dasharray="4 3"' : ''}/>`);
  }
  out.push('</g><g class="nodes">');
  for (const n of nodes) {
    const g = geo.get(n.id), spec = NODE_TYPES[n.type];
    const color = COLORS[spec.category] ?? '#999';
    out.push(`<g data-node="${esc(n.id)}" class="node ${esc(n.type)}${sel.has(n.id) ? ' selected' : ''}">`);
    out.push(`<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="6" fill="#1e1f26" stroke="${sel.has(n.id) ? '#ffffff' : color}" stroke-width="${sel.has(n.id) ? 3 : 1.5}"/>`);
    out.push(`<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${HEADER}" rx="6" fill="${color}"/>`);
    out.push(`<text x="${g.x + 8}" y="${g.y + 16}" fill="#111" font-weight="bold">${esc(spec.label)} · ${esc(n.id)}</text>`);
    for (const p of g.inputs) out.push(`<circle data-port="in:${esc(p.name)}" cx="${p.x}" cy="${p.y}" r="5" fill="${EDGE_COLORS[p.type]}"/><text x="${p.x + 8}" y="${p.y + 4}" fill="#aaa">${esc(p.name)}</text>`);
    for (const p of g.outputs) out.push(`<circle data-port="out:${esc(p.name)}" cx="${p.x}" cy="${p.y}" r="5" fill="${EDGE_COLORS[p.type]}"/><text x="${p.x - 8}" y="${p.y + 4}" fill="#aaa" text-anchor="end">${esc(p.name)}</text>`);
    out.push(`<text class="label" x="${g.x + 8}" y="${g.y + g.h - 6}" fill="#eee">${esc(nodeLabel(n))}</text>`);
    out.push('</g>');
  }
  out.push('</g></svg>');
  return out.join('');
}

/**
 * Headless editor state: selection, dragging, connect-by-drag and palette.
 * All graph changes go through `history` (a GraphHistory).
 */
export class GraphEditorModel {
  constructor(graphOrHistory = new AbilityGraph()) {
    this.history = graphOrHistory instanceof GraphHistory ? graphOrHistory : new GraphHistory(graphOrHistory);
    this.selection = new Set();
    this.drag = null;        // { ids, startX, startY, origin: Map<id,{x,y}> }
    this.pending = null;     // { nodeId, port, dir } while dragging a wire
    this._listeners = new Set();
  }

  get graph() { return this.history.graph; }
  palette() { return paletteGroups(); }
  onChange(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  _emit() { for (const fn of this._listeners) fn(this); }

  // --- selection -------------------------------------------------------
  select(id, { additive = false } = {}) {
    if (!additive) this.selection.clear();
    if (id != null && this.graph.hasNode(id)) {
      if (additive && this.selection.has(id)) this.selection.delete(id); else this.selection.add(id);
    }
    this._emit();
  }
  clearSelection() { this.selection.clear(); this._emit(); }
  get selected() { return [...this.selection].sort(compareIds); }

  // --- palette / create / delete ---------------------------------------
  addFromPalette(type, x = 0, y = 0, params = {}) {
    const id = this.history.addNode(type, params, { x, y });
    this.select(id);
    return id;
  }
  deleteSelection() {
    const ids = this.selected;
    if (!ids.length) return 0;
    this.history.do(function deleteSelection(g) { for (const id of ids) g.removeNode(id); });
    this.selection.clear();
    this._emit();
    return ids.length;
  }
  setParams(id, patch) { this.history.setParams(id, patch); this._emit(); }

  // --- dragging --------------------------------------------------------
  /** Start dragging the node under the pointer (selecting it if needed). */
  beginDrag(id, px, py) {
    if (!this.selection.has(id)) this.select(id);
    const origin = new Map(this.selected.map((s) => { const n = this.graph.getNode(s); return [s, { x: n.x, y: n.y }]; }));
    this.drag = { startX: px, startY: py, dx: 0, dy: 0, origin };
  }
  /** Live positions while dragging (graph untouched until endDrag). */
  dragTo(px, py) {
    if (!this.drag) return null;
    this.drag.dx = px - this.drag.startX; this.drag.dy = py - this.drag.startY;
    this._emit();
    return this.dragPositions();
  }
  dragPositions() {
    if (!this.drag) return {};
    const out = {};
    for (const [id, o] of this.drag.origin) out[id] = { x: o.x + this.drag.dx, y: o.y + this.drag.dy };
    return out;
  }
  /** Commit the drag as one undo step. */
  endDrag({ snap = 0 } = {}) {
    if (!this.drag) return;
    const pos = this.dragPositions();
    this.drag = null;
    const s = (v) => (snap ? Math.round(v / snap) * snap : v);
    this.history.do(function moveNodes(g) { for (const [id, p] of Object.entries(pos)) g.moveNode(id, s(p.x), s(p.y)); });
    this._emit();
  }
  cancelDrag() { this.drag = null; this._emit(); }

  // --- connect by drag -------------------------------------------------
  /**
   * Can a wire go from `from` to `to`? Endpoints are `{ nodeId, port }`;
   * direction is inferred (either end may be the output). Returns
   * `{ ok, reason?, from, to }` with from/to normalised to output → input.
   */
  canConnect(a, b) {
    const na = this.graph.getNode(a?.nodeId), nb = this.graph.getNode(b?.nodeId);
    if (!na || !nb) return { ok: false, reason: 'unknown node' };
    let from = a, to = b;
    if (!getPort(na.type, a.port, 'out') && getPort(na.type, a.port, 'in')) { from = b; to = a; }
    const reason = checkConnection(this.graph, from.nodeId, from.port, to.nodeId, to.port);
    return reason ? { ok: false, reason, from, to } : { ok: true, from, to };
  }
  startConnection(nodeId, port) { this.pending = { nodeId, port }; this._emit(); }
  /** Finish a wire drag; returns the new edge id or null (with `lastError` set). */
  finishConnection(nodeId, port) {
    const start = this.pending;
    this.pending = null;
    if (!start) return null;
    const check = this.canConnect(start, { nodeId, port });
    if (!check.ok) { this.lastError = check.reason; this._emit(); return null; }
    this.lastError = null;
    const id = this.history.connect(check.from.nodeId, check.from.port, check.to.nodeId, check.to.port);
    this._emit();
    return id;
  }
  cancelConnection() { this.pending = null; this._emit(); }

  undo() { const r = this.history.undo(); this._prune(); return r; }
  redo() { const r = this.history.redo(); this._prune(); return r; }
  _prune() { for (const id of [...this.selection]) if (!this.graph.hasNode(id)) this.selection.delete(id); this._emit(); }

  render() { return renderGraphSVG(this.graph, { selected: this.selected }); }
}
