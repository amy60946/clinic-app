// Seans notlarının kendiliğinden kaydı: okunamayan kayıt silinmez, yalnız değişen alan yazılır, hata yalnız kaydı yineler
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRecordSaver, mergeRecord, addHomework } from '../src/lib/sessionRecord.ts';

const REC = { attendees: ['Çocuk'], observation: 'eski gözlem', worked: 'eski çalışma', next_step: 'eski adım', agenda: [{ text: 'a', done: false }], homework: [{ kind: 'goal', id: 'g1', title: 'G' }] };
// Bugünkü sunucu gibi: gönderilmeyen alan boşalır
const fakeServer = (rec) => {
  const s = { rec, fail: false, writes: 0 };
  s.save = (seed) => async (patch) => { if (s.fail) throw new Error('ağ'); s.writes += 1; s.rec = mergeRecord(s.rec, patch, seed); };
  return s;
};

test('kayıt okunmadan yapılan değişiklik alınmaz ve hiçbir şey yazılmaz', async () => {
  const s = fakeServer(REC);
  const saver = createRecordSaver(s.save());
  assert.equal(saver.change({ observation: '' }), false);
  assert.equal(await saver.flush(), true);
  assert.equal(s.writes, 0);
  assert.deepEqual(s.rec, REC);
});

test('yalnız değişen alan yazılır; ötekiler sunucudaki gibi kalır', async () => {
  const s = fakeServer(REC);
  const saver = createRecordSaver(s.save());
  saver.ready();
  saver.change({ worked: 'yeni' });
  assert.equal(await saver.flush(), true);
  assert.deepEqual(s.rec, { ...REC, worked: 'yeni' });
});

test('iki cihaz aynı seansta farklı alan yazınca ikisi de kalır', async () => {
  const s = fakeServer(null);
  const a = createRecordSaver(s.save()); const b = createRecordSaver(s.save());
  a.ready(); b.ready();
  a.change({ observation: 'A cihazı' }); await a.flush();
  b.change({ next_step: 'B cihazı' }); await b.flush();
  assert.equal(s.rec.observation, 'A cihazı');
  assert.equal(s.rec.next_step, 'B cihazı');
});

test('alan bilerek boşaltılabilir', () => {
  assert.equal(mergeRecord(REC, { observation: '' }).observation, '');
  assert.deepEqual(mergeRecord(REC, { agenda: [] }).agenda, []);
});

test('hazır gündem yalnız kayıt yokken yazılır', () => {
  const seed = { agenda: [{ text: 'hazır', done: false }] };
  assert.deepEqual(mergeRecord(null, { worked: 'x' }, seed).agenda, seed.agenda);
  assert.deepEqual(mergeRecord(REC, { worked: 'x' }, seed).agenda, REC.agenda);
});

test('yazılamayan alan bekler; yeniden deneme onu ve sonradan yazılanı birlikte kaydeder', async () => {
  const s = fakeServer(REC); const states = [];
  const saver = createRecordSaver(s.save(), (x) => states.push(x));
  saver.ready();
  s.fail = true;
  saver.change({ observation: '1', worked: 'w' });
  assert.equal(await saver.flush(), false);
  assert.equal(states.at(-1), 'error');
  assert.equal(saver.dirty(), true);
  s.fail = false;
  saver.change({ observation: '2' });
  assert.equal(await saver.flush(), true);
  assert.deepEqual(s.rec, { ...REC, observation: '2', worked: 'w' });
});

test('kayıt sürerken yazılan ve aynı anda istenen iki kayıt birbirini ezmez', async () => {
  let open; const gate = new Promise((r) => { open = r; });
  const seen = [];
  const saver = createRecordSaver(async (p) => { seen.push(p); if (seen.length === 1) await gate; });
  saver.ready();
  saver.change({ observation: '1' });
  const f1 = saver.flush();
  saver.change({ observation: '2' });
  const f2 = saver.flush(); const f3 = saver.flush();
  open();
  assert.deepEqual(await Promise.all([f1, f2, f3]), [true, true, true]);
  assert.deepEqual(seen, [{ observation: '1' }, { observation: '2' }]);
});

test('ev ödevi eklenir, aynı madde ikilenmez, öteki cihazınki kalır', () => {
  const g2 = { kind: 'suggestion', id: 's1', title: 'S' };
  assert.deepEqual(addHomework(REC.homework, [g2, REC.homework[0]]).map((h) => h.id), ['s1', 'g1']);
  assert.deepEqual(mergeRecord(REC, { homework: [g2] }).homework.map((h) => h.id), ['g1', 's1']);
});

test('yazma sürerken pencere kapanırsa değişiklik "bekliyor" sayılır ve hata sonrası yinelenir', async () => {
  let fail; const seen = [];
  const saver = createRecordSaver((p) => { seen.push(p); return seen.length === 1 ? new Promise((_, no) => { fail = no; }) : Promise.resolve(); });
  saver.ready();
  saver.change({ observation: 'son' });
  saver.flush();
  assert.equal(saver.dirty(), true);
  const again = saver.flush();
  fail(new Error('ağ'));
  assert.equal(await again, true);
  assert.deepEqual(seen, [{ observation: 'son' }, { observation: 'son' }]);
  assert.equal(saver.dirty(), false);
});

test('yalnız "Aileye not" için açılmış boş kayıtta ekranda duran hazır gündem yine yazılır', async () => {
  const { mergeRecord, isBlankRecord, EMPTY_RECORD } = await import('../src/lib/sessionRecord.ts');
  const seed = { agenda: [{ text: 'Uyku', done: false }] };
  const only = { ...EMPTY_RECORD, note_to_family: 'Merhaba' };
  assert.equal(isBlankRecord(only), true);
  assert.deepEqual(mergeRecord(only, { observation: 'x' }, seed).agenda, seed.agenda);
  // başka cihazda yazılmış (ya da gündemi bilerek boşaltılmış) kayıt varsa hazır gündem kullanılmaz
  assert.equal(isBlankRecord({ ...EMPTY_RECORD }), false);
  assert.deepEqual(mergeRecord({ ...only, worked: 'y' }, { observation: 'x' }, seed).agenda, []);
});

test('seans silinirken yoldaki kayıt hata verirse yinelenmez', async () => {
  const { createRecordSaver } = await import('../src/lib/sessionRecord.ts');
  let fail, calls = 0;
  const s = createRecordSaver(() => { calls++; return new Promise((_, no) => { fail = no; }); });
  s.ready(); s.change({ observation: 'x' });
  const f = s.flush();
  s.discard();
  assert.equal(s.dirty(), false);
  fail(new Error('seans yok'));
  assert.equal(await f, true);
  assert.equal(s.dirty(), false);
  assert.equal(calls, 1);
});
