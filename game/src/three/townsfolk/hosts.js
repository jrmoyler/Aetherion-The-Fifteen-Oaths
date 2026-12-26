// Quest givers are not statues: they notice a player who walks up, bow once, and go about small business when watched.
const GREET = 5.5, WATCH = 16;
export function makeHosts(ctx) {
  const seen = new Map(); let wait = 0;
  return {
    update(dt, player, reduced) {
      if (reduced || (wait -= dt) > 0) return; wait = .4;
      ctx.actors.forEach?.((a) => {
        if (a.kind !== 'npc' || !a.bodyUrl || !a.body?.animator || !a.position) return;
        const d = Math.hypot(a.position.x - player.x, a.position.z - player.z), s = seen.get(a.id) ?? { near: false, next: 6 + a.id.length % 7 }; seen.set(a.id, s);
        if (d < GREET) { a.lookId = ctx.actors.player.id; a.lookUntil = (ctx.actors.actionTime?.() ?? 0) + 1.5; if (!s.near) { s.near = true; s.next = 14; a.body.animator.playAnim('emote_bow', { blend: .22 }); } } else if (d > GREET * 2.4) s.near = false;
        if (d < WATCH && (s.next -= .4) <= 0) { s.next = 11 + (s.next * -7 + a.id.length) % 9; if (!a.body.animator.action) a.body.animator.playAnim(d < GREET ? 'cast_buff' : 'interact', { blend: .24 }); }
      });
    },
    dispose() { seen.clear(); },
  };
}
