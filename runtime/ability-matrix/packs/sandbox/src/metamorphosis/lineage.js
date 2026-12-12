/**
 * Lineage graph and energy/damage accounting.
 *
 * A lineage is a DAG: bifurcation and recursion add children, fusion adds a
 * node with several parents (which may come from different roots). Every root
 * has a fixed energy and damage ceiling derived from its original cast, so
 * repeated division and fusion can never create free energy or damage.
 */
import { MICRO } from './schema.js';

export const DEFAULT_LIMITS = Object.freeze({
  maxDepth: 4,
  maxDescendantsPerRoot: 24,
  maxMutationsPerInstance: 6,
  maxMutationEventsPerTick: 24,
  maxInstances: 192,
  maxLineageNodes: 1024,
  /** A root's energy may grow by at most this factor (absorption, ascension). */
  energyAmplification: 1.75,
  /** A root's total damage may exceed its authored payload by at most this factor. */
  damageAmplification: 1.6,
  /** A body is struck by one lineage at most once per this many ticks. */
  lineageHitTicks: 12,
  /** Cross-system causal depth: mutation → reaction → mutation … */
  maxCausalDepth: 3,
  /** Reactions Metamorphosis may submit to Catalyst per tick. */
  reactionsPerTick: 4,
  /** World deposits Metamorphosis may submit to Genesis per tick. */
  depositsPerTick: 8
});

export class LineageLedger {
  constructor(limits = DEFAULT_LIMITS) {
    this.limits = limits;
    /** id → node */
    this.nodes = new Map();
    /** rootId → root budget record */
    this.roots = new Map();
  }

  addRoot(instance, tick) {
    const energy = instance.phenotype.energetic.energy;
    const damage = instance.phenotype.effect.damage;
    this.roots.set(instance.id, {
      rootId: instance.id, abilityUid: instance.abilityUid, castId: instance.castId, ownerId: instance.control.ownerId,
      initialEnergy: energy, energyCap: Math.floor(energy * this.limits.energyAmplification),
      initialDamage: damage, damageCap: Math.floor(damage * this.limits.damageAmplification),
      damageSpent: 0, energyAbsorbed: 0, energyConsumed: 0, descendants: 0, kills: [], terminated: false
    });
    this._node(instance, [], instance.id, 0, tick);
  }

  _node(instance, parents, rootIds, generation, tick) {
    const roots = Array.isArray(rootIds) ? [...new Set(rootIds)].sort() : [rootIds];
    this.nodes.set(instance.id, {
      id: instance.id, parents: [...parents], children: [], roots, generation, bornTick: tick,
      abilityUid: instance.abilityUid, ownerId: instance.control.ownerId, termination: null, ownershipChanges: []
    });
    instance.lineage = { rootId: roots[0], roots, parents: [...parents], generation };
  }

  node(id) { return this.nodes.get(id) ?? null; }
  root(id) { return this.roots.get(id) ?? null; }

  /** Ancestors of a node, transitively (bounded by graph size). */
  ancestors(id) {
    const seen = new Set();
    const stack = [...(this.nodes.get(id)?.parents ?? [])];
    while (stack.length) {
      const next = stack.pop();
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(...(this.nodes.get(next)?.parents ?? []));
    }
    return seen;
  }

  /** Can a new node with these parents be admitted? Returns a refusal code or null. */
  admit(parents, generation, extraDescendants = 1) {
    if (generation > this.limits.maxDepth) return 'max-lineage-depth';
    if (this.nodes.size + extraDescendants > this.limits.maxLineageNodes) return 'max-descendants-per-root';
    const roots = new Set(parents.flatMap(p => this.nodes.get(p)?.roots ?? []));
    for (const r of roots) {
      const rec = this.roots.get(r);
      if (rec && rec.descendants + extraDescendants > this.limits.maxDescendantsPerRoot) return 'max-descendants-per-root';
    }
    // Fusion-loop prevention: fusing an instance with its own ancestor/descendant,
    // or re-merging two branches of one lineage (they share a root).
    if (parents.length > 1) {
      const seen = new Set();
      for (const p of parents) {
        const roots = this.nodes.get(p)?.roots ?? [];
        if (roots.some(r => seen.has(r))) return 'fusion-loop';
        for (const r of roots) seen.add(r);
      }
      for (const a of parents) for (const b of parents) {
        if (a !== b && (this.ancestors(a).has(b))) return 'fusion-loop';
      }
    }
    return null;
  }

