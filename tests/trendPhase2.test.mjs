// Rapor Aşama 2 (ortak sozlesme/rapor.md §7, proposed/20261202110000_report_phase2.sql): yön, müdahale işareti (R2 / dönem ortancaları),
// tetikleyici / sonuç ve durum başına strateji (veri kiti 4b), rutinle aynı gün (R15), hazırlıkta durum kartı, içerik v2 ve
// formdaki liste / strateji değişikliği yardımcıları. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/metrics.ts';
import { buildTrend, phaseTaskIds } from '../src/lib/trendCore.ts';
import { buildPrep } from '../src/lib/prepCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { trendContent } from '../src/lib/trendShare.ts';
import { contentProblem } from '../src/lib/report.ts';
import { behaviorChart } from '../src/lib/trendCharts.ts';
import { cleanOptions, strategiesChanged, MAX_OPTIONS } from '../src/lib/behaviorRows.ts';

const TODAY = '2026-12-02';
const W0 = '2026-09-07';
const WEND = '2026-11-29';
const at = (day, hh = 12, mm = 0) => new Date(Date.parse(`${day}T00:00:00Z`) + ((hh * 60 + mm) - 180) * 60e3).toISOString();
const mon = (k) => addDays(W0, k * 7);
const B = (id, p = {}) => ({ id, title: id, strategies: [], parent_logging: true, log_types: ['frequency'],
  started_at: at('2026-08-01'), archived: false, created_at: at('2026-08-01'), ...p });
const I = (behavior_id, day, p = {}) => ({ behavior_id, occurred_at: at(day, 18), count: 1, duration_min: null, strategy: null, response: null,
  created_at: at(day, 19), ...p });
const freq = (id, vals) => vals.flatMap((v, k) => (v ? [I(id, addDays(mon(k), 1), { count: v })] : []));
const busy = () => { const out = []; for (let d = W0; d <= WEND; d = addDays(d, 1)) out.push({ task_id: 'busy', date: d, status: 'approved',
  child_done_at: null, reviewed_at: at(d, 20), decline_reason: null, parent_note: null }); return out; };
const input = (p = {}) => ({ today: TODAY, weeks: 12, child: 'Ada', behaviors: [], incidents: [], abc: [], tasks: [], completions: busy(),
  events: [], sessions: [], ...p });
const phase = (k, label = 'Yeni yaklaşım', p = {}) => ({ id: `p${k}`, behavior_id: 'x', link_id: 'l', starts_on: mon(k), label, kind: 'intervention',
  task_id: null, created_at: at(mon(k)), ...p });
const DROP = [8, 8, 7, 8, 4, 4, 3, 3, 3, 2, 3, 2];
const PREP_EXTRA = { now: '2027-03-31T09:00:00Z', session: null, lastNote: null, pendingSuggestions: [], pendingRequest: false, lastReport: null };

