/**
 * Ability Framework — multiplayer-safe UCSM event serialisation.
 *
 * Every Universal Combat State Manager event (`CombatStateManager.submit`)
 * has one canonical wire form, in two encodings:
 *
 *  - binary: a Uint8Array (DataView, LEB128 varints, zigzag for signed),
 *  - JSON-safe: a fixed-position array of primitives (or its JSON string).
 *
 * Canonical means: positions and shapes quantised to the millimetre (as the
 * manager snaps them), times as integer ticks, fields in a fixed order, and
 * enum strings (type, element, mechanic, team, status tag, ability uid) as
 * small integer codes from the ontology tables, with a string fallback for
 * anything not in the dictionary. The same event always yields the same
 * bytes, and `decodeEvent(encodeEvent(e))` deep-equals the manager-normalised
 * event. Anything malformed, truncated, oversized or non-canonical is refused
 * with a `WireError`, never a raw TypeError.
 *
 * On top: framed batches with a CRC-32 (`encodeBatch` / `decodeBatch`), an
 * append-only authoritative `EventLog`, a deterministic `LockstepSession`
 * that feeds a CombatStateManager in canonical order and hashes its state for
 * desync detection, and `sanitizeRemoteEvent` for authority / anti-cheat.
 *
 * Wire spec: docs/framework/net-serialization.md
 */
import { EVENT_TYPES, ELEMENT_IDS, MECHANICS, STATUS_OF, CAPABILITIES } from '../combat/ucsm/ontology.js';
import { pairTable } from '../combat/ucsm/reactions.js';
import { validImpactForce } from '../abilities/expansion-2026/ImpactForce.js';
import { stableStringify, hash32 } from './schema.js';

export const WIRE_VERSION = 1;

/** Hard limits. Anything past them is a WireError('oversized'). */
export const LIMITS = Object.freeze({
  maxStringBytes: 256,
  maxList: 64,
  maxEventBytes: 8192,
  maxBatchEvents: 4096,
  maxFrameBytes: 1 << 20,
  /** Metres; |coordinate| beyond this cannot be represented on the wire. */
  maxCoord: 1e6
});

/** Frame magics. */
const MAGIC_BATCH = [0x43, 0x42]; // "CB"
const MAGIC_LOG = [0x43, 0x4c]; // "CL"

/** Event flag bits (binary form). */
const F_DEFAULT_ID = 1;
const F_ACTOR_IS_OWNER = 2;
const F_HIT_FORCE = 4;
const F_SOURCE_POS = 8;
const F_SHAPE = 16;
const F_DAMAGE = 32;
const F_ALL = 63;

const SHAPE_FIELDS = Object.freeze({ disc: ['x', 'z', 'r'], capsule: ['ax', 'az', 'bx', 'bz', 'r'] });
const SHAPE_CODE = Object.freeze({ disc: 1, capsule: 2 });
const SHAPE_KIND = Object.freeze({ 1: 'disc', 2: 'capsule' });

/** Typed failure for anything that cannot be (de)serialised. `code` is one of
 *  malformed | truncated | oversized | version | checksum | dictionary | range |
 *  non-canonical | replay | peer | late | conflict | order | not-ready. */
export class WireError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.name = 'WireError';
    this.code = code;
  }
}

const fail = (code, message) => { throw new WireError(code, message); };

/* ------------------------------------------------------------------ */
/* dictionary                                                          */
/* ------------------------------------------------------------------ */

/**
 * The code tables. Built from the ontology (and the reaction table), plus any
 * integrator-supplied ability uids / team ids / tags. Peers must share one:
 * its `hash` travels in every batch header and a mismatch is refused.
 */
export function createDictionary({ abilityUids = [], teamIds = [], tags = [] } = {}) {
  for (const list of [abilityUids, teamIds, tags]) {
    if (!Array.isArray(list)) fail('malformed', 'dictionary extras must be arrays of strings');
    for (const s of list) checkString(s, 'dictionary entry');
  }
  const uniqSorted = (xs) => [...new Set(xs)].sort();
  const reactions = pairTable();
  const reactionTags = [];
  for (const r of reactions) {
    if (r.effect?.status) reactionTags.push(r.effect.status);
    if (r.effect?.region?.tag) reactionTags.push(r.effect.region.tag);
    for (const p of r.effect?.purge ?? []) reactionTags.push(p);
  }
  const tables = {
    // Keep the original dictionary hash. New event names use the literal escape.
    type: EVENT_TYPES.filter(type => type !== 'heal'),
    element: [...ELEMENT_IDS],
    mechanic: [...MECHANICS],
    team: uniqSorted(['neutral', 'player', 'targets', ...teamIds]),
    tag: uniqSorted([...Object.values(STATUS_OF), ...Object.values(CAPABILITIES).flat(), ...reactionTags,
      'sandbox-kill', 'sandbox-freeze', 'phase-cut', ...tags]),
    ability: uniqSorted([...reactions.map((r) => `reaction/${r.key}`), ...abilityUids])
  };
  const index = {};
  for (const [name, table] of Object.entries(tables)) {
    Object.freeze(table);
    index[name] = new Map(table.map((s, i) => [s, i]));
  }
  const hash = hash32(stableStringify({ version: WIRE_VERSION, tables }));
  return Object.freeze({ tables: Object.freeze(tables), index: Object.freeze(index), hash });
}

export const DEFAULT_DICTIONARY = createDictionary();

/* ------------------------------------------------------------------ */
/* primitives                                                          */
/* ------------------------------------------------------------------ */

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

function utf8(s) { return enc.encode(s); }

function checkString(s, field) {
  if (typeof s !== 'string') fail('malformed', `${field} must be a string`);
  if (s.length > LIMITS.maxStringBytes || utf8(s).length > LIMITS.maxStringBytes) fail('oversized', `${field} longer than ${LIMITS.maxStringBytes} bytes`);
  return s;
}
function checkNString(s, field) { return s === null ? null : checkString(s, field); }
function checkUint(n, field) {
  if (!Number.isSafeInteger(n) || n < 0) fail('range', `${field} must be a non-negative safe integer`);
  return n;
}
function checkFinite(n, field) {
  if (typeof n !== 'number' || !Number.isFinite(n)) fail('range', `${field} must be a finite number`);
  return n === 0 ? 0 : n; // no -0 on the wire
}
function checkList(xs, field) {
  if (!Array.isArray(xs)) fail('malformed', `${field} must be an array`);
  if (xs.length > LIMITS.maxList) fail('oversized', `${field} has more than ${LIMITS.maxList} entries`);
  return xs;
}

