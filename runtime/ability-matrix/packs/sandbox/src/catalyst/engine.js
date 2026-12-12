// Simulation clock and routing. Combat, rendering and terrain writes belong to consumers.
import { evaluateReaction } from './graph.js';

export const ENGINE_VERSION = 'catalyst-engine@1';
export const REPLAY_VERSION = 'catalyst-replay@1';
export const DEFAULT_BUDGETS = Object.freeze({
  maxDepth: 5, maxEventsPerTick: 64, perRegion: 8, maxQueue: 256, maxChainEvents: 32,
  maxProducts: 256, maxTrace: 256, maxInputs: 128, maxReceipts: 1024, receiptTicks: 120
});
const MAX_INPUT_BYTES = 16384;
const MICRO = 1000000;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const order = (a, b) => a.dueTick - b.dueTick || b.priority - a.priority || compare(a.eventId, b.eventId);
const clamp = n => Math.max(0, Math.min(1, n));
const clone = value => structuredClone(value);

function boundedInt(value, min, max, field) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new RangeError(field);
  return value;
}

function identifier(value, field) {
  if (typeof value !== 'string' || !value.length || value.length > 128) throw new TypeError(field);
  return value;
}

function validateElements(elements) {
  if (!Array.isArray(elements) || !elements.length || elements.length > 3) throw new TypeError('elements');
  for (const item of elements) {
    identifier(typeof item === 'string' ? item : item?.element, 'element');
    if (item?.intensity !== undefined && !(Number.isFinite(item.intensity) && item.intensity >= 0 && item.intensity <= 1)) {
      throw new RangeError('element intensity');
    }
  }
}

function canonical(value, depth = 0) {
  if (depth > 40) throw new RangeError('nested data');
  if (Array.isArray(value)) return value.map(item => canonical(item, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort(compare).map(key => [key, canonical(value[key], depth + 1)]));
  }
  return value;
}

function cleanInput(input) {
  const json = JSON.stringify(input);
  if (!json || json.length > MAX_INPUT_BYTES) throw new RangeError('reaction input size');
  const data = canonical(JSON.parse(json));
  validateElements(data.elements);
  const checkPosition = point => {
    if(point!=null && (!Array.isArray(point) || point.length!==3 ||
      !point.every(n=>Number.isFinite(n) && Math.abs(n)<=1e6))) throw new RangeError('reaction position');
  };
  checkPosition(data.position);
  for (const field of ['eventId','castId','sourceId','regionId','targetId','scope']) {
    if (data[field] != null) identifier(data[field], field);
  }
  if (data.eventId?.startsWith('@')) throw new TypeError('reserved event ID prefix');
  boundedInt(data.delayTicks ?? 1, 0, 100000, 'delayTicks');
  boundedInt(data.priority ?? 0, -10000, 10000, 'priority');
  if (data.intensity != null && !(Number.isFinite(data.intensity) && data.intensity >= 0 && data.intensity <= 1)) {
    throw new RangeError('intensity');
  }
  for (const [region, links] of Object.entries(data.network ?? {})) {
    identifier(region, 'network region');
    if (!Array.isArray(links) || links.length > 64) throw new RangeError('network degree');
    for (const next of links) identifier(next, 'neighbor');
  }
  for (const [region, at] of Object.entries(data.regions ?? {})) {
    identifier(region, 'region');
    checkPosition(at.position);
    if (at.targetId != null) identifier(at.targetId, 'region target');
    if (at.elements) validateElements(at.elements);
  }
  return data;
}