const FORBIDDEN = ['işe yaradı', 'etkili', 'düzeldi', 'iyileşti', 'başarı', 'tedavi', 'sayesinde', 'çünkü', 'dikkat eksikliği', 'dürtüsel', 'endişe verici'];
const forbiddenIn = (s) => FORBIDDEN.filter((w) => s.toLocaleLowerCase('tr').includes(w)).concat(/(^|[\s"'(])tanı([\s.,;:)]|$)/u.test(s) ? ['tanı'] : []);
// Rapordaki bütün cümleler (Ayrıntı satırları dahil; alt bilgi hariç)
function allText(t) {
  const out = [...t.digest.map((r) => r.parts.map((x) => x.text).join('')), ...t.family];
  const part = (x) => { if (!x) return; out.push(...(x.evaluation ?? []), ...(x.advice ?? []));
    if (x.family) out.push(...[x.family].flat()); if (x.line) out.push(x.line); if (x.foot) out.push(x.foot); if (x.caption) out.push(x.caption);
    for (const d of x.details ?? []) out.push(...(d.lines ?? []), d.table?.note ?? ''); };
  t.behaviors.forEach(part); part(t.routine); part(t.steps); part(t.time); part(t.strategy);
  const k = t.strategy?.kit; if (k) { part(k.triggers); part(k.consequence); part(k.states); }
  // "… denmez" notu yasak ifadeyi adıyla anar (strateji notu)
  return out.filter((x) => x && !/"[^"]+" denmez/.test(x));
}

/* ---------- Yön ---------- */

test('yön: artırılacak davranışta artış olumlu yazılır; yön yoksa azaltılacak sayılır', () => {
  const vals = [2, 2, 3, 2, 3, 3, 5, 6, 6, 7, 7, 8];
  const up = buildTrend(input({ behaviors: [B('x', { direction: 'increase' })], incidents: freq('x', vals) })).behaviors[0];
  assert.equal(up.result, 'good');
  assert.equal(up.tag.text, '↑ Arttı · olumlu');
  assert.match(up.evaluation[0], /iken .*'a çıktı \(olumlu yönde\)/);
  const none = buildTrend(input({ behaviors: [B('x')], incidents: freq('x', vals) })).behaviors[0];
  assert.equal(none.result, 'bad');
  assert.equal(none.tag.text, '↑ Arttı · olumsuz');
  const down = buildTrend(input({ behaviors: [B('x', { direction: 'decrease' })], incidents: freq('x', vals) })).behaviors[0];
  assert.deepEqual(down.tag, none.tag);
});

/* ---------- Müdahale işareti (R2) ---------- */

test('R2: önce en az 3, sonra en az 5 hafta varsa müdahale öncesi / sonrası; yoksa ilk yarı / son yarı (R2a)', () => {
  const t = buildTrend(input({ behaviors: [B('x')], incidents: freq('x', DROP), phases: [phase(4)] }));
  const c = t.behaviors[0];
  assert.equal(c.r2.label, 'Yeni yaklaşım');
  assert.equal(c.r2.index, 4);
  assert.deepEqual([c.r2.a, c.r2.b, c.r2.m0, c.r2.m1], [4, 8, 8, 3]);
  assert.match(c.evaluation[0], /müdahale öncesi 4 haftada 8 iken müdahale sonrası 8 haftada 3'e düştü \(%63 azalma; olumlu yönde\)/);
  assert.deepEqual(c.periods.map((p) => p.m), [8, 3]);
  for (const k of [1, 8]) {
    const d = buildTrend(input({ behaviors: [B('x')], incidents: freq('x', DROP), phases: [phase(k)] })).behaviors[0];
    assert.equal(d.r2, null, `hafta ${k}`);
    assert.match(d.evaluation[0], /ilk 6 haftada/);
  }
});

test('R2: grafik müdahale çizgisini alt metinde adıyla söyler; işaret yoksa söylemez', () => {
  const withP = buildTrend(input({ behaviors: [B('x')], incidents: freq('x', DROP), phases: [phase(4)] }));
  assert.match(behaviorChart(withP.behaviors[0], withP.weeks, 'u').alt, /Müdahale: 5\. hafta "Yeni yaklaşım"/);
  const noP = buildTrend(input({ behaviors: [B('x')], incidents: freq('x', DROP) }));
  assert.doesNotMatch(behaviorChart(noP.behaviors[0], noP.weeks, 'u').alt, /Müdahale/);
});

/* ---------- Örnek aile: Aşama 1 aynı kalır, Aşama 2 parçaları ---------- */

test('örnek aile: Aşama 2 kapalıyken kit ve müdahale yok (Aşama 1 çıktısı)', () => {
  const t = buildTrend(sampleTrendInput('2027-03-31'));
  assert.equal(t.strategy.kit, null);
  assert.ok(t.behaviors.every((b) => b.r2 === null && b.phases.length === 0));
});

test('örnek aile Aşama 2: müdahale, veri kiti (tetikleyici · sonuç · durum) ve rutinle aynı gün', () => {
  const t = buildTrend(sampleTrendInput('2027-03-31', 'Deniz', { phase2: true }));
  const screen = t.behaviors.find((b) => b.title === 'Ekranı kapatırken ağlama');
  const bed = t.behaviors.find((b) => b.title === 'Yatma saati direnci');
  assert.ok(screen.r2 && screen.result === 'good');
  assert.equal(bed.r2.task_id, 'sample-t-card');
  assert.ok(bed.details.some((d) => d.title === 'Rutinle aynı gün'));
  const k = t.strategy.kit;
  assert.equal(k.behaviorTitle, 'Ekranı kapatırken ağlama');
  const rows = k.triggers.rows.map((r) => r.label);
  assert.equal(rows[0], 'Ekran süresi bitti');
  assert.ok(rows.includes('Diğer') && rows.at(-1) === 'Seçilmedi');
  assert.equal(k.triggers.rows.reduce((n, r) => n + r.events, 0), k.triggers.total);
  assert.ok(k.consequence.na >= 10 && k.consequence.nb >= 10);
  assert.ok(k.consequence.evaluation.some((s) => /payı değişti: "[^"]+" %\d+'\S+ %\d+'\S+ düştü/.test(s)));
  assert.deepEqual(k.focus, { state: 'Oyunun ortasında kesildi', none: true });
  assert.ok(screen.advice[0].includes('Olumlu tepki payı en düşük durum "Oyunun ortasında kesildi"'));
});

/* ---------- Birden çok adımlı dönem (task_ids; ortak proposed/20261207100000_phase_task_ids) ---------- */

test('phaseTaskIds: liste boşsa ya da yoksa tek adıma (task_id) düşer', () => {
  assert.deepEqual(phaseTaskIds({ task_id: 'a', task_ids: [] }), ['a']);
  assert.deepEqual(phaseTaskIds({ task_id: 'a' }), ['a']);
  assert.deepEqual(phaseTaskIds({ task_id: 'a', task_ids: null }), ['a']);
  assert.deepEqual(phaseTaskIds({ task_id: null, task_ids: [] }), []);
  assert.deepEqual(phaseTaskIds({ task_id: 'a', task_ids: ['b', 'c'] }), ['b', 'c']);
});

test('rutinle aynı gün: iki adıma bağlı dönemde her adım için ayrı ayrıntı, tek adımda başlık aynı', () => {
  const base = sampleTrendInput('2027-03-31', 'Deniz', { phase2: true });
  const title = (t) => t.behaviors.find((b) => b.title === 'Yatma saati direnci').details.map((d) => d.title).filter((x) => x?.startsWith('Rutinle aynı gün'));
  assert.deepEqual(title(buildTrend(base)), ['Rutinle aynı gün']);
  const two = { ...base, phases: base.phases.map((p) => (p.task_id === 'sample-t-card' ? { ...p, task_ids: ['sample-t-card', 'sample-t-pj'] } : p)) };
  const t = buildTrend(two);
  assert.deepEqual(t.behaviors.find((b) => b.title === 'Yatma saati direnci').r2.task_ids, ['sample-t-card', 'sample-t-pj']);
  assert.deepEqual(title(t), ['Rutinle aynı gün · Yatma kartı', 'Rutinle aynı gün · Pijama giyme']);
});

test('Aşama 2 metinlerinde yasak sözcük yok; aile metninde kit ve rutin eşleştirmesi yok', () => {
  const t = buildTrend(sampleTrendInput('2027-03-31', 'Deniz', { phase2: true }));
  for (const s of allText(t)) assert.deepEqual(forbiddenIn(s), [], s);
  const fam = [...t.family, ...t.behaviors.flatMap((b) => [b.family].flat())].join(' ');
  assert.doesNotMatch(fam, /Rutinle aynı gün|tetikleyici|hipotez/i);
});

// Kullanıcı kararı 2 Aralık 2026 (Moyo Mercek geri bildirimi 1): Ayrıntı'da veri kalır; "Yöntem", "Dayanak" ve "kaynak:" notları yazılmaz
test('Ayrıntı satırlarında yöntem, dayanak ve kaynak notu yok (Aşama 1 ve Aşama 2, hazırlık dahil)', () => {
  for (const phase2 of [false, true]) {
    const inp = sampleTrendInput('2027-03-31', 'Deniz', { phase2 });
    const t = buildTrend(inp);
    const parts = [...t.behaviors, t.routine, t.steps, t.time, t.strategy, t.strategy?.kit?.triggers, t.strategy?.kit?.consequence, t.strategy?.kit?.states];
    const lines = parts.flatMap((x) => (x?.details ?? []).flatMap((d) => d.lines ?? []));
    assert.ok(lines.length > 3);
    for (const l of lines) assert.doesNotMatch(l, /Yöntem:|Dayanak:|kaynak:/i, l);
    const p = buildPrep(inp, PREP_EXTRA);
    for (const l of p.details) assert.doesNotMatch(l, /Yöntem:|Dayanak:|kaynak:/i, l);
  }
});

/* ---------- Hazırlık (R2): durum kartı ---------- */

test('hazırlık: kitte stratejisiz durum varsa ve yer kaldıysa "durum" kartı; en çok üç kart', () => {
  const inp = sampleTrendInput('2027-03-31', 'Deniz', { phase2: true });
  const t = buildTrend(inp);
  const full = buildPrep(inp, PREP_EXTRA, t);
  assert.ok(full.cards.length <= 3);
  // Rutin kartları olmasın diye adımlar çıkarılınca durum kartına yer kalır
  const lean = { ...inp, tasks: [], completions: [], events: [] };
  const tl = buildTrend(lean);
  const p = buildPrep(lean, PREP_EXTRA, tl);
  const st = p.cards.find((c) => c.kind === 'state');
  assert.ok(st, JSON.stringify(p.cards.map((c) => c.kind)));
  assert.equal(st.title, 'Oyunun ortasında kesildi');
  assert.equal(st.question, '"Oyunun ortasında kesildi" durumunda ne yapıyorsunuz?');
  assert.ok(p.cards.length <= 3);
});

/* ---------- Aileye gönderilen içerik v2 ---------- */

test('içerik: v1 grafiksiz ve sunucu kuralına uyar; v2 seri / çubuk ve sunucu kuralına uyar', () => {
  for (const phase2 of [false, true]) {
    const t = buildTrend(sampleTrendInput('2027-03-31', 'Deniz', { phase2 }));
    const v1 = trendContent(t, { child: 'Deniz' });
    assert.equal(v1.v, 1);
    assert.equal(contentProblem(v1), null);
    assert.ok(v1.sections.every((s) => !['series', 'bars', 'dumbbell'].includes(s.type)));
    const v2 = trendContent(t, { child: 'Deniz', v2: true });
    assert.equal(v2.v, 2);
    assert.equal(contentProblem(v2), null);
    assert.ok(v2.sections.some((s) => s.type === 'series'));
    if (phase2) assert.ok(v2.sections.some((s) => s.type === 'series' && s.phases?.length));
  }
});

test('içerik v2: bozuk seri reddedilir (haftalar ardışık değil, alt metin yok)', () => {
  const t = buildTrend(sampleTrendInput('2027-03-31', 'Deniz', { phase2: true }));
  const c = trendContent(t, { child: 'Deniz', v2: true });
  const i = c.sections.findIndex((s) => s.type === 'series');
  const bad = (patch) => ({ ...c, sections: c.sections.map((s, k) => (k === i ? { ...s, ...patch(s) } : s)) });
  assert.notEqual(contentProblem(bad((s) => ({ weeks: [s.weeks[1], ...s.weeks.slice(1)] }))), null);
  assert.notEqual(contentProblem(bad(() => ({ alt: '' }))), null);
  // v1 içeriğinde grafik bölümü yok sayılmaz: reddedilir
  assert.notEqual(contentProblem({ ...c, v: 1 }), null);
});

/* ---------- Form yardımcıları ---------- */

test('tetikleyici / sonuç listesi: kırpılır, boş ve "Diğer" düşer, tekrar bir kez, en çok 10 × 80', () => {
  assert.deepEqual(cleanOptions([' Ekran kapandı ', '', 'Diğer', 'diğer', 'Ekran kapandı', 'Yemek saati']), ['Ekran kapandı', 'Yemek saati']);
  assert.equal(cleanOptions(['x'.repeat(100)])[0].length, 80);
  assert.equal(cleanOptions(Array.from({ length: 14 }, (_, i) => `s${i}`)).length, MAX_OPTIONS);
});

test('strateji listesi değişikliği: ekleme, çıkarma ve yeniden adlandırma sayılır; sıra ve boşluk sayılmaz', () => {
  assert.equal(strategiesChanged(['a', 'b'], ['b', ' a', '']), false);
  assert.equal(strategiesChanged(['a', 'b'], ['a']), true);
  assert.equal(strategiesChanged(['a'], ['a', 'c']), true);
  assert.equal(strategiesChanged(['a'], ['A']), true);
});
