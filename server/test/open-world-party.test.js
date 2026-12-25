// The open-world messages over a real WebSocket world, read back through the client's own views: a camp pitched
// by one of the party is seen by the other, is theirs to use, and stays its owner's to change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { startServer } from '../app.js';
import { normalizeCode } from '../lib/worlds.js';
import { groundRefusal } from '../../shared/sim/camp.js';
import { give } from '../../shared/sim/wilds.js';
import { campView, covenantView, objectAction, sagaView, wildsView } from '../../game/src/ui/openworldView.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-owp-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
async function until(fn, label, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 25))) { const v = fn(); if (v) return v; }
  throw new Error(`timed out: ${label}`);
}
/** A player as the browser keeps one: the latest `you`, and every world object it has been told of. */
async function join(srv, extra) {
  const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`), c = { you: {}, objects: new Map(), events: [], said: [], send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    for (const k of Array.isArray(m) ? m : [m]) {
      if (k.t === 'welcome') { c.welcome = k; Object.assign(c.you, k.you); }
      if (k.t === 'snap') { Object.assign(c.you, k.you); for (const e of k.ents ?? []) if (e.k === 'o' || c.objects.has(e.id)) c.objects.set(e.id, { ...c.objects.get(e.id), ...e }); for (const id of k.gone ?? []) c.objects.delete(id); }
      if (k.t === 'you') Object.assign(c.you, k.you);
      if (k.t === 'ev') c.events.push(k.e);
      if (k.t === 'chat') c.said.push(k.text);
    }
  });
  await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
  c.send({ t: 'hello', oath: 'oath-09', cls: 'ninja', ...extra });
  await until(() => c.welcome, 'welcome');
  return c;
}

test('a party shares its camps in a hosted world', async () => {
  const srv = await startServer({ port: 0, host: '127.0.0.1', bots: 0, quiet: true, staticDir: tmp, dataDir: path.join(tmp, 'd'), simOpts: { campsPerRegion: 0, firstEventMs: 1e9, rifts: false } });
  try {
    const a = await join(srv, { name: 'Host', host: true }), code = a.welcome.world.room.code;
    const b = await join(srv, { name: 'Friend', world: code });
    const S = srv.worlds.find(normalizeCode(code)).sim._S, pa = S.players.get(a.welcome.id), pb = S.players.get(b.welcome.id);
    let at = null;
    for (let i = 60; i < 6000 && !at; i += 3) { const x = pa.x + Math.cos(i) * i * 0.15, z = pa.z + Math.sin(i) * i * 0.15; if (!groundRefusal(S, x, z)) at = { x, z }; }
    S.place(pa, at.x + 2, at.z, 'camp'); S.place(pb, at.x - 2, at.z, 'camp');
    give(S, pa, 'camp-kit', 1); give(S, pa, 'timber', 40); give(S, pa, 'stone', 40);
    a.send({ t: 'camp', op: 'place', kind: 'camp', x: at.x, z: at.z, ry: 0 });
    const mine = await until(() => a.you.camp?.camps?.[0], 'the camp is the owner\'s');
    const drawn = await until(() => b.objects.get(mine.id), 'the friend is told of the camp');
    assert.equal(drawn.obj, 'camp');
    assert.equal(objectAction(drawn, b.you).open, undefined, 'a stranger\'s camp is not offered');

    a.send({ t: 'party', op: 'invite', target: b.welcome.id });
    await until(() => S.invites?.size || b.events.length || b.said.length, 'invite');
    b.send({ t: 'party', op: 'accept', from: a.welcome.id });
    await until(() => pa.party && pa.party === pb.party, 'party');
    const shared = await until(() => b.you.camp?.camps?.[0], 'the camp is shared');
    assert.equal(shared.mine, false);
    assert.equal(objectAction(b.objects.get(mine.id), b.you).open, 'camp');

    a.send({ t: 'camp', op: 'upgrade', id: mine.id, kind: 'fire' });
    await until(() => b.you.camp.camps[0].parts.includes('fire') && b.you.camp.stations.includes('fire'), 'the friend can cook at the fire');
    const view = campView(b.you.camp, b.you.wilds, { x: pb.x, z: pb.z });
    assert.equal(view.camps[0].near, true); assert.equal(view.camps[0].mine, false);
    assert.ok(view.camps[0].parts.every((k) => !k.ready), 'the friend is offered no raising');
    assert.equal(view.storage.open, false, 'nor the owner\'s store');

    // cook and rest there
    give(S, pb, 'meat', 1); give(S, pb, 'timber', 2);
    await until(() => b.you.wilds.materials['meat'] === 1, 'meat');
    const roast = wildsView(b.you.wilds, b.you.camp).stations.flatMap((s) => s.recipes).find((r) => r.id === 'roast');
    assert.equal(roast.ready, true);
    b.send({ t: 'wilds', op: 'craft', kind: 'roast', n: 1 });
    await until(() => b.you.wilds.materials['roast'] === 1, 'the roast');
    b.send({ t: 'camp', op: 'rest', id: mine.id });
    await until(() => b.events.some((e) => e.type === 'rest') && b.you.camp.rested > 0, 'rest');
    b.send({ t: 'camp', op: 'dismantle', id: mine.id });
    await until(() => b.said.some((s) => /Only its owner/.test(s ?? '')) || b.events.some((e) => /Only its owner/.test(e.text ?? '')), 'refusal');
    assert.equal(a.you.camp.camps.length, 1);

    // the other two systems answer over the wire as well
    assert.equal(covenantView(b.you.covenant, 'oath-09').realms.length, 15);
    const open = sagaView(b.you.saga, { level: 50 }).available[0];
    if (open) { b.send({ t: 'saga', op: 'accept', id: open.id }); await until(() => b.you.saga.active.some((q) => q.id === open.id) || b.said.length, 'saga answers'); }
    a.close(); b.close();
  } finally { await srv.close(); }
});
