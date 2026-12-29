// Quest givers are not statues: they notice a player who walks up, bow once, go about small business when watched, and
// turn to trouble and duck from it. They never leave their place: the body turns and bends, the actor stays put.
import { makeLegs } from './legs.js';
import { temperOf } from './temper.js';
const GREET = 5.5, WATCH = 16, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** actors.js calls before() and after() round the pose of any actor that carries one. */
function braceFor(a) {
  let n = 0; for (const c of a.id) n = Math.imul(n, 31) + c.charCodeAt(0) | 0;
  const temper = temperOf(n, a.title === 'warden' ? 'guard' : ''); let body = null, legs = null, yaw = 0, duck = 0;
  return {
    temper, duck: 0, x: 0, z: 0, until: -1,
    before() { if (a.body !== body) { body = a.body; legs = makeLegs(body.sockets, (body.height / 1.8) * (a.root.scale?.y ?? 1)); yaw = duck = 0; } legs.restore(); },
    after(dt) {
      const goal = this.duck > 0 || this.facing ? turn(Math.atan2(this.x - a.position.x, this.z - a.position.z) - a.root.rotation.y) : 0;
      yaw += Math.max(-dt * 3.2, Math.min(dt * 3.2, (goal - yaw) * Math.min(1, dt * 6))); duck += (this.duck - duck) * Math.min(1, dt * 5);
      if (Math.abs(yaw) < .004 && duck < .01 && !this.facing) { if (body.root.rotation.y) body.root.rotation.y = 0; return; }
      body.root.rotation.y = yaw; body.root.updateWorldMatrix(true, true);
      legs.apply(dt, a.root.rotation.y + yaw, duck, a.dist < 16);
    },
  };
}
export function makeHosts(ctx) {
  const seen = new Map(); let wait = 0, near = null, danger = null, now = 0;
  function host(a) {
    if (a.kind !== 'npc' || !a.bodyUrl || !a.body?.animator || !a.position) return;
    const x = a.position.x, z = a.position.z, d = Math.hypot(x - near.x, z - near.z), s = seen.get(a.id) ?? { near: false, next: 6 + a.id.length % 7 }; seen.set(a.id, s);
    // Trouble first. They still answer anybody who speaks to them.
    let trouble = null, duck = 0;
    if (danger && d < 40) {
      a.brace ??= braceFor(a); const b = a.brace, t = b.temper, war = danger.war(x, z, 1.25), mark = war ? null : danger.under(now, x, z, 1), ring = war || mark ? null : danger.ring(x, z, 1.6);
      trouble = war ?? mark ?? ring; duck = war ? (Math.hypot(war.x - x, war.z - z) < war.r * .8 ? .95 - t.nerve * .45 : .3) : mark ? .55 - t.nerve * .3 : 0;
      if (trouble) { b.x = trouble.x; b.z = trouble.z; b.until = now + 1.5 + t.way * 2; b.facing = true; } else if (now > b.until) b.facing = false;
      b.duck = trouble ? duck : 0;
    }
    if (d < GREET && !trouble) { a.lookId = ctx.actors.player.id; a.lookUntil = (ctx.actors.actionTime?.() ?? 0) + 1.5; if (!s.near) { s.near = true; s.next = 14; a.body.animator.playAnim('emote_bow', { blend: .22 }); } } else if (d > GREET * 2.4) s.near = false;
    if (d < WATCH && !trouble && (s.next -= .3) <= 0) { s.next = 11 + (s.next * -7 + a.id.length) % 9; if (!a.body.animator.action) a.body.animator.playAnim(d < GREET ? 'cast_buff' : 'interact', { blend: .24 }); }
  }
  return {
    update(dt, player, reduced, field = null, time = 0) {
      if (reduced || (wait -= dt) > 0) return; wait = .3; near = player; danger = field; now = time;
      ctx.actors.forEach?.(host);
    },
    dispose() { seen.clear(); ctx.actors.forEach?.((a) => { a.brace = null; }); },
  };
}
