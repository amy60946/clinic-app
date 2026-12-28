// Rapor 1 · Davranış trendi ve Rapor 2 · Seans öncesi hazırlık (src/lib/trendCore.ts, src/lib/prepCore.ts).
// Kurallar ortak sozlesme/rapor.md §2–4 ve §8; Aşama 1: müdahale işareti yok → R2 yerine R2a (ilk yarı / son yarı).
// Tanımla uyuşmayan yerler { todo: 'rapor.md §… ' } ile işaretli (takım yeşil kalır; düzeltilince todo kalkar).
// Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, isoDow } from '../src/lib/metrics.ts';
import { buildTrend, trendWindow, median, theilSen, countDir, rateDir, tagOf, TRACE_START, digestText, shortDigest } from '../src/lib/trendCore.ts';
import { buildPrep } from '../src/lib/prepCore.ts';
import { actionPlan } from '../src/lib/reportPlan.ts';
import { pctMove } from '../src/lib/trendText.ts';
import { sampleTrendInput, SAMPLE_BEHAVIORS } from '../src/lib/trendSample.ts';

// Özet ve öneriler (rapor.md §3.1): etiket → satırın düz metni
const dg = (t) => Object.fromEntries(t.digest.map((r) => [r.label, digestText(r)]));

/* ---------- Girdi kurucuları ---------- */

const TODAY = '2026-12-02';          // çarşamba → dün salı → pencere 29 Kasım pazar biter
const W0 = '2026-09-07';             // 12 haftalık pencerenin ilk pazartesisi
const WEND = '2026-11-29';
// Türkiye günü + saat → ISO (UTC+3)
const at = (day, hh = 12, mm = 0) => new Date(Date.parse(`${day}T00:00:00Z`) + ((hh * 60 + mm) - 180) * 60e3).toISOString();
const mon = (k, start = W0) => addDays(start, k * 7);
const B = (id, p = {}) => ({ id, title: id, strategies: [], parent_logging: true, log_types: ['frequency'],
  started_at: at('2026-08-01'), archived: false, created_at: at('2026-08-01'), ...p });
const I = (behavior_id, day, p = {}) => ({ behavior_id, occurred_at: at(day, 18), count: 1, duration_min: null, strategy: null, response: null,
  created_at: at(day, 19), ...p });
// Haftalık sıklık dizisi: her hafta salı günü tek olay, count = değer (null ya da 0: olay yok)
const freq = (id, vals, start = W0) => vals.flatMap((v, k) => (v ? [I(id, addDays(mon(k, start), 1), { count: v })] : []));
const C = (task_id, date, status = 'approved', p = {}) => ({ task_id, date, status, child_done_at: null,
  reviewed_at: status === 'pending' ? null : at(date, 20), decline_reason: null, parent_note: null, ...p });
// Ebeveyn her gün işlem yaptı (eksik kayıt haftası olmasın): görevi olmayan onay satırları, rutin hesabına girmez
const busy = (from = W0, to = WEND) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(C('busy', d)); return out; };
const T = (id, p = {}) => ({ id, title: id, emoji: '⭐', skill: 'self_care', start_date: '2026-08-01', end_date: null, recurring: true,
  repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, routine_id: 'r-sabah', routine_title: 'Sabah rutini', ...p });
// Haftalık onaylı gün sayısı (0–7): haftanın ilk n günü onaylı
const approvals = (taskId, perWeek, start = W0) => perWeek.flatMap((n, k) => Array.from({ length: n }, (_, i) => C(taskId, addDays(mon(k, start), i))));
const input = (p = {}) => ({ today: TODAY, weeks: 12, child: 'Ada', behaviors: [], incidents: [], abc: [], tasks: [], completions: busy(),
  events: [], sessions: [], ...p });
const card = (t, id) => t.behaviors.find((c) => c.id === id);