/** The manager's snap: to the millimetre. -0 becomes 0. */
const snap = (v) => { const s = Math.round(v * 1000) / 1000; return s === 0 ? 0 : s; };
function checkCoord(v, field) {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail('range', `${field} must be a finite number`);
  if (Math.abs(v) > LIMITS.maxCoord) fail('oversized', `${field} beyond ±${LIMITS.maxCoord} m`);
  return snap(v);
}
function checkPoint(p, field) {
  if (!Array.isArray(p) || p.length !== 3) fail('malformed', `${field} must be [x, y, z]`);
  return p.map((v, i) => checkCoord(v, `${field}[${i}]`));
}
const mm = (v) => Math.round(v * 1000);

/** Can `v` travel as an exact millesimal integer? */
function milli(v) {
  const k = Math.round(v * 1000);
  return Math.abs(k) <= 2 ** 51 && k / 1000 === v ? k : null;
}

class Writer {
  constructor() { this.buf = new Uint8Array(128); this.len = 0; }
  ensure(n) {
    if (this.len + n <= this.buf.length) return;
    let cap = this.buf.length * 2;
    while (cap < this.len + n) cap *= 2;
    const next = new Uint8Array(cap);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }
  u8(v) { this.ensure(1); this.buf[this.len++] = v; }
  uvar(n) {
    if (!Number.isSafeInteger(n) || n < 0) fail('range', `varint ${n} out of range`);
    while (n >= 0x80) { this.u8((n % 128) | 0x80); n = Math.floor(n / 128); }
    this.u8(n);
  }
  svar(n) {
    if (!Number.isSafeInteger(n) || Math.abs(n) > 2 ** 51) fail('range', `signed varint ${n} out of range`);
    this.uvar(n >= 0 ? n * 2 : -n * 2 - 1);
  }
  u32(v) { this.ensure(4); new DataView(this.buf.buffer).setUint32(this.len, v >>> 0); this.len += 4; }
  f64(v) { this.ensure(8); new DataView(this.buf.buffer).setFloat64(this.len, v); this.len += 8; }
  bytes(b) { this.ensure(b.length); this.buf.set(b, this.len); this.len += b.length; }
  str(s) { const b = utf8(s); if (b.length > LIMITS.maxStringBytes) fail('oversized', 'string too long'); this.uvar(b.length); this.bytes(b); }
  /** null → 0, else length + 1. */
  nstr(s) { if (s === null) { this.uvar(0); return; } const b = utf8(s); if (b.length > LIMITS.maxStringBytes) fail('oversized', 'string too long'); this.uvar(b.length + 1); this.bytes(b); }
  /** Exact number: tag 0 + zigzag millesimal integer, or tag 1 + float64. */
  num(v) {
    const k = milli(v);
    if (k !== null) { this.u8(0); this.svar(k); } else { this.u8(1); this.f64(v); }
  }
  done() { return this.buf.slice(0, this.len); }
}

