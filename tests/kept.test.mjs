import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contractHasKept, countText, daysLeft, leftLabel, liveRows } from '../src/lib/keptCore.ts';
import { buildNotesDocument } from '../src/lib/notesHtml.ts';

test('kalan gün Türkiye gününe göre sayılır', () => {
  const now = new Date('2026-12-28T21:30:00Z');   // Türkiye'de 29 Aralık 00.30
  assert.equal(daysLeft('2027-01-10T09:00:00Z', now), 12);
  assert.equal(leftLabel('2026-12-28T22:00:00Z', now), 'Bugün siliniyor');
  assert.equal(leftLabel('2026-12-30T09:00:00Z', now), '1 gün kaldı');
});
test('süresi dolan satır gizlenir, en az günü kalan üstte', () => {
  const r = (id, keep_until) => ({ id, keep_until, child: '', deleted_at: '', notes: 0, goals: 0, sessions: 0 });
  assert.deepEqual(liveRows([r('b', '2027-01-20T00:00:00Z'), r('x', '2026-12-01T00:00:00Z'), r('a', '2027-01-02T00:00:00Z')], new Date('2026-12-28T00:00:00Z')).map((x) => x.id), ['a', 'b']);
});
test('kayıt ekranı satırı 30 gün kuralını taşıyan sözleşmeyle görünür', () => {
  assert.deepEqual(['v5', 'v6', 'v10', '', null, undefined].map(contractHasKept), [false, true, true, false, false, false]);
});
test('sayılar', () => {
  assert.equal(countText({ notes: 2, goals: 0, sessions: 1 }), '2 not · 1 seans');
  assert.equal(countText({ notes: 0, goals: 0, sessions: 0 }), 'Kayıt yok');
});
test('dökümde yalnız uzmanın yazdıkları var, metin HTML olarak çalışmaz', () => {
  const h = buildNotesDocument({ child: 'Deniz', notes: [{ body: '<script>x</script>\nikinci', created_at: '2026-12-01T09:00:00Z', author: 'Ela' }],
    goals: [{ title: 'Hedef', description: '', ratings: [{ week: '2026-11-30', rating: 1, note: 'iyi' }, { week: '2026-11-02', rating: -1, note: '' }] }],
    sessions: [{ starts_at: '2026-12-02T09:00:00Z', observation: 'gözlem', note_to_family: 'AİLEYE' }, { starts_at: '2026-12-03T09:00:00Z', observation: ' ', status: 'no_show' }] }, { clinician: 'Ela', prepared: '2026-12-28' });
  assert.ok(h.includes('&lt;script&gt;x&lt;/script&gt;<br>ikinci') && !h.includes('<script'));
  assert.ok(!h.includes('AİLEYE'), 'aileye giden not girmez');
  assert.ok(h.includes('Seanslar (2)') && h.includes('3 Aralık 2026 · Yapılmadı') && h.includes('28 Aralık 2026'));
  assert.ok(h.indexOf('2 Kasım 2026') < h.indexOf('30 Kasım 2026'), 'değerlendirmeler tarih sırasında');
});