// §2.7 yasak sözcükler (uzman ve aile metni); "tanı" ayrı sözcük olarak (alt bilgi ve yöntem notu bu listeye girmez)
const FORBIDDEN = ['işe yaradı', 'etkili', 'düzeldi', 'iyileşti', 'başarı', 'tedavi', 'sayesinde', 'çünkü', 'dikkat eksikliği', 'dürtüsel', 'endişe verici'];
const forbiddenIn = (s) => FORBIDDEN.filter((w) => s.toLocaleLowerCase('tr').includes(w)).concat(/(^|[\s"'(])tanı([\s.,;:)]|$)/u.test(s) ? ['tanı'] : []);

/* ---------- Ortak hesaplar (§2.3, §2.4) ---------- */

test('ortanca: tek ve çift sayıda', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([7]), 7);
  assert.equal(median([22, 23.5]), 22.75);
});

test('Theil–Sen eğimi: bütün çiftlerin eğimlerinin ortancası, aykırı değere dayanıklı', () => {
  assert.equal(theilSen([[0, 1], [1, 3], [2, 5]]), 2);
  assert.equal(theilSen([[0, 0], [1, 1], [2, 2], [3, 3], [4, 100]]), 1);
  assert.equal(theilSen([[0, 8], [2, 6], [5, 3]]), -1);   // aralıklı haftalar
  assert.equal(theilSen([]), 0);
  assert.equal(theilSen([[3, 4]]), 0);
});

test('sayı ve süre eşiği (§2.4): fark en az 1 ve en az %20', () => {
  assert.equal(countDir(10, 12), 'up');      // %20 tam
  assert.equal(countDir(10, 8), 'down');
  assert.equal(countDir(10, 11.9), 'same');  // %19
  assert.equal(countDir(5, 6), 'up');        // 1 ve %20
  assert.equal(countDir(5, 5.9), 'same');    // 1'den az
  assert.equal(countDir(0.5, 1.4), 'same');  // küçük tabanda %180 ama fark 1'den az
  assert.equal(countDir(2, 1), 'down');
  assert.equal(countDir(0, 1), 'up');
  assert.equal(countDir(4, 4), 'same');
});

test('oran eşiği (§2.4): en az 5 puan', () => {
  assert.equal(rateDir(50, 55), 'up');
  assert.equal(rateDir(50, 54.9), 'same');
  assert.equal(rateDir(55, 50), 'down');
  assert.equal(rateDir(90, 86), 'same');
});

test('yön etiketi (§2.4): hedef davranışta azalma, rutinde artış olumlu', () => {
  assert.deepEqual(tagOf('down', true), { dir: 'down', good: true, text: '↓ Azaldı · olumlu' });
  assert.deepEqual(tagOf('up', true), { dir: 'up', good: false, text: '↑ Arttı · olumsuz' });
  assert.deepEqual(tagOf('up', false), { dir: 'up', good: true, text: '↑ Arttı · olumlu' });
  assert.deepEqual(tagOf('down', false), { dir: 'down', good: false, text: '↓ Azaldı · olumsuz' });
  assert.equal(tagOf('same', true).text, '= Değişmedi');
  assert.equal(tagOf('few', true).text, 'az veri');
  assert.equal(tagOf('same', true).good, null);
});

test('R1 penceresi (§2.1): bitiş dünden geriye ilk pazar, başlangıç N hafta önceki pazartesi', () => {
  const w = trendWindow(TODAY, 12);   // dün salı 1 Aralık
  assert.equal(w.end, WEND);
  assert.equal(w.start, W0);
  assert.equal(isoDow(w.end), 7);
  assert.equal(isoDow(w.start), 1);
  assert.equal(w.cols.length, 12);
  assert.deepEqual(w.cols[0], { start: '2026-09-07', end: '2026-09-13', label: '7–13 Eyl' });
  assert.equal(w.cols[3].label, '28 Eyl – 4 Eki');
  assert.equal(w.cols[11].end, WEND);
  // dün pazar ise dün
  assert.equal(trendWindow('2026-11-30', 12).end, '2026-11-29');
  assert.equal(trendWindow('2026-11-30', 12).start, '2026-09-07');
  // bugün pazar: dün cumartesi → bir önceki pazar; bugün ve yarım hafta sayılmaz
  assert.equal(trendWindow('2026-11-29', 12).end, '2026-11-22');
  // öteki seçenekler
  assert.equal(trendWindow(TODAY, 4).start, '2026-11-02');
  assert.equal(trendWindow(TODAY, 26).cols.length, 26);
  // §3.0 örneği: "4 Ocak – 28 Mart 2027, 12 hafta"
  assert.equal(buildTrend(input({ today: '2027-03-29', completions: [] })).period, '4 Ocak – 28 Mart 2027, 12\u00a0hafta');
});

/* ---------- §8 test listesi ---------- */

test('§8.1 tam örnek (Deniz): pencere, özet, aile özeti, kartlar', () => {
  const inp = sampleTrendInput(TODAY);
  const t = buildTrend(inp);
  // pencere: 12 hafta, dünden geriye ilk pazar
  assert.equal(t.n, 12);
  assert.equal(t.weeks.length, 12);
  assert.equal(t.start, W0);
  assert.equal(t.end, WEND);
  assert.equal(t.period, '7 Eylül – 29 Kasım 2026, 12\u00a0hafta');
  // örnek veri: 3 hedef davranış, 2 rutin, 5 adım
  assert.equal(inp.behaviors.length, 3);
  assert.equal(inp.tasks.length, 5);
  assert.equal(new Set(inp.tasks.map((x) => x.routine_id)).size, 2);
  // kayıt yeterliliği
  assert.match(t.adequacy.badges[0], /^\d+ olay, \d+'\S+ üç hedef davranışta$/);   // hedefe bağlı olmayan olay da var
  assert.equal(t.adequacy.badges[1], "Ebeveyn 84 günün 84'ünde işlem yaptı");
  assert.ok(t.adequacy.warnings.includes('Tetikleyici serbest metin'));
  assert.ok(t.adequacy.warnings.includes("Geri alma kaydı bu dönemde yok (1 Aralık 2026'dan beri tutuluyor)"));
  // Özet ve öneriler: etiketli satırlar, sıra Olumlu · Olumsuz · Değişmedi · (Kayıt az) · Örüntü · Seansta
  assert.deepEqual(t.digest.map((r) => r.label), ['Olumlu', 'Olumsuz', 'Değişmedi', 'Örüntü', 'Seansta']);
  // Aşama 1: R2 yok → tek anahtar sayı en büyük rutin puan farkı
  // CDC (13 Aralık 2026): örnekte iki davranış ilk yarıda da azalıyordu → olumlu ama "henüz kesin değil"
  assert.equal(dg(t).Olumlu, 'Ekranı kapatırken ağlama (henüz kesin değil), Yatma saati direnci (henüz kesin değil), Sabah rutini (onay oranı %56\'dan %75\'e çıktı), Akşam rutini');
  assert.equal(dg(t).Olumsuz, 'Kardeşine vurma (8. haftadan beri başlangıç aralığının üstünde)');
  assert.equal(dg(t).Değişmedi, 'Çanta hazırlama adımı');
  assert.equal(dg(t).Örüntü, 'Olaylar en çok hafta içi akşamları. "Önceden 5 dakika uyarısı" olumlu tepkiyle genelden daha sık birlikte görüldü.');
  assert.equal(dg(t).Seansta, '"Kardeşine vurma" için artışın başladığı dönemde evde neyin değiştiğini sorun. "Çanta hazırlama" adımını küçültmeyi ya da saatini değiştirmeyi konuşun.');
  // her ad kendi bölümüne bağlantı: davranış 1, rutin ve adım 2, zaman 3, strateji 4
  const links = t.digest.flatMap((r) => r.parts.filter((x) => x.section).map((x) => `${x.text}:${x.section}`));
  assert.deepEqual(links, ['Ekranı kapatırken ağlama:1', 'Yatma saati direnci:1', 'Sabah rutini:2', 'Akşam rutini:2', 'Kardeşine vurma:1', 'Çanta hazırlama:2', 'hafta içi akşamları:3', '"Önceden 5 dakika uyarısı":4']);
  // özetin tamamında en çok bir anahtar sayı (tırnak içi ad ve "n. hafta" sayılmaz)
  const rest = t.digest.map(digestText).join(' ').replace(/"[^"]*"/g, '').replace(/\d+\.(–\d+\.)?/g, '');
  assert.ok((rest.match(/\d+(,\d+)?/g) ?? []).length <= 2, rest);   // tek anahtar değişim, iki ucuyla (rapor.md §17)
  // danışan › Gelişim'in kısa özeti: yön satırları ve seans önerisi
  assert.deepEqual(shortDigest(t).map((r) => r.label), ['Olumlu', 'Olumsuz', 'Değişmedi', 'Seansta']);
  // aile "Kısaca": en çok 4 madde, sıra olumlu · rutin · olumsuz · zaman
  assert.ok(t.family.length <= 4);
  assert.deepEqual(t.family, [
    'Ekranı kapatırken ağlama azaldı; Yatma saati direnci artık daha kısa sürüyor.',
    'Sabah rutini son 12 haftada daha sık tamamlandı. "Çanta hazırlama" adımı hâlâ en çok desteğe ihtiyacı olan adım.',
    'Kardeşine vurma son haftalarda daha sık kaydedildi; uzmanınız bunu seansta sizinle konuşacak.',
    'Zorlanmalar en çok hafta içi akşamları kaydedildi.',
  ]);
  // her kartta değerlendirme
  assert.equal(t.behaviors.length, 3);
  for (const c of t.behaviors) assert.ok(c.evaluation.length >= 1, c.title);
  // R4: "Kardeşine vurma" başlangıç aralığının üstünde, 8. haftadan beri
  const hit = card(t, SAMPLE_BEHAVIORS.hit);
  assert.deepEqual(hit.r4, { side: 'above', k: 4, since: 8 });
  assert.equal(hit.result, 'bad');
  assert.equal(hit.tag.text, '↑ Arttı · olumsuz');
  assert.ok(hit.evaluation.includes('Son 4 haftanın dördü başlangıç aralığının üstünde.'));
  assert.equal(hit.advice[0], 'Artış 8. haftada başladı; o dönemde evde neyin değiştiğini sorun.');
  assert.ok(hit.advice.includes('Tetikleyiciyi görmek için bu hedef davranışa ABC kaydını açın.'));   // R13: kayıt türünde ABC yok
  assert.equal(hit.family, 'Son haftalarda daha sık kaydedildi. Uzmanınız bunu seansta sizinle konuşacak.');
  // azalanlar olumlu
  const screen = card(t, SAMPLE_BEHAVIORS.screen), bed = card(t, SAMPLE_BEHAVIORS.bed);
  for (const c of [screen, bed]) { assert.equal(c.result, 'good'); assert.equal(c.tag.good, true); assert.equal(c.tag.text, '↓ Azaldı · olumlu'); }
  assert.equal(screen.evaluation[0], 'Haftalık olay sayısının ortancası ilk 6 haftada 7 iken son 6 haftada 4\'e düştü (olumlu yönde).');
  assert.equal(bed.main, 'duration');
  assert.equal(bed.evaluation[0], 'Haftalık olay başına süre ortancası ilk 6 haftada 23 dakika iken son 6 haftada 16 dakikaya kısaldı (olumlu yönde).');
  assert.ok(bed.evaluation.includes("Haftalık olay sayısının ortancası da 4'ten 3'e düştü."));   // süre eki
  // R2a'da göreli yüzde yazılmaz (§3.2)
  for (const c of t.behaviors) assert.ok(!c.evaluation[0].includes('%'), c.evaluation[0]);
  // bölüm 3 ve 4
  assert.deepEqual(t.time.focus, { cluster: 'hafta içi', part: 'akşam', k: t.time.focus.k });
  assert.equal(t.strategy.behaviorId, SAMPLE_BEHAVIORS.screen);
  assert.equal(t.strategy.rows.find((x) => x.label === 'Önceden 5 dakika uyarısı').tag, 'above');
  assert.equal(t.strategy.family, '"Önceden 5 dakika uyarısı" uyguladığınız ve tepki işaretlediğiniz 18 olayın 14\'ünde Deniz\'in tepkisi "iyi" ya da "çok iyi" oldu.');
  // alt bilgi (§3.8)
  assert.ok(t.footer.u.startsWith('Ailenin uygulamada bıraktığı kayıtların özetidir; tanı ya da değerlendirme değildir.'));
  assert.equal(t.footer.a, "Sizin Leikki'de bıraktığınız kayıtların özetidir; tanı ya da değerlendirme değildir.");
});

test('§8.1 tam örnek: "Kısaca"da {N} hafta dışında sayı yok, öneri yok', () => {
  const t = buildTrend(sampleTrendInput(TODAY));
  for (const s of t.family) {
    assert.ok(!/\d/.test(s.replace(/\b12 haftada\b/, '')), s);
    assert.ok(!/(konuşun|sorun|açın|belirleyin|sürdürün|gözden geçirin)\b/.test(s), s);
  }
});


test('§8.1 tam örnek: veri §8\'deki olay sayılarıyla aynı (66 + 35 + 44)', () => {
  const t = buildTrend(sampleTrendInput(TODAY));
  assert.deepEqual([SAMPLE_BEHAVIORS.screen, SAMPLE_BEHAVIORS.hit, SAMPLE_BEHAVIORS.bed].map((id) => card(t, id).incidents), [66, 35, 44]);
});

test('§2.7 dil: uzman ve aile metinlerinde yasak sözcük yok (tam örnek)', () => {
  const t = buildTrend(sampleTrendInput(TODAY));
  const texts = [
    ...t.digest.map(digestText), ...t.family,
    ...t.behaviors.flatMap((c) => [...c.evaluation, ...c.advice, c.family]),
    ...t.routines.evaluation, ...t.routines.advice, ...t.routines.stepEvaluation, ...t.routines.stepAdvice, ...t.routines.family,
    ...t.time.evaluation, ...t.time.advice, t.time.family,
    ...t.strategy.evaluation, ...t.strategy.advice, t.strategy.family,
  ];
  for (const s of texts) assert.deepEqual(forbiddenIn(s), [], s);
});

test('§8.2 üç haftalık veri: erken sinyal ve öneri yok', () => {
  const started = addDays(mon(9), 2);   // 10. haftanın çarşambası: verinin ilk haftası o hafta
  const t = buildTrend(input({
    behaviors: [B('x', { started_at: at(started), created_at: at(started) })],
    incidents: freq('x', [null, null, null, null, null, null, null, null, null, 3, 4, 5]),
  }));
  const c = card(t, 'x');
  // 15 Aralık 2026: pencere verinin süresine göre kısalır (yalnız izlenen haftalar, en az 4); önceki hafta 0 değil, kayıt yok
  assert.equal(t.n, 4); assert.equal(t.requested, 12);
  assert.deepEqual(c.values, [null, 3, 4, 5]);
  assert.deepEqual(c.evaluation, ['İlk kayıtlar: son üç haftada haftalık olay sayısı 3 → 4 → 5. Eğilim için üç hafta daha kayıt gerekir.']);   // 12 Aralık 2026: kısa veride kademeli ön bilgi
  assert.deepEqual(c.advice, []);
  assert.equal(c.result, 'few');
  assert.equal(c.tag.text, 'az veri');
  assert.equal(c.medians, null);
  assert.equal(c.band, null);
  assert.deepEqual(t.digest.map((r) => r.label), ['Kayıt az', 'Seansta']);
  assert.equal(dg(t)['Kayıt az'], c.title);
  assert.equal(dg(t).Seansta, 'Kayıtları aileyle birlikte gözden geçirin.');
});

test('§8.3 hedef davranış yok: bölüm 1, 3, 4 yok; özet yalnız rutinle', () => {
  const t = buildTrend(input({
    tasks: [T('Diş fırçalama')],
    completions: [...busy(), ...approvals('Diş fırçalama', [4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6])],
  }));
  assert.equal(t.noBehaviors, true);
  assert.deepEqual(t.behaviors, []);
  assert.deepEqual(t.emptyBehaviors, []);
  assert.equal(t.time, null);
  assert.equal(t.strategy, null);
  assert.ok(t.routines);
  assert.ok(dg(t).Olumlu.startsWith('Sabah rutini'), dg(t).Olumlu);
  assert.ok(dg(t).Seansta);
  for (const r of t.digest) for (const x of r.parts) assert.ok(!x.section || x.section === 2, `${r.label}: ${x.text}`);
  assert.equal(t.adequacy.badges[0], 'Olay yok, hedef davranış yok');
  assert.deepEqual(t.family, ['Sabah rutini son 12 haftada çok daha sık tamamlandı.']);
});

test('§8.4 bütün değişimler eşik altında: "belirgin değişim yok" ve eşik altı önerisi', () => {
  const t = buildTrend(input({
    behaviors: [B('x')],
    incidents: freq('x', [10, 11, 10, 11, 10, 11, 10, 11, 10, 11, 10, 11]),
    tasks: [T('Diş fırçalama')],
    completions: [...busy(), ...approvals('Diş fırçalama', [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5])],
  }));
  const c = card(t, 'x');
  assert.equal(c.result, 'same');
  assert.equal(c.r4, null);
  assert.deepEqual(c.tag, { dir: 'same', good: null, text: '= Değişmedi' });
  assert.equal(c.evaluation[0], 'Haftalık olay sayısının ortancası 10,5 ve 10,5: belirgin değişim yok.');
  assert.deepEqual(c.advice, ['Bu davranışın tanımını ve kaydını seansta aileyle gözden geçirin.']);
  assert.equal(c.family, 'Haftadan haftaya benzer sayıda kaydedildi.');
  assert.deepEqual(t.routines.evaluation, ['Sabah rutininin onay oranı ilk 4 haftada %71, son 4 haftada %71: belirgin değişim yok.']);
  assert.deepEqual(t.digest.map((r) => r.label), ['Değişmedi', 'Seansta']);   // olumsuz yoksa "Olumsuz" satırı da yok
  assert.equal(dg(t).Değişmedi, c.title);
  assert.deepEqual(t.family, []);
});

test('R2a eşiği karta yansır: fark 1 ama %10 → değişmedi; fark 1 ve %20 → arttı', () => {
  // ilk 4 haftanın aralığı geniş tutulur ki R4 karışmasın
  const same = card(buildTrend(input({ behaviors: [B('x')], incidents: freq('x', [3, 12, 10, 10, 10, 10, 11, 11, 11, 11, 11, 11]) })), 'x');
  assert.equal(same.evaluation[0], 'Haftalık olay sayısının ortancası 10 ve 11: belirgin değişim yok.');
  assert.equal(same.result, 'same');
  const up = card(buildTrend(input({ behaviors: [B('x')], incidents: freq('x', [3, 8, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6]) })), 'x');
  assert.equal(up.evaluation[0], 'Haftalık olay sayısının ortancası ilk 6 haftada 5 iken son 6 haftada 6\'ya çıktı (olumsuz yönde).');
  assert.equal(up.result, 'bad');
  assert.equal(up.r4, null);
});

test('§8.5 pencere 1 Aralık 2026\'dan önce: "Geri alma kaydı …" uyarısı, "Geri aldı" —', () => {
  const t = buildTrend(input({
    tasks: [T('Diş fırçalama')],
    completions: [...busy(), ...approvals('Diş fırçalama', Array(12).fill(5))],
    events: [{ task_id: 'Diş fırçalama', day: '2026-11-20', event: 'undo', actor: 'child', old_status: 'pending', at: at('2026-11-20') }],
  }));
  assert.ok(t.start < TRACE_START);
  assert.ok(t.adequacy.warnings.includes("Geri alma kaydı bu dönemde yok (1 Aralık 2026'dan beri tutuluyor)"));
  assert.equal(t.routines.steps[0].undo, null);
  const table = t.routines.details.find((d) => d.title === 'Son 4 hafta, adım başına');
  assert.equal(table.table.rows[0].at(-1), '—');
  assert.ok(table.lines.includes('Geri aldı: 1 Aralık 2026\'dan beri kaydediliyor; öncesi "—".'));
});

test('R9 geri alma: pencere izden sonra başlıyorsa sayılır (undo + old_status pending)', () => {
  const today = '2027-01-27';   // 4 hafta: 28 Aralık 2026 – 24 Ocak 2027
  const start = '2026-12-28';
  const tasks = [T('Diş fırçalama', { start_date: '2026-12-01' })];
  const completions = approvals('Diş fırçalama', [5, 5, 5, 5], start);
  const ev = (day, old_status = 'pending', event = 'undo') => ({ task_id: 'Diş fırçalama', day, event, actor: 'child', old_status, at: at(day) });
  const events = [ev('2027-01-05'), ev('2027-01-12'), ev('2027-01-13', 'approved'), ev('2027-01-14', 'pending', 'done'), ev('2026-12-20')];
  const t = buildTrend(input({ today, weeks: 4, tasks, completions, events }));
  assert.equal(t.start, start);
  assert.ok(!t.adequacy.warnings.some((w) => w.startsWith('Geri alma kaydı')));
  assert.equal(t.routines.steps[0].undo, 2);
  // tablo yoksa (eski sunucu) "—"
  assert.equal(buildTrend(input({ today, weeks: 4, tasks, completions, events: null })).routines.steps[0].undo, null);
});

test('§8.6 tepkisi boş olaylar strateji paydasına girmez', () => {
  const b = B('x', { strategies: ['Ayırma', 'Sakin ses'] });
  const day = (i) => addDays(mon(2), i % 7);
  const incidents = [
    ...[5, 5, 5, null, null, null].map((response, i) => I('x', day(i), { strategy: 'Ayırma', response })),
    ...[1, 2, 1, 2, 4, 1].map((response, i) => I('x', day(i), { strategy: 'Sakin ses', response })),
    ...[3, 3].map((response, i) => I('x', day(i), { strategy: '  ', response })),
    I('x', day(0), { strategy: 'Kucaklama', response: 4 }),
  ];
  const t = buildTrend(input({ behaviors: [b], incidents }));
  const s = t.strategy;
  assert.equal(s.line, null);
  assert.deepEqual(s.rows.map((x) => x.label), ['Ayırma', 'Sakin ses', 'Strateji yazılmadı', 'Diğer (listede yok)']);   // liste · yazılmadı · diğer
  const ay = s.rows[0];
  assert.deepEqual([ay.events, ay.responded, ay.positive, ay.pct], [6, 3, 3, 100]);   // payda yalnız tepkisi işaretli 3 olay
  assert.ok(Math.abs(s.general - (5 / 12) * 100) < 1e-9);                            // genel: 5 olumlu / 12 işaretli
  assert.equal(ay.tag, 'above');
  assert.equal(s.rows[1].tag, 'below');
  assert.equal(s.rows[2].pct, null);    // 5 olaydan az: oran yazılmaz
  assert.equal(s.rows[2].dim, true);
  assert.equal(s.evaluation[0], '"Ayırma" olumlu tepkiyle genelden daha sık birlikte görüldü. "Sakin ses" genelin altında.');
  assert.ok(s.advice.includes('Genelin altındaki stratejilerin hangi durumda seçildiğine bakın; zor anlarda seçilmiş olabilirler.'));
  assert.equal(s.family, '"Ayırma" uyguladığınız ve tepki işaretlediğiniz 3 olayın üçünde Ada\'nın tepkisi "iyi" ya da "çok iyi" oldu.');
  const dist = s.details[0].table.rows.find((r) => r[0] === 'Ayırma');
  assert.deepEqual(dist, ['Ayırma', '3', '0', '0', '3']);   // İyi · Orta · Kötü · Tepki işaretlenmedi
  assert.ok(s.details[0].lines.includes('15 olay, tepkisi işaretli 12.'));
});

test('bölüm 4: strateji yazılan olay 10\'dan azsa tek satır; uzman başka davranış seçebilir', () => {
  const inc = (id, n) => Array.from({ length: n }, (_, i) => I(id, addDays(mon(3), i % 7), { strategy: 'Ayırma', response: 4 }));
  const behaviors = [B('a', { strategies: ['Ayırma'] }), B('b', { strategies: ['Ayırma'], created_at: at('2026-08-02') })];
  const few = buildTrend(input({ behaviors, incidents: inc('a', 9) }));
  assert.equal(few.strategy.line, 'Strateji ve tepki için kayıt az: strateji yazılan 9 olay; en az 10 gerekir.');
  assert.deepEqual(few.strategy.rows, []);
  const both = input({ behaviors, incidents: [...inc('a', 12), ...inc('b', 11)] });
  assert.equal(buildTrend(both).strategy.behaviorId, 'a');                                  // en çok olaylı
  assert.equal(buildTrend({ ...both, strategyBehavior: 'b' }).strategy.behaviorId, 'b');   // uzmanın seçimi
});

test('§8.7 çok türlü davranış: ana dizi sıklık (sıklık > ABC > süre)', () => {
  const incidents = Array.from({ length: 12 }, (_, k) => [
    I('x', addDays(mon(k), 1), { count: 2, duration_min: 10 }),
    I('x', addDays(mon(k), 3), { count: null, duration_min: 14 }),   // boş count = 1
  ]).flat();
  const main = (log_types) => card(buildTrend(input({ behaviors: [B('x', { log_types })], incidents })), 'x');
  const c = main(['duration', 'frequency']);
  assert.equal(c.main, 'frequency');
  assert.equal(c.unit, 'olay');
  assert.deepEqual(c.values, Array(12).fill(3));
  assert.equal(c.counts, null);
  assert.equal(main(['abc', 'duration']).main, 'abc');
  assert.deepEqual(main(['abc', 'duration']).values, Array(12).fill(2));    // süre eklenince de olay sayısı
  assert.deepEqual(main(['abc', 'duration']).details[0].table.rows.find((x) => x[0] === 'Süre ortancası (dk)')?.slice(1), Array(12).fill('12'));
  assert.equal(main(['duration']).main, 'duration');
  assert.deepEqual(main(['duration']).values, Array(12).fill(12));          // süre ortancası
  assert.deepEqual(main(['duration']).counts, Array(12).fill(2));           // ikinci değer: olay sayısı
  assert.equal(main(['abc', 'frequency']).main, 'frequency');
  assert.equal(main(['abc']).main, 'abc');
  assert.deepEqual(main(['abc']).values, Array(12).fill(2));                // yalnız ABC: olay sayısı
  assert.equal(main([]).main, 'abc');
});

test('§8.7 çok türlü davranış: öteki türün değeri Ayrıntı\'da', () => {
  const incidents = Array.from({ length: 12 }, (_, k) => I('x', addDays(mon(k), 1), { count: 2, duration_min: 10 }));
  const c = card(buildTrend(input({ behaviors: [B('x', { log_types: ['frequency', 'duration'] })], incidents })), 'x');
  assert.ok(c.details[0].table.rows.length >= 2, 'süre satırı yok');
});

test('§8.8 artış ve ABC yok (R13): ABC kaydını açma önerisi', () => {
  const vals = [2, 2, 2, 2, 2, 2, 5, 5, 5, 5, 5, 5];
  const noAbc = buildTrend(input({ behaviors: [B('Vurma')], incidents: freq('Vurma', vals) }));
  const c = card(noAbc, 'Vurma');
  assert.equal(c.evaluation[0], 'Haftalık olay sayısının ortancası ilk 6 haftada 2 iken son 6 haftada 5\'e çıktı (olumsuz yönde).');
  assert.deepEqual(c.r4, { side: 'above', k: 4, since: 7 });
  assert.deepEqual(c.advice, [
    'Artış 7. haftada başladı; o dönemde evde neyin değiştiğini sorun.',
    'Tetikleyiciyi görmek için bu hedef davranışa ABC kaydını açın.',
    'Artış sürerse planı seansta gözden geçirin.',
  ]);
  assert.equal(c.tag.text, '↑ Arttı · olumsuz');
  assert.equal(dg(noAbc).Olumsuz, 'Vurma (7. haftadan beri başlangıç aralığının üstünde)');
  assert.equal(dg(noAbc).Seansta, '"Vurma" için artışın başladığı dönemde evde neyin değiştiğini sorun.');
  assert.deepEqual(noAbc.family, ['Vurma son haftalarda daha sık kaydedildi; uzmanınız bunu seansta sizinle konuşacak.']);
  // kayıt türünde ABC varsa bu öneri yok
  const withAbc = card(buildTrend(input({ behaviors: [B('Vurma', { log_types: ['frequency', 'abc'] })], incidents: freq('Vurma', vals) })), 'Vurma');
  assert.ok(!withAbc.advice.includes('Tetikleyiciyi görmek için bu hedef davranışa ABC kaydını açın.'));
  assert.equal(withAbc.result, 'bad');
});

test('§8.9 ustalık karşılandı: son 4 haftanın her biri ≥ %90', () => {
  const run = (perWeek) => buildTrend(input({ tasks: [T('Diş fırçalama')], completions: [...busy(), ...approvals('Diş fırçalama', perWeek)] }));
  const t = run([4, 4, 4, 4, 5, 5, 5, 5, 7, 7, 7, 7]);
  assert.equal(t.routines.compare[0].mastered, true);
  assert.deepEqual(t.routines.advice, ['Sabah rutininde ustalık ölçütü karşılandı; hatırlatmayı azaltmayı konuşun.']);
  assert.equal(t.routines.evaluation[0], 'Sabah rutininin onay oranı ilk 4 haftada %57 iken son 4 haftada %100\'e çıktı (olumlu).');
  assert.equal(t.routines.steps[0].cls, 'Yerleşen');
  assert.equal(dg(t).Olumlu, 'Sabah rutini (onay oranı %57\'den %100\'e çıktı)');   // R2 yoksa anahtar sayı en büyük rutin puan farkı
  assert.deepEqual(t.family, ['Sabah rutini son 12 haftada çok daha sık tamamlandı.']);   // puan farkı ≥ 20
  // son 4 hafta ≥ %80 ama ustalık yok
  const notYet = '… ustalık ölçütü (4 hafta üst üste %90) henüz karşılanmadı; karşılanınca hatırlatmayı azaltmayı konuşun.'.slice(1);
  const t2 = run([4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6]);
  assert.equal(t2.routines.compare[0].mastered, false);
  assert.deepEqual(t2.routines.advice, [`Sabah rutininde${notYet}`]);
  // havuzlu oran %93 ama bir hafta %90'ın altında: ustalık yok
  const t3 = run([4, 4, 4, 4, 5, 5, 5, 5, 7, 7, 7, 5]);
  assert.equal(t3.routines.compare[0].mastered, false);
  assert.deepEqual(t3.routines.advice, [`Sabah rutininde${notYet}`]);
  // puan farkı 5–19: "daha sık"
  assert.deepEqual(run([4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5]).family, ['Sabah rutini son 12 haftada daha sık tamamlandı.']);
});

test('§8.10 tek sayıda hafta: R2a h = 3, ortadaki hafta iki yarıya da girmez', () => {
  const started = mon(5);   // 7 geçerli hafta (6.–12.)
  const t = buildTrend(input({
    behaviors: [B('x', { started_at: at(started), created_at: at(started) })],
    incidents: freq('x', [null, null, null, null, null, 10, 12, 14, 30, 4, 6, 8]),
  }));
  const c = card(t, 'x');
  assert.equal(t.n, 7);                   // 15 Aralık 2026: yalnız izlenen 7 hafta
  assert.deepEqual(c.values, [10, 12, 14, 30, 4, 6, 8]);
  assert.deepEqual(c.medians, [12, 6]);   // ortadaki 30 girseydi [13, 7]
  assert.equal(c.split, 2);               // ilk yarının son haftası (izlenen 3. hafta)
  assert.equal(c.evaluation[0], 'Haftalık olay sayısının ortancası ilk 3 haftada 12 iken son 3 haftada 6\'ya düştü (olumlu yönde).');
  assert.equal(c.band, null);             // R4 en az 8 hafta ister
  assert.equal(c.result, 'good');
  assert.ok(c.details[1].lines[0].endsWith('(erken).'), c.details[1].lines[0]);   // 6–11 hafta: R3 "(erken)"
  assert.equal(c.family, 'İlk 3 haftada her hafta 10–14 kez, son 3 haftada 4–8 kez kaydettiniz; azaldı.');
  // dikkat gereken konu yok → "Seansta" olumlu davranışın "sürdürün" önerisi; "Olumsuz" satırı yok
  assert.ok(!('Olumsuz' in dg(t)));
  assert.equal(dg(t).Seansta, '"x" için evde neyin işe yaradığını sorun.');
});

test('Özet: olumlu, olumsuz ve değişmeyen ayrı satırlarda; "Kısaca" sırası', () => {
  const t = buildTrend(input({
    behaviors: [B('a', { created_at: at('2026-08-01') }), B('b', { created_at: at('2026-08-02') }), B('c', { created_at: at('2026-08-03') })],
    incidents: [
      ...freq('c', [10, 11, 10, 11, 10, 11, 10, 11, 10, 11, 10, 11]),
      ...freq('b', [2, 2, 2, 2, 2, 2, 5, 5, 5, 5, 5, 5]),
      ...freq('a', [8, 8, 8, 8, 8, 8, 4, 4, 4, 4, 4, 4]),
    ],
  }));
  assert.deepEqual(t.behaviors.map((c) => c.result), ['good', 'bad', 'same']);
  assert.equal(dg(t).Olumlu, 'a');
  assert.equal(dg(t).Olumsuz, 'b (7. haftadan beri başlangıç aralığının üstünde)');
  assert.equal(dg(t).Değişmedi, 'c');
  // sıra: olumlu · (rutin yok) · olumsuz · zaman (bütün olaylar salı akşamı)
  assert.deepEqual(t.family, ['a azaldı.', 'b son haftalarda daha sık kaydedildi; uzmanınız bunu seansta sizinle konuşacak.', 'Zorlanmalar en çok hafta içi akşamları kaydedildi.']);
  assert.equal(t.digest.at(-1).label, 'Seansta');
});

/* ---------- Bölüm 1 ayrıntıları ---------- */

test('bölüm 1: arşivli davranış yok, sıra created_at, olaysız davranış tek satır', () => {
  const t = buildTrend(input({
    behaviors: [
      B('c', { created_at: at('2026-08-03') }),
      B('a', { created_at: at('2026-08-01') }),
      B('arsiv', { archived: true }),
      B('bos', { created_at: at('2026-08-04') }),
      B('kapali', { created_at: at('2026-08-05'), parent_logging: false }),
    ],
    incidents: [...freq('c', Array(12).fill(2)), ...freq('a', Array(12).fill(2)), ...freq('arsiv', Array(12).fill(2))],
  }));
  assert.deepEqual(t.behaviors.map((c) => c.id), ['a', 'c']);
  assert.deepEqual(t.emptyBehaviors, ['bos: bu dönemde kayıt yok', 'kapali: bu dönemde kayıt yok · Ebeveyn kaydı kapalı']);
  assert.equal(t.adequacy.badges[0], "36 olay, 24'ü iki hedef davranışta");   // dört etkin davranışın ikisinde olay var
});

test('bölüm 1: eksik kayıt haftası (< 4 ebeveyn işlem günü), seans ▲ yalnız yapılanlar', () => {
  const week0 = [0, 1, 2].map((i) => I('x', addDays(mon(0), i)));          // 3 işlem günü → eksik
  const week1 = [0, 1, 2, 3].map((i) => I('x', addDays(mon(1), i)));       // 4 işlem günü → tam
  const t = buildTrend(input({
    behaviors: [B('x')], incidents: [...week0, ...week1], completions: [],
    sessions: [
      { id: 's1', starts_at: at(addDays(mon(0), 2), 15), status: 'done' },
      { id: 's2', starts_at: at(addDays(mon(2), 2), 15), status: 'done' },
      { id: 's3', starts_at: at(addDays(mon(4), 2), 15), status: 'planned' },
    ],
  }));
  const c = card(t, 'x');
  assert.equal(c.hollow[0], true);
  assert.equal(c.hollow[1], false);
  assert.deepEqual(c.sessions.slice(0, 5), [true, false, true, false, false]);
  assert.equal(c.details[0].table.rows[0][1], '3*');
  assert.equal(c.details[0].table.rows[0][2], '4');
  // 11 hafta eksik: uyarı ve Ö1 sonunda temkin cümlesi
  assert.ok(t.adequacy.warnings.includes('Haftaların yarısından çoğunda kayıt az'));
  assert.ok(dg(t)['Kayıt az'].endsWith('Haftaların yarısından çoğunda kayıt az; değerlendirmeler temkinli okunmalı.'), dg(t)['Kayıt az']);
  assert.equal(t.adequacy.badges[1], "Ebeveyn 84 günün yedisinde işlem yaptı");
});

/* ---------- Bölüm 2 ve 3 ---------- */

test('bölüm 2: en çok 4 rutin çizgisi (planlı adım-günü en çok olanlar), rutin dışı adımlar ayrı grup', () => {
  const days = { r1: [1, 2, 3, 4, 5, 6, 7], r2: [1, 2, 3, 4, 5, 6], r3: [1, 2, 3, 4, 5], r4: [1, 2, 3, 4], r5: [1, 2, 3] };
  const tasks = Object.entries(days).map(([r, d]) => T(`adım-${r}`, { repeat_kind: 'weekly', repeat_days: d, routine_id: r, routine_title: `Rutin ${r}` }));
  tasks.push(T('tek', { routine_id: null, routine_title: null, repeat_kind: 'weekly', repeat_days: [1] }));
  const t = buildTrend(input({ tasks }));
  assert.deepEqual(t.routines.lines.map((l) => l.title), ['Rutin r1', 'Rutin r2', 'Rutin r3', 'Rutin r4']);
  assert.deepEqual(t.routines.lines.map((l) => l.style), ['solid', 'dash', 'dot', 'dashdot']);
  assert.deepEqual(t.routines.hidden.map((l) => l.title), ['Rutin r5', 'Rutin dışı adımlar']);
  assert.ok(t.routines.details.at(-1).lines.includes('Grafikte gösterilmeyen rutinler: Rutin r5, Rutin dışı adımlar.'));
  assert.ok(t.routines.evaluation.some((e) => e.startsWith('Rutin dışı adımların onay oranı')), t.routines.evaluation.join(' | '));
  // haftada 1 planlı gün: her uçta 10 planlı gün yok → sınıf yok (dambılda "az veri")
  const tek = t.routines.steps.find((x) => x.id === 'tek');
  assert.deepEqual([tek.cls, tek.first, tek.last, tek.routine], [null, null, null, 'Rutin dışı']);
});

test('kayıt yeterliliği: "Yapamam" nedeni dolu bir kayıt varsa uyarı yok', () => {
  const tasks = [T('Diş fırçalama')];
  const without = buildTrend(input({ tasks, completions: [...busy(), C('Diş fırçalama', '2026-11-10', 'declined')] }));
  assert.ok(without.adequacy.warnings.includes('"Yapamam" nedeni boş'));
  const withReason = buildTrend(input({ tasks, completions: [...busy(), C('Diş fırçalama', '2026-11-10', 'declined', { decline_reason: 'hard' })] }));
  assert.ok(!withReason.adequacy.warnings.includes('"Yapamam" nedeni boş'));
  assert.ok(withReason.routines.details.at(-1).lines[0].startsWith('"Yapamam" nedeni: Zor 1 · Vakit yok 0'));
  assert.equal(without.routines.details.at(-1).lines[0], '"Yapamam" nedeni boş: oyun nedeni sormuyor.');
});

test('R7 seyir: en az 3 hafta aynı yönde ve toplam en az 10 puan; son haftaya kadar sürerse Ö3', () => {
  const t = buildTrend(input({ tasks: [T('Diş fırçalama')], completions: [...busy(), ...approvals('Diş fırçalama', [7, 7, 7, 7, 7, 7, 7, 7, 6, 5, 4, 3])] }));
  assert.ok(t.routines.evaluation.includes("Sabah rutininin onay oranı son beş haftada %100'den %43'e düştü (olumsuz)."), t.routines.evaluation.join(' | '));
  assert.ok(dg(t).Olumsuz.startsWith('Sabah rutini ('), dg(t).Olumsuz);
  assert.equal(dg(t).Seansta, 'Sabah rutininin uzayıp uzamadığını sorun.');
  // ortada biten seyir: "{h1}.–{h2}. haftalarda"
  const mid = buildTrend(input({ tasks: [T('Diş fırçalama')], completions: [...busy(), ...approvals('Diş fırçalama', [7, 7, 7, 7, 6, 5, 4, 3, 7, 7, 7, 7])] }));
  assert.ok(mid.routines.evaluation.includes("Sabah rutininin onay oranı 4.–8. haftalarda %100'den %43'e düştü (olumsuz)."), mid.routines.evaluation.join(' | '));
});

test('R10 zaman dağılımı: yoğunlaşma, öne çıkan hücre, az kayıt', () => {
  const days = [0, 1, 2, 3];   // pazartesi–perşembe akşamları, her biri 5 olay
  const incidents = days.flatMap((d) => [0, 1, 2, 3, 4].map((k) => I('x', addDays(mon(k + 2), d))));
  const t = buildTrend(input({ behaviors: [B('x')], incidents: [...incidents, I(null, addDays(mon(3), 5))], abc: [{ occurred_at: at(mon(4)) }] }));
  assert.equal(t.time.enough, true);
  assert.deepEqual(t.time.focus, { cluster: 'hafta içi', part: 'akşam', k: 20 });
  assert.deepEqual(t.time.evaluation, ["Olaylar hafta içi akşamlarında yoğunlaştı: 20 olayın 20'si. Pazartesi, salı, çarşamba ve perşembe akşamları ortalamanın iki katını aştı (koyu hücreler)."]);
  assert.equal(t.time.advice[0], 'Bu dört akşamın ortak yanını sorun: kurs, ekran süresi, kim evde.');
  assert.equal(t.time.advice[1], 'Hafta içi akşam olaylarının çoğu "x". Olası ortam olayı (hipotez): hafta içi akşam programının değişmesi (ör. ekran ve yemek saati). Aileye sorarak sınayın.');
  assert.equal(t.time.family, "Zorlanmaların çoğu hafta içi akşamları kaydedildi (20 kaydın 20'si), en çok pazartesi ve salı akşamları.");
  // hedef davranışa bağlı olmayan olay ve eski kayıt haritaya girmez
  assert.equal(t.time.total, 20);
  assert.ok(t.time.details[0].lines.includes('Haritada yok: hedefe bağlı olmayan 1 olay, eski kayıt 1.'));
  // 15 olaydan az ya da 30 günden kısa: ısı haritası yok
  const few = buildTrend(input({ behaviors: [B('x')], incidents: incidents.slice(0, 14) }));
  assert.equal(few.time.enough, false);
  assert.equal(few.time.line, 'Zaman dağılımı için kayıt az (hedef davranışlara bağlı 14 olay; en az 15 olay ve ilk ile son kayıt arasında 28 gün gerekir).');
  const short = buildTrend(input({ weeks: 4, behaviors: [B('x')], incidents: days.flatMap((d) => [0, 1, 2, 3, 4].map((k) => I('x', addDays(mon(k % 4, '2026-11-02'), d)))) }));
  assert.equal(short.time.enough, false);
});

/* ---------- Rapor 2 · Seans öncesi hazırlık (§2.1 R2 penceresi, §4) ---------- */

const NOW = '2026-12-02T09:00:00Z';
const X = (p = {}) => ({ now: NOW, session: null, lastNote: null, pendingSuggestions: [], pendingRequest: false, lastReport: null, ...p });
const done = (day) => ({ id: `s-${day}`, starts_at: at(day, 15), status: 'done' });
const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;

test('R2 dönemi: seans yoksa son 14 gün; önceki dönem eşit uzunlukta', () => {
  const p = buildPrep(input(), X());
  assert.deepEqual([p.start, p.end, p.days, p.prevStart, p.prevEnd], ['2026-11-18', '2026-12-01', 14, '2026-11-04', '2026-11-17']);
  assert.ok(p.note.startsWith('Dönem: son 14 gün, önceki 14 günle.'));
});

test('R2 dönemi: son yapılan seanstan düne; 7 günden kısa → 7, 28 günden uzun → 28', () => {
  const p3 = buildPrep(input({ sessions: [done('2026-11-29')] }), X());   // 3 gün önce
  assert.deepEqual([p3.start, p3.end, p3.days], ['2026-11-25', '2026-12-01', 7]);
  const p10 = buildPrep(input({ sessions: [done('2026-11-22'), done('2026-11-15')] }), X());
  assert.deepEqual([p10.start, p10.days, p10.prevStart, p10.prevEnd], ['2026-11-22', 10, '2026-11-12', '2026-11-21']);
  assert.ok(p10.note.startsWith('Dönem: son seanstan (22 Kasım) bu yana 10 gün, önceki 10 günle.'));
  const pLong = buildPrep(input({ sessions: [done('2026-09-01')] }), X());
  assert.deepEqual([pLong.start, pLong.days, pLong.prevStart, pLong.prevEnd], ['2026-11-04', 28, '2026-10-07', '2026-11-03']);
  // planlı ya da gelecekteki seans dönemi başlatmaz
  const pPlanned = buildPrep(input({ sessions: [{ ...done('2026-11-25'), status: 'planned' }, done('2026-12-03')] }), X());
  assert.equal(pPlanned.days, 14);
  for (const p of [p3, p10, pLong, pPlanned]) {
    assert.equal(span(p.start, p.end), p.days);
    assert.equal(span(p.prevStart, p.prevEnd), p.days);
    assert.equal(addDays(p.prevEnd, 1), p.start);
  }
});

test('R2 dönemi: §2.1 örneği (seans 15 Mart, hazırlık 29 Mart)', () => {
  const p = buildPrep(input({ today: '2027-03-29', completions: [], sessions: [done('2027-03-15')] }), X({ now: '2027-03-29T09:00:00Z' }));
  assert.deepEqual([p.start, p.end, p.days, p.prevStart, p.prevEnd], ['2027-03-15', '2027-03-28', 14, '2027-03-01', '2027-03-14']);
});

test('R2: en çok 3 kart, öncelik sırasıyla; öteki davranışlar durum tablosunda', () => {
  const ids = ['b1', 'b2', 'b3', 'b4'];
  const behaviors = ids.map((id, i) => B(id, { created_at: at(addDays('2026-08-01', i)) }));
  const incidents = ids.flatMap((id) => [
    ...[0, 1].map((i) => I(id, addDays('2026-11-08', i))),                       // önceki dönem: 2
    ...Array.from({ length: 10 }, (_, i) => I(id, addDays('2026-11-19', i))),    // bu dönem: 10
  ]);
  const p = buildPrep(input({ behaviors, incidents, completions: [] }), X());
  assert.equal(p.cards.length, 3);
  assert.deepEqual(p.cards.map((c) => [c.kind, c.title]), [['behavior', 'b1'], ['behavior', 'b2'], ['behavior', 'b3']]);
  // Bak: üç konu sırayla, ardından dördüncü davranış (yönü değişti → açık); Sor: kartların soruları
  assert.deepEqual(p.look.map((l) => [l.name, l.value, l.change, l.good, l.open, l.topic]), [
    ['b1', '10 olay', "↑ 2'den, olumsuz", false, true, true], ['b2', '10 olay', "↑ 2'den, olumsuz", false, true, true],
    ['b3', '10 olay', "↑ 2'den, olumsuz", false, true, true], ['b4', '10 olay', "↑ 2'den, olumsuz", false, true, false]]);
  assert.deepEqual(p.ask.map((x) => x.text), p.cards.map((c) => c.question));
  assert.equal(p.ask[0].after, 'bu davranış için ABC kaydını açın.');
  assert.deepEqual(p.cards[0].rows, [1]);
  assert.deepEqual(p.rows[0], { n: 1, label: 'b1\u00a0· olay', now: '10', prev: '2', tag: { dir: 'up', good: false, text: '↑ Arttı · olumsuz' } });
  assert.equal(p.cards[0].question, 'Son haftalarda "b1" öncesinde evde ne değişti?');
  assert.equal(p.cards[0].after, 'bu davranış için ABC kaydını açın.');
  const unquoted = (x) => x.replace(/"[^"]*"/g, '');   // kartta sayı yok (adın içindeki rakam sayılmaz)
  for (const c of p.cards) { assert.ok(!/\d/.test(unquoted(c.question)), c.question); assert.ok(!/\d/.test(c.after), c.after); }
  assert.deepEqual(p.others.map((r) => r.label), ['b4\u00a0· olay']);
  for (const r of p.rows) assert.equal(p.rows[r.n - 1], r);
});

test('R2: adım kartı (onay ≥ 5 puan düştü) üç satır; yüksek ve değişmeyen rutin "= Değişmedi, yüksek"', () => {
  const tasks = [T('Diş'), T('Pijama', { routine_id: 'r-aksam', routine_title: 'Akşam rutini' })];
  const completions = [];
  for (let d = '2026-11-04'; d <= '2026-12-01'; d = addDays(d, 1)) {
    if (d <= '2026-11-17' || d.endsWith('0') || d.endsWith('2') || d.endsWith('4') || d.endsWith('6') || d.endsWith('8')) completions.push(C('Diş', d));
    completions.push(C('Pijama', d));
  }
  const p = buildPrep(input({ tasks, completions }), X());
  const step = p.cards.find((c) => c.kind === 'step');
  assert.ok(step);
  assert.equal(step.title, 'Diş');
  assert.equal(step.sub, 'Sabah rutini');
  assert.equal(step.rows.length, 3);
  assert.deepEqual(step.rows.map((n) => p.rows[n - 1].label), ['Diş\u00a0· onay oranı', 'Diş\u00a0· "Yaptım" geri alındı', 'Diş\u00a0· "Yapamam"']);
  assert.equal(p.rows[step.rows[0] - 1].prev, '%100');
  assert.equal(p.rows[step.rows[0] - 1].tag.text, '↓ Azaldı · olumsuz');
  assert.equal(step.question, '"Diş" adımına başlarken mi, bitirirken mi zorlanıyor?');
  assert.equal(step.after, 'adımı küçültmeyi ya da saatini değiştirmeyi konuşun.');
  assert.deepEqual([p.look[0].name, p.look[0].value, p.look[0].good, p.look[0].topic], ['Diş', p.rows[step.rows[0] - 1].now, false, true]);
  assert.ok(/^↓ %100'den, olumsuz$/.test(p.look[0].change), p.look[0].change);
  const evening = p.others.find((r) => r.label === 'Akşam rutini\u00a0· onay oranı');
  assert.equal(evening.tag.text, '= Değişmedi, yüksek');
  assert.ok(p.details.includes('"Diş": 14 planlı günün yedisi onaylı.'));
});

test('R2: "Yaptım" geri alındı izden önceki dönemde "—"', () => {
  const tasks = [T('Diş')];
  const completions = [];
  for (let d = '2026-11-04'; d <= '2026-12-01'; d = addDays(d, 1)) if (d <= '2026-11-17' || d.endsWith('0') || d.endsWith('2') || d.endsWith('4') || d.endsWith('6') || d.endsWith('8')) completions.push(C('Diş', d));
  const p = buildPrep(input({ tasks, completions, events: [] }), X());
  const undo = p.rows.find((r) => r.label === 'Diş\u00a0· "Yaptım" geri alındı');
  assert.equal(undo.prev, '—');   // önceki dönem 4–17 Kasım: durum izi yok
});

test('R2: sessizlik kartı (ebeveyn işlem günü dönemin yarısından az)', () => {
  const incidents = [
    ...Array.from({ length: 5 }, () => I('x', '2026-11-10')),
    ...Array.from({ length: 5 }, (_, i) => I('x', i < 3 ? '2026-11-20' : '2026-11-25')),
  ];
  // 1 Kasım'da eklenen davranış: 12 haftalık R4 (en az 8 hafta) devreye girmez
  const p = buildPrep(input({ behaviors: [B('x', { started_at: at('2026-11-01') })], incidents, completions: [] }), X());
  assert.equal(p.cards.length, 1);
  assert.equal(p.cards[0].kind, 'silence');
  assert.equal(p.cards[0].question, 'Kayıt tutmayı ne zorlaştırıyor?');
  assert.equal(p.rows[0].now, '2 / 14');
  assert.deepEqual(p.look[0], { name: 'Kayıt tutma', value: '2 / 14 gün', change: 'işlem günü az', good: false, open: true, topic: true });
  assert.equal(p.look[1].change, '= değişmedi');
  assert.equal(p.look[1].open, false);   // değişmeyen ölçü "+ n konu" altında
  assert.equal(p.others[0].tag.text, '= Değişmedi');   // 5 ve 5: toplam 10, değişmedi
  assert.ok(p.details[0].startsWith('Ebeveyn 14 günün ikisinde işlem yaptı; dönemde 5 olay.'));
});

test('R2: dönemde hiç kayıt yok → "Son seanstan bu yana kayıt yok.", kart yok, hatırlatıcılar durur', () => {
  const p = buildPrep(input({ completions: [], behaviors: [B('x')], sessions: [done('2026-11-20')] }), X({
    pendingRequest: true,
    lastNote: { next_step: 'Yatma kartını dene', observation: 'gözlem' },
    lastReport: { created_at: '2026-11-21T10:00:00Z', seen_at: null },
  }));
  assert.equal(p.empty, true);
  assert.equal(p.empty, true);
  assert.deepEqual([p.look, p.ask], [[], []]);
  assert.deepEqual(p.cards, []);
  assert.deepEqual(p.rows, []);
  const texts = p.reminders.map((r) => r.text);
  assert.ok(texts.includes('Ailenin seans değişikliği isteği var.'));
  assert.deepEqual(p.reminders.find((r) => r.text.startsWith('Son seans notu')), { text: 'Son seans notu: Yatma kartını dene', private: true });
  assert.ok(texts.includes('21 Kasım tarihinde gönderilen rapor henüz açılmadı.'));
  assert.equal(p.footer, 'Aileye gitmez. Grafikler ve 12 haftalık seyir: danışan › Rapor › Davranış trendi.');
});

test('R2 hatırlatıcılar: bekleyen öneri, gözlemin ilk 200 karakteri, kayıtsız yeni davranış', () => {
  const p = buildPrep(input({ completions: [], behaviors: [B('yeni', { created_at: at('2026-11-25') })] }), X({
    lastNote: { next_step: null, observation: 'a'.repeat(250) },
    pendingSuggestions: [{ created_at: '2026-11-29T09:00:00Z', title: 'Akşam' }, { created_at: '2026-11-27T09:00:00Z', title: 'Sabah' }],
  }));
  const texts = p.reminders.map((r) => r.text);
  assert.ok(texts.includes('İki rutin önerisi beş gündür ailenin kararını bekliyor ("Akşam" ve "Sabah").'), texts.join(' | '));
  assert.ok(texts.includes(`Son seans notu: ${'a'.repeat(200)}`));
  assert.ok(texts.includes('"yeni" dönemde eklendi; henüz kayıt yok.'));
});

test('R2 tam örnek: en çok 3 kart, kartlarda sayı yok, satır numaraları tabloyla eşleşir', () => {
  const inp = sampleTrendInput(TODAY);
  const p = buildPrep(inp, X(), buildTrend(inp));
  assert.equal(p.days, 14);   // son seans 18 Kasım
  assert.ok(p.cards.length <= 3 && p.cards.length >= 1);
  assert.equal(p.cards[0].title, 'Kardeşine vurma');   // R4 olumsuz
  assert.equal(p.cards[0].tag.text, '↑ Başlangıç aralığının üstünde');
  // Durum tablosunda aynı konu aynı etiketle (Bak "aralığın üstünde" derken tablo "Değişmedi" demez)
  assert.equal(p.rows[p.cards[0].rows[0] - 1].tag.text, p.cards[0].tag.text);
  for (const c of p.cards) {
    assert.ok(!/\d/.test((c.question + c.after).replace(/"[^"]*"/g, '')), c.question);
    for (const n of c.rows) assert.equal(p.rows[n - 1].n, n);
  }
  // Bak · Sor · Hatırla: konular önce, en çok 5 açık satır; her kartın bir sorusu
  assert.deepEqual(p.look.filter((l) => l.topic).map((l) => l.name), p.cards.map((c) => c.title));
  assert.ok(p.look.filter((l) => l.open).length <= 5);
  assert.equal(p.look[0].change, '↑ aralığın üstünde, olumsuz');
  assert.equal(p.ask.length, p.cards.length);
  // 14 günde 4'e karşı önceki 14 günde 8 olay: koşullu binom testinde p ≈ ,19 → yön yazılmaz (13 Aralık 2026, gürültüden soru düşmesin)
  assert.ok(p.look.some((l) => l.name === 'Ekranı kapatırken ağlama' && l.good === null && l.change === '= belirgin değişim yok'), JSON.stringify(p.look));
});

test('başlık rozeti: hedef davranış sayımı ondan küçükse yazıyla', () => {
  const t = buildTrend(sampleTrendInput(TODAY));
  assert.match(t.adequacy.badges[0], /^\d+ olay, \d+'\S+ üç hedef davranışta$/);
});

/* ---------- Değişim dili (rapor.md §17, 24 Aralık 2026) ---------- */

test('değişim dili: oran farkı tek başına yazılmaz; özet, Bulgu ve eylem planında iki uç birlikte', () => {
  for (const opts of [{}, { phase2: true }, { phase2: true, latest: true }]) {
    const t = buildTrend(sampleTrendInput('2026-12-02', 'Deniz', opts));
    const texts = [...t.digest.map((r) => digestText(r)), ...t.family, ...t.routines.evaluation, ...t.routines.advice, ...t.routines.family,
      ...t.behaviors.flatMap((b) => [...b.evaluation, ...b.advice]), ...actionPlan(t).flatMap((a) => [a.basis, a.action, a.check])];
    for (const x of texts) {
      assert.doesNotMatch(x, /\d+ (yüzde )?puan|CDC/, x);
      assert.doesNotMatch(x, /\(%\d+ (azaldı|arttı|kısaldı|uzadı)/, x);   // göreli değişim tek başına yok
    }
    for (const x of t.family.concat(t.routines.family)) assert.doesNotMatch(x, /ortanca|%|zorlayıcı/, x);
  }
});

test('değişim dili: anahtar sayı birimiyle (sayı, süre)', () => {
  assert.equal(pctMove(30.6, 71.2), "%31'den %71'e çıktı");
  assert.equal(pctMove(80, 59.5), "%80'den %60'a düştü");
  const t = buildTrend(sampleTrendInput('2026-12-02', 'Deniz', { phase2: true }));
  assert.match(dg(t).Olumlu, /\((haftada [\d,]+'\S+ [\d,]+ olaya düştü|olay başına [\d,]+'\S+ [\d,]+ dakikaya kısaldı)/);
});

test('sayı anlatımı: durum tablosunda yazan kesir yüzdeyi verir; NAP cümlesi payı söyler', () => {
  const t = buildTrend(sampleTrendInput('2026-12-02', 'Deniz', { phase2: true }));
  const cells = JSON.stringify(t).match(/\d+ \/ \d+ · %\d+/g) ?? [];
  assert.ok(cells.length > 0);
  for (const c of cells) { const [, a, b, p] = c.match(/(\d+) \/ (\d+) · %(\d+)/).map(Number); assert.equal(Math.round((a / b) * 100), p, c); }
  assert.ok(JSON.stringify(t.behaviors).includes('hedef yönünde olanların payı'));
});

test('aralıklar söylenen yönle çelişirse tipik haftanın değeri yazılır; en çok destek isteyen adım oranı en düşük olandır', () => {
  const one = (v) => card(buildTrend(input({ behaviors: [B('x')], incidents: freq('x', v) })), 'x');
  const c = one([1, 9, 9, 9, 9, 9, 2, 2, 2, 2, 3, 12]);
  assert.equal(c.family, 'İlk 6 haftada tipik bir haftada 9 kez, son 6 haftada 2 kez kaydettiniz; azaldı.');
  assert.match(one([8, 9, 8, 9, 8, 9, 2, 3, 2, 3, 2, 3]).family, /her hafta 8–9 kez, son 6 haftada 2–3 kez/);
  const t = buildTrend(input({ tasks: [T('Diş fırçalama'), T('Çanta')], completions: [...busy(), ...approvals('Diş fırçalama', Array(12).fill(3)), ...approvals('Çanta', Array(12).fill(1))] }));
  assert.ok(t.routines.family.join(' ').includes('"Çanta" adımı hâlâ en çok desteğe ihtiyacı olan adım.'), t.routines.family.join(' '));
});

test('hazırlık: sayı farklı ama rastlantıyla açıklanabilirse "Belirgin değişim yok" (7 → 10, "Değişmedi" sayılarla çelişiyordu)', () => {
  const day = (k) => addDays(TODAY, -k);
  const inc = [...freq('x', [3, 9, 6, 8, 5, 6, 5, 6]), ...Array.from({ length: 10 }, (_, i) => I('x', day(1 + i))), ...Array.from({ length: 7 }, (_, i) => I('x', day(15 + i)))];
  const p = buildPrep(input({ behaviors: [B('x')], incidents: inc }), X());
  const all = JSON.stringify(p);
  assert.ok(all.includes('elirgin değişim yok'), all.slice(0, 600));
});
