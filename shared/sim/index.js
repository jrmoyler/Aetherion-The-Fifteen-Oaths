// Authoritative Aetherion simulation. Pure JS (no Node/DOM APIs): runs inside the Node server
// and, for offline play, inside a browser Web Worker / main thread with identical messages.
//
//   const sim = createSim({ seed, now, persistence, bots })
//   sim.addPlayer(id, hello[, saved]) -> welcome message
//   sim.removePlayer(id)               -> saved character data (also passed to persistence.save)
//   sim.handle(id, msg)                -> processes one client message (see shared/protocol.js)
//   sim.tick(dt)                       -> [{to: id | '*', msg}]  (call at TICK_HZ)
//   sim.stats()                        -> counters + tick time percentiles
//
// Snapshots are delta-encoded per client (see protocol.js "Snapshot deltas"); game/src/net
// re-hydrates them so bus consumers always see full EntityState objects.
import { standIn } from '../own-bodies.js';
import { basicFor } from '../signatures.js';
import { HALL_X, OATHS, OATH_BY_ID, CLASSES, MAX_LEVEL, xpForLevel, wildXp, regionAt } from '../oaths.js';
import { BAR_VERSION, onFirstBar, selectLoadout, restoreLoadout } from './loadout.js';
import { heightAt, sampleTerrain, waterLevelAt, offMap, WORLD_HALF } from '../terrain.js';
import { mayStand, within, leftHall, hallWake, safePos } from './dungeons.js';
import { FLOAT_RATIO, MOLTEN_THRESHOLD, SWIM_DEPTH } from '../environment.js';
import { TICK_HZ, SNAP_HZ, INTEREST_RADIUS, ANIMS, PROTOCOL_VERSION } from '../protocol.js';
import { makeRng, clamp, q2, randomToken, Grid, Ring, segDist2 } from './util.js';
import { NPC_TEXT, OATH_LEADERS, OATH_CIVICS, CONSUMABLES, MASK_WORDS, genName } from './data.js';
import { hallsOf } from './household.js';
import { barred, held as waveHeld, warLedger, warTag } from './wars.js';
import { buildSanctuaries, buildCamps, buildLairs, buildStoryEncounters, SAFE_RADIUS, SHRINE_DISCOVER_RADIUS, levelForDistance, WAR_ZONES } from './world.js';
import { computeStats, rollLoot, addItem, makeGear, makeConsumable } from './items.js';
import { makeRoom, payFor } from './bag.js';
import { wayHome } from './roads.js';
import { shopOptions, artisanOptions, armoryChoose, equipSlot, swapWeapons } from './armory.js'; // arsenal-sim
import {
  TEAM_PLAYER, hostile, resolveAbility, processDelayed, tickStatuses, applyStatus, clearStatuses, isStunned,
  moveMul, heal, hasStatus, dealDamage,
} from './combat.js';
import { createMob, thinkMob, engage, spawnPet } from './mobs.js';
import { chainStep, addQuest, questView, restoreCampaignQuest, onKill, onTalk, onDiscover, onShrineInteract, makeBounty } from './quests.js';
import { originView } from './origins.js';
import { campaignFinished, CAMPAIGN_END, campaignStart, stageCampaignWitnesses } from './campaign.js';
import { spawnBot, thinkBot } from './bots.js';
import { openingMob, tickEncounters } from './encounters.js';
import { STRIDE_RESERVE, strideLeft, modeSpeed, SPEED_SLACK, SPEED_BURST, claimMode, checkMove, noteMove, motionAnim, motionTag, motionMessage, clearOfLava, dismount, castTo } from './motion.js'; // motion
import { initEvents, tickEvents, startEvent, activeEvents } from './events.js';
import {
  initSocial, initPlayerSocial, handleSocial, socialChat, tickSocial, resyncSocial, onDisconnect, removeSocial, updatePvpZone,
  inScope, restoreParty, partyBonds, rewardRecipients, onPvpKill, duelDefeat, isPvp, PARTY_MAX, TRADE_MAX_ITEMS, TRADE_RANGE, DUEL_RING, PVP_DAMAGE_MUL, PVP_TOGGLE_CD_MS,
} from './social.js';
import { botInvited, botTrade, botWhispered } from './bots.js';
import { initRifts, tickRifts, listRifts, onRiftMobKilled, riftPlayerLeft, masteryEvent, findRiftSpot, openRift } from './rifts.js';
import { SYSTEMS, each, first, messageHandler } from './systems.js';
import { pack as packYards, unpack as unpackYards } from './regional.js';
import { landsOf } from './beasts.js';
import { moved } from './control.js';
import { fell, tryAgain, tapped } from './rescue.js';
import { tuned } from './path.js';
import { restoreMastery, checkPurchase, buyPerk, masteryView, masteryBonuses, ranksSpent } from './mastery.js';

const DAY_SECONDS = 2400; // one in-game day = 40 real minutes
const SNAP_EVERY = Math.max(1, Math.round(TICK_HZ / SNAP_HZ)); // 2 at 20/10 Hz; players are staggered across phases
const SAY_RADIUS = 40;
const INTERACT_RADIUS = 8;
const R2 = INTEREST_RADIUS * INTEREST_RADIUS;
const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const EMPTY = [];

