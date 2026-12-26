// Oath 14, time. Borrowed Second: a glass turned over the wielder, and turned back when the debt falls due.
// As It Was: afterimages pinned to a dial; the dial runs backwards and they are where they were.
export default {
  ninja(s, k) {
    const dial = s.follow(s.add(k.disc('motion', 'clock', 4))), glass = s.follow(s.add(k.solid('time', k.geo.glass, { color: '#f4dca0', glowAmt: 1, rough: 0.05, metal: 0.4, flat: false, opacity: 0.85 })), 2.6), blur = s.follow(s.add(k.motes('motion', 'orbit', 360, 2.6, 2.4, 0.3)));
    const tick = s.add(k.ring('motion', 0.16)), streak = s.follow(s.add(k.pillar('motion', 'light', 1.5, 3, 0.5))), owed = s.follow(s.add(k.disc('time', 'clock', 4, 0.6))), heavy = s.add(k.shade('time', 6, 0.6)), sand = s.follow(s.add(k.motes('time', 'fall', 220, 1.2, 2.6, 0.25)));
    const flashR = s.opt(1, () => k.ring('light', 0.12, 0.9)), lamp = s.add(k.light('motion', 5));
    let mode = 0, ang = 0;
    s.on('start', () => { mode = 0; ang = 0; });
    s.on('borrow', (e) => { mode = 1; s.at(dial, e.x, e.z); s.go(dial.u.uGrow, 1.2, 0.25, 0, 'out', 0); s.at(glass, e.x, e.z, 2.6); glass.mesh.scale.setScalar(0.8); glass.mesh.rotation.z = 0; s.at(blur, e.x, e.z); s.at(streak, e.x, e.z); s.go(streak.u.uGrow, 1, 0.3, 0, 'out', 0); s.ringOut(tick, e.x, e.z, 0.5, 5, 0.35); s.ringOut(flashR, e.x, e.z, 0.5, 7, 0.45); s.flash(lamp, e.x, e.z, 2.5, 0.9); });
    s.on('debt', (e) => { mode = 2; s.out(dial, 0.3); s.out(blur, 0.3); s.out(streak, 0.3); s.at(owed, e.x, e.z); s.go(owed.u.uGrow, 1.2, 0.3, 0, 'out', 0); s.at(heavy, e.x, e.z); s.go(heavy.u.uGrow, 1, 0.3, 0, 'out', 0); s.at(sand, e.x, e.z); s.run((v) => { glass.mesh.rotation.z = v; }, 0, 3.14159, 0.4, 0, 'io'); s.ringOut(tick, e.x, e.z, 5, 0.5, 0.4); });
    s.each((dt) => { if (!mode) return; ang += dt * (mode === 1 ? -9 : 1.1); dial.u.uB.value = ang; owed.u.uB.value = ang; if (mode === 1) glass.mesh.rotation.y += dt * 3; if (mode === 2 && s.casterAt) heavy.mesh.position.set(s.casterAt.x, s.casterAt.y + 0.04, s.casterAt.z); });
  },
  sorcerer(s, k) {
    const R = 12, dial = s.add(k.disc('time', 'clock', R)), ghosts = s.add(k.solid('time', k.geo.figure, { count: 6, color: '#f0d890', glowAmt: 1, rough: 0.3, flat: false, opacity: 0.4 })), pins = s.add(k.solid('time', k.geo.spike, { count: 6, color: '#e8c278', glowAmt: 0.9, rough: 0.2, metal: 0.7 }));
    const back = [0, 1, 2].map(() => s.add(k.strand('time', 0.3, 0.15))), inR = s.add(k.ring('time', 0.2)), gather = s.add(k.motes('time', 'gather', 340, R, 4, 0.4)), sand = s.add(k.motes('time', 'rise', 300, R * 0.8, 4, 0.28));
    const rim = s.opt(1, () => k.ring('light', 0.06, 0.8)), glow = s.opt(1, () => k.pillar('time', 'light', 1.2, 9, 0.5)), lamp = s.add(k.light('time', 7, 30));
    let marks = [], spin = 0, ang = 1.5708, x = 0, z = 0;
    s.on('start', () => { marks = []; spin = 0; });
    s.on('mark', (e) => { x = e.x; z = e.z; marks = (e.marks ?? []).slice(0, 6); const r = e.r ?? R; dial.mesh.scale.set(r, 1, r); s.at(dial, x, z); s.go(dial.u.uGrow, 1.2, 0.5, 0, 'out', 0); spin = -6.2832 / (e.span ?? 5); ang = 1.5708; s.at(sand, x, z); if (rim) { rim.mesh.scale.set(r, 1, r); s.at(rim, x, z); }
      s.at(ghosts, x, z); s.at(pins, x, z); const g = s.ground(x, z); for (let i = 0; i < 6; i++) { const m = marks[i]; if (m) { const y = s.ground(m.x, m.z) - g; ghosts.place(i, m.x - x, y, m.z - z, i * 1.1, 1, 1, 1); pins.place(i, m.x - x, y + 3.3, m.z - z, 0, 0.5, 0.9, 0.5, 3.14159); } else { ghosts.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); pins.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); } } s.rise(ghosts, 1, 0.4, { ease: 'out' }); });
    s.on('recall', (e) => { spin = 30; const f = e.from ?? { x, z }; for (let i = 0; i < Math.min(3, marks.length); i++) s.beam(back[i], f.x, f.z, 1, marks[i].x, marks[i].z, 1, { grow: 0.2, hold: 0.1, fade: 0.4 }); s.ringOut(inR, x, z, R, 0.5, 0.45); s.puff(gather, x, z, 0.5, 0.5); s.pulse(glow, x, z, { grow: 0.2, hold: 0.2, fade: 0.6 });
      s.out(dial, 0.6, 0.3); s.out(sand, 0.4); s.hide(rim); s.out(ghosts, 0.35, 0.25); s.out(pins, 0.3); s.flash(lamp, x, z, 4, 1.1); });
    s.each((dt) => { ang += spin * dt; dial.u.uB.value = ang; });
  },
};
