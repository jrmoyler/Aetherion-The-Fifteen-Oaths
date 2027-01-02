// Riding the public cars (shared/coaches.js). A hero pays at the gate and is carried; the simulation moves the rider, so the
// speed rule never has to look away. Anyone may step off at any moment, a technique or a mount lets go of the rail, and a purse
// too thin for the fare rides free: no road is closed to the poor, and walking the same road is always as good.
import { COACH, COACH_NAME, LINES, coachAt } from '../coaches.js';
import { OATH_BY_ID } from '../oaths.js';
import { allow } from './wilds.js';
import { dismount } from './motion.js';

export const id = 'coach';
const at = {}, seat = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the '), where = (S, line) => coachAt(line, S.serverTime(), S.trade?.closed, at);
export function join(S, p) { p.coach = { on: null }; } // a ride is not kept: who leaves the world on the way wakes where they were
/** Down on the road beside it, on the side a cart is not. */
function off(S, p, line, c) { p.coach.on = null; p.youDirty = true; S.place(p, c.x + line.uz * 4.2, c.z - line.ux * 4.2, 'coach'); }
const carry = (S, p, c) => { p.x = c.x; p.z = c.z; S.sampleFloor(p, p.x, p.z); p.y = p.h + COACH.floor; p.hov = 0; p.anim = 'idle'; p.budget = 0; p.budgetT = S.t; S.grid.move(p); S.pgrid.move(p); };

export function interact(S, p, eid) {
  const m = /^coach-(\d)$/.exec(eid), line = m && LINES[Number(m[1])]; if (!line) return false;
  if (!allow(S, p) || !p.alive || !p.coach) return true;
  const c = where(S, line), on = p.coach.on;
  if (on) { if (on.line === line.n) off(S, p, line, c); return true; }
  if (Math.hypot(c.x - p.x, c.z - p.z) > COACH.reach + 1) return S.sysTo(p, 'The car has gone. It will be back.'), true;
  if (c.shut) return S.sysTo(p, `The ${line.name} is broken. The car waits here until it is mended.`), true;
  if (c.moving) return S.sysTo(p, 'It stops for nobody between the gates.'), true;
  if (p.combatUntil > S.t) return S.sysTo(p, 'Not with a fight at your heels.'), true;
  if (p.trade || p.hall) return true;
  dismount(S, p, 'coach');
  const fare = p.gold >= COACH.fare ? COACH.fare : 0; p.gold -= fare; p.saveDirty = p.youDirty = true;
  p.coach.on = { line: line.n, leg: c.leg, x: c.x, z: c.z }; S.place(p, c.x, c.z, 'coach'); carry(S, p, c);
  S.sysTo(p, `${fare ? `${fare} gold` : 'No fare for a thin purse'}. The ${COACH_NAME[line.kind]} leaves for ${seat(c.to)} in ${Math.max(1, Math.round(c.wait / 1000))} seconds.`); return true;
}
export function tick(S) {
  for (const p of S.players.values()) {
    const on = p.coach?.on; if (!on) continue;
    const line = LINES[on.line], c = where(S, line);
    // Something else took them: a fall, a mount, a door, a gate.
    if (!p.alive || p.mount || p.hall || Math.hypot(p.x - on.x, p.z - on.z) > 1) { p.coach.on = null; p.youDirty = true; continue; }
    if (c.leg !== on.leg) { off(S, p, line, c); S.sysTo(p, 'Here we are. Mind the step.'); continue; } // the clock turned over at the far gate
    carry(S, p, c); on.x = c.x; on.z = c.z;
  }
}
/** A technique wants both hands. */
export function cast(S, p) { const on = p.coach?.on; if (on) off(S, p, LINES[on.line], where(S, LINES[on.line])); }
export const sig = (p) => (p.coach ? `${p.coach.on?.line ?? '-'}` : '');
export const view = (p) => (p.coach ? { line: p.coach.on?.line ?? null } : null);
