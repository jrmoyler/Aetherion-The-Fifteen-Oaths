// Offline only. Re-evaluate every source recipe independently at catalog build.
// Equal gameplay inputs get equal treatment irrespective of ID or palette.
import { actionOf, eteruSettings } from '../presets/eteru/gameplay.js';
import { BUDGETS } from '../packs/sandbox/src/combat/balance/budgets.js';
import { castTouches } from '../packs/sandbox/src/combat/duel/DuelReferee.js';
import { Ability } from '../packs/sandbox/src/abilities/Ability.js';
import { DEFAULT_SETTINGS } from '../packs/sandbox/src/config/settings.js';
import { ELEMENT_IDS } from '../packs/sandbox/src/combat/ucsm/ontology.js';
import { resolvePair } from '../packs/sandbox/src/combat/ucsm/reactions.js';

const round = n => Math.round(100 * n) / 100;
const unit = n => Math.min(1, Math.max(0, n));
const reactionWeight = Object.fromEntries(ELEMENT_IDS.map(element => {
  // Price follow-up opportunities, especially reactions with direct damage.
  const pairs = ELEMENT_IDS.map(next => resolvePair(element, next));
  return [element, 1 + pairs.reduce((n, pair) => n + (pair.effect?.kill ? 2 : pair.effect ? 1 : 0), 0) / 120];
}));

// Three ranges × five aim errors × five lateral velocities. Advance the real
// native front once per frame for all 25 paths. A second grid uses different
// distances, velocities, reaction times and a different frame rate for review.
export function measureContact(row, validation = false) {
  const { hit, bodyRadius } = DEFAULT_SETTINGS.dummies;
  const dt = 1 / (validation ? 30 : 60);
  const config = eteruSettings(row);
  const speeds = validation ? [-5.5, -2.5, 0, 2.5, 5.5] : [-6, -3, 0, 3, 6];
  const errors = validation ? [-1.65, -0.85, 0, 0.85, 1.65] : [-1.8, -0.9, 0, 0.9, 1.8];
  const response = validation ? 0.10 : 0.14;
  let contacts = 0;
  for (const fraction of validation ? [0.4, 0.65, 0.95] : [0.3, 0.6, 0.9]) {
    const length = fraction * config.range;
    const cast = {
      shape: row.cast, origin: { x:0, z:0 }, front: { x:0, z:0 }, u:0,
      lineRadius: hit.radius, zoneRadius: (config.zoneRadius ?? 0) * hit.zoneScale
    };
    const flight = {
      config, length, front: 0, age: 0, u: 0, position: cast.front,
      pointAt(u, point) { point.z = u * length; }
    };
    const paths = errors.flatMap(offset => speeds.map(speed => ({ offset, speed, touched:false })));
    const body = { x:0, z:length, r:bodyRadius };
    let impactTime = 0;
    // EteruAbility closes the native hit window 0.16 s after landing.
    while (flight.u < 1 || impactTime + dt <= 0.16) {
      flight.age += dt;
      if (flight.u < 1) Ability.prototype.advance.call(flight, dt);
      else impactTime += dt;
      cast.u = flight.u;
      for (const path of paths) {
        if (path.touched) continue;
        body.x = path.offset + path.speed * Math.max(0, flight.age - response);
        if (castTouches(cast, body)) {
          contacts++;
          path.touched = true;
        }
      }
    }
  }
  return contacts;
}

// Eteru provides energy, size and timing for every preset, plus specific
// contact or volley data when authored. One volley pays one bounded hit.
function weight(row, effect) {
  const impacts = effect.contacts ?? [];
  const impact = impacts.length ? Math.max(...impacts.map(c => c.power)) : effect.energy;
  const volley = effect.damagePerHit ? unit(effect.damagePerHit + Math.log2(effect.count) / 8) : unit(impact - 0.4);
  const scale = { small: 0, medium: 0.5, epic: 1 }[row.scale];
  return unit(0.25 * scale + 0.20 * (effect.energy - 0.5) + 0.15 * unit((effect.size - 0.55) / 0.7)
    + 0.25 * unit(effect.duration / 7) + 0.15 * volley);
}

