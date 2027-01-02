// Schema checks for client -> server messages (shared/protocol.js). Returns a sanitized copy
// containing only known fields, or null when the message is malformed.
const num = (v, lim = 1e6) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;
const str = (v, max) => typeof v === 'string' && v.length <= max;
const optStr = (v, max) => v === undefined || v === null || str(v, max);
const vec3 = (v) => v && typeof v === 'object' && num(v.x, 1e5) && num(v.z, 1e5) && (v.y === undefined || num(v.y, 1e5));
const vec2 = (v) => v && typeof v === 'object' && num(v.x, 1e3) && num(v.z, 1e3);

const oneOf = (v, list) => typeof v === 'string' && list.includes(v);
const CHANNELS = ['say', 'world', 'oath', 'party', 'whisper'];
const PARTY_OPS = ['invite', 'accept', 'decline', 'leave', 'kick', 'lead', 'disband'];
const DUEL_OPS = ['challenge', 'accept', 'decline', 'forfeit'];
const MASTERY_OPS = ['buy', 'get'];
const TRADE_OPS = ['request', 'accept', 'decline', 'offer', 'lock', 'unlock', 'confirm', 'cancel'];

const openWorld = (m) => str(m.op, 24) && optStr(m.id, 64) && optStr(m.kind, 48) && optStr(m.oath, 16) && optStr(m.option, 48)
  && (m.x === undefined || num(m.x, 1e5)) && (m.z === undefined || num(m.z, 1e5)) && (m.ry === undefined || num(m.ry, 1e3))
  && (m.n === undefined || (Number.isInteger(m.n) && m.n >= 0 && m.n <= 999))
  && { t: m.t, op: m.op, id: m.id ?? undefined, kind: m.kind ?? undefined, oath: m.oath ?? undefined, option: m.option ?? undefined, x: m.x, z: m.z, ry: m.ry, n: m.n };