export function sanitizeText(s, max = 200) {
  if (typeof s !== 'string') return '';
  let t = s.replace(/<[^>]*>/g, '').replace(/[<>]/g, '');
  // strip control / zero-width / bidi override characters
  t = t.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁤﻿]/g, '');
  t = t.replace(/\s+/g, ' ').trim().slice(0, max);
  for (const w of MASK_WORDS) t = t.replace(new RegExp(`\\b${w}`, 'gi'), (m) => m[0] + '*'.repeat(m.length - 1));
  return t;
}
export function sanitizeName(s) {
  const t = sanitizeText(s, 20).replace(/[^\p{L}\p{N} '\-]/gu, '').trim();
  return t.length >= 2 ? t : 'Wanderer';
}

// chat command -> [message type, op, needs a target]
const SOCIAL_CMDS = {
  invite: ['party', 'invite', true], inv: ['party', 'invite', true], leave: ['party', 'leave'], kick: ['party', 'kick', true], lead: ['party', 'lead', true],
  promote: ['party', 'lead', true], disband: ['party', 'disband'], duel: ['duel', 'challenge', true], forfeit: ['duel', 'forfeit'], yield: ['duel', 'forfeit'],
  trade: ['trade', 'request', true], pvp: ['pvp'], p: ['chat', 'party'], party: ['chat', 'party'], w: ['chat', 'whisper'], whisper: ['chat', 'whisper'], tell: ['chat', 'whisper'],
};

class Sim {
  constructor(opts) {
    this.opts = opts;
    this.seed = opts.seed ?? 15015;
    this.rng = makeRng(this.seed ^ 0x5eed);
    this.wall0 = opts.now ? opts.now() : Date.now();
    this.t = 0; // sim ms since start
    this.tickN = 0;
    this.idN = 0;
    this.markN = 0;
    this.persistence = opts.persistence ?? null;
    this.ents = new Map();
    this.players = new Map();
    this.mobs = [];
    this.npcs = [];
    this.grid = new Grid(64);
    this.pgrid = new Grid(64);
    this.statused = new Set();
    this.delayed = [];
    this.evq = [];
    this.out = [];
    this.botTarget = opts.bots ?? 0;
    this.nextBotCheck = 0;
    this.tickTimes = new Ring(1200);
    this.stats = { hits: 0, kills: 0, deaths: 0, corrections: 0, msgs: 0 };
    this.startHour = opts.startHour ?? 10;
    this.lands = opts.lands ?? null; // how the country fared when this world was last put down (sim/beasts.js)
    this.allowSpawn = !!opts.allowSpawnParam;
    this.corpses = [];

    this.sanctuaries = buildSanctuaries();
    if (opts.campaign) stageCampaignWitnesses(this.sanctuaries);
    this.camps = buildCamps(this.seed, opts.campsPerRegion ?? 22);
    this.storyEncounters = opts.campaign ? buildStoryEncounters() : [];
    if (this.storyEncounters.length) {
      this.camps = this.camps.filter((camp) => !this.storyEncounters.some((site) => Math.hypot(camp.x - site.x, camp.z - site.z) < 48));
    }
    this.sharedStory = opts.campaign === 'shared'; // co-op: encounters are staged per company (encounters.js)
    this.staged = [];
    this.lairs = buildLairs(this.seed);
    this.populate();
    initEvents(this, opts);
    initSocial(this);
    initRifts(this, opts);
    each('init', this, opts);
    this.onRegional = opts.onRegional ?? null; if (opts.regional) unpackYards(this, opts.regional); // yards, scars and closed roads outlive a restart
    this.botInvited = (b, inv) => botInvited(this, b, inv);
    this.botTrade = (b, tr, state) => botTrade(this, b, tr, state);
    this.botWhispered = (b, from, text) => botWhispered(this, b, from, text);
    if (!opts.now) this.wall0 = Date.now(); // the world's clock starts when the world is ready, not when the work of making it began
  }

  // ---------- entity bookkeeping ----------
  nextId(prefix) { return `${prefix}${(++this.idN).toString(36)}`; }
  addEnt(e) {
    e.idn = this.idN;
    if (e.fxVer == null) e.fxVer = 0;
    this.ents.set(e.id, e);
    this.grid.insert(e);
  }
  groundY(x, z) {
    const h = heightAt(x, z), surface = waterLevelAt(x, z);
    return surface - h > SWIM_DEPTH ? surface - 1.8 * FLOAT_RATIO : h;
  }
  regionOf(x, z) { return regionAt(x, z).id; }
  inSafe(x, z) { for (const s of this.sanctuaries) if ((s.center[0] - x) ** 2 + (s.center[1] - z) ** 2 < SAFE_RADIUS * SAFE_RADIUS) return true; return false; }
  serverTime() { return Math.round(this.wall0 + this.t); }
  timeOfDay() { return q2((this.startHour + (this.t / 1000 / DAY_SECONDS) * 24) % 24); }

  populate() {
    for (const s of this.sanctuaries) {
      const i = s.index;
      for (const spot of s.npcs) {
        const name = spot.role === 'oathkeeper' ? OATH_LEADERS[i] : spot.role === 'chronicler' ? OATH_CIVICS[i] : genName(makeRng(this.seed + i * 17 + spot.role.length * 101));
        const n = {
          id: `n-${s.oathId}-${spot.role}`, k: 'n', team: 0, name, oath: s.oathId, cls: null, model: `npc-${spot.role}`, role: spot.role,
          lvl: 30, x: spot.x, y: spot.y, z: spot.z, ry: spot.ry, anim: 'idle', hp: 1000, mhp: 1000, alive: true, st: [], fxVer: 0, tgt: null, radius: 0.5,
        };
        this.addEnt(n); this.npcs.push(n);
      }
    }
    const nth = {};
    for (const c of this.camps) {
      c.mobs = []; const n = nth[c.oath] = (nth[c.oath] ?? -1) + 1;
      c.members.forEach((defId, j) => {
        const a = (j / c.members.length) * Math.PI * 2 + this.rng() * 0.6;
        const r = 3 + this.rng() * 5;
        const m = createMob(this, standIn(c, defId, j, n), c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, Math.max(1, c.level + (j % 2)), { fields: { camp: c } });
        c.mobs.push(m);
      });
    }
    for (const l of this.lairs) {
      const m = createMob(this, l.boss, l.x, l.z, l.level, { fields: { lair: l } });
      l.mob = m;
    }
    for (const site of this.storyEncounters) site.mobs = this.sharedStory ? [] : site.members.map((_, i) => openingMob(this, site, i));
  }

  // ---------- messaging ----------
  ev(e, x, z, global = false) { this.evq.push({ e, x, z, global, scope: this.sharedStory ? this.scopeOf(e) : null }); }
  scopeOf(e) { for (const id of [e.src, e.dst, e.id, e.target, e.killer]) { const s = id && this.ents.get(id)?.scope; if (s) return s; } return null; }
  evTo(p, e) { if (!p.bot) this.out.push({ to: p.id, msg: { t: 'ev', e } }); }
  send(p, msg) { if (!p.bot) this.out.push({ to: p.id, msg }); }
  system(text, x, z, r, scope = null) {
    if (x == null) this.ev({ type: 'system', text }, 0, 0, true);
    else this.pgrid.forEachNear(x, z, r ?? INTEREST_RADIUS, (p) => { if (!scope || inScope(scope, p)) this.evTo(p, { type: 'system', text }); });
  }
  sysTo(p, text) { this.evTo(p, { type: 'system', text }); }

  flushEvents() {
    const out = this.out;
    for (const it of this.evq) {
      const msg = { t: 'ev', e: it.e };
      if (it.global) { out.push({ to: '*', msg }); continue; }
      this.pgrid.forEachNear(it.x, it.z, INTEREST_RADIUS, (p) => {
        if (p.bot || (it.scope && !inScope(it.scope, p))) return;
        const dx = p.x - it.x, dz = p.z - it.z;
        if (dx * dx + dz * dz <= R2) out.push({ to: p.id, msg });
      });
    }
    this.evq.length = 0;
  }

  // ---------- players ----------
  addPlayer(id, hello = {}, savedArg = null, extra = {}) {
    const oath = OATH_BY_ID[hello.oath] ? hello.oath : 'oath-09';
    const cls = CLASSES[hello.cls] ? hello.cls : 'ninja';
    let saved = savedArg;
    const tok = typeof hello.token === 'string' && /^[a-f0-9]{16,64}$/.test(hello.token) ? hello.token : null;
    if (!saved && tok && this.persistence?.load) { try { saved = this.persistence.load(tok); } catch { saved = null; } }
    if (saved && (saved.oath !== oath || saved.cls !== cls)) saved = null;
    const newBar = onFirstBar(oath, cls, saved);
    if (newBar) saved = { ...saved, loadout: undefined };
    const token = saved && tok ? tok : randomToken(16);
    const o = OATH_BY_ID[oath];
    const home = OATH_BY_ID[extra.home] ? extra.home : oath;
    const sp = this.sanctuaries[OATH_BY_ID[home].index - 1].spawn;
    const p = {
      id, k: 'p', team: TEAM_PLAYER, bot: !!extra.bot, token,
      name: sanitizeName(saved?.name ?? hello.name), oath, cls, model: `${oath}-${cls}`, element: o.element,
      lvl: clamp(saved?.lvl ?? extra.lvl ?? 1, 1, MAX_LEVEL), xp: saved?.xp ?? 0, gold: saved?.gold ?? 15,
      x: sp.x + (this.rng() - 0.5) * 6, y: sp.y, z: sp.z + (this.rng() - 0.5) * 4, ry: 0, anim: 'idle',
      hp: 1, mhp: 1, mp: 1, mmp: 1, alive: true, st: [], fxVer: 0, tgt: null, radius: 0.45, headY: 1.8,
      inventory: [], equipment: {}, stats: null, hotbar: restoreLoadout(oath, cls, saved?.loadout), loadoutAt: -Infinity,
      cds: new Array(6).fill(0), gcd: 0, casting: null, potionCd: 0,
      discovered: new Set([home]), quests: new Map(), chainStep: saved?.chainStep ?? 1,
      wardDecision: saved?.wardDecision === 'relief' || saved?.wardDecision === 'evidence' ? saved.wardDecision : null,
      campaignStep: this.opts.campaign && !extra.bot ? campaignStart(saved) : null,
      combatUntil: 0, stunImmune: 0, deadAt: 0, regenAt: 0,
      stride: STRIDE_RESERVE, budget: 20, budgetT: 0, corrAt: 0, corrGrace: 0, lastSeq: -1, violations: 0,
      chatTokens: 5, chatT: 0, travelAt: 0, youDirty: true, youAt: 0, saveDirty: false,
      known: new Map(), phase: 0, pets: [], h: 0, hx: NaN, hz: NaN,
      lava: 0, lavaMs: 0, lavaWarningAt: 0, tz: hello.tz, // daily.js: where the player's day turns
    };
    p.phase = this.players.size % SNAP_EVERY;
    initPlayerSocial(p, saved);
    // Oath Mastery + rift record (absent in older saves: empty mastery)
    p.mastery = restoreMastery(saved?.mastery);
    p.riftClears = Number.isInteger(saved?.riftClears) && saved.riftClears > 0 ? saved.riftClears : 0;
    p.riftEase = isNum(saved?.riftEase) ? clamp(saved.riftEase, 0, 5) : 0;
    p.mastTokens = 4; p.mastT = 0;
    if (saved) {
      p.inventory = Array.isArray(saved.inventory) ? saved.inventory.slice(0, 40) : [];
      p.equipment = saved.equipment && typeof saved.equipment === 'object' ? saved.equipment : {};
      for (const d of saved.discovered ?? []) if (OATH_BY_ID[d]) p.discovered.add(d);
      for (const q of saved.quests ?? []) if (q?.id && (p.campaignStep != null || !q.campaignIndex)) p.quests.set(q.id, q);
      p.bountiesDone = saved.bountiesDone ?? 0;
      if (saved.pos && isNum(saved.pos.x) && isNum(saved.pos.z) && Math.abs(saved.pos.x) < WORLD_HALF && Math.abs(saved.pos.z) < WORLD_HALF) {
        p.x = saved.pos.x; p.z = saved.pos.z; p.y = Math.max(isNum(saved.pos.y) ? saved.pos.y : 0, this.groundY(p.x, p.z));
      }
    } else {
      // starter kit
      p.equipment.weapon = makeGear(this.rng, { oath, cls, lvl: p.lvl, slot: 'weapon', rarity: 'common' });
      p.equipment.chest = makeGear(this.rng, { oath, cls, lvl: p.lvl, slot: 'chest', rarity: 'common' });
      addItem(p, makeConsumable(this.rng, 'potion', 3));
      addItem(p, makeConsumable(this.rng, 'ether', 2));
      if (p.bot && p.lvl > 4) p.equipment.legs = makeGear(this.rng, { oath, cls, lvl: p.lvl, slot: 'legs' });
    }
    if (this.allowSpawn && hello.spawn && isNum(hello.spawn.x) && isNum(hello.spawn.z) && Math.abs(hello.spawn.x) < WORLD_HALF && Math.abs(hello.spawn.z) < WORLD_HALF) {
      p.x = hello.spawn.x; p.z = hello.spawn.z; p.y = this.groundY(p.x, p.z);
    }
    if (!p.bot) each('join', this, p, saved);
    computeStats(p);
    p.hp = saved?.hp > 0 ? Math.min(saved.hp, p.mhp) : p.mhp;
    p.mp = saved?.mp > 0 ? Math.min(saved.mp, p.mmp) : p.mmp;
    p.budgetT = this.t;
    this.addEnt(p);
    this.pgrid.insert(p);
    this.players.set(id, p);
    if (!p.bot) {
      if (p.campaignStep != null) restoreCampaignQuest(this, p);
      const campaignActive = p.campaignStep != null && p.campaignStep < CAMPAIGN_END;
      if (!campaignActive && (!saved || !p.quests.size)) {
        const st = chainStep(this, oath, p.chainStep);
        if (st && !p.quests.has(st.id)) p.quests.set(st.id, { ...st, progress: 0, done: false });
      }
      if (this.botTarget > 0) this.nextBotCheck = 0;
      restoreParty(this, p);
      if (newBar) this.sysTo(p, 'Your Oath fights by a rule of its own now, and your techniques have changed to suit it. The old ones are still in your loadout.');
      this.persist(p);
    }
    return this.welcome(p);
  }

  welcome(p) {
    p.known.clear();
    resyncSocial(this, p);
    p.lastSeq = -1;
    p.budgetT = this.t; p.corrGrace = this.t + 500;
    p.youDirty = false;
    if (!p.bot) this.evTo(p, masteryEvent(p));
    return {
      t: 'welcome', id: p.id, token: p.token, tick: this.tickN, serverTime: this.serverTime(), you: this.youState(p),
      world: {
        seed: this.seed, timeOfDay: this.timeOfDay(), daySeconds: DAY_SECONDS, protocol: PROTOCOL_VERSION, tickHz: TICK_HZ, snapHz: SNAP_HZ,
        interest: INTEREST_RADIUS, events: activeEvents(this),
        sanctuaries: this.sanctuaries.map((s) => ({ oathId: s.oathId, center: s.center, y: s.y, shrine: s.shrine, spawn: s.spawn, npcs: s.npcs.map((n) => ({ role: n.role, id: `n-${s.oathId}-${n.role}`, x: q2(n.x), y: n.y, z: q2(n.z), ry: q2(n.ry) })) })),
        lairs: this.lairs.map((l) => ({ oath: l.oath, boss: l.boss, x: q2(l.x), y: q2(l.y), z: q2(l.z), level: l.level })),
        storySites: this.storyEncounters.map(({ storyEncounter, x, z }) => ({ kind: storyEncounter, x: q2(x), z: q2(z) })),
        warZones: WAR_ZONES,
        rifts: listRifts(this),
        ...Object.assign({}, ...SYSTEMS.map((s) => s.world?.(this))),
        social: { partyMax: PARTY_MAX, tradeMaxItems: TRADE_MAX_ITEMS, tradeRange: TRADE_RANGE, duelRing: DUEL_RING, pvpDamageMul: PVP_DAMAGE_MUL, pvpToggleCdMs: PVP_TOGGLE_CD_MS, safeRadius: SAFE_RADIUS },
      },
    };
  }

  /** Re-attach a reconnecting client to its live character (token resume). */
  resume(id) { const p = this.players.get(id); return p ? this.welcome(p) : null; }

  /**
   * PlayerState for the 'you' message. With `partial`, the bulky inventory/equipment and quest/discovery
   * sections are omitted unless they changed since the last 'you' sent to this player (net/ merges them).
   */
  youState(p, partial = false) {
    const y = this.youCore(p);
    const invSig = this.invSig(p), qSig = this.questSig(p);
    if (!partial || invSig !== p.sentInv) { y.inventory = p.inventory; y.equipment = p.equipment; p.sentInv = invSig; }
    if (!partial || qSig !== p.sentQ) { y.quests = [...p.quests.values()].map((q) => questView(q, this, p)); y.discovered = [...p.discovered]; p.sentQ = qSig; }
    if (y.quests && p.campaignStep != null) {
      y.campaignStep = p.campaignStep;
      y.wardDecision = p.wardDecision;
      y.origin = originView(p);
      y.actOneComplete = p.campaignStep === CAMPAIGN_END;
      y.campaignComplete = campaignFinished(p);
    }
    const loadoutSig = p.hotbar.map((a) => a.id).join('|') + '|' + (p.basic?.sig ?? ''); // arsenal-sim: slot 0 follows the weapon in hand
    if (!partial || p.sentLoadout !== loadoutSig) { y.hotbar = p.basic ? [p.basic, ...p.hotbar.slice(1)] : p.hotbar; y.loadout = p.hotbar.slice(1).map((a) => a.id); p.sentLoadout = loadoutSig; }
    const mSig = `${p.mastery.shards}|${ranksSpent(p.mastery)}|${p.riftClears}|${Object.keys(p.mastery.perks)}`;
    if (!partial || p.sentMastery !== mSig) { y.mastery = masteryView(p.mastery); y.riftClears = p.riftClears; p.sentMastery = mSig; }
    if (!p.bot) for (const s of SYSTEMS) {
      if (!s.view) continue;
      const sig = s.sig?.(p, this) ?? null, sent = (p.sentSystems ??= {});
      if (!partial || sig === null || sent[s.id] !== sig) { y[s.id] = s.view(p, this); sent[s.id] = sig; }
    }
    if (partial) y.partial = true;
    return y;
  }

  invSig(p) {
    let s = '';
    for (const i of p.inventory) s += i.id + ':' + i.qty + ',';
    for (const k in p.equipment) { const i = p.equipment[k]; if (i) s += k + '=' + i.id + ':' + i.lvl + ','; }
    return s;
  }

  questSig(p) {
    let s = p.discovered.size + '|';
    for (const q of p.quests.values()) s += q.id + ':' + q.progress + ',';
    return s;
  }

  youCore(p) {
    return {
      id: p.id, name: p.name, oath: p.oath, cls: p.cls, lvl: p.lvl, xp: Math.floor(p.xp), next: p.lvl >= MAX_LEVEL ? 0 : xpForLevel(p.lvl), gold: p.gold,
      hp: Math.ceil(p.hp), mhp: p.mhp, mp: Math.floor(p.mp), mmp: p.mmp, alive: p.alive,
      x: q2(p.x), y: q2(p.y), z: q2(p.z), ry: q2(p.ry), stats: p.stats,
      cooldowns: p.cds.map((c) => (c > this.t ? Math.round(this.wall0 + c) : 0)),
      gcd: p.gcd > this.t ? Math.round(this.wall0 + p.gcd) : 0,
      casting: p.casting ? { slot: p.casting.slot, until: Math.round(this.wall0 + p.casting.until) } : null,
      combat: p.combatUntil > this.t,
      fx: p.st.map((s) => s.id),
      pvp: p.pvp, pvpEff: p.pvpEff, pvpCd: Math.round(this.wall0 + p.pvpAt + PVP_TOGGLE_CD_MS), pvpCombat: p.pvpCombatUntil > this.t,
      honor: p.honor, pvpKills: p.pvpKills, party: p.party, duel: p.duel, trade: p.trade, war: p.war,
    };
  }

  serialize(p) {
    return {
      loadout: p.hotbar.slice(1).map((a) => a.id), bar: BAR_VERSION,
      v: 1, token: p.token, name: p.name, oath: p.oath, cls: p.cls, lvl: p.lvl, xp: Math.floor(p.xp), gold: p.gold,
      hp: Math.ceil(p.hp), mp: Math.floor(p.mp), inventory: p.inventory, equipment: p.equipment,
      mastery: masteryView(p.mastery), riftClears: p.riftClears ?? 0, riftEase: p.riftEase ?? 0,
      quests: [...p.quests.values()], discovered: [...p.discovered], chainStep: p.chainStep, bountiesDone: p.bountiesDone ?? 0, honor: p.honor ?? 0, pvpKills: p.pvpKills ?? 0,
      ...(p.campaignStep != null && { campaignStep: p.campaignStep }),
      ...(p.wardDecision && { wardDecision: p.wardDecision }),
      ...Object.fromEntries(SYSTEMS.filter((s) => s.save && p[s.id] !== undefined).map((s) => [s.id, s.save(p)])),
      pos: p.alive ? safePos(this, p) ?? { x: q2(p.x), y: q2(p.y), z: q2(p.z) } : null, savedAt: this.serverTime(),
    };
  }

  persist(p) {
    if (p.bot || !this.persistence?.save) return;
    try { this.persistence.save(p.token, this.serialize(p)); } catch { p.saveDirty = true; return; }
    p.saveDirty = false;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return null;
    removeSocial(this, p);
    riftPlayerLeft(this, p);
    if (!p.bot) each('leave', this, p);
    const data = p.bot ? null : this.serialize(p);
    this.persist(p);
    for (const pet of p.pets ?? []) if (this.ents.has(pet.id)) this.despawnMob(pet);
    this.grid.remove(p); this.pgrid.remove(p);
    this.ents.delete(id); this.players.delete(id); this.statused.delete(p);
    return data;
  }

  giveItem(p, item) {
    if (addItem(p, item) || (makeRoom(this, p) && addItem(p, item))) { p.youDirty = true; p.saveDirty = true; return true; }
    this.sysTo(p, 'Your packs are full.');
    return false;
  }

  giveXp(p, amount) {
    amount = Math.round(amount);
    if (amount <= 0 || p.lvl >= MAX_LEVEL) return;
    p.xp += amount;
    let leveled = false;
    while (p.lvl < MAX_LEVEL && p.xp >= xpForLevel(p.lvl)) {
      p.xp -= xpForLevel(p.lvl); p.lvl++; leveled = true;
    }
    if (p.lvl >= MAX_LEVEL) p.xp = 0;
    this.evTo(p, { type: 'xp', id: p.id, amount, total: Math.floor(p.xp), next: p.lvl >= MAX_LEVEL ? 0 : xpForLevel(p.lvl) });
    if (leveled) {
      computeStats(p); p.hp = p.mhp; p.mp = p.mmp;
      this.ev({ type: 'level', id: p.id, level: p.lvl }, p.x, p.z);
      if (!p.bot) this.sysTo(p, `You reached level ${p.lvl}.`);
    }
    p.youDirty = true; p.saveDirty = true;
  }

  // ---------- message handling ----------
  handle(id, msg) {
    const p = this.players.get(id);
    if (!p || !msg || typeof msg !== 'object') return;
    this.stats.msgs++;
    switch (msg.t) {
      case 'move': return this.onMove(p, msg);
      case 'cast': return this.castFor(p, msg);
      case 'loadout': return this.setLoadout(p, msg);
      case 'target': { const e = msg.id == null ? null : this.ents.get(String(msg.id)); p.tgt = e && e !== p ? e.id : null; return; }
      case 'chat': return this.onChat(p, msg);
      case 'interact': return tapped(this, p, msg, () => this.onInteract(p, msg));
      case 'dialog': return this.onDialog(p, msg);
      case 'travel': return this.onTravel(p, msg);
      case 'respawn': if (!p.alive && !waveHeld(this, p) && this.t - p.deadAt > 1500) this.respawn(p, false, msg.at === 'shrine'); return;
      case 'equip': return this.equip(p, msg.item, msg.slot);
      case 'swap': return swapWeapons(this, p); // arsenal-sim
      case 'unequip': return this.unequip(p, msg.slot);
      case 'use': return this.useItem(p, msg.item);
      case 'drop': { const i = p.inventory.findIndex((it) => it.id === msg.item); if (i >= 0) { p.inventory.splice(i, 1); p.youDirty = true; p.saveDirty = true; } return; }
      case 'party': case 'duel': case 'trade': case 'pvp': return handleSocial(this, p, msg);
      case 'mastery': return this.onMastery(p, msg);
      case 'dodge': case 'mount': return motionMessage(this, p, msg); // motion
      case 'hello': return;
      case 'ping': this.send(p, { t: 'pong', c: isNum(msg.c) ? msg.c : 0, s: this.serverTime() }); return;
      default: {
        const run = p.bot ? null : messageHandler(msg.t);
        if (run) return run(this, p, msg);
        this.send(p, { t: 'error', msg: `unknown message type` });
      }
    }
  }

  correct(p, reason) {
    this.stats.corrections++;
    p.violations++;
    if (this.t - p.corrAt < 250) return;
    p.corrAt = this.t; p.corrGrace = this.t + 500;
    // A refused position must never mint distance, whatever the refusal reason.
    p.budget = Math.min(p.budget, 0);
    if (reason === 'speed' && p.stride < 0) p.stride = -1.8; // repeated overruns cost a second's recovery
    this.ev({ type: 'teleport', id: p.id, x: q2(p.x), y: q2(p.y), z: q2(p.z), ry: q2(p.ry), reason }, p.x, p.z);
  }

  maxSpeed(p) {
    const mm = moveMul(p);
    const lenient = 1 - (1 - Math.min(mm, 1.5)) * 0.6; // slows/roots are client-applied; be lenient for latency
    return modeSpeed(p) * Math.max(0.2, lenient) * SPEED_SLACK + 0.5; // motion: the cap follows the mode (ground, glide, ride)
  }

  onMove(p, m) {
    if (!p.alive || p.coach?.on) return; // a rider is carried (coach.js)
    if (!isNum(m.x) || !isNum(m.y) || !isNum(m.z)) return;
    if (isNum(m.seq)) { if (m.seq <= p.lastSeq && p.lastSeq - m.seq < 1e6) return; p.lastSeq = m.seq; }
    claimMode(this, p, m); // motion: a wing opens only in the air; a mount is granted, not claimed
    const ms = this.maxSpeed(p);
    const elapsed = (this.t - p.budgetT) / 1000;
    p.budgetT = this.t;
    p.budget = Math.min(p.budget + ms * elapsed, ms * 1.25 + SPEED_BURST);
    let x = m.x, z = m.z;
    const dx = x - p.x, dz = z - p.z;
    const d = Math.hypot(dx, dz);
    // A body sliding off a slope too steep to stand on, or falling, outruns its own legs. The ground decides how far it fell, not the client.
    if (p.y - m.y > 0.8 * d && p.y - m.y < 6 && d < 6) {
      const drop = p.y - Math.max(m.y, this.groundY(x, z));
      if (drop > 0.8 * d) p.budget += Math.min(drop, d) * 0.5;
    }
    // A second, long-window budget. Packet bunching may borrow up to 0.8 s of
    // run distance, but that debt survives corrections and animation changes.
    const landed = p.short && this.t < p.short.until && d > 0.5 && segDist2(x, z, p.short.x, p.short.z, p.x, p.z) < 1.5; // an ultimate's dash, stopped by a wall
    if (landed) { p.budget += d; p.short = null; }
    const foot = p.mo.mode === 'ground' && !landed;
    const run = CLASSES[p.cls].moveSpeed * Math.max(1, moveMul(p));
    const remaining = strideLeft(p.stride, elapsed, foot ? d : 0, run);
    // Time still passes when a packet is refused. Only accepted distance costs stamina.
    p.stride = strideLeft(p.stride, elapsed, 0, run);
    if (d > 35) { if (this.t > p.corrGrace) this.correct(p, 'teleport'); return; }
    if (d > p.budget + 0.75 || remaining < -.8) { if (this.t > p.corrGrace) this.correct(p, 'speed'); return; }
    if (offMap(x, z) || !mayStand(p, x, z)) { this.correct(p, 'bounds'); return; }
    p.budget -= d;
    // Reuse the terrain sample for contact damage. At a channel edge even
    // sub-metre changes in position can move a character onto safe ground.
    this.sampleFloor(p, x, z);
    const h = p.h, surface = waterLevelAt(x, z);
    let y = m.y;
    if (surface - h > SWIM_DEPTH && y < surface - 1.8) y = surface - 1.8 * FLOAT_RATIO;
    else if (y < h - 2.5) y = h;
    // motion: the old flat 120 m limit let a client hover anywhere below it and misfired off high
    // cliffs. The ceiling now follows the ground the player launched from (shared/sim/motion.js).
    const refused = checkMove(this, p, x, y, z, d, elapsed) || (barred(this, p, x, z) && 'wall');
    if (refused) { p.budget += d; if (this.t > p.corrGrace) this.correct(p, refused); return; }
    p.stride = remaining;
    p.x = x; p.y = y; p.z = z; noteMove(p);
    p.hov = Math.max(0, y - Math.max(h, surface)); // creature-sim: height off the ground, for the combat height test
    if (isNum(m.ry)) p.ry = m.ry;
    p.anim = motionAnim(p, ANIMS.includes(m.anim) ? m.anim : 'idle');
    this.grid.move(p); this.pgrid.move(p);
    if (p.casting && p.casting.interruptible && Math.hypot(p.x - p.casting.x0, p.z - p.casting.z0) > 1.5) this.interrupt(p, 'moved');
  }

  sampleFloor(p, x, z) {
    if (x === p.hx && z === p.hz) return;
    const sample = sampleTerrain(x, z);
    p.h = sample.h; p.lava = sample.lava; p.hx = x; p.hz = z;
  }

  // Shared by the offline worker and the online server. Charge by simulation
  // time, never by move packet count or a client-reported animation.
  tickLava(p, dtMs) {
    this.sampleFloor(p, p.x, p.z);
    if (p.invuln || p.lava < MOLTEN_THRESHOLD || clearOfLava(this, p) /* motion: hovering low is not clear */ || p.h < waterLevelAt(p.x, p.z)) {
      p.lavaMs = 0;
      return;
    }
    if (!p.bot && this.t >= p.lavaWarningAt) {
      this.sysTo(p, 'Molten ground! Jump clear or head for the paved road.');
      p.lavaWarningAt = this.t + 10000;
    }
    p.lavaMs += dtMs;
    while (p.alive && p.lavaMs >= 500) {
      p.lavaMs -= 500;
      dealDamage(this, null, p, p.mhp * .06 * p.lava, 'fire', 'lava', { dot: true });
    }
  }

  interrupt(p, reason) {
    const c = p.casting; if (!c) return;
    p.casting = null;
    p.mp = Math.min(p.mmp, p.mp + (c.ab.mana ?? 0));
    p.cds[c.slot] = this.t + 1000;
    this.ev({ type: 'interrupt', id: p.id, slot: c.slot, reason }, p.x, p.z);
    p.youDirty = true;
  }

  /** Oath Mastery purchase ({t:'mastery', op:'buy', perk}) or state request (op:'get'). Token bucket: 4 burst, 2/s. */
  onMastery(p, msg) {
    if (!p.bot) {
      p.mastTokens = Math.min(4, p.mastTokens + (this.t - p.mastT) / 500);
      p.mastT = this.t;
      if (p.mastTokens < 1) return;
      p.mastTokens -= 1;
    }
    if (msg.op !== 'buy') { this.evTo(p, masteryEvent(p)); return; }
    const perk = String(msg.perk ?? '');
    const check = checkPurchase(p.mastery, perk);
    if (!check.ok) { this.evTo(p, { ...masteryEvent(p), result: { ok: false, perk, reason: check.reason, cost: check.cost ?? null } }); return; }
    const rank = buyPerk(p.mastery, perk);
    const ratio = p.mhp > 0 ? p.hp / p.mhp : 1;
    computeStats(p);
    if (p.alive) p.hp = Math.max(1, Math.min(p.mhp, Math.round(p.mhp * ratio)));
    p.youDirty = true; p.saveDirty = true;
    this.evTo(p, { ...masteryEvent(p), result: { ok: true, perk, rank, cost: check.cost } });
    this.persist(p);
  }

  fail(p, slot, reason) { this.evTo(p, { type: 'fail', id: p.id, slot, reason }); }

  setLoadout(p, msg) {
    // Limit feedback as well as work, including invalid requests from offline clients.
    if (this.t - p.loadoutAt < 250) return;
    p.loadoutAt = this.t;
    const reject = (text) => { this.sysTo(p, text); this.send(p, { t: 'you', you: this.youState(p) }); };
    if (!p.alive || p.casting || p.combatUntil > this.t || p.duel || p.trade || p.cds.some((cd) => cd > this.t)) {
      return reject('Loadout changes require rest: leave combat and wait for all cooldowns.');
    }
    const ids = msg.ids ?? p.hotbar.slice(1).map((a, i) => i + 1 === msg.slot ? msg.ability : a.id);
    if ((!msg.ids && (!Number.isInteger(msg.slot) || msg.slot < 1 || msg.slot > 5)) ||
        !Array.isArray(ids) || ids.length !== 5 || new Set(ids).size !== 5) return reject('Choose five unique abilities belonging to your Oath.');
    const { selected, error } = selectLoadout(p, ids);
    if (error) return reject(error);
    p.hotbar = [p.hotbar[0], ...selected];
    p.youDirty = true; p.saveDirty = true;
    this.send(p, { t: 'you', you: this.youState(p) });
    this.persist(p);
  }

  /**
   * Record a consequential act. deed = {kind, oath, x, z, weight?, detail?}; `oath` is the realm affected.
   * Systems decide what it means (standing, story, prices). Kinds are listed in docs/upgrades/OPEN_WORLD.md.
   */
  deed(p, deed) {
    if (!p || p.bot || p.k !== 'p') return;
    each('deed', this, p, { x: p.x, z: p.z, weight: 1, ...deed, oath: deed.oath ?? this.regionOf(deed.x ?? p.x, deed.z ?? p.z) });
  }

  /** Resend an entity in full to everyone who already knows it (after changing e.pub). */
  republish(e) { for (const st of e._ph ?? []) if (st) st.ver++; for (const p of this.players.values()) p.known?.delete(e); }

  castFor(p, msg) {
    const slot = msg.slot | 0;
    if (slot < 0 || slot > 5) return;
    let ab = (slot === 0 && p.basic) || p.hotbar[slot]; // arsenal-sim: the weapon's own basic attack
    if (!ab) return this.fail(p, slot, 'empty');
    if (slot > 0 && p.path) ab = tuned(p, ab); // the Path: practice shapes a technique; its id stays its own
    if (!p.alive) return this.fail(p, slot, 'dead');
    if (isStunned(p)) return this.fail(p, slot, 'stunned');
    if (p.casting) return this.fail(p, slot, 'casting');
    if (p.mount) dismount(this, p, 'cast'); // motion: no fighting from the saddle
    if (p.cds[slot] > this.t + 120) return this.fail(p, slot, 'cooldown');
    if (slot > 0 && p.gcd > this.t + 80) return this.fail(p, slot, 'gcd');
    if (p.mp < (ab.mana ?? 0)) return this.fail(p, slot, 'mana');
    let target = null;
    if (msg.target != null) {
      const t = this.ents.get(String(msg.target));
      if (t && t.alive && t !== p) target = t;
    }
    if (!target && p.tgt) { const t = this.ents.get(p.tgt); if (t && t.alive && hostile(p, t)) target = t; }
    if (target && hostile(p, target)) {
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      if (slot === 0 && !p.bot) ab = basicFor(ab, p.oath, d, target.radius); // the Oath's strike at arm's length, its shot past it
      if (d > (ab.range ?? 10) + 8 && ab.shape !== 'zone' && ab.shape !== 'self' && ab.shape !== 'summon') { if (ab.shape !== 'line') return this.fail(p, slot, 'range'); target = null; }
    } else target = null;
    let aim = null, dir = null;
    if (msg.aim && isNum(msg.aim.x) && isNum(msg.aim.z)) aim = { x: msg.aim.x, y: isNum(msg.aim.y) ? msg.aim.y : p.y, z: msg.aim.z };
    if (msg.dir && isNum(msg.dir.x) && isNum(msg.dir.z)) { const l = Math.hypot(msg.dir.x, msg.dir.z); if (l > 1e-3) dir = { x: msg.dir.x / l, z: msg.dir.z / l }; }
    p.moveTo = castTo(msg); // motion: the client's wall-checked end point for a blink, dash or leap
    const haste = 1 - (p.stats.haste ?? 0) - (hasStatus(p, 'haste')?.mag ?? 0) * 0.5;
    p.cds[slot] = this.t + (ab.cooldown ?? 1) * 1000 * Math.max(0.5, haste - (p.stats.cdr ?? 0));
    if (slot > 0) p.gcd = this.t + 400;
    p.mp -= ab.mana ?? 0;
    p.tgt = target ? target.id : p.tgt;
    const castTime = (ab.castTime ?? 0) * Math.max(0.5, haste);
    p.combatUntil = Math.max(p.combatUntil, this.t + (target ? 4000 : 0));
    if (castTime > 0.05) {
      p.casting = { slot, ab, until: this.t + castTime * 1000, aim, dir, target: target?.id ?? null, x0: p.x, z0: p.z, interruptible: castTime >= 0.5 };
      p.anim = 'cast';
      this.ev({ type: 'cast', src: p.id, ability: ab.id, slot, aim: aim ?? { x: p.x + Math.sin(p.ry) * 5, y: p.y, z: p.z + Math.cos(p.ry) * 5 }, dir: dir ?? { x: Math.sin(p.ry), z: Math.cos(p.ry) }, target: target?.id ?? null, castTime: q2(castTime), element: ab.element ?? null, shape: ab.shape, radius: ab.radius ?? null }, p.x, p.z);
    } else {
      const r = resolveAbility(this, p, ab, slot, aim, dir, target);
      if (!p.bot) each('cast', this, p, ab, slot, r.aim);
      p.anim = 'attack';
      this.ev({ type: 'cast', src: p.id, ability: ab.id, slot, aim: { x: q2(r.aim.x), y: q2(r.aim.y), z: q2(r.aim.z) }, dir: { x: q2(r.dir.x), z: q2(r.dir.z) }, target: target?.id ?? null, castTime: 0, element: ab.element ?? null, shape: ab.shape, radius: ab.radius ?? null, speed: ab.speed ?? (ab.shape === 'projectile' ? 34 : null), ...(ab.form && { form: ab.form, wc: ab.wclass }) }, p.x, p.z);
    }
    p.youDirty = true;
  }

  finishCast(p) {
    const c = p.casting; p.casting = null;
    const target = c.target ? this.ents.get(c.target) : null;
    const r = resolveAbility(this, p, c.ab, c.slot, c.aim, c.dir, target && target.alive ? target : null);
    if (!p.bot) each('cast', this, p, c.ab, c.slot, r.aim);
    p.anim = 'attack';
    // release event (castTime 0) so clients can fire the effect
    this.ev({ type: 'cast', src: p.id, ability: c.ab.id, slot: c.slot, aim: { x: q2(r.aim.x), y: q2(r.aim.y), z: q2(r.aim.z) }, dir: { x: q2(r.dir.x), z: q2(r.dir.z) }, target: c.target, castTime: 0, release: true, element: c.ab.element ?? null, shape: c.ab.shape, radius: c.ab.radius ?? null, speed: c.ab.speed ?? null }, p.x, p.z);
    p.youDirty = true;
  }

  onChat(p, msg) {
    const text = sanitizeText(msg.text, 200);
    if (!text) return;
    if (!p.bot) {
      p.chatTokens = Math.min(5, p.chatTokens + (this.t - p.chatT) / 2000);
      p.chatT = this.t;
      if (p.chatTokens < 1) { this.sysTo(p, 'You are sending messages too quickly.'); return; }
      p.chatTokens -= 1;
    }
    if (text[0] === '/') return this.command(p, text);
    if ((msg.channel === 'party' || msg.channel === 'whisper') && socialChat(this, p, text, msg.channel, typeof msg.to === 'string' ? msg.to.slice(0, 48) : null)) return;
    const channel = ['say', 'world', 'oath'].includes(msg.channel) ? msg.channel : 'say';
    this.chat(p, text, channel);
  }

  chat(p, text, channel) {
    const e = { type: 'chat', from: p.id, name: p.name, text, channel, oath: p.oath };
    if (channel === 'world') this.ev(e, 0, 0, true);
    else if (channel === 'oath') { for (const q of this.players.values()) if (q.oath === p.oath) this.evTo(q, e); }
    else this.pgrid.forEachNear(p.x, p.z, SAY_RADIUS, (q) => { if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= SAY_RADIUS * SAY_RADIUS) this.evTo(q, e); });
  }

  command(p, text) {
    const [cmd] = text.slice(1).split(' ');
    if (cmd === 'who') {
      const humans = [...this.players.values()].filter((q) => !q.bot).length;
      this.sysTo(p, `${humans} Oathbound in this world, ${this.players.size - humans} wanderers on the roads.`);
    } else if (cmd === 'where') {
      const o = OATH_BY_ID[this.regionOf(p.x, p.z)];
      const s = this.sanctuaries[o.index - 1];
      this.sysTo(p, `${o.name} - ${Math.round(Math.hypot(p.x - s.center[0], p.z - s.center[1]))} m from the sanctuary (creatures ~level ${levelForDistance(Math.hypot(p.x - s.center[0], p.z - s.center[1]))}). [${Math.round(p.x)}, ${Math.round(p.z)}]`);
    } else if (cmd === 'stuck') {
      if (p.combatUntil > this.t) return this.sysTo(p, 'Not while in combat.');
      this.respawn(p, true);
    } else if (cmd === 'rift' && this.allowSpawn) {
      // offline-only QA helper: open a rift next to you
      const spot = findRiftSpot(this, p);
      if (spot) openRift(this, spot, p); else this.sysTo(p, 'No room for a rift here.');
    } else if (cmd === 'events') {
      const ev = activeEvents(this);
      this.sysTo(p, ev.length ? ev.map((e) => `${e.kind} in ${OATH_BY_ID[e.region].name}`).join('; ') : 'The world is quiet.');
    } else if (SOCIAL_CMDS[cmd]) {
      const rest = text.slice(cmd.length + 2).trim();
      const [kind, op, needs] = SOCIAL_CMDS[cmd];
      if (kind === 'pvp') return handleSocial(this, p, { t: 'pvp', on: rest ? /^(on|1|yes|true)$/i.test(rest) : !p.pvp });
      if (kind === 'chat') {
        if (op === 'party') return socialChat(this, p, rest, 'party');
        const m = rest.match(/^"([^"]+)"\s+(.+)$/) || rest.match(/^(\S+)\s+(.+)$/);
        if (!m) return this.sysTo(p, 'Usage: /w <name> <message>');
        return socialChat(this, p, m[2], 'whisper', m[1]);
      }
      if (needs && !rest) return this.sysTo(p, `Usage: /${cmd} <name>`);
      return handleSocial(this, p, { t: kind, op, target: rest || undefined });
    } else if (this.allowSpawn && first('command', this, p, cmd, text.slice(cmd.length + 2).trim())) return;
    else this.sysTo(p, 'Commands: /who /where /stuck /events /invite /leave /kick /lead /disband /duel /forfeit /trade /pvp /p /w');
  }

  nearNpc(p, id) {
    const n = this.ents.get(String(id));
    if (!n || n.k !== 'n') return null;
    if ((n.x - p.x) ** 2 + (n.z - p.z) ** 2 > INTERACT_RADIUS * INTERACT_RADIUS) return null;
    return n;
  }

  onInteract(p, msg) {
    if (!p.alive) return;
    const id = String(msg.id ?? '');
    if (msg.option != null && msg.option !== '' && first('answer', this, p, id, String(msg.option))) return;
    if (msg.option != null && msg.option !== '') return this.onDialog(p, { npc: id, option: msg.option }); // {t:'interact', id, option} form
    if (id.startsWith('shrine:')) {
      const s = this.sanctuaries.find((x) => x.oathId === id.slice(7));
      if (s && (s.shrine.x - p.x) ** 2 + (s.shrine.z - p.z) ** 2 < (SHRINE_DISCOVER_RADIUS + 4) ** 2) {
        this.discover(p, s.oathId);
        heal(this, p, p, p.mhp); p.mp = p.mmp; p.youDirty = true;
        onShrineInteract(this, p, s.oathId);
      }
      return;
    }
    if (first('interact', this, p, id)) return;
    const n = this.nearNpc(p, id);
    if (!n) return this.sysTo(p, 'Too far away.');
    if (!this.storyDialog(p, n)) this.dialog(p, n, null);
  }

  storyDialog(p, n, option) {
    const wasFinished = campaignFinished(p);
    const response = onTalk(this, p, n, option) ?? first('talk', this, p, n, option);
    if (!response) return false;
    const content = typeof response === 'string' ? { text: response, options: [{ id: 'bye', label: 'Continue' }] } : response;
    if (!wasFinished && campaignFinished(p)) {
      const lead = first('homeOffer', this, p, n);
      if (lead) content.options.push(lead);
    }
    const way = wayHome(p, n);
    if (way && !wasFinished) content.options.unshift(way);
    this.evTo(p, { type: 'npc', id: p.id, npc: n.id, name: n.name, role: n.role, ...content });
    return true;
  }

  dialog(p, n, result) {
    const o = OATH_BY_ID[n.oath];
    let text = result ?? first('greet', this, p, n) ?? NPC_TEXT[n.role](o, n.name, CLASSES[p.cls].label.toLowerCase());
    const options = [];
    switch (n.role) {
      case 'oathkeeper': options.push({ id: 'lore', label: 'Tell me of the Oath' }); break;
      case 'quartermaster':
        options.push({ id: 'buy-potion', label: `Buy ${CONSUMABLES.potion.name} (${this.price(p, n, CONSUMABLES.potion.price)}g)` }, { id: 'buy-ether', label: `Buy ${CONSUMABLES.ether.name} (${this.price(p, n, CONSUMABLES.ether.price)}g)` }, ...shopOptions(this, p, n, result == null));
        if (!result) text += ` You carry ${p.gold} gold.`;
        break;
      case 'trainer': options.push({ id: 'rest', label: 'Rest and recover' }, { id: 'abilities', label: 'Review my abilities' }); break;
      case 'warden': {
        const b = p.quests.get(`bounty-${n.oath}`);
        if (b && !result) text += ` Your bounty: ${b.progress}/${b.goal}.`;
        if (!b) options.push({ id: 'bounty', label: 'Take a bounty' });
        break;
      }
      case 'chronicler': options.push({ id: 'where', label: 'Where should I hunt?' }, { id: 'events', label: 'What stirs in the world?' }); break;
      case 'artisan': options.push(...artisanOptions(this, p, n, result == null)); break;
    }
    const refusal = first('service', this, p, n);
    if (refusal) { if (!result) text = refusal; options.length = 0; }
    for (const s of SYSTEMS) options.push(...(s.options?.(this, p, n) ?? []));
    options.push({ id: 'bye', label: 'Farewell' });
    this.evTo(p, { type: 'npc', id: p.id, npc: n.id, name: n.name, role: n.role, text, options });
  }

  /** Asking price at an NPC: systems may scale it (standing, clan rank). */
  price(p, n, base) { return Math.max(1, Math.round(SYSTEMS.reduce((v, s) => v * (s.price?.(this, p, n) ?? 1), base))); }

  temperCost(w) { return 20 + w.lvl * 12; }

  onDialog(p, msg) {
    const n = this.nearNpc(p, msg.npc);
    if (!n) return;
    const opt = String(msg.option ?? '');
    if (opt.startsWith('story-')) {
      if (p.alive) this.storyDialog(p, n, opt);
      return;
    }
    const o = OATH_BY_ID[n.oath];
    let r = null;
    if (opt !== 'bye') {
      r = first('choose', this, p, n, opt);
      if (r) { p.youDirty = true; p.saveDirty = true; if (typeof r === 'string') this.dialog(p, n, r); return; }
      if (first('service', this, p, n)) return this.dialog(p, n, null);
    }
    // arsenal-sim: the quartermaster's shelf and the artisan's bench (shared/sim/armory.js)
    const trade = opt === 'bye' ? undefined : armoryChoose(this, p, n, opt);
    if (trade !== undefined) { p.youDirty = true; p.saveDirty = true; return this.dialog(p, n, trade); }
    switch (opt) {
      case 'bye': return;
      case 'lore': r = `"${o.name} keeps the ${o.elementLabel.toLowerCase()} covenant. ${o.architecture}. We build with ${o.materials.join(', ')} - and we answer for what we build."`; break;
      case 'buy-potion': case 'buy-ether': {
        if (n.role !== 'quartermaster') return;
        const key = opt.slice(4); const c = CONSUMABLES[key], cost = this.price(p, n, c.price);
        if (p.gold < cost) r = '"Come back with more coin."';
        else if (this.giveItem(p, makeConsumable(this.rng, key, 1))) { p.gold -= cost; r = `"One ${c.name}. Stay alive out there."`; }
        break;
      }
      case 'rest':
        if (n.role !== 'trainer') return;
        if (p.combatUntil > this.t) r = '"Catch your breath first - you are still in the fight."';
        else { heal(this, p, p, p.mhp); p.mp = p.mmp; clearStatuses(p); r = '"There. Steady hands, clear mind."'; }
        break;
      case 'abilities':
        r = p.hotbar.map((a, i) => `${i === 0 ? 'Basic' : i === 5 ? 'Ultimate' : `Slot ${i}`}: ${a.name} (${a.shape}${a.element ? `, ${a.element}` : ''})`).join(' | ');
        break;
      case 'bounty': {
        if (n.role !== 'warden') return;
        const q = addQuest(this, p, makeBounty(this, p, n.oath));
        r = q ? `"${q.text}"` : '"Finish the bounty you already hold."';
        break;
      }
      case 'where': {
        const camps = this.camps.filter((c) => Math.abs(c.level - p.lvl) <= 2);
        let best = null, bd = Infinity;
        for (const c of camps) { const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < bd) { bd = d; best = c; } }
        if (best) {
          const ang = Math.atan2(best.x - p.x, best.z - p.z) * 180 / Math.PI;
          const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
          r = `"Creatures fit for your level gather ${Math.round(Math.sqrt(bd))} m to the ${dirs[Math.round(((ang + 360) % 360) / 45) % 8]}, in ${OATH_BY_ID[best.oath].name}."`;
        } else r = '"I have no record of anything suitable nearby."';
        break;
      }
      case 'events': { const ev = activeEvents(this); r = ev.length ? `"${ev.map((e) => `A ${e.kind === 'worldboss' ? 'herald walks' : e.name ? `crew wanted at ${e.name.replace(/^The /, 'the ')}` : e.kind} in ${OATH_BY_ID[e.region].name}`).join('. ')}."` : '"The ledgers are quiet - for now."'; break; }
      default: return;
    }
    p.youDirty = true; p.saveDirty = true;
    this.dialog(p, n, r);
  }

  discover(p, oathId) {
    if (p.discovered.has(oathId)) return;
    p.discovered.add(oathId);
    this.evTo(p, { type: 'discover', id: p.id, shrine: oathId });
    if (!p.bot) this.sysTo(p, `Shrine attuned: ${OATH_BY_ID[oathId].name}. Fast travel unlocked.`);
    onDiscover(this, p, oathId);
    this.giveXp(p, 40 + p.lvl * 10);
    p.youDirty = true; p.saveDirty = true;
  }

  onTravel(p, msg) {
    const id = String(msg.shrine ?? '');
    if (!p.alive || !p.discovered.has(id)) return this.sysTo(p, 'You have not attuned to that shrine.');
    if (p.combatUntil > this.t) return this.sysTo(p, 'You cannot travel while in combat.');
    if (this.t < p.travelAt) return this.sysTo(p, 'The shrine is still recovering.');
    p.travelAt = this.t + 5000;
    if (p.casting) this.interrupt(p, 'travel');
    const s = this.sanctuaries[OATH_BY_ID[id].index - 1];
    this.place(p, s.spawn.x + (this.rng() - 0.5) * 6, s.spawn.z + (this.rng() - 0.5) * 4, 'travel');
  }

  place(p, x, z, reason, extra) {
    if (reason === 'ability' && barred(this, p, x, z)) { // a blink or a dash stops short of a wall that stands for this hero
      const x0 = p.x, z0 = p.z; let f = .9; while (f > 0 && barred(this, p, x0 + (x - x0) * f, z0 + (z - z0) * f)) f -= .1;
      f = Math.max(0, f - .05); x = x0 + (x - x0) * f; z = z0 + (z - z0) * f;
    }
    if (p.hall) { if (x < HALL_X) { if (reason === 'ability') ({ x, z } = within(p, x, z)); else leftHall(this, p); } else if (reason === 'ability') ({ x, z } = within(p, x, z)); }
    p.x = x; p.z = z; p.y = this.groundY(x, z); p.hx = NaN;
    p.budget = this.maxSpeed(p) * 1.2; p.budgetT = this.t; p.corrGrace = this.t + 600;
    this.grid.move(p); this.pgrid.move(p);
    this.ev({ type: 'teleport', id: p.id, x: q2(p.x), y: q2(p.y), z: q2(p.z), ry: q2(p.ry), reason, ...extra }, p.x, p.z);
    if (p.k === 'p') updatePvpZone(this, p);
    if (p.pets) for (const pet of p.pets) if (this.ents.has(pet.id)) { pet.x = x + 1.5; pet.z = z; pet.y = p.y; this.grid.move(pet); }
    p.youDirty = true;
  }

  /** `shrine`: a stuck hero who could try again at once (rescue.js) would rather go back. */
  respawn(p, stuck = false, shrine = false) {
    let best = null, bd = Infinity;
    for (const id of p.discovered) {
      const s = this.sanctuaries[OATH_BY_ID[id].index - 1];
      const d = (s.center[0] - p.x) ** 2 + (s.center[1] - p.z) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    best = best ?? this.sanctuaries[OATH_BY_ID[p.oath].index - 1];
    const again = stuck ? null : tryAgain(this, p), retry = shrine ? null : again;
    const camp = stuck || (shrine && (again || p.hall)) ? null : hallWake(p) ?? retry?.wake ?? first('respawnAt', this, p, Math.hypot(best.center[0] - p.x, best.center[1] - p.z));
    if (!p.alive) {
      p.alive = true; p.hp = Math.round(p.mhp * (again ? 1 : 0.6)); p.mp = Math.round(p.mmp * (again ? 1 : 0.6)); p.anim = 'idle';
      clearStatuses(p); applyStatus(this, p, 'invuln', 3, 1, p); p.invuln = true; p.invulnUntil = this.t + 3000;
    }
    p.casting = null;
    // Whoever fell to the wilds, or is stuck on one fight, with an empty belt is handed one draught, so that one fall does not make the next.
    if (!stuck && !p.bot && (p.fellTo === 'road' || again) && !p.inventory.some((i) => i.key === 'potion')) addItem(p, makeConsumable(this.rng, 'potion', 1));
    p.fellTo = null;
    const back = stuck || p.hall || (shrine && again) ? null : roadsideOf(p.fellAt); p.fellAt = null;
    if (back) return this.place(p, back.x, back.z, 'respawn');
    if (camp) return this.place(p, camp.x, camp.z, 'respawn');
    this.place(p, best.spawn.x + (this.rng() - 0.5) * 8, best.spawn.z + (this.rng() - 0.5) * 6, stuck ? 'stuck' : 'respawn');
  }

  /** `want` (optional): 'weapon2' stows a weapon for {t:'swap'}; 'offhand' or 'weapon' moves a shield between hands. */
  equip(p, itemId, want) {
    const i = p.inventory.findIndex((it) => it.id === itemId);
    if (i < 0) return;
    const it = p.inventory[i];
    if (it.kind !== 'gear') return;
    if (it.lvl > p.lvl + 2) return this.sysTo(p, `Requires level ${it.lvl - 2}.`);
    const slot = equipSlot(it, want);
    p.inventory.splice(i, 1);
    const prev = p.equipment[slot];
    p.equipment[slot] = it;
    if (prev) p.inventory.push(prev);
    computeStats(p);
    p.youDirty = true; p.saveDirty = true;
  }

  unequip(p, slot) {
    const it = p.equipment[slot];
    if (!it || p.inventory.length >= 40) return;
    delete p.equipment[slot];
    p.inventory.push(it);
    computeStats(p);
    p.youDirty = true; p.saveDirty = true;
  }

  useItem(p, itemId) {
    const it = p.inventory.find((x) => x.id === itemId);
    if (!it || it.kind !== 'consumable' || !p.alive) return;
    if (this.t < p.potionCd) return this.fail(p, -1, 'cooldown');
    const c = CONSUMABLES[it.key];
    p.potionCd = this.t + c.cd * 1000;
    if (c.heal) heal(this, p, p, p.mhp * c.heal);
    if (c.mana) p.mp = Math.min(p.mmp, p.mp + p.mmp * c.mana);
    if (--it.qty <= 0) p.inventory.splice(p.inventory.indexOf(it), 1);
    this.ev({ type: 'cast', src: p.id, ability: `item/${it.key}`, slot: -1, aim: { x: q2(p.x), y: q2(p.y), z: q2(p.z) }, dir: { x: 0, z: 1 }, castTime: 0 }, p.x, p.z);
    p.youDirty = true; p.saveDirty = true;
  }

  // ---------- combat hooks used by combat.js / mobs.js ----------
  duelDefeat(loser, winner) { duelDefeat(this, loser, winner); }

  onMobDamaged(m, src) {
    if (m.k !== 'm' || m.own || !m.alive) return;
    if (m.state === 'idle' || m.state === 'return') engage(this, m, src);
  }

  pushEnt(e, dx, dz) {
    [dx, dz] = moved(dx, dz); // no one event moves a body further than the shared ceiling
    e.x += dx; e.z += dz; e.y = this.groundY(e.x, e.z);
    this.grid.move(e);
  }

  spawnPet(owner, ab, dir) { return spawnPet(this, owner, ab, dir); }

  despawnMob(m) {
    m.alive = false; m.respawnAt = 0;
    this.grid.remove(m); this.ents.delete(m.id); this.statused.delete(m);
    const i = this.mobs.indexOf(m); if (i >= 0) this.mobs.splice(i, 1);
  }

  resolveStorySite(oath, kind) {
    if (this.sharedStory) return; // one player's progress never closes a road for the others
    const site = this.storyEncounters.find((entry) => entry.oath === oath && entry.storyEncounter === kind);
    if (!site || site.resolved) return;
    site.resolved = true;
    for (const mob of site.mobs) {
      mob.respawnAt = 0;
      mob.respawnMs = 0;
      // A killed defender still plays its death animation. Already rearmed defenders leave the site.
      if (mob.alive) this.despawnMob(mob);
    }
  }

  respawnMob(m) {
    if (m.camp) m.camp.cleared = false;
    const h = m.home;
    m.x = h.x; m.z = h.z; m.y = this.groundY(h.x, h.z);
    m.alive = true; m.hp = m.mhp; m.state = 'idle'; m.anim = 'idle'; m.tgt = null; m.phase = 0; m.pow = 1; m.invuln = false;
    m.respawnAt = 0; m.threat.clear(); m.credit.clear(); m.casting = null;
    clearStatuses(m);
    this.ents.set(m.id, m);
    this.grid.insert(m);
  }

  kill(dst, src, what = '') {
    if (!dst.alive) return;
    dst.alive = false; dst.hp = 0; dst.anim = 'dead'; dst.casting = null;
    clearStatuses(dst);
    const credit = src && src.own ? this.ents.get(src.own) : src;
    if (dst.k === 'p') {
      const last = dst.storyFightUntil > this.t && [...dst.quests.values()].some((q) => q.encounter === 'return-7');
      if (last) dst.finaleFalls = (dst.finaleFalls ?? 0) + 1;
      dst.fellAt = last ? this.storyEncounters.find((s) => s.storyEncounter === 'return-7' && Math.hypot(s.x - dst.x, s.z - dst.z) < 160) ?? null : null;
    }
    const again = dst.k === 'p' ? fell(this, dst, credit) : null; // rescue: a hero stuck on this fight wakes beside it, whole
    const wake = dst.k === 'p' ? hallWake(dst) ?? roadsideOf(dst.fellAt) ?? again?.wake : null;
    this.ev({ type: 'death', id: dst.id, killer: credit?.id ?? src?.id ?? null, ...(dst.k === 'p' && { by: src?.name || what }), ...(wake && { wake: [q2(wake.x), q2(wake.z)], ...(again && { again: true }), ...(dst.hall && { hall: true }) }) }, dst.x, dst.z);
    if (dst.k === 'm' && dst.rift) onRiftMobKilled(this, dst);
    // Oath Mastery 'Weave Hunger': the killing player heals a share of maximum health
    if (dst.k === 'm' && !dst.own && credit?.k === 'p' && credit.alive && credit.mastery) {
      const kh = masteryBonuses(credit.mastery).killHeal;
      if (kh > 0) heal(this, credit, credit, credit.mhp * kh);
    }
    if (dst.k === 'p') {
      this.stats.deaths++;
      const inMatch = this.warFell(dst, credit);
      if (!inMatch && isPvp(credit, dst)) onPvpKill(this, credit, dst); // honor + kill credit; no item loss, normal shrine respawn
      dst.deadAt = this.t; dst.tgt = null; dst.fellTo = isPvp(credit, dst) ? 'player' : 'road';
      for (const pet of dst.pets ?? []) if (this.ents.has(pet.id)) this.despawnMob(pet);
      if (!dst.bot) this.sysTo(dst, `You were slain${src?.name || what ? ` by ${src?.name || what}` : ''}. ${inMatch ? 'You rise with the next wave.' : dst.hall ? 'You will wake at the last place of rest.' : wake ? (again ? 'You will wake at the edge of the fight.' : 'You will wake on the road nearby.') : 'Respawn at your nearest attuned shrine.'}`);
      dst.youDirty = true;
      return;
    }
    // mob death
    this.stats.kills++;
    dst.onDeath?.(this, dst, src); // creature-sim: volatile bursts, boss 'down' beat (mobs.js)
    if (dst.role === 'boss') for (const add of [...this.mobs]) if (add.encounterOwner === dst.id) this.despawnMob(add);
    dst.state = 'dead'; dst.tgt = null;
    if (dst.own) { this.despawnMob(dst); return; }
    const contributors = [];
    for (const [pid] of dst.credit) {
      const p = this.players.get(pid);
      if (p && (p.x - dst.x) ** 2 + (p.z - dst.z) ** 2 < 110 * 110) contributors.push(p);
    }
    if (credit && credit.k === 'p' && !contributors.includes(credit)) contributors.push(credit);
    const recipients = rewardRecipients(this, contributors, dst).filter(p => !dst.scope || inScope(dst.scope, p)); // + party members in range share XP, loot rolls and quest credit
    const n = recipients.length;
    const xpMul = { common: 1, veteran: 1.8, elite: 4, boss: 30 }[dst.role] ?? 1;
    const baseXp = (18 + 9 * dst.lvl) * xpMul * (dst.temp ? 0.5 : 1);
    for (const p of recipients) {
      const diff = dst.lvl - p.lvl;
      const f = diff < -7 ? 0.05 : clamp(1 + 0.1 * diff, 0.2, 1.5);
      this.giveXp(p, (baseXp * wildXp(p.lvl) * f * (1 + 0.2 * (n - 1))) / n);
      const loot = rollLoot(this.rng, dst, p);
      p.gold += loot.gold;
      const got = loot.items.filter((it) => {
        if (addItem(p, it) || (makeRoom(this, p) && addItem(p, it))) return true;
        const paid = payFor(p, it); loot.gold += paid;
        if (!p.bot) this.sysTo(p, `No room for ${it.name}: ${paid} gold instead.`);
        return false;
      });
      this.evTo(p, { type: 'loot', id: p.id, src: dst.id, gold: loot.gold, items: got.map((i) => ({ id: i.id, name: i.name, rarity: i.rarity, qty: i.qty })) });
      if (dst.role === 'boss' && !p.bot) this.system(`${p.name} helped defeat ${dst.name}!`, dst.x, dst.z, 600, dst.scope);
      onKill(this, p, dst);
      if (!p.bot) each('kill', this, p, dst);
      p.youDirty = true; p.saveDirty = true;
    }
    // One reward per complete camp cycle. Any respawn re-arms the objective.
    const camp = dst.camp;
    if (camp && !camp.storyEncounter && !camp.cleared && camp.mobs.every((m) => !m.alive)) {
      camp.cleared = true;
      for (const p of recipients) {
        if (!p.alive || p.lvl > camp.level + 7) continue;
        const gold = 8 + camp.level * 2;
        p.gold += gold;
        this.giveXp(p, wildXp(p.lvl) * (24 + camp.level * 12) / Math.max(1, recipients.length));
        this.evTo(p, { type: 'loot', id: p.id, gold, items: [] });
        this.sysTo(p, `Camp secured! +${gold} gold. The road is safe until its defenders return.`);
        p.youDirty = true; p.saveDirty = true;
      }
    }
    dst.threat.clear(); dst.credit.clear();
    if (dst.respawnMs > 0) dst.respawnAt = this.t + dst.respawnMs * (0.85 + this.rng() * 0.3);
    dst.corpseUntil = this.t + 6000;
    this.corpses.push(dst);
  }

  // ---------- snapshots (delta encoded per client) ----------
  prep(e, ph) {
    if (!e._ph) e._ph = [null, null, null, null];
    const pl = e.k === 'p';
    let st = e._ph[ph];
    if (!st) st = e._ph[ph] = { stamp: -1, ver: 0, x: 0, y: 0, z: 0, ry: 0, anim: '', hp: 0, mhp: 0, lvl: 0, tgt: null, fx: -1, diff: null, full: null, fullVer: -1, dyn: null, dynVer: -1 };
    if (st.stamp === this.tickN) return st;
    st.stamp = this.tickN;
    const x = q2(e.x), y = q2(e.y), z = q2(e.z), ry = q2(e.ry), hp = Math.ceil(e.hp), tgt = e.tgt ?? null;
    if (st.ver === 0) {
      st.x = x; st.y = y; st.z = z; st.ry = ry; st.anim = e.anim; st.hp = hp; st.mhp = e.mhp; st.lvl = e.lvl; st.tgt = tgt; st.fx = e.fxVer; st.air = e.air; st.ver = 1;
      if (pl) { st.pvp = e.pvpEff; st.party = e.party; st.duel = e.duel; st.mv = motionTag(e); st.gear = e.gearSig; st.mw = warTag(e); }
      return st;
    }
    let d = null;
    if (st.x !== x) { (d ??= { id: e.id }).x = x; st.x = x; }
    if (st.y !== y) { (d ??= { id: e.id }).y = y; st.y = y; }
    if (st.z !== z) { (d ??= { id: e.id }).z = z; st.z = z; }
    if (st.ry !== ry) { (d ??= { id: e.id }).ry = ry; st.ry = ry; }
    if (st.anim !== e.anim) { (d ??= { id: e.id }).anim = e.anim; st.anim = e.anim; }
    if (st.hp !== hp) { (d ??= { id: e.id }).hp = hp; st.hp = hp; }
    if (st.mhp !== e.mhp) { (d ??= { id: e.id }).mhp = e.mhp; st.mhp = e.mhp; }
    if (st.lvl !== e.lvl) { (d ??= { id: e.id }).lvl = e.lvl; st.lvl = e.lvl; }
    if (st.tgt !== tgt) { (d ??= { id: e.id }).tgt = tgt; st.tgt = tgt; }
    if (st.fx !== e.fxVer) { (d ??= { id: e.id }).fx = e.st.map((s) => s.id); st.fx = e.fxVer; }
    if (st.air !== e.air) { (d ??= { id: e.id }).air = !!e.air; st.air = e.air; } // creature-sim: aloft, out of a blade's reach
    if (pl) {
      if (st.mw !== warTag(e)) { (d ??= { id: e.id }).mw = st.mw = warTag(e); }
      if (st.pvp !== e.pvpEff) { (d ??= { id: e.id }).pvp = e.pvpEff; st.pvp = e.pvpEff; }
      if (st.party !== e.party) { (d ??= { id: e.id }).party = e.party; st.party = e.party; }
      if (st.duel !== e.duel) { (d ??= { id: e.id }).duel = e.duel; st.duel = e.duel; }
      const mv = motionTag(e); if (st.mv !== mv) { (d ??= { id: e.id }).mv = mv; d.mt = e.mount ?? null; st.mv = mv; } // motion
      if (st.gear !== e.gearSig) { (d ??= { id: e.id }).gear = e.gear; st.gear = e.gearSig; } // arsenal-sim: gear others can see
    }
    if (d) { st.ver++; st.diff = d; }
    return st;
  }

  fullState(e, st) {
    if (st.fullVer === st.ver) return st.full;
    const f = { id: e.id, k: e.k, name: e.name, model: e.model, lvl: e.lvl, x: st.x, y: st.y, z: st.z, ry: st.ry, anim: st.anim, hp: st.hp, mhp: st.mhp, tgt: st.tgt, fx: e.st.map((s) => s.id) };
    if (e.oath) f.oath = e.oath;
    if (e.cls) f.cls = e.cls;
    if (e.k !== 'p') f.role = e.role;
    if (e.element && e.k === 'm') f.el = e.element;
    if (e.own) f.own = e.own;
    if (e.pub) Object.assign(f, e.pub);
    if (e.air) f.air = true; // creature-sim
    if (e.def?.scale || e.worldBoss) f.scale = (e.def?.scale ?? 1) * (e.worldBoss ? 1.6 : 1);
    if (e.k === 'p') { if (st.pvp) f.pvp = st.pvp; if (st.party) f.party = st.party; if (st.duel) f.duel = st.duel; if (st.mw) f.mw = st.mw; if (st.mv) { f.mv = st.mv; if (e.mount) f.mt = e.mount; } if (e.gear) f.gear = e.gear; }
    st.full = f; st.fullVer = st.ver;
    return f;
  }

  dynState(e, st) {
    if (st.dynVer === st.ver) return st.dyn;
    st.dyn = { id: e.id, x: st.x, y: st.y, z: st.z, ry: st.ry, anim: st.anim, hp: st.hp, mhp: st.mhp, lvl: st.lvl, tgt: st.tgt, fx: e.st.map((s) => s.id) };
    if (e.air != null) st.dyn.air = !!e.air; // creature-sim
    if (e.k === 'p') { st.dyn.pvp = st.pvp ?? 0; st.dyn.party = st.party ?? null; st.dyn.duel = st.duel ?? null; st.dyn.mw = st.mw ?? ''; st.dyn.mv = st.mv ?? ''; st.dyn.mt = e.mount ?? null; if (e.gear) st.dyn.gear = e.gear; }
    st.dynVer = st.ver;
    return st.dyn;
  }

  snapshotFor(p) {
    const mark = ++this.markN;
    const ph = p.phase;
    const ents = [];
    const px = p.x, pz = p.z;
    const known = p.known; // Map<entity object, version last sent to this client>
    const knownBefore = known.size;
    let seen = 0;
    // inlined grid walk (hot path: ~150 players per tick x ~200 entities each)
    const g = this.grid, inv = g.inv, cells = g.cells, R = INTEREST_RADIUS;
    const x0 = Math.floor((px - R) * inv), x1 = Math.floor((px + R) * inv);
    const z0 = Math.floor((pz - R) * inv), z1 = Math.floor((pz + R) * inv);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = cells.get(((cx + 2048) << 12) | (cz + 2048));
        if (arr === undefined) continue;
        for (let i = 0, n = arr.length; i < n; i++) {
          const e = arr[i];
          const dx = e.x - px, dz = e.z - pz;
          if (dx * dx + dz * dz > R2 || (e.scope !== undefined && !inScope(e.scope, p))) continue;
          e._mark = mark;
          const st = this.prep(e, ph);
          const kv = known.get(e);
          if (kv === undefined) { ents.push(this.fullState(e, st)); known.set(e, st.ver); continue; }
          seen++;
          if (kv !== st.ver) { ents.push(kv === st.ver - 1 ? st.diff : this.dynState(e, st)); known.set(e, st.ver); }
        }
      }
    }
    let gone = EMPTY;
    if (seen !== knownBefore) {
      for (const e of known.keys()) {
        if (e._mark !== mark) { if (gone === EMPTY) gone = []; gone.push(e.id); known.delete(e); }
      }
    }
    return { t: 'snap', time: this.serverTime(), timeOfDay: this.timeOfDay(), ents, gone };
  }

  // ---------- main loop ----------
  tick(dt = 1 / TICK_HZ) {
    const t0 = now();
    const dtMs = dt * 1000;
    this.t += dtMs;
    this.tickN++;

    processDelayed(this);
    tickStatuses(this);

    const regenTick = this.tickN % TICK_HZ;
    for (const p of this.players.values()) {
      if (p.invuln && this.t >= p.invulnUntil) p.invuln = false;
      if (p.alive) this.tickLava(p, dtMs);
      if (p.alive) {
        if (p.casting && this.t >= p.casting.until) this.finishCast(p);
        if (p.casting && isStunned(p)) this.interrupt(p, 'stunned');
        if ((p.idn % TICK_HZ) === regenTick) {
          const ooc = p.combatUntil <= this.t;
          const hpR = p.mhp * (ooc ? 0.05 : 0.006), mpR = p.mmp * (ooc ? 0.06 : 0.02);
          if (p.hp < p.mhp) { p.hp = Math.min(p.mhp, p.hp + hpR); }
          if (p.mp < p.mmp) { p.mp = Math.min(p.mmp, p.mp + mpR); p.youDirty = true; }
          // shrine discovery
          for (const s of this.sanctuaries) {
            if (!p.discovered.has(s.oathId) && (s.shrine.x - p.x) ** 2 + (s.shrine.z - p.z) ** 2 < SHRINE_DISCOVER_RADIUS ** 2) this.discover(p, s.oathId);
          }
        }
        if (p.bot) thinkBot(this, p, dt);
      } else if (p.bot) thinkBot(this, p, dt);
      else if (this.t - p.deadAt > 60000 && !waveHeld(this, p)) this.respawn(p);
    }

    for (let i = 0; i < this.mobs.length; i++) thinkMob(this, this.mobs[i], dt);
    // corpses vanish from interest after a few seconds (clients get them in `gone`)
    if (this.corpses.length) {
      for (let i = this.corpses.length - 1; i >= 0; i--) {
        const m = this.corpses[i];
        if (m.alive) { this.corpses.splice(i, 1); continue; }
        if (this.t >= m.corpseUntil) {
          this.corpses.splice(i, 1);
          if (m.respawnMs > 0 && !m.temp) { this.grid.remove(m); this.ents.delete(m.id); this.statused.delete(m); }
          else this.despawnMob(m);
        }
      }
    }

    tickEvents(this);
    tickRifts(this);
    tickSocial(this);
    tickEncounters(this);
    each('tick', this, dt);
    if (this.t >= this.nextBotCheck) this.balanceBots();

    // snapshots: players are split into phases so each gets SNAP_HZ while load is spread over ticks
    const phase = this.tickN % SNAP_EVERY;
    for (const p of this.players.values()) {
      if (p.bot) continue;
      if (p.phase === phase) this.out.push({ to: p.id, msg: this.snapshotFor(p) });
      if (p.youDirty && this.t - p.youAt >= 250) { p.youDirty = false; p.youAt = this.t; this.out.push({ to: p.id, msg: { t: 'you', you: this.youState(p, true) } }); }
    }
    this.flushEvents();

    // periodic saves, spread over a 60 s window (each player saves on its own tick slot)
    const slot = this.tickN % (TICK_HZ * 60);
    for (const p of this.players.values()) if (p.saveDirty && !p.bot && (p.checkpoint || (p.idn % (TICK_HZ * 60)) === slot)) {
      this.persist(p);
      p.checkpoint = false;
    }

    const out = this.out;
    this.out = [];
    this.tickTimes.push(now() - t0);
    return out;
  }

  balanceBots() {
    this.nextBotCheck = this.t + 2000;
    const humans = [];
    let bots = 0;
    for (const p of this.players.values()) { if (!p.bot) humans.push(p); else if (!p.match) bots++; } // adventurers called to a match are its own
    const want = Math.max(0, this.botTarget - humans.length);
    if (bots < want) {
      const n = Math.min(want - bots, bots < 6 ? 6 : 2);
      for (let i = 0; i < n; i++) {
        const near = humans.length ? this.rng.pick(humans) : null;
        spawnBot(this, near ? this.regionOf(near.x, near.z) : null);
      }
    } else if (bots > want) {
      for (const p of this.players.values()) if (p.bot && !p.match && p.combatUntil < this.t) { this.removePlayer(p.id); break; }
    }
  }

  statsSnapshot() {
    let bots = 0, humans = 0, mobsAlive = 0, awake = 0;
    for (const p of this.players.values()) p.bot ? bots++ : humans++;
    for (const m of this.mobs) { if (m.alive && !m.own) { mobsAlive++; if (m.awake || m.state !== 'idle') awake++; } }
    return {
      players: humans, bots, mobs: mobsAlive, mobsAwake: awake, mobsTotal: this.mobs.length, npcs: this.npcs.length, entities: this.ents.size,
      tick: this.tickN, simTime: Math.round(this.t),
      tickMs: { p50: +this.tickTimes.pct(0.5).toFixed(3), p99: +this.tickTimes.pct(0.99).toFixed(3), max: +this.tickTimes.max().toFixed(3), avg: +this.tickTimes.avg().toFixed(3) },
      events: activeEvents(this), counters: { ...this.stats },
    };
  }
}