export function attackValue(row, contacts) {
  // Equal shares for stationary and moving engagements. A larger field,
  // greater reach and more natural reaction partners cost extra recovery.
  const area = row.zoneRadius ? 1 + 0.07 * (row.zoneRadius - 2.2) : 1;
  const reach = 1 + (row.range - 18) / 100;
  return (0.5 + 0.5 * contacts / 75) * area * reach * reactionWeight[row.element];
}

export function tune(row, effect) {
  const w = weight(row, effect);
  const field = reactionWeight[row.element] * (1 + 0.12 * ((row.zoneRadius ?? 2) - 3));
  const active = eteruSettings(row).lifetime;
  const travel = {};
  if (row.cast !== 'self') {
    // Make the front reach its target at the recipe's first authored impact.
    // Bound the windup so even a long cinematic can respond in a duel.
    const zone = row.cast === 'zone';
    if (zone && effect.contacts?.length) travel.contact = Math.min(...effect.contacts.map(c => c.at));
    const lead = zone ? travel.contact ?? 0.16 : 0.46;
    const duration = effect.duration * lead;
    const seconds = (zone ? 0.16 : 0.24) + 0.26 * w + duration / (1 + duration / (zone ? 0.98 : 1.35));
    travel.speed = round(Math.max(8, row.range / seconds));
  }
  const set = (power, seconds, floor) => ({ ...travel, power: round(power), cooldown: round(Math.max(floor, seconds)) });
  const defense = BUDGETS.defense.minCooldown;
  const support = BUDGETS.support.minCooldown;
  switch (actionOf(row)) {
    case 'line':
    case 'zone': {
      const band = BUDGETS[row.ultimate ? 'ultimate' : row.cast === 'line' ? 'strike' : 'zone'];
      const contacts = measureContact({ ...row, ...travel });
      const difficulty = 1 - contacts / 75;
      const strength = unit(0.12 + 0.72 * w + 0.35 * difficulty);
      // Even the 90 HP apprentice must survive a single clean direct hit.
      const cap = row.ultimate ? 86 : band.stationaryMax;
      const value = attackValue(row, contacts);
      const rate = row.ultimate ? 9 : 10;
      // Slow line finishers can otherwise lose too much to the 8 s floor.
      const floor = Math.min(cap, Math.max(band.floor, 0.94 * rate * band.minCooldown / value));
      const hp = Math.round((floor + (cap - floor) * strength) * 10) / 10;
      return set(hp, hp * value / rate, band.minCooldown);
    }
    case 'terrain':
    case 'debuff': {
      const status = row.role === 'debuff';
      const seconds = round(1.4 + 1.7 * w + 0.23 * Math.min(6, active) + (status ? 0.75 : 0));
      return set(seconds, seconds * field / (status ? 0.88 : 1.12), status ? BUDGETS.conditional.minCooldown : 1.5);
    }
    case 'ward':
    case 'sanctuary': {
      const sanctuary = actionOf(row) === 'sanctuary';
      const shield = round((0.32 + w * 0.54) * (sanctuary ? 0.65 : 1));
      return set(shield, shield * 7 + (sanctuary ? 1.4 * field : 0), defense);
    }
    case 'heal': {
      const heal = round(row.ultimate ? 1.1 : 0.26 + 0.48 * w);
      return set(heal, heal * 9, row.ultimate ? BUDGETS.ultimate.minCooldown : support);
    }
    case 'focus': {
      const refund = round(0.38 + 0.40 * w);
      return set(refund, refund * 6, support);
    }
    case 'dash':
    case 'haste':
    case 'empower': {
      const reach = actionOf(row) === 'empower';
      const boost = round((reach ? 0.22 : 0.37) + w * 0.1 - 0.02 * Math.min(7, active));
      const dash = actionOf(row) === 'dash' ? 1.4 : 0;
      return set(boost, dash + Math.max(active + 0.4, active * boost / (reach ? 0.14 : 0.23)), reach ? support : 1.5);
    }
    default: throw new Error('Missing tuning for ' + row.uid);
  }
}