const V = {
  hello: (m) => str(m.name ?? '', 40) && str(m.oath ?? '', 16) && str(m.cls ?? '', 16) && optStr(m.token, 80)
    && optStr(m.world, 24) && (m.host === undefined || typeof m.host === 'boolean') && !(m.host && m.world)
    && { t: 'hello', ...(Number.isInteger(m.tz) && Math.abs(m.tz) <= 840 && { tz: m.tz }), name: m.name ?? '', oath: m.oath ?? '', cls: m.cls ?? '', token: m.token ?? undefined, world: m.world ?? undefined, host: m.host ?? undefined },
  peek: (m) => optStr(m.world, 24) && optStr(m.token, 80) && { t: 'peek', world: m.world ?? undefined, token: m.token ?? undefined },
  move: (m) => num(m.x, 1e5) && num(m.y, 1e5) && num(m.z, 1e5) && (m.ry === undefined || num(m.ry, 1e3)) && optStr(m.anim, 16) && (m.seq === undefined || num(m.seq, 2 ** 53))
    && (m.mv === undefined || m.mv === 'glide') // motion
    && { t: 'move', x: m.x, y: m.y, z: m.z, ry: m.ry, anim: m.anim, seq: m.seq, mv: m.mv },
  cast: (m) => Number.isInteger(m.slot) && m.slot >= 0 && m.slot <= 5 && optStr(m.target, 48)
    && (m.aim === undefined || m.aim === null || vec3(m.aim)) && (m.dir === undefined || m.dir === null || vec2(m.dir))
    && (m.to === undefined || m.to === null || vec3(m.to)) // motion: wall-checked end point of a caster-moving ability
    && { t: 'cast', slot: m.slot, target: m.target ?? null, aim: m.aim ? { x: m.aim.x, y: m.aim.y, z: m.aim.z } : null, dir: m.dir ? { x: m.dir.x, z: m.dir.z } : null, to: m.to ? { x: m.to.x, z: m.to.z } : undefined },
  loadout: (m) => m.ids !== undefined
    ? Array.isArray(m.ids) && m.ids.length === 5 && m.ids.every((id) => str(id, 100)) && { t: 'loadout', ids: [...m.ids] }
    : Number.isInteger(m.slot) && m.slot >= 1 && m.slot <= 5 && str(m.ability, 100) && { t: 'loadout', slot: m.slot, ability: m.ability },
  district: (m) => Number.isInteger(m.n) && m.n >= 1 && m.n <= 32
    && oneOf(m.op, ['visit', 'keep', 'share', 'return', 'trace', 'join', 'buy', 'deliver', 'work', 'look', 'start', 'quit'])
    && (m.op !== 'buy' || (Number.isInteger(m.quote) && m.quote > 0 && m.quote <= 100))
    && { t: 'district', op: m.op, n: m.n, ...(m.op === 'buy' && { quote: m.quote }) },
  // the war grounds (shared/sim/wars.js); sides, seats and stock are decided there
  war: (m) => oneOf(m.op, ['look', 'join', 'ready', 'leave', 'aim', 'watch', 'work']) && optStr(m.id, 16) && optStr(m.option, 8)
    && (m.n === undefined || (Number.isInteger(m.n) && m.n >= 0 && m.n <= 2)) && (m.pledge === undefined || (Number.isInteger(m.pledge) && m.pledge >= 0 && m.pledge <= 6))
    && (m.practice === undefined || typeof m.practice === 'boolean')
    && { t: 'war', op: m.op, id: m.id ?? undefined, n: m.n, pledge: m.pledge, practice: m.practice, option: m.option ?? undefined },
  daily: (m) => oneOf(m.op, ['claim', 'look', 'read']) && { t: 'daily', op: m.op },
  target: (m) => optStr(m.id, 48) && { t: 'target', id: m.id ?? null },
  chat: (m) => str(m.text, 400) && (m.channel === undefined || CHANNELS.includes(m.channel)) && optStr(m.to, 48) && (m.channel !== 'whisper' || str(m.to, 48))
    && { t: 'chat', text: m.text, channel: m.channel ?? 'say', to: m.to ?? undefined },
  // social (shared/protocol.js "SOCIAL"): op whitelist per type; target = entity id or player name, from = inviter id
  party: (m) => oneOf(m.op, PARTY_OPS) && optStr(m.target, 48) && optStr(m.from, 48) && { t: 'party', op: m.op, target: m.target ?? undefined, from: m.from ?? undefined },
  duel: (m) => oneOf(m.op, DUEL_OPS) && optStr(m.target, 48) && optStr(m.from, 48) && { t: 'duel', op: m.op, target: m.target ?? undefined, from: m.from ?? undefined },
  trade: (m) => oneOf(m.op, TRADE_OPS) && optStr(m.target, 48) && optStr(m.from, 48)
    && (m.items === undefined || (Array.isArray(m.items) && m.items.length <= 6 && m.items.every((i) => str(i, 48))))
    && (m.gold === undefined || (Number.isInteger(m.gold) && m.gold >= 0 && m.gold <= 1e9))
    && { t: 'trade', op: m.op, target: m.target ?? undefined, from: m.from ?? undefined, items: m.items ? [...m.items] : undefined, gold: m.gold ?? undefined },
  pvp: (m) => typeof m.on === 'boolean' && { t: 'pvp', on: m.on },
  // Oath Mastery (shared/protocol.js "RIFTS & MASTERY"): perk ids are re-validated in shared/sim/mastery.js
  mastery: (m) => oneOf(m.op, MASTERY_OPS) && (m.op !== 'buy' || (str(m.perk, 24) && /^[a-z]+$/.test(m.perk)))
    && { t: 'mastery', op: m.op, perk: m.op === 'buy' ? m.perk : undefined },
  interact: (m) => str(m.id, 64) && optStr(m.option, 32) && { t: 'interact', id: m.id, option: m.option ?? undefined },
  dialog: (m) => str(m.npc, 64) && str(m.option, 32) && { t: 'dialog', npc: m.npc, option: m.option },
  travel: (m) => str(m.shrine, 16) && { t: 'travel', shrine: m.shrine },
  // open-world systems (docs/upgrades/OPEN_WORLD.md): one shape for all; values are re-validated in shared/sim
  covenant: (m) => openWorld(m), wilds: (m) => openWorld(m), camp: (m) => openWorld(m), home: (m) => openWorld(m), saga: (m) => openWorld(m), ladder: (m) => openWorld(m),
  // connect: records and difficulty (shared/sim/records.js)
  records: (m) => oneOf(m.op, ['board', 'difficulty']) && (m.op !== 'difficulty' || oneOf(m.value, ['story', 'standard', 'veteran']))
    && { t: 'records', op: m.op, value: m.op === 'difficulty' ? m.value : undefined },
  respawn: (m) => ({ t: 'respawn', ...(m.at === 'shrine' && { at: 'shrine' }) }),
  // the named dungeons (shared/sim/dungeons.js): through a door, or a hand on one thing inside
  town: (m) => oneOf(m.op, ['enter', 'thing', 'use', 'yard', 'divert']) && (m.n === undefined || (Number.isInteger(m.n) && m.n >= 0 && m.n <= 60)) && optStr(m.k, 12) && optStr(m.v, 12)
    && { t: 'town', op: m.op, ...(m.n !== undefined && { n: m.n }), ...(m.k != null && { k: m.k }), ...(m.v != null && { v: m.v }) },
  hall: (m) => (m.op === 'enter' ? Number.isInteger(m.n) && m.n >= 1 && m.n <= 15 && { t: 'hall', op: 'enter', n: m.n }
    : m.op === 'use' && str(m.k, 12) && (m.v === undefined || str(m.v, 12)) && { t: 'hall', op: 'use', k: m.k, ...(m.v !== undefined && { v: m.v }) }),
  // help for a stuck hero (shared/sim/rescue.js): only an offer that stands open can be answered
  rescue: (m) => (m.op === 'help' ? typeof m.on === 'boolean' && { t: 'rescue', op: 'help', on: m.on }
    : oneOf(m.op, ['accept', 'decline']) && str(m.key, 80) && { t: 'rescue', op: m.op, key: m.key }),
  ping: (m) => num(m.c, 1e15) && { t: 'ping', c: m.c },
  // arsenal-sim: `slot` names where it goes when that is not the item's own slot ('weapon2' stows a weapon, 'offhand'/'weapon' moves a shield)
  equip: (m) => str(m.item, 48) && optStr(m.slot, 12) && { t: 'equip', item: m.item, slot: m.slot ?? undefined },
  finisher: (m) => str(m.target, 48) && { t: 'finisher', target: m.target }, // prowess: execute a broken creature
  swap: () => ({ t: 'swap' }), // arsenal-sim: drawn and stowed weapon change places
  use: (m) => str(m.item, 48) && { t: 'use', item: m.item },
  drop: (m) => str(m.item, 48) && { t: 'drop', item: m.item },
  unequip: (m) => str(m.slot, 12) && { t: 'unequip', slot: m.slot },
  // motion
  dodge: () => ({ t: 'dodge' }),
  // ultimates: fire / second press, or {op:'steer'} to feed the aim of a steered one (shared/sim/ultimates.js)
  ult: (m) => (m.op === undefined || m.op === 'steer') && optStr(m.target, 48)
    && (m.aim === undefined || m.aim === null || vec3(m.aim)) && (m.dir === undefined || m.dir === null || vec2(m.dir))
    && { t: 'ult', op: m.op, target: m.target ?? null, aim: m.aim ? { x: m.aim.x, y: m.aim.y, z: m.aim.z } : null, dir: m.dir ? { x: m.dir.x, z: m.dir.z } : null },
  mount: (m) => typeof m.on === 'boolean' && { t: 'mount', on: m.on },
  // what answers the call, and work on worn ground (shared/sim/beasts.js)
  beasts: (m) => (m.op === 'tend' ? str(m.id, 48) && { t: 'beasts', op: 'tend', id: m.id } : oneOf(m.op, ['mount', 'shape']) && (str(m.kind, 32) || (m.op === 'shape' && m.kind === null)) && { t: 'beasts', op: m.op, kind: m.kind }),
};

export function validate(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return null;
  const f = V[m.t];
  if (!f) return null;
  return f(m) || null;
}

export const MESSAGE_TYPES = Object.keys(V);
