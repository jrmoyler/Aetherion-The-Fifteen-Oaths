// Oath 06, wind. Fourfold Cadence: four bars struck on the beat, then the crescendo.
// Standing Wave: swells that meet in the middle, held by a ring of resonators, then the rest.
export default {
  ninja(s, k) {
    const staff = s.follow(s.add(k.disc('wind', 'sigil', 5))), bars = [0, 1].map(() => s.add(k.ring('wind', 0.14))), gold = s.add(k.ring('light', 0.2, 0.9)), cut = s.add(k.arc('wind', 5, 1.2, 0.35));
    const gale = s.add(k.disc('wind', 'vortex', 8)), funnel = s.add(k.pillar('wind', 'vapour', 3.2, 12)), leaves = s.add(k.motes('wind', 'burst', 320, 8, 5, 0.45)), shock = s.add(k.ring('wind', 0.3));
    const swirl = s.opt(1, () => s.follow(k.motes('wind', 'orbit', 300, 4.5, 3, 0.3))), lamp = s.add(k.light('wind', 6));
    staff.u.uB.value = 4; funnel.u.uB.value = 0.18;
    s.on('start', (e) => { s.at(staff, e.x, e.z); s.go(staff.u.uGrow, 1.2, 0.3, 0, 'out', 0); s.at(swirl, e.x, e.z); });
    s.on('bar', (e) => { const r = e.r ?? 5; s.ringOut(bars[e.i % 2], e.x, e.z, 0.5, r, 0.32); if (e.true) { s.ringOut(gold, e.x, e.z, 0.5, r * 1.15, 0.4); s.flash(lamp, e.x, e.z, 2, 0.5, 0.3); } cut.mesh.rotation.y = e.i * 1.5708; s.pulse(cut, e.x, e.z, { grow: 0.12, hold: 0.02, fade: 0.25 }); });
    s.on('crescendo', (e) => { const r = e.r ?? 8; s.out(staff, 0.3); s.pulse(gale, e.x, e.z, { grow: 0.25, hold: 0.7, fade: 0.8 }); s.pulse(funnel, e.x, e.z, { grow: 0.3, hold: 0.5, fade: 0.8 }); s.ringOut(shock, e.x, e.z, 1, r * 1.3, 0.55); s.puff(leaves, e.x, e.z, 0.9, 1); s.flash(lamp, e.x, e.z, 3, 1.2); });
  },
  sorcerer(s, k) {
    const forks = s.add(k.solid('sound', k.geo.slab, { count: 10, color: '#c98f5a', glowAmt: 0.7, rough: 0.3, metal: 0.7 })), floor = s.add(k.disc('sound', 'ripple', 8)), rings = [0, 1, 2].map(() => s.add(k.ring('sound', 0.18)));
    const node = s.add(k.pillar('sound', 'light', 0.9, 7, 0.8)), rest = s.add(k.ring('light', 0.3, 0.9)), dust = s.add(k.motes('sound', 'burst', 340, 10, 4, 0.45)), sig = s.add(k.disc('sound', 'sigil', 3));
    const hum = s.opt(1, () => k.motes('sound', 'orbit', 300, 7, 2.5, 0.3)), shell = s.opt(2, () => k.dome('sound', 'facets', 8, 0.6)), lamp = s.add(k.light('sound', 6));
    let R = 8, on = false; sig.u.uB.value = 9;
    s.on('start', (e) => { on = false; s.pulse(sig, e.x, e.z, { hold: 0.3 }); });
    s.on('swell', (e) => { R = e.r ?? R; if (!on) { on = true; s.at(forks, e.x, e.z); s.rise(forks, 1, 0.3); s.at(floor, e.x, e.z); s.go(floor.u.uGrow, 1.2, 0.4, 0, 'out', 0); s.at(hum, e.x, e.z); s.at(node, e.x, e.z); s.go(node.u.uGrow, 1, 0.4, 0, 'out', 0); }
      s.at(rings[e.i % 3], e.x, e.z); const l = rings[e.i % 3]; l.gen = (l.gen ?? 0) + 1; l.u.uFade.value = 1; s.run((v) => l.mesh.scale.set(v, 1, v), R, 0.6, 0.5, 0, 'in'); s.out(l, 0.2, 0.42); s.go(node.u.uB, 0, 0.4, 0, 'out', 0.6); s.flash(lamp, e.x, e.z, 3, 0.5, 0.3); });
    s.on('rest', (e) => { s.out(forks, 0.5, 0.3); s.out(floor, 0.8); s.out(node, 0.3); s.out(hum, 0.4); s.ringOut(rest, e.x, e.z, 0.5, e.r ?? R * 1.6, 0.6); s.puff(dust, e.x, e.z, 0.9, 0.8); s.pulse(shell, e.x, e.z, { grow: 0.2, hold: 0.1, fade: 0.5 }); s.flash(lamp, e.x, e.z, 3, 1.2); });
    s.each((dt, t) => { if (on && forks.mesh.visible) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; forks.place(i, Math.sin(a) * R * 0.75, 0, Math.cos(a) * R * 0.75, a, 0.22 + 0.05 * Math.sin(t * 38 + i * 2.1), 3.4, 0.9); } });
  },
};