class Reader {
  constructor(bytes, start = 0, end = bytes.length) {
    this.b = bytes; this.p = start; this.end = end;
    this.dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  need(n) { if (n < 0 || this.p + n > this.end) fail('truncated', `need ${n} byte(s) at offset ${this.p}`); }
  u8() { this.need(1); return this.b[this.p++]; }
  uvar() {
    let result = 0;
    let mul = 1;
    for (let i = 0; i < 8; i++) {
      const byte = this.u8();
      result += (byte & 0x7f) * mul;
      if (!(byte & 0x80)) {
        if (i > 0 && byte === 0) fail('non-canonical', 'overlong varint');
        if (!Number.isSafeInteger(result)) fail('range', 'varint beyond 2^53');
        return result;
      }
      mul *= 128;
    }
    return fail('malformed', 'varint longer than 8 bytes');
  }
  svar() {
    const u = this.uvar();
    const n = u % 2 === 0 ? u / 2 : -(u + 1) / 2;
    if (Math.abs(n) > 2 ** 51) fail('range', 'signed varint out of range');
    return n === 0 ? 0 : n;
  }
  u32() { this.need(4); const v = this.dv.getUint32(this.p); this.p += 4; return v; }
  f64() { this.need(8); const v = this.dv.getFloat64(this.p); this.p += 8; return v; }
  rawStr(n) {
    if (n > LIMITS.maxStringBytes) fail('oversized', 'string too long');
    this.need(n);
    const s = dec.decode(this.b.subarray(this.p, this.p + n));
    this.p += n;
    return s;
  }
  str() { return this.rawStr(this.uvar()); }
  nstr() { const n = this.uvar(); return n === 0 ? null : this.rawStr(n - 1); }
  num(field) {
    const tag = this.u8();
    if (tag === 0) return this.svar() / 1000 || 0;
    if (tag === 1) {
      const v = this.f64();
      if (!Number.isFinite(v)) fail('range', `${field} is not finite`);
      if (milli(v) !== null) fail('non-canonical', `${field} should be millesimal`);
      return v;
    }
    return fail('malformed', `${field}: unknown number tag ${tag}`);
  }
  get remaining() { return this.end - this.p; }
}

/* ---- CRC-32 (IEEE 802.3, reflected 0xEDB88320) ---- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const hex = (h) => (h >>> 0).toString(16).padStart(8, '0');

/** FNV-1a continued over bytes (the EventLog's rolling hash). */
function fnvBytes(state, bytes) {
  let h = state;
  for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

function asBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return fail('malformed', 'expected bytes');
}

/** Run a decoder; anything that is not already a WireError becomes one. */
function guard(fn) {
  try {
    return fn();
  } catch (err) {
    if (err instanceof WireError) throw err;
    throw new WireError('malformed', err?.message ?? String(err));
  }
}

/* ------------------------------------------------------------------ */
/* normalisation (mirrors CombatStateManager.submit)                   */
/* ------------------------------------------------------------------ */

function isRecord(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

function normShape(shape) {
  if (shape === null) return null;
  if (!isRecord(shape)) fail('malformed', 'shape must be an object');
  const fields = SHAPE_FIELDS[shape.kind];
  if (!fields) fail('malformed', `unknown shape kind ${String(shape.kind)}`);
  const out = { kind: shape.kind };
  for (const k of fields) out[k] = checkCoord(shape[k], `shape.${k}`);
  if (out.r < 0) fail('range', 'shape.r must be >= 0');
  return out;
}

/**
 * The manager-normalised form of an event, field for field what `submit`
 * queues (same keys, same order), with the wire's canonicalisation on top:
 * shape coordinates snapped to the millimetre, no -0, strict types.
 * `tick`/`sequence` default to the given values (submit takes them from the
 * manager). Idempotent. Throws WireError on anything unrepresentable.
 */
export function normalizeEvent(event, { tick: defaultTick = 0, sequence: defaultSequence = 0 } = {}) {
  if (!isRecord(event)) fail('malformed', 'event must be an object');
  const tick = checkUint(event.tick ?? defaultTick, 'tick');
  const sequence = checkUint(event.sequence ?? defaultSequence, 'sequence');
  const ownerId = checkNString(event.ownerId ?? null, 'ownerId');
  const abilityUid = checkNString(event.abilityUid ?? null, 'abilityUid');
  const type = checkString(event.type, 'type');
  const out = {
    eventId: checkString(event.eventId ?? `ev:${tick}:${sequence}`, 'eventId'),
    tick,
    sequence,
    type,
    actorId: checkNString(event.actorId ?? event.ownerId ?? null, 'actorId'),
    ownerId,
    teamId: checkString(event.teamId ?? 'neutral', 'teamId'),
    abilityUid,
    castId: checkNString(event.castId ?? null, 'castId'),
    element: checkString(event.element, 'element'),
    mechanic: checkString(event.mechanic ?? 'standard', 'mechanic'),
    targetIds: checkList(event.targetIds ?? [], 'targetIds').map((id) => checkString(id, 'targetIds[]')),
    position: checkPoint(event.position ?? [0, 0, 0], 'position')
  };
  if (type === 'hit' && typeof abilityUid === 'string' && abilityUid.startsWith('matrix-expansion/') && validImpactForce(event.hitForce)) {
    const f = event.hitForce;
    out.hitForce = { impulse: checkFinite(f.impulse, 'hitForce.impulse'), lift: checkFinite(f.lift, 'hitForce.lift'), spin: checkFinite(f.spin, 'hitForce.spin') };
  }
  const sp = event.sourcePosition;
  if (Array.isArray(sp) && sp.length === 3 && sp.every(Number.isFinite)) out.sourcePosition = checkPoint(sp, 'sourcePosition');
  out.shape = normShape(event.shape ?? null);
  out.tags = checkList(event.tags ?? [], 'tags').map((t) => checkString(t, 'tags[]'));
  out.intensity = checkFinite(event.intensity ?? 1, 'intensity');
  out.durationTicks = checkUint(event.durationTicks ?? 0, 'durationTicks');
  out.parentReactionId = checkNString(event.parentReactionId ?? null, 'parentReactionId');
  out.depth = checkUint(event.depth ?? 0, 'depth');
  out.damage = Number.isFinite(event.damage) ? Math.max(0, Math.min(10, event.damage)) : null;
  if (event.type === 'heal') {
    out.heal = checkFinite(event.heal, 'heal');
    if (out.damage !== null || out.heal <= 0 || out.heal > 10) fail('malformed', 'invalid healing payload');
  }
  out.consumeRegions = checkList(event.consumeRegions ?? [], 'consumeRegions').map((id) => checkString(id, 'consumeRegions[]'));
  return out;
}

function assertCanonical(decoded) {
  const canon = normalizeEvent(decoded);
  if (stableStringify(canon) !== stableStringify(decoded)) fail('non-canonical', 'decoded event is not in normal form');
  return decoded;
}

/* ------------------------------------------------------------------ */
/* event codec                                                         */
/* ------------------------------------------------------------------ */

function writeSym(w, dict, table, value) {
  if (value === null) { w.uvar(0); return; }
  const i = dict.index[table].get(value);
  if (i === undefined) { w.uvar(1); w.str(value); } else w.uvar(i + 2);
}

function readSym(r, dict, table, field, nullable = false) {
  const v = r.uvar();
  if (v === 0) { if (!nullable) fail('malformed', `${field} cannot be null`); return null; }
  if (v === 1) {
    const s = r.str();
    if (dict.index[table].has(s)) fail('non-canonical', `${field} "${s}" should use its dictionary code`);
    return s;
  }
  const s = dict.tables[table][v - 2];
  if (s === undefined) fail('dictionary', `${field}: unknown code ${v - 2}`);
  return s;
}

function writeList(w, xs, each) {
  if (xs.length > LIMITS.maxList) fail('oversized', 'list too long');
  w.uvar(xs.length);
  for (const x of xs) each(x);
}
function readList(r, each, field) {
  const n = r.uvar();
  if (n > LIMITS.maxList) fail('oversized', `${field} has ${n} entries`);
  const out = [];
  for (let i = 0; i < n; i++) out.push(each());
  return out;
}

/** Event body (no version byte) of an already-normalised event. */
function writeEventBody(w, e, dict) {
  const defaultId = e.eventId === `ev:${e.tick}:${e.sequence}`;
  const flags = (defaultId ? F_DEFAULT_ID : 0) | (e.actorId === e.ownerId ? F_ACTOR_IS_OWNER : 0) |
    (e.hitForce ? F_HIT_FORCE : 0) | (e.sourcePosition ? F_SOURCE_POS : 0) | (e.shape ? F_SHAPE : 0) |
    ((e.heal ?? e.damage) !== null ? F_DAMAGE : 0);
  w.uvar(flags);
  if (!defaultId) w.str(e.eventId);
  w.uvar(e.tick);
  w.uvar(e.sequence);
  writeSym(w, dict, 'type', e.type);
  if (!(flags & F_ACTOR_IS_OWNER)) w.nstr(e.actorId);
  w.nstr(e.ownerId);
  writeSym(w, dict, 'team', e.teamId);
  writeSym(w, dict, 'ability', e.abilityUid);
  w.nstr(e.castId);
  writeSym(w, dict, 'element', e.element);
  writeSym(w, dict, 'mechanic', e.mechanic);
  writeList(w, e.targetIds, (id) => w.str(id));
  for (const v of e.position) w.svar(mm(v));
  if (e.hitForce) { w.num(e.hitForce.impulse); w.num(e.hitForce.lift); w.num(e.hitForce.spin); }
  if (e.sourcePosition) for (const v of e.sourcePosition) w.svar(mm(v));
  if (e.shape) {
    w.u8(SHAPE_CODE[e.shape.kind]);
    for (const k of SHAPE_FIELDS[e.shape.kind]) w.svar(mm(e.shape[k]));
  }
  writeList(w, e.tags, (t) => writeSym(w, dict, 'tag', t));
  w.num(e.intensity);
  w.uvar(e.durationTicks);
  w.nstr(e.parentReactionId);
  w.uvar(e.depth);
  // Slot 22 / F_DAMAGE is the magnitude. The event type selects its sign.
  if (flags & F_DAMAGE) w.num(e.heal ?? e.damage);
  writeList(w, e.consumeRegions, (id) => w.str(id));
}

function readPoint(r) {
  const p = [r.svar() / 1000, r.svar() / 1000, r.svar() / 1000].map((v) => v || 0);
  for (const v of p) if (Math.abs(v) > LIMITS.maxCoord) fail('oversized', 'coordinate out of range');
  return p;
}

function readEventBody(r, dict) {
  const flags = r.uvar();
  if (flags & ~F_ALL) fail('malformed', `unknown flag bits ${flags}`);
  const explicitId = flags & F_DEFAULT_ID ? null : r.str();
  const tick = r.uvar();
  const sequence = r.uvar();
  const eventId = explicitId ?? `ev:${tick}:${sequence}`;
  if (explicitId === `ev:${tick}:${sequence}`) fail('non-canonical', 'default eventId sent explicitly');
  const type = readSym(r, dict, 'type', 'type');
  const explicitActor = flags & F_ACTOR_IS_OWNER ? undefined : r.nstr();
  const ownerId = r.nstr();
  if (explicitActor !== undefined && explicitActor === ownerId) fail('non-canonical', 'actorId equal to ownerId sent explicitly');
  const e = {
    eventId, tick, sequence, type,
    actorId: explicitActor === undefined ? ownerId : explicitActor,
    ownerId,
    teamId: readSym(r, dict, 'team', 'teamId'),
    abilityUid: readSym(r, dict, 'ability', 'abilityUid', true),
    castId: r.nstr(),
    element: readSym(r, dict, 'element', 'element'),
    mechanic: readSym(r, dict, 'mechanic', 'mechanic'),
    targetIds: readList(r, () => r.str(), 'targetIds'),
    position: readPoint(r)
  };
  if (flags & F_HIT_FORCE) e.hitForce = { impulse: r.num('impulse'), lift: r.num('lift'), spin: r.num('spin') };
  if (flags & F_SOURCE_POS) e.sourcePosition = readPoint(r);
  if (flags & F_SHAPE) {
    const kind = SHAPE_KIND[r.u8()];
    if (!kind) fail('malformed', 'unknown shape code');
    const shape = { kind };
    for (const k of SHAPE_FIELDS[kind]) shape[k] = (r.svar() / 1000) || 0;
    e.shape = shape;
  } else e.shape = null;
  e.tags = readList(r, () => readSym(r, dict, 'tag', 'tag'), 'tags');
  e.intensity = r.num('intensity');
  e.durationTicks = r.uvar();
  e.parentReactionId = r.nstr();
  e.depth = r.uvar();
  e.damage = flags & F_DAMAGE ? r.num('damage') : null;
  if (e.type === 'heal') { e.heal = e.damage; e.damage = null; }
  e.consumeRegions = readList(r, () => r.str(), 'consumeRegions');
  return assertCanonical(e);
}

/* ---- JSON-safe form: a fixed 24-slot array ---- */

const JSON_SLOTS = 24;

function jsonSym(dict, table, value) {
  if (value === null) return null;
  const i = dict.index[table].get(value);
  return i === undefined ? value : i;
}
function unjsonSym(dict, table, v, field, nullable = false) {
  if (v === null) { if (!nullable) fail('malformed', `${field} cannot be null`); return null; }
  if (typeof v === 'string') {
    checkString(v, field);
    if (dict.index[table].has(v)) fail('non-canonical', `${field} "${v}" should use its dictionary code`);
    return v;
  }
  if (!Number.isSafeInteger(v) || v < 0) fail('malformed', `${field}: bad code`);
  const s = dict.tables[table][v];
  if (s === undefined) fail('dictionary', `${field}: unknown code ${v}`);
  return s;
}
const jsonMm = (p) => p.map(mm);
function unjsonPoint(p, field, n = 3) {
  if (!Array.isArray(p) || p.length !== n) fail('malformed', `${field} must have ${n} entries`);
  return p.map((k) => {
    if (!Number.isSafeInteger(k) || Math.abs(k) > LIMITS.maxCoord * 1000) fail('range', `${field}: bad millimetre value`);
    return (k / 1000) || 0;
  });
}
function unjsonNum(v, field) {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail('range', `${field} must be a finite number`);
  return v || 0;
}
function unjsonStrings(xs, field) {
  checkList(xs, field);
  return xs.map((s) => checkString(s, `${field}[]`));
}
function unjsonNStr(v, field) { return v === null ? null : checkString(v, field); }
function unjsonUint(v, field) { return checkUint(v, field); }

/** The JSON-safe canonical value of an event: an array of primitives. */
export function toWireJSON(event, { dictionary = DEFAULT_DICTIONARY } = {}) {
  const e = normalizeEvent(event);
  const d = dictionary;
  return [
    WIRE_VERSION,
    e.eventId === `ev:${e.tick}:${e.sequence}` ? 0 : e.eventId,
    e.tick,
    e.sequence,
    jsonSym(d, 'type', e.type),
    e.actorId === e.ownerId ? 0 : e.actorId,
    e.ownerId,
    jsonSym(d, 'team', e.teamId),
    jsonSym(d, 'ability', e.abilityUid),
    e.castId,
    jsonSym(d, 'element', e.element),
    jsonSym(d, 'mechanic', e.mechanic),
    [...e.targetIds],
    jsonMm(e.position),
    e.hitForce ? [e.hitForce.impulse, e.hitForce.lift, e.hitForce.spin] : null,
    e.sourcePosition ? jsonMm(e.sourcePosition) : null,
    e.shape ? [SHAPE_CODE[e.shape.kind], ...SHAPE_FIELDS[e.shape.kind].map((k) => mm(e.shape[k]))] : null,
    e.tags.map((t) => jsonSym(d, 'tag', t)),
    e.intensity,
    e.durationTicks,
    e.parentReactionId,
    e.depth,
    e.heal ?? e.damage,
    [...e.consumeRegions]
  ];
}

/** Inverse of toWireJSON; validates every slot. */
export function fromWireJSON(value, { dictionary = DEFAULT_DICTIONARY } = {}) {
  return guard(() => {
    const d = dictionary;
    if (!Array.isArray(value)) fail('malformed', 'JSON event must be an array');
    if (value[0] !== WIRE_VERSION) fail('version', `wire version ${String(value[0])}, expected ${WIRE_VERSION}`);
    if (value.length !== JSON_SLOTS) fail('malformed', `JSON event must have ${JSON_SLOTS} slots`);
    const tick = unjsonUint(value[2], 'tick');
    const sequence = unjsonUint(value[3], 'sequence');
    const defaultId = `ev:${tick}:${sequence}`;
    if (value[1] === defaultId) fail('non-canonical', 'default eventId sent explicitly');
    const ownerId = unjsonNStr(value[6], 'ownerId');
    if (value[5] !== 0 && value[5] === ownerId) fail('non-canonical', 'actorId equal to ownerId sent explicitly');
    const e = {
      eventId: value[1] === 0 ? defaultId : checkString(value[1], 'eventId'),
      tick, sequence,
      type: unjsonSym(d, 'type', value[4], 'type'),
      actorId: value[5] === 0 ? ownerId : unjsonNStr(value[5], 'actorId'),
      ownerId,
      teamId: unjsonSym(d, 'team', value[7], 'teamId'),
      abilityUid: unjsonSym(d, 'ability', value[8], 'abilityUid', true),
      castId: unjsonNStr(value[9], 'castId'),
      element: unjsonSym(d, 'element', value[10], 'element'),
      mechanic: unjsonSym(d, 'mechanic', value[11], 'mechanic'),
      targetIds: unjsonStrings(value[12], 'targetIds'),
      position: unjsonPoint(value[13], 'position')
    };
    if (value[14] !== null) {
      if (!Array.isArray(value[14]) || value[14].length !== 3) fail('malformed', 'hitForce must have 3 entries');
      e.hitForce = { impulse: unjsonNum(value[14][0], 'impulse'), lift: unjsonNum(value[14][1], 'lift'), spin: unjsonNum(value[14][2], 'spin') };
    }
    if (value[15] !== null) e.sourcePosition = unjsonPoint(value[15], 'sourcePosition');
    if (value[16] !== null) {
      const s = value[16];
      if (!Array.isArray(s)) fail('malformed', 'shape must be an array');
      const kind = SHAPE_KIND[s[0]];
      if (!kind) fail('malformed', 'unknown shape code');
      const fields = SHAPE_FIELDS[kind];
      const vals = unjsonPoint(s.slice(1), 'shape', fields.length);
      e.shape = { kind };
      fields.forEach((k, i) => { e.shape[k] = vals[i]; });
    } else e.shape = null;
    e.tags = checkList(value[17], 'tags').map((t) => unjsonSym(d, 'tag', t, 'tag'));
    e.intensity = unjsonNum(value[18], 'intensity');
    e.durationTicks = unjsonUint(value[19], 'durationTicks');
    e.parentReactionId = unjsonNStr(value[20], 'parentReactionId');
    e.depth = unjsonUint(value[21], 'depth');
    e.damage = value[22] === null ? null : unjsonNum(value[22], 'damage');
    if (e.type === 'heal') { e.heal = e.damage; e.damage = null; }
    e.consumeRegions = unjsonStrings(value[23], 'consumeRegions');
    return assertCanonical(e);
  });
}

/**
 * Encode one event. `format: 'binary'` (default) → Uint8Array
 * `[version][body]`; `format: 'json'` → canonical JSON string.
 */
export function encodeEvent(event, { format = 'binary', dictionary = DEFAULT_DICTIONARY } = {}) {
  if (format === 'json') {
    const s = JSON.stringify(toWireJSON(event, { dictionary }));
    if (s.length > LIMITS.maxEventBytes * 2) fail('oversized', 'event too large');
    return s;
  }
  if (format !== 'binary') fail('malformed', `unknown format ${format}`);
  const e = normalizeEvent(event);
  const w = new Writer();
  w.u8(WIRE_VERSION);
  writeEventBody(w, e, dictionary);
  if (w.len > LIMITS.maxEventBytes) fail('oversized', `event is ${w.len} bytes`);
  return w.done();
}

/** Decode either form (Uint8Array/ArrayBuffer, JSON string, or the JSON-safe array). */
export function decodeEvent(input, { dictionary = DEFAULT_DICTIONARY } = {}) {
  return guard(() => {
    if (typeof input === 'string') {
      if (input.length > LIMITS.maxEventBytes * 2) fail('oversized', 'JSON event too large');
      let value;
      try { value = JSON.parse(input); } catch { fail('malformed', 'invalid JSON'); }
      return fromWireJSON(value, { dictionary });
    }
    if (Array.isArray(input)) return fromWireJSON(input, { dictionary });
    const bytes = asBytes(input);
    if (bytes.length > LIMITS.maxEventBytes) fail('oversized', 'event too large');
    const r = new Reader(bytes);
    const version = r.u8();
    if (version !== WIRE_VERSION) fail('version', `wire version ${version}, expected ${WIRE_VERSION}`);
    const e = readEventBody(r, dictionary);
    if (r.remaining) fail('malformed', `${r.remaining} trailing byte(s)`);
    return e;
  });
}

/* ------------------------------------------------------------------ */
/* batches                                                             */
/* ------------------------------------------------------------------ */

/**
 * One peer's input frame:
 * magic "CB" | version u8 | dictHash u32 | peerId str | seq uvar | tick uvar |
 * count uvar | (len uvar, event body)×count | crc32 u32 over all before it.
 * Events lacking tick/sequence get the batch tick and their index.
 */
export function encodeBatch(events, { tick, peerId, seq = 0, dictionary = DEFAULT_DICTIONARY } = {}) {
  if (!Array.isArray(events)) fail('malformed', 'events must be an array');
  if (events.length > LIMITS.maxBatchEvents) fail('oversized', `more than ${LIMITS.maxBatchEvents} events`);
  checkString(peerId, 'peerId');
  checkUint(tick, 'tick');
  checkUint(seq, 'seq');
  const w = new Writer();
  for (const b of MAGIC_BATCH) w.u8(b);
  w.u8(WIRE_VERSION);
  w.u32(dictionary.hash);
  w.str(peerId);
  w.uvar(seq);
  w.uvar(tick);
  w.uvar(events.length);
  events.forEach((event, i) => {
    const body = new Writer();
    writeEventBody(body, normalizeEvent(event, { tick, sequence: i }), dictionary);
    if (body.len > LIMITS.maxEventBytes) fail('oversized', 'event too large');
    w.uvar(body.len);
    w.bytes(body.done());
  });
  w.u32(crc32(w.buf, 0, w.len));
  if (w.len > LIMITS.maxFrameBytes) fail('oversized', `frame is ${w.len} bytes`);
  return w.done();
}

/** Shared frame prologue: size, magic, version, checksum, dictionary. */
function openFrame(input, magic, dictionary) {
  const bytes = asBytes(input);
  if (bytes.length > LIMITS.maxFrameBytes) fail('oversized', 'frame too large');
  if (bytes.length < magic.length + 1 + 4 + 4) fail('truncated', 'frame shorter than its header');
  if (bytes[0] !== magic[0] || bytes[1] !== magic[1]) fail('malformed', 'bad magic');
  if (bytes[2] !== WIRE_VERSION) fail('version', `wire version ${bytes[2]}, expected ${WIRE_VERSION}`);
  const end = bytes.length - 4;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const checksum = dv.getUint32(end);
  if (crc32(bytes, 0, end) !== checksum) fail('checksum', 'CRC-32 mismatch (corrupt or truncated frame)');
  const r = new Reader(bytes, 3, end);
  const dictHash = r.u32();
  if (dictHash !== dictionary.hash) fail('dictionary', `dictionary ${hex(dictHash)} != ${hex(dictionary.hash)}`);
  return { r, checksum, dictHash };
}

function readBodies(r, count, dictionary) {
  if (count > LIMITS.maxBatchEvents) fail('oversized', `${count} events`);
  const events = [];
  for (let i = 0; i < count; i++) {
    const len = r.uvar();
    if (len > LIMITS.maxEventBytes) fail('oversized', 'event too large');
    r.need(len);
    const body = new Reader(r.b, r.p, r.p + len);
    events.push(readEventBody(body, dictionary));
    if (body.remaining) fail('malformed', 'event body has trailing bytes');
    r.p += len;
  }
  if (r.remaining) fail('malformed', `${r.remaining} trailing byte(s) before the checksum`);
  return events;
}

/** → { version, dictHash, peerId, seq, tick, events, checksum } */
export function decodeBatch(input, { dictionary = DEFAULT_DICTIONARY } = {}) {
  return guard(() => {
    const { r, checksum, dictHash } = openFrame(input, MAGIC_BATCH, dictionary);
    const peerId = r.str();
    const seq = r.uvar();
    const tick = r.uvar();
    const events = readBodies(r, r.uvar(), dictionary);
    return { version: WIRE_VERSION, dictHash, peerId, seq, tick, events, checksum };
  });
}

/* ------------------------------------------------------------------ */
/* EventLog                                                            */
/* ------------------------------------------------------------------ */

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/**
 * Append-only authoritative log. Each append is normalised, stamped with a
 * (tick, sequence) — sequence is the log index, tick never goes backwards —
 * and given a deterministic eventId when it has none:
 * `ev:<peerId>:<tick>:<sequence>` (or `ev:<tick>:<sequence>` without a peer).
 */
export class EventLog {
  constructor({ peerId = null, tick = 0, dictionary = DEFAULT_DICTIONARY } = {}) {
    this.peerId = checkNString(peerId, 'peerId');
    this.tick = checkUint(tick, 'tick');
    this.dictionary = dictionary;
    this.events = [];
    this._bodies = [];
    this._ids = new Set();
    this._hash = 0x811c9dc5;
  }

  get length() { return this.events.length; }

  /** Move the log's clock forward (never back). */
  advanceTo(tick) { this.tick = Math.max(this.tick, checkUint(tick, 'tick')); return this.tick; }

  append(event) {
    if (!isRecord(event)) fail('malformed', 'event must be an object');
    const tick = Math.max(this.tick, checkUint(event.tick ?? this.tick, 'tick'));
    const sequence = this.events.length;
    const eventId = event.eventId ?? (this.peerId === null ? `ev:${tick}:${sequence}` : `ev:${this.peerId}:${tick}:${sequence}`);
    if (this._ids.has(eventId)) fail('replay', `eventId ${eventId} already logged`);
    const e = normalizeEvent({ ...event, tick, sequence, eventId });
    const w = new Writer();
    writeEventBody(w, e, this.dictionary);
    if (w.len > LIMITS.maxEventBytes) fail('oversized', 'event too large');
    this._push(e, w.done());
    return e;
  }

  _push(e, body) {
    this.tick = e.tick;
    this._ids.add(e.eventId);
    this.events.push(deepFreeze(e));
    this._bodies.push(body);
    const len = new Uint8Array([body.length >>> 24, (body.length >>> 16) & 255, (body.length >>> 8) & 255, body.length & 255]);
    this._hash = fnvBytes(fnvBytes(this._hash, len), body);
  }

  /** Events with sequence > seq (`since(-1)` is everything). Frozen. */
  since(seq = -1) {
    return this.events.slice(Math.max(0, Math.floor(seq) + 1));
  }

  at(sequence) { return this.events[sequence]; }

  /** Rolling FNV-1a over every canonical event body, hex. Equal logs, equal checksums. */
  checksum() { return hex(this._hash); }

  /** magic "CL" | version | dictHash u32 | peerId nstr | tick uvar | count uvar | (len, body)× | crc32 */
  toBytes() {
    const w = new Writer();
    for (const b of MAGIC_LOG) w.u8(b);
    w.u8(WIRE_VERSION);
    w.u32(this.dictionary.hash);
    w.nstr(this.peerId);
    w.uvar(this.tick);
    w.uvar(this.events.length);
    for (const body of this._bodies) { w.uvar(body.length); w.bytes(body); }
    w.u32(crc32(w.buf, 0, w.len));
    if (w.len > LIMITS.maxFrameBytes) fail('oversized', 'log too large for one frame');
    return w.done();
  }

  static fromBytes(input, { dictionary = DEFAULT_DICTIONARY } = {}) {
    return guard(() => {
      const { r } = openFrame(input, MAGIC_LOG, dictionary);
      const peerId = r.nstr();
      const tick = r.uvar();
      const events = readBodies(r, r.uvar(), dictionary);
      const log = new EventLog({ peerId, dictionary });
      events.forEach((e, i) => {
        if (e.sequence !== i) fail('malformed', `log entry ${i} has sequence ${e.sequence}`);
        if (e.tick < log.tick) fail('malformed', 'log ticks go backwards');
        if (log._ids.has(e.eventId)) fail('replay', `duplicate eventId ${e.eventId}`);
        const w = new Writer();
        writeEventBody(w, e, dictionary);
        log._push(e, w.done());
      });
      if (tick < log.tick) fail('malformed', 'log clock behind its last event');
      log.tick = tick;
      return log;
    });
  }
}

/* ------------------------------------------------------------------ */
/* authority / anti-cheat                                              */
/* ------------------------------------------------------------------ */

const toSet = (x) => (x instanceof Set ? x : new Set(x ?? []));

/**
 * Check an event a remote peer sent before it reaches the manager.
 * → { ok: true, event } (manager-normalised) or { ok: false, reason }.
 *
 * Refuses: anything not representable on the wire; unknown type / element /
 * mechanic; an owner or actor the sending peer does not control; forged
 * reaction products (depth > 0, a parentReactionId, a `reaction/` uid);
 * NaN or out-of-bounds positions, shapes, intensity, damage, durations;
 * too many targets/tags; an eventId outside the peer's namespace
 * (`ev:<peerId>:`); stale or far-future ticks; and replayed eventIds (the
 * caller's `seen` Set, which is updated on acceptance).
 */
export function sanitizeRemoteEvent(event, {
  peerId, ownedEntityIds, seen = null, tick = null,
  maxCoord = 10_000, maxRadius = 100, maxIntensity = 3, maxDamage = 10,
  maxTargets = 16, maxTags = 16, maxDurationTicks = 1800, maxFutureTicks = 300,
  requireIdPrefix = true, teamId = null
} = {}) {
  const no = (reason) => ({ ok: false, reason });
  if (typeof peerId !== 'string' || !peerId) return no('no sending peer');
  if (!isRecord(event)) return no('not an event object');
  // Impossible values the manager itself would silently drop or clamp.
  if (event.damage !== undefined && event.damage !== null && (typeof event.damage !== 'number' || !Number.isFinite(event.damage) || event.damage < 0 || event.damage > maxDamage)) return no('impossible damage');
  if (event.sourcePosition !== undefined && event.sourcePosition !== null &&
    !(Array.isArray(event.sourcePosition) && event.sourcePosition.length === 3 && event.sourcePosition.every(Number.isFinite))) return no('impossible sourcePosition');
  if (event.hitForce !== undefined && event.hitForce !== null && !validImpactForce(event.hitForce)) return no('impossible hitForce');
  let e;
  try {
    e = normalizeEvent(event);
  } catch (err) {
    if (err instanceof WireError) return no(err.message);
    throw err;
  }
  if (e.type === 'heal') return no('healing requires host authorization');
  if (!EVENT_TYPES.includes(e.type)) return no(`unknown type ${e.type}`);
  if (!ELEMENT_IDS.includes(e.element)) return no(`unknown element ${e.element}`);
  if (!MECHANICS.includes(e.mechanic)) return no(`unknown mechanic ${e.mechanic}`);
  if (!e.abilityUid) return no('no ability uid');
  const owned = toSet(ownedEntityIds);
  if (!e.ownerId) return no('no owner');
  if (!owned.has(e.ownerId)) return no(`owner ${e.ownerId} is not controlled by ${peerId}`);
  if (e.actorId !== null && !owned.has(e.actorId)) return no(`actor ${e.actorId} is not controlled by ${peerId}`);
  if (teamId !== null && e.teamId !== teamId) return no(`team ${e.teamId} is not ${peerId}'s`);
  if (e.depth !== 0 || e.parentReactionId !== null || e.abilityUid.startsWith('reaction/')) return no('forged reaction product');
  const far = (p) => p.some((v) => Math.abs(v) > maxCoord);
  if (far(e.position) || (e.sourcePosition && far(e.sourcePosition))) return no('position out of bounds');
  if (e.shape) {
    if (far(SHAPE_FIELDS[e.shape.kind].filter((k) => k !== 'r').map((k) => e.shape[k]))) return no('shape out of bounds');
    if (e.shape.r > maxRadius) return no('shape radius too large');
  }
  if (e.intensity < 0 || e.intensity > maxIntensity) return no('impossible intensity');
  if (e.durationTicks > maxDurationTicks) return no('duration too long');
  if (e.targetIds.length > maxTargets) return no('too many targets');
  if (e.tags.length > maxTags) return no('too many tags');
  if (tick !== null && e.tick < tick) return no('stale tick');
  if (tick !== null && e.tick > tick + maxFutureTicks) return no('tick too far ahead');
  if (requireIdPrefix && !e.eventId.startsWith(`ev:${peerId}:`)) return no(`eventId outside ${peerId}'s namespace`);
  if (seen?.has(e.eventId)) return no('replayed eventId');
  seen?.add(e.eventId);
  return { ok: true, event: e };
}

/* ------------------------------------------------------------------ */
/* lockstep                                                            */
/* ------------------------------------------------------------------ */

/** Maps → objects, Sets → sorted arrays, so stableStringify sees everything. */
function toPlain(v) {
  if (v instanceof Map) {
    const o = {};
    for (const [k, x] of v) o[String(k)] = toPlain(x);
    return o;
  }
  if (v instanceof Set) return [...v].map(toPlain).sort((a, b) => (stableStringify(a) < stableStringify(b) ? -1 : 1));
  if (Array.isArray(v)) return v.map(toPlain);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) o[k] = toPlain(v[k]);
    return o;
  }
  return v;
}

