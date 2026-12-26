// Kısa aile raporu (ortak rapor.md §17): 8 haftadan kısa raporda adımlar tek oranla, davranış cümlesi dönemin kendisiyle,
// strateji bölümü yok. Uzun rapor değişmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend, familyShort, stepWhole } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { trendContent, aiDraft, checkFamilyComment } from '../src/lib/trendShare.ts';
import { contentProblem } from '../src/lib/report.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';

const TODAY = '2026-12-26';
const make = (weeks) => buildTrend({ ...sampleTrendInput(TODAY, 'Deniz', { phase2: true, latest: true }), weeks });
const titled = (c, x) => c.sections.find((s) => s.title === x);

test('4 hafta: her adımın oranı var, ilk 4 / son 4 karşılaştırması yok', () => {
  const t = make(4);
  assert.equal(familyShort(t), true);
  const v2 = trendContent(t, { child: 'Deniz', v2: true }), v1 = trendContent(t, { child: 'Deniz' });
  assert.equal(contentProblem(v2), null);
  assert.equal(contentProblem(v1), null);
  const steps = titled(v2, 'Adımlar');
  assert.equal(steps.type, 'bars');
  assert.equal(steps.rows.length, t.routines.steps.length);
  assert.ok(steps.rows.every((r) => r.pct !== null && r.values[0] === `%${r.pct}`));
  assert.deepEqual(titled(v1, 'Adımlar').columns, ['Adım', 'Tamamlanan']);
  assert.doesNotMatch(JSON.stringify([v1, v2]), /İlk 4 hafta|az veri|kayıt henüz az|stratejiler/);
});

test('4 hafta: davranış cümlesi olgu; Kısaca kaydın azlığını değil raporun kısalığını söyler, sayı ve öneri yok', () => {
  const t = make(4);
  assert.equal(t.behaviors[0].family, '4 haftada toplam 12 kez kaydettiniz; son hafta 1.');
  assert.match(t.behaviors.find((b) => b.main === 'duration').family, /^Tipik bir olay haftalara göre 5–16 dakika sürdü; son hafta 5 dakika\.$/);
  assert.match(t.behaviors.find((b) => b.values.includes(null)).family, /^Kayıt olan 2 haftada toplam 4 kez/);
  assert.equal(t.family.length, 2);
  assert.match(t.family[0], /^En sık tamamlanan adım ".+", en az tamamlanan "Çanta hazırlama"\.$/);
  assert.match(t.family[1], /^Bu rapor 4 haftayı gösteriyor/);
  // Yorum taslağındaki sayılar raporun izinli değerlerinde (§3.7)
  const c = checkFamilyComment(aiDraft(t), t);
  assert.deepEqual([c.numbers.filter((n) => !n.ok), c.words], [[], []]);
});

test('kayıt gerçekten yeniyse "ilk kayıtlarınız" kalır', () => {
  const i = sampleTrendInput(TODAY, 'Deniz', { latest: true });
  const start = '2026-11-23';
  const t = buildTrend({ ...i, weeks: 4, behaviors: i.behaviors.map((b) => ({ ...b, started_at: `${start}T09:00:00Z` })), tasks: i.tasks.map((x) => ({ ...x, start_date: start > x.start_date ? start : x.start_date })) });
  assert.match(t.family.at(-1), /^İlk kayıtlarınız geldi/);
});

test('8 hafta ve üstü: ilk 4 / son 4 ve strateji durur', () => {
  for (const w of [8, 12]) {
    const t = make(w), c = trendContent(t, { child: 'Deniz', v2: true });
    assert.equal(familyShort(t), false);
    assert.equal(titled(c, 'Adımlar').type, 'dumbbell');
    assert.ok(c.sections.some((s) => /stratejiler$/.test(s.title ?? '')));
  }
});

test('stepWhole: 5 planlı günden azında oran yok', () => {
  assert.equal(stepWhole({ weekAP: [{ a: 2, p: 2 }, { a: 1, p: 2 }] }), null);
  assert.equal(stepWhole({ weekAP: [{ a: 2, p: 3 }, { a: 2, p: 2 }] }), 80);
});

test('davranış cümlesi: tek kayıtlı hafta ve olaysız dönem', () => {
  const i = sampleTrendInput(TODAY, 'Deniz', { latest: true });
  const id = i.behaviors[1].id, day = (d) => i.incidents.filter((x) => x.behavior_id === id && x.occurred_at.slice(0, 10) >= d);
  const one = buildTrend({ ...i, weeks: 4, behaviors: [{ ...i.behaviors[1], started_at: '2026-12-14T09:00:00Z' }], incidents: day('2026-12-14') });
  assert.match(one.behaviors[0].family, /^Kayıt olan tek haftada \d+ kez kaydettiniz\.$/);
  for (const c of make(4).behaviors) assert.doesNotMatch(c.family, /toplam 0 kez|undefined|NaN|null/);
});

test('baskı: kısa aile raporunda strateji ve ilk 4 / son 4 yok; uzman baskısı aynı', () => {
  const t = make(4);
  const o = { child: 'Deniz', age: '', clinician: 'Ada Demir', prepared: TODAY };
  const a = buildTrendHtml(t, { ...o, view: 'a' }), u = buildTrendHtml(t, { ...o, view: 'u' });
  assert.doesNotMatch(a, /Strateji ve tepki|İlk 4 hafta|az veri|Zaman dağılımı/);
  assert.match(a, /4 haftada adımın planlandığı günlerin/);
  assert.match(u, /Strateji ve tepki/);
});
