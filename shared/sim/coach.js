// Riding the public cars, boats and lifts (shared/coaches.js). A hero pays at the gate and is carried; the simulation moves the rider, so the
// speed rule never has to look away. Anyone may step off at any moment, a technique or a mount lets go of the rail, and a purse
// too thin for the fare rides free: no road is closed to the poor, and walking the same road is always as good.
import { COACH_NAME, LINES, coachAt, endName } from '../coaches.js';
import { waterLevelAt } from '../terrain.js';
import { allow } from './wilds.js';
import { dismount } from './motion.js';

export const id = 'coach';
const at = {}, where = (S, line) => coachAt(line, S.serverTime(), S.trade?.closed, at);
export function join(S, p) { p.coach = { on: null }; } // a ride is not kept: who leaves the world on the way wakes where they were
/** Down on the road beside it, on the side a cart is not; at a landing on dry ground; on the way, into the water or down the rescue line. */
function off(S, p, line, c) {
  p.coach.on = null; p.youDirty = true; p.hov = 0; const end = !line.ends ? null : c.m < 1 ? line.land[0] : c.m > line.run - 1 ? line.land[1] : null;
  if (end) S.place(p, end[0], end[1], 'coach'); else S.place(p, c.x + c.uz * 4.2, c.z - c.ux * 4.2, 'coach');
  if (line.ends && !line.boat && !end) S.sysTo(p, 'They let you down on the rescue line.');
}
const carry = (S, p, line, c) => { p.x = c.x; p.z = c.z; S.sampleFloor(p, p.x, p.z); p.y = c.y ?? p.h + line.floor; p.hov = c.y == null ? 0 : Math.max(0, p.y - Math.max(p.h, waterLevelAt(p.x, p.z)) - 1); p.anim = 'idle'; p.budget = 0; p.budgetT = S.t; S.grid.move(p); S.pgrid.move(p); };

export function interact(S, p, eid) {
  const m = /^coach-(\d{1,2})$/.exec(eid), line = m && LINES[Number(m[1])]; if (!line) return false;
  if (!allow(S, p) || !p.alive || !p.coach) return true;
  const c = where(S, line), on = p.coach.on;
  if (on) { if (on.line === line.n) off(S, p, line, c); return true; }
  if (Math.hypot(c.x - p.x, c.z - p.z) > line.reach + 1) return S.sysTo(p, 'It has gone. It will be back.'), true;
  if (c.shut) return S.sysTo(p, `The ${line.name} is broken. The car waits here until it is mended.`), true;
  if (c.moving) return S.sysTo(p, 'It stops for nobody on the way.'), true;
  if (p.combatUntil > S.t) return S.sysTo(p, 'Not with a fight at your heels.'), true;
  if (p.trade || p.hall) return true;
  dismount(S, p, 'coach');
  const fare = p.gold >= line.fare ? line.fare : 0; p.gold -= fare; p.saveDirty = p.youDirty = true;
  p.coach.on = { line: line.n, leg: c.leg, x: c.x, z: c.z }; S.place(p, c.x, c.z, 'coach'); carry(S, p, line, c);
  S.sysTo(p, `${fare ? `${fare} gold` : 'No fare for a thin purse'}. The ${COACH_NAME[line.kind]} leaves for ${endName(line, c.back)} in ${Math.max(1, Math.round(c.wait / 1000))} seconds.`); return true;
}
export function tick(S) {
  for (const p of S.players.values()) {
    const on = p.coach?.on; if (!on) continue;
    const line = LINES[on.line], c = where(S, line);
    // Something else took them: a fall, a mount, a door, a gate.
    if (!p.alive || p.mount || p.hall || Math.hypot(p.x - on.x, p.z - on.z) > 1) { p.coach.on = null; p.youDirty = true; continue; }
    if (c.leg !== on.leg) { off(S, p, line, c); S.sysTo(p, 'Here we are. Mind the step.'); continue; } // the clock turned over at the far gate
    carry(S, p, line, c); on.x = c.x; on.z = c.z;
  }
}
/** A technique wants both hands. */
export function cast(S, p) { const on = p.coach?.on; if (on) off(S, p, LINES[on.line], where(S, LINES[on.line])); }
export const sig = (p) => (p.coach ? `${p.coach.on?.line ?? '-'}` : '');
export const view = (p) => (p.coach ? { line: p.coach.on?.line ?? null } : null);
/** Offline only: /ride n stands you where line n is, or comes in next. */
export function command(S, p, cmd, rest) {
  const line = cmd === 'ride' && /^\d{1,2}$/.test(rest) && LINES[Number(rest)]; if (!line) return false;
  const c = where(S, line), far = c.moving ? !c.back : c.back, end = line.ends ? line.land[far ? 1 : 0] : [line.x + line.ux * (far ? line.run : 0) + line.uz * 2, line.z + line.uz * (far ? line.run : 0) - line.ux * 2];
  S.place(p, end[0], end[1], 'coach'); S.sysTo(p, `${line.name}: ${c.moving ? `in ${Math.round(c.left / 1000)} s` : 'here'}.`); return true;
}
