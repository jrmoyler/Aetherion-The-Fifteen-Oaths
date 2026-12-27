import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaves, heroKey } from './saves.js';

class Box {
  constructor(room = Infinity) { this.m = new Map(); this.room = room; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.get(k) ?? null; }
  setItem(k, v) {
    const used = [...this.m].reduce((n, [a, b]) => n + (a === k ? 0 : a.length + b.length), 0);
    if (used + k.length + v.length > this.room) throw Object.assign(new Error('exceeded the quota'), { name: 'QuotaExceededError' });
    this.m.set(k, String(v));
  }
  removeItem(k) { this.m.delete(k); }
}
const ch = { name: 'Dana', oath: 'oath-09', cls: 'ninja' }, tok = 'a'.repeat(32), MIN = 60_000;
const save = (lvl, savedAt, more = {}) => ({ v: 1, token: tok, ...ch, lvl, savedAt, quests: [], inventory: [], ...more });
const setup = (room) => { const box = new Box(room), told = []; const s = createSaves(box, { onTrouble: (e) => told.push(e) }); s.claim(ch, tok); return { box, s, told }; };

test('the backup is an earlier save, a few minutes old, not a copy of the last one', () => {
  const { box, s } = setup(), back = () => JSON.parse(box.getItem('aeth.back.' + tok)).lvl;
  s.write(tok, save(1, 0)); assert.equal(box.getItem('aeth.back.' + tok), null);
  s.write(tok, save(2, 1 * MIN)); assert.equal(back(), 1);
  s.write(tok, save(3, 2 * MIN)); s.write(tok, save(4, 3 * MIN)); assert.equal(back(), 1);
  s.write(tok, save(5, 4 * MIN)); assert.equal(back(), 4);
  assert.equal(s.of(ch).save.lvl, 5);
});
test('a cut-off save is recovered from the backup, and what was found is kept', () => {
  const { box, s } = setup();
  s.write(tok, save(9, 0)); s.write(tok, save(10, MIN));
  const cut = box.getItem('aeth.save.' + tok).slice(0, 40); box.setItem('aeth.save.' + tok, cut);
  const got = s.of(ch); assert.equal(got.from, 'backup'); assert.equal(got.save.lvl, 9);
  s.write(tok, save(9, 2 * MIN));
  assert.equal(s.of(ch).from, 'main'); assert.equal(s.kept().length, 1); assert.equal(s.keptText(s.kept()[0].key), cut);
});
test('a second damaged save does not push out the first', () => {
  const { box, s } = setup();
  for (const bad of ['{"a', '{"b', '{"b']) { box.setItem('aeth.save.' + tok, bad); s.write(tok, save(2, 0)); }
  assert.deepEqual(s.kept().map((k) => s.keptText(k.key)).sort(), ['{"a', '{"b']);
});
test('with no room to set a damaged save aside, it is not written over', () => {
  const box = new Box(), told = []; const s = createSaves(box, { onTrouble: (e) => told.push(e) }); s.claim(ch, tok);
  const bad = 'x'.repeat(500); box.setItem('aeth.save.' + tok, bad); box.room = 700;
  assert.equal(s.write(tok, save(1, 0)), false); assert.equal(box.getItem('aeth.save.' + tok), bad);
  assert.deepEqual(told, [{ ok: false, why: 'unreadable' }]);
});
test('a full or refused storage is reported once, keeps the old save, and says when it works again', () => {
  const { box, s, told } = setup(); s.write(tok, save(3, 0)); box.room = 120;
  assert.equal(s.write(tok, save(4, 1)), false); assert.equal(s.write(tok, save(5, 2)), false);
  assert.deepEqual(told, [{ ok: false, why: 'full' }]); assert.equal(s.of(ch).save.lvl, 3);
  assert.equal(JSON.parse(s.pack(ch)).save.lvl, 5, 'the file carries what storage refused');
  box.room = Infinity; s.write(tok, save(6, 3)); assert.deepEqual(told.at(-1), { ok: true, why: null });
  const none = []; const shut = createSaves(() => { throw new Error('denied'); }, { onTrouble: (e) => none.push(e.why) });
  assert.equal(shut.write(tok, save(1, 0)), false); assert.deepEqual(none, ['blocked']); assert.deepEqual(shut.heroes(), []);
});
test('a storage that swallows writes without an error is caught', () => {
  const told = []; const s = createSaves({ getItem: () => null, setItem() {}, removeItem() {}, length: 0 }, { onTrouble: (e) => told.push(e.why) });
  assert.equal(s.write(tok, save(1, 0)), false); assert.deepEqual(told, ['blocked']);
});
test('heroes are listed latest first, an unreadable one included', () => {
  const { box, s } = setup(); s.write(tok, save(2, 5));
  const two = { ...ch, name: 'Walt' }, three = { ...ch, name: 'Kai' };
  s.claim(two, 'b'.repeat(32)); s.write('b'.repeat(32), { ...save(10, 9), ...two });
  s.claim(three, 'c'.repeat(32)); box.setItem('aeth.save.' + 'c'.repeat(32), 'nonsense');
  assert.deepEqual(s.heroes().map((h) => [h.name, h.from]), [['Walt', 'main'], ['Dana', 'main'], ['Kai', 'unreadable']]);
  s.remove(two); assert.deepEqual(s.heroes().map((h) => h.name), ['Dana', 'Kai']);
});
test('starting again under a damaged hero’s name keeps the damaged save', () => {
  const { box, s } = setup(); box.setItem('aeth.save.' + tok, '{"lvl":10');
  s.claim(ch, 'd'.repeat(32)); s.write('d'.repeat(32), save(1, 0));
  assert.equal(s.of(ch).save.lvl, 1); assert.equal(s.keptText(s.kept()[0].key), '{"lvl":10');
});
test('a hero goes out to a file and comes back, over the one it replaces', () => {
  const { s } = setup(); s.write(tok, save(7, 0)); const file = s.pack(ch);
  s.write(tok, save(8, 1));
  const f = s.open(file); assert.equal(f.exists, true); assert.equal(f.save.lvl, 7);
  assert.deepEqual(s.adopt(f), { hero: ch }); assert.equal(s.of(ch).save.lvl, 7); assert.match(s.token(ch), /^[a-f0-9]{32}$/);
  assert.equal(s.heroes().length, 1);
});
test('an import without room changes nothing', () => {
  const { box, s } = setup(); s.write(tok, save(7, 0)); const f = s.open(s.pack(ch)); box.room = 250;
  const before = [...box.m]; assert.match(s.adopt(f).error, /no room/); assert.deepEqual([...box.m], before);
});
test('files that are not heroes are refused in words', () => {
  const { s } = setup(); s.write(tok, save(7, 0)); const good = JSON.parse(s.pack(ch));
  const bad = (edit) => { const f = structuredClone(good); edit(f); return s.open(JSON.stringify(f)).error; };
  for (const e of [s.open('nope').error, s.open('{}').error, bad((f) => { f.v = 2; }), bad((f) => { f.save.lvl = 'ten'; }), bad((f) => { f.save.inventory = [null]; }),
    bad((f) => { f.save.cls = 'sorcerer'; }), bad((f) => { f.name = 'A|B'; }), bad((f) => { f.save.inventory = [{ name: '<img src=x>' }]; })]) assert.match(e, /\.$/);
  assert.match(s.open(JSON.stringify(good), { knows: () => false }).error, /damaged/);
});
test('the hero key is the one earlier versions used', () => assert.equal(heroKey(ch), 'aeth.tok.offline.local.Dana|oath-09|ninja'));
test('a save that parses but holds what the world cannot open also falls back to the backup', () => {
  for (const junk of [{ inventory: [null] }, { quests: 'none' }, { equipment: [] }, { gold: 'much' }, { lvl: 3.5 }]) {
    const { box, s } = setup();
    s.write(tok, save(4, 0)); s.write(tok, save(5, 4 * MIN));
    const bad = JSON.stringify(save(6, 5 * MIN, junk));
    box.setItem('aeth.save.' + tok, bad);
    const got = s.of(ch);
    assert.equal(got.from, 'backup', JSON.stringify(junk)); assert.equal(got.save.lvl, 4);
    assert.ok(s.write(tok, save(5, 6 * MIN))); // playing on does not throw away what was found
    assert.equal(s.keptText(s.kept()[0].key), bad);
  }
});
