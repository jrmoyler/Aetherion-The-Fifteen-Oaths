// Oath 12, blood. Debt Called Due: a weight hung over the debtor on a running clock, dropped when the term ends.
// Open Covenant: the wielder's veins laid open on the ground, closed in a single beat.
export default {
  ninja(s, k) {
    const weight = s.add(k.solid('blood', k.geo.plumb, { color: '#7a0f1f', glowAmt: 0.9, rough: 0.25, metal: 0.5, flat: false })), term = s.add(k.disc('blood', 'clock', 4.5)), tether = s.add(k.strand('blood', 0.3, 0.3));
    const paid = s.add(k.strand('blood', 0.9, 0.4)), splash = s.add(k.motes('blood', 'burst', 300, 6, 5, 0.5)), ring = s.add(k.ring('blood', 0.22)), stain = s.stay(s.add(k.disc('blood', 'growth', 5.5))), sig = s.add(k.disc('blood', 'sigil', 3)), spout = s.add(k.pillar('blood', 'flame', 1.7, 9));
    const coins = s.opt(1, () => k.motes('blood', 'gather', 200, 4, 2, 0.22)), lamp = s.add(k.light('blood', 5));
    let dst = null, t0 = 0, T = 6, drop = 0, hi = 0; sig.u.uB.value = 6; s.linger = 1.6;
    const open = () => { weight.mesh.visible = true; weight.mesh.scale.set(2.2, -3.6, 2.2); term.mesh.visible = true; term.u.uFade.value = 1; term.u.uGrow.value = 1.2; tether.mesh.visible = true; tether.u.uFade.value = 1; tether.u.uGrow.value = 1; };
    s.on('start', (e) => { dst = e.target ?? null; drop = 0; T = 6; t0 = s.t; const c = s.where(null, s.v) ? s.v : e; s.pulse(sig, c.x, c.z, { hold: 0.3 }); if (dst) { open(); s.run((v) => { hi = v; }, 16, 0, 0.28, 0, 'out'); } });
    s.on('open', (e) => { dst = e.dst; T = e.term ?? 6; t0 = s.t; drop = 0; open(); });
    s.on('due', (e) => { dst = null; drop = 0.0001; s.hide(tether); s.out(term, 0.4); s.wait(0.12, () => { s.hide(weight); s.pulse(spout, e.x, e.z, { grow: 0.1, hold: 0.3, fade: 0.7 }); s.puff(splash, e.x, e.z, 0.7, 1); s.ringOut(ring, e.x, e.z, 0.3, 7, 0.45); s.pulse(stain, e.x, e.z, { grow: 0.15, hold: -1 }); s.flash(lamp, e.x, e.z, 2, 1, 0.6);
      if (s.casterAt) { s.beam(paid, e.x, e.z, 1, s.casterAt.x, s.casterAt.z, 1.2, { grow: 0.25, hold: 0.15, fade: 0.5 }); s.puff(coins, s.casterAt.x, s.casterAt.z, 0.6, 1); } }); });
    s.each((dt, t) => { if (drop > 0) { drop += dt; weight.mesh.position.y -= dt * 60; return; } if (!dst || !s.where(dst, s.v)) return;
      weight.mesh.position.set(s.v.x, s.v.y + 6.6 + hi + 0.1 * Math.sin(t * 3), s.v.z); term.mesh.position.set(s.v.x, s.v.y + 0.07, s.v.z); term.u.uB.value = 1.5708 - ((t - t0) / T) * 6.2832;
      if (s.casterAt) { tether.u.uP0.value.set(s.casterAt.x, s.casterAt.y + 1.2, s.casterAt.z); tether.u.uP1.value.set(s.v.x, s.v.y + 3 + hi, s.v.z); } });
  },
  sorcerer(s, k) {
    const R = 9, veins = s.follow(s.add(k.disc('blood', 'growth', R))), pulse = s.follow(s.add(k.ring('blood', 0.12))), cells = s.follow(s.add(k.motes('blood', 'orbit', 340, R * 0.8, 2.5, 0.35))), up = s.follow(s.add(k.motes('blood', 'rise', 260, R * 0.6, 4, 0.3)));
    const nova = s.add(k.ring('blood', 0.3)), spout = s.add(k.pillar('blood', 'water', 2, 9)), spray = s.add(k.motes('blood', 'fountain', 320, R, 4, 0.5)), sig = s.add(k.disc('blood', 'sigil', 2.6)), dark = s.add(k.shade('blood', R * 1.3, 0.5));
    const stain = s.opt(1, () => k.disc('blood', 'crack', R * 0.9)), lamp = s.add(k.light('blood', 6));
    let on = false, beat = 0; spout.u.uA.value = 3; sig.u.uB.value = 5;
    s.on('start', (e) => { on = false; s.pulse(sig, e.x, e.z, { hold: 0.3 }); });
    s.on('open', (e) => { on = true; beat = 0; const r = e.r ?? R; veins.mesh.scale.set(r, 1, r); s.at(veins, e.x, e.z); s.go(veins.u.uGrow, 1.2, 0.6, 0, 'out', 0); s.at(cells, e.x, e.z); s.at(up, e.x, e.z); s.at(dark, e.x, e.z); s.go(dark.u.uGrow, 1, 0.5, 0, 'out', 0); s.at(pulse, e.x, e.z); });
    s.on('nova', (e) => { on = false; const r = e.r ?? R; s.out(veins, 0.5); s.out(cells, 0.2); s.out(up, 0.3); s.hide(pulse); s.out(dark, 0.8); s.ringOut(nova, e.x, e.z, 0.5, r * 1.3, 0.55); s.pulse(spout, e.x, e.z, { grow: 0.18, hold: 0.3, fade: 0.7 }); s.puff(spray, e.x, e.z, 1); s.pulse(stain, e.x, e.z, { grow: 0.2, hold: 1.4, fade: 1 }); s.flash(lamp, e.x, e.z, 3, 0.6 + (e.share ?? 0.5)); });
    s.each((dt) => { if (!on) return; beat = (beat + dt * 1.15) % 1; const v = 0.6 + beat * (R - 0.6); pulse.mesh.scale.set(v, 1, v); pulse.u.uFade.value = 1 - beat; });
  },
};