/** Whoever falls to the story's last fight wakes on the road in front of it, out of its sight, not a realm's walk away. */
function roadsideOf(site) {
  const o = site?.approach?.origin; if (!o) return null;
  const d = Math.hypot(o.x - site.x, o.z - site.z); if (d < 1) return null;
  const k = Math.min(1, 62 / d);
  return { x: site.x + (o.x - site.x) * k, z: site.z + (o.z - site.z) * k };
}

export function createSim(opts = {}) {
  const S = new Sim(opts);
  return {
    addPlayer: (id, hello, saved) => S.addPlayer(id, hello, saved),
    removePlayer: (id) => S.removePlayer(id),
    disconnected: (id) => { const p = S.players.get(id); if (p) onDisconnect(S, p); },
    resume: (id) => S.resume(id),
    hasPlayer: (id) => S.players.has(id),
    handle: (id, msg) => S.handle(id, msg),
    tick: (dt) => S.tick(dt),
    stats: () => S.statsSnapshot(),
    serialize: (id) => { const p = S.players.get(id); return p ? S.serialize(p) : null; },
    saveAll: () => { for (const p of S.players.values()) S.persist(p); },
    setBots: (n) => { S.botTarget = Math.max(0, n | 0); S.nextBotCheck = 0; },
    startEvent: (kind, region) => startEvent(S, kind, region),
    bonds: () => partyBonds(S),
    wars: () => warLedger(S),
    halls: () => hallsOf(S),
    timeOfDay: () => S.timeOfDay(),
    regional: () => packYards(S),
    lands: () => landsOf(S),
    serverTime: () => S.serverTime(),
    _S: S, // internals for tests / debugging
  };
}

export { TICK_HZ, SNAP_HZ, INTEREST_RADIUS };
export { dealDamage, hasStatus, OATHS };