  addChild(child, parents, tick) {
    const parentNodes = parents.map(p => this.nodes.get(p));
    const generation = Math.max(...parentNodes.map(n => n.generation)) + 1;
    const roots = parentNodes.flatMap(n => n.roots);
    this._node(child, parents, roots, generation, tick);
    for (const n of parentNodes) n.children.push(child.id);
    for (const r of new Set(roots)) {
      const rec = this.roots.get(r);
      if (rec) rec.descendants++;
    }
    return generation;
  }

  /** Remaining energy headroom across a node's roots (the smallest wins). */
  energyHeadroom(id, currentTotal) {
    const n = this.nodes.get(id);
    if (!n) return 0;
    let headroom = Infinity;
    for (const r of n.roots) {
      const rec = this.roots.get(r);
      if (!rec) continue;
      headroom = Math.min(headroom, rec.energyCap - (currentTotal(r) ?? 0));
    }
    return Math.max(0, headroom === Infinity ? 0 : headroom);
  }

  creditAbsorption(id, amount) {
    for (const r of this.nodes.get(id)?.roots ?? []) {
      const rec = this.roots.get(r);
      if (rec) rec.energyAbsorbed += amount;
    }
  }

  creditConsumption(id, amount) {
    for (const r of this.nodes.get(id)?.roots ?? []) {
      const rec = this.roots.get(r);
      if (rec) rec.energyConsumed += amount;
    }
  }

  /** Reserve damage against every root of a node; returns what may be dealt. */
  spendDamage(id, requested) {
    const n = this.nodes.get(id);
    if (!n) return 0;
    let allowed = requested;
    for (const r of n.roots) {
      const rec = this.roots.get(r);
      if (rec) allowed = Math.min(allowed, Math.max(0, rec.damageCap - rec.damageSpent));
    }
    // Multi-root nodes split the debit across roots so neither root's cap is exceeded twice.
    const share = n.roots.length ? Math.floor(allowed / n.roots.length) : 0;
    let rest = allowed - share * n.roots.length;
    for (const r of n.roots) {
      const rec = this.roots.get(r);
      if (!rec) continue;
      rec.damageSpent += share + (rest-- > 0 ? 1 : 0);
    }
    return allowed;
  }

  /** One kill credit per body per lineage root; returns true when newly credited. */
  creditKill(id, targetId, ownerId) {
    const n = this.nodes.get(id);
    if (!n) return false;
    const root = this.roots.get(n.roots[0]);
    if (!root || root.kills.some(k => k.targetId === targetId)) return false;
    root.kills.push({ targetId, ownerId, instanceId: id });
    return true;
  }

  recordOwnership(id, from, to, tick, cause) {
    const n = this.nodes.get(id);
    if (n) { n.ownershipChanges.push({ tick, from, to, cause }); n.ownerId = to; }
  }

  terminate(id, reason, tick) {
    const n = this.nodes.get(id);
    if (n && !n.termination) n.termination = { reason, tick };
  }

  /** Bounded storage: forget finished roots whose nodes are all terminated. */
  prune(liveIds) {
    if (this.nodes.size <= this.limits.maxLineageNodes / 2) return 0;
    let removed = 0;
    for (const [rootId, rec] of [...this.roots].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const members = [...this.nodes.values()].filter(n => n.roots.includes(rootId));
      if (members.some(m => liveIds.has(m.id))) continue;
      for (const m of members) if (m.roots.every(r => r === rootId || !this.roots.has(r))) { this.nodes.delete(m.id); removed++; }
      this.roots.delete(rootId);
    }
    return removed;
  }

  graph(rootId) {
    const nodes = [...this.nodes.values()].filter(n => n.roots.includes(rootId)).sort((a, b) => a.generation - b.generation || (a.id < b.id ? -1 : 1));
    return { root: this.roots.get(rootId) ?? null, nodes: structuredClone(nodes) };
  }

  snapshot() {
    return { nodes: structuredClone([...this.nodes]), roots: structuredClone([...this.roots]) };
  }

  restore(snap) {
    this.nodes = new Map(structuredClone(snap.nodes));
    this.roots = new Map(structuredClone(snap.roots));
  }
}

export { MICRO };
