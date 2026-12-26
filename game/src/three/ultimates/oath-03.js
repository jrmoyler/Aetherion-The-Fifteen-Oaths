// Oath 03, storm. Relay Break: the wielder is the bolt, hopping station to station.
// Answering Sky: a held column of lightning that forks to whatever stands near.
export default {
  ninja(s, k) {
    const bolts = [0, 1].map(() => s.add(k.strand('storm', 1.1, -1.5))), posts = [0, 1].map(() => s.add(k.pillar('storm', 'lightning', 1.5, 13))), scorch = [0, 1].map(() => s.stay(s.add(k.disc('storm', 'crack', 4.5))));
    const ring = s.add(k.ring('storm', 0.25)), sig = s.add(k.disc('storm', 'sigil', 3.5)), sparks = s.add(k.motes('storm', 'burst', 240, 4, 4, 0.5));
    const bolt3 = s.opt(1, () => k.strand('storm', 1.1, -1.5)), core = s.opt(1, () => k.strand('light', 0.3, -0.7, 0.8)), shade = s.opt(1, () => k.shade('storm', 14, 0.45)), lamp = s.add(k.light('storm', 7));
    const bs = bolt3 ? [...bolts, bolt3] : bolts; sig.u.uB.value = 5; s.linger = 1.5;
    s.on('start', (e) => { const c = s.where(null, s.v) ? s.v : e, x = c.x, z = c.z; s.pulse(sig, x, z, { hold: 0.3 }); s.pulse(posts[1], x, z, { grow: 0.1, hold: 0.12, fade: 0.3 }); s.puff(sparks, x, z, 0.4, 1); s.ringOut(ring, x, z, 5, 0.5, 0.28); s.at(shade, x, z); if (shade) s.go(shade.u.uGrow, 1, 0.3, 0, 'out', 0); });
    s.on('hop', (e) => { const f = e.from ?? e; s.beam(bs[e.i % bs.length], f.x, f.z, 1.4, e.x, e.z, 1.4, { grow: 0.05, hold: 0.35, fade: 0.5 }); s.beam(core, f.x, f.z, 1.4, e.x, e.z, 1.4, { grow: 0.04, hold: 0.1, fade: 0.25 }); s.pulse(posts[e.i % 2], e.x, e.z, { grow: 0.06, hold: 0.3, fade: 0.6 });
      s.ringOut(ring, e.x, e.z, 0.3, 4 + 0.8 * e.i, 0.35); s.puff(sparks, e.x, e.z, 0.5, 1); s.pulse(scorch[e.i % 2], e.x, e.z, { grow: 0.1, hold: -1 }); s.flash(lamp, e.x, e.z, 1.5, 0.6 + 0.12 * e.i, 0.3); });
  },
  sorcerer(s, k) {
    const col = s.add(k.pillar('storm', 'lightning', 2.4, 30)), core = s.add(k.pillar('storm', 'light', 1.5, 34, 0.7)), trunk = s.add(k.strand('storm', 3.4, -2.2)), sig = s.add(k.disc('storm', 'sigil', 4)), sky = s.add(k.shade('storm', 16, 0.5));
    const forks = [0, 1, 2].map(() => s.add(k.strand('storm', 0.55, -0.9))), ring = s.add(k.ring('storm', 0.2)), rain = s.opt(1, () => k.motes('storm', 'fall', 420, 9, 14, 0.25));
    const sparks = s.opt(1, () => k.motes('storm', 'fountain', 260, 4, 2, 0.4)), scorch = s.opt(1, () => s.stay(k.disc('storm', 'crack', 6))), lamp = s.add(k.light('storm', 9, 36));
    // the trunk: one thick bolt out of the cloud that never quite lets go, and slams back in on every beat
    const strike = (w) => { const g = s.ground(x, z); trunk.u.uP0.value.set(x + 3, g + 32, z - 2); trunk.u.uP1.value.set(x, g + 0.1, z); trunk.mesh.visible = true; trunk.u.uFade.value = 1; trunk.u.uGrow.value = 1; s.go(trunk.u.uA, 1.7, 0.35, 0, 'out', w); };
    s.linger = 1.5; if (!scorch) s.stay(sig); let f = 0, x = 0, z = 0; sig.u.uB.value = 10;
    s.on('start', (e) => { s.at(sky, e.x, e.z); s.go(sky.u.uGrow, 1, 0.5, 0, 'out', 0); });
    s.on('open', (e) => { x = e.x; z = e.z; s.at(sky, x, z); s.at(sig, x, z); s.go(sig.u.uGrow, 1.2, 0.3, 0, 'out', 0); s.at(col, x, z); s.go(col.u.uGrow, 1, 0.12, 0, 'out', 0); col.u.uB.value = 0.25; s.at(core, x, z); s.go(core.u.uGrow, 1, 0.1, 0, 'out', 0);
      s.at(rain, x, z); s.at(scorch, x, z); strike(4.6); s.ringOut(ring, x, z, 1, 8, 0.5); s.flash(lamp, x, z, 4, 1.3, 1); });
    s.on('bolt', () => { s.go(col.u.uB, 0.25, 0.25, 0, 'out', 0.8); strike(4); s.ringOut(ring, x, z, 1, 6, 0.4); s.puff(sparks, x, z, 0.5); s.flash(lamp, x, z, 4, 0.7, 0.35); });
    s.on('fork', (e) => { if (!s.where(e.dst, s.v)) return; const a = s.where(e.from, s.v2) ? s.v2 : null; s.beam(forks[f++ % 3], a ? a.x : x, a ? a.z : z, a ? 1.2 : 6, s.v.x, s.v.z, 1.1, { grow: 0.05, hold: 0.1, fade: 0.25 }); });
    s.on('closed', () => { s.out(col, 0.3); s.out(core, 0.2); s.out(trunk, 0.25); if (scorch) s.out(sig, 0.6); s.out(sky, 0.9); s.out(rain, 0.6); });
  },
};
