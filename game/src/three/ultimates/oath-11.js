// Oath 11, shadow. No Witnesses: somebody seven metres tall and quite black stands up out of the ground, and is behind each of
// them in turn. The Court Adjourns: a ring of empty seats, a floor inlaid in silver, and a gavel that waits six seconds.
import { formsB, hush, spread, form, facing } from './forms-b.js';
export default {
  ninja(s, k) {
    const F = formsB(k), K = 6, S = 3.3, ink = s.add(F.sky('ink')), pools = [0, 1].map(() => s.stay(s.add(F.mark('shadow')))), one = s.stay(s.add(F.form('reaper', 2, { edge: [0.7, 0.75, 0.9] }))), cut = s.add(F.form('cut', 0, { edge: [1, 1, 1.2] })), knives = s.stay(s.add(F.form('knife', K)));
    const ring = s.add(k.ring('shadow', 0.3)), wisps = s.add(k.motes('shadow', 'burst', 300, 6, 5, 0.6)), smoke = s.opt(1, () => k.motes('void', 'burst', 300, 8, 6, 0.7)), slam = s.opt(1, () => k.ring('void', 0.35)), lamp = s.add(k.light('shadow', 4));
    const f = {}; let n = 0, px = 0, pz = 0, pa = 0, y0 = 0; s.linger = 2.1; cut.mesh.rotation.order = 'YXZ';
    const stand = (i, x, z, a, y, lean = 0, w = S) => one.place(i, x, s.ground(x, z) - y0 + y, z, a, w, w, w, lean);
    s.on('start', (e) => { facing(s, e, f); n = 0; hush(s, ink, f.x, f.z, { d: 0.2 }); px = f.x + f.dx * 12; pz = f.z + f.dz * 12; pa = f.yaw + 3.1416; for (const l of [one, knives]) { s.at(l, 0, 0); l.mesh.position.y = 0; l.clear(); l.u.uFade.value = 1; } y0 = 0; spread(s, pools[0], px, pz, 6.5, 0.25); s.run((v) => stand(0, px, pz, pa, v, 0.1), -5, 0, 0.26, 0, 'out'); s.ringOut(ring, px, pz, 8, 1, 0.3); });
    s.on('step', (e) => { const i = n++, side = i % 2 ? 1 : -1, ox = px, oz = pz, oa = pa; px = e.x + f.dx * 3.4 + f.dz * side * 2.6; pz = e.z + f.dz * 3.4 - f.dx * side * 2.6; pa = Math.atan2(e.x - px, e.z - pz); const x = px, z = pz, a = pa;
      s.run((v) => stand(1, ox, oz, oa, -8 * v, 0, S * (1 - 0.3 * v)), 0, 1, 0.22, 0, 'in'); s.run((v) => { if (px === x) stand(0, x, z, a + (1 - v) * side * 1.6, -2.5 * (1 - v), 0.3 * v); }, 0, 1, 0.13, 0, 'out');
      s.at(cut, e.x, e.z, 2.3); form(s, cut, 0.03); cut.mesh.scale.setScalar(5.2); s.run((v) => cut.mesh.rotation.set(0.12, f.yaw + 3.1416, v * side + (side > 0 ? 0.4 : 2.4)), -2.4, 0.5, 0.13, 0, 'out', () => s.out(cut, 0.16, 0.02));
      const q = i % K, kx = e.x + Math.sin(i * 2.3) * 1.6, kz = e.z + Math.cos(i * 2.3) * 1.6, g = s.ground(kx, kz), H = 4.6; s.run((v) => knives.place(q, kx, g + v, kz, f.yaw + 0.4 * side, H, H, H, 3.1416 + 0.14 * side, 0.12 * side), 16, H * 0.78, 0.11, 0.05, 'in', () => { spread(s, pools[i % 2], e.x, e.z, 5.6, 0.14); s.ringOut(slam ?? ring, e.x, e.z, 0.4, 7, 0.4); s.puff(wisps, e.x, e.z, 0.5, 1); s.flash(lamp, e.x, e.z, 2, 0.7, 0.4); }); });
    s.on('removed', (e) => { s.puff(smoke, e.x, e.z, 0.7, 1); s.ringOut(ring, e.x, e.z, 5, 0.3, 0.3); });
    s.on('veil', () => { const x = px, z = pz, a = pa; s.run((v) => stand(0, x, z, a, -9 * v, 0), 0, 1, 0.5, 0.35, 'in'); s.out(ink, 1, 0.5); });
  },
  sorcerer(s, k) {
    const F = formsB(k), Q = 7, ink = s.add(F.sky('ink')), court = s.stay(s.add(F.mark('shadow'))), seats = s.stay(s.add(F.form('throne', Q, { edge: [0.6, 0.65, 0.8] }))), gavel = s.stay(s.add(F.form('gavel', 0, { brief: true, edge: [0.7, 0.75, 0.9] }))), block = s.stay(s.add(F.form('block', 0, { edge: [0.7, 0.75, 0.9] })));
    const ring = s.add(k.ring('shadow', 0.35)), ring2 = s.add(k.ring('light', 0.15, 0.7)), fall = s.add(k.motes('shadow', 'burst', 340, 10, 7, 0.6)), eyes = s.opt(1, () => k.motes('void', 'orbit', 240, 8, 4, 0.35)), smoke = s.opt(1, () => k.motes('void', 'burst', 300, 11, 6, 0.7)), lamp = s.add(k.light('light', 6));
    const f = {}; let x = 0, z = 0, r = 9, phi = 0.24, held = false, lean = 0, rise = 0; s.linger = 2.2; court.u.uA.value = 1; gavel.mesh.rotation.order = 'YXZ';
    const swing = (p) => { phi = p; const g = s.ground(x, z), A = 7.2; gavel.mesh.position.set(x - f.dz * (A - A * Math.cos(p)), g + 2.2 + A * Math.sin(p), z + f.dx * (A - A * Math.cos(p))); gavel.mesh.rotation.set(0, f.yaw + 3.1416, -p); };
    const sit = () => { const y0 = seats.mesh.position.y; for (let i = 0; i < Q; i++) { const a = f.yaw + (i / (Q - 1) - 0.5) * 3.5, X = Math.sin(a) * r * 0.98, Z = Math.cos(a) * r * 0.98; seats.place(i, X, s.ground(x + X, z + Z) - y0 - 8 * (1 - rise) , Z, a + 3.1416, 1.2 + (i === 3 ? 0.25 : 0), 1.2 + (i === 3 ? 0.35 : 0), 1.2, lean); } };
    s.on('start', (e) => { facing(s, e, f); x = e.x; z = e.z; r = s.def.radius; held = true; lean = 0; rise = 0; hush(s, ink, x, z, { d: 0.25 }); spread(s, court, x, z, r, 0.4); s.at(gavel, x, z); form(s, gavel, 0.15); swing(0.24); s.at(block, x, z); form(s, block, 0.2); s.at(seats, x, z); seats.u.uFade.value = 1; s.run((v) => { rise = v; sit(); }, 0.1, 1, 0.4, 0, 'back'); });
    s.on('dark', (e) => { if (e.r) r = e.r; if (Math.hypot(e.x - x, e.z - z) > 0.3) { x = e.x; z = e.z; s.at(block, x, z); s.at(seats, x, z); spread(s, court, x, z, r, 0.3); sit(); } s.at(eyes, x, z, 1); s.ringOut(ring, x, z, r * 1.5, 1, 0.5); });
    s.on('sentence', () => { held = false; s.run(swing, phi, -0.045, 0.1, 0, 'in', () => { s.ringOut(ring, x, z, 1, r * 1.9, 0.6); s.ringOut(ring2, x, z, 1, r * 1.3, 0.4); s.puff(fall, x, z, 0.9, 1); s.puff(smoke, x, z, 1.1, 1); s.flash(lamp, x, z, 4, 1.3); s.run(swing, -0.045, 0.1, 0.12, 0, 'out', () => s.run(swing, 0.1, -0.045, 0.1, 0, 'in')); s.run((v) => { lean = v; sit(); }, 0, 0.24, 0.3, 0, 'back'); }); s.out(eyes, 0.2); s.out(ink, 1.1, 0.7); });
    s.each((dt, t) => { if (held) swing(0.24 + 0.05 * Math.sin(t * 1.7)); });
  },
};
