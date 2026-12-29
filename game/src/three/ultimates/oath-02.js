// Oath 02, frost. Winter Keeps the Count: a moon of ice hangs over the wielder, swings with every cut and falls on the fourth.
// The Sealed Stacks: a library of ice raised round the enemy, then pushed over on them.
const PI = Math.PI;
export default {
  ninja(s, k) {
    const R = 2.9, moon = s.air(s.stay(s.add(k.solid('frost', k.geo.sickle, { color: '#ffffff', light: '#8fe0ff', glowAmt: 0.75, rough: 0.12, metal: 0.1 })))), tally = s.air(s.add(k.solid('frost', k.geo.spike, { count: 4, color: '#7fd0ff', light: '#c8f2ff', glowAmt: 0.6, rough: 0.12 }))), floor = s.stay(s.add(k.ground('frost', 'ice', 5.5)));
    const spikes = s.stay(s.add(k.solid('frost', k.geo.spike, { count: 9, color: '#6cc4f4', light: '#c8f2ff', glowAmt: 0.5, rough: 0.12 }))), cres = s.add(k.arc('frost', 8.5, 0.55, 0.3)), ring = s.add(k.ring('frost', 0.16)), chips = s.add(k.motes('frost', 'burst', 280, 5, 4, 0.6));
    const snow = s.opt(1, () => s.follow(k.motes('frost', 'fall', 320, 6.5, 6, 0.35))), mist = s.opt(1, () => k.pillar('frost', 'vapour', 3, 4, 0.6)), lamp = s.add(k.light('frost', 6));
    let count = 0, spin = 0, fall = 0, back = 0, fx = 0, fy = 0, fz = 0, yaw = 0, last = 0; s.linger = 1.8;
    const swing = (d) => { const a = spin; s.run((v) => { spin = v; }, a, a + PI, d, 0, 'io'); };
    s.on('start', (e) => { count = 0; spin = 0; fall = 0; back = 0; const c = s.casterAt ?? e; yaw = s.beyond(c.x, c.z, 0).yaw; moon.mesh.visible = tally.mesh.visible = true; s.swell(moon, R, 0.25, 1, 0.26); s.at(floor, c.x, c.z); s.go(floor.u.uGrow, 1.2, 0.45, 0, 'out', 0.2); s.at(snow, c.x, c.z); s.ringOut(ring, c.x, c.z, 0.5, 7.5, 0.4); s.pulse(mist, c.x, c.z, { grow: 0.3, hold: 0.3, fade: 0.8 }); s.puff(chips, c.x, c.z, 0.7, 3); swing(0.5); });
    s.on('stance', () => {});
    s.on('entry', (e) => { count = e.count ?? count + 1; });
    s.on('crescent', (e) => { if (!fall) swing(0.22); cres.mesh.rotation.y = Math.atan2(e.dx, e.dz); s.pulse(cres, e.x, e.z, { grow: 0.16, hold: 0.05, fade: 0.3 }); });
    s.on('verdict', (e) => { count = 0; const b = s.beyond(e.x, e.z, 1.6), x = b.x, z = b.z, p = moon.mesh.position, x0 = p.x, y0 = p.y, z0 = p.z, a = spin; fx = x; fz = z; fy = b.y + R * 0.72; last++; const mine = last; // the moon turns edge down and drops
      s.run((v) => { fall = v; p.set(x0 + (x - x0) * v, y0 + (fy - y0) * v + 5 * v * (1 - v), z0 + (z - z0) * v); spin = a + (-PI / 2 - a) * v; }, 0.001, 1, 0.16, 0, 'in', () => { s.at(spikes, x, z); s.ringOf(spikes, 8, 2.8, 4.4, 2.4, 0.5); spikes.place(8, 0, 0, 0.6, 0, 3, 6, 3); s.rise(spikes, 1, 0.14, { hold: 2.2 }); s.at(floor, e.x, e.z); s.go(floor.u.uGrow, 1.2, 0.2, 0, 'out', 0.3); });
      s.ringOut(ring, e.x, e.z, 0.5, 9, 0.45, 0.16); s.puff(chips, e.x, e.z, 0.8, 1, 0.16); s.pulse(mist, e.x, e.z, { grow: 0.3, hold: 0.4, fade: 0.8, delay: 0.16 }); s.flash(lamp, e.x, e.z, 2.5, 1.2); s.wait(1.5, () => { if (mine === last && s.ending <= 0) s.run((v) => { fall = v; back = 1; }, 1, 0, 0.5, 0, 'io', () => { back = 0; spin = 0; }); }); });
    s.each((dt, t) => { if (!moon.mesh.visible) return; const m = moon.mesh, c = s.casterAt; if (c && (!fall || back)) { const b = s.beyond(c.x, c.z, 1.9), y = b.y + R + 0.75 + 0.12 * Math.sin(t * 1.7); m.position.set(b.x + (fx - b.x) * fall, y + (fy - y) * fall, b.z + (fz - b.z) * fall); } m.rotation.set(0, yaw + PI, spin, 'YXZ');
      // the count: four icicles in the hollow of the moon, struck bright as they are entered
      const g = m.position, sx = Math.cos(yaw), sz = -Math.sin(yaw); for (let i = 0; i < 4; i++) { const on = i < count, w = on ? 1.15 : 0.5, o = (i - 1.5) * 0.62; if (fall) tally.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); else tally.place(i, g.x + sx * o, g.y + 0.55, g.z + sz * o, yaw, w, on ? 1.7 : 0.8, w, PI); } });
  },
  sorcerer(s, k) {
    const N = 12, W = 3.9, H = 5.6, stacks = s.stay(s.add(k.solid('frost', k.geo.shelf, { count: N, color: '#ffffff', light: '#9fe4ff', glowAmt: 0.6, rough: 0.16, metal: 0.05 }))), floor = s.stay(s.add(k.ground('frost', 'ice', 9))), ring = s.add(k.ring('frost', 0.2)), chips = s.add(k.motes('frost', 'burst', 380, 9, 5, 0.6)), cold = s.add(k.shade('frost', 14, 0.45)), seal = s.add(k.ring('frost', 0.1));
    const pages = s.add(k.motes('light', 'orbit', 260, 6, 5, 0.5, 0.8)), snow = s.opt(1, () => k.motes('frost', 'fall', 420, 8, 8, 0.3)), mist = s.opt(1, () => k.pillar('frost', 'vapour', 8, 2.4, 0.5)), dome = s.opt(2, () => k.dome('frost', 'frost', 8.4, 0.5)), lamp = s.add(k.light('frost', 8, 30));
    let r = 9, up = 0, over = 0, x = 0, z = 0, yaw = 0, live = false; s.linger = 2;
    // one that would stand between you and the room is only its lowest shelf
    const pose = () => { for (let i = 0; i < N; i++) { const a = yaw + (i + 0.5) / N * 2 * PI, near = Math.cos(a - yaw), tall = near < -0.2 ? 0.2 : near < 0.3 ? 0.62 : 1, lag = (i * 5 % N) / N, u = Math.min(1, Math.max(0, up * 1.5 - lag * 0.5)), f = Math.min(1, Math.max(0, over * 1.5 - lag * 0.5)), q = r * (1 - 0.12 * f); stacks.place(i, Math.sin(a) * q, 0.05 * f, Math.cos(a) * q, a, W, H * tall * Math.max(0.001, u + 0.25 * u * (1 - u)), 3.2, -1.42 * f * f * (tall < 0.3 ? 0.3 : 1)); } };
    s.on('start', (e) => { x = e.x; z = e.z; up = over = 0; live = true; yaw = s.beyond(x, z, 0).yaw; s.at(stacks, x, z); s.run((v) => { up = v; }, 0.05, 0.45, 0.3); s.run((v) => { up = v; }, 0.45, 0.62, 0.45, 0.3, 'lin'); s.at(floor, x, z); s.go(floor.u.uGrow, 1.2, 0.8, 0, 'out', 0.1); s.at(cold, x, z); s.go(cold.u.uGrow, 1, 0.4, 0, 'out', 0); s.ringOut(seal, x, z, 2, r, 0.5); s.puff(chips, x, z, 0.8, 0.6); });
    s.on('raise', (e) => { r = e.r ?? 9; s.run((v) => { up = v; }, up, 1, 0.28); s.at(pages, x, z, 0.8); s.at(snow, x, z); s.at(mist, x, z); if (mist) s.go(mist.u.uGrow, 1, 0.8, 0, 'out', 0); s.at(dome, x, z); if (dome) s.go(dome.u.uGrow, 1, 0.6, 0.2, 'out', 0); s.ringOut(ring, x, z, 1, r * 1.2, 0.5); s.flash(lamp, x, z, 3, 0.8); });
    s.on('collapse', (e) => { s.run((v) => { over = v; }, 0, 1, 0.42, 0, 'in'); s.out(dome, 0.3); s.out(pages, 0.4); s.ringOut(ring, e.x, e.z, 1, r * 1.5, 0.55, 0.3); s.puff(chips, e.x, e.z, 1, 0.6, 0.3); s.flash(lamp, e.x, e.z, 3, 1.3); });
    s.each(() => { if (live && stacks.mesh.visible) pose(); });
  },
};