/** hash32(stableStringify(manager.snapshot())) as 8 hex chars (Maps flattened first). */
export function stateHash(manager) {
  return hex(hash32(stableStringify(toPlain(manager.snapshot()))));
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Deterministic lockstep over CombatStateManager. Each peer sends one batch
 * per tick (for `tick = now + inputDelayTicks`); a tick commits once every
 * peer's batch for it has arrived, feeding all events in canonical order
 * (event tick, peerId, event sequence, eventId) and advancing the manager
 * exactly one tick. Arrival order never matters.
 *
 * `owners` ({ peerId: entityIds[] }) turns on sanitizeRemoteEvent at commit
 * (deterministic, since commit order is canonical); refused events land in
 * `rejected` on every peer alike.
 */
export class LockstepSession {
  constructor({ peers, inputDelayTicks = 2, startTick = 0, dictionary = DEFAULT_DICTIONARY, owners = null, sanitize = {}, maxAheadTicks = 600, hashHistory = 1024 } = {}) {
    if (!Array.isArray(peers) || peers.length === 0) fail('malformed', 'peers must be a non-empty array');
    for (const p of peers) checkString(p, 'peerId');
    if (new Set(peers).size !== peers.length) fail('malformed', 'duplicate peer');
    this.peers = Object.freeze([...peers].sort(cmp));
    this.inputDelayTicks = checkUint(inputDelayTicks, 'inputDelayTicks');
    this.nextTick = checkUint(startTick, 'startTick');
    this.dictionary = dictionary;
    this.owners = owners ? Object.fromEntries(this.peers.map((p) => [p, toSet(owners[p])])) : null;
    this.sanitizeOptions = sanitize;
    this.maxAheadTicks = maxAheadTicks;
    this.hashHistory = hashHistory;
    this.hashes = new Map();
    this.desyncs = [];
    this.rejected = [];
    this._inputs = new Map();
    this._seen = new Set();
    this._seenOrder = [];
    // Nobody can have input for the first `inputDelayTicks` ticks: they are empty by definition.
    for (let t = this.nextTick; t < this.nextTick + this.inputDelayTicks; t++) {
      this._inputs.set(t, new Map(this.peers.map((p) => [p, { seq: -1, events: [], checksum: null, prefilled: true }])));
    }
  }

  /** The tick a local input made now should be scheduled for. */
  targetTick(now = this.nextTick) { return now + this.inputDelayTicks; }

  /** Convenience: a peer's batch for a tick. */
  encodeInput(peerId, tick, events, seq = tick) {
    return encodeBatch(events, { peerId, tick, seq, dictionary: this.dictionary });
  }

  /** Accept a peer's encoded batch (any order). Duplicates are idempotent; a different batch for the same (peer, tick) is a conflict. */
  receive(bytes) {
    const batch = decodeBatch(bytes, { dictionary: this.dictionary });
    if (!this.peers.includes(batch.peerId)) fail('peer', `unknown peer ${batch.peerId}`);
    if (batch.tick < this.nextTick) fail('late', `batch for tick ${batch.tick} arrived after it committed`);
    if (batch.tick > this.nextTick + this.maxAheadTicks) fail('range', `batch for tick ${batch.tick} is too far ahead`);
    let slot = this._inputs.get(batch.tick);
    if (!slot) this._inputs.set(batch.tick, (slot = new Map()));
    const prior = slot.get(batch.peerId);
    if (prior) {
      if (prior.prefilled && batch.events.length === 0) return { peerId: batch.peerId, tick: batch.tick, count: 0, duplicate: true };
      if (prior.checksum === batch.checksum) return { peerId: batch.peerId, tick: batch.tick, count: batch.events.length, duplicate: true };
      fail('conflict', `${batch.peerId} sent two different batches for tick ${batch.tick}`);
    }
    slot.set(batch.peerId, { seq: batch.seq, events: batch.events, checksum: batch.checksum, prefilled: false });
    return { peerId: batch.peerId, tick: batch.tick, count: batch.events.length, duplicate: false };
  }

  missing(tick = this.nextTick) {
    const slot = this._inputs.get(tick);
    return this.peers.filter((p) => !slot?.has(p));
  }

  ready(tick = this.nextTick) { return this.missing(tick).length === 0; }

  /** Feed tick `tick` (must be the next one, and ready) into `manager`, advance it one tick, record the state hash. */
  commit(tick, manager) {
    if (tick !== this.nextTick) fail('order', `next tick to commit is ${this.nextTick}, not ${tick}`);
    if (!this.ready(tick)) fail('not-ready', `waiting on ${this.missing(tick).join(', ')}`);
    if (manager.tick !== tick) fail('order', `manager is at tick ${manager.tick}, session at ${tick}`);
    const slot = this._inputs.get(tick);
    const all = [];
    for (const peerId of this.peers) slot.get(peerId).events.forEach((event, i) => all.push({ peerId, i, event }));
    all.sort((a, b) => a.event.tick - b.event.tick || cmp(a.peerId, b.peerId) || a.event.sequence - b.event.sequence || cmp(a.event.eventId, b.event.eventId) || a.i - b.i);
    let submitted = 0;
    let refused = 0;
    for (const { peerId, event } of all) {
      let e = event;
      if (this.owners) {
        const res = sanitizeRemoteEvent(event, { ...this.sanitizeOptions, peerId, ownedEntityIds: this.owners[peerId], seen: this._seen, tick });
        if (!res.ok) {
          refused++;
          this.rejected.push({ tick, peerId, eventId: event.eventId, reason: res.reason });
          if (this.rejected.length > 256) this.rejected.shift();
          continue;
        }
        e = res.event;
        this._seenOrder.push(e.eventId);
        if (this._seenOrder.length > 8192) this._seen.delete(this._seenOrder.shift());
      }
      manager.submit(e);
      submitted++;
    }
    manager.advance();
    const hash = stateHash(manager);
    this.hashes.set(tick, hash);
    if (this.hashes.size > this.hashHistory) this.hashes.delete(this.hashes.keys().next().value);
    this._inputs.delete(tick);
    this.nextTick++;
    return { tick, hash, submitted, refused };
  }

  stateHash(manager) { return stateHash(manager); }

  /** Compare a remote peer's hash for `tick` with ours. ok: null when we have not committed it (or forgot it). */
  verify(remoteHash, tick) {
    const local = this.hashes.get(tick);
    if (local === undefined) return { ok: null, tick, local: null, remote: remoteHash };
    const ok = local === remoteHash;
    if (!ok) this.desyncs.push({ tick, local, remote: remoteHash });
    return { ok, tick, local, remote: remoteHash };
  }
}