function checksum(data) {
  let h = 2166136261;
  const text = JSON.stringify(canonical(data));
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

export class ReactionEngine {
  constructor({ evaluate = evaluateReaction, seed = 1, tickRate = 30, budgets = {} } = {}) {
    this.evaluate = evaluate;
    this.seed = boundedInt(seed, 0, 0xffffffff, 'seed');
    this.tickRate = boundedInt(tickRate, 1, 240, 'tickRate');
    this.budgets = { ...DEFAULT_BUDGETS };
    for (const [key, value] of Object.entries(budgets)) {
      if (!Object.hasOwn(DEFAULT_BUDGETS, key)) throw new Error('Unknown reaction budget ' + key);
      this.budgets[key] = boundedInt(value, key === 'maxDepth' ? 0 : 1, 65536, key);
    }
    Object.freeze(this.budgets);
    this.tick = 0;
    this.sequence = 0;
    this.accumulator = 0;
    this.pending = [];
    this.roots = new Map();
    this.receipts = new Map();
    this.active = new Map();
    this.exposure = new Map();
    this.diagnostics = [];
    this.counts = { resolved: 0, deferred: 0, peakDepth: 0, stops: {} };
    this.inputs = [];
    this.checkpoint = this.snapshot();
  }

  _record(kind, payload) {
    if (this.inputs.length >= this.budgets.maxInputs) {
      this.checkpoint = this.snapshot();
      this.inputs = [];
    }
    this.inputs.push({ tick: this.tick, kind, payload });
  }

  _trace(item) {
    if (this.diagnostics.length === this.budgets.maxTrace) this.diagnostics.shift();
    this.diagnostics.push({ tick: this.tick, ...item });
  }

  _stop(reason, eventId) {
    this.counts.stops[reason] = (this.counts.stops[reason] || 0) + 1;
    this._trace({ reason, eventId });
    return { accepted: false, reason, eventId };
  }

  submit(input) {
    const data = cleanInput(input);
    this._record('submit', data);
    const serial = ++this.sequence;
    const eventId = data.eventId ?? '@input/' + serial;
    if (this.receipts.has(eventId) || this.roots.has(eventId)) return this._stop('duplicate', eventId);
    if (this.pending.length >= this.budgets.maxQueue) return this._stop('queue-full', eventId);
    if (this.receipts.size >= this.budgets.maxReceipts) return this._stop('receipt-capacity', eventId);
    const regionId = data.regionId ?? 'local';
    const root = { serial, data, visited: [regionId], count: 1 };
    this.roots.set(eventId, root);
    this.receipts.set(eventId, this.tick + this.budgets.receiptTicks);
    const intensity = data.intensity ?? Math.max(...data.elements.map(el => el?.intensity ?? 1));
    this.pending.push({
      eventId, rootId: eventId, parentId: null, castId: data.castId ?? '@cast/' + serial,
      sourceId: data.sourceId ?? 'environment', regionId, targetId: data.targetId ?? regionId,
      position: data.position ?? null, attribution: data.attribution ?? null, scope: data.scope ?? 'reaction', intensity,
      depth: 0, dueTick: this.tick + Math.max(1, data.delayTicks ?? 1), priority: data.priority ?? 0,
      elements: data.elements, context: data.context ?? {}
    });
    return { accepted: true, eventId };
  }

  _route(event, root, resolution) {
    const def = resolution.definition;
    const candidates = root.data.network?.[event.regionId];
    if (!def?.secondary || !Array.isArray(candidates) || !candidates.length || !resolution.products?.length) return;
    const transfer = Math.min(event.intensity, resolution.consequence?.spread ?? 0);
    if (!(transfer > 0)) return;
    if (event.depth >= Math.min(this.budgets.maxDepth, def.propagation?.depth ?? 0)) {
      this._stop('max-depth', event.eventId);
      return;
    }
    const links = [...new Set(candidates)].sort(compare);
    const destinations = links.filter(id => !root.visited.includes(id));
    if (destinations.length !== links.length) this._stop('visited', event.eventId);
    if (!destinations.length) return;
    const share = Math.floor(transfer * MICRO / destinations.length) / MICRO;
    if (share <= 0) { this._stop('exhausted', event.eventId); return; }
    for (const regionId of destinations) {
      if (root.count >= this.budgets.maxChainEvents) { this._stop('chain-budget', event.eventId); break; }
      if (this.pending.length >= this.budgets.maxQueue) { this._stop('queue-full', event.eventId); break; }
      // Each destination is admitted once per initial contact, including diamond joins.
      root.visited.push(regionId);
      const seq = ++root.count;
      const at = Object.hasOwn(root.data.regions ?? {}, regionId) ? root.data.regions[regionId] : {};
      const product = resolution.products[0];
      const elements = [{ element: product.element, productId: product.id, intensity: share },
        ...(at.elements ?? [product.element]).slice(0, 2)];
      this.pending.push({
        ...event, eventId: '@front/' + root.serial + '/' + seq, parentId: event.eventId,
        regionId, targetId: at.targetId ?? regionId, scope: 'propagated', intensity: share,
        position: at.position ?? null, depth: event.depth + 1, elements,
        dueTick: this.tick + Math.max(1, def.propagation?.delayTicks ?? 1),
        context: { ...event.context, ...at.context, products: [product.id] }
      });
    }
  }

  // Resolve keyed reagents at settlement time: another reaction in this
  // tick may already have transformed, consumed or expired that inventory.
  _feedstock(event) {
    const selected = new Map();
    const elements = [];
    for (const reagent of event.elements) {
      if (reagent?.productKey == null) {
        elements.push(reagent);
        continue;
      }
      const key = reagent.productKey;
      const live = this.active.get(key);
      if (!live || selected.has(key) || live.regionId !== event.regionId ||
          live.element !== reagent.element || live.id !== reagent.productId) return null;
      selected.set(key, live);
      elements.push({ ...reagent, quantity: Math.min(live.quantity, reagent.quantity ?? 1),
        intensity: Math.min(this._strength(live), reagent.intensity ?? 1) });
    }
    return { elements, selected };
  }

  _strength(product) {
    const elapsed = this.tick - product.tick;
    return product.intensity * clamp(1 - product.decay * elapsed);
  }

  step() {
    this.tick++;
    for (const [id, until] of this.receipts) if (until <= this.tick && !this.roots.has(id)) this.receipts.delete(id);
    for (const [key, product] of this.active) if (product.expiresTick <= this.tick) this.active.delete(key);
    for (const [key, charge] of this.exposure) if (charge.expiresTick <= this.tick) this.exposure.delete(key);
    this.pending.sort(order);
    const perRegion = new Map();
    const due = [];
    this.pending = this.pending.filter(event => {
      if (event.dueTick > this.tick) return true;
      const used = perRegion.get(event.regionId) ?? 0;
      if (due.length === this.budgets.maxEventsPerTick || used >= this.budgets.perRegion) {
        this.counts.deferred++;
        return true;
      }
      perRegion.set(event.regionId, used + 1);
      due.push(event);
      return false;
    });
    const output = [];
    for (const event of due) {
      const root = this.roots.get(event.rootId);
      const exposureKey = JSON.stringify([event.targetId, event.regionId,
        ...event.elements.map(item => typeof item === 'string' ? item : item.element)]);
      const stored = this.exposure.get(exposureKey);
      const parameters = { ...event.context.parameters };
      if (stored) parameters.saturation = Math.max(parameters.saturation ?? 0, stored.charge);
      const stock = this._feedstock(event);
      // Sample at the receiving cell on this tick, including propagated arrivals.
      const laws = this.territory?.at(event.position,event.sourceId,event.attribution?.teamId);
      let resolution = stock ? this.evaluate(stock.elements, { ...event.context, parameters, seed: this.seed,
        domainThreshold:laws?.reactionThreshold ?? 1, domainInhibited:laws?.reactionInhibition === true,
        tick: this.tick, intensity: event.intensity }) : {
        reactionId: null, name: 'Unavailable feedstock', classification: 'rejection',
        reason: 'missing, duplicate or incompatible persistent product', products: [], consequence: null, definition: null
      };
      const debits = new Map();
      if (stock && resolution.consequence) {
        for (const stage of resolution.trace ?? [resolution]) {
          for (const { key, quantity } of stage.consequence?.materialUse ?? []) {
            if (stock.selected.has(key) && quantity > 0) debits.set(key, (debits.get(key) ?? 0) + quantity);
          }
        }
      }
      let released = 0;
      for (const [key, debit] of debits) {
        if (stock.selected.get(key).quantity - debit <= 1e-9) released++;
      }
      if ((resolution.products?.length ?? 0) + this.active.size - released > this.budgets.maxProducts) {
        this._stop('product-budget', event.eventId);
        resolution = { ...resolution, classification: 'rejection', reason: 'persistent product capacity',
          products: [], consequence: null, definition: null };
      } else if (debits.size) {
        // Atomic with output admission. Scale down the source energy with
        // material spent. A declared unconsumed catalyst remains available.
        for (const [key, debit] of debits) {
          const product = stock.selected.get(key);
          const left = Math.max(0, product.quantity - debit);
          if (left <= 1e-9) this.active.delete(key);
          else {
            product.intensity *= left / product.quantity;
            product.quantity = left;
          }
        }
      }
      if (resolution.definition?.family === 'saturation' && resolution.consequence) {
        if (resolution.consequence.activated) this.exposure.delete(exposureKey);
        else if (stored || this.exposure.size < this.budgets.maxProducts) {
          this.exposure.set(exposureKey, { charge: clamp(resolution.consequence.charge), castId: event.castId,
            regionId: event.regionId, expiresTick: this.tick + resolution.definition.durationTicks });
        } else this._stop('exposure-budget', event.eventId);
      }
      const record = { ...event, elements: stock?.elements ?? event.elements, tick: this.tick, resolution };
      this.counts.resolved++;
      this.counts.peakDepth = Math.max(this.counts.peakDepth, event.depth);
      this._trace({ eventId: event.eventId, rootId:event.rootId, depth:event.depth, regionId:event.regionId,
        reactionId:resolution.reactionId, classification:resolution.classification });
      for (const [index, p] of (resolution.products ?? []).entries()) {
        const duration = Math.max(1, resolution.definition?.durationTicks ?? 1);
        const productKey = JSON.stringify([root.serial, event.eventId, index]);
        this.active.set(productKey, {
          ...p, productKey, quantity: clamp(p.quantity ?? 1), intensity: clamp(p.intensity ?? event.intensity), tick: this.tick,
          expiresTick: this.tick + duration, decay: resolution.definition?.decay ?? 0, regionId: event.regionId, targetId: event.targetId,
          castId: event.castId, sourceId: event.sourceId, attribution: event.attribution, rootId: event.rootId, eventId: event.eventId
        });
      }
      this._route(event, root, resolution);
      output.push({ ...record, context: clone(record.context), elements: clone(record.elements),
        position: clone(record.position), attribution: clone(record.attribution) });
    }
    this._releaseRoots();
    return output;
  }

  _releaseRoots() {
    if (!this.roots.size) return;
    const live = new Set(this.pending.map(event => event.rootId));
    for (const id of this.roots.keys()) {
      if (live.has(id)) continue;
      this.roots.delete(id);
      this.receipts.set(id, this.tick + this.budgets.receiptTicks);
    }
  }

  advance(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > 60) throw new RangeError('advance accepts 0–60 seconds');
    this.accumulator += seconds * this.tickRate;
    const count = Math.floor(this.accumulator + 1e-9);
    this.accumulator = Math.max(0, this.accumulator - count);
    const output = [];
    for (let i = 0; i < count; i++) output.push(...this.step());
    return output;
  }

  _purge(field, id) {
    identifier(id, field);
    this._record(field === 'castId' ? 'cancel' : 'suppress', id);
    let removed = 0;
    this.pending = this.pending.filter(event => { if (event[field] !== id) return true; removed++; return false; });
    for (const [key, product] of this.active) if (product[field] === id) { this.active.delete(key); removed++; }
    for (const [key, charge] of this.exposure) if (charge[field] === id) { this.exposure.delete(key); removed++; }
    this._releaseRoots();
    this._trace({ reason: field === 'castId' ? 'cancel' : 'suppress', id, removed });
    return removed;
  }

  cancel(castId) { return this._purge('castId', castId); }
  suppress(regionId) { return this._purge('regionId', regionId); }
  products(regionId = null) {
    const products = [];
    for (const [productKey, product] of this.active) {
      if (regionId !== null && product.regionId !== regionId) continue;
      products.push({ ...product, productKey, intensity: this._strength(product) });
    }
    return clone(products);
  }
  trace() { return clone(this.diagnostics); }
  metrics() {
    return { tick: this.tick, queued: this.pending.length, activeProducts: this.active.size,
      activeCharges: this.exposure.size, activeChains: this.roots.size, receipts: this.receipts.size, ...clone(this.counts) };
  }

  snapshot() {
    return clone({ version: ENGINE_VERSION, tickRate: this.tickRate, seed: this.seed, budgets: this.budgets,
      tick: this.tick, sequence: this.sequence, accumulator: this.accumulator, pending: this.pending,
      roots: [...this.roots], receipts: [...this.receipts], active: [...this.active], exposure: [...this.exposure], counts: this.counts });
  }

  restore(snap) {
    if (snap?.version !== ENGINE_VERSION || snap.tickRate !== this.tickRate || snap.seed !== this.seed ||
        checksum(snap.budgets) !== checksum(this.budgets)) throw new Error('Incompatible reaction snapshot');
    const state = clone(snap);
    if (state.pending.length > this.budgets.maxQueue || state.roots.length > this.budgets.maxQueue ||
        state.receipts.length > this.budgets.maxReceipts || state.active.length > this.budgets.maxProducts || state.exposure.length > this.budgets.maxProducts) {
      throw new Error('Snapshot exceeds budgets');
    }
    this.tick = state.tick;
    this.sequence = state.sequence;
    this.accumulator = state.accumulator;
    this.pending = state.pending;
    this.counts = state.counts;
    this.roots = new Map(state.roots);
    this.receipts = new Map(state.receipts);
    this.active = new Map(state.active);
    this.exposure = new Map(state.exposure);
    this.diagnostics = [];
    this.checkpoint = this.snapshot();
    this.inputs = [];
    return this;
  }

  stateHash() {
    const snapshot = this.snapshot();
    delete snapshot.accumulator; // Partial presentation frames are outside the fixed-step state.
    return checksum(snapshot);
  }

  exportReplay() {
    return clone({ version: REPLAY_VERSION, initial: this.checkpoint, inputs: this.inputs,
      finalTick: this.tick, accumulator: this.accumulator, finalHash: this.stateHash() });
  }

  static replay(log, options = {}) {
    if (log?.version !== REPLAY_VERSION) throw new Error('Incompatible reaction replay');
    const { seed, tickRate, budgets } = log.initial;
    const engine = new ReactionEngine({ ...options, seed, tickRate, budgets }).restore(log.initial);
    const advanceTo = tick => {
      if (!Number.isSafeInteger(tick) || tick < engine.tick) throw new Error('Invalid replay tick');
      while (engine.tick < tick) engine.step();
    };
    for (const input of log.inputs) {
      advanceTo(input.tick);
      if (input.kind === 'submit') engine.submit(input.payload);
      else if (input.kind === 'cancel') engine.cancel(input.payload);
      else if (input.kind === 'suppress') engine.suppress(input.payload);
      else throw new Error('Unknown replay input');
    }
    advanceTo(log.finalTick);
    engine.accumulator = log.accumulator;
    if (engine.stateHash() !== log.finalHash) throw new Error('Reaction replay hash mismatch');
    return engine;
  }
}
